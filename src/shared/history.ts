/**
 * History log rows for the UI and exports (PLAN 1.34a): what `a` and `b` mean per event kind,
 * the i18n message per kind, and the row shape the worker sends (names already resolved to
 * i18n keys or '=' + literal). No row shows an id (PLAN 3.12a): an alliance has its name and
 * its founder's, dissolved or not, and a Major Battle the city it began near.
 */
import { dateOfTick } from './calendar';
import { EventKind } from './events';
import type { WarStamp } from './warStamp';

/** 'town': a city founded or razed (PLAN 7.33b), named as the log keeps it, not as the city table has it now. */
export type HistoryRole = 'nation' | 'alliance' | 'battle' | 'city' | 'number' | 'side' | 'strike' | 'town' | 'hero' | 'fort';

/** A side of a sea battle in a row (PLAN 4.3c): its nation and the ships it lost, as nation + SIDE_SHIPS × ships. */
export const SIDE_SHIPS = 65536;
export function seaSide(v: number): { nation: number; ships: number } {
  return { nation: v % SIDE_SHIPS, ships: Math.floor(v / SIDE_SHIPS) };
}

/**
 * A month's raids on a bloc's convoys in a row (PLAN 7.33a, `ConvoyRaided`'s b): the bloc and the
 * gold taken in tenths, as bloc + SIDE_SHIPS × tenths. A row of a game saved before has the bloc
 * alone: gold 0.
 */
export function packConvoyTake(bloc: number, gold: number): number {
  return bloc + SIDE_SHIPS * Math.max(0, Math.round(10 * gold));
}
export function convoyTake(v: number): { nation: number; gold: number } {
  const s = seaSide(v);
  return { nation: s.nation, gold: s.ships / 10 };
}

/** The giant pancake's toll in a row (ROADMAP R422): the men of formations and the people, as men + PANCAKE_PART × people. */
export const PANCAKE_PART = 2 ** 26;
export function packPancakeToll(men: number, people: number): number {
  return Math.min(PANCAKE_PART - 1, Math.max(0, Math.round(men))) + PANCAKE_PART * Math.min(PANCAKE_PART - 1, Math.max(0, Math.round(people)));
}
export function pancakeToll(v: number): { men: number; people: number } {
  return { men: v % PANCAKE_PART, people: Math.floor(v / PANCAKE_PART) };
}

/** What God Mode's Halve took, in a row (ROADMAP R429): the men of formations and the people in thousands, as men + PANCAKE_PART × thousands. */
export function packHalvedToll(men: number, thousands: number): number {
  return Math.min(PANCAKE_PART - 1, Math.max(0, Math.round(men))) + PANCAKE_PART * Math.min(PANCAKE_PART - 1, Math.max(0, Math.round(thousands)));
}
export function halvedToll(v: number): { men: number; people: number } {
  return { men: v % PANCAKE_PART, people: 1000 * Math.floor(v / PANCAKE_PART) };
}

/** A nuclear strike in a row (PLAN 6.5a): the nation struck (0 none), the yield (1 or 2) and the dead, as nation + SIDE_SHIPS × (yield + NUKE_YIELDS × dead). */
export const NUKE_YIELDS = 4;
export function packNukeStrike(nation: number, yieldN: number, dead: number): number {
  return nation + SIDE_SHIPS * (yieldN + NUKE_YIELDS * Math.round(dead));
}
export function nukeStrike(v: number): { nation: number; yieldN: number; dead: number } {
  const rest = Math.floor(v / SIDE_SHIPS);
  return { nation: v % SIDE_SHIPS, yieldN: rest % NUKE_YIELDS, dead: Math.floor(rest / NUKE_YIELDS) };
}

/**
 * What a burst destroyed of the forces there (PLAN 7.32b, `NukeToll`'s b): men (crews among them),
 * guns (artillery, anti-tank, anti-air) and tanks, as tanks + NUKE_PART × (guns + NUKE_PART × men).
 * Guns and tanks are held under NUKE_PART (a burst on a stacked theatre takes a few thousand);
 * men under 2^25, so the whole is under 2^53.
 */
export const NUKE_PART = 16384;
export interface NukeToll {
  men: number;
  guns: number;
  tanks: number;
}
export function packNukeToll(t: NukeToll): number {
  const part = (v: number): number => Math.min(NUKE_PART - 1, Math.max(0, Math.round(v)));
  return part(t.tanks) + NUKE_PART * (part(t.guns) + NUKE_PART * Math.max(0, Math.round(t.men)));
}
export function nukeToll(v: number): NukeToll {
  const rest = Math.floor(v / NUKE_PART);
  return { men: Math.floor(rest / NUKE_PART), guns: rest % NUKE_PART, tanks: v % NUKE_PART };
}

