// The interval catalogue and the drawing helpers the interval pages share.
import { SEMI } from "./pitch";
import { staff } from "./staff";
import type { Pitch } from "./pitch";
import type { StaffApi } from "./staff";

export interface Iv { id: string; size: number; semis: number; name: string; short: string; }
export interface Song { title: string; notes: [number, number][]; }

// Interval catalogue: size = number of letters spanned, semis = half tones.
export const IV: Iv[] = [
  { id: "p1", size: 1, semis: 0, name: "reine prime", short: "prime" },
  { id: "k2", size: 2, semis: 1, name: "kleine secunde", short: "secunde" },
  { id: "g2", size: 2, semis: 2, name: "grote secunde", short: "secunde" },
  { id: "k3", size: 3, semis: 3, name: "kleine terts", short: "terts" },
  { id: "g3", size: 3, semis: 4, name: "grote terts", short: "terts" },
  { id: "r4", size: 4, semis: 5, name: "reine kwart", short: "kwart" },
  { id: "o4", size: 4, semis: 6, name: "overmatige kwart", short: "kwart" },
  { id: "v5", size: 5, semis: 6, name: "verminderde kwint", short: "kwint" },
  { id: "r5", size: 5, semis: 7, name: "reine kwint", short: "kwint" },
  { id: "k6", size: 6, semis: 8, name: "kleine sext", short: "sext" },
  { id: "g6", size: 6, semis: 9, name: "grote sext", short: "sext" },
  { id: "k7", size: 7, semis: 10, name: "kleine septiem", short: "septiem" },
  { id: "g7", size: 7, semis: 11, name: "grote septiem", short: "septiem" },
  { id: "r8", size: 8, semis: 12, name: "reine octaaf", short: "octaaf" },
];
export const BASIC: string[] = ["p1", "g2", "g3", "r4", "r5", "g6", "g7", "r8", "k3", "k6"];
export const byId: Record<string, Iv> = Object.fromEntries(IV.map((i) => [i.id, i]));

/** The inversion of an interval: the upper note becomes the lower one, and both together
 *  span an octave (sizes add to 9, semitones to 12). Rein stays rein, groot and klein
 *  swap, overmatig and verminderd swap. Returns the catalogue entry of the inversion. */
export function omkering(iv: Iv): Iv {
  const inv = IV.find((o) => o.size === 9 - iv.size && o.semis === 12 - iv.semis);
  if (!inv) throw new Error(`geen omkering voor ${iv.id}`);
  return inv;
}

/**
 * Reference songs for recognising an interval by ear. Every melody is public domain, so the site
 * may play it freely; the famous modern ones (Over the Rainbow, The Simpsons, Take On Me) are not
 * usable. notes: [semitone offset from the song's first note, length in beats]; playback transposes
 * the song so its first note sits on the interval's lower note. Visitors can replace or remove
 * songs with the edit field on Intervallen oefenen (stored in their browser).
 */
export const SONGS: Record<string, Song> = {
  p1: { title: "Jingle Bells", notes: [[0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [0, 1], [3, 1], [-4, 1], [-2, 1], [0, 2]] },
  k2: { title: "Für Elise (Beethoven)", notes: [[0, 0.5], [-1, 0.5], [0, 0.5], [-1, 0.5], [0, 0.5], [-5, 0.5], [-2, 1], [-3, 1], [-7, 2]] },
  g2: { title: "Frère Jacques", notes: [[0, 1], [2, 1], [4, 1], [0, 1], [0, 1], [2, 1], [4, 1], [0, 1]] },
  k3: { title: "Greensleeves", notes: [[0, 1], [3, 1.5], [5, 0.5], [7, 2]] },
  g3: { title: "When the Saints Go Marching In", notes: [[0, 1], [4, 1], [5, 1], [7, 2]] },
  r4: { title: "Here Comes the Bride (Wagner)", notes: [[0, 1], [5, 1], [5, 1], [5, 3]] },
  r5: { title: "Twinkle, Twinkle, Little Star", notes: [[0, 1], [0, 1], [7, 1], [7, 1], [9, 1], [9, 1], [7, 2]] },
  // the violin's "wrongly tuned" A-E-A-Eb: the famous tritone of the Danse Macabre.
  // A diminished fifth sounds the same as an augmented fourth, so v5 shares this reference.
  o4: { title: "Danse Macabre (Saint-Saëns)", notes: [[0, 0.5], [7, 0.5], [0, 0.5], [-6, 2]] },
  v5: { title: "Danse Macabre (Saint-Saëns)", notes: [[0, 0.5], [7, 0.5], [0, 0.5], [-6, 2]] },
  // the opening riff: after the pickup D-D# the melody leaps E up to C, an ascending minor sixth
  k6: { title: "The Entertainer (Scott Joplin)", notes: [[0, 0.25], [1, 0.25], [2, 0.5], [10, 0.5], [14, 0.5], [10, 0.5], [14, 1]] },
  // k7 and g7 have no public-domain reference melodies: the well-known ones ("Somewhere",
  // "Take On Me") are still under copyright. Visitors can add their own songs in their browser.
  g6: { title: "My Bonnie Lies over the Ocean", notes: [[0, 1], [9, 1], [7, 1], [5, 1], [7, 2]] },
  // the sunrise fanfare: C-G-C an octave up, then E-G-C
  r8: { title: "Also sprach Zarathustra (R. Strauss)", notes: [[0, 1], [7, 1], [12, 2], [16, 1], [19, 1], [24, 2]] },
};

/** The built-in songs merged with the visitor's own list (see the edit field on Intervallen oefenen). */
export function resolveSongs(): Record<string, Song> {
  const s = { ...SONGS };
  try {
    const v = JSON.parse(localStorage.getItem("iv-songs") || "null");
    if (v && typeof v === "object" && !Array.isArray(v)) for (const k of Object.keys(v)) {
      if (v[k] === null) delete s[k];
      else if (v[k] && Array.isArray(v[k].notes)) s[k as string] = v[k] as Song;
    }
  } catch (e) {}
  return s;
}

/** Upper pitch for a lower pitch and an interval; null when it would need a double accidental. */
export function upper(low: Pitch, iv: Pick<Iv, "size" | "semis">): Pitch | null {
  const d = low.d + iv.size - 1;
  const semisNatural = SEMI[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  const lowSemis = SEMI[((low.d % 7) + 7) % 7] + 12 * Math.floor(low.d / 7) + low.alter;
  const alter = lowSemis + iv.semis - semisNatural;
  if (Math.abs(alter) > 1) return null;
  return { d, alter };
}
export function pair(svg: SVGSVGElement, low: Pitch, high: Pitch, o: { lowCls?: string; highCls?: string; keepAcc?: boolean } = {}): StaffApi {
  const st = staff(svg, { clef: "treble", width: 340 });
  const gap = high.d - low.d;
  const close = gap <= 1; // seconds and primes: the upper head moves to the right of the lower one
  const lowAcc = 180 - 19;
  st.note(low, 180, { stem: false, accX: lowAcc, cls: o.lowCls });
  st.note(high, close ? 206 : 180, { stem: false, accX: close ? lowAcc - (low.alter ? 16 : 0) : undefined, noAcc: gap === 0 && !o.keepAcc, cls: o.highCls });
  return st;
}
