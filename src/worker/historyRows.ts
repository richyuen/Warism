/**
 * The history log as the rows the UI reads (PLAN 1.34a, 3.12a): the names of a and b resolved,
 * so that no row has to show an id. An alliance has its name whether it lives or dissolved, and
 * its founder's; a Major Battle has the city it began near, at its end too.
 *
 * And what a row is of, where the log has one kind for more than one thing (PLAN 3.12b, `as`).
 * `RevoltSpawned` is emitted for a nation founded, for a dead one that returns (once for each
 * holder it takes land from, before its `NationRevived`) and for rebels that an area next to them
 * rises to: "Turkey broke away from Free Bursa" was the second. Told from the log alone: the
 * state is not asked, so a game saved before reads the same.
 *
 * `LandCeded` is two things (PLAN 3.12b2): land that rose and went back to its core nation, whose
 * holder lives, and what a nation that died in that hour left ('left'). Its death is told before
 * the land by a collapse and an annexation and after it by `eliminateNation`, so the deaths are
 * read first. The rows of one hour with the same a and b are one row, the first: they are one
 * month's revolts, an area each, and a death's land given at more than one step of it.
 *
 * `AllianceJoined` is emitted for every member of an alliance that is made, its founder first
 * (PLAN 3.12Rg1): "Mexico joined the Coalition of Mexico" was the founding. The founder's row is
 * 'founded' when no row before it names the alliance: a founder that left and joins again
 * joins, and so does the founder of an alliance older than the log.
 *
 * A nuclear strike (`NukeCasualties`) has the city nearest its burst (PLAN 6.11c, `near`).
 *
 * A town founded or razed (PLAN 7.33b) has the name the log keeps (`History.towns`), or, razed,
 * its definition's: the city's row is gone, or another city's by now.
 *
 * `NationSpawned` (God Mode's Spawn nation, PLAN 7.33b) is a nation set down, not a rising; land
 * that rises to it later "joined" it as land rises to rebels.
 *
 * `WarEnded` is of a war that a bond ended (PLAN 3.12Rn): its b, the last of its side, got an
 * overlord tied to the other side. The row before it in its hour tells whose puppet it became:
 * its own `PuppetCreated` (a peace's term), or the `NationAnnexed` of its overlord, whose annexer
 * has it now. The row is then 'puppet' and names the overlord ("The war between Germany and
 * Albania ended: Albania is now a puppet of Italy").
 */
import { CommanderNews, EventKind, JoinedBy, NewArms, PEACE_BY_TRACK_END, PledgeNews, RISING_HELP, TrackEnd } from '../shared/events';
import { DIRECTOR_KINDS, ALERT_KINDS, END_KINDS, REPORT_KINDS, DIRECTOR_ROWS, HISTORY_ROLES, nukeStrike, nukeToll, seaSide, TICKER_HOURS, TICKER_KINDS, TICKER_ONE_AN_HOUR, TOLD_LOSSES, SIEGE_KINDS, TICKER_ROWS, UNION_KINDS, type HistoryAs, type HistoryRole, type HistoryRow, type TickerRow } from '../shared/history';
import { HISTORY_STRIDE } from '../sim/history';
import { toldByNote } from '../sim/track';
import type { World } from '../sim/world';
import { WHITE_PEACE } from '../sim/systems/war';
import { warStamp } from '../shared/warStamp';

/** More than any nation id: a tick and a nation as one key. */
const NATION_KEY = 65536;

/** The kinds that tell a nation's death (a = the dead). */
const DEATHS: ReadonlySet<number> = new Set([EventKind.NationEliminated, EventKind.NationCollapsed, EventKind.NationAnnexed]);

/**
 * The nation whose puppet the b of the `WarEnded` at row `i` became in that hour, or 0 when the
 * log does not tell: of the rows of the hour before it, the nearest that made b a puppet or
 * annexed a nation (see the module comment).
 */
function overlordThen(rows: readonly number[], i: number): number {
  for (let j = i - HISTORY_STRIDE; j >= 0 && rows[j] === rows[i]; j -= HISTORY_STRIDE) {
    if (rows[j + 1] === EventKind.PuppetCreated && rows[j + 2] === rows[i + 3]) return rows[j + 3]!;
    if (rows[j + 1] === EventKind.NationAnnexed) return rows[j + 3]!;
  }
  return 0;
}

/**
 * The city nearest (x, y) on the map, its row, 0 when there is none; with `holder`, the nearest of the cities whose cell
 * it controls.
 */
export function nearestCity(world: World, x: number, y: number, holder = 0): number {
  const cc = world.cities.cols;
  const ctl = world.cells.controller;
  let best = 0;
  let bd = Infinity;
  world.cities.forEach((id) => {
    if (holder !== 0 && ctl[cc.cell[id]!] !== holder) return;
    const d = (cc.x[id]! - x) * (cc.x[id]! - x) + (cc.y[id]! - y) * (cc.y[id]! - y);
    if (d < bd) [bd, best] = [d, id];
  });
  return best;
}

/**
 * How far a strike's city of the struck land's holder may be, in cells, and still name it before a nearer one of
 * another holder (R78e; critic run 67: the 1958 burst on Hokkaido named for Nevelsk across the strait).
 */
const NEAR_HOLDER_CELLS = 12;

/**
 * City row `row`'s name at hour `tick` when the timeline has renamed it since (ROADMAP R87b; critic run 72, R72-N2: "29
 * October 1941 … near Tver"): the name it bore then, its definition's for null; undefined when its name now is the one.
 */
export function formerName(world: World, row: number, tick: number, defName: (def: number) => string): string | undefined {
  const former = world.cityFormer.get(row);
  if (former === undefined) return undefined;
  for (const [at, was] of former) if (tick < at) return was ?? defName(world.cities.cols.def[row]!);
  return undefined;
}

/** `cityName` as of hour `tick` (R87b). */
const cityNameAt = (world: World, tick: number, cityName: (row: number) => string, defName: (def: number) => string) => (row: number): string => formerName(world, row, tick, defName) ?? cityName(row);

