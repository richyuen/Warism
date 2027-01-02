/**
 * Sound cues (PLAN 3.12d): which cue a major event asks for, which of a message's new events is
 * heard, and the notes of each cue. No audio here: `src/app/sound.ts` plays the notes, and a unit
 * test can ask this file what an event sounds like.
 */
import { EventKind } from './events';
import { REPORT_KINDS, type TickerRow } from './history';
import { Weapon } from './unitLooks';

/** The cues, the loudest news first: of several events in one message the first of these is heard. */
export const CUES = ['nuke', 'alarm', 'war', 'death', 'capital', 'return', 'peace', 'town', 'air'] as const;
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
  // God Mode's giant pancake (ROADMAP R422): come down, a fall as a capital's; gone, soft as a town's.
  [EventKind.PancakeLanded]: 'capital',
  [EventKind.PancakeGone]: 'town',
  // God Mode's Halve (ROADMAP R429): half the world gone, a fall as a capital's.
  [EventKind.WorldHalved]: 'capital',
  // God's Breakthrough at war (ROADMAP R49a): a front broken, the capital's fall.
  [EventKind.GodBreakthrough]: 'capital',
  // A great battle won (ROADMAP R527): an army broken, as a front is.
  [EventKind.MajorBattleEnded]: 'capital',
  // A fortress fallen (ROADMAP R528): a fall, as a capital's; a siege begun or raised soft, as a town's.
  [EventKind.FortressFell]: 'capital',
  [EventKind.SiegeBegan]: 'town',
  [EventKind.SiegeRaised]: 'town',
  // The states that unite (ROADMAP R529): a friend's promise soft, a warning as an army's massing is; who kept them apart beaten and the friend paid, of their peace's hour.
  [EventKind.FriendStands]: 'town',
  [EventKind.KeeperBeaten]: 'peace',
  [EventKind.FriendPaid]: 'peace',
  // A power's pledge given or run out (ROADMAP R555): soft, as a town's.
  [EventKind.PledgeNews]: 'town',
  // An army's new arm (ROADMAP R559): soft too.
  [EventKind.NewArms]: 'town',
  // Its lead with the people's name: a nation that comes, as a return.
  [EventKind.UnionNamed]: 'return',
  // A holder's last means of delivery lost (PLAN 7.37b3): a fall, as a capital's.
  [EventKind.NukeMeansLost]: 'capital',
  // A warhead's bomber stopped short (ROADMAP R133) and a new nuclear power (PLAN 7.37i): nuclear news with no blast, the
  // alarm (R317, ADR-1225 (5); the strike's own cue until then). The blast is a strike's alone.
  [EventKind.NukeIntercepted]: 'alarm',
  [EventKind.NuclearPower]: 'alarm',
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
  // A commander (ROADMAP R553), whatever it is: soft, as a town's.
  [EventKind.CommanderNews]: 'town',
  // An event of the historical track by its name (ROADMAP R62j1): soft, as a town's; what it did (a war, an annexation)
  // has its own rows in the same hour, louder.
  [EventKind.TrackEvent]: 'town',
  // A rising (ROADMAP R521): a war's cue, a government's fall with no war too.
  [EventKind.Rising]: 'war',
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
 * - alarm: an air-raid siren winding up (R317): two voices a minor third apart (6 to 5, as two rows of ports on one rotor
 *   give), each one glide up an octave, swelling and brightening as it rises and cut near the top; the room rings on;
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
  alarm: [
    // B flat to B flat and, 6 to 5 over it, D flat to D flat. The filter three to four times the pitch as it rises: a
    // siren hoots where the war's bugle is brassy (its filter six times its first note's pitch).
    { wave: 'sawtooth', hz: 233.08, to: 466.16, at: 0, dur: 1.45, gain: 0.205, lp: 800, lpTo: 1700, attack: 0.6, release: 0.25 },
    { wave: 'sawtooth', hz: 279.7, to: 559.39, at: 0, dur: 1.45, gain: 0.175, lp: 800, lpTo: 1700, attack: 0.6, release: 0.25 },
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
export const CUE_WET: Readonly<Record<Cue, number>> = { nuke: 0.5, alarm: 0.4, war: 0.3, death: 0.45, capital: 0.3, return: 0.3, peace: 0.5, town: 0.12, air: 0.2 };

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
 * `LOUD_EVERY` seconds: a bucket of that many, one back every `LOUD_EVERY`. The nuclear news (`NUCLEAR_CUES`: the nuke,
 * and the alarm, whose events were the nuke's until R317) always sounds and takes none.
 * Seconds of the clock, not of the game: at Max a month of news is a second.
 */
export const SOFT_CUES: ReadonlySet<Cue> = new Set<Cue>(['town', 'air']);
export const NUCLEAR_CUES: ReadonlySet<Cue> = new Set<Cue>(['nuke', 'alarm']);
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
  if (NUCLEAR_CUES.has(cue)) return { sounds: true, pace: { ...held, last: cue, lastAt: now } };
  // A whole one, but for the sum's rounding (five waits of a second are one).
  if (loud < 1 - 1e-9) return { sounds: false, pace: held };
  return { sounds: true, pace: { ...held, last: cue, lastAt: now, loud: loud - 1 } };
}

/**
 * The call (R318, ADR-1225: the user's "A sound for your nation"): what is heard before the cue of news that is the played
 * nation's own, an alert of R281. A field telephone's ring, cut short: two small gongs a minor third apart struck in turn
 * by one clapper, a stroke every 28 ms as a ringer's armature gives, each ringing on a tenth of a second with its own
 * high partial. As short and as quiet as an interface sound (R292b's bars) and under the war's cue, on the news's channel,
 * with the interface's share of the room. Played as written, and no two of its notes of one pitch sound together but in
 * a stroke's last hundredths: when it was written an oscillator's phase at its start was not its own (the 440 Hz tick,
 * gone since R324), so a held tone under the strokes would have cancelled some of them, by where each began in the
 * context's blocks. Left as written: the user has it by ear.
 */
export const CALL_GONGS: readonly number[] = [1250, 1500];
export const CALL_NOTES: readonly Note[] = Array.from({ length: 9 }, (_, i): Note[] => {
  const at = (i * 28) / 1000;
  const hz = CALL_GONGS[i % 2]!;
  return [
    { wave: 'sine', hz, at, dur: Math.min(0.1, Math.round((0.29 - at) * 1000) / 1000), gain: 0.14, attack: 0.0015 },
    { wave: 'sine', hz: hz * 2.76, at, dur: 0.04, gain: 0.042, attack: 0.001 },
  ];
}).flat();
export const CALL_WET = 0.03;
/** How long the call is: the cue it calls for begins when its notes are over. */
export const CALL_SECONDS = notesSeconds(CALL_NOTES);

/**
 * The cue of an alert's kind (R318): its event's own, and a war joined the war's (a joining's row has no cue: every
 * nation's would sound).
 */
export function cueOfAlert(kind: number): Cue | null {
  return kind === EventKind.WarJoined || kind === EventKind.RevoltSpawned ? 'war' : cueOfKind(kind);
}

/**
 * What the alerts of a statistics message ask for (R318): the call when a row of them was not told before, and the cue
 * after it, the first of `CUES` among those rows' own. `told`: the world and the last alert row told of, apart from the
 * ticker's `Heard` (an alert's row need not be the ticker's, and a tally comes onto the ticker with an older number).
 * A world's first message is its past and asks for nothing: a load tells nothing again.
 */
export function callOfAlerts(alerts: readonly TickerRow[], world: number, told: Heard | null): { call: boolean; cue: Cue | null; told: Heard } {
  const last = alerts.reduce((m, r) => Math.max(m, r.i), -1);
  if (!told || told.world !== world) return { call: false, cue: null, told: { world, i: last } };
  let call = false;
  let cue: Cue | null = null;
  for (const r of alerts) {
    if (r.i <= told.i) continue;
    call = true;
    const c = cueOfAlert(r.kind);
    if (c && (cue === null || CUES.indexOf(c) < CUES.indexOf(cue))) cue = c;
  }
  return { call, cue, told: { world, i: Math.max(told.i, last) } };
}

/**
 * What an alert's own cue is not put before (R318): a strike's blast and the alarm, as they always sound, and the bell of
 * a nation's end. Beside an alert the bell is nearly always the end of the nation the alert is about, or of the played
 * nation itself (its own end was no alert before R323, and is one now with the bell its cue): of 25 such messages at a
 * day a second in two 1938 worlds, 23.
 */
export const OVER_ALERT: ReadonlySet<Cue> = new Set<Cue>([...NUCLEAR_CUES, 'death']);

/**
 * The cue of a message with an alert of the nation played (R318): the alert's own before another nation's news, so that
 * what follows the call is what the call is for; but of the alert's own and one of `OVER_ALERT` that is the message's,
 * the first of the cues: the bell after a peace or a capital of its own, its own war before the bell.
 */
export function cueOfNews(news: Cue | null, alert: Cue | null): Cue | null {
  if (alert === null || news === null) return alert ?? news;
  return OVER_ALERT.has(news) && CUES.indexOf(news) < CUES.indexOf(alert) ? news : alert;
}

/**
 * The call's pace (R318): the loud cues' own (`LOUD_BURST` with no wait, then one every `LOUD_EVERY` seconds) from a
 * bucket of its own, whatever the news's is at, and none while a call still rings. Read over eight years of two 1938
 * worlds, each of the twelve nations told the most as if played, a message a second: at a day a second every alert keeps
 * its call (one call in 5 s: 86 to 91 % of them), at four days a second 95 to 98 %, at Max 69 to 70 %, 14 a minute at
 * the most where a call for every message with an alert would be 24 to 28.
 */
export interface CallPace {
  left: number;
  at: number;
  lastAt: number;
}

/** No call yet. */
export function callPace(): CallPace {
  return { left: LOUD_BURST, at: -Infinity, lastAt: -Infinity };
}

/** Whether a call sounds at `now` (seconds) after `pace`, and the pace after it. */
export function paceCall(now: number, pace: CallPace): { sounds: boolean; pace: CallPace } {
  const left = Math.min(LOUD_BURST, pace.left + Math.max(0, now - pace.at) / LOUD_EVERY);
  if (now - pace.lastAt < CALL_SECONDS || left < 1 - 1e-9) return { sounds: false, pace: { ...pace, left, at: now } };
  return { sounds: true, pace: { left: left - 1, at: now, lastAt: now } };
}

/**
 * A cue's variation (R292a): the `n`th cue played is detuned by up to `DETUNE_CENTS` and its gain taken down by up to
 * `GAIN_SPREAD`, from a hash of `n`, so a cue heard twice is not the same twice. All its notes alike: its chord holds.
 * A cue's own range is `CUE_DETUNE` (the bells have none).
 */
export const DETUNE_CENTS = 30;
export const GAIN_SPREAD = 0.15;
export function variationOf(h: number): { pitch: number; gain: number } {
  const a = (h & 0xffff) / 65535;
  const b = (h >>> 16) / 65535;
  return { pitch: Math.pow(2, ((a * 2 - 1) * DETUNE_CENTS) / 1200), gain: 1 - b * GAIN_SPREAD };
}

/**
 * How far a play of each cue is detuned, in cents (R326). A bell has one pitch: the death's and the peace's are played
 * as written, their level alone varied. Their notes are pure tones, and the room's echo, a second and a half of noise,
 * answers a pure tone by its pitch to the hertz: over the 30 cents the peace's bell was 3.6 dB quieter to 2.4 louder
 * than written (1.5 dB by 5 cents), as loud above 300 Hz as the nuke at its top, and the death's 1.7 dB quieter there
 * at its foot; with no room and nothing after the notes both are level within 0.1 dB. The other cues, of noise, glides and rich waves, move 1.2 dB
 * or less.
 */
export const CUE_DETUNE: Readonly<Record<Cue, number>> = {
  nuke: DETUNE_CENTS, alarm: DETUNE_CENTS, war: DETUNE_CENTS, death: 0, capital: DETUNE_CENTS, return: DETUNE_CENTS, peace: 0, town: DETUNE_CENTS, air: DETUNE_CENTS,
};
/** The pitch of a play of `cue` whose variation's is `pitch`: that share of its own range. */
export function cuePitch(cue: Cue, pitch: number): number {
  return Math.pow(pitch, CUE_DETUNE[cue] / DETUNE_CENTS);
}

/**
 * The main volume's law (R316, ADR-1225 (6) and ADR-1226): what a main volume is as a gain, against the default's. The
 * volume stands after the compressor, which is driven as at the default at every volume, so the balance of the music, the
 * news and a close fight is the default's at every volume (before R316 the volume stood before the compressor: a close
 * fight was 14 dB over the war's music at the default and under 11 dB at 100 %).
 * `VOLUME_DB`: each volume the settings offer, in dB against the default. Above the default there are 2 dB of room: at more
 * a close fight is bent by the soft clip past R294's bar (2 % of its samples over the knee). Under the default the gain
 * is the volume's share of it (25 % is half, −6 dB), as it was for all the compressor did not hold.
 * `volumeGain`: straight in dB between two steps, and under the lowest straight to silence at 0.
 */
export const VOLUME_DEFAULT = 0.5;
export const VOLUME_DB: readonly (readonly [volume: number, dB: number])[] = [
  [0.25, -6.02],
  [0.5, 0],
  [0.75, 1],
  [1, 2],
];
export function volumeGain(volume: number): number {
  if (!(volume > 0)) return 0;
  const [low, lowDb] = VOLUME_DB[0]!;
  if (volume <= low) return (volume / low) * Math.pow(10, lowDb / 20);
  for (let i = 1; i < VOLUME_DB.length; i++) {
    const [v1, d1] = VOLUME_DB[i]!;
    if (volume <= v1) {
      const [v0, d0] = VOLUME_DB[i - 1]!;
      return Math.pow(10, (d0 + ((d1 - d0) * (volume - v0)) / (v1 - v0)) / 20);
    }
  }
  return Math.pow(10, VOLUME_DB[VOLUME_DB.length - 1]![1] / 20);
}

/**
 * The interface's sounds (ROADMAP R292b), on a channel of their own the settings can turn off: a press of a button, a
 * formation or nation selected, an order given, an order refused. Short and quiet under the news; the louder first:
 * of two within `UI_GAP` seconds the second is heard only when it is louder (a press that selects is the select).
 * The clock's own (R321a, ADR-1225 (10), the user's "Pause, speed, title sounds"): the game paused, the game going on,
 * and the speed changed, by key as by button.
 */
export const UI_SOUNDS = ['refused', 'order', 'pause', 'go', 'select', 'speed', 'click'] as const;
export type UiSound = (typeof UI_SOUNDS)[number];
export const UI_GAP = 0.08;

/**
 * - refused: two low buzzes falling a semitone, a filtered square;
 * - order: a radio's acknowledgement, two quick rising blips and a squelch of noise;
 * - select: a soft rising tick;
 * - click: a short tick of filtered noise and a high pip;
 * - pause: two soft notes falling a fourth (D5 to A4, the home and the fifth of the music's key), a clock set down; go:
 *   the same two rising. An octave under the order's blips and half as fast, with no squelch; an octave and a half
 *   over the refusal's buzzes and soft where they rasp;
 * - speed: one tick, at the pitch of the speed it is set to (`speedPitch`; A4 at the slowest): a steady note where the
 *   select glides up.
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
  pause: [
    { wave: 'triangle', hz: 587.33, at: 0, dur: 0.12, gain: 0.3, attack: 0.004 },
    { wave: 'triangle', hz: 440, at: 0.13, dur: 0.16, gain: 0.3, attack: 0.004 },
  ],
  go: [
    { wave: 'triangle', hz: 440, at: 0, dur: 0.12, gain: 0.3, attack: 0.004 },
    { wave: 'triangle', hz: 587.33, at: 0.13, dur: 0.16, gain: 0.3, attack: 0.004 },
  ],
  speed: [
    { wave: 'triangle', hz: 440, at: 0, dur: 0.09, gain: 0.3, attack: 0.002 },
    { wave: 'sine', hz: 880, at: 0, dur: 0.035, gain: 0.1, attack: 0.001 },
  ],
};

/**
 * The speed's tick is higher the faster (R321a): a level a step up the four notes the music's two keys share (D major
 * at peace, D minor at war: A, D, E and G), a whole tone at least and a fourth at most between two levels, so the nine
 * end two octaves up (semitones over the slowest; as many as `SPEED_LEVELS`).
 */
export const SPEED_STEPS: readonly number[] = [0, 5, 7, 10, 12, 17, 19, 22, 24];
export function speedPitch(level: number): number {
  const l = Math.min(SPEED_STEPS.length - 1, Math.max(0, Math.round(level)));
  return Math.pow(2, SPEED_STEPS[l]! / 12);
}

/** Whether interface sound `s` sounds at `now` (seconds) after `last` at `lastAt`. */
export function uiSounds(s: UiSound, now: number, last: UiSound | null, lastAt: number): boolean {
  return last === null || now - lastAt >= UI_GAP || UI_SOUNDS.indexOf(s) < UI_SOUNDS.indexOf(last);
}

/**
 * The sounds of God's acts as the map draws them (ROADMAP R436; the user: "Add the sounds"): heard at the frame the
 * picture does the thing, not at the event's row (whose cue is the news's, as before). On the news's channel, with the
 * settings' "Event sounds".
 * - snap: the Halve's fingers. A snap is the middle finger's pad struck on the heel of the hand: a crack a few
 *   milliseconds long, a short hollow pop about 1.2 kHz with the cupped hand's ring over it; and, the hand being of
 *   steel, a small clink of plate;
 * - step: a footfall of the giant pancake: a soft heavy thud and the squeak of a sneaker's sole;
 * - leap: its spring off the ground: a cartoon's rising whoop;
 * - flop: it lands flat: a wet slap of batter, a wide splat of noise falling to the bass, and the ground's thump;
 * - stomp (ROADMAP R437): its foot comes down on men or people: a heavier thud than a step's, and under it a crunch,
 *   a burst of grit and three small cracks one after the other;
 * - sink (R437): it sinks away into the ground: a long low slurp falling, the mud's hiss closing over it, and four
 *   bubbles rising, each a blip that glides up.
 */
export const ACT_SOUNDS = ['snap', 'flop', 'sink', 'stomp', 'leap', 'step', 'stamp'] as const;
export type ActSound = (typeof ACT_SOUNDS)[number];
export const ACT_NOTES: Readonly<Record<ActSound, readonly Note[]>> = {
  snap: [
    { wave: 'noise', hz: 3200, at: 0, dur: 0.012, gain: 1, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 1900, at: 0, dur: 0.045, gain: 0.9, filter: 'bandpass', q: 2.5, attack: 0.0008 },
    { wave: 'triangle', hz: 1250, to: 900, at: 0, dur: 0.05, gain: 0.55, attack: 0.0008 },
    { wave: 'sine', hz: 2500, to: 2100, at: 0, dur: 0.03, gain: 0.25, attack: 0.0008 },
    { wave: 'sine', hz: 4300, at: 0.004, dur: 0.11, gain: 0.12, attack: 0.001 },
    { wave: 'sine', hz: 6150, at: 0.004, dur: 0.06, gain: 0.06, attack: 0.001 },
  ],
  flop: [
    { wave: 'noise', hz: 2600, at: 0, dur: 0.03, gain: 0.9, filter: 'highpass', attack: 0.0008 },
    { wave: 'noise', hz: 1500, to: 140, at: 0, dur: 0.5, gain: 1, attack: 0.002 },
    { wave: 'noise', hz: 700, to: 300, at: 0.02, dur: 0.3, gain: 0.6, filter: 'bandpass', q: 0.8, attack: 0.01 },
    { wave: 'sine', hz: 120, to: 42, at: 0, dur: 0.6, gain: 0.9, attack: 0.003 },
    { wave: 'triangle', hz: 330, to: 170, at: 0, dur: 0.22, gain: 0.45, attack: 0.003 },
  ],
  leap: [
    { wave: 'sine', hz: 190, to: 620, at: 0, dur: 0.3, gain: 0.4, attack: 0.02 },
    { wave: 'triangle', hz: 380, to: 1240, at: 0, dur: 0.3, gain: 0.16, attack: 0.02 },
    { wave: 'noise', hz: 900, to: 2600, at: 0.02, dur: 0.26, gain: 0.14, filter: 'bandpass', q: 1.2, attack: 0.08 },
  ],
  stomp: [
    { wave: 'sine', hz: 130, to: 44, at: 0, dur: 0.34, gain: 0.85, attack: 0.003 },
    { wave: 'noise', hz: 800, to: 150, at: 0, dur: 0.2, gain: 0.7, attack: 0.002 },
    { wave: 'triangle', hz: 300, to: 190, at: 0, dur: 0.1, gain: 0.35, attack: 0.002 },
    { wave: 'noise', hz: 1700, to: 900, at: 0.01, dur: 0.16, gain: 0.5, filter: 'bandpass', q: 0.9, attack: 0.004 },
    { wave: 'noise', hz: 3000, at: 0.03, dur: 0.012, gain: 0.5, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 2600, at: 0.075, dur: 0.012, gain: 0.42, filter: 'highpass', attack: 0.0005 },
    { wave: 'noise', hz: 3400, at: 0.13, dur: 0.012, gain: 0.34, filter: 'highpass', attack: 0.0005 },
  ],
  sink: [
    { wave: 'sine', hz: 230, to: 55, at: 0, dur: 1.1, gain: 0.5, attack: 0.08, release: 0.5 },
    { wave: 'triangle', hz: 460, to: 110, at: 0, dur: 1.0, gain: 0.16, attack: 0.08, release: 0.5 },
    { wave: 'noise', hz: 1400, to: 220, at: 0.05, dur: 1.1, gain: 0.3, filter: 'bandpass', q: 1.4, attack: 0.2, release: 0.5 },
    { wave: 'sine', hz: 320, to: 620, at: 0.3, dur: 0.07, gain: 0.3, attack: 0.006 },
    { wave: 'sine', hz: 260, to: 540, at: 0.55, dur: 0.08, gain: 0.3, attack: 0.006 },
    { wave: 'sine', hz: 380, to: 760, at: 0.74, dur: 0.06, gain: 0.26, attack: 0.006 },
    { wave: 'sine', hz: 220, to: 480, at: 1.02, dur: 0.1, gain: 0.3, attack: 0.006 },
  ],
  step: [
    { wave: 'sine', hz: 150, to: 60, at: 0, dur: 0.16, gain: 0.6, attack: 0.003 },
    { wave: 'noise', hz: 600, to: 160, at: 0, dur: 0.1, gain: 0.45, attack: 0.002 },
    { wave: 'triangle', hz: 360, to: 260, at: 0, dur: 0.07, gain: 0.3, attack: 0.002 },
    { wave: 'sine', hz: 1500, to: 2100, at: 0.03, dur: 0.05, gain: 0.07, attack: 0.008 },
  ],
  // A rubber stamp brought down on a table (R460): the wood under it, the slap of the rubber, the pad's click after.
  stamp: [
    { wave: 'sine', hz: 112, to: 46, at: 0, dur: 0.2, gain: 0.8, attack: 0.002 },
    { wave: 'triangle', hz: 240, to: 130, at: 0, dur: 0.07, gain: 0.4, attack: 0.001 },
    { wave: 'noise', hz: 1000, to: 180, at: 0, dur: 0.11, gain: 0.7, attack: 0.001 },
    { wave: 'noise', hz: 1700, at: 0.004, dur: 0.03, gain: 0.35, filter: 'bandpass', q: 1.2, attack: 0.001 },
  ],
};
/** Each one's share of the room: the snap rings in it as in a hall, the flop carries, the steps are near. */
export const ACT_WET: Readonly<Record<ActSound, number>> = { snap: 0.45, flop: 0.4, sink: 0.3, stomp: 0.25, leap: 0.15, step: 0.12, stamp: 0.18 };
/** A footfall, a step or a stomp, is heard this long after the last at the soonest, seconds: at speed the pancake's legs go faster than feet sound. A stomp after a step is not held: it is the louder. */
export const STEP_GAP = 0.22;

/**
 * The battles in view (ROADMAP R292c): a shot of each weapon the view draws (`Weapon`, by its index) and the air war's
 * marks (a dogfight, bombs, flak), as the map shows them, heard as it shows them: panned by where on the screen,
 * louder as the camera comes down, a capped number at once. Under them a rumble whose loudness follows the fire.
 */
export const BATTLE_SOUNDS = ['smallArms', 'cannon', 'shell', 'naval', 'torpedo', 'dogfight', 'bombs', 'flak', 'volley', 'fieldGun', 'broadside', 'charge'] as const;
export type BattleSound = (typeof BATTLE_SOUNDS)[number];
/** Those of a time of black powder (ROADMAP R556), after 1938's: a sound's index is its plays' seed, so 1938's plays are what they were. */
export const POWDER_SOUNDS = ['volley', 'fieldGun', 'broadside', 'charge'] as const satisfies readonly BattleSound[];
export type PowderSound = (typeof POWDER_SOUNDS)[number];

/**
 * The sound of a shot of `weapon`, an index of `BATTLE_SOUNDS`: its own, or where guns fire black powder (`ScenarioInfo.powderSmoke`) its time's: a line's volley for small
 * arms, horse sallying where the shooter rides, a field gun for artillery or a gun laid by sight, a broadside for a ship. There were no torpedoes: whatever else is asked for is a volley.
 */
export function shotSound(weapon: number, powder: boolean, rides: boolean): number {
  if (!powder) return weapon;
  const s: PowderSound = weapon === Weapon.shell || weapon === Weapon.cannon ? 'fieldGun' : weapon === Weapon.naval ? 'broadside' : rides ? 'charge' : 'volley';
  return BATTLE_SOUNDS.indexOf(s);
}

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
  /** The guns of the time fire black powder (R556): the far front's are its time's too. */
  powder?: boolean;
}

