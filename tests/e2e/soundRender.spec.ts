import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { measure, wav, type Measure } from './soundMeasure';
import { CLIP_KNEE } from '../../src/app/sound';
import type { BattleHeard } from '../../src/shared/sound';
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
/**
 * A close tank fight, the same every run (R294): three seconds at 50 m/px, ten snapshots a second, each with three tank guns,
 * three rifles' crackles and a shell, spread over its 100 ms and across the screen.
 */
function tankFight(): BattleHeard[] {
  const log: BattleHeard[] = [];
  for (let i = 0; i < 30; i++) {
    const now = 1000 + i * 100;
    const kinds = [1, 1, 1, 0, 0, 0, 2];
    log.push({ now, metresPerPx: 50, engaged: 0, paused: false, voices: kinds.map((kind, j) => ({ kind, at: now + ((i * 37 + j * 13) % 100), pan: ((i * 7 + j * 3) % 11) / 10 })) });
  }
  return log;
}

// R294 (the user's ask of 5 December 2026: "louder, more percussive"): the close fight is loud, and never clips.
test('sound: a close tank fight is loud and never clips (R294)', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  const r = await page.evaluate((l) => window.__warsim!.sound.renderBattleMix(l), tankFight());
  const m = measure(r, 3);
  process.stderr.write(`R294 close tank fight at 50 m/px: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}\n`);
  const dir = process.env['SOUND_WAVS'];
  if (dir) writeFileSync(path.join(dir, 'battle-tank-fight-50m.wav'), wav(r));
  expect(m.peak).toBeLessThan(0.99);
  // Before R294 the same fight measured rms 0.116: now a quarter louder or more (0.19 measured).
  expect(m.rms).toBeGreaterThan(0.15);
  // The soft clip's peak is under 0.99 by its making: what can fail is how much of the fight it bends (over its knee).
  const all = [...r.left, ...r.right];
  const bent = all.filter((x) => Math.abs(x) > CLIP_KNEE).length / all.length;
  process.stderr.write(`R294 close tank fight: ${(bent * 100).toFixed(2)} % of samples over the clip's knee\n`);
  expect(bent).toBeLessThan(0.02);
});

// R294: a cue of the news is heard over the close fight: it is in the fight's mix at most of its level alone (the
// compressor, the limiter and the clip are the fight's and the cue's together; the battles are lowered under a cue).
test('sound: the news is heard over a close tank fight (R294)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const fight = await page.evaluate((l) => window.__warsim!.sound.renderBattleMix(l), tankFight());
  const rows: string[] = [];
  const shares: [string, number][] = [];
  for (const cue of ['war', 'death', 'nuke'] as const) {
    // The cue alone starts at 0.01 s, over the fight at 1 s: what the fight's mix gained, projected on the cue alone, is the
    // cue's level in it (the fight's own dip under the cue, `duckBattle`, is not the cue's and falls out of the projection).
    const solo = await page.evaluate((c) => window.__warsim!.sound.renderCue(c), cue);
    const both = await page.evaluate(([l, c]) => window.__warsim!.sound.renderBattleMix(l, c, 1), [tankFight(), cue] as const);
    const shift = Math.round(0.99 * both.sampleRate);
    const n = Math.min(solo.left.length, both.left.length - shift, Math.round((cueSeconds(cue) + 0.5) * both.sampleRate));
    let dot = 0;
    let self = 0;
    for (let i = 0; i < n; i++) {
      dot += (both.left[i + shift]! - fight.left[i + shift]!) * solo.left[i]!;
      self += solo.left[i]! * solo.left[i]!;
    }
    const share = dot / self;
    rows.push(`${cue} over the fight: ${(share * 100).toFixed(0)} % of its level alone`);
    shares.push([cue, share]);
  }
  process.stderr.write(rows.join('\n') + '\n');
  for (const [cue, share] of shares) expect(share, cue).toBeGreaterThan(0.6);
});

