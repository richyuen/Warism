import type { GameOptions } from './gameOptions';
import type { FineShore } from './fineShore';
import type { LandMask } from './landMask';
/**
 * Main ↔ worker messages (SPEC §2.3) and the snapshot layout (SPEC §2.4).
 *
 * Flow control: the worker sends at most one snapshot per ack. Main acks from
 * requestAnimationFrame and transfers the snapshot's buffers back for reuse. While main
 * is busy, ticks keep running: dirty tiles accumulate and events queue, so a later
 * snapshot carries everything that changed (coalescing) and no event is lost.
 */
import type { Command, FrontStance } from './commands';
import type { PeaceAsks, TickerRow } from './history';
import type { PeaceTable, PeaceTerms } from './peace';
import type { UnitTypeLook, Worn } from './unitLooks';

/** `restraintOf`'s reasons but `none` (PLAN 7.37f; `src/sim/systems/nuclear.ts`, `RestraintReason`). */
export type RestraintWhy = 'puppet' | 'aiOff' | 'nukesOff' | 'avenging' | 'paused' | 'noThreat' | 'noPlace' | 'mad' | 'deterred' | 'alliance' | 'outrage' | 'taboo' | 'dead' | 'noValue' | 'notDesperate' | 'doctrine' | 'noMeans' | 'outOfRange' | 'strikes';

export type ScenarioId = 'toy' | '1938' | '1938h' | '1848' | '1805' | 'random';

/** Decoded map assets a real-map scenario is built from (PLAN 1.9a). */
export interface ScenarioAssets {
  /** The provinces' raster at the scenario's map size, as its file has it (`loadProvinces`). */
  provinces: Uint8Array;
  /** JSON Admin1Meta[] bytes. */
  admin1Meta: Uint8Array;
  /** Terrain raster at the scenario's map size. */
  terrain: Uint8Array;
  /**
   * The fine land mask (PLAN 2.9a): where on a coastal cell a formation and its elements stand.
   * A world built without it stands on the cells' middles, and is another world: its hash
   * differs. Every way of building the 1938 world gives it (the worker, the Node loader).
   */
  landMask?: LandMask;
}

export interface SimInit {
  scenario: ScenarioId;
  seed: number;
  /** Required for '1938' and 'random'. In the worker, `init` loads them from `assetBase` when absent. */
  assets?: ScenarioAssets;
  /** New-game options (PLAN 1.39b1): looping map, random aggression/traits/gold/diplomacy, CE mode. */
  options?: GameOptions;
}

/** Ticks per second, or 'max' (as fast as the worker can run). */
export type Speed = number | 'max';

/** Level-of-detail tier (SPEC §8). 1.5 = elements start to appear. */
export type Tier = 0 | 1 | 1.5 | 2 | 3;

/** What main is looking at. Changes only what is sent, never sim state (invariant I4). */
export interface Subscription {
  /** World-unit box [x0, y0, x1, y1]; x wraps on looping maps (x1 may exceed the map width). */
  bbox: [number, number, number, number];
  /** Continuous zoom level. */
  z: number;
  tier: Tier;
  wantsElements: boolean;
}

/** Requests that expect a `reply` carry a caller-chosen `reqId`. */
export type ToWorker =
  /**
   * `assetBase`: URL of the map asset directory, for scenarios built from map assets. `loads`: a saved world is loaded
   * over this one next (ROADMAP R510): the page is shown nothing of this one before the `load`, or a `begin`.
   */
  | { type: 'init'; reqId: number; init: SimInit; assetBase?: string; loads?: boolean }
  /** No saved world comes after all: the new one is the game. */
  | { type: 'begin' }
  | { type: 'step'; reqId: number; n: number }
  /**
   * A command for the next tick boundary. `now` (God Mode UI, PLAN 1.32b) applies it at once,
   * between ticks, as `Sim.applyNow` does in Node; a plain `cmd` stays pending until the next step.
   */
  | { type: 'cmd'; cmd: Command; now?: boolean; act?: number }
  /**
   * One click's commands (ROADMAP R29a; critic run 40, R40-B2): taken in order and, with `now`, applied
   * together at once, so the sim judges the click's orders as one hour's (`noteLeaving`,
   * `tellLandingsLeft`), not one division at a time.
   */
  | { type: 'cmds'; cmds: Command[]; now?: boolean; act?: number }
  /**
   * The world as it was before the last God Mode act (ROADMAP R81b, ADR-1034): a God Mode command carries its act's
   * `act` (one click, or one dragged stroke of the brush), and the worker saves the world before the first command of
   * each new act; any other command drops the save. `undo` loads it, as a `load` does.
   */
  | { type: 'undo'; reqId: number }
  /** A landing's cancel from its row (ROADMAP R48a): those aboard sail back to its port, those ashore stop where they stand. */
  | { type: 'cancelLanding'; id: number }
  | { type: 'hash'; reqId: number }
  /** PLAN 1.32: a JSON summary of the world (`Inspection`) for tests and the critic. */
  | { type: 'inspect'; reqId: number; full?: boolean }
  /** PLAN 1.34a: the history log as JSON `HistoryRow[]` in the reply bytes. */
  | { type: 'history'; reqId: number }
  /** The borders' time-lapse (ROADMAP R143b): `packTimeLapse` bytes. */
  | { type: 'timeLapse'; reqId: number }
  /**
   * PLAN 2.14b: one formation as JSON `FormationDetail` in the reply bytes (`null` when it is gone).
   * With `generation` (that of an earlier reply): that formation and no other, so `null` too
   * when another has taken its id since (PLAN 2.16Ri).
   */
  | { type: 'formation'; reqId: number; id: number; generation?: number }
  /** ROADMAP R17c: whether an order of formation `id` to (`x`, `y`) goes over the sea, as JSON `boolean` in the reply bytes. */
  | { type: 'overSea'; reqId: number; ids: number[]; x: number; y: number }
  /** PLAN 7.4f34: nation `nation`'s month in parts as JSON `EconomyBreakdown` in the reply bytes (`null` with no economy). */
  | { type: 'economy'; reqId: number; nation: number }
  /** PLAN 2.14e: the largest battle of war `war` as JSON `WarBattle` in the reply bytes (`null` when it has none). */
  | { type: 'warBattle'; reqId: number; war: number }
  /** The land battle formation `formation` is in, as data for the battle diorama (ADR-1280): a `GameBattle`, or null. The player's side first. */
  | { type: 'gameBattle'; reqId: number; formation: number }
  | { type: 'gameBattleLeft'; reqId: number; formation: number }
  /** The sea battle fleet `fleet` is in, as data for the battle diorama's sea (ADR-1294): a `GameSeaBattle`, or null. The player's side first. */
  | { type: 'gameSeaBattle'; reqId: number; fleet: number }
  | { type: 'warPlace'; reqId: number; war: number; nation: number }
  /** PLAN 1.34b: the statistics series as raw f32 bytes (SERIES_STRIDE records: `chartRows`, PLAN 5.11c). */
  | { type: 'stats'; reqId: number }
  | { type: 'save'; reqId: number }
  /** PLAN 1.38: the world as a scenario (run history dropped): state bytes + their hash. */
  | { type: 'exportScenario'; reqId: number }
  /**
   * `after` (R68b): the historical track's second seed set on the loaded world (a start from a year). `hash` false: who
   * asks has no use for the state's hash, and the reply is without it (NaN; a game continued, R511).
   */
  | { type: 'load'; reqId: number; bytes: Uint8Array; upgrade?: boolean; after?: number; hash?: false }
  | { type: 'speed'; speed: Speed }
  | { type: 'pause'; paused: boolean }
  /** Whether the worker pauses itself at the tick of a nuclear strike (PLAN 7.109a: the host's pause came a second late, ~155 game hours at Max). */
  | { type: 'nukePause'; on: boolean }
  /** Whether the running game pauses on the tick a fleet of the player's comes into a sea battle (ADR-1295). */
  | { type: 'seaPause'; on: boolean }
  | { type: 'subscribe'; sub: Subscription }
  | { type: 'ack'; seq: number; buffers: ArrayBuffer[] }
  /** Builds the admin-1 province raster at w×h from the map assets under `assetBase`. */
  | { type: 'buildProvinces'; reqId: number; assetBase: string; w: number; h: number; withIds: boolean }
  /** Loads the w×h terrain raster from `assetBase` and applies the map's crossings (PLAN 1.2). */
  | { type: 'buildTerrain'; reqId: number; assetBase: string; w: number; h: number }
  /** Builds the 1938 political map (provinces + terrain + ownership) at w×h (PLAN 1.3). */
  | { type: 'buildPolitical'; reqId: number; assetBase: string; w: number; h: number };

