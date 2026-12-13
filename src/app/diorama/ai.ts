/**
 * The diorama's operational AI (ADR-1265, ADR-1266): once an hour each element of a side it runs weighs the
 * places it could march to (the points of the march's grid within its look) and goes to the best. Rifles close
 * to their reach and take cover; tanks look for the unarmoured in the open and keep off close ground; guns
 * come up until they bear and stay out of the rifles' reach. Pure, and the same for the same battle: no draw
 * but by the seed.
 */
import { boundFor, groundOf, isMoving, living, reach, sendTo, type Battle, type Element, type SideId } from './battle';
import { deckAt, hash01, kindAt, navNode, navX, navY, type Point } from './land';
import { effectiveness, isClose, Terrain, terrainAttack, terrainDefense } from './rules';

/** Hours of march an element looks ahead. */
const LOOK_HOURS = 10;
/** A place must be this much better than where it is bound for an element to change its mind. */
const BETTER = 0.4;
/**
 * An element with no enemy within this of it is on the approach: it marches with its side toward the enemy's middle,
 * by the whole way there (a bridge, a pass), so far at a time, and thinks of it again so often (hours).
 */
const APPROACH = 9;
const STRIDE = 14;
const RETHINK = 6;
/** Guns keep this far from the nearest enemy. */
const GUN_CLEAR = 3.2;
/** No two of a side are sent within this of one place. */
const APART = 0.95;

interface Foe {
  e: Element;
  ground: number;
}

function score(b: Battle, e: Element, x: number, y: number, key: number, marchHours: number, enemies: readonly Foe[], centre: Point): number {
  const terrain = kindAt(b.land, x, y);
  let inReach = 0;
  let prey = 0;
  let threats = 0;
  let nearest = Infinity;
  for (const { e: t, ground } of enemies) {
    const d = Math.hypot(x - t.x, y - t.y);
    nearest = Math.min(nearest, d);
    if (d <= e.rule.range) {
      inReach++;
      prey = Math.max(prey, (effectiveness(e.rule, t.rule) * terrainAttack(e.rule, ground)) / (isMoving(t) ? 1 : terrainDefense(t.rule, ground)) / t.rule.hpPerUnit);
    }
    if (!t.rule.gun && d <= t.rule.range) threats++;
  }
  let s = 0;
  // To where it bears; from there, on what it hurts most.
  if (inReach > 0) s += 3 + 0.2 * Math.min(inReach, 3) + 0.12 * Math.min(prey, 10);
  else s -= 0.6 * (nearest - e.rule.range);
  // Cover: the ground's defence, worth most to those on foot.
  s += (terrainDefense(e.rule, terrain) - 1) * (e.rule.arm === 'armour' ? 1.5 : 5);
  s -= 0.3 * threats * (e.rule.gun ? 3 : 1);
  s -= 0.12 * marchHours;
  // Together: not far from the side's middle.
  s -= 0.08 * Math.hypot(x - centre.x, y - centre.y);
  if (e.rule.arm === 'armour' && (isClose(terrain) || terrain === Terrain.marsh || terrain === Terrain.mountains)) s -= 1.2;
  // No one stops in a ford, nor on a bridge: it is the way over for the rest.
  if (terrain === Terrain.crossing || deckAt(b.land, x, y) !== null) s -= 1.5;
  if (e.rule.gun && nearest < GUN_CLEAR) s -= (GUN_CLEAR - nearest) * 2.5;
  // A tie is broken the same way every time.
  return s + 0.01 * hash01(b.seed, e.id, key);
}

