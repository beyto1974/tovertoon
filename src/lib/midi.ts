// Web MIDI input, so a real MIDI keyboard can play along. Purely client-side and opt-in:
// the browser asks for permission on the first connect. No type annotations needed for the
// MIDI objects themselves — they are typed loosely on purpose, browsers differ here.

/** True when the browser can do Web MIDI (Chrome, Edge, Opera; not Safari or Firefox). */
export const midiSupported = (): boolean =>
  typeof navigator !== "undefined" && "requestMIDIAccess" in navigator;

/**
 * Connects to every MIDI input and calls `onNote(midi, on)` for note-on/note-off.
 * Returns a Dutch status message, or throws one when connecting fails.
 */
export async function connectMidi(onNote: (m: number, on: boolean) => void): Promise<string> {
  if (!midiSupported()) throw new Error("Deze browser kent geen Web MIDI. Probeer Chrome of Edge.");
  const access = await (navigator as any).requestMIDIAccess({ sysex: false });
  const inputs = [...(access.inputs as Map<string, any>).values()];
  if (!inputs.length) throw new Error("Geen MIDI-toetsenbord gevonden. Sluit het aan en probeer opnieuw.");
  for (const input of inputs) {
    input.onmidimessage = (e: any) => {
      const [status, note, vel] = e.data;
      const cmd = status & 0xf0;
      if (cmd === 0x90 && vel > 0) onNote(note, true);
      else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) onNote(note, false);
    };
  }
  const names = inputs.map((i) => i.name).filter(Boolean);
  return `Verbonden met ${names.join(", ")}. Speel maar!`;
}
