/**
 * States that unite (ROADMAP R529, ADR-1419, SPEC §7.8): the states of one people come together round the one that leads them (`unions.json`:
 * Italy round Sardinia, Germany round Prussia, Moldavia with Wallachia) once who keeps them apart is beaten. No date is set, and no script says who
 * wins: the wars do. A world whose scenario has no such file has none (`World.unions` null), and nothing here is asked.
 *
 * Who keeps them apart: the powers of the file's `against`, until one of them loses a war to the side the lead is on (`opens` 'lead'), or to anybody
 * ('any'), and gives something up at the peace; and of each state whoever guarantees it or is its overlord (but the lead's own), until it is beaten
 * so. From then on that power's pledges to the states of that people are void, for good (`peaceOfUnions`). So the powers of `against` are a cause of
 * war to the lead, as land it wants is (`keepsApart`: `hasCause` in `systems/settlement.ts`).
 *
 * With one of them beaten the way is open (`isOpen`). The lead wants its people's land (`landOf`, read by `wants`). And of its states, each that nobody
 * keeps from it joins it one month or another (`joinings`), a small one soon and a larger one the later the nearer its land comes to `equal` of the lead's;
 * none at war, nor the player's own. It ends as an annexed state does (`annexNation`): its land, its armies and its cores are the lead's. Against one that
 * will come so the lead's AI goes to no war (`comesItself`). One with so much land does not come of itself; beaten by the lead in a war, with its
 * capital taken, it is annexed whatever its size (`takenWhole`, `termsOf`): Naples in 1860.
 *
 * From `share` of its people's land on the lead bears the people's name and flag (`as`, `World.identities`), for good, and its dead nation of 1848
 * (`people`) does not come back beside it; not while that one lives.
 *
 * A friend (`friends`): a power that will stand by the lead in a war with one of those, whichever of the two declares it. Whether and when one offers
 * it is the seed's draw, month by month, and it holds for `years` (`unionSystem`); only by the AI's diplomacy, from a state in no war, not beaten itself
 * in the last years, with no bond with the other. It comes to that war as an ally does (`callSides`), and its strength is counted whole by who weighs
 * the war. If they win, and the lead has land by the peace, the friend has the land it asked for its help (`price`), and takes its hand off the states of
 * that people that are its vassals (ROADMAP R555): France, with Savoy and Nice its own, let the King's army through the Pope's Marches to Naples in 1860.
 */
import { isMonthStart } from '../shared/calendar';
import { EventKind } from '../shared/events';
import { AiLayer, aiRuns } from './ai/layers';
import { hash32, hashToUnit } from './core/hash';
import type { NationDef, UnionDef } from './data/schemas';
import { annexNation, releasePuppet } from './systems/puppets';
import { provinceKm2 } from './systems/settlement';
import { FlipCause, navOf, type World } from './world';

const SALT_FRIEND = 0xf12e;
const SALT_JOIN = 0x1861;
const SALT_STANDS = 0x1860;
/** The share of `pace` at the least with which one of `stands` joins that does not have to be beaten. */
const LATE = 0.3;
const SALT_DARES = 0x1859;
const SALT_EVER = 0x1858;
const MONTHS = 12;
const YEAR_TICKS = 24 * 365;

export interface Friend {
  readonly nation: number;
  readonly against: number;
  /** The chance a year that it offers its help, in what share of the games it ever does (ROADMAP R555), and for how many years it holds. */
  readonly chance: number;
  readonly ever: number;
  readonly years: number;
  readonly price: readonly number[];
}

