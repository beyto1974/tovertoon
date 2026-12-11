// Pitches and their conversions: diatonic position, MIDI number, name and frequency.

import { LETTERS, nm } from "./names";

/** A pitch: d = diatonic number (octave*7 + letter index, C4 = 28), alter = -1, 0 or 1. */
export interface Pitch { d: number; alter: number; }
export const SEMI: number[] = [0, 2, 4, 5, 7, 9, 11];

// A pitch is {d, alter}: d = diatonic number (octave*7 + letter index, C4 = 28), alter = -1, 0 or 1.
export const pitch = (letter: string, octave: number, alter = 0): Pitch => ({ d: octave * 7 + LETTERS.indexOf(letter), alter });
export const letterOf = (p: Pitch): string => LETTERS[((p.d % 7) + 7) % 7];
export const octaveOf = (p: Pitch): number => Math.floor(p.d / 7);
export const midi = (p: Pitch): number => 12 * (octaveOf(p) + 1) + SEMI[((p.d % 7) + 7) % 7] + p.alter;
export const accText = (alter: number): string => (alter > 0 ? "♯" : alter < 0 ? "♭" : "");
export const pitchName = (p: Pitch): string => nm(letterOf(p) + accText(p.alter));
export const freq = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
