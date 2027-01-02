/**
 * Tick orchestration (SPEC §2.5). Systems run in a fixed order; each is `(world) => void`
 * and reads no wall-clock time, render state or subscriptions. Of their readers they know one
 * thing: whether the fire records have a taker (`FireLog.wanted`, ADR-1158), an output's switch
 * that no state hangs on.
 */
import { risenGone, runRisings } from './risings';
import { endTrack, runTrack } from './track';
import { isMonthStart } from '../shared/calendar';
import { applyGameOptions } from './gameOptions';

/**
 * The 1938 heroes' placer for `leaveTrack`'s options (R83b), set by `sim.ts`: tick.ts may not import scenario1938.ts,
 * which reads `world.ts` as it loads (a cycle that left `Domain` undefined in the saves' bundle, ADR-1058).
 */
let placeHeroes: ((world: World) => void) | null = null;
export function setHeroPlacer(f: (world: World) => void): void {
  placeHeroes = f;
}
import { orderMission, orderRebase } from './systems/air';
import { orderParadrop } from './systems/airLift';
import { landingOrders, migrateLegacyLandings, tellLandingsLeft } from './systems/landings';
import { tellMassingsOff } from './ai/massing';
import { finiteCommand, inRange, Refusal, type Command, FrontStance } from '../shared/commands';
import { EventKind, TrackEnd } from '../shared/events';
import { destroyFormation, equipFormation } from './systems/elements';
import { declareWar, forceWar, makePeace, offerPeace, whyNotWar } from './systems/war';
import { canJoin, leaveAlliance, noWarAmong, proposeAlliance } from './systems/alliances';
import { sendCommander } from './systems/commanders';
import { smallPeace } from './warfare';
import { annexNation, makePuppet, releasePuppet } from './systems/puppets';
import { removeCity, setCapital, setCore, spawnCity } from './scenarioEdit';
import { collapseNation, reviveOnCores, whyNotKill, whyNotRevive } from './systems/revival';
import { MAX_CE, MIN_CE } from './systems/efficiency';
import { addCorridor, nearestCity } from './systems/majorBattles';
import { orderMove } from './systems/movement';
import { queueFormation } from './systems/production';
import { forceRevolt, spawnNation } from './systems/revolts';
import { importLayer, paint, redoEdit, undoEdit } from './editor';
import { decodeRuns, decodeRunsU32 } from '../shared/mapImport';
import { FLAG_H, FLAG_W } from '../shared/flagPixels';
import { Domain, navOf, PlayerOrderKind, type World } from './world';
import { PLAYER_AI_DEFAULT } from './ai/layers';
import { callGarrisons, callUp } from './ai/frontOrders';
import { PLAYER_MISSION_HOURS } from './systems/playerOrders';
import { godHalve } from './systems/halving';
import { godPancake } from './systems/pancake';
import { launchNuke, meansHeld, tellMeansLost, WARHEAD_MAX, detonate } from './systems/nuclear';
import { grantTechs, techClosure } from './tech';
import { placeFleet, placeWing } from './placeForces';
import { applyTraits } from './traits';
import { battleResult } from './battleResult';
import { seaBattleResult } from './seaBattleResult';
import { godMove } from './godMove';
import { traitsClash } from '../shared/traits';

export type System = (world: World) => void;

/** Longest custom nation name (God Mode rename). */
const MAX_NAME = 40;

/**
 * Sets the controller of land cells within r cells of (x, y) (water untouched; x wraps on a map
 * that loops, and a column beyond an edge of one that does not is no cell: PLAN 3.12Rse2). With
 * (x2, y2) the brush is stamped at every cell step of the segment to it (PLAN 1.44b), so no cell
 * under the segment is skipped. The command of an occupation: the God brush paints the owner
 * too, with `editPaint` (ADR-118).
 */
