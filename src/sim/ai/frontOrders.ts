/**
 * The player's front orders (ROADMAP R282, ADR-1213; `World.frontOrders`): to each enemy of the nation played, attack it,
 * hold the line against it, or pull back from it. The army's AI gives the marches (`planNation`): a held front is manned
 * along its line and nothing of it attacks, an attacked one attacks whatever the odds and has the more of the army, and one
 * pulled back from is left. With none the plan is as it was, and so is every other nation's.
 */
import type { World } from '../world';
import { FrontStance } from '../../shared/commands';
import type { PlayerFront } from '../../shared/protocol';
import type { War } from '../wars';
import { PlayerOrderKind } from '../world';
import { wrapDx } from '../systems/elements';
import { frontierOf, frontNeighbours } from '../systems/territory';
import { playerHeld } from './layers';

/** How far back an army falls, in steps over the cells of its own side, from the front it is told to leave. */
export const BACK_CELLS = 8;
/** Days an army falls back after the order; where it stands then, it stands (a front that follows it is fought). */
export const BACK_DAYS = 10;
/** What a front told to attack weighs more than another of the same threat. */
export const ATTACK_WEIGHT = 4;
/** Cells of the line asked for a way before a formation stays where it is. */
const BACK_TRIES = 4;
/** A cell of the line with a formation already bound for it counts as this many cells farther. */
const BACK_SPREAD = 4;

/** The order to front `enemy`, FrontStance.auto with none. */
export const stanceOf = (world: World, enemy: number): FrontStance => world.frontOrders.get(enemy)?.stance ?? FrontStance.auto;

/** Whether nation `n` has an order to any front. */
export const hasFrontOrders = (world: World, n: number): boolean => n !== 0 && n === world.settings.player && world.frontOrders.size > 0;

/** Whether nation `n` is falling back from a front today (its formations in a fight too). */
export function fallsBack(world: World, n: number): boolean {
  if (!hasFrontOrders(world, n)) return false;
  for (const o of world.frontOrders.values()) if (o.stance === FrontStance.back && falling(world, o.since)) return true;
  return false;
}

const falling = (world: World, since: number): boolean => Math.floor(world.tick / 24) - since < BACK_DAYS;

/** The orders to nations no longer at war with the one played are over. */
export function pruneFrontOrders(world: World): void {
  for (const m of [...world.frontOrders.keys()]) if (!world.wars.atWar(world.settings.player, m)) world.frontOrders.delete(m);
}

/**
 * The formations of `n` before the line it falls back to are taken out of the plan (`mine`): each is sent to the line, one in
 * a fight too (a fighting withdrawal, ADR-759), and after BACK_DAYS left where it stands. One of the plan's on the march into the ground given
 * up stops. `ask` gives the march.
 */
