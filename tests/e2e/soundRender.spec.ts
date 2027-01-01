import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { measure, wav, type Measure } from './soundMeasure';
import { CLIP_KNEE, CLIP_TOP, type Rendered, type Sound } from '../../src/app/sound';
import { WAR_SECTIONS, warSection, type WarSection } from '../../src/shared/music';
import type { BattleHeard } from '../../src/shared/sound';
import { BATTLE_NOTES, BATTLE_SOUNDS, battlePlay, CALL_SECONDS, CUE_DETUNE, CUE_NOTES, cuePitch, CUES, cueSeconds, DETUNE_CENTS, notesSeconds, SOFT_CUES, speedPitch, UI_NOTES, UI_SOUNDS, VOLUME_DB, VOLUME_DEFAULT, volumeGain } from '../../src/shared/sound';
import { SPEED_LEVELS } from '../../src/shared/speed';

// ROADMAP R292a AT: a test cannot hear, but it can read what a player would. Each cue rendered through the whole graph
// (the room, the master, the compressor) at full volume in an OfflineAudioContext: its peak under full scale (no
// clipping), its loudness over its notes above a floor (it is heard), and silent (−60 dB) within the room's echo after
// its notes. `SOUND_WAVS=<dir>` writes each as a 16-bit WAV there, for a listener.

async function open(page: Page): Promise<void> {
  await page.goto('/?scenario=toy&paused=1&seed=7');
  await page.waitForFunction(() => window.__warsim?.sound !== undefined, null, { timeout: 60_000 });
}

/** The renders of the sound: what gives a promise of samples, of both sides or of one. */
type Renders = { [K in keyof Sound]: Sound[K] extends (...a: never[]) => Promise<Rendered | number[]> ? K : never }[keyof Sound];

/**
 * A render's samples, handed out of the page packed: its 32-bit samples as base64 (ROADMAP R507). As numbers they came as
 * text, and that was half of what a tank fight took a test (520,382 samples: 3.7 s, packed 1.9) and most of what a cue did.
 */
async function rendered<K extends Renders>(page: Page, name: K, ...args: Parameters<Sound[K]>): Promise<Awaited<ReturnType<Sound[K]>>> {
  const packed = await page.evaluate(
    async ([render, given]) => {
      const pack = (samples: readonly number[]): string => {
        const bytes = new Uint8Array(Float32Array.from(samples).buffer);
        let text = '';
        for (let i = 0; i < bytes.length; i += 32_768) text += String.fromCharCode(...bytes.subarray(i, i + 32_768));
        return btoa(text);
      };
      const sound = window.__warsim!.sound;
      const r = await (sound[render] as (...a: readonly unknown[]) => Promise<Rendered | number[]>).apply(sound, given);
      return Array.isArray(r) ? pack(r) : { sampleRate: r.sampleRate, left: pack(r.left), right: pack(r.right) };
    },
    [name, args] as const,
  );
  const opened = (text: string): number[] => Array.from(new Float32Array(new Uint8Array(Buffer.from(text, 'base64')).buffer));
  const out: Rendered | number[] = typeof packed === 'string' ? opened(packed) : { sampleRate: packed.sampleRate, left: opened(packed.left), right: opened(packed.right) };
  return out as Awaited<ReturnType<Sound[K]>>;
}

// Every test below reads its samples through `rendered`: one render (two are not alike to the last bit) given out both ways.
test('sound: a render comes out of the page whole, packed as it does in numbers (R507)', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await page.evaluate(async () => {
    const sound = window.__warsim!.sound;
    const both = await sound.renderCue('war');
    const one = await sound.renderBare([], 0, 0.1);
    for (let i = 0; i < one.length; i++) one[i] = both.left[i]!;
    sound.renderCue = () => Promise.resolve(both);
    sound.renderBare = () => Promise.resolve(one);
  });
  const both = await page.evaluate(() => window.__warsim!.sound.renderCue('war'));
  const one = await page.evaluate(() => window.__warsim!.sound.renderBare([], 0, 0.1));
  expect(both.left.length).toBeGreaterThan(44_100);
  expect(both.left.some((v) => v !== 0)).toBe(true);
  expect(one.some((v) => v !== 0)).toBe(true);
  expect(await rendered(page, 'renderCue', 'war')).toEqual(both);
  expect(await rendered(page, 'renderBare', [], 0, 0.1)).toEqual(one);
});

