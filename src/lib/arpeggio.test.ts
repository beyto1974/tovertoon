// Arpeggio generation and fingering, checked against independent music-theory expectations.
// Root octave: C3 (MIDI 48) to C4, so a two-octave arpeggio always ends at or below C6 (MIDI 84).

import { describe, expect, it } from "vitest";
import { ARP_TYPES, arpRoots, rootPitch, arpeggioNotes, fingering } from "./arpeggio";
import { midi } from "./pitch";

describe("arpeggio notes", () => {
  it("C major over two octaves is C E G C E G C, all natural", () => {
    const notes = arpeggioNotes(rootPitch({ L: "C", alter: 0 }), "maj");
    expect(notes.map((p) => midi(p))).toEqual([48, 52, 55, 60, 64, 67, 72]);
    expect(notes.map((p) => p.alter)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
  it("A minor keeps its spelling (A C E A C E A)", () => {
    const notes = arpeggioNotes(rootPitch({ L: "A", alter: 0 }), "min");
    expect(notes.map((p) => midi(p))).toEqual([57, 60, 64, 69, 72, 76, 81]);
    expect(notes.map((p) => p.alter)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
  it("B♭ major puts the flat on every B, other notes natural", () => {
    const notes = arpeggioNotes(rootPitch({ L: "B", alter: -1 }), "maj");
    expect(notes.map((p) => midi(p))).toEqual([58, 62, 65, 70, 74, 77, 82]);
    expect(notes.map((p) => p.alter)).toEqual([-1, 0, 0, -1, 0, 0, -1]);
  });
  it("the dominant seventh on C is nine notes ending two octaves up, with B♭", () => {
    const notes = arpeggioNotes(rootPitch({ L: "C", alter: 0 }), "dom7");
    expect(notes).toHaveLength(9);
    expect(notes.map((p) => midi(p))).toEqual([48, 52, 55, 58, 60, 64, 67, 70, 72]);
    expect(notes[3].alter).toBe(-1); // B♭3
    expect(notes[7].alter).toBe(-1); // B♭4
  });
  it("C dominant seventh over four octaves is seventeen notes ending on C7", () => {
    const notes = arpeggioNotes(rootPitch({ L: "C", alter: 0 }), "dom7", 4);
    expect(notes).toHaveLength(17);
    expect(midi(notes[16])).toBe(96);
    expect(fingering(17, 4, "rh")).toHaveLength(17);
    expect(fingering(17, 4, "lh")).toHaveLength(17);
  });
  it("returns no notes when spelling needs a double accidental", () => {
    expect(arpeggioNotes(rootPitch({ L: "A", alter: 1 }), "aug")).toEqual([]); // A♯ C𝄪 …
    expect(arpeggioNotes(rootPitch({ L: "D", alter: 1 }), "maj")).toEqual([]); // D♯ F𝄪 …
  });
  it("only offers roots whose full arpeggio fits the keyboard C3..C6", () => {
    for (const type of ARP_TYPES) {
      for (const t of arpRoots(type.id)) {
        const notes = arpeggioNotes(rootPitch(t), type.id);
        expect(notes.length).toBeGreaterThan(0);
        expect(midi(notes[0])).toBeGreaterThanOrEqual(48);
        expect(midi(notes[notes.length - 1])).toBeLessThanOrEqual(84);
      }
    }
  });
});

describe("one octave", () => {
  it("C major one octave is four notes ending on C4", () => {
    const notes = arpeggioNotes(rootPitch({ L: "C", alter: 0 }), "maj", 1);
    expect(notes.map((p) => midi(p))).toEqual([48, 52, 55, 60]);
  });
  it("C dominant seventh one octave is five notes ending on C4", () => {
    const notes = arpeggioNotes(rootPitch({ L: "C", alter: 0 }), "dom7", 1);
    expect(notes.map((p) => midi(p))).toEqual([48, 52, 55, 58, 60]);
  });
  it("one-octave fingerings stay standard: RH triad 1-2-3-5, LH 5-3-2-1", () => {
    expect(fingering(4, 3, "rh")).toEqual([1, 2, 3, 5]);
    expect(fingering(4, 3, "lh")).toEqual([5, 3, 2, 1]);
    expect(fingering(5, 4, "lh")).toEqual([5, 4, 3, 2, 1]);
  });
});

describe("fingering", () => {
  it("right hand triad cycles 1-2-3 and ends on 5", () => {
    expect(fingering(7, 3, "rh")).toEqual([1, 2, 3, 1, 2, 3, 5]);
  });
  it("left hand triad cycles 5-3-2 and ends on 1", () => {
    expect(fingering(7, 3, "lh")).toEqual([5, 3, 2, 1, 3, 2, 1]);
  });
  it("right hand seventh cycles 1-2-3-4 and ends on 1", () => {
    expect(fingering(9, 4, "rh")).toEqual([1, 2, 3, 4, 1, 2, 3, 4, 1]);
  });
  it("left hand seventh cycles 5-4-3-2 and ends on 1", () => {
    expect(fingering(9, 4, "lh")).toEqual([5, 4, 3, 2, 1, 4, 3, 2, 1]);
  });
});
