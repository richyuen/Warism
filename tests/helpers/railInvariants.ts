import century from '../../data/tech/century.json' with { type: 'json' };
import { octileKm, stepKm } from '../../src/sim/nav/grid';
import { navOf, type World } from '../../src/sim/world';

// ROADMAP R559, ADR-1464 (as ADR-804 asks of every feature that brings rules): armies by rail, in every LOOK-th hour, held against the file of the inventions and the figures of SPEC §7.8 and
// not against the code's. What counts is the way that an army has made along its route, and not how far its place on the map has shifted: round a bay it goes by the shore, and a new order
// begins in the middle of its cell. Who has made more of it in an hour than his feet, or his horse, could carry him over a plain goes by train:
//   train    over the land of a state that has the railways, that it holds itself and that is at war with none of the army's; where no enemy of the army's stands in the province; and no
//            faster than in LOAD days and another for each RUN km of the whole way (at which a way of less than some 160 km is no shorter than on foot). So the steps of the hour, on foot
//            where no train goes and by train where one does, come to an hour at the most. In an hour land changes hands and a war begins, before the march or after it: a train may go where
//            one may as the hour opened or as it ended;
//   places   no more formations of one state at a time than AT_ONCE.

const LOOK = 6;
/** Of a day's hours an army marches so many (`MARCH_DUTY`). */
const DUTY = 0.3;
const LOAD = 5;
const RUN = 400;
const AT_ONCE = 10;
/** For what is lost in rounding: how far a step is done is kept in single precision. */
const SLACK = 1.02;
const RAILWAYS = century.techs.findIndex((t) => 'rail' in t);

interface Was {
  /** Of each formation on the march: its route, the step of it that it is on, how much of that is done, and how far its whole way goes. */
  at: Map<number, readonly [route: Int32Array, step: number, done: number, way: number]>;
  there: ReadonlyMap<number, ReadonlySet<number>>;
  foes: ReadonlyMap<number, ReadonlySet<number>>;
}
type Land = readonly [owner: ArrayLike<number>, controller: ArrayLike<number>];

/** By province, the nations with an army on land in it. */
function armiesIn(w: World): Map<number, Set<number>> {
  const there = new Map<number, Set<number>>();
  for (const id of w.formations.ids()) {
    if (w.offLand(id)) continue;
    const p = w.cells.province[cellAt(w, id)]!;
    const l = there.get(p) ?? new Set();
    there.set(p, l.add(w.formations.cols.nation[id]!));
  }
  return there;
}
/** By nation, whom it is at war with. */
function foesOf(w: World): Map<number, Set<number>> {
  const foes = new Map<number, Set<number>>();
  for (const x of w.wars.list)
    for (const k of [0, 1] as const)
      for (const n of x.sides[k]) {
        const l = foes.get(n) ?? new Set();
        for (const m of x.sides[1 - k]!) l.add(m);
        foes.set(n, l);
      }
  return foes;
}
/** The steps that formation `id` has made on its route since it was `done` of step `from`: each one's cell, and the km of it. */
function made(w: World, id: number, [route, from, done]: readonly [route: Int32Array, step: number, done: number, way: number]): [cell: number, km: number][] {
  const f = w.formations.cols;
  const { grid } = navOf(w);
  const out: [number, number][] = [];
  for (let k = from; k <= f.pathStep[id]! && k + 1 < route.length; k++) {
    const part = (k === f.pathStep[id] ? f.stepFrac[id]! : 1) - (k === from ? done : 0);
    const [a, b] = [route[k]!, route[k + 1]!];
    const [ay, by] = [Math.floor(a / grid.w), Math.floor(b / grid.w)];
    if (part > 0) out.push([b, part * stepKm(grid, Math.min(ay, by), (b % grid.w) - (a % grid.w), by - ay)]);
  }
  return out;
}
function cellAt(w: World, id: number): number {
  const f = w.formations.cols;
  return Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!);
}

