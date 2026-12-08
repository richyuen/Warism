/**
 * Sound cues (PLAN 3.12d): which cue a major event asks for, which of a message's new events is
 * heard, and the notes of each cue. No audio here: `src/app/sound.ts` plays the notes, and a unit
 * test can ask this file what an event sounds like.
 */
import { EventKind } from './events';
import { REPORT_KINDS, type TickerRow } from './history';

/** The cues, the loudest news first: of several events in one message the first of these is heard. */
export const CUES = ['nuke', 'war', 'death', 'capital', 'return', 'peace', 'town', 'air'] as const;
export type Cue = (typeof CUES)[number];

const CUE_OF_KIND: Readonly<Record<number, Cue>> = {
  [EventKind.WarDeclared]: 'war',
  [EventKind.PeaceSigned]: 'peace',
  [EventKind.WarEnded]: 'peace',
  [EventKind.CapitalCaptured]: 'capital',
  [EventKind.NationEliminated]: 'death',
  [EventKind.NationCollapsed]: 'death',
  [EventKind.NationAnnexed]: 'death',
  [EventKind.NationRevived]: 'return',
  // A nuclear strike (PLAN 6.6b): its own, the loudest.
  [EventKind.NukeCasualties]: 'nuke',
  // The month's air war (PLAN 5.11a): the quietest, heard only with no other news.
  [EventKind.AirWar]: 'air',
  [EventKind.AirRaids]: 'air',
  // God Mode's acts (PLAN 7.33b): a nation set down is a nation that comes, as a return; a town
  // founded or razed its own, soft.
  [EventKind.NationSpawned]: 'return',
  [EventKind.CitySpawned]: 'town',
  [EventKind.CityRazed]: 'town',
  // God's Breakthrough at war (ROADMAP R49a): a front broken, the capital's fall.
  [EventKind.GodBreakthrough]: 'capital',
  // A holder's last means of delivery lost (PLAN 7.37b3): a fall, as a capital's.
  [EventKind.NukeMeansLost]: 'capital',
  // A warhead's bomber stopped short (ROADMAP R133): the nuclear cue, as the strike it was.
  [EventKind.NukeIntercepted]: 'nuke',
  // A new nuclear power (PLAN 7.37i): the nuclear cue.
  [EventKind.NuclearPower]: 'nuke',
  // An army massing on a border (ROADMAP R122): soft, a town's: a warning, not yet the war.
  [EventKind.MassingSeen]: 'town',
  [EventKind.MassingCalledOff]: 'town',
  // A forced war's bonds broken (PLAN 7.175a): the war's cue, its declaration in the same hour.
  [EventKind.BondsBroken]: 'war',
  // A war left (PLAN 7.192): out of a war, as a peace; a revolt: a war of independence, the war's.
  [EventKind.WarLeft]: 'peace',
  [EventKind.PuppetRevolt]: 'war',
  // A puppet freed (ROADMAP R42d): a nation of its own again, as a return.
  [EventKind.PuppetReleased]: 'return',
  // A hero lost (ROADMAP R12): a fall, as a capital's; back: a return.
  [EventKind.HeroLost]: 'capital',
  [EventKind.HeroReturned]: 'return',
  // An event of the historical track by its name (ROADMAP R62j1): soft, as a town's; what it did (a war, an annexation)
  // has its own rows in the same hour, louder.
  [EventKind.TrackEvent]: 'town',
  // Its end (ROADMAP R64a): the world free, as a return.
  [EventKind.TrackEnded]: 'return',
};

/** The cue of an event kind (null: the event is silent). Every kind of the ticker has one. */
export function cueOfKind(kind: number): Cue | null {
  return CUE_OF_KIND[kind] ?? null;
}

/** What the listener has heard of: the worker's world (a new game or a load is a new one) and the last row of its log. */
export interface Heard {
  world: number;
  i: number;
}

/**
 * The cue of a statistics message, and what has now been heard. One cue a message at most: the
 * first of `CUES` among the rows that are new and the message's `news`, the kinds of every major
 * event since the message before (PLAN 3.12Rh2). At Max speed a message brings up to fourteen
 * major events and the ticker's rows are the last five: a war declared before five captured
 * capitals is in the news alone. The first message of a world is its past and asks for nothing:
 * a loaded game does not sound its last month again. A tally's kind in the news asks for nothing
 * (R311): a month's air figures sound when their row comes onto the ticker, which has it only with
 * no headline (R280), not every month of a war.
 */
export function cueOfTicker(rows: readonly TickerRow[], world: number, heard: Heard | null, news: readonly number[] = []): { cue: Cue | null; heard: Heard } {
  const last = rows.reduce((m, r) => Math.max(m, r.i), -1);
  if (!heard || heard.world !== world) return { cue: null, heard: { world, i: last } };
  let cue: Cue | null = null;
  const louder = (kind: number): void => {
    const c = cueOfKind(kind);
    if (c && (cue === null || CUES.indexOf(c) < CUES.indexOf(cue))) cue = c;
  };
  for (const r of rows) if (r.i > heard.i) louder(r.kind);
  for (const kind of news) if (!REPORT_KINDS.has(kind)) louder(kind);
  return { cue, heard: { world, i: Math.max(heard.i, last) } };
}

