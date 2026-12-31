/**
 * A world of a nation table on the earth map (PLAN 1.9a; ADR-1409): the map build chain (`buildPoliticalMap`) over the
 * shipped earth assets at the map size asked for, turned into sim state: cell layers (owner, controller, terrain,
 * province), the nation table (id = index + 1 in nations.json), cities and the starting order of battle. What it is a
 * world of is an `EarthScenario`, a scenario's files and its rules: 1938's (`scenario1938.ts`) and 1848's
 * (`scenario1848.ts`). Static facts (names, traits, templates) stay in scenario data and are looked up by id; only what
 * changes during play is state.
 */
import earthMap from '../../data/maps/earth/map.json' with { type: 'json' };
import europeSeas from '../../data/maps/europe/seas.json' with { type: 'json' };
import earthIce from '../../data/maps/earth/ice.json' with { type: 'json' };
import earthPassages from '../../data/maps/earth/passages.json' with { type: 'json' };
import earthSeas from '../../data/maps/earth/seas.json' with { type: 'json' };
import earthStraits from '../../data/maps/earth/straits.json' with { type: 'json' };
import traitsJson from '../../data/traits/traits.json' with { type: 'json' };
import type { Admin1Meta } from '../shared/admin1';
import { dayOfIso } from '../shared/calendar';
import { addIslet } from '../shared/landMask';
import type { ScenarioAssets, ScenarioId } from '../shared/protocol';
import { traitMask } from '../shared/traits';
import { budgetOf } from './ai/economic';
import { sin } from './core/dmath';
import { xxhash32 } from './core/hash';
import { RngStreams } from './core/rng';
import { loadBytes, saveBytes } from './core/state';
import { Table } from './core/table';
import { placeAirbases, type AirbaseRules } from './data/airbases';
import type { CityDef, PlacedCity } from './data/cities';
import { placeFleets, type FleetGroup } from './data/fleets';
import type { OobGroup, PlacedFormation } from './data/oob';
import type { OwnershipRules } from './data/ownership';
import { buildPoliticalMap, type PoliticalMap, type PoliticalMapInput } from './data/politicalMap';
import { placePorts, portWater, type PortRules } from './data/ports';
import { frameOf, millerLat, scaleOf, windowOf, Y_TOP, type WindowId } from './data/projection';
import type { ProvinceRedraw } from './data/redraw';
import type { CommanderDef, DiplomacyFile, EconomyFile, FortressDef, NationDef, RisingDef, ScenarioMeta, UnionDef, WarfareFile } from './data/schemas';
import { onMap, type StraitDef } from './data/terrain';
import { placeWings, type WingGroup } from './data/wings';
import type { SeaPassage } from './nav/lanes';
import type { SeaSeed } from './nav/seaZones';
import { captainsOf } from './commanders';
import { Risings } from './risings';
import { Fortresses } from './fortresses';
import { Pledges } from './pledges';
import { Unions } from './unions';
import { Warfare } from './warfare';
import { cellWeight, ECON_PER_BN, industrialCapacity, MANPOWER_START_SHARE, monthlyAccounts } from './systems/economy';
import { staticCe, type CeMode } from './systems/efficiency';
import { equipFormation } from './systems/elements';
import { LOYALTY_BASE, LOYALTY_PER_AUTONOMY } from './systems/puppets';
import { initProvinceCores } from './systems/revolts';
import { grantStartTechs } from './tech';
import { buildMapCaches, PlayerOrderKind, World, type ScenarioRules } from './world';

/** What a world on the earth map is built from: its scenario's files, and its rules. */
export interface EarthScenario {
  id: ScenarioId;
  startDate: string;
  /** The map size it is at unless a game asks another; none, the map's default. */
  size?: string;
  settings: ScenarioMeta['settings'];
  /** Its nation table: a nation's id is its row + 1. */
  nations: readonly NationDef[];
  rules: ScenarioRules;
  /** The techs the nation table gives a nation at the start (their indices), by nation id. */
  techs: ReadonlyMap<number, readonly number[]>;
  ownership: OwnershipRules;
  /** Its provinces, drawn out of the map's (ADR-1409); none, the map's own. */
  redraw?: ProvinceRedraw;
  cities: readonly CityDef[];
  ports: PortRules;
  /** None: a time without aircraft. */
  airbases?: AirbaseRules;
  economy: EconomyFile;
  diplomacy: DiplomacyFile;
  /** The armies, fleets and air forces of the start. */
  oob: readonly OobGroup[];
  fleets: readonly FleetGroup[];
  wings: readonly WingGroup[];
  /** The day the garrisons of its army (`OobGroup.garrison`) are their nation's to move; none: it has none. */
  garrisonsUntil?: string;
  /** What hung by a thread at its start (ROADMAP R521, `risings.ts`); none: nothing did. */
  risings?: readonly RisingDef[];
  /** The commanders of its time (ROADMAP R553, `commanders.ts`), for a world that is to have them; none: it has none. */
  commanders?: readonly CommanderDef[];
  /** Years a holder has land before it is its core (`World.coreYears`); none, the rules' own. */
  coreYears?: number;
  /** How wars of its time went (ROADMAP Batch 91, `warfare.ts`); none: as 1938's. */
  warfare?: WarfareFile;
  /** The fortress towns of its time (ROADMAP R528, `fortresses.ts`); none: no town is one. */
  fortresses?: readonly FortressDef[];
  /** The states of its time that may unite (ROADMAP R529, `unions.ts`); none: none do. */
  unions?: readonly UnionDef[];
}

