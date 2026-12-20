// Chord spelling and inversions, checked against independent music-theory expectations.

import { describe, expect, it } from "vitest";
import { CHORDS, byId, triad, triadInversion } from "./chords";
import { pitch, midi } from "./pitch";

describe("triad", () => {
  it("C groot is C E G", () => {
    const notes = triad(pitch("C", 4), byId.maj);
    expect(notes!.map((p) => midi(p))).toEqual([60, 64, 67]);
  });
  it("spells every chord with at most single accidentals on natural roots", () => {
    for (const ch of CHORDS) {
      const notes = triad(pitch("C", 4), ch);
      expect(notes!.every((p) => Math.abs(p.alter) <= 1)).toBe(true);
    }
  });
});

describe("triadInversion", () => {
  it("grondvorm keeps the root at the bottom", () => {
    const notes = triad(pitch("C", 4), byId.maj)!;
    expect(triadInversion(notes, 0).map((p) => midi(p))).toEqual([60, 64, 67]);
  });
  it("eerste omkering moves the root up an octave: E G C", () => {
    const notes = triad(pitch("C", 4), byId.maj)!;
    expect(triadInversion(notes, 1).map((p) => midi(p))).toEqual([64, 67, 72]);
  });
  it("tweede omkering moves root and third up: G C E", () => {
    const notes = triad(pitch("C", 4), byId.maj)!;
    expect(triadInversion(notes, 2).map((p) => midi(p))).toEqual([67, 72, 76]);
  });
  it("keeps the spelling: every inversion of B♭ groot is still B♭ D F", () => {
    const notes = triad(pitch("B", 4, -1), byId.maj)!;
    const spelled = notes.map((p) => `${p.d % 7}:${p.alter}`).sort();
    for (const inv of [1, 2]) {
      const invNotes = triadInversion(notes, inv);
      expect(invNotes.map((p) => `${p.d % 7}:${p.alter}`).sort()).toEqual(spelled);
      expect(invNotes.map((p) => midi(p))).toEqual([...invNotes.map((p) => midi(p))].sort((a, b) => a - b)); // ascending
    }
  });
});