/**
 * A note of a sound (ROADMAP R292a): an oscillator of `wave` at `hz` (gliding to `to` when given), or for `noise` a
 * white noise filtered at `hz` (gliding to `to`) by `filter` (lowpass when not given), from `at` seconds for `dur`
 * seconds, at `gain` of the volume. It rises to its peak in `attack` seconds and decays to silence by its end.
 */
export interface Note {
  wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
  hz: number;
  to?: number;
  at: number;
  dur: number;
  gain: number;
  /** An oscillator's lowpass, Hz: takes the buzz off a sawtooth or a square. */
  lp?: number;
  /** A noise note's filter, and its Q (1 when not given). */
  filter?: 'lowpass' | 'bandpass' | 'highpass';
  q?: number;
  /** Seconds to the peak; `ATTACK` when not given. */
  attack?: number;
  /**
   * Held at its peak after the rise, then down to silence in a straight line over its last `release` seconds (the music's
   * pads and drones, R297); without it the note decays from its peak to its end.
   */
  release?: number;
  /** The oscillator's lowpass gliding from `lp` to this by the note's end (the music's brass opening, R297). */
  lpTo?: number;
}

/** The rise of a note that gives none: short, so that no note starts with a click. */
export const ATTACK = 0.012;

/**
 * The cues' notes, made in code (no sound file is loaded; ROADMAP R292a). Each is built of what a listener knows:
 * - nuke: a blast of noise falling from a roar to a rumble, a sub-bass drop under it, and the long rumble after; over
 *   them its crack and a roar held in the middle of the spectrum, falling away over the cue;
 * - war: a bugle's call rising a fourth and a fifth (filtered sawtooths, a soft octave under), a snare's stroke under each;
 * - death: a low bell tolled twice, its partials out of tune as a bell's are: the hum, the prime and the tierce, and
 *   over them the strike note's own (the nominal, the superquint and the octave nominal, a little sharp) and the clapper's tick;
 * - capital: two strokes of a bass drum (a falling sine, a thud of noise, the stick's slap and the skin's ring), a horn
 *   held under the second, an octave over it;
 * - return: a rising arpeggio, a bright octave over its last note;
 * - peace: two bells, a fundamental and its 2.76 partial, with a long ring;
 * - town: a mallet's two knocks on wood (a short tone and a click of noise);
 * - air: an engine's drone passing over: a buzzing sawtooth rising and a swell of wind.
 * Every cue's notes are over by 1.5 s; the room's echo (`CUE_WET`) rings on after them.
 *
 * Every cue is heard on a small speaker (R310a, ADR-1225): half its loudness or more is above 300 Hz, where a phone's
 * or a laptop's speaker plays. The bell's upper partials make its strike note where its hum is not played; the drum is
 * heard by its slap and skin, the blast by its crack and roar, the engine by its harmonics up to 1.6 kHz.
 */
