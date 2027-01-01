/**
 * A land battle of the world as data (ADR-1279): what the battle diorama is given to fight. Battles are derived
 * each hour and not kept (`findBattles`); as `warBattle.ts` does, the battle of a formation is worked out again
 * from the state: the formations of its war's two sides joined to it by contacts. Reads only: nothing of the
 * state changes (tested by the state's hash), and no system calls this.
 *
 * What the game does not hold and this decides:
 * - *Who holds the ground.* A formation in a fight keeps its march (`moving`), so a side most of whose men stand
 *   while most of the other's march holds; with both standing, the side of the nation that controls the cell;
 *   otherwise the two met.
 * - *The place.* The middle of the holder's men (of all, where the two met); the cell of its largest formation
 *   where that is no land.
 * - *The wings.* Those of the two sides whose mission (a strike, a patrol) is aimed within `AIR_NEAR` cells.
 * - *On the march.* A land formation of either side not yet in contact, whose march ends within contact of the
 *   place and would take it there within `ARRIVE_CAP` hours at its pace over the straight way.
 * - *A landing* (ADR-1291). The game keeps no mark of one once ashore; what it keeps is how each formation is fed. A
 *   side that does not hold the ground, most of whose men no network of the land feeds and a beach does
 *   (`fromBeach`), with the sea in a cell about the place that is not beyond the enemy, fights from its beachhead.
 * Not here: weather and night (the game has none).
 */
import type { BattleLeft, GameBattle, GameFormation, GameSide, GameWing } from '../../shared/gameBattle';
import { dateOfTick } from '../../shared/calendar';
import { isLand, Terrain, TERRAIN_IDS } from '../../shared/terrain';
import { frameOf, unproject } from '../data/projection';
import type { World } from '../world';
import { cellDist, CONTACT_CELLS, contactsOf, elementIndex } from './elements';
import { nearestCity } from './majorBattles';
import { marchKmPerHour } from './movement';
import { seaKm } from './navalCombat';
import { blocOf, netFeeds, SUPPLY_REACH } from './supply';
import { battlesOf } from './warBattle';

/** A wing's mission within this many cells of the battle (at the default map size) is aimed at it. */
export const AIR_NEAR = 2;
/** A formation that would not be there within this many hours is not of this battle. */
export const ARRIVE_CAP = 72;
/** A city of this size or more makes the battle one for a city. */
export const CITY_SIZE = 3;
/** Beyond this latitude the country is cold whatever its terrain. */
export const COLD_LAT = 58;

/**
 * The names the data is written in: a nation's tag, and the ids of the world's templates and units by their index
 * in its rules. Given, not imported: this is read from `tick.ts` (`battleResult.ts`), which the scenario's own
 * tables stand on.
 */
export interface BattleNames {
  tagOf(nation: number): string;
  templates: readonly string[];
  units: readonly string[];
  /** The world whose tables those are, where they are not 1938's (ROADMAP R560). */
  world?: '1805' | '1848';
}
/** For who needs the battle's members and not their names. */
export const NO_NAMES: BattleNames = { tagOf: String, templates: [], units: [] };

/** A battle left to the game is played on for this many hours at the most (ADR-1288): 30 days. */
export const LEFT_CAP = 720;

/**
 * The battle of formation `id` left to the game (ADR-1288): `world` is a copy of the battle's world, `step` plays
 * it one hour. Played until `id` is in no battle (gone, beaten off, or its enemies are), or `LEFT_CAP` hours;
 * then what each formation that was in the battle has left. Null: `id` is in no battle.
 */