/** The name ('=' + literal) of the city nearest a strike at (x, y), '' when it has none (PLAN 6.11c). */
export function strikeNear(world: World, x: number, y: number, cityName: (row: number) => string): string {
  if (Number.isNaN(x) || Number.isNaN(y)) return '';
  // The struck land's own city where one lies near; else the nearest of any holder (a burst at sea, or far inland).
  const { w, h } = world.cells;
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  const holder = cx >= 0 && cx < w && cy >= 0 && cy < h ? world.cells.controller[cy * w + cx]! : 0;
  const own = holder !== 0 ? nearestCity(world, x, y, holder) : 0;
  const cc = world.cities.cols;
  const ownNear = own !== 0 && (cc.x[own]! - x) ** 2 + (cc.y[own]! - y) ** 2 <= NEAR_HOLDER_CELLS ** 2;
  const c = ownNear ? own : nearestCity(world, x, y);
  const n = c !== 0 ? cityName(c) : '';
  return n ? `=${n}` : '';
}

/**
 * The toll of the strike at row `i` (PLAN 7.32b): the `NukeToll` logged right after it, of its
 * hour, striker and place; undefined in a game saved before.
 */
function tollAfter(rows: readonly number[], i: number): HistoryRow['toll'] {
  const j = i + HISTORY_STRIDE;
  if (j >= rows.length || rows[j + 1] !== EventKind.NukeToll || rows[j] !== rows[i] || rows[j + 2] !== rows[i + 2]) return undefined;
  if (!Object.is(rows[j + 4], rows[i + 4]) || !Object.is(rows[j + 5], rows[i + 5])) return undefined;
  return nukeToll(rows[j + 3]!);
}

/** What the peace at row `i` asked of the beaten (ROADMAP R526): the `PeaceTerms` logged right after it, in its hour; undefined for one that asked nothing. */
function termsAfter(rows: readonly number[], i: number, landName: (province: number) => string): HistoryRow['terms'] {
  const j = i + HISTORY_STRIDE;
  if (j >= rows.length || rows[j + 1] !== EventKind.PeaceTerms || rows[j] !== rows[i]) return undefined;
  return { land: rows[j + 3]! > 0 ? landName(rows[j + 2]!) : '', more: Math.max(0, rows[j + 3]! - 1), months: rows[j + 5]! };
}

/** Who was beaten in the battle whose end is row `i`, and the men the winner and the beaten lost in it (ROADMAP R527): the row after it; undefined for a battle without. */
function battleToll(rows: ArrayLike<number>, i: number): { loser: number; won: number; lost: number } | undefined {
  const j = i + HISTORY_STRIDE;
  if (rows[i + 1] !== EventKind.MajorBattleEnded || j >= rows.length || rows[j + 1] !== EventKind.BattleToll || rows[j] !== rows[i]) return undefined;
  return { loser: rows[j + 3]!, won: Math.round(rows[j + 4]!), lost: Math.round(rows[j + 5]!) };
}

/** Whether the ticker tells of the battle whose end is row `i`: one that somebody lost, and a great one (ROADMAP R527); 1938's fronts have a dozen a week, and none of them is told. */
function greatBattle(rows: ArrayLike<number>, i: number): boolean {
  const fell = battleToll(rows, i);
  return fell !== undefined && fell.won + fell.lost >= TOLD_LOSSES;
}

/** Of the siege in row `i` (ROADMAP R528): whose the fortress was, the days it had gone on and the men in it: the row after it. */
function siegeToll(rows: ArrayLike<number>, i: number): { of: number; days: number; men: number } | undefined {
  const j = i + HISTORY_STRIDE;
  if (!SIEGE_KINDS.has(rows[i + 1]!) || j >= rows.length || rows[j + 1] !== EventKind.SiegeToll || rows[j] !== rows[i]) return undefined;
  return { of: rows[j + 2]!, days: rows[j + 4]!, men: Math.round(rows[j + 5]!) };
}

/** The name ('=' + literal) of the fortress of number `v` (ROADMAP R528). */
function fortName(world: World, v: number): string {
  const n = world.forts?.nameOf(v) ?? '';
  return n ? `=${n}` : '';
}

/** The city that battle `id`, which ended in row `i`, began near: of the row in which it began; 0: the log has none. */
function battleCityOf(rows: ArrayLike<number>, i: number, id: number): number {
  for (let j = i - HISTORY_STRIDE; j >= 0; j -= HISTORY_STRIDE) if (rows[j + 1] === EventKind.MajorBattleStarted && rows[j + 2] === id) return rows[j + 3]!;
  return 0;
}

/**
 * The name ('=' + literal) of the town of the row at `i` of kind `kind` (PLAN 7.33b): the one the
 * log keeps, else that of a razed city's definition (`a`), else '' (a row of a game saved before
 * the town was named).
 */
function townName(world: World, i: number, kind: number, a: number, defName: (def: number) => string): string {
  const kept = world.history.towns.get(i / HISTORY_STRIDE);
  const n = kept ?? (kind === EventKind.CityRazed ? defName(a) : '');
  return n ? `=${n}` : '';
}

/** The kinds whose row names the city nearest its place: a strike (PLAN 6.11c), a decision to strike (PLAN 7.25c), a toll without its strike (PLAN 7.32b), a holder's last means lost (PLAN 7.37b3), a bomber stopped short (ROADMAP R133). */
const NEAR_KINDS: ReadonlySet<number> = new Set([EventKind.PancakeLanded, EventKind.PancakeGone, EventKind.NukeCasualties, EventKind.NukeIntercepted, EventKind.NukeDecided, EventKind.NukeToll, EventKind.NukeMeansLost, EventKind.CommanderNews, EventKind.HeroLost, EventKind.HeroReturned]);

/** A hero's name, by its roster row (ROADMAP R12): its template's i18n key, '' for a row the roster has not. */
function heroName(world: World, row: number): string {
  const r = world.heroRoster[row];
  const id = r ? world.rules?.templates[r.template]?.id : undefined;
  return id ? `template.${id}` : '';
}