/** A size of the earth map, or of a window on it: its cells across and down, and its cells to a cell of the default size (`World.sizeScale`). */
export interface EarthSize {
  w: number;
  h: number;
  scale: number;
  /** Whether the map goes round; as the scenario's settings say when not given. */
  wrapX?: boolean;
}

/** The earth map's size `id` (PLAN 7.1b6); its default when not given. */
export function earthSize(id: string = earthMap.defaultSize): EarthSize {
  const s = earthMap.sizes.find((z) => z.id === id);
  if (!s) throw new Error(`the earth map has no size '${id}'`);
  const d = earthMap.sizes.find((z) => z.id === earthMap.defaultSize)!;
  return { w: s.w, h: s.h, scale: s.w / d.w };
}

/** Starting treasury in months of gross income (ADR-22). */
export const START_GOLD_MONTHS = 6;
/**
 * And not less than this many months of what the nation's budget is short with the army the
 * order of battle gives it (`budgetOf`; PLAN 2.13). Some thirty nations of 1938 have armies
 * their income does not carry (China's by half its income, Mongolia's by seven times), and for
 * 16 of them six months of income is less than a year of that: they begin with the money for
 * a year of their armies, and cut them as it runs out (`RUNWAY_MONTHS`), each cut a line in
 * the history. Before, they cut them in the first hour of the game.
 */
export const START_ARMY_MONTHS = 12;

const traitManpower = new Map((traitsJson.traits as { id: string; modifiers: { manpower?: number } }[]).map((t) => [t.id, t.modifiers.manpower ?? 0]));
const traitIncome = new Map((traitsJson.traits as { id: string; modifiers: { income?: number } }[]).map((t) => [t.id, t.modifiers.income ?? 0]));

const parseColor = (hex: string): number => parseInt(hex.slice(1), 16);

/** The cells of the globe's finest map (L) to one of its default size. */
const GLOBE_FINEST = 2;

/**
 * Cell industrial output (PLAN 1.9, ADR-22): each economic unit's industrial capacity (economy.json GDP × (GDP per head
 * / US)^INDUSTRY_EXP) spread over its land cells by `cellWeight`. A unit is an NE admin-0 country, one without a GDP
 * entry estimated from its weight at the default GDP per head, relative to the listed; or, where the file has `units`
 * of its own (ADR-1409), the provinces it lists for one, and a province of none has nothing. `level`: what the output is
 * worth in the game's money, 1 when not given.
 *
 * With units of its own all of a unit's output and people are in its cells (ROADMAP R530, ADR-1421): what the rounding of a cell takes or leaves is carried to the
 * unit's next. Of 1848's at L Russia had 38 of its 68 million people before, and Sweden 0.7 of its 3.6: most cells of a thin land have under half a thousand.
 * 1938's keep theirs, which its pinned world stands on.
 */
