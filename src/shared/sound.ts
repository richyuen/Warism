/**
 * Sound cues (PLAN 3.12d): which cue a major event asks for, which of a message's new events is
 * heard, and the notes of each cue. No audio here: `src/app/sound.ts` plays the notes, and a unit
 * test can ask this file what an event sounds like.
 */
import { EventKind } from './events';
import type { TickerRow } from './history';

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
 * a loaded game does not sound its last month again.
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
  for (const kind of news) louder(kind);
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
}

/** The rise of a note that gives none: short, so that no note starts with a click. */
export const ATTACK = 0.012;

/**
 * The cues' notes, made in code (no sound file is loaded; ROADMAP R292a). Each is built of what a listener knows:
 * - nuke: a blast of noise falling from a roar to a rumble, a sub-bass drop under it, and the long rumble after;
 * - war: a bugle's call rising a fourth and a fifth (filtered sawtooths, a soft octave under), a snare's stroke under each;
 * - death: a low bell tolled twice, its partials out of tune as a bell's are;
 * - capital: two strokes of a bass drum (a falling sine and a thud of noise), a low horn under the second;
 * - return: a rising arpeggio, a bright octave over its last note;
 * - peace: two bells, a fundamental and its 2.76 partial, with a long ring;
 * - town: a mallet's two knocks on wood (a short tone and a click of noise);
 * - air: an engine's drone passing over: a filtered sawtooth rising and a swell of wind.
 * Every cue's notes are over by 1.5 s; the room's echo (`CUE_WET`) rings on after them.
 */
export const CUE_NOTES: Readonly<Record<Cue, readonly Note[]>> = {
  nuke: [
    { wave: 'noise', hz: 1800, to: 90, at: 0, dur: 1.45, gain: 1, attack: 0.004 },
    { wave: 'sine', hz: 90, to: 40, at: 0, dur: 1.3, gain: 0.9, attack: 0.004 },
    { wave: 'noise', hz: 260, to: 60, at: 0.3, dur: 1.2, gain: 0.7, attack: 0.25 },
    { wave: 'sawtooth', hz: 55, to: 41.2, at: 0.05, dur: 1.4, gain: 0.25, lp: 180 },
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
    { wave: 'sine', hz: 110, at: 0, dur: 1.0, gain: 0.8, attack: 0.005 },
    { wave: 'sine', hz: 220.8, at: 0, dur: 0.7, gain: 0.35, attack: 0.005 },
    { wave: 'sine', hz: 303.6, at: 0, dur: 0.45, gain: 0.22, attack: 0.005 },
    { wave: 'sine', hz: 98, at: 0.55, dur: 0.95, gain: 0.85, attack: 0.005 },
    { wave: 'sine', hz: 196.7, at: 0.55, dur: 0.7, gain: 0.35, attack: 0.005 },
    { wave: 'sine', hz: 270.5, at: 0.55, dur: 0.45, gain: 0.22, attack: 0.005 },
  ],
  capital: [
    { wave: 'sine', hz: 140, to: 45, at: 0, dur: 0.35, gain: 1, attack: 0.003 },
    { wave: 'noise', hz: 700, to: 150, at: 0, dur: 0.12, gain: 0.55, attack: 0.002 },
    { wave: 'sine', hz: 140, to: 45, at: 0.28, dur: 0.45, gain: 1, attack: 0.003 },
    { wave: 'noise', hz: 700, to: 150, at: 0.28, dur: 0.14, gain: 0.6, attack: 0.002 },
    { wave: 'sawtooth', hz: 146.83, at: 0.28, dur: 0.6, gain: 0.3, lp: 700, attack: 0.04 },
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
    { wave: 'sawtooth', hz: 82, to: 110, at: 0, dur: 1.1, gain: 0.3, lp: 520, attack: 0.4 },
    { wave: 'sawtooth', hz: 83.2, to: 111.5, at: 0, dur: 1.1, gain: 0.2, lp: 520, attack: 0.4 },
    { wave: 'noise', hz: 500, to: 900, at: 0.1, dur: 1.0, gain: 0.25, attack: 0.45 },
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
