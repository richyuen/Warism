/**
 * Main-thread handle to the sim worker: promise request/reply, and snapshot flow control.
 *
 * Snapshots are acked from requestAnimationFrame (SPEC §2.3): the worker sends the next one
 * only after main has had a frame to consume the previous one, and the snapshot's buffers
 * are transferred back for reuse.
 */
import simWorker from '../worker/entry.ts?worker&url';
import type { BattleLeft, GameBattle } from '../shared/gameBattle';
import type { GameSeaBattle } from '../shared/gameSeaBattle';
import { unpackTimeLapse, type TimeLapse } from '../shared/timeLapse';
import type { Command } from '../shared/commands';
import type { HistoryRow } from '../shared/history';
import type { FineShore } from '../shared/fineShore';
import type { LandMask } from '../shared/landMask';
import { geometryOf } from '../shared/scenarios';
import type { EconomyBreakdown, FortInfo, RefusedBase, SeaHint } from '../shared/protocol';
import type {
  FromWorker,
  FormationDetail,
  WarBattle, WarPlace,
  Inspection,
  PoliticalBuildResult,
  ProvinceBuildResult,
  SimInit,
  SimStatus,
  Snapshot,
  Speed,
  Subscription,
  TerrainBuildResult,
  ToWorker,
  OrderNews,
  LandingRow,
} from '../shared/protocol';

/** Static map layers sent by the worker (PLAN 1.28b). */
export type NationStats = Extract<FromWorker, { type: 'nationStats' }>;
export type MapLayers = Extract<FromWorker, { type: 'mapLayers' }>;
export type Elevation = Extract<FromWorker, { type: 'elevation' }>;

type Reply =
  | { status: SimStatus; bytes?: Uint8Array; scenarioHash?: number }
  | { provinces: ProvinceBuildResult }
  | { terrain: TerrainBuildResult }
  | { political: PoliticalBuildResult };
type Pending = { resolve: (r: Reply) => void; reject: (e: Error) => void };

/** Distributive Omit so each union member keeps its own fields. */
type WithoutReqId<T> = T extends unknown ? Omit<T, 'reqId'> : never;
type Request = WithoutReqId<Extract<ToWorker, { reqId: number }>>;

export type SnapshotListener = (snap: Snapshot) => void;

export class SimClient {
  private readonly worker: Worker;
  private nextReq = 1;
  private readonly pending = new Map<number, Pending>();
  private readonly listeners = new Set<SnapshotListener>();
  private latest: Snapshot | null = null;
  private ackScheduled = false;
  /** Snapshots received (stats/tests). */
  received = 0;

  constructor() {
    this.worker = new Worker(simWorker, { type: 'module', name: 'warism-sim' });
    this.worker.onmessage = (e: MessageEvent<FromWorker>) => this.onMessage(e.data);
    this.worker.onerror = (e) => {
      const err = new Error(`sim worker error: ${e.message}`);
      for (const p of this.pending.values()) p.reject(err);
      this.pending.clear();
    };
  }