export const CUE_NOTES: Readonly<Record<Cue, readonly Note[]>> = {
  nuke: [
    { wave: 'noise', hz: 1800, to: 90, at: 0, dur: 1.45, gain: 1, attack: 0.004 },
    { wave: 'sine', hz: 90, to: 40, at: 0, dur: 1.3, gain: 0.9, attack: 0.004 },
    { wave: 'noise', hz: 260, to: 60, at: 0.3, dur: 1.2, gain: 0.7, attack: 0.25 },
    { wave: 'sawtooth', hz: 55, to: 41.2, at: 0.05, dur: 1.4, gain: 0.25, lp: 180 },
    { wave: 'noise', hz: 420, to: 120, at: 0, dur: 0.9, gain: 1, filter: 'bandpass', q: 0.7, attack: 0.004 },
    { wave: 'sawtooth', hz: 110, to: 45, at: 0, dur: 1.2, gain: 0.6, lp: 400, attack: 0.004 },
    // R310a: the crack, and the roar a small speaker plays: held a third of a second, then falling away to the cue's end.
    { wave: 'noise', hz: 2000, at: 0, dur: 0.06, gain: 0.8, filter: 'highpass', attack: 0.001 },
    { wave: 'noise', hz: 1400, to: 550, at: 0, dur: 1.5, gain: 1, attack: 0.02, release: 1.15 },
  ],
  war: [
    { wave: 'sawtooth', hz: 392, at: 0, dur: 0.15, gain: 0.45, lp: 2400, attack: 0.02 },
    { wave: 'noise', hz: 1900, at: 0, dur: 0.12, gain: 0.35, filter: 'bandpass', q: 0.8, attack: 0.002 },
    { wave: 'sawtooth', hz: 523.25, at: 0.17, dur: 0.15, gain: 0.45, lp: 2400, attack: 0.02 },
    { wave: 'noise', hz: 1900, at: 0.17, dur: 0.12, gain: 0.35, filter: 'bandpass', q: 0.8, attack: 0.002 },
    { wave: 'sawtooth', hz: 783.99, at: 0.34, dur: 0.6, gain: 0.5, lp: 2800, attack: 0.03 },
    { wave: 'sawtooth', hz: 786.5, at: 0.34, dur: 0.6, gain: 0.22, lp: 2800, attack: 0.03 },
    { wave: 'square', hz: 392, at: 0.34, dur: 0.6, gain: 0.1, lp: 1200, attack: 0.03 },
    { wave: 'noise', hz: 1900, at: 0.34, dur: 0.18, gain: 0.4, filter: 'bandpass', q: 0.8, attack: 0.002 },
  ],
  death: [
    { wave: 'sine', hz: 110, at: 0, dur: 1.0, gain: 0.5, attack: 0.005 },
    { wave: 'sine', hz: 220.8, at: 0, dur: 0.7, gain: 0.22, attack: 0.005 },
    { wave: 'sine', hz: 303.6, at: 0, dur: 0.45, gain: 0.14, attack: 0.005 },
    // R310a: the partials of the strike note (4.017, 6.032 and 8.09 times the hum) and the clapper's tick.
    { wave: 'sine', hz: 441.9, at: 0, dur: 0.9, gain: 0.42, attack: 0.005 },
    { wave: 'sine', hz: 663.5, at: 0, dur: 0.55, gain: 0.25, attack: 0.005 },
    { wave: 'sine', hz: 889.9, at: 0, dur: 0.3, gain: 0.12, attack: 0.005 },
    { wave: 'noise', hz: 1500, at: 0, dur: 0.06, gain: 0.15, filter: 'bandpass', q: 1.5, attack: 0.001 },
    { wave: 'sine', hz: 98, at: 0.55, dur: 0.95, gain: 0.55, attack: 0.005 },
    { wave: 'sine', hz: 196.7, at: 0.55, dur: 0.7, gain: 0.22, attack: 0.005 },
    { wave: 'sine', hz: 270.5, at: 0.55, dur: 0.45, gain: 0.14, attack: 0.005 },
    { wave: 'sine', hz: 393.7, at: 0.55, dur: 0.9, gain: 0.44, attack: 0.005 },
    { wave: 'sine', hz: 591.1, at: 0.55, dur: 0.55, gain: 0.25, attack: 0.005 },
    { wave: 'sine', hz: 792.8, at: 0.55, dur: 0.3, gain: 0.12, attack: 0.005 },
    { wave: 'noise', hz: 1400, at: 0.55, dur: 0.06, gain: 0.15, filter: 'bandpass', q: 1.5, attack: 0.001 },
  ],
  capital: [
    { wave: 'sine', hz: 140, to: 45, at: 0, dur: 0.35, gain: 0.55, attack: 0.003 },
    { wave: 'noise', hz: 700, to: 150, at: 0, dur: 0.12, gain: 0.45, attack: 0.002 },
    // R310a: the stick's slap and the skin's ring (two of a drumhead's modes, falling as the body does).
    { wave: 'noise', hz: 1500, at: 0, dur: 0.09, gain: 0.75, filter: 'bandpass', q: 0.9, attack: 0.001 },
    { wave: 'triangle', hz: 440, to: 290, at: 0, dur: 0.22, gain: 0.5, attack: 0.002 },
    { wave: 'sine', hz: 620, to: 410, at: 0, dur: 0.15, gain: 0.25, attack: 0.002 },
    { wave: 'sine', hz: 140, to: 45, at: 0.28, dur: 0.45, gain: 0.55, attack: 0.003 },
    { wave: 'noise', hz: 700, to: 150, at: 0.28, dur: 0.14, gain: 0.5, attack: 0.002 },
    { wave: 'noise', hz: 1500, at: 0.28, dur: 0.09, gain: 0.81, filter: 'bandpass', q: 0.9, attack: 0.001 },
    { wave: 'triangle', hz: 440, to: 290, at: 0.28, dur: 0.22, gain: 0.54, attack: 0.002 },
    { wave: 'sine', hz: 620, to: 410, at: 0.28, dur: 0.15, gain: 0.27, attack: 0.002 },
    // The horn (R310a: held, not struck, and its octave over it: a small speaker plays that one).
    { wave: 'sawtooth', hz: 146.83, at: 0.28, dur: 0.6, gain: 0.12, lp: 1400, attack: 0.04, release: 0.4 },
    { wave: 'sawtooth', hz: 293.66, at: 0.28, dur: 0.6, gain: 0.2, lp: 1600, attack: 0.05, release: 0.4 },
  ],
  return: [
    { wave: 'triangle', hz: 261.63, at: 0, dur: 0.2, gain: 0.5 },
    { wave: 'triangle', hz: 329.63, at: 0.12, dur: 0.2, gain: 0.5 },
    { wave: 'triangle', hz: 392, at: 0.24, dur: 0.2, gain: 0.5 },
    { wave: 'triangle', hz: 523.25, at: 0.36, dur: 0.6, gain: 0.55 },
    { wave: 'sine', hz: 1046.5, at: 0.36, dur: 0.5, gain: 0.18 },
  ],
  peace: [
    { wave: 'sine', hz: 659.25, at: 0, dur: 1.0, gain: 0.45, attack: 0.004 },
    { wave: 'sine', hz: 1819.5, at: 0, dur: 0.5, gain: 0.12, attack: 0.004 },
    { wave: 'sine', hz: 880, at: 0.2, dur: 1.2, gain: 0.4, attack: 0.004 },
    { wave: 'sine', hz: 2428.8, at: 0.2, dur: 0.55, gain: 0.1, attack: 0.004 },
  ],
  town: [
    { wave: 'triangle', hz: 440, to: 392, at: 0, dur: 0.12, gain: 0.35, attack: 0.002 },
    { wave: 'noise', hz: 2400, at: 0, dur: 0.06, gain: 0.25, filter: 'bandpass', q: 2, attack: 0.001 },
    { wave: 'triangle', hz: 349.23, to: 311.13, at: 0.2, dur: 0.25, gain: 0.35, attack: 0.002 },
    { wave: 'noise', hz: 2000, at: 0.2, dur: 0.06, gain: 0.25, filter: 'bandpass', q: 2, attack: 0.001 },
  ],
  air: [
    // R310a: the engine's harmonics up to 1.6 kHz (520 Hz before) and more of the wind, higher.
    { wave: 'sawtooth', hz: 82, to: 110, at: 0, dur: 1.1, gain: 0.3, lp: 1600, attack: 0.4 },
    { wave: 'sawtooth', hz: 83.2, to: 111.5, at: 0, dur: 1.1, gain: 0.2, lp: 1600, attack: 0.4 },
    { wave: 'noise', hz: 800, to: 1500, at: 0.1, dur: 1.0, gain: 0.4, attack: 0.45 },
  ],
};

