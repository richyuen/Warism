/**
 * The footing of peace (ROADMAP R589, SPEC §7.8, §7.9): after a war the men go home. Until then every war a state fought left its army larger and it stayed so, for nothing but an empty treasury sent anybody
 * home: in a game of 1848 Britain, 80,000 men as it begins, had 428,000 from 1852 to 1878, all of them years of peace, and Prussia 433,000 after three short wars.
 *
 * What a state keeps with the colours in peace is what it kept as the game began: the share of its income that its army cost it then (`startFooting`; the file's `starts` of it where the game begins with a war, but for who sent nobody home then, `stays`).
 * Its formations stay; each keeps the same part of its men (`fillOf`), and the others are on leave: in the pool, counted (`World.footing`), and nobody else takes them.
 *
 * - *Home* (`goHome`; each month, by the AI's economy): when a state has been at peace for `after` months, prepares no war and knows of none prepared on it, a formation of its own that stands in its own country, on no
 *   order, sends up to `month` of its men on leave, until it is down to its part; and the refills of a peace (`economic.ts`, 3a) bring none above it.
 * - *Recruits* (`takeClass`; each month): in that peace a state takes in a class of recruits a year, `class` of its men with the colours, for a refill's price: as many who have learned their trade go home on leave in their place, until
 *   they are as many as its formations are short of. So an army that lost half its men is whole again in some years of peace, if a war calls it up; until then the fallen were missing for good. (France took in 40,000 a year for the 240,000 of
 *   its law of 1818, Prussia 40,000 for some 120,000.) And the refills of a peace (`economic.ts`, 3a) bring a beaten army back to its part, whatever the AI else spends on one.
 * - *Back* (`callUp`; each day): at war, preparing one, or told of one prepared on it, a state has as many of its men back a day as bring all who were away in `days`, for no gold: each of its formations in its own
 *   country a like part of what it is short of, so that they are whole at about the same time. An army corps of Prussia's took 29 days in the summer of 1859. Who prepares a war declares it once they are there
 *   (`calledUp`, `ai/massing.ts`), and a formation that waits for its own (`awaitsMen`) is taken by no ship (`ai/invasion.ts`) and sent no recruits for the treasury's gold (`economic.ts`, 3a).
 * - A state that joins another (`inherit`) brings it those on leave with its army.
 * - Who weighs a war counts them (`leaveOf`, `strengths` in `ai/strategic.ts`): they are there in a month.
 *
 * None of it in a world without the file's `footing`: 1938's armies stay under arms. A nation whose economy no AI runs stands on a footing of war until its player says otherwise, and those on leave as a player takes it come back at a war.
 */
import { isDayStart } from '../shared/calendar';
import { HOLLOW_MEN } from './ai/hollow';
import { AiLayer, aiRuns } from './ai/layers';
import { elementIndex, recomputeStrength } from './systems/elements';
import { refillable, refillFormation } from './systems/production';
import { Domain, PlayerOrderKind, type World } from './world';

/** A nation's footing: the share of its income its army costs in peace, its men on leave, and how many those were as it last began to call them up (0 once more have gone). */
export interface Footing {
  share: number;
  leave: number;
  called: number;
}

const HOURS_A_MONTH = 730.5;
/** What may be missing of an army called up, and of a formation, that is taken for whole. */
const LATE = 0.1;

/**
 * Whether nation `n` calls its men up: at war (its own rising too), preparing one, or told of one prepared on it; and who is played with no AI for its economy, until its player sends the men home (`World.standsDown`, the
 * panel's "Footing").
 */
export function callsUp(world: World, n: number): boolean {
  if (!world.standsDown.has(n) && (!world.settings.aiEnabled || !aiRuns(world, n, AiLayer.economy))) return true;
  if (world.wars.fights(n) || world.massing.has(n)) return true;
  for (const by of world.massTold) if (world.massing.get(by)?.target === n) return true;
  return false;
}

/** The men nation `n` has on leave, as many of them as its pool still holds. */
export function leaveOf(world: World, n: number): number {
  const at = world.footing.get(n);
  return at ? Math.max(0, Math.min(at.leave, Math.floor(world.nations.cols.manpower[n]!))) : 0;
}

/**
 * Whether nation `n` has the men back that it called up, but for a tenth of them; all of it where nobody was on leave. `days`: how long it has called them, for after the file's `days` it waits no more: some of its
 * formations may stand abroad, where nobody comes to them.
 */
export function calledUp(world: World, n: number, days = 0): boolean {
  const at = world.footing.get(n);
  return !at || days >= (world.warfare?.footing?.days ?? 0) || leaveOf(world, n) <= LATE * at.called;
}

