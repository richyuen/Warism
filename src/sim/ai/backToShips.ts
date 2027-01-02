/**
 * An army over the sea goes back to its ships (ROADMAP R572, SPEC §7.9). Moore's marched from Sahagún to Corunna in the last days of 1808, before three times as many, and was fetched there; Chatham's
 * came home from Walcheren. The generals' rule is that who is outnumbered goes back toward his capital (`backFrom` of `fieldArmies.ts`), and from over the sea no way leads there: it stood
 * where it was, three cells from the enemy, and was beaten.
 *
 * In a time whose landings have rules (`Warfare.landings`), for the AI's armies:
 *  - its way home is the nearest port of its side's on that land that ships can come to (`shipsAt`): with open water that no enemy's fleet holds, and nearer to it than to the enemy. It goes back there as
 *    an army at home goes toward its capital;
 *  - an army on land that is not its nation's, over the sea from its capital, is leaving (`leavingOf`) while what stands within FIELD cells of its middle has less than FLEE of the might
 *    of the enemy's there. Every day transports of its nation's sail for that port, the nearest first, until they have room for all of it: from ports that no enemy blockades, and none where he is the stronger
 *    at sea (`carriers`). They wait there (`awaited`; `naval.ts` sends other empty ones home);
 *  - who stands at the port goes aboard for the nearest port of its own country's, once a group's room is full or nobody more of it is within WAIT_HOURS, or the enemy is within a day and a half's march.
 *    An army that has the odds again by then stays;
 *  - nobody is put ashore where he would have to leave again (`wouldStand`, asked by the landings and the ferry of `invasion.ts`): not with less, together with those of his side's there, than the enemy has
 *    within the same FIELD cells; and for REST_DAYS after its army came home so a nation sends no other (`rests`, `War.back`): Moore's was back in January 1809, Wellesley's landed at Lisbon in April;
 *  - a voyage takes up to three weeks, and the enemy's army may have come since: who is at sea for a place that he would leave again turns back (`turnBack`).
 * What the two sides are worth is asked of them rested (`worth`), and those of its side's at sea for the place count as there (`oddsAt`).
 */
import { aiRuns, AiLayer, playerHeld } from './layers';
import { apartOf, massesOf, mightOf } from './fieldArmies';
import { near, landingOf, LANDING_ORG, transportRoom, tryLanding, carrying, mayLie } from '../systems/amphibious';
import { capitalCell } from '../systems/capitals';
import { ORG_FIRE } from '../systems/combat';
import { inLanding } from '../systems/landings';
import { marchHoursLeft } from '../systems/movement';
import { AT_PORT_CELLS, seaKm } from '../systems/navalCombat';
import { seaHolder } from '../systems/seaControl';
import { orderSail, sailHoursLeft } from '../systems/sail';
import { navOf, portSeaOf, seaOf, type World } from '../world';

/** What stands within this of an army's middle is about it (cells of the default size, as every length here; `fieldArmies.ts`' FIELD). */
const FIELD = 16;
/** Under this share of the enemy's might an army over the sea leaves (as `fieldArmies.ts`' FLEE). */
const FLEE = 0.7;
/** The ships wait for who is there within so many hours, but not with the enemy this near. */
const WAIT_HOURS = 72;
const AT_THE_GATES = 5;
/** So many days after its army was fetched home from over the sea a nation sends no other. */
const REST_DAYS = 90;
/** Fewer men than these are fetched for no transports of their own (a brigade's). */
const LEAST = 4000;

export interface Leaving {
  ids: number[];
  men: number;
  /** Its port (an index of `world.ports`) and the enemy's nearest there, in cells. */
  port: number;
  enemy: number;
}

/**
 * What formation `id` is worth to who weighs whether to stay: as in a fight (`mightOf`), but for the order that a landing costs (`LANDING_ORG`): that is back in days, and a voyage home and out again takes weeks.
 * (With it counted, one in seven of those who went home had been put ashore a match for the enemy, and left within three days.) Who has less order than that was beaten, and is worth as much less.
 */
function worth(world: World, id: number): number {
  const org = world.formations.cols.org[id]!;
  const fire = (o: number): number => ORG_FIRE + (1 - ORG_FIRE) * o;
  return (mightOf(world, id) * fire(Math.min(1, org / LANDING_ORG))) / fire(org);
}

