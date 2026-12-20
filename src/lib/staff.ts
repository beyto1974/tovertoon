// Drawing the musical staff as SVG: clef, key signature, notes with ledger lines, stems and accidentals.

import type { Pitch } from "./pitch";

export interface NoteOpts { cls?: string; hollow?: boolean; stem?: boolean; accX?: number; noAcc?: boolean; keepAcc?: boolean; }
export interface StaffApi {
  svg: SVGSVGElement; clef: string; W: number; x: number;
  y(d: number): number;
  note(p: Pitch, nx: number, o?: NoteOpts): SVGElement;
}

const NS = "http://www.w3.org/2000/svg";
export function el(tag: string, attrs: Record<string, string | number> = {}, text?: string): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, String(attrs[k]));
  if (text) e.textContent = text;
  return e;
}
export const GAP = 16; // distance between staff lines
export const CLEFS: Record<string, { d0: number; glyph: string; size: number; dy: number; anchor: number }> = {
  treble: { d0: 30, glyph: "\u{1D11E}", size: 72, dy: 13, anchor: 1 }, // bottom line E4, glyph wraps the G line
  bass: { d0: 18, glyph: "\u{1D122}", size: 72, dy: 46, anchor: 3 }, // bottom line G2, glyph sits on the F line
};
export const STAFF_BOTTOM = 150;

export function accGlyph(g: SVGElement, flat: boolean, cx: number, cy: number, cls?: string): void {
  const grp = el("g", {
    fill: "none",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    style: "stroke:var(--" + (cls || (flat ? "flat" : "sharp")) + ")",
  });
  if (flat) {
    grp.append(el("line", { x1: cx - 4, x2: cx - 4, y1: cy - 24, y2: cy + 7, "stroke-width": 2.4 }));
    grp.append(el("path", { d: `M${cx - 4} ${cy + 7} C${cx + 10} ${cy + 2} ${cx + 11} ${cy - 10} ${cx - 4} ${cy - 3}`, "stroke-width": 2.4 }));
  } else {
    grp.append(el("line", { x1: cx - 3.5, x2: cx - 3.5, y1: cy - 15, y2: cy + 12, "stroke-width": 1.8 }));
    grp.append(el("line", { x1: cx + 3.5, x2: cx + 3.5, y1: cy - 12, y2: cy + 15, "stroke-width": 1.8 }));
    grp.append(el("line", { x1: cx - 7, x2: cx + 7, y1: cy - 1, y2: cy - 5, "stroke-width": 3.6 }));
    grp.append(el("line", { x1: cx - 7, x2: cx + 7, y1: cy + 6, y2: cy + 2, "stroke-width": 3.6 }));
  }
  g.append(grp);
}

export const yOf = (clef: string, d: number): number => STAFF_BOTTOM - ((d - CLEFS[clef].d0) * GAP) / 2;

/**
 * Draws an empty staff with a clef into `svg` and returns helpers for adding notes.
 * opts: {clef, width, keysig: number of sharps(+) or flats(-), pad: extra SVG space below the staff,
 * above: extra SVG space above the staff, for notes on ledger lines high up}
 */
export function staff(svg: SVGSVGElement, opts: { clef?: string; width?: number; keysig?: number; pad?: number; above?: number } = {}): StaffApi {
  const clef = opts.clef || "treble";
  const W = opts.width || 340;
  const above = opts.above || 0;
  svg.innerHTML = "";
  svg.setAttribute("viewBox", `0 ${20 - above} ${W} ${190 + (opts.pad || 0) + above}`);
  const x0 = 12, x1 = W - 12;
  const top = STAFF_BOTTOM - 4 * GAP;
  for (let i = 0; i < 5; i++) svg.append(el("line", { class: "line", x1: x0, x2: x1, y1: STAFF_BOTTOM - i * GAP, y2: STAFF_BOTTOM - i * GAP }));
  svg.append(el("line", { class: "line", x1: x0, x2: x0, y1: top, y2: STAFF_BOTTOM }));
  const c = CLEFS[clef];
  const anchorY = STAFF_BOTTOM - c.anchor * GAP;
  svg.append(el("text", { x: x0 + 6, y: anchorY + c.dy, style: `font:400 ${c.size}px 'Noto Music','Segoe UI Symbol','DejaVu Sans',serif;fill:var(--ink)` }, c.glyph));
  let x = x0 + 70;
  const ks = opts.keysig || 0;
  if (ks) {
    // Steps above the bottom line for the usual order of sharps or flats, written for the treble clef.
    const order = ks > 0 ? [8, 5, 9, 6, 3, 7, 4] : [4, 7, 3, 6, 2, 5, 1];
    for (let i = 0; i < Math.abs(ks); i++) {
      const y = STAFF_BOTTOM - (order[i] * GAP) / 2 + (clef === "bass" ? GAP : 0); // bass sits two steps lower
      accGlyph(svg, ks < 0, x + i * 16, y);
    }
    x += Math.abs(ks) * 16 + 10;
  }
  const api: StaffApi = {
    svg, clef, W, x,
    y: (d: number): number => yOf(clef, d),
    /** Draw a notehead (with ledger lines, stem and accidental) at horizontal position nx. */
    note(p: Pitch, nx: number, o: NoteOpts = {}): SVGElement {
      const y = yOf(clef, p.d);
      const d0 = c.d0;
      const g = el("g", { class: o.cls || "" });
      // ledger lines
      for (let d = d0 - 2; d >= p.d; d -= 2) g.append(el("line", { class: "line", x1: nx - 13, x2: nx + 13, y1: yOf(clef, d), y2: yOf(clef, d) }));
      for (let d = d0 + 10; d <= p.d; d += 2) g.append(el("line", { class: "line", x1: nx - 13, x2: nx + 13, y1: yOf(clef, d), y2: yOf(clef, d) }));
      if (p.alter && !o.noAcc) accGlyph(g, p.alter < 0, o.accX ?? nx - 19, y);
      const head = el("ellipse", { class: "head" + (o.hollow ? " hollow" : ""), cx: nx, cy: y, rx: 9, ry: 6.4, transform: `rotate(-20 ${nx} ${y})` });
      g.append(head);
      if (o.stem !== false) {
        const up = p.d < d0 + 4;
        const sx = up ? nx + 8.3 : nx - 8.3;
        g.append(el("line", { class: "stem", x1: sx, x2: sx, y1: y, y2: up ? y - 52 : y + 52 }));
      }
      svg.append(g);
      return g;
    },
  };
  return api;
}