/** Whether those on leave can come back to formation `id`: it is short of men, and stands in its own country. */
function reached(world: World, id: number): boolean {
  const f = world.formations.cols;
  return refillable(world, id) && world.cells.owner[Math.floor(f.y[id]!) * world.cells.w + Math.floor(f.x[id]!)] === f.nation[id];
}

/** Whether formation `id` waits for its men: it is short of more than a tenth, its nation has called them up, and they are still on their way (`calledUp`). */
export function awaitsMen(world: World, id: number): boolean {
  const f = world.formations.cols;
  const n = f.nation[id]!;
  return callsUp(world, n) && !calledUp(world, n) && f.strength[id]! < (1 - LATE) * (world.rules?.templates[f.template[id]!]?.manpower ?? 0) && reached(world, id);
}

/** The share of its income that nation `n`'s army costs in peace: its own of the start, or for a state that came later the file's `share`. */
export function shareOf(world: World, n: number): number {
  return world.footing.get(n)?.share ?? world.warfare?.footing?.share ?? Infinity;
}

/**
 * What part of its men each formation of nation `n` keeps in this month, 0 to 1; 1 while it calls its men up, for the first `after` months of a peace, and where no such rule is. `income` is the nation's a month and
 * `full` the upkeep a month of all its land formations at their full strength.
 */
export function fillOf(world: World, n: number, income: number, full: number): number {
  const rule = world.warfare?.footing;
  if (!rule || full <= 0 || callsUp(world, n)) return 1;
  const fought = world.wars.lastFought.get(n);
  if (fought !== undefined && world.tick - fought < rule.after * HOURS_A_MONTH) return 1;
  return Math.min(1, Math.max(rule.least, (shareOf(world, n) * income) / full));
}

/** The men formation `id` keeps where its nation keeps `fill` of them (never so few that it is taken for a remnant, `foldHollow`). */
export function keptMen(world: World, id: number, fill: number): number {
  const rule = world.rules?.templates[world.formations.cols.template[id]!];
  return rule ? Math.min(rule.manpower, Math.max(HOLLOW_MEN, Math.ceil(fill * rule.manpower))) : 0;
}

/** Whether formation `id` stands in its own country with nothing to do: out of every fight, march and order (a garrison of the scenario's only stands where it is), on land that its nation owns and holds. */
function atHome(world: World, id: number): boolean {
  const f = world.formations.cols;
  const n = f.nation[id]!;
  const order = world.playerOrders.get(id);
  if (world.offLand(id) || world.heroes.has(id) || (order !== undefined && order.kind !== PlayerOrderKind.kept)) return false;
  if (f.engaged[id] === 1 || f.retreat[id] !== 0 || f.home[id] !== 0 || f.moving[id] === 1) return false;
  const { w, owner, controller } = world.cells;
  const c = Math.floor(f.y[id]!) * w + Math.floor(f.x[id]!);
  return owner[c] === n && controller[c] === n;
}

/** Sends up to `men` of formation `id` on leave, the same part of each of its elements, none of them whole; returns how many went. */
function sendOnLeave(world: World, id: number, men: number): number {
  const had = world.formations.cols.strength[id]!;
  const list = elementIndex(world).get(id);
  if (!list || had <= 0) return 0;
  const units = world.rules!.units;
  const ec = world.elements.cols;
  let gone = 0;
  for (const e of list) {
    const per = units[ec.unit[e]!]!.menPerUnit;
    if (per <= 0) continue;
    const take = Math.min(ec.strength[e]! - 1, Math.floor((ec.strength[e]! * men) / had));
    if (take <= 0) continue;
    ec.strength[e] = ec.strength[e]! - take;
    gone += take * per;
  }
  if (gone > 0) recomputeStrength(world, id);
  return gone;
}

/** The month's leave of nation `n` (module comment), where its formations `own` keep `fill` of their men; returns how many went. */
export function goHome(world: World, n: number, own: readonly number[], fill: number): number {
  const rule = world.warfare?.footing;
  const at = world.footing.get(n);
  if (!rule || fill >= 1) return 0;
  const f = world.formations.cols;
  let gone = 0;
  for (const id of own) {
    const full = world.rules?.templates[f.template[id]!]?.manpower ?? 0;
    const over = Math.min(f.strength[id]! - keptMen(world, id, fill), rule.month * full);
    if (over >= 1 && atHome(world, id)) gone += sendOnLeave(world, id, over);
  }
  if (gone === 0) return 0;
  if (at) [at.leave, at.called] = [leaveOf(world, n) + gone, 0];
  else world.footing.set(n, { share: rule.share, leave: gone, called: 0 });
  world.nations.cols.manpower[n] = world.nations.cols.manpower[n]! + gone;
  return gone;
}