/** A union of the scenario's file, bound to a world's nations and provinces. */
export interface Union {
  /** Its number: its place in the file, from 1. */
  readonly id: number;
  /** Its name in the texts (`union.<key>`). */
  readonly key: string;
  readonly lead: number;
  readonly states: readonly number[];
  readonly against: readonly number[];
  readonly opens: 'lead' | 'any';
  /** Whether the lead goes to war with those who keep its people apart (`keepsApart`): where its own side's victory alone counts, or the file says so. */
  readonly fights: boolean;
  /** The strength of its side for each of the other's at which the lead goes to war with one of `against`; none: that of any war. */
  readonly dares: readonly [number, number] | undefined;
  readonly friends: readonly Friend[];
  /** The nation of the scenario that is this people's own, dead as it starts; its provinces, ascending. */
  readonly people: number;
  readonly land: readonly number[];
  /** The share of the lead's land with which a state does not join of itself. */
  readonly equal: number;
  /** By state, in what share of the games it does not whatever its land (`pull`, ROADMAP R555); none of those not in it. */
  readonly stands: ReadonlyMap<number, number>;
  /** The chance a month that the smallest of its states joins. */
  readonly pace: number;
  /** The share of `land` from which the lead bears the name and the flag `as` (an identity: `nation.<as>`, `flags.json`). */
  readonly share: number;
  readonly as: string;
}

/** What has come of a union: state, saved once anything has (`World.united`). */
export interface UnionState {
  /** Those that kept its states apart and were beaten, in the order it came. */
  beaten: number[];
  /** Which of its friends stands by its lead (its place in `friends`, from 1; 0 none), and until when. */
  friend: number;
  until: number;
}

/** A figure of the file as a span: one figure is both its ends. */
const spanOf = (x: number | readonly [number, number]): readonly [number, number] => (typeof x === 'number' ? [x, x] : x);

/** The unions of a scenario. Not state: its file. */
export class Unions {
  readonly list: readonly Union[];

  constructor(defs: readonly UnionDef[], nations: readonly NationDef[], provinces: readonly { adm0: string; adm1: string }[]) {
    const byTag = new Map(nations.map((n, i) => [n.tag, i + 1]));
    const byCode = new Map(provinces.map((p, i) => [p.adm1, i + 1]));
    const id = (t: string): number => byTag.get(t) ?? 0;
    /** The provinces of nation `t`'s cores in the scenario's table, but those of `without`. */
    const landOf = (t: string, without: UnionDef['without']): number[] => {
      const { extraCores, cores } = nations[id(t) - 1] ?? {};
      const its = new Set([extraCores, cores].flatMap((l) => [...(l?.countries ?? []), ...(l?.provinces ?? [])]));
      const not = new Set([...(without?.countries ?? []), ...(without?.provinces ?? [])]);
      return provinces.flatMap((p, i) => ((its.has(p.adm0) || its.has(p.adm1)) && !not.has(p.adm0) && !not.has(p.adm1) ? [i + 1] : []));
    };
    this.list = defs.map((d, i) => ({
      id: i + 1,
      key: d.id,
      lead: id(d.lead),
      states: d.states.map(id),
      against: d.against.map(id),
      opens: d.opens,
      fights: d.opens === 'lead' || d.fights === true,
      dares: d.dares === undefined ? undefined : spanOf(d.dares),
      friends: (d.friends ?? []).map((f) => ({ nation: id(f.nation), against: id(f.against), chance: f.chance, ever: f.ever ?? 1, years: f.years, price: (f.price ?? []).map((c) => byCode.get(c) ?? 0).filter((p) => p > 0) })),
      people: id(d.people),
      land: landOf(d.people, d.without),
      equal: d.equal,
      stands: new Map(Object.entries(d.stands ?? {}).map(([t, share]) => [id(t), share])),
      pace: d.pace,
      share: d.share,
      as: d.as,
    }));
  }

  /** The union nation `n` leads. */
  ledBy(n: number): Union | undefined {
    return this.list.find((u) => u.lead === n);
  }
}

const EMPTY: UnionState = { beaten: [], friend: 0, until: 0 };
const NONE: readonly number[] = [];

/** What has come of union `u`: read only (`change`). */
export function stateOf(world: World, u: Union): Readonly<UnionState> {
  return world.united[u.id - 1] ?? EMPTY;
}

/** What has come of union `u`, to be changed. */
function change(world: World, u: Union): UnionState {
  while (world.united.length < u.id) world.united.push({ beaten: [], friend: 0, until: 0 });
  return world.united[u.id - 1]!;
}

const lives = (world: World, n: number): boolean => n !== 0 && world.nations.has(n) && world.nations.cols.living[n] === 1;
const free = (world: World, n: number): boolean => lives(world, n) && world.nations.cols.overlord[n] === 0;