export function pullBack(world: World, n: number, mine: number[], ownIds: readonly number[], ask: (id: number, to: number) => boolean): void {
  const stance = new Map([...world.frontOrders].filter(([, o]) => o.stance === FrontStance.back));
  if (stance.size === 0) return;
  const { w, h, controller } = world.cells;
  const loop = world.settings.loopingMap;
  const deep = world.atSize(BACK_CELLS);
  const ours = (m: number): boolean => m === n || (m !== 0 && world.wars.sameSide(m, n));
  // The steps from the front over the side's land; whether an enemy fallen back from still today is at the front's cell.
  const depth = new Map<number, number>();
  let ring: number[] = [];
  const nb: number[] = [];
  let today = false;
  for (const c of frontierOf(world)) {
    if (!ours(controller[c]!)) continue;
    for (const k of frontNeighbours(world, c, nb)) {
      const o = stance.get(controller[k]!);
      if (!o) continue;
      if (!depth.has(c)) ring.push(c);
      depth.set(c, 0);
      if (falling(world, o.since)) today = true;
    }
  }
  if (ring.length === 0) return;
  for (let d = 1; d <= deep; d++) {
    const next: number[] = [];
    const step = (k: number): void => {
      if (depth.has(k) || !ours(controller[k]!)) return;
      depth.set(k, d);
      next.push(k);
    };
    for (const c of ring) {
      const x = c % w;
      const y = (c - x) / w;
      if (y > 0) step(c - w);
      if (y < h - 1) step(c + w);
      if (x > 0) step(c - 1);
      else if (loop) step(c + w - 1);
      if (x < w - 1) step(c + 1);
      else if (loop) step(c - w + 1);
    }
    // A land too narrow for the whole way: its last cells are the line.
    if (next.length === 0) break;
    ring = next;
  }
  const line = ring.sort((a, b) => a - b);
  const lineDepth = depth.get(line[0]!)!;
  const f = world.formations.cols;
  const gone = new Set<number>();
  const load = new Map<number, number>();
  const bound = (id: number): number => (f.moving[id] === 1 ? f.targetCell[id]! : -1);
  for (const id of ownIds) {
    const to = bound(id);
    if (to >= 0 && depth.get(to) === lineDepth) load.set(to, (load.get(to) ?? 0) + 1);
  }
  const free = new Set(mine);
  for (const id of ownIds.slice().sort((a, b) => a - b)) {
    if (world.offLand(id) || f.retreat[id]! > 0 || f.home[id] !== 0 || playerHeld(world, id)) continue;
    const here = Math.floor(f.y[id]!) * w + Math.floor(f.x[id]!);
    // On the land it took from the enemy it leaves: before the line too.
    const at = stance.has(controller[here]!) ? -1 : depth.get(here);
    const to = bound(id);
    const back = to < 0 ? -1 : (depth.get(to) ?? Infinity);
    if (at === undefined || at >= lineDepth) {
      // Behind the line; on the march into the ground given up, it stops.
      if (free.has(id) && to >= 0 && (back < lineDepth || stance.has(controller[to]!))) {
        f.moving[id] = 0;
        world.paths.delete(id);
        world.seaBound.delete(id);
        gone.add(id);
      }
      continue;
    }
    gone.add(id);
    if (!today) continue;
    const bindsBack = to >= 0 && back >= lineDepth && controller[to] !== 0 && ours(controller[to]!);
    if (!bindsBack) {
      const score = (c: number): number => {
        let dx = Math.abs((c % w) - (here % w));
        if (loop && dx > w / 2) dx = w - dx;
        return dx + Math.abs(Math.floor(c / w) - Math.floor(here / w)) + BACK_SPREAD * (load.get(c) ?? 0);
      };
      const asked = new Set<number>();
      let sent = false;
      for (let k = 0; k < BACK_TRIES && !sent; k++) {
        let best = -1;
        let bs = Infinity;
        for (const c of line) {
          const s = asked.has(c) ? Infinity : score(c);
          if (s < bs) [best, bs] = [c, s];
        }
        if (best < 0) break;
        asked.add(best);
        sent = ask(id, best);
        if (sent) load.set(best, (load.get(best) ?? 0) + 1);
      }
      if (!sent) continue;
    }
    // In a fight: it goes on through it, as a march the player gives there.
    if (f.engaged[id] === 1) world.playerOrders.set(id, { kind: PlayerOrderKind.march, until: 0, through: true });
  }
  if (gone.size === 0) return;
  const rest = mine.filter((id) => !gone.has(id));
  mine.length = 0;
  mine.push(...rest);
}

/**
 * A war of the user's making (`War.byHand`: the nation played declared it, God Mode did, or a new game drew it) has the garrisons that a start keeps to their places
 * until its day (`PlayerOrderKind.kept`, ADR-1411; ROADMAP R539, ADR-1433). A replay's arrivals, kept for their stage, are none.
 */
export function callUp(world: World, war: War | null | undefined): void {
  if (!war || world.track || ![...world.playerOrders.values()].some((o) => o.kind === PlayerOrderKind.kept)) return;
  war.byHand = true;
  callGarrisons(world);
}

/**
 * The garrisons called up before their day, asked with the war or the order and each day while it stands. In a war made by hand, on both sides: all of a
 * nation with no war of another making, whose garrisons nothing else holds; of one with others those within BACK_CELLS of a line of its side's with the enemy, for the
 * rest guard it against the others (France's coast in 1805). In any war those of the nation played so near a front it has an order to.
 */
export function callGarrisons(world: World): void {
  const n = world.settings.player;
  const hand = world.wars.list.filter((w) => w.byHand);
  if (world.track || world.playerOrders.size === 0 || (hand.length === 0 && !hasFrontOrders(world, n))) return;
  const f = world.formations.cols;
  const garrisons = new Map<number, number[]>();
  for (const [id, o] of world.playerOrders) {
    if (o.kind !== PlayerOrderKind.kept) continue;
    const of = garrisons.get(f.nation[id]!);
    if (of) of.push(id);
    else garrisons.set(f.nation[id]!, [id]);
  }
  const elsewhere = new Set(world.wars.list.filter((w) => !w.byHand).flatMap((w) => w.sides.flat()));
  for (const m of hand.flatMap((w) => w.sides.flat())) {
    if (elsewhere.has(m)) continue;
    for (const id of garrisons.get(m) ?? []) world.playerOrders.delete(id);
    garrisons.delete(m);
  }
  if (garrisons.size === 0) return;
  const { w, controller } = world.cells;
  const near = world.atSize(BACK_CELLS);
  const nb: number[] = [];
  for (const c of frontierOf(world)) {
    const holder = controller[c]!;
    for (const enemy of new Set(frontNeighbours(world, c, nb).map((k) => controller[k]!))) {
      const at = world.wars.between(holder, enemy);
      if (!at) continue;
      for (const m of at.war.sides[at.side]!) {
        const of = garrisons.get(m);
        if (!of || !(at.war.byHand || (m === n && world.frontOrders.has(enemy)))) continue;
        for (const id of of) {
          const dx = wrapDx(world, f.x[id]!, (c % w) + 0.5);
          const dy = Math.floor(c / w) + 0.5 - f.y[id]!;
          if (dx * dx + dy * dy <= near * near) world.playerOrders.delete(id);
        }
      }
    }
  }
}

