/**
 * God Mode's giant pancake (ROADMAP R422, ADR-1349; the user, 18 December 2026: "a new feature to main map god mode
 * that spawns a giant pancake, similar to our Cities project").
 *
 * One at a time, set down by God Mode at a place (`godPancake`). It stands on its edge on two legs and walks, by the
 * hour, to the cell of the most people within PANCAKE_SEEK_KM of where it came down (the lowest cell of equals), over
 * land and sea alike, stomping what is under its feet each hour. There, or after PANCAKE_WALK_HOURS, it crouches,
 * leaps, and comes down flat on its back: the flop, which crushes what is under the whole of it. It lies there, then
 * sinks away. Its toll, the men of formations and the people, is told when it is gone.
 *
 * It is nobody's: no war, no grievance, no taboo, no fallout, nothing an AI answers. It draws nothing from the
 * random stream, and a world without one is stepped as it was.
 */
import { Refusal } from '../../shared/commands';
import { EventKind } from '../../shared/events';
import { packPancakeToll } from '../../shared/history';
import { hypot } from '../core/dmath';
import { PancakePhase, type Pancake } from '../pancakeState';
import { navOf, type World } from '../world';

export { PancakePhase, pancakeFromSection, pancakeToSection, type Pancake } from '../pancakeState';
import { applyLoss, cellX, elementIndex, settleFormation, wrapDx } from './elements';
import { seaKm } from './navalCombat';

/** The hours of each phase: the walk's at the most. Five days in all, five seconds at a day a second. */
export const PANCAKE_WALK_HOURS = 48;
export const PANCAKE_CROUCH_HOURS = 4;
export const PANCAKE_JUMP_HOURS = 8;
export const PANCAKE_FLAT_HOURS = 48;
export const PANCAKE_SINK_HOURS = 12;
/** Its pace on the walk, km an hour, and how far from where it came down it looks for the most people. */
export const PANCAKE_KMH = 10;
export const PANCAKE_SEEK_KM = 400;
/** Its radius, km: what the flop lies on. Under a foot: STOMP_KM about where it stands. */
export const PANCAKE_KM = 60;
export const PANCAKE_STOMP_KM = 20;
/** A stomp's share of each element under it, of the people of a cell, and of its industry put out of work. */
export const STOMP_MEN = 0.15;
export const STOMP_PEOPLE = 0.005;
export const STOMP_DAMAGE = 0.2;
/** The flop's. */
export const FLOP_MEN = 0.9;
export const FLOP_PEOPLE = 0.2;
export const FLOP_DAMAGE = 0.9;

/** The hours a phase lasts (the walk's at the most). */
export function pancakeHours(phase: PancakePhase): number {
  return [PANCAKE_WALK_HOURS, PANCAKE_CROUCH_HOURS, PANCAKE_JUMP_HOURS, PANCAKE_FLAT_HOURS, PANCAKE_SINK_HOURS][phase]!;
}

/**
 * What lies within `radius` km of (x, y) is crushed: each element of a formation there loses `men` of itself, each
 * cell `people` of its people and its industry is out of work by `damage` at the least. Returns the men and the people.
 */
export function crush(world: World, x: number, y: number, radius: number, men: number, people: number, damage: number): { men: number; people: number } {
  const { w, h, pop, econ } = world.cells;
  // The cells within reach: a cell is 20 km down and at least about 5 km across (far north), as a blast's.
  const ry = Math.ceil(radius / 10) + 1;
  const rx = Math.ceil(radius / 4) + 1;
  const cy = Math.floor(y);
  const cx = Math.floor(x);
  let dead = 0;
  for (let dy = -ry; dy <= ry; dy++) {
    const yy = cy + dy;
    if (yy < 0 || yy >= h) continue;
    for (let dx = -rx; dx <= rx; dx++) {
      const xx = cellX(world, cx + dx);
      if (xx === null || seaKm(world, x, y, xx + 0.5, yy + 0.5) >= radius) continue;
      const c = yy * w + xx;
      const killed = Math.round(pop[c]! * people);
      pop[c] = pop[c]! - killed;
      dead += killed * 1000;
      if (econ[c]! > 0) world.bombDamage.set(c, Math.max(world.bombDamage.get(c) ?? 0, damage));
    }
  }
  const c = world.formations.cols;
  const ec = world.elements.cols;
  const idx = elementIndex(world);
  const hit: number[] = [];
  world.formations.forEach((id) => {
    if (Math.abs(c.y[id]! - y) > ry || Math.abs(wrapDx(world, x, c.x[id]!)) > rx) return;
    if (seaKm(world, x, y, c.x[id]!, c.y[id]!) < radius) hit.push(id);
  });
  let lost = 0;
  for (const id of hit.sort((a, b) => a - b)) {
    const before = c.strength[id]!;
    for (const e of idx.get(id) ?? []) applyLoss(world, e, ec.strength[e]! * men);
    settleFormation(world, id);
    lost += before - (world.formations.has(id) ? c.strength[id]! : 0);
  }
  return { men: lost, people: dead };
}

