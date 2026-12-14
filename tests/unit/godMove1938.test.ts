import { describe, expect, it } from 'vitest';
import { Refusal, type Command } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { landingOfDivision } from '../../src/sim/systems/landings';
import { foreignTo } from '../../src/sim/systems/movement';
import { applyPendingCommands } from '../../src/sim/tick';
import { navOf, type World } from '../../src/sim/world';
import { Breaks } from '../helpers/diploInvariants';
import { assets1938 } from '../helpers/earth';
import { GRID_SETUPS } from '../helpers/landingGrid';
import { landingBreaks, shuffled } from '../helpers/landingInvariants';
import { nationId, runEvents } from '../helpers/sim1938';
import { hourChecks } from '../helpers/worldInvariants';

// ROADMAP R289 (ADR-1216): God Mode's Set down. The land formations named stand at the place clicked that hour,
// whatever lies between: no port, no transports, no landing's coast. Japan played, at war with China; its four
// divisions on Honshu. What stays refused: the sea (`AtSea`), a fleet (`NotOfLand`), the ground of a nation
// foreign to them (`ForeignLand`: one idle there is sent home at the next day's start).

const { w: W, h: H } = SIZE_1938;
const JAP = nationId('JAP');
const CHI = nationId('CHI');
const USA = nationId('USA');
const place = (lon: number, lat: number): [number, number] => cellOf(lon, lat, W, H) as [number, number];
const TOKYO = place(139.69, 35.69);
const CHONGQING = place(106.55, 29.56);
const SEOUL = place(126.98, 37.57);
const PUSAN = place(129.07, 35.18);
const KANSAS = place(-98.0, 38.5);
const PACIFIC = place(-150.0, 30.0);
const cell = (p: readonly [number, number]): number => Math.floor(p[1]) * W + Math.floor(p[0]);

interface Case {
  s: Sim;
  w: World;
  pool: number[];
  fleet: number;
}

function japan(seed: number): Case {
  const s = new Sim({ scenario: '1938', seed, assets: assets1938(W) });
  const w = s.world;
  s.command({ kind: 'setPlayer', nation: JAP });
  // The AI's assist off: with it on, a division set down is the AI's to march that hour, as one whose order is done.
  s.command({ kind: 'setPlayerAi', layers: 0 });
  runEvents(s, 1);
  if (!w.wars.atWar(JAP, CHI)) s.command({ kind: 'declareWar', attacker: JAP, defender: CHI });
  runEvents(s, 1);
  const c = w.formations.cols;
  const comp = navOf(w).grid.component;
  const honshu = comp[cell(TOKYO)];
  const all: [number, number][] = [];
  let fleet = 0;
  w.formations.forEach((id) => {
    if (c.nation[id] !== JAP) return;
    if (w.isFleet(id)) fleet ||= id;
    if (w.offLand(id) || comp[Math.floor(c.y[id]!) * W + Math.floor(c.x[id]!)] !== honshu) return;
    all.push([id, (c.x[id]! - TOKYO[0]) ** 2 + (c.y[id]! - TOKYO[1]) ** 2]);
  });
  return { s, w, pool: all.sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, 4).map((d) => d[0]), fleet };
}

/** Sends `cmd`, steps an hour: the command's refusals, how many were carried out, and who came ashore. */
function send(s: Sim, cmd: Command): { applied: number; refused: number[]; landed: number[] } {
  s.command(cmd);
  const ev = runEvents(s, 1);
  return {
    applied: ev.filter((e) => e[1] === EventKind.CommandApplied).length,
    refused: ev.filter((e) => e[1] === EventKind.CommandRefused).map((e) => e[3]!),
    landed: ev.filter((e) => e[1] === EventKind.FormationLanded).map((e) => e[2]!),
  };
}

const at = (w: World, id: number): number => Math.floor(w.formations.cols.y[id]!) * W + Math.floor(w.formations.cols.x[id]!);