export function leftToGame(world: World, step: () => void, id: number): BattleLeft | null {
  const g = gameBattleOf(world, id, NO_NAMES);
  if (!g) return null;
  const ids = g.sides.flatMap((s) => s.formations.filter((f) => f.arrives === undefined).map((f) => f.id));
  // Its men too, each element's strength by its unit's men (R352: the end card counts men, as the diorama does).
  const units = world.rules!.units;
  const menOf = (f: number): number => {
    let n = 0;
    if (world.formations.has(f)) for (const e of elementIndex(world).get(f) ?? []) n += world.elements.cols.strength[e]! * (units[world.elements.cols.unit[e]!]?.menPerUnit ?? 0);
    return n;
  };
  const menBefore: Record<string, number> = {};
  for (const f of ids) menBefore[f] = menOf(f);
  let hours = 0;
  let over = false;
  while (hours < LEFT_CAP && !over) {
    step();
    hours++;
    over = gameBattleOf(world, id, NO_NAMES) === null;
  }
  const index = elementIndex(world);
  const ec = world.elements.cols;
  const left: Record<string, number> = {};
  const men: Record<string, number> = {};
  for (const f of ids) {
    let n = 0;
    if (world.formations.has(f)) for (const e of index.get(f) ?? []) n += ec.strength[e]!;
    left[f] = n;
    men[f] = menOf(f);
  }
  return { hours, over, left, menBefore, men };
}

/**
 * Whether the game's last hour fought battle `g` (ADR-1298, ROADMAP R366): one of its formations in the fight lost men
 * in it (`world.battleLosses`, either side, saved with the world). Formations in contact that lost nothing are no
 * battle to hand over: fought by hand, a battle the game was not fighting.
 */
export function foughtInHour(world: World, g: GameBattle): boolean {
  const ids = new Set(g.sides.flatMap((s) => s.formations.filter((f) => f.arrives === undefined).map((f) => f.id)));
  const l = world.battleLosses;
  for (let i = 0; i < l.length; i += 3) if (ids.has(l[i]!)) return true;
  return false;
}

/**
 * The battle of land formation `id` that the game hands to the diorama, or null: `gameBattleOf`'s, fought in the last
 * hour (`foughtInHour`), with someone in the fight on each side (those on the march to it are not handed over). The
 * panel's offer, the worker's handover and the result taken back all ask this (R364: the panel offered 18 of 13,923
 * fights that opened none).
 */
export function handedBattle(world: World, id: number, names: BattleNames): GameBattle | null {
  const g = gameBattleOf(world, id, names);
  if (!g || g.sides.some((s) => !s.formations.some((f) => f.arrives === undefined))) return null;
  return foughtInHour(world, g) ? g : null;
}

/**
 * Whether land formation `id` is fed over a beach and by no network of the land (ADR-1291), as `supplySystem` asks
 * it: no network that feeds its nation on its cell or within the supply's reach of it, and the beach's layer
 * there. Reads only.
 */
export function fromBeach(world: World, id: number): boolean {
  if (world.supplyBeach.size === 0) return false;
  const c = world.formations.cols;
  const { w, h, supply } = world.cells;
  const nation = c.nation[id]!;
  const bloc = blocOf(world, nation);
  const cx = Math.min(w - 1, Math.max(0, Math.floor(c.x[id]!)));
  const cy = Math.min(h - 1, Math.max(0, Math.floor(c.y[id]!)));
  const reach = world.atSizeWhole(SUPPLY_REACH);
  const wrap = world.settings.loopingMap;
  let beach = false;
  for (let dy = -reach; dy <= reach; dy++) {
    const y = cy + dy;
    if (y < 0 || y >= h) continue;
    for (let dx = -reach; dx <= reach; dx++) {
      const x = cx + dx;
      const xw = x < 0 ? (wrap ? x + w : -1) : x >= w ? (wrap ? x - w : -1) : x;
      if (xw < 0) continue;
      const at = y * w + xw;
      if (netFeeds(world, nation, bloc, supply[at]!)) return false;
      if (netFeeds(world, nation, bloc, world.supplyBeach.at(at))) beach = true;
    }
  }
  return beach;
}