/** What a commander's news is, by its b (ROADMAP R553): which sentence, his name's i18n key, and whose prisoner he is or was. */
function commanderNews(world: World, b: number, nation: (v: number) => string): Pick<HistoryRow, 'as' | 'bn' | 'c' | 'cn'> {
  const [row, rest] = [b % CommanderNews.each, Math.floor(b / CommanderNews.each)];
  const [what, by] = [rest % CommanderNews.kinds, Math.floor(rest / CommanderNews.kinds)];
  const as = (['comes', 'taken', 'free', 'leaves', 'dies'] as const)[what];
  const id = world.captains[row]?.id;
  return { ...(as ? { as } : {}), bn: id ? `commander.${id}` : '', ...(by !== 0 ? { c: by, cn: nation(by) } : {}) };
}

/**
 * `nationName` gives a nation's name (an i18n key or '=' + literal), `cityName` a city row's
 * plain name ('' when it has none), `defName` that of a city of the scenario's list, `landName` a province's.
 */
export function historyRows(world: World, nationName: (id: number) => string, cityName: (row: number) => string, defName: (def: number) => string = () => '', landName: (province: number) => string = () => ''): HistoryRow[] {
  const rows = world.history.rows;
  const alliances = new Map<number, { nameKey: string; founder: number }>();
  for (const a of world.alliances.past) alliances.set(a.id, a);
  for (const a of world.alliances.list) alliances.set(a.id, a);
  const nation = (v: number): string => (v !== 0 && world.nations.has(v) ? nationName(v) : '');
  /** The hour of the row at hand: its cities are named as of it (R87b). */
  let rowTick = 0;
  const city = (v: number): string => {
    const n = v !== 0 && world.cities.has(v) ? (formerName(world, v, rowTick, defName) ?? cityName(v)) : '';
    return n ? `=${n}` : '';
  };
  /** The city each Major Battle began near, by the battle's id. */
  const battleCity = new Map<number, string>();
  const name = (role: HistoryRole, v: number): string => {
    if (role === 'nation') return nation(v);
    if (role === 'side') return nation(seaSide(v).nation);
    if (role === 'strike') return nation(nukeStrike(v).nation);
    if (role === 'alliance') return alliances.get(v)?.nameKey ?? '';
    if (role === 'city') return city(v);
    if (role === 'battle') return battleCity.get(v) ?? '';
    if (role === 'hero') return heroName(world, v);
    if (role === 'fort') return fortName(world, v);
    return '';
  };
  /** tick * NATION_KEY + nation of every `NationRevived`: it follows the revolts of its hour. */
  const revived = new Set<number>();
  for (let i = 0; i < rows.length; i += HISTORY_STRIDE) if (rows[i + 1] === EventKind.NationRevived) revived.add(rows[i]! * NATION_KEY + rows[i + 2]!);
  /** tick * NATION_KEY + nation of every death. */
  const died = new Set<number>();
  for (let i = 0; i < rows.length; i += HISTORY_STRIDE) if (DEATHS.has(rows[i + 1]!)) died.add(rows[i]! * NATION_KEY + rows[i + 2]!);
  /** The (a, b) of the `LandCeded` rows of the hour `cededAt`, as a * NATION_KEY + b. */
  const ceded = new Set<number>();
  let cededAt = -1;
  /** The nations a revolt founded or brought back that have not died since. */
  const risen = new Set<number>();
  /** The alliances a row has named. */
  const named = new Set<number>();
  const revoltAs = (tick: number, a: number): HistoryAs | undefined => {
    const as = revived.has(tick * NATION_KEY + a) ? 'revived' : risen.has(a) ? 'joined' : undefined;
    risen.add(a);
    return as;
  };
  const out: HistoryRow[] = [];
  for (let i = 0; i < rows.length; i += HISTORY_STRIDE) {
    const [tick, kind, a, b, x, y] = [rows[i]!, rows[i + 1]!, rows[i + 2]!, rows[i + 3]!, rows[i + 4]!, rows[i + 5]!];
    rowTick = tick;
    // A burst's forces destroyed are its strike's row (PLAN 7.32b), not a row of their own.
    if (kind === EventKind.NukeToll && i > 0 && tollAfter(rows, i - HISTORY_STRIDE)) continue;
    // Nor what a peace asked, its peace's (ROADMAP R526).
    if (kind === EventKind.PeaceTerms) continue;
    // Nor who was beaten in a battle, the battle's (ROADMAP R527).
    if (kind === EventKind.BattleToll) continue;
    // Nor whose a besieged fortress was, the siege's (ROADMAP R528).
    if (kind === EventKind.SiegeToll) continue;
    // A transfer the timeline tells by its note (R65c): not told again as land handed over, nor as a nation destroyed.
    if ((kind === EventKind.NationEliminated && transferTold(world, tick, a)) || (kind === EventKind.LandCeded && transferTold(world, tick, b, a))) continue;
    if (kind === EventKind.LandCeded) {
      if (tick !== cededAt) ceded.clear();
      cededAt = tick;
      if (ceded.has(a * NATION_KEY + b)) continue;
      ceded.add(a * NATION_KEY + b);
    }
    const [ra, rb] = HISTORY_ROLES[kind] ?? ['number', 'number'];
    if (kind === EventKind.MajorBattleStarted) battleCity.set(a, city(b));
    const alId = ra === 'alliance' ? a : rb === 'alliance' ? b : 0;
    const al = alliances.get(alId);
    const founding = kind === EventKind.AllianceJoined && !named.has(alId) && a === al?.founder;
    if (alId !== 0) named.add(alId);
    const row: HistoryRow = { tick, kind, a, b, x: Number.isNaN(x) || kind === EventKind.PeaceSigned || unionJoined(rows, i) ? null : x, y: Number.isNaN(y) ? null : y, an: ra === 'town' ? townName(world, i, kind, a, defName) : name(ra, a), bn: name(rb, b), of: al ? nation(al.founder) : '' };
    // An annexation's place (ROADMAP R141): the log has none; the target's capital, as the ticker's row has it (a dead
    // nation keeps its capital's columns; one revived since has its new capital's).
    if (kind === EventKind.NationAnnexed && row.x === null) {
      const [cx, cy] = [world.nations.cols.capitalX[a] ?? 0, world.nations.cols.capitalY[a] ?? 0];
      if (cx !== 0 || cy !== 0) [row.x, row.y] = [cx, cy];
    }
    if (kind === EventKind.NationEliminated) risen.delete(a);
    if (kind === EventKind.NationSpawned) risen.add(a);
    const as = kind === EventKind.RevoltSpawned ? revoltAs(tick, a) : kind === EventKind.LandCeded && died.has(tick * NATION_KEY + b) ? 'left' : founding ? 'founded' : undefined;
    if (as) row.as = as;
    const over = kind === EventKind.WarEnded ? nation(overlordThen(rows, i)) : '';
    if (over) [row.as, row.cn] = ['puppet', over];
    const near = NEAR_KINDS.has(kind) ? strikeNear(world, x, y, cityNameAt(world, tick, cityName, defName)) : '';
    if (near) row.near = near;
    const toll = kind === EventKind.NukeCasualties ? tollAfter(rows, i) : undefined;
    if (toll) row.toll = toll;
    if (kind === EventKind.BondsBroken) [row.bonds, row.y] = [y, null];
    // An event of the historical track by its name (ROADMAP R62j1).
    if (kind === EventKind.TrackEvent) {
      const e = world.track?.events[a - 1];
      row.note = e?.note ?? '';
      if (e) row.trackKind = e.kind;
      if (e?.kind === 'allianceJoin' && e.nameKey) row.trackAlliance = e.nameKey;
    }
    if (kind === EventKind.Rising) row.note = risingKey(world, a);
    if (kind === EventKind.CommanderNews) Object.assign(row, commanderNews(world, b, nation));
    if (roseThen(rows, i) >= 0) row.as = 'revolt';
    // An annexation the timeline tells by its note (R64d).
    const told = kind === EventKind.NationAnnexed ? annexNote(world, rows[i]!, a, b) : '';
    if (told) [row.as, row.note] = ['track', told];
    if (unionJoined(rows, i)) row.as = 'union';
    if (kind === EventKind.PeaceSigned && endPeace(rows, i)) row.as = 'trackEnd';
    const terms = kind === EventKind.PeaceSigned ? termsAfter(rows, i, landName) : undefined;
    if (terms) row.terms = terms;
    const fell = battleToll(rows, i);
    if (fell) Object.assign(row, { as: 'beat', c: fell.loser, cn: nation(fell.loser), fell: { won: fell.won, lost: fell.lost } });
    const siege = siegeToll(rows, i);
    if (siege) Object.assign(row, { as: 'siege', c: siege.of, cn: nation(siege.of), siege: { days: siege.days, men: siege.men } });
    // Why it joined (ROADMAP R55i): its own sentence.
    // The historical track's end (ROADMAP R62d): its sentence by why.
    if (kind === EventKind.TrackEnded) row.as = b === TrackEnd.date ? 'date' : b === TrackEnd.intervention ? 'intervention' : b === TrackEnd.free ? 'free' : 'changed';
    // One the historical track adds to its side (ROADMAP R62b) is told as plainly joining.
    if (kind === EventKind.WarJoined) {
      row.y = null;
      const why = joinedAs(y);
      if (why) row.as = why;
    }
    if (UNION_KINDS.has(kind)) Object.assign(row, { x: null }, unionOf(world, kind, x, nation));
    // A power's pledge given or run out (ROADMAP R555): which, its y, is no place.
    if (kind === EventKind.PledgeNews) [row.as, row.y] = [pledgeAs(y), null];
    if (kind === EventKind.NewArms) Object.assign(row, newArms(world, b));
    out.push(row);
  }
  // A release before the wars it left, as the ticker tells it (ROADMAP R49b; critic run 51, R51-N5).
  return causeFirst(out);
}