test('sound: every cue through the whole graph is heard, never clips and is over within its echo (R292a)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const dir = process.env['SOUND_WAVS'];
  if (dir) mkdirSync(dir, { recursive: true });
  const rows: string[] = [];
  for (const cue of CUES) {
    const r = await rendered(page, 'renderCue', cue);
    const m = measure(r, cueSeconds(cue));
    // At both ends of a play's detune (R292d, ±30 cents): the room answers a pitch its own way; under full scale still.
    // The bells are read there too, though never played there (R326).
    for (const cents of [-DETUNE_CENTS, DETUNE_CENTS]) {
      const d = measure(await rendered(page, 'renderCue', cue, Math.pow(2, cents / 1200)), cueSeconds(cue));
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
  for (const cue of CUES) m.set(cue, measure(await rendered(page, 'renderCue', cue), cueSeconds(cue)));
  const nuke = m.get('nuke')!;
  for (const cue of CUES.filter((c) => c !== 'nuke')) expect(nuke.rms, cue).toBeGreaterThan(m.get(cue)!.rms * 1.1);
  const rows: string[] = [];
  for (const cue of ['peace', 'nuke', 'death'] as const) {
    const wet = await rendered(page, 'renderCue', cue);
    const dry = await rendered(page, 'renderCueDry', cue);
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

// ROADMAP R310a (ADR-1225, the user's pick of 7 December 2026): a phone's or a laptop's speaker plays little under about
// 300 Hz, and four cues were nearly all below it: above 300 Hz the death's bell had 11 % of its own loudness, the capital's
// drum 24 %, the nuke 29 %, the air's drone 41 %. Measured as R298 measures the music (`highpass`, 24 dB an octave), over
// the cue's notes: every cue has half its own loudness or more there, at both ends of a play's detune too (the room
// answers a pitch its own way); and the nuke is the loudest there as it is over the whole range (R292d), a tenth over
// every other.
test('sound: every cue is heard on a small speaker, the nuke the loudest there too (R310a)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const rows: string[] = [];
  const high = new Map<string, number>();
  for (const cue of CUES) {
    const shares: string[] = [];
    for (const cents of [0, -DETUNE_CENTS, DETUNE_CENTS]) {
      const r = await rendered(page, 'renderCue', cue, Math.pow(2, cents / 1200));
      const full = measure(r, cueSeconds(cue)).rms;
      const hi = measure({ ...r, left: highpass(r.left, r.sampleRate, 300) }, cueSeconds(cue)).rms;
      if (cents === 0) {
        high.set(cue, hi);
        rows.push(`${cue}: above 300 Hz rms ${hi.toFixed(4)} of ${full.toFixed(4)}`);
      }
      shares.push(`${((hi / full) * 100).toFixed(0)} %`);
      expect(hi / full, `${cue} at ${cents} cents`).toBeGreaterThanOrEqual(0.5);
    }
    rows[rows.length - 1] += ` (${shares[0]}; ${shares[1]} and ${shares[2]} at -${DETUNE_CENTS} and +${DETUNE_CENTS} cents)`;
  }
  process.stderr.write(rows.join('\n') + '\n');
  const nuke = high.get('nuke')!;
  for (const cue of CUES.filter((c) => c !== 'nuke')) expect(nuke, cue).toBeGreaterThan(high.get(cue)! * 1.1);
});

// ROADMAP R327: the soft clip did not hold a peak under 0.99. Its curve ends at 0.9894, but the shaper is oversampled
// twice and its resampling overshoots the curve on a bent peak: the close tank fight with 6 dB more into the clip than
// the game plays peaked 1.07 to 1.10, with 12 dB 1.21 to 1.26 (2.5 dB was enough: 0.984 to 1.006). A bound after the
// clip holds every sample to the curve's top (`CLIP_TOP`). Driven so (`drive`, the tests' own), three stretches of a
// game's plays peak at the top and no higher; what the game plays, the fight at 100 %, is all in the bound's straight
// part, a twentieth under its top or more, so the bound passes it whole.
test('sound: a close fight driven 6 and 12 dB harder into the clip peaks under 0.99; the game\'s own is under the bound (R327)', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const peakOf = (r: Rendered): number => [r.left, r.right].reduce((m, ch) => ch.reduce((p, v) => Math.max(p, Math.abs(v)), m), 0);
  expect(CLIP_TOP).toBeLessThan(0.99);
  expect(CLIP_TOP).toBeGreaterThan(0.98);
  const rows: string[] = [];
  for (const from of [0, 400, 1300]) {
    const peaks: number[] = [];
    for (const drive of [1, 2, 4]) {
      const r = await rendered(page, 'renderBattleMix', tankFight(), null, 1, from, false, 1, drive);
      peaks.push(peakOf(r));
    }
    rows.push(`R327 the close fight at 100 % from play ${from}: peak ${peaks[0]!.toFixed(4)} as played, ${peaks[1]!.toFixed(4)} with 6 dB more into the clip, ${peaks[2]!.toFixed(4)} with 12 dB (the bound ${CLIP_TOP.toFixed(4)})`);
    expect(peaks[0]!, `as played, from play ${from}`).toBeLessThan(CLIP_TOP * 0.95);
    for (const p of peaks.slice(1)) {
      expect(p, `driven, from play ${from}`).toBeLessThan(0.99);
      // The bound bit: the drive did reach it.
      expect(p, `driven, from play ${from}`).toBeGreaterThan(CLIP_TOP - 0.001);
    }
  }
  process.stderr.write(rows.join('\n') + '\n');
});

// ROADMAP R326: the same news is as loud from one play to the next. A play's detune moved a bell's pure tones against the
// room's echo of them: the peace's bell 3.6 dB under to 2.4 over its written loudness within the 30 cents, at its top as
// loud above 300 Hz as the nuke. Each cue is read at every 5 cents of its own range (`CUE_DETUNE`, through `cuePitch`
// as a play takes it: the bells have none): within 1.5 dB of itself as written, over the whole range and above 300 Hz;
// and the nuke at its quietest play there a tenth over every other cue at its loudest.
test('sound: a cue is as loud at every pitch a play gives it, the nuke over every other there (R326)', async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  const db = (a: number, b: number): number => 20 * Math.log10(a / b);
  const rows: string[] = [];
  const high = new Map<string, number[]>();
  for (const cue of CUES) {
    const pitches = [...new Set([0, -30, -25, -20, -15, -10, -5, 5, 10, 15, 20, 25, 30].map((cents) => cuePitch(cue, Math.pow(2, ((cents / 30) * DETUNE_CENTS) / 1200))))];
    const [full, hi]: [number[], number[]] = [[], []];
    for (const p of pitches) {
      const r = await rendered(page, 'renderCue', cue, p);
      full.push(measure(r, cueSeconds(cue)).rms);
      hi.push(measure({ ...r, left: highpass(r.left, r.sampleRate, 300) }, cueSeconds(cue)).rms);
    }
    high.set(cue, hi);
    const span = (xs: number[]): string => `${db(Math.min(...xs), xs[0]!).toFixed(1)} to ${db(Math.max(...xs), xs[0]!).toFixed(1)} dB`;
    rows.push(`R326 ${cue}: ${pitches.length} pitch${pitches.length > 1 ? 'es' : ''} of a play, ${span(full)} of its written loudness, ${span(hi)} above 300 Hz (${Math.min(...hi).toFixed(4)} to ${Math.max(...hi).toFixed(4)})`);
    expect(pitches.length, cue).toBe(CUE_DETUNE[cue] === 0 ? 1 : 13);
    for (const xs of [full, hi]) for (const v of xs) expect(Math.abs(db(v, xs[0]!)), cue).toBeLessThan(1.5);
  }
  process.stderr.write(rows.join('\n') + '\n');
  const nuke = Math.min(...high.get('nuke')!);
  for (const cue of CUES.filter((c) => c !== 'nuke')) expect(nuke, cue).toBeGreaterThan(Math.max(...high.get(cue)!) * 1.1);
});

// ROADMAP R317 (ADR-1225 (5), the user's pick of 7 December 2026): the alarm, the cue of nuclear news with no blast (a
// bomber stopped short, a new nuclear power: the nuke's cue until then). Its bars are every cue's, in the tests that go
// over `CUES` (R292a, R292d, R310a above and R294, R315 below). Here what makes it an alarm and not the blast: a siren
// winding up, so its pitch rises (a third of an octave or more from 0.4 s to 1.1 s, read as the period after which its
// two voices come round together: five of the lower one's, six of the upper's; its filter opening moves no period) and
// it swells (its first 0.3 s under 40 % of its 0.3 s from 0.7 s); at no moment near the blast (its loudest tenth of a
// second under half the nuke's); and under the nuke on a small speaker whatever the two plays' pitches: the alarm is
// nearly all above 300 Hz, where the nuke has three fifths of itself, so of the nuke's bars this is the nearest
// (R310a's test reads it as written; here at every pair of the detune's ends).
test('sound: the alarm is a siren winding up, never near the blast (R317)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const pitches = [0, -DETUNE_CENTS, DETUNE_CENTS].map((cents) => Math.pow(2, cents / 1200));
  const renders = new Map<string, Rendered[]>();
  for (const cue of ['alarm', 'nuke'] as const) {
    const of: Rendered[] = [];
    for (const p of pitches) of.push(await rendered(page, 'renderCue', cue, p));
    renders.set(cue, of);
  }
  const alarm = renders.get('alarm')![0]!;
  const seconds = cueSeconds('alarm');
  /**
   * The period of `r` at `at` s, in ms: the lag, of 8 to 22 ms, at which 80 ms of it are most like themselves. The two
   * voices are 6 to 5 apart: they come round together after five periods of the lower (21.5 ms at its first pitch, 10.7
   * at its last). Read at 0.4 s and 1.1 s, where that is 17.4 and 12.5 ms and twice it, 35 and 25 ms, is out of the range.
   */
  const period = (r: Rendered, at: number): number => {
    const a = Math.round(at * r.sampleRate);
    const n = Math.round(0.08 * r.sampleRate);
    let best = 0;
    let alike = -Infinity;
    for (let lag = Math.round(0.008 * r.sampleRate); lag <= Math.round(0.022 * r.sampleRate); lag++) {
      let ab = 0;
      let aa = 0;
      let bb = 0;
      for (let i = a; i < a + n; i++) {
        ab += r.left[i]! * r.left[i + lag]!;
        aa += r.left[i]! * r.left[i]!;
        bb += r.left[i + lag]! * r.left[i + lag]!;
      }
      const c = ab / Math.sqrt(aa * bb);
      if (c > alike) [alike, best] = [c, lag];
    }
    return (best / r.sampleRate) * 1000;
  };
  /** The loudest tenth of a second of `r` (steps of 10 ms). */
  const loudest = (r: Rendered): number => {
    let top = 0;
    for (let t = 0; t + 0.1 <= r.left.length / r.sampleRate; t += 0.01) top = Math.max(top, rmsOver(r, t, 0.1));
    return top;
  };
  const [early, late] = [period(alarm, 0.41), period(alarm, 1.11)];
  const [first, swelled] = [rmsOver(alarm, 0.01, 0.3), rmsOver(alarm, 0.71, 0.3)];
  const [top, blast] = [loudest(alarm), loudest(renders.get('nuke')![0]!)];
  const above = (r: Rendered, over: number): number => measure({ ...r, left: highpass(r.left, r.sampleRate, 300) }, over).rms;
  const alarms = renders.get('alarm')!.map((r) => above(r, seconds));
  const nukes = renders.get('nuke')!.map((r) => above(r, cueSeconds('nuke')));
  process.stderr.write(
    `R317 the alarm: its two voices come round together every ${early.toFixed(2)} ms at 0.4 s and every ${late.toFixed(2)} ms at 1.1 s (${(12 * Math.log2(early / late)).toFixed(1)} semitones up); ` +
      `its first 0.3 s ${first.toFixed(4)} RMS, 0.3 s from 0.7 s ${swelled.toFixed(4)} (${((first / swelled) * 100).toFixed(0)} %); its loudest 0.1 s ${top.toFixed(4)}, the nuke's ${blast.toFixed(4)} (${((top / blast) * 100).toFixed(0)} %); ` +
      `above 300 Hz at 0, -${DETUNE_CENTS} and +${DETUNE_CENTS} cents ${alarms.map((x) => x.toFixed(4)).join(', ')}, the nuke ${nukes.map((x) => x.toFixed(4)).join(', ')} (${(Math.min(...nukes) / Math.max(...alarms)).toFixed(2)} at the nearest pair)\n`,
  );
  expect(early / late).toBeGreaterThan(Math.pow(2, 1 / 3));
  expect(first).toBeLessThan(swelled * 0.4);
  expect(top).toBeLessThan(blast * 0.5);
  for (const n of nukes) for (const a of alarms) expect(n).toBeGreaterThan(a * 1.1);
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
  const r = await rendered(page, 'renderBattleMix', tankFight());
  const m = measure(r, 3);
  process.stderr.write(`R294 close tank fight at 50 m/px: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}\n`);
  const dir = process.env['SOUND_WAVS'];
  if (dir) writeFileSync(path.join(dir, 'battle-tank-fight-50m.wav'), wav(r));
  expect(m.peak).toBeLessThan(0.99);
  // Before R294 the same fight measured rms 0.116: now a quarter louder or more (0.19 measured).
  expect(m.rms).toBeGreaterThan(0.15);
  // The peak is under 0.99 by the bound after the soft clip (R327, below; the clip's curve alone did not hold it): what
  // can fail here is how much of the fight the clip bends (over its knee).
  const all = [...r.left, ...r.right];
  const bent = all.filter((x) => Math.abs(x) > CLIP_KNEE).length / all.length;
  process.stderr.write(`R294 close tank fight: ${(bent * 100).toFixed(2)} % of samples over the clip's knee\n`);
  expect(bent).toBeLessThan(0.02);
});

// R294: a cue of the news is heard over the close fight: it is in the fight's mix at most of its level alone (the
// compressor, the limiter and the clip are the fight's and the cue's together; the battles are lowered under a cue).
// Every cue (R310a: three before, the death's and the nuke's among them; the low cues' new layers go through the same compressor).
test('sound: the news is heard over a close tank fight (R294)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const fight = await rendered(page, 'renderBattleMix', tankFight());
  const rows: string[] = [];
  const shares: [string, number][] = [];
  for (const cue of CUES) {
    // The cue alone starts at 0.01 s, over the fight at 1 s: what the fight's mix gained, projected on the cue alone, is the
    // cue's level in it (the fight's own dip under the cue, `duckBattle`, is not the cue's and falls out of the projection).
    const solo = await rendered(page, 'renderCue', cue);
    // A cue that lowers the fight under it is read at one place. The two that lower nothing (R311: the town's and the
    // air's) are read at six and the mean taken (R324): what the mix gained by one of them is the cue and what the
    // compressor did to the fight beside it, which is as loud as the cue and falls on its wave by chance. The air's
    // read 137, 65, 0, -15, 118 and 64 % at these six before R324 and 17, -18, 123, 153, 141 and 95 % after it.
    const places = SOFT_CUES.has(cue) ? [1, 1.07, 1.13, 1.21, 1.29, 1.37] : [1];
    const at: number[] = [];
    for (const place of places) {
      const both = await rendered(page, 'renderBattleMix', tankFight(), cue, place);
      const shift = Math.round((place - 0.01) * both.sampleRate);
      const n = Math.min(solo.left.length, both.left.length - shift, Math.round((cueSeconds(cue) + 0.5) * both.sampleRate));
      let dot = 0;
      let self = 0;
      for (let i = 0; i < n; i++) {
        dot += (both.left[i + shift]! - fight.left[i + shift]!) * solo.left[i]!;
        self += solo.left[i]! * solo.left[i]!;
      }
      at.push(dot / self);
    }
    const share = at.reduce((a, b) => a + b, 0) / at.length;
    rows.push(`${cue} over the fight: ${(share * 100).toFixed(0)} % of its level alone${at.length > 1 ? ` (the mean of ${at.map((v) => (v * 100).toFixed(0)).join(', ')} at ${at.length} places)` : ''}`);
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
    const r = await rendered(page, 'renderBattle', s);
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
  const r = await rendered(page, 'renderRumble', 0.5, 3);
  const m = measure(r, 3);
  process.stderr.write(`rumble at 0.5: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}\n`);
  const dir = process.env['SOUND_WAVS'];
  if (dir) writeFileSync(path.join(dir, 'battle-rumble-half.wav'), wav(r));
  expect(m.rms).toBeGreaterThan(0.005);
  expect(m.peak).toBeLessThan(0.6);
});

// ROADMAP R312 (ADR-1225 (1)): the front far off, through the whole graph as the game schedules it. Ten seconds at full
// (30 formations in contact across the screen, a snapshot a second) at a cut of the director, 1,500 km across the view: in a
// window 1400 px wide (1,071 m/px, the rumble of T1 under it) and on a phone 390 px wide (3,846 m/px, the layer alone). Heard
// on a small speaker (above 300 Hz 0.003 RMS or more), under the music (0.01 or less over the whole range, a third of the
// quietest music layer), nowhere near a clip, and dull: next to nothing above 3 kHz.
// Read at the default volume since R316 (ADR-1225's addendum), where the game is what it was: each level half of the bar
// it had at 100 % before, when the volume doubled the drive (0.006, 0.02, a peak of 0.3, 0.002 for three in contact).
function farFront(m: number, engaged = 30): BattleHeard[] {
  const contacts = Array.from({ length: engaged }, (_, i) => ((i * 7) % 30) / 29);
  return Array.from({ length: 11 }, (_, i) => ({ now: 1000 + i * 1000, metresPerPx: m, kmAcross: 1500, engaged, paused: false, voices: [], contacts }));
}

