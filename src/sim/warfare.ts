/**
 * How wars of a scenario's time went, where not as 1938's (ROADMAP Batch 91, SPEC §7.8): the scenario's file (`warfare.json`) bound to
 * the nations and provinces of its world. Not state: `World.warfare`, null in every world that has 1938's rules. What the
 * rules do: `systems/settlement.ts` (the peace), `ai/strategic.ts` (whom a state of the time goes to war with), and here
 * what a state wants (`wants`) and who stands beside whom (`leagueCalled`, `crossable`).
 *
 * A league: the states a power guarantees, but the neutral ones (`neutrals`: Belgium and Switzerland, whom all the powers guaranteed,
 * let nobody through and joined nobody). When a power goes to war, or is called to one, those of its league that border the other
 * side's leader and have an army come with it, as the German states did against Denmark in 1848 and France in 1870; and its armies, with those that fight
 * beside it, cross the land of the rest on their way (`crossable`), as Prussia's and Austria's crossed Hanover and Mecklenburg to
 * Holstein. None against one of its own league, and none that a power of the other side guarantees too.
 */
import { dateOfTick } from '../shared/calendar';
import { hash32, hashToUnit } from './core/hash';
import type { NationDef, WarfareFile } from './data/schemas';
import { landOf } from './unions';
import type { War } from './wars';
import { Domain, navOf, type World } from './world';

const SALT_AIM = 0x1853;
/** Salt of whether a state takes an aim up at all (`ever`). */
const SALT_EVER = 0x1855;

export type PeaceRules = WarfareFile['peace'];
export type BattleRules = WarfareFile['battles'];

export class Warfare {
  readonly peace: PeaceRules;
  readonly battles: BattleRules;
  readonly war: WarfareFile['war'];
  readonly landings: WarfareFile['landings'];
  readonly risen: WarfareFile['risen'];
  readonly vassals: WarfareFile['vassals'];
  /** By nation, the share of its men an enemy's army loses a day on its land beside its battles (the file's `toll`, ROADMAP R536); none of those not in it. */
  readonly toll: ReadonlyMap<number, number>;
  /** The share of its men a land formation of a nation at war is refilled by a month for no gold in its own country (the file's `muster`, ROADMAP R536). */
  readonly muster: number;
  /** How an army stands in peace (the file's `footing`, ROADMAP R589, `footing.ts`). */
  readonly footing: WarfareFile['footing'];
  /** The chance a week that a state of aggression 100 declares the war it has chosen. */
  readonly declares: number;
  /** The strength of its side for each of the other's at which a state goes to war (`oddsOf`). */
  readonly odds: number;
  /** By nation, the share of another's men that its pool grows by (the file's `recruits`); 1 for those not in it. */
  private readonly recruits = new Map<number, number>();
  private readonly neutral: ReadonlySet<number>;
  /** By nation, what its army costs in peace of what it cost as the game began, where that is not the file's `footing.starts`. */
  private readonly stays = new Map<number, number>();
  /** Whose vassal each nation is as the scenario starts. */
  private readonly lords: ReadonlyMap<number, number>;
  /** By nation, the provinces its state wants of others, with the years within which it takes them up (the file's `aims`). */
  private readonly aims = new Map<number, { from: readonly [number, number]; ever: number; dares: number | undefined; alone: boolean; spoils: boolean; provinces: number[] }[]>();
  /** By nation, the share of a war's weariness that a side it leads has (the file's `war.holds`); 1 for those not in it. */
  private readonly firm = new Map<number, number>();
  /** By nation, what its men are worth in a battle by the year (the file's `battles.worth`); none of those not in it. */
  private readonly worth = new Map<number, readonly (readonly [number, number])[]>();
  /** By what a nation knows (its `tech0`), what its arms make of a man in a battle and of its guns at a siege (`armedBy`). */
  private readonly armed = new Map<number, readonly [battle: number, siege: number]>();
  /** `aimsOf` of `year`, as asked: all of a nation's, and those it goes to war for; and `restsOf`. */
  private live = new Map<number, readonly [readonly number[], readonly number[], readonly number[]]>();
  private year = -Infinity;