function paintControl(world: World, nation: number, x: number, y: number, r: number, x2 = x, y2 = y): void {
  const { w, h, terrain } = world.cells;
  const wrap = world.settings.loopingMap;
  if (nation !== 0 && !world.nations.has(nation)) return;
  const rr = Math.min(Math.max(0, r), 64);
  // One stamp per cell of the longer axis; a segment longer than the map is cut to its size.
  const steps = Math.min(Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))), w + h);
  for (let i = 0; i <= steps; i++) {
    const px = steps === 0 ? x : x + ((x2 - x) * i) / steps;
    const py = steps === 0 ? y : y + ((y2 - y) * i) / steps;
    for (let dy = Math.ceil(-rr); dy <= rr; dy++) {
      const cy = Math.floor(py + dy);
      if (cy < 0 || cy >= h) continue;
      for (let dx = Math.ceil(-rr); dx <= rr; dx++) {
        if (dx * dx + dy * dy > rr * rr) continue;
        const cx = Math.floor(px + dx);
        if (!wrap && (cx < 0 || cx >= w)) continue;
        const cell = cy * w + ((cx % w) + w) % w;
        if (terrain[cell] !== 0) world.setController(cell, nation);
      }
    }
  }
}

/** Why a command may not set a value of nation `n`: it is not there. A dead nation keeps its name, flag, gold and settings for a revival. */
function whyNoNation(world: World, n: number): Refusal {
  return world.nations.has(n) ? Refusal.None : Refusal.NoNation;
}

/** Why a command may not name nation `n` as one that acts or is acted on: it is not there, or it is dead. */
function whyNotNation(world: World, n: number): Refusal {
  if (!world.nations.has(n)) return Refusal.NoNation;
  return world.nations.cols.living[n] === 1 ? Refusal.None : Refusal.DeadNation;
}

/**
 * Carries out `cmd`, or says why not (PLAN 2.17a). A command that is refused leaves the state as
 * it was. The offers of a player (`offerPeace`, `proposeAlliance`), an order to march and an
 * order to build have events of their own for a "no" and count as carried out here.
 *
 * `intervene` (ROADMAP R240, ADR-1169): given for a command that ends the historical track if it is carried out
 * (`applyPendingCommands`). An order (a march or a sailing, a wing's mission or rebase, a paradrop) counts as carried
 * out whether or not it is given, so its command ends the track whatever becomes of it: it calls `intervene` once
 * its own refusals are past and before the order is judged, which is then by the world the command sets free (the
 * holds gone, the occupations the track excused given back, a war whose hold outlives the timeline at peace). Judged
 * before, a march across a held front was refused as a way barred by nations outside its wars, and ended the replay
 * all the same. The timeline's own orders (`redeploy`) give none: they keep the holds and end nothing.
 */
