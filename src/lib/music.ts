// Shared music helpers for the lesson pages: note names, pitches, staff drawing and sound.

/** A pitch: d = diatonic number (octave*7 + letter index, C4 = 28), alter = -1, 0 or 1. */
export interface Pitch { d: number; alter: number; }
export interface NoteOpts { cls?: string; hollow?: boolean; stem?: boolean; accX?: number; noAcc?: boolean; keepAcc?: boolean; }
export interface ExtraButton { label: string; onClick: () => void; }
export interface StaffApi {
  svg: SVGSVGElement; clef: string; W: number; x: number;
  y(d: number): number;
  note(p: Pitch, nx: number, o?: NoteOpts): SVGElement;
}

export const LETTERS: string[] = ["C", "D", "E", "F", "G", "A", "B"];
export const SOLFEGE: string[] = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];
export const SEMI: number[] = [0, 2, 4, 5, 7, 9, 11];

/** Element by id. Typed loose on purpose: pages mix HTML and SVG helpers on the same element. */
export const $ = (id: string): any => document.getElementById(id);
export const rnd = (n: number): number => Math.floor(Math.random() * n);
export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function store(key: string, fallback: string, allowed?: string[]): string {
  try {
    const v = localStorage.getItem(key);
    if (v !== null && (!allowed || allowed.includes(v))) return v;
  } catch (e) {}
  return fallback;
}
export function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (e) {}
}

// ---- note names (Do Re Mi or letters), shared by all pages ----
let namesMode = store("tt-names", "do", ["do", "abc"]);
const listeners: (() => void)[] = [];
export const names = (): string => namesMode;
/** Name of a letter with optional accidental text, e.g. "F♯" -> "Fa♯". */
export const nm = (n: string): string => (namesMode === "do" ? SOLFEGE[LETTERS.indexOf(n[0])] + n.slice(1) : n);
export function bindNames(box: HTMLElement, onChange: () => void): void {
  const sync = () =>
    box.querySelectorAll<HTMLElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.n === namesMode)));
  box.querySelectorAll<HTMLElement>("button").forEach((b) => {
    b.onclick = () => {
      namesMode = b.dataset.n;
      save("tt-names", namesMode);
      sync();
      listeners.forEach((f) => f());
    };
  });
  listeners.push(onChange);
  sync();
}

// ---- pitches ----
// A pitch is {d, alter}: d = diatonic number (octave*7 + letter index, C4 = 28), alter = -1, 0 or 1.
export const pitch = (letter: string, octave: number, alter = 0): Pitch => ({ d: octave * 7 + LETTERS.indexOf(letter), alter });
export const letterOf = (p: Pitch): string => LETTERS[((p.d % 7) + 7) % 7];
export const octaveOf = (p: Pitch): number => Math.floor(p.d / 7);
export const midi = (p: Pitch): number => 12 * (octaveOf(p) + 1) + SEMI[((p.d % 7) + 7) % 7] + p.alter;
export const accText = (alter: number): string => (alter > 0 ? "♯" : alter < 0 ? "♭" : "");
export const pitchName = (p: Pitch): string => nm(letterOf(p) + accText(p.alter));
export const freq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);

// ---- sound ----
let ctx: any = null, master: any = null, verb: any = null;
export function audio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      // Everything goes through a gentle limiter: two notes at once (an interval, a chord) would otherwise clip.
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -14;
      lim.knee.value = 12;
      lim.ratio.value = 6;
      lim.attack.value = 0.003;
      lim.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(lim);
      lim.connect(ctx.destination);
      // A small generated hall (noise fading exponentially) so single tones do not sound so dry.
      const len = Math.floor(ctx.sampleRate * 1.5);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
      }
      verb = ctx.createConvolver();
      verb.buffer = buf;
      const wet = ctx.createGain();
      wet.gain.value = 0.16;
      verb.connect(wet);
      wet.connect(lim);
    }
    if (ctx.state === "suspended") ctx.resume();
  } catch (e) {}
  return ctx;
}
const sounding = new Set<{ o: { stop(t?: number): void; disconnect(): void }; out: GainNode; }>();
/** Cuts every tone that is playing or still scheduled, so two sounds never overlap. */
export function stopSound() {
  sounding.forEach(({ o, out }) => {
    try { o.stop(); o.disconnect(); out.disconnect(); } catch (e) {}
  });
  sounding.clear();
}
/** Plays a soft piano-like tone. `when` is seconds from now. */
export function playMidi(m: number, when = 0, dur = 1.2, vol = 0.5): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + when + 0.02;
  const f = freq(m);
  const out = c.createGain();
  // A piano strike: a very quick swell, a fast fall to the singing level, then a long ring.
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(vol, t + 0.008);
  out.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.12);
  out.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.6);
  // The bright strike darkens while it decays, like a real string.
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 0.7;
  lp.frequency.setValueAtTime(Math.min(9000, f * 9), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(800, f * 2.2), t + Math.max(0.4, dur));
  lp.connect(out);
  out.connect(master);
  out.connect(verb);
  // Two detuned layers give the width of a real unison; soft upper partials give it body.
  const layers: [number, number, OscillatorType, number][] = [[0, 0.55, "sine", 1], [-4, 0.5, "triangle", 0.7], [4, 0.45, "sine", 1], [12, 0.12, "sine", 0.9], [19, 0.06, "sine", 0.8]];
  layers.forEach(([cents, a, type, decay]) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = f * Math.pow(2, cents / 1200);
    g.gain.setValueAtTime(a, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur * decay + 0.4);
    o.connect(g);
    g.connect(lp);
    o.start(t);
    o.stop(t + dur + 0.7);
    const rec = { o, out };
    sounding.add(rec);
    o.onended = () => sounding.delete(rec);
  });
}
export const playPitch = (p: Pitch, when?: number, dur?: number, vol?: number) => playMidi(midi(p), when, dur, vol);