/** Whether the way to union `u` is open: one of the powers that kept its states apart was beaten, or none of them is left. */
export function isOpen(world: World, u: Union): boolean {
  const { beaten } = stateOf(world, u);
  return u.against.some((g) => beaten.includes(g)) || !u.against.some((g) => lives(world, g));
}

/** Who keeps state `s` of union `u` from its lead: the powers of `against` until the way is open; its guarantors, and an overlord that is not the lead's too, but those that were beaten. */
export function keepersOf(world: World, u: Union, s: number): number[] {
  const { beaten } = stateOf(world, u);
  const { overlord } = world.nations.cols;
  const out = new Set([...(isOpen(world, u) ? [] : u.against), ...world.alliances.guarantorsOf(s), ...(overlord[s] === overlord[u.lead] ? [] : [overlord[s]!])]);
  return [...out].filter((n) => n !== u.lead && lives(world, n) && !beaten.includes(n)).sort((a, b) => a - b);
}

/** Whether a pledge of `guarantor`'s to `target` is void for good: it kept that one's people apart, and was beaten. */
export function pledgeVoid(world: World, guarantor: number, target: number): boolean {
  return world.unions?.list.some((u) => u.states.includes(target) && stateOf(world, u).beaten.includes(guarantor)) ?? false;
}

/** Whether `t` keeps the states of the people that `n` leads apart: a cause of war. */
export function keepsApart(world: World, n: number, t: number): boolean {
  const u = world.unions?.ledBy(n);
  return u !== undefined && u.fights && u.against.includes(t) && free(world, n) && lives(world, t) && !isOpen(world, u) && u.states.some((s) => lives(world, s));
}

/** The figure that the seed draws for union `u` between the two of `span` (ROADMAP R555). */
const between = (world: World, u: Union, [least, most]: readonly [number, number], salt: number): number => (most > least ? least + (most - least) * hashToUnit(hash32(world.seed, u.id, 0, salt)) : least);

/**
 * The odds at which nation `n` goes to war with `t` for its people's union (`dares`); undefined: no other than for any war. Of two, one between them by the seed (ROADMAP R555: Sardinia went to war
 * with Austria in 34 of forty games; in some it waits now until that one has its hands full, or a friend comes).
 */
export function daresOf(world: World, n: number, t: number): number | undefined {
  return keepsApart(world, n, t) ? daringOf(world, world.unions!.ledBy(n)!) : undefined;
}

/** The odds that the lead of union `u` dares in this game; undefined: the file has none. */
export const daringOf = (world: World, u: Union): number | undefined => u.dares && between(world, u, u.dares, SALT_DARES);

/** The land of its people, which the lead of a union wants once the way to it is open; none of any other nation's. */
export function landOf(world: World, n: number): readonly number[] {
  const u = world.unions?.ledBy(n);
  return u && isOpen(world, u) ? u.land : NONE;
}

/** Whether nation `n`, beaten by `lead` with its capital taken, is a state of the people that one leads, the way open and nobody else its keeper. */
export function takenWhole(world: World, lead: number, n: number): boolean {
  const u = world.unions?.ledBy(lead);
  return u !== undefined && u.states.includes(n) && isOpen(world, u) && keepersOf(world, u, n).length === 0;
}

/**
 * The chance a month that state `s` of union `u` joins its lead, both at peace: the less the nearer its land comes to `equal` of the lead's, and none if another keeps it or the player leads it.
 * One of the file's `stands` does not in that share of the games, by the seed, and has to be beaten; in the others it comes though it has as much, some years later, but none with more land than the lead
 * (ROADMAP R555: Naples fell to a thousand men in 1860, but in forty games Sardinia went to war with it in 31).
 */
export function pull(world: World, u: Union, s: number): number {
  if (!lives(world, s) || !aiRuns(world, s, AiLayer.diplomacy) || !isOpen(world, u) || keepersOf(world, u, s).length > 0) return 0;
  const stands = u.stands.get(s);
  if (stands !== undefined && hashToUnit(hash32(world.seed, u.id, s, SALT_STANDS)) < stands) return 0;
  const { owned } = world.landCounts();
  if (owned[s]! >= owned[u.lead]!) return 0;
  return u.pace * Math.max(stands === undefined ? 0 : LATE, 1 - owned[s]! / Math.max(1, u.equal * owned[u.lead]!));
}