export function applyCommand(world: World, cmd: Command, intervene?: () => void): Refusal {
  if (!finiteCommand(cmd)) return Refusal.NotANumber;
  if (!inRange(cmd, world.cells.w, world.cells.h)) return Refusal.OutOfRange;
  const done = (ok: boolean, why: Refusal = Refusal.NoEffect): Refusal => (ok ? Refusal.None : why);
  switch (cmd.kind) {
    case 'spawnFormation': {
      const why = whyNotNation(world, cmd.nation);
      if (why) return why;
      // A hero is never placed (PLAN 7.184): its nation has its one on the option.
      if (cmd.template !== undefined && world.rules?.templates[cmd.template]?.hero) return Refusal.NoSuch;
      // A fleet is not put on land (PLAN 4.2a).
      if (cmd.template !== undefined && (world.rules?.templates[cmd.template]?.domain ?? Domain.land) !== Domain.land) return Refusal.NotOfLand;
      // On land by the fine mask (PLAN 2.9a): a place given on the water of a coastal cell is the cell's land point.
      const [x, y] = world.standPoint(cmd.x, cmd.y);
      // Not at sea and not off the map (PLAN 3.12Rq, ADR-228): no route begins in a cell of no component.
      const { w, h } = world.cells;
      if (!(x >= 0 && x < w && y >= 0 && y < h) || navOf(world).grid.component[Math.floor(y) * w + Math.floor(x)] === 0) return Refusal.AtSea;
      const f = world.formations;
      const id = f.create();
      f.cols.nation[id] = cmd.nation;
      f.cols.x[id] = x;
      f.cols.y[id] = y;
      f.cols.strength[id] = cmd.strength;
      f.cols.org[id] = 1;
      // Of a scenario template (PLAN 2.5): with its elements, as production delivers one.
      if (cmd.template !== undefined && world.rules?.templates[cmd.template]) {
        f.cols.template[id] = cmd.template;
        f.cols.supply[id] = 1;
        equipFormation(world, id, cmd.template); // sets strength from the elements
      }
      return Refusal.None;
    }
    case 'spawnFleet':
    case 'spawnWing':
      if (world.rules?.templates[cmd.template]?.hero) return Refusal.NoSuch;
      return whyNotNation(world, cmd.nation) || (cmd.kind === 'spawnFleet' ? placeFleet(world, cmd.nation, cmd.template, cmd.x, cmd.y, cmd.free !== true) : placeWing(world, cmd.nation, cmd.template, cmd.x, cmd.y));
    case 'removeFormation':
      if (!world.formations.has(cmd.id)) return Refusal.NoSuch;
      destroyFormation(world, cmd.id); // with its elements and cached path
      return Refusal.None;
    case 'queueFormation':
      // A hero is never built (PLAN 7.184), nor what a rising alone puts in the field (R524).
      if (world.rules?.templates[cmd.template]?.hero || world.rules?.templates[cmd.template]?.rising) return Refusal.NoSuch;
      queueFormation(world, cmd.nation, cmd.template);
      return Refusal.None;
    case 'paradrop':
      if (cmd.nation !== undefined && (!world.formations.has(cmd.id) || world.formations.cols.nation[cmd.id] !== cmd.nation)) return Refusal.NoSuch;
      intervene?.();
      orderParadrop(world, cmd.id, cmd.x, cmd.y);
      return Refusal.None;
    case 'wingMission':
    case 'wingRebase':
      // A player's order names its nation, as a march's (PLAN 2.16Rk).
      if (cmd.nation !== undefined && (!world.formations.has(cmd.id) || world.formations.cols.nation[cmd.id] !== cmd.nation)) return Refusal.NoSuch;
      intervene?.();
      {
        const given = cmd.kind === 'wingMission' ? orderMission(world, cmd.id, cmd.mission, cmd.x, cmd.y) === 0 : orderRebase(world, cmd.id, cmd.x, cmd.y) === 0;
        // The player's (ADR-759): the AI leaves the wing alone, a mission for a day, a rebase until it lands.
        if (given && cmd.nation !== undefined) world.playerOrders.set(cmd.id, cmd.kind === 'wingMission' ? { kind: PlayerOrderKind.mission, until: world.tick + PLAYER_MISSION_HOURS, through: false } : { kind: PlayerOrderKind.rebase, until: 0, through: false });
      }
      return Refusal.None;
    case 'moveFormation':
      // A player's order names its nation: the id may be another nation's formation by now (PLAN 2.16Rk).
      if (cmd.nation !== undefined && (!world.formations.has(cmd.id) || world.formations.cols.nation[cmd.id] !== cmd.nation)) return Refusal.NoSuch;
      // On the retreat it takes no order (PLAN 3.7m, ADR-173): its march is held by no enemy's ground, and it is in no battle.
      if (world.formations.has(cmd.id) && world.formations.cols.retreat[cmd.id]! > 0) return Refusal.OnRetreat;
      // The order of an intervention is judged by the world it sets free (ROADMAP R240): the track ends first.
      intervene?.();
      // A player's order: over the sea from inland by way of a port with transports (PLAN 4.9b);
      // the player's (it names its nation) calls transports to its land's port when none wait
      // there (ROADMAP R17a). A fleet the editor placed holds its place until so ordered away (PLAN 7.22c).
      if (orderMove(world, cmd.id, cmd.x, cmd.y, undefined, true, false, cmd.nation !== undefined, cmd.nation !== undefined && cmd.escort === true)) {
        world.station.delete(cmd.id);
        // An escort the player orders elsewhere is the player's own from then (ROADMAP R17d).
        if (cmd.nation !== undefined) world.escorts.delete(cmd.id);
        // The player's (ADR-759): the AI leaves it alone until it arrives. Given in a fight, it
        // marches in contact (a fighting withdrawal, or a push on) until it is first out of it.
        if (cmd.nation !== undefined) world.playerOrders.set(cmd.id, { kind: PlayerOrderKind.march, until: 0, through: world.formations.cols.engaged[cmd.id] === 1 });
      }
      return Refusal.None;
    case 'sendCommander':
      return sendCommander(world, cmd.nation, cmd.row, cmd.formation) ? Refusal.None : Refusal.NoSuch;
    case 'setSetting':
      if (cmd.key === 'winnerTakesAll') world.settings.winnerTakesAll = cmd.value;
      else if (cmd.key === 'revoltMode') world.settings.revoltMode = cmd.value;
      else if (cmd.key === 'ceMode') world.settings.ceMode = cmd.value;
      else if (cmd.key === 'nukesEnabled') world.settings.nukesEnabled = cmd.value;
      else world.settings.aiEnabled = cmd.value;
      return Refusal.None;
    case 'setEfficiency': {
      const why = whyNoNation(world, cmd.nation);
      if (!why) world.nations.cols.efficiency[cmd.nation] = Math.max(MIN_CE, Math.min(MAX_CE, cmd.value));
      return why;
    }
    case 'lockEfficiency': {
      const why = whyNoNation(world, cmd.nation);
      if (!why) world.nations.cols.ceLocked[cmd.nation] = cmd.locked ? 1 : 0;
      return why;
    }
    case 'setSuppression': {
      const why = whyNoNation(world, cmd.nation);
      if (!why) world.nations.cols.suppression[cmd.nation] = Math.max(0, Math.min(1, cmd.level));
      return why;
    }
    case 'setFooting': {
      const why = whyNoNation(world, cmd.nation);
      if (why) return why;
      if (!world.warfare?.footing || world.standsDown.has(cmd.nation) === cmd.peace) return Refusal.NoEffect;
      if (cmd.peace) world.standsDown.add(cmd.nation);
      else world.standsDown.delete(cmd.nation);
      return Refusal.None;
    }
    case 'grantBuff': {
      if (!(cmd.hours > 0)) return Refusal.NoEffect;
      const b = world.buffs.add({ targetKind: cmd.targetKind, target: cmd.target, kind: cmd.buff, magnitude: cmd.magnitude, expiresTick: world.tick + Math.ceil(cmd.hours), nameKey: cmd.nameKey });
      world.out.emit(world.tick, EventKind.BuffGranted, b.id, b.target, NaN, NaN);
      return Refusal.None;
    }
    case 'removeBuff': {
      const b = world.buffs.remove(cmd.id);
      if (!b) return Refusal.NoSuch;
      world.out.emit(world.tick, EventKind.BuffExpired, b.id, b.target, NaN, NaN);
      return Refusal.None;
    }
    case 'forceBreakthrough': {
      const why = whyNotNation(world, cmd.nation);
      if (why) return why;
      // At peace there is no front to break: refused and told, not a corridor nobody can use (PLAN 7.165).
      if (!world.wars.nations().has(cmd.nation)) return Refusal.AtPeace;
      const id = world.battles.nextId++;
      world.battles.history.push({ tick: world.tick, kind: EventKind.MajorBattleEnded, a: id, b: cmd.nation, x: cmd.x, y: cmd.y });
      world.out.emit(world.tick, EventKind.MajorBattleEnded, id, cmd.nation, cmd.x, cmd.y);
      addCorridor(world, cmd.nation, cmd.x, cmd.y, cmd.toX - cmd.x, cmd.toY - cmd.y);
      // Told: a row in the ticker and History (R49a).
      world.out.emit(world.tick, EventKind.GodBreakthrough, cmd.nation, nearestCity(world, cmd.x, cmd.y), cmd.x, cmd.y);
      return Refusal.None;
    }
    case 'setAi': {
      const why = whyNoNation(world, cmd.nation);
      if (!why) world.nations.cols.aiOff[cmd.nation] = cmd.enabled ? 0 : 1;
      return why;
    }
    case 'launchNuke':
      return whyNoNation(world, cmd.nation) || launchNuke(world, cmd.nation, cmd.x, cmd.y, cmd.missile);
    case 'godMove':
      return godMove(world, cmd.ids, cmd.x, cmd.y, intervene);
    case 'battleResult':
      return battleResult(world, cmd);
    case 'seaBattleResult':
      return seaBattleResult(world, cmd);
    case 'godPancake':
      return godPancake(world, cmd.x, cmd.y, intervene);
    case 'godHalve':
      return godHalve(world, intervene);
    case 'godNuke':
      detonate(world, 0, cmd.thermonuclear ? 2 : 1, cmd.x, Math.min(world.cells.h - 0.5, Math.max(0.5, cmd.y)));
      return Refusal.None;
    case 'grantTech': {
      const why = whyNoNation(world, cmd.nation);
      if (why) return why;
      const techs = world.rules?.techs ?? [];
      const i = techs.findIndex((t) => t.id === cmd.tech);
      if (i < 0) return Refusal.NoSuch;
      // The tech and what it stands on, all of it.
      grantTechs(world, cmd.nation, techClosure(techs, [i]));
      return Refusal.None;
    }
    case 'grantWarheads': {
      const why = whyNoNation(world, cmd.nation);
      if (!why) {
        const h = world.warheads.get(cmd.nation) ?? { stock: 0, paid: 0 };
        h.stock = Math.max(0, Math.min(WARHEAD_MAX, h.stock + Math.floor(cmd.count)));
        world.warheads.set(cmd.nation, h);
      }
      return why;
    }
    case 'setNukes': {
      const why = whyNoNation(world, cmd.nation);
      if (!why) {
        if (cmd.allowed) world.nukesBanned.delete(cmd.nation);
        else world.nukesBanned.add(cmd.nation);
      }
      return why;
    }
    case 'reviveNation':
      return whyNotRevive(world, cmd.nation) || done(reviveOnCores(world, cmd.nation));
    case 'collapseNation': {
      const why = whyNotNation(world, cmd.nation) || whyNotKill(world, cmd.nation);
      if (!why) collapseNation(world, cmd.nation, true); // God Mode Kill: everything fragments
      return why;
    }
    case 'setUnrest':
      if (!(cmd.province > 0 && cmd.province < world.provinces.count)) return Refusal.NoSuch;
      world.provinces.unrest[cmd.province] = Math.max(0, Math.min(100, cmd.value));
      world.provinces.version++;
      return Refusal.None;
    case 'paintControl': {
      const why = whyNotNation(world, cmd.nation);
      if (!why) paintControl(world, cmd.nation, cmd.x, cmd.y, cmd.r, cmd.x2, cmd.y2);
      return why;
    }
    case 'leaveTrack':
      if (!world.track || world.track.ended) return Refusal.NoEffect;
      endTrack(world, TrackEnd.free);
      if (cmd.options) {
        // R83b: the options of 1938's form on the year's world, drawn from the second seed `endTrack` set; its size and
        // nations are the start's, and its second seed is spent.
        const { size: _s, nations: _n, after: _a, ...o } = cmd.options;
        applyGameOptions(world, o);
        if (o.heroes === 'on') placeHeroes?.(world);
      }
      return Refusal.None;
    case 'declareWar': {
      const why = whyNotWar(world, cmd.attacker, cmd.defender);
      callUp(world, declareWar(world, cmd.attacker, cmd.defender)); // a refused one has its event (`WarRejected`)
      return why;
    }
    case 'forceWar': {
      const why = forceWar(world, cmd.attacker, cmd.defender);
      if (why === Refusal.None) callUp(world, world.wars.between(cmd.attacker, cmd.defender)?.war);
      return why;
    }
    case 'forcePeace': {
      const war = world.wars.list.find((w) => w.id === cmd.war);
      if (!war) return Refusal.NoSuch;
      makePeace(world, war);
      return Refusal.None;
    }
    case 'createAlliance': {
      const all = [cmd.leader, ...cmd.members];
      for (const m of all) {
        const why = whyNotNation(world, m);
        if (why) return why;
      }
      if (all.some((m) => world.alliances.allianceOf(m) !== undefined)) return Refusal.InAlliance;
      if (!noWarAmong(world, all)) return Refusal.AtWar;
      const a = world.alliances.create(cmd.leader, cmd.members, cmd.nameKey, 50);
      if (!a) return Refusal.NoEffect;
      for (const m of a.members) world.out.emit(world.tick, EventKind.AllianceJoined, m, a.id, NaN, NaN);
      return Refusal.None;
    }
    case 'joinAlliance': {
      const a = world.alliances.list.find((x) => x.id === cmd.alliance);
      if (!a) return Refusal.NoSuch;
      const why = whyNotNation(world, cmd.nation);
      if (why) return why;
      if (world.alliances.allianceOf(cmd.nation) !== undefined) return Refusal.InAlliance;
      if (!canJoin(world, cmd.nation, a)) return Refusal.AtWar;
      if (!world.alliances.join(cmd.nation, a)) return Refusal.NoEffect;
      world.out.emit(world.tick, EventKind.AllianceJoined, cmd.nation, a.id, NaN, NaN);
      return Refusal.None;
    }
    case 'leaveAlliance':
      if (world.alliances.allianceOf(cmd.nation) === undefined) return Refusal.NoAlliance;
      leaveAlliance(world, cmd.nation);
      return Refusal.None;
    case 'setUnity': {
      const a = world.alliances.list.find((x) => x.id === cmd.alliance);
      if (!a) return Refusal.NoSuch;
      a.unity = Math.max(0, Math.min(100, cmd.value));
      return Refusal.None;
    }
    case 'setLoyalty': {
      const a = world.alliances.allianceOf(cmd.nation);
      if (!a) return Refusal.NoAlliance;
      a.loyalty[a.members.indexOf(cmd.nation)] = Math.max(0, Math.min(100, cmd.value));
      return Refusal.None;
    }
    case 'createPuppet': {
      const why = whyNotNation(world, cmd.overlord) || whyNotNation(world, cmd.subject);
      if (why) return why;
      if (cmd.overlord === cmd.subject) return Refusal.SameNation;
      return done(makePuppet(world, cmd.overlord, cmd.subject, cmd.autonomy), Refusal.Subject);
    }
    case 'releasePuppet':
      if (!world.nations.has(cmd.subject)) return Refusal.NoNation;
      if (world.nations.cols.overlord[cmd.subject] === 0) return Refusal.NoEffect;
      releasePuppet(world, cmd.subject);
      return Refusal.None;
    case 'setAutonomy': {
      const why = whyNoNation(world, cmd.subject);
      if (!why) world.nations.cols.autonomy[cmd.subject] = Math.max(0, Math.min(100, cmd.value));
      return why;
    }
    case 'setPuppetLoyalty': {
      const why = whyNoNation(world, cmd.subject);
      if (!why) world.nations.cols.loyalty[cmd.subject] = Math.max(0, Math.min(100, cmd.value));
      return why;
    }
    case 'renameNation': {
      const why = whyNoNation(world, cmd.nation);
      if (why) return why;
      const name = cmd.name.trim().slice(0, MAX_NAME);
      // The empty name gives back the scenario's name, or that of the province the nation was
      // founded in. A nation with neither keeps the name it has (PLAN 2.17e1).
      if (name === '' && cmd.nation > (world.rules?.namedNations ?? 0) && world.nations.cols.origin[cmd.nation] === 0) return Refusal.NoOtherName;
      if (name === '') world.names.delete(cmd.nation);
      else world.names.set(cmd.nation, name);
      world.namesVersion++;
      return Refusal.None;
    }
    case 'spawnRevolt':
      return done(forceRevolt(world, cmd.province));
    case 'spawnNation':
      return done(spawnNation(world, cmd.province, cmd.size) !== 0);
    case 'setIncomeBonus': {
      const why = whyNoNation(world, cmd.nation);
      if (!why) world.nations.cols.incomeBonus[cmd.nation] = Math.round(Math.max(-100, Math.min(100, cmd.value)));
      return why;
    }
    case 'setTraits': {
      const why = whyNotNation(world, cmd.nation);
      if (why) return why;
      if (traitsClash(cmd.mask)) return Refusal.TraitsClash;
      applyTraits(world, cmd.nation, cmd.mask);
      return Refusal.None;
    }
    case 'setPlayer': {
      const nc = world.nations.cols;
      const prev = world.settings.player;
      const why = cmd.nation === 0 ? Refusal.None : whyNotNation(world, cmd.nation);
      if (why) return why;
      // Control does not switch the AI off (ADR-759): its layers act as the player's boxes say,
      // every one but nuclear strikes at first. Released, a nation has all its AI back (a save
      // from before ADR-759 has the AI of the nation played off).
      if (prev !== 0 && world.nations.has(prev)) nc.aiOff[prev] = 0;
      if (cmd.nation !== prev) {
        world.playerAi = PLAYER_AI_DEFAULT;
        // The orders of the player's end with the control. What keeps a garrison at its place (`kept`, ADR-1411) is its scenario's, whoever
        // is played, and stays (ROADMAP R539); a replay's arrivals, kept for their stage, are free with the track that ends by this.
        for (const [id, o] of [...world.playerOrders]) if (world.track || o.kind !== PlayerOrderKind.kept) world.playerOrders.delete(id);
        world.frontOrders.clear();
        // The commanders the player sent somewhere go where they are of the most use again (ROADMAP R553b).
        for (const c of world.commanders ?? []) c.kept = 0;
      }
      world.settings.player = cmd.nation;
      return Refusal.None;
    }
    case 'setPlayerAi':
      world.playerAi = cmd.layers;
      return Refusal.None;
    case 'setFrontOrder': {
      if (cmd.nation === 0 || cmd.nation !== world.settings.player) return Refusal.NoSuch;
      const why = whyNotNation(world, cmd.target);
      if (why) return why;
      if (cmd.stance === FrontStance.auto) world.frontOrders.delete(cmd.target);
      else if (!world.wars.atWar(cmd.nation, cmd.target)) return Refusal.NoSuch;
      else world.frontOrders.set(cmd.target, { stance: cmd.stance, since: Math.floor(world.tick / 24) });
      callGarrisons(world);
      return Refusal.None;
    }
    case 'spawnCity':
      return done(spawnCity(world, cmd.x, cmd.y, cmd.name, cmd.size) !== 0);
    case 'removeCity':
      return done(removeCity(world, cmd.city), Refusal.NoSuch);
    case 'setCapital':
      return done(setCapital(world, cmd.nation, cmd.city));
    case 'setGold': {
      const why = whyNoNation(world, cmd.nation);
      if (!why) world.nations.cols.gold[cmd.nation] = cmd.value;
      return why;
    }
    case 'recolorNation': {
      const why = whyNotNation(world, cmd.nation);
      if (!why) world.nations.cols.color[cmd.nation] = Math.max(0, Math.min(0xffffff, Math.trunc(cmd.color)));
      return why;
    }
    case 'donateGold': {
      const why = whyNotNation(world, cmd.from) || whyNotNation(world, cmd.to);
      if (why) return why;
      if (cmd.from === cmd.to) return Refusal.SameNation;
      const g = world.nations.cols.gold;
      const amount = Math.min(Math.max(0, cmd.amount), Math.max(0, g[cmd.from]!));
      if (amount <= 0) return Refusal.NoEffect;
      g[cmd.from] = g[cmd.from]! - amount;
      g[cmd.to] = g[cmd.to]! + amount;
      return Refusal.None;
    }
    case 'setCore':
      return done(setCore(world, cmd.province, cmd.nation, cmd.on));
    case 'annexNation': {
      const why = whyNotNation(world, cmd.annexer) || whyNotNation(world, cmd.target);
      if (why) return why;
      return done(annexNation(world, cmd.annexer, cmd.target), Refusal.SameNation);
    }
    case 'setFlag': {
      const why = whyNoNation(world, cmd.nation);
      if (why) return why;
      if (cmd.runs.length === 0) world.flags.delete(cmd.nation);
      else {
        const px = decodeRunsU32(cmd.runs, FLAG_W * FLAG_H);
        if (!px) return Refusal.NoEffect;
        world.flags.set(cmd.nation, px);
      }
      world.flagsVersion++;
      return Refusal.None;
    }
    case 'editPaint': {
      // Land for a dead nation would be land of no living state: 0 (no nation) may be painted.
      const why = cmd.layer === 'nation' && cmd.value !== 0 ? whyNotNation(world, cmd.value) : Refusal.None;
      if (!why) paint(world, cmd.layer, cmd.tool, cmd.x, cmd.y, cmd.x2, cmd.y2, cmd.r, cmd.value, cmd.mask, cmd.stroke);
      return why;
    }
    case 'importLayer': {
      const values = decodeRuns(cmd.runs, world.cells.w * world.cells.h);
      if (!values) return Refusal.NoEffect;
      importLayer(world, cmd.layer, values);
      return Refusal.None;
    }
    case 'editUndo':
      undoEdit(world);
      return Refusal.None;
    case 'editRedo':
      redoEdit(world);
      return Refusal.None;
    case 'offerPeace':
      offerPeace(world, cmd.war, cmd.from);
      return Refusal.None;
    case 'askTerms': {
      const war = world.wars.list.find((w) => w.id === cmd.war);
      if (!war) return Refusal.NoSuch;
      if (!smallPeace(world, war) || !war.sides.some((s) => s[0] === cmd.from)) return Refusal.NoEffect;
      if (cmd.terms) war.asks = { by: cmd.from, ...cmd.terms };
      else delete war.asks;
      return Refusal.None;
    }
    case 'proposeAlliance':
      proposeAlliance(world, cmd.from, cmd.to);
      return Refusal.None;
    case 'setWarFightToDeath': {
      const war = world.wars.list.find((w) => w.id === cmd.war);
      if (!war) return Refusal.NoSuch;
      war.fightToDeath[cmd.side] = cmd.value;
      return Refusal.None;
    }
    default: {
      // Every kind has its case: one without does not compile (PLAN 2.12b).
      const unhandled: never = cmd;
      return unhandled;
    }
  }
}