/** The cell of the most people within PANCAKE_SEEK_KM of (x, y), its middle: the lowest of equals; (x, y) itself where nobody lives. */
function mostPeople(world: World, x: number, y: number): [number, number] {
  const { w, h, pop } = world.cells;
  const ry = Math.ceil(PANCAKE_SEEK_KM / 10) + 1;
  const rx = Math.ceil(PANCAKE_SEEK_KM / 4) + 1;
  const cy = Math.floor(y);
  const cx = Math.floor(x);
  let best = 0;
  let at: [number, number] = [x, y];
  for (let dy = -ry; dy <= ry; dy++) {
    const yy = cy + dy;
    if (yy < 0 || yy >= h) continue;
    for (let dx = -rx; dx <= rx; dx++) {
      const xx = cellX(world, cx + dx);
      if (xx === null) continue;
      const p = pop[yy * w + xx]!;
      if (p <= best || seaKm(world, x, y, xx + 0.5, yy + 0.5) > PANCAKE_SEEK_KM) continue;
      best = p;
      at = [xx + 0.5, yy + 0.5];
    }
  }
  return at;
}

/** God Mode's pancake comes down at (x, y): refused while one is about. Its first stomp is where it lands. */
export function godPancake(world: World, x: number, y: number, intervene?: () => void): Refusal {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return Refusal.NotANumber;
  if (world.pancake) return Refusal.OnePancake;
  const { h } = world.cells;
  const px = cellX(world, Math.floor(x));
  if (px === null) return Refusal.NoSuch;
  const at: [number, number] = [px + (x - Math.floor(x)), Math.min(h - 0.5, Math.max(0.5, y))];
  intervene?.();
  const [tx, ty] = mostPeople(world, at[0], at[1]);
  const p: Pancake = { x: at[0], y: at[1], px: at[0], py: at[1], tx, ty, phase: PancakePhase.Walk, since: world.tick, men: 0, people: 0 };
  world.pancake = p;
  world.out.emit(world.tick, EventKind.PancakeLanded, 0, 0, p.x, p.y);
  tread(world, p, PANCAKE_STOMP_KM, STOMP_MEN, STOMP_PEOPLE, STOMP_DAMAGE);
  return Refusal.None;
}

/** What is under it crushed, and counted to its toll. */
function tread(world: World, p: Pancake, radius: number, men: number, people: number, damage: number): void {
  const toll = crush(world, p.x, p.y, radius, men, people, damage);
  p.men += toll.men;
  p.people += toll.people;
}

/** The pancake's hour: see the head of the file. Nothing where there is none. */
export function pancakeSystem(world: World): void {
  const p = world.pancake;
  if (!p) return;
  p.px = p.x;
  p.py = p.y;
  const hours = world.tick - p.since;
  const next = (phase: PancakePhase): void => {
    p.phase = phase;
    p.since = world.tick;
  };
  if (p.phase === PancakePhase.Walk) {
    // An hour's walk toward where it goes, the short way round a looping map, by the km of a cell at its row.
    const g = navOf(world).grid;
    const row = Math.min(g.h - 1, Math.max(0, Math.floor(p.y)));
    const dx = wrapDx(world, p.x, p.tx) * g.kx[row]!;
    const dy = (p.ty - p.y) * g.ky[row]!;
    const km = hypot(dx, dy);
    if (km <= PANCAKE_KMH || hours >= PANCAKE_WALK_HOURS) {
      if (km <= PANCAKE_KMH) {
        p.x = p.tx;
        p.y = p.ty;
      }
      next(PancakePhase.Crouch);
    } else {
      const x = cellX(world, p.x + ((dx / km) * PANCAKE_KMH) / g.kx[row]!);
      // Off the edge of a map with edges: it stays, and crouches where it stands.
      if (x === null) next(PancakePhase.Crouch);
      else {
        p.x = x;
        p.y = Math.min(world.cells.h - 0.5, Math.max(0.5, p.y + ((dy / km) * PANCAKE_KMH) / g.ky[row]!));
      }
    }
    if (p.x !== p.px || p.y !== p.py) tread(world, p, PANCAKE_STOMP_KM, STOMP_MEN, STOMP_PEOPLE, STOMP_DAMAGE);
    return;
  }
  if (hours < pancakeHours(p.phase)) return;
  if (p.phase === PancakePhase.Crouch) next(PancakePhase.Jump);
  else if (p.phase === PancakePhase.Jump) {
    // The flop: flat on its back on what is under the whole of it.
    next(PancakePhase.Flat);
    tread(world, p, PANCAKE_KM, FLOP_MEN, FLOP_PEOPLE, FLOP_DAMAGE);
    world.out.emit(world.tick, EventKind.PancakeFlopped, 0, 0, p.x, p.y);
  } else if (p.phase === PancakePhase.Flat) next(PancakePhase.Sink);
  else {
    world.pancake = null;
    world.out.emit(world.tick, EventKind.PancakeGone, 0, packPancakeToll(p.men, p.people), p.x, p.y);
  }
}
