/**
 * The diorama's operational AI (ADR-1265, ADR-1266): once an hour each element of a side it runs weighs the
 * places it could march to (the points of the march's grid within its look) and goes to the best. Rifles close
 * to their reach and take cover; tanks, and horse in its time, look for the unarmoured in the open and keep off close ground; guns
 * come up until they bear and stay out of the rifles' reach. Pure, and the same for the same battle: no draw
 * but by the seed.
 */
import { boundFor, callReserve, canReserve, canStrike, groundOf, isMoving, living, orderAttack, reach, reachOf, sendTo, spotted, type Battle, type Element, type SideId } from './battle';
import { deckAt, hash01, heightAt, kindAt, navNode, navX, navY, type Point } from './land';
import { effectiveness, isClose, Terrain, terrainAttack, terrainDefense, TOWN_REACH, WORKS, WORKS_REACH } from './rules';

/** Hours of march an element looks ahead (as the ground alone slows it: the same ground in any weather). */
const LOOK_HOURS = 10;
/** A place must be this much better than where it is bound for an element to change its mind. */
const BETTER = 0.4;
/** And this much for one that stands in its side's prepared ground: it is not drawn out of it lightly. */
const BETTER_HELD = 1.5;
/**
 * An element with no enemy within this of it is on the approach: it marches with its side toward the enemy's middle,
 * by the whole way there (a bridge, a pass), so far at a time, and thinks of it again so often (hours).
 */
const APPROACH = 9;
const STRIDE = 14;
const RETHINK = 6;
/** On the approach no element goes farther than this ahead of its side's middle. */
const LEAD = 6;
/** With no shot fired by anyone for this many hours the fight has died away out of reach (a river between, fog): a side not holding a town closes again. */
const LULL = 24;
/** A town's holder fights within this of it, and is drawn back by this a unit beyond: far enough out to get at the guns that shell it. */
const HOME_REACH = 6;
const HOME_PULL = 0.2;
/** A side come for a town is drawn on to it by this a unit. */
const PRIZE_PULL = 0.15;
/**
 * A town's holder sends its guns, its anti-tank and a rifle in three up to the best height within its prepared
 * ground before the enemy is on it (ADR-1271), where there is one this much above where they stand: fire from it
 * carries farther and tells more.
 */
const HILL_UP = 0.35;
const HILL_HOURS = 2;
const HILL_AHEAD = 1.5;
/** Guns keep this far from the nearest enemy. */
const GUN_CLEAR = 3.2;
/**
 * An anti-aircraft gun (the game's `aa` this or more) keeps this far behind its side's middle while the enemy
 * has a wing that flies, and is content within this of that place: its fire reaches the aircraft over its side's
 * thickest from there (`AA_REACH`), and the enemy's rifles do not reach it.
 */
const GUARD_AA = 10;
const GUARD_BACK = 2.5;
const GUARD_SLACK = 1.5;
/** What a battery in reach, and foot half broken, are worth to horse over anything else (ROADMAP R560). */
const HORSE_GUNS = 1.2;
const HORSE_SHAKEN = 0.8;
const SHAKEN = 0.6;
/** No two of a side are sent within this of one place. */
const APART = 0.95;

interface Foe {
  e: Element;
  ground: number;
  /** In sight of one of the side that thinks: its guns reach it at their whole range (ADR-1273). */
  seen: boolean;
}

