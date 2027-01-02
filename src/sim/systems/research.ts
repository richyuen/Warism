/**
 * Research (SPEC §3.7, PLAN 3.1b, ADR-128): how a nation comes to know a tech. Daily at 00:00.
 *
 * A nation has a research budget, gold per day (`nations.research`, set monthly for every living
 * nation by `researchBudget`, in the economic AI's system: RESEARCH_SHARE of its income, never
 * more than `researchCap`, nothing while it could not carry its army). It works on up to MAX_LINES techs at once (`world.research`: nation, tech, gold
 * paid). Each day, line by line in the order they were opened:
 *
 *   pay = min(the tech's gold ÷ its days, what is left to pay, what is left of the day's budget)
 *
 * taken from the treasury; a line whose tech is paid for is closed and the nation knows the tech
 * (`TechResearched`; the atomic bomb also `NuclearPower`, a history row, PLAN 7.37i). So a tech
 * takes its days at least, and a poor nation longer. A second line is opened only with budget left
 * over from the first. Nothing is paid by a bankrupt nation, or out
 * of a treasury that does not hold the day's payment: research never puts a nation in debt.
 *
 * What is researched next (`nextTech`): of the techs the nation does not know and is not working
 * on, whose prerequisites it knows and whose year has come, the earliest (the first in the
 * scenario's order on ties). The year is a floor: nobody is ahead of the calendar. The nuclear
 * techs are left out, but for a nation that goes for the bomb (`goesForBomb`, PLAN 6.1a); a
 * nuclear line of a nation no longer allowed nukes is not paid.
 *
 * A dead nation's lines are dropped (`eliminateNation`); what it knew it knows when it returns.
 *
 * In a world with rules of war of its own (`World.warfare`: 1848, ROADMAP R559) the inventions are of another kind: a new rifle is not found out, it is made for every man. What such a tech
 * costs is for 100,000 men under arms (`per`, `burdenOf`), so that a large army has it later than a small one of as rich a state; and nothing is set aside for it before its year
 * (`hasResearch`): until the first of them that world is the one it was. One state may have a year of its own, before the others' (`early`, `yearFor`). Railways cost by the three
 * quarters' power of the land, and are paid for out of what the army's arms leave (`isLater`): those are taken up, and paid, before them. An ironclad's plans were for sale, in
 * France and in Britain, and cost next to nothing: what is dear is the ship. Only who has a port on the sea takes them up.
 */
import { leaveOf } from '../footing';
import { traitMod } from '../traits';
import { civilFromDays, isDayStart } from '../../shared/calendar';
import { EventKind, NewArms } from '../../shared/events';
import { grantTechs, knowsTechs, techMask } from '../tech';
import type { TechRule } from '../tech';
import type { ScenarioRules, World } from '../world';
import { goesForBomb, nukesAllowed } from './nuclear';
import { shipyard } from './production';

/** Share of a nation's monthly income its research budget is. */
export const RESEARCH_SHARE = 0.05;
/** Techs a nation works on at once. */
export const MAX_LINES = 3;
/** The economic AI's month, in days, when it turns gold per month into gold per day. */
export const DAYS_PER_MONTH = 365 / 12;
/** Categories no nation researches by itself (module comment). */
export const HELD_CATEGORIES: readonly string[] = ['nuclear'];
/** Below this a tech is paid for (the payments are fractions that add up to its gold). */
const PAID = 1e-9;
/** The men, or the km² of land, that the gold of a tech `per` them is for; and the least times that which a state pays. */
const PER = 100_000;
const LEAST_BURDEN = 0.05;
/** Of the states of the largest income so many have their new arms told of. */
const ARMS_TOLD = 8;

/** The soldiers of each nation, in its land formations (ROADMAP R559) and on leave from them (R589): who has a rifle to be made for him. A fleet's weight in men, that `menOf` counts with them, has none. */
export function soldiersOf(world: World): Map<number, number> {
  const f = world.formations.cols;
  const m = new Map<number, number>();
  world.formations.forEach((id) => {
    if (!world.isFleet(id) && !world.isWing(id)) m.set(f.nation[id]!, (m.get(f.nation[id]!) ?? 0) + f.strength[id]!);
  });
  for (const n of world.footing.keys()) if (leaveOf(world, n) > 0) m.set(n, (m.get(n) ?? 0) + leaveOf(world, n));
  return m;
}