test("sound: a front far off is heard on a small speaker and stays under the music, at a desk's cut and at a phone's (R312)", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  const rows: string[] = [];
  for (const [name, m] of [['desk', 1071], ['phone', 3846]] as const) {
    const r = await rendered(page, 'renderBattleMix', farFront(m), null, 1, 0, false, VOLUME_DEFAULT);
    const all = measure(r, 10);
    const hi = measure({ ...r, left: highpass(r.left, r.sampleRate, 300) }, 10).rms;
    const top = measure({ ...r, left: highpass(r.left, r.sampleRate, 3000) }, 10).rms;
    rows.push(`R312 far front at full, a ${name}'s cut (${m} m/px): peak ${all.peak.toFixed(3)}, rms ${all.rms.toFixed(4)}, above 300 Hz ${hi.toFixed(4)}, above 3 kHz ${top.toFixed(4)}`);
    writeWav(`far-front-${name}`, r);
    expect(hi, name).toBeGreaterThanOrEqual(0.003);
    expect(all.rms, name).toBeLessThanOrEqual(0.01);
    expect(all.peak, name).toBeLessThan(0.15);
    expect(top / hi, name).toBeLessThan(0.15);
  }
  // A small fight (three in contact) is fewer guns as loud each, and none in contact is silence.
  const few = await rendered(page, 'renderBattleMix', farFront(3846, 3), null, 1, 0, false, VOLUME_DEFAULT);
  const none = await rendered(page, 'renderBattleMix', farFront(3846, 0), null, 1, 0, false, VOLUME_DEFAULT);
  const fewHi = measure({ ...few, left: highpass(few.left, few.sampleRate, 300) }, 10).rms;
  rows.push(`R312 far front, three in contact on a phone: peak ${measure(few, 10).peak.toFixed(3)}, above 300 Hz ${fewHi.toFixed(4)}; none in contact: peak ${measure(none, 10).peak.toFixed(4)}`);
  process.stderr.write(rows.join('\n') + '\n');
  writeWav('far-front-phone-three', few);
  expect(fewHi).toBeGreaterThan(0.001);
  expect(measure(few, 10).peak).toBeLessThan(0.15);
  expect(measure(none, 10).peak).toBeLessThan(0.00005);
});

test('sound: every interface sound is heard, short, under the news and never clips (R292b)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const dir = process.env['SOUND_WAVS'];
  if (dir) mkdirSync(dir, { recursive: true });
  const rows: string[] = [];
  // Read at the default volume since R316 (ADR-1225's addendum), where the game is what it was: each level half of the bar it
  // had at 100 % before, when the volume doubled the drive (a peak of 0.3, 0.005), and its end read against half as well.
  for (const s of UI_SOUNDS) {
    const r = await rendered(page, 'renderUi', s, VOLUME_DEFAULT);
    const m = measure(r, notesSeconds(UI_NOTES[s]), 0.0005);
    rows.push(`${s}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, tail ${m.tail.toFixed(2)} s`);
    if (dir) writeFileSync(path.join(dir, `ui-${s}.wav`), wav(r));
    expect(m.peak, s).toBeLessThan(0.15);
    expect(m.rms, s).toBeGreaterThan(0.0025);
    // A press is over before the next can come: within 0.3 s, its echo with it, at most 0.6 s.
    expect(notesSeconds(UI_NOTES[s]), s).toBeLessThanOrEqual(0.3);
    expect(m.tail, s).toBeLessThanOrEqual(0.6);
  }
  process.stderr.write(rows.join('\n') + '\n');
});

// ROADMAP R321a (ADR-1225 (10)): the speed's tick is played at its level's pitch, up to two octaves over its notes as
// written, and the loop above reads it as written alone. Every level's tick within every interface sound's bars, and
// the pitch in what is rendered, not in a record of it: of the nine levels' pitches a tick is loudest at its own, by 6 dB
// over any other's.
test("sound: the speed's tick at each of the nine levels is within the interface sounds' bars and carries its level's pitch (R321a)", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const dir = process.env['SOUND_WAVS'];
  if (dir) mkdirSync(dir, { recursive: true });
  const pitches = SPEED_LEVELS.map((_, l) => speedPitch(l));
  const body = UI_NOTES.speed[0]!;
  /** The power of a render's left at `hz` over its first 0.15 s (Goertzel). */
  const powerAt = (r: Rendered, hz: number): number => {
    const n = Math.min(r.left.length, Math.round(0.15 * r.sampleRate));
    const w = (2 * Math.PI * hz) / r.sampleRate;
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i++) {
      re += r.left[i]! * Math.cos(w * i);
      im -= r.left[i]! * Math.sin(w * i);
    }
    return (re * re + im * im) / (n * n);
  };
  const rows: string[] = [];
  for (let l = 0; l < pitches.length; l++) {
    const r = await rendered(page, 'renderUi', 'speed', VOLUME_DEFAULT, pitches[l]!);
    const m = measure(r, notesSeconds(UI_NOTES.speed), 0.0005);
    const powers = pitches.map((p) => powerAt(r, body.hz * p));
    const over = 10 * Math.log10(powers[l]! / Math.max(...powers.filter((_, k) => k !== l)));
    rows.push(`speed at level ${l} (${(body.hz * pitches[l]!).toFixed(0)} Hz): peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, tail ${m.tail.toFixed(2)} s, its pitch ${over.toFixed(1)} dB over any other level's`);
    if (dir) writeFileSync(path.join(dir, `ui-speed-${l}.wav`), wav(r));
    expect(m.peak, `level ${l}`).toBeLessThan(0.15);
    expect(m.rms, `level ${l}`).toBeGreaterThan(0.0025);
    expect(m.tail, `level ${l}`).toBeLessThanOrEqual(0.6);
    expect(over, `level ${l}`).toBeGreaterThanOrEqual(6);
  }
  process.stderr.write(rows.join('\n') + '\n');
});

// ROADMAP R325: a written sound is read as the game plays it. Before, a render played its sound 10 ms into a new
// context, whose compressor lets the first 60 ms through too quiet: the record was up to 44 % under what a player hears.
// Every render of a written sound (a cue, a cue with no room, an interface sound, the call, a battle sound) is warm
// unless asked cold: as one asked warm within a hundredth, and its first 60 ms louder than the cold render's.
test('sound: a written sound is rendered with the context warm, as the game plays it (R325)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const first = (r: Rendered): number => rmsOver(r, 0.01, 0.06);
  // Alike, not the same samples: two renders of one sound differ in their last digits.
  const alike = (a: Rendered, b: Rendered): boolean => a.left.length === b.left.length && Math.abs(first(a) / first(b) - 1) < 0.01 && Math.abs(measure(a, 1).rms / measure(b, 1).rms - 1) < 0.01;
  const rows: string[] = [];
  // `w`: no word of it (the rule), warm asked for, cold asked for.
  const read = async (name: string, by: (w: boolean[]) => Promise<Rendered>, least: number): Promise<void> => {
    const [plain, warm, cold] = [await by([]), await by([true]), await by([false])];
    rows.push(`${name}: its first 60 ms ${first(plain).toFixed(4)} RMS warm, ${first(cold).toFixed(4)} cold (${(first(plain) / first(cold)).toFixed(2)} times)`);
    expect(alike(plain, warm), name).toBe(true);
    expect(alike(plain, cold), name).toBe(false);
    expect(first(plain) / first(cold), name).toBeGreaterThan(least);
  };
  for (const cue of ['nuke', 'town'] as const) {
    await read(`the ${cue} cue`, (w) => rendered(page, 'renderCue', cue, 1, ...w), 1.5);
    await read(`the ${cue} cue with no room`, (w) => rendered(page, 'renderCueDry', cue, 1, ...w), 1.5);
  }
  for (const s of ['flak', 'cannon'] as const) await read(`${s} as written`, (w) => rendered(page, 'renderBattle', s, null, 1, ...w), 1.5);
  await read('an order', (w) => rendered(page, 'renderUi', 'order', 1, 1, ...w), 1.5);
  await read('the call', (w) => rendered(page, 'renderCall', ...w), 1.5);
  process.stderr.write(rows.join('\n') + '\n');
});

