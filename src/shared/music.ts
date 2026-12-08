/**
 * The music (ROADMAP R297, ADR-1220): three ambient layers made in code, as the cues are (no sound file), mixed by the
 * world's tension. No audio here: `src/app/music.ts` plays the notes, and a unit test can read them.
 * - peace: slow chords in D major (a sine bass, pairs of detuned sawtooths under a lowpass) and stray bells over them;
 * - crisis: a low drone a fifth wide, a heartbeat on the war's beat (R313), high tones a semitone apart that beat, a
 *   swell a tritone wide;
 * - war: low strings in eighths in D minor at 96 bpm, timpani on the strong beats, a snare's roll into each second bar,
 *   brass swelling open at each phrase.
 * No written melody (the user's decision: the march of the sketches was not taken).
 */
import type { Note } from './sound';

export const MUSIC_LAYERS = ['peace', 'crisis', 'war'] as const;
export type MusicLayer = (typeof MUSIC_LAYERS)[number];

/** Each layer's level at tension `t` (0 at peace to 1 at world war): peace fades out, crisis peaks at a half, war comes in from 0.4. */
export function layerLevels(t: number): Record<MusicLayer, number> {
  const x = Math.max(0, Math.min(1, t));
  return { peace: Math.max(0, 1 - x * 1.6), crisis: Math.max(0, 1 - Math.abs(x - 0.5) * 2.2), war: Math.max(0, (x - 0.4) / 0.6) };
}

/**
 * The world's tension (R297): the share of the living nations' land held by nations on a side of a war, over `TENSION_FULL`,
 * at most 1. Every war waged counts, fought or not: the replay's wars move their borders by its track and seldom meet in
 * battle (`WarStat.fought` gave its 1942 a tension of 0.27 where 60 % of the land was at war); in a random world the land
 * in a fought war is half to nine tenths of it, and both rise and fall together.
 */
export const TENSION_FULL = 0.6;
export function tensionOf(nations: readonly { id: number; landShare: number }[], wars: readonly { attackers: readonly number[]; defenders: readonly number[] }[]): number {
  const fighting = new Set<number>();
  for (const w of wars) for (const n of [...w.attackers, ...w.defenders]) fighting.add(n);
  let all = 0;
  let at = 0;
  for (const n of nations) {
    all += n.landShare;
    if (fighting.has(n.id)) at += n.landShare;
  }
  return all > 0 ? Math.min(1, at / all / TENSION_FULL) : 0;
}

/**
 * The tension of the nation played (R298, ADR-1221): at peace half the world's (`world`); at war with no war of its fought
 * within ten days the crisis (0.5, or half the world's if higher); at war and fought 0.75, up to 1 by the share of its men on
 * its land fronts (`fronts`' `mine` over its `men`). Null when it is not among the living (the world's is heard).
 *
 * R304 (the user's report: the replay's Second World War heard as the crisis): at war, never under 0.5 + half the world's.
 * The replay's wars move borders by its track and seldom meet in battle, so a great power in them sat at the crisis's 0.5;
 * in a world at war it is the war (the world's 1: 1), in a war of its own alone still mostly the crisis (the world's 0.3: 0.65).
 */
export function playerTension(
  player: number,
  nations: readonly { id: number; men: number }[],
  wars: readonly { attackers: readonly number[]; defenders: readonly number[]; fought: boolean }[],
  fronts: readonly { mine: number }[],
  world: number,
): number | null {
  const me = nations.find((n) => n.id === player);
  if (player === 0 || !me) return null;
  const mine = wars.filter((w) => w.attackers.includes(player) || w.defenders.includes(player));
  if (mine.length === 0) return world / 2;
  const atWar = 0.5 + 0.5 * Math.min(1, world);
  if (!mine.some((w) => w.fought)) return atWar;
  const onFronts = fronts.reduce((s, f) => s + f.mine, 0);
  const share = me.men > 0 ? Math.min(1, onFronts / me.men) : 0;
  return Math.max(atWar, 0.75 + 0.25 * share);
}