/**
 * What the side of nation `n`'s and its enemies' armies are worth within FIELD cells of (`x`, `y`) on land `land`, and who these are. Those of the side's at sea for a coast there count as there
 * when they are due within `hours`.
 */
function oddsAt(world: World, n: number, x: number, y: number, land: number, hours: number): { own: number; against: number; foes: number[] } {
  const f = world.formations.cols;
  const { w } = world.cells;
  const comp = navOf(world).grid.component;
  const foes: number[] = [];
  let [own, against] = [0, 0];
  const there = (cx: number, cy: number): boolean => comp[Math.floor(cy) * w + Math.floor(cx)] === land && apartOf(world, x, y, cx, cy) <= world.atSize(FIELD);
  const ours = (m: number): boolean => m === n || world.wars.sameSide(n, m);
  world.formations.forEach((id) => {
    const m = f.nation[id]!;
    if (world.offLand(id) || world.isFleet(id) || f.strength[id]! <= 0) return;
    const side = ours(m);
    if ((!side && !world.wars.atWar(n, m)) || !there(f.x[id]!, f.y[id]!)) return;
    if (side) own += worth(world, id);
    else {
      against += worth(world, id);
      foes.push(id);
    }
  });
  // (By their numbers, as a save has them: the sum is to be the same after one.)
  for (const [id, e] of [...world.embarked].sort((a, b) => a[0] - b[0])) {
    if (e.land < 0 || !ours(f.nation[id]!) || !there((e.land % w) + 0.5, Math.floor(e.land / w) + 0.5)) continue;
    if (sailHoursLeft(world, e.fleet) <= hours) own += worth(world, id);
  }
  return { own, against, foes };
}

/** The port that ships of nation `n`'s can fetch an army at (`x`, `y`) on land `land` from, with an enemy at (`ex`, `ey`); -1 for none. */
export function shipsAt(world: World, n: number, x: number, y: number, ex: number, ey: number, land: number): number {
  const water = portSeaOf(world);
  const z = seaOf(world);
  const comp = navOf(world).grid.component;
  const { w, controller } = world.cells;
  let [best, least] = [-1, Infinity];
  world.ports.forEach((p, i) => {
    const at = water[i]!;
    if (at < 0 || comp[p.cell] !== land || !mayLie(world, n, controller[p.cell]!)) return;
    const zone = z.zoneOf[at]!;
    const holder = seaHolder(world, zone);
    if (zone === 0 || z.closed[zone] === 1 || (holder !== 0 && world.wars.atWar(holder, n))) return;
    const [px, py] = [(p.cell % w) + 0.5, Math.floor(p.cell / w) + 0.5];
    const d = apartOf(world, x, y, px, py);
    if (d < least && d < apartOf(world, ex, ey, px, py)) [best, least] = [i, d];
  });
  return best;
}

/** The armies of nation `n` over the sea that are outmatched where they stand, and have a port to go to. */
export function leavingOf(world: World, n: number): Leaving[] {
  const f = world.formations.cols;
  const { w, owner } = world.cells;
  const comp = navOf(world).grid.component;
  const seat = capitalCell(world, n);
  if (!world.warfare?.landings || seat < 0) return [];
  const cell = (id: number): number => Math.floor(f.y[id]!) * w + Math.floor(f.x[id]!);
  const mine: number[] = [];
  world.formations.forEach((id) => {
    if (f.nation[id] !== n || world.offLand(id) || world.isFleet(id) || f.strength[id]! <= 0) return;
    if (comp[cell(id)] !== comp[seat] && owner[cell(id)] !== n && !playerHeld(world, id)) mine.push(id);
  });
  if (mine.length === 0) return [];
  const out: Leaving[] = [];
  for (const m of massesOf(world, mine)) {
    const land = comp[m.cell]!;
    const { own, against, foes } = oddsAt(world, n, m.x, m.y, land, WAIT_HOURS);
    if (against === 0 || own >= FLEE * against) continue;
    const men = m.ids.reduce((sum, id) => sum + f.strength[id]!, 0);
    const [ex, ey] = [foes.reduce((sum, id) => sum + f.x[id]!, 0) / foes.length, foes.reduce((sum, id) => sum + f.y[id]!, 0) / foes.length];
    const port = men < LEAST ? -1 : shipsAt(world, n, m.x, m.y, ex, ey, land);
    if (port < 0) continue;
    const [px, py] = [(world.ports[port]!.cell % w) + 0.5, Math.floor(world.ports[port]!.cell / w) + 0.5];
    out.push({ ids: m.ids, men, port, enemy: foes.reduce((least, id) => Math.min(least, apartOf(world, px, py, f.x[id]!, f.y[id]!)), Infinity) });
  }
  return out;
}