  constructor(file: WarfareFile, nations: ReadonlyMap<string, number>, provinces: readonly { adm0: string; adm1: string }[], defs: readonly Pick<NationDef, 'tag' | 'overlord'>[]) {
    this.peace = file.peace;
    this.battles = file.battles;
    this.war = file.war;
    this.landings = file.landings;
    for (const [tag, share] of Object.entries(file.war?.holds ?? {})) this.firm.set(nations.get(tag) ?? 0, share);
    for (const [tag, line] of Object.entries(file.battles.worth ?? {})) this.worth.set(nations.get(tag) ?? 0, line);
    this.risen = file.risen;
    this.vassals = file.vassals;
    this.toll = new Map(Object.entries(file.toll ?? {}).map(([tag, share]) => [nations.get(tag) ?? 0, share]));
    this.lords = new Map(defs.flatMap((d) => (d.overlord ? [[nations.get(d.tag) ?? 0, nations.get(d.overlord.tag) ?? 0] as const] : [])));
    this.muster = file.muster ?? 0;
    this.footing = file.footing;
    for (const [tag, part] of Object.entries(file.footing?.stays ?? {})) this.stays.set(nations.get(tag) ?? 0, part);
    for (const [tag, share] of Object.entries(file.recruits ?? {})) this.recruits.set(nations.get(tag) ?? 0, share);
    this.declares = file.declares;
    this.odds = file.odds;
    this.neutral = new Set(file.neutrals.map((t) => nations.get(t) ?? 0));
    for (const [tag, lists] of Object.entries(file.aims)) {
      const n = nations.get(tag);
      if (n === undefined) continue;
      this.aims.set(
        n,
        lists.map((l) => {
          const codes = new Set([...(l.provinces ?? []), ...(l.countries ?? [])]);
          return { from: typeof l.from === 'number' ? [l.from, l.from] : (l.from ?? [-Infinity, -Infinity]), ever: l.ever ?? 1, dares: l.dares, alone: l.alone === true, spoils: l.spoils === true, provinces: provinces.flatMap((p, i) => (codes.has(p.adm1) || codes.has(p.adm0) ? [i + 1] : [])) };
        }),
      );
    }
  }

  /** What nation `n`'s army costs in peace of what it cost as the game began (the file's `footing`, ROADMAP R589); all of it where there is none. */
  startsOf(n: number): number {
    return this.stays.get(n) ?? this.footing?.starts ?? 1;
  }

  /**
   * The year in which nation `n` takes up its `i`th aim: one of the file's span, by the seed (ROADMAP R530: from one year on, the same wars came in the same years on every seed);
   * in some games never (the file's `ever`, ROADMAP R555: of forty games Prussia had gone to war for Schleswig in all).
   */
  private yearOf(world: World, n: number, i: number): number {
    const { from: [from, to], ever } = this.aims.get(n)![i]!;
    if (ever < 1 && hashToUnit(hash32(world.seed, n, i, SALT_EVER)) >= ever) return Infinity;
    return from + (to > from ? Math.floor(hashToUnit(hash32(world.seed, n, i, SALT_AIM)) * (to - from + 1)) : 0);
  }

  /** What nation `n`'s state wants of others this year, ascending; with `war` what it goes to war for, its spoils left out (ROADMAP R535). */
  aimsOf(world: World, n: number, war = false): readonly number[] {
    return this.listsOf(world, n)[war ? 1 : 0];
  }

  /**
   * The land of nation `n`'s aims that it does not take up in this game, or not yet (ROADMAP R555): it goes to war for none of it, though it be its people's (`landOf`). Holstein is the Germans', and
   * the King of Prussia went to war with Denmark for it in nearly every game in which Austria was beaten, whatever his own aim said.
   */
  restsOf(world: World, n: number): readonly number[] {
    return this.listsOf(world, n)[2];
  }

  private listsOf(world: World, n: number): readonly [readonly number[], readonly number[], readonly number[]] {
    const { year } = dateOfTick(world.startDay, world.tick);
    if (year !== this.year) {
      this.year = year;
      this.live.clear();
    }
    let l = this.live.get(n);
    if (!l) {
      const all = this.aims.get(n) ?? [];
      const now = all.filter((_, i) => this.yearOf(world, n, i) <= year);
      const of = (list: typeof now): number[] => [...new Set(list.flatMap((a) => a.provinces))].sort((a, b) => a - b);
      const its = of(now);
      this.live.set(n, (l = [its, of(now.filter((a) => !a.spoils)), of(all).filter((p) => !its.includes(p))]));
    }
    return l;
  }

  /** The odds at which nation `n` goes to war with `t` for the land of it that it wants, the lowest its aims say (`dares`); undefined: no other than for any war (ROADMAP R555). */
  daresFor(world: World, n: number, t: number): number | undefined {
    const { year } = dateOfTick(world.startDay, world.tick);
    const { centre } = navOf(world).graph;
    let least: number | undefined;
    (this.aims.get(n) ?? []).forEach((a, i) => {
      if (a.dares === undefined || a.spoils || (least !== undefined && a.dares >= least) || this.yearOf(world, n, i) > year) return;
      if (a.provinces.some((p) => world.cells.owner[centre[p] ?? -1] === t)) least = a.dares;
    });
    return least;
  }

