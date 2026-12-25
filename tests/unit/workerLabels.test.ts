import { describe, expect, it, vi } from 'vitest';
import { EventKind } from '../../src/shared/events';
import type { FromWorker } from '../../src/shared/protocol';
import { foundedName, provinceLabel } from '../../src/shared/nationNames';
import { NATIONS_1938, SIZE_1938, TAGS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { SimServer } from '../../src/worker/server';
import { assets1938, earthAdmin1 } from '../helpers/earth';

// Review after PLAN 1.29: the worker's label cadence. Labels follow init, are not re-derived
// while control is unchanged, are re-derived after control changes (at most every 2 s of wall
// time) and after a load.

describe('worker derived messages (labels, nation stats)', () => {
  it('derive after init, throttle, follow control changes and loads', () => {
    const msgs: FromWorker[] = [];
    const server = new SimServer((m) => msgs.push(m));
    const labels = (): Extract<FromWorker, { type: 'labels' }>[] => msgs.filter((m): m is Extract<FromWorker, { type: 'labels' }> => m.type === 'labels');
    server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 1, assets: assets1938(SIZE_1938.w) } }, 0);
    expect(labels().length).toBe(1);
    const first = labels()[0]!;
    expect(first.names).toContain('nation.GER');
    expect(first.data.length / 10).toBeGreaterThan(60);

    server.handle({ type: 'hash', reqId: 2 }, 100);
    expect(labels().length).toBe(1); // nothing changed

    // A control change (God brush) inside the throttle window waits; after it, labels update.
    const GER = TAGS_1938.indexOf('GER') + 1;
    server.handle({ type: 'cmd', cmd: { kind: 'paintControl', nation: GER, x: 1150, y: 230, r: 3 } }, 200);
    server.handle({ type: 'step', reqId: 3, n: 1 }, 300);
    expect(labels().length).toBe(1);
    server.handle({ type: 'hash', reqId: 4 }, 2500);
    expect(labels().length).toBe(2);

    // A load replaces the controller layer: labels follow at once (after the interval).
    server.handle({ type: 'save', reqId: 5 }, 2600);
    const saved = msgs.findLast((m): m is Extract<FromWorker, { type: 'reply' }> => m.type === 'reply' && m.reqId === 5)!.bytes!;
    server.handle({ type: 'load', reqId: 6, bytes: saved }, 5000);
    expect(labels().length).toBe(3);
  }, 120_000);

  // ADR-1342 (`editorDrag1938` red twice beside the others at 8 workers): a derivation that takes longer than the
  // interval is not due again at the next message. The worker is free for as long again as it took, so the page's
  // ack is handled and the map's tiles go out; before, each command of a brush stroke derived the labels again.
  it('a derivation slower than its interval leaves the worker as long again before the next', () => {
    const msgs: FromWorker[] = [];
    const server = new SimServer((m) => msgs.push(m));
    const labels = (): number => msgs.filter((m) => m.type === 'labels').length;
    const GER = TAGS_1938.indexOf('GER') + 1;
    const paint = (x: number, at: number): void => server.handle({ type: 'cmd', cmd: { kind: 'paintControl', nation: GER, x, y: 230, r: 3 }, now: true }, at);
    // A clock on which every derivation takes 2.5 s: longer than the interval.
    let clock = 0;
    const spy = vi.spyOn(performance, 'now').mockImplementation(() => (clock += 2500));
    try {
      server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 1, assets: assets1938(SIZE_1938.w) } }, 0);
      expect(labels()).toBe(1);
      // The init's derivation began at 0 and took 2.5 s: a stroke's commands come in a row after it.
      for (let k = 0; k < 12; k++) paint(1150 + 4 * k, 3000 + k);
      // Past the interval since the last began, and yet none: the worker is owed its time.
      expect(labels()).toBe(1);
      // The tiles of every command went: one snapshot, the rest owed until its ack.
      const snaps = msgs.filter((m): m is Extract<FromWorker, { type: 'snapshot' }> => m.type === 'snapshot');
      const last = snaps.at(-1)!;
      server.handle({ type: 'ack', seq: last.snap.seq, buffers: last.snap.buffers }, 3100);
      expect(msgs.filter((m) => m.type === 'snapshot').length).toBe(snaps.length + 1);
      expect(labels()).toBe(1);
      // As long again after it ended (5 s from its start), the labels follow once.
      server.pump(4900, () => 4900);
      expect(labels()).toBe(1);
      server.pump(5100, () => 5100);
      expect(labels()).toBe(2);
    } finally {
      spy.mockRestore();
    }
  }, 120_000);

  // PLAN 1.31b: nation stats are throttled to 1 Hz. A step inside the window while paused must
  // still reach the UI: the server asks to be pumped until it is sent, without advancing ticks.
  it('nation stats follow init, and a throttled step while paused is flushed by pumping', () => {
    const msgs: FromWorker[] = [];
    const server = new SimServer((m) => msgs.push(m));
    const stats = (): Extract<FromWorker, { type: 'nationStats' }>[] => msgs.filter((m): m is Extract<FromWorker, { type: 'nationStats' }> => m.type === 'nationStats');
    server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 1, assets: assets1938(SIZE_1938.w) } }, 0);
    expect(stats().length).toBe(1);
    const GER = TAGS_1938.indexOf('GER') + 1;
    const ger = stats()[0]!.nations.find((n) => n.id === GER)!;
    expect(ger.cells).toBeGreaterThan(1000);
    expect(ger.alliance?.name).toBe('alliance.anti_comintern');
    expect(stats()[0]!.wars.length).toBeGreaterThan(0);
    // A new world's map caches are owed (R510), and made in a turn of their own: paused, nothing is owed after it.
    expect(server.running).toBe(true);
    server.pump(100, () => 100);
    expect(server.running).toBe(false);
    expect(stats().length).toBe(1);

    server.handle({ type: 'step', reqId: 2, n: 1 }, 300);
    expect(stats().length).toBe(1); // throttled
    expect(server.running).toBe(true); // wants a pump to flush
    expect(server.ticking).toBe(false);
    server.pump(600, () => 600);
    expect(stats().length).toBe(1);
    server.pump(1100, () => 1100);
    expect(stats().length).toBe(2);
    expect(stats()[1]!.tick).toBe(1); // flushed, not advanced
    expect(server.running).toBe(false);

    // PLAN 3.12c: the ticker's rows come with the stats, and a God war is in them at once, paused.
    const POL = TAGS_1938.indexOf('POL') + 1;
    expect(stats()[1]!.ticker.filter((r) => r.a === GER && r.b === POL)).toEqual([]);
    server.handle({ type: 'cmd', cmd: { kind: 'declareWar', attacker: GER, defender: POL }, now: true }, 1200);
    server.pump(1250, () => 1250);
    const told = stats().at(-1)!.ticker.filter((r) => r.a === GER && r.b === POL);
    expect(told.map((r) => [r.kind, r.an, r.bn])).toEqual([[EventKind.WarDeclared, 'nation.GER', 'nation.POL']]);
    expect(Number.isFinite(told[0]!.x) && Number.isFinite(told[0]!.y)).toBe(true);

    // PLAN 3.12d: the messages of one world have one number, and a load is another world: the
    // view tells a loaded game's past from news by it.
    expect(new Set(stats().map((m) => m.world)).size).toBe(1);
    const world = stats().at(-1)!.world;
    server.handle({ type: 'save', reqId: 3 }, 1300);
    const saved = msgs.findLast((m): m is Extract<FromWorker, { type: 'reply' }> => m.type === 'reply' && m.reqId === 3)!.bytes!;
    const sent = stats().length;
    server.handle({ type: 'load', reqId: 4, bytes: saved }, 5000);
    expect(stats().length).toBe(sent + 1);
    expect(stats().at(-1)!.world).toBe(world + 1);
    expect(stats().at(-1)!.ticker.map((r) => r.kind)).toEqual(stats().at(-2)!.ticker.map((r) => r.kind));

    // PLAN 3.12Rh2: a message's news is the kinds of every major event since the message
    // before, though the ticker holds the last five. A world's first message has none.
    expect(stats()[0]!.news).toEqual([]);
    expect(told.length === 1 && stats().find((m) => m.ticker.some((r) => r.i === told[0]!.i))!.news).toEqual([EventKind.WarDeclared]);
    expect(stats().at(-1)!.news).toEqual([]);
    const id = (tag: string): number => TAGS_1938.indexOf(tag) + 1;
    const pairs = [['BRA', 'ARG'], ['MEX', 'CUB'], ['SWE', 'NOR'], ['POR', 'IRE'], ['CHL', 'PRU'], ['TUR', 'IRN']].map(([a, b]) => [id(a!), id(b!)]);
    for (const [a, b] of pairs) expect(a! > 0 && b! > 0).toBe(true);
    server.handle({ type: 'cmd', cmd: { kind: 'forcePeace', war: stats().at(-1)!.wars[0]!.id } }, 5100);
    for (const [a, b] of pairs) server.handle({ type: 'cmd', cmd: { kind: 'declareWar', attacker: a!, defender: b! } }, 5100);
    const before = stats().length;
    server.handle({ type: 'step', reqId: 5, n: 1 }, 5200);
    expect(stats().length).toBe(before); // throttled: one message for the seven
    server.pump(6100, () => 6100);
    const last = stats().at(-1)!;
    expect(stats().length).toBe(before + 1);
    expect(last.ticker.map((r) => r.kind)).toEqual([0, 0, 0, 0, 0].map(() => EventKind.WarDeclared));
    expect(last.news).toEqual([EventKind.PeaceSigned, EventKind.WarDeclared]);
    // Told once: the next message has no news.
    server.handle({ type: 'step', reqId: 6, n: 1 }, 7200);
    server.pump(7300, () => 7300);
    expect(stats().length).toBe(before + 2);
    expect(stats().at(-1)!.news).toEqual([]);
  }, 120_000);

  // PLAN 3.12Rh3: the worker's name of a second nation founded at one province is its own
  // ("Free Damascus declared war on Free Damascus": two nations, one name).
  it('two nations founded at one province have two names in the statistics, the dead one too', () => {
    const msgs: FromWorker[] = [];
    const server = new SimServer((m) => msgs.push(m));
    const stats = (): Extract<FromWorker, { type: 'nationStats' }>[] => msgs.filter((m): m is Extract<FromWorker, { type: 'nationStats' }> => m.type === 'nationStats');
    server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 1, assets: assets1938(SIZE_1938.w) } }, 0);
    const before = new Set(stats()[0]!.nations.map((n) => n.id));
    // A province, as a twin game has it: that of the first city that is no capital.
    const world = new Sim({ scenario: '1938', seed: 1, assets: assets1938(SIZE_1938.w) }).world;
    const cc = world.cities.cols;
    let p = 0;
    world.cities.forEach((ci) => {
      if (p === 0 && cc.capitalOf[ci] === 0 && world.cells.owner[cc.cell[ci]!] !== 0) p = world.cells.province[cc.cell[ci]!]!;
    });
    expect(p).toBeGreaterThan(0);
    // It rises against its holder, and again against the nation it founded.
    server.handle({ type: 'cmd', cmd: { kind: 'spawnRevolt', province: p }, now: true }, 100);
    server.handle({ type: 'cmd', cmd: { kind: 'spawnRevolt', province: p }, now: true }, 200);
    server.pump(1300, () => 1300);
    // The first is left without land and dead: its name is its own still, and the second's too.
    const last = stats().at(-1)!;
    const first = `=${foundedName(0, p, earthAdmin1().meta.map(provinceLabel))}`;
    expect(last.dead.filter((n) => n.id > NATIONS_1938.length).map((n) => n.name)).toEqual([first]);
    expect(last.nations.filter((n) => !before.has(n.id)).map((n) => n.name)).toEqual([`${first} II`]);
  }, 120_000);
});