  private onMessage(msg: FromWorker): void {
    if (msg.type === 'snapshot') {
      this.onSnapshot(msg.snap);
      return;
    }
    if (msg.type === 'seaControl') {
      for (const l of this.seaControlListeners) l(msg.holder, msg.zones, msg.names);
      return;
    }
    if (msg.type === 'airControl') {
      this.airControl = { holder: msg.holder, zones: msg.zones ?? this.airControl?.zones };
      for (const l of this.airControlListeners) l(msg.holder, msg.zones);
      return;
    }
    if (msg.type === 'pancake') {
      this.pancake = msg.p;
      for (const l of this.pancakeListeners) l(msg.p);
      return;
    }
    if (msg.type === 'ruins') {
      this.ruins = msg.bursts;
      for (const l of this.ruinsListeners) l(msg.bursts);
      return;
    }
    if (msg.type === 'fallout') {
      this.fallout = { cells: msg.cells, levels: msg.levels };
      for (const l of this.falloutListeners) l(msg.cells, msg.levels);
      return;
    }
    if (msg.type === 'provinceStats') {
      this.unrest = msg.unrest;
      for (const l of this.unrestListeners) l(msg.unrest);
      return;
    }
    if (msg.type === 'flags') {
      this.customFlags = msg.custom;
      this.identities = msg.identities;
      for (const l of this.flagListeners) l(msg.custom, msg.identities);
      return;
    }
    if (msg.type === 'cityLayer') {
      // The layers kept have them too: a continued game's map came without any (R511).
      if (this.mapLayers) this.mapLayers = { ...this.mapLayers, cities: msg.cities, ...(msg.forts ? { forts: msg.forts } : {}) };
      for (const l of this.cityListeners) l(msg.cities, msg.forts ?? []);
      return;
    }
    if (msg.type === 'terrainLayer') {
      for (const l of this.terrainListeners) l(msg.data, msg.landChanged);
      return;
    }
    if (msg.type === 'nationStats') {
      this.stats = msg;
      for (const l of this.statsListeners) l(msg);
      return;
    }
    if (msg.type === 'labels') {
      this.labels = msg;
      for (const l of this.labelListeners) l(msg);
      return;
    }
    if (msg.type === 'mapLayers') {
      this.mapLayers = msg;
      for (const l of this.layerListeners) l(msg);
      return;
    }
    if (msg.type === 'elevation') {
      this.elevation = msg;
      for (const l of this.elevationListeners) l(msg);
      return;
    }
    if (msg.type === 'landMask') {
      // Kept only until it is taken (PLAN 7.1l7): the view puts it on the GPU and keeps its coast,
      // and 16.8 MB held here as well would be a second copy in the page.
      this.landMask = this.landMaskListeners.size > 0 ? null : { mask: msg.mask, shore: msg.shore };
      for (const l of this.landMaskListeners) l(msg.mask, msg.shore);
      return;
    }
    if (msg.type === 'refused') {
      for (const l of this.refusedListeners) l(msg.reason, msg.base);
      return;
    }
    if (msg.type === 'orderNews') {
      for (const l of this.orderNewsListeners) l(msg.news);
      return;
    }
    if (msg.type === 'landings') {
      for (const l of this.landingListeners) l(msg.rows);
      return;
    }
    const p = this.pending.get(msg.reqId);
    if (!p) return;
    this.pending.delete(msg.reqId);
    if (msg.type === 'error') {
      const err = new Error(msg.message);
      err.stack = msg.stack;
      p.reject(err);
    } else if (msg.type === 'provinces') {
      p.resolve({ provinces: msg.result });
    } else if (msg.type === 'terrain') {
      p.resolve({ terrain: msg.result });
    } else if (msg.type === 'political') {
      p.resolve({ political: msg.result });
    } else {
      p.resolve({ status: msg.status, ...(msg.bytes ? { bytes: msg.bytes } : {}), ...(msg.scenarioHash !== undefined ? { scenarioHash: msg.scenarioHash } : {}) });
    }
  }

  private onSnapshot(snap: Snapshot): void {
    this.received++;
    this.latest = snap;
    for (const l of this.listeners) l(snap);
    if (this.ackScheduled) return;
    this.ackScheduled = true;
    requestAnimationFrame(() => {
      this.ackScheduled = false;
      const s = this.latest;
      if (!s) return;
      this.latest = null;
      this.worker.postMessage({ type: 'ack', seq: s.seq, buffers: s.buffers } satisfies ToWorker, s.buffers);
    });
  }