/** The share of each cue sent to the room's echo (R292a): the bells and the blast ring long, the knocks hardly. */
export const CUE_WET: Readonly<Record<Cue, number>> = { nuke: 0.5, war: 0.3, death: 0.45, capital: 0.3, return: 0.3, peace: 0.5, town: 0.12, air: 0.2 };

/** How long a cue's notes last, in seconds (the echo after them not counted). */
export function cueSeconds(cue: Cue): number {
  return notesSeconds(CUE_NOTES[cue]);
}

export function notesSeconds(notes: readonly Note[]): number {
  return notes.reduce((m, n) => Math.max(m, n.at + n.dur), 0);
}

/**
 * The cooldown of the news (R292a): a cue sounds unless one as loud or louder (no later in `CUES`) began less than
 * this share of that cue's length before. At Max speed a message comes several times a second: a run of captured
 * capitals is one drum, not a roll; a war after a town is heard at once.
 */
export const COOLDOWN_SHARE = 0.8;

/** Whether `cue` sounds at `now` (seconds) when `last` began at `lastAt`. */
export function cueSounds(cue: Cue, now: number, last: Cue | null, lastAt: number): boolean {
  if (last === null) return true;
  if (CUES.indexOf(cue) < CUES.indexOf(last)) return true;
  return now - lastAt >= cueSeconds(last) * COOLDOWN_SHARE;
}

/**
 * The news at speed (R311, ADR-1225 (2) and (3)): at four days a second the replay sounded a cue every 2.4 s and a free
 * game at war one every 1.8 s, and the music was down under them half to three quarters of the time. The soft cues, a
 * town's knock and the air's drone, leave the music as it is (the battles dip under them as under every cue, R294), and
 * of the two at most one sounds in `SOFT_GAP` seconds. Of the others `LOUD_BURST` may come with no wait, then one in
 * `LOUD_EVERY` seconds: a bucket of that many, one back every `LOUD_EVERY`. The nuke always sounds and takes none.
 * Seconds of the clock, not of the game: at Max a month of news is a second.
 */
export const SOFT_CUES: ReadonlySet<Cue> = new Set<Cue>(['town', 'air']);
export const SOFT_GAP = 6;
export const LOUD_BURST = 3;
export const LOUD_EVERY = 5;

/** What the news has sounded: the last cue let through and when (the cooldown's), the last soft one, and what was left of the loud ones' bucket at `loudAt`. */
export interface NewsPace {
  last: Cue | null;
  lastAt: number;
  softAt: number;
  loud: number;
  loudAt: number;
}

/** Nothing sounded yet. */
export function newsPace(): NewsPace {
  return { last: null, lastAt: -Infinity, softAt: -Infinity, loud: LOUD_BURST, loudAt: -Infinity };
}

/** Whether `cue` sounds at `now` (seconds) after `pace`: the cooldown, then the soft cues' gap or the loud ones' bucket; and the pace after it. */
export function paceCue(cue: Cue, now: number, pace: NewsPace): { sounds: boolean; pace: NewsPace } {
  const loud = Math.min(LOUD_BURST, pace.loud + Math.max(0, now - pace.loudAt) / LOUD_EVERY);
  const held = { ...pace, loud, loudAt: now };
  if (!cueSounds(cue, now, pace.last, pace.lastAt)) return { sounds: false, pace: held };
  if (SOFT_CUES.has(cue)) {
    if (now - pace.softAt < SOFT_GAP) return { sounds: false, pace: held };
    return { sounds: true, pace: { ...held, last: cue, lastAt: now, softAt: now } };
  }
  if (cue === 'nuke') return { sounds: true, pace: { ...held, last: cue, lastAt: now } };
  // A whole one, but for the sum's rounding (five waits of a second are one).
  if (loud < 1 - 1e-9) return { sounds: false, pace: held };
  return { sounds: true, pace: { ...held, last: cue, lastAt: now, loud: loud - 1 } };
}

/**
 * A cue's variation (R292a): the `n`th cue played is detuned by up to `DETUNE_CENTS` and its gain taken down by up to
 * `GAIN_SPREAD`, from a hash of `n`, so a cue heard twice is not the same twice. All its notes alike: its chord holds.
 */
export const DETUNE_CENTS = 30;
export const GAIN_SPREAD = 0.15;
export function variationOf(h: number): { pitch: number; gain: number } {
  const a = (h & 0xffff) / 65535;
  const b = (h >>> 16) / 65535;
  return { pitch: Math.pow(2, ((a * 2 - 1) * DETUNE_CENTS) / 1200), gain: 1 - b * GAIN_SPREAD };
}