/** The tension eases toward what the world is now over game time (a month's time constant): a war of a week hardly moves it. */
export const TENSION_HOURS = 30 * 24;
export function easeTension(prev: number, now: number, hours: number): number {
  if (!(hours > 0)) return prev;
  return prev + (now - prev) * (1 - Math.exp(-hours / TENSION_HOURS));
}

/** Each layer's share of the room's echo. */
export const MUSIC_WET: Readonly<Record<MusicLayer, number>> = { peace: 0.55, crisis: 0.5, war: 0.3 };

const WAR_EIGHTH = 60 / 96 / 2;
/**
 * The beat the crisis's heartbeat and the war's timpani share (R313, ADR-1225 (8)): a half note of the war's 96 bpm,
 * 1.25 s. A phrase of either is a whole number of beats and the layers begin together (`Music.step`), so between tension
 * 0.55 and 0.84, where both sound, they fall together. They were 1.2 and 1.25 s apart and drifted through each other
 * every 30 s.
 */
export const MUSIC_BEAT = 4 * WAR_EIGHTH;
/** A phrase's length in seconds: the layer's next phrase begins this long after the one before. */
export const PHRASE_SECONDS: Readonly<Record<MusicLayer, number>> = { peace: 8, crisis: 10 * MUSIC_BEAT, war: 32 * WAR_EIGHTH };

const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
const cents = (hz: number, c: number): number => hz * Math.pow(2, c / 1200);