// ROADMAP R324: every struck tone began with a tick at 440 Hz. `playNotes` gave an oscillator its pitch by
// `setValueAtTime` at its start, and Chromium played it at an oscillator's default 440 Hz until the next render block of
// 128 frames, up to 2.9 ms, and from a phase that went by where in the block the note began. Read with nothing after the
// notes (`renderBare`): a tone struck at any place in a block is the tone as written from its first sample, and a cue
// placed at two places in a block is the same sound.
test('sound: a struck tone begins at its own pitch wherever in a render block it starts; a cue placed elsewhere is the same cue (R324)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const rate = 44100;
  const rows: string[] = [];
  /** How far `got` from frame `from` is from `want`, as a share of `want`'s level, at the best of a frame either way. */
  const apart = (got: readonly number[], from: number, want: readonly number[]): number => {
    let best = Infinity;
    for (const d of [-1, 0, 1]) {
      if (from + d < 0 || from + d + want.length > got.length) continue;
      let err = 0;
      let self = 0;
      for (let i = 0; i < want.length; i++) {
        err += (got[from + d + i]! - want[i]!) ** 2;
        self += want[i]! ** 2;
      }
      best = Math.min(best, Math.sqrt(err / self));
    }
    return best;
  };
  // A sine far from 440 Hz, with a rise fast enough that its first block is heard: as written, its first 256 frames.
  for (const hz of [1760, 110]) {
    const tone = { wave: 'sine', hz, at: 0, dur: 0.2, gain: 0.5, attack: 0.001 } as const;
    const written = Array.from({ length: 256 }, (_, i) => {
      const t = i / rate;
      const env = t < tone.attack ? (tone.gain * t) / tone.attack : tone.gain * Math.pow(0.0001 / tone.gain, (t - tone.attack) / (tone.dur - tone.attack));
      return env * Math.sin(2 * Math.PI * hz * t);
    });
    const firsts: number[][] = [];
    for (const frame of [1280, 1280 + 17, 1280 + 64, 1280 + 100, 1280 + 127]) {
      const got = await rendered(page, 'renderBare', [tone], (frame + 0.25) / rate, 0.25);
      const off = apart(got, frame, written);
      rows.push(`a ${hz} Hz tone struck at frame ${frame % 128} of its block: ${(off * 100).toFixed(2)} % from the tone as written over its first 256 frames`);
      expect(off, `${hz} Hz at frame ${frame % 128}`).toBeLessThan(0.02);
      const lag = [-1, 0, 1].reduce((b, d) => (apart(got, frame + d, written) < apart(got, frame + b, written) ? d : b), 0);
      firsts.push(got.slice(frame + lag, frame + lag + 256));
    }
    // And the same samples wherever it starts.
    for (const f of firsts.slice(1)) expect(apart(f, 0, firsts[0]!), `${hz} Hz`).toBeLessThan(0.005);
  }
  // A filter has no such fault, and is left as it was: a burst of noise through each kind of filter, and a sawtooth
  // through its lowpass, are the same samples wherever in a block they start (with the filter's pitch set outright too:
  // tried, no sample moved).
  const filtered = [
    { wave: 'noise', hz: 3000, at: 0, dur: 0.05, gain: 0.5, attack: 0.0005 },
    { wave: 'noise', hz: 3000, at: 0, dur: 0.05, gain: 0.5, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 1500, to: 200, at: 0, dur: 0.05, gain: 0.5, filter: 'bandpass', q: 4, attack: 0.0005 },
    { wave: 'sawtooth', hz: 220, at: 0, dur: 0.05, gain: 0.5, lp: 3000, attack: 0.0005 },
    { wave: 'sawtooth', hz: 220, at: 0, dur: 0.05, gain: 0.5, lp: 3000, lpTo: 300, attack: 0.0005 },
  ] as const;
  for (const [k, note] of filtered.entries()) {
    const firsts: number[][] = [];
    for (const frame of [1280, 1280 + 17, 1280 + 64, 1280 + 100, 1280 + 127]) {
      const got = await rendered(page, 'renderBare', [note], (frame + 0.25) / rate, 0.1);
      firsts.push(got.slice(frame - 1, frame + 300));
    }
    const off = Math.max(...firsts.slice(1).map((f) => apart(f, 1, firsts[0]!.slice(1, 257))));
    rows.push(`filtered note ${k} (${note.wave}${'filter' in note ? ' ' + note.filter : ''}${'lp' in note ? ' lowpass' : ''}): ${(off * 100).toFixed(2)} % apart at the most between five places in a block`);
    expect(off, `filtered note ${k}`).toBeLessThan(0.005);
  }
  // Every cue's own notes at two places in a block: one sound (before, a pure tone's two plays were a phase apart).
  for (const cue of CUES) {
    const seconds = cueSeconds(cue) + 0.1;
    const [a, b] = [441, 441 + 61];
    const one = await rendered(page, 'renderBare', CUE_NOTES[cue], (a + 0.25) / rate, seconds);
    const two = await rendered(page, 'renderBare', CUE_NOTES[cue], (b + 0.25) / rate, seconds);
    const n = Math.round(cueSeconds(cue) * rate) - 64;
    let dot = 0;
    let self = 0;
    for (let i = 0; i < n; i++) {
      dot += two[b + i]! * one[a + i]!;
      self += one[a + i]! * one[a + i]!;
    }
    rows.push(`${cue} placed 61 frames on: ${((dot / self) * 100).toFixed(1)} % of itself`);
    expect(dot / self, cue).toBeGreaterThan(0.99);
    expect(dot / self, cue).toBeLessThan(1.01);
  }
  process.stderr.write(rows.join('\n') + '\n');
});

// ROADMAP R318 (ADR-1225, the user's "A sound for your nation"): the call, heard before the cue of news that is the played
// nation's own. Its bars are an interface sound's, read as the test above read them when this was written (at the default
// volume, the context cold: asked for here, since R325 made warm the rule), and its loudness is under the war cue's,
// read both ways: cold, as every cue's loudness was read then, and warm, as the game plays the two (a context's first
// tenth of a second is quiet and the call is nearly all in it: `WARM_SECONDS`).
// Beside the item's bars: half its loudness or more above 300 Hz, as R310a asks of every cue; and what makes it a ring:
// nine strokes 28 ms apart, read warm as the loudness of each 4 ms rising to a peak over half the loudest nine times.
test('sound: the call is as short and as quiet as an interface sound, under the war cue, and rings (R318)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const dir = process.env['SOUND_WAVS'];
  if (dir) mkdirSync(dir, { recursive: true });
  const call = (warm: boolean): Promise<Rendered> => rendered(page, 'renderCall', warm, VOLUME_DEFAULT);
  const war = (warm: boolean): Promise<Rendered> => rendered(page, 'renderCue', 'war', 1, warm, VOLUME_DEFAULT);
  const cold = await call(false);
  const m = measure(cold, CALL_SECONDS, 0.0005);
  expect(m.peak).toBeLessThan(0.15);
  expect(m.rms).toBeGreaterThan(0.0025);
  expect(CALL_SECONDS).toBeLessThanOrEqual(0.3);
  expect(m.tail).toBeLessThanOrEqual(0.6);
  const high = measure({ ...cold, left: highpass(cold.left, cold.sampleRate, 300) }, CALL_SECONDS).rms;
  expect(high / m.rms).toBeGreaterThanOrEqual(0.5);
  const bugle = measure(await war(false), cueSeconds('war'));
  expect(m.rms).toBeLessThan(bugle.rms);
  const warm = await call(true);
  const w = measure(warm, CALL_SECONDS, 0.0005);
  if (dir) writeFileSync(path.join(dir, 'call.wav'), wav(warm));
  // Every bar on the warm figures too (R325): as a player hears it.
  expect(w.rms).toBeGreaterThan(0.0025);
  const highWarm = measure({ ...warm, left: highpass(warm.left, warm.sampleRate, 300) }, CALL_SECONDS).rms;
  expect(highWarm / w.rms).toBeGreaterThanOrEqual(0.5);
  const bugleWarm = measure(await war(true), cueSeconds('war'));
  expect(w.peak).toBeLessThan(0.15);
  expect(w.tail).toBeLessThanOrEqual(0.6);
  expect(w.rms).toBeLessThan(bugleWarm.rms);
  // The strokes: the loudness of each 4 ms from the notes' start.
  const step = 0.004;
  const levels: number[] = [];
  for (let k = 0; k < 90; k++) {
    const [a, b] = [Math.round((0.01 + k * step) * warm.sampleRate), Math.round((0.01 + (k + 1) * step) * warm.sampleRate)];
    let e = 0;
    for (let i = a; i < b; i++) e += (warm.left[i] ?? 0) ** 2;
    levels.push(Math.sqrt(e / (b - a)));
  }
  const top = Math.max(...levels);
  const peaks = levels.flatMap((v, k) => (k > 0 && v > top / 2 && v > levels[k - 1]! && v >= (levels[k + 1] ?? 0) ? [k] : []));
  const gaps = peaks.slice(1).map((k, i) => (k - peaks[i]!) * step);
  process.stderr.write(
    `call: at the default, cold: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)} (the war ${bugle.rms.toFixed(4)}), tail ${m.tail.toFixed(2)} s, ${((high / m.rms) * 100).toFixed(0)} % above 300 Hz; ` +
      `warm: peak ${w.peak.toFixed(3)}, rms ${w.rms.toFixed(4)} (the war ${bugleWarm.rms.toFixed(4)}), tail ${w.tail.toFixed(2)} s, ${((highWarm / w.rms) * 100).toFixed(0)} % above 300 Hz; ` +
      `${peaks.length} strokes, ${Math.min(...gaps).toFixed(3)} to ${Math.max(...gaps).toFixed(3)} s apart, the quietest ${((Math.min(...peaks.map((k) => levels[k]!)) / top) * 100).toFixed(0)} % of the loudest\n`,
  );
  expect(peaks.length).toBe(9);
  for (const g of gaps) {
    expect(g).toBeGreaterThanOrEqual(0.024 - 1e-9);
    expect(g).toBeLessThanOrEqual(0.032 + 1e-9);
  }
});

