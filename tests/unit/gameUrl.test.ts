import { describe, expect, it } from 'vitest';
import { continueUrl, newGameUrl, optionsFromUrl, playedOf, restartUrl, stagedScenarioUrl, withLooping, yearStartOptions } from '../../src/app/gameUrl';
import { checkScenarioFile } from '../../src/app/scenarioFiles';
import { encodeScenarioFile, SCENARIO_FORMAT } from '../../src/shared/scenarioFile';
import { geometryOf, mapSizes, SCENARIO_GEOMETRY } from '../../src/shared/scenarios';
import { Sim } from '../../src/sim/sim';

// PLAN 1.43b: the URLs that load a game from the title screen, and what the title screen can
// check of a scenario file before it leaves for the game.

const query = (url: string): Record<string, string> => Object.fromEntries(new URLSearchParams(url.slice(1)));

describe('game URLs (PLAN 1.39b1, 1.43b)', () => {
  it('a new game carries its scenario, seed and options, and starts paused', () => {
    const options = { loopingMap: false, aggression: 'random', traits: 'random', gold: 'equal', ceMode: 'static' } as const;
    const url = newGameUrl('1938', 4242, options);
    expect(query(url)).toEqual({ scenario: '1938', seed: '4242', paused: '1', looping: '0', aggr: 'random', traits: 'random', gold: 'equal', ce: 'static' });
    expect(optionsFromUrl(new URLSearchParams(url.slice(1)))).toEqual(options);
    expect(query(newGameUrl('1938', 7, {}))).toEqual({ scenario: '1938', seed: '7', paused: '1' });
  });

  // PLAN 7.184b1: the heroes, on in the URL; off is no parameter.
  it('the heroes option goes into the URL and back', () => {
    const url = newGameUrl('1938', 7, { heroes: 'on' });
    expect(query(url)).toEqual({ scenario: '1938', seed: '7', paused: '1', heroes: 'on' });
    expect(optionsFromUrl(new URLSearchParams(url.slice(1)))).toEqual({ heroes: 'on' });
    expect(query(newGameUrl('1938', 7, { heroes: 'off' }))).toEqual({ scenario: '1938', seed: '7', paused: '1' });
    expect(optionsFromUrl(new URLSearchParams({ scenario: '1938', heroes: 'yes' }))).toEqual({});
  });

  // PLAN 2.16c: the random world's number of nations.
  it('a random world carries its number of nations, in a new game and in Continue', () => {
    const url = newGameUrl('random', 7, { nations: 24 });
    expect(query(url)).toEqual({ scenario: 'random', seed: '7', paused: '1', nations: '24' });
    expect(optionsFromUrl(new URLSearchParams(url.slice(1)))).toEqual({ nations: 24 });
    expect(query(continueUrl({ scenario: 'random', seed: 7, options: { nations: 24, gold: 'equal' } }))).toEqual({ scenario: 'random', seed: '7', paused: '1', gold: 'equal', nations: '24', continue: '1' });
    // Not a whole number: no option, and the world has the number it has when none is asked for.
    for (const bad of ['', 'many', '12.5', '-3', '1e2', '99999999999']) expect(optionsFromUrl(new URLSearchParams({ scenario: 'random', nations: bad })), bad).toEqual({});
  });

  it('Continue is the URL of the game that wrote the autosave, with continue=1', () => {
    expect(query(continueUrl({ scenario: '1938', seed: 77, options: { loopingMap: false, ceMode: 'locked' } }))).toEqual({
      scenario: '1938',
      seed: '77',
      paused: '1',
      looping: '0',
      ce: 'locked',
      continue: '1',
    });
    // A record from before 1.43b has neither seed nor options.
    expect(query(continueUrl({ scenario: 'toy' }))).toEqual({ scenario: 'toy', seed: '1938', paused: '1', continue: '1' });
  });

  // ROADMAP R532: 1848's games were on the globe first, at L where they had no size of their own; what an autosave of then does not say is its map.
  it('a game kept before its scenario had a map of its own goes on on the map of then', () => {
    const size = (rec: Parameters<typeof continueUrl>[0]): string | undefined => query(continueUrl(rec))['size'];
    expect(size({ scenario: '1848', seed: 7 })).toBe('GL');
    expect(size({ scenario: '1848', seed: 7, options: { size: 'S' } })).toBe('GS');
    expect(size({ scenario: '1848', seed: 7, map: 'earth', options: { size: 'GM' } })).toBe('GM');
    expect(size({ scenario: '1848', seed: 7, map: 'europe' })).toBeUndefined();
    expect(size({ scenario: '1848', seed: 7, map: 'europe', options: { size: 'S' } })).toBe('S');
    // No other scenario's games moved.
    expect([size({ scenario: '1938' }), size({ scenario: '1938', options: { size: 'S' } }), size({ scenario: '1938', map: 'earth' })]).toEqual([undefined, 'S', undefined]);
    expect(optionsFromUrl(new URLSearchParams('size=GL')).size).toBe('GL');
  });

  it('a staged scenario file starts its base scenario, paused', () => {
    expect(query(stagedScenarioUrl('1938'))).toEqual({ scenario: '1938', paused: '1', load: 'scenario' });
  });

  it('withLooping sets only the looping option and leaves its input alone', () => {
    const params = new URLSearchParams('scenario=1938&seed=77&paused=1&continue=1');
    expect(query(withLooping(params, false))).toEqual({ scenario: '1938', seed: '77', paused: '1', continue: '1', looping: '0' });
    expect(params.has('looping')).toBe(false);
    const off = new URLSearchParams('scenario=1938&looping=0&load=scenario');
    expect(query(withLooping(off, true))).toEqual({ scenario: '1938', load: 'scenario' });
    expect(query(withLooping(off, false))).toEqual({ scenario: '1938', looping: '0', load: 'scenario' });
  });
});