function score(b: Battle, e: Element, x: number, y: number, key: number, marchHours: number, enemies: readonly Foe[], centre: Point, home: Point | null, prize: Point | null, guard: Point | null = null): number {
  const terrain = kindAt(b.land, x, y);
  let inReach = 0;
  let prey = 0;
  let threats = 0;
  let tanks = 0;
  let quarry = 0;
  let nearest = Infinity;
  // As far as each can fire in this weather.
  const sighted = reachOf(b, e.rule);
  // A gun is laid by what its side sees: as far as its weapon carries.
  const range = e.rule.gun && enemies.some((f) => f.seen) ? e.rule.range : sighted;
  for (const { e: t, ground, seen } of enemies) {
    const d = Math.hypot(x - t.x, y - t.y);
    // Rifles do not take on armour they cannot pierce: it is no prey of theirs, and in the open they keep out of its reach.
    if (e.rule.arm === 'infantry' && t.rule.armor > e.rule.piercing) {
      if (d <= reachOf(b, t.rule) + 0.5 && !isClose(terrain)) tanks++;
      continue;
    }
    nearest = Math.min(nearest, d);
    if (d <= (e.rule.gun && seen ? e.rule.range : sighted)) {
      inReach++;
      if (e.rule.model === 'horse') quarry = Math.max(quarry, t.rule.gun ? HORSE_GUNS : t.org < SHAKEN ? HORSE_SHAKEN : 0);
      prey = Math.max(prey, (effectiveness(e.rule, t.rule) * terrainAttack(e.rule, ground)) / (isMoving(t) ? 1 : terrainDefense(t.rule, ground)) / t.rule.hpPerUnit);
    }
    if (!t.rule.gun && d <= reachOf(b, t.rule)) threats++;
  }
  // An anti-aircraft gun with aircraft to fire at (ADR-1278): behind its side's middle, out of the enemy's reach, in cover.
  if (guard) {
    return (
      -Math.max(0, Math.hypot(x - guard.x, y - guard.y) - GUARD_SLACK) - 0.9 * threats - (nearest < GUN_CLEAR ? (GUN_CLEAR - nearest) * 2.5 : 0) +
      (terrainDefense(e.rule, terrain) - 1) * 5 - 0.12 * marchHours - (terrain === Terrain.crossing || deckAt(b.land, x, y) !== null ? 1.5 : 0) + 0.01 * hash01(b.seed, e.id, key)
    );
  }
  let s = 0;
  // To where it bears; from there, on what it hurts most.
  if (inReach > 0) s += 3 + 0.2 * Math.min(inReach, 3) + 0.12 * Math.min(prey, 10);
  else if (nearest < Infinity) s -= 0.6 * (nearest - range);
  s += quarry;
  s -= 1.1 * tanks;
  // Higher ground: fire from it carries farther and tells more.
  if (!e.rule.rides) s += 0.6 * Math.min(1.5, Math.max(0, heightAt(b.land, x, y) - 0.5));
  // A town held is not left.
  if (home) {
    const out = Math.hypot(x - home.x, y - home.y);
    s -= HOME_PULL * Math.max(0, out - HOME_REACH);
    // Its prepared ground is cover as the ground's own is.
    if (out <= WORKS_REACH) s += (WORKS - 1) * (e.rule.rides ? 1.5 : 5);
  }
  // A town to take is pressed on to: it is not won by standing off.
  if (prize && !e.rule.gun) s -= PRIZE_PULL * Math.max(0, Math.hypot(x - prize.x, y - prize.y) - TOWN_REACH);
  // Cover: the ground's defence, worth most to those on foot.
  s += (terrainDefense(e.rule, terrain) - 1) * (e.rule.rides ? 1.5 : 5);
  s -= 0.3 * threats * (e.rule.gun ? 3 : 1);
  s -= 0.12 * marchHours;
  // Together: not far from the side's middle.
  s -= 0.08 * Math.hypot(x - centre.x, y - centre.y);
  if (e.rule.rides && (isClose(terrain) || terrain === Terrain.marsh || terrain === Terrain.mountains)) s -= 1.2;
  // No one stops in a ford, nor on a bridge: it is the way over for the rest.
  if (terrain === Terrain.crossing || deckAt(b.land, x, y) !== null) s -= 1.5;
  // Guns keep clear of the enemy, but not farther off than they can see to fire (fog).
  const clear = Math.min(GUN_CLEAR, range * 0.8);
  if (e.rule.gun && nearest < clear) s -= (clear - nearest) * 2.5;
  // A tie is broken the same way every time.
  return s + 0.01 * hash01(b.seed, e.id, key);
}

