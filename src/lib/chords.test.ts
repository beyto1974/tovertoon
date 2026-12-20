// Chord spelling and inversions, checked against independent music-theory expectations.

import { describe, expect, it } from "vitest";
import { CHORDS, byId, triad, triadInversion, figureOf, chordSymbol } from "./chords";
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

describe("figures", () => {
  it("names the three positions the figured-bass way: 5/3, 6/3, 6/4", () => {
    expect(figureOf(0)).toBe("5/3");
    expect(figureOf(1)).toBe("6/3");
    expect(figureOf(2)).toBe("6/4");
  });
});

describe("chord symbols", () => {
  it("a bare letter is a major chord, m makes it minor", () => {
    expect(chordSymbol(pitch("C", 4), byId.maj, 0)).toBe("C");
    expect(chordSymbol(pitch("E", 4), byId.min, 0)).toBe("Em");
    expect(chordSymbol(pitch("C", 4), byId.min, 0)).toBe("Cm");
  });
  it("dim and aug mark the other two triads", () => {
    expect(chordSymbol(pitch("B", 4), byId.dim, 0)).toBe("Bdim");
    expect(chordSymbol(pitch("C", 4), byId.aug, 0)).toBe("Caug");
  });
  it("the inversion goes behind a slash: C/E and G/D", () => {
    expect(chordSymbol(pitch("C", 4), byId.maj, 1)).toBe("C/E");
    expect(chordSymbol(pitch("G", 4), byId.maj, 2)).toBe("G/D");
    expect(chordSymbol(pitch("A", 4), byId.min, 1)).toBe("Am/C");
  });
  it("accidentals survive: B♭m and F♯", () => {
    expect(chordSymbol(pitch("B", 4, -1), byId.min, 0)).toBe("B♭m");
    expect(chordSymbol(pitch("F", 4, 1), byId.maj, 0)).toBe("F♯");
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