export function fillEconomy(world: World, economy: EconomyFile, meta: readonly Admin1Meta[], cities: readonly { cell: number; size: number }[]): void {
  const { w, h, terrain, province, econ } = world.cells;
  // By the rows of the globe of cells of this size, of which the map shows those from `top` on.
  const frame = frameOf(w, h);
  const H = h / frame.dv;
  const top = frame.v * H;
  const zone = (r: number): number => sin(millerLat(Y_TOP - (r / H) * Math.PI)) - sin(millerLat(Y_TOP - ((r + 1) / H) * Math.PI));
  const equatorZone = zone(Math.floor((H * Y_TOP) / Math.PI));
  const rowArea = new Float64Array(h);
  // The towns weigh beside the land what they do on the finest map of the globe: a finer cell counts as its share of a cell of that (ROADMAP R531; Paris had a quarter of its part of France's output).
  const side = Math.min(1, GLOBE_FINEST / scaleOf(w, h));
  for (let r = 0; r < h; r++) rowArea[r] = (side * side * zone(top + r)) / equatorZone;
  const citySize = new Uint8Array(w * h);
  for (const p of cities) citySize[p.cell] = Math.max(citySize[p.cell]!, p.size);
  // Unit index per province (the units' codes sorted for a stable order).
  const units = economy.units ? new Map(Object.entries(economy.units).flatMap(([u, ps]) => ps.map((p) => [p, u] as const))) : null;
  const adm0s = [...new Set(units ? units.values() : meta.map((m) => m.adm0))].sort();
  const countryOf = new Map(adm0s.map((a, i) => [a, i]));
  const provCountry = new Int32Array(meta.length + 1).fill(-1);
  meta.forEach((m, i) => (provCountry[i + 1] = countryOf.get((units ? units.get(m.adm1) : m.adm0) ?? '') ?? -1));
  const weight = new Float64Array(w * h);
  const countryWeight = new Float64Array(adm0s.length);
  for (let i = 0; i < w * h; i++) {
    const k = provCountry[province[i]!]!;
    if (terrain[i]! < 2 || k < 0) continue;
    weight[i] = cellWeight(terrain[i]!, rowArea[Math.floor(i / w)]!, citySize[i]!);
    countryWeight[k]! += weight[i]!;
  }
  const { gdp, perCapita, defaultPerCapita, usPerCapita } = economy;
  const level = economy.level ?? 1;
  const capacity = new Float64Array(adm0s.length);
  let listedCap = 0;
  let listedWeight = 0;
  adm0s.forEach((a, k) => {
    const g = gdp[a];
    if (g === undefined) return;
    capacity[k] = level * industrialCapacity(g, perCapita[a] ?? defaultPerCapita, usPerCapita);
    listedCap += capacity[k]!;
    listedWeight += countryWeight[k]!;
  });
  // Unlisted units: capacity per unit of weight scaled from the listed average to default GDP per head.
  const perWeight = (listedCap / listedWeight) * industrialCapacity(1, defaultPerCapita, usPerCapita);
  adm0s.forEach((a, k) => {
    if (gdp[a] === undefined) capacity[k] = countryWeight[k]! * perWeight;
  });
  // Population (thousands) = GDP / GDP per head; unlisted units from their weight at the listed
  // average people per unit of weight.
  const people = new Float64Array(adm0s.length);
  let listedPeople = 0;
  adm0s.forEach((a, k) => {
    const g = gdp[a];
    if (g === undefined) return;
    people[k] = (g * 1e6) / (perCapita[a] ?? defaultPerCapita);
    listedPeople += people[k]!;
  });
  adm0s.forEach((a, k) => {
    if (gdp[a] === undefined) people[k] = (countryWeight[k]! * listedPeople) / listedWeight;
  });
  const { pop } = world.cells;
  const over = { econ: new Float64Array(adm0s.length), pop: new Float64Array(adm0s.length) };
  const whole = (x: number, rest: Float64Array, k: number): number => {
    const n = Math.round(x + rest[k]!);
    if (units) rest[k] = x + rest[k]! - n;
    return n;
  };
  for (let i = 0; i < w * h; i++) {
    const k = provCountry[province[i]!]!;
    if (weight[i] === 0 || k < 0 || countryWeight[k] === 0) continue;
    const share = weight[i]! / countryWeight[k]!;
    econ[i] = whole(share * capacity[k]! * ECON_PER_BN, over.econ, k);
    pop[i] = whole(share * people[k]!, over.pop, k);
  }
}

/** A scenario file's settings as its JSON is typed (its words are strings). */
type ScenarioSettingsJson = { [K in keyof ScenarioMeta['settings']]: ScenarioMeta['settings'][K] extends string ? string : ScenarioMeta['settings'][K] };

/** A scenario file's settings, as far as the world has them (review in PLAN 1.41: only revoltMode was read before). */
export function applyScenarioSettings(world: World, set: ScenarioMeta['settings'] | ScenarioSettingsJson): void {
  world.settings.revoltMode = set.revoltMode as 'province' | 'region';
  world.settings.ceMode = set.combatEfficiency as CeMode;
  world.settings.winnerTakesAll = set.winnerTakesAll;
  world.settings.loopingMap = set.loopingMap;
  world.settings.aiEnabled = set.aiEnabled;
  world.settings.nukesEnabled = set.nukesEnabled;
}

