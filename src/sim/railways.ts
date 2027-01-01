/**
 * Armies by rail (ROADMAP R559, SPEC §7.8), in a world whose table of inventions has the railways (`TechRule.rail`: 1848).
 *
 * A land formation on the march goes by train over the land of a state that has them: over its own, and over that of one whose land it may cross. Not over land that is held by another than
 * whose it is (who takes a land finds its bridges down and its engines gone), and not through a province where an enemy of the formation's nation stands: the trains stop short of the front.
 *
 * What a train is worth is a matter of how far one goes, and of how many go. A division takes LOAD days to be loaded, to wait for its turn on the line and to form up again behind it, and runs
 * RUN km a day: so 500 km are six days and not seventeen, 1,000 km a week and not five, and of 150 km nobody is the sooner there (WORTH). `railKmPerHour` is that over the whole way, by its
 * length as the crow flies. And a state's lines carry AT_ONCE of its formations at a time: the others march, as they did, until there is a place. That is 1866, when Prussia brought 285,000 men
 * over five lines to Bohemia's border in 25 days: 36 divisions of the game's, two on each line at a time, in four turns of six days (19 in all for 740 km, as who waits marches meanwhile).
 */
import { navOf, type World } from './world';
import { octileKm } from './nav/grid';

/** The days a division needs beside its run: loading, its turn on the line, forming up again. */
export const LOAD = 5;
/** The km that a train of soldiers runs in a day, its halts with it. */
export const RUN = 400;
/** The km of a way from which on a train is the faster. */
export const WORTH = 160;
/** How many formations of a state its lines carry at a time. */
export const AT_ONCE = 10;

/** The pace by rail of a way of `km`, km an hour, all told. */
export const railKmPerHour = (km: number): number => km / (24 * (LOAD + km / RUN));

/** Which formations go by train over which land, and how fast (this file's head); made for one hour and thrown away: it reads who stands where. */
export class Rails {
  private readonly bit: number;
  /** By province, the nations with a formation on land there; made when first asked for. */
  private there: Map<number, Set<number>> | undefined;
  /** The formations that have a place on a train; made when first asked for. */
  private seats: Set<number> | undefined;

  constructor(private readonly world: World) {
    this.bit = world.warfare ? (world.rules?.techs.findIndex((t) => t.rail) ?? -1) : -1;
  }

  /** Whether nation `n` has railways. */
  has(n: number): boolean {
    return this.bit >= 0 && ((this.world.nations.cols.tech0[n]! >>> this.bit) & 1) === 1;
  }

  /** The km an hour that formation `id` makes over cell `b` of its way by rail; 0: no train takes it there. */
  pace(id: number, b: number): number {
    if (!this.runs(id, b)) return 0;
    const km = this.way(id);
    return km >= WORTH && this.seated().has(id) ? railKmPerHour(km) : 0;
  }

  /** Whether trains that formation `id` may take run over cell `b`. */
  private runs(id: number, b: number): boolean {
    if (this.bit < 0) return false;
    const { cells, formations, wars } = this.world;
    const n = cells.owner[b]!;
    const own = formations.cols.nation[id]!;
    if (n === 0 || cells.controller[b] !== n || !this.has(n) || wars.atWar(own, n)) return false;
    for (const m of this.in(cells.province[b]!)) if (wars.atWar(own, m)) return false;
    return true;
  }

  /** The km of formation `id`'s whole way, as the crow flies. */
  private way(id: number): number {
    const f = this.world.formations.cols;
    return octileKm(navOf(this.world).grid, f.originCell[id]!, f.targetCell[id]!);
  }

  private at(id: number): number {
    const f = this.world.formations.cols;
    const { w } = this.world.cells;
    return Math.floor(f.y[id]!) * w + (((Math.floor(f.x[id]!) % w) + w) % w);
  }

  /** Of each state the AT_ONCE that have come the farthest on a way that a train is worth: so who has a place keeps it to the end, and who marches meanwhile has the next that is free. */
  private seated(): ReadonlySet<number> {
    if (this.seats) return this.seats;
    const { world } = this;
    const f = world.formations.cols;
    const { grid } = navOf(world);
    const of = new Map<number, [id: number, done: number][]>();
    world.formations.forEach((id) => {
      if (f.moving[id] !== 1 || f.retreat[id] !== 0 || world.offLand(id)) return;
      const next = world.paths.get(id)?.[f.pathStep[id]! + 1];
      if (next === undefined || this.way(id) < WORTH || !this.runs(id, next)) return;
      const l = of.get(f.nation[id]!) ?? [];
      l.push([id, octileKm(grid, f.originCell[id]!, this.at(id))]);
      of.set(f.nation[id]!, l);
    });
    this.seats = new Set();
    for (const l of of.values()) {
      if (l.length > AT_ONCE) l.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      for (const [id] of l.slice(0, AT_ONCE)) this.seats.add(id);
    }
    return this.seats;
  }

  private in(p: number): ReadonlySet<number> {
    if (!this.there) {
      this.there = new Map();
      const { world } = this;
      const f = world.formations.cols;
      world.formations.forEach((id) => {
        if (world.offLand(id)) return;
        const q = world.cells.province[this.at(id)]!;
        const l = this.there!.get(q);
        if (l) l.add(f.nation[id]!);
        else this.there!.set(q, new Set([f.nation[id]!]));
      });
    }
    return this.there.get(p) ?? NOBODY;
  }
}
const NOBODY: ReadonlySet<number> = new Set();