test('sound: every battle sound is heard, never clips and is over within its echo (R292c)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const dir = process.env['SOUND_WAVS'];
  if (dir) mkdirSync(dir, { recursive: true });
  const rows: string[] = [];
  const nuke = measure(await rendered(page, 'renderCue', 'nuke'), cueSeconds('nuke'));
  for (const s of BATTLE_SOUNDS) {
    const r = await rendered(page, 'renderBattle', s);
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

// ROADMAP R315 (ADR-1225's addendum): no two shots alike. The bars of a battle sound (R292c) and of a tank gun against
// rifles (R295, R296) on sixteen plays of each sound as the game plays them (`renderBattle(s, n)`: the play's notes at its
// pitch from its place in the noise, its level left out), not on the written sound alone. A play is read as the game
// plays it, the compressor open (`WARM_SECONDS`): a sound 10 ms into a new context is read up to four times too quiet
// over its first 60 ms (so the written sounds above were until R325: a written tank gun 0.0686 there, 0.0874 read as the
// plays are).
const PLAYS = 16;
const span = (xs: readonly number[], digits: number, by = 1): string => `${(Math.min(...xs) * by).toFixed(digits)} to ${(Math.max(...xs) * by).toFixed(digits)}`;

test('sound: sixteen plays of every battle sound hold its bars, and a tank gun is apart from rifles between any two of them (R315)', async ({ page }) => {
  test.setTimeout(300_000);
  await open(page);
  const nuke = measure(await rendered(page, 'renderCue', 'nuke', 1, true), cueSeconds('nuke'));
  const rows: string[] = [`the nuke, warm: rms ${nuke.rms.toFixed(4)}`];
  const of = new Map<string, { rms: number[]; peak: number[]; bass: number[]; ring: number[]; after: number[] }>();
  for (const s of BATTLE_SOUNDS) {
    const got = { rms: [] as number[], peak: [] as number[], bass: [] as number[], ring: [] as number[], after: [] as number[] };
    for (let n = 0; n < PLAYS; n++) {
      const r = await rendered(page, 'renderBattle', s, n);
      const seconds = notesSeconds(battlePlay(s, n).notes);
      const m = measure(r, seconds);
      // R292c's on every play: under full scale, quieter than the nuke, heard, and over within the echo after its notes.
      expect(m.peak, `${s}, play ${n}`).toBeLessThan(0.99);
      expect(m.rms, `${s}, play ${n}`).toBeLessThan(nuke.rms);
      expect(m.rms, `${s}, play ${n}`).toBeGreaterThan(0.005);
      expect(m.tail, `${s}, play ${n}`).toBeLessThanOrEqual(seconds + 1.7);
      got.rms.push(m.rms);
      got.peak.push(m.peak);
      got.after.push(m.tail - seconds);
      got.bass.push(bassShare(r.left, r.sampleRate, 250));
      got.ring.push(ringSeconds(r.left, r.sampleRate));
    }
    of.set(s, got);
    const written = measure(await rendered(page, 'renderBattle', s, null, 1, true), notesSeconds(BATTLE_NOTES[s]));
    rows.push(
      `${s}, ${PLAYS} plays: rms ${span(got.rms, 4)} (written, warm, ${written.rms.toFixed(4)}), peak ${span(got.peak, 3)}, ${span(got.bass, 1, 100)} % under 250 Hz, rings ${span(got.ring, 2)} s, over ${span(got.after, 2)} s after its notes`,
    );
  }
  const cannon = of.get('cannon')!;
  const rifles = of.get('smallArms')!;
  rows.push(
    `R296 between any two of them: the quietest tank gun ${(Math.min(...cannon.rms) / Math.max(...rifles.rms)).toFixed(2)} times the loudest rifles; the shortest ring of a tank gun ${(Math.min(...cannon.ring) - Math.max(...rifles.ring)).toFixed(2)} s over the longest of rifles`,
  );
  process.stderr.write(rows.join('\n') + '\n');
  // R295 on every play: a tank gun is mostly bass, a burst of rifles hardly any.
  expect(Math.min(...cannon.bass)).toBeGreaterThan(0.5);
  expect(Math.max(...rifles.bass)).toBeLessThan(0.1);
  // R296 between any two of these plays, not the written two alone (a play's level aside, as the written sounds are read:
  // with it the worst pair of 96 plays of each is 2.99, main's 3.25, ADR-1225's addendum): the quietest tank gun three times
  // the loudest burst of rifles or more, and the tank gun whose ring is shortest rings half a second longer than the burst
  // whose ring is longest.
  expect(Math.min(...cannon.rms)).toBeGreaterThan(3 * Math.max(...rifles.rms));
  expect(Math.min(...cannon.ring)).toBeGreaterThan(Math.max(...rifles.ring) + 0.5);
});

/** A render's loudness over time: the RMS of each 10 ms of its left over `seconds` from where its notes begin (10 ms in). */
function loudnessOverTime(r: Rendered, seconds: number): number[] {
  const from = Math.round(0.01 * r.sampleRate);
  const w = Math.round(0.01 * r.sampleRate);
  const out: number[] = [];
  for (let k = 0; k < Math.ceil((seconds * r.sampleRate) / w); k++) {
    let e = 0;
    let c = 0;
    for (let i = from + k * w; i < from + (k + 1) * w && i < r.left.length; i++) {
      e += r.left[i]! * r.left[i]!;
      c++;
    }
    out.push(c > 0 ? Math.sqrt(e / c) : 0);
  }
  return out;
}

/** How alike two series are (Pearson's correlation: 1 is one shape, at any two levels). */
function alike(a: readonly number[], b: readonly number[]): number {
  const n = Math.max(a.length, b.length);
  const mean = (x: readonly number[]): number => x.reduce((s, v) => s + v, 0) / n;
  const ma = mean(a);
  const mb = mean(b);
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < n; i++) {
    const x = (a[i] ?? 0) - ma;
    const y = (b[i] ?? 0) - mb;
    ab += x * y;
    aa += x * x;
    bb += y * y;
  }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}

// R315's measure of "one sound again": two plays' loudness over time, in 10 ms steps over the longer of the two, and how
// alike the two are. What main played before (the written notes at two pitches 60 cents apart, as far as two of its plays
// could be, from one place in the noise) reads 1.00 by it; a place in the noise of its own alone reads 1.00 too (the measure
// does not hear which noise). Of sixteen plays, each against the next: 0.8 or less in the median for the two sounds heard
// most often, rifles and flak.
test("sound: two plays running of rifles, and of flak, are not one sound again: their loudness over time alike 0.8 or less in the median (R315)", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const rows: string[] = [];
  const medians: [string, number, number][] = [];
  for (const s of ['smallArms', 'flak'] as const) {
    const written = notesSeconds(BATTLE_NOTES[s]);
    const low = await rendered(page, 'renderBattle', s, null, Math.pow(2, -DETUNE_CENTS / 1200), true);
    const high = await rendered(page, 'renderBattle', s, null, Math.pow(2, DETUNE_CENTS / 1200), true);
    const before = alike(loudnessOverTime(low, written), loudnessOverTime(high, written));
    const plays: { seconds: number; r: Rendered }[] = [];
    for (let n = 0; n < PLAYS; n++) {
      plays.push({ seconds: notesSeconds(battlePlay(s, n).notes), r: await rendered(page, 'renderBattle', s, n) });
    }
    const pairs = plays.slice(1).map((p, i) => {
      const over = Math.max(p.seconds, plays[i]!.seconds);
      return alike(loudnessOverTime(plays[i]!.r, over), loudnessOverTime(p.r, over));
    });
    const sorted = [...pairs].sort((x, y) => x - y);
    const median = sorted[(sorted.length - 1) / 2]!;
    rows.push(`${s}: the written sound at -${DETUNE_CENTS} and +${DETUNE_CENTS} cents alike ${before.toFixed(2)}; ${PLAYS} plays, each against the next: median ${median.toFixed(2)} (${span(pairs, 2)})`);
    medians.push([s, before, median]);
  }
  process.stderr.write(rows.join('\n') + '\n');
  for (const [s, before, median] of medians) {
    expect(before, s).toBeGreaterThan(0.95);
    expect(median, s).toBeLessThanOrEqual(0.8);
  }
});

// R294's fight on R315's plays: the fight above starts every sound's plays from the first; a game is somewhere else in each
// sound's plays, and each place is another fight (other shapes of each gun, other draws). Its bars at seven other places
// (twenty were measured: 1.42 to 1.85 % over the knee).
test("sound: the close tank fight is loud, never clips and is bent as little at seven other places in a game's plays (R294, R315)", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const rows: string[] = [];
  const got: [number, Measure, number][] = [];
  for (const from of [100, 400, 700, 1000, 1300, 1600, 1900]) {
    const r = await rendered(page, 'renderBattleMix', tankFight(), null, 1, from);
    const m = measure(r, 3);
    const all = [...r.left, ...r.right];
    const bent = all.filter((x) => Math.abs(x) > CLIP_KNEE).length / all.length;
    rows.push(`the close tank fight from play ${from}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, ${(bent * 100).toFixed(2)} % of samples over the clip's knee`);
    got.push([from, m, bent]);
  }
  process.stderr.write(rows.join('\n') + '\n');
  for (const [from, m, bent] of got) {
    expect(m.peak, `from play ${from}`).toBeLessThan(0.99);
    expect(m.rms, `from play ${from}`).toBeGreaterThan(0.15);
    expect(bent, `from play ${from}`).toBeLessThan(0.02);
  }
});

// The news over that fight at other places in the plays, read as R310a reads a cue over the music: against the cue alone
// placed where it is in the mix. R294's test above projects what the fight's mix gained on the cue 10 ms into a render of
// its own, and two things bend that reading. What the mix gained is the cue and also the fight's own dip under it, which
// falls out of the projection only as far as the fight is unlike the cue (by where the plays stood it read the air raid's
// cue 42 to 71 % on main before R315; 64 % from the first play, where that test reads it). And a projection is sample for
// sample, while a note's samples are by where in a render block it starts (ROADMAP's list, the tick at 440 Hz): the cue at
// 10 ms is not the cue at 1 s. Here the fight is lowered as under the cue in both renders (`silent`), so that what the one
// with the cue has over the other is the cue; and the cue alone is the same render with no fight in it. So read, main had
// every cue at 84 to 99 % of its level alone whatever the plays (the war's 85 to 87 %, where R294's reading gave 65 %).
test("sound: the news is heard over the close tank fight at three places in a game's plays (R294, R315)", async ({ page }) => {
  test.setTimeout(300_000);
  await open(page);
  const rows: string[] = [];
  const shares: [string, number][] = [];
  const alone = new Map<string, Rendered>();
  for (const cue of CUES) alone.set(cue, await rendered(page, 'renderBattleMix', [], cue, 1));
  for (const from of [0, 400, 1300]) {
    const row: string[] = [];
    for (const cue of CUES) {
      const solo = alone.get(cue)!;
      const both = await rendered(page, 'renderBattleMix', tankFight(), cue, 1, from);
      const under = await rendered(page, 'renderBattleMix', tankFight(), cue, 1, from, true);
      // From 10 ms before the cue, over its notes and half a second of its echo.
      const at = Math.round(0.99 * both.sampleRate);
      const n = Math.min(solo.left.length, both.left.length, under.left.length, at + Math.round((cueSeconds(cue) + 0.5) * both.sampleRate));
      let dot = 0;
      let self = 0;
      for (let i = at; i < n; i++) {
        dot += (both.left[i]! - under.left[i]!) * solo.left[i]!;
        self += solo.left[i]! * solo.left[i]!;
      }
      row.push(`${cue} ${((dot / self) * 100).toFixed(0)}`);
      shares.push([`${cue} from play ${from}`, dot / self]);
    }
    rows.push(`the news over the fight from play ${from}, % of its level alone: ${row.join(', ')}`);
  }
  process.stderr.write(rows.join('\n') + '\n');
  for (const [what, share] of shares) expect(share, what).toBeGreaterThan(0.6);
});

// ROADMAP R316 (ADR-1225 (6), ADR-1226): one balance at every main volume. Until R316 the main volume stood before the
// compressor, which holds a close fight and lets the music and the news through: from 100 % down to 25 % the music fell
// 12.0 dB and the close tank fight 7.5 dB, so the fight was 14.0 dB over the war's music at the default (50 %), 15.2 dB at
// 25 % and 10.7 dB at 100 %. The volume is now a gain after the compressor (`volumeGain`: −6, 0, +1, +2 dB at 25, 50, 75
// and 100 %), the drive into it the default's: every step moves the music by the law and the fight with it (within
// 0.25 dB: the limiter, after the volume, takes 0.13 dB of the fight at 100 %; the item's bar is 1 dB from step to step);
// nothing clips at any step, and the fight is bent as little as R294 allows (under 2 % of its samples over the clip's knee,
// at the play counts where it is bent the most of twenty-four); at the default everything is what it was. The limiter
// stands after the volume and holds the fight's cracks above the default as it did at the old 100 % (peaks 0.889 to 0.899
// there, 0.889 to 0.900 now; bar 0.92): with the volume after the limiter they were left to the clip, 0.95 to 0.96.
const dB = (x: number): number => 20 * Math.log10(x);
/** The RMS of a render's left from `from` s for `seconds`. */
function rmsOver(r: Rendered, from: number, seconds: number): number {
  const a = Math.round(from * r.sampleRate);
  const b = Math.min(r.left.length, a + Math.round(seconds * r.sampleRate));
  let e = 0;
  for (let i = a; i < b; i++) e += r.left[i]! * r.left[i]!;
  return Math.sqrt(e / Math.max(1, b - a));
}
const STEPS = VOLUME_DB.map(([v]) => v);
/**
 * The game at the default volume, as R316 found it and kept it: the RMS of the music over 20 s at tension a half and 1, of
 * the close tank fight over its 3 s, and of each cue alone and over the fight (its level alone times its share there),
 * over its notes and half a second of its echo. First read before R316 (185f282f, through these renders): music 0.02976
 * and 0.03627, the fight 0.18259, the cues 0.01117 (the town's) to 0.06569 (the nuke's). Read again at R324, which took
 * the tick at 440 Hz off every tone and so moved each a little (ADR-1228's addendum, put to the user): the music at
 * tension a half +0.28 dB and at 1 -0.04, the fight +0.82 dB (a gun's low tones begin as written and several guns
 * add up more), the cues -0.14 to +0.18 dB alone.
 */