/** Result of `buildProvinces` (PLAN 0.19). */
export interface ProvinceBuildResult {
  w: number;
  h: number;
  provinces: number;
  present: number;
  forced: number;
  missing: number;
  landCells: number;
  /** xxHash32 of the id raster (determinism check against Node). */
  hash: number;
  ms: { fetch: number; decode: number; raster: number; total: number };
  /** Province id per cell, when requested. */
  ids?: Uint16Array;
}

export interface SimStatus {
  tick: number;
  hash: number;
  /** A load with `upgrade` (a scenario file, ROADMAP R53i): the hash of the bytes as given, and the sections added. */
  upgraded?: { fileHash: number; added: string[] };
  /** A load with `after` (a start from a year, R68b): the world's hash as loaded, before the second seed was set. */
  built?: number;
  /** An Undo (R84i): the God Mode act undone, as the page numbered it. */
  act?: number;
}

/** Per-nation record in `Snapshot.nations` (stride NATION_STRIDE). */
/**
 * `alliance` = the nation's alliance leader id (0 = none; PLAN 1.17 alliance map mode);
 * `overlord` = its overlord id (0 = independent; PLAN 1.18 puppet map mode);
 * `income` = last month's gross income (PLAN 1.30 income map mode);
 * `living` = 1, or 0 for a destroyed nation: its row stays (its colour is still on the charts),
 * its capital is where it last was and is no capital any more (PLAN 2.7g);
 * `founded` = 1 for a nation founded in the game, which no scenario gives a flag (PLAN 2.15c);
 * `hat` = what its foot wears where that is not what the units' types have (`hatNumber`, ROADMAP R557);
 * `lies` = 1 for one whose foot fires lying down: it has breech-loaders (ROADMAP R559).
 */
export const NationField = { id: 0, color: 1, cells: 2, capitalX: 3, capitalY: 4, alliance: 5, overlord: 6, income: 7, living: 8, founded: 9, hat: 10, lies: 11 } as const;
export const NATION_STRIDE = 12;

export interface SnapshotTiles {
  /** Tile side in cells. */
  size: number;
  tilesX: number;
  tilesY: number;
  count: number;
  /** Tile indices (ty·tilesX + tx). */
  ids: Uint32Array;
  /** count·size² cells per layer, row-major within each tile; cells past the map edge are 0. */
  owner: Uint16Array;
  controller: Uint16Array;
}

/** Numbers a formation in `SnapshotFormations.block`: x, y, and x, y a tick before. */
export const BLOCK_STRIDE = 4;
/** `SnapshotFormations.health` of a formation that is no hero's. */
export const NO_HEALTH = 255;

export interface SnapshotFormations {
  count: number;
  id: Uint32Array;
  /**
   * How often each id has been given out (`Table.generation`): a formation made with a dead one's
   * id has another (PLAN 7.4f23). Not state: an observer's means to tell the two apart.
   */
  generation: Uint32Array;
  nation: Uint16Array;
  /** Its place in the rules: where its T1 marker stands, and what the T0 counters count by. */
  x: Float64Array;
  y: Float64Array;
  /** Position one tick before `Snapshot.tick` (for interpolation). */
  prevX: Float64Array;
  prevY: Float64Array;
  /**
   * Where its block stands (PLAN 3.11a, ADR-198), `BLOCK_STRIDE` numbers a formation: x, y,
   * and x, y a tick before. Its place in the rules, or, for one in contact, where it is
   * deployed against the enemy (`deployOf`, up to `DEPLOY_REACH` from that place). The middle
   * of its elements: where the close tiers, the click and the camera have the formation.
   * (One array and not four: a snapshot's buffers are pooled one by one.)
   */
  block: Float64Array;
  /** What the block faces: the enemy, for one in contact. */
  facing: Float32Array;
  strength: Uint32Array;
  /** Template index (symbol and full strength via `mapLayers.templates`; PLAN 2.1). */
  template: Uint16Array;
  /** Bit 0: moving; bit 1: engaged (PLAN 2.1 markers). */
  flags: Uint8Array;
  /** Order target cell while moving (row-major index), else 0. */
  target: Uint32Array;
  /** The formation it is in contact with, its nearest enemy in contact (`contactsOf`, PLAN 7.34d), else 0. */
  enemy: Uint32Array;
  /** A hero's health in percent (`heroHealth`, ROADMAP R11: its men stay whole); NO_HEALTH for any other. */
  health: Uint8Array;
  /**
   * The way left of a fleet under way (PLAN 4.7d, `wayLine`): the points its order line turns
   * at, `x, y` in cells by twos, formation i's from `wayStart[i]` to `wayStart[i + 1]` (in
   * numbers; none for one at rest). Of a march on land, its place and where it will stand (the
   * target cell's `cellPoint`, PLAN 7.4g3). `wayStart` has count + 1 entries.
   */
  wayStart: Uint32Array;
  way: Float32Array;
  /**
   * Where a march on an advance presses on the front (ROADMAP R241, ADR-1165; `FormationFlag.advancing`): the point
   * of the first cell of its route that an enemy holds and it may take, `x, y` in cells by twos, a formation a pair
   * (the x next to the formation's own on a map that wraps); NaN for every other formation. Its arrow ends there.
   */
  front: Float32Array;
}

/**
 * Elements of the formations inside the subscribed bbox (PLAN 2.3), only when the subscription
 * `wantsElements` at tier ≥ 1 (PLAN 7.21c1: a T1 marker shows its elements; ≥ 1.5 before).
 * Positions are slot poses (`sim/core/pose`), the same the sim uses, so every tier agrees.
 */
export interface SnapshotElements {
  count: number;
  id: Uint32Array;
  formation: Uint32Array;
  nation: Uint16Array;
  /** Atlas frame of the element's unit class (shared/unitLooks Frame). */
  frame: Uint8Array;
  strength: Uint16Array;
  /** The element's units when whole (the unit type's element size): T3 draws a battalion by its share of it (PLAN 2.10b, ADR-80). */
  size: Uint16Array;
  x: Float64Array;
  y: Float64Array;
  prevX: Float64Array;
  prevY: Float64Array;
  facing: Float32Array;
  /** FormationFlag bits of the element's formation. */
  flags: Uint8Array;
  /**
   * 1 where the element was fired at since the snapshot before, by anything and from anywhere
   * (PLAN 3.6e5); all 0 below tier 1.5, where no fire is kept (PLAN 7.21c1). The fires of a
   * snapshot are those with an end in the box; an element is sent with its formation, in the box
   * or not.
   */
  hit: Uint8Array;
  /** True when the cap cut the list short. */
  truncated: boolean;
}

/** Most elements one snapshot carries (SPEC §6: ≤ 40k). */
export const MAX_SNAPSHOT_ELEMENTS = 40_000;

/** Tier from metres per CSS pixel (SPEC §8 table; 1.5 is the T1→T2 hand-over band). */
export function tierOf(mPerPx: number): Tier {
  return mPerPx > 2000 ? 0 : mPerPx > 450 ? 1 : mPerPx > 300 ? 1.5 : mPerPx > 30 ? 2 : 3;
}

/** Formation flags in `SnapshotFormations.flags`. */
/** Bit 2 (PLAN 7.4g2): on the retreat (`retreat` hours left), drawn on its T1 marker. */
/**
 * `advancing` (ROADMAP R235, ADR-1162): its march is an advance, onto land its nation may take from an enemy today
 * (`shared/advances`, asked of the world by the worker, of the march's route since ROADMAP R241: a front the
 * historical track holds is none; where it presses is `SnapshotFormations.front`). Of the snapshot's formations
 * alone; an element's flags have the other three.
 */
export const FormationFlag = { moving: 1, engaged: 2, retreating: 4, advancing: 8 } as const;