/** One hour's thought for `side`: each of its elements to the best place it can reach, if that is better than where it is bound. */
export function thinkSide(b: Battle, side: SideId): void {
  if (b.over) {
    if (b.pursuit && b.over.winner === side) chase(b, side);
    return;
  }
  const mine = living(b, side);
  // What the player has in hand is left to the player (ADR-1273); with all of it in hand there is nothing to think of.
  if (mine.every((e) => e.own)) return;
  const enemies: Foe[] = living(b, side === 0 ? 1 : 0).map((e) => ({ e, ground: groundOf(b, e), seen: spotted(b, side, e) }));
  if (mine.length === 0 || enemies.length === 0) return;
  // A defender worn or thinned calls up its reserve.
  const own = b.sides[side];
  if (canReserve(b, side) && (own.org < 0.85 || own.men < own.menStart * 0.8)) callReserve(b, side);
  const home = b.defender === side && !b.taken ? b.town : null;
  const prize = b.defender !== null && b.defender !== side && !b.taken ? b.town : null;
  // What the player ordered before the AI was given the orders is over.
  for (const e of mine) if (!e.own) e.march = null;
  const { nav } = b.land;
  // Its side's middle is that of the balls it orders: it does not wait for those the player keeps elsewhere.
  const run = mine.filter((e) => !e.own);
  const centre: Point = { x: run.reduce((s, e) => s + e.x, 0) / run.length, y: run.reduce((s, e) => s + e.y, 0) / run.length };
  // Where the others are bound: no two to one place.
  const bound = new Map<number, Point>();
  for (const e of mine) bound.set(e.id, boundFor(e));
  const foes: Point = { x: enemies.reduce((s, f) => s + f.e.x, 0) / enemies.length, y: enemies.reduce((s, f) => s + f.e.y, 0) / enemies.length };
  const gap = Math.hypot(foes.x - centre.x, foes.y - centre.y);
  const rank = new Map<number, number>();
  for (const e of b.elements) if (e.side === side) rank.set(e.id, rank.size);
  // Where its anti-aircraft guns stand, while the enemy has aircraft that come.
  const flown = canStrike(b) && b.air[side === 0 ? 1 : 0].some((w) => !w.off && w.aircraft > 0);
  const behind: Point = { x: centre.x - ((foes.x - centre.x) / Math.max(gap, 1e-6)) * GUARD_BACK, y: centre.y - ((foes.y - centre.y) / Math.max(gap, 1e-6)) * GUARD_BACK };
  const guardOf = (e: Element): Point | null => (flown && e.rule.aa >= GUARD_AA ? behind : null);
  const shut = new Uint8Array(nav.cols * nav.rows);
  const lull = !home && b.lastFire >= 0 && b.hour - b.lastFire >= LULL;
  for (const e of mine) {
    if (e.own) continue;
    // A lull: at the enemy's middle by the whole way there, whatever stands between.
    if (lull && !guardOf(e)) {
      if (!isMoving(e) && sendTo(b, e, foes.x, foes.y)) bound.set(e.id, boundFor(e));
      continue;
    }
    // Far from any enemy: on with its side, each keeping its place in it.
    if (!enemies.some((f) => Math.hypot(f.e.x - e.x, f.e.y - e.y) <= APPROACH)) {
      // A town's holder waits for them in it, some of it on the height beside it.
      if (home) {
        if (b.hour < HILL_HOURS && !isMoving(e) && (e.rule.gun || e.rule.arm === 'at' || (e.rule.arm === 'infantry' && rank.get(e.id)! % 3 === 0))) {
          const from = reach(b, e, LOOK_HOURS);
          const others: Point[] = [];
          for (const [id, p] of bound) if (id !== e.id) others.push(p);
          const here = heightAt(b.land, e.x, e.y);
          let best = -1;
          let bestUp = here + HILL_UP;
          for (let n = 0; n < from.hours.length; n++) {
            if (from.hours[n]! > LOOK_HOURS) continue;
            const x = navX(nav, n);
            const y = navY(nav, n);
            // In its prepared ground, and not out before the town toward the enemy: a gun there is the first thing they meet.
            if (Math.hypot(x - home.x, y - home.y) > WORKS_REACH || (x - home.x) * (side === 0 ? 1 : -1) > HILL_AHEAD || others.some((p) => Math.hypot(p.x - x, p.y - y) < APART)) continue;
            const terrain = kindAt(b.land, x, y);
            if (terrain === Terrain.crossing || deckAt(b.land, x, y) !== null) continue;
            // The height, and the nearer of two alike.
            const up = heightAt(b.land, x, y) - 0.02 * from.hours[n]! + 0.001 * hash01(b.seed, e.id, n);
            if (up > bestUp) {
              bestUp = up;
              best = n;
            }
          }
          if (best >= 0 && sendTo(b, e, navX(nav, best), navY(nav, best), from)) bound.set(e.id, boundFor(e));
        }
        continue;
      }
      // By its place in its side, so that the two sides think alike.
      if (isMoving(e) && (Math.floor(b.hour + 1e-9) + rank.get(e.id)!) % RETHINK !== 0) continue;
      const ux = (foes.x - centre.x) / Math.max(gap, 1e-6);
      const uy = (foes.y - centre.y) / Math.max(gap, 1e-6);
      // Together: the fast do not run on ahead of the side's middle to meet the enemy alone.
      const ahead = (e.x - centre.x) * ux + (e.y - centre.y) * uy;
      const stride = Math.min(STRIDE, Math.max(0, gap - APPROACH * 0.5), Math.max(0, LEAD - ahead));
      if (stride < 0.5) {
        // Its side's middle has come up and it has not (it went round, or came on the field late): to the enemy by the whole way.
        if (gap - APPROACH * 0.5 < 0.5 && !isMoving(e) && sendTo(b, e, foes.x, foes.y)) bound.set(e.id, boundFor(e));
        continue;
      }
      const gx = e.x + ux * stride;
      const gy = e.y + uy * stride;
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
    let bestScore = cut ? -Infinity : score(b, e, now.x, now.y, nowNode, nowHours, enemies, centre, home, prize, guardOf(e)) + (home && Math.hypot(now.x - home.x, now.y - home.y) <= WORKS_REACH ? BETTER_HELD : BETTER);
    for (let n = 0; n < from.hours.length; n++) {
      const h = from.hours[n]!;
      if (h > LOOK_HOURS) continue;
      const x = navX(nav, n);
      const y = navY(nav, n);
      if (others.some((p) => Math.hypot(p.x - x, p.y - y) < APART)) continue;
      const s = score(b, e, x, y, n, h, enemies, centre, home, prize, guardOf(e));
      if (s > bestScore) {
        bestScore = s;
        best = n;
      }
    }
    if (best >= 0 && sendTo(b, e, navX(nav, best), navY(nav, best), from)) bound.set(e.id, boundFor(e));
  }
}

/** A pursuit: each of the winner's that can move and fire goes after the nearest of the beaten it would fire at. */
function chase(b: Battle, side: SideId): void {
  const prey = living(b, side === 0 ? 1 : 0);
  for (const e of living(b, side)) {
    if (e.rule.gun || e.own) continue;
    const now = b.elements[e.focus];
    if (now && !now.out && !now.fled) continue;
    let best: Element | null = null;
    let bestD = Infinity;
    for (const t of prey) {
      if (e.rule.arm === 'infantry' && t.rule.armor > e.rule.piercing) continue;
      const d = Math.hypot(t.x - e.x, t.y - e.y);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    if (best) orderAttack(b, [e.id], best.id);
  }
}