/** The share of `left`'s energy under `hz` (two one-pole lowpasses, 12 dB an octave): how much of a sound is its bass. */
function bassShare(left: readonly number[], rate: number, hz: number): number {
  const a = 1 - Math.exp((-2 * Math.PI * hz) / rate);
  let y1 = 0;
  let y2 = 0;
  let low = 0;
  let all = 0;
  for (const x of left) {
    y1 += a * (x - y1);
    y2 += a * (y1 - y2);
    low += y2 * y2;
    all += x * x;
  }
  return all > 0 ? low / all : 0;
}

// R295, R296 (the user's of 5 December 2026: "I can't really distinguish tanks from infantry"): a tank gun is mostly bass, a rifle's
// burst hardly any: their shares of energy under 250 Hz far apart.
test('sound: a tank gun is heard apart from rifles, by its bass, size and ring (R295, R296)', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  const share = new Map<string, number>();
  const loud = new Map<string, number>();
  const ring = new Map<string, number>();
  for (const s of ['smallArms', 'cannon', 'shell', 'naval'] as const) {
    const r = await page.evaluate((b) => window.__warsim!.sound.renderBattle(b), s);
    share.set(s, bassShare(r.left, r.sampleRate, 250));
    loud.set(s, measure(r, notesSeconds(BATTLE_NOTES[s])).rms);
    ring.set(s, ringSeconds(r.left, r.sampleRate));
  }
  process.stderr.write(
    [...share].map(([s, v]) => `${s}: ${(v * 100).toFixed(1)} % under 250 Hz, rms ${loud.get(s)!.toFixed(4)}, rings ${ring.get(s)!.toFixed(2)} s`).join('\n') + '\n',
  );
  expect(share.get('cannon')!).toBeGreaterThan(0.5);
  expect(share.get('smallArms')!).toBeLessThan(0.1);
  // R296 (the user's "needs more" after R295): apart by size too: a tank gun three times a rifle burst's loudness or more, and
  // ringing (over a tenth of its peak, in 20 ms windows) half a second longer or more.
  expect(loud.get('cannon')!).toBeGreaterThan(3 * loud.get('smallArms')!);
  expect(ring.get('cannon')!).toBeGreaterThan(ring.get('smallArms')! + 0.5);
});

/** Until when `left` is over a tenth of its loudest 20 ms (RMS of each 20 ms window): how long a sound rings, its echo with it. */
function ringSeconds(left: readonly number[], rate: number): number {
  const w = Math.round(0.02 * rate);
  const levels: number[] = [];
  for (let i = 0; i + w <= left.length; i += w) {
    let e = 0;
    for (let j = i; j < i + w; j++) e += left[j]! * left[j]!;
    levels.push(Math.sqrt(e / w));
  }
  const top = Math.max(...levels);
  let last = 0;
  levels.forEach((l, i) => {
    if (l > top / 10) last = i;
  });
  return ((last + 1) * w) / rate;
}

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
  const nuke = measure(await page.evaluate(() => window.__warsim!.sound.renderCue('nuke')), cueSeconds('nuke'));
  for (const s of BATTLE_SOUNDS) {
    const r = await page.evaluate((b) => window.__warsim!.sound.renderBattle(b), s);
    const m = measure(r, notesSeconds(BATTLE_NOTES[s]));
    rows.push(`${s}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, tail ${m.tail.toFixed(2)} s`);
    if (dir) writeFileSync(path.join(dir, `battle-${s}.wav`), wav(r));
    // One voice is quieter than the nuke (its loudness; R294: a gun's crack peaks high by design, the soft clip under 1).
    expect(m.peak, s).toBeLessThan(0.99);
    expect(m.rms, s).toBeLessThan(nuke.rms);
    expect(m.rms, s).toBeGreaterThan(0.005);
    expect(m.tail, s).toBeLessThanOrEqual(notesSeconds(BATTLE_NOTES[s]) + 1.7);
  }
  process.stderr.write(rows.join('\n') + '\n');
});