  /** Listeners must copy what they need: the snapshot's arrays are returned to the worker on the next frame. */
  /** Province unrest from the worker (PLAN 1.30b); late listeners get the last values at once. */
  unrest: Uint8Array | null = null;
  private readonly seaControlListeners = new Set<(holder: Uint16Array, zones?: Uint16Array, names?: string[]) => void>();
  /** Sea control for its map mode (PLAN 4.7a): each zone's holder, and the cells' zones when new. */
  onSeaControl(l: (holder: Uint16Array, zones?: Uint16Array, names?: string[]) => void): () => void {
    this.seaControlListeners.add(l);
    return () => this.seaControlListeners.delete(l);
  }
  private readonly airControlListeners = new Set<(holder: Uint16Array, zones?: Uint16Array) => void>();
  /** The last air control from the worker (PLAN 5.7c): a late listener gets it at once. */
  private airControl: { holder: Uint16Array; zones: Uint16Array | undefined } | null = null;
  /** Who holds the air of each air zone, for its map mode (PLAN 5.7c), and the cells' zones when new. */
  onAirControl(l: (holder: Uint16Array, zones?: Uint16Array) => void): () => void {
    this.airControlListeners.add(l);
    if (this.airControl) l(this.airControl.holder, this.airControl.zones);
    return () => this.airControlListeners.delete(l);
  }
  /** The last fallout from the worker (PLAN 6.3c): a late listener gets it at once. */
  private fallout: { cells: Uint32Array; levels: Uint8Array } | null = null;
  private readonly falloutListeners = new Set<(cells: Uint32Array, levels: Uint8Array) => void>();
  /** Fallout for its map mode (PLAN 6.3c): its cells and their levels × 255. */
  onFallout(l: (cells: Uint32Array, levels: Uint8Array) => void): () => void {
    this.falloutListeners.add(l);
    if (this.fallout) l(this.fallout.cells, this.fallout.levels);
    return () => this.falloutListeners.delete(l);
  }
  /** God Mode's pancake as the worker last told it (ROADMAP R423): a late listener gets it at once. */
  private pancake: Float32Array | null = null;
  private readonly pancakeListeners = new Set<(p: Float32Array | null) => void>();
  onPancake(l: (p: Float32Array | null) => void): () => void {
    this.pancakeListeners.add(l);
    if (this.pancake) l(this.pancake);
    return () => this.pancakeListeners.delete(l);
  }
  /** The last ruins from the worker (PLAN 7.11b): a late listener gets them at once. */
  private ruins: Float32Array | null = null;
  private readonly ruinsListeners = new Set<(bursts: Float32Array) => void>();
  /** A struck city's ruin (PLAN 7.11b): the bursts the sim remembers, [x, y, days since, class] each. */
  onRuins(l: (bursts: Float32Array) => void): () => void {
    this.ruinsListeners.add(l);
    if (this.ruins) l(this.ruins);
    return () => this.ruinsListeners.delete(l);
  }
  private readonly unrestListeners = new Set<(u: Uint8Array) => void>();
  onUnrest(l: (u: Uint8Array) => void): () => void {
    this.unrestListeners.add(l);
    if (this.unrest) l(this.unrest);
    return () => this.unrestListeners.delete(l);
  }

  /** Custom pixel flags (PLAN 1.37b); late listeners get the last set at once. */
  customFlags: [number, number[]][] | null = null;
  /** The identities nations took on the historical track (R62i4), sent with the flags. */
  identities: [number, string][] = [];
  private readonly flagListeners = new Set<(custom: [number, number[]][], identities: [number, string][]) => void>();
  onFlags(l: (custom: [number, number[]][], identities: [number, string][]) => void): () => void {
    this.flagListeners.add(l);
    if (this.customFlags) l(this.customFlags, this.identities);
    return () => this.flagListeners.delete(l);
  }

  /** City dots and names after editor edits (PLAN 1.36). */
  private readonly cityListeners = new Set<(cities: MapLayers['cities'], forts: readonly FortInfo[]) => void>();
  onCities(l: (cities: MapLayers['cities'], forts: readonly FortInfo[]) => void): () => void {
    this.cityListeners.add(l);
    return () => this.cityListeners.delete(l);
  }

  /** Terrain layer after editor edits (PLAN 1.35). */
  private readonly terrainListeners = new Set<(data: Uint8Array, landChanged: boolean) => void>();
  onTerrain(l: (data: Uint8Array, landChanged: boolean) => void): () => void {
    this.terrainListeners.add(l);
    return () => this.terrainListeners.delete(l);
  }