/** The placed cities as rows of the world, in their order; a capital gives its nation its place. They keep their index into cities.json (`def`), so names resolve without state. */
export function addCities(world: World, cities: readonly PlacedCity[]): void {
  world.cities.reserve(cities.length);
  const cc = world.cities.cols;
  const n = world.nations.cols;
  for (const p of cities) {
    const id = world.cities.create();
    cc.def[id] = p.def;
    cc.x[id] = p.x;
    cc.y[id] = p.y;
    cc.cell[id] = p.cell;
    cc.size[id] = p.size;
    cc.capitalOf[id] = p.capitalOf;
    if (p.capitalOf !== 0) {
      n.capitalX[p.capitalOf] = p.x;
      n.capitalY[p.capitalOf] = p.y;
      n.homeCity[p.capitalOf] = id;
    }
  }
}

/** The index of each template of the world's rules by its id. */
const templatesById = (world: World): ReadonlyMap<string, number> => new Map(world.rules!.templates.map((t, i) => [t.id, i]));

/**
 * The placed formations of the start as rows of the world, in their order: on sure land, whole, in supply. Those of a group of
 * `garrisons.groups` that is a garrison keep to their places until its day (ROADMAP R521, ADR-1411: `PlayerOrderKind.kept`),
 * unless their player moves them: in a year when every throne shook, half of its army stayed at home.
 */
export function addFormations(world: World, formations: readonly PlacedFormation[], garrisons?: { groups: readonly OobGroup[]; until: string }): void {
  const tickOf = (day: string): number => (dayOfIso(day) - world.startDay) * 24;
  const templateIndex = templatesById(world);
  world.formations.reserve(formations.length);
  const f = world.formations.cols;
  for (const p of formations) {
    const id = world.formations.create();
    const ti = templateIndex.get(p.template)!;
    f.nation[id] = p.nation;
    [f.x[id], f.y[id]] = world.standPoint(p.x, p.y);
    f.facing[id] = 0;
    f.template[id] = ti;
    f.supply[id] = 1;
    f.org[id] = 1;
    equipFormation(world, id, ti); // sets strength from the elements
    const kept = garrisons?.groups[p.group]?.garrison;
    if (garrisons && kept) world.playerOrders.set(id, { kind: PlayerOrderKind.kept, until: tickOf(kept === true ? garrisons.until : kept), through: false });
  }
}

/**
 * The fleets of the start as rows of the world, after the land's (PLAN 4.2b): each group at the
 * water of its base (`portWater`, `placeFleets`), at a place of its cell that is water in the
 * fine mask (`World.seaPoint`); whole, in supply. `ports` are the rows of the scenario's
 * ports.json, by which the world's ports know their base (`Port.def`). It throws for a group
 * that found no water.
 */
export function addFleets(world: World, groups: readonly FleetGroup[], ports: PortRules, tags: readonly string[]): void {
  const { w, h, terrain } = world.cells;
  const wrapX = world.settings.loopingMap;
  const waterOf = new Map<string, number>();
  for (const p of world.ports) if (p.def >= 0) waterOf.set(ports.ports[p.def]!.name, portWater(p, terrain, w, h, world.portReach, wrapX));
  const placed = placeFleets({ w, h, terrain, wrapX, tags, groups, waterOf, stands: (cell) => world.seaPoint(cell) !== null });
  if (placed.unplaced.length) throw new Error(`fleets: ${placed.unplaced.map((i) => `${groups[i]!.nation} at ${groups[i]!.port}`).join(', ')} found no water`);
  const templateIndex = templatesById(world);
  world.formations.reserve(world.formations.count + placed.fleets.length);
  const f = world.formations.cols;
  for (const p of placed.fleets) {
    const id = world.formations.create();
    const ti = templateIndex.get(p.template)!;
    f.nation[id] = p.nation;
    [f.x[id], f.y[id]] = world.seaPoint(p.cell)!;
    f.facing[id] = 0;
    f.template[id] = ti;
    f.supply[id] = 1;
    f.org[id] = 1;
    equipFormation(world, id, ti); // sets strength from the elements: a fleet's is its crews
  }
}

/**
 * The air forces of the start as rows of the world, after the fleets (PLAN 5.1d): each wing of
 * `groups` at its airbase (`placeWings`), at the base's place; and a wing of the rules' `carrierWing`
 * for every carrier of each fleet, based on the fleet (rules without one: none). Whole, in supply.
 * It throws for a group that found no base with room.
 */