describe("God Mode's Set down puts land formations anywhere on land at once (ROADMAP R289)", () => {
  for (const seed of [3517, 99]) {
    it(`seed ${seed}: one, two and three of Honshu's set down in China, on Japan's own land over the sea, and back`, () => {
      const { s, w, pool } = japan(seed);
      expect(pool.length, 'four of Honshu').toBe(4);
      const c = w.formations.cols;
      // How many: three at once on an enemy's ground, far from any coast.
      expect(w.wars.atWar(JAP, w.cells.controller[cell(CHONGQING)]!), "Chongqing is an enemy's").toBe(true);
      const three = pool.slice(0, 3);
      const r = send(s, { kind: 'godMove', ids: [...three].sort((a, b) => a - b), ...xy(CHONGQING) });
      expect(r.refused, 'not refused').toEqual([]);
      expect(r.applied).toBe(1);
      expect(r.landed.sort((a, b) => a - b), 'each came ashore').toEqual([...three].sort((a, b) => a - b));
      for (const id of three) expect(at(w, id), `${id} stands in the cell clicked`).toBe(cell(CHONGQING));
      expect(w.cells.controller[cell(CHONGQING)], 'the cell under them is theirs, a beachhead').toBe(JAP);

      // One on a march of the player's: off the march, the order over, on Japan's own land across the sea (Korea).
      const one = pool[3]!;
      s.command({ kind: 'moveFormation', id: one, x: TOKYO[0] + 6, y: TOKYO[1] - 3, nation: JAP });
      runEvents(s, 3);
      expect(c.moving[one], 'marching').toBe(1);
      expect(w.playerOrders.has(one), "the player's order").toBe(true);
      const held = w.cells.controller[cell(SEOUL)]!;
      expect(foreignTo(w, JAP, held), 'Seoul is not foreign to Japan').toBe(false);
      expect(send(s, { kind: 'godMove', ids: [one], ...xy(SEOUL) }).refused).toEqual([]);
      expect(at(w, one)).toBe(cell(SEOUL));
      expect([c.moving[one], c.home[one], w.playerOrders.has(one), w.paths.has(one)], 'off its march, its order over').toEqual([0, 0, false, false]);
      expect(w.cells.controller[cell(SEOUL)], 'its holder unchanged').toBe(held);

      // Two, one of them on the retreat, one from the enemy's ground: both stand at Pusan, the retreat over.
      const two = [one, three.find((id) => w.formations.has(id))!].sort((a, b) => a - b);
      c.retreat[one] = 5;
      expect(send(s, { kind: 'godMove', ids: two, ...xy(PUSAN) }).refused).toEqual([]);
      for (const id of two) expect([at(w, id), c.retreat[id]], `${id}`).toEqual([cell(PUSAN), 0]);

      // A day on, past the day's start: none was sent home, none is back on Honshu.
      runEvents(s, 26);
      const comp = navOf(w).grid.component;
      for (const id of two) expect(comp[at(w, id)], `${id} still on the mainland`).toBe(comp[cell(SEOUL)]);

      // And back over the sea, from an enemy's ground in a fight or out of it.
      const back = three.filter((id) => w.formations.has(id));
      expect(back.length, 'some of the three live').toBeGreaterThan(0);
      expect(send(s, { kind: 'godMove', ids: back, ...xy(TOKYO) }).refused).toEqual([]);
      for (const id of back) expect([at(w, id), c.engaged[id]], `${id} at Tokyo, out of its fight`).toEqual([cell(TOKYO), 0]);
    }, 300_000);
  }

  it('refused with its reason, nothing moved: the sea, a neutral\'s land, a fleet, no such formation, a list not in range', () => {
    const { s, w, pool, fleet } = japan(3517);
    const c = w.formations.cols;
    const where = (): number[] => [...pool, fleet].flatMap((id) => [c.x[id]!, c.y[id]!]);
    const was = where();
    expect(fleet, 'a fleet of Japan').toBeGreaterThan(0);
    expect(foreignTo(w, JAP, w.cells.controller[cell(KANSAS)]!), 'the United States are foreign to Japan').toBe(true);
    expect(w.cells.controller[cell(KANSAS)]).toBe(USA);
    expect(send(s, { kind: 'godMove', ids: [pool[0]!, pool[1]!], ...xy(KANSAS) }).refused, "a neutral's land").toEqual([Refusal.ForeignLand]);
    expect(send(s, { kind: 'godMove', ids: [pool[0]!], ...xy(PACIFIC) }).refused, 'the sea').toEqual([Refusal.AtSea]);
    expect(send(s, { kind: 'godMove', ids: [fleet], ...xy(SEOUL) }).refused, 'a fleet').toEqual([Refusal.NotOfLand]);
    expect(send(s, { kind: 'godMove', ids: [999_999], ...xy(SEOUL) }).refused, 'no such formation').toEqual([Refusal.NoSuch]);
    expect(send(s, { kind: 'godMove', ids: [], ...xy(SEOUL) }).refused, 'none named').toEqual([Refusal.OutOfRange]);
    expect(send(s, { kind: 'godMove', ids: [pool[0]!, pool[0]!], ...xy(SEOUL) }).refused, 'one named twice').toEqual([Refusal.OutOfRange]);
    expect(send(s, { kind: 'godMove', ids: [pool[0]!, 1.5], ...xy(SEOUL) }).refused, 'an id not whole').toEqual([Refusal.OutOfRange]);
    expect(where(), 'none moved (those on no march)').toEqual(was);
    // A fleet among divisions stays; they go.
    const fx = [c.x[fleet]!, c.y[fleet]!];
    const r = send(s, { kind: 'godMove', ids: [fleet, pool[0]!].sort((a, b) => a - b), ...xy(SEOUL) });
    expect(r.refused).toEqual([]);
    expect(r.landed).toEqual([pool[0]!]);
    expect(at(w, pool[0]!)).toBe(cell(SEOUL));
    expect(w.isFleet(fleet) && w.afloat(fleet), 'the fleet afloat still').toBe(true);
    expect(Math.hypot(c.x[fleet]! - fx[0]!, c.y[fleet]! - fx[1]!), 'the fleet where its own course has it').toBeLessThan(3);
  }, 300_000);

  it('saved and loaded bit-identical after a set-down, and the two go on alike', () => {
    const { s, pool } = japan(3517);
    expect(send(s, { kind: 'godMove', ids: pool.slice(0, 3), ...xy(CHONGQING) }).refused).toEqual([]);
    const bytes = s.save();
    const other = new Sim({ scenario: '1938', seed: 3517, assets: assets1938(W) });
    other.load(bytes);
    expect(Buffer.from(other.save()).equals(Buffer.from(bytes)), 'the save of the load').toBe(true);
    runEvents(s, 72);
    runEvents(other, 72);
    expect(other.hash(), 'three days on').toBe(s.hash());
  }, 300_000);
});