const BEFORE_AT_DEFAULT = {
  music: { half: 0.03073, full: 0.03611 },
  fight: 0.2007,
  alone: { nuke: 0.06707, war: 0.02219, death: 0.04379, capital: 0.03464, return: 0.02976, peace: 0.0302, town: 0.01118, air: 0.01866 },
  over: { nuke: 0.06641, war: 0.02216, death: 0.04298, capital: 0.03456, return: 0.02972, peace: 0.03019, town: 0.01118, air: 0.01866 },
} as const;
/** Whether `cue` was a cue then: one made since (R317's alarm) has no figure from before. */
const wasThen = (cue: string): cue is keyof typeof BEFORE_AT_DEFAULT.alone => cue in BEFORE_AT_DEFAULT.alone;

test('sound: the main volume moves the music and a close tank fight alike, and nothing clips at any step (R316)', async ({ page }) => {
  test.setTimeout(300_000);
  await open(page);
  const rows: string[] = [];
  const music: number[] = [];
  const fight: number[] = [];
  for (const v of STEPS) {
    const m = measure(await rendered(page, 'renderMusic', 1, 20, null, 1, true, v), 20);
    expect(m.peak, `the music at ${v}`).toBeLessThan(0.99);
    music.push(m.rms);
    const peaks: number[] = [];
    const bents: number[] = [];
    // From play 0, and from the two of twenty-four places in a game's plays where the fight is bent the most.
    for (const from of [0, 400, 1300]) {
      const r = await rendered(page, 'renderBattleMix', tankFight(), null, 1, from, false, v);
      const fm = measure(r, 3);
      const all = [...r.left, ...r.right];
      const bent = all.filter((x) => Math.abs(x) > CLIP_KNEE).length / all.length;
      expect(fm.peak, `the fight at ${v} from play ${from}`).toBeLessThan(0.92);
      expect(bent, `the fight at ${v} from play ${from}`).toBeLessThan(0.02);
      if (from === 0) fight.push(fm.rms);
      peaks.push(fm.peak);
      bents.push(bent);
    }
    const i = fight.length - 1;
    rows.push(`R316 at ${v * 100} %: the war's music ${music[i]!.toFixed(5)} (${dB(music[i]!).toFixed(2)} dB), the close tank fight ${fight[i]!.toFixed(5)} (${dB(fight[i]!).toFixed(2)} dB), ${(dB(fight[i]!) - dB(music[i]!)).toFixed(2)} dB over it; the fight's peaks ${span(peaks, 3)}, ${span(bents, 2, 100)} % over the clip's knee`);
  }
  process.stderr.write(rows.join('\n') + '\n');
  const at = STEPS.indexOf(VOLUME_DEFAULT);
  // The default is what it was.
  expect(Math.abs(dB(music[at]!) - dB(BEFORE_AT_DEFAULT.music.full))).toBeLessThan(0.2);
  expect(Math.abs(dB(fight[at]!) - dB(BEFORE_AT_DEFAULT.fight))).toBeLessThan(0.2);
  const balance = dB(fight[at]!) - dB(music[at]!);
  VOLUME_DB.forEach(([v, law], i) => {
    // The music moves by the law, and the fight with it.
    expect(Math.abs(dB(music[i]!) - dB(music[at]!) - law), `the music at ${v}`).toBeLessThan(0.05);
    expect(Math.abs(dB(fight[i]!) - dB(music[i]!) - balance), `the balance at ${v}`).toBeLessThan(0.25);
    if (i === 0) return;
    // Louder at every step, the two within 1 dB of each other from one to the next (the item's bar).
    expect(music[i]!, `the music at ${v}`).toBeGreaterThan(music[i - 1]!);
    expect(fight[i]!, `the fight at ${v}`).toBeGreaterThan(fight[i - 1]!);
    expect(Math.abs(dB(fight[i]! / fight[i - 1]!) - dB(music[i]! / music[i - 1]!)), `from ${STEPS[i - 1]} to ${v}`).toBeLessThan(1);
  });
});

/** A cue alone and over the close tank fight at the main volume `v`: its level alone, and its share of it over the fight (R294's projection, against the cue alone placed where it is in the mix, as R315's). */
async function newsOverFight(page: Page, cue: (typeof CUES)[number], v: number): Promise<{ alone: number; share: number; peak: number }> {
  const alone = await rendered(page, 'renderBattleMix', [], cue, 1, 0, false, v);
  const both = await rendered(page, 'renderBattleMix', tankFight(), cue, 1, 0, false, v);
  const under = await rendered(page, 'renderBattleMix', tankFight(), cue, 1, 0, true, v);
  // From 10 ms before the cue, over its notes and half a second of its echo.
  const at = Math.round(0.99 * both.sampleRate);
  const n = Math.min(alone.left.length, both.left.length, under.left.length, at + Math.round((cueSeconds(cue) + 0.5) * both.sampleRate));
  let dot = 0;
  let self = 0;
  for (let i = at; i < n; i++) {
    dot += (both.left[i]! - under.left[i]!) * alone.left[i]!;
    self += alone.left[i]! * alone.left[i]!;
  }
  return { alone: rmsOver(alone, 0.99, cueSeconds(cue) + 0.5), share: dot / self, peak: measure(both, 3).peak };
}

test('sound: at the default volume the music and the news are what they were, and the news is heard over the fight alike at every volume (R316)', async ({ page }) => {
  test.setTimeout(300_000);
  await open(page);
  const rows: string[] = [];
  const half = measure(await rendered(page, 'renderMusic', 0.5, 20, null, 1, true, VOLUME_DEFAULT), 20);
  rows.push(`R316 at the default: the music at tension a half ${half.rms.toFixed(5)} (before ${BEFORE_AT_DEFAULT.music.half})`);
  expect(Math.abs(dB(half.rms) - dB(BEFORE_AT_DEFAULT.music.half))).toBeLessThan(0.2);
  const shares = new Map<string, number>();
  expect(CUES.filter(wasThen).length).toBe(8);
  for (const cue of CUES) {
    const got = await newsOverFight(page, cue, VOLUME_DEFAULT);
    shares.set(cue, got.share);
    if (!wasThen(cue)) {
      // A cue made since: nothing for it to be as it was; over the fight it is held to what every cue is (R294's bar).
      rows.push(`R316 at the default, ${cue} (made since): alone ${got.alone.toFixed(5)}, ${(got.share * 100).toFixed(1)} % of its level alone over the fight`);
      expect(got.share, `${cue} over the fight`).toBeGreaterThan(0.6);
      continue;
    }
    rows.push(`R316 at the default, ${cue}: alone ${got.alone.toFixed(5)} (before ${BEFORE_AT_DEFAULT.alone[cue]}), over the fight ${(got.alone * got.share).toFixed(5)} (before ${BEFORE_AT_DEFAULT.over[cue]}), ${(got.share * 100).toFixed(1)} % of its level alone`);
    expect(Math.abs(dB(got.alone) - dB(BEFORE_AT_DEFAULT.alone[cue])), `${cue} alone`).toBeLessThan(0.2);
    expect(Math.abs(dB(got.alone * got.share) - dB(BEFORE_AT_DEFAULT.over[cue])), `${cue} over the fight`).toBeLessThan(0.2);
  }
  // At the other volumes: the loudest of the news and the one that keeps the least of its level over the fight. Each moves by
  // the law, keeps its share over the fight (R294's bar is 60 %) and stays under full scale.
  for (const [v, law] of VOLUME_DB) {
    if (v === VOLUME_DEFAULT) continue;
    for (const cue of ['nuke', 'war'] as const) {
      const got = await newsOverFight(page, cue, v);
      rows.push(`R316 at ${v * 100} %, ${cue}: alone ${got.alone.toFixed(5)} (${(dB(got.alone) - dB(BEFORE_AT_DEFAULT.alone[cue])).toFixed(2)} dB against the default's), ${(got.share * 100).toFixed(1)} % of its level over the fight, the two peak ${got.peak.toFixed(3)}`);
      expect(got.share, `${cue} at ${v}`).toBeGreaterThan(0.6);
      expect(Math.abs(got.share - shares.get(cue)!), `${cue} at ${v}`).toBeLessThan(0.02);
      expect(Math.abs(dB(got.alone) - dB(BEFORE_AT_DEFAULT.alone[cue]) - law), `${cue} at ${v}`).toBeLessThan(0.2);
      expect(got.peak, `${cue} at ${v}`).toBeLessThan(0.99);
    }
  }
  process.stderr.write(rows.join('\n') + '\n');
});

