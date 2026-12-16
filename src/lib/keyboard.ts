// A clickable two-octave piano keyboard (C4 to C6) drawn as SVG.

import { el } from "./staff";

const BLACK_PC = [1, 3, 6, 8, 10];
/**
 * Draws a piano keyboard into `svg`, from C4 to C6 by default (opts.low/high are MIDI numbers,
 * C3 = 48). Returns {mark(map), keys}:
 * map is {midi: {cls, label, label2}}; cls is one of "scale", "tonic", "good", "bad".
 * label is drawn near the bottom (right hand), label2 above it (left hand) when both are set.
 */
export function keyboard(svg: SVGSVGElement, onKey?: (m: number) => void, opts: { low?: number; high?: number } = {}): { keys: Record<number, { r: SVGElement; t: SVGElement; t2: SVGElement; black: boolean }>; mark(map: Record<number, { cls?: string; label?: string; label2?: string } | undefined>): void; } {
  const LOW = opts.low ?? 60, HIGH = opts.high ?? 84;
  const W = 700, H = 170;
  svg.setAttribute("viewBox", `0 0 ${W} ${H + 24}`);
  svg.innerHTML = "";
  const whites = [];
  for (let m = LOW; m <= HIGH; m++) if (!BLACK_PC.includes(m % 12)) whites.push(m);
  const ww = W / whites.length;
  const keys: Record<number, { r: SVGElement; t: SVGElement; t2: SVGElement; black: boolean }> = {};
  const g = el("g");
  svg.append(g);
  const mk = (m: number, x: number, w: number, h: number, black: boolean): [SVGElement, SVGElement] => {
    const r = el("rect", { class: "key " + (black ? "bk" : "wk"), x, y: 0, width: w, height: h, rx: 6, "data-m": m, tabindex: 0, role: "button", "aria-label": "toets " + m });
    const t = el("text", { class: "kl", x: x + w / 2, y: h - 12, "text-anchor": "middle" });
    const t2 = el("text", { class: "kl", x: x + w / 2, y: h - 12, "text-anchor": "middle" });
    const act = () => onKey && onKey(m);
    r.addEventListener("click", act);
    r.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } });
    keys[m] = { r, t, t2, black };
    return [r, t];
  };
  whites.forEach((m: number, i: number) => { const [r, t] = mk(m, i * ww + 1, ww - 2, H, false); g.append(r); keys[m].t = t; });
  const bw = ww * 0.6;
  for (let m = LOW; m <= HIGH; m++) {
    if (!BLACK_PC.includes(m % 12)) continue;
    const left = whites.indexOf(m - 1);
    const [r, t] = mk(m, (left + 1) * ww - bw / 2, bw, H * 0.6, true);
    g.append(r);
  }
  // labels go on top of all keys
  Object.values(keys).forEach((k) => { svg.append(k.t); svg.append(k.t2); });
  return {
    keys,
      mark(map: Record<number, { cls?: string; label?: string; label2?: string } | undefined>): void {
      Object.entries(keys).forEach(([m, k]) => {
        const v = map && map[Number(m)];
        k.r.setAttribute("class", "key " + (k.black ? "bk" : "wk") + (v ? " " + v.cls : ""));
        const label = v && v.label ? v.label : "";
        const label2 = v && v.label2 ? v.label2 : "";
        k.t.textContent = label;
        k.t2.textContent = label2;
        if (label && label2) {
          // both hands: label (RH) near the bottom, label2 (LH) above it
          k.t.setAttribute("y", String(k.black ? 82 : H - 12));
          k.t2.setAttribute("y", String(k.black ? 62 : H - 34));
          k.t.setAttribute("class", "kl rh" + (k.black ? " onblack" : ""));
          k.t2.setAttribute("class", "kl lh" + (k.black ? " onblack" : ""));
        } else {
          const y = k.black ? H * 0.6 - 12 : H - 12;
          k.t.setAttribute("y", String(y));
          k.t2.setAttribute("y", String(y));
          k.t.setAttribute("class", "kl" + (k.black ? " onblack" : ""));
          k.t2.setAttribute("class", "kl" + (k.black ? " onblack" : ""));
        }
      });
    },
  };
}