/** Roles of a and b per historic kind. */
export const HISTORY_ROLES: Readonly<Record<number, readonly [HistoryRole, HistoryRole]>> = {
  [EventKind.Bankruptcy]: ['nation', 'number'],
  [EventKind.CapitalCaptured]: ['nation', 'nation'],
  [EventKind.NationEliminated]: ['nation', 'number'],
  [EventKind.WarDeclared]: ['nation', 'nation'],
  [EventKind.PeaceSigned]: ['nation', 'nation'],
  [EventKind.AllianceLeft]: ['nation', 'alliance'],
  [EventKind.AllianceDissolved]: ['alliance', 'nation'],
  [EventKind.UnionFormed]: ['alliance', 'nation'],
  [EventKind.AllianceJoined]: ['nation', 'alliance'],
  [EventKind.PuppetCreated]: ['nation', 'nation'],
  [EventKind.PuppetReleased]: ['nation', 'nation'],
  [EventKind.PuppetRevolt]: ['nation', 'nation'],
  [EventKind.PuppetIntegrated]: ['nation', 'nation'],
  [EventKind.RevoltSpawned]: ['nation', 'nation'],
  [EventKind.NationRevived]: ['nation', 'number'],
  [EventKind.NationCollapsed]: ['nation', 'number'],
  [EventKind.MajorBattleStarted]: ['battle', 'city'],
  [EventKind.MajorBattleEnded]: ['battle', 'nation'],
  [EventKind.NationAnnexed]: ['nation', 'nation'],
  [EventKind.FormationsDisbanded]: ['nation', 'number'],
  [EventKind.LandCeded]: ['nation', 'nation'],
  [EventKind.WarEnded]: ['nation', 'nation'],
  [EventKind.SeaBattle]: ['side', 'side'],
  // The bloc raided and the gold taken (PLAN 7.33a).
  [EventKind.ConvoyRaided]: ['nation', 'side'],
  [EventKind.AirWar]: ['side', 'side'],
  [EventKind.AirRaids]: ['nation', 'side'],
  [EventKind.NukeCasualties]: ['nation', 'strike'],
  // An AI's decision to strike (PLAN 6.7): its utility × 1000, told in words (PLAN 7.25c).
  [EventKind.NukeDecided]: ['nation', 'number'],
  // A burst's forces destroyed (PLAN 7.32b): read into its strike's row, not a row of its own.
  [EventKind.NukeToll]: ['nation', 'number'],
  // What a peace asked (ROADMAP R526): read into its peace's row, not a row of its own.
  [EventKind.PeaceTerms]: ['number', 'number'],
  // Who was beaten in a battle and what it cost (ROADMAP R527): read into its battle's row, not a row of its own.
  [EventKind.BattleToll]: ['nation', 'nation'],
  // A siege (ROADMAP R528): the fortress, by its number in the scenario's file, and who leads it; whose the fortress was, read into the siege's row, not a row of its own.
  [EventKind.SiegeBegan]: ['fort', 'nation'],
  [EventKind.FortressFell]: ['fort', 'nation'],
  [EventKind.SiegeRaised]: ['fort', 'nation'],
  [EventKind.SiegeToll]: ['nation', 'nation'],
  // The states that unite (ROADMAP R529): a friend's promise to a lead, who kept them apart beaten, the friend paid.
  [EventKind.FriendStands]: ['nation', 'nation'],
  [EventKind.KeeperBeaten]: ['nation', 'nation'],
  [EventKind.FriendPaid]: ['nation', 'nation'],
  // A pledge of the scenario's time given or run out (ROADMAP R555): the guarantor, whom it guards; which of the two is `HistoryRow.as`.
  [EventKind.PledgeNews]: ['nation', 'nation'],
  // An army's new arm (ROADMAP R559): whose; which arm is `HistoryRow.note`.
  [EventKind.NewArms]: ['nation', 'number'],
  // Its lead with its people's name (told by the union's own sentence).
  [EventKind.UnionNamed]: ['nation', 'number'],
  // A warhead's bomber stopped short of its target (ROADMAP R133): the nation that sent it, the launch's number.
  [EventKind.NukeIntercepted]: ['nation', 'number'],
  // God Mode's acts (PLAN 7.33b): a nation set down on another's land, a town founded or razed in it.
  [EventKind.NationSpawned]: ['nation', 'nation'],
  [EventKind.CitySpawned]: ['town', 'nation'],
  [EventKind.CityRazed]: ['town', 'nation'],
  // God Mode's Breakthrough at war (ROADMAP R49a): the nation, the city nearest its start.
  [EventKind.GodBreakthrough]: ['nation', 'city'],
  // God Mode's giant pancake (ROADMAP R422): come down, and gone with its toll.
  [EventKind.PancakeLanded]: ['number', 'number'],
  [EventKind.PancakeGone]: ['number', 'number'],
  // God Mode's Halve (ROADMAP R429): what went.
  [EventKind.WorldHalved]: ['number', 'number'],
  // A holder's last means of delivery lost (PLAN 7.37b3): the enemy that took its airbase, or none.
  [EventKind.NukeMeansLost]: ['nation', 'nation'],
  // A new nuclear power (PLAN 7.37i): its income's rank that day, told in words.
  [EventKind.NuclearPower]: ['nation', 'number'],
  // A forced war's bonds broken (PLAN 7.175a): the attacker, the nation war was declared on.
  [EventKind.BondsBroken]: ['nation', 'nation'],
  // A guarantee lapsed at a war between its two (PLAN 7.190): the guarantor, the target.
  [EventKind.GuaranteeLapsed]: ['nation', 'nation'],
  // A nation called into a war by a bond (ROADMAP R55i): it, the one it stands beside.
  [EventKind.WarJoined]: ['nation', 'nation'],
  // A nation out of a war that goes on (PLAN 7.190): it, the enemy's leader.
  [EventKind.WarLeft]: ['nation', 'nation'],
  // A hero lost and back (ROADMAP R12): its nation, its roster row (named by its template).
  [EventKind.HeroLost]: ['nation', 'hero'],
  [EventKind.HeroReturned]: ['nation', 'hero'],
  // News of a commander (ROADMAP R553): his nation, his row and what it is (`HistoryRow.as`; his name is the row's `bn`).
  [EventKind.CommanderNews]: ['nation', 'hero'],
  // A default with nothing to fragment (ROADMAP R7): the nation, the debt voided.
  [EventKind.NationDefaulted]: ['nation', 'number'],
  // The player's formations sent home (ROADMAP R21d): the nation, how many.
  [EventKind.FormationsSentHome]: ['nation', 'number'],
  // The historical track (ROADMAP R62b): an event passed over (the nation it names first, its number); its end (why).
  [EventKind.TrackSkipped]: ['nation', 'number'],
  [EventKind.TrackEnded]: ['nation', 'number'],
  // A nation born on the track's date (ROADMAP R62d): it, the nation that gave it most land.
  [EventKind.NationBorn]: ['nation', 'nation'],
  // An event of the track by its name (ROADMAP R62j1): its number, the nation it names first.
  [EventKind.TrackEvent]: ['number', 'nation'],
  // A rising of the scenario's start (ROADMAP R521): its row in the file, the nation that rose or whose government fell.
  [EventKind.Rising]: ['number', 'nation'],
  [EventKind.BlocAid]: ['nation', 'nation'],
  [EventKind.MassingSeen]: ['nation', 'nation'],
  [EventKind.MassingCalledOff]: ['nation', 'nation'],
  // A world of few nations at peace and its reason (ROADMAP R222): the reason's code, how many realms share it.
  [EventKind.PeaceHeld]: ['number', 'number'],
};