/**
 * The interface's sounds (ROADMAP R292b), on a channel of their own the settings can turn off: a press of a button, a
 * formation or nation selected, an order given, an order refused. Short and quiet under the news; the louder first:
 * of two within `UI_GAP` seconds the second is heard only when it is louder (a press that selects is the select).
 */
export const UI_SOUNDS = ['refused', 'order', 'select', 'click'] as const;
export type UiSound = (typeof UI_SOUNDS)[number];
export const UI_GAP = 0.08;

/**
 * - refused: two low buzzes falling a semitone, a filtered square;
 * - order: a radio's acknowledgement, two quick rising blips and a squelch of noise;
 * - select: a soft rising tick;
 * - click: a short tick of filtered noise and a high pip.
 */
export const UI_NOTES: Readonly<Record<UiSound, readonly Note[]>> = {
  refused: [
    { wave: 'square', hz: 196, at: 0, dur: 0.1, gain: 0.35, lp: 900, attack: 0.004 },
    { wave: 'square', hz: 185, at: 0.12, dur: 0.16, gain: 0.35, lp: 900, attack: 0.004 },
  ],
  order: [
    { wave: 'noise', hz: 2600, at: 0, dur: 0.05, gain: 0.18, filter: 'bandpass', q: 1.5, attack: 0.002 },
    { wave: 'sine', hz: 880, at: 0.03, dur: 0.06, gain: 0.3, attack: 0.003 },
    { wave: 'sine', hz: 1318.5, at: 0.1, dur: 0.09, gain: 0.3, attack: 0.003 },
  ],
  select: [
    { wave: 'triangle', hz: 660, to: 880, at: 0, dur: 0.07, gain: 0.25, attack: 0.003 },
    { wave: 'sine', hz: 1760, at: 0.02, dur: 0.05, gain: 0.08, attack: 0.002 },
  ],
  click: [
    { wave: 'noise', hz: 3200, at: 0, dur: 0.035, gain: 0.7, filter: 'bandpass', q: 1.5, attack: 0.001 },
    { wave: 'sine', hz: 1800, at: 0, dur: 0.035, gain: 0.2, attack: 0.001 },
  ],
};

/** Whether interface sound `s` sounds at `now` (seconds) after `last` at `lastAt`. */
export function uiSounds(s: UiSound, now: number, last: UiSound | null, lastAt: number): boolean {
  return last === null || now - lastAt >= UI_GAP || UI_SOUNDS.indexOf(s) < UI_SOUNDS.indexOf(last);
}

/**
 * The battles in view (ROADMAP R292c): a shot of each weapon the view draws (`Weapon`, by its index) and the air war's
 * marks (a dogfight, bombs, flak), as the map shows them, heard as it shows them: panned by where on the screen,
 * louder as the camera comes down, a capped number at once. Under them a rumble whose loudness follows the fire.
 */
export const BATTLE_SOUNDS = ['smallArms', 'cannon', 'shell', 'naval', 'torpedo', 'dogfight', 'bombs', 'flak'] as const;
export type BattleSound = (typeof BATTLE_SOUNDS)[number];

/** A sound of a battle the view asks for: `kind` (an index of `BATTLE_SOUNDS`), when (ms, `performance.now`), where (0 left to 1 right). */
export interface BattleVoice {
  kind: number;
  at: number;
  pan: number;
}

/** What a snapshot brings of the battles in view (R292c). */
export interface BattleHeard {
  /** `performance.now()` at its arrival. */
  now: number;
  metresPerPx: number;
  voices: BattleVoice[];
  /** Formations in view in contact (`FormationFlag.engaged`): at T1, where no shot is sent, a distant rumble. */
  engaged: number;
  paused: boolean;
  /** How many km the view is across (R312: the far front goes by it, not by m/px). Absent: no far front. */
  kmAcross?: number;
  /** Where on the screen each of those formations in contact is (0 left to 1 right): a far gun is panned to one of them. */
  contacts?: readonly number[];
}

/**
 * Close fire is percussive (R294, the user's ask): every gun begins with a crack, high-passed noise of a few milliseconds that
 * peaks within 2 ms, and its body is short. A gun whose shell flies is heard twice: its shot, and its hit when its tracer
 * lands (`LOOKS` in render/fx/fire: a tank gun's flight 190 ms, artillery's 420, a ship's 560).
 * - smallArms: a burst of rifle and machine-gun fire, five cracks, each a snap and a short pop;
 * - cannon (a tank's or an anti-tank gun): a dull crack, a blast, a punch and a long low boom (R295: told from rifles by its
 *   bass); at 0.19 s the hit: a metal clang, a crack, a crump and its thud;
 * - shell (artillery): a far boom; at 0.42 s the burst: a crack, a crump and a ground thump;
 * - naval: a heavy gun's crack and deep boom; at 0.56 s the shell's burst and its spray;
 * - torpedo: a dull underwater thud and a hiss of spray;
 * - dogfight: an engine's whine passing and a burst of guns;
 * - bombs: three crumps one after the other, each with its crack;
 * - flak: two sharp cracks high up.
 */
