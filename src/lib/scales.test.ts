// Key signatures, scale patterns and spelling, checked against music-theory tables.

import { describe, expect, it } from "vitest";
import { keyNames, splitName, SCALE_PATTERNS, scalePitches } from "./scales";
import { pitch, midi } from "./pitch";

describe("key names", () => {
  it("matches the circle of fifths for sharps", () => {
    expect(keyNames(0)).toEqual({ maj: "C", min: "A" });
    expect(keyNames(1)).toEqual({ maj: "G", min: "E" });
    expect(keyNames(7)).toEqual({ maj: "C♯", min: "A♯" });
  });
  it("matches the circle of fifths for flats", () => {
    expect(keyNames(-1)).toEqual({ maj: "F", min: "D" });
    expect(keyNames(-2)).toEqual({ maj: "B♭", min: "G" });
    expect(keyNames(-7)).toEqual({ maj: "C♭", min: "A♭" });
  });
  it("splits a key name into letter and accidental", () => {
    expect(splitName("B♭")).toEqual({ letter: "B", alter: -1 });
    expect(splitName("G")).toEqual({ letter: "G", alter: 0 });
  });
});

describe("scales", () => {
  it("C major is all natural, one letter per degree", () => {
    const ps = scalePitches(pitch("C", 4), "maj");
    expect(ps.map((p) => p.alter)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(midi(ps[7]) - midi(ps[0])).toBe(12);
  });
  it("G major has exactly one sharp (F♯)", () => {
    const ps = scalePitches(pitch("G", 4), "maj");
    const sharps = ps.filter((p) => p.alter === 1).map((p) => p.d % 7);
    expect(sharps).toEqual([3]); // F is letter index 3
  });
  it("harmonic minor keeps the raised seventh", () => {
    const ps = scalePitches(pitch("A", 4), "har");
    expect(midi(ps[6]) - midi(ps[0])).toBe(11); // G♯, a semitone below the octave
  });
  it("patterns are eight degrees ending on the octave", () => {
    for (const kind of Object.keys(SCALE_PATTERNS)) {
      const pat = SCALE_PATTERNS[kind];
      expect(pat).toHaveLength(8);
      expect(pat[0]).toBe(0);
      expect(pat[7]).toBe(12);
    }
  });
});