/** The kinds whose b is the nation the event happened to (the one a war was declared on, the loser of a peace, the one a bond took out of its war, the lead of a people that unites). */
const PLACE_OF_B: ReadonlySet<number> = new Set([EventKind.WarDeclared, EventKind.PeaceSigned, EventKind.WarEnded, EventKind.BondsBroken, EventKind.GuaranteeLapsed, EventKind.PledgeNews, EventKind.FriendStands, EventKind.KeeperBeaten, EventKind.FriendPaid]);

/** The row of the hour of row `i` that is the annexation of `dead` by `by`, on either side of it in the log; -1: none. */
function annexedThen(rows: ArrayLike<number>, i: number, dead: number, by: number): number {
  const is = (j: number): boolean => rows[j + 1] === EventKind.NationAnnexed && rows[j + 2] === dead && rows[j + 3] === by;
  for (let j = i - HISTORY_STRIDE; j >= 0 && rows[j] === rows[i]; j -= HISTORY_STRIDE) if (is(j)) return j;
  for (let j = i + HISTORY_STRIDE; j < rows.length && rows[j] === rows[i]; j += HISTORY_STRIDE) if (is(j)) return j;
  return -1;
}

/**
 * The ticker's rows (PLAN 3.12c): the last `TICKER_ROWS` major events of the last `TICKER_HOURS`,
 * oldest first, read from the end of the log. A row whose event has no place has a capital as it
 * is now: of the nation a war was declared on, of a peace's loser, of the nation that died. A
 * death told twice in an hour (a collapse or an annexation, then `NationEliminated`) is one row,
 * the first. A peace whose winner annexed its loser in that hour is one row too, the annexation
 * (PLAN 3.12Rg2, ADR-215), on whichever side of the peace the log has it: a game saved before
 * has the peace last. A war that a bond ended is told as the history tells it (PLAN 3.12Rn).
 * A strike has the city nearest it when `cityName` names one (PLAN 6.11c).
 * A rising's headline stands alone for its hour: the people's return and the war it begins are not told beside it (ROADMAP R521).
 */