export function addWings(world: World, groups: readonly WingGroup[], tags: readonly string[]): void {
  const rules = world.rules!;
  const templateIndex = templatesById(world);
  const aircraft = (t: string): number => rules.templates[templateIndex.get(t)!]!.elements.reduce((s, e) => s + e.count * rules.units[e.unit]!.size, 0);
  const placed = placeWings(world.airbases, world.cells.controller, groups, tags, aircraft);
  if (placed.unplaced.length) throw new Error(`air forces: ${[...new Set(placed.unplaced)].map((i) => `${groups[i]!.nation} ${groups[i]!.template}`).join(', ')} found no airbase with room`);
  const carrier = rules.units.findIndex((u) => u.cls === 'cv');
  const f = world.formations.cols;
  const carried: { nation: number; fleet: number }[] = [];
  world.formations.forEach((id) => {
    if (rules.carrierWing === undefined || !world.isFleet(id)) return;
    for (const e of rules.templates[f.template[id]!]!.elements) if (e.unit === carrier) for (let k = 0; k < e.count; k++) carried.push({ nation: f.nation[id]!, fleet: id });
  });
  world.formations.reserve(world.formations.count + placed.wings.length + carried.length);
  const make = (nation: number, ti: number, x: number, y: number, base: number): void => {
    const id = world.formations.create();
    f.nation[id] = nation;
    f.x[id] = x;
    f.y[id] = y;
    f.facing[id] = 0;
    f.template[id] = ti;
    f.supply[id] = 1;
    f.org[id] = 1;
    equipFormation(world, id, ti);
    world.wingBase.set(id, base);
  };
  // At its base's land cell (a coastal city's own place may be in the water beside it).
  for (const p of placed.wings) make(p.nation, templateIndex.get(p.template)!, ...world.cellPoint(world.airbases[p.base]!.cell), p.base + 1);
  for (const c of carried) make(c.nation, rules.carrierWing!, f.x[c.fleet]!, f.y[c.fleet]!, -c.fleet);
}

/** Starting treasury and manpower pool of every nation, from its land and the army it starts with. */
export function startTreasury(world: World): void {
  const accounts = monthlyAccounts(world, world.rules!.tables);
  const { gross, expenses, population } = accounts;
  world.nations.forEach((id) => {
    // The army of the start is paid for a year, whatever the income (PLAN 2.13): see START_ARMY_MONTHS.
    const { balance, need } = budgetOf(world, id, accounts);
    world.nations.cols.gold[id] = Math.max(START_GOLD_MONTHS * gross[id]!, START_ARMY_MONTHS * Math.max(0, need - balance));
    // Known before the first economy month (income map mode PLAN 1.30, economy panel PLAN 1.31a).
    world.nations.cols.income[id] = gross[id]!;
    world.nations.cols.expenses[id] = expenses[id]!;
    world.nations.cols.manpower[id] = MANPOWER_START_SHARE * (world.warfare?.recruitsOf(id) ?? 1) * population[id]!;
  });
}

/**
 * A world of a scenario as built, kept to make the next ones from (ADR-279): its state, and what the
 * build gives it outside its state. Opt-in (`keepWorldTemplates`): the unit tests build some 900
 * worlds of 2.2 s each; the game builds one.
 */
interface WorldTemplate {
  bytes: Uint8Array;
  islandCells: readonly number[];
  /** The table of its provinces, for what is bound to them by code (`bindScenario`). */
  provinces: PoliticalMap['provinces'];
  ports: World['ports'];
  airbases: World['airbases'];
  /** Per part of the world, the rows a table has room for (-1 for a part that is not a table): a table loaded has room for its rows alone. */
  capacities: number[];
  /** The map's nav caches and seas as the build left them (read only; each world its own grid's searches: `freshGrid`). */
  nav: World['nav'];
  sea: World['sea'];
  lanes: World['lanes'];
  portSea: World['portSea'];
}
const NO_MASK = {};
let templates: WeakMap<object, Map<string, WorldTemplate>> | null = null;

/**
 * Keeps each world built from now on as the template of the next of its scenario built from the same
 * assets (`on`), or no more. A world made from its template has the state a build gives it: the
 * build draws on no random stream, so the template of one seed is every seed's with its own
 * seed and streams (`worldTemplate.test.ts` holds it).
 */
export function keepWorldTemplates(on = true): void {
  templates = on ? new WeakMap() : null;
}

/** The assets' content as a key; the land mask by identity (the build marks islets on it). */
function templateKey(assets: ScenarioAssets): string {
  return [assets.terrain, assets.provinces, assets.admin1Meta].map((b) => `${b.length}:${xxhash32(b)}`).join('/');
}

