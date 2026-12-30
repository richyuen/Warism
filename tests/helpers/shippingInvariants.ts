import { capitalCell } from '../../src/sim/systems/capitals';
import { fleetPower, seaHolder } from '../../src/sim/systems/seaControl';
import { frontierOf } from '../../src/sim/systems/territory';
import { AiLayer, aiRuns, playerHeld } from '../../src/sim/ai/layers';
import { navOf, portSeaOf, seaOf, type World } from '../../src/sim/world';
import { EUROPE, type OldWorld } from './europeFiles';

// ROADMAP R535, ADR-1425 (as ADR-804 asks of every feature that brings rules): what a nation ships in a time with rules for it (`Warfare.landings`), hour by hour, held against
// the scenario's file and not against the world's copy of it. Looked at as men of a nation whose armies the AI leads go aboard at home; an order to the ships is some days old by
// then, so against the best of the last DAYS days.
//   shipped  with them its men over the sea (aboard, or ashore on another land than its capital's that is not its own) are no more than the file's `abroad` of its army;
//   weaker   it had, with those that fight beside it, warships of the file's `fleet` times its enemies' on one of those days.
// And of where they are (ROADMAP R563, ADR-1451):
//   crowd    who goes aboard for a place his side holds is wanted on that land: with him his nation's men there are no more than the file's `enough` times the enemy's, those in his
//            fortresses too, of that morning;
//   stranded nobody over the sea with no order to keep his place stands STRANDED days on a land without an enemy, while his nation has no front of its own and the stronger fleet, and
//            a friend has a front on another land with a harbour open to them.

const DAYS = 21;
/** What replacements add to the men over the sea, and an army loses at home, in the days an order takes. */
const SLACK = 1.1;
/** Half a year; looked at every EVERY days. */
const STRANDED = 180;
const EVERY = 10;

/** Whether formation `id` stands on another land than its nation's capital, and one that is not its nation's. */
function abroad(w: World, id: number): boolean {
  const c = w.formations.cols;
  const n = c.nation[id]!;
  const at = Math.floor(c.y[id]!) * w.cells.w + Math.floor(c.x[id]!);
  const { component } = navOf(w).grid;
  return component[at] !== component[capitalCell(w, n)] && w.cells.owner[at] !== n;
}

export class ShippingBook {
  private aboard = new Set<number>();
  /** Who stood over the sea as the day began: such a one goes aboard for home. */
  private away = new Set<number>();
  /** By nation at war, of each of the last DAYS days: its army, and whether its fleet was the weaker. */
  private readonly days = new Map<number, { men: number; weaker: boolean }[]>();
  /** By nation at war and land, its enemies' men there this morning, those of their fortresses too. */
  private readonly foes = new Map<number, Map<number, number>>();
  /** By formation over the sea where it has nobody to fight, the day since when a friend has. */
  private readonly idle = new Map<number, number>();
  private readonly told = new Set<number>();
  private lines: string[] = [];
  /** The largest share of an army over the sea as men went aboard, for the tools. */
  most = 0;
  private readonly rules: (typeof EUROPE)[OldWorld]['warfare']['landings'];
  constructor(
    private readonly tag: (n: number) => string,
    start: OldWorld = '1848',
  ) {
    this.rules = EUROPE[start].warfare.landings;
  }

  /** Before an hour; at a day's start the armies and the fleets. */
  open(w: World): void {
    if (!this.rules || !w.warfare) return;
    this.aboard = new Set(w.embarked.keys());
    if (w.tick % 24 !== 0) return;
    const c = w.formations.cols;
    const [men, power] = [new Map<number, number>(), new Map<number, number>()];
    this.away.clear();
    w.formations.forEach((id) => {
      if (w.isWing(id)) return;
      if (!w.offLand(id) && abroad(w, id)) this.away.add(id);
      const [of, x] = w.isFleet(id) ? [power, fleetPower(w, id)] : [men, c.strength[id]!];
      of.set(c.nation[id]!, (of.get(c.nation[id]!) ?? 0) + x);
    });
    const fighting = w.wars.nations();
    for (const n of [...this.days.keys()]) if (!fighting.has(n)) this.days.delete(n);
    for (const n of fighting) {
      const sum = (of: (m: number) => boolean): number => [...power].reduce((s, [m, x]) => s + (of(m) ? x : 0), 0);
      const l = this.days.get(n) ?? [];
      l.push({ men: men.get(n) ?? 0, weaker: sum((m) => m === n || w.wars.sameSide(n, m)) < this.rules.fleet * sum((m) => w.wars.atWar(n, m)) });
      this.days.set(n, l.slice(-DAYS));
    }
    this.foes.clear();
    for (const n of fighting) if (aiRuns(w, n, AiLayer.army)) this.foes.set(n, this.facing(w, n));
    if ((w.tick / 24) % EVERY === 0) this.lookForStranded(w);
  }

  /** By land, the men of the enemies of nation `n` there, those of their fortresses too. */
  private facing(w: World, n: number): Map<number, number> {
    const c = w.formations.cols;
    const { component } = navOf(w).grid;
    const out = new Map<number, number>();
    const add = (land: number, men: number): void => void out.set(land, (out.get(land) ?? 0) + men);
    w.formations.forEach((id) => {
      if (w.isFleet(id) || w.isWing(id) || w.offLand(id) || !w.wars.atWar(n, c.nation[id]!)) return;
      add(component[Math.floor(c.y[id]!) * w.cells.w + Math.floor(c.x[id]!)]!, c.strength[id]!);
    });
    for (const f of w.forts?.of(w) ?? []) if (w.wars.atWar(n, w.cells.controller[f.cell]!)) add(component[f.cell]!, f.garrison);
    return out;
  }