/**
 * The kinds whose row of History has a place, which a click on the row flies to (ROADMAP R141): the log's x and y are a
 * point of the map (a battle's, a strike's, a city's, the middle of land that went over or rose) or, for an annexation,
 * the worker's (`historyRows`: the target's capital, as the ticker has it). HISTORY_UNPLACED are the others: no place
 * in the log (a war, a peace, an alliance, a puppet's change of bond), or numbers of another meaning there (the bonds a
 * forced war broke, why a nation joined, why the track passed an event over). Each kind of the log is in one of the two
 * (`historyPlace.test.ts`).
 */
export const HISTORY_PLACED: ReadonlySet<number> = new Set<number>([
  EventKind.CapitalCaptured,
  EventKind.RevoltSpawned,
  EventKind.NationRevived,
  EventKind.MajorBattleStarted,
  EventKind.MajorBattleEnded,
  EventKind.NationAnnexed,
  EventKind.LandCeded,
  EventKind.SeaBattle,
  EventKind.ConvoyRaided,
  EventKind.AirWar,
  EventKind.AirRaids,
  EventKind.NukeCasualties,
  EventKind.NukeDecided,
  EventKind.NukeToll,
  EventKind.NukeIntercepted,
  EventKind.NationSpawned,
  EventKind.CitySpawned,
  EventKind.CityRazed,
  EventKind.GodBreakthrough,
  EventKind.PancakeLanded,
  EventKind.PancakeGone,
  EventKind.WorldHalved,
  EventKind.NukeMeansLost,
  EventKind.NuclearPower,
  EventKind.HeroLost,
  EventKind.HeroReturned,
  EventKind.CommanderNews,
  EventKind.NewArms,
  EventKind.FormationsSentHome,
  EventKind.NationBorn,
  EventKind.MassingSeen,
  EventKind.MassingCalledOff,
  EventKind.TrackEvent,
  EventKind.Rising,
  EventKind.SiegeBegan,
  EventKind.FortressFell,
  EventKind.SiegeRaised,
]);
export const HISTORY_UNPLACED: ReadonlySet<number> = new Set<number>([
  EventKind.PeaceHeld,
  EventKind.Bankruptcy,
  EventKind.NationEliminated,
  EventKind.WarDeclared,
  EventKind.PeaceSigned,
  EventKind.PeaceTerms,
  EventKind.BattleToll,
  EventKind.SiegeToll,
  EventKind.FriendStands,
  EventKind.PledgeNews,
  EventKind.KeeperBeaten,
  EventKind.FriendPaid,
  EventKind.UnionNamed,
  EventKind.AllianceLeft,
  EventKind.AllianceDissolved,
  EventKind.UnionFormed,
  EventKind.AllianceJoined,
  EventKind.PuppetCreated,
  EventKind.PuppetReleased,
  EventKind.PuppetRevolt,
  EventKind.PuppetIntegrated,
  EventKind.NationCollapsed,
  EventKind.FormationsDisbanded,
  EventKind.WarEnded,
  EventKind.BondsBroken,
  EventKind.GuaranteeLapsed,
  EventKind.WarJoined,
  EventKind.WarLeft,
  EventKind.NationDefaulted,
  EventKind.TrackSkipped,
  EventKind.TrackEnded,
]);