/** A world of scenario `s` at its start. */
export function createEarthWorld(s: EarthScenario, seed: number, assets: ScenarioAssets, size: EarthSize): World {
  if (!templates) return buildWorld(s, seed, assets, size).world;
  const byMask = templates.get(assets.landMask ?? NO_MASK) ?? new Map<string, WorldTemplate>();
  templates.set(assets.landMask ?? NO_MASK, byMask);
  // Two scenarios of one map have the same assets.
  const key = `${s.id}/${templateKey(assets)}`;
  const t = byMask.get(key);
  if (!t) {
    const built = buildWorld(s, seed, assets, size);
    const b = built.world;
    // The template keeps the map's caches for every world made from it (PLAN 7.125).
    buildMapCaches(b);
    byMask.set(key, { bytes: saveBytes(b.parts()), islandCells: built.islandCells, provinces: built.provinces, ports: b.ports, airbases: b.airbases, capacities: b.parts().map((part) => (part instanceof Table ? part.capacity : -1)), nav: b.nav, sea: b.sea, lanes: b.lanes, portSea: b.portSea });
    return built.world;
  }
  const { w, h, scale } = size;
  const world = new World(seed, w, h, scale);
  // Before anything is placed: the first formation asks for the nav grid, which goes round or has edges for good.
  world.settings.loopingMap = size.wrapX ?? s.settings.loopingMap;
  staticParts(world, s, assets);
  if (world.landMask) for (const cell of t.islandCells) addIslet(world.landMask, w, cell % w, Math.floor(cell / w));
  world.ports = t.ports;
  world.airbases = t.airbases;
  world.portReach = world.atSizeSnap(s.ports.reachCells);
  bindScenario(world, s, t.provinces);
  // The tables with the room the build left them (a held `cols` lasts over as many creates).
  world.parts().forEach((part, i) => {
    if (part instanceof Table && t.capacities[i]! > part.capacity) part.reserve(t.capacities[i]! - part.highWater);
  });
  loadBytes(world.parts(), t.bytes);
  world.seed = seed >>> 0;
  world.rng = new RngStreams(world.seed);
  if (t.nav) {
    world.navStale = false;
    world.nav = t.nav.of(world.cells);
    world.sea = t.sea;
    world.lanes = t.lanes;
    world.portSea = t.portSea;
  }
  return world;
}

/** What a world has from its scenario outside its state: its rules, the risings of its start, how long land takes to be a holder's own. */
function bindScenario(world: World, s: EarthScenario, provinces: PoliticalMap['provinces']): void {
  world.rules = s.rules;
  world.coreYears = s.coreYears ?? null;
  const byTag = new Map(s.nations.map((n, i) => [n.tag, i + 1]));
  world.risings = s.risings ? new Risings(s.risings, byTag, new Map(provinces.map((p, i) => [p.adm1, i + 1]))) : null;
  world.captains = s.commanders ? captainsOf(s.commanders, byTag, s.startDate, world.cells.w, world.cells.h) : [];
  world.warfare = s.warfare ? new Warfare(s.warfare, byTag, provinces, s.nations) : null;
  world.unions = s.unions ? new Unions(s.unions, s.nations, provinces) : null;
  world.pledges = s.diplomacy.guarantees.some((g) => g.from || g.until) ? new Pledges(s.diplomacy.guarantees, byTag) : null;
  world.forts = s.fortresses ? new Fortresses(s.fortresses, new Map(s.cities.map((c, i) => [c.name, i]))) : null;
}

/** Of the map's list `all`, what a start of a day has: the one list, or that without what was `opened` later, a list for each such day. */
function openedBy<T extends { opened?: string }>(all: readonly T[]): (startDate: string) => readonly T[] {
  const at = new Map<string, readonly T[]>();
  return (startDate) => {
    let list = at.get(startDate);
    if (!list) {
      const there = all.filter((x) => x.opened === undefined || x.opened <= startDate);
      at.set(startDate, (list = there.length === all.length ? all : there));
    }
    return list;
  };
}
/** The passages of the sea a start has: none of a canal not yet dug (ROADMAP R523). */
export const passagesOf = openedBy(earthPassages.passages as unknown as SeaPassage[]);
/** Of `all`, those with both ends on a map of `w` × `h` cells: the one list on the globe, one list for each window's. */
const passagesOn = new WeakMap<readonly SeaPassage[], Map<WindowId, readonly SeaPassage[]>>();
export function passagesHere(all: readonly SeaPassage[], w: number, h: number): readonly SeaPassage[] {
  const id = windowOf(w, h);
  if (id === null) return all;
  const by = passagesOn.get(all) ?? new Map<WindowId, readonly SeaPassage[]>();
  passagesOn.set(all, by);
  let list = by.get(id);
  if (!list) by.set(id, (list = all.filter((p) => onMap(...p.a, w, h) && onMap(...p.b, w, h))));
  return list;
}
/** The seeds of a map's seas: the globe's, or the window's own. */
const SEAS: Record<WindowId | 'earth', readonly SeaSeed[]> = { earth: earthSeas.seas as unknown as SeaSeed[], europe: europeSeas.seas as unknown as SeaSeed[] };
/** The crossings a start has, by which armies walk over a strait: none where they were a train ferry's not yet running (ROADMAP R523). */
export const straitsOf = openedBy(earthStraits.straits as unknown as StraitDef[]);

