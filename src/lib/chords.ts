// Shared chord helpers for the Akkoorden pages: the four triads and their correct spelling.
// A triad stacks two thirds on a root; the chord type is which two thirds those are.
import { upper } from "./intervals";
import { letterOf, accText } from "./pitch";
import type { Pitch } from "./pitch";

export interface Chord { id: string; name: string; third: { size: number; semis: number }; fifth: { size: number; semis: number }; text: string; }

export const CHORDS: Chord[] = [
  { id: "maj", name: "groot", third: { size: 3, semis: 4 }, fifth: { size: 5, semis: 7 }, text: "grote terts + kleine terts" },
  { id: "min", name: "klein", third: { size: 3, semis: 3 }, fifth: { size: 5, semis: 7 }, text: "kleine terts + grote terts" },
  { id: "dim", name: "verminderd", third: { size: 3, semis: 3 }, fifth: { size: 5, semis: 6 }, text: "kleine terts + kleine terts" },
  { id: "aug", name: "overmatig", third: { size: 3, semis: 4 }, fifth: { size: 5, semis: 8 }, text: "grote terts + grote terts" },
];
export const byId: Record<string, Chord> = Object.fromEntries(CHORDS.map((c) => [c.id, c]));

/** The three pitches of the triad on `root`; null when a note would need a double accidental. */
export function triad(root: Pitch, ch: Chord): Pitch[] | null {
  const third = upper(root, ch.third);
  const fifth = upper(root, ch.fifth);
  if (!third || !fifth) return null;
  return [root, third, fifth];
}

/** An inversion of an ascending triad: 0 = grondvorm, 1 = eerste omkering (the third at the
 *  bottom), 2 = tweede omkering (the fifth at the bottom). The lower notes move up an octave,
 *  which keeps every note's spelling intact; the result stays ascending. */
export function triadInversion(notes: [Pitch, Pitch, Pitch] | Pitch[], inv: number): Pitch[] {
  return notes.slice(inv).concat(notes.slice(0, inv).map((p) => ({ d: p.d + 7, alter: p.alter })));
}

/** The figured-bass number of a triad position: 5/3 = grondvorm, 6/3 = eerste omkering
 *  (usually shortened to 6), 6/4 = tweede omkering. */
export function figureOf(inv: number): string {
  return ["5/3", "6/3", "6/4"][inv] ?? "";
}

const SUFFIX: Record<string, string> = { maj: "", min: "m", dim: "dim", aug: "aug" };

/** The chord symbol as musicians write it: a bare capital letter for major, `m` for minor
 *  (Em), `dim` and `aug` for the others; an inversion goes behind a slash (C/E = a C chord
 *  with E at the bottom). null when the chord needs a double accidental. */
export function chordSymbol(root: Pitch, ch: Chord, inv: number): string | null {
  const notes = triad(root, ch);
  if (!notes) return null;
  const bass = triadInversion(notes, inv)[0];
  return letterOf(root) + accText(root.alter) + SUFFIX[ch.id] + (inv ? "/" + letterOf(bass) + accText(bass.alter) : "");
}
