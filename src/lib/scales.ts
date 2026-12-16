// Keys and scales: names for a key signature, scale patterns and correctly spelled scale pitches,
// plus the spelling helpers shared by the scale-building pages.
import { LETTERS, nm } from "./names";
import { midi, accText, letterOf } from "./pitch";
import type { Pitch } from "./pitch";

export interface Tonic { L: string; alter: number; }

export const KIND_NAME: Record<string, string> = { maj: "groot", nat: "natuurlijk klein", har: "harmonisch klein", mel: "melodisch klein" };
export const stepLabel = (s: number): string => (s === 1 ? "h" : s === 2 ? "H" : "1½");

// ---- keys ----
const MAJ_S = ["C", "G", "D", "A", "E", "B", "F♯", "C♯"], MIN_S = ["A", "E", "B", "F♯", "C♯", "G♯", "D♯", "A♯"];
const MAJ_F = ["C", "F", "B♭", "E♭", "A♭", "D♭", "G♭", "C♭"], MIN_F = ["A", "D", "G", "C", "F", "B♭", "E♭", "A♭"];
/** Key names for a signature: v > 0 sharps, v < 0 flats. */
export const keyNames = (v: number): Record<string, string> => (v >= 0 ? { maj: MAJ_S[v], min: MIN_S[v] } : { maj: MAJ_F[-v], min: MIN_F[-v] });
export const splitName = (n: string): { letter: string; alter: number } => ({ letter: n[0], alter: n.endsWith("♯") ? 1 : n.endsWith("♭") ? -1 : 0 });

// ---- scales ----
export const SCALE_PATTERNS: Record<string, number[]> = {
  maj: [0, 2, 4, 5, 7, 9, 11, 12],
  nat: [0, 2, 3, 5, 7, 8, 10, 12],
  har: [0, 2, 3, 5, 7, 8, 11, 12],
  mel: [0, 2, 3, 5, 7, 9, 11, 12],
};
const semisOf = (p: Pitch) => [0, 2, 4, 5, 7, 9, 11][((p.d % 7) + 7) % 7] + 12 * Math.floor(p.d / 7);
/** Eight pitches of a scale starting on tonic (spelled correctly, one letter per degree). */
export function scalePitches(tonic: Pitch, kind: string): Pitch[] {
  const base = semisOf(tonic) + tonic.alter;
  return SCALE_PATTERNS[kind].map((s, i) => {
    const d = tonic.d + i;
    return { d, alter: base + s - semisOf({ d } as Pitch) };
  });
}

// Valid tonics: every degree can be spelled with at most one accidental.
export const TONICS: Tonic[] = [];
for (const L of LETTERS) for (const alter of [-1, 0, 1]) TONICS.push({ L, alter });
export const tonicName = (t: Tonic): string => t.L + accText(t.alter);
export const tonicPitch = (t: Tonic): Pitch => {
  let p = { d: 28 + LETTERS.indexOf(t.L), alter: t.alter };
  if (midi(p) < 60) p = { d: p.d + 7, alter: p.alter };
  return p;
};
export const valid = (t: Tonic, kind: string): boolean => scalePitches(tonicPitch(t), kind).every((p) => Math.abs(p.alter) <= 1) && midi(tonicPitch(t)) + 12 <= 84;
export const tonicsFor = (kind: string): Tonic[] => TONICS.filter((t) => valid(t, kind));

export const spell = (p: Pitch): string => nm(letterOf(p) + accText(p.alter));
export const patternText = (k: string): string => SCALE_PATTERNS[k].slice(1).map((v, i) => stepLabel(v - SCALE_PATTERNS[k][i])).join(" ");

// ---- two-octave scale runs for the practice page ----
/** Two octaves of a scale from `root`: the spelled octave plus its continuation. */
export function scaleRun(root: Pitch, kind: string, octaves = 2): Pitch[] {
  const first = scalePitches(root, kind);
  const rest: Pitch[] = [];
  for (let o = 1; o < octaves; o++) {
    rest.push(...first.slice(1, 7).map((p) => ({ d: p.d + 7 * o, alter: p.alter })));
    rest.push({ d: root.d + 7 * (o + 1), alter: root.alter });
  }
  return first.concat(rest);
}
/** Scale degree of the note at position i in a run: 1..7, with 8 on every octave top. */
export const degreeLabel = (i: number): string => (i === 0 ? "1" : i % 7 === 0 ? "8" : String((i % 7) + 1));
/** Roots offered for scales: every tonic whose two-octave run spells and fits C3..C6. */
export function scaleRoots(kind: string): Tonic[] {
  return TONICS.filter((t) => {
    const root: Pitch = { d: 21 + LETTERS.indexOf(t.L), alter: t.alter };
    const m = midi(root);
    return m >= 48 && m <= 60 && scalePitches(root, kind).every((p) => Math.abs(p.alter) <= 1);
  });
}