/** A play's draw: slot `j`'s value, from `lo` to `hi`. */
type Draw = (j: number, lo: number, hi: number) => number;

/** When what a gun of black powder fired lands, seconds after the shot: as its tracer does on the map (`LOOKS` in render/fx/fire: a shell's flight, a ship's). */
export const OLD_FLIGHT = { fieldGun: 0.42, broadside: 0.56 } as const;

/**
 * The guns of 1805 and 1848 (ROADMAP R556): black powder pushes where smokeless powder cracks. None of these begins with the crack of 1938's guns, which rises in half a millisecond
 * (nothing here rises in under one); their weight lies lower than 1938's, and there are many of them at once:
 * - volley (a line of muskets): six to ten flat reports, thick at the word and thinning out, that run together into a roar; its weight between 250 and 1,500 Hz, where rifles have
 *   next to none; by the shape a whole line at once, by files down the line, two ranks, a company and its stragglers, skirmishers;
 * - fieldGun (a six- or twelve-pounder): a push of low noise, a long boom, and its roll back from the hills for over a second; at 0.42 s, when its tracer lands, the ball strikes and
 *   goes on in bounds, or a howitzer's shell bursts; no steel rings;
 * - broadside (a ship's side): up to seven guns one after the other down the deck, and at 0.56 s timber breaking and spray;
 * - charge (horse, sallying): hooves in threes, some of them close, harness, and a pistol or two.
 */