/** A row of History's place (ROADMAP R141), or null: a kind of HISTORY_PLACED whose row has both numbers. */
export function historyPlace(r: Pick<HistoryRow, 'kind' | 'x' | 'y'>): [number, number] | null {
  return HISTORY_PLACED.has(r.kind) && r.x !== null && r.y !== null && Number.isFinite(r.x) && Number.isFinite(r.y) ? [r.x, r.y] : null;
}

/**
 * What the director's camera goes to (ROADMAP R142): a new war (at the ticker's place, the capital of the nation it was
 * declared on), a Major Battle, a capital taken, a nuclear strike, a rising (R521). The worker sends the rows of these kinds since its last
 * message (`directorRows`), DIRECTOR_ROWS at most, the newest.
 */
export const DIRECTOR_KINDS: ReadonlySet<number> = new Set<number>([EventKind.WarDeclared, EventKind.MajorBattleStarted, EventKind.CapitalCaptured, EventKind.NukeCasualties, EventKind.Rising]);
export const DIRECTOR_ROWS = 40;

/** Stable English type name of a kind (filters, CSV/JSON `type`). */
export function kindName(kind: number): string {
  for (const [k, v] of Object.entries(EventKind)) if (v === kind) return k;
  return `Kind${kind}`;
}

/** A history row as sent by the worker: names of a and b resolved (i18n key or '=' + literal; '' if none). */
export interface HistoryRow {
  tick: number;
  kind: number;
  a: number;
  b: number;
  x: number | null;
  y: number | null;
  an: string;
  bn: string;
  /** The founder of the row's alliance, as a name ('' when the row has no alliance or it is not known). */
  of: string;
  /**
   * What the row is of, where its kind has more than one sentence (PLAN 3.12b; absent: the
   * kind's own). A `RevoltSpawned` is 'revived' when its a is a dead nation that returned in that
   * hour, and 'joined' when a was a nation of rebels already and the land rose to it. A
   * `LandCeded` is 'left' when its b died in that hour (PLAN 3.12b2); its own sentence is of
   * land that rose and went back to its core nation. An `AllianceJoined` is 'founded' when it is
   * the founder's at the founding (PLAN 3.12Rg1): the first row that names the alliance. A
   * `WarEnded` is 'puppet' when the log tells whose puppet its b became in that hour (PLAN
   * 3.12Rn): `cn` names the overlord.
   */
  as?: HistoryAs;
  /** A third nation's name, where the row's sentence has one ({c}): the new overlord of a `WarEnded` that is 'puppet'. */
  cn?: string;
  /** The id of that nation, where the row is of it too: who lost a battle that was won (ROADMAP R527), whose a fortress is that is besieged or fell (R528). */
  c?: number;
  /** The men the winner (b) and the beaten (`cn`) of a battle lost in it (ROADMAP R527): its `BattleToll`, the row after it in the log. Absent where a battle has none (1938's). */
  fell?: { won: number; lost: number };
  /** A siege's days, and the men in the fortress; at its fall those who laid down their arms (ROADMAP R528): its `SiegeToll`, the row after it in the log. */
  siege?: { days: number; men: number };
  /** The city nearest a nuclear strike or a decision to strike, as a name ('=' + literal; PLAN 6.11c, 7.25c), where the log knows one. */
  near?: string;
  /** An event of the historical track's name, its timeline's `note` (ROADMAP R62j1); a rising's headline, its i18n key (R521), and an army's new arm (R559). */
  note?: string;
  /** Its timeline's kind (`occupy`, `objective`…): a note that is a bare place is told by it (ROADMAP R156). */
  trackKind?: string;
  /** An `allianceJoin`'s alliance name key ("alliance.nato"): the row names the alliance joined (ROADMAP R164). */
  trackAlliance?: string;
  /**
   * What a nuclear strike destroyed of the forces there (PLAN 7.32b): its `NukeToll`, the row after
   * it in the log. Absent in a game saved before: its sentence then has the dead alone.
   */
  toll?: NukeToll;
  /** The bonds a forced war broke (`BondsBroken`, PLAN 7.175a): a sum of `Bond`'s bits, the log's y. */
  bonds?: number;
  /** What a peace asked of the beaten (ROADMAP R526): its `PeaceTerms`, the row after it in the log. */
  terms?: PeaceAsks;
  /** The people whose states unite that the row is of (ROADMAP R529): its union's id in the scenario's file ("italy"). */
  union?: string;
}