/** Whether state `s` of the people that `n` leads will come to it of itself, one month or another (`joinings`). */
export function comesItself(world: World, n: number, s: number): boolean {
  const u = world.unions?.ledBy(n);
  return u !== undefined && u.states.includes(s) && pull(world, u, s) > 0;
}

/** Whether nation `n` gave up land at a peace of the last years. */
function beatenLately(world: World, n: number): boolean {
  return world.wars.losses.some((x) => x.n === n && x.km2 > 0);
}

const inWar = (world: World, n: number): boolean => world.wars.list.some((w) => w.sides.some((s) => s.includes(n)));

/** Whether friend `f` would stand by the lead of `u` as things are. */
function willing(world: World, u: Union, f: Friend): boolean {
  return (
    free(world, u.lead) &&
    free(world, f.nation) &&
    lives(world, f.against) &&
    !isOpen(world, u) &&
    aiRuns(world, f.nation, AiLayer.diplomacy) &&
    !inWar(world, f.nation) &&
    !beatenLately(world, f.nation) &&
    !world.alliances.allied(f.nation, f.against) &&
    !world.wars.inTruce(f.nation, f.against, world.tick)
  );
}

/** Who comes beside `n` in a war with `foes`: the friend that stands by it against one of them. */
export function friendsOf(world: World, n: number, foes: readonly number[]): number[] {
  const u = world.unions?.ledBy(n);
  if (!u) return [];
  const s = stateOf(world, u);
  const f = s.friend > 0 && s.until > world.tick ? u.friends[s.friend - 1] : undefined;
  return f && foes.includes(f.against) && !foes.includes(f.nation) && willing(world, u, f) ? [f.nation] : [];
}

/** Monthly: the friends that offer their help, and those whose offer runs out; the states that join, and the name. */
export function unionSystem(world: World): void {
  const unions = world.unions;
  if (!unions || !world.settings.aiEnabled || !isMonthStart(world.startDay, world.tick)) return;
  for (const u of unions.list) {
    offers(world, u);
    if (!isOpen(world, u) || !lives(world, u.lead)) continue;
    joinings(world, u);
    if (world.identities.get(u.lead) !== u.as && !lives(world, u.people) && shareOf(world, u) >= u.share) named(world, u);
  }
}

/** Whether a draw of this month's falls under `chance`, for the `i`th of union `u`. */
function drawn(world: World, u: Union, i: number, salt: number, chance: number): boolean {
  return hashToUnit(hash32(world.seed, world.tick / 24, u.id * 64 + i, salt)) < chance;
}

function offers(world: World, u: Union): void {
  const s = stateOf(world, u);
  if (s.friend > 0) {
    const f = u.friends[s.friend - 1]!;
    if (s.until > world.tick && lives(world, f.nation) && lives(world, f.against)) return;
    Object.assign(change(world, u), { friend: 0, until: 0 });
  }
  u.friends.forEach((f, i) => {
    if (stateOf(world, u).friend > 0 || !drawn(world, u, i, SALT_FRIEND, f.chance / MONTHS) || !willing(world, u, f)) return;
    // In some games it never does (ROADMAP R555: France came to Sardinia's help in all of forty but six).
    if (f.ever < 1 && hashToUnit(hash32(world.seed, u.id, i, SALT_EVER)) >= f.ever) return;
    Object.assign(change(world, u), { friend: i + 1, until: world.tick + f.years * YEAR_TICKS });
    world.out.emit(world.tick, EventKind.FriendStands, f.nation, u.lead, f.against, NaN);
  });
}

/** The states of union `u` that join its lead this month, the way open. */
function joinings(world: World, u: Union): void {
  if (inWar(world, u.lead) || beatenLately(world, u.lead)) return;
  u.states.forEach((s, i) => {
    if (!inWar(world, s) && drawn(world, u, i, SALT_JOIN, pull(world, u, s))) annexNation(world, u.lead, s, u.id);
  });
}

