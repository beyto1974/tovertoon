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

describe("scaleRun and degree labels", () => {
  it("C major over two octaves is 15 natural notes from C3 to C5", async () => {
    const { scaleRun, degreeLabel } = await import("./scales");
    const { rootPitch } = await import("./arpeggio");
    const run = scaleRun(rootPitch({ L: "C", alter: 0 }), "maj");
    expect(run.map((p) => midi(p))).toEqual([48, 50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69, 71, 72]);
    expect(run.map((p) => p.alter)).toEqual(Array(15).fill(0));
    expect(run.map((_, i) => degreeLabel(i))).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "2", "3", "4", "5", "6", "7", "8"]);
  });
  it("B♭ harmonic minor keeps G♭ as sixth and the raised seventh through both octaves", async () => {
    const { scaleRun } = await import("./scales");
    const { rootPitch } = await import("./arpeggio");
    const run = scaleRun(rootPitch({ L: "B", alter: -1 }), "har");
    expect(run.map((p) => midi(p))).toEqual([58, 60, 61, 63, 65, 66, 69, 70, 72, 73, 75, 77, 78, 81, 82]);
    expect(run.map((p) => p.alter)).toEqual([-1, 0, -1, -1, 0, -1, 0, -1, 0, -1, -1, 0, -1, 0, -1]);
  });
  it("only offers roots whose two-octave scale spells and fits the keyboard", async () => {
    const { scaleRoots, scaleRun } = await import("./scales");
    const { rootPitch } = await import("./arpeggio");
    for (const kind of ["maj", "nat", "har", "mel"]) {
      // D♯ major, harmonic and melodic minor need double accidentals; D♯ natural minor does not.
      expect(scaleRoots(kind).some((t) => t.L === "D" && t.alter === 1)).toBe(kind === "nat");
      for (const t of scaleRoots(kind)) {
        const run = scaleRun(rootPitch(t), kind);
        expect(midi(run[0])).toBeGreaterThanOrEqual(48);
        expect(midi(run[run.length - 1])).toBeLessThanOrEqual(84);
      }
    }
  });
});

describe("scaleFingering", () => {
  it("a one-octave run is eight notes with the plain row as fingering", async () => {
    const { scaleRun, scaleFingering } = await import("./scales");
    const { rootPitch } = await import("./arpeggio");
    const run = scaleRun(rootPitch({ L: "C", alter: 0 }), "maj", 1);
    expect(run.map((p) => midi(p))).toEqual([48, 50, 52, 53, 55, 57, 59, 60]);
    expect(scaleFingering("maj", { L: "C", alter: 0 }, "rh", 8)).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
    expect(scaleFingering("maj", { L: "C", alter: 0 }, "lh", 8)).toEqual([5, 4, 3, 2, 1, 3, 2, 1]);
  });
  it("C major right hand over two octaves: 1231234 twice, top note on 5", async () => {
    const { scaleFingering } = await import("./scales");
    expect(scaleFingering("maj", { L: "C", alter: 0 }, "rh", 15)).toEqual(
      [1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5]);
  });
  it("C major left hand over two octaves: 5, then 4321321 twice", async () => {
    const { scaleFingering } = await import("./scales");
    expect(scaleFingering("maj", { L: "C", alter: 0 }, "lh", 15)).toEqual(
      [5, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1]);
  });
  it("B♭ major starts on 4 (right) and 3 (left), thumb on the white keys C and F", async () => {
    const { scaleFingering } = await import("./scales");
    expect(scaleFingering("maj", { L: "B", alter: -1 }, "rh", 15)).toEqual(
      [4, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4]);
    expect(scaleFingering("maj", { L: "B", alter: -1 }, "lh", 15)).toEqual(
      [3, 2, 1, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3]);
  });
  it("E♭ major right hand starts on 3", async () => {
    const { scaleFingering } = await import("./scales");
    expect(scaleFingering("maj", { L: "E", alter: -1 }, "rh", 8)).toEqual(
      [3, 1, 2, 3, 4, 1, 2, 3]);
  });
  it("minor keys have their own rows (E♭ minor left hand differs from E♭ major)", async () => {
    const { scaleFingering } = await import("./scales");
    expect(scaleFingering("nat", { L: "E", alter: -1 }, "lh", 8)).toEqual(
      [2, 1, 4, 3, 2, 1, 3, 2]);
  });
  it("three and four octaves keep repeating the octave cycle", async () => {
    const { scaleFingering } = await import("./scales");
    expect(scaleFingering("maj", { L: "C", alter: 0 }, "rh", 29)).toEqual(
      [1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 5]);
    expect(scaleFingering("maj", { L: "C", alter: 0 }, "lh", 29)).toEqual(
      [5, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1]);
    expect(scaleFingering("maj", { L: "B", alter: -1 }, "rh", 22)).toEqual(
      [4, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4, 1, 2, 3, 1, 2, 3, 4]);
  });
  it("every offered root of every kind has a standard fingering that never starts on a black key with the thumb", async () => {
    const { scaleFingering, scaleRoots } = await import("./scales");
    const BLACK_PC = [1, 3, 6, 8, 10];
    const { rootPitch } = await import("./arpeggio");
    for (const kind of ["maj", "nat", "har", "mel"]) {
      for (const t of scaleRoots(kind)) {
        for (const hand of ["rh", "lh"] as const) {
          for (const n of [8, 15, 22, 29]) {
            const f = scaleFingering(kind, t, hand, n);
            expect(f, `${kind} ${t.L}${t.alter} ${hand} n=${n}`).toHaveLength(n);
            expect(f.every((x) => x >= 1 && x <= 5), `${kind} ${t.L}${t.alter} ${hand} n=${n}`).toBe(true);
            if (BLACK_PC.includes(midi(rootPitch(t)) % 12)) expect(f[0], `${kind} ${t.L}${t.alter} ${hand}`).not.toBe(1);
          }
        }
      }
    }
  });
});
