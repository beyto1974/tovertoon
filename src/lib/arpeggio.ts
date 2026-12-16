// Arpeggios: the chord tones of a triad or seventh played one by one over two octaves,
// with one common fingering per hand. Roots sit between C3 and C4 so the whole
// two-octave arpeggio fits the drawn keyboard (C3..C6) and staff.

import { upper } from "./intervals";
import { midi } from "./pitch";
import type { Pitch } from "./pitch";
import { LETTERS } from "./names";
import { TONICS } from "./scales";
import type { Tonic } from "./scales";

export type Hand = "rh" | "lh";

export interface ArpType {
  id: string;
  name: string;
  /** Semitones of each stacked third, starting from the root. All chord tones are a third apart. */
  steps: number[];
}

/** The five arpeggio types. dom7 = the dominant seventh (major third, perfect fifth, minor seventh). */
export const ARP_TYPES: ArpType[] = [
  { id: "maj", name: "groot", steps: [4, 3] },
  { id: "min", name: "klein", steps: [3, 4] },
  { id: "dim", name: "verminderd", steps: [3, 3] },
  { id: "aug", name: "overmatig", steps: [4, 4] },
  { id: "dom7", name: "zevende", steps: [4, 3, 3] },
];

const rootD = (L: string): number => 21 + LETTERS.indexOf(L); // C3 is diatonic 21

/** The root of the arpeggio: the tonic placed in the C3..C4 octave. */
export const rootPitch = (t: Tonic): Pitch => ({ d: rootD(t.L), alter: t.alter });

/** The arpeggio's chord tones, ascending. Empty when a note would need a double accidental. */
export function arpeggioNotes(root: Pitch, typeId: string, octaves = 2): Pitch[] {
  const type = ARP_TYPES.find((t) => t.id === typeId);
  if (!type) return [];
  // Chord tones repeat per octave. The step back up to the root spans the remaining letters:
  // a fourth from the fifth (G->C), a second from the seventh (B->C).
  const topSemis = 12 - type.steps.reduce((a, b) => a + b, 0);
  const topSize = 8 - ((2 * type.steps.length) % 7);
  const cycle = [...type.steps.map((s) => ({ size: 3, semis: s })), { size: topSize, semis: topSemis }];
  const notes: Pitch[] = [root];
  for (let i = 0; i < octaves * cycle.length; i++) {
    const up = upper(notes[notes.length - 1], cycle[i % cycle.length]);
    if (!up) return [];
    notes.push(up);
  }
  return notes;
}

/** Roots offered in the menu: every tonic whose two-octave arpeggio spells and fits the keyboard. */
export function arpRoots(typeId: string): Tonic[] {
  return TONICS.filter((t) => {
    const root = rootPitch(t);
    const m = midi(root);
    return m >= 48 && m <= 60 && arpeggioNotes(root, typeId).length > 0;
  });
}

// One common fingering per hand. The right hand cycles 1-2-3 (1-2-3-4 for sevenths) and
// settles on finger 5 for triads; the left hand starts on 5, turns on the thumb at every
// octave root and continues 3-2 (4-3-2), ending on 1 — ready to turn around for the descent.
export function fingering(n: number, perOct: number, hand: Hand): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const inOct = i % perOct;
    if (hand === "rh") {
      out.push(i === n - 1 ? (perOct === 3 ? 5 : 1) : inOct === 0 ? 1 : inOct + 1);
    } else {
      out.push(inOct === 0 ? (i === 0 ? 5 : 1) : perOct + 1 - inOct);
    }
  }
  return out;
}