/** Step 1 of §2.5: apply queued commands in arrival order, stamped with the current tick. */
export function applyPendingCommands(world: World): void {
  if (world.pending.length === 0) return;
  const queue = world.pending;
  world.pending = [];
  // A command may move, make or end a formation: where the blocks of those in contact stand is
  // worked out again from the state (`contactsOf`, `deployOf`; derived, not state).
  world.contacts = null;
  world.deployed = null;
  world.deployedBefore = null;
  queue.sort((a, b) => a.seq - b.seq);
  // The player's landings at sea the hour's orders take as one (ROADMAP R33b): judged for the whole click.
  landingOrders(world, queue.flatMap(({ cmd }) => (cmd.kind === 'moveFormation' && cmd.nation !== undefined ? [cmd] : [])));
  for (const { seq, cmd } of queue) {
    world.commandLog.push({ tick: world.tick, seq, cmd });
    // After the command's own events: which of the two it is, is known only then (PLAN 2.17a).
    // The controllers before a command that may end the track: what it changes stays as the track's occupations go back
    // (R84a, ADR-1060).
    const kept = world.track && !world.track.ended && cmd.kind !== 'leaveTrack' ? world.cells.controller.slice() : undefined;
    // The first intervention ends the historical track (R62j, SPEC §7.7): every command is a God Mode act, an editor
    // edit or the taking of a nation (a player's own orders come only after that). One refused changed nothing. An
    // order ends it before it is judged (ROADMAP R240, `applyCommand`'s `intervene`); any other command once it is
    // carried out.
    const end = kept ? (): void => endTrack(world, TrackEnd.intervention, kept) : undefined;
    const why = applyCommand(world, cmd, end);
    world.out.emit(world.tick, why === Refusal.None ? EventKind.CommandApplied : EventKind.CommandRefused, seq, why, NaN, NaN);
    if (why === Refusal.None) end?.();
  }
  // A division taken off its transports while others stay with them is told (ROADMAP R27c).
  tellLandingsLeft(world);
}