/**
 * How many times the gold of its table tech `t` costs nation `n`: by its soldiers (`men`); by its land (`land`), the three quarters' power of it, which is more than one line across it
 * and less than a net over all of it; or once.
 */
export function burdenOf(world: World, n: number, t: TechRule, men: ReadonlyMap<number, number>): number {
  if (!t.per) return 1;
  if (t.per === 'men') return Math.max(LEAST_BURDEN, (men.get(n) ?? 0) / PER);
  const land = world.landCounts().owned[n]! / PER;
  return Math.max(LEAST_BURDEN, Math.sqrt(land * Math.sqrt(land)));
}

/** Whether a state pays for `t` out of what the arms of its army leave: its railways (ROADMAP R559). */
export const isLater = (t: TechRule): boolean => t.rail === true;

/** The year from which nation `n` can have tech `t`: its own of the table, else everybody's. */
export const yearFor = (t: TechRule, n: number): number => t.early?.get(n) ?? t.year;

/** The most a nation can spend on research in a day: MAX_LINES lines of the dearest tech by the day, each at `burden` times its price. */
export function researchCap(rules: ScenarioRules, burden: (t: TechRule) => number = () => 1): number {
  return MAX_LINES * rules.techs.reduce((m, t) => Math.max(m, (t.gold * burden(t)) / t.days), 0);
}

/**
 * The research budget of a nation, gold per day, for the month to come (PLAN 3.4Rg, ADR-144: a
 * rule of the economy, for every living nation, with AI or without): RESEARCH_SHARE of `income`,
 * at most `researchCap`; nothing in debt, and nothing while it is short of money (`balance`
 * below `need`, see `budgetOf` of the economic AI) with a treasury below `runway` months of what
 * is short.
 */
export function researchBudget(rules: ScenarioRules, gold: number, income: number, balance: number, need: number, runway: number, burden?: (t: TechRule) => number): number {
  const carried = balance >= need || gold >= runway * (need - balance);
  return gold > 0 && carried ? Math.min((RESEARCH_SHARE * income) / DAYS_PER_MONTH, researchCap(rules, burden)) : 0;
}

/** Whether nation `n` has a line open or may open one this year (module comment). In every other world a budget is set aside whether or no. */
export function hasResearch(world: World, n: number): boolean {
  if (!world.warfare) return true;
  const { nation } = world.research.cols;
  return world.research.ids().some((id) => nation[id] === n) || nextTech(world, n, civilFromDays(world.startDay + world.tick / 24).year, []) >= 0;
}

/** The tech `nation` takes up next in `year`, not one of `busy` (indices), of those that are paid for `later` or of the others (`isLater`; not given: of all, the others first); -1 when there is none. */
export function nextTech(world: World, nation: number, year: number, busy: readonly number[], later?: boolean): number {
  if (later === undefined) {
    const t = nextTech(world, nation, year, busy, false);
    return t >= 0 ? t : nextTech(world, nation, year, busy, true);
  }
  const techs = world.rules?.techs ?? [];
  const bomb = goesForBomb(world, nation);
  let best = -1;
  for (let i = 0; i < techs.length; i++) {
    const t = techs[i]!;
    if (isLater(t) !== later || yearFor(t, nation) > year || (HELD_CATEGORIES.includes(t.category) && !(bomb && t.category === 'nuclear')) || busy.includes(i)) continue;
    if (best >= 0 && yearFor(t, nation) >= yearFor(techs[best]!, nation)) continue;
    // (A ship of the century is for who has a yard on the sea: Bavaria has no use for it.)
    if (t.arm === 'ships' && shipyard(world, nation) < 0) continue;
    if (knowsTechs(world, nation, techMask([i])) || !knowsTechs(world, nation, techMask(t.prereqs))) continue;
    best = i;
  }
  return best;
}

/** The budget of nation `n` for the month to come: `researchBudget` at the prices that are its own, and none with nothing to spend it on (`hasResearch`). `men`: what each nation has under arms. */
export function budgetFor(world: World, n: number, income: number, balance: number, need: number, runway: number, men: () => ReadonlyMap<number, number>): number {
  const rules = world.rules!;
  if (!hasResearch(world, n)) return 0;
  const burden = rules.techs.some((t) => t.per) ? (t: TechRule): number => burdenOf(world, n, t, men()) : undefined;
  return researchBudget(rules, world.nations.cols.gold[n]!, income, balance, need, runway, burden);
}