function xy(p: readonly [number, number]): { x: number; y: number } {
  return { x: p[0], y: p[1] };
}

// The rules of the player's landings (`landingInvariants.ts`, ADR-804) hold with God's set-downs among the random
// landing orders: every 1 to 5 days one, two or three of the pool, wherever each is (aboard at sea, gathering at its
// port, marching to it, ashore abroad), set down on the landing's coast, the other's, an inland place of the enemy's or
// home. 60 days on two seeds, Japan against China and Britain against France, a save loaded on day 30.
describe("the landings' rules hold with God's set-downs among the orders (ROADMAP R289)", () => {
  for (const [seed, setup] of [[3517, 3517], [17203, 15101]] as const) {
    it(`seed ${seed} (${setup === 3517 ? 'Japan' : 'Britain'}): 60 days, none broken; set down from aboard, from a gathering landing and from a march`, () => {
      const g = GRID_SETUPS.find((x) => x.seed === setup)!;
      const n = nationId(g.nation);
      const inland: [number, number] = setup === 3517 ? CHONGQING : place(2.35, 48.86);
      let a = (seed ^ 0x9e3779b9) >>> 0;
      const r = (): number => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      let pool: number[] | null = null;
      let next = 0;
      const from = { aboard: 0, gathering: 0, marching: 0, standing: 0 };
      let moved = 0;
      const others = new Breaks();
      let world: ReturnType<typeof hourChecks> | null = null;
      const breaks = landingBreaks({
        seed,
        setup,
        days: 60,
        orders: seed,
        probeDays: [30],
        hour: (w) => {
          const c = w.formations.cols;
          // The world's rules beside the landings' (`worldInvariants.ts`): a fleet on water and who rides it, the supply
          // networks, the heroes; read on the hour stepped, begun again after the set-down.
          world ??= hourChecks(w, new Set(['navy', 'supply', 'heroes']), (k) => String(k), `seed ${seed}`, others);
          world.check(w);
          // The checker's pool: the six of its land nearest its capital, as it stood at the first hour.
          if (!pool) {
            const comp = navOf(w).grid.component;
            const home = comp[cell(g.home)];
            const all: [number, number][] = [];
            w.formations.forEach((id) => {
              if (c.nation[id] !== n || w.isFleet(id) || w.offLand(id) || comp[at(w, id)] !== home) return;
              all.push([id, (c.x[id]! - g.home[0]) ** 2 + (c.y[id]! - g.home[1]) ** 2]);
            });
            pool = all.sort((p, q) => p[1] - q[1] || p[0] - q[0]).slice(0, 6).map((d) => d[0]);
            next = w.tick + 48;
          }
          if (w.tick < next) return;
          const live = pool.filter((id) => w.formations.has(id) && c.nation[id] === n);
          if (live.length === 0) return;
          // Every 1 to 5 days; while some are aboard, asked again each 6 hours until the draw takes them.
          next = w.tick + (live.some((id) => w.embarked.has(id)) ? 6 + Math.floor(r() * 19) : 24 + Math.floor(r() * 97));
          // Those aboard first, two times in three: the rarest state, a landing at sea.
          const afloat = live.filter((id) => w.embarked.has(id));
          const of = afloat.length > 0 && r() < 0.67 ? afloat : live;
          const ids = shuffled([...of], r).slice(0, 1 + Math.floor(r() * 3)).sort((p, q) => p - q);
          const to = [g.a, g.b, inland, g.home][Math.floor(r() * 4)]!;
          for (const id of ids) {
            if (w.embarked.has(id)) from.aboard++;
            else if (landingOfDivision(w, id)) from.gathering++;
            else if (c.moving[id] === 1) from.marching++;
            else from.standing++;
          }
          // Given between two hours through the queue, as the page's commands are (`Sim.applyNow`); its events stay for
          // the next hour's readers.
          w.enqueue({ kind: 'godMove', ids, x: to[0], y: to[1] });
          const mark = w.out.events.length;
          applyPendingCommands(w);
          for (let i = mark; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === EventKind.CommandApplied) moved += ids.length;
          world.reset(w);
        },
      });
      expect(breaks).toEqual([]);
      expect(others.lines, 'navy, supply, heroes').toEqual([]);
      expect(moved, 'set down').toBeGreaterThan(10);
      process.stderr.write(`godMove fuzz seed ${seed}: ${moved} set down; from ${JSON.stringify(from)}\n`);
      expect(from.gathering, 'some from a gathering landing').toBeGreaterThan(0);
      expect(from.aboard, 'some from aboard').toBeGreaterThan(1);
    }, 600_000);
  }
});