  /**
   * Whether all that nation `n` wants of `t` to go to war for is land of an aim that is a quarrel of the two (the file's `alone`, ROADMAP R555): none who guarantees `t` goes to war for it.
   * The King of Prussia was Prince of Neuchâtel by the same treaties by which the powers answered for Switzerland.
   */
  alone(world: World, n: number, t: number): boolean {
    const aims = this.aims.get(n);
    if (!aims?.some((a) => a.alone)) return false;
    const { year } = dateOfTick(world.startDay, world.tick);
    const { centre } = navOf(world).graph;
    const its = new Set(aims.flatMap((a, i) => (a.alone && this.yearOf(world, n, i) <= year ? a.provinces : [])));
    const of = wantedBy(world, n, true).filter((p) => world.cells.owner[centre[p] ?? -1] === t);
    return of.length > 0 && of.every((p) => its.has(p));
  }

  /** How much of the weariness of a war a side led by nation `n` has (ROADMAP R535): 1 but where the file says. */
  tiredOf(n: number): number {
    return this.firm.get(n) ?? 1;
  }

  /** The figures of a war that goes on for years (the file's `war`), where a state that holds out leads a side of `war` or a people is in arms (ROADMAP R536: Spain's); null: as any other. */
  longWar(war: War): WarfareFile['war'] | null {
    return this.war && (war.rising?.arms || war.sides.some((side) => this.firm.has(side[0]!))) ? this.war : null;
  }

  /** The share of another nation's men that nation `n`'s pool has at the start and grows by (ROADMAP R536): 1 but where the file says. */
  recruitsOf(n: number): number {
    return this.recruits.get(n) ?? 1;
  }

  /** What the inventions that nation `n` knows make of a man of its in a battle, and of its guns at a siege (ROADMAP R559): of each its share more, one on the other. */
  private armedBy(world: World, n: number): readonly [battle: number, siege: number] {
    const techs = world.rules?.techs ?? [];
    const known = techs.length === 0 ? 0 : world.nations.cols.tech0[n]!;
    let k = this.armed.get(known);
    if (!k) {
      const all = techs.filter((_, i) => (known >>> i) & 1);
      this.armed.set(known, (k = [all.reduce((x, t) => x * (1 + (t.arms ?? 0)), 1), all.reduce((x, t) => x * (1 + (t.siege ?? 0)), 1)]));
    }
    return k;
  }

  /** How many times as fast as the guns of the start those of nation `n` bring a fortress down (ROADMAP R559). */
  siegeOf(world: World, n: number): number {
    return this.armedBy(world, n)[1];
  }

  /** What a man of nation `n`'s army is worth in a battle beside another's this year (ROADMAP R535): what the file says, and by his arms (R559). */
  worthOf(world: World, n: number): number {
    return this.lineOf(world, n) * this.armedBy(world, n)[0];
  }

  /** What the file says of nation `n`'s men this year (`battles.worth`): 1 where it says nothing. */
  private lineOf(world: World, n: number): number {
    const line = this.worth.get(n);
    if (!line) return 1;
    const { year } = dateOfTick(world.startDay, world.tick);
    const next = line.findIndex(([y]) => y > year);
    if (next === 0) return line[0]![1];
    if (next < 0) return line[line.length - 1]![1];
    const [[y0, v0], [y1, v1]] = [line[next - 1]!, line[next]!];
    return v0 + ((v1 - v0) * (year - y0)) / (y1 - y0);
  }

  isNeutral(n: number): boolean {
    return this.neutral.has(n);
  }

  /** The nation whose vassal `n` was as the scenario started, or 0. */
  lordOf(n: number): number {
    return this.lords.get(n) ?? 0;
  }
}

/** Whether `war` is made peace of as the wars of a time of small peaces (`systems/settlement.ts`): not a rising's, nor one inside a realm. */
export function smallPeace(world: World, war: War): boolean {
  return world.warfare !== null && war.rising === undefined && war.inner !== true;
}

/**
 * For how many days nobody of either side of `war` has fought the other, besieged it or taken land of it, where the war ends after `peace.still` of them (ROADMAP R544). -1 where
 * it does not: in a world of 1938's rules, a rising's war, one that goes on for years (`longWar`), and one that is to last to a day of its own (`War.stands`) until then.
 */
export function quietDays(world: World, war: War): number {
  if (!smallPeace(world, war) || world.warfare!.longWar(war) || world.tick < (war.stands ?? 0)) return -1;
  return Math.floor((world.tick - (war.stirred ?? world.tick)) / 24);
}

