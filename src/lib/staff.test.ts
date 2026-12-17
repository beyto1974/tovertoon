// SVG staff drawing, checked structurally (lines, clef, notes) rather than visually.

import { describe, expect, it } from "vitest";
import { staff, yOf, GAP, STAFF_BOTTOM, accGlyph } from "./staff";
import { pitch } from "./pitch";

describe("staff", () => {
  it("draws five lines plus a clef", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as SVGSVGElement;
    staff(svg, { clef: "treble" });
    const lines = svg.querySelectorAll("line.line");
    expect(lines.length).toBe(6); // 5 staff lines + the vertical bar on the left
    expect(svg.querySelectorAll("text").length).toBe(1);
  });
  it("places the bottom staff line at the clef's bottom note", () => {
    expect(yOf("treble", 30)).toBe(STAFF_BOTTOM); // E4 on the treble clef
    expect(yOf("bass", 18)).toBe(STAFF_BOTTOM); // G2 on the bass clef
    expect(yOf("treble", 29) - yOf("treble", 30)).toBe(GAP / 2); // one step up = half a line gap, upward on screen
  });
  it("draws a notehead with a stem and ledger lines below the staff", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as SVGSVGElement;
    const st = staff(svg, { clef: "treble" });
    st.note(pitch("C", 4), 100); // C4 sits under the staff: ledger line needed
    const note = svg.querySelector("g")!;
    expect(note.querySelector("ellipse.head")).toBeTruthy();
    expect(note.querySelector("line.stem")).toBeTruthy();
    expect(note.querySelectorAll("line.line").length).toBe(1); // one ledger line for C4
  });
  it("adds an accidental glyph for an altered note, unless suppressed", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as SVGSVGElement;
    const st = staff(svg, { clef: "treble" });
    st.note(pitch("F", 4, 1), 100);
    expect(svg.querySelector("g g")).toBeTruthy();
    const svg2 = document.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as SVGSVGElement;
    const st2 = staff(svg2, { clef: "treble" });
    st2.note(pitch("F", 4, 1), 100, { noAcc: true });
    expect(svg2.querySelector("g g")).toBe(null);
  });
  it("extra headroom above (opts.above) moves the viewBox up without moving the staff", () => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as SVGSVGElement;
    staff(svg, { clef: "treble", width: 640, pad: 40, above: 32 });
    expect(svg.getAttribute("viewBox")).toBe("0 -12 640 262"); // 20 - 32, 190 + 40 + 32
  });
  it("accGlyph appends a group of strokes", () => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    accGlyph(g, true, 10, 10);
    expect(g.querySelector("g")).toBeTruthy();
  });
});
