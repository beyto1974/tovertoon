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

// ---- standard scale fingering ----
// One-octave ascending rows (thumb-on-white convention: the thumb never starts on or
// crosses onto a black key), per tonic spelling as [right hand, left hand].
// Harmonic and melodic minor use the natural minor rows; they are identical in most keys.
const MAJ_ROWS: Record<string, [string, string]> = {
  "C:0": ["12312345", "54321321"], "C:1": ["23123412", "32143213"], "C:-1": ["12312345", "43214321"],
  "D:0": ["12312345", "54321321"], "D:-1": ["23123412", "32143213"],
  "E:0": ["12312345", "54321321"], "E:-1": ["31234123", "32143213"],
  "F:0": ["12341234", "54321321"], "F:1": ["23412312", "43213214"],
  "G:0": ["12312345", "54321321"], "G:-1": ["23412312", "43213214"],
  "A:0": ["12312345", "54321321"], "A:-1": ["34123123", "32143213"], "A:1": ["41231234", "32143213"],
  "B:0": ["12312345", "43214321"], "B:-1": ["41231234", "32143213"],
};
const MIN_ROWS: Record<string, [string, string]> = {
  "C:0": ["12312345", "54321321"], "C:1": ["34123123", "32143213"], "C:-1": ["12312345", "43214321"],
  "D:0": ["12312345", "54321321"], "D:1": ["31234123", "21432132"], "D:-1": ["34123123", "32143213"],
  "E:0": ["12312345", "54321321"], "E:-1": ["31234123", "21432132"],
  "F:0": ["12341234", "54321321"], "F:1": ["23123123", "43213214"],
  "G:0": ["12312345", "54321321"], "G:-1": ["23123123", "43213214"], "G:1": ["34123123", "32132143"],
  "A:0": ["12312345", "54321321"], "A:-1": ["34123123", "32132143"], "A:1": ["21231234", "21321432"],
  "B:0": ["12312345", "43214321"], "B:-1": ["21231234", "21321432"],
};

/** Standard piano fingering for the first `n` notes of an ascending scale run.
 *  Two octaves (n = 15) are built from the one-octave row: the right hand plays its
 *  first seven fingers twice and lands finger `row[7]` on the top note, the left hand
 *  plays its first finger once and then its last seven fingers twice.
 *  Returns [] when no standard row exists for the key. */
export function scaleFingering(kind: string, tonic: Tonic, hand: "rh" | "lh", n: number): number[] {
  const row = (kind === "maj" ? MAJ_ROWS : MIN_ROWS)[`${tonic.L}:${tonic.alter}`];
  if (!row) return [];
  const oct = (hand === "rh" ? row[0] : row[1]).split("").map(Number);
  if (n <= 8) return oct.slice(0, n);
  const two = hand === "rh"
    ? oct.slice(0, 7).concat(oct.slice(0, 7), oct.slice(7))
    : oct.slice(0, 1).concat(oct.slice(1), oct.slice(1));
  return two.slice(0, n);
}
