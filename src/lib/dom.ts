// Tiny generic helpers shared by every page: element lookup, randomness and localStorage.

/** Element by id. Typed loose on purpose: pages mix HTML and SVG helpers on the same element. */
export const $ = (id: string): any => document.getElementById(id);
export const rnd = (n: number): number => Math.floor(Math.random() * n);
export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function store(key: string, fallback: string, allowed?: string[]): string {
  try {
    const v = localStorage.getItem(key);
    if (v !== null && (!allowed || allowed.includes(v))) return v;
  } catch (e) {}
  return fallback;
}
export function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (e) {}
}
