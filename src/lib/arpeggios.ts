// Arpeggio's en toonladders oefenen: explore and play along on the /arpeggios page.
// Every DOM id it uses lives in src/pages/arpeggios.astro. A real MIDI keyboard can play
// along (src/lib/midi.ts); the on-screen keyboard works without one.

import { $, save, store } from "./dom";
import { bindNames, nm } from "./names";
import { accText, midi } from "./pitch";
import type { Pitch } from "./pitch";
import { playMidi, playSequence, stopSound } from "./audio";
import { keyboard } from "./keyboard";
import { el, staff } from "./staff";
import { feedback, makeStats, seg, weakTracker } from "./practice";
import { ARP_TYPES, arpeggioNotes, arpRoots, fingering, rootPitch } from "./arpeggio";
import type { Hand } from "./arpeggio";
import { degreeLabel, scaleFingering, scaleRoots, scaleRun } from "./scales";
import { tonicName } from "./scales";
import type { Tonic } from "./scales";
import { connectMidi, midiSupported } from "./midi";

const LOW = 48; // the drawn keyboard always starts at C3; its top follows the run
const STAFF_W = 640;

const SCALE_KINDS: Record<string, string> = { maj: "Groot", nat: "Nat. klein", har: "Harm. klein", mel: "Mel. klein" };

