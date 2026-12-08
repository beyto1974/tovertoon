// Shared chord helpers for the Akkoorden pages: the four triads and their correct spelling.
// A triad stacks two thirds on a root; the chord type is which two thirds those are.
import { upper } from "./intervals.js";

export const CHORDS = [
  { id: "maj", name: "groot", third: { size: 3, semis: 4 }, fifth: { size: 5, semis: 7 }, text: "grote terts + kleine terts" },
  { id: "min", name: "klein", third: { size: 3, semis: 3 }, fifth: { size: 5, semis: 7 }, text: "kleine terts + grote terts" },
  { id: "dim", name: "verminderd", third: { size: 3, semis: 3 }, fifth: { size: 5, semis: 6 }, text: "kleine terts + kleine terts" },
  { id: "aug", name: "overmatig", third: { size: 3, semis: 4 }, fifth: { size: 5, semis: 8 }, text: "grote terts + grote terts" },
];
export const byId = Object.fromEntries(CHORDS.map((c) => [c.id, c]));

/** The three pitches of the triad on `root`; null when a note would need a double accidental. */
export function triad(root, ch) {
  const third = upper(root, ch.third);
  const fifth = upper(root, ch.fifth);
  if (!third || !fifth) return null;
  return [root, third, fifth];
}