/** What a beaten state gives up: a province's name ('' for none), how many more, and for how many months it pays (0: it does not). */
export interface PeaceAsks {
  land: string;
  more: number;
  months: number;
}

export type HistoryAs = 'revolt' | 'revived' | 'joined' | 'left' | 'founded' | 'puppet' | 'alliance' | 'guarantee' | 'changed' | 'date' | 'intervention' | 'free' | 'track' | 'trackEnd' | 'rising' | 'league' | 'friend' | 'beat' | 'siege' | 'union' | 'comes' | 'taken' | 'leaves' | 'dies' | 'pledged' | 'pledgeEnds' | 'first';

/** The major events, which the ticker tells as they happen (PLAN 3.12c): war, peace, a capital taken, a nation's death or return. */
export const TICKER_KINDS: ReadonlySet<number> = new Set<number>([
  EventKind.WarDeclared,
  EventKind.PeaceSigned,
  EventKind.WarEnded,
  EventKind.CapitalCaptured,
  EventKind.NationEliminated,
  EventKind.NationCollapsed,
  EventKind.NationAnnexed,
  EventKind.NationRevived,
  // A nuclear strike (PLAN 6.5a).
  EventKind.NukeCasualties,
  // A warhead's bomber stopped short (ROADMAP R133).
  EventKind.NukeIntercepted,
  // The month's air war (PLAN 5.11a): its largest row of each kind (`tickerRows`).
  EventKind.AirWar,
  EventKind.AirRaids,
  // God Mode's acts (PLAN 7.33b).
  EventKind.NationSpawned,
  EventKind.CitySpawned,
  EventKind.CityRazed,
  EventKind.GodBreakthrough,
  EventKind.PancakeLanded,
  EventKind.PancakeGone,
  EventKind.WorldHalved,
  // A holder's last means of delivery lost (PLAN 7.37b3).
  EventKind.NukeMeansLost,
  // A new nuclear power (PLAN 7.37i).
  EventKind.NuclearPower,
  // The bonds a forced war broke (PLAN 7.175a), told before its declaration.
  // An army gathered at a border (ROADMAP R122): the war it prepares is weeks off, and is watched for.
  EventKind.MassingSeen,
  EventKind.MassingCalledOff,
  EventKind.BondsBroken,
  // The historical track's events by their names (ROADMAP R62j1), and its end (R64a).
  EventKind.TrackEvent,
  EventKind.TrackEnded,
  // A rising by its headline (ROADMAP R521).
  EventKind.Rising,
  // A war a nation left while it goes on, and a puppet's revolt (PLAN 7.192, critic run 26's 1).
  EventKind.WarLeft,
  EventKind.PuppetRevolt,
  // A puppet freed, or broken free of an overlord overrun: the cause of its "left its war" rows (ROADMAP R42d,
  // critic run 49, R49-N2).
  EventKind.PuppetReleased,
  // A hero lost and back (ROADMAP R12).
  EventKind.HeroLost,
  EventKind.HeroReturned,
  // A commander who comes, is taken, is free again, leaves or dies (ROADMAP R553).
  EventKind.CommanderNews,
  // A battle won, in a time of battles, where the two lost TOLD_LOSSES men or more (ROADMAP R527).
  EventKind.MajorBattleEnded,
  // The sieges of a time of fortresses (ROADMAP R528).
  EventKind.SiegeBegan,
  EventKind.FortressFell,
  EventKind.SiegeRaised,
  // The states that unite (ROADMAP R529).
  ...[EventKind.FriendStands, EventKind.KeeperBeaten, EventKind.FriendPaid, EventKind.UnionNamed],
  // A power's pledge given or run out (ROADMAP R555).
  EventKind.PledgeNews,
  // An army's new arm (ROADMAP R559).
  EventKind.NewArms,
]);
/** The rows of the states that unite (ROADMAP R529): their x is no place but a number, the power a friend stands against or the union's in its file. */
export const UNION_KINDS: ReadonlySet<number> = new Set<number>([EventKind.FriendStands, EventKind.KeeperBeaten, EventKind.FriendPaid, EventKind.UnionNamed]);
/** The three rows of a siege (ROADMAP R528): each names the fortress, who leads, and (`HistoryRow.c`) whose it is. */
export const SIEGE_KINDS: ReadonlySet<number> = new Set<number>([EventKind.SiegeBegan, EventKind.FortressFell, EventKind.SiegeRaised]);
/** The men lost in a battle, by both, from which the ticker tells it. */
export const TOLD_LOSSES = 5000;
/** Kinds of which the ticker takes one row an hour, the last logged: a month's air rows, logged the largest last. */
export const TICKER_ONE_AN_HOUR: ReadonlySet<number> = new Set<number>([EventKind.AirWar, EventKind.AirRaids]);
/**
 * The tallies (ROADMAP R280): a month's or a quarter's figures, not an event. The ticker has them only while it has no
 * headline; History lists them with its "Reports" alone.
 */