/** A front's men are counted in squares of this many cells a side, and those about them (`warPlace`'s). */
const SQUARE = 8;

/**
 * The land fronts of the nation played, one a enemy it touches (its own line; where it has none, the line of a partner its men stand
 * about): the cells, both armies' men about them, the order, and the line's place with the most men. By the cells, the
 * longest first. Reads only.
 */
export function playerFronts(world: World): PlayerFront[] {
  const n = world.settings.player;
  if (n === 0 || world.wars.list.length === 0) return [];
  const { w, controller } = world.cells;
  const loop = world.settings.loopingMap;
  const bw = Math.ceil(w / SQUARE);
  const squareAt = (x: number, y: number): number => Math.floor(y / SQUARE) * bw + Math.floor(x / SQUARE);
  interface Line {
    own: number[];
    partners: number[];
  }
  const lines = new Map<number, Line>();
  const nb: number[] = [];
  for (const c of frontierOf(world)) {
    const holder = controller[c]!;
    const own = holder === n;
    if (!own && !world.wars.sameSide(holder, n)) continue;
    const seen: number[] = [];
    for (const k of frontNeighbours(world, c, nb)) {
      const m = controller[k]!;
      if (seen.includes(m) || !world.wars.atWar(n, m) || (!own && !world.wars.atWar(holder, m))) continue;
      seen.push(m);
      let l = lines.get(m);
      if (!l) lines.set(m, (l = { own: [], partners: [] }));
      l[own ? 'own' : 'partners'].push(c);
    }
  }
  if (lines.size === 0) return [];
  const f = world.formations.cols;
  // By nation, its men by square.
  const men = new Map<number, Map<number, number>>();
  world.formations.forEach((id) => {
    const m = f.nation[id]!;
    if ((m !== n && !lines.has(m)) || world.offLand(id) || world.isFleet(id) || world.isWing(id)) return;
    let by = men.get(m);
    if (!by) men.set(m, (by = new Map()));
    const k = squareAt(f.x[id]!, f.y[id]!);
    by.set(k, (by.get(k) ?? 0) + f.strength[id]!);
  });
  const about = (cells: readonly number[]): Set<number> => {
    const out = new Set<number>();
    for (const c of cells) {
      const k = squareAt(c % w, Math.floor(c / w));
      const sx = k % bw;
      const sy = (k - sx) / bw;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = loop ? (sx + dx + bw) % bw : sx + dx;
          if (x >= 0 && x < bw && sy + dy >= 0) out.add((sy + dy) * bw + x);
        }
      }
    }
    return out;
  };
  const sum = (m: number, squares: Set<number>): number => {
    let t = 0;
    for (const [k, v] of men.get(m) ?? []) if (squares.has(k)) t += v;
    return t;
  };
  const out: PlayerFront[] = [];
  for (const [enemy, l] of lines) {
    const cells = l.own.length > 0 ? l.own : l.partners;
    const squares = about(cells);
    const mine = sum(n, squares);
    if (l.own.length === 0 && mine === 0) continue;
    // The line's cell in the square with the most of both's men, then the lowest.
    let best = cells[0]!;
    let most = -1;
    for (const c of cells) {
      const k = squareAt(c % w, Math.floor(c / w));
      const v = (men.get(n)?.get(k) ?? 0) + (men.get(enemy)?.get(k) ?? 0);
      if (v > most || (v === most && c < best)) [best, most] = [c, v];
    }
    out.push({ enemy, cells: cells.length, mine, theirs: sum(enemy, squares), stance: stanceOf(world, enemy), x: (best % w) + 0.5, y: Math.floor(best / w) + 0.5 });
  }
  return out.sort((a, b) => b.cells - a.cells || a.enemy - b.enemy);
}
