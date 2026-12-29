/**
 * New-game options in the URL (PLAN 1.39b1): ?looping=0, ?aggr=random, ?traits=random, ?diplo=random, ?heroes=on,
 * ?gold=random|equal, ?ce=<mode>, ?nations=N (the random world, PLAN 2.16c). Absent = the
 * scenario's own setting. And the URLs that load a
 * game (PLAN 1.43b): ?continue=1 (the autosave), ?load=scenario (the staged scenario file).
 */
import type { GameOptions } from '../shared/gameOptions';
import { olderSize, scenarioIdOf } from '../shared/scenarios';

const CE = ['dynamic', 'progressive', 'static', 'locked', 'random'] as const;

export function optionsFromUrl(params: URLSearchParams): GameOptions {
  const o: GameOptions = {};
  if (params.get('looping') === '0') o.loopingMap = false;
  if (params.get('aggr') === 'random') o.aggression = 'random';
  if (params.get('traits') === 'random') o.traits = 'random';
  if (params.get('diplo') === 'random') o.diplomacy = 'random';
  if (params.get('heroes') === 'on') o.heroes = 'on';
  const gold = params.get('gold');
  if (gold === 'random' || gold === 'equal') o.gold = gold;
  const ce = params.get('ce') as (typeof CE)[number] | null;
  if (ce && CE.includes(ce)) o.ceMode = ce;
  // A whole number; the sim brings it into the range the random world allows.
  const nations = params.get('nations');
  if (nations !== null && /^\d{1,4}$/.test(nations)) o.nations = Number(nations);
  // The map's size (PLAN 7.1b6); the game checks it against the map's sizes.
  const size = params.get('size');
  if (size !== null && /^[A-Z]{1,3}$/.test(size)) o.size = size;
  // The historical track's second seed (ROADMAP R62d).
  const after = params.get('after');
  if (after !== null && /^\d{1,10}$/.test(after) && Number(after) <= 0xffffffff) o.after = Number(after);
  return o;
}

/**
 * The options a game started from a year of a replay takes for its start (ROADMAP R83b, R84l): played free, the URL's
 * options but the size and the nations (the start's own), with the game's second seed `after`; replayed, none. The
 * world itself is built with the replay's seed and `after` alone (`fixedSeed`): these go to the start as it leaves the
 * replay. Before R84l a later year's game took `after` alone, and the form's options never reached it.
 */
export function yearStartOptions(params: URLSearchParams, after: number | undefined): GameOptions {
  if (params.get('year') === null || params.get('mode') !== 'free') return {};
  const { size: _size, nations: _nations, after: _after, ...o } = optionsFromUrl(params);
  return after !== undefined ? { ...o, after } : o;
}

/** How a game opens from one of the title's starts (ROADMAP R278): running with the director on, or paused with a nation taken. */
export interface Opening {
  watch?: true;
  play?: string;
}

/** `start` (ROADMAP R68c): the historical replay from 1 January of a year, going on or free (`?year=&mode=`). */
export function newGameUrl(base: string, seed: number, o: GameOptions, start?: { year: number; free: boolean }, how: Opening = {}): string {
  // A new game starts paused, so the new world can be looked at first; one to be watched runs (R278).
  const q = new URLSearchParams({ scenario: base, seed: String(seed), paused: how.watch ? '0' : '1' });
  if (how.watch) q.set('watch', '1');
  if (how.play !== undefined) q.set('play', how.play);
  if (o.loopingMap === false) q.set('looping', '0');
  if (o.aggression === 'random') q.set('aggr', 'random');
  if (o.traits === 'random') q.set('traits', 'random');
  if (o.diplomacy === 'random') q.set('diplo', 'random');
  if (o.heroes === 'on') q.set('heroes', 'on');
  if (o.gold && o.gold !== 'scenario') q.set('gold', o.gold);
  if (o.ceMode) q.set('ce', o.ceMode);
  if (o.nations !== undefined) q.set('nations', String(o.nations));
  if (o.size !== undefined) q.set('size', o.size);
  if (o.after !== undefined && o.after !== 0) q.set('after', String(o.after));
  if (start) {
    q.set('year', String(start.year));
    q.set('mode', start.free ? 'free' : 'replay');
  }
  return `?${q.toString()}`;
}