export const REPORT_KINDS: ReadonlySet<number> = new Set<number>([EventKind.AirWar, EventKind.AirRaids, EventKind.ConvoyRaided]);
/** The ticker holds this many rows at most, */
export const TICKER_ROWS = 5;
/** and none older than this many hours of the game (30 days). */
export const TICKER_HOURS = 24 * 30;

/**
 * The rows a player is told of as alerts (ROADMAP R281): those of these kinds that name its nation as a or b; of a
 * nation's end (`END_KINDS`) its own alone (R323); a rising's headline (R521) for the war it tells too; a battle it won or lost, where a battle has a beaten (R527); a siege it leads, or of a fortress of its own (R528);
 * a friend's promise against it too (R529).
 */
export const END_KINDS: ReadonlySet<number> = new Set<number>([EventKind.NationEliminated, EventKind.NationCollapsed, EventKind.NationAnnexed]);
export const ALERT_KINDS: ReadonlySet<number> = new Set<number>([EventKind.WarDeclared, EventKind.WarJoined, EventKind.PeaceSigned, EventKind.WarEnded, EventKind.CapitalCaptured, EventKind.MassingSeen, EventKind.PuppetRevolt, EventKind.Rising, EventKind.MajorBattleEnded, EventKind.SiegeBegan, EventKind.FortressFell, EventKind.SiegeRaised, EventKind.CommanderNews, ...UNION_KINDS, ...END_KINDS]);

/** A row of the ticker: a history row with its number in the log and a place, always. */
export interface TickerRow extends HistoryRow {
  /** The row's number in the log: a row is known by it. */
  i: number;
  x: number;
  y: number;
  /** An alert of the end of a war of the player's: what is stamped on it (ROADMAP R460). */
  stamp?: WarStamp;
}

