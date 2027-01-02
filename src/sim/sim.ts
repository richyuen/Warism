/**
 * Sim facade: the one entry point used by the worker, Node tools and tests (ADR-2), so
 * every host runs exactly the same code path.
 */
import { BorderLog } from './borderLog';
import type { Command } from '../shared/commands';
import type { ScenarioId, SimInit } from '../shared/protocol';
import { geometryOf, type ScenarioGeometry } from '../shared/scenarios';
import { loadBytes, saveBytes, stateHash } from './core/state';
import { applyPendingCommands, setHeroPlacer, step, type System } from './tick';
import { contentOf, type ScenarioContent } from './content';
import { createEarthWorld, mapEarthWorld } from './earthWorld';
import { addHeroes1938 } from './scenario1938';
import { addDormantNations1938h, startTrack1938h } from './scenario1938h';
import { setPurse, type Purse } from './track';
import type { TimelineFile } from './data/schemas';
import { allianceSystem } from './systems/alliances';
import { economicAi, peaceShare, startAir, startPeace } from './ai/economic';
import { operationalAiOf } from './ai/operational';
import { strategicAi } from './ai/strategic';
import { notePeace } from './ai/peaceWhy';
import { invasionAi } from './ai/invasion';
import { navalAi } from './ai/naval';
import { airAi } from './ai/air';
import { buffSystem } from './systems/buffs';
import { efficiencySystem } from './systems/efficiency';
import { capitalsSystem } from './systems/capitals';
import { combatSystem } from './systems/combat';
import { amphibiousSystem } from './systems/amphibious';
import { airSystem } from './systems/air';
import { bombardmentSystem } from './systems/bombardment';
import { navalCombatSystem } from './systems/navalCombat';
import { seaControlSystem } from './systems/seaControl';
import { movementSystem, repatriationSystem } from './systems/movement';
import { playerOrderSystem } from './systems/playerOrders';
import { productionSystem } from './systems/production';
import { researchSystem } from './systems/research';
import { nuclearSystem } from './systems/nuclear';
import { pancakeSystem } from './systems/pancake';
import { puppetSystem } from './systems/puppets';
import { collapseSystem } from './systems/revival';
import { commanderSystem, startCommanders } from './systems/commanders';
import { heroSystem } from './systems/heroes';
import { statsSystem } from './stats';
import { applyGameOptions } from './gameOptions';
import { revoltSystem } from './systems/revolts';
import { fieldBattleSystem } from './systems/fieldBattles';
import { siegeSystem } from './systems/sieges';
import { orgLossSystem, retreatSystem } from './systems/retreat';
import { supplySystem } from './systems/supply';
import { territorySystem } from './systems/territory';
import { warSystem } from './systems/war';
import { pledgeSystem } from './pledges';
import { unionSystem } from './unions';
import { economySystem, monthlyAccounts, UPKEEP_SCALE } from './systems/economy';
import { createRandomWorld } from './randomWorld';
import { createToyWorld, TOY_SYSTEMS } from './toy';
import { buildMapCaches, type World } from './world';

/** The strategic AI's day, then a world of few nations' peace told to History (ROADMAP R222): one system, its name kept. */
function strategicAndPeace(world: World): void {
  strategicAi(world);
  notePeace(world);
}

// A year played free with heroes on places 1938's (R83b); the placer is given here, where scenario1938.ts is loaded.
setHeroPlacer((w) => void addHeroes1938(w));
/** A successor's purse for the forces a breakup hands it (R84g, ADR-1064): the economic AI's own measures. */
export const ECONOMY_PURSE: Purse = (w, n) => {
  const t = w.rules!.tables;
  const { gross } = monthlyAccounts(w, t);
  const f = w.formations.cols;
  return {
    keep: peaceShare(w.nations.cols.aggression[n]!) * Math.max(0, gross[n]!),
    upkeep: (id) => {
      const full = t.templateStrength[f.template[id]!] ?? 0;
      return full > 0 ? (UPKEEP_SCALE * (t.templateUpkeep[f.template[id]!] ?? 0) * f.strength[id]!) / full : 0;
    },
  };
};
setPurse(ECONOMY_PURSE);

/** The systems by name, in their order (several are closures without one). */
const SYSTEM_NAMES = ['buffs', 'strategicAi', 'operationalAi', 'invasionAi', 'navalAi', 'airAi', 'production', 'research', 'nuclear', 'pancake', 'economicAi', 'economy', 'efficiency', 'supply', 'repatriation', 'movement', 'amphibious', 'air', 'retreat', 'combat', 'playerOrders', 'navalCombat', 'bombardment', 'seaControl', 'orgLoss', 'fieldBattles', 'sieges', 'territory', 'capitals', 'war', 'unions', 'pledges', 'alliances', 'puppets', 'revolts', 'collapse', 'heroes', 'commanders', 'stats'] as const;

/**
 * The systems of a scenario with rules, in SPEC §2.5's order: production and economy (3), supply (4), land movement (7),
 * engagement and combat (8), territory (9). AI decides first (step 2), on the state left by the previous tick. `SYSTEM_NAMES`
 * names them in this order.
 */