export function initArpeggios(): void {
  const TEMPI: Record<string, number> = { slow: 0.6, mid: 0.42, fast: 0.28 };

  let mode = store("ap-mode", "arp", ["arp", "scale"]);
  let arpType = store("ap-type", "maj", ARP_TYPES.map((t) => t.id));
  let scaleKind = store("ap-kind", "maj", Object.keys(SCALE_KINDS));
  let hand = store("ap-hand", "rh", ["rh", "lh", "both"]) as Hand | "both";
  let upDown = store("ap-dir", "updown", ["up", "updown"]) === "updown";
  let oct = Number(store("ap-oct", "2", ["1", "2", "3", "4"]));
  let tempo = store("ap-tempo", "mid", Object.keys(TEMPI));
  let root: Tonic = { L: "C", alter: 0 };
  const [savedL, savedAlter] = store("ap-root", "C,0").split(",");
  if (savedL) root = { L: savedL, alter: Number(savedAlter) || 0 };

  let notes: Pitch[] = [], seq: Pitch[] = [], labelsRH: string[] = [], labelsLH: string[] = [], els: SVGElement[] = [];
  let practicing = false, idx = 0, mistakes = 0, wrongKey: number | null = null;
  let timers: ReturnType<typeof setTimeout>[] = [];
  const stats = makeStats($("stats"), "ap-best");
  const weak = weakTracker("ap-weak", "#wipe");

  const typeId = (): string => (mode === "arp" ? arpType : scaleKind);
  const typeName = (): string => (mode === "arp" ? ARP_TYPES.find((t) => t.id === arpType)!.name : SCALE_KINDS[scaleKind]);
  const perOct = (): number => (mode === "arp" ? ARP_TYPES.find((t) => t.id === arpType)!.steps.length + 1 : 7);
  const arpId = (): string => `${mode === "arp" ? "a" : "s"}-${root.L}${accText(root.alter) || "0"}-${typeId()}`;
  const rootName = (): string => nm(root.L + accText(root.alter));

  /** Chord tones or scale degrees, ascending, plus the numbers to show with each note.
   *  labelsRH is the only label list unless both hands are shown: then RH and LH get their own. */
  function build(): void {
    if (mode === "arp") notes = arpeggioNotes(rootPitch(root), arpType, oct);
    else notes = scaleRun(rootPitch(root), scaleKind, oct);
    if (!notes.length) return;
    if (mode === "arp") {
      labelsRH = hand === "lh" ? fingering(notes.length, perOct(), "lh").map(String) : fingering(notes.length, perOct(), "rh").map(String);
      labelsLH = hand === "both" ? fingering(notes.length, perOct(), "lh").map(String) : [];
    } else {
      labelsRH = hand === "lh"
        ? scaleFingering(scaleKind, root, "lh", notes.length).map(String)
        : scaleFingering(scaleKind, root, "rh", notes.length).map(String);
      labelsLH = hand === "both" ? scaleFingering(scaleKind, root, "lh", notes.length).map(String) : [];
      // without a standard row for the key, fall back to the scale degree numbers
      if (!labelsRH.length) labelsRH = notes.map((_, i) => degreeLabel(i));
    }
    seq = upDown ? notes.concat(notes.slice(0, -1).reverse()) : notes;
    const mirror = (a: string[]): string[] => (upDown && a.length ? a.concat(a.slice(0, -1).reverse()) : a);
    labelsRH = mirror(labelsRH);
    labelsLH = mirror(labelsLH);
    $("kbd").dataset.labels = JSON.stringify({ rh: labelsRH, lh: labelsLH });
  }

  function drawStaff(hl: number | null): void {
    // more notes need a wider staff; notes above the staff need headroom (ledger lines run high with 3-4 octaves)
    const topD = Math.max(...seq.map((p) => p.d));
    const st = staff($("sstaff"), { width: Math.max(STAFF_W, seq.length * 24), pad: 40, above: Math.max(0, (topD - 44) * 8) });
    els = [];
    const x0 = st.x + 10, span = STAFF_W - 30 - x0;
    const both = hand === "both";
    seq.forEach((p, i) => {
      const cls = hl === i ? "hl" : practicing && i < idx ? "dim" : practicing && i === idx ? "next" : "";
      const x = x0 + (i * span) / Math.max(1, seq.length - 1);
      const y = st.y(p.d);
      const g = st.note(p, x, { cls });
      // the number next to the head: a finger for arpeggios, a degree for scales.
      // With both hands the right hand sits above the head and the left hand below it.
      if (both) {
        if (labelsRH[i]) g.append(el("text", { x: x + 15, y: y - 12, class: "fing rh" }, labelsRH[i]));
        if (labelsLH[i]) g.append(el("text", { x: x + 15, y: y + 20, class: "fing lh" }, labelsLH[i]));
      } else if (labelsRH[i]) {
        g.append(el("text", { x: x + 15, y: y + 5, class: "fing" }, labelsRH[i]));
      }
      els.push(g);
    });
  }

  function kbdMarks(): Record<number, { cls?: string; label?: string; label2?: string }> {
    const stored = JSON.parse($("kbd").dataset.labels || "{}") as { rh?: string[]; lh?: string[] };
    const rh = stored.rh || [], lh = stored.lh || [];
    const map: Record<number, { cls?: string; label?: string; label2?: string }> = {};
    notes.forEach((p, i) => {
      if (!map[midi(p)]) map[midi(p)] = { cls: i === 0 ? "tonic" : "scale", label: rh[i], label2: lh[i] };
    });
    if (practicing) {
      // while practising the colours only tell you where you are
      seq.forEach((p, i) => {
        const m = midi(p);
        if (i < idx) map[m] = { cls: "good" };
        else if (i === idx) map[m] = { cls: "tonic", label: map[m]?.label, label2: map[m]?.label2 };
        else if (map[m]) map[m] = { label: map[m].label, label2: map[m].label2 };
      });
      if (wrongKey != null) map[wrongKey] = { cls: "bad" };
    }
    return map;
  }

  function redraw(hl: number | null = null): void {
    drawStaff(hl);
    // the drawn keyboard grows upward with the run so every note stays visible
    const kbdTop = Math.max(LOW + 12, midi(seq[seq.length - 1]));
    keyboard($("kbd"), onKey, { low: LOW, high: kbdTop }).mark(kbdMarks());
    const noun = mode === "arp" ? "arpeggio" : "toonladder";
    if (practicing) {
      $("progress").textContent = `Noot ${Math.min(idx + 1, seq.length)} van ${seq.length}. ${mistakes ? `${mistakes} ${mistakes === 1 ? "fout" : "fouten"}.` : "Foutloos tot nu toe."}`;
    } else {
      $("progress").textContent = `${rootName()} ${typeName()}: ${seq.length} noten${upDown ? " omhoog en omlaag" : " omhoog"}. De nummers zijn de vingers.`;
    }
    $("practice").textContent = practicing ? "■ Stop" : "▶ Oefenen";
    $("listen").disabled = practicing;
    ($("root") as HTMLSelectElement).disabled = practicing;
    ($("type") as HTMLElement).style.opacity = practicing ? "0.5" : "1";
  }

  function resetTimers(): void {
    timers.forEach(clearTimeout);
    timers = [];
    stopSound();
    wrongKey = null;
  }

  function stop(): void {
    practicing = false;
    idx = 0;
    mistakes = 0;
    resetTimers();
    redraw();
  }

  function listen(): void {
    if (practicing) return;
    resetTimers();
    playSequence(seq, TEMPI[tempo]);
    seq.forEach((_, i) => {
      timers.push(setTimeout(() => redraw(i), 120 + i * TEMPI[tempo] * 1000));
    });
    timers.push(setTimeout(() => redraw(null), 120 + seq.length * TEMPI[tempo] * 1000 + 900));
  }

  function input(m: number): void {
    if (!practicing || seq[idx] == null) return;
    playMidi(m, 0, 0.8, 0.4);
    if (m === midi(seq[idx])) {
      wrongKey = null;
      idx++;
      if (idx >= seq.length) {
        const ok = mistakes === 0;
        practicing = false;
        stats.record(ok);
        weak.track(arpId(), ok);
        redraw();
        feedback($("fb"), ok, ok ? "Foutloos!" : `${mistakes} ${mistakes === 1 ? "fout" : "fouten"}.`,
          ok
            ? "Mooi. Probeer nu de andere hand, een andere toonsoort of een moeilijker soort."
            : "Tip: speel langzaam en kijk naar de nummers bij de noten. De duim (1) wendt onder bij elke octaafnoot.",
          stop);
        return;
      }
    } else {
      mistakes++;
      wrongKey = m;
    }
    redraw();
  }

  function onKey(m: number): void {
    if (practicing) input(m);
    else playMidi(m, 0, 0.9, 0.4);
  }

  /** Fills the type toggle for the current mode and rebuilds the root menu around it. */
  function fillTypes(): void {
    const kinds = mode === "arp"
      ? ARP_TYPES.map((t) => ({ v: t.id, label: t.name[0].toUpperCase() + t.name.slice(1) }))
      : Object.entries(SCALE_KINDS).map(([v, label]) => ({ v, label }));
    $("type").innerHTML = kinds.map((k) => `<button type="button" data-v="${k.v}">${k.label}</button>`).join("");
    $("typelab").textContent = mode === "arp" ? "Akkoord" : "Toonladder";
    $("type").setAttribute("aria-label", mode === "arp" ? "Soort akkoord" : "Soort toonladder");
    seg($("type"), typeId(), (v) => {
      if (mode === "arp") arpType = v; else scaleKind = v;
      save(mode === "arp" ? "ap-type" : "ap-kind", v);
      fillRoots();
    });
    fillRoots();
  }

  function fillRoots(): void {
    const sel = $("root") as HTMLSelectElement;
    const roots = mode === "arp" ? arpRoots(typeId()) : scaleRoots(typeId());
    if (!roots.some((t) => t.L === root.L && t.alter === root.alter)) root = roots[0];
    sel.innerHTML = roots.map((t) => `<option value="${t.L},${t.alter}">${nm(tonicName(t))}</option>`).join("");
    sel.value = `${root.L},${root.alter}`;
    build();
    redraw();
  }

  seg($("mode"), mode, (v) => { mode = v; save("ap-mode", v); fillTypes(); });
  seg($("hand"), hand, (v) => { hand = v as Hand | "both"; save("ap-hand", v); build(); redraw(); });
  seg($("dir"), upDown ? "updown" : "up", (v) => { upDown = v === "updown"; save("ap-dir", v); build(); redraw(); });
  seg($("oct"), String(oct), (v) => { oct = Number(v); save("ap-oct", v); build(); redraw(); });
  seg($("tempo"), tempo, (v) => { tempo = v; save("ap-tempo", v); });
  $("root").onchange = () => {
    const [L, alter] = ($("root") as HTMLSelectElement).value.split(",");
    root = { L, alter: Number(alter) || 0 };
    save("ap-root", `${root.L},${root.alter || 0}`);
    build();
    redraw();
  };
  $("listen").onclick = listen;
  $("practice").onclick = () => {
    if (practicing) return stop();
    resetTimers();
    practicing = true;
    idx = 0;
    mistakes = 0;
    $("fb").innerHTML = "";
    redraw();
  };
  $("midi").onclick = () => {
    const status = $("midistatus");
    status.textContent = "Verbinden…";
    connectMidi((m, on) => { if (on) onKey(m); })
      .then((msg) => (status.textContent = msg))
      .catch((e) => (status.textContent = String(e.message || e)));
  };
  if (!midiSupported()) $("midi").disabled = true;
  bindNames($("names"), () => redraw());
  fillTypes();
}