/**
 * Whether the player's nation is in `war` and has troopships fitting out: merchantmen hired for the voyage, there in 38 days (ROADMAP R571; 120 before). A player who has ordered them is doing
 * something, however late in the ninety days of a war in which nobody does anything (`quietDays`): those count from when they are there (ROADMAP R544). Those of the AI's states are there for its next war.
 */
export function fitsOut(world: World, war: War): boolean {
  const [n, rules, yards] = [world.settings.player, world.rules, world.production];
  if (n === 0 || !rules || !war.sides.some((side) => side.includes(n))) return false;
  return yards.ids().some((q) => yards.cols.nation[q] === n && rules.templates[yards.cols.template[q]!]!.elements.some((e) => rules.units[e.unit]!.cls === 'tp'));
}

/** Whether a nation that has lost all its land in `war` is not ended by that, but waits for the peace (`systems/capitals.ts`): in a war between states, and a people in arms (ROADMAP R536: Spain, driven back to Cádiz). */
export const outlasts = (world: World, war: War): boolean => smallPeace(world, war) || war.rising?.arms === true;

/**
 * Whether nation `n` wants province `p` for its own: its core or its claim (`Provinces`), one of its aims, land it gave up at a peace
 * (`Wars.lost`), or land of the people it leads, the way to their union open (ROADMAP R529).
 */
export function wants(world: World, n: number, p: number): boolean {
  return world.provinces.coresOf(p).includes(n) || (world.warfare?.aimsOf(world, n).includes(p) ?? false) || world.wars.lost.some(([q, m]) => q === p && m === n) || landOf(world, n).includes(p);
}

/** The provinces `n` wants for its own (`wants`), ascending; with `war` those it goes to war for, not the spoils of its aims, nor what an aim of its own names that it does not take up. */
export function wantedBy(world: World, n: number, war = false): number[] {
  const out = new Set(world.provinces.provincesOf(n));
  for (const p of world.warfare?.aimsOf(world, n, war) ?? []) out.add(p);
  for (const [p, m] of world.wars.lost) if (m === n) out.add(p);
  const rests = war ? (world.warfare?.restsOf(world, n) ?? []) : [];
  for (const p of landOf(world, n)) if (!rests.includes(p)) out.add(p);
  return [...out].sort((a, b) => a - b);
}

/** The league of power `n`: the free states it guarantees, but the neutral ones and any with a league of its own (Prussia, whom Russia had promised help in 1804), ascending. */
export function leagueOf(world: World, n: number): number[] {
  const rules = world.warfare;
  if (!rules) return [];
  const nc = world.nations.cols;
  return world.alliances.guarantees
    .filter((g, _, all) => g.guarantor === n && nc.living[g.target] === 1 && nc.overlord[g.target] === 0 && !rules.isNeutral(g.target) && !all.some((x) => x.guarantor === g.target))
    .map((g) => g.target)
    .sort((a, b) => a - b);
}

/** Whether nation `n` has an army: a formation of land troops (the free towns of Germany had none). */
function hasArmy(world: World, n: number): boolean {
  const { nation, template } = world.formations.cols;
  const { alive, highWater } = world.formations;
  for (let id = 1; id < highWater; id++) if (alive[id] === 1 && nation[id] === n && world.rules?.templates[template[id]!]?.domain === Domain.land) return true;
  return false;
}

/** Those of `powers`' leagues that go to war beside them against `foe`: the ones with an army that border its realm (`borders`: who has land beside whose), but if `foe` is of the same league. */
export function leagueCalled(world: World, powers: readonly number[], foe: readonly number[], borders: ReadonlyMap<number, ReadonlySet<number>>): number[] {
  const out = new Set<number>();
  for (const g of powers) {
    const league = leagueOf(world, g);
    if (foe.some((f) => league.includes(f))) continue;
    for (const m of league) if (foe.some((f) => borders.get(m)?.has(f)) && hasArmy(world, m)) out.add(m);
  }
  return [...out].sort((a, b) => a - b);
}

/**
 * The states at peace with nation `n` whose land its armies cross on their way to a front though it is foreign to them: in a war between states
 * (`smallPeace`), those of the leagues of its side that no nation of the other side guarantees.
 */
export function crossable(world: World, n: number): ReadonlySet<number> {
  const out = new Set<number>();
  if (!world.warfare) return out;
  for (const war of world.wars.list) {
    const s = war.sides[0].includes(n) ? 0 : 1;
    if (!war.sides[s].includes(n) || !smallPeace(world, war)) continue;
    for (const g of war.sides[s]) for (const m of leagueOf(world, g)) if (!world.wars.atWar(n, m) && !world.alliances.guarantorsOf(m).some((x) => war.sides[s === 0 ? 1 : 0].includes(x))) out.add(m);
  }
  return out;
}