// ROADMAP R297 (ADR-1220): the music. Each layer alone for 30 s through the whole graph at full volume: under full scale and
// heard; the mix at tension 0, a half and 1 within a factor of 2 of one another in loudness (no jump as the world changes);
// a cue of the news heard over it at 60 % or more of its level alone (the projection of R294's test).
const MUSIC_SECONDS = 30;
/** A render as a WAV in `SOUND_WAVS`, when given. */
function writeWav(name: string, r: Rendered): void {
  const dir = process.env['SOUND_WAVS'];
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${name}.wav`), wav(r));
}
const ALONE = { peace: { peace: 1, crisis: 0, war: 0 }, crisis: { peace: 0, crisis: 1, war: 0 }, war: { peace: 0, crisis: 0, war: 1 } } as const;
/** The war's first phrase of a section (R314). */
function firstPhrase(section: WarSection): number {
  for (let k = 0; ; k++) if (warSection(k) === section) return k;
}

test('sound: the music, each layer and its mix by tension, is heard and never clips (R297)', async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  const rows: string[] = [];
  const mixRms: number[] = [];
  for (const [name, levels] of Object.entries(ALONE)) {
    const r = await rendered(page, 'renderMusic', levels, MUSIC_SECONDS);
    const m = measure(r, MUSIC_SECONDS);
    rows.push(`music ${name} alone: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}`);
    expect(m.peak, name).toBeLessThan(0.99);
    expect(m.rms, name).toBeGreaterThan(0.01);
    writeWav(`music-${name}`, r);
    // At the settings' first volumes (the sound's 50 %, the music's full): still heard; R305 (the user's report: too quiet,
    // even on a desk): at 0.025 or more, R297's music measured 0.015 to 0.017 there.
    const d = measure(await rendered(page, 'renderMusic', levels, MUSIC_SECONDS, null, 1, true, 0.5), MUSIC_SECONDS);
    rows.push(`music ${name} alone at the first volumes: rms ${d.rms.toFixed(4)}`);
    expect(d.rms, name).toBeGreaterThan(0.025);
  }
  for (const t of [0, 0.5, 1]) {
    const r = await rendered(page, 'renderMusic', t, MUSIC_SECONDS);
    const m = measure(r, MUSIC_SECONDS);
    rows.push(`music at tension ${t}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}`);
    expect(m.peak).toBeLessThan(0.99);
    mixRms.push(m.rms);
    writeWav(`music-t${t}`, r);
  }
  process.stderr.write(rows.join('\n') + '\n');
  expect(Math.max(...mixRms) / Math.min(...mixRms)).toBeLessThan(2);
});

test('sound: the news is heard over the music (R297)', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const rows: string[] = [];
  const shares: [string, number][] = [];
  const at = 6;
  const seconds = 10;
  // R298: and on a phone, with its voicing (`Music`'s `phone`).
  for (const phone of [false, true]) for (const t of [0.5, 1]) {
    for (const cue of ['war', 'peace'] as const) {
      // The music with the cue's duck and not the cue: the music's dip is not the cue's (its bells share the peace's notes).
      const music = await rendered(page, 'renderMusic', t, seconds, cue, at, false, 1, phone);
      const solo = await rendered(page, 'renderCue', cue);
      const both = await rendered(page, 'renderMusic', t, seconds, cue, at, true, 1, phone);
      // The cue alone starts at 0.01 s, over the music at `at`: what the music's mix gained, projected on the cue alone. The two
      // renders place the cue a few samples apart (4 for the war's); the peace's pure tones turn over at half a period
      // (0.76 ms), so the projection is read at the best of the lags within 5 ms.
      const shift = Math.round((at - 0.01) * both.sampleRate);
      const lags = Math.round(0.005 * both.sampleRate);
      const n = Math.min(solo.left.length - lags, both.left.length - shift - lags, Math.round((cueSeconds(cue) + 0.5) * both.sampleRate));
      let self = 0;
      for (let i = lags; i < n; i++) self += solo.left[i]! * solo.left[i]!;
      let best = -Infinity;
      for (let lag = -lags; lag <= lags; lag++) {
        let dot = 0;
        for (let i = lags; i < n; i++) dot += (both.left[i + shift + lag]! - music.left[i + shift + lag]!) * solo.left[i]!;
        best = Math.max(best, dot / self);
      }
      rows.push(`${cue} over the music${phone ? ' on a phone' : ''} at tension ${t}: ${(best * 100).toFixed(0)} % of its level alone`);
      shares.push([`${cue} at ${t}${phone ? ' on a phone' : ''}`, best]);
    }
  }
  process.stderr.write(rows.join('\n') + '\n');
  for (const [k, share] of shares) expect(share, k).toBeGreaterThan(0.6);
});

// R310a: the cues the item changed, over the war's music. Read against the cue alone placed where it is in the mix (the
// music's layers at 0, the render the same otherwise), not against `renderCue`'s cue 10 ms into a render of its own: a
// note's first samples depended on where in a render block of 128 it started (Chromium played an oscillator at its
// default 440 Hz until the block after the `setValueAtTime` that `playNotes` gave its pitch by: found here, gone since
// R324), and a new context's compressors take half a second to settle. Read the old way with no music in the render
// at all, the death was 51 % of itself and the nuke 59 %. Placed alike, what the mix gained is the cue, and the bar is the music's.
test('sound: the low cues are heard over the war music as they are alone (R310a)', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const rows: string[] = [];
  const shares: [string, number][] = [];
  const at = 6;
  const seconds = 10;
  const none = { peace: 0, crisis: 0, war: 0 };
  // R314: over the war's first phrase (in full: timpani, brass and snare), and over its first phrase of the strings alone,
  // where the basses hold a D under them, in the low cues' own range.
  const held = firstPhrase('strings');
  for (const cue of ['nuke', 'death', 'capital', 'air'] as const) {
    const alone = await rendered(page, 'renderMusic', none, seconds, cue, at, true);
    for (const phrase of [0, held]) {
      const music = await rendered(page, 'renderMusic', 1, seconds, cue, at, false, 1, false, { from: phrase });
      const both = await rendered(page, 'renderMusic', 1, seconds, cue, at, true, 1, false, { from: phrase });
      const from = Math.round(at * both.sampleRate);
      const n = Math.min(both.left.length - from, Math.round((cueSeconds(cue) + 0.5) * both.sampleRate));
      let dot = 0;
      let self = 0;
      for (let i = from; i < from + n; i++) {
        dot += (both.left[i]! - music.left[i]!) * alone.left[i]!;
        self += alone.left[i]! * alone.left[i]!;
      }
      const over = phrase === 0 ? 'the war music' : 'the strings alone';
      rows.push(`${cue} over ${over}: ${((dot / self) * 100).toFixed(0)} % of its level alone at the same place`);
      shares.push([`${cue} over ${over}`, dot / self]);
    }
  }
  process.stderr.write(rows.join('\n') + '\n');
  for (const [cue, share] of shares) expect(share, cue).toBeGreaterThan(0.6);
});

// ROADMAP R298 (the user's report: on a phone the cues heard, the music not): a phone's speaker gives little under about
// 300 Hz, where most of the music is. Measured above 300 Hz (a high-pass of 24 dB an octave), the music voiced for a phone
// is heard as the quieter cues are (0.015 RMS or more at the first volumes' music, full) and at least twice the music
// voiced for a desk, never clipping; on a desk the voicing is not there (R297's measures stand).
/** RBJ high-pass at `fc`, two passes (24 dB an octave). */
function highpass(x: number[], rate: number, fc: number): number[] {
  const w = (2 * Math.PI * fc) / rate;
  const a = Math.sin(w) / (2 * Math.SQRT1_2);
  const c = Math.cos(w);
  const [b0, b1, b2, a0, a1, a2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + a, -2 * c, 1 - a];
  let y = x;
  for (let pass = 0; pass < 2; pass++) {
    const out = new Array<number>(y.length);
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let i = 0; i < y.length; i++) {
      const v = (b0 * y[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      [x2, x1, y2, y1] = [x1, y[i]!, y1, v];
      out[i] = v;
    }
    y = out;
  }
  return y;
}

test('sound: on a phone the music is heard above a phone speaker floor (R298)', async ({ page }) => {
  test.setTimeout(240_000);
  await open(page);
  const rows: string[] = [];
  const rms = (x: number[]): number => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length);
  // The levels at the default volume since R316 (ADR-1225's addendum), where the game is what it was: each half of the bar it
  // had at 100 % before, when the volume doubled the drive (0.015 on a phone, 0.012 on a desk). The peak at 100 %.
  for (const t of [0, 0.5, 1]) {
    const [desk, phone, loud] = await Promise.all(([[false, VOLUME_DEFAULT], [true, VOLUME_DEFAULT], [true, 1]] as const).map(([p, v]) => rendered(page, 'renderMusic', t, 20, null, 1, true, v, p)));
    // From 4 s: the layers faded in.
    const [d, f] = [desk!, phone!].map((r) => rms(highpass(r.left, r.sampleRate, 300).slice(r.sampleRate * 4)));
    const peak = loud!.left.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    rows.push(`tension ${t}: above 300 Hz on a desk ${d!.toFixed(4)}, on a phone ${f!.toFixed(4)}; the phone's peak at 100 % ${peak.toFixed(3)}`);
    expect(f, `tension ${t}`).toBeGreaterThan(0.0075);
    // R306 (the user's: the war carried little on a desk's small speakers, 0.009 above 300 Hz at 100 %): a desk's too, 0.006 or more.
    expect(d, `tension ${t} on a desk`).toBeGreaterThan(0.006);
    expect(f! / d!, `tension ${t}`).toBeGreaterThan(2);
    expect(peak, `tension ${t}`).toBeLessThan(0.99);
  }
  process.stderr.write(rows.join('\n') + '\n');
});

// ROADMAP R314 (ADR-1225 and its addendum): the war's phrases vary, a section each (the strings alone over a held bass, with
// the timpani, in full), and from tension 0.75 the weight fills them. The timpani were six sevenths of the war's loudness
// and every phrase had them. Each section alone keeps the music's bars at every weight: R297's peak, R305's level at the
// first volumes, R306's part above 300 Hz on a desk, R298's on a phone and its share of a desk's (twice: what the weight
// may add above 300 Hz is bounded by it, ADR-1225's addendum); and no half minute is far from another in loudness.
// The levels are read at the first volumes since R316 (ADR-1225's addendum), where the game is what it was: R306's and
// R298's each half of the bar it had at 100 % before, when the volume doubled the drive (0.012, 0.015); the peaks at 100 %.
test("sound: the war's music, each section at every weight, is heard and never clips; no half minute far from another (R314)", async ({ page }) => {
  test.setTimeout(600_000);
  await open(page);
  const rows: string[] = [];
  const rms = (x: number[], from = 0, to = x.length): number => {
    let sum = 0;
    for (let i = from; i < to; i++) sum += x[i]! * x[i]!;
    return Math.sqrt(sum / Math.max(1, to - from));
  };
  const render = (seconds: number, volume: number, phone: boolean, weight: number, from: number): Promise<Rendered> =>
    rendered(page, 'renderMusic', ALONE.war, seconds, null, 1, true, volume, phone, { weight, from });
  const checks: (() => void)[] = [];
  for (const weight of [0, 0.5, 1]) {
    const levels: number[] = [];
    for (const section of WAR_SECTIONS) {
      const k = firstPhrase(section);
      const what = `${section} (phrase ${k}) at weight ${weight}`;
      const desk = await render(10, 1, false, weight, k);
      const m = measure(desk, 10);
      const first = await render(10, VOLUME_DEFAULT, false, weight, k);
      const quiet = measure(first, 10);
      const above = rms(highpass(first.left, first.sampleRate, 300));
      const phone = await render(10, VOLUME_DEFAULT, true, weight, k);
      const onPhone = rms(highpass(phone.left, phone.sampleRate, 300));
      const phonePeak = measure(await render(10, 1, true, weight, k), 10).peak;
      rows.push(`${what}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, at the first volumes ${quiet.rms.toFixed(4)}; there above 300 Hz on a desk ${above.toFixed(4)}, on a phone ${onPhone.toFixed(4)} (${(onPhone / above).toFixed(2)} of the desk's; its peak at 100 % ${phonePeak.toFixed(3)})`);
      checks.push(() => {
        expect(m.peak, what).toBeLessThan(0.99);
        expect(quiet.rms, what).toBeGreaterThan(0.025);
        expect(above, what).toBeGreaterThan(0.006);
        expect(onPhone, what).toBeGreaterThan(0.0075);
        expect(onPhone / above, what).toBeGreaterThan(2);
        expect(phonePeak, what).toBeLessThan(0.99);
      });
      levels.push(m.rms);
    }
    checks.push(() => expect(Math.max(...levels) / Math.min(...levels), `the sections at weight ${weight}`).toBeLessThan(1.5));
  }
  // Four windows of 30 s from phrase 12 on: twelve phrases with every section among them, the strings alone three times.
  const FROM = 12;
  const sections = Array.from({ length: 12 }, (_, i) => warSection(FROM + i));
  for (const section of WAR_SECTIONS) expect(sections.filter((x) => x === section).length, section).toBeGreaterThanOrEqual(2);
  for (const weight of [0, 1]) {
    const windows: number[] = [];
    const phrases: number[] = [];
    for (let w = 0; w < 4; w++) {
      const r = await render(30, 1, false, weight, FROM + 3 * w);
      const m = measure(r, 30);
      checks.push(() => expect(m.peak, `window ${w} at weight ${weight}`).toBeLessThan(0.99));
      windows.push(m.rms);
      // The music begins 50 ms into a render (`Music.step`): each phrase's own 10 s.
      const start = Math.round(0.05 * r.sampleRate);
      for (let j = 0; j < 3; j++) phrases.push(rms(r.left, start + j * 10 * r.sampleRate, Math.min(r.left.length, start + (j + 1) * 10 * r.sampleRate)));
      writeWav(`music-war-w${weight}-${w}`, r);
    }
    rows.push(`the war alone at weight ${weight}, phrases ${FROM} to ${FROM + 11} (${sections.map((x) => x[0]).join('')}): windows of 30 s ${windows.map((x) => x.toFixed(4)).join(' ')}; a phrase ${Math.min(...phrases).toFixed(4)} to ${Math.max(...phrases).toFixed(4)}`);
    checks.push(() => expect(Math.max(...windows) / Math.min(...windows), `the windows at weight ${weight}`).toBeLessThan(1.5));
    // R305's level, phrase by phrase: the first volumes' 0.025. A window is rendered at 100 % (its peak); the music is under
    // what the limiter holds, so its level at the default is that less the volume's gain at 100 % (R316; before it, half).
    checks.push(() => expect(Math.min(...phrases) / volumeGain(1), `the quietest phrase at weight ${weight}, at the first volumes`).toBeGreaterThan(0.025));
  }
  process.stderr.write(rows.join('\n') + '\n');
  for (const check of checks) check();
});

