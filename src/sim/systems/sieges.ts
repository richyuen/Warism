/**
 * The sieges of a time of fortresses (ROADMAP R528, ADR-1418, SPEC §7.8). What a fortress is to who is in it and to who passes it: `src/sim/fortresses.ts`.
 *
 * Every STEP hours it is counted who stands before each fortress in a war of its holder's: the men of its enemies' formations within RING_CELLS of it over land, and of no other of
 * their enemies' nearer (Mantua, Peschiera, Verona and Legnago stand 30 km apart), that are in order (SIEGE_ORDER), in no fight, not on the way back from one, and not on the
 * march past it: one on the march is bound for the fortress, or its way leads through it and it can go no further. And who is inside: its own garrison, and the formations in
 * its works.
 *  - With as many before it as inside it is invested, and a siege goes on (`World.sieges`), led by the nation with the most men there.
 *  - Its time runs out by the faster of two clocks (`spentADay`). The guns': its `holds` days with GUNS_AT times as many before it as inside, the longer the fewer they
 *    are, and never with no more than that. Hunger's: STORES times those days for its garrison alone; formations inside eat of the same stores, which last half as long
 *    with MOUTHS times its garrison's men, and a quarter at the least. A port that the enemy's ships do not blockade never goes hungry; and one that stands in the sea (`sea`,
 *    ROADMAP R536) is not brought down by guns either while ships come to it: Cádiz stood 931 days so, Gibraltar 1,324. Rifled guns are faster (`Warfare.siegeOf`, ROADMAP R559).
 *  - With fewer before it than inside the work rests, and what was done is made good at the guns' pace; after RAISED_HOURS of that the siege is over.
 *  - Its time gone, it falls to the nation that leads: the works are the taker's, or their owner's freed by it (`takerOf`), and whoever is in them lays down his arms. An
 *    army lost so weighs in the war as one beaten in a battle does (`War.routs`).
 *  - It is over with the war of who leads it, and when the fortress changes hands otherwise.
 *
 * Told: that it goes on, once it has lasted TOLD_HOURS and there are enough before it (`SiegeBegan`); that the fortress fell (`FortressFell`), or that the siege, told of before, was raised
 * (`SiegeRaised`); with whose it was, its days and the men in it in the row after (`SiegeToll`). One that a peace ends is told by the peace.
 */
import { EventKind } from '../../shared/events';
import { holderOf, ofHolder, worksAt, worksOf, type Fortress, type Siege } from '../fortresses';
import { FlipCause, type World } from '../world';
import { cellDist, destroyFormation } from './elements';
import { blockadedPorts } from './seaControl';
import { takerOf } from './territory';

/** Hours between two counts. */
export const STEP = 6;
export const GUNS_AT = 3;
export const STORES = 2;
export const MOUTHS = 4;
/** The most that those inside shorten a fortress's stores by. */
export const MOUTHS_MOST = 4;
export const RAISED_HOURS = 72;
export const TOLD_HOURS = 72;
export const SIEGE_ORDER = 0.3;

/** What stands before a fortress and in it. */
export interface Before {
  /** The men before it, by nation, in all, and the nation that has the most of them (0: nobody there). */
  of: Map<number, number>;
  men: number;
  by: number;
  /** The men in it, garrison and all, and the formations. */
  inside: number;
  ids: number[];
}

