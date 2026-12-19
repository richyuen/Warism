import { describe, expect, it } from 'vitest';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { pancakeToll } from '../../src/shared/history';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { seaKm } from '../../src/sim/systems/navalCombat';
import {
  FLOP_PEOPLE,
  PANCAKE_CROUCH_HOURS,
  PANCAKE_FLAT_HOURS,
  PANCAKE_JUMP_HOURS,
  PANCAKE_KM,
  PANCAKE_KMH,
  PANCAKE_SEEK_KM,
  PANCAKE_SINK_HOURS,
  PANCAKE_WALK_HOURS,
  PancakePhase,
} from '../../src/sim/systems/pancake';
import { applyCommand } from '../../src/sim/tick';
import type { World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import { historyRows } from '../../src/worker/historyRows';
import { pancakeReachCells } from '../../src/worker/pancakeReach';
import { assets1938 } from '../helpers/earth';

// ROADMAP R422 (ADR-1349; the user: "a new feature to main map god mode that spawns a giant pancake, similar to our
// Cities project"): God Mode's pancake comes down, walks to the most people near it stomping as it goes, leaps, lies
// flat on what is under it and sinks away. One at a time, nobody's, saved with the world.

const { w: W, h: H } = SIZE_1938;
const berlin = cellOf(13.4, 52.52, W, H);
const LIFE = PANCAKE_WALK_HOURS + PANCAKE_CROUCH_HOURS + PANCAKE_JUMP_HOURS + PANCAKE_FLAT_HOURS + PANCAKE_SINK_HOURS;

/** A 1938 world with the pancake set down 120 km or so west of Berlin, and the kinds of the events each hour gave. */
function world(seed = 1): { s: Sim; w: World; kinds: number[][]; hour: () => void } {
  const s = new Sim({ scenario: '1938', seed, assets: assets1938(W) });
  const kinds: number[][] = [];
  const hour = (): void => {
    const of: number[] = [];
    s.step(1, (x: World) => {
      for (let i = 0; i < x.out.events.length; i += 6) of.push(x.out.events[i + 1]!);
      x.out.events.length = 0;
      x.out.fires.length = 0;
    });
    kinds.push(of);
  };
  return { s, w: s.world, kinds, hour };
}
const down = (s: Sim, x = berlin[0] - 9, y = berlin[1]): boolean => s.command({ kind: 'godPancake', x, y });
const people = (w: World, x: number, y: number, km: number): number => {
  let n = 0;
  for (let c = 0; c < w.cells.pop.length; c++) if (w.cells.pop[c]! > 0 && seaKm(w, x, y, (c % W) + 0.5, Math.floor(c / W) + 0.5) < km) n += w.cells.pop[c]!;
  return n;
};

describe("God Mode's giant pancake (ROADMAP R422)", () => {
  it('comes down, walks to the cell of the most people near it at its pace, leaps, flops on what is under it, and is gone with its toll told', () => {
    const { s, w, kinds, hour } = world();
    const peopleWorld = (): number => w.cells.pop.reduce((a, b) => a + b, 0);
    const before = peopleWorld();
    expect(down(s)).toBe(true);
    hour();
    const p = w.pancake!;
    expect(p).not.toBeNull();
    expect(kinds[0]).toContain(EventKind.PancakeLanded);
    // Where it goes: no cell within its reach of where it came down has more people.
    const from: [number, number] = [berlin[0] - 9, berlin[1]];
    const there = w.cells.pop[Math.floor(p.ty) * W + Math.floor(p.tx)]!;
    expect(seaKm(w, from[0], from[1], p.tx, p.ty)).toBeLessThanOrEqual(PANCAKE_SEEK_KM);
    for (let c = 0; c < w.cells.pop.length; c++) {
      if (w.cells.pop[c]! > there) expect(seaKm(w, from[0], from[1], (c % W) + 0.5, Math.floor(c / W) + 0.5), `cell ${c}`).toBeGreaterThan(PANCAKE_SEEK_KM);
    }
    // The walk: nearer by its pace each hour, never more.
    let left = seaKm(w, p.x, p.y, p.tx, p.ty);
    let walked = 0;
    while (w.pancake?.phase === PancakePhase.Walk) {
      hour();
      const now = seaKm(w, p.x, p.y, p.tx, p.ty);
      expect(left - now).toBeLessThanOrEqual(PANCAKE_KMH + 0.5);
      if (w.pancake?.phase === PancakePhase.Walk) expect(left - now).toBeGreaterThan(PANCAKE_KMH - 0.5);
      left = now;
      expect(++walked).toBeLessThanOrEqual(PANCAKE_WALK_HOURS + 1);
    }
    expect(walked).toBeGreaterThan(3);
    expect(p.phase).toBe(PancakePhase.Crouch);
    expect([p.x, p.y]).toEqual([p.tx, p.ty]);
    // Stomps on the way: some of the world's people are under its feet.
    const stomped = before - peopleWorld();
    expect(stomped).toBeGreaterThan(0);
    // The leap, and the flop: a fifth of the people under it, and the men.
    for (let h = 0; h < PANCAKE_CROUCH_HOURS; h++) hour();
    expect(p.phase).toBe(PancakePhase.Jump);
    for (let h = 0; h < PANCAKE_JUMP_HOURS - 1; h++) hour();
    expect(p.phase).toBe(PancakePhase.Jump);
    const under = people(w, p.x, p.y, PANCAKE_KM);
    const menBefore = p.men;
    const armies: number[] = [];
    w.formations.forEach((id) => void (seaKm(w, p.x, p.y, w.formations.cols.x[id]!, w.formations.cols.y[id]!) < PANCAKE_KM && armies.push(id)));
    const strength = armies.map((id) => w.formations.cols.strength[id]!);
    expect(armies.length).toBeGreaterThan(0);
    hour();
    expect(p.phase).toBe(PancakePhase.Flat);
    expect(kinds[kinds.length - 1]).toContain(EventKind.PancakeFlopped);
    const after = people(w, p.x, p.y, PANCAKE_KM);
    expect(under).toBeGreaterThan(100);
    expect((under - after) / under).toBeGreaterThan(FLOP_PEOPLE - 0.02);
    expect((under - after) / under).toBeLessThan(FLOP_PEOPLE + 0.02);
    expect(p.men - menBefore).toBeGreaterThan(0.5 * strength.reduce((a, b) => a + b, 0));
    for (const [k, id] of armies.entries()) expect(w.formations.has(id) ? w.formations.cols.strength[id]! : 0, `formation ${id}`).toBeLessThan(0.5 * strength[k]!);
    // It lies, sinks, and is gone: its toll in the log, in words.
    for (let h = 0; h < PANCAKE_FLAT_HOURS; h++) hour();
    expect(p.phase).toBe(PancakePhase.Sink);
    for (let h = 0; h < PANCAKE_SINK_HOURS; h++) hour();
    expect(w.pancake).toBeNull();
    expect(kinds[kinds.length - 1]).toContain(EventKind.PancakeGone);
    expect(kinds.length).toBeLessThanOrEqual(LIFE + 2);
    const rows = historyRows(w, (n) => `nation.${NATIONS_1938[n - 1]!.tag}`, (c) => `city ${c}`).filter((r) => r.kind === EventKind.PancakeLanded || r.kind === EventKind.PancakeGone);
    expect(rows.map((r) => r.kind)).toEqual([EventKind.PancakeLanded, EventKind.PancakeGone]);
    expect(pancakeToll(rows[1]!.b)).toEqual({ men: Math.round(p.men), people: Math.round(p.people) });
    expect(p.people).toBe((before - peopleWorld()) * 1000);
    expect(historyText(rows[0]!)).toMatch(/^A giant pancake came down from the heavens near /);
    expect(historyText(rows[1]!)).toMatch(/^The giant pancake near .+ has sunk away: [\d,]+ civilians and [\d,]+ soldiers flattened$/);
    // Nobody's: nothing of a bomb's.
    expect(w.nukeTaboo).toBe(1);
    expect(w.nukeBursts.length).toBe(0);
    expect(w.fallout.size).toBe(0);
    expect(w.nukeGrievance.size).toBe(0);
  }, 240_000);

  it("the ring the page draws is the flop's reach: the sim's km, by the km of a cell at its row (ROADMAP R432)", () => {
    const { w } = world();
    for (const y of [berlin[1] + 0.5, H / 2 + 0.5, 140.5]) {
      const [rx, ry] = pancakeReachCells(w, y);
      // East by rx cells is the reach; a cell short of it is within, as `crush` has it.
      expect(seaKm(w, 500.5, y, 500.5 + rx, y)).toBeCloseTo(PANCAKE_KM, 6);
      expect(seaKm(w, 500.5, y, 500.5 + rx - 0.5, y)).toBeLessThan(PANCAKE_KM);
      // South by ry: the row's own measure (the rows between are a little other, by under a twentieth).
      expect(Math.abs(seaKm(w, 500.5, y, 500.5, y + ry) - PANCAKE_KM)).toBeLessThan(PANCAKE_KM / 20);
    }
    // Wider in cells toward the pole, where a cell is fewer km across.
    expect(pancakeReachCells(w, 140.5)[0]).toBeGreaterThan(1.5 * pancakeReachCells(w, H / 2 + 0.5)[0]);
  });

  it('is one at a time: refused while one is about, with why, and taken again once it is gone', () => {
    const { s, w, hour } = world();
    down(s);
    hour();
    expect(applyCommand(w, { kind: 'godPancake', x: 100.5, y: 100.5 })).toBe(Refusal.OnePancake);
    expect(applyCommand(w, { kind: 'godPancake', x: Number.NaN, y: 100.5 })).toBe(Refusal.NotANumber);
    w.pancake = null;
    expect(applyCommand(w, { kind: 'godPancake', x: 100.5, y: 100.5 })).toBe(Refusal.None);
    expect(w.pancake).not.toBeNull();
  });

  it('where nobody lives within its reach it leaps where it came down', () => {
    const { s, w, hour } = world();
    // The middle of the South Pacific.
    const at = cellOf(-130, -45, W, H);
    down(s, at[0] + 0.5, at[1] + 0.5);
    hour();
    expect([w.pancake!.tx, w.pancake!.ty]).toEqual([w.pancake!.x, w.pancake!.y]);
    hour();
    expect(w.pancake!.phase).toBe(PancakePhase.Crouch);
  });

  it('in the toy world too it walks, flops and is gone, and another can be set down (ROADMAP R424)', () => {
    const s = new Sim({ scenario: 'toy', seed: 7 });
    expect(applyCommand(s.world, { kind: 'godPancake', x: 5.5, y: 5.5 })).toBe(Refusal.None);
    const seen = new Set<number>();
    for (let h = 0; h < LIFE + 2 && s.world.pancake; h++) {
      seen.add(s.world.pancake.phase);
      s.step(1);
    }
    expect(s.world.pancake).toBeNull();
    expect(seen.has(PancakePhase.Flat) && seen.has(PancakePhase.Sink)).toBe(true);
    expect(applyCommand(s.world, { kind: 'godPancake', x: 5.5, y: 5.5 })).toBe(Refusal.None);
  });

  it('is saved with the world: loaded in the middle of its walk, the world goes on as the one that was not saved', () => {
    const a = world(4);
    down(a.s);
    for (let h = 0; h < 6; h++) a.hour();
    const b = new Sim({ scenario: '1938', seed: 4, assets: assets1938(W) });
    b.load(a.s.save());
    expect(b.world.pancake).toEqual(a.w.pancake);
    a.s.step(30);
    b.step(30);
    expect(b.world.pancake).toEqual(a.w.pancake);
    expect(b.hash()).toBe(a.s.hash());
    // And a world with none has no section of it.
    expect(new Sim({ scenario: '1938', seed: 4, assets: assets1938(W) }).world.parts().flatMap((p) => p.serialize().map((x) => x.name))).not.toContain('world.pancake');
    expect(a.w.parts().flatMap((p) => p.serialize().map((x) => x.name))).toContain('world.pancake');
  }, 240_000);
});
