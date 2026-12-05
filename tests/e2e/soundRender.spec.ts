import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { measure, wav, type Measure } from './soundMeasure';
import { BATTLE_NOTES, BATTLE_SOUNDS, CUES, cueSeconds, DETUNE_CENTS, notesSeconds, UI_NOTES, UI_SOUNDS } from '../../src/shared/sound';

// ROADMAP R292a AT: a test cannot hear, but it can read what a player would. Each cue rendered through the whole graph
// (the room, the master, the compressor) at full volume in an OfflineAudioContext: its peak under full scale (no
// clipping), its loudness over its notes above a floor (it is heard), and silent (−60 dB) within the room's echo after
// its notes. `SOUND_WAVS=<dir>` writes each as a 16-bit WAV there, for a listener.

async function open(page: Page): Promise<void> {
  await page.goto('/?scenario=toy&paused=1&seed=7');
  await page.waitForFunction(() => window.__warsim?.sound !== undefined, null, { timeout: 60_000 });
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
    // At both ends of a play's detune (R292d, ±30 cents): the room answers a pitch its own way; under full scale still.
    for (const cents of [-DETUNE_CENTS, DETUNE_CENTS]) {
      const d = measure(await page.evaluate(([c, p]) => window.__warsim!.sound.renderCue(c, p), [cue, Math.pow(2, cents / 1200)] as const), cueSeconds(cue));
      expect(d.peak, `${cue} at ${cents} cents`).toBeLessThan(0.99);
      expect(d.rms, `${cue} at ${cents} cents`).toBeGreaterThan(0.01);
    }
    rows.push(`${cue}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, tail ${m.tail.toFixed(2)} s`);
    if (dir) writeFileSync(path.join(dir, `cue-${cue}.wav`), wav(r));
    expect(m.peak, cue).toBeLessThan(0.99);
    expect(m.rms, cue).toBeGreaterThan(0.01);
    // Its notes, the echo after them (1.6 s), and no more.
    expect(m.tail, cue).toBeLessThanOrEqual(cueSeconds(cue) + 1.7);
  }
  process.stderr.write(rows.join('\n') + '\n');
});

// R292d: the nuke is the loudest of the news (its loudness over its notes, and a tenth over the next); the room is
// heard: the difference of a cue with the room and without it is a fifth of the dry cue's loudness or more, and the
// cue with the room is over (−60 dB) a quarter of a second later or more.
test('sound: the nuke is the loudest cue; the room is heard (R292d)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const m = new Map<string, Measure>();
  for (const cue of CUES) m.set(cue, measure(await page.evaluate((c) => window.__warsim!.sound.renderCue(c), cue), cueSeconds(cue)));
  const nuke = m.get('nuke')!;
  for (const cue of CUES.filter((c) => c !== 'nuke')) expect(nuke.rms, cue).toBeGreaterThan(m.get(cue)!.rms * 1.1);
  const rows: string[] = [];
  for (const cue of ['peace', 'nuke', 'death'] as const) {
    const wet = await page.evaluate((c) => window.__warsim!.sound.renderCue(c), cue);
    const dry = await page.evaluate((c) => window.__warsim!.sound.renderCueDry(c), cue);
    let diff = 0;
    let base = 0;
    for (let i = 0; i < wet.left.length; i++) {
      const d = i < dry.left.length ? dry.left[i]! : 0;
      diff += (wet.left[i]! - d) ** 2;
      base += d * d;
    }
    const share = Math.sqrt(diff / base);
    const later = measure(wet, cueSeconds(cue)).tail - measure(dry, cueSeconds(cue)).tail;
    rows.push(`${cue}: the room ${(share * 100).toFixed(0)} % of the dry cue's loudness, over ${later.toFixed(2)} s later`);
    expect(share, cue).toBeGreaterThan(0.2);
    expect(later, cue).toBeGreaterThan(0.25);
  }
  process.stderr.write(rows.join('\n') + '\n');
});

// R292d: the rumble alone, at the half it has at T1 with a front in view, is heard.
test('sound: the rumble is heard (R292d)', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  const r = await page.evaluate(() => window.__warsim!.sound.renderRumble(0.5, 3));
  const m = measure(r, 3);
  process.stderr.write(`rumble at 0.5: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}\n`);
  const dir = process.env['SOUND_WAVS'];
  if (dir) writeFileSync(path.join(dir, 'battle-rumble-half.wav'), wav(r));
  expect(m.rms).toBeGreaterThan(0.005);
  expect(m.peak).toBeLessThan(0.6);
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
