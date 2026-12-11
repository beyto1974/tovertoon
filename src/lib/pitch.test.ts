// Tests are written against independent music-theory expectations (not against the implementation):
// a failure here means the lib broke, not that the test copied a bug.

import { describe, expect, it } from "vitest";
import { pitch, letterOf, octaveOf, midi, accText, pitchName, freq } from "./pitch";

describe("pitch conversions", () => {
  it("C4 is diatonic 28 and MIDI 60", () => {
    const c4 = pitch("C", 4);
    expect(c4).toEqual({ d: 28, alter: 0 });
    expect(midi(c4)).toBe(60);
  });
  it("letter and octave round-trip through the diatonic number", () => {
    for (let d = 7; d < 42; d++) {
      const p = { d, alter: 0 };
      expect(pitch(letterOf(p), octaveOf(p)).d).toBe(d);
    }
  });
  it("A4 = MIDI 69 sounds at 440 Hz", () => {
    expect(midi(pitch("A", 4))).toBe(69);
    expect(freq(69)).toBeCloseTo(440, 6);
  });
  it("an octave on the keyboard is 12 semitones", () => {
    expect(midi(pitch("C", 5)) - midi(pitch("C", 4))).toBe(12);
  });
  it("accidentals get text symbols", () => {
    expect(accText(1)).toBe("♯");
    expect(accText(-1)).toBe("♭");
    expect(accText(0)).toBe("");
  });
  it("names default to Do Re Mi and keep the accidental", () => {
    expect(pitchName(pitch("F", 4, 1))).toBe("Fa♯");
    expect(pitchName(pitch("B", 4, -1))).toBe("Si♭");
  });
});