export const BATTLE_NOTES: Readonly<Record<BattleSound, readonly Note[]>> = {
  smallArms: [
    // Small and near (R296): thin snaps and pops high up, a rattle of six, dry; nothing under 1 kHz.
    { wave: 'noise', hz: 4000, at: 0, dur: 0.015, gain: 0.45, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 2400, at: 0, dur: 0.035, gain: 0.3, filter: 'bandpass', q: 1.2, attack: 0.001 },
    { wave: 'noise', hz: 4200, at: 0.07, dur: 0.015, gain: 0.4, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 2300, at: 0.07, dur: 0.03, gain: 0.28, filter: 'bandpass', q: 1.2, attack: 0.001 },
    { wave: 'noise', hz: 3900, at: 0.13, dur: 0.015, gain: 0.42, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 2500, at: 0.13, dur: 0.03, gain: 0.28, filter: 'bandpass', q: 1.2, attack: 0.001 },
    { wave: 'noise', hz: 4100, at: 0.19, dur: 0.015, gain: 0.38, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 4000, at: 0.26, dur: 0.015, gain: 0.4, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 2400, at: 0.26, dur: 0.03, gain: 0.26, filter: 'bandpass', q: 1.2, attack: 0.001 },
    { wave: 'noise', hz: 4200, at: 0.32, dur: 0.015, gain: 0.36, filter: 'highpass', attack: 0.0005 },
  ],
  cannon: [
    // The shot: a duller crack than a rifle's, a blast falling to the bass, a punch and a long low boom with its harmonics
    // (a laptop's speaker plays 100 to 250 Hz, not 40), R295.
    { wave: 'noise', hz: 1500, at: 0, dur: 0.025, gain: 0.55, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 1600, to: 110, at: 0, dur: 0.3, gain: 0.459, attack: 0.001 },
    { wave: 'sine', hz: 190, to: 70, at: 0, dur: 0.09, gain: 0.51, attack: 0.001 },
    { wave: 'sine', hz: 95, to: 36, at: 0, dur: 0.85, gain: 0.663, attack: 0.002 },
    // Its roll across the field (R296): three swells of low noise, each later, lower and softer, over a second.
    { wave: 'noise', hz: 320, to: 90, at: 0.06, dur: 0.5, gain: 2, attack: 0.08 },
    { wave: 'noise', hz: 260, to: 80, at: 0.36, dur: 0.55, gain: 1.4, attack: 0.12 },
    { wave: 'noise', hz: 220, to: 70, at: 0.64, dur: 0.55, gain: 1, attack: 0.15 },
    { wave: 'sawtooth', hz: 72, to: 40, at: 0, dur: 0.4, gain: 0.306, lp: 260, attack: 0.002 },
    // The hit: a ring of steel, a crack, a crump and its thud.
    { wave: 'triangle', hz: 1180, to: 1050, at: 0.19, dur: 0.09, gain: 0.3, attack: 0.0005 },
    { wave: 'noise', hz: 2500, at: 0.19, dur: 0.025, gain: 0.6, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 1000, to: 100, at: 0.19, dur: 0.3, gain: 0.408, attack: 0.001 },
    { wave: 'sine', hz: 85, to: 36, at: 0.19, dur: 0.4, gain: 0.51, attack: 0.002 },
  ],
  shell: [
    { wave: 'noise', hz: 900, to: 120, at: 0, dur: 0.3, gain: 0.6, attack: 0.002 },
    { wave: 'sine', hz: 75, to: 40, at: 0, dur: 0.3, gain: 0.5, attack: 0.002 },
    { wave: 'noise', hz: 2500, at: 0.42, dur: 0.03, gain: 1, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 1800, to: 110, at: 0.42, dur: 0.45, gain: 1, attack: 0.001 },
    { wave: 'sine', hz: 95, to: 35, at: 0.42, dur: 0.4, gain: 1, attack: 0.001 },
  ],
  naval: [
    { wave: 'noise', hz: 2000, at: 0, dur: 0.035, gain: 1, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 700, to: 60, at: 0, dur: 0.55, gain: 1, attack: 0.001 },
    { wave: 'sine', hz: 60, to: 35, at: 0, dur: 0.5, gain: 1, attack: 0.002 },
    { wave: 'noise', hz: 1500, to: 120, at: 0.56, dur: 0.4, gain: 0.8, attack: 0.001 },
    { wave: 'noise', hz: 2500, to: 4000, at: 0.6, dur: 0.5, gain: 0.35, filter: 'highpass', attack: 0.05 },
  ],
  torpedo: [
    { wave: 'sine', hz: 80, to: 40, at: 0, dur: 0.6, gain: 0.8, attack: 0.01 },
    { wave: 'noise', hz: 1500, to: 3500, at: 0.1, dur: 0.6, gain: 0.35, filter: 'highpass', attack: 0.1 },
  ],
  dogfight: [
    { wave: 'sawtooth', hz: 180, to: 140, at: 0, dur: 0.9, gain: 0.3, lp: 900, attack: 0.25 },
    { wave: 'noise', hz: 2800, at: 0.3, dur: 0.03, gain: 0.6, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 2800, at: 0.36, dur: 0.03, gain: 0.6, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 2800, at: 0.42, dur: 0.03, gain: 0.6, filter: 'highpass', attack: 0.0005 },
  ],
  bombs: [
    { wave: 'noise', hz: 2500, at: 0, dur: 0.03, gain: 0.8, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 900, to: 90, at: 0, dur: 0.4, gain: 0.9, attack: 0.001 },
    { wave: 'noise', hz: 850, to: 90, at: 0.22, dur: 0.4, gain: 0.8, attack: 0.001 },
    { wave: 'noise', hz: 950, to: 90, at: 0.45, dur: 0.45, gain: 0.85, attack: 0.001 },
    { wave: 'sine', hz: 70, to: 35, at: 0, dur: 0.9, gain: 0.6, attack: 0.002 },
  ],
  flak: [
    { wave: 'noise', hz: 2500, at: 0, dur: 0.025, gain: 0.8, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 1600, to: 500, at: 0, dur: 0.12, gain: 0.55, attack: 0.001 },
    { wave: 'noise', hz: 2500, at: 0.25, dur: 0.025, gain: 0.75, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 1400, to: 450, at: 0.25, dur: 0.12, gain: 0.5, attack: 0.001 },
  ],
};

