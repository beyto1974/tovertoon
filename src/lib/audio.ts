// Sound: a soft synthesized piano through the Web Audio API. The synth must stay sample-free:
// the CSP allows `self` only, so every tone is generated on the fly.

import { freq, midi } from "./pitch";
import type { Pitch } from "./pitch";

let ctx: any = null, master: any = null, verb: any = null;
export function audio() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      // Everything goes through a gentle limiter: two notes at once (an interval, a chord) would otherwise clip.
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = -14;
      lim.knee.value = 12;
      lim.ratio.value = 6;
      lim.attack.value = 0.003;
      lim.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(lim);
      lim.connect(ctx.destination);
      // A small generated hall (noise fading exponentially) so single tones do not sound so dry.
      const len = Math.floor(ctx.sampleRate * 1.5);
      const buf = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
      }
      verb = ctx.createConvolver();
      verb.buffer = buf;
      const wet = ctx.createGain();
      wet.gain.value = 0.16;
      verb.connect(wet);
      wet.connect(lim);
    }
    if (ctx.state === "suspended") ctx.resume();
  } catch (e) {}
  return ctx;
}
const sounding = new Set<{ o: { stop(t?: number): void; disconnect(): void }; out: GainNode; }>();
/** Cuts every tone that is playing or still scheduled, so two sounds never overlap. */
export function stopSound() {
  sounding.forEach(({ o, out }) => {
    try { o.stop(); o.disconnect(); out.disconnect(); } catch (e) {}
  });
  sounding.clear();
}
/** Plays a soft piano-like tone. `when` is seconds from now. */
export function playMidi(m: number, when = 0, dur = 1.2, vol = 0.5): void {
  const c = audio();
  if (!c) return;
  const t = c.currentTime + when + 0.02;
  const f = freq(m);
  const out = c.createGain();
  // A piano strike: a very quick swell, a fast fall to the singing level, then a long ring.
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(vol, t + 0.008);
  out.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.12);
  out.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.6);
  // The bright strike darkens while it decays, like a real string.
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.Q.value = 0.7;
  lp.frequency.setValueAtTime(Math.min(9000, f * 9), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(800, f * 2.2), t + Math.max(0.4, dur));
  lp.connect(out);
  out.connect(master);
  out.connect(verb);
  // Two detuned layers give the width of a real unison; soft upper partials give it body.
  const layers: [number, number, OscillatorType, number][] = [[0, 0.55, "sine", 1], [-4, 0.5, "triangle", 0.7], [4, 0.45, "sine", 1], [12, 0.12, "sine", 0.9], [19, 0.06, "sine", 0.8]];
  layers.forEach(([cents, a, type, decay]) => {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = f * Math.pow(2, cents / 1200);
    g.gain.setValueAtTime(a, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur * decay + 0.4);
    o.connect(g);
    g.connect(lp);
    o.start(t);
    o.stop(t + dur + 0.7);
    const rec = { o, out };
    sounding.add(rec);
    o.onended = () => sounding.delete(rec);
  });
}
export const playPitch = (p: Pitch, when?: number, dur?: number, vol?: number) => playMidi(midi(p), when, dur, vol);
/** Plays the pitches one after another; `step` is the seconds between them. */
export function playSequence(ps: Pitch[], step = 0.42): void {
  stopSound();
  ps.forEach((p, i) => playPitch(p, i * step, 0.9, 0.45));
}
