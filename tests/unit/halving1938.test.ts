import { describe, expect, it } from 'vitest';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { halvedToll } from '../../src/shared/history';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { halfOf } from '../../src/sim/systems/halving';
import { applyCommand } from '../../src/sim/tick';
import type { World } from '../../src/sim/world';
import { historyText } from '../../src/ui/historyText';
import { historyRows, tickerRows } from '../../src/worker/historyRows';
import { assets1938 } from '../helpers/earth';

// ROADMAP R429 (ADR-1356; the user, 19 December 2026: "snap 50% of the people/armies out of existence"): God Mode's
// Halve takes half of the people of every cell, half of every element of every formation and half of every nation's
// men not called up, at once; nobody's, no nation's casualties, told in one row.

const W = SIZE_1938.w;
const sum = (a: ArrayLike<number>): number => {
  let n = 0;
  for (let i = 0; i < a.length; i++) n += a[i]!;
  return n;
};
/** The world's count: its people (thousands), its forces, its lone elements (a ship, a hero), its nations' pools and casualties. */
function census(w: World): { people: number; forces: number; lone: number[]; pool: number; fallen: number; living: number } {
  let forces = 0;
  w.formations.forEach((id) => void (forces += w.formations.cols.strength[id]!));
  const lone: number[] = [];
  w.elements.forEach((e) => void (w.elements.cols.strength[e] === 1 && lone.push(e)));
  let pool = 0;
  let fallen = 0;
  let living = 0;
  w.nations.forEach((n) => {
    pool += w.nations.cols.manpower[n]!;
    fallen += w.nations.cols.casualties[n]!;
    living += w.nations.cols.living[n]!;
  });
  return { people: sum(w.cells.pop), forces, lone, pool, fallen, living };
}

describe("God Mode's Halve (ROADMAP R429)", () => {
  it('takes half of the people, of the forces and of the pools at once, about half of the lone ships, and tells it in one row', () => {
    const s = new Sim({ scenario: '1938', seed: 1, assets: assets1938(W) });
    const w = s.world;
    s.step(24);
    w.out.events.length = 0;
    const before = census(w);
    const cells = Array.from(w.cells.pop);
    const elements = new Map<number, number>();
    w.elements.forEach((e) => void elements.set(e, w.elements.cols.strength[e]!));
    expect(before.people).toBeGreaterThan(1_000_000);
    expect(before.lone.length).toBeGreaterThan(100);
    const stream = Array.from(w.rng.save());
    expect(applyCommand(w, { kind: 'godHalve' })).toBe(Refusal.None);
    // No draw from the random stream: the hours after go as the seed has them.
    expect(Array.from(w.rng.save())).toEqual(stream);
    const after = census(w);
    // Each cell and each element: its half, the odd one gone or kept.
    for (let c = 0; c < cells.length; c++) expect(Math.abs(w.cells.pop[c]! - cells[c]! / 2), `cell ${c}`).toBeLessThanOrEqual(0.5);
    for (const [e, was] of elements) expect(Math.abs((w.elements.has(e) ? w.elements.cols.strength[e]! : 0) - was / 2), `element ${e}`).toBeLessThanOrEqual(0.5);
    expect(after.people / before.people).toBeGreaterThan(0.499);
    expect(after.people / before.people).toBeLessThan(0.501);
    expect(after.forces / before.forces).toBeGreaterThan(0.49);
    expect(after.forces / before.forces).toBeLessThan(0.51);
    const kept = before.lone.filter((e) => w.elements.has(e)).length / before.lone.length;
    expect(kept).toBeGreaterThan(0.4);
    expect(kept).toBeLessThan(0.6);
    expect(after.pool).toBeCloseTo(before.pool / 2, 3);
    // Nobody's: no nation's casualties, no bomb's mark.
    expect(after.fallen).toBe(before.fallen);
    expect(w.nukeTaboo).toBe(1);
    expect(w.nukeGrievance.size).toBe(0);
    // One row, with what went.
    const told: number[] = [];
    for (let i = 0; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === EventKind.WorldHalved) told.push(w.out.events[i + 3]!);
    expect(told.length).toBe(1);
    expect(halvedToll(told[0]!)).toEqual({ men: before.forces - after.forces, people: 1000 * (before.people - after.people) });
    const rows = historyRows(w, (n) => `nation.${NATIONS_1938[n - 1]!.tag}`, (c) => `city ${c}`).filter((r) => r.kind === EventKind.WorldHalved);
    expect(rows.length).toBe(1);
    expect(historyText(rows[0]!)).toMatch(/^Half of the world turned to dust at the snap of a hand: [\d,]+ civilians and [\d,]+ of the forces gone$/);
    // The ticker's row goes to the world's middle: the act has no place of its own.
    const tick = tickerRows(w, (n) => `nation ${n}`).filter((r) => r.kind === EventKind.WorldHalved);
    expect(tick.map((r) => [r.x, r.y])).toEqual([[w.cells.w / 2, w.cells.h / 2]]);
    expect(rows[0]!.x).toBeNull();
    // The world goes on: no nation ends of it in a month.
    s.step(24 * 30);
    expect(census(w).living).toBe(before.living);
  }, 240_000);

  it('of the lone ones left, about half go at the next, an hour on or the same hour', () => {
    const s = new Sim({ scenario: '1938', seed: 1, assets: assets1938(W) });
    const w = s.world;
    applyCommand(w, { kind: 'godHalve' });
    for (const hours of [0, 1]) {
      s.step(hours);
      const lone = census(w).lone;
      expect(lone.length).toBeGreaterThan(100);
      applyCommand(w, { kind: 'godHalve' });
      const kept = lone.filter((e) => w.elements.has(e)).length / lone.length;
      expect(kept, `${hours} h on`).toBeGreaterThan(0.35);
      expect(kept, `${hours} h on`).toBeLessThan(0.65);
    }
  }, 240_000);

  it('is the same on two worlds of one seed', () => {
    const a = new Sim({ scenario: '1938', seed: 4, assets: assets1938(W) });
    const b = new Sim({ scenario: '1938', seed: 4, assets: assets1938(W) });
    a.command({ kind: 'godHalve' });
    b.command({ kind: 'godHalve' });
    a.step(1);
    b.step(1);
    expect(a.hash()).toBe(b.hash());
    expect(halfOf(7, 3, 5)).toBe(3 + (halfOf(1, 3, 5) as number));
    expect(halfOf(8, 3, 5)).toBe(4);
    expect(halfOf(0, 3, 5)).toBe(0);
  }, 240_000);

  it('in the toy world a formation is halved as one', () => {
    const s = new Sim({ scenario: 'toy', seed: 7 });
    const w = s.world;
    const was = new Map<number, number>();
    w.formations.forEach((id) => void was.set(id, w.formations.cols.strength[id]!));
    expect(was.size).toBeGreaterThan(0);
    expect(applyCommand(w, { kind: 'godHalve' })).toBe(Refusal.None);
    for (const [id, n] of was) expect(Math.abs(w.formations.cols.strength[id]! - n / 2)).toBeLessThanOrEqual(0.5);
    s.step(48);
  });
});
