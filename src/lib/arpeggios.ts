// Arpeggio's oefenen: explore and play along with arpeggios on the /arpeggios page.
// Every DOM id it uses lives in src/pages/arpeggios.astro. A real MIDI keyboard can play
// along (src/lib/midi.ts); the on-screen keyboard works without one.

import { $, save, store } from "./dom";
import { bindNames, nm } from "./names";
import { accText, letterOf, midi } from "./pitch";
import type { Pitch } from "./pitch";
import { playMidi, playSequence, stopSound } from "./audio";
import { keyboard } from "./keyboard";
import { staff } from "./staff";
import { feedback, makeStats, seg, weakTracker } from "./practice";
import { ARP_TYPES, arpeggioNotes, arpRoots, fingering, rootPitch } from "./arpeggio";
import type { Hand } from "./arpeggio";
import { tonicName } from "./scales";
import type { Tonic } from "./scales";
import { connectMidi, midiSupported } from "./midi";

const LOW = 48, HIGH = 84; // the keyboard drawing spans C3..C6
const STAFF_W = 640;

export function initArpeggios(): void {
  const TYPE_IDS = ARP_TYPES.map((t) => t.id);
  const TEMPI: Record<string, number> = { slow: 0.6, mid: 0.42, fast: 0.28 };

  let typeId = store("ap-type", "maj", TYPE_IDS);
  let hand = store("ap-hand", "rh", ["rh", "lh"]) as Hand;
  let upDown = store("ap-dir", "updown", ["up", "updown"]) === "updown";
  let tempo = store("ap-tempo", "mid", Object.keys(TEMPI));
  let root: Tonic = { L: "C", alter: 0 };
  const [savedL, savedAlter] = store("ap-root", "C,0").split(",");
  if (savedL) root = { L: savedL, alter: Number(savedAlter) || 0 };

  let notes: Pitch[] = [], seq: Pitch[] = [], els: SVGElement[] = [];
  let practicing = false, idx = 0, mistakes = 0, wrongKey: number | null = null;
  let timers: ReturnType<typeof setTimeout>[] = [];
  const stats = makeStats($("stats"), "ap-best");
  const weak = weakTracker("ap-weak", "#wipe");

  const perOct = (): number => ARP_TYPES.find((t) => t.id === typeId)!.steps.length + 1;
  const arpId = (): string => `${root.L}${accText(root.alter) || "0"}-${typeId}`;

  /** Ascending chord tones plus their fingers; the exercise adds the mirrored descent. */
  function build(): void {
    notes = arpeggioNotes(rootPitch(root), typeId);
    if (!notes.length) return;
    const fingers = fingering(notes.length, perOct(), hand);
    seq = upDown ? notes.concat(notes.slice(0, -1).reverse()) : notes;
    $("kbd").dataset.fingers = JSON.stringify(fingers);
    $("kbd").dataset.seqFingers = JSON.stringify(upDown ? fingers.concat(fingers.slice(0, -1).reverse()) : fingers);
  }

  function drawStaff(hl: number | null): void {
    const st = staff($("sstaff"), { width: STAFF_W, pad: 40 });
    els = [];
    const x0 = st.x + 10, span = STAFF_W - 30 - x0;
    seq.forEach((p, i) => {
      const cls = hl === i ? "hl" : practicing && i < idx ? "dim" : practicing && i === idx ? "next" : "";
      els.push(st.note(p, x0 + (i * span) / Math.max(1, seq.length - 1), { cls }));
    });
  }

  function kbdMarks(): Record<number, { cls?: string; label?: string }> {
    const fingers = JSON.parse($("kbd").dataset.fingers || "[]") as number[];
    const map: Record<number, { cls?: string; label?: string }> = {};
    notes.forEach((p, i) => {
      if (!map[midi(p)]) map[midi(p)] = { cls: i === 0 ? "tonic" : "scale", label: String(fingers[i]) };
    });
    if (practicing) {
      // while practising the colours only tell you where you are
      seq.forEach((p, i) => {
        const m = midi(p);
        if (i < idx) map[m] = { cls: "good" };
        else if (i === idx) map[m] = { cls: "tonic", label: map[m]?.label };
        else if (map[m]) map[m] = { label: map[m].label };
      });
      if (wrongKey != null) map[wrongKey] = { cls: "bad" };
    }
    return map;
  }

  function redraw(hl: number | null = null): void {
    drawStaff(hl);
    keyboard($("kbd"), onKey, { low: LOW, high: HIGH }).mark(kbdMarks());
    if (practicing) {
      $("progress").textContent = `Noot ${Math.min(idx + 1, seq.length)} van ${seq.length}. ${mistakes ? `${mistakes} ${mistakes === 1 ? "fout" : "fouten"}.` : "Foutloos tot nu toe."}`;
    } else {
      $("progress").textContent = `${nm(root.L + accText(root.alter))} ${ARP_TYPES.find((t) => t.id === typeId)!.name}: ${notes.length} noten${upDown ? " omhoog en omlaag" : " omhoog"}.`;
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
            ? "Mooi. Probeer nu de andere hand, een andere toonsoort of de zevende."
            : "Tip: speel langzaam en kijk naar de vingernummers op het klavier. De duim (1) wendt onder bij elke octaafnoot.",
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

  function fillRoots(): void {
    const sel = $("root") as HTMLSelectElement;
    const roots = arpRoots(typeId);
    if (!roots.some((t) => t.L === root.L && t.alter === root.alter)) root = roots[0];
    sel.innerHTML = roots.map((t) => `<option value="${t.L},${t.alter}">${nm(tonicName(t))}</option>`).join("");
    sel.value = `${root.L},${root.alter}`;
    build();
    redraw();
  }

  seg($("type"), typeId, (v) => { typeId = v; save("ap-type", v); fillRoots(); });
  seg($("hand"), hand, (v) => { hand = v as Hand; save("ap-hand", v); build(); redraw(); });
  seg($("dir"), upDown ? "updown" : "up", (v) => { upDown = v === "updown"; save("ap-dir", v); build(); redraw(); });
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
  fillRoots();
}