describe('a scenario file on the title screen (PLAN 1.43b)', () => {
  const { w, h } = SCENARIO_GEOMETRY['1938'];
  // A world's state: since PLAN 7.168 the title checks its sections too (the game checks its hash).
  const state = new Sim({ scenario: 'toy', seed: 7 }).save();
  const file = (over: Partial<{ format: number; base: string; w: number; h: number }>): Promise<Uint8Array> =>
    encodeScenarioFile({ format: SCENARIO_FORMAT, name: 'Test', base: '1938', w, h, tick: 0, hash: 0, ...over }, state);

  it('accepts a file of a scenario this version has, at its map size', async () => {
    const ok = await checkScenarioFile(await file({}));
    expect(ok.scenario).toBe('1938');
    expect(ok.header).toMatchObject({ name: 'Test', base: '1938', w, h });
    expect(ok.size).toBe('M');
  });

  it('accepts one of 1848 at each size of its map, and of the map it was on before (R532)', async () => {
    for (const id of mapSizes('1848')) {
      const { w, h } = geometryOf('1848', id);
      expect((await checkScenarioFile(await file({ base: '1848', w, h }))).size, `${w}×${h}`).toBe(id);
    }
  });

  it('refuses a file whose state is not a world this version loads (PLAN 7.168)', async () => {
    const bad = await encodeScenarioFile({ format: SCENARIO_FORMAT, name: 'Test', base: '1938', w, h, tick: 0, hash: 0 }, new Uint8Array([1, 2, 3]));
    await expect(checkScenarioFile(bad)).rejects.toThrow('older version of Warism');
  });

  it('accepts a file at another size of its map, and says which (PLAN 7.1b8)', async () => {
    expect((await checkScenarioFile(await file({ w: 1024, h: 512 }))).size).toBe('S');
    expect((await checkScenarioFile(await file({ w: 4096, h: 2048 }))).size).toBe('L');
  });

  it('refuses what cannot be started, with a readable reason', async () => {
    await expect(checkScenarioFile(new TextEncoder().encode('hello'))).rejects.toThrow('not a Warism scenario file');
    await expect(checkScenarioFile(await file({ format: 99 }))).rejects.toThrow('format 99');
    await expect(checkScenarioFile(await file({ base: 'atlantis' }))).rejects.toThrow('scenario for atlantis, which this version does not have');
    await expect(checkScenarioFile(await file({ w: 1000, h: 500 }))).rejects.toThrow('scenario for 1938 1000×500; here 1938 is 1024×512, 2048×1024, 4096×2048');
    // A name on Object.prototype is not a scenario.
    await expect(checkScenarioFile(await file({ base: 'constructor' }))).rejects.toThrow('does not have');
  });
});