/** What a world has from its map and assets outside its state (but its ports, rules). */
function staticParts(world: World, s: EarthScenario, assets: ScenarioAssets): void {
  world.landMask = assets.landMask ?? null;
  const { w, h } = world.cells;
  world.seaSeeds = SEAS[windowOf(w, h) ?? 'earth'];
  world.seaPassages = passagesHere(passagesOf(s.startDate), w, h);
  world.seaIce = earthIce.closed;
}

/**
 * A world of scenario `s` without its start (ROADMAP R511, ADR-1407): the map, and all a world has outside its saved state. It is
 * for a save to be loaded into (`Sim`'s `start`), which writes everything a start would have given it.
 */
export function mapEarthWorld(s: EarthScenario, seed: number, assets: ScenarioAssets, size: EarthSize): World {
  return layMap(s, seed, assets, size, false).world;
}

/** The inputs of scenario `s`'s map build chain at w×h (shared by the sim world and the worker's views). */
export function mapInputOf(s: EarthScenario, assets: ScenarioAssets, w: number, h: number): PoliticalMapInput {
  return {
    w,
    h,
    provincesRaw: assets.provinces,
    meta: JSON.parse(new TextDecoder().decode(assets.admin1Meta)) as Admin1Meta[],
    ...(s.redraw ? { redraw: s.redraw } : {}),
    terrainRaw: assets.terrain,
    straits: straitsOf(s.startDate),
    tags: s.nations.map((n) => n.tag),
    rules: s.ownership,
    cities: s.cities,
    oob: s.oob,
    overlordOf: new Map(s.nations.flatMap((n) => (n.overlord ? [[n.tag, n.overlord.tag] as const] : []))),
  };
}

/**
 * What a new world and a saved one stand on alike: the map's cells, its seas, the ports, the airbases and the rules.
 * `start`: the start's formations are given their land too (`PoliticalMap.formations`).
 */
function layMap(s: EarthScenario, seed: number, assets: ScenarioAssets, size: EarthSize, start: boolean): { world: World; map: PoliticalMap } {
  const { w, h, scale } = size;
  const world = new World(seed, w, h, scale);
  // Before anything is placed: the first formation asks for the nav grid, which goes round or has edges for good.
  world.settings.loopingMap = size.wrapX ?? s.settings.loopingMap;
  staticParts(world, s, assets);
  const input = mapInputOf(s, assets, w, h);
  const map = buildPoliticalMap(start ? input : { ...input, oob: [] });
  // An island territory smaller than a cell was given a land cell (`reconcileIslands`); where it
  // is smaller than a pixel of the fine mask too, the mask has only sea there, and whatever
  // stood in the cell stood in the water of the picture. Such a cell gets an islet (PLAN
  // 2.15e2b, ADR-105). In the mask the world was given: the worker draws the coast from it.
  if (world.landMask) for (const cell of map.islandCells) addIslet(world.landMask, w, cell % w, Math.floor(cell / w));
  const c = world.cells;
  c.owner.set(map.owner);
  c.controller.set(map.controller);
  c.terrain.set(map.terrain);
  c.province.set(map.provinceIds);
  const placed = placePorts(s.ports, map.cities, input.tags, map.owner, map.terrain, w, h);
  if (placed.unplaced.length) throw new Error(`${s.id} ports: ${placed.unplaced.map((i) => s.ports.ports[i]!.name).join(', ')} found no land`);
  world.ports = placed.ports;
  world.portReach = world.atSizeSnap(s.ports.reachCells);
  if (s.airbases) {
    const bases = placeAirbases(s.airbases, map.cities, input.tags, map.owner, w, h);
    if (bases.unplaced.length) throw new Error(`${s.id} airbases: ${bases.unplaced.map((i) => s.airbases!.bases[i]!.name).join(', ')} found no land`);
    world.airbases = bases.airbases;
  }
  bindScenario(world, s, map.provinces);
  return { world, map };
}