export function tickerRows(world: World, nationName: (id: number) => string, cityName: (row: number) => string = () => '', defName: (def: number) => string = () => '', landName: (province: number) => string = () => ''): TickerRow[] {
  const rows = world.history.rows;
  const nation = (v: number): string => (v !== 0 && world.nations.has(v) ? nationName(v) : '');
  const out: TickerRow[] = [];
  /** tick * 256 + kind of the one-an-hour rows taken (PLAN 5.11a). */
  const taken = new Set<number>();
  // The tallies, kept for a ticker with no headline (R280).
  const tallies: TickerRow[] = [];
  for (let i = rows.length - HISTORY_STRIDE; i >= 0 && out.length < TICKER_ROWS; i -= HISTORY_STRIDE) {
    const [tick, kind, a, b] = [rows[i]!, rows[i + 1]!, rows[i + 2]!, rows[i + 3]!];
    if (world.tick - tick > TICKER_HOURS) break;
    if (!TICKER_KINDS.has(kind)) continue;
    if ((kind === EventKind.NationEliminated && transferTold(world, tick, a)) || (kind === EventKind.LandCeded && transferTold(world, tick, b, a))) continue;
    if (TICKER_ONE_AN_HOUR.has(kind)) {
      if (taken.has(tick * 256 + kind)) continue;
      taken.add(tick * 256 + kind);
    }
    if (REPORT_KINDS.has(kind)) {
      if (tallies.length < TICKER_ROWS) tallies.push(tickerRowAt(world, i, nation, cityName, defName, landName));
      continue;
    }
    if (kind === EventKind.NationEliminated) {
      let told = false;
      for (let j = i - HISTORY_STRIDE; j >= 0 && rows[j] === tick && !told; j -= HISTORY_STRIDE) told = (rows[j + 1] === EventKind.NationCollapsed || rows[j + 1] === EventKind.NationAnnexed) && rows[j + 2] === a;
      if (told) continue;
    }
    if (kind === EventKind.PeaceSigned && annexedThen(rows, i, b, a) >= 0) continue;
    if (risingThen(rows, i) >= 0) continue;
    if (kind === EventKind.MajorBattleEnded && !greatBattle(rows, i)) continue;
    const rose = roseThen(rows, i);
    out.push(tickerRowAt(world, rose >= 0 ? rose : i, nation, cityName, defName, landName));
  }
  return causeFirst((out.length > 0 ? out : tallies).reverse());
}

/**
 * A puppet's release or rising told before the wars it left in that hour (ROADMAP R43d; critic run 50, R50-N4: "left
 * its war" twice, then "was freed from", their cause). The sim logs the wars left first (`leaveWarsBeside` before the
 * rising is judged); the ticker, oldest first, moves the release or rising above them, and History so (R49b). Order
 * kept otherwise.
 */
function causeFirst<T extends HistoryRow>(rows: T[]): T[] {
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    if (r.kind !== EventKind.PuppetReleased && r.kind !== EventKind.PuppetRevolt) continue;
    let j = i;
    while (j > 0 && rows[j - 1]!.tick === r.tick && rows[j - 1]!.kind === EventKind.WarLeft && rows[j - 1]!.a === r.a) j--;
    if (j < i) rows.splice(j, 0, ...rows.splice(i, 1));
  }
  return rows;
}

/**
 * The index of the row of the hour of row `i`, a holder's war on those who rose against it, in which they did (a `RevoltSpawned`), or -1: it is no such war. A revolt is a war of
 * independence, declared by the holder in the hour they rose: the ticker, the alert of its leader and the director tell the revolt (PLAN 7.165: a God Mode revolt read "Germany declared war on
 * Free Saxony"; ROADMAP R569: the alert and the caption still did).
 */
function roseThen(rows: ArrayLike<number>, i: number): number {
  if (rows[i + 1] !== EventKind.WarDeclared) return -1;
  const [holder, rebel] = [rows[i + 2]!, rows[i + 3]!];
  const is = (j: number): boolean => rows[j + 1] === EventKind.RevoltSpawned && rows[j + 2] === rebel && rows[j + 3] === holder;
  for (let j = i - HISTORY_STRIDE; j >= 0 && rows[j] === rows[i]; j -= HISTORY_STRIDE) if (is(j)) return j;
  for (let j = i + HISTORY_STRIDE; j < rows.length && rows[j] === rows[i]; j += HISTORY_STRIDE) if (is(j)) return j;
  return -1;
}

/**
 * Whether a timeline transfer told by its note tells the row (R65c; critic run 63: "Manchukuo was destroyed",
 * "Mengjiang was destroyed" and "Manchukuo and Mengjiang dissolved: China in name" on 18 August 1945): the land `from`
 * handed to `to` in the transfer's own hour (`to` given), or the end of `from` in that hour or the one after (`to`
 * absent). Only that transfer's rows (R70a; critic run 64, R64-N3: on 8 May 1945 "Czechoslovakia took land from
 * Hungary" was hidden by the hour's transfer of Hungarian land to the Soviet Union).
 */
function transferTold(world: World, tick: number, from: number, to?: number): boolean {
  const t = world.track;
  if (!t) return false;
  for (let j = 0; j < t.events.length; j++) {
    const e = t.events[j]!;
    if (e.kind !== 'transfer' || !e.from.some((g) => t.id(g) === from) || !toldByNote(t, j)) continue;
    if (to === undefined ? t.ticks[j] === tick || t.ticks[j] === tick - 1 : t.ticks[j] === tick && t.id(e.to) === to) return true;
  }
  return false;
}

/**
 * The note of the timeline's annexation of `target` by `annexer` at `tick` that is told by its note (`tell: 'note'`,
 * ROADMAP R64d; critic run 62, R62-N4: "Germany was annexed by Soviet Union" after the four zones), else ''.
 */
/**
 * Whether row `i`, a peace, is one the track's end made (R85c; critic run 70, R70-N1: the wars it ended read as ordinary
 * peaces): its x says so (R86a; critic run 71, R71-N1: a God peace signed in the hour its act ended the track read as
 * the end's).
 */
function endPeace(rows: ArrayLike<number>, i: number): boolean {
  return rows[i + 4] === PEACE_BY_TRACK_END;
}

function annexNote(world: World, tick: number, target: number, annexer: number): string {
  const t = world.track;
  if (!t) return '';
  for (let j = 0; j < t.events.length; j++) {
    const e = t.events[j]!;
    if (e.kind === 'annex' && e.tell === 'note' && e.note !== undefined && t.ticks[j] === tick && t.id(e.target) === target && t.id(e.annexer) === annexer) return e.note;
  }
  return '';
}

/**
 * The i18n key of a rising's headline (ROADMAP R521) by its row's a: `rising.<id>`; `.over` at its end; `.<nation>` where a power
 * comes. '' where the scenario has none such.
 */