/** One hour's thought for `side`: each of its elements to the best place it can reach, if that is better than where it is bound. */
export function thinkSide(b: Battle, side: SideId): void {
  if (b.over) return;
  const mine = living(b, side);
  const enemies: Foe[] = living(b, side === 0 ? 1 : 0).map((e) => ({ e, ground: groundOf(b, e) }));
  if (mine.length === 0 || enemies.length === 0) return;
  const { nav } = b.land;
  const centre: Point = { x: mine.reduce((s, e) => s + e.x, 0) / mine.length, y: mine.reduce((s, e) => s + e.y, 0) / mine.length };
  // Where the others are bound: no two to one place.
  const bound = new Map<number, Point>();
  for (const e of mine) bound.set(e.id, boundFor(e));
  const foes: Point = { x: enemies.reduce((s, f) => s + f.e.x, 0) / enemies.length, y: enemies.reduce((s, f) => s + f.e.y, 0) / enemies.length };
  const gap = Math.hypot(foes.x - centre.x, foes.y - centre.y);
  const rank = new Map<number, number>();
  for (const e of b.elements) if (e.side === side) rank.set(e.id, rank.size);
  const shut = new Uint8Array(nav.cols * nav.rows);
  for (const e of mine) {
    // Far from any enemy: on with its side, each keeping its place in it.
    if (!enemies.some((f) => Math.hypot(f.e.x - e.x, f.e.y - e.y) <= APPROACH)) {
      // By its place in its side, so that the two sides think alike.
      if (isMoving(e) && (Math.floor(b.hour + 1e-9) + rank.get(e.id)!) % RETHINK !== 0) continue;
      const stride = Math.min(STRIDE, Math.max(0, gap - APPROACH * 0.5));
      const gx = e.x + ((foes.x - centre.x) / Math.max(gap, 1e-6)) * stride;
      const gy = e.y + ((foes.y - centre.y) / Math.max(gap, 1e-6)) * stride;
      // Its place ahead, or where the enemy is if no one can stand there.
      if (sendTo(b, e, gx, gy) || sendTo(b, e, foes.x, foes.y)) bound.set(e.id, boundFor(e));
      continue;
    }
    const now = bound.get(e.id)!;
    const others: Point[] = [];
    for (const [id, p] of bound) if (id !== e.id) others.push(p);
    // No way goes through an enemy: the points its footprint and the element's own would meet on are closed.
    shut.fill(0);
    for (const { e: t } of enemies) {
      const r = t.rule.radius + e.rule.radius;
      const span = Math.ceil(r / nav.step);
      const ci = Math.round((t.x - nav.x0) / nav.step);
      const cj = Math.round((t.y - nav.y0) / nav.step);
      for (let j = Math.max(0, cj - span); j <= Math.min(nav.rows - 1, cj + span); j++) {
        for (let i = Math.max(0, ci - span); i <= Math.min(nav.cols - 1, ci + span); i++) {
          if (Math.hypot(nav.x0 + i * nav.step - t.x, nav.y0 + j * nav.step - t.y) < r) shut[j * nav.cols + i] = 1;
        }
      }
    }
    const from = reach(b, e, LOOK_HOURS, shut);
    if (from.start < 0) continue;
    const nowNode = navNode(nav, now.x, now.y);
    const nowHours = isMoving(e) && from.hours[nowNode]! < Infinity ? from.hours[nowNode]! : 0;
    let best = -1;
    // Bound for a place there is no way to now (an enemy has come to stand in it): anywhere it can get to is better.
    const cut = isMoving(e) && from.hours[nowNode] === Infinity;
    let bestScore = cut ? -Infinity : score(b, e, now.x, now.y, nowNode, nowHours, enemies, centre) + BETTER;
    for (let n = 0; n < from.hours.length; n++) {
      const h = from.hours[n]!;
      if (h > LOOK_HOURS) continue;
      const x = navX(nav, n);
      const y = navY(nav, n);
      if (others.some((p) => Math.hypot(p.x - x, p.y - y) < APART)) continue;
      const s = score(b, e, x, y, n, h, enemies, centre);
      if (s > bestScore) {
        bestScore = s;
        best = n;
      }
    }
    if (best >= 0 && sendTo(b, e, navX(nav, best), navY(nav, best), from)) bound.set(e.id, boundFor(e));
  }
}