/** Whether nation `n`'s army came home from over the sea too lately for another to go. */
export const rests = (world: World, n: number): boolean => world.wars.list.some((war) => war.back?.some(([m, at]) => m === n && world.tick - at < REST_DAYS * 24));

/** Notes that nation `n`'s army comes home today, in each of its wars. */
function comesHome(world: World, n: number): void {
  for (const war of world.wars.list) if (war.sides[0].includes(n) || war.sides[1].includes(n)) war.back = [...(war.back ?? []).filter(([m]) => m !== n), [n, world.tick]];
}

/** Whether `men` more of nation `n`'s, bound for cell `cell`, would be a match for the enemy's about the place where they go ashore, with those of its side's there and on their way there. Always where the time has no rule for it. */
export function wouldStand(world: World, n: number, cell: number, men: number): boolean {
  if (!world.warfare?.landings) return true;
  const f = world.formations.cols;
  const { w } = world.cells;
  const at = landingOf(world, cell, n)?.land ?? cell;
  const { own, against } = oddsAt(world, n, (at % w) + 0.5, Math.floor(at / w) + 0.5, navOf(world).grid.component[at]!, Infinity);
  if (against === 0) return true;
  // What one of its men is worth.
  let [all, number] = [0, 0];
  world.formations.forEach((id) => {
    if (f.nation[id] === n && !world.offLand(id) && !world.isFleet(id) && f.strength[id]! > 0) [all, number] = [all + worth(world, id), number + f.strength[id]!];
  });
  return own + (number > 0 ? (all / number) * men : 0) >= against;
}

/** The nearest port of nation `n`'s own country by sea from (`x`, `y`) that an army can come home to: its land cell, -1 for none. */
function homePort(world: World, n: number, x: number, y: number): number {
  const { w, controller, owner } = world.cells;
  const comp = navOf(world).grid.component;
  const water = portSeaOf(world);
  const seat = capitalCell(world, n);
  let [to, least] = [-1, Infinity];
  world.ports.forEach((p, i) => {
    if (water[i]! < 0 || comp[p.cell] !== comp[seat] || controller[p.cell] !== n || owner[p.cell] !== n || !landingOf(world, p.cell, n)) return;
    const km = seaKm(world, x, y, (water[i]! % w) + 0.5, Math.floor(water[i]! / w) + 0.5);
    if (km < least) [to, least] = [p.cell, km];
  });
  return to;
}

/** Those of nation `n`'s at sea for another's coast over the sea where they would have to leave again turn about for home: the enemy's army has come there since they went aboard. */
function turnBack(world: World, n: number): void {
  const c = world.formations.cols;
  const { w, owner } = world.cells;
  const comp = navOf(world).grid.component;
  const seat = capitalCell(world, n);
  if (seat < 0) return;
  const aboard = new Map<number, number[]>();
  for (const [id, e] of [...world.embarked].sort((a, b) => a[0] - b[0])) if (c.nation[id] === n && e.land >= 0 && comp[e.land] !== comp[seat] && owner[e.land] !== n) (aboard.get(e.fleet) ?? aboard.set(e.fleet, []).get(e.fleet)!).push(id);
  for (const [fleet, ids] of [...aboard].sort((a, b) => a[0] - b[0])) {
    if (c.engaged[fleet] === 1 || inLanding(world, fleet) || ids.some((id) => playerHeld(world, id))) continue;
    const { land } = world.embarked.get(ids[0]!)!;
    const { own, against } = oddsAt(world, n, (land % w) + 0.5, Math.floor(land / w) + 0.5, comp[land]!, Infinity);
    if (own >= FLEE * against) continue;
    const to = homePort(world, n, c.x[fleet]!, c.y[fleet]!);
    const home = to < 0 ? null : landingOf(world, to, n);
    if (!home || !orderSail(world, fleet, (home.water % w) + 0.5, Math.floor(home.water / w) + 0.5)) continue;
    for (const id of ids) world.embarked.set(id, { fleet, land: home.land, water: home.water, target: to });
    comesHome(world, n);
  }
}