/** A hash of a phrase's number and a slot in it (no `Math.random`: the same phrase is the same notes, ADR-1220 (3)). */
export function musicHash(k: number, j: number): number {
  let h = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(j + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Two sawtooths 16 cents apart under a lowpass, rising over 30 % of `dur` and falling over its last 35 %: a pad. */
function pad(out: Note[], m: number, at: number, dur: number, gain: number, lp: number): void {
  for (const c of [-8, 8]) out.push({ wave: 'sawtooth', hz: cents(mtof(m), c), at, dur, gain, lp, attack: dur * 0.3, release: dur * 0.35 });
}

/** The peace's chords: a bass note, then the pad's (Dmaj7, Bm9, Gmaj7, Asus4). */
const PEACE_CHORDS = [
  [50, 62, 66, 69, 73],
  [47, 62, 66, 69, 73],
  [43, 59, 62, 66, 71],
  [45, 57, 62, 64, 69],
] as const;
const BELLS = [74, 76, 78, 81, 83, 86] as const;
const BELL_GAPS = [0.75, 1.5, 1.5, 3] as const;

const WAR_ROOTS = [38, 34, 31, 33] as const;
const WAR_PATTERN = [0, 0, 12, 0, 7, 0, 12, 0] as const;
const WAR_TRIADS = [
  [62, 65, 69],
  [58, 62, 65],
  [55, 58, 62],
  [57, 61, 64],
] as const;
const CLUSTER = [86, 87, 88, 91, 92] as const;

/** The `k`th phrase of `layer`: its notes, `at` from the phrase's start (a pad rings on into the next). */
export function musicPhrase(layer: MusicLayer, k: number): Note[] {
  const out: Note[] = [];
  if (layer === 'peace') {
    const ch = PEACE_CHORDS[k % 4]!;
    out.push({ wave: 'sine', hz: mtof(ch[0]), at: 0, dur: 9.5, gain: 0.13, attack: 2, release: 3 });
    for (const m of ch.slice(1)) pad(out, m, 0, 9.5, 0.022, 1100);
    for (let u = 0, j = 0; u < PHRASE_SECONDS.peace; j++) {
      const h = musicHash(k, j);
      if (h % 100 < 55) {
        const hz = mtof(BELLS[(h >>> 8) % BELLS.length]!);
        out.push({ wave: 'sine', hz, at: u, dur: 2.6, gain: 0.05, attack: 0.005 });
        out.push({ wave: 'sine', hz: hz * 3, at: u, dur: 0.7, gain: 0.01, attack: 0.005 });
      }
      u += BELL_GAPS[(h >>> 16) % BELL_GAPS.length]!;
    }
  } else if (layer === 'crisis') {
    // R313: ten heartbeats a phrase, on the beat. The drones, the tones and the swell were written for a phrase of 12 s:
    // they are where they were in it and as long, in proportion (`u`). A heartbeat's two thumps are as far apart as before.
    const u = PHRASE_SECONDS.crisis / 12;
    for (const at of [0, 6 * u]) {
      out.push({ wave: 'sawtooth', hz: mtof(38), at, dur: 9 * u, gain: 0.07, lp: 320, attack: 3 * u, release: 3 * u });
      out.push({ wave: 'sawtooth', hz: mtof(45), at, dur: 9 * u, gain: 0.05, lp: 320, attack: 3 * u, release: 3 * u });
    }
    for (let b = 0; b < 10; b++) {
      out.push({ wave: 'sine', hz: 90, to: 45, at: b * MUSIC_BEAT, dur: 0.35, gain: 0.5, attack: 0.002 });
      out.push({ wave: 'sine', hz: 80, to: 42, at: b * MUSIC_BEAT + 0.28, dur: 0.3, gain: 0.3, attack: 0.002 });
    }
    for (const [j, from] of [[0, 1], [1, 6.5]] as const) {
      const h = musicHash(k, j);
      const m = CLUSTER[h % CLUSTER.length]!;
      const at = (from + ((h >>> 8) % 300) / 100) * u;
      for (const x of [m, m + 1]) out.push({ wave: 'sine', hz: mtof(x), at, dur: 5 * u, gain: 0.012, attack: 2 * u, release: 2.5 * u });
    }
    pad(out, 50, 4 * u, 7 * u, 0.03, 700);
    pad(out, 56, 4 * u, 7 * u, 0.03, 700);
  } else {
    const e = WAR_EIGHTH;
    for (let i = 0; i < 32; i++) {
      const s = i % 8;
      const ch = (2 * k + (i >= 16 ? 1 : 0)) % 4;
      const root = WAR_ROOTS[ch]!;
      const m = root + WAR_PATTERN[s]!;
      const at = i * e;
      out.push({ wave: 'sawtooth', hz: mtof(m), at, dur: 0.28, gain: 0.1, lp: 900, lpTo: 250, attack: 0.005 });
      out.push({ wave: 'sawtooth', hz: mtof(m + 12), at, dur: 0.22, gain: 0.07, lp: 2000, lpTo: 600, attack: 0.005 });
      if (s % 4 === 0) {
        const f = mtof(root + 12);
        out.push({ wave: 'sine', hz: f * 1.06, to: f, at, dur: 1.2, gain: s === 0 ? 0.55 : 0.35, attack: 0.002 });
      }
      if (i % 16 >= 14) {
        for (const half of [0, 1]) out.push({ wave: 'noise', hz: 2600, at: at + (half * e) / 2, dur: 0.12, gain: 0.06 + 0.04 * ((i % 16) - 14) * 2 + 0.04 * half, filter: 'bandpass', q: 0.8, attack: 0.002 });
      }
    }
    for (const m of WAR_TRIADS[(2 * k) % 4]!) for (const c of [-6, 6]) out.push({ wave: 'sawtooth', hz: cents(mtof(m), c), at: 0, dur: 3.2, gain: 0.05, lp: 500, lpTo: 3000, attack: 0.8, release: 1 });
    // R306 (the user's: the war carries little on a laptop's speakers): high strings hold each bar's chord an octave up.
    for (const half of [0, 1]) for (const m of WAR_TRIADS[(2 * k + half) % 4]!) pad(out, m + 12, half * 16 * e, 16 * e + 0.4, 0.014, 2600);
  }
  return out;
}