/**
 * A month's recruits of nation `n` in a peace (module comment), whose land formations are `own`: a twelfth of the file's `class` of its men under arms, as long as these and those on leave are fewer than the formations are to have. They are of
 * its pool, which has as many more on leave. `gold`: what it may spend on them, a refill's price for each; returns what it spent.
 */
export function takeClass(world: World, n: number, own: readonly number[], gold: number): number {
  const rule = world.warfare?.footing;
  if (!rule || !world.rules) return 0;
  const f = world.formations.cols;
  let [there, whole, price] = [0, 0, 0];
  for (const id of own) {
    const t = world.rules.templates[f.template[id]!]!;
    there += f.strength[id]!;
    whole += t.manpower;
    price += t.gold;
  }
  const leave = leaveOf(world, n);
  const men = Math.floor(Math.min((rule.class / 12) * there, whole - there - leave, world.nations.cols.manpower[n]! - leave, price > 0 ? (gold * whole) / price : Infinity));
  if (!(men >= 1)) return 0;
  world.footing.set(n, { share: shareOf(world, n), leave: leave + men, called: 0 });
  return (men * price) / whole;
}

/**
 * The men that state `from` has on leave are `to`'s from here on, with the army they are of: it is annexed, or joins a union (`annexInto`, `systems/puppets.ts`). Its divisions came with who was with the colours, and the
 * rest was gone with its pool: Modena's 11,700 of 1851, as it became Italy's.
 */
export function inherit(world: World, to: number, from: number): void {
  const men = leaveOf(world, from);
  if (men < 1) return;
  const { manpower } = world.nations.cols;
  manpower[from] = manpower[from]! - men;
  const has = leaveOf(world, to);
  world.footing.set(to, { share: shareOf(world, to), leave: has + men, called: world.footing.get(to)?.called ?? 0 });
  manpower[to] = manpower[to]! + men;
  endLeave(world, from);
}

/** State `n` is no more, and has nobody on leave: one that rises again has those of its new army alone (`eliminateNation`). */
export function endLeave(world: World, n: number): void {
  const at = world.footing.get(n);
  if (at) [at.leave, at.called] = [0, 0];
}

/** Those on leave come back to who calls them up (module comment): daily. */
export function callUp(world: World): void {
  const rule = world.warfare?.footing;
  if (!rule || !world.rules || world.footing.size === 0 || !isDayStart(world.tick)) return;
  const own = new Map<number, number[]>([...world.footing].filter(([n, x]) => x.leave > 0 && callsUp(world, n)).map(([n]) => [n, []]));
  if (own.size === 0) return;
  const f = world.formations.cols;
  const nc = world.nations.cols;
  for (const id of world.formations.ids()) own.get(f.nation[id]!)?.push(id);
  for (const [n, ids] of own) {
    const at = world.footing.get(n)!;
    at.leave = leaveOf(world, n);
    at.called = Math.max(at.called, at.leave);
    /** Its formations that are short of men, and of how many. */
    const short = ids.flatMap((id) => {
      const t = world.rules!.templates[f.template[id]!];
      const lack = t?.domain === Domain.land && !world.offLand(id) ? t.manpower - f.strength[id]! : 0;
      return lack > 0 ? [[id, lack] as const] : [];
    });
    // Nobody is short: whoever is still on leave is one of the pool again.
    if (short.length === 0) at.leave = 0;
    const here = short.filter(([id]) => reached(world, id));
    const part = Math.min(1, at.called / rule.days / here.reduce((sum, [, lack]) => sum + lack, 0));
    // A day's men, and no formation fewer of them than serve a gun, or its guns would wait for good where each is short of a few: then some have theirs today and the others after them.
    let day = at.called / rule.days;
    for (const [id, lack] of here) {
      if (at.leave < 1 || day <= 0) break;
      const crew = Math.max(...world.rules.templates[f.template[id]!]!.elements.map((x) => world.rules!.units[x.unit]!.menPerUnit));
      const got = refillFormation(world, id, Math.min(at.leave, Math.max(crew, Math.ceil(part * lack))));
      day -= got;
      at.leave -= got;
      nc.manpower[n] = nc.manpower[n]! - got;
    }
  }
}

/** Each nation's footing as the world is made (`World.footing`): the share of its income that its army costs, `Warfare.startsOf` of it. `upkeep` and `income`: each nation's a month. */
export function startFooting(world: World, upkeep: ReadonlyMap<number, number>, income: (n: number) => number): void {
  world.footing.clear();
  const rules = world.warfare;
  if (!rules?.footing) return;
  world.nations.forEach((n) => {
    const [u, i] = [upkeep.get(n) ?? 0, income(n)];
    if (world.nations.cols.living[n] === 1 && u > 0 && i > 0) world.footing.set(n, { share: (rules.startsOf(n) * u) / i, leave: 0, called: 0 });
  });
}