const POWDER_MAKERS: Readonly<Record<PowderSound, (shape: number, r: Draw) => Note[]>> = {
  volley: (shape, r) => {
    // When each musket goes, seconds: `n` over `over` seconds from `from`, thick at its start (`bend` over 1), each a little off its place.
    const at: number[] = [];
    const run = (from: number, n: number, over: number, bend: number, j: number): void => {
      for (let i = 0; i < n; i++) at.push(from + over * Math.pow(i / (n - 1), bend) + (i === 0 ? 0 : r(j + i, 0, 0.7) * (over / n)));
    };
    if (shape === 0) run(0, 10, r(10, 0.26, 0.34), 1.7, 20); // the line at the word
    else if (shape === 1) run(0, 10, r(10, 0.6, 0.72), 1, 20); // by files, down the line
    else if (shape === 2) {
      // Two ranks.
      run(0, 5, 0.13, 1.5, 20);
      run(r(10, 0.36, 0.46), 5, 0.15, 1.5, 30);
    } else if (shape === 3) {
      // A company, and its stragglers.
      run(0, 7, 0.17, 1.4, 20);
      at.push(r(40, 0.3, 0.36), r(41, 0.44, 0.54), r(42, 0.62, 0.72));
    } else run(0, 6, r(10, 0.5, 0.62), 1.1, 20); // skirmishers
    const last = Math.max(...at);
    // So many together are as loud as fewer, each louder.
    const level = Math.sqrt(10 / at.length);
    const notes: Note[] = at.map((t, i) => {
      const hz = r(50 + i, 640, 1100);
      return { wave: 'noise', hz, to: hz * 0.5, at: t, dur: r(70 + i, 0.06, 0.1), gain: level * r(90 + i, 0.3, 0.44), q: 6, attack: 0.002 } satisfies Note;
    });
    // A snap over the first and two more, softer than a rifle's.
    for (const i of [0, 3, 5]) notes.push({ wave: 'noise', hz: r(110 + i, 1900, 2600), at: at[i]!, dur: 0.02, gain: level * r(130 + i, 0.1, 0.15), filter: 'bandpass', q: 0.9, attack: 0.0015 });
    // The roar they run together into, and the push of the first.
    notes.push({ wave: 'noise', hz: r(11, 560, 680), to: 400, at: 0, dur: Math.min(1.2, last + r(12, 0.32, 0.4)), gain: shape === 4 ? 0.14 : 0.3, filter: 'bandpass', q: 0.9, attack: 0.02 });
    notes.push({ wave: 'sine', hz: r(13, 150, 175), to: 85, at: 0, dur: 0.12, gain: 0.14, attack: 0.003 });
    return notes;
  },
  fieldGun: (shape, r) => {
    const size = r(10, 0.9, 1.1);
    const lands = OLD_FLIGHT.fieldGun;
    const gun = (t: number, k: number, j: number): Note[] => [
      { wave: 'noise', hz: r(j, 820, 1000) * size, to: 85, at: t, dur: 0.46, gain: 0.72 * k, attack: 0.004 },
      { wave: 'sine', hz: 128 * size, to: 52 * size, at: t, dur: 0.13, gain: 0.4 * k, attack: 0.004 },
      { wave: 'sine', hz: 84 * size, to: 36 * size, at: t, dur: 0.95, gain: 0.62 * k, attack: 0.005 },
      // What a small speaker plays of its boom.
      { wave: 'sawtooth', hz: 104 * size, to: 50 * size, at: t, dur: 0.42, gain: 0.24 * k, lp: 330, attack: 0.005 },
    ];
    // Its roll back from the hills: three swells, each later, lower and softer.
    const roll: Note[] = [
      { wave: 'noise', hz: r(12, 300, 360), to: 110, at: r(13, 0.08, 0.14), dur: 0.5, gain: r(14, 1.1, 1.35), attack: 0.1 },
      { wave: 'noise', hz: r(15, 260, 310), to: 150, at: r(16, 0.36, 0.46), dur: 0.6, gain: r(17, 0.85, 1.05), attack: 0.16, release: 0.4 },
      { wave: 'noise', hz: r(18, 230, 270), to: 140, at: 0.68, dur: 0.51, gain: r(19, 0.8, 0.96), attack: 0.2, release: 0.25 },
    ];
    // The ball strikes the ground: a thud and the earth it throws.
    const strike = (t: number, k: number, j: number): Note[] => [
      { wave: 'sine', hz: r(j, 88, 104), to: 48, at: t, dur: 0.12, gain: 0.42 * k, attack: 0.002 },
      { wave: 'noise', hz: r(j + 1, 480, 640), to: 180, at: t, dur: 0.13, gain: 0.5 * k, attack: 0.002 },
    ];
    // A howitzer's shell bursts: a crump, duller than an artillery shell's of 1938.
    if (shape === 1) return [...gun(0, 1, 20), ...roll, { wave: 'sine', hz: 92, to: 40, at: lands, dur: 0.3, gain: 0.5, attack: 0.002 }, { wave: 'noise', hz: r(30, 1000, 1250), to: 130, at: lands, dur: 0.34, gain: 0.62, attack: 0.002 }];
    // Two guns of the battery, the second a moment after; together as loud as the one.
    if (shape === 2) return [...gun(0, 0.8, 20), ...gun(r(11, 0.11, 0.2), 0.6, 24), ...roll, ...strike(lands, 0.8, 30)];
    // Canister: the balls sweep the ground.
    if (shape === 3) return [...gun(0, 1, 20), ...roll, ...strike(lands, 0.5, 32), { wave: 'noise', hz: r(30, 1100, 1400), to: 700, at: lands + 0.02, dur: 0.26, gain: 0.3, filter: 'bandpass', q: 0.7, attack: 0.03 }];
    // A ball, that bounds on.
    return [...gun(0, 1, 20), ...roll, ...strike(lands, 1, 30), ...strike(lands + r(33, 0.13, 0.19), 0.6, 34)];
  },
  broadside: (shape, r) => {
    // When each gun of the side goes: down the deck, both decks in two waves, a ragged few, a chaser alone.
    const at: number[] = [];
    if (shape === 0) for (let i = 0; i < 7; i++) at.push(i * 0.085 + (i === 0 ? 0 : r(20 + i, -0.02, 0.02)));
    else if (shape === 1) for (let i = 0; i < 6; i++) at.push((i < 3 ? 0 : r(11, 0.3, 0.38)) + (i % 3) * 0.06 + (i === 0 ? 0 : r(20 + i, -0.012, 0.012)));
    else if (shape === 2) at.push(0, r(20, 0.1, 0.16), r(21, 0.24, 0.32), r(22, 0.44, 0.54));
    else at.push(0);
    const k = Math.sqrt(4 / (at.length + 1));
    const lands = OLD_FLIGHT.broadside;
    const notes: Note[] = [];
    at.forEach((t, i) => {
      notes.push({ wave: 'noise', hz: r(30 + i, 520, 680), to: 75, at: t, dur: 0.5, gain: k * r(40 + i, 0.62, 0.78), attack: 0.004 });
      // The body of every other gun: they run together under it.
      if (i % 2 === 0) notes.push({ wave: 'sine', hz: r(50 + i, 60, 72), to: 34, at: t, dur: 0.5, gain: k * r(60 + i, 0.62, 0.8), attack: 0.005 });
    });
    // The first gun's, for a speaker that plays nothing under 150 Hz.
    notes.push({ wave: 'sawtooth', hz: 92, to: 46, at: 0, dur: 0.4, gain: 0.2, lp: 320, attack: 0.005 });
    // Where they land: timber breaks twice, and water falls back.
    notes.push({ wave: 'noise', hz: r(12, 1100, 1500), to: 500, at: lands, dur: 0.09, gain: r(13, 0.26, 0.36), filter: 'bandpass', q: 1.4, attack: 0.001 });
    notes.push({ wave: 'noise', hz: r(14, 900, 1200), to: 420, at: lands + r(15, 0.07, 0.12), dur: 0.08, gain: r(16, 0.16, 0.24), filter: 'bandpass', q: 1.4, attack: 0.001 });
    notes.push({ wave: 'noise', hz: 1700, to: 2600, at: lands + 0.04, dur: 0.5, gain: 0.13, filter: 'highpass', attack: 0.06 });
    return notes;
  },
  charge: (shape, r) => {
    // Hooves in threes, a gallop's: at an easy one, faster, two troops a little apart, or going by and away.
    const beat = shape === 1 ? r(10, 0.3, 0.33) : r(10, 0.38, 0.44);
    const starts = shape === 2 ? [0, r(11, 0.2, 0.26), r(12, 0.56, 0.64)] : [0, beat, 2 * beat];
    const notes: Note[] = [];
    starts.forEach((s, b) => {
      const away = shape === 3 ? 1.1 - 0.22 * b : 1;
      for (const [k, d] of [0, 0.095, 0.18].entries()) {
        const j = 20 + b * 3 + k;
        notes.push({ wave: 'noise', hz: r(j, 190, 290), at: s + d + (k === 0 ? 0 : r(j + 20, 0, 0.014)), dur: 0.06, gain: away * (k === 2 ? 1 : 0.74) * r(j + 40, 1.08, 1.3), filter: 'bandpass', q: 1.1, attack: 0.003 });
      }
      // The clop a small speaker plays, with the last of the three.
      notes.push({ wave: 'noise', hz: r(80 + b, 560, 760), at: s + 0.18, dur: 0.04, gain: away * 0.5, filter: 'bandpass', q: 1.8, attack: 0.002 });
    });
    // Harness, and a pistol or two.
    notes.push({ wave: 'triangle', hz: r(90, 2900, 3800), at: r(91, 0.1, 0.3), dur: 0.05, gain: 0.02, attack: 0.002 });
    for (let i = 0; i < (shape === 3 ? 2 : 1); i++) {
      const hz = r(95 + i, 900, 1300);
      notes.push({ wave: 'noise', hz, to: hz * 0.5, at: i === 0 ? r(97, 0.3, 0.5) : r(98, 0.62, 0.8), dur: 0.09, gain: r(100 + i, 0.44, 0.56), filter: 'bandpass', q: 0.8, attack: 0.002 });
    }
    return notes;
  },
};