  /** The lands where a friend of nation `n` has a front with an enemy of both, and a harbour that takes its ships; undefined where it has a front of its own. */
  private needed(w: World, n: number): Set<number> | undefined {
    const { controller, w: width } = w.cells;
    const { component } = navOf(w).grid;
    const out = new Set<number>();
    for (const k of frontierOf(w)) {
      const a = controller[k]!;
      if (a === 0 || (a !== n && (out.has(component[k]!) || !w.wars.sameSide(n, a)))) continue;
      for (const q of [k - 1, k + 1, k - width, k + width]) {
        const b = controller[q] ?? 0;
        if (b === 0 || !w.wars.atWar(n, b) || (a !== n && !w.wars.atWar(a, b))) continue;
        if (a === n) return undefined;
        out.add(component[k]!);
      }
    }
    const water = portSeaOf(w);
    const { zoneOf } = seaOf(w);
    const takes = (p: { cell: number }, i: number): boolean => {
      const of = controller[p.cell]!;
      const sea = water[i]! < 0 ? 0 : seaHolder(w, zoneOf[water[i]!]!);
      return water[i]! >= 0 && (of === n || w.wars.sameSide(n, of)) && (sea === 0 || !w.wars.atWar(n, sea));
    };
    return new Set([...out].filter((land) => w.ports.some((p, i) => component[p.cell] === land && takes(p, i))));
  }

  private lookForStranded(w: World): void {
    const c = w.formations.cols;
    const { component } = navOf(w).grid;
    const day = w.tick / 24;
    const still = new Set<number>();
    for (const n of new Set([...this.away].map((id) => c.nation[id]!))) {
      const foes = this.foes.get(n);
      if (!foes || this.days.get(n)!.at(-1)!.weaker) continue;
      const lands = this.needed(w, n);
      if (!lands || lands.size === 0) continue;
      const by = new Map<number, number>();
      for (const id of this.away) {
        const land = component[Math.floor(c.y[id]!) * w.cells.w + Math.floor(c.x[id]!)]!;
        if (c.nation[id] !== n || lands.has(land) || foes.has(land) || playerHeld(w, id)) continue;
        still.add(id);
        const since = this.idle.get(id) ?? day;
        this.idle.set(id, since);
        if (day - since < STRANDED || this.told.has(id)) continue;
        this.told.add(id);
        by.set(land, (by.get(land) ?? 0) + c.strength[id]!);
      }
      for (const [land, men] of by) this.lines.push(`stranded: ${Math.round(men)} men of ${this.tag(n)} have stood ${STRANDED} days on land ${land} with no enemy on it, while a friend fights elsewhere`);
    }
    for (const id of [...this.idle.keys()]) {
      if (still.has(id)) continue;
      this.idle.delete(id);
      this.told.delete(id);
    }
  }

  /** After it. */
  check(w: World): string[] {
    const out = this.lines;
    this.lines = [];
    if (!this.rules || !w.warfare || w.embarked.size === 0) return out;
    const c = w.formations.cols;
    const { component } = navOf(w).grid;
    const went = new Set<number>();
    /** By nation, the lands of a place of its side's that men went aboard for. */
    const to = new Map<number, Set<number>>();
    for (const [id, e] of w.embarked) {
      const n = c.nation[id]!;
      if (this.aboard.has(id) || n !== c.nation[e.fleet] || !aiRuns(w, n, AiLayer.army)) continue;
      if (!this.away.has(id)) went.add(n);
      const of = w.cells.controller[e.target]!;
      if (component[e.target] !== component[capitalCell(w, n)] && w.cells.owner[e.target] !== n && (of === n || w.wars.sameSide(n, of))) (to.get(n) ?? to.set(n, new Set()).get(n)!).add(component[e.target]!);
    }
    for (const [n, lands] of to) {
      for (const land of lands) {
        let mine = 0;
        w.formations.forEach((id) => {
          if (c.nation[id] !== n || w.isFleet(id) || w.isWing(id)) return;
          if (component[w.embarked.get(id)?.target ?? Math.floor(c.y[id]!) * w.cells.w + Math.floor(c.x[id]!)] === land) mine += c.strength[id]!;
        });
        const foes = this.foes.get(n)?.get(land) ?? 0;
        if (this.foes.has(n) && mine > SLACK * this.rules.enough * foes) out.push(`crowd: ${this.tag(n)} has ${Math.round(mine)} men on land ${land} and on the way to it, where ${Math.round(foes)} of its enemies are`);
      }
    }
    for (const n of went) {
      const days = this.days.get(n);
      if (!days) continue; // at peace: its men sail home
      let over = 0;
      w.formations.forEach((id) => {
        if (c.nation[id] === n && !w.isFleet(id) && !w.isWing(id) && (w.embarked.has(id) || (!w.offLand(id) && abroad(w, id)))) over += c.strength[id]!;
      });
      const share = over / Math.max(1, ...days.map((d) => d.men));
      this.most = Math.max(this.most, share);
      if (share > SLACK * this.rules.abroad) out.push(`shipped: ${this.tag(n)} has ${Math.round(over)} men over the sea, ${Math.round(100 * share)} % of its army`);
      if (days.length === DAYS && days.every((d) => d.weaker)) out.push(`weaker: men of ${this.tag(n)} went aboard, whose enemies had the stronger fleet for ${DAYS} days`);
    }
    return out;
  }
}
