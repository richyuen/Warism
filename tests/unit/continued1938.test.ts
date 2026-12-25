import { describe, expect, it } from 'vitest';
import type { FromWorker, SimInit, ToWorker } from '../../src/shared/protocol';
import { Terrain } from '../../src/shared/terrain';
import { xxhash32View } from '../../src/sim/core/hash';
import { decodeSections, encodeSections } from '../../src/sim/core/sections';
import { size1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { seaOf, type World } from '../../src/sim/world';
import { SimServer } from '../../src/worker/server';
import { at1938 } from '../helpers/checkpoint';
import { assets1938 } from '../helpers/earth';
import { outside } from '../helpers/outside';

// ROADMAP R511 (ADR-1407): a saved game is loaded into a world made of the map alone (`Sim`'s `start` false), where it was
// loaded over a new world before. It is the same game: its state, all that a world has outside its state, the days after.

const init = (options: SimInit['options'] = {}, scenario: SimInit['scenario'] = '1938', seed = 99): SimInit => ({ scenario, seed, assets: assets1938(size1938(options.size).w), options });
const played = (made: SimInit, hours: number, before?: (s: Sim) => void): Sim => {
  const s = new Sim(made);
  before?.(s);
  s.step(hours);
  return s;
};

/**
 * What a world notes of the changes made to it since it was made, or since its supply was worked out: of the new world
 * they were left beside the loaded one, whose supply is worked out whole (`supplyDirty`).
 */
const NOTES = ['supplyDirtyNations', 'supplyDirtyBlocs', 'supplyChanged', 'controlChanges', 'ownerChanges', 'flipLog', 'flipCells', 'flipsBy'] as const;
/** What a world has outside its state, but its notes; the fine land by its content (worlds made from one template share it). */
const beside = (w: World): Record<string, unknown> => {
  const all = outside(w);
  for (const k of NOTES) {
    expect(all, k).toHaveProperty(k);
    delete all[k];
  }
  return { ...all, landMask: [w.landMask!.w, w.landMask!.h, xxhash32View(w.landMask!.bits)] };
};

/** A nation's land, and hills, painted in the editor. */
const edited = (s: Sim): void => {
  const { w, terrain, owner } = s.world.cells;
  const at = terrain.findIndex((t, c) => c > terrain.length / 4 && t === Terrain.Plains && owner[c] !== 0);
  const paint = { kind: 'editPaint', tool: 'brush', x: (at % w) + 0.5, y: Math.floor(at / w) + 0.5, x2: 0, y2: 0, r: 3, mask: null } as const;
  s.command({ ...paint, layer: 'nation', value: 20 });
  s.command({ ...paint, layer: 'terrain', value: Terrain.Hills });
  s.applyNow();
  expect([owner[at], terrain[at]]).toEqual([20, Terrain.Hills]);
};

const DRAWN = init({ size: 'S', heroes: 'on', traits: 'random', aggression: 'random', diplomacy: 'random', gold: 'random', ceMode: 'random' });
const FLAT = init({ size: 'S', loopingMap: false });
const REPLAY = init({ after: 7 }, '1938h', 1938);
/** Each kind of kept game: what its page starts with, the game kept, and the hours it is played on (none: its map's caches are not made). */
const KINDS: [string, SimInit, () => Sim, number][] = [
  ['the first day', init(), () => new Sim(init()), 26],
  ['half a year in', init(), () => at1938(99, 4320), 6],
  ['the replay', REPLAY, () => played(REPLAY, 6), 6],
  ['the large map', init({ size: 'L' }), () => new Sim(init({ size: 'L' })), 0],
  ['the small map, the heroes on and all that a new game may draw drawn', DRAWN, () => played(DRAWN, 30), 26],
  ['a map that does not loop', FLAT, () => played(FLAT, 30), 26],
  ['a map edited', init({ size: 'S' }), () => played(init({ size: 'S' }), 30, edited), 26],
];

describe('a saved game loaded into the map alone (R511)', () => {
  it.each(KINDS)('%s: the game it was over a new world, and the one that never stopped', (_, made, play, hours) => {
    const was = play();
    const bytes = was.save();
    const over = new Sim(made);
    const into = new Sim(made, undefined, false);
    expect([over.blank, into.blank]).toEqual([false, true]);
    over.load(bytes, hours > 0);
    into.load(bytes, hours > 0);
    expect(into.blank).toBe(false);
    expect(into.hash()).toBe(was.hash());
    const [a, b] = [beside(into.world), beside(over.world)];
    expect(Object.keys(a)).toEqual(Object.keys(b));
    for (const k of Object.keys(b)) expect(a[k], k).toEqual(b[k]);
    const w = into.world;
    expect([w.supplyDirty, w.supplyDirtyNations.size, w.supplyChanged.size, w.controlChanges, w.flipLog.length]).toEqual([true, 0, 0, 0, 0]);
    for (const s of [was, over, into]) s.step(hours);
    expect(over.hash()).toBe(was.hash());
    expect(into.hash()).toBe(was.hash());
  }, 120_000);

  it('a save that lacks any one of its parts is taken or refused as it was, and one that lacks all it may has nothing of a start in their place', () => {
    const made = init({ size: 'S', heroes: 'on' });
    const sections = decodeSections(played(made, 48).save());
    // Into the one as the worker loads it, with nothing to put back.
    const said = (s: Sim, bytes: Uint8Array, putBack: boolean): string => {
      try {
        s.load(bytes, false, putBack);
      } catch (err) {
        return `refused: ${(err as Error).message}`;
      }
      return `taken: ${s.hash()}`;
    };
    const both = (): [Sim, Sim] => [new Sim(made), new Sim(made, undefined, false)];
    const may = new Set<string>();
    const [over, into] = both();
    for (const lacks of sections) {
      const bytes = encodeSections(sections.filter((s) => s !== lacks));
      const now = said(into, bytes, false);
      expect(now, lacks.name).toBe(said(over, bytes, true));
      expect(into.blank, lacks.name).toBe(now.startsWith('refused'));
      if (now.startsWith('taken')) may.add(lacks.name);
    }
    expect(may).toContain('nations.puppetAt');
    expect(may).not.toContain('cells.owner');
    const least = encodeSections(sections.filter((s) => !may.has(s.name)));
    const [a, b] = both().map((s, k) => said(s, least, k === 0));
    expect(a).toMatch(/^taken/);
    expect(b).toBe(a);
  }, 120_000);
});

describe('the worker\'s world held for a saved game (R511)', () => {
  const SMALL = init({ size: 'S' });
  /** A server, all it sent, and what it sent of one type. */
  const page = (): { server: SimServer; sent: FromWorker[]; of: <T extends FromWorker['type']>(type: T) => Extract<FromWorker, { type: T }>[]; say: (...msgs: ToWorker[]) => void } => {
    const sent: FromWorker[] = [];
    const server = new SimServer((m) => void sent.push(structuredClone(m)));
    return {
      server,
      sent,
      of: <T extends FromWorker['type']>(type: T) => sent.filter((m): m is Extract<FromWorker, { type: T }> => m.type === type),
      say: (...msgs) => msgs.forEach((m) => server.handle(m, 0)),
    };
  };
  const game = (): { bytes: Uint8Array; hash: number } => {
    const s = played(SMALL, 30);
    return { bytes: s.save(), hash: s.hash() };
  };
  /** What a page says while the game it kept is unpacked. */
  const EARLY: ToWorker[] = [
    { type: 'subscribe', sub: { bbox: [0, 0, 1024, 512], z: 1, tier: 0, wantsElements: false } },
    { type: 'speed', speed: 10 },
    { type: 'pause', paused: false },
    { type: 'nukePause', on: true },
    { type: 'seaPause', on: true },
  ];

  it('is the map alone until that game is there; a hash nobody asked for is not worked out', () => {
    const { server, sent, of, say } = page();
    const { bytes, hash } = game();
    say({ type: 'init', reqId: 1, init: SMALL, loads: true }, ...EARLY);
    server.pump(1000, () => 1000);
    expect(server.sim!.blank).toBe(true);
    expect(sent.map((m) => m.type)).toEqual(['reply']);
    say({ type: 'load', reqId: 2, bytes, hash: false }, { type: 'hash', reqId: 3 });
    expect(of('reply').map((m) => [m.reqId, m.status.tick, m.status.hash])).toEqual([[1, 0, NaN], [2, 30, NaN], [3, 30, hash]]);
  });

  // (The random world is made whole, its ports standing where its seed put the nations; nor is a copy taken of it.)
  it.each([['1938', SMALL], ['the random world', init({ size: 'S', nations: 12 }, 'random')]])('a save refused leaves it held: nothing shown, nothing kept; the next is taken, or the new world begins (%s)', (_, made) => {
    const was = played(made, 30);
    const [bytes, hash] = [was.save(), was.hash()];
    const bad = encodeSections(decodeSections(bytes).filter((s) => s.name !== 'cells.owner'));
    for (const next of ['load', 'begin'] as const) {
      const { server, sent, of, say } = page();
      say({ type: 'init', reqId: 1, init: made, loads: true });
      expect(server.sim!.blank).toBe(made.scenario === '1938');
      say({ type: 'load', reqId: 2, bytes: bad }, { type: 'save', reqId: 3 });
      server.pump(1000, () => 1000);
      expect(sent.map((m) => m.type), next).toEqual(['reply', 'error', 'error']);
      expect(of('error').map((m) => m.reqId)).toEqual([2, 3]);
      say(next === 'load' ? { type: 'load', reqId: 4, bytes } : { type: 'begin' }, { type: 'hash', reqId: 5 });
      expect(of('reply').at(-1)!.status).toEqual(next === 'load' ? { tick: 30, hash } : { tick: 0, hash: new Sim(made).hash() });
      expect(of('snapshot').map((m) => m.snap.tick)).toEqual([next === 'load' ? 30 : 0]);
    }
  });

  it('who reads it before that game is there reads the new world, and the game is loaded over it all the same', () => {
    const { bytes, hash } = game();
    const { server, of, say } = page();
    say({ type: 'init', reqId: 1, init: SMALL, loads: true }, { type: 'hash', reqId: 2 });
    expect(server.sim!.blank).toBe(false);
    expect(of('reply').at(-1)!.status).toEqual({ tick: 0, hash: new Sim(SMALL).hash() });
    // A command too: of the new world, and gone with it.
    say({ type: 'cmds', cmds: [{ kind: 'setPlayer', nation: 20 }], now: true });
    expect(server.sim!.world.settings.player).toBe(20);
    expect(of('snapshot')).toEqual([]);
    say({ type: 'load', reqId: 3, bytes });
    expect(of('reply').at(-1)!.status).toEqual({ tick: 30, hash });
    expect(server.sim!.world.settings.player).toBe(0);
  });

  it('the replay\'s own first year played free: the new world, off its track before it is seen', () => {
    const leaves: ToWorker = { type: 'cmd', cmd: { kind: 'leaveTrack' }, now: true };
    const [held, open] = [page(), page()];
    held.say({ type: 'init', reqId: 1, init: REPLAY, loads: true }, leaves);
    expect(held.of('snapshot')).toEqual([]);
    held.say({ type: 'begin' }, { type: 'hash', reqId: 2 });
    open.say({ type: 'init', reqId: 1, init: REPLAY }, leaves, { type: 'hash', reqId: 2 });
    expect(held.of('reply').at(-1)!.status).toEqual(open.of('reply').at(-1)!.status);
    expect(held.server.sim!.world.track?.ended).toBe(open.server.sim!.world.track?.ended);
  }, 60_000);

  it('all that its page has in the end is what it had of the game loaded over a new world; who has a port follows the sea\'s zones', () => {
    const { bytes } = game();
    const [held, over] = [page(), page()];
    held.say({ type: 'init', reqId: 1, init: SMALL, loads: true }, ...EARLY.slice(0, 1), { type: 'load', reqId: 2, bytes });
    over.say({ type: 'init', reqId: 1, init: SMALL }, ...EARLY.slice(0, 1), { type: 'load', reqId: 2, bytes });
    // The first figures of the one know no port yet; nor are the holders of the sea and the air there.
    expect(new Set(held.of('nationStats')[0]!.nations.map((n) => n.shipyard))).toEqual(new Set([null]));
    expect([held.of('seaControl').length, held.of('airControl').length]).toEqual([0, 0]);
    for (const p of [held, over]) p.server.pump(5000, () => 5000);
    // (The terrain goes a second time to who had the new world's names. A page has them of no world held.)
    const last = (p: typeof held): Record<string, unknown> => Object.fromEntries(p.sent.filter((m) => m.type !== 'terrainLayer').map((m) => [m.type, m]));
    const [a, b] = [last(held), last(over)];
    expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
    for (const type of ['nationStats', 'labels', 'seaControl', 'airControl', 'flags', 'provinceStats', 'fallout', 'ruins', 'pancake']) expect(a[type], type).toEqual(b[type]);
    expect(new Set(held.of('nationStats').at(-1)!.nations.map((n) => n.shipyard))).toEqual(new Set([true, false]));
  });

  it('who has a port is told of every world while it stands paused, whatever asked for its seas in between', () => {
    const { bytes } = game();
    // The page's own question after the first figures: which wars go over the sea, a fleet's card.
    const asked = page();
    asked.say({ type: 'init', reqId: 1, init: SMALL, loads: true }, { type: 'load', reqId: 2, bytes });
    seaOf(asked.server.sim!.world);
    // A new world of few nations at peace: its first figures say why, and read the ports for that.
    const few = page();
    few.say({ type: 'init', reqId: 1, init: init({ size: 'S', nations: 3 }, 'random') });
    expect(few.of('nationStats')[0]!.peace).toBeDefined();
    // Hours stepped before the caches were made.
    const stepped = page();
    stepped.say({ type: 'init', reqId: 1, init: SMALL, loads: true }, { type: 'load', reqId: 2, bytes }, { type: 'step', reqId: 3, n: 1 });
    for (const p of [asked, few, stepped]) {
      expect(p.of('nationStats')[0]!.nations.map((n) => n.shipyard)).toContain(null);
      for (let ms = 5000; p.server.running && ms < 5100; ms += 4) p.server.pump(ms, () => ms);
      expect(p.server.running).toBe(false);
      expect(p.of('nationStats').at(-1)!.nations.map((n) => n.shipyard)).not.toContain(null);
      // Who holds the seas too, where any zone is held (none is on a random world's first day).
      expect(p.of('seaControl').length > 0).toBe(p.server.sim!.world.seaControl !== null);
    }
    expect([asked, few, stepped].map((p) => p.server.sim!.world.seaControl !== null)).toEqual([true, false, true]);
  });
});