/**
 * Whether a formation with these flags is on the march: it has a march (`moving`) and is not
 * held in contact (`engaged`). The sim moves it then and only then (`movementSystem`: "in
 * contact: holds and fights"), so that is when its sprites walk (PLAN 2.11e).
 */
export function marching(flags: number): boolean {
  return (flags & FormationFlag.moving) !== 0 && (flags & FormationFlag.engaged) === 0;
}

export interface SnapshotEvents {
  count: number;
  /** count·EVENT_STRIDE records [seq, tick, kind, a, b, x, y] (shared/events). */
  data: Float64Array;
  /** Events dropped from the queue because it hit its hard cap (should stay 0). */
  dropped: number;
}

/**
 * Fire events since the last snapshot with an end inside the subscribed bbox (PLAN 2.4): only
 * for a subscription with `wantsElements` at tier ≥ 1.5, where the elements are drawn (they are
 * sent from tier 1: PLAN 7.21c1).
 */
export interface SnapshotFires {
  count: number;
  /** count·FIRE_STRIDE records (shared/events `FireField`; the weapon slot holds a `Weapon` of shared/unitLooks). */
  data: Float64Array;
  /** Fires dropped because the queue hit its cap: a snapshot that spans many ticks (should stay 0 at ×5). */
  dropped: number;
}

export interface Snapshot {
  seq: number;
  tick: number;
  speed: Speed;
  paused: boolean;
  /** Expected wall-clock ms per tick at the current speed (0 when paused). */
  tickMs: number;
  tiles: SnapshotTiles;
  nations: { count: number; data: Float64Array };
  /** Pairs of nations at war, flattened [a0, b0, a1, b1, …] (map modes, PLAN 1.30). */
  wars: Uint16Array;
  formations: SnapshotFormations;
  /** The commanders on the map (ROADMAP R553b), a world's that has them: all in service but the prisoners. */
  commanders?: SnapshotCommander[];
  elements: SnapshotElements;
  /** Active Major Battles as flat [x, y, …] (battle markers, PLAN 2.1). */
  majors: Float32Array;
  /** The cells being taken (ROADMAP R105, `takingCells`): `cell · 256 + progress`, progress 1 to 255 of the hold. */
  taking: Uint32Array;
  /**
   * Land formations on a voyage (ROADMAP R17c), VOYAGE_STRIDE each: [id, state, fromX, fromY, waterX,
   * waterY, landX, landY]: `VoyageState`; where the sea leg starts (its port's water while it goes to
   * the port or waits there, its transports at sea), the landing's water and the land cell it lands
   * on, cell centres. A player's sea-bound formations with a convoy, and every one aboard bound for
   * a landing (not one thrown back).
   */
  voyages: Float32Array;
  /**
   * The sea battles going on (PLAN 4.10b), SEA_STRIDE each: [x, y, r, a, b, cx, cy, sx, sy, px,
   * py, pw, ph]: its place, the cells from it to its furthest fleet, and its two sides' leaders; the
   * middle of the box of its fleets and the box's cells across, east-west and north-south (PLAN
   * 4.12a: a battle at a carrier's reach has its sides hundreds of km apart, its place by one of
   * them); the middle of its nearest two fleets at war with each other and the cells between them,
   * east-west and north-south (PLAN 7.10b: the pair that fights; the box of seed 9043's first
   * battle was 24 cells across), two within reach of a ship's weapon of either, its middle on the
   * water (PLAN 7.19b); pw −1 where no two are (a carrier's wings alone reach). Then [tx, ty,
   * by] (PLAN 7.35a): where no two are, the fleet its carriers' wings strike (`strikeTarget`) and
   * the striker's nation; by 0 for none. Then [nx, ny, nw, nh] (PLAN 7.41a): the middle of its
   * nearest two fleets at war with each other whatever their distance and the cells between
   * them; nw −1 for none. A battle with neither a pair nor a strike has the row of its fleets
   * closing, which frames these two. Then [kx, ky, kw, kh] (PLAN 7.84a): where a strike is, the
   * middle of the carrier's fleet and the fleet it strikes and the cells between them, the frame
   * of its row; kw −1 for none.
   */
  seas: Float32Array;
  /**
   * The sieges that go on (ROADMAP R528), SIEGE_STRIDE each: [fortress, x, y, of, by, spent, days, left, men, inside]: its number and place, whose it is and who leads the
   * siege, the share of the siege's time that is gone (0 to 1), the days it has gone on and those until it falls at this pace (-1: too few are before it; -2: ships feed
   * it, and no more are before it than in it; -3: more are, but it stands in the sea and ships feed it), the men before it and in it.
   */
  sieges: Float32Array;
  /**
   * The player's landings held at sea (ROADMAP R53e; critic run 54's objection to ADR-873: the fight 14–19 cells off,
   * nothing drawn between), HOLD_STRIDE each: [gx, gy, fx, fy, foe, landing]: the held group's place, the foe fleet's
   * that holds it (`heldByFleet`, the one its row names), the foe's nation, the landing's id.
   */
  holds: Float32Array;
  /**
   * The breakthrough corridors in force (ROADMAP R53e; critic run 54's objection to ADR-864: nothing on the map of the
   * 10 days that are the tool's whole effect), God's and a major battle's winner's (SPEC §5.4), CORRIDOR_STRIDE each:
   * [x, y, dx, dy, len, half, nation, days]: its start (cells), its way (unit), its length and half width (cells,
   * `atSize`), its nation, its days left.
   */
  corridors: Float32Array;
  /**
   * A carrier's strikes out of a sea battle (PLAN 7.154a), RAID_STRIDE each (`worker/carrierRaids`): [kx, ky, tx,
   * ty, by, on, ashore, fleet, mx, my, mw, mh]: the carrier's fleet's place, its target's, the carrier's nation, the
   * target's, 1 when the target is on land, the fleet's id; the middle of the fleet and the target and the cells
   * between them, east-west and north-south (its row's frame).
   */
  raids: Float32Array;
  /**
   * The sorties in the air (PLAN 5.7a), SORTIE_STRIDE each: [bx, by, tx, ty, launch, kmh, km,
   * over, nation, aircraft, role, wing]: a sortie as `shared/sorties` has it, its launch as hours from
   * the snapshot's tick (so that a float holds it to the second), its wing's nation and aircraft,
   * its role (`SortieRole`), and its wing's id (ROADMAP R81g: a followed wing is marked on its own planes). Where it is at a frame is `sortieAt`'s, at −1 + the frame's
   * share of the tick: the hour the snapshot ends.
   */
  sorties: Float32Array;
  events: SnapshotEvents;
  fires: SnapshotFires;
  /** Every pooled buffer backing the arrays above, transferred to main and returned on ack. */
  buffers: ArrayBuffer[];
}

/** Result of `buildTerrain` (PLAN 1.2). */
export interface TerrainBuildResult {
  w: number;
  h: number;
  /** Cells per class, indexed by Terrain (src/shared/terrain.ts). */
  counts: number[];
  crossings: { id: string; cells: number; linked: boolean }[];
  /** xxHash32 of the class raster. */
  hash: number;
  ms: { fetch: number; decode: number; total: number };
  /** Class per cell (u8). */
  terrain: Uint8Array;
}

/** A placed city (PLAN 1.5): true position in cells, owning nation, capital role (0 = none). */
export interface CityInfo {
  name: string;
  x: number;
  y: number;
  size: number;
  owner: number;
  capitalOf: number;
}

/** A starting formation marker (PLAN 1.7): position in cells, nation id, template id. */
export interface FormationInfo {
  x: number;
  y: number;
  nation: number;
  template: string;
}

/** Result of `buildPolitical` (PLAN 1.3). */
export interface PoliticalBuildResult {
  w: number;
  h: number;
  /** Owned cells per nation id (index 0 = unowned/water). */
  cells: number[];
  /** xxHash32 of owner and controller rasters. */
  ownerHash: number;
  controllerHash: number;
  ms: { total: number };
  owner: Uint16Array;
  controller: Uint16Array;
  cities: CityInfo[];
  formations: FormationInfo[];
}

import type { LandCoverage } from './landCoverage';

