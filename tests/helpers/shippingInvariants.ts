import { capitalCell } from '../../src/sim/systems/capitals';
import { fleetPower } from '../../src/sim/systems/seaControl';
import { AiLayer, aiRuns } from '../../src/sim/ai/layers';
import { navOf, type World } from '../../src/sim/world';
import { EUROPE, type OldWorld } from './europeFiles';

// ROADMAP R535, ADR-1425 (as ADR-804 asks of every feature that brings rules): what a nation ships in a time with rules for it (`Warfare.landings`), hour by hour, held against
// the scenario's file and not against the world's copy of it. Looked at as men of a nation whose armies the AI leads go aboard at home; an order to the ships is some days old by
// then, so against the best of the last DAYS days.
//   shipped  with them its men over the sea (aboard, or ashore on another land than its capital's that is not its own) are no more than the file's `abroad` of its army;
//   weaker   it had, with those that fight beside it, warships of the file's `fleet` times its enemies' on one of those days.

const DAYS = 21;
/** What replacements add to the men over the sea, and an army loses at home, in the days an order takes. */
const SLACK = 1.1;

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
  }

  /** After it. */
  check(w: World): string[] {
    if (!this.rules || !w.warfare || w.embarked.size === 0) return [];
    const c = w.formations.cols;
    const went = new Set<number>();
    for (const [id, e] of w.embarked) if (!this.aboard.has(id) && c.nation[id] === c.nation[e.fleet] && aiRuns(w, c.nation[id]!, AiLayer.army) && !this.away.has(id)) went.add(c.nation[id]!);
    const out: string[] = [];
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