// ---- staff drawing ----
const NS = "http://www.w3.org/2000/svg";
export function el(tag: string, attrs: Record<string, string | number> = {}, text?: string): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  if (text) e.textContent = text;
  return e;
}
export const GAP = 16; // distance between staff lines
export const CLEFS: Record<string, { d0: number; glyph: string; size: number; dy: number; anchor: number }> = {
  treble: { d0: 30, glyph: "\u{1D11E}", size: 72, dy: 13, anchor: 1 }, // bottom line E4, glyph wraps the G line
  bass: { d0: 18, glyph: "\u{1D122}", size: 72, dy: 46, anchor: 3 }, // bottom line G2, glyph sits on the F line
};
export const STAFF_BOTTOM = 150;

export function accGlyph(g: SVGElement, flat: boolean, cx: number, cy: number, cls?: string): void {
  const grp = el("g", {
    fill: "none",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    style: "stroke:var(--" + (cls || (flat ? "flat" : "sharp")) + ")",
  });
  if (flat) {
    grp.append(el("line", { x1: cx - 4, x2: cx - 4, y1: cy - 24, y2: cy + 7, "stroke-width": 2.4 }));
    grp.append(el("path", { d: `M${cx - 4} ${cy + 7} C${cx + 10} ${cy + 2} ${cx + 11} ${cy - 10} ${cx - 4} ${cy - 3}`, "stroke-width": 2.4 }));
  } else {
    grp.append(el("line", { x1: cx - 3.5, x2: cx - 3.5, y1: cy - 15, y2: cy + 12, "stroke-width": 1.8 }));
    grp.append(el("line", { x1: cx + 3.5, x2: cx + 3.5, y1: cy - 12, y2: cy + 15, "stroke-width": 1.8 }));
    grp.append(el("line", { x1: cx - 7, x2: cx + 7, y1: cy - 1, y2: cy - 5, "stroke-width": 3.6 }));
    grp.append(el("line", { x1: cx - 7, x2: cx + 7, y1: cy + 6, y2: cy + 2, "stroke-width": 3.6 }));
  }
  g.append(grp);
}

export const yOf = (clef: string, d: number): number => STAFF_BOTTOM - ((d - CLEFS[clef].d0) * GAP) / 2;

/**
 * Draws an empty staff with a clef into `svg` and returns helpers for adding notes.
 * opts: {clef, width, keysig: number of sharps(+) or flats(-)}
 */