export type FromWorker =
  /**
   * `status.hash` is NaN for read-only queries (inspect, history, stats: not computed).
   * `scenarioHash`: the state hash of exported scenario bytes (PLAN 1.38).
   */
  | { type: 'reply'; reqId: number; status: SimStatus; bytes?: Uint8Array; scenarioHash?: number }
  | { type: 'error'; reqId: number; message: string; stack: string }
  | { type: 'snapshot'; snap: Snapshot }
  /**
   * A command was not carried out; `reason` is a `Refusal` (shared/commands; PLAN 2.17a). `base`,
   * for an editor's wing with no airbase near (PLAN 7.24b): the nearest of its nation's with room
   * for it and its km from the click, null where it holds none.
   */
  | { type: 'refused'; reason: number; base?: RefusedBase | null | undefined }
  /**
   * What became of a player's order of a formation (PLAN 4.9c), at once: `refused` (`reason`, a
   * `RejectReason`), a landing thrown back (`repulsed`), or troops ashore away from the order's
   * target (`landedAway`: their transports broke off). (`x`, `y`): the formation's place then.
   */
  | { type: 'orderNews'; news: OrderNews }
  | { type: 'landings'; rows: LandingRow[] }
  | { type: 'provinces'; reqId: number; result: ProvinceBuildResult }
  | { type: 'terrain'; reqId: number; result: TerrainBuildResult }
  | { type: 'political'; reqId: number; result: PoliticalBuildResult }
  /**
   * Static map layers for the renderer (PLAN 1.28b), sent once after a real-geography init:
   * land coverage for the fine coastline, the terrain layer and terrain colours (0xRRGGBB).
   */
  | {
      type: 'mapLayers';
      land: LandCoverage;
      terrain: { w: number; h: number; data: Uint8Array };
      terrainColors: number[];
      /** City dots and names (positions in cells; size 1..5; capital at send time). */
      cities: { id: number; name: string; x: number; y: number; size: number; capital: boolean }[];
      /** The scenario's fortresses (ROADMAP R528); none in a world without. */
      forts?: FortInfo[];
      /** Admin-1 province per cell (revolts map mode, PLAN 1.30b). */
      province: Uint16Array;
      /** Buildable land templates (index = command template id; PLAN 1.33b). */
      templates: TemplateInfo[];
      /** The scenario's techs (index = the tech's bit in `NationStat.techs`; PLAN 3.1e). */
      techs: TechInfo[];
    }
  /**
   * The land's height for the hillshade (PLAN 2.8a): metres, one value a cell of the map (`w` ×
   * `h` = the map's size), row-major. Sent once after `mapLayers`, so that the map does not wait
   * for it; a map without an elevation asset of its size sends none.
   */
  | { type: 'elevation'; w: number; h: number; data: Int16Array }
  /**
   * The fine land mask the world was built with (PLAN 2.9a): a copy for the page, which draws the
   * coast of T2 and T3 from it. Sent once after `mapLayers`; a world without one sends none. `shore`: the coast's finer
   * bits (ROADMAP R515), absent where their file did not come.
   */
  | { type: 'landMask'; mask: LandMask; shore?: FineShore }
  /** Custom pixel flags (PLAN 1.37b): [nation, runs][] (runs as in `setFlag`), after init and on change. */
  | { type: 'flags'; custom: [number, number[]][]; identities: [number, string][] }
  /** City dots and names again after editor city edits (PLAN 1.36). */
  | { type: 'cityLayer'; cities: { id: number; name: string; x: number; y: number; size: number; capital: boolean }[]; forts?: FortInfo[] }
  /** The terrain layer again after editor terrain edits (PLAN 1.35). */
  | { type: 'terrainLayer'; data: Uint8Array; landChanged: boolean }
  /** Unrest per province id, 0..100 (index 0 unused; PLAN 1.30b), sent when it changes. */
  | { type: 'provinceStats'; unrest: Uint8Array }
  /** Fallout for its map mode (PLAN 6.3c): its cells, by ascending index, and each one's level × 255; sent when it changed. */
  | { type: 'fallout'; cells: Uint32Array; levels: Uint8Array }
  /** The bursts the sim remembers (PLAN 7.11b), [x, y, days since, class (PLAN 7.20: 1 fission, 2 thermonuclear)] each: a struck city's ruin. */
  | { type: 'ruins'; bursts: Float32Array }
  /** God Mode's pancake as it stands this hour (ROADMAP R423): [x, y, phase, hours into it, the phase's hours, the cells its flop reaches east-west and north-south at its row (ROADMAP R432), 1 when it crushed men or people since it was last told (ROADMAP R437)]; null: gone, or none. */
  | { type: 'pancake'; p: Float32Array | null }
  /** Sea control for its map mode (PLAN 4.7a): the holder of each zone (index 0 unused), and the zone of each cell when the zones are new to the client; sent when either changes. */
  | { type: 'airControl'; holder: Uint16Array; zones?: Uint16Array }
  | { type: 'seaControl'; holder: Uint16Array; zones?: Uint16Array; /** With `zones`: each zone's sea's name ('' for none), index 0 unused (PLAN 4.10c). */ names?: string[] }
  /** Nation label curves (PLAN 1.29; LABEL_STRIDE records) and per-label names (i18n key, or '=' + literal). */
  | { type: 'labels'; data: Float64Array; names: string[] }
  /** Per-nation panel data and active wars (PLAN 1.31), at most once a second while ticks advance; the ticker's rows (PLAN 3.12c), the kinds of every major event since the message before (`news`, PLAN 3.12Rh2: the ticker's rows are the last five), and the number of the worker's world, which a new game or a load changes (PLAN 3.12d). */
  | { type: 'nationStats'; tick: number; nations: NationStat[]; wars: WarStat[]; dead: { id: number; name: string; color: number }[]; lives: NationLife[]; aiEnabled: boolean; nukesEnabled: boolean; rules: WorldRules; player: number; /** The messages of commands the worker had heard when it was built (`SimClient.sent`): a page that took a nation after it knows it for an older one (R486). */ heard: number; playerAi: number; edits: { undo: number; redo: number }; godUndo?: number; ticker: TickerRow[]; news: number[]; strikes: TickerRow[]; director: TickerRow[]; alerts?: TickerRow[]; /** The played nation's end, while it has ended: its row of the log (R336b, ADR-1232); null where the log has none. */ playerEnd?: TickerRow | null; fronts?: PlayerFront[]; world: number; wings: PlayerWing[]; trackNext?: TrackNext; peace?: PeaceWhy; /** A fleet of the player's came into a sea battle this tick and the game paused on it (ADR-1295): while the world is at that tick. */ meet?: SeaMeet };

/**
 * Why a realm of a world of few nations at peace declares no war (R216, ADR-1145; `peaceWhy`), by the strategic AI's
 * own terms, its restlessness at the cap: its AI off, pacifist, broke; every rival bound to it (`allied`, or `bound` by
 * a truce or an overlord); none it outmatches enough (`equal`); the one it would fight too dear across the sea (`far`);
 * the one it chose refused for want of a lift (`noLift`) or the pile of realms against it (`outnumbered`).
 */
export type PeaceReason = 'aiOff' | 'pacifist' | 'broke' | 'allied' | 'bound' | 'equal' | 'far' | 'noLift' | 'outnumbered';
/** The reasons in the order a tie of the headline is broken (R216), and `PeaceHeld`'s code (R222: its index). */
export const PEACE_ORDER: readonly PeaceReason[] = ['noLift', 'outnumbered', 'far', 'equal', 'allied', 'bound', 'pacifist', 'broke', 'aiOff'];
/** The reason most realms share, ties by PEACE_ORDER, and how many share it; null for no reason given (R216, R222). */
export function peaceHeadline(p: { why: boolean; rows: readonly { reason: PeaceReason }[] } | null): { reason: PeaceReason; count: number } | null {
  if (!p?.why || p.rows.length === 0) return null;
  const count = new Map<PeaceReason, number>();
  for (const r of p.rows) count.set(r.reason, (count.get(r.reason) ?? 0) + 1);
  const [reason, n] = [...count].sort((a, b) => b[1] - a[1] || PEACE_ORDER.indexOf(a[0]) - PEACE_ORDER.indexOf(b[0]))[0]!;
  return { reason, count: n };
}
/**
 * A world of few nations at peace (R216): `why` true when no realm would declare even at its most restless, each realm's
 * reason in `rows` (`t`: the rival it names, 0 for none); false when one may yet (its choice made, or a war prepared):
 * at peace for now, no reason given.
 */
