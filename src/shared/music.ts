/**
 * The music (ROADMAP R297, ADR-1220): three ambient layers made in code, as the cues are (no sound file), mixed by the
 * world's tension. No audio here: `src/app/music.ts` plays the notes, and a unit test can read them.
 * - peace: slow chords in D major (a sine bass, pairs of detuned sawtooths under a lowpass) and stray bells over them;
 * - crisis: a low drone a fifth wide, a heartbeat on the war's beat (R313), high tones a semitone apart that beat, a
 *   swell a tritone wide;
 * - war: low strings in eighths in D minor at 96 bpm, phrase by phrase alone over a held bass, with timpani on the strong
 *   beats, or in full with a snare's roll into each second bar and brass swelling open; no two phrases running alike (R314).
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

/** Watching, the tension eases toward what the world is now over game time (a month's time constant): a war of a week hardly moves it. With a nation played: `easePlayed`. */
export const TENSION_HOURS = 30 * 24;
export function easeTension(prev: number, now: number, hours: number): number {
  if (!(hours > 0)) return prev;
  return prev + (now - prev) * (1 - Math.exp(-hours / TENSION_HOURS));
}

/**
 * With a nation played the tension eases over seconds of the clock, whatever the game's speed and paused too (R319,
 * ADR-1225 (4), the user's "Music answers sooner"): a time constant of six seconds. War coming to it in a quiet world (from
 * 0.05 to 0.75 and up to 1 by its men on its fronts) has the crisis lead after about two seconds and the war after 7 to
 * 18 (ten with half its men there), where the game's month gave 9 to 13 days and 36 to 90: as many seconds at a day a
 * second, and the war after 14 to 36 minutes at an hour a second. A war of two seconds at Max moves it under a third of
 * the way.
 */