export interface HistoryFilter {
  /** Event kind (null = all). */
  kind: number | null;
  /** Nation id appearing as a or b in a nation role (null = all). */
  nation: number | null;
  /** Inclusive year range (null = open). */
  fromYear: number | null;
  toYear: number | null;
  /** "My wars only" (ROADMAP R53f): the nation played, whose war rows (`WAR_KINDS`) naming it are kept; null = all. */
  mine: number | null;
}

/**
 * The kinds of a war's rows (ROADMAP R53f; critic run 54's idea from Europa Universalis: "my wars only"): wars declared,
 * left and ended, peace, captures and annexations, land ceded, battles won (a major battle's row names its winner
 * alone), sieges, sea and air war, raids, nuclear strikes and their means, God's breakthroughs, forced bonds and guarantees
 * broken, a nation's end, heroes lost; not its economy, alliances, puppets' politics or revolts.
 */
export const WAR_KINDS: ReadonlySet<number> = new Set([
  EventKind.WarDeclared,
  EventKind.PeaceSigned,
  EventKind.WarEnded,
  EventKind.WarLeft,
  EventKind.CapitalCaptured,
  EventKind.NationAnnexed,
  EventKind.NationEliminated,
  EventKind.LandCeded,
  EventKind.MajorBattleEnded,
  EventKind.SiegeBegan,
  EventKind.FortressFell,
  EventKind.SiegeRaised,
  EventKind.FriendPaid,
  EventKind.SeaBattle,
  EventKind.ConvoyRaided,
  EventKind.AirWar,
  EventKind.AirRaids,
  EventKind.NukeCasualties,
  EventKind.NukeDecided,
  EventKind.NukeIntercepted,
  EventKind.NukeMeansLost,
  EventKind.GodBreakthrough,
  EventKind.MassingSeen,
  EventKind.MassingCalledOff,
  EventKind.BondsBroken,
  EventKind.GuaranteeLapsed,
  EventKind.HeroLost,
  EventKind.CommanderNews,
  EventKind.WarJoined,
  EventKind.TrackEnded,
  EventKind.NationBorn,
]);

export const NO_FILTER: HistoryFilter = { kind: null, nation: null, fromYear: null, toYear: null, mine: null };

/** The nation a row's a or b names in its role (a side's or a strike's too: PLAN 7.33a), 0 when it names none. */
export function roleNation(role: HistoryRole, v: number): number {
  return role === 'nation' ? v : role === 'side' ? seaSide(v).nation : role === 'strike' ? nukeStrike(v).nation : 0;
}

/** Rows matching `f`; `startDay` dates the ticks. Order is kept. */
/**
 * Rows oldest first, as History shows them: the newest hour first, each hour's rows in the order they were logged
 * (ROADMAP R49b; critic run 51, R51-N5: every row reversed, a release stood under the "left its war" rows it caused,
 * which the ticker, R43d, tells after it). One hour reads as the ticker reads it.
 */
export function newestHourFirst<T extends { tick: number }>(rows: readonly T[]): T[] {
  const out: T[] = [];
  let end = rows.length;
  while (end > 0) {
    let start = end - 1;
    while (start > 0 && rows[start - 1]!.tick === rows[end - 1]!.tick) start--;
    for (let i = start; i < end; i++) out.push(rows[i]!);
    end = start;
  }
  return out;
}

/**
 * For rows in the order History shows them (`newestHourFirst`): whether each follows the row above, of its hour and
 * naming a nation the rows it follows name (ROADMAP R60e; critic run 61, R61-N5: "made peace with Free San Salvador"
 * above "was annexed" and "was destroyed", one hour, read as a peace after the nation was gone in a list read newest
 * first). Such a row is drawn under its cause, marked; each hour stays cause first (ADR-865). Rows of one hour that name
 * no nation in common start a group of their own.
 */
export function followsAbove(rows: readonly HistoryRow[]): boolean[] {
  const out: boolean[] = [];
  let group = new Set<number>();
  const nationsOf = (r: HistoryRow): number[] => {
    const [ra, rb] = HISTORY_ROLES[r.kind] ?? ['number', 'number'];
    return [roleNation(ra, r.a), roleNation(rb, r.b), r.c ?? 0].filter((n) => n !== 0);
  };
  for (const [i, r] of rows.entries()) {
    const ns = nationsOf(r);
    const follows = i > 0 && rows[i - 1]!.tick === r.tick && ns.some((n) => group.has(n));
    if (!follows) group = new Set();
    for (const n of ns) group.add(n);
    out.push(follows);
  }
  return out;
}