export class RailBook {
  private was: Was | null = null;
  private land: [owner: Uint16Array, controller: Uint16Array] | null = null;
  /** The most of one state's that went at a time, and how many trains were seen. */
  most = 0;
  seen = 0;
  constructor(private readonly tag: (n: number) => string) {}

  private has(w: World, n: number): boolean {
    return n !== 0 && ((w.nations.cols.tech0[n]! >>> RAILWAYS) & 1) === 1;
  }

  /** Before an hour. */
  open(w: World): void {
    this.was = null;
    if (!w.warfare || RAILWAYS < 0 || w.tick % LOOK !== 0) return;
    const c = w.formations.cols;
    const { grid } = navOf(w);
    const at: Was['at'] = new Map();
    for (const id of w.formations.ids()) {
      const route = w.paths.get(id);
      if (route && c.moving[id] === 1 && c.retreat[id] === 0 && !w.offLand(id)) at.set(id, [route, c.pathStep[id]!, c.stepFrac[id]!, octileKm(grid, c.originCell[id]!, c.targetCell[id]!)]);
    }
    this.land ??= [new Uint16Array(w.cells.owner.length), new Uint16Array(w.cells.owner.length)];
    this.land[0].set(w.cells.owner);
    this.land[1].set(w.cells.controller);
    this.was = { at, there: armiesIn(w), foes: foesOf(w) };
  }

  /** Why no train goes for an army of nation `n` over cell `c`, as things stand in `land`, `there` and `foes`; none: one may. */
  private whyNot(w: World, n: number, c: number, [owner, controller]: Land, { there, foes }: Pick<Was, 'there' | 'foes'>): string | undefined {
    const o = owner[c]!;
    if (!this.has(w, o)) return `over ${this.tag(o)}'s land, which has no railways`;
    if (controller[c] !== o) return `over ${this.tag(o)}'s land, which ${this.tag(controller[c]!)} holds`;
    if (foes.get(n)?.has(o)) return `over the land of ${this.tag(o)}, its enemy`;
    for (const m of there.get(w.cells.province[c]!) ?? []) if (foes.get(n)?.has(m)) return `where ${this.tag(m)}'s army stands`;
    return undefined;
  }

  /** After it: the lines the hour broke. */
  check(w: World): string[] {
    const { was, land, tag } = this;
    this.was = null;
    if (!was || !land) return [];
    const out: string[] = [];
    const f = w.formations.cols;
    const riding = new Map<number, number>();
    let now: Pick<Was, 'there' | 'foes'> | undefined;
    for (const [id, at] of was.at) {
      // (Not who was given another route in the hour, or is there.)
      if (!w.formations.has(id) || w.paths.get(id) !== at[0] || w.offLand(id) || f.retreat[id] !== 0) continue;
      const rule = w.rules!.templates[f.template[id]!]!;
      const pace = rule.speedKmh * DUTY * Math.max(1, ...rule.terrainSpeed);
      const steps = made(w, id, at);
      const km = steps.reduce((sum, [, k]) => sum + k, 0);
      if (km <= pace * SLACK) continue;
      const n = f.nation[id]!;
      riding.set(n, (riding.get(n) ?? 0) + 1);
      this.seen++;
      const way = at[3];
      const rail = way / (24 * (LOAD + way / RUN));
      let hours = 0;
      let why: string | undefined;
      for (const [c, k] of steps) {
        let not = this.whyNot(w, n, c, land, was);
        if (not !== undefined) not = this.whyNot(w, n, c, [w.cells.owner, w.cells.controller], (now ??= { there: armiesIn(w), foes: foesOf(w) }));
        hours += k / (not === undefined ? Math.max(pace, rail) : pace);
        why ??= not;
      }
      if (hours > SLACK) out.push(`train: ${tag(n)}'s formation ${id} made ${km.toFixed(1)} km of its way in an hour ${why ?? 'faster than a train goes'}`);
    }
    for (const [n, k] of riding) {
      this.most = Math.max(this.most, k);
      if (k > AT_ONCE) out.push(`places: ${k} of ${tag(n)}'s formations went by train at a time`);
    }
    return out;
  }
}