function risingKey(world: World, a: number): string {
  const [help, what] = [Math.floor((a - 1) / RISING_HELP), (a - 1) % RISING_HELP];
  const def = world.risings?.defs[what >> 1];
  if (!def) return '';
  return `rising.${def.id}${help > 0 ? `.${def.help?.[help - 1]?.nation ?? ''}` : (what & 1) === 1 ? '.over' : ''}`;
}

/** What a row of an army's new arm tells (ROADMAP R559, `NewArms`): the arm, by its message, and whether no army had it before. */
function newArms(world: World, b: number): Pick<HistoryRow, 'note' | 'as'> {
  const tech = world.rules?.techs[Math.floor(b / NewArms.each)];
  return { note: tech ? `arms.${tech.id}` : '', ...(b % NewArms.each === NewArms.first ? { as: 'first' as const } : {}) };
}

/** Whether a power's pledge was given or ran out, by its y (ROADMAP R555): which sentence. */
const pledgeAs = (y: number): HistoryAs => (y === PledgeNews.given ? 'pledged' : 'pledgeEnds');

/** The sentence of a war joined, by why (`JoinedBy`; ROADMAP R55i, R521); none of its own for one the historical track adds to its side. */
function joinedAs(y: number): HistoryAs | undefined {
  return y === JoinedBy.guarantee ? 'guarantee' : y === JoinedBy.alliance ? 'alliance' : y === JoinedBy.rising ? 'rising' : y === JoinedBy.league ? 'league' : y === JoinedBy.friend ? 'friend' : undefined;
}

/** Whether row `i` of the log is a state that joined the one that leads its people (ROADMAP R529): an annexation with its union's number, and no place. */
function unionJoined(rows: ArrayLike<number>, i: number): boolean {
  return rows[i + 1] === EventKind.NationAnnexed && !Number.isNaN(rows[i + 4]!) && Number.isNaN(rows[i + 5]!);
}

/** What a row of the states that unite (ROADMAP R529, `UNION_KINDS`) has in its x: the power a friend stands against, or whose union it is. */
function unionOf(world: World, kind: number, x: number, nation: (v: number) => string): Pick<HistoryRow, 'c' | 'cn' | 'union'> {
  return kind === EventKind.FriendStands ? { c: x, cn: nation(x) } : { union: world.unions?.list[x - 1]?.key ?? '' };
}

/** The kinds a rising's headline tells: a war it began or a power came with, a people's return, a vassal's breaking free. */
const RISING_TELLS: ReadonlySet<number> = new Set([EventKind.WarDeclared, EventKind.NationRevived, EventKind.PuppetRevolt]);

/** The headline (ROADMAP R521) of the hour of row `i` that tells what the row does, of one of the row's two nations; -1: none. */
function risingThen(rows: ArrayLike<number>, i: number): number {
  if (!RISING_TELLS.has(rows[i + 1]!)) return -1;
  const is = (j: number): boolean => rows[j + 1] === EventKind.Rising && (rows[j + 3] === rows[i + 2] || rows[j + 3] === rows[i + 3]);
  for (let j = i - HISTORY_STRIDE; j >= 0 && rows[j] === rows[i]; j -= HISTORY_STRIDE) if (is(j)) return j;
  for (let j = i + HISTORY_STRIDE; j < rows.length && rows[j] === rows[i]; j += HISTORY_STRIDE) if (is(j)) return j;
  return -1;
}

/** The ticker's row of the log's row at `i` (an index into `rows`, a multiple of HISTORY_STRIDE). */
function tickerRowAt(world: World, i: number, nation: (v: number) => string, cityName: (row: number) => string, defName: (def: number) => string, landName: (province: number) => string = () => ''): TickerRow {
  const rows = world.history.rows;
  const nc = world.nations.cols;
  const [tick, kind, a, b, x, y] = [rows[i]!, rows[i + 1]!, rows[i + 2]!, rows[i + 3]!, rows[i + 4]!, rows[i + 5]!];
  const at = PLACE_OF_B.has(kind) ? b : a;
  const placed = !Number.isNaN(x) && !Number.isNaN(y);
  const [ra, rb] = HISTORY_ROLES[kind] ?? ['number', 'number'];
  // A side is its nation and a count (PLAN 5.11a: the air's rows); a strike the nation struck (PLAN 6.6a).
  // A city as History names it (ROADMAP R51a; critic run 52, R52-N4: the Breakthrough row lost its "near Berlin" here).
  const city = (v: number): string => {
    const n = v !== 0 && world.cities.has(v) ? (formerName(world, v, tick, defName) ?? cityName(v)) : '';
    return n ? `=${n}` : '';
  };
  const who = (role: HistoryRole, v: number): string => (role === 'nation' ? nation(v) : role === 'side' ? nation(seaSide(v).nation) : role === 'strike' ? nation(nukeStrike(v).nation) : role === 'hero' ? heroName(world, v) : role === 'city' ? city(v) : '');
  const row: TickerRow = { i: i / HISTORY_STRIDE, tick, kind, a, b, x: placed ? x : (nc.capitalX[at] ?? 0), y: placed ? y : (nc.capitalY[at] ?? 0), an: ra === 'side' ? who(ra, a) : ra === 'town' ? townName(world, i, kind, a, defName) : ra === 'battle' ? city(battleCityOf(rows, i, a)) : ra === 'fort' ? fortName(world, a) : nation(a), bn: who(rb, b), of: '' };
  const over = kind === EventKind.WarEnded ? nation(overlordThen(rows, i)) : '';
  if (over) [row.as, row.cn] = ['puppet', over];
  const near = NEAR_KINDS.has(kind) ? strikeNear(world, x, y, cityNameAt(world, tick, cityName, defName)) : '';
  if (near) row.near = near;
  const toll = kind === EventKind.NukeCasualties ? tollAfter(rows, i) : undefined;
  if (toll) row.toll = toll;
  if (kind === EventKind.BondsBroken) row.bonds = y;
  if (kind === EventKind.TrackEvent) {
    const e = world.track?.events[a - 1];
    row.note = e?.note ?? '';
    if (e) row.trackKind = e.kind;
    if (e?.kind === 'allianceJoin' && e.nameKey) row.trackAlliance = e.nameKey;
  }
  if (kind === EventKind.Rising) row.note = risingKey(world, a);
  if (kind === EventKind.CommanderNews) Object.assign(row, commanderNews(world, b, nation));
  // Why it joined, as History says it (R281: the player's alert).
  const why = kind === EventKind.WarJoined ? joinedAs(y) : undefined;
  if (why) row.as = why;
  if (UNION_KINDS.has(kind)) Object.assign(row, unionOf(world, kind, x, nation));
  if (kind === EventKind.PledgeNews) row.as = pledgeAs(y);
  if (kind === EventKind.NewArms) Object.assign(row, newArms(world, b));
  const told = kind === EventKind.NationAnnexed ? annexNote(world, tick, a, b) : '';
  if (told) [row.as, row.note] = ['track', told];
  if (unionJoined(rows, i)) row.as = 'union';
  if (kind === EventKind.PeaceSigned && endPeace(rows, i)) row.as = 'trackEnd';
  const terms = kind === EventKind.PeaceSigned ? termsAfter(rows, i, landName) : undefined;
  if (terms) row.terms = terms;
  const fell = battleToll(rows, i);
  if (fell) Object.assign(row, { as: 'beat', c: fell.loser, cn: nation(fell.loser), fell: { won: fell.won, lost: fell.lost } });
  const siege = siegeToll(rows, i);
  if (siege) Object.assign(row, { as: 'siege', c: siege.of, cn: nation(siege.of), siege: { days: siege.days, men: siege.men } });
  // The historical track's end (ROADMAP R64a): its sentence by why, as in History; no place, so the world's middle.
  if (kind === EventKind.TrackEnded) {
    row.as = b === TrackEnd.date ? 'date' : b === TrackEnd.intervention ? 'intervention' : b === TrackEnd.free ? 'free' : 'changed';
    [row.x, row.y] = [world.cells.w / 2, world.cells.h / 2];
  }
  // The world halved (ROADMAP R429): everywhere, so the world's middle too.
  if (kind === EventKind.WorldHalved) [row.x, row.y] = [world.cells.w / 2, world.cells.h / 2];
  return row;
}