export function researchSystem(world: World): void {
  const rules = world.rules;
  if (!rules || !isDayStart(world.tick)) return;
  const nc = world.nations.cols;
  const r = world.research;
  const year = civilFromDays(world.startDay + world.tick / 24).year;
  /** A nation's lines, in the order they were opened. */
  const lines = new Map<number, number[]>();
  for (const id of r.ids()) {
    const n = r.cols.nation[id]!;
    const l = lines.get(n);
    if (l) l.push(id);
    else lines.set(n, [id]);
  }
  const men = rules.techs.some((t) => t.per === 'men') ? soldiersOf(world) : new Map<number, number>();
  /** What is new today that is told (`tellArms`), nation by nation. */
  const arms: [nation: number, tech: number][] = [];
  const turns = rules.techs.some(isLater) ? [false, true] : [false];
  world.nations.forEach((n) => {
    if (nc.living[n] !== 1 || nc.bankrupt[n] === 1) return;
    let left = nc.research[n]!;
    // Its research tradition (ROADMAP R16b): each gold paid counts 1 + research towards the tech.
    const tradition = Math.max(0.05, 1 + traitMod(world, n, 'research'));
    const open = lines.get(n) ?? [];
    const busy = open.map((id) => r.cols.tech[id]!);
    for (const later of turns) {
      const own = turns.length === 1 ? open : open.filter((id) => isLater(rules.techs[r.cols.tech[id]!]!) === later);
      for (let i = 0; i < MAX_LINES && left > 0; i++) {
        let id = own[i];
        if (id === undefined) {
          const t = nextTech(world, n, year, busy, later);
          if (t < 0) break;
          id = r.create();
          r.cols.nation[id] = n;
          r.cols.tech[id] = t;
          busy.push(t);
        }
        const t = r.cols.tech[id]!;
        const rule = rules.techs[t]!;
        // A nuclear line of a nation no longer allowed nukes (PLAN 6.1a): kept, not paid.
        if (rule.category === 'nuclear' && !nukesAllowed(world, n)) continue;
        // (What is paid is kept in the gold of the table: of a tech that costs this nation twice that, each gold counts half.)
        const burden = burdenOf(world, n, rule, men);
        const worth = tradition / burden;
        const pay = Math.min((rule.gold * burden) / rule.days, (rule.gold - r.cols.paid[id]!) / worth, left);
        if (nc.gold[n]! < pay) return;
        nc.gold[n] = nc.gold[n]! - pay;
        r.cols.paid[id] = r.cols.paid[id]! + pay * worth;
        left -= pay;
        if (rule.gold - r.cols.paid[id]! > PAID) continue;
        r.remove(id);
        grantTechs(world, n, techMask([t]));
        world.out.emit(world.tick, EventKind.TechResearched, n, t, NaN, NaN);
        if (rule.arms !== undefined || rule.siege !== undefined || rule.arm === 'ships') arms.push([n, t]);
        if (rule.rail) arms.push([n, t]);
        if (rule.id === 'atomic_bomb') world.out.emit(world.tick, EventKind.NuclearPower, n, incomeRankOf(world, n), nc.capitalX[n]!, nc.capitalY[n]!);
      }
    }
  });
  // The player's own last: of a day's news the page shows the newest.
  const own = (n: number): number => Number(n === world.settings.player);
  arms.sort((a, b) => own(a[0]) - own(b[0]));
  for (const [n, t] of arms) tellArms(world, n, t);
}

/** Tells that nation `n`'s army or its fleet has the arm `t` from today (ROADMAP R559, `NewArms`): the first that has it (none is, when two have it on one day), the player's own, and those of the ARMS_TOLD states of the largest income. */
function tellArms(world: World, n: number, t: number): void {
  const nc = world.nations.cols;
  let first = true;
  world.nations.forEach((m) => {
    if (m !== n && knowsTechs(world, m, techMask([t]))) first = false;
  });
  if (first || n === world.settings.player || incomeRankOf(world, n) <= ARMS_TOLD) world.out.emit(world.tick, EventKind.NewArms, n, t * NewArms.each + (first ? NewArms.first : 0), nc.capitalX[n]!, nc.capitalY[n]!);
}

/** Nation `n`'s rank by income among the living nations (1: the largest; PLAN 7.37i's history row). */
export function incomeRankOf(world: World, n: number): number {
  const nc = world.nations.cols;
  let rank = 1;
  world.nations.forEach((m) => {
    if (m !== n && nc.living[m] === 1 && nc.income[m]! > nc.income[n]!) rank++;
  });
  return rank;
}