  /** Nation panel / war banner data (PLAN 1.31); late listeners get the last ones at once. */
  stats: NationStats | null = null;
  private readonly statsListeners = new Set<(m: NationStats) => void>();
  onStats(l: (m: NationStats) => void): () => void {
    this.statsListeners.add(l);
    if (this.stats) l(this.stats);
    return () => this.statsListeners.delete(l);
  }

  /** Nation label curves from the worker (PLAN 1.29); late listeners get the last ones at once. */
  labels: Extract<FromWorker, { type: 'labels' }> | null = null;
  private readonly labelListeners = new Set<(m: Extract<FromWorker, { type: 'labels' }>) => void>();
  onLabels(l: (m: Extract<FromWorker, { type: 'labels' }>) => void): () => void {
    this.labelListeners.add(l);
    if (this.labels) l(this.labels);
    return () => this.labelListeners.delete(l);
  }

  /** Static map layers from the worker (PLAN 1.28b); late listeners get the last ones at once. */
  mapLayers: MapLayers | null = null;
  private readonly layerListeners = new Set<(m: MapLayers) => void>();
  onMapLayers(l: (m: MapLayers) => void): () => void {
    this.layerListeners.add(l);
    if (this.mapLayers) l(this.mapLayers);
    return () => this.layerListeners.delete(l);
  }

  /** The fine land mask the world was built with (PLAN 2.9a) and its coast's finer bits (ROADMAP R515), until a listener takes it (PLAN 7.1l7); null before, after, and for a world without one. */
  landMask: { mask: LandMask; shore: FineShore | undefined } | null = null;
  private readonly landMaskListeners = new Set<(m: LandMask, shore: FineShore | undefined) => void>();
  onLandMask(l: (m: LandMask, shore: FineShore | undefined) => void): () => void {
    this.landMaskListeners.add(l);
    if (this.landMask) {
      l(this.landMask.mask, this.landMask.shore);
      this.landMask = null;
    }
    return () => this.landMaskListeners.delete(l);
  }

  /** The land's height from the worker (PLAN 2.8a); late listeners get it at once. */
  elevation: Elevation | null = null;
  private readonly elevationListeners = new Set<(e: Elevation) => void>();
  onElevation(l: (e: Elevation) => void): () => void {
    this.elevationListeners.add(l);
    if (this.elevation) l(this.elevation);
    return () => this.elevationListeners.delete(l);
  }

