/**
 * Pledges that are given or run out in the course of a game (ROADMAP R555, SPEC §7.8): of the guarantees of a scenario's file (`diplomacy.json`) those with a span of years `from` or `until`.
 * The powers that had signed for Belgium in 1839 stood together until the Crimean War, and what each would still do for it in 1866 nobody could say; so the year is the seed's draw, and whether one
 * that is to come is ever given at all (`ever`). There is no state here: what holds is `Alliances.guarantees`, as any pledge, and the start has all but those that are to come.
 */
import { dateOfTick, isMonthStart } from '../shared/calendar';
import { EventKind, PledgeNews } from '../shared/events';
import { AiLayer, aiRuns } from './ai/layers';
import { hash32, hashToUnit } from './core/hash';
import type { DiplomacyFile } from './data/schemas';
import { pledgeVoid } from './unions';
import type { World } from './world';

const SALT_PLEDGE = 0x1839;
const MONTHS = 12;
type Span = readonly [first: number, last: number];

interface Timed {
  /** Its place in the file. */
  readonly row: number;
  readonly guarantor: number;
  readonly target: number;
  readonly from: Span | undefined;
  readonly until: Span | undefined;
  readonly ever: number;
}

/** The pledges of a scenario's file that have a date. Not state: its file. */
export class Pledges {
  readonly list: readonly Timed[];

  constructor(defs: DiplomacyFile['guarantees'], nations: ReadonlyMap<string, number>) {
    this.list = defs.flatMap((g, row) => (g.from || g.until ? [{ row, guarantor: nations.get(g.guarantor) ?? 0, target: nations.get(g.target) ?? 0, from: g.from, until: g.until, ever: g.ever ?? 1 }] : []));
  }

  /** The month of `span` that the seed draws for pledge `g`, counted from the year 0; Infinity where it has no such span. */
  private monthOf(world: World, g: Timed, span: Span | undefined, k: 0 | 1): number {
    return span ? MONTHS * span[0] + Math.floor(hashToUnit(hash32(world.seed, g.row, k, SALT_PLEDGE)) * MONTHS * (span[1] - span[0] + 1)) : Infinity;
  }

  /** When pledge `g` is given and when it runs out in this game, in months from the year 0; Infinity: never. */
  datesOf(world: World, g: Timed): { given: number; ends: number } {
    const comes = g.ever >= 1 || hashToUnit(hash32(world.seed, g.row, 2, SALT_PLEDGE)) < g.ever;
    return { given: comes ? this.monthOf(world, g, g.from, 0) : Infinity, ends: this.monthOf(world, g, g.until, 1) };
  }

  /** Whether a pledge of `guarantor`'s to `target` has a date and is not in force at this one: it ran out, or is still to come. */
  over(world: World, guarantor: number, target: number): boolean {
    const g = this.list.find((x) => x.guarantor === guarantor && x.target === target);
    if (!g) return false;
    const { given, ends } = this.datesOf(world, g);
    const now = nowOf(world);
    return now >= ends || (g.from !== undefined && now < given);
  }
}

/** (The calendar's months from the year 0.) */
const nowOf = (world: World): number => {
  const { year, month } = dateOfTick(world.startDay, world.tick);
  return MONTHS * year + month - 1;
};

/**
 * Monthly: each pledge by its dates. One whose month has come is given as soon as its two live, are free and at peace with one another (Serbia, whom the powers
 * answered for in 1856, was the Sultan's until 1878), and one whose last has come runs out; none that the player's nation gave or would have to give.
 */
export function pledgeSystem(world: World): void {
  if (!world.pledges || !world.settings.aiEnabled || !isMonthStart(world.startDay, world.tick)) return;
  const now = nowOf(world);
  const al = world.alliances;
  const nc = world.nations.cols;
  const free = (n: number): boolean => world.nations.has(n) && nc.living[n] === 1 && nc.overlord[n] === 0;
  for (const g of world.pledges.list) {
    const { given, ends } = world.pledges.datesOf(world, g);
    if (now < given && now < ends) continue;
    if (!aiRuns(world, g.guarantor, AiLayer.diplomacy)) continue;
    const holds = al.guarantees.some((x) => x.guarantor === g.guarantor && x.target === g.target);
    if (now >= ends) {
      if (!holds) continue;
      al.guarantees = al.guarantees.filter((x) => x.guarantor !== g.guarantor || x.target !== g.target);
    } else {
      if (holds || !free(g.guarantor) || !free(g.target) || world.wars.atWar(g.guarantor, g.target) || pledgeVoid(world, g.guarantor, g.target)) continue;
      al.guarantees.push({ guarantor: g.guarantor, target: g.target });
    }
    al.changed();
    world.out.emit(world.tick, EventKind.PledgeNews, g.guarantor, g.target, NaN, now >= ends ? PledgeNews.ends : PledgeNews.given);
  }
}