function systemsOf({ rules, mix }: ScenarioContent): readonly System[] {
  return [buffSystem, strategicAndPeace, operationalAiOf(rules.tables), invasionAi, navalAi, airAi, productionSystem, researchSystem, nuclearSystem, pancakeSystem, economicAi(rules.tables, mix), economySystem(rules.tables), efficiencySystem, supplySystem, repatriationSystem, movementSystem, amphibiousSystem, airSystem, retreatSystem, combatSystem, playerOrderSystem, navalCombatSystem, bombardmentSystem, seaControlSystem, orgLossSystem, fieldBattleSystem, siegeSystem, territorySystem, capitalsSystem, warSystem, unionSystem, pledgeSystem, allianceSystem, puppetSystem, revoltSystem, collapseSystem, heroSystem, commanderSystem, statsSystem];
}

/** A call of a system that takes this long is counted as a slow one (`SystemProfile.slow`). */
export const SLOW_CALL_MS = 1;

/** What each system has cost since the profile was started or last cleared (PLAN 3.10a). Not state: in no save and no hash. */
export interface SystemProfile {
  readonly names: readonly string[];
  /** Milliseconds in all calls. */
  readonly ms: Float64Array;
  /** The longest call. */
  readonly max: Float64Array;
  /** Calls of `SLOW_CALL_MS` or more, and the milliseconds in them: a system that is dear on some ticks only. */
  readonly slow: Float64Array;
  readonly slowMs: Float64Array;
}

export class Sim {
  readonly world: World;
  private systems: readonly System[];
  /** A name for each of `systems`, for a profile. */
  private readonly systemNames: readonly string[];
  /** The scenario the world was made as; a load keeps it (a save is of the same scenario). */
  readonly scenario: ScenarioId;
  /** The map the world is on, at its size. */
  readonly geometry: ScenarioGeometry;
  /**
   * Whether the world is no game yet: made without a start for a save to be loaded into, or half of a save that was refused
   * with nothing to put back (`load`). It is not to be read, stepped or saved until a load has made it whole.
   */
  blank: boolean;

  /**
   * `timeline`: a 1938h world's in place of its scenario's (tests of the track's runner, ROADMAP R62b). `start` false: the
   * world is made for a save to be loaded into, without the start that save would write over (ROADMAP R511, ADR-1407; `blank`):
   * a world of a nation table, the others whole all the same (the random world's ports stand where its seed put the nations).
   */
  constructor(init: SimInit, timeline?: TimelineFile, start = true) {
    this.scenario = init.scenario;
    const { earth } = contentOf(init.scenario);
    this.blank = !start && earth !== undefined;
    switch (init.scenario) {
      case 'toy':
        this.geometry = geometryOf(init.scenario);
        this.world = createToyWorld(init.seed);
        this.systems = TOY_SYSTEMS;
        this.systemNames = TOY_SYSTEMS.map((s) => s.name);
        break;
      case '1938':
      case '1938h':
      case '1848':
      case '1805':
      case 'random': {
        if (!init.assets) throw new Error(`scenario '${init.scenario}' needs its map assets`);
        // The random world has the map, the units and the rules of 1938, and nations of its own.
        // At the map's size the options ask (PLAN 7.1b6); the assets are of that size.
        const size = (this.geometry = geometryOf(init.scenario, init.options?.size));
        this.world = earth ? (this.blank ? mapEarthWorld : createEarthWorld)(earth, init.seed, init.assets, size) : createRandomWorld(init.seed, init.options?.nations, init.assets, size);
        // The historical track (ROADMAP R62a): 1938's world with the nations history made after it, dormant.
        if (init.scenario === '1938h') {
          if (!this.blank) addDormantNations1938h(this.world);
          const meta = JSON.parse(new TextDecoder().decode(init.assets.admin1Meta)) as { adm0: string; adm1: string }[];
          startTrack1938h(this.world, timeline, init.options?.after, meta);
        }
        // The rest of a start is state, all of it: a save has its own.
        if (!this.blank) {
          if (init.options) applyGameOptions(this.world, init.options);
          // The heroes (PLAN 7.184): the 1938 world's, after every other formation.
          if (init.scenario === '1938' && init.options?.heroes === 'on') addHeroes1938(this.world);
          // And the commanders of an older time (ROADMAP R553).
          if (this.world.captains.length > 0 && init.options?.heroes === 'on') startCommanders(this.world);
          startAir(this.world);
          startPeace(this.world);
        }
        this.systems = systemsOf(contentOf(init.scenario));
        this.systemNames = SYSTEM_NAMES;
        break;
      }
    }
  }

  get tick(): number {
    return this.world.tick;
  }

