// Note naming (Do Re Mi or letter names), switchable by the reader and kept in localStorage.

import { save, store } from "./dom";

export const LETTERS: string[] = ["C", "D", "E", "F", "G", "A", "B"];
export const SOLFEGE: string[] = ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"];

let namesMode = store("tt-names", "do", ["do", "abc"]);
const listeners: (() => void)[] = [];
/** Name of a letter with optional accidental text, e.g. "F♯" -> "Fa♯". */
export const nm = (n: string): string => (namesMode === "do" ? SOLFEGE[LETTERS.indexOf(n[0])] + n.slice(1) : n);
export function bindNames(box: HTMLElement, onChange: () => void): void {
  const sync = () =>
    box.querySelectorAll<HTMLElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.n === namesMode)));
  box.querySelectorAll<HTMLElement>("button").forEach((b) => {
    b.onclick = () => {
      namesMode = b.dataset.n;
      save("tt-names", namesMode);
      sync();
      listeners.forEach((f) => f());
    };
  });
  listeners.push(onChange);
  sync();
}