// ROADMAP R556 (ADR-1456): the guns of 1805 and 1848 are their own. Read on sixteen plays of each, as the game plays them (the bars every battle sound has, under full scale, heard,
// quieter than the nuke, over within its echo, are held to them by the tests above, which go through all of `BATTLE_SOUNDS`).
/** The share of `left`'s energy above `hz`, by a filter of 24 dB an octave (`bassShare`'s of two poles counts a third of what lies at half its bound as above it). */
function shareAbove(left: number[], rate: number, hz: number): number {
  const energy = (x: readonly number[]): number => x.reduce((e, v) => e + v * v, 0);
  return energy(highpass(left, rate, hz)) / energy(left);
}
/** How much of a sound's start is a crack: the highest sample above 2 kHz in its first 30 ms, from where it is first heard (a hundredth of its peak), as a share of its peak. */
function crackShare(left: number[], rate: number): number {
  const top = (x: readonly number[]): number => x.reduce((t, v) => Math.max(t, Math.abs(v)), 0);
  const peak = top(left);
  const from = left.findIndex((v) => Math.abs(v) > peak / 100);
  return top(highpass(left, rate, 2000).slice(from, from + Math.round(0.03 * rate))) / peak;
}

test("sound: a volley's weight lies under a rifle's, a field gun rolls for over a second and cracks less than a tank's, a broadside is as low, horse is quieter than any of them (R556)", async ({ page }) => {
  test.setTimeout(180_000);
  await open(page);
  const read = async (s: (typeof BATTLE_SOUNDS)[number]): Promise<{ rms: number[]; mid: number[]; bass: number[]; high: number[]; ring: number[]; crack: number[]; small: number[] }> => {
    const got = { rms: [] as number[], mid: [] as number[], bass: [] as number[], high: [] as number[], ring: [] as number[], crack: [] as number[], small: [] as number[] };
    for (let n = 0; n < PLAYS; n++) {
      const r = await rendered(page, 'renderBattle', s, n);
      const seconds = notesSeconds(battlePlay(s, n).notes);
      got.rms.push(measure(r, seconds).rms);
      const [low, top] = [shareAbove(r.left, r.sampleRate, 250), shareAbove(r.left, r.sampleRate, 2000)];
      got.mid.push(low - shareAbove(r.left, r.sampleRate, 1500));
      got.bass.push(1 - low);
      got.high.push(top);
      got.ring.push(ringSeconds(r.left, r.sampleRate));
      got.crack.push(crackShare(r.left, r.sampleRate));
      got.small.push(measure({ ...r, left: highpass(r.left, r.sampleRate, 300) }, seconds).rms);
    }
    return got;
  };
  const [volley, rifles, gun, tank, side, hooves] = [await read('volley'), await read('smallArms'), await read('fieldGun'), await read('cannon'), await read('broadside'), await read('charge')];
  const row = (name: string, g: Awaited<ReturnType<typeof read>>): string =>
    `${name}: rms ${span(g.rms, 4)}, above 300 Hz ${span(g.small, 4)}, under 250 Hz ${span(g.bass, 0, 100)} %, 250 to 1,500 Hz ${span(g.mid, 0, 100)} %, over 2 kHz ${span(g.high, 0, 100)} %, rings ${span(g.ring, 2)} s, a crack of ${span(g.crack, 0, 100)} % of its peak`;
  process.stderr.write(['R556, sixteen plays each', row('volley', volley), row('rifles of 1938', rifles), row('field gun', gun), row('tank gun of 1938', tank), row('broadside', side), row('horse', hooves)].join('\n') + '\n');
  // A line of muskets is a roar in the middle of the range, where a burst of rifles has next to nothing, and it does not begin with a crack.
  expect(Math.min(...volley.mid)).toBeGreaterThan(0.5);
  expect(Math.max(...volley.high)).toBeLessThan(Math.min(...rifles.high));
  expect(Math.max(...rifles.mid)).toBeLessThan(0.1);
  expect(Math.max(...volley.crack)).toBeLessThan(0.4);
  expect(Math.min(...rifles.crack)).toBeGreaterThan(0.5);
  // It is longer than a burst of rifles, any of the one against any of the other.
  expect(Math.min(...volley.ring)).toBeGreaterThan(Math.max(...rifles.ring));
  // A field gun is mostly bass and rolls for over a second; it cracks less than a tank gun.
  expect(Math.min(...gun.bass)).toBeGreaterThan(0.5);
  expect(Math.min(...gun.ring)).toBeGreaterThan(1);
  expect(Math.max(...gun.crack)).toBeLessThan(0.15);
  expect(Math.min(...tank.crack)).toBeGreaterThan(0.25);
  // Apart by size as well: the quietest gun is twice the loudest volley or more; and horse is quieter than a volley, one with the other.
  expect(Math.min(...gun.rms)).toBeGreaterThan(2 * Math.max(...volley.rms));
  const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
  expect(mean(hooves.rms)).toBeLessThan(0.8 * mean(volley.rms));
  expect(Math.min(...side.bass)).toBeGreaterThan(0.5);
  // Each is heard on a speaker that plays nothing under 300 Hz.
  for (const [name, g] of [['volley', volley], ['field gun', gun], ['broadside', side], ['horse', hooves]] as const) expect(Math.min(...g.small), name).toBeGreaterThan(0.004);
});

/**
 * A battle of 1805 close by, the same every run (R556): three seconds at 50 m/px, ten snapshots a second, each with five volleys, two field guns, a troop of horse and every
 * fifth a broadside, spread over its 100 ms and across the screen.
 */
function oldFight(): BattleHeard[] {
  const of = (s: (typeof BATTLE_SOUNDS)[number]): number => BATTLE_SOUNDS.indexOf(s);
  return Array.from({ length: 30 }, (_, i) => {
    const now = 1000 + i * 100;
    const kinds = [...Array<number>(5).fill(of('volley')), of('fieldGun'), of('fieldGun'), of('charge'), ...(i % 5 === 0 ? [of('broadside')] : [])];
    return { now, metresPerPx: 50, engaged: 0, paused: false, powder: true, voices: kinds.map((kind, j) => ({ kind, at: now + ((i * 37 + j * 13) % 100), pan: ((i * 7 + j * 3) % 11) / 10 })) };
  });
}

test('sound: a battle of black powder close by is loud and never clips, with all four sounds at once, at four places in its plays (R556)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const rows: string[] = [];
  const got: [number, Measure, number][] = [];
  for (const from of [0, 400, 1000, 1600]) {
    const r = await rendered(page, 'renderBattleMix', oldFight(), null, 1, from);
    const m = measure(r, 3);
    const all = [...r.left, ...r.right];
    const bent = all.filter((x) => Math.abs(x) > CLIP_KNEE).length / all.length;
    rows.push(`the battle of black powder from play ${from}: peak ${m.peak.toFixed(3)}, rms ${m.rms.toFixed(4)}, ${(bent * 100).toFixed(2)} % of samples over the clip's knee`);
    got.push([from, m, bent]);
    const dir = process.env['SOUND_WAVS'];
    if (dir && from === 0) writeFileSync(path.join(dir, 'battle-powder-50m.wav'), wav(r));
  }
  process.stderr.write(rows.join('\n') + '\n');
  for (const [from, m, bent] of got) {
    expect(m.peak, `from play ${from}`).toBeLessThan(0.99);
    expect(m.rms, `from play ${from}`).toBeGreaterThan(0.12);
    expect(bent, `from play ${from}`).toBeLessThan(0.02);
  }
});

// The far front's bars are R312's, read as there (the default volume, thirty formations in contact, at a desk's cut and at a phone's).
test("sound: the far front of black powder holds the bars of 1938's: heard on a small speaker, under the music, dull (R312, R556)", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const rows: string[] = [];
  for (const [name, m] of [['desk', 1071], ['phone', 3846]] as const) {
    const r = await rendered(page, 'renderBattleMix', farFront(m).map((b) => ({ ...b, powder: true })), null, 1, 0, false, VOLUME_DEFAULT);
    const all = measure(r, 10);
    const hi = measure({ ...r, left: highpass(r.left, r.sampleRate, 300) }, 10).rms;
    const top = measure({ ...r, left: highpass(r.left, r.sampleRate, 3000) }, 10).rms;
    rows.push(`R556 far front of black powder, a ${name}'s cut (${m} m/px): peak ${all.peak.toFixed(3)}, rms ${all.rms.toFixed(4)}, above 300 Hz ${hi.toFixed(4)}, above 3 kHz ${top.toFixed(4)}`);
    writeWav(`far-front-powder-${name}`, r);
    expect(hi, name).toBeGreaterThanOrEqual(0.003);
    expect(all.rms, name).toBeLessThanOrEqual(0.01);
    expect(all.peak, name).toBeLessThan(0.15);
    expect(top / hi, name).toBeLessThan(0.15);
  }
  process.stderr.write(rows.join('\n') + '\n');
});