/** Whether transport group `fleet` stands where an army of its nation's is to come aboard. */
export function awaited(world: World, fleet: number, leaving: readonly Leaving[]): boolean {
  const { w } = world.cells;
  const { x, y } = world.formations.cols;
  const water = portSeaOf(world);
  return leaving.some((l) => near(world, Math.floor(y[fleet]!) * w + Math.floor(x[fleet]!), water[l.port]!, world.atSize(AT_PORT_CELLS)));
}

/** The day's part of nation `n`'s ships in it. `carriers`: its transport groups at its ports that may sail. */
export function fetchArmies(world: World, n: number, carriers: () => readonly { fleet: number; room: number }[]): void {
  if (!aiRuns(world, n, AiLayer.army)) return;
  turnBack(world, n);
  // Those bound for one port are one there, however far apart on the road: ships come for them all, and who is there waits for the rest.
  const leaving = new Map<number, Leaving>();
  for (const l of leavingOf(world, n)) {
    const o = leaving.get(l.port);
    leaving.set(l.port, o ? { port: l.port, ids: [...o.ids, ...l.ids], men: o.men + l.men, enemy: Math.min(o.enemy, l.enemy) } : l);
  }
  if (leaving.size === 0) return;
  const c = world.formations.cols;
  const { w } = world.cells;
  const water = portSeaOf(world);
  const reach = world.atSize(AT_PORT_CELLS);
  const placeOf = (id: number): number => Math.floor(c.y[id]!) * w + Math.floor(c.x[id]!);
  const mid = (k: number): [number, number] => [(k % w) + 0.5, Math.floor(k / w) + 0.5];
  const called = new Set<number>();
  for (const l of leaving.values()) {
    const { cell } = world.ports[l.port]!;
    const sea = water[l.port]!;
    const here: number[] = [];
    let room = 0;
    world.formations.forEach((id) => {
      if (c.nation[id] !== n || !world.isFleet(id) || c.engaged[id] === 1 || playerHeld(world, id) || carrying(world, id)) return;
      const has = transportRoom(world, id);
      if (has <= 0) return;
      if (c.moving[id] !== 1 && near(world, placeOf(id), sea, reach)) here.push(id);
      else if (c.moving[id] !== 1 || !near(world, c.targetCell[id]!, sea, reach)) return;
      called.add(id);
      room += has;
    });
    if (room < l.men) {
      const [sx, sy] = mid(sea);
      const more = carriers().filter((g) => !called.has(g.fleet) && c.moving[g.fleet] !== 1).map((g) => ({ ...g, km: seaKm(world, c.x[g.fleet]!, c.y[g.fleet]!, sx, sy) }));
      for (const g of more.sort((a, b) => a.km - b.km || a.fleet - b.fleet)) {
        if (room >= l.men) break;
        if (!orderSail(world, g.fleet, sx, sy)) continue;
        called.add(g.fleet);
        room += g.room;
      }
    }
    if (here.length === 0) continue;
    const at = (id: number): boolean => near(world, placeOf(id), cell, reach) || near(world, placeOf(id), sea, reach);
    const ready = l.ids.filter((id) => at(id) && c.engaged[id] !== 1 && c.retreat[id] === 0).sort((a, b) => c.strength[b]! - c.strength[a]! || a - b);
    if (ready.length === 0) continue;
    const comes = l.ids.some((id) => !at(id) && c.moving[id] === 1 && near(world, c.targetCell[id]!, cell, reach) && marchHoursLeft(world, id) <= WAIT_HOURS);
    const men = ready.reduce((sum, id) => sum + c.strength[id]!, 0);
    const full = men >= here.reduce((sum, id) => sum + transportRoom(world, id), 0);
    if (comes && !full && l.enemy > world.atSize(AT_THE_GATES)) continue;
    const to = homePort(world, n, ...mid(sea));
    if (to < 0) continue;
    for (const fleet of here) {
      let left = transportRoom(world, fleet);
      for (const id of ready) {
        if (world.embarked.has(id) || c.strength[id]! > left) continue;
        if (tryLanding(world, id, ...mid(to), fleet) !== 0) continue;
        left -= c.strength[id]!;
        comesHome(world, n);
      }
    }
  }
}