/** Each battle sound's share of the room (R296: by size; a heavy gun's echo carries, rifles are near and dry). */
export const BATTLE_WET: Readonly<Record<BattleSound, number>> = {
  smallArms: 0.1,
  cannon: 0.5,
  shell: 0.45,
  naval: 0.45,
  torpedo: 0.3,
  dogfight: 0.3,
  bombs: 0.4,
  flak: 0.3,
};
/** Of a snapshot's voices this many at most; and over any second this many (R292c). */
export const BATTLE_VOICES_AT_ONCE = 8;
export const BATTLE_VOICES_A_SECOND = 24;
/** Fire is heard from this many m/px down; louder down to `BATTLE_CLOSE_M`. Above `RUMBLE_FAR_M` nothing (world zoom). */
export const BATTLE_FAR_M = 450;
export const BATTLE_CLOSE_M = 15;
export const RUMBLE_FAR_M = 2000;

/** How heavy a battle sound is: of more than the cap, the heaviest are heard (ships' guns before rifles). */
const WEIGHT: Readonly<Record<BattleSound, number>> = { naval: 7, bombs: 6, shell: 5, torpedo: 4, cannon: 3, flak: 2, dogfight: 1, smallArms: 0 };

/** The battle's gain at its closest (R294, the user's ask: louder close fire; 1 before). */
export const BATTLE_CLOSE_GAIN = 1.6;

/** The battle's gain at `m` m/px: 0 above `BATTLE_FAR_M`, 0.35 there, `BATTLE_CLOSE_GAIN` at `BATTLE_CLOSE_M` and closer. */
export function battleGain(m: number): number {
  if (!(m <= BATTLE_FAR_M)) return 0;
  const k = Math.min(1, Math.max(0, Math.log(BATTLE_FAR_M / m) / Math.log(BATTLE_FAR_M / BATTLE_CLOSE_M)));
  return 0.35 + (BATTLE_CLOSE_GAIN - 0.35) * k;
}

/**
 * The rumble under the fire at `m` m/px (0 to 1): at T2 and closer from the voices a second in view (full at 40), at T1
 * from the formations in view in contact (full at 30, at most 0.5: far off); nothing at world zoom.
 */
export function rumbleOf(m: number, voicesPerSecond: number, engaged: number): number {
  if (!(m <= RUMBLE_FAR_M)) return 0;
  if (m <= BATTLE_FAR_M) return Math.min(1, Math.sqrt(voicesPerSecond / 40)) * Math.min(1, battleGain(m));
  return 0.5 * Math.min(1, Math.sqrt(engaged / 30));
}

/**
 * Which of a snapshot's voices are heard (R292c): at most `room` of them (what is left of the second's), and of those at
 * most `BATTLE_VOICES_AT_ONCE`; the heaviest first, of one weight the earliest; a crackle of small arms at most two.
 */
export function pickVoices(voices: readonly BattleVoice[], room: number): BattleVoice[] {
  const n = Math.max(0, Math.min(room, BATTLE_VOICES_AT_ONCE));
  const sorted = [...voices].sort((a, b) => WEIGHT[BATTLE_SOUNDS[b.kind]!] - WEIGHT[BATTLE_SOUNDS[a.kind]!] || a.at - b.at);
  const out: BattleVoice[] = [];
  let small = 0;
  for (const v of sorted) {
    if (out.length >= n) break;
    if (v.kind === 0 && ++small > 2) continue;
    out.push(v);
  }
  return out;
}

/**
 * The far front (ROADMAP R312, ADR-1225 (1)): where the view is too far for a shot to be heard (over `BATTLE_FAR_M`),
 * the formations in view in contact are heard as distant guns. No crack (the highs are lost on the way: the app's sound
 * low-passes the layer, and sends nearly as much again to the room): a dull thump with a soft start and its roll, a
 * battery's two, a crackle of rifles; in the band a phone's or a laptop's speaker plays (300 Hz up). By how many km the
 * view is across, not by m/px: a cut of the director is as far on a phone as on a desk.
 */
export const FAR_SOUNDS = ['gun', 'battery', 'crackle'] as const;
export type FarSound = (typeof FAR_SOUNDS)[number];

