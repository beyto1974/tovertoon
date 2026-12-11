// Melodisch dictee: melody dictation on the staff. Runs on the /dictee page;
// every DOM id it uses lives in src/pages/dictee.astro.

import { $, store, save, rnd } from "../lib/dom";
import { LETTERS, nm, bindNames } from "../lib/names";
import { pitch, midi } from "../lib/pitch";
import { playMidi, stopSound } from "../lib/audio";
import { seg, makeStats, feedback } from "../lib/practice";
import { staff, el, CLEFS, STAFF_BOTTOM, GAP } from "../lib/staff";
import { restShape } from "../lib/rhythm";
import type { Pitch } from "../lib/pitch";

export function initDictee(): void {
  // Levels set the starting length and largest leap (both can be changed after), plus the key signatures.
  // n = notes in the quarter-note melody (the first one is given), leap = largest jump in staff positions (1 = steps only, 7 = octave).
  const LEVELS: Record<string, any> = {
    step: { n: 5, keys: [0], leap: 1 },
    leap: { n: 6, keys: [0], leap: 4 },
    keys: { n: 7, keys: [0, 1, 2, -1, -2], leap: 4 },
  };
  const LENS = ["3", "4", "5", "6", "7", "8"], LEAPS = ["1", "2", "3", "4", "7"];
  const KEYS: Record<string, string> = { 0: "C", 1: "G", 2: "D", "-1": "F", "-2": "B" }; // major keys; B♭ has its tonic on B♭ (flat from the signature)
  const SHARPS = ["F", "C", "G", "D", "A", "E", "B"], FLATS = ["B", "E", "A", "D", "G", "C", "F"];
  const alterOf = (letter: string, ks: number): number => (ks > 0 && SHARPS.slice(0, ks).includes(letter) ? 1 : ks < 0 && FLATS.slice(0, -ks).includes(letter) ? -1 : 0);
  const letterAt = (d: number): string => LETTERS[((d % 7) + 7) % 7];
  const octaveAt = (d: number): number => Math.floor(d / 7);
  // Every note takes its accidental from the key signature, so the answer is only a position on the staff.
  const pit = (d: number, ks: number): Pitch => ({ d, alter: alterOf(letterAt(d), ks) });
  const noteName = (p: Pitch): string => nm(letterAt(p.d) + (p.alter > 0 ? "♯" : p.alter < 0 ? "♭" : ""));
  const full = (p: Pitch): string => `${noteName(p)}${octaveAt(p.d)}`;
  const D_MIN = pitch("E", 3).d, D_MAX = pitch("D", 6).d; // the B♭ key reaches down to G3, so the lowest clickable note must be below that
  const W = 460;

  // One bar of 4/4 in sixteenths: 4 = quarter, 2 = eighth, 8 = half, 6 = dotted quarter. Two eighths on one beat share a beam.
  const BARS: number[][] = [
    [4, 4, 4, 4], [4, 4, 2, 2, 4], [2, 2, 4, 4, 4], [4, 2, 2, 4, 4], [2, 2, 2, 2, 4, 4], [4, 2, 2, 2, 2, 4],
    [8, 4, 4], [4, 4, 8], [4, 8, 4], [6, 2, 4, 4], [4, 6, 2, 4], [6, 2, 6, 2], [8, 4, 2, 2], [2, 2, 4, 8], [2, 2, 2, 2, 8],
  ];
  // Bars that need a tie: [length, 1] means tied to the next note (a half tied to an eighth lasts 10 sixteenths).
  const TIE_BARS: number[][][] = [
    [[8, 1], [2], [4], [2]], [[4], [8, 1], [2], [2]], [[4], [4], [4, 1], [2], [2]], [[2], [8, 1], [2], [4]], [[6, 1], [4], [2], [4]],
  ];
  // What you can write in "Zelf schrijven".
  const NOTE_VALUES: [number, string, string][] = [[16, "hele", "hele noot"], [12, "halve.", "halve noot met punt"], [8, "halve", "halve noot"], [6, "kwart.", "kwartnoot met punt"], [4, "kwart", "kwartnoot"], [2, "achtste", "achtste"]];
  const REST_VALUES: [number, string, string][] = [[16, "hele rust", "hele rust"], [8, "halve rust", "halve rust"], [4, "kwartrust", "kwartrust"], [2, "achtste rust", "achtste rust"]];
  const NAMES: Record<number, string> = Object.fromEntries(NOTE_VALUES.map(([d, , n]) => [d, n]));
  const RNAMES: Record<number, string> = Object.fromEntries(REST_VALUES.map(([d, , n]) => [d, n]));
  const MID = pitch("B", 4).d; // the middle line: notes below it get stems up

  let level = store("dt-level", "step", Object.keys(LEVELS));
  let rhythm = store("dt-rhythm", "quarters", ["quarters", "mixed", "write"]);
  let len = store("dt-len", String(LEVELS[level].n), LENS);
  let maxLeap = store("dt-leap", String(LEVELS[level].leap), LEAPS);
  const press = (box: HTMLElement, v: string) => box.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  // The length only applies to the quarter-note melody; other rhythms fill one bar.
  const syncLen = () => $("len").querySelectorAll("button").forEach((b: HTMLButtonElement) => (b.disabled = rhythm !== "quarters"));
  let q: any = null, busy = false, timers: ReturnType<typeof setTimeout>[] = [], armed = false;
  const stats = makeStats($("stats"), "dt-best");

  // Events: {on, dur, rest, tie (tied to the next note), p (pitch), fixed (given)}. Times in sixteenths.
  const isPartner = (evs: any[], i: number) => i > 0 && evs[i - 1].tie && !evs[i].rest;
  const isSlot = (evs: any[], i: number) => !evs[i].rest && !isPartner(evs, i) && !evs[i].fixed;
  const slots = (evs: any[]): number[] => evs.map((_, i) => i).filter((i) => isSlot(evs, i));
  const used = (evs: any[]): number => evs.reduce((a, e) => a + e.dur, 0);
  /** What can be heard: tied notes merge into one, rests stay silent. */
  function sounding(evs: any[]) {
    const out: any[] = [];
    evs.forEach((e: any, i: number) => {
      if (isPartner(evs, i) && out.length && !out[out.length - 1].rest) {
        out[out.length - 1].dur += e.dur;
        out[out.length - 1].last = i;
      } else out.push({ on: e.on, dur: e.dur, rest: e.rest, d: e.p ? e.p.d : null, first: i, last: i });
    });
    return out;
  }
  const describe = (evs: any[]): string => {
    let s = "";
    evs.forEach((e: any, i: number) => {
      s += (i === 0 ? "" : isPartner(evs, i) ? " ⌒ " : ", ") + (e.rest ? RNAMES[e.dur] || `rust (${e.dur})` : NAMES[e.dur] || `noot (${e.dur})`);
    });
    return s;
  };

  // ---- generating a melody ----
  function rhythmSpec(mode: string) {
    if (mode === "quarters") return Array(+len).fill(0).map(() => ({ dur: 4, rest: false, tie: false }));
    if (mode === "mixed") return BARS[rnd(BARS.length)].map((dur: number) => ({ dur, rest: false, tie: false }));
    if (Math.random() < 0.45) return TIE_BARS[rnd(TIE_BARS.length)].map(([dur, tie]: number[]) => ({ dur, rest: false, tie: !!tie }));
    const spec = BARS[rnd(BARS.length)].map((dur: number) => ({ dur, rest: false, tie: false }));
    // turn up to two eighths, quarters or halves into rests, keeping at least three sounding notes
    for (let k = rnd(3); k > 0; k--) {
      const i = rnd(spec.length);
      if ([2, 4, 8].includes(spec[i].dur) && spec.filter((e: any) => !e.rest).length > 3) spec[i].rest = true;
    }
    return spec;
  }
  function make() {
    const lv = LEVELS[level];
    for (let attempt = 0; attempt < 300; attempt++) {
      const ks = lv.keys[rnd(lv.keys.length)];
      const spec = rhythmSpec(rhythm);
      const groups = spec.filter((e: any, i: number) => !e.rest && !(i > 0 && spec[i - 1].tie)).length; // pitches to write
      const t = pitch(KEYS[ks], ks === -2 ? 3 : 4).d; // tonic position; the B♭ key sits an octave lower to stay on the staff
      const lo = t - 2, hi = t + 9;
      const ds = [t + [0, 2, 4][rnd(3)]];
      let leapBefore = false;
      for (let tries = 0; ds.length < groups && tries < 60; tries++) {
        // steps count three times as much as any one leap; a leap is never followed by another leap
        const steps = [-1, 1, -1, 1, -1, 1];
        if (!leapBefore) for (let k = 2; k <= +maxLeap; k++) steps.push(-k, k);
        const s = steps[rnd(steps.length)], d = ds[ds.length - 1] + s;
        if (d < lo || d > hi) continue;
        ds.push(d);
        leapBefore = Math.abs(s) > 1;
      }
      if (ds.length < groups) continue;
      let on = 0, k = 0, prev: any = null;
      const ev = spec.map((e: any, i: number) => {
        const o: any = { on, dur: e.dur, rest: e.rest, tie: e.tie, p: null };
        if (!e.rest) { o.p = i > 0 && spec[i - 1].tie ? prev : pit(ds[k++], ks); prev = o.p; }
        on += e.dur;
        return o;
      });
      const key = ev.map((e: any) => `${e.dur}${e.rest ? "r" : ""}${e.tie ? "t" : ""}:${e.p ? e.p.d : ""}`).join();
      if (q && q.key === key && q.ks === ks) continue;
      const write = rhythm === "write";
      const u: any[] = write ? [] : ev.map((e: any, i: number) => ({ ...e, p: i === 0 ? e.p : null, fixed: i === 0 }));
      return { ks, ev, u, key, mode: rhythm, write, total: rhythm === "quarters" ? ev.length * 4 : 16, active: write ? -1 : slots(u)[0], done: false };
    }
  }

  // ---- drawing ----
  /** Draws a staff with the key signature and the events at their place in the bar. */
  function draw(svg: SVGSVGElement, evs: any[], o: any = {}) {
    const st = staff(svg, { clef: "treble", width: W, keysig: q.ks });
    const top = STAFF_BOTTOM - 4 * GAP;
    const timed = q.mode !== "quarters";
    const x0 = st.x + (timed ? 36 : 18), span = W - 30 - x0;
    const xs = evs.map((e: any) => x0 + (e.on / q.total) * span);
    if (timed) {
      const style = "font:800 34px var(--display);fill:var(--ink);text-anchor:middle";
      svg.append(el("text", { x: st.x + 10, y: STAFF_BOTTOM - 2 * GAP - 2, style }, "4"));
      svg.append(el("text", { x: st.x + 10, y: STAFF_BOTTOM - 2, style }, "4"));
      svg.append(el("line", { class: "line", x1: W - 12, x2: W - 12, y1: top, y2: STAFF_BOTTOM }));
    }
    if (o.active != null && o.active >= 0 && xs[o.active] != null) svg.append(el("rect", { class: "col", x: xs[o.active] - 15, y: top - 26, width: 30, height: 4 * GAP + 52, rx: 8 }));
    const ghost = pit(MID, q.ks);
    const P: any[] = evs.map((e: any) => (e.rest ? null : e.p || (o.ghost ? ghost : null)));
    // two eighths on the same beat share a beam
    const pairs: any[] = [], inPair = new Set();
    evs.forEach((e: any, i: number) => {
      const n = evs[i + 1];
      if (n && !inPair.has(i) && e.dur === 2 && n.dur === 2 && !e.rest && !n.rest && !e.tie && e.on % 4 === 0 && P[i] && P[i + 1]) { pairs.push([i, i + 1]); inPair.add(i); inPair.add(i + 1); }
    });
    const stemUp = P.map((p: any) => (p ? p.d < MID : true));
    pairs.forEach(([a, b]) => { stemUp[a] = stemUp[b] = (P[a].d + P[b].d) / 2 < MID; });
    const stem = (i: number, x: number, y: number, tip: number) => {
      const sx = stemUp[i] ? x + 8.3 : x - 8.3;
      svg.append(el("line", { class: "stem", x1: sx, x2: sx, y1: y, y2: tip }));
      return sx;
    };
    evs.forEach((e, i) => {
      const x = xs[i], mark = (o.marks && o.marks[i]) || "";
      if (e.rest) {
        const g = el("g", { class: mark });
        restShape(g, x, e.dur === 16 ? st.y(MID + 2) : st.y(MID), e.dur);
        svg.append(g);
        return;
      }
      const p = P[i];
      if (!p) {
        if (o.slots && isSlot(evs, i)) svg.append(el("ellipse", { class: "slot" + (i === o.active ? " on" : ""), cx: x, cy: st.y(MID), rx: 9, ry: 6.4 }));
        return;
      }
      const y = st.y(p.d);
      st.note(p, x, { stem: false, noAcc: true, hollow: e.dur >= 8, cls: mark || (o.hl === i ? "hl" : !e.p ? "dim" : "") });
      if (e.dur === 6 || e.dur === 12) svg.append(el("circle", { class: "ink", cx: x + 16, cy: (p.d - 30) % 2 === 0 ? y - GAP / 2 : y, r: 2.8 }));
      if (e.tie && evs[i + 1] && P[i + 1]) {
        const x2 = xs[i + 1], dy = stemUp[i] ? 12 : -12, bend = stemUp[i] ? 18 : -18;
        svg.append(el("path", { class: "stem", fill: "none", "stroke-width": 2.2, d: `M${x + 6} ${y + dy} Q${(x + x2) / 2} ${y + dy + bend} ${x2 - 6} ${y + dy}` }));
      }
      if (inPair.has(i) || e.dur === 16) return;
      const tip = stemUp[i] ? y - 52 : y + 52;
      const sx = stem(i, x, y, tip);
      if (e.dur === 2) svg.append(el("path", { class: "stem", fill: "none", "stroke-width": 3.2, d: stemUp[i] ? `M${sx} ${tip} q 14 10 9 26` : `M${sx} ${tip} q 14 -10 9 -26` }));
    });
    pairs.forEach(([a, b]) => {
      const up = stemUp[a], ya = st.y(P[a].d), yb = st.y(P[b].d);
      const tip = up ? Math.min(ya, yb) - 52 : Math.max(ya, yb) + 52;
      const sa = stem(a, xs[a], ya, tip), sb = stem(b, xs[b], yb, tip);
      svg.append(el("rect", { class: "ink", x: sa - 1.2, y: up ? tip : tip - 6, width: sb - sa + 2.4, height: 6 }));
    });
    return xs;
  }
  let cols: number[] = [];
  const phase = () => (!q.write || used(q.u) === 16 ? "pitch" : "rhythm");
  const ready = () => phase() === "pitch" && slots(q.u).length > 0 && slots(q.u).every((i) => q.u[i].p);
  function redraw(extra: any = {}) {
    const ph = phase();
    cols = draw($("mine"), q.u, { slots: !q.done && ph === "pitch", ghost: q.write && !q.done, active: q.done || ph !== "pitch" ? null : q.active, marks: q.marks, ...extra });
    $("mine").classList.toggle("pick", !q.done && ph === "pitch");
    const pitchNow = !q.done && ph === "pitch";
    ["prev", "nextslot", "up", "down"].forEach((id) => { $(id).disabled = !pitchNow; });
    if (pitchNow) {
      // each step button is disabled where it would do nothing: first and last note, top and bottom of the range
      const sl = slots(q.u), k = sl.indexOf(q.active), cur = q.u[q.active] && q.u[q.active].p;
      $("prev").disabled = k <= 0;
      $("nextslot").disabled = k < 0 || k >= sl.length - 1;
      $("up").disabled = !!cur && cur.d >= D_MAX;
      $("down").disabled = !!cur && cur.d <= D_MIN;
    }
    $("check").disabled = !ready() || q.done;
    $("own").disabled = busy || !q.u.some((e: any) => !e.rest);
    // palette
    const pal = q.write && !q.done;
    $("pal").hidden = !pal;
    if (pal) {
      const rem = 16 - used(q.u), last = q.u[q.u.length - 1];
      $("palnotes").querySelectorAll("button").forEach((b: HTMLButtonElement) => { b.disabled = Number(b.dataset.d) > rem; });
      $("palrests").querySelectorAll("button").forEach((b: HTMLButtonElement) => { b.disabled = Number(b.dataset.d) > rem || !!(last && last.tie); });
      $("tie").disabled = !last || last.rest || rem === 0;
      $("tie").setAttribute("aria-pressed", String(!!(last && last.tie)));
      $("undo").disabled = $("clear").disabled = q.u.length === 0;
    }
    if (q.done) $("sel").textContent = "";
    else if (q.write && ph === "rhythm") $("sel").textContent = `Maat: ${String(used(q.u) / 4).replace(".", ",")} van 4 tellen. Voeg noten en rusten toe tot de maat vol is.`;
    else {
      const e = q.u[q.active], k = slots(q.u).indexOf(q.active) + 1;
      $("sel").textContent = e ? `Noot ${k} van ${slots(q.u).length}: ${e.p ? full(e.p) : "nog leeg"}.` : "";
    }
  }

  // ---- sound: one melody at a time ----
  function stopAll() {
    timers.forEach(clearTimeout);
    timers = [];
    stopSound();
    busy = false;
  }
  const U = 0.15; // seconds per sixteenth: a quarter note lasts 0.6 s
  function playEvents(evs: any[], ghost: boolean) {
    const list = sounding(evs).filter((x) => !x.rest && (x.d != null || ghost));
    if (busy || !list.length) return;
    stopAll();
    busy = true;
    $("listen").disabled = $("own").disabled = true;
    list.forEach((x: any) => {
      const p = pit(x.d != null ? x.d : MID, q.ks), t = x.on * U;
      playMidi(midi(p), t, Math.min(1.6, Math.max(0.4, x.dur * U * 1.3)), 0.45);
      timers.push(setTimeout(() => { if (q) redraw({ hl: x.first }); }, 100 + t * 1000));
    });
    const end = Math.max(...list.map((x: any) => x.on + x.dur));
    timers.push(setTimeout(() => {
      busy = false;
      $("listen").disabled = false;
      $("listen").textContent = "▶ Nog eens luisteren";
      redraw({ hl: null });
    }, end * U * 1000 + 900));
  }
  const listen = () => playEvents(q.ev, false);
  const playOwn = () => playEvents(q.u, true);

  // ---- writing the rhythm ----
  function addEvent(dur: number, rest: boolean) {
    if (!q.write || q.done) return;
    const rem = 16 - used(q.u), last = q.u[q.u.length - 1];
    if (dur > rem || (rest && last && last.tie)) return;
    const partner = last && last.tie && !rest;
    q.u.push({ on: used(q.u), dur, rest, tie: false, p: partner ? last.p : null });
    q.active = slots(q.u)[0];
    redraw();
  }
  function palette(host: HTMLElement, values: [number, string, string][], rest: boolean) {
    values.forEach(([dur, text, aria]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill";
      b.textContent = text;
      b.dataset.d = String(dur);
      b.setAttribute("aria-label", aria);
      b.onclick = () => addEvent(dur, rest);
      host.append(b);
    });
  }
  palette($("palnotes"), NOTE_VALUES, false);
  palette($("palrests"), REST_VALUES, true);
  $("tie").onclick = () => {
    const last = q.u[q.u.length - 1];
    if (!last || last.rest || used(q.u) === 16) return;
    last.tie = !last.tie;
    redraw();
  };
  $("undo").onclick = () => { q.u.pop(); q.active = slots(q.u)[0]; redraw(); };
  $("clear").onclick = () => { q.u = []; q.active = -1; redraw(); };

  // ---- writing the pitches ----
  function place(i: number, d: number) {
    if (!q || q.done || phase() !== "pitch" || !q.u[i] || !isSlot(q.u, i)) return;
    const p = pit(Math.max(D_MIN, Math.min(D_MAX, d)), q.ks);
    q.u[i].p = p;
    for (let j = i; q.u[j].tie && q.u[j + 1] && !q.u[j + 1].rest; j++) q.u[j + 1].p = p; // a tied note keeps its pitch
    q.active = i;
    redraw();
  }
  $("mine").onclick = (e: MouseEvent) => {
    if (!q || q.done || phase() !== "pitch") return;
    const svg = $("mine"), pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const { x, y } = pt.matrixTransform(svg.getScreenCTM().inverse());
    const sl = slots(q.u);
    if (!sl.length) return;
    let slot = sl[0];
    sl.forEach((i) => { if (Math.abs(cols[i] - x) < Math.abs(cols[slot] - x)) slot = i; });
    place(slot, Math.round(CLEFS.treble.d0 + (STAFF_BOTTOM - y) / (GAP / 2)));
    // After a note is set, move on to the next empty slot so you can keep clicking along the melody.
    const nextEmpty = slots(q.u).find((i) => !q.u[i].p);
    if (nextEmpty != null) { q.active = nextEmpty; redraw(); }
  };
  const move = (delta: number) => {
    const sl = slots(q.u), k = sl.indexOf(q.active);
    if (k < 0) return;
    const given = q.u.find((e: any) => e.fixed && e.p);
    const before = k > 0 ? q.u[sl[k - 1]].p : given && given.p;
    place(q.active, (q.u[q.active].p || before || pit(MID, q.ks)).d + delta);
  };
  $("up").onclick = () => move(1);
  $("down").onclick = () => move(-1);
  $("prev").onclick = () => { const sl = slots(q.u), k = sl.indexOf(q.active); q.active = sl[Math.max(0, k - 1)]; redraw(); };
  $("nextslot").onclick = () => { const sl = slots(q.u), k = sl.indexOf(q.active); q.active = sl[Math.min(sl.length - 1, k + 1)]; redraw(); };
  $("listen").onclick = () => { armed = true; listen(); };
  $("own").onclick = playOwn;

  // ---- check ----
  function check() {
    if (q.done || !ready()) return;
    q.done = true;
    stopAll();
    $("listen").disabled = false;
    const A = sounding(q.ev), B = sounding(q.u);
    const sameRhythm = A.length === B.length && A.every((a: any, i: number) => a.on === B[i].on && a.dur === B[i].dur && a.rest === B[i].rest);
    // a written note is right when a note of the answer starts at the same moment with the same pitch
    const good = (b: any) => (b.rest ? A.some((a) => a.rest && a.on === b.on && a.dur === b.dur) : A.some((a) => !a.rest && a.on === b.on && a.d === b.d));
    q.marks = q.u.map(() => "");
    B.forEach((b) => {
      if (q.u[b.first].fixed) return;
      for (let i = b.first; i <= b.last; i++) q.marks[i] = good(b) ? "good" : "bad";
    });
  const given = (a: any) => q.mode !== "write" && a.first === 0;
    const notesA = A.filter((a: any) => !a.rest);
    const pitchRight = notesA.filter((a: any) => !given(a) && B.some((b) => !b.rest && b.on === a.on && b.d === a.d)).length;
    const total = notesA.filter((a: any) => !given(a)).length;
    q.result = { sameRhythm, pitchRight, total, A, B, notesA, given };
    stats.record(sameRhythm && pitchRight === total);
    showResult();
  }
  function showResult() {
    const { sameRhythm, pitchRight, total, B, notesA, given } = q.result;
    const ok = sameRhythm && pitchRight === total;
    redraw();
    draw($("ans"), q.ev, {});
    $("ansbox").hidden = ok;
    const lines = [];
    if (q.write) {
      if (!sameRhythm) lines.push(`Het ritme klopt niet. Het was: ${describe(q.ev)}. Jij schreef: ${describe(q.u)}.`);
      else if (describe(q.ev) !== describe(q.u)) lines.push("Het ritme klopt. Jij schreef het anders, maar het klinkt hetzelfde (het kan op meer manieren).");
      else lines.push("Het ritme klopt.");
    }
    lines.push(`${pitchRight} van ${total} noten goed.`);
    const wrong = notesA.map((a: any, k: number) => ({ a, k })).filter(({ a }: any) => !given(a) && !B.some((b: any) => !b.rest && b.on === a.on && b.d === a.d));
    if (wrong.length) {
      lines.push(wrong.map(({ a, k }: any) => {
        const b = B.find((x: any) => !x.rest && x.on === a.on);
        return `Noot ${k + 1}: ${b ? `jij schreef ${full(pit(b.d, q.ks))}, ` : "op die plek schreef je geen noot, "}het was ${full(q.ev[a.first].p)}.`;
      }).join(" "));
    }
    lines.push(ok ? "Tip: probeer het nu eens met een hoger niveau of een lastiger ritme." : "Tip: luister of de melodie na elke noot stijgt of daalt, en hoe ver. Een stap is een naburige lijn of ruimte, een sprong slaat er minstens één over.");
    feedback($("fb"), ok, ok ? "Foutloos!" : "Bijna.", lines.join("\n"), next);
    $("fb").querySelectorAll("p").forEach((p: HTMLElement) => (p.style.whiteSpace = "pre-line"));
  }
  $("check").onclick = check;

  // ---- flow ----
  function render() {
    stopAll();
    $("ansbox").hidden = true;
    $("fb").innerHTML = "";
    $("listen").disabled = false;
    $("listen").textContent = "▶ Luister";
    const ks = q.ks;
    const key = `De toonsoort is ${nm(KEYS[ks] + (ks === -2 ? "♭" : ""))} groot${ks ? ` (${Math.abs(ks)} ${ks > 0 ? (ks === 1 ? "kruis" : "kruisen") : ks === -1 ? "mol" : "mollen"})` : ""}.`;
    const first = q.ev.find((e: any) => !e.rest);
    if (q.write) $("hint").textContent = `${key} Schrijf eerst het ritme met noten, rusten en bindbogen tot de maat vol is. Daarna zet je de noten. De melodie begint met ${full(first.p)}.`;
    else $("hint").textContent = `${key}${q.mode === "mixed" ? " Het ritme staat er al." : ""} De eerste noot is gegeven en klinkt. Schrijf de andere ${slots(q.u).length} noten.`;
    redraw();
  }
  function next() {
    q = make();
    render();
    if (armed) listen();
  }
  // A level picks its own length and leap; both can then be changed on their own.
  seg($("level"), level, (v) => {
    level = v; save("dt-level", v);
    len = String(LEVELS[v].n); maxLeap = String(LEVELS[v].leap);
    save("dt-len", len); save("dt-leap", maxLeap);
    press($("len"), len); press($("leap"), maxLeap);
    next();
  });
  seg($("len"), len, (v) => { len = v; save("dt-len", v); next(); });
  seg($("leap"), maxLeap, (v) => { maxLeap = v; save("dt-leap", v); next(); });
  seg($("rhythm"), rhythm, (v) => { rhythm = v; save("dt-rhythm", v); syncLen(); next(); });
  syncLen();
  bindNames($("names"), () => {
    if (!q) return;
    render();
    if (q.done) showResult();
  });
  try { if (matchMedia("(max-width:600px)").matches) $("cfg").open = false; } catch (e) {}
  next();

}
