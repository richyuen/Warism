/** What a render of a sound measures (ROADMAP R292): its peak, its loudness and when it is over; and a WAV of it. */
import type { Rendered } from '../../src/app/sound';

export interface Measure {
  peak: number;
  rms: number;
  /** Seconds to the last sample above −60 dB of full scale (`quiet`). */
  tail: number;
}

/** `quiet`: what the tail is read against (R316: a render at the default volume against half, as the same sound at twice the level). */
export function measure(r: Rendered, over: number, quiet = 0.001): Measure {
  let peak = 0;
  let sum = 0;
  let last = 0;
  // A render starts its notes 10 ms in (`renderOffline`): the loudness is read over the notes from there.
  const from = Math.round(0.01 * r.sampleRate);
  const n = Math.min(r.left.length - from, Math.round(over * r.sampleRate));
  for (let i = 0; i < r.left.length; i++) {
    const v = Math.max(Math.abs(r.left[i]!), Math.abs(r.right[i]!));
    peak = Math.max(peak, v);
    if (i >= from && i < from + n) sum += r.left[i]! * r.left[i]!;
    if (v > quiet) last = i;
  }
  return { peak, rms: Math.sqrt(sum / Math.max(1, n)), tail: last / r.sampleRate };
}

/** A 16-bit stereo WAV of a render. */
export function wav(r: Rendered): Buffer {
  const n = r.left.length;
  const b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 4, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(r.sampleRate, 24);
  b.writeUInt32LE(r.sampleRate * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 4, 40);
  const s = (v: number): number => Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(s(r.left[i]!), 44 + i * 4);
    b.writeInt16LE(s(r.right[i]!), 46 + i * 4);
  }
  return b;
}