/** The battle formation `id` is in, or null: it is in none (not on land, not in contact, at war with no one there). */
export function gameBattleOf(world: World, id: number, names: BattleNames): GameBattle | null {
  const tagOf = names.tagOf;
  const c = world.formations.cols;
  // One on the retreat is in no battle (`combat.ts`): not its own, and not as another's enemy below (ROADMAP R347).
  if (!world.formations.has(id) || world.offLand(id) || c.engaged[id] !== 1 || c.retreat[id]! > 0) return null;
  const enemy = contactsOf(world).get(id);
  if (enemy === undefined) return null;
  const between = world.wars.between(c.nation[id]!, c.nation[enemy]!);
  if (!between) return null;
  const all = battlesOf(world, between.war.id);
  if (!all || !all.members.includes(id)) return null;
  const root = all.find(id);
  const mine = all.sideOf(c.nation[id]!);
  const sideOf = (nation: number): 0 | 1 | -1 => {
    const s = all.sideOf(nation);
    return s < 0 ? -1 : s === mine ? 0 : 1;
  };
  const members: [number[], number[]] = [[], []];
  for (const f of [...all.members].sort((a, b) => a - b)) if (all.find(f) === root && !(c.retreat[f]! > 0)) members[sideOf(c.nation[f]!) as 0 | 1].push(f);
  if (members[0].length === 0 || members[1].length === 0) return null;

  // Who holds: most of its men stand, most of the other's march.
  const standing = members.map((list) => {
    let men = 0;
    let still = 0;
    for (const f of list) {
      men += c.strength[f]!;
      if (c.moving[f] !== 1) still += c.strength[f]!;
    }
    return men > 0 ? still / men : 0;
  });
  let holder: 0 | 1 | null = standing[0]! >= 0.5 && standing[1]! < 0.5 ? 0 : standing[1]! >= 0.5 && standing[0]! < 0.5 ? 1 : null;

  // The place: the middle of the holder's men, or of all; its largest formation's cell where that is no land.
  const w = world.cells.w;
  const h = world.cells.h;
  const of = holder === null ? [...members[0], ...members[1]] : members[holder];
  const cellOf = (x: number, y: number): number => Math.min(h - 1, Math.max(0, Math.floor(y))) * w + Math.min(w - 1, Math.max(0, Math.floor(x)));
  let largest = of[0]!;
  let men = 0;
  let sx = 0;
  let sy = 0;
  for (const f of of) {
    if (c.strength[f]! > c.strength[largest]!) largest = f;
    men += c.strength[f]!;
    // About the largest's place, the short way round the map.
    sx += c.strength[f]! * c.x[f]!;
    sy += c.strength[f]! * c.y[f]!;
  }
  let px = men > 0 ? sx / men : c.x[largest]!;
  let py = men > 0 ? sy / men : c.y[largest]!;
  // A battle across the map's seam, or a middle in the sea: the largest formation's own place.
  if (of.some((f) => Math.abs(c.x[f]! - c.x[largest]!) > w / 2) || !isLand(world.cells.terrain[cellOf(px, py)]!)) {
    px = c.x[largest]!;
    py = c.y[largest]!;
  }
  const cell = cellOf(px, py);
  // Both stand: the ground is its controller's side's.
  if (holder === null && standing[0]! >= 0.5 && standing[1]! >= 0.5) {
    const s = sideOf(world.cells.controller[cell]!);
    if (s !== -1) holder = s;
  }
  const terrain = world.cells.terrain[cell]!;
  const reach = world.atSize(CONTACT_CELLS);
  let town: GameBattle['town'] = terrain === Terrain.Urban ? 'city' : 'village';
  if (world.cities.count > 0) {
    const city = nearestCity(world, px, py);
    const cc = world.cities.cols;
    if (world.cities.has(city) && cc.size[city]! >= CITY_SIZE && cellDist(world, cc.x[city]!, cc.y[city]!, px, py) <= reach) town = 'city';
  }
  const [lon, lat] = unproject(px / w, py / h, frameOf(w, h));
  const climate: GameBattle['climate'] = terrain === Terrain.Desert ? 'dry' : terrain === Terrain.Tundra || terrain === Terrain.Ice || Math.abs(lat) >= COLD_LAT ? 'cold' : 'temperate';
  const date = dateOfTick(world.startDay, world.tick);
  const two = (n: number): string => (n < 10 ? `0${n}` : `${n}`);

  const rules = world.rules!;
  const index = elementIndex(world);
  const ec = world.elements.cols;
  const templateOf = (f: number): string => names.templates[c.template[f]!] ?? '';
  const unitIndex: Record<string, number> = {};
  /** What the men of a side are worth beside others', in a time of battles (`fieldBattles.ts` has the same of each nation in its fire); 1 is not told. */
  const worthOf = (s: 0 | 1): { worth?: number } => {
    if (!world.warfare) return {};
    let men = 0;
    let sum = 0;
    for (const f of members[s]) {
      men += c.strength[f]!;
      sum += c.strength[f]! * world.warfare.worthOf(world, c.nation[f]!);
    }
    const worth = men > 0 ? Math.round((1000 * sum) / men) / 1000 : 1;
    return worth === 1 ? {} : { worth };
  };
  /** A formation's live strength by unit, in the order a unit first has an element. */
  const unitsOf = (f: number): { unit: string; strength: number; wound?: number }[] => {
    const out: { unit: string; strength: number; wound?: number }[] = [];
    // A hero's health is its one element's wound (`heroHealth`): it goes with it (ADR-1341).
    const hero = world.heroes.has(f);
    for (const e of index.get(f) ?? []) {
      if (ec.strength[e] === 0) continue;
      const unit = names.units[ec.unit[e]!] ?? `#${ec.unit[e]!}`;
      unitIndex[unit] = ec.unit[e]!;
      const row = out.find((r) => r.unit === unit);
      if (row) row.strength += ec.strength[e]!;
      else out.push({ unit, strength: ec.strength[e]!, ...(hero && ec.wound[e]! > 0 ? { wound: ec.wound[e]! } : {}) });
    }
    return out;
  };
  const formationOf = (f: number): GameFormation => ({ id: f, template: templateOf(f), nation: tagOf(c.nation[f]!), org: c.org[f]!, supply: c.supply[f]!, elements: unitsOf(f) });
  const sides: [GameSide, GameSide] = [
    { tag: '', nations: [], formations: [], wings: [] },
    { tag: '', nations: [], formations: [], wings: [] },
  ];
  const menOf: [Map<string, number>, Map<string, number>] = [new Map(), new Map()];
  for (const s of [0, 1] as const) {
    for (const f of members[s]) {
      const g = formationOf(f);
      if (g.elements.length === 0) continue;
      sides[s].formations.push(g);
      menOf[s].set(g.nation, (menOf[s].get(g.nation) ?? 0) + c.strength[f]!);
    }
  }
  const inBattle = new Set([...members[0], ...members[1]]);
  // On the march to it: of either side, on land, not yet in contact, its march's end within contact of the place.
  world.formations.forEach((f) => {
    if (inBattle.has(f) || world.offLand(f) || c.engaged[f] === 1 || c.moving[f] !== 1 || c.retreat[f]! > 0) return;
    const s = sideOf(c.nation[f]!);
    if (s === -1) return;
    const target = c.targetCell[f]!;
    if (cellDist(world, (target % w) + 0.5, Math.floor(target / w) + 0.5, px, py) > reach) return;
    const pace = marchKmPerHour(world, f, rules.templates[c.template[f]!]!);
    if (!(pace > 0)) return;
    const hours = Math.max(1, Math.ceil(seaKm(world, c.x[f]!, c.y[f]!, px, py) / pace));
    if (hours > ARRIVE_CAP) return;
    const g = formationOf(f);
    if (g.elements.length > 0) sides[s].formations.push({ ...g, arrives: hours });
  });
  // The wings sent at it.
  const near = world.atSize(AIR_NEAR);
  for (const [wing, m] of [...world.wingMission].sort((a, b) => a[0] - b[0])) {
    if (!world.formations.has(wing) || world.wingFerry.has(wing) || (m.kind !== 'strike' && m.kind !== 'patrol')) continue;
    const s = sideOf(c.nation[wing]!);
    if (s === -1 || cellDist(world, m.x, m.y, px, py) > near) continue;
    for (const u of unitsOf(wing)) sides[s].wings.push({ id: wing, template: templateOf(wing), nation: tagOf(c.nation[wing]!), unit: u.unit, aircraft: u.strength, mission: m.kind } satisfies GameWing);
  }
  for (const s of [0, 1] as const) {
    const by = [...menOf[s]].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    if (by.length === 0) return null;
    sides[s].tag = by[0]![0];
    sides[s].nations = by.map(([tag]) => tag);
    Object.assign(sides[s], worthOf(s));
  }
  // The country about the place, and the way the fight runs on the map: side 0's men to side 1's, the short way round.
  const around: string[] = [];
  const cx = cell % w;
  const cy = Math.floor(cell / w);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const y = cy + dy;
      around.push(y < 0 || y >= h ? 'water' : (TERRAIN_IDS[world.cells.terrain[y * w + ((cx + dx + w) % w)]!] ?? 'plains'));
    }
  }
  const middle = (list: readonly number[]): [number, number] => {
    let m = 0;
    let mx = 0;
    let my = 0;
    for (const f of list) {
      let dx = c.x[f]! - px;
      if (dx > w / 2) dx -= w;
      else if (dx < -w / 2) dx += w;
      m += c.strength[f]!;
      mx += c.strength[f]! * dx;
      my += c.strength[f]! * (c.y[f]! - py);
    }
    return m > 0 ? [mx / m, my / m] : [0, 0];
  };
  const m0 = middle(members[0]);
  const m1 = middle(members[1]);
  const fx = m1[0] - m0[0];
  const fy = m1[1] - m0[1];
  const most = Math.max(Math.abs(fx), Math.abs(fy));
  // To a thousandth: the same on every machine, and short in the address.
  const facing: [number, number] = most > 0 ? [Math.round((fx / most) * 1000) / 1000, Math.round((fy / most) * 1000) / 1000] : [0, 0];
  // From a beach: the side that does not hold, most of its men fed over one. Both so (an island the two landed
  // on): neither's sea is the field's.
  const beached = members.map((list) => {
    let all = 0;
    let over = 0;
    for (const f of list) {
      all += c.strength[f]!;
      if (fromBeach(world, f)) over += c.strength[f]!;
    }
    return all > 0 && 2 * over > all;
  });
  let landing: 0 | 1 | undefined = beached[0] === beached[1] ? undefined : beached[0] ? (holder === 0 ? undefined : 0) : holder === 1 ? undefined : 1;
  // And the sea is there: a cell of it about the place, not beyond the enemy (a beachhead grown inland is a front).
  if (landing !== undefined) {
    const way = landing === 0 ? 1 : -1;
    let sea = false;
    for (let k = 0; k < 9; k++) {
      if (around[k] !== 'water' && around[k] !== 'crossing') continue;
      if (way * (((k % 3) - 1) * fx + (Math.floor(k / 3) - 1) * fy) <= 0) sea = true;
    }
    if (!sea) landing = undefined;
  }
  return {
    ground: cell + 1, around, facing, ...(landing === undefined ? {} : { landing }),
    v: 1, ...(names.world ? { world: names.world } : {}), tick: world.tick, date: `${date.year}-${two(date.month)}-${two(date.day)}`, hour: (((date.hour + Math.round(lon / 15)) % 24) + 24) % 24,
    x: Math.floor(px), y: Math.floor(py), lat: Math.round(lat * 10) / 10, terrain: TERRAIN_IDS[terrain] ?? 'plains', town, climate, holder, sides, units: unitIndex, seed: (world.tick * 7919 + cell) % 1_000_000,
  };
}

/** Every land battle of the world now, the largest first (by the men of its smaller side): one formation of each, to ask `gameBattleOf` with. */
export function gameBattles(world: World): { formation: number; men: [number, number] }[] {
  const out: { formation: number; men: [number, number] }[] = [];
  for (const war of world.wars.list) {
    const all = battlesOf(world, war.id);
    if (!all) continue;
    for (const g of all.battles) out.push({ formation: g.root, men: g.men });
  }
  return out.sort((a, b) => Math.min(b.men[0], b.men[1]) - Math.min(a.men[0], a.men[1]) || a.formation - b.formation);
}