/** Advances the world by one tick using `systems` after command application. */
export function step(world: World, systems: readonly System[]): void {
  // What the historical track keeps for an hour is of the hour's own asking, not of a question asked between two
  // ticks (ROADMAP R237).
  world.track?.tickBegins();
  // A holder's last means of delivery lost in the tick is told (PLAN 7.37b3).
  const held = meansHeld(world);
  // A save from before ROADMAP R33b: its convoys made landings.
  migrateLegacyLandings(world);
  applyPendingCommands(world);
  // The historical track's events due by this hour (ROADMAP R62b): after the hour's commands, as they are.
  if (world.track) runTrack(world);
  // The risings of the scenario's start (ROADMAP R521), as the timeline's events.
  if (world.risings) runRisings(world);
  for (const s of systems) s(world);
  // The war of a rising that was put down in the hour ends with it (ROADMAP R527).
  if (world.risings) risenGone(world);
  // The borders' record (ROADMAP R143a): at a month's first hour, after its systems, the month's changes of owner.
  if (isMonthStart(world.startDay, world.tick)) world.borders.cut(world.tick);
  tellMeansLost(world, held);
  // A massing called off in the tick, told if its nation is not at war with the target by its end (ROADMAP R134).
  tellMassingsOff(world);
  world.tick++;
}