// ROADMAP R84l: a later year played free takes the form's options to its start (heroes, aggression and the rest), its
// second seed with them; its size and nations are the start's; a replayed year, or no year, none. Before, the game
// kept `after` alone for a scenario with a seed of its own, and the heroes asked for never came.
describe('the options of a start from a year (ROADMAP R84l)', () => {
  it('free: the URL as the form wrote it, but the size; replayed or without a year: none', () => {
    const url = newGameUrl('1938h', 1938, { heroes: 'on', aggression: 'random', loopingMap: false, size: 'L', after: 4242 }, { year: 1960, free: true });
    expect(yearStartOptions(new URLSearchParams(url.slice(1)), 4242)).toEqual({ heroes: 'on', aggression: 'random', loopingMap: false, after: 4242 });
    const replayed = newGameUrl('1938h', 1938, { heroes: 'on', after: 4242 }, { year: 1960, free: false });
    expect(yearStartOptions(new URLSearchParams(replayed.slice(1)), 4242)).toEqual({});
    expect(yearStartOptions(new URLSearchParams('scenario=1938h&heroes=on'), 4242)).toEqual({});
  });
});

// ADR-1263 (the user's request of 12 December 2026): the played nation's end screen's Restart starts the game again from
// its start, as the nation that ended, paused; never the autosave.
describe('the URL of a restart (ADR-1263)', () => {
  const p = (url: string): URLSearchParams => new URLSearchParams(url.slice(1));
  it('a new game: its scenario, seed and options, the nation taken, paused; not continue or watch', () => {
    const was = p(`${continueUrl({ scenario: '1938', seed: 4242, options: { heroes: 'on', aggression: 'random' } })}&watch=1&play=GER`);
    const url = restartUrl(was, '1938', 4242, optionsFromUrl(was), 'HUN');
    expect(query(url)).toEqual({ scenario: '1938', seed: '4242', paused: '1', play: 'HUN', heroes: 'on', aggr: 'random' });
    expect(query(restartUrl(was, '1938', 4242, {}, null))).toEqual({ scenario: '1938', seed: '4242', paused: '1' });
  });
  it("a start from a replay's year keeps its year and mode; a scenario file is loaded again", () => {
    const year = p(newGameUrl('1938h', 1938, { heroes: 'on', after: 7 }, { year: 1960, free: true }));
    expect(query(restartUrl(year, '1938h', 1938, { heroes: 'on', after: 7 }, 'POL'))).toEqual({ scenario: '1938h', seed: '1938', paused: '1', play: 'POL', heroes: 'on', after: '7', year: '1960', mode: 'free' });
    expect(query(restartUrl(p(stagedScenarioUrl('random')), 'random', 99, { nations: 40 }, '12'))).toEqual({ scenario: 'random', paused: '1', load: 'scenario', play: '12' });
  });
  it('play: a tag, or an id where no tag is it', () => {
    expect(playedOf('HUN', ['GER', 'HUN'])).toBe(2);
    expect(playedOf('12', [])).toBe(12);
    expect(playedOf('XYZ', ['GER'])).toBe(0);
    expect(playedOf(null, ['GER'])).toBe(0);
  });
});