  /**
   * Advances n ticks. `afterTick` runs after each tick to consume derived outputs (events,
   * dirty tiles); without it, events are discarded each tick so headless runs stay bounded.
   */
  /**
   * Applies queued commands now, without advancing (PLAN 1.32b: God actions while paused). They
   * are stamped with the current tick, exactly as the next step would apply them, so saves and
   * replays are unchanged. `after` consumes derived outputs as in `step`.
   */
  applyNow(after?: (world: World) => void): void {
    applyPendingCommands(this.world);
    if (after) after(this.world);
    else {
      this.world.out.events.length = 0;
      this.world.out.fires.length = 0;
    }
  }

  /**
   * Times every system from now on with the clock `now` and returns the tallies, which the caller
   * reads and clears. The systems run as before: a profiled game is the same game.
   */
  profile(now: () => number): SystemProfile {
    const n = this.systems.length;
    const p: SystemProfile = { names: this.systemNames, ms: new Float64Array(n), max: new Float64Array(n), slow: new Float64Array(n), slowMs: new Float64Array(n) };
    this.systems = this.systems.map((s, i) => (world: World) => {
      const t0 = now();
      s(world);
      const dt = now() - t0;
      p.ms[i]! += dt;
      if (dt > p.max[i]!) p.max[i] = dt;
      if (dt >= SLOW_CALL_MS) {
        p.slow[i]!++;
        p.slowMs[i]! += dt;
      }
    });
    return p;
  }

  step(n = 1, afterTick?: (world: World) => void): void {
    // With nobody to take a tick's outputs its fire records are not made at all (`FireLog.wanted`, ROADMAP R227).
    const fires = this.world.out.fires;
    const wanted = fires.wanted;
    if (!afterTick) fires.wanted = false;
    try {
      for (let i = 0; i < n; i++) {
        step(this.world, this.systems);
        if (afterTick) afterTick(this.world);
        else {
          this.world.out.events.length = 0;
          fires.length = 0;
        }
      }
    } finally {
      fires.wanted = wanted;
    }
  }

  /** Queues `cmd`; false when it is of a kind the sim does not know and was refused (`World.enqueue`). */
  command(cmd: Command): boolean {
    return this.world.enqueue(cmd);
  }

  hash(): number {
    return stateHash(this.world.parts());
  }

  save(): Uint8Array {
    return saveBytes(this.world.parts());
  }

  /**
   * The world as a scenario (PLAN 1.38): the same state with its run history dropped (command log
   * and pending commands, history log, statistics with the air's and the nuclear ones, editor undo stack), so a shared scenario starts
   * clean at its date. The running game is left as it was. Returns the state bytes and their hash.
   */
  exportScenario(): { bytes: Uint8Array; hash: number } {
    const w = this.world;
    const keep = { log: w.commandLog, pending: w.pending, history: w.history.rows, towns: w.history.towns, stats: w.stats.rows, air: w.stats.air, nuke: w.stats.nuke, undo: w.edits.undo, redo: w.edits.redo, borders: w.borders };
    w.borders = new BorderLog(
      () => w.cells.owner,
      () => w.cells.w,
    );
    w.commandLog = [];
    w.pending = [];
    w.history.rows = [];
    w.history.towns = new Map();
    w.stats.rows = [];
    w.stats.air = [];
    w.stats.nuke = [];
    w.edits.undo = [];
    w.edits.redo = [];
    try {
      return { bytes: this.save(), hash: this.hash() };
    } finally {
      w.commandLog = keep.log;
      w.pending = keep.pending;
      w.history.rows = keep.history;
      w.history.towns = keep.towns;
      w.stats.rows = keep.stats;
      w.stats.air = keep.air;
      w.stats.nuke = keep.nuke;
      w.edits.undo = keep.undo;
      w.edits.redo = keep.redo;
      w.borders = keep.borders;
    }
  }

  /**
   * Replaces the state with a save produced by a Sim of the same scenario and map size. A save
   * that does not fit (a section missing or of another type, as in a save from an older version)
   * is refused whole: the error is thrown and the world is as it was before the call (PLAN 7.149,
   * critic run 17: the map, date and tick came in before the throw, and the game ran on). The
   * world's sections are not a fixed list (some come with play), so the save cannot be judged by
   * them beforehand: the world is put back from its own bytes. `caches` false: the map's caches are left to the caller,
   * who has something to do first and builds them before a tick (the worker, whose page waits for its picture: ROADMAP R510).
   * `putBack` false: the world was made for this save and nobody has seen it, so no copy of it is taken (the better part
   * of a load); refused, it is `blank`, as one without a start is either way (ROADMAP R511).
   */
  load(bytes: Uint8Array, caches = true, putBack = true): void {
    const before = putBack && !this.blank ? saveBytes(this.world.parts()) : null;
    try {
      loadBytes(this.world.parts(), bytes);
    } catch (err) {
      if (before) {
        loadBytes(this.world.parts(), before);
        if (this.scenario !== 'toy') buildMapCaches(this.world);
      } else this.blank = true;
      throw err;
    }
    this.blank = false;
    // A new process's first load builds the map's caches here, not in the ticks after (PLAN 7.125).
    if (caches && this.scenario !== 'toy') buildMapCaches(this.world);
  }
}