export function staff(svg: SVGSVGElement, opts: { clef?: string; width?: number; keysig?: number } = {}): StaffApi {
  const clef = opts.clef || "treble";
  const W = opts.width || 340;
  svg.innerHTML = "";
  svg.setAttribute("viewBox", `0 20 ${W} 190`);
  const x0 = 12, x1 = W - 12;
  const top = STAFF_BOTTOM - 4 * GAP;
  for (let i = 0; i < 5; i++) svg.append(el("line", { class: "line", x1: x0, x2: x1, y1: STAFF_BOTTOM - i * GAP, y2: STAFF_BOTTOM - i * GAP }));
  svg.append(el("line", { class: "line", x1: x0, x2: x0, y1: top, y2: STAFF_BOTTOM }));
  const c = CLEFS[clef];
  const anchorY = STAFF_BOTTOM - c.anchor * GAP;
  svg.append(el("text", { x: x0 + 6, y: anchorY + c.dy, style: `font:400 ${c.size}px 'Noto Music','Segoe UI Symbol','DejaVu Sans',serif;fill:var(--ink)` }, c.glyph));
  let x = x0 + 70;
  const ks = opts.keysig || 0;
  if (ks) {
    // Steps above the bottom line for the usual order of sharps or flats, written for the treble clef.
    const order = ks > 0 ? [8, 5, 9, 6, 3, 7, 4] : [4, 7, 3, 6, 2, 5, 1];
    for (let i = 0; i < Math.abs(ks); i++) {
      const y = STAFF_BOTTOM - (order[i] * GAP) / 2 + (clef === "bass" ? GAP : 0); // bass sits two steps lower
      accGlyph(svg, ks < 0, x + i * 16, y);
    }
    x += Math.abs(ks) * 16 + 10;
  }
  const api: StaffApi = {
    svg, clef, W, x,
    y: (d: number): number => yOf(clef, d),
    /** Draw a notehead (with ledger lines, stem and accidental) at horizontal position nx. */
    note(p: Pitch, nx: number, o: NoteOpts = {}): SVGElement {
      const y = yOf(clef, p.d);
      const d0 = c.d0;
      const g = el("g", { class: o.cls || "" });
      // ledger lines
      for (let d = d0 - 2; d >= p.d; d -= 2) g.append(el("line", { class: "line", x1: nx - 13, x2: nx + 13, y1: yOf(clef, d), y2: yOf(clef, d) }));
      for (let d = d0 + 10; d <= p.d; d += 2) g.append(el("line", { class: "line", x1: nx - 13, x2: nx + 13, y1: yOf(clef, d), y2: yOf(clef, d) }));
      if (p.alter && !o.noAcc) accGlyph(g, p.alter < 0, o.accX ?? nx - 19, y);
      const head = el("ellipse", { class: "head" + (o.hollow ? " hollow" : ""), cx: nx, cy: y, rx: 9, ry: 6.4, transform: `rotate(-20 ${nx} ${y})` });
      g.append(head);
      if (o.stem !== false) {
        const up = p.d < d0 + 4;
        const sx = up ? nx + 8.3 : nx - 8.3;
        g.append(el("line", { class: "stem", x1: sx, x2: sx, y1: y, y2: up ? y - 52 : y + 52 }));
      }
      svg.append(g);
      return g;
    },
  };
  return api;
}

// ---- practice helpers ----
export function makeStats(root: HTMLElement, bestKey: string): { record(ok: boolean): void } {
  let score = 0, rounds = 0, streak = 0, best = Number(store(bestKey, "0")) || 0;
  const draw = () => {
    root.innerHTML = `<div class="stat"><small>Score</small><b>${score}/${rounds}</b></div><div class="stat"><small>Reeks</small><b>${streak}</b></div><div class="stat"><small>Beste reeks</small><b>${best}</b></div>`;
  };
  draw();
  return {
    record(ok) {
      rounds++;
      if (ok) { score++; streak++; best = Math.max(best, streak); save(bestKey, String(best)); } else streak = 0;
      draw();
    },
  };
}
/** Shows right/wrong feedback with an explanation, optional extra buttons (e.g. "play what you picked") and a next button inside `fb`. */
export function feedback(fb: HTMLElement, ok: boolean, head: string, explain?: string, onNext?: () => void, extras: ExtraButton[] = []): void {
  fb.innerHTML = "";
  const m = document.createElement("div");
  m.className = "msg";
  m.style.color = ok ? "var(--good)" : "var(--bad)";
  m.textContent = head;
  fb.append(m);
  if (explain) {
    const e = document.createElement("p");
    e.className = "muted";
    e.textContent = explain;
    fb.append(e);
  }
  const bar = document.createElement("div");
  bar.className = "bar";
  extras.forEach((x) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "go sec";
    b.textContent = x.label;
    b.onclick = x.onClick;
    bar.append(b);
  });
  const n = document.createElement("button");
  n.type = "button";
  n.className = "go";
  n.textContent = "Volgende  →";
  n.onclick = onNext;
  bar.append(n);
  fb.append(bar);
  n.focus({ preventScroll: true });
}
/** Marks option buttons (data-v) after an answer. */
export function markOptions(box: HTMLElement, correct: string | number, picked: string | number | null): void {
  ([...box.children] as HTMLButtonElement[]).forEach((b) => {
    b.disabled = true;
    if (b.dataset.v === String(correct)) b.classList.add("right");
    else if (b.dataset.v === String(picked)) b.classList.add("wrong");
  });
}
export function seg(box: HTMLElement, value: string, fn: (v: string) => void): void {
  const sync = (v: string): void => box.querySelectorAll<HTMLElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  box.querySelectorAll("button").forEach((b) => {
    b.onclick = () => { sync(b.dataset.v); fn(b.dataset.v); };
  });
  sync(value);
}