  onSnapshotReceived(l: SnapshotListener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  private request(req: Request, transfer: Transferable[] = []): Promise<Reply> {
    const reqId = this.nextReq++;
    return new Promise((resolve, reject) => {
      this.pending.set(reqId, { resolve, reject });
      this.worker.postMessage({ ...req, reqId } as ToWorker, transfer);
    });
  }

  private send(msg: Exclude<ToWorker, { reqId: number }>): void {
    this.worker.postMessage(msg);
  }

  private async status(req: Request, transfer: Transferable[] = []): Promise<{ status: SimStatus; bytes?: Uint8Array; scenarioHash?: number }> {
    const r = await this.request(req, transfer);
    if (!('status' in r)) throw new Error(`unexpected reply to ${req.type}`);
    return r;
  }

  /**
   * Starts a sim; real-map scenarios load their assets in the worker from their map's `data/<map>/`. `loads`: a saved world is loaded
   * over it next, and nothing is shown of it before that, or before `begin` where none came (ROADMAP R510).
   */
  async init(init: SimInit, loads = false): Promise<SimStatus> {
    const assetBase = new URL(`data/${geometryOf(init.scenario, init.options?.size).map}/`, document.baseURI).href;
    return (await this.status({ type: 'init', init, assetBase, loads })).status;
  }

  begin(): void {
    this.send({ type: 'begin' });
  }

  async step(n: number): Promise<SimStatus> {
    return (await this.status({ type: 'step', n })).status;
  }

  /** Builds the admin-1 province raster in the worker (PLAN 0.19). */
  async buildProvinces(w: number, h: number, withIds = false): Promise<ProvinceBuildResult> {
    const assetBase = new URL('data/earth/', document.baseURI).href;
    const r = await this.request({ type: 'buildProvinces', assetBase, w, h, withIds });
    if (!('provinces' in r)) throw new Error('unexpected reply to buildProvinces');
    return r.provinces;
  }

  /** Loads the terrain raster (with crossings) in the worker (PLAN 1.2). */
  async buildTerrain(w: number, h: number): Promise<TerrainBuildResult> {
    const assetBase = new URL('data/earth/', document.baseURI).href;
    const r = await this.request({ type: 'buildTerrain', assetBase, w, h });
    if (!('terrain' in r)) throw new Error('unexpected reply to buildTerrain');
    return r.terrain;
  }

  /** Builds the 1938 political map in the worker (PLAN 1.3). */
  async buildPolitical(w: number, h: number): Promise<PoliticalBuildResult> {
    const assetBase = new URL('data/earth/', document.baseURI).href;
    const r = await this.request({ type: 'buildPolitical', assetBase, w, h });
    if (!('political' in r)) throw new Error('unexpected reply to buildPolitical');
    return r.political;
  }

  private readonly landingListeners = new Set<(rows: LandingRow[]) => void>();
  /** The player's landings in rows, when they change (ROADMAP R47a). */
  onLandings(l: (rows: LandingRow[]) => void): () => void {
    this.landingListeners.add(l);
    return () => this.landingListeners.delete(l);
  }

  private readonly orderNewsListeners = new Set<(news: OrderNews) => void>();
  /** What became of a player's order of a formation (PLAN 4.9c). */
  onOrderNews(l: (news: OrderNews) => void): () => void {
    this.orderNewsListeners.add(l);
    return () => this.orderNewsListeners.delete(l);
  }

  private readonly refusedListeners = new Set<(reason: number, base?: RefusedBase | null) => void>();
  /** A command the sim did not carry out, and why (`Refusal`, shared/commands; PLAN 2.17a). */
  onRefused(l: (reason: number, base?: RefusedBase | null) => void): () => void {
    this.refusedListeners.add(l);
    return () => this.refusedListeners.delete(l);
  }

  /** The messages of commands that have gone out: the statistics say how many of them the worker had heard (`nationStats.heard`, R486). */
  sent = 0;

  /** Queues `cmd`; with `now` it is applied at once (between ticks; God Mode UI). `act`: a God Mode act's, undoable (R81b). */
  command(cmd: Command, now = false, act?: number): void {
    this.actBegun(act);
    for (const l of this.commandListeners) l([cmd]);
    this.send({ type: 'cmd', cmd, ...(now ? { now } : {}), ...(act !== undefined ? { act } : {}) });
    this.sent++;
  }

  /** One click's commands, applied together (ROADMAP R29a: the sim judges them as one hour's orders). */
  /** A landing's cancel from its row (ROADMAP R48a). */
  cancelLanding(id: number): void {
    this.send({ type: 'cancelLanding', id });
  }

  commands(cmds: Command[], now = false, act?: number): void {
    this.actBegun(act);
    for (const l of this.commandListeners) l(cmds);
    this.send({ type: 'cmds', cmds, ...(now ? { now } : {}), ...(act !== undefined ? { act } : {}) });
    this.sent++;
  }

  /** Undoes the last God Mode act (ROADMAP R81b): the world as it was before it, loaded as a `load` is. */
  async undo(): Promise<SimStatus> {
    const status = (await this.status({ type: 'undo' })).status;
    for (const l of this.loadListeners) l();
    if (status.act !== undefined) for (const l of this.undoListeners) l(status.act);
    return status;
  }

  /** The last God Mode act begun, by its number (R84i). */
  private lastAct: number | undefined;
  private readonly actListeners = new Set<(act: number) => void>();
  private readonly undoListeners = new Set<(act: number) => void>();
  private actBegun(act: number | undefined): void {
    if (act === undefined || act === this.lastAct) return;
    this.lastAct = act;
    for (const l of this.actListeners) l(act);
  }

  private readonly commandListeners = new Set<(cmds: readonly Command[]) => void>();
  /** The commands this page sends, as it sends them (ROADMAP R292b: an order's sound). */
  onCommands(l: (cmds: readonly Command[]) => void): () => void {
    this.commandListeners.add(l);
    return () => this.commandListeners.delete(l);
  }

  /** A God Mode act begins, before its first command is sent (R84i: the map's labels as they stand are kept for its Undo). */
  onAct(l: (act: number) => void): () => void {
    this.actListeners.add(l);
    return () => this.actListeners.delete(l);
  }

  /** A God Mode act was undone, after the load's listeners (R84i). */
  onUndo(l: (act: number) => void): () => void {
    this.undoListeners.add(l);
    return () => this.undoListeners.delete(l);
  }

  setSpeed(speed: Speed): void {
    this.send({ type: 'speed', speed });
  }

  setPaused(paused: boolean): void {
    this.send({ type: 'pause', paused });
  }

  /** Whether the worker pauses itself when a fleet of the player's comes into a sea battle (ADR-1295). */
  setSeaPause(on: boolean): void {
    this.send({ type: 'seaPause', on });
  }

  /** Whether the worker pauses itself on a nuclear strike (PLAN 7.109a). */
  setNukePause(on: boolean): void {
    this.send({ type: 'nukePause', on });
  }

  subscribe(sub: Subscription): void {
    this.send({ type: 'subscribe', sub });
  }

  async hash(): Promise<SimStatus> {
    return (await this.status({ type: 'hash' })).status;
  }

  /** The world as a scenario (PLAN 1.38): state bytes without run history, and their hash. */
  async exportScenario(): Promise<{ bytes: Uint8Array; hash: number; tick: number }> {
    const r = await this.status({ type: 'exportScenario' });
    if (!r.bytes || r.scenarioHash === undefined) throw new Error('exportScenario reply without bytes');
    return { bytes: r.bytes, hash: r.scenarioHash, tick: r.status.tick };
  }

  /** Statistics series (PLAN 1.34b): flat SERIES_STRIDE f32 records (the air's numbers joined, PLAN 5.11c). */
  async statSeries(): Promise<Float32Array> {
    const r = await this.status({ type: 'stats' });
    if (!r.bytes) throw new Error('stats reply without bytes');
    return new Float32Array(r.bytes.slice().buffer); // own, aligned copy
  }

  /** The borders' time-lapse (ROADMAP R143b). */
  async timeLapse(): Promise<TimeLapse> {
    const r = await this.status({ type: 'timeLapse' });
    if (!r.bytes) throw new Error('time-lapse reply without bytes');
    return unpackTimeLapse(r.bytes);
  }

  /** The history log (PLAN 1.34a). */
  async history(): Promise<HistoryRow[]> {
    const r = await this.status({ type: 'history' });
    if (!r.bytes) throw new Error('history reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as HistoryRow[];
  }

  /**
   * One formation as the sim has it now (PLAN 2.14b), or null when it is gone. With the
   * `generation` of an earlier answer: null too when the id is another formation's by now.
   */
  async formation(id: number, generation?: number): Promise<FormationDetail | null> {
    const r = await this.status(generation === undefined ? { type: 'formation', id } : { type: 'formation', id, generation });
    if (!r.bytes) throw new Error('formation reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as FormationDetail | null;
  }

  /** Whether an order of formations `ids` to (`x`, `y`) goes over the sea, and the landings it is for (ROADMAP R17c, R21c, R27a, R28b: the cursor's hint; `SeaHint`). */
  async overSea(ids: number[], x: number, y: number): Promise<SeaHint> {
    const r = await this.status({ type: 'overSea', ids, x, y });
    return r.bytes ? (JSON.parse(new TextDecoder().decode(r.bytes)) as SeaHint) : { how: 0, water: -1, land: -1, same: false, marks: [] };
  }

  /** Nation `nation`'s month in parts as the sim has it now (PLAN 7.4f34), or null in a world without an economy. */
  async economy(nation: number): Promise<EconomyBreakdown | null> {
    const r = await this.status({ type: 'economy', nation });
    if (!r.bytes) throw new Error('economy reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as EconomyBreakdown | null;
  }

  /** The largest battle of war `war` as the sim has it now (PLAN 2.14e), or null when the war has none. */
  async warBattle(war: number): Promise<WarBattle | null> {
    const r = await this.status({ type: 'warBattle', war });
    if (!r.bytes) throw new Error('warBattle reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as WarBattle | null;
  }

  /** That battle left to the game, played on a copy of the world (ADR-1288; some seconds), or null: it is in none. */
  async gameBattleLeft(formation: number): Promise<BattleLeft | null> {
    const r = await this.status({ type: 'gameBattleLeft', formation });
    if (!r.bytes) throw new Error('gameBattleLeft reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as BattleLeft | null;
  }

  /** The sea battle fleet `fleet` is in, as the battle diorama's sea is given it (ADR-1294), or null: it is in none. */
  async gameSeaBattle(fleet: number): Promise<GameSeaBattle | null> {
    const r = await this.status({ type: 'gameSeaBattle', fleet });
    if (!r.bytes) throw new Error('gameSeaBattle reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as GameSeaBattle | null;
  }

  /** The land battle formation `formation` is in, as the battle diorama is given it (ADR-1280), or null: it is in none. */
  async gameBattle(formation: number): Promise<GameBattle | null> {
    const r = await this.status({ type: 'gameBattle', formation });
    if (!r.bytes) throw new Error('gameBattle reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as GameBattle | null;
  }

  /** Where the camera goes for `nation`'s part of war `war`, or for the war (nation 0; ROADMAP R277); null for nowhere. */
  async warPlace(war: number, nation: number): Promise<WarPlace | null> {
    const r = await this.status({ type: 'warPlace', war, nation });
    if (!r.bytes) throw new Error('warPlace reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as WarPlace | null;
  }

  /** JSON summary of the world (PLAN 1.32; tests and the critic). */
  /** `full` adds cities, cores and unrest (bulky: ~600 KB on the 1938 map). */
  async inspect(full = false): Promise<Inspection> {
    const r = await this.status(full ? { type: 'inspect', full } : { type: 'inspect' });
    if (!r.bytes) throw new Error('inspect reply without bytes');
    return JSON.parse(new TextDecoder().decode(r.bytes)) as Inspection;
  }

  async save(): Promise<Uint8Array> {
    const r = await this.status({ type: 'save' });
    if (!r.bytes) throw new Error('save reply without bytes');
    return r.bytes;
  }

  /** Save bytes with the status at the same tick (the worker replies synchronously after saving). */
  async saveWithStatus(): Promise<{ bytes: Uint8Array; status: SimStatus }> {
    const r = await this.status({ type: 'save' });
    if (!r.bytes) throw new Error('save reply without bytes');
    return { bytes: r.bytes, status: r.status };
  }

  /**
   * `upgrade`: a scenario file of an older version, its missing parts added (ROADMAP R53i; `SimStatus.upgraded`).
   * `after`: the historical track's second seed for the loaded world (R68b, a start from a year). `hash` false: the status
   * is without the world's hash (NaN), for who does not read it (R511).
   */
  async load(bytes: Uint8Array, upgrade = false, after?: number, hash = true): Promise<SimStatus> {
    const copy = bytes.slice();
    const status = (await this.status({ type: 'load', bytes: copy, ...(upgrade ? { upgrade } : {}), ...(after !== undefined ? { after } : {}), ...(hash ? {} : { hash }) }, [copy.buffer])).status;
    for (const l of this.loadListeners) l();
    return status;
  }

  /** Called after each load: the world is another one, and what was remembered of the old one by id no longer holds. */
  private readonly loadListeners = new Set<() => void>();
  onLoad(l: () => void): () => void {
    this.loadListeners.add(l);
    return () => this.loadListeners.delete(l);
  }

  terminate(): void {
    this.worker.terminate();
  }
}
