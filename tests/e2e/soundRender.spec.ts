import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import type { Rendered } from '../../src/app/sound';
import { BATTLE_NOTES, BATTLE_SOUNDS, CUES, cueSeconds, notesSeconds, UI_NOTES, UI_SOUNDS } from '../../src/shared/sound';

// ROADMAP R292a AT: a test cannot hear, but it can read what a player would. Each cue rendered through the whole graph
// (the room, the master, the compressor) at full volume in an OfflineAudioContext: its peak under full scale (no
// clipping), its loudness over its notes above a floor (it is heard), and silent (−60 dB) within the room's echo after
// its notes. `SOUND_WAVS=<dir>` writes each as a 16-bit WAV there, for a listener.

async function open(page: Page): Promise<void> {
  await page.goto('/?scenario=toy&paused=1&seed=7');
  await page.waitForFunction(() => window.__warsim?.sound !== undefined, null, { timeout: 60_000 });
}

export interface Measure {
  peak: number;
  rms: number;
  /** Seconds to the last sample above −60 dB of full scale. */
  tail: number;
}

export function measure(r: Rendered, over: number): Measure {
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
    if (v > 0.001) last = i;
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

test('sound: every cue through the whole graph is heard, never clips and is over within its echo (R292a)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const dir = process.env['SOUND_WAVS'];
  if (dir) mkdirSync(dir, { recursive: true });
  const rows: string[] = [];
  for (const cue of CUES) {
    const r = await page.evaluate((c) => window.__warsim!.sound.renderCue(c), cue);
    const m = measure(r, cueSeconds(cue));
    rows.push(`${cue}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, tail ${m.tail.toFixed(2)} s`);
    if (dir) writeFileSync(path.join(dir, `cue-${cue}.wav`), wav(r));
    expect(m.peak, cue).toBeLessThan(0.99);
    expect(m.rms, cue).toBeGreaterThan(0.01);
    // Its notes, the echo after them (1.6 s), and no more.
    expect(m.tail, cue).toBeLessThanOrEqual(cueSeconds(cue) + 1.7);
  }
  process.stderr.write(rows.join('\n') + '\n');
});

test('sound: every interface sound is heard, short, under the news and never clips (R292b)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const dir = process.env['SOUND_WAVS'];
  if (dir) mkdirSync(dir, { recursive: true });
  const rows: string[] = [];
  for (const s of UI_SOUNDS) {
    const r = await page.evaluate((u) => window.__warsim!.sound.renderUi(u), s);
    const m = measure(r, notesSeconds(UI_NOTES[s]));
    rows.push(`${s}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, tail ${m.tail.toFixed(2)} s`);
    if (dir) writeFileSync(path.join(dir, `ui-${s}.wav`), wav(r));
    expect(m.peak, s).toBeLessThan(0.3);
    expect(m.rms, s).toBeGreaterThan(0.005);
    // A press is over before the next can come: within 0.3 s, its echo with it, at most 0.6 s.
    expect(notesSeconds(UI_NOTES[s]), s).toBeLessThanOrEqual(0.3);
    expect(m.tail, s).toBeLessThanOrEqual(0.6);
  }
  process.stderr.write(rows.join('\n') + '\n');
});

test('sound: every battle sound is heard, never clips and is over within its echo (R292c)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const dir = process.env['SOUND_WAVS'];
  if (dir) mkdirSync(dir, { recursive: true });
  const rows: string[] = [];
  for (const s of BATTLE_SOUNDS) {
    const r = await page.evaluate((b) => window.__warsim!.sound.renderBattle(b), s);
    const m = measure(r, notesSeconds(BATTLE_NOTES[s]));
    rows.push(`${s}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, tail ${m.tail.toFixed(2)} s`);
    if (dir) writeFileSync(path.join(dir, `battle-${s}.wav`), wav(r));
    // At the loudest zoom one voice is under the news's loudest; several at once go through the compressor.
    expect(m.peak, s).toBeLessThan(0.6);
    expect(m.rms, s).toBeGreaterThan(0.005);
    expect(m.tail, s).toBeLessThanOrEqual(notesSeconds(BATTLE_NOTES[s]) + 1.7);
  }
  process.stderr.write(rows.join('\n') + '\n');
});