// ---- keys and scales ----
const MAJ_S = ["C", "G", "D", "A", "E", "B", "F♯", "C♯"], MIN_S = ["A", "E", "B", "F♯", "C♯", "G♯", "D♯", "A♯"];
const MAJ_F = ["C", "F", "B♭", "E♭", "A♭", "D♭", "G♭", "C♭"], MIN_F = ["A", "D", "G", "C", "F", "B♭", "E♭", "A♭"];
/** Key names for a signature: v > 0 sharps, v < 0 flats. */
export const keyNames = (v: number): Record<string, string> => (v >= 0 ? { maj: MAJ_S[v], min: MIN_S[v] } : { maj: MAJ_F[-v], min: MIN_F[-v] });
export const splitName = (n: string): { letter: string; alter: number } => ({ letter: n[0], alter: n.endsWith("♯") ? 1 : n.endsWith("♭") ? -1 : 0 });
export const SCALE_PATTERNS: Record<string, number[]> = {
  maj: [0, 2, 4, 5, 7, 9, 11, 12],
  nat: [0, 2, 3, 5, 7, 8, 10, 12],
  har: [0, 2, 3, 5, 7, 8, 11, 12],
  mel: [0, 2, 3, 5, 7, 9, 11, 12],
};
const semisOf = (p: Pitch) => SEMI[((p.d % 7) + 7) % 7] + 12 * Math.floor(p.d / 7);
/** Eight pitches of a scale starting on tonic (spelled correctly, one letter per degree). */
export function scalePitches(tonic: Pitch, kind: string): Pitch[] {
  const base = semisOf(tonic) + tonic.alter;
  return SCALE_PATTERNS[kind].map((s, i) => {
    const d = tonic.d + i;
    return { d, alter: base + s - semisOf({ d } as Pitch) };
  });
}
export function playSequence(ps: Pitch[], step = 0.42): void {
  stopSound();
  ps.forEach((p, i) => playPitch(p, i * step, 0.9, 0.45));
}

// ---- piano keyboard (C4 to C6) ----
const BLACK_PC = [1, 3, 6, 8, 10];
/**
 * Draws a two-octave keyboard into `svg`. Returns {mark(map), keys}:
 * map is {midi: {cls, label}}; cls is one of "scale", "tonic", "good", "bad".
 */
export function keyboard(svg: SVGSVGElement, onKey?: (m: number) => void): { keys: Record<number, { r: SVGElement; t: SVGElement; black: boolean }>; mark(map: Record<number, { cls?: string; label?: string } | undefined>): void; } {
  const LOW = 60, HIGH = 84;
  const W = 700, H = 170;
  svg.setAttribute("viewBox", `0 0 ${W} ${H + 24}`);
  svg.innerHTML = "";
  const whites = [];
  for (let m = LOW; m <= HIGH; m++) if (!BLACK_PC.includes(m % 12)) whites.push(m);
  const ww = W / whites.length;
  const keys: Record<number, { r: SVGElement; t: SVGElement; black: boolean }> = {};
  const g = el("g");
  svg.append(g);
  const mk = (m: number, x: number, w: number, h: number, black: boolean): [SVGElement, SVGElement] => {
    const r = el("rect", { class: "key " + (black ? "bk" : "wk"), x, y: 0, width: w, height: h, rx: 6, "data-m": m, tabindex: 0, role: "button", "aria-label": "toets " + m });
    const t = el("text", { class: "kl", x: x + w / 2, y: black ? h - 12 : h - 12, "text-anchor": "middle" });
    const act = () => onKey && onKey(m);
    r.addEventListener("click", act);
    r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } });
    keys[m] = { r, t, black };
    return [r, t];
  };
  whites.forEach((m: number, i: number) => { const [r, t] = mk(m, i * ww + 1, ww - 2, H, false); g.append(r); keys[m].t = t; });
  const bw = ww * 0.6;
  for (let m = LOW; m <= HIGH; m++) {
    if (!BLACK_PC.includes(m % 12)) continue;
    const left = whites.indexOf(m - 1);
    const [r, t] = mk(m, (left + 1) * ww - bw / 2, bw, H * 0.6, true);
    g.append(r);
  }
  // labels go on top of all keys
  Object.values(keys).forEach((k) => svg.append(k.t));
  return {
    keys,
      mark(map: Record<number, { cls?: string; label?: string } | undefined>): void {
      Object.entries(keys).forEach(([m, k]) => {
        const v = map && map[Number(m)];
        k.r.setAttribute("class", "key " + (k.black ? "bk" : "wk") + (v ? " " + v.cls : ""));
        k.t.textContent = v && v.label ? v.label : "";
        k.t.setAttribute("class", "kl" + (k.black ? " onblack" : ""));
      });
    },
  };
}