/** Who stands before each fortress and who in it (the head of this file), of the fortresses with anyone there. */
export function beforeAll(world: World): Map<Fortress, Before> {
  const out = new Map<Fortress, Before>();
  const { forts } = world;
  if (!forts) return out;
  const nations = world.wars.nations();
  if (nations.size === 0) return out;
  const f = world.formations.cols;
  const { w } = world.cells;
  const at = (x: Fortress): Before => {
    let b = out.get(x);
    if (!b) out.set(x, (b = { of: new Map(), men: 0, by: 0, inside: x.garrison, ids: [] }));
    return b;
  };
  world.formations.forEach((id) => {
    const n = f.nation[id]!;
    if (!nations.has(n) || world.offLand(id)) return;
    const c = Math.floor(f.y[id]!) * w + (((Math.floor(f.x[id]!) % w) + w) % w);
    let [front, near]: [Fortress | undefined, number] = [undefined, Infinity];
    for (const x of forts.before(world, c)) {
      const of = holderOf(world, x);
      if (world.wars.atWar(n, of)) {
        const d = cellDist(world, f.x[id]!, f.y[id]!, (x.cell % w) + 0.5, Math.floor(x.cell / w) + 0.5);
        if (d < near) [front, near] = [x, d];
      } else if (nations.has(of) && worksAt(world, c) === x && ofHolder(world, n, of)) {
        const b = at(x);
        b.ids.push(id);
        b.inside += f.strength[id]!;
      }
    }
    if (!front || f.retreat[id] !== 0 || f.engaged[id] === 1 || f.org[id]! < SIEGE_ORDER) return;
    if (f.moving[id] === 1 && worksAt(world, f.targetCell[id]!) !== front && worksAt(world, world.paths.get(id)?.[f.pathStep[id]! + 1] ?? -1) !== front) return;
    const b = at(front);
    b.men += f.strength[id]!;
    b.of.set(n, (b.of.get(n) ?? 0) + f.strength[id]!);
  });
  for (const b of out.values()) for (const [n, m] of [...b.of].sort((p, q) => p[0] - q[0])) if (b.by === 0 || m > b.of.get(b.by)!) b.by = n;
  return out;
}

/** The share of its time that a day takes from fortress `f` with `men` before it and `inside` in it; `fed`: ships come to it; `rifled`: how many times as fast the guns before it are (`Warfare.siegeOf`). */
export function spentADay(f: Pick<Fortress, 'holds' | 'garrison' | 'sea'>, men: number, inside: number, fed: boolean, rifled = 1): number {
  const guns = f.sea && fed ? 0 : rifled * Math.min(1, Math.max(0, (men / inside - 1) / (GUNS_AT - 1)));
  const mouths = Math.min(MOUTHS_MOST, 1 + (inside - f.garrison) / (MOUTHS * f.garrison));
  return Math.max(guns, fed ? 0 : mouths / STORES) / f.holds;
}

/** Whether ships come to fortress `f`: it has a port in its works that no enemy blockades (`shut`: `blockadedPorts`). */
export function fedBySea(world: World, f: Fortress, shut: Uint8Array): boolean {
  return world.ports.some((p, i) => shut[i] !== 1 && (p.cell === f.cell || worksAt(world, p.cell) === f));
}

/** Every STEP hours, after the hour's battles and before the land turns: the sieges (the head of this file). */
export function siegeSystem(world: World): void {
  const { forts } = world;
  if (!forts || world.tick % STEP !== 0 || (world.sieges.length === 0 && world.wars.list.length === 0)) return;
  const there = beforeAll(world);
  // Those of a fortress that changed hands otherwise, or is no more, are over; and one whose leader is out of the war, but where another is before it, who leads it from now.
  if (world.sieges.length > 0) {
    world.sieges = world.sieges.filter((s) => {
      const f = forts.byId(world, s.fort);
      if (!f || holderOf(world, f) !== s.of) return false;
      if (!world.wars.atWar(s.of, s.by)) s.by = there.get(f)?.by ?? 0;
      return s.by !== 0;
    });
  }
  let shut: Uint8Array | undefined;
  for (const f of forts.of(world)) {
    const s = world.sieges.find((x) => x.fort === f.id);
    const b = there.get(f);
    if (!s && !b) continue;
    const of = holderOf(world, f);
    const enough = b !== undefined && b.by !== 0 && b.men >= b.inside;
    if (!s) {
      if (enough) world.sieges.push({ fort: f.id, of, by: b.by, since: world.tick, last: world.tick, spent: 0, told: false });
      continue;
    }
    if (enough) {
      s.last = world.tick;
      s.by = b.by;
      world.wars.stir([s.by, s.of], world.tick); // R544
      shut ??= blockadedPorts(world);
      s.spent += (spentADay(f, b.men, b.inside, fedBySea(world, f, shut), world.warfare?.siegeOf(world, s.by)) * STEP) / 24;
      if (s.spent >= 1) {
        falls(world, f, s, b);
        continue;
      }
    } else {
      s.spent = Math.max(0, s.spent - STEP / 24 / f.holds);
      if (world.tick - s.last >= RAISED_HOURS) {
        world.sieges = world.sieges.filter((x) => x !== s);
        if (s.told) tell(world, EventKind.SiegeRaised, f, s, b?.inside ?? f.garrison);
        continue;
      }
    }
    if (enough && !s.told && world.tick - s.since >= TOLD_HOURS) {
      s.told = true;
      tell(world, EventKind.SiegeBegan, f, s, b?.inside ?? f.garrison);
    }
  }
}