/**
 * The URL that resumes an autosave (PLAN 1.43b): the URL of the game that wrote it, with
 * `continue=1`. A record from before 1.43b has no seed or options: the game then corrects its URL
 * from the loaded world (`withLooping`). One that does not say what map it is on was kept before its scenario's map was
 * another (ROADMAP R532): it opens on the one of then (`olderSize`).
 */
export function continueUrl(rec: KeptGame & { seed?: number }): string {
  const { size: _was, ...options } = rec.options ?? {};
  const size = sizeOf(rec);
  return `${newGameUrl(rec.scenario, rec.seed ?? 1938, size === undefined ? options : { ...options, size })}&continue=1`;
}

/** What an autosave says of its map. */
export interface KeptGame {
  scenario: string;
  options?: GameOptions;
  map?: string;
}

/** The size a kept game opens at, as `geometryOf` takes it; none: its scenario's own. */
export function sizeOf(rec: KeptGame): string | undefined {
  const id = scenarioIdOf(rec.scenario);
  return rec.map === undefined && id !== null ? olderSize(id, rec.options?.size) : rec.options?.size;
}

/** The URL of a game that starts from the scenario file staged for `base` (PLAN 1.43b). */
export function stagedScenarioUrl(base: string): string {
  return `?${new URLSearchParams({ scenario: base, paused: '1', load: 'scenario' }).toString()}`;
}

/** The title screen, saying that the staged scenario file (or the autosave, PLAN 7.149) could not be loaded. */
export function loadFailedUrl(what: 'scenario' | 'save' = 'scenario'): string {
  return `?failed=${what}`;
}

/**
 * The title screen, saying that the replay's start of 1 January `year` could not be loaded (ROADMAP R73, critic run 65
 * B1): its own notice, on the card that offers it, not the saved game's (`loadFailedUrl('save')`).
 */
export function startFailedUrl(year: string | null, mode: string | null = null): string {
  const q = new URLSearchParams({ failed: 'start' });
  if (year !== null && /^\d{1,4}$/.test(year)) q.set('year', year);
  // The mode it was asked in (R76e, critic run 66 R66-N5): the card opens on it.
  if (mode === 'replay' || mode === 'free') q.set('mode', mode);
  return `?${q.toString()}`;
}

/**
 * The URL `params` with the looping option made `looping`. A loaded world brings its own setting,
 * and the map view is built from the URL before the world is there.
 */
export function withLooping(params: URLSearchParams, looping: boolean): string {
  const q = new URLSearchParams(params);
  if (looping) q.delete('looping');
  else q.set('looping', '0');
  return `?${q.toString()}`;
}

/**
 * The URL that starts this game again from its start (the user's request of 12 December 2026, ADR-1263): its scenario,
 * seed and options, the replay's year and mode, or the staged scenario file it was loaded from; paused, with `play`
 * taken (a nation's tag, or its id where the scenario has no tags: the random world, the toy world). Never `continue`,
 * which would load the autosave of the game just ended.
 */
export function restartUrl(params: URLSearchParams, base: string, seed: number, o: GameOptions, play: string | null): string {
  if (params.get('load') === 'scenario') {
    const q = new URLSearchParams(stagedScenarioUrl(base).slice(1));
    if (play !== null) q.set('play', play);
    return `?${q.toString()}`;
  }
  const year = params.get('year');
  const mode = params.get('mode');
  const start = year !== null && /^\d{1,4}$/.test(year) && (mode === 'free' || mode === 'replay') ? { year: Number(year), free: mode === 'free' } : undefined;
  return newGameUrl(base, seed, o, start, play === null ? {} : { play });
}

/** The nation a `?play=` value takes (ADR-1263): its tag's, or a number's where no tag is it; 0 for none. */
export function playedOf(play: string | null, tags: readonly string[]): number {
  if (play === null) return 0;
  const at = tags.indexOf(play);
  if (at >= 0) return at + 1;
  return /^\d{1,5}$/.test(play) ? Number(play) : 0;
}