/** An old sound as written: its first shape with every draw at its middle. */
const written = (s: PowderSound): Note[] => POWDER_MAKERS[s](0, (_j, lo, hi) => (lo + hi) / 2);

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
    // The last 40 ms later, 35 ms shorter and three tenths louder since R324 (0.64 s, 0.55 s and 1 before): with the shot's
    // tones beginning as written its first 20 ms are louder, and the ring is read against them (0.90 s, 0.86
    // without). It ends at 1.195 s, within the 1.2 s of a play.
    { wave: 'noise', hz: 220, to: 70, at: 0.68, dur: 0.515, gain: 1.3, attack: 0.15 },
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
  volley: written('volley'),
  fieldGun: written('fieldGun'),
  broadside: written('broadside'),
  charge: written('charge'),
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
  volley: 0.3,
  fieldGun: 0.55,
  broadside: 0.5,
  charge: 0.12,
};

/**
 * No two shots alike (ROADMAP R315, ADR-1225's addendum). A play of a battle sound was its written notes a little
 * detuned and quieter, its noise cut from one place: one sound, play after play. A play now has notes of its own, by
 * the sound and the play's number among that sound's plays (`battlePlay`): one of the sound's few shapes (a rattle of
 * five or a machine gun's five, a stick of two bombs or of four), dealt as from a bag so that no two plays running have
 * one shape (`battleShape`); within the shape its own gaps, pitches and levels; and over the whole a pitch (wider for
 * the small ones, `BATTLE_DETUNE`), a level and a place in the noise. What stays: a shell lands when its tracer does.
 * What gives way to R296's bars, which are on a tank gun against rifles and are read on the plays as on the written
 * sounds (`soundRender`: sixteen of each, a play's level aside): a burst of rifles is shorter than the written one
 * (`RIFLES_SECONDS`). And to the close fight's room under the clip (R294): a tank gun's and a shell's notes are drawn
 * at most as loud as written, their low thumps a little under. The written sounds (`BATTLE_NOTES`) are no longer what
 * is played: the four guns' plays are made from them, the others anew to their pattern.
 */