/** A fleet of the player's newly in a sea battle (ADR-1295): the fleet, the tick, where, and the enemy's name (a key, or '=' and a literal). */
export interface SeaMeet {
  fleet: number;
  tick: number;
  x: number;
  y: number;
  enemy: string;
  /** Whether it can be fought by hand: the battle diorama has the ships of 1938's units alone (R522). */
  byHand: boolean;
}

export interface PeaceWhy {
  why: boolean;
  rows: { n: number; reason: PeaceReason; t: number }[];
}

/** While the historical track runs (ROADMAP R62j1): its next event that has a name, and its hour. */
export interface TrackNext {
  note: string;
  tick: number;
  /**
   * The named events after it, up to `TRACK_AHEAD` (R65a): the stats come once a second, so at the fastest speed the
   * line moves on to the next of these at its hour instead of going blank until the next stats.
   */
  ahead: { note: string; tick: number }[];
}

/** How many named events after the next one the stats carry (R65a; 16 from R70c: April 1941 has more than 9 in a second at Max). */
export const TRACK_AHEAD = 16;

/** A buildable land template for the production UI (PLAN 1.33b). */
export interface TemplateInfo {
  nameKey: string;
  gold: number;
  manpower: number;
  days: number;
  men: number;
  /** Marker symbol class from the template's elements (PLAN 2.1); a fleet's is `fleet` (PLAN 4.2b). */
  symbol: UnitSymbol;
  /** What its first elements, the ones it is named for, are drawn as, where their type has a look of its own (ROADMAP R524). */
  look?: UnitTypeLook;
  /** Of the land (0), a fleet (1) or an air wing (2): `Domain` of the sim. */
  domain: number;
  /** An air wing's aircraft (PLAN 5.8v4; 0 for the land's and the sea's): the room it takes at an airfield. */
  aircraft: number;
  /** The techs a nation must know to raise it, as bits (PLAN 3.1a; `NationStat.techs`). */
  techs: readonly [number, number];
  /**
   * Its elements by the atlas frame of their unit's class (`frameOf`), in its order (what a T1
   * marker's pips were laid out by, PLAN 7.21c2 to ROADMAP R95).
   */
  parts: readonly { frame: number; count: number }[];
  /** A hero's (PLAN 7.184): drawn as any, never in a list to build or place. */
  hero?: boolean;
  /** What a rising alone puts in the field (ROADMAP R524): never in the list to build. */
  rising?: boolean;
}

/** A tech for the nation panel (PLAN 3.1e): its name and what its research costs. */
export interface TechInfo {
  nameKey: string;
  gold: number;
  days: number;
  /** A nation's new arms (ROADMAP R559): of its foot, its guns or its fleet, and what each man's fire in a battle is more by them. */
  arm?: 'foot' | 'guns' | 'ships';
  adds?: number;
  /** It is the railways, that carry an army (ROADMAP R559). */
  rail?: true;
}

export type UnitSymbol = 'infantry' | 'armour' | 'motorised' | 'cavalry' | 'mountain' | 'garrison' | 'fleet';

/**
 * One nation's month in parts (PLAN 7.4f34, the critic's N14: the economy tab was six numbers),
 * gold a month: the steps of `monthlyAccounts` for that nation, taken in the same order, so that
 * `gross` and `expenses` are its to the bit (`economyBreakdown.test.ts`). Each loss is the gold
 * its step takes from what the steps before left. No side effects; not state.
 */
export interface EconomyBreakdown {
  /** From the land it owns and holds, and from land it occupies (at OCCUPIED_SHARE). */
  ownLand: number;
  occupiedLand: number;
  /** Taken by a blockade of its ports, by raids on its convoys, by bombs, by fallout. */
  blockade: number;
  convoys: number;
  bombs: number;
  fallout: number;
  /** × its income multiplier, bonus and buffs: what that adds (or takes). */
  bonuses: number;
  gross: number;
  /** Upkeep of its formations by domain, its administration (capped), its warheads. */
  army: number;
  navy: number;
  air: number;
  admin: number;
  warheads: number;
  expenses: number;
}

/**
 * A nation's life, living or dead (PLAN 7.4f28, `worker/lives.ts`): the ranking's lists of a life,
 * which name the dead too, as AoC's do.
 */
export interface NationLife {
  id: number;
  living: boolean;
  /** Years alive, every life summed. */
  age: number;
  /** Wars it declared or had declared on it. */
  wars: number;
  /** Nations that rose on its land. */
  revolts: number;
}

/** A land front of the nation played (ROADMAP R282): the enemy, its cells, both armies' men about it, the order to it (`FrontStance`) and its place. */
export interface PlayerFront {
  enemy: number;
  cells: number;
  mine: number;
  theirs: number;
  stance: FrontStance;
  x: number;
  y: number;
}

/** One living nation for the UI panels (PLAN 1.31). Names are i18n keys or '=' + literal. */
/** An air wing of the nation the player controls (PLAN 5.8v1): what its Actions tab lists and orders. */
export interface PlayerWing {
  id: number;
  /** Its template's index. */
  template: number;
  /** Of transports (it flies supply, PLAN 5.8u1). */
  transport: boolean;
  /** Based on a carrier (its fleet's), not an airbase. */
  carrier: boolean;
  /**
   * Its base (PLAN 7.170; critic runs 20–21: 28 rows alike, no base named): the airbase's name, or
   * '' on a carrier, whose fleet is `fleet` (its id, with `fleetTemplate`, names it); 0 at an airbase.
   */
  base: string;
  fleet: number;
  fleetTemplate: number;
  /** Its mission, none for null. */
  mission: 'patrol' | 'strike' | 'supply' | null;
  /** In the air on a sortie now. */
  flying: boolean;
  /**
   * At sea on its way to a new base (the sea ferry, PLAN 7.142, ADR-723): the whole days, rounded
   * up, until it is there; 0 when it is not at sea.
   */
  ferryDays: number;
  /**
   * Where it is now, world cells (ADR-766: what the camera follows): in the air, its flight's place
   * at the stats' tick; else its base's, or its carrier's.
   */
  x: number;
  y: number;
}

/** The airbase a refused wing of the editor could go to (PLAN 7.24b): its name and km from the click. */
export interface RefusedBase {
  name: string;
  km: number;
}

/** The union of a nation's people: of the one that leads it, or of one of its states. */
export interface UnionStat {
  /** Its id in the scenario's file ("italy"), and the nation that leads it. */
  key: string;
  lead: number;
  /** Who keeps this state from the lead; of the lead, whoever keeps any of them. */
  keepers: number[];
  /** Those that will join the lead of themselves, one month or another, and those that it has to beat, for they are too large to: of the lead, all of them; of a state, itself. */
  comes?: number[];
  beat?: number[];
  /** Of the lead: its share of its people's land; the share at which it bears the name `as` (a name's key), while it has not. */
  share?: number;
  goal?: number;
  as?: string;
  /** The nation that stands by the lead, against whom, and to which day. */
  friend?: { nation: number; against: number; until: string };
}