/** The share of its people's land that the lead of union `u` has, in km². */
export function shareOf(world: World, u: Union): number {
  const { centre } = navOf(world).graph;
  const area = provinceKm2(world);
  let [has, all] = [0, 0];
  for (const p of u.land) {
    all += area[p]!;
    if (world.cells.owner[centre[p] ?? -1] === u.lead) has += area[p]!;
  }
  return all > 0 ? has / all : 0;
}

/** The lead of union `u` takes its people's name and flag, for good. */
function named(world: World, u: Union): void {
  world.identities.set(u.lead, u.as);
  world.namesVersion++;
  world.flagsVersion++;
  if (u.people !== 0) world.nations.cols.revivalsLeft[u.people] = 0;
  world.out.emit(world.tick, EventKind.UnionNamed, u.lead, 0, u.id, NaN);
}

/**
 * What a peace that `W` won over `L` does to the unions, once its land has changed hands: of a war between states (`settle`), and of a rising's (`makePeace`:
 * Lombardy free of Austria with Sardinia's help). `ceded`: the land given up, from whom and to whom; `took`: whether anything was given up at all.
 */
export function peaceOfUnions(world: World, W: readonly number[], L: readonly number[], ceded: readonly { from: number; to: number }[], took: boolean): void {
  for (const u of world.unions?.list ?? []) {
    if (took && (u.opens === 'any' || W.includes(u.lead))) {
      for (const g of L) {
        // Who only came along and gave nothing up was not beaten: the leader was, and whoever lost land.
        if (g !== L[0] && !ceded.some((x) => x.from === g)) continue;
        if (u.states.includes(g) || !(u.against.includes(g) || u.states.some((s) => lives(world, s) && keepersOf(world, u, s).includes(g))) || stateOf(world, u).beaten.includes(g)) continue;
        change(world, u).beaten.push(g);
        world.alliances.guarantees = world.alliances.guarantees.filter((x) => !(x.guarantor === g && u.states.includes(x.target)));
        world.alliances.changed();
        world.out.emit(world.tick, EventKind.KeeperBeaten, g, u.lead, u.id, NaN);
      }
    }
    const s = stateOf(world, u);
    const f = s.friend > 0 ? u.friends[s.friend - 1] : undefined;
    if (!f || ![W, L].some((side) => side.includes(u.lead) && side.includes(f.nation))) continue;
    // Its help was given: it is asked for anew.
    Object.assign(change(world, u), { friend: 0, until: 0 });
    if (W.includes(u.lead) && ceded.some((x) => x.to === u.lead)) pay(world, u, f);
  }
}

/**
 * The lead of `u` gives friend `f` the land it asked for its help, as far as it has it: its own from then on, and no core of the lead's (Savoy and Nice voted for it, 1860).
 * And what states of that people were its vassals are so no more (ROADMAP R555: the Pope that France had put back was bound to it for good, Naples lay beyond him, and Sardinia went
 * for it over the sea alone, one landing after another, and lost: so in six of the eight games of eighty in which its people stayed apart though Austria was beaten).
 */
function pay(world: World, u: Union, f: Friend): void {
  const g = navOf(world).graph;
  const { owner, controller, province } = world.cells;
  const goes = new Set(f.price.filter((p) => owner[g.centre[p] ?? -1] === u.lead));
  if (goes.size === 0) return;
  for (let c = 0; c < owner.length; c++) {
    if (owner[c] !== u.lead || !goes.has(province[c]!)) continue;
    const held = controller[c] === u.lead;
    world.setOwner(c, f.nation);
    if (held) world.setController(c, f.nation, false, FlipCause.peace);
  }
  for (const p of goes) if (world.provinces.core[p] === u.lead) world.provinces.core[p] = f.nation;
  world.out.emit(world.tick, EventKind.FriendPaid, f.nation, u.lead, u.id, NaN);
  for (const s of u.states) if (lives(world, s) && world.nations.cols.overlord[s] === f.nation) releasePuppet(world, s);
}