export const BATTLE_DETUNE: Readonly<Record<BattleSound, number>> = { smallArms: 200, cannon: 30, shell: 30, naval: 30, torpedo: 30, dogfight: 150, bombs: 60, flak: 200, volley: 120, fieldGun: 30, broadside: 30, charge: 120 };
/** How many shapes each battle sound has (three or more: `battleShape`). */
export const BATTLE_SHAPES: Readonly<Record<BattleSound, number>> = { smallArms: 6, cannon: 4, shell: 4, naval: 4, torpedo: 4, dogfight: 4, bombs: 4, flak: 4, volley: 5, fieldGun: 4, broadside: 4, charge: 4 };

/** A play of a battle sound. */
export interface BattlePlay {
  notes: Note[];
  /** Which of the sound's shapes. */
  shape: number;
  pitch: number;
  gain: number;
  /** Where its noise notes are cut from the noise, as a share of the noise's length (0 to 1). */
  cut: number;
}

/** A 32-bit mix of two integers (no `Math.random`: the same play is the same sound). */
function mix(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Which of its shapes the `n`th play of `s` has: every `BATTLE_SHAPES[s]` plays are a bag, each shape once in an order
 * from the hash, and a bag whose first would be the last of the bag before has its first two the other way round. So
 * no two plays running have one shape, and none is waited for longer than two bags.
 */
export function battleShape(s: BattleSound, n: number): number {
  const k = BATTLE_SHAPES[s];
  const voice = BATTLE_SOUNDS.indexOf(s);
  const bag = (b: number): number[] => {
    const order = Array.from({ length: k }, (_, i) => i);
    for (let i = k - 1; i > 0; i--) {
      const j = mix(b, 0x5a9 + voice * 16 + i) % (i + 1);
      const t = order[i]!;
      order[i] = order[j]!;
      order[j] = t;
    }
    return order;
  };
  const b = Math.floor(n / k);
  const order = bag(b);
  // The bag before's last is where its own shuffle left it: its first two are all that may have changed places.
  if (b > 0 && order[0] === bag(b - 1)[k - 1]) {
    order[0] = order[1]!;
    order[1] = bag(b - 1)[k - 1]!;
  }
  return order[n % k]!;
}

/** To the last crack of a burst of rifles at most this long: its ring half a second under a tank gun's on every pair of plays read (R296: 16 of each in `soundRender`, 96 measured). */
export const RIFLES_SECONDS = 0.24;

/** A play's notes by its shape (0 is the nearest to the written sound: its notes moved a little; of rifles, its rattle one crack shorter). */
const BATTLE_MAKERS: Readonly<Record<BattleSound, (shape: number, r: Draw) => Note[]>> = {
  smallArms: (shape, r) => {
    // When each crack comes: to the last one `RIFLES_SECONDS` at most (the written burst's is 0.32 s).
    let at: number[];
    if (shape === 0) at = [0, 0.07, 0.13, 0.19, RIFLES_SECONDS].map((t, i) => (i === 0 || i === 4 ? t : t + r(10 + i, -0.006, 0.006)));
    else if (shape === 1) {
      // A machine gun's five, evenly.
      const g = r(10, 0.048, 0.06);
      at = [0, g, 2 * g, 3 * g, 4 * g];
    } else if (shape === 2) {
      // A ragged four.
      const a = r(10, 0.06, 0.08);
      const b = a + r(11, 0.06, 0.08);
      at = [0, a, b, b + r(12, 0.06, 0.08)];
    } else if (shape === 3) {
      // Three single shots.
      const a = r(10, 0.085, 0.12);
      at = [0, a, a + r(11, 0.085, 0.12)];
    } else if (shape === 4) {
      // Two pairs.
      const p = r(10, 0.045, 0.055);
      const w = r(11, 0.1, 0.13);
      at = [0, p, p + w, 2 * p + w];
    } else {
      // Three, a breath, and two.
      const g = r(10, 0.045, 0.05);
      const w = r(11, 0.08, 0.09);
      at = [0, g, 2 * g, 2 * g + w, 3 * g + w];
    }
    const notes: Note[] = [];
    at.forEach((t, i) => {
      // Each a snap, and most its pop (the first always: the burst's start).
      notes.push({ wave: 'noise', hz: r(20 + i, 3800, 4300), at: t, dur: 0.015, gain: i === 0 ? r(30, 0.38, 0.45) : r(30 + i, 0.32, 0.4), filter: 'highpass', attack: 0.0005 });
      if (i === 0 || r(40 + i, 0, 1) < 0.6) notes.push({ wave: 'noise', hz: r(50 + i, 2250, 2550), at: t, dur: i === 0 ? 0.035 : 0.03, gain: r(60 + i, 0.24, 0.3), filter: 'bandpass', q: 1.2, attack: 0.001 });
    });
    return notes;
  },
  cannon: (shape, r) => {
    const b = BATTLE_NOTES.cannon;
    // The roll across the field: its first two swells moved by the shape (the echo back early, late, or the two close
    // together); the last is held where it is, the end of the gun's ring (R296).
    const first = shape === 1 ? r(10, 0.04, 0.06) : shape === 2 ? r(10, 0.07, 0.1) : shape === 3 ? r(10, 0.09, 0.12) : r(10, 0.05, 0.07);
    const second = shape === 1 ? r(11, 0.26, 0.31) : shape === 2 ? r(11, 0.42, 0.46) : shape === 3 ? r(11, 0.29, 0.33) : r(11, 0.34, 0.38);
    // The plate it rings on, and the gun's size: its punch, its boom and the hit's thud a semitone either way.
    const ring = r(19, 1050, 1320);
    const size = r(26, 0.94, 1.06);
    const thud = r(27, 0.94, 1.06);
    return [
      b[0]!,
      { ...b[1]!, hz: r(12, 1450, 1750) },
      { ...b[2]!, hz: b[2]!.hz * size, to: b[2]!.to! * size },
      // Its boom, and the hit's thud below: the close fight's share over the clip's knee is theirs (R294), so drawn down.
      { ...b[3]!, hz: b[3]!.hz * size, to: b[3]!.to! * size, gain: b[3]!.gain * r(24, 0.84, 1) },
      { ...b[4]!, hz: r(13, 290, 350), at: first, gain: r(14, 1.75, 2) },
      { ...b[5]!, hz: r(15, 235, 285), at: second, gain: r(16, 1.2, 1.4) },
      { ...b[6]!, hz: r(17, 200, 240), gain: b[6]!.gain * r(18, 0.9, 1) },
      b[7]!,
      { ...b[8]!, hz: ring, to: ring * 0.89, dur: r(20, 0.07, 0.12), gain: r(21, 0.22, 0.3) },
      { ...b[9]!, gain: r(22, 0.5, 0.6) },
      { ...b[10]!, hz: r(23, 850, 1150) },
      { ...b[11]!, hz: b[11]!.hz * thud, to: b[11]!.to! * thud, gain: b[11]!.gain * r(25, 0.84, 1) },
    ];
  },
  shell: (shape, r) => {
    const b = BATTLE_NOTES.shell;
    // The gun's report from far off; nearer (shape 3) a fuller one and a softer burst.
    const boom: Note[] =
      shape === 3 ? [{ ...b[0]!, hz: r(10, 1000, 1100), dur: 0.34 }, { ...b[1]!, hz: r(11, 80, 86), to: 42, dur: 0.36 }] : [{ ...b[0]!, hz: r(10, 820, 980) }, { ...b[1]!, hz: r(11, 70, 80) }];
    // A duller, longer burst.
    if (shape === 1) return [...boom, { ...b[2]!, gain: r(12, 0.7, 0.85) }, { ...b[3]!, hz: r(13, 1300, 1500), dur: r(14, 0.5, 0.55), gain: r(15, 0.8, 0.9) }, { ...b[4]!, hz: 85, to: 32, dur: 0.45, gain: r(20, 0.78, 0.92) }];
    // A sharp one, and the earth falling after it.
    if (shape === 2) {
      const earth: Note = { wave: 'noise', hz: r(16, 1000, 1200), to: 500, at: b[2]!.at + r(17, 0.1, 0.14), dur: 0.28, gain: r(18, 0.16, 0.2), filter: 'bandpass', q: 0.8, attack: 0.07 };
      return [...boom, b[2]!, { ...b[3]!, hz: r(13, 2000, 2300), dur: r(14, 0.36, 0.4), gain: r(15, 0.8, 0.9) }, { ...b[4]!, hz: r(19, 95, 105), gain: r(20, 0.85, 1) }, earth];
    }
    const soft = shape === 3;
    return [...boom, { ...b[2]!, gain: soft ? r(12, 0.8, 0.9) : r(12, 0.9, 1) }, { ...b[3]!, hz: r(13, 1650, 1950), gain: soft ? r(14, 0.8, 0.9) : 1 }, { ...b[4]!, gain: soft ? r(20, 0.75, 0.88) : r(20, 0.85, 1) }];
  },
  naval: (shape, r) => {
    const b = BATTLE_NOTES.naval;
    if (shape === 1) {
      // A turret's two guns, the second a moment after the first; together as loud as the one.
      const d = r(10, 0.06, 0.1);
      return [b[0]!, { ...b[1]!, gain: 0.75 }, b[2]!, { ...b[0]!, at: d, gain: 0.5 }, { ...b[1]!, hz: r(11, 620, 680), at: d, dur: 0.5, gain: 0.55 }, { ...b[3]!, hz: r(12, 1350, 1650) }, { ...b[4]!, gain: r(13, 0.28, 0.35) }];
    }
    // A longer roll and little spray.
    if (shape === 2) return [b[0]!, { ...b[1]!, hz: r(10, 620, 700), dur: 0.6 }, { ...b[2]!, hz: 56, to: 32, dur: 0.55 }, { ...b[3]!, hz: r(12, 1350, 1650) }, { ...b[4]!, dur: 0.36, gain: r(13, 0.24, 0.3) }];
    // Short of the ship: a softer burst and a tall column.
    if (shape === 3) return [b[0]!, { ...b[1]!, hz: r(10, 680, 760) }, b[2]!, { ...b[3]!, gain: r(11, 0.55, 0.65) }, { ...b[4]!, to: r(12, 4200, 4600), dur: 0.58 }];
    return [b[0]!, { ...b[1]!, hz: r(10, 650, 750) }, { ...b[2]!, hz: r(11, 57, 63) }, { ...b[3]!, hz: r(12, 1350, 1650) }, { ...b[4]!, gain: r(13, 0.3, 0.35) }];
  },
  torpedo: (shape, r) => {
    const b = BATTLE_NOTES.torpedo;
    // Deeper and longer.
    if (shape === 1) return [{ ...b[0]!, hz: r(10, 68, 74), to: 36, dur: r(11, 0.65, 0.7) }, { ...b[1]!, at: r(12, 0.14, 0.18), dur: 0.55 }];
    // The hull after the hit.
    if (shape === 2) return [{ ...b[0]!, hz: r(10, 76, 84), gain: 0.7 }, { wave: 'sine', hz: r(11, 58, 66), to: 34, at: r(12, 0.2, 0.26), dur: 0.4, gain: 0.4, attack: 0.01 }, { ...b[1]!, gain: r(13, 0.28, 0.35) }];
    // A column of water.
    if (shape === 3) return [{ ...b[0]!, hz: r(10, 78, 88), dur: 0.5 }, { ...b[1]!, at: 0.08, to: r(11, 3900, 4300), dur: r(12, 0.7, 0.75) }];
    return [{ ...b[0]!, hz: r(10, 76, 84) }, { ...b[1]!, at: r(11, 0.09, 0.12), to: r(12, 3200, 3800) }];
  },
  dogfight: (shape, r) => {
    // The engine going by, its whine falling, or (shape 2) coming on; and its guns: three as written, a long burst
    // early, two short ones, or four late. More rounds are lighter ones: a burst is as loud as the written three.
    const hz = r(10, 160, 200);
    const engine: Note = { wave: 'sawtooth', hz, to: hz * (shape === 2 ? r(11, 1.15, 1.25) : r(11, 0.74, 0.82)), at: 0, dur: r(12, 0.8, 0.95), gain: r(13, 0.27, 0.33), lp: 900, attack: r(14, 0.22, 0.3) };
    const gap = r(15, 0.052, 0.068);
    const rounds = shape === 0 ? 3 : shape === 1 ? 5 : 4;
    const level = 0.6 * Math.sqrt(3 / rounds);
    const burst = (from: number, count: number, j: number): Note[] =>
      Array.from({ length: count }, (_, i) => ({ wave: 'noise', hz: r(20 + j + i, 2500, 3100), at: from + i * gap, dur: 0.03, gain: level * r(30 + j + i, 0.9, 1), filter: 'highpass', attack: 0.0005 }) satisfies Note);
    if (shape === 0) return [engine, ...burst(r(16, 0.26, 0.34), 3, 0)];
    if (shape === 1) return [engine, ...burst(r(16, 0.12, 0.2), 5, 0)];
    if (shape === 2) {
      const a = r(16, 0.15, 0.25);
      return [engine, ...burst(a, 2, 0), ...burst(a + r(17, 0.26, 0.36), 2, 2)];
    }
    return [engine, ...burst(r(16, 0.45, 0.55), 4, 0)];
  },
  bombs: (shape, r) => {
    // A stick of bombs: three as written, two, four close together, or three unevenly. Each a crump, the first with its
    // crack and some of the others with a softer one, the ground under them all; four are lighter ones.
    let at: number[];
    if (shape === 0) {
      const g = r(10, 0.19, 0.25);
      at = [0, g, g + r(11, 0.19, 0.25)];
    } else if (shape === 1) at = [0, r(10, 0.24, 0.34)];
    else if (shape === 2) {
      const g = r(10, 0.15, 0.2);
      at = [0, g, 2 * g + r(11, -0.02, 0.02), 3 * g + r(12, -0.02, 0.02)];
    } else {
      const a = r(10, 0.11, 0.15);
      at = [0, a, a + r(11, 0.28, 0.36)];
    }
    const level = Math.min(1, Math.sqrt(3 / at.length));
    const notes: Note[] = [{ wave: 'noise', hz: 2500, at: 0, dur: 0.03, gain: r(13, 0.65, 0.8), filter: 'highpass', attack: 0.0005 }];
    at.forEach((t, i) => {
      notes.push({ wave: 'noise', hz: r(20 + i, 820, 980), to: 90, at: t, dur: r(30 + i, 0.38, 0.45), gain: level * r(40 + i, 0.7, 0.88), attack: 0.001 });
      if (i > 0 && r(50 + i, 0, 1) < 0.5) notes.push({ wave: 'noise', hz: 2500, at: t, dur: 0.03, gain: r(60 + i, 0.3, 0.5), filter: 'highpass', attack: 0.0005 });
    });
    notes.push({ wave: 'sine', hz: r(14, 64, 76), to: 35, at: 0, dur: at[at.length - 1]! + 0.45, gain: 0.6, attack: 0.002 });
    return notes;
  },
  flak: (shape, r) => {
    // Bursts high up: two as written, one alone, three, or two close together.
    let at: number[];
    if (shape === 0) at = [0, r(10, 0.21, 0.3)];
    else if (shape === 1) at = [0];
    else if (shape === 2) {
      const g = r(10, 0.14, 0.2);
      at = [0, g, g + r(11, 0.16, 0.24)];
    } else at = [0, r(10, 0.09, 0.14)];
    const notes: Note[] = [];
    at.forEach((t, i) => {
      const body = r(20 + i, 1300, 1700);
      notes.push({ wave: 'noise', hz: r(30 + i, 2300, 2800), at: t, dur: 0.025, gain: r(40 + i, 0.65, 0.8), filter: 'highpass', attack: 0.0005 });
      notes.push({ wave: 'noise', hz: body, to: body * 0.32, at: t, dur: r(50 + i, 0.1, 0.13), gain: r(60 + i, 0.44, 0.55), attack: 0.001 });
    });
    return notes;
  },
  ...POWDER_MAKERS,
};

/** The `n`th play of battle sound `s` (of that sound's plays, from 0): the same sound for the same two, whoever asks. */
export function battlePlay(s: BattleSound, n: number): BattlePlay {
  const h = mix(n, 0xba7 + BATTLE_SOUNDS.indexOf(s));
  const u = (j: number): number => mix(h, j) / 4294967296;
  const shape = battleShape(s, n);
  return {
    notes: BATTLE_MAKERS[s](shape, (j, lo, hi) => lo + (hi - lo) * u(j)),
    shape,
    pitch: Math.pow(2, ((u(0) * 2 - 1) * BATTLE_DETUNE[s]) / 1200),
    gain: 1 - u(1) * GAIN_SPREAD,
    cut: u(2),
  };
}

/** Of a snapshot's voices this many at most; and over any second this many (R292c). */
export const BATTLE_VOICES_AT_ONCE = 8;
export const BATTLE_VOICES_A_SECOND = 24;
/** Fire is heard from this many m/px down; louder down to `BATTLE_CLOSE_M`. Above `RUMBLE_FAR_M` nothing (world zoom). */
export const BATTLE_FAR_M = 450;
export const BATTLE_CLOSE_M = 15;
export const RUMBLE_FAR_M = 2000;

/** How heavy a battle sound is: of more than the cap, the heaviest are heard (ships' guns before rifles). */
const WEIGHT: Readonly<Record<BattleSound, number>> = { naval: 7, bombs: 6, shell: 5, torpedo: 4, cannon: 3, flak: 2, dogfight: 1, smallArms: 0, broadside: 7, fieldGun: 5, charge: 1, volley: 0 };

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
 * most `BATTLE_VOICES_AT_ONCE`; the heaviest first, of one weight the earliest; a crackle of small arms at most two, and so a line's volley.
 */
export function pickVoices(voices: readonly BattleVoice[], room: number): BattleVoice[] {
  const n = Math.max(0, Math.min(room, BATTLE_VOICES_AT_ONCE));
  const sorted = [...voices].sort((a, b) => WEIGHT[BATTLE_SOUNDS[b.kind]!] - WEIGHT[BATTLE_SOUNDS[a.kind]!] || a.at - b.at);
  const out: BattleVoice[] = [];
  let small = 0;
  for (const v of sorted) {
    if (out.length >= n) break;
    if (WEIGHT[BATTLE_SOUNDS[v.kind]!] === 0 && ++small > 2) continue;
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

/** The far front of a time of black powder (ROADMAP R556): a gun's boom with a longer roll, a battery's by four, and musketry as one long tearing swell in place of rifles' pops. */
export const FAR_OLD_NOTES: Readonly<Record<FarSound, readonly Note[]>> = {
  gun: [
    { wave: 'noise', hz: 360, to: 250, at: 0, dur: 0.4, gain: 0.95, filter: 'bandpass', q: 1, attack: 0.035 },
    { wave: 'noise', hz: 560, to: 380, at: 0, dur: 0.16, gain: 0.34, filter: 'bandpass', q: 1, attack: 0.02 },
    { wave: 'sine', hz: 130, to: 70, at: 0, dur: 0.42, gain: 0.045, attack: 0.035 },
    { wave: 'noise', hz: 420, to: 280, at: 0.16, dur: 1.7, gain: 0.13, filter: 'bandpass', q: 0.7, attack: 0.4 },
  ],
  battery: [
    { wave: 'noise', hz: 350, to: 240, at: 0, dur: 0.34, gain: 0.76, filter: 'bandpass', q: 1, attack: 0.035 },
    { wave: 'noise', hz: 380, to: 260, at: 0.19, dur: 0.34, gain: 0.67, filter: 'bandpass', q: 1, attack: 0.035 },
    { wave: 'noise', hz: 330, to: 230, at: 0.35, dur: 0.34, gain: 0.72, filter: 'bandpass', q: 1, attack: 0.035 },
    { wave: 'noise', hz: 370, to: 250, at: 0.58, dur: 0.36, gain: 0.61, filter: 'bandpass', q: 1, attack: 0.035 },
    { wave: 'sine', hz: 125, to: 68, at: 0, dur: 0.6, gain: 0.04, attack: 0.04 },
    { wave: 'noise', hz: 420, to: 280, at: 0.5, dur: 1.6, gain: 0.12, filter: 'bandpass', q: 0.7, attack: 0.4 },
  ],
  crackle: [
    // Musketry: a swell that tears, and falls off in single shots.
    { wave: 'noise', hz: 900, to: 620, at: 0, dur: 0.95, gain: 0.34, filter: 'bandpass', q: 0.8, attack: 0.16 },
    { wave: 'noise', hz: 1150, to: 800, at: 0.05, dur: 0.5, gain: 0.16, filter: 'bandpass', q: 1, attack: 0.1 },
    { wave: 'noise', hz: 700, at: 0.12, dur: 0.06, gain: 0.34, filter: 'bandpass', q: 1, attack: 0.006 },
    { wave: 'noise', hz: 780, at: 0.31, dur: 0.06, gain: 0.3, filter: 'bandpass', q: 1, attack: 0.006 },
    { wave: 'noise', hz: 660, at: 0.74, dur: 0.06, gain: 0.3, filter: 'bandpass', q: 1, attack: 0.006 },
    { wave: 'noise', hz: 740, at: 0.98, dur: 0.06, gain: 0.24, filter: 'bandpass', q: 1, attack: 0.006 },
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