export interface NationStat {
  id: number;
  name: string;
  color: number;
  cells: number;
  /** Owned land in km² and as a share of all owned land (ADR-52: area, not cells). */
  area: number;
  landShare: number;
  /** Land held in km², by the cells' controller (ROADMAP R78e): the Ranking's Land list; at war it differs from `area`. */
  held: number;
  gold: number;
  income: number;
  expenses: number;
  incomeBonus: number;
  /** Its traits, a mask of `src/shared/traits.ts` (ROADMAP R16). */
  traits: number;
  bankrupt: boolean;
  manpower: number;
  /** Men in its formations, and their count. */
  men: number;
  formations: number;
  /** Its air force (PLAN 5.11b): its wings' aircraft and how many wings; the aircraft it has lost, in the air and to flak; the men, guns and vehicles strikes took of it. */
  aircraft: number;
  wings: number;
  airLost: number;
  bombed: number;
  /** The nuclear age on its land (PLAN 7.12): the dead of bursts all told, and the cells under fallout. */
  nukeDead: number;
  fallout: number;
  efficiency: number;
  /** Whether its combat efficiency is held where God Mode set it (PLAN 7.4f17). */
  ceLocked: boolean;
  /** Its alliance; `members` its nations, the leader first, then in joining order (ADR-768: the overview's allies). */
  alliance: { id: number; name: string; leader: number; founder: number; unity: number; loyalty: number; members: number[] } | null;
  overlord: number;
  autonomy: number;
  loyalty: number;
  integration: number;
  /** It has more men under arms and more income than its overlord (ROADMAP R513): why its autonomy grows as it does and its loyalty falls; absent where not. */
  outgrown?: true;
  puppets: number[];
  enemies: number[];
  /** What it pays a month by its peaces, and what is paid to it, in gold at the payers' last incomes (ROADMAP R526); absent for neither. */
  dues?: { pays: number; gets: number };
  /** What there is to say of the states of its people that unite (ROADMAP R529); absent where there are none. */
  union?: UnionStat;
  /** The power that a war of the player's nation on it would be with, for it guards it (`defenderOf`, ROADMAP R529); absent for none. */
  guard?: number;
  /** Its truces in force (PLAN 7.175b): with whom, and the days left (rounded up). */
  truces: { with: number; days: number }[];
  /** The nations it guarantees, and those that guarantee it (PLAN 7.190: the panel's pledges). */
  guarantees: number[];
  guarantors: number[];
  aiOff: boolean;
  /** Whether God Mode has left it allowed nuclear weapons (PLAN 6.1a; the world's toggle apart). */
  nukesAllowed: boolean;
  /** Its warheads (PLAN 6.1b). */
  warheads: number;
  /**
   * Whether it can deliver them (PLAN 7.18b, `canDeliver`): nuclear weapons allowed it, a warhead,
   * and a strategic bomber group at an airbase or ballistic missiles.
   */
  canDeliver: boolean;
  /**
   * Its means of delivery (PLAN 7.37b2, `deliveryMeans`), for a nation that holds a warhead (else
   * null): its strategic bomber groups with a base, the name of the airbase of the one it keeps for
   * its warheads (null for none), and whether it knows ballistic missiles.
   */
  means: { bombers: number; base: string | null; missiles: boolean } | null;
  /**
   * Why it does not strike (PLAN 7.37f, the user's of 2026-10-20: restraint is believable, and the
   * game says why), for a holder of warheads at war (else null): `restraintOf`'s reason in its war
   * whose best place weighs most (the first in the list when none has a place), the enemy that
   * deters it (`by`, 0 for none) and that war's id.
   */
  restraint: { reason: RestraintWhy; by: number; war: number } | null;
  /** AI aggression 0..100 and income multiplier from traits (PLAN 1.39b1 options). */
  aggression: number;
  incomeMult: number;
  /** Formations in training: template index and the day (ticks / 24) they are ready. */
  queue: { template: number; readyDay: number }[];
  /** The techs it knows, as bits 0..31 and 32..63 (PLAN 3.1a). */
  techs: readonly [number, number];
  /**
   * Whether it holds a port a ship reaches, where a fleet it orders is built (PLAN 4.2e–f, `shipyard`). Null: not read yet,
   * in the first figures of a world whose seas are measured after them (a loaded game's: ROADMAP R511); the next know it.
   */
  shipyard: boolean | null;
  /** What its foot wears this year, where that is not what the units' types have (ROADMAP R557). */
  hat?: Worn;
  /** The most room for aircraft at one of the airbases it holds, beside the wings there (PLAN 5.8v4): a wing of more is not built (`airfield`). */
  airRoom: number;
  /** Its research budget in gold per month, like `income` (the sim holds it per day; PLAN 3.1b). */
  research: number;
  /** Its men at home on leave, and whether its army is on a footing of peace (ROADMAP R589); none in a world whose armies stay under arms. */
  leave?: number;
  standsDown?: boolean;
  /** What it is researching, in the order the lines were opened: index into `mapLayers.techs` and the gold paid. */
  lines: { tech: number; paid: number }[];
  /** Its heroes (PLAN 7.184c), in the roster's order; none (or absent) without the option. */
  heroes?: HeroStat[];
  /** Its commanders (ROADMAP R553b), the scenario file's order; absent in a world without, or for a nation with none in service. */
  commanders?: CommanderStat[];
}

/** A commander on the map (ROADMAP R553b). */
export interface SnapshotCommander {
  /** His row in the scenario's file: his order beside others, and his name in an order (`sendCommander`). */
  row: number;
  nation: number;
  /** `commander.<id>`. */
  nameKey: string;
  /** Where he is, cells, and where a tick before (`Snapshot.tick`). */
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  /** The formation he is with, or rides to. */
  formation: number;
  riding: boolean;
}

/** A commander of a nation (ROADMAP R553b), for its Overview and its formations' panels. */
export interface CommanderStat {
  row: number;
  nameKey: string;
  /** What the fire of a camp he leads is worth: 1.3 for 30 % more. */
  worth: number;
  /** The formation he is with, or rides to; 0: a prisoner. */
  formation: number;
  state: 'with' | 'riding' | 'prisoner';
  /** The nation he is a prisoner of; 0: none. */
  captor: number;
  /** Days until he is with it, or is let go at the latest. */
  days: number;
  /** The player sent him there: he stays. */
  kept: boolean;
}

/** A hero of a nation (PLAN 7.184c), for its Overview. */
export interface HeroStat {
  /** Its formation while it lives, else 0. */
  formation: number;
  /** Its name (the template's: "Yamato"). */
  nameKey: string;
  sea: boolean;
  /** Its health 0..1 (`heroHealth`); 0 while it is gone. */
  health: number;
  /** While it is gone, the days until it is back (0: it waits for a place, or for its nation's revival); null while it lives. */
  returnDays: number | null;
  /** Why one past its day waits (ROADMAP R10, `heroWaits`): its nation is dead, or holds no port (a sea hero's). */
  waits?: 'revival' | 'port' | 'blockade';
}

/**
 * Reply to `formation` (PLAN 2.14b): what the formation panel shows, as the sim has it. The
 * view's snapshot has a formation's place and strength, and its elements only at close zoom:
 * the panel asks, so that it says the same at every zoom.
 */
/** A land formation's voyage (ROADMAP R17c): to its port, waiting there for its transports, at sea; `landed` the day after. */
export const VoyageState = { toPort: 0, waiting: 1, atSea: 2 } as const;
export type VoyageState = (typeof VoyageState)[keyof typeof VoyageState];
export const VOYAGE_STRIDE = 8;