/**
 * The nuclear strikes from row `from` of the log to its end, as the ticker tells them, every one
 * (PLAN 7.109a: the ticker's last five rows at Max had lost the first of two strikes a day apart,
 * and the alert showed one of them). Each is an alert banner of its own.
 */
export function strikeRows(world: World, from: number, nationName: (id: number) => string, cityName: (row: number) => string = () => '', defName: (def: number) => string = () => ''): TickerRow[] {
  const rows = world.history.rows;
  const nation = (v: number): string => (v !== 0 && world.nations.has(v) ? nationName(v) : '');
  const out: TickerRow[] = [];
  for (let i = Math.max(0, from) * HISTORY_STRIDE; i < rows.length; i += HISTORY_STRIDE) if (rows[i + 1] === EventKind.NukeCasualties) out.push(tickerRowAt(world, i, nation, cityName, defName));
  return out;
}

/** The director's rows (ROADMAP R142): those of DIRECTOR_KINDS from row `from` of the log, as the ticker has them, the last DIRECTOR_ROWS. */
export function directorRows(world: World, from: number, nationName: (id: number) => string, cityName: (row: number) => string = () => '', defName: (def: number) => string = () => ''): TickerRow[] {
  const rows = world.history.rows;
  const nation = (v: number): string => (v !== 0 && world.nations.has(v) ? nationName(v) : '');
  const at: number[] = [];
  for (let i = Math.max(0, from) * HISTORY_STRIDE; i < rows.length; i += HISTORY_STRIDE) if (DIRECTOR_KINDS.has(rows[i + 1]!)) at.push(i);
  // One shot to a rising (ROADMAP R521): its headline's, or its war's where it began one, the headline over the two armies.
  const told = new Set(at.map((i) => risingThen(rows, i)));
  return at.filter((i) => !told.has(i)).slice(-DIRECTOR_ROWS).map((i) => {
    const j = risingThen(rows, i);
    if (j >= 0) return { ...tickerRowAt(world, i, nation, cityName, defName), as: 'rising', note: risingKey(world, rows[j + 2]!) };
    const rose = roseThen(rows, i);
    return tickerRowAt(world, rose >= 0 ? rose : i, nation, cityName, defName);
  });
}

/**
 * Whether the peace in row `i` ends a war nation `n` was called into: a peace names the two leaders alone. The last
 * declaration of the same two before it (no peace of theirs between), with `n`'s joining in its hour, and `n` not out of it since.
 */
function calledInto(rows: readonly number[], i: number, n: number): boolean {
  const [a, b] = [rows[i + 2]!, rows[i + 3]!];
  const same = (k: number): boolean => (rows[k + 2] === a && rows[k + 3] === b) || (rows[k + 2] === b && rows[k + 3] === a);
  for (let j = i - HISTORY_STRIDE; j >= 0; j -= HISTORY_STRIDE) {
    const kind = rows[j + 1];
    if (kind === EventKind.PeaceSigned && same(j)) return false;
    if (kind === EventKind.WarEnded && rows[j + 3] === n && (rows[j + 2] === a || rows[j + 2] === b)) return false;
    if (kind !== EventKind.WarDeclared || !same(j)) continue;
    for (let k = j + HISTORY_STRIDE; k < i && rows[k] === rows[j]; k += HISTORY_STRIDE) {
      if (rows[k + 1] === EventKind.WarDeclared) break;
      if (rows[k + 1] === EventKind.WarJoined && rows[k + 2] === n) return true;
    }
    return false;
  }
  return false;
}

/** Whether the row at `i`, a nation destroyed, follows that nation's annexation or collapse of the same hour. */
function endedHow(rows: ArrayLike<number>, i: number): boolean {
  for (let k = i - HISTORY_STRIDE; k >= 0 && rows[k] === rows[i]; k -= HISTORY_STRIDE) {
    if ((rows[k + 1] === EventKind.NationAnnexed || rows[k + 1] === EventKind.NationCollapsed) && rows[k + 2] === rows[i + 2]) return true;
  }
  return false;
}