export function filterHistory(rows: readonly HistoryRow[], f: HistoryFilter, startDay: number): HistoryRow[] {
  const joined = f.mine !== null ? joinedWarRows(rows, f.mine) : new Set<HistoryRow>();
  return rows.filter((r) => {
    if (f.kind !== null && r.kind !== f.kind) return false;
    if (f.nation !== null) {
      const [ra, rb] = HISTORY_ROLES[r.kind] ?? ['number', 'number'];
      if (roleNation(ra, r.a) !== f.nation && roleNation(rb, r.b) !== f.nation && r.c !== f.nation) return false;
    }
    if (f.mine !== null) {
      if (!WAR_KINDS.has(r.kind)) return false;
      const [ra, rb] = HISTORY_ROLES[r.kind] ?? ['number', 'number'];
      if (roleNation(ra, r.a) !== f.mine && roleNation(rb, r.b) !== f.mine && r.c !== f.mine && !joined.has(r)) return false;
    }
    if (f.fromYear !== null || f.toYear !== null) {
      const y = dateOfTick(startDay, r.tick).year;
      if (f.fromYear !== null && y < f.fromYear) return false;
      if (f.toYear !== null && y > f.toYear) return false;
    }
    return true;
  });
}

/**
 * The declaration and the peace of each war nation `n` was called into (`WarJoined`; ROADMAP R55i, critic run 55,
 * R55-N1: "My wars only" kept France's battles of Germany's war on Poland but not the war, nor its end, as neither names
 * France): the `WarDeclared` logged before the join in its hour, and the first `PeaceSigned` of the same two after it.
 */
function joinedWarRows(rows: readonly HistoryRow[], n: number): Set<HistoryRow> {
  const out = new Set<HistoryRow>();
  const open = new Map<string, number>();
  const pair = (a: number, b: number): string => (a < b ? `${a}:${b}` : `${b}:${a}`);
  let declared: HistoryRow | null = null;
  for (const r of rows) {
    if (r.kind === EventKind.WarDeclared) declared = r;
    else if (r.kind === EventKind.WarJoined && r.a === n && declared && declared.tick === r.tick) {
      out.add(declared);
      open.set(pair(declared.a, declared.b), r.tick);
    } else if (r.kind === EventKind.PeaceSigned && open.has(pair(r.a, r.b))) {
      out.add(r);
      open.delete(pair(r.a, r.b));
    }
  }
  return out;
}

/** ISO date (YYYY-MM-DD) of a tick. */
export function isoDate(startDay: number, tick: number): string {
  const d = dateOfTick(startDay, tick);
  const p = (n: number, w: number): string => String(n).padStart(w, '0');
  return `${p(d.year, 4)}-${p(d.month, 2)}-${p(d.day, 2)}`;
}

/** Export record: date, tick, type name, a/b ids and display names, and the rendered text. */
export interface HistoryExport {
  date: string;
  tick: number;
  type: string;
  a: number;
  aName: string;
  b: number;
  bName: string;
  text: string;
}

/**
 * The id an export gives a side of a row (PLAN 7.166): a side (a sea or air battle's, a raid's)
 * and a strike are a nation packed with a count, which the export's `a` and `b` gave raw
 * ("458771" for France and its 7 ships lost); the nation's id is what the column means. The count
 * is in the row's text.
 */
function exportId(role: HistoryRole | undefined, v: number): number {
  return role === 'side' || role === 'strike' ? roleNation(role, v) : v;
}

export function toExport(rows: readonly HistoryRow[], startDay: number, display: (key: string) => string, text: (r: HistoryRow) => string): HistoryExport[] {
  return rows.map((r) => {
    const [ra, rb] = HISTORY_ROLES[r.kind] ?? [undefined, undefined];
    return { date: isoDate(startDay, r.tick), tick: r.tick, type: kindName(r.kind), a: exportId(ra, r.a), aName: r.an ? display(r.an) : '', b: exportId(rb, r.b), bName: r.bn ? display(r.bn) : '', text: text(r) };
  });
}

const CSV_COLUMNS = ['date', 'tick', 'type', 'a', 'aName', 'b', 'bName', 'text'] as const;

/** RFC 4180 CSV with a header row (fields quoted when they contain `"`, `,` or a newline). */
export function toCsv(records: readonly HistoryExport[]): string {
  const q = (v: string | number): string => {
    const s = String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [CSV_COLUMNS.join(','), ...records.map((r) => CSV_COLUMNS.map((c) => q(r[c])).join(','))].join('\r\n') + '\r\n';
}