export interface FormationDetail {
  id: number;
  /** The played nation's fleet once on a player's order (its own, or a landing's) and on none now, its navy's AI running it (ROADMAP R35d). */
  aiRun?: true;
  /** The played nation's garrison: the hour until which its AI leaves it where it stands, unless the player sends it (`PlayerOrderKind.kept`, ROADMAP R539). */
  garrison?: number;
  /**
   * How often the id has been given out (`Table.generation`): with the id it says which
   * formation this is, in this worker and between two loads. Ids are given out again.
   */
  generation: number;
  tick: number;
  nation: number;
  /** Index of its template (the view has the template's name), and the men of a whole one (0 = no template). */
  template: number;
  full: number;
  /** Men now. */
  strength: number;
  /** A hero's health 0..1 (`heroHealth`, ROADMAP R11: its men stay whole while it is hurt); absent for any other. */
  health?: number;
  /** Supply 0..1. */
  supply: number;
  /** Org 0..1 (PLAN 3.2c), and the fuel its template burns in an hour on the march (0 = none, or no template). */
  org: number;
  fuel: number;
  engaged: boolean;
  moving: boolean;
  /** The cell its march or voyage is for while `moving` (row-major); absent when it stands. A new order taken changes it (ROADMAP R23c). */
  goal?: number;
  /** On the march, some of the rest of its way by train (ROADMAP R559). */
  rail?: true;
  /** Hours of its retreat left (PLAN 3.5a; 0 = none): it takes no order in them (PLAN 3.7m). */
  retreat: number;
  /** Where its block stands: as `SnapshotFormations.block` has it. */
  x: number;
  y: number;
  /**
   * Where it fights (PLAN 3.11b), null out of contact: the middle between its block and the
   * block of `enemy`, the nearest enemy formation it is in contact with and the one its block
   * faces (`contactsOf`), in cells; and how far apart the two blocks' middles stand, east-west
   * and north-south, in cells. A block a line or more behind its own side's front stands up to
   * a cell from that enemy's: the panel's way to the fight shows both (`MapView.showBattle`).
   * A fleet's (`sea`, PLAN 7.126): `enemy` is the nearest enemy fleet of its sea battle, and the
   * middle and the span are those of the box of the two fleets' ships (`MapView.showSeaBattle`).
   */
  fight: { x: number; y: number; enemy: number; span: [number, number]; sea: boolean } | null;
  /**
   * Whether that fight can be fought by hand in this hour (ROADMAP R347): not by one on the retreat, which is in no
   * battle, and not again in the hour a battle of it fought by hand gave its result.
   */
  byHand: boolean;
  /** Its elements by unit type, in the template's order: how many elements, their units now and when whole. */
  units: { nameKey: string; cls: string; elements: number; strength: number; size: number }[];
  /**
   * A fleet with carriers afloat (PLAN 7.151): how many, and the wings based on them by ascending id, each with its
   * aircraft's unit name, aircraft now, its mission's kind (null: none of its own, it strikes for its fleet in a sea
   * battle) and whether it is in the air. Null for any other formation.
   */
  deck: { carriers: number; wings: { id: number; nameKey: string; aircraft: number; mission: 'patrol' | 'strike' | 'supply' | null; flying: boolean }[] } | null;
  /**
   * A land formation's voyage (ROADMAP R17c, R33b): marching to its port, waiting there for its
   * transports, there with them waiting for the rest of its landing (`gathering`), at sea, sailing back
   * to its port, or landed (a player's order, for a day after); the port's name where it has one. Null
   * for none. `wait`, gathering (ROADMAP R22c): of the divisions its landing waits for, how many are at
   * the port (`aboard`) and how many in all, and the days the furthest has left to the port (0: all
   * there; null: held up on the way).
   */
  voyage: { state: 'toPort' | 'waiting' | 'gathering' | 'ready' | 'sibling' | 'nextVoyage' | 'toPortAboard' | 'atSea' | 'landed'; port: string | null; other?: string; days?: number; later?: true; wait?: { aboard: number; of: number; days: number | null }; ai?: true; heldBy?: string; thrownTo?: string } | null;
}

/**
 * Reply to `warBattle` (PLAN 2.14e): the largest battle of a war and where to look at it, for
 * the click on the war's banner (`largestBattle` in sim/systems/warBattle.ts).
 */
export interface WarBattle {
  war: number;
  tick: number;
  /**
   * Where to look, in cells: the middle between the blocks of the two formations in `formations`,
   * an attacker's and a defender's in contact, the pair with the most men among those that
   * are each other's nearest enemy (they stand front to front, a kilometre apart).
   */
  x: number;
  y: number;
  /**
   * How far apart the two blocks' middles stand, east-west and north-south, in cells (PLAN
   * 4.1d1): a kilometre for two front to front, up to the reach of a contact for two with
   * water between them, each on its shore. The camera's view holds both (`battleViewM`).
   */
  span: [number, number];
  formations: [number, number];
  /** Formations and men of the battle: [attackers, defenders]. */
  count: [number, number];
  men: [number, number];
}

/**
 * Reply to `warPlace` (ROADMAP R277): where the camera goes for a nation's part of a war, or for the war (nation 0): its
 * largest battle, the thick of its front line, or (a nation with neither) its capital.
 */
export interface WarPlace {
  kind: 'battle' | 'front' | 'capital';
  x: number;
  y: number;
  /** How far across the view shows, in cells (as `WarBattle.span`). */
  span: [number, number];
}

/** Reply to `inspect` (PLAN 1.32): enough sim state to assert God Mode effects. */
export interface Inspection {
  tick: number;
  /** World seed (PLAN 1.39a). */
  seed: number;
  settings: { winnerTakesAll: boolean; revoltMode: string; ceMode: string; aiEnabled: boolean; player: number; loopingMap: boolean; nukesEnabled: boolean };
  /** The player's AI assist (ADR-759, `AiLayer` mask) and the formations on a player's direct order, ascending. */
  playerAi: number;
  playerOrders: number[];
  /** Every nation ever created (dead ones too), with its display name key ('=' + literal). */
  nations: (NationStat & { living: boolean })[];
  wars: WarStat[];
  alliances: { id: number; name: string; leader: number; members: number[]; unity: number }[];
  buffs: { id: number; kind: string; targetKind: string; target: number; magnitude: number; until: number }[];
  majors: { id: number; camps: [number[], number[]] }[];
  corridors: number;
  /** Unrest per province id (`full` only, else empty). */
  unrest: number[];
  /** Cells per terrain class (PLAN 1.37a import AT). */
  terrainCounts: number[];
  /** xxhash32 of the cell layers (PLAN 1.35 editor AT). */
  rasters: { owner: number; controller: number; terrain: number };
  /** Editor stack depths. */
  edits: { undo: number; redo: number };
  /** Cities (PLAN 1.36; `full` only, else empty): row, display name, position, size, capital of. */
  cities: { id: number; name: string; x: number; y: number; size: number; capitalOf: number }[];
  /**
   * Formations (`full` only, else empty; PLAN 2.1): the formation's strength and, independently,
   * the men summed over its elements (Σ element units × men per unit).
   */
  /** `wing`: an air wing (PLAN 5.8w3), which the view does not draw at its base (5.1d). */
  formations: { id: number; nation: number; strength: number; elementMen: number; elements: number; x: number; y: number; wing: boolean }[];
  /** Nations with a core or claim per province that has any (PLAN 1.36; `full` only, else empty). */
  cores: { province: number; nations: number[] }[];
}

/** An active war (PLAN 1.31): side leaders first; score > 0 favours the attackers. */
/** The world's rules God Mode sets in the game (PLAN 7.4f19): beside `aiEnabled` and `nukesEnabled`. */
export interface WorldRules {
  winnerTakesAll: boolean;
  revoltMode: 'province' | 'region';
  ceMode: 'dynamic' | 'progressive' | 'static' | 'locked' | 'random';
}

export interface WarStat {
  id: number;
  attackers: number[];
  defenders: number[];
  score: number;
  startTick: number;
  /**
   * Whether the war has a battle now: formations of its two sides in contact (PLAN 2.14f5b3,
   * ADR-96; `warsWithBattle`). True where `warBattle` has an answer, as of this message's tick.
   */
  battle: boolean;
  /**
   * Whether the war had a battle within the last `FOUGHT_TICKS` (10 days) as the worker saw it, `battle` among them: the
   * banners' order (ROADMAP R132, `WarsFought`).
   */
  fought: boolean;
  /** The tick of its last battle the worker saw (R161), absent for none: a still war on the row yields to one fighting. */
  lastBattle?: number;
  /** Whether each side fights to the death (PLAN 7.4f15: God Mode's toggle shows it). */
  toDeath: [boolean, boolean];
  /** Each side's exhaustion (PLAN 7.175c: whether an offer of peace would be accepted, `peaceVerdict`). */
  exhaustion: [number, number];
  /** What a peace of today would ask, of a war of the player's in a world of small peaces (ROADMAP R526); absent elsewhere. */
  terms?: PeaceNow;
  /**
   * Of a war of the player's there in which nobody has fought, besieged or taken land for a third of the days or more after which it ends by itself, on that day's terms (ROADMAP R544): for how
   * many, and after how many that is.
   */
  quiet?: [days: number, of: number];
}

/** What a peace of today would ask of nation `of`, the leader of the side behind: land, money, or its end; none of them, as before the war. */
export interface PeaceNow extends PeaceAsks {
  of: number;
  end: 'annexed' | 'bound' | null;
  /**
   * What else could be asked for, where the player leads the side ahead and there is something to give (ROADMAP R554): the provinces that could be had, with their names and the people
   * of their towns, and how many more are held that they would not give up at all; what the player's free friends get beside (`theirs`: the province of the most town people, and how many);
   * what their leader has a month to pay from; and what the player asks for (null: nothing but what the rules have).
   */
  table?: PeaceTable & { names: string[]; towns: number[]; held: number; theirs: { land: string; towns: number; n: number } | null; income: number; asks: PeaceTerms | null };
}