function buildWorld(s: EarthScenario, seed: number, assets: ScenarioAssets, size: EarthSize): { world: World; islandCells: readonly number[]; provinces: PoliticalMap['provinces'] } {
  const { world, map } = layMap(s, seed, assets, size, true);
  if (map.unplacedGroups.length) throw new Error(`${s.id} OOB: ${map.unplacedGroups.map((i) => `${s.oob[i]!.nation} ${s.oob[i]!.template} at ${s.oob[i]!.at.join(', ')}`).join('; ')}: no land`);
  world.startDay = dayOfIso(s.startDate);
  const tags = s.nations.map((n) => n.tag);

  fillEconomy(world, s.economy, map.provinces, map.cities);

  const cellsOf = new Uint32Array(tags.length + 1);
  for (const o of map.owner) cellsOf[o]!++;
  world.nations.reserve(s.nations.length);
  const n = world.nations.cols;
  s.nations.forEach((def, i) => {
    const id = world.nations.create();
    if (id !== i + 1) throw new Error('nation ids must follow nations.json order');
    n.color[id] = parseColor(def.color);
    n.cells[id] = cellsOf[id]!;
    n.living[id] = def.alive === false ? 0 : 1;
    n.incomeBonus[id] = def.incomeBonus;
    n.incomeMult[id] = 1 + def.traits.reduce((sum, t) => sum + (traitIncome.get(t) ?? 0), 0);
    n.manpowerMult[id] = 1 + def.traits.reduce((sum, t) => sum + (traitManpower.get(t) ?? 0), 0);
    n.traits[id] = traitMask(def.traits);
    if (def.overlord) {
      n.overlord[id] = tags.indexOf(def.overlord.tag) + 1;
      n.autonomy[id] = def.overlord.autonomy;
      n.loyalty[id] = LOYALTY_BASE + LOYALTY_PER_AUTONOMY * def.overlord.autonomy;
    }
    n.fightToDeath[id] = def.fightToDeath ? 1 : 0;
    n.ceStatic[id] = staticCe(def.aggression);
    n.aggression[id] = def.aggression;
    n.efficiency[id] = 1;
  });

  addCities(world, map.cities);
  addFormations(world, map.formations, s.garrisonsUntil ? { groups: s.oob, until: s.garrisonsUntil } : undefined);

  // Province cores (rightful owners) for unrest and revolts (PLAN 1.19).
  const listed = (of: (n: NationDef) => NationDef['extraCores']) => s.nations.flatMap((d, i) => (of(d) ? [{ nation: i + 1, adm0: of(d)!.countries ?? [], adm1: of(d)!.provinces ?? [] }] : []));
  initProvinceCores(world, listed((d) => d.extraCores), map.provinces, listed((d) => d.cores));
  world.nations.forEach((id) => (world.nations.cols.revivalsLeft[id] = s.settings.revival.maxPerNation));

  // Alliances and guarantees (diplomacy.json).
  for (const a of s.diplomacy.alliances) {
    world.alliances.create(tags.indexOf(a.leader) + 1, a.members.map((t) => tags.indexOf(t) + 1), a.nameKey, a.unity);
  }
  for (const g of s.diplomacy.guarantees) if (!g.from) world.alliances.guarantees.push({ guarantor: tags.indexOf(g.guarantor) + 1, target: tags.indexOf(g.target) + 1 });

  // Wars in progress (diplomacy.json), started before tick 0 (scores and exhaustion build from it).
  for (const war of s.diplomacy.wars) {
    const a = war.attackers.map((t) => tags.indexOf(t) + 1);
    const d = war.defenders.map((t) => tags.indexOf(t) + 1);
    const ftd = (side: number[]): boolean => side.some((m) => world.nations.cols.fightToDeath[m] === 1);
    const w = world.wars.start(a, d, 0, [ftd(a), ftd(d)]);
    if (war.rising) w.rising = { of: tags.indexOf(war.rising) + 1, friends: [], end: 'land', lapsed: [] };
  }

  // Scenario settings seed the world's. Revolts by region keep the nation count in SPEC §10's
  // range (PLAN 1.40). The revival cooldown stays the code's REVIVAL_COOLDOWN; a unit test pins
  // the file to it.
  applyScenarioSettings(world, size.wrapX === undefined ? s.settings : { ...s.settings, loopingMap: size.wrapX });
  // The fleets (PLAN 4.2b): after the settings, as their water is found on the map as it loops;
  // before the techs (a nation knows what its ships need) and the treasury (a navy is paid).
  addFleets(world, s.fleets, s.ports, tags);
  // The air forces (PLAN 5.1d): after the fleets, whose carriers carry wings; before the treasury (paid).
  addWings(world, s.wings, tags);
  grantStartTechs(world, s.techs);
  startTreasury(world);
  return { world, islandCells: map.islandCells, provinces: map.provinces };
}