export const TENSION_SECONDS = 6;
export function easePlayed(prev: number, now: number, seconds: number): number {
  if (!(seconds > 0)) return prev;
  return prev + (now - prev) * (1 - Math.exp(-seconds / TENSION_SECONDS));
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

const CLUSTER = [86, 87, 88, 91, 92] as const;

/**
 * The war's phrases (R314, ADR-1225 and its addendum): no loop. The phrase before was one of two, note for note, 20 s
 * heard over and over. Now, inside ADR-1220 (no tune, no file, every choice from the hash of the phrase's number):
 * - each two phrases are four chords of D minor, two bars each, all ending on the dominant. A pair of an even number
 *   takes a progression that begins at home (D minor), the next one that begins away from it: no pair is the pair before;
 * - the low strings' bar is one of four figures of the chord's root, fifth and octave, a pair long;
 * - a phrase is a section: the strings alone over the basses' held D, with the timpani, or in full with the brass and the
 *   snare's roll; never the strings alone twice running;
 * - the timpani strike one of four figures of the phrase's eight beats, each stroke on the beat (R313);
 * - what the weight adds (`warWeight`: tension 0.75 to 1), and only adds: up to three fifths of the phrases with the
 *   timpani are played in full (the brass and the snare come to them); in full the brass on the second chord too and the
 *   snare into every bar; the violas' accents; the chords held an octave higher. The last not over a phrase with the
 *   timpani, and the violas there only when it is in full: R298's bar (above 300 Hz a phone's music twice a desk's)
 *   leaves the top of a phrase with the timpani alone no room, and the brass brings a phone as much as it brings a desk.
 */
export interface WarChord {
  /** The bass's note (MIDI), and the triad the brass and the high strings hold. */
  root: number;
  triad: readonly [number, number, number];
}
const D_MINOR: WarChord = { root: 38, triad: [62, 65, 69] };
const B_FLAT: WarChord = { root: 34, triad: [58, 62, 65] };
const G_MINOR: WarChord = { root: 31, triad: [55, 58, 62] };
const A_MAJOR: WarChord = { root: 33, triad: [57, 61, 64] };
const C_MAJOR: WarChord = { root: 36, triad: [60, 64, 67] };
const F_MAJOR: WarChord = { root: 41, triad: [57, 60, 65] };
/** The progressions that begin at home (the first is R297's) and those that begin away. */
const WAR_HOME = [
  [D_MINOR, B_FLAT, G_MINOR, A_MAJOR],
  [D_MINOR, C_MAJOR, B_FLAT, A_MAJOR],
  [D_MINOR, G_MINOR, B_FLAT, A_MAJOR],
  [D_MINOR, F_MAJOR, G_MINOR, A_MAJOR],
] as const;
const WAR_AWAY = [
  [B_FLAT, C_MAJOR, D_MINOR, A_MAJOR],
  [G_MINOR, D_MINOR, B_FLAT, A_MAJOR],
  [B_FLAT, G_MINOR, D_MINOR, A_MAJOR],
  [F_MAJOR, C_MAJOR, G_MINOR, A_MAJOR],
] as const;
/** The low strings' bar in eighths, over the chord's root (the first is R297's). */
const WAR_FIGURES = [
  [0, 0, 12, 0, 7, 0, 12, 0],
  [0, 0, 7, 0, 12, 0, 7, 0],
  [0, 7, 12, 7, 0, 7, 12, 7],
  [0, 12, 0, 7, 0, 12, 0, 7],
] as const;
/**
 * Which of a phrase's eight beats the timpani strike (a bar's first beat and its third): all (R297's); the third answered in
 * each second bar; in the first and third bars; in the last two. Every bar's first beat is struck: with the bars' first
 * beats alone a phrase was a fifth quieter than the rest.
 */
const WAR_TIMPANI = [
  [1, 1, 1, 1, 1, 1, 1, 1],
  [1, 0, 1, 1, 1, 0, 1, 1],
  [1, 1, 1, 0, 1, 1, 1, 0],
  [1, 0, 1, 0, 1, 1, 1, 1],
] as const;
const NO_TIMPANI = [0, 0, 0, 0, 0, 0, 0, 0] as const;
/**
 * The basses' held note under the strings alone: the tonic, D3, whatever the chord (a pedal; the crisis's drone holds D
 * too), as two sawtooths under a lowpass and a sine at the same pitch for its body (an octave down, at 73 Hz, the sine took
 * a phone's shaper from the strings: `PHONE_DRIVE`). The timpani are six sevenths of the war's loudness: with neither them
 * nor this the strings alone were a quarter as loud as the phrases around them (R305's bar).
 * And the high strings' level in the sections written without the brass (the full section's is R306's 0.014), and of the
 * octave over them that the weight adds.
 */
const WAR_PEDAL = 50;
const WAR_PEDAL_GAIN = 0.06;
const WAR_PEDAL_BODY = 0.12;
const WAR_HOLD_GAIN = 0.022;
const WAR_UPPER_GAIN = 0.009;

export const WAR_SECTIONS = ['strings', 'timpani', 'full'] as const;
export type WarSection = (typeof WAR_SECTIONS)[number];
const sectionOf = (k: number): WarSection => {
  const h = musicHash(k, 40) % 100;
  return h < 25 ? 'strings' : h < 60 ? 'timpani' : 'full';
};
/**
 * The section of the war's `k`th phrase: of four phrases one is drawn the strings alone, of the rest a little under half with
 * the timpani and the others in full; after the strings alone never the strings alone (with the timpani instead: 19, 41 and
 * 40 % of the phrases).
 */
export function warSection(k: number): WarSection {
  const s = sectionOf(k);
  return s === 'strings' && k > 0 && sectionOf(k - 1) === 'strings' ? 'timpani' : s;
}

/** What the war's `k`th phrase is made of: its two chords, the strings' figure, its section and the beats the timpani strike. */
export interface WarPlan {
  chords: readonly [WarChord, WarChord];
  figure: readonly number[];
  section: WarSection;
  timpani: readonly number[];
}
export function warPlan(k: number): WarPlan {
  const pair = Math.floor(k / 2);
  const family = pair % 2 === 0 ? WAR_HOME : WAR_AWAY;
  const four = family[musicHash(pair, 41) % family.length]!;
  const section = warSection(k);
  return {
    chords: k % 2 === 0 ? [four[0], four[1]] : [four[2], four[3]],
    figure: WAR_FIGURES[musicHash(pair, 42) % WAR_FIGURES.length]!,
    section,
    timpani: section === 'strings' ? NO_TIMPANI : WAR_TIMPANI[musicHash(k, 43) % WAR_TIMPANI.length]!,
  };
}

/** How full the war's sections are at tension `t` (R314): 0 up to `WAR_FULL_FROM`, 1 at 1. */
export const WAR_FULL_FROM = 0.75;
/** The share of the phrases with the timpani that the full weight plays in full. */
export const WAR_FILLED = 0.6;
export function warWeight(t: number): number {
  return Math.max(0, Math.min(1, (t - WAR_FULL_FROM) / (1 - WAR_FULL_FROM)));
}

/**
 * The `k`th phrase of `layer`: its notes, `at` from the phrase's start (a pad rings on into the next). `weight` (0 to 1,
 * the war's alone, R314): a heavier phrase is the lighter one and more.
 */
export function musicPhrase(layer: MusicLayer, k: number, weight = 0): Note[] {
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
    const plan = warPlan(k);
    // In full: the section's own, and with the weight some of the phrases with the timpani (none at 0, `WAR_FILLED` of
    // them at 1: the rest stay as they are, so that the war at its height still has its three sections).
    const full = plan.section === 'full' || (plan.section === 'timpani' && weight * WAR_FILLED > (musicHash(k, 48) % 100) / 100);
    // What else the weight adds: each from its own weight on, a tenth earlier or later from phrase to phrase; none at 0,
    // all at 1.
    const has = (slot: number, from: number): boolean => weight > 0 && weight >= from + ((musicHash(k, slot) % 21) - 10) / 100;
    const violas = has(44, 0.45) && (plan.section !== 'timpani' || full);
    const upper = has(45, 0.3) && plan.section !== 'timpani';
    const everyBar = full && has(47, 0.8);
    for (let i = 0; i < 32; i++) {
      const s = i % 8;
      const chord = plan.chords[i >> 4]!;
      const m = chord.root + plan.figure[s]!;
      const at = i * e;
      out.push({ wave: 'sawtooth', hz: mtof(m), at, dur: 0.28, gain: 0.1, lp: 900, lpTo: 250, attack: 0.005 });
      out.push({ wave: 'sawtooth', hz: mtof(m + 12), at, dur: 0.22, gain: 0.07, lp: 2000, lpTo: 600, attack: 0.005 });
      // The violas on a bar's first two eighths, two octaves over the basses.
      if (violas && s < 2) out.push({ wave: 'sawtooth', hz: mtof(m + 24), at, dur: 0.2, gain: 0.05, lp: 2600, lpTo: 900, attack: 0.005 });
      if (s % 4 === 0 && plan.timpani[i >> 2] === 1) {
        const f = mtof(chord.root + 12);
        out.push({ wave: 'sine', hz: f * 1.06, to: f, at, dur: 1.2, gain: s === 0 ? 0.55 : 0.35, attack: 0.002 });
      }
      // The snare's roll into each second bar, and with `everyBar` into the others.
      if (full && (i % 16 >= 14 || (everyBar && s >= 6))) {
        for (const half of [0, 1]) out.push({ wave: 'noise', hz: 2600, at: at + (half * e) / 2, dur: 0.12, gain: 0.06 + 0.04 * (s - 6) * 2 + 0.04 * half, filter: 'bandpass', q: 0.8, attack: 0.002 });
      }
    }
    // In full the brass swells open on the phrase's first chord, and with the weight on its second.
    if (full) {
      for (const half of has(46, 0.6) ? [0, 1] : [0]) {
        for (const m of plan.chords[half]!.triad) for (const c of [-6, 6]) out.push({ wave: 'sawtooth', hz: cents(mtof(m), c), at: half * 16 * e, dur: 3.2, gain: 0.05, lp: 500, lpTo: 3000, attack: 0.8, release: 1 });
      }
    }
    // The strings alone: the basses hold the tonic under them, bowed anew at the second chord.
    if (plan.section === 'strings') {
      for (const half of [0, 1]) {
        const at = half * 16 * e;
        for (const c of [-5, 5]) out.push({ wave: 'sawtooth', hz: cents(mtof(WAR_PEDAL), c), at, dur: 16 * e + 0.5, gain: WAR_PEDAL_GAIN, lp: 380, attack: 0.6, release: 0.9 });
        out.push({ wave: 'sine', hz: mtof(WAR_PEDAL), at, dur: 16 * e + 0.5, gain: WAR_PEDAL_BODY, attack: 0.6, release: 0.9 });
      }
    }
    // R306 (the user's: the war carries little on a laptop's speakers): high strings hold each chord an octave up, a little
    // more in the sections written without the brass; with the weight an octave higher again.
    for (const half of [0, 1]) {
      for (const m of plan.chords[half]!.triad) {
        pad(out, m + 12, half * 16 * e, 16 * e + 0.4, plan.section === 'full' ? 0.014 : WAR_HOLD_GAIN, 2600);
        if (upper) pad(out, m + 24, half * 16 * e, 16 * e + 0.4, WAR_UPPER_GAIN, 3600);
      }
    }
  }
  return out;
}