/** A landing an order over the sea is for: its water and land cells, and whether those it is for already have it (ROADMAP R27a, R28b). */
export interface LandingMark {
  water: number;
  land: number;
  same: boolean;
}

/**
 * The worker's answer for the cursor over a target of the selected land formations (ROADMAP R17c,
 * R21c, R27a, R28b; `seaHint`): `how`, of the first by sorted id, 0 not over the sea, 1 by sea, 2 by
 * sea onto the ground of a nation outside its wars (refused); 3 the sea, with one of them aboard at sea
 * (refused, `OpenSea`: the landing keeps its course; ROADMAP R36b); by sea, the landing the first's order
 * is for (`landingFor`): its `water` and `land` cells and whether it already has it (`same`); -1 and
 * false for none. `marks`: each distinct landing of the selection's orders over the sea, `same` where
 * every division it is for already has it (R39-N1: the first's answer spoke for all).
 */
export interface SeaHint {
  how: 0 | 1 | 2 | 3;
  /** `how` 3 with none of them aboard: the landing gathers at its port (ROADMAP R38f). */
  ashore?: boolean;
  /** `how` 3 for land formations in no landing: open sea, no coast near, the march refused (ROADMAP R38f). */
  plain?: boolean;
  /** By sea, a landing at sea selected: the port it turns back to, to join the landing gathering there for that place (ROADMAP R37b). */
  rejoin?: string;
  /**
   * By sea, the landing they already have (`same`), gathering over a day more: its port and the days until it sails
   * (`sailsIn`); `other`, the port of the sibling of its click it waits for, when that is the later (ROADMAP R42a).
   */
  sails?: { port: string; days: number; other?: string };
  /** By sea for some of the land formations only: how many go by sea of how many (ROADMAP R34l); absent when all do. */
  part?: { sea: number; all: number };
  water: number;
  land: number;
  same: boolean;
  marks: LandingMark[];
}

/** What became of a player's order (PLAN 4.9c; `orderNews`). */
export interface OrderNews {
  kind: 'refused' | 'repulsed' | 'thrownAshore' | 'landedAway' | 'unescorted' | 'sentHome' | 'leftLanding' | 'nextVoyage' | 'lostAtSea' | 'transportsSunk' | 'sameLanding' | 'waitsFront';
  id: number;
  nation: number;
  /** A `RejectReason` for `refused`; for `sentHome` how many were sent home (ROADMAP R21d); for `transportsSunk` 1 when another group was called (R39a); for `sameLanding` how many the click ordered (R34j); for `nextVoyage` 1 when still marching as its landing sailed (R57b); else 0. */
  reason: number;
  /** The formation's name as the page last knew it (set by the page on arrival: one lost is gone; ROADMAP R39b). */
  name?: string;
  /** `thrownAshore`: the place it came ashore, a city's name (ROADMAP R53a). */
  at?: string;
  /** `nextVoyage`: the days until it can sail, at least one (ROADMAP R58b); none when no group is reckoned. */
  days?: number;
  x: number;
  y: number;
  tick: number;
}

/**
 * One of the player's landings in a row (ROADMAP R47; `landingRows`, read from `world.landings`): its state, its port
 * and the city nearest the land it is for ('=' + literal; '' none), its divisions with what each one's panel says
 * (`FormationDetail.voyage`), the transport ships its divisions need and its groups have, the days until it sails
 * (gathering; `other` the sibling's port it waits for), and, once it is over, for a day, how (`outcome`: some landed,
 * thrown back, lost at sea, turned back to its port by a cancel, or none of these) with how many landed and were lost.
 */
export interface LandingRow {
  id: number;
  state: 'gathering' | 'sailing' | 'returning' | 'over';
  port: string;
  target: string;
  /** The land cell it lands on, the cell the order was for, and its port's cell (a cancel's orders go there, R47c): [x, y], cells. */
  land: [number, number];
  to: [number, number];
  portAt: [number, number];
  divisions: { id: number; voyage: FormationDetail['voyage'] }[];
  /** Transports its divisions need and its groups have; `voyages`: short, but each fits, the voyages to carry all (R56e). */
  ships: { need: number; have: number; voyages?: number };
  sails: { days: number; other?: string } | null;
  /** At sea: the days until it lands, at least 1 (ROADMAP R48d; critic run 51, R51-N6: it said only "at sea"). */
  lands?: number;
  /** Turning back: the days until it is at its port, at least 1 (ROADMAP R50d). */
  back?: number;
  /** Not over: how many of it are ashore already at its target (ROADMAP R55b; critic run 56, R56-N1: 7 landed and the row said only "sails in about 6 days"). */
  ashore?: number;
  /**
   * Not over: how many of it came ashore away from its target (its transports broke off), and where, a city's name, when
   * all at one place (ROADMAP R56b; critic run 57, R57-N1: "4 of 6 ashore" while the four were near Palermo).
   */
  away?: number;
  awayAt?: string;
  /** At sea, a group of it in a fight: held, its days to land not to be told (ROADMAP R50c); by whom, a nation's name key (R52c). */
  held?: true;
  heldBy?: string;
  /**
   * At sea, thrown back (ROADMAP R53a; critic run 54, R54-B1): how many of it, and the port they sail home to (no days
   * to land then: the landing is over for them).
   */
  thrown?: { n: number; home: string };
  /** Its click (ROADMAP R48f): the landings one click made from several ports share it, the bar's one row. */
  click: number;
  /**
   * `home`, `stopped`: a cancel's, those sent back to the port aboard and those stopped where they stood ashore (R48a);
   * `ai`: the player's army is the AI's (ADR-759), which commands them again once the cancel's orders are done.
   * Each division counted by where it ended (ROADMAP R50a; critic run 52, R52-B1): `landed` ashore at its target,
   * `away` ashore away from it (its transports broke off), `repulsed` thrown back (so, wherever it came ashore after: R52a), `lost` lost at sea with its transports, `stayed` never
   * sailed (its transports sunk before it boarded). `ashore`: where all the thrown back came ashore, one place (R53a). `kind`: `away` none landed and some broke off; `sunk` none sailed.
   */
  outcome?: { kind: 'landed' | 'away' | 'repulsed' | 'lost' | 'sunk' | 'cancelled' | 'over'; tick: number; landed: number; lost: number; away?: number; repulsed?: number; stayed?: number; home?: number; stopped?: number; ai?: true; ashore?: string; awayAt?: string };
}

/** Numbers per held landing in a snapshot's `holds` (ROADMAP R53e). */
export const HOLD_STRIDE = 6;

/** Numbers per breakthrough corridor in a snapshot's `corridors` (ROADMAP R53e). */
export const CORRIDOR_STRIDE = 8;

/** Numbers per sea battle in a snapshot's `seas` (PLAN 4.10b). */
export const SEA_STRIDE = 24;
export const SIEGE_STRIDE = 10;
/** A fortress (ROADMAP R528): its number, its town's row (0: it is no town), its name and place, its own men and the days it holds out; `sea`: it stands in the sea (R536). */
export interface FortInfo {
  id: number;
  city: number;
  name: string;
  x: number;
  y: number;
  men: number;
  holds: number;
  sea?: true;
}
/** What a mark on the map keeps of it. */
export type FortMark = Pick<FortInfo, 'id' | 'men' | 'holds' | 'sea'>;
/** Numbers per carrier strike out of a sea battle in a snapshot's `raids` (PLAN 7.154a). */
export const RAID_STRIDE = 12;
/** A sortie in a snapshot (PLAN 5.7a): [bx, by, tx, ty, launch, kmh, km, over, nation, aircraft, role]. */
export const SORTIE_STRIDE = 12;
/** A sortie's role, by its aircraft's class (PLAN 5.7a): what the page draws. */
export const SortieRole = { fighter: 0, closeSupport: 1, bomber: 2, heavyBomber: 3, navalBomber: 4, transport: 5 } as const;