/** The alerts of nation `player` (ROADMAP R281): the rows of ALERT_KINDS that name it, from row `from` of the log, the last DIRECTOR_ROWS. */
export function alertRows(world: World, from: number, player: number, nationName: (id: number) => string, cityName: (row: number) => string = () => '', defName: (def: number) => string = () => '', landName: (province: number) => string = () => ''): TickerRow[] {
  if (player === 0) return [];
  const rows = world.history.rows;
  const nation = (v: number): string => (v !== 0 && world.nations.has(v) ? nationName(v) : '');
  const at: number[] = [];
  for (let i = Math.max(0, from) * HISTORY_STRIDE; i < rows.length; i += HISTORY_STRIDE) {
    if (!ALERT_KINDS.has(rows[i + 1]!)) continue;
    const [a, b] = [rows[i + 2]!, rows[i + 3]!];
    // A battle it won or lost (ROADMAP R527); its a is the battle's number.
    if (rows[i + 1] === EventKind.MajorBattleEnded) {
      const fell = battleToll(rows, i);
      if (fell && (b === player || fell.loser === player)) at.push(i);
      continue;
    }
    // A siege it leads, or of a fortress of its own (ROADMAP R528); its a is the fortress's number.
    if (SIEGE_KINDS.has(rows[i + 1]!)) {
      if (b === player || siegeToll(rows, i)?.of === player) at.push(i);
      continue;
    }
    // A rising by its headline (ROADMAP R521): its own government's fall, its own coming to help, a war against it that one tells.
    const headline = rows[i + 1] === EventKind.Rising ? i : risingThen(rows, i);
    if (headline >= 0) {
      if ((b === player || (headline !== i && a === player)) && !at.includes(headline)) at.push(headline);
      continue;
    }
    // A revolt against it by the row of who rose.
    const rose = roseThen(rows, i);
    if (rose >= 0) {
      if ((a === player || b === player) && !at.includes(rose)) at.push(rose);
      continue;
    }
    // An end is told once (R323): an annexation and a collapse are each followed in their hour by the nation "destroyed".
    if (rows[i + 1] === EventKind.NationEliminated && endedHow(rows, i)) continue;
    // Of a war joined, its own joining and not each ally it calls in; of a massing, one on its border and not its own army's;
    // of a nation's end its own, not that of one it annexed (R323).
    if (rows[i + 1] === EventKind.WarJoined || END_KINDS.has(rows[i + 1]!) ? a === player : rows[i + 1] === EventKind.MassingSeen ? b === player : a === player || b === player || (rows[i + 1] === EventKind.FriendStands && rows[i + 4] === player) || (rows[i + 1] === EventKind.PeaceSigned && calledInto(rows, i, player))) at.push(i);
  }
  // A peace whose winner annexed its loser is told as the annexation, as in the ticker (R503), under the peace's stamp;
  // the loser's own end, an alert of its own, is that one row.
  const annexed = new Map(at.flatMap((i): [number, number][] => {
    const j = rows[i + 1] === EventKind.PeaceSigned ? annexedThen(rows, i, rows[i + 3]!, rows[i + 2]!) : -1;
    return j >= 0 ? [[i, j]] : [];
  }));
  const own = new Set(annexed.values());
  return at.filter((i) => !own.has(i)).slice(-DIRECTOR_ROWS).map((i) => {
    const row = tickerRowAt(world, annexed.get(i) ?? i, nation, cityName, defName, landName);
    const stamp = warStamp(annexed.has(i) ? { tick: rows[i]!, kind: rows[i + 1]!, a: rows[i + 2]!, b: rows[i + 3]! } : row, world.peaces, player, WHITE_PEACE);
    return stamp ? { ...row, stamp } : row;
  });
}

/**
 * Nation `nation`'s end (R336b, ADR-1232): the last row of the log that ends it (`END_KINDS`), an annexation or a collapse
 * before the "destroyed" of its hour; null where the log has none.
 */
export function endRow(world: World, nation: number, nationName: (id: number) => string): TickerRow | null {
  const rows = world.history.rows;
  const name = (v: number): string => (v !== 0 && world.nations.has(v) ? nationName(v) : '');
  for (let i = rows.length - HISTORY_STRIDE; i >= 0; i -= HISTORY_STRIDE) {
    if (!END_KINDS.has(rows[i + 1]!) || rows[i + 2] !== nation) continue;
    if (rows[i + 1] === EventKind.NationEliminated && endedHow(rows, i)) continue;
    return tickerRowAt(world, i, name, () => '', () => '');
  }
  return null;
}

/** Whether the log's rows from row `from` hold a nuclear strike (PLAN 7.109a: the worker stops its step there). */
export function struckSince(world: World, from: number): boolean {
  const rows = world.history.rows;
  for (let i = Math.max(0, from) * HISTORY_STRIDE; i < rows.length; i += HISTORY_STRIDE) if (rows[i + 1] === EventKind.NukeCasualties) return true;
  return false;
}

/**
 * The news of a statistics message (PLAN 3.12Rh2): the kinds of the major events from row `from`
 * of the log to its end, each once, in the order they came. At Max speed a message spans a
 * fortnight and the ticker's five rows are the end of it: the cue is asked of these. Not bounded
 * by `TICKER_HOURS`: a row a month old in the game can be a second old to the player. Of the battles' ends only those the
 * ticker tells (R527); and no bell tolls for a state that joined its people's (R529: some twenty German ones in three years).
 */
export function tickerNews(world: World, from: number): number[] {
  const rows = world.history.rows;
  const out: number[] = [];
  for (let i = Math.max(0, from) * HISTORY_STRIDE; i < rows.length; i += HISTORY_STRIDE) {
    const kind = rows[i + 1]!;
    if (unionJoined(rows, i) || (kind === EventKind.NationEliminated && i > 0 && unionJoined(rows, i - HISTORY_STRIDE) && rows[i - HISTORY_STRIDE + 2] === rows[i + 2])) continue;
    if (TICKER_KINDS.has(kind) && !out.includes(kind) && (kind !== EventKind.MajorBattleEnded || greatBattle(rows, i))) out.push(kind);
  }
  return out;
}