export const FAR_NOTES: Readonly<Record<FarSound, readonly Note[]>> = {
  gun: [
    // The thump a small speaker plays, its knock, its low body for the speakers that have one, and its roll.
    { wave: 'noise', hz: 420, to: 300, at: 0, dur: 0.3, gain: 1, filter: 'bandpass', q: 1.1, attack: 0.025 },
    { wave: 'noise', hz: 700, to: 450, at: 0, dur: 0.14, gain: 0.5, filter: 'bandpass', q: 1, attack: 0.015 },
    { wave: 'sine', hz: 150, to: 80, at: 0, dur: 0.32, gain: 0.04, attack: 0.03 },
    { wave: 'noise', hz: 480, to: 320, at: 0.12, dur: 1.3, gain: 0.1, filter: 'bandpass', q: 0.7, attack: 0.35 },
  ],
  battery: [
    { wave: 'noise', hz: 400, to: 290, at: 0, dur: 0.28, gain: 0.9, filter: 'bandpass', q: 1.1, attack: 0.025 },
    { wave: 'noise', hz: 680, to: 440, at: 0, dur: 0.13, gain: 0.4, filter: 'bandpass', q: 1, attack: 0.015 },
    { wave: 'sine', hz: 140, to: 78, at: 0, dur: 0.3, gain: 0.036, attack: 0.03 },
    { wave: 'noise', hz: 450, to: 310, at: 0.23, dur: 0.3, gain: 0.8, filter: 'bandpass', q: 1.1, attack: 0.025 },
    { wave: 'noise', hz: 740, to: 460, at: 0.23, dur: 0.13, gain: 0.35, filter: 'bandpass', q: 1, attack: 0.015 },
    { wave: 'sine', hz: 160, to: 84, at: 0.23, dur: 0.32, gain: 0.032, attack: 0.03 },
    { wave: 'noise', hz: 470, to: 320, at: 0.35, dur: 1.3, gain: 0.1, filter: 'bandpass', q: 0.7, attack: 0.35 },
  ],
  crackle: [
    // Rifles far off: soft pops, not cracks, and the murmur of the rest.
    { wave: 'noise', hz: 1000, at: 0, dur: 0.045, gain: 0.5, filter: 'bandpass', q: 1, attack: 0.005 },
    { wave: 'noise', hz: 850, at: 0.09, dur: 0.045, gain: 0.42, filter: 'bandpass', q: 1, attack: 0.005 },
    { wave: 'noise', hz: 1100, at: 0.15, dur: 0.04, gain: 0.46, filter: 'bandpass', q: 1, attack: 0.005 },
    { wave: 'noise', hz: 900, at: 0.27, dur: 0.045, gain: 0.38, filter: 'bandpass', q: 1, attack: 0.005 },
    { wave: 'noise', hz: 1050, at: 0.33, dur: 0.04, gain: 0.44, filter: 'bandpass', q: 1, attack: 0.005 },
    { wave: 'noise', hz: 800, at: 0.46, dur: 0.045, gain: 0.36, filter: 'bandpass', q: 1, attack: 0.005 },
    { wave: 'noise', hz: 950, at: 0.58, dur: 0.045, gain: 0.4, filter: 'bandpass', q: 1, attack: 0.005 },
    { wave: 'noise', hz: 900, to: 650, at: 0, dur: 0.9, gain: 0.06, filter: 'bandpass', q: 0.7, attack: 0.25 },
  ],
};

/** The far front is full up to this many km across the view (what the director's camera calls seen), and gone at `FAR_NONE_KM`. */
export const FAR_FULL_KM = 3000;
export const FAR_NONE_KM = 6000;
/** This many formations in contact in view are the whole of it: `FAR_VOICES_A_SECOND` of its guns a second of the clock. */
export const FAR_FULL_ENGAGED = 30;
export const FAR_VOICES_A_SECOND = 1.4;

/** How loud the far front's guns are at `m` m/px in a view `km` across (0 to 1): none where the shots are heard. */
export function farGain(m: number, km: number): number {
  if (!(m > BATTLE_FAR_M) || !(km < FAR_NONE_KM)) return 0;
  return Math.min(1, (FAR_NONE_KM - km) / (FAR_NONE_KM - FAR_FULL_KM));
}

/**
 * How many of them sound, as a share of `FAR_VOICES_A_SECOND`, with `engaged` formations in contact in view: by the square
 * root, as the rumble (one in contact is a gun every four seconds, thirty the whole).
 */
export function farShare(engaged: number): number {
  return engaged > 0 ? Math.min(1, Math.sqrt(engaged / FAR_FULL_ENGAGED)) : 0;
}

/** The far front's level, 0 to 1: its guns' gain by the share of them that sound. */
export function farLevel(m: number, km: number, engaged: number): number {
  return farGain(m, km) * farShare(engaged);
}

/**
 * The far voice of hash `h`, with `contacts` formations in contact to choose from: which sound (half single guns, a
 * quarter a battery's two, a quarter a crackle), its pitch and gain (a gun's size and how far it is: wider than a cue's
 * `variationOf`), which formation it is panned to, and its wait after the one before as a share of the mean wait (0.4 to 1.6).
 */
export function farVoiceOf(h: number, contacts: number): { sound: FarSound; pitch: number; gain: number; contact: number; wait: number } {
  const byte = (k: number): number => ((h >>> (8 * k)) & 255) / 255;
  const pick = h >>> 30;
  return {
    sound: pick < 2 ? 'gun' : pick === 2 ? 'battery' : 'crackle',
    pitch: 0.8 + 0.4 * byte(0),
    gain: 0.55 + 0.45 * byte(1),
    contact: Math.min(Math.max(0, contacts - 1), Math.floor(byte(2) * contacts)),
    wait: 0.4 + 1.2 * (((h >>> 24) & 63) / 63),
  };
}