/**
 * A siege as it stands: the men before it and in it, and the days until it falls at this pace; -1 while too few are before it; while ships feed it and it makes no way for
 * that, -2 where no more men are before it than in it, -3 where more are and it stands in the sea.
 */
export interface SiegeNow {
  s: Siege;
  f: Fortress;
  men: number;
  inside: number;
  left: number;
}

/** The sieges that go on, for who shows them. */
export function siegesNow(world: World): SiegeNow[] {
  if (!world.forts || world.sieges.length === 0) return [];
  const there = beforeAll(world);
  const shut = blockadedPorts(world);
  return world.sieges.flatMap((s) => {
    const f = world.forts!.byId(world, s.fort);
    if (!f) return [];
    const b = there.get(f);
    const [men, inside] = [b?.men ?? 0, b?.inside ?? f.garrison];
    const pace = men >= inside ? spentADay(f, men, inside, fedBySea(world, f, shut), world.warfare?.siegeOf(world, s.by)) : 0;
    return [{ s, f, men, inside, left: pace > 0 ? Math.max(0, 1 - s.spent) / pace : men > inside ? -3 : men === inside ? -2 : -1 }];
  });
}

/** Tells of siege `s` of fortress `f` with `men` in it. */
function tell(world: World, kind: EventKind, f: Fortress, s: Siege, men: number): void {
  world.out.emit(world.tick, kind, f.id, s.by, ...world.cellPoint(f.cell));
  world.out.emit(world.tick, EventKind.SiegeToll, s.of, s.by, Math.round((world.tick - s.since) / 24), men);
}

/** Fortress `f` falls to who leads siege `s`. */
function falls(world: World, f: Fortress, s: Siege, b: Before): void {
  const fc = world.formations.cols;
  const nc = world.nations.cols;
  const at = world.wars.between(s.of, s.by);
  const side = at?.war.sides[1].includes(s.of) ? 1 : 0;
  let army = 0;
  if (at) world.formations.forEach((id) => void (!world.offLand(id) && at.war.sides[side].includes(fc.nation[id]!) && (army += fc.strength[id]!)));
  const works = worksOf(world, f);
  let here = f.garrison;
  nc.casualties[s.of] = nc.casualties[s.of]! + f.garrison;
  for (const id of b.ids) {
    here += fc.strength[id]!;
    nc.casualties[fc.nation[id]!] = nc.casualties[fc.nation[id]!]! + fc.strength[id]!;
    destroyFormation(world, id);
  }
  if (at) (at.war.routs ??= [0, 0])[side]! += here / (army + f.garrison);
  for (const c of works) world.setController(c, takerOf(world, s.by, c), false, FlipCause.battle);
  world.sieges = world.sieges.filter((x) => x !== s);
  tell(world, EventKind.FortressFell, f, s, here);
}
