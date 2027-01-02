/**
 * Land movement (PLAN 1.11, SPEC §4): `moveFormation` orders and the hourly movement system.
 *
 * An order stores origin cell, target cell, the index of the last path cell reached and the
 * fraction of the way to the next one, and its path: computed by `findRoute` from origin to
 * target when ordered, over the ground and its holders of that hour, and saved with the world
 * (`world.paths`; PLAN 3.4Rl: a path found again after a load would be one for the holders of
 * the hour of the load). Formations move along cell centres; the time to enter a
 * cell is step km × terrain move cost for the template's mobility ÷ (speed × MARCH_DUTY × the
 * template's own share of its speed on that ground, PLAN 3.3b).
 * A formation waits before a cell held by a nation it is at war with until the territory system
 * flips it, so armies advance with their front instead of running ahead of it; a formation on
 * the retreat (`systems/retreat.ts`) does not wait.
 * Water is impassable to land formations; crossing cells are walkable (straits). A target cell not
 * reachable from the formation (a coastal speck at map resolution) snaps to the nearest reachable
 * cell within TARGET_SNAP_CELLS; beyond that the order is rejected.
 * An order to a formation in the middle of a step leaves it where it stands (PLAN 3.5a1): its
 * path begins with that step, on along it or back to the nearer of its two cells (the further
 * one where the nearer is ground closed to it and the further is not, PLAN 3.12Ro).
 *
 * No march across a nation that is not in the war (PLAN 3.4Rl, ADR-149). A formation enters the
 * ground of its own bloc, of a nation it is at war with, of one that fights beside it, and
 * nobody's (`foreignTo`); the route goes round any other nation's, and the order is rejected
 * when there is no way round (for a long march: none by the provinces that have such ground). A formation that stands on such ground (a peace found it there)
 * walks on that holder's cells and out of them: the way home. A march whose next cell has
 * become such ground since the order ends before it (`MoveRejected`): at the cell it stands on,
 * or, in the middle of the step, by the walk back to the cell behind it (PLAN 3.7l, ADR-172; it
 * was set on that cell's middle, up to 1.25 cells in the hour). The walk back is a march of one
 * step, marked `HOME_BACK`; it ends as any march, and any order ends it.
 *
 * Nor over the ground of a foe whose front the historical track holds (ROADMAP R236, ADR-1163). No land of it is
 * taken while the hold stands, and a march that went onto it waited at the front for the hold's end (below: the
 * advance follows the front): on 23 November 1939 of the replay 155 of 269 marches. Its ground is closed to a way as
 * a third nation's is (`passageOf`, by `World.holdsPlan`: a hold, and no stage's days open between the two), and a
 * march under way whose next step is onto it is made again from the cell it stands on, or halts there. A formation
 * that stands on that foe's own ground walks on it as on any closed ground, and waits before its next cell: until the
 * day's first hour, when the track sets it down behind the line (ROADMAP R239, `setDownLeft` in `track.ts`). An order
 * sent while the track runs ends it before it is judged (ROADMAP R240, `applyCommand`'s `intervene`): no hold is left
 * to close the way.
 *
 * A path outlives a change of the ground (PLAN 3.7k, ADR-171): a paint of terrain, a map import
 * and a change of `loopingMap` leave `world.paths` alone. A step that the ground of now does not
 * allow (water ahead, a corner cut past new water, the seam of a map that loops no more) is not
 * taken: the formation is ordered to its target again from the cell behind it, and halts there
 * if there is no way. A path that is missing is found again from where the formation stands.
 *
 * Repatriation (daily at 00:00; critic B1, 2026-10-03): an idle formation standing on land held
 * by a nation outside its supply bloc that it is neither at war with nor fighting beside
 * (occupied land handed back at a peace, mostly) marches to the nearest cell its own nation controls within REPATRIATE_CELLS, or
 * with none there to its nation's spawn point; so does one idle on a crossing whose every exit is
 * such a nation's (shut in, PLAN 7.49b2, ADR-589), to the spawn point. Such formations used to
 * stay where the peace found them, out of supply, until attrition had killed them: most of an
 * army that had just won a war.
 *
 * The march home crosses any nation (PLAN 3.7h, ADR-169). This order, and no other, is routed
 * over all ground (`everywhere`), and the formation is marked (`formations.home`): its march does
 * not end before a third nation's cell, and it is
 * not fed on the way (but in the replay, below). Any other order takes the mark away, and so does the march's end. A
 * formation is set on its spawn point only where no land leads home (another landmass): it was
 * set there whenever the way crossed a second nation at peace with it, an army gone from one
 * place and standing in another, 80 times in a year of two seeds.
 *
 * The march home and an enemy's ground (PLAN 3.12Rk, ADR-222). It waited before an enemy's cell
 * as any march does, and no front came to it: the mark kept the AI off the formation for as long
 * as the war lasted (seed 77, three years: 112 marches home of 90 days or more, most of them
 * standing in a land their nation had since gone to war with). Now:
 * - its route keeps off the ground of the nations its own is at war with (`homeward`);
 * - on an enemy's ground (the war began while it crossed that land) it walks on over that
 *   enemy's cells and out of them, as a route from closed ground does, and takes no cell;
 * - before an enemy's cell that it would walk into, it is ordered home again from where it
 *   stands, round that ground; with no way round the march ends there and the mark with it: the
 *   formation is its nation's to order as any other, and the midnights after ask for a way again;
 * - no formation is set on its spawn point across a war: only where no land leads there.
 * The walk back (`HOME_BACK`) loses its mark before an enemy's cell too, and waits as any march.
 *
 * While the historical track steers (ROADMAP R251, ADR-1188) only the timeline makes such a formation, by a peace, a birth
 * or a transfer. It is fed where it stands and on its way (`supplySystem`), a march the AI ordered before ends unless it
 * leads to where a network feeds it, and the way home is to its nation's nearest cell on its own network; with none in
 * reach over land, or a war across its way, it is set on its spawn point at once. The march was unfed and had no longest
 * way: the French, Belgian and Dutch armies of Korea walked home through China from July 1953 and lost a million men on
 * it that year, and South Africa's divisions at Hong Kong set out for Pretoria on foot in May 1961.
 */
import { worksAt, shutTo } from '../fortresses';
import { EventKind, RejectReason } from '../../shared/events';
import { atan2 } from '../core/dmath';
import { Mobility, MOVE_COST, stepKm, type JoinRuns, type MobilityId, type NavGrid, type Passage, type WideLinks } from '../nav/grid';
import { exitsOf } from '../nav/crossings';
import { piecesOf } from '../nav/pieces';
import { nearestCellWhere } from '../data/ownership';
import { dropRuns, findDirectRoute, findRoute, JOIN_PROBE, joinedKept, mayReach, nodeGroups, type ProvinceGraph } from '../nav/provinceGraph';
import { isDayStart } from '../../shared/calendar';
import { isLand } from '../../shared/terrain';
import { BorderAct, Domain, FlipCause, navOf, portSeaOf, type TemplateRule, type World } from '../world';
import { carrying, landingOf, near, neutralLanding, transportsPort, tryLanding } from './amphibious';
import { bindDivision, chooseTransports, detachDivision, escortConvoy, inLanding, LandingState, landingOfDivision, ownPort, sameLandingAs } from './landings';
import { AT_PORT_CELLS } from './navalCombat';
import { noteMove, wrapDx } from './elements';
import { defenceOf, frontNeighbours, GARRISON, PRESSURE_RADIUS, takerOf } from './territory';
import { spawnPoint } from './production';
import { orderSail, sailStep } from './sail';
import { blocOf, netFeeds } from './supply';
import { crossable } from '../warfare';
import { FALLOUT_SLOW, falloutAt } from './nuclear';
import { Rails } from '../railways';

/** Share of each hour a formation marches (rest, forming up, roads): infantry ≈ 29 km/day. */
export const MARCH_DUTY = 0.3;
/**
 * The share of its speed a formation that moves on engines keeps with no supply (PLAN 3.2b):
 * between that and all of it by its supply level. A panzer division of 1938 (12 km/h, the pace
 * of its motorised infantry) goes at 3 without fuel, behind a rifle division's 4. A formation with a manoeuvre element on foot goes at that
 * element's pace, fuel or none.
 */
export const DRY_SPEED = 0.25;
/** A target cell unreachable from the formation snaps to a reachable one within this many cells. */
export const TARGET_SNAP_CELLS = 3;
export const REPATRIATE_CELLS = 80;
/** `formations.home` of a march home (ADR-169), and of the walk back from a step that was barred (ADR-172). */
export const HOME_MARCH = 1;
export const HOME_BACK = 2;

/**
 * Whether `holder`'s ground is foreign to `nation`'s formations: a holder that is not of its
 * supply bloc, not at war with it and not fighting beside it. They do not march onto it, and
 * one that stands there idle is sent home.
 */
export function foreignTo(world: World, nation: number, holder: number): boolean {
  return holder !== 0 && holder !== nation && blocOf(world, holder) !== blocOf(world, nation) && !world.wars.atWar(nation, holder) && !world.wars.sameSide(nation, holder);
}

/**
 * The ground a nation's formations may be routed over at this hour (`Passage`). Who orders many
 * formations at once makes it once and hands it to each order. `shared`: the passages made in
 * this hour by whoever asks for several nations, by the holders that are open; a nation with
 * the same ones gets the same object (PLAN 3.5b).
 */
export function passageOf(world: World, nation: number, shared?: Map<string, Passage>): Passage {
  const ok = new Uint8Array(world.nations.highWater + 1).fill(1);
  // Over the land of its side's leagues too, in a time that had them (ROADMAP R526).
  const through = world.warfare ? crossable(world, nation) : undefined;
  world.nations.forEach((m) => {
    // Nor over the ground of a foe whose front the historical track holds (ROADMAP R236): none of it is taken while the
    // hold stands, and a march onto it would wait at the front for the hold's end.
    if ((foreignTo(world, nation, m) && !through?.has(m)) || world.holdsPlan(nation, m)) ok[m] = 0;
  });
  // Nor over a border that is closed from an ally's land (ROADMAP R265b, R244b): a way to a foe the nation is free
  // against goes by another border.
  const borders = world.steered ? closedBorders(world, nation, ok) : undefined;
  // Nor through the works of an enemy's fortress, in a time of them (ROADMAP R528).
  const works = world.forts?.closedTo(world, nation);
  const key = ok.join('');
  const sharedKey = shared === undefined ? key : `${key}${borders === undefined ? '' : `|${pairsOf(borders)}`}${works === undefined ? '' : `#${[...works.shut].join()}`}`;
  const made = shared?.get(sharedKey);
  if (made) return made;
  const pass = passageWith(world, ok, nodeParts(world, ok, key));
  if (borders !== undefined) {
    pass.borders = borders;
    pass.holdersOf = openHolders(world, ok);
  }
  if (works !== undefined) pass.works = works;
  shared?.set(sharedKey, pass);
  return pass;
}

/**
 * The borders a nation's ways do not cross though the ground beyond is open to it (`Passage.borders`; ROADMAP R265b,
 * ADR-1195): from the land of an ally in its war with a foe onto that foe's, the two held off from each other by the
 * historical track and no stage's days open between them (`World.closed`: on that ally's land a formation stands for
 * the ally). undefined for none.
 */
function closedBorders(world: World, nation: number, ok: Uint8Array): Uint8Array | undefined {
  let made: Uint8Array | undefined;
  world.nations.forEach((m) => {
    if (ok[m] !== 1 || !world.wars.atWar(nation, m)) return;
    world.nations.forEach((h) => {
      if (h === nation || h === m || !world.wars.together(nation, h, m) || !world.holdsPlan(h, m)) return;
      made ??= new Uint8Array(ok.length * ok.length);
      made[h * ok.length + m] = 1;
    });
  });
  return made;
}

/** The pairs a `Passage.borders` closes, as a key. */
function pairsOf(borders: Uint8Array): string {
  let key = '';
  for (let i = 0; i < borders.length; i++) if (borders[i] === 1) key += `${i},`;
  return key;
}

/** `Passage.holdersOf`: the open holders of each node, ascending, read as a node is first asked. */
function openHolders(world: World, ok: Uint8Array): (node: number) => readonly number[] {
  let by: Map<number, number[]> | undefined;
  const none: number[] = [];
  return (node) => {
    if (by === undefined) {
      by = new Map();
      for (const k of world.heldByNode().keys()) {
        if (ok[k % 65536] !== 1) continue;
        const a = Math.floor(k / 65536);
        const list = by.get(a);
        if (list) list.push(k % 65536);
        else by.set(a, [k % 65536]);
      }
      for (const list of by.values()) list.sort((p, q) => p - q);
    }
    return by.get(node) ?? none;
  };
}

/**
 * A passage on its nodes' parts, with `joined` where it is known and holds (PLAN 7.1i): it is
 * of the parts' `open` and `shut` and of which cells are open, so it is judged by each cell that
 * has gone from an open holder to a closed one or back since (`World.flipLog`; a cell between two
 * open holders, or two closed ones, is as open before as after): by the runs the walk kept
 * (`joinedKept`, PLAN 7.30c2, ADR-524), and undone by any such flip where none are kept.
 */
function passageWith(world: World, ok: Uint8Array, parts: NodeParts): Passage {
  const now = world.flipLogBase + world.flipLog.length;
  let judged = false;
  if (parts.joined !== undefined) {
    if (parts.flips < world.flipLogBase) dropJoined(parts);
    else {
      const { flipLog: log, flipCells: cells } = world;
      const runs = parts.runs !== undefined && !parts.runs.dropped ? parts.runs : undefined;
      const nav = runs !== undefined ? navOf(world) : undefined;
      for (let k = parts.flips - world.flipLogBase; k < log.length; k++) {
        const from = Math.floor(log[k]! / 65536);
        if (ok[from] === ok[log[k]! - from * 65536]) continue;
        if (runs === undefined || !joinedKept(nav!.grid, nav!.graph, parts.open, parts.shut, parts.joined, runs, cells[k]!, ok[from] !== 1)) {
          dropJoined(parts);
          break;
        }
        judged = true;
      }
    }
  }
  // `wideLinked`'s walk is of which cells are open: any flip between an open and a closed holder
  // undoes it (PLAN 7.157), and that over the parts of the provinces (`piecesOf`, ROADMAP R565).
  if (parts.link !== undefined || parts.finer !== undefined) {
    let undone = parts.flips < world.flipLogBase;
    const log = world.flipLog;
    for (let k = parts.flips - world.flipLogBase; !undone && k < log.length; k++) {
      const from = Math.floor(log[k]! / 65536);
      undone = ok[from] !== ok[log[k]! - from * 65536];
    }
    if (undone) parts.link = parts.finer = undefined;
  }
  parts.flips = now;
  const { open, shut, group, wide, joined, link } = parts;
  const pass: Passage = { ok, holder: world.cells.controller, open, group, shut, wide, keep: parts, ...(joined ? { joined } : {}), ...(link ? { link } : {}) };
  if (judged && joined !== undefined) JOIN_PROBE.kept?.(pass);
  return pass;
}

function dropJoined(parts: NodeParts): void {
  parts.joined = undefined;
  if (parts.runs !== undefined) dropRuns(parts.runs);
  parts.runs = undefined;
}

/** What a passage has by node: of the graph and the keys of `heldByNode` alone (`nodeParts`). */
interface NodeParts {
  /** `World.heldKeys` when made. */
  keys: number;
  open: Uint8Array;
  shut: Uint8Array;
  group: Int32Array;
  wide: Int32Array;
  /**
   * `wideJoined`'s answer once a passage on these parts has asked it, and the count of
   * `World.flipLog` when it was last known to hold (`passageWith`).
   */
  joined?: Int32Array | undefined;
  flips: number;
  /** What the walk of `joined` saw of the runs, and the flips judged since (PLAN 7.30c2). */
  runs?: JoinRuns | undefined;
  /**
   * What `wideLinked` has walked on a passage of these parts (PLAN 7.157): kept for the passages
   * after it while no cell has gone from an open holder to a closed one or back (`passageWith`).
   */
  link?: WideLinks | undefined;
  /** The same over the parts of the provinces, as a passage of theirs (`piecesOf`, ROADMAP R565), kept as long. */
  finer?: Passage | undefined;
  /**
   * The coarse routes over open nodes asked on these parts (`coarseRoute`, by mobility and ends;
   * PLAN 1.42h): a route is of `open` and `shut` alone, so it is kept while they are.
   */
  coarse: Map<number, number[] | null>;
}
/** By world, the node parts last made for each set of open holders (`Passage.ok` as a string). */
const NODE_PARTS = new WeakMap<World, { graph: ProvinceGraph; parts: Map<string, NodeParts> }>();
/** The most sets of open holders kept by a world; more, and all are dropped. */
const NODE_PARTS_KEPT = 256;
/** The most coarse routes kept by one set of parts (`NodeParts.coarse`); more, and they are dropped. */
const COARSE_KEPT = 4096;
/** Parts behind by more bumps of `World.heldKeys` than this are made afresh, not patched. */
const NODE_PARTS_PATCH = 256;

/**
 * A passage's parts by node (PLAN 7.1g): `open` and `shut` come from the keys of `heldByNode`,
 * and are the same while `World.heldKeys` is; `group` is the same while `open` is, and what
 * `wideNode` answers (`wide`) while `open` and `shut` are. So they are kept between hours, and
 * made again only as far as the keys have changed them: the nodes of the bumps since
 * (`World.heldLog`) are asked again. What a passage learns of its cells is not kept (each passage
 * is a new object: `pocketOf`'s marks), but for `joined` (PLAN 7.1i, `passageWith`).
 */
function nodeParts(world: World, ok: Uint8Array, key: string): NodeParts {
  const graph = navOf(world).graph;
  const held = world.heldByNode();
  let kept = NODE_PARTS.get(world);
  if (kept?.graph !== graph) NODE_PARTS.set(world, (kept = { graph, parts: new Map() }));
  const was = kept.parts.get(key);
  const keys = world.heldKeys;
  if (was?.keys === keys) return was;
  let open: Uint8Array;
  let shut: Uint8Array;
  let sameOpen = false;
  let sameShut = false;
  const patched = was !== undefined && was.keys >= world.heldLogBase && keys - was.keys <= NODE_PARTS_PATCH;
  if (patched) {
    open = was.open.slice();
    shut = was.shut.slice();
    sameOpen = sameShut = true;
    const log = world.heldLog;
    for (let k = was.keys - world.heldLogBase; k < keys - world.heldLogBase; k++) {
      const a = log[k]!;
      let o = 0;
      let x = 0;
      for (let h = 0; h < ok.length && (o === 0 || x === 0); h++) {
        if (!held.has(a * 65536 + h)) continue;
        if (ok[h] === 1) o = 1;
        else x = 1;
      }
      if (open[a] !== o) sameOpen = false;
      if (shut[a] !== x) sameShut = false;
      open[a] = o;
      shut[a] = x;
    }
  } else {
    open = new Uint8Array(graph.nodeCount);
    shut = new Uint8Array(graph.nodeCount);
    for (const k of held.keys()) (ok[k % 65536] === 1 ? open : shut)[Math.floor(k / 65536)] = 1;
    if (was !== undefined) {
      sameOpen = sameBytes(was.open, open);
      sameShut = sameBytes(was.shut, shut);
    }
  }
  // `joined` is of the cells too: kept only where they were all written by `setController`
  // since (a patch, not a count again), and checked by the flips when a passage is made.
  const same = was !== undefined && sameOpen && sameShut;
  const parts: NodeParts = {
    keys,
    open,
    shut,
    group: was !== undefined && sameOpen ? was.group : nodeGroups(graph, open),
    wide: same ? was.wide : new Int32Array(graph.nodeCount),
    joined: same && patched ? was.joined : undefined,
    flips: same && patched ? was.flips : -1,
    runs: same && patched ? was.runs : undefined,
    link: same && patched ? was.link : undefined,
    finer: same && patched ? was.finer : undefined,
    coarse: same && was.coarse.size < COARSE_KEPT ? was.coarse : new Map(),
  };
  // Runs not carried over judge nothing more: their place among the kept is freed.
  if (was?.runs !== undefined && parts.runs === undefined) dropRuns(was.runs);
  if (was === undefined && kept.parts.size >= NODE_PARTS_KEPT) kept.parts.clear();
  kept.parts.set(key, parts);
  return parts;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/**
 * The ground of a march home (ADR-169): every holder's but that of a nation its own is at war
 * with (PLAN 3.12Rk, ADR-222). No order of an AI or a player has it, but for one from a piece of land shut in (`marchHome`,
 * ROADMAP R565), and that without the straits (`dry`). With no war it is the ground without its provinces, as it was: the route is searched beyond their corridor.
 */
export function homeward(world: World, nation: number, dry = false): Passage {
  const ok = new Uint8Array(world.nations.highWater + 1).fill(1);
  if (dry) ok[0] = 0; // the straits are nobody's
  let wars = false;
  world.nations.forEach((m) => {
    if (!world.wars.atWar(nation, m)) return;
    ok[m] = 0;
    wars = true;
  });
  if (!wars) return { ok, holder: world.cells.controller };
  const pass = passageWith(world, ok, nodeParts(world, ok, ok.join('')));
  // From an enemy's land, out of which it walks: through no fortress of theirs (ROADMAP R554).
  const works = world.forts?.closedTo(world, nation);
  if (works !== undefined) pass.works = works;
  return pass;
}

/** Where a formation stands in a cell of its path: the middle, or the cell's land point (PLAN 2.9a). */
function centre(world: World, cell: number): [number, number] {
  return world.cellPoint(cell);
}

/**
 * Where a formation is that has done `frac` of the step from the cell `a` to its neighbour `b`,
 * and the way it faces: on the straight line between the two cells' points; or, where that
 * line is not clear of the fine mask's water, on the step's way over land (`World.stepWay`,
 * PLAN 4.1d2), as far along its length as `frac` says. The step's time is the same either way.
 * The step from `b` to `a` is the same line walked back.
 */
export function stepPlace(world: World, a: number, b: number, frac: number): [number, number, number] {
  const w = world.cells.w;
  const way = world.stepWay(a, b);
  let ax: number, ay: number, bx: number, by: number, t: number;
  if (way) {
    const n = way.length / 3;
    const back = a > b;
    const at = (back ? 1 - frac : frac) * way[3 * n - 1]!;
    let i = 1;
    while (i < n - 1 && way[2 * n + i]! < at) i++;
    const from = way[2 * n + i - 1]!;
    const u = (at - from) / (way[2 * n + i]! - from);
    [ax, ay, bx, by, t] = back ? [way[2 * i]!, way[2 * i + 1]!, way[2 * i - 2]!, way[2 * i - 1]!, 1 - u] : [way[2 * i - 2]!, way[2 * i - 1]!, way[2 * i]!, way[2 * i + 1]!, u];
  } else {
    [ax, ay] = centre(world, a);
    [bx, by] = centre(world, b);
    t = frac;
    // A step across the seam of a looping map goes the short way: its two ends are a map
    // apart in x. (Not "more than 1 apart": that was the seam's mark while every place was a
    // cell's middle. Two neighbouring cells' land points can be 1.9 apart, and the step was
    // then walked round the world: PLAN 2.11i.)
    if (bx - ax > w / 2) bx -= w;
    else if (ax - bx > w / 2) bx += w;
  }
  const x = ax + (bx - ax) * t;
  return [x < 0 ? x + w : x >= w ? x - w : x, ay + (by - ay) * t, atan2(by - ay, bx - ax)];
}

/**
 * Path of a moving formation. One that is missing (a save from before PLAN 3.4Rl) is found
 * again on the holders of now, from the cell the formation stands in: the steps it had counted
 * were along the path that is gone (PLAN 3.7k), so they begin again with the new one.
 */
export function formationPath(world: World, id: number): Int32Array | null {
  let p = world.paths.get(id);
  if (p) return p;
  const f = world.formations.cols;
  const rule = world.rules?.templates[f.template[id]!];
  if (!rule) return null;
  const nav = navOf(world);
  const from = Math.floor(f.y[id]!) * world.cells.w + Math.floor(f.x[id]!);
  const route = findRoute(nav.grid, nav.graph, rule.mobility as MobilityId, from, f.targetCell[id]!, f.home[id] === HOME_MARCH ? homeward(world, f.nation[id]!) : passageOf(world, f.nation[id]!));
  if (!route) return null;
  p = Int32Array.from(route.cells);
  f.originCell[id] = from;
  f.pathStep[id] = 0;
  f.stepFrac[id] = 0;
  world.paths.set(id, p);
  return p;
}

/**
 * Whether the step from the cell `a` to its neighbour `b` on a path can be taken on the ground
 * of now (PLAN 3.7k): `b` is no water, a diagonal step cuts no corner past water (as `findPath`
 * has it), and the step does not cross the seam of a map with edges.
 */
function stepOpen(grid: NavGrid, costRow: Float64Array, a: number, b: number): boolean {
  const { w, terrain } = grid;
  const passable = (c: number): boolean => Number.isFinite(costRow[terrain[c]!]!);
  if (!passable(b)) return false;
  const ax = a % w;
  const bx = b % w;
  if (ax === bx) return true;
  if (Math.abs(bx - ax) > 1 && !grid.wrapX) return false;
  return a - ax === b - bx || (passable(a - ax + bx) && passable(b - bx + ax));
}

/**
 * The cell an order from the cell `origin` to the cell (tx, ty) goes to: the target itself, or,
 * for one on a coastal speck or across a sea with no strait, the nearest cell of the origin's
 * landmass within TARGET_SNAP_CELLS (-1: none, and the order is refused). With `mayReach` it
 * is what `orderMove` asks before it searches; the operational AI asks the same before it
 * allots (PLAN 3.5b).
 */
export function snapTarget(world: World, origin: number, tx: number, ty: number): number {
  const grid = navOf(world).grid;
  const comp = grid.component;
  const { w, h } = world.cells;
  const from = comp[origin]!;
  const target = ty * w + tx;
  if (from !== 0 && comp[target] === from) return target;
  // By landmass and then target: the land does not change, and a planner asks again every day. Two
  // maps of small integers (PLAN 7.111): one key of landmass × cells went past them, and its lookup
  // was the function's time.
  let byLand = SNAPS.get(grid);
  if (!byLand) SNAPS.set(grid, (byLand = new Map()));
  let snaps = byLand.get(from);
  if (!snaps) byLand.set(from, (snaps = new Map()));
  let to = snaps.get(target);
  if (to === undefined) snaps.set(target, (to = nearestCellWhere((k) => comp[k] !== 0 && comp[k] === from, tx + 0.5, ty + 0.5, w, h, world.atSize(TARGET_SNAP_CELLS), world.settings.loopingMap)));
  return to;
}
const SNAPS = new WeakMap<object, Map<number, Map<number, number>>>();

/**
 * Applies a move order; returns false (and emits MoveRejected) when no land route exists that
 * keeps off the ground of nations outside the formation's wars.
 */
/** Whether (`x`, `y`) is land of another land component than land formation `id` stands on (PLAN 4.5a). */
export function overSea(world: World, id: number, x: number, y: number): boolean {
  const w = world.cells.w;
  return overSeaFrom(world, Math.floor(world.formations.cols.y[id]!) * w + Math.floor(world.formations.cols.x[id]!), x, y);
}

/** Whether (`x`, `y`) is land of another land component than cell `from` (`overSea` of a formation standing there). */
export function overSeaFrom(world: World, from: number, x: number, y: number): boolean {
  const { w, h } = world.cells;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || tx >= w || ty < 0 || ty >= h) return false;
  const comp = navOf(world).grid.component;
  const here = comp[from]!;
  const there = comp[ty * w + tx]!;
  return here !== 0 && there !== 0 && here !== there;
}

/** Where the formations of a nation march at this hour, on one landmass. */
export interface Ways {
  /** Whether the ground is open to them. */
  open: (c: number) => boolean;
  /** Whether a way over open ground leads from one cell to another; from ground that is closed, which they are on their way home from, it is taken that one does. */
  lead: (from: number, to: number) => boolean;
  /** Whether the player's order from one to the other is a march home that leads there: in a time of battles, between two lands of their own (`apartFrom`, `marchHome`). */
  home: (from: number, to: number) => boolean;
}

/**
 * The ways of `nation` (ROADMAP R570). In a time of battles they are told to the cell (`piecesOf`): its states lie in patches, and the parts of its provinces are told apart as the world opens. Else by
 * the provinces, as the search itself asks first (`mayReach`): those parts would take up to a second to tell apart, at the first move of the cursor.
 */
export function waysOf(world: World, nation: number): Ways {
  const { grid, graph } = navOf(world);
  const pass = passageOf(world, nation);
  const open = (c: number): boolean => pass.ok[pass.holder[c]!] === 1;
  if (!world.warfare) return { open, lead: (from, to) => mayReach(grid, graph, from, to, pass), home: () => false };
  const pieceAt = piecesOf(grid, graph, pass);
  /** By piece of land and goal, whether the march home of the first asked of it leads there: hundreds may stand on one. */
  const homes = new Map<number, boolean>();
  let over: Passage | undefined;
  return {
    open,
    lead: (from, to) => !open(from) || pieceAt(from) === pieceAt(to),
    home: (from, to) => {
      if (pass.holder[from] !== nation || pass.holder[to] !== nation) return false;
      const key = pieceAt(from) * grid.w * grid.h + to;
      let leads = homes.get(key);
      if (leads === undefined) {
        const way = findDirectRoute(grid, graph, Mobility.foot, from, to, (over ??= homeward(world, nation, true)), longestWay(world, from, to));
        homes.set(key, (leads = way !== null && way !== 'long'));
      }
      return leads;
    },
  };
}

/**
 * Whether who of `nation` stands on cell `from` comes to (`x`, `y`) by ship, for a player's order and its hint: to land of another landmass, or to a coast that is open to him and that no march leads
 * to, nor one home, if there is a port of his that he comes to (ROADMAP R570: Algiers and Marseilles are one landmass by the Strait of Gibraltar, with Morocco and Spain between). The AI's ferries go by landmass (`overSeaFrom`). `ways`: for
 * who asks for many.
 */
export function bySea(world: World, nation: number, from: number, x: number, y: number, ways = (): Ways => waysOf(world, nation)): boolean {
  if (overSeaFrom(world, from, x, y)) return true;
  const { w, h } = world.cells;
  const [tx, ty] = [Math.floor(x), Math.floor(y)];
  if (tx < 0 || tx >= w || ty < 0 || ty >= h) return false;
  const to = ty * w + tx;
  const land = navOf(world).grid.component;
  if (land[from] === 0 || land[to] === 0) return false;
  const its = ways();
  return its.open(to) && !its.lead(from, to) && !its.home(from, to) && landingOf(world, to) !== null && world.ports.some((_, i) => ownPort(world, nation, from, i, its));
}

/**
 * The AI's way to a front (PLAN 1.42h, the user's decision of 2026-10-15, ADR-422): an order of
 * `orderMove`'s `direct` is refused (`RejectReason.LongWay`) where its way is longer than this
 * times the straight line, in steps of cells, or than this times LONG_WAY_FLOOR_CELLS. Seed 99's
 * first year: 6 of 10,789 orders of the AI over 8 cells or more went more than four times the
 * straight line; seed 5303's fifth: 40 of 1,501, ways of some 890 cells for 40 to 55.
 */
export const LONG_WAY = 4;
/** The straight line below which a way is held to LONG_WAY times this instead, in cells of the map's default size. */
export const LONG_WAY_FLOOR_CELLS = 16;
/** How long a way from cell `a` to cell `b` may be, in steps of cells, for a march held to LONG_WAY. */
function longestWay(world: World, a: number, b: number): number {
  const w = world.cells.w;
  let dx = Math.abs((a % w) - (b % w));
  if (world.settings.loopingMap && dx > w / 2) dx = w - dx;
  return LONG_WAY * Math.max(dx, Math.abs(Math.floor(a / w) - Math.floor(b / w)), world.atSize(LONG_WAY_FLOOR_CELLS));
}
/** The last `orderMove` was refused for its way's length (`LongWay`). */
let refusedLong = false;
export const wasLong = (): boolean => refusedLong;

/**
 * `byPort` (PLAN 4.9b): an order over the sea from where no transports wait marches to the nearest
 * port of its land with transports that have room (`transportsPort`), and the order is kept
 * (`world.seaBound`) for the amphibious system to embark it there. `call` (a player's order,
 * ROADMAP R17): the order goes by a convoy instead (`seaConvoy`). Any order taken ends an order kept
 * so; a refused one leaves it (ROADMAP R24a).
 */
export function orderMove(world: World, id: number, x: number, y: number, pass?: Passage, byPort = false, direct = false, call = false, escort = false): boolean {
  // The player's transports of a landing, or carrying anyone, sail with it alone (ROADMAP R31a; critic
  // run 42, R42-N3: sent onto the Channel, they stood there with the one aboard, which took no order).
  if (call && world.formations.has(id) && world.isFleet(id) && (inLanding(world, id) || carrying(world, id))) {
    world.out.emit(world.tick, EventKind.MoveRejected, id, world.formations.cols.nation[id]!, RejectReason.Convoy, NaN);
    return false;
  }
  // A refused order leaves the one before it standing (ROADMAP R24a).
  const bound = world.seaBound.get(id);
  const keep = (): false => {
    if (bound !== undefined) world.seaBound.set(id, bound);
    return false;
  };
  const l = landingOfDivision(world, id);
  if (l) {
    // For the landing it has (ROADMAP R23b, R23e), or one this hour's orders made so (`landingOrders`): it stands. A
    // landing turned back is only those aboard (ROADMAP R55a; critic run 56, R56-B1: 324, left at Rome for the next
    // voyage, was ordered by the cancel to where it stood, Rome's port, the landing's way home, and stayed in it for
    // good): one ashore takes its order and leaves it.
    const returning = l.state === LandingState.returning;
    const stands = !returning || world.embarked.has(id);
    if (stands && sameLandingAs(world, l, x, y)) return true;
    if (stands && returning && l.then === Math.floor(y) * world.cells.w + Math.floor(x)) return true;
    // Aboard at sea it takes no order of its own: a landing at sea is ordered as one (ROADMAP R33b, R33c).
    if (world.embarked.has(id)) {
      refusedLong = false;
      // Of several: told to order the whole landing. Alone, it is the whole landing (`landingOrders`): why that failed.
      const target = Math.floor(y) * world.cells.w + Math.floor(x);
      // To the sea: why, at the click (critic run 44, R44-B2: taken as a cancel, refused a day later).
      const why = !isLand(world.cells.terrain[target]!) ? RejectReason.OpenSea : l.divisions.size > 1 ? RejectReason.AtSea : !landingOf(world, target) ? RejectReason.NoLanding : neutralLanding(world, l.nation, target) ? RejectReason.Neutral : RejectReason.NoSeaWay;
      world.out.emit(world.tick, EventKind.MoveRejected, id, world.formations.cols.nation[id]!, why, NaN);
      return false;
    }
    // Ashore (marching to its port, or there): it leaves its landing for the order; refused, it is back in it.
    const back = detachDivision(world, id);
    if (orderAshore(world, id, x, y, pass, byPort, direct, call, escort)) {
      world.landingsLeft.push([id, l.id]);
      return true;
    }
    back();
    return false;
  }
  if (!world.embarked.has(id)) return orderAshore(world, id, x, y, pass, byPort, direct, call, escort) || keep();
  // Aboard transports it takes no order (PLAN 4.5a).
  refusedLong = false;
  world.out.emit(world.tick, EventKind.MoveRejected, id, world.formations.cols.nation[id]!, RejectReason.Aboard, NaN);
  return false;
}

/** `orderMove` of a formation not aboard. */
function orderAshore(world: World, id: number, x: number, y: number, pass: Passage | undefined, byPort: boolean, direct: boolean, call: boolean, escort: boolean): boolean {
  world.seaBound.delete(id);
  refusedLong = false;
  // A fleet sails (PLAN 4.2c): its order is its own.
  if (world.formations.has(id) && world.isFleet(id)) return orderSail(world, id, x, y);
  if (call && world.formations.has(id)) {
    const c = world.formations.cols;
    const w = world.cells.w;
    const nation = c.nation[id]!;
    if (bySea(world, nation, Math.floor(c.y[id]!) * w + Math.floor(c.x[id]!), x, y)) return seaConvoy(world, id, x, y, pass, escort);
    // From one land of its nation to another with a state at peace between, in a time of battles, a player's order is a march home, over that state's (ROADMAP R565).
    if (apartFrom(world, id, x, y)) return marchHome(world, id, Math.floor(y) * w + Math.floor(x), homeward(world, nation, true));
  }
  const over = world.formations.has(id) && overSea(world, id, x, y);
  // To another land: by sea, from a port its nation holds with transports there (PLAN 4.5a). With
  // none, a march as before (a target by the coast may snap to this land); refused, it says why
  // the sea was refused (PLAN 4.9a).
  const sea = over ? tryLanding(world, id, x, y) : RejectReason.NoRoute;
  if (sea === 0) return true;
  if (byPort && (sea === RejectReason.NoPort || sea === RejectReason.NoTransports)) {
    const port = transportsPort(world, id);
    const w = world.cells.w;
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    if (port >= 0) {
      const at = world.ports[port]!.cell;
      if (order(world, id, (at % w) + 0.5, Math.floor(at / w) + 0.5, pass, 0, sea)) {
        world.seaBound.set(id, ty * w + tx);
        return true;
      }
      return false;
    }
    // No port of its land has transports for it: that is why where its nation holds one there.
    return order(world, id, x, y, pass, 0, transportsPort(world, id, false) >= 0 ? RejectReason.NoTransports : RejectReason.NoPort);
  }
  return order(world, id, x, y, pass, 0, sea, direct);
}

/**
 * A player's order over the sea (ROADMAP R17a, R17b, R33b): it joins or makes a landing (`chooseTransports`,
 * `bindDivision`), and marches to its port, or stands there already. With no landing at the target, or no
 * transports, refused as before; and where the target or the landing is the ground of a nation outside its
 * wars (`RejectReason.Neutral`, ROADMAP R20).
 */
function seaConvoy(world: World, id: number, x: number, y: number, pass: Passage | undefined, escort: boolean): boolean {
  const c = world.formations.cols;
  const w = world.cells.w;
  const target = Math.floor(y) * w + Math.floor(x);
  if (!landingOf(world, target)) {
    world.out.emit(world.tick, EventKind.MoveRejected, id, c.nation[id]!, RejectReason.NoLanding, NaN);
    return false;
  }
  // Not onto the ground of a nation outside its wars (ROADMAP R20): a land march is refused there,
  // and a division landed there would be sent home at the next day start (`repatriationSystem`).
  if (neutralLanding(world, c.nation[id]!, target)) {
    world.out.emit(world.tick, EventKind.MoveRejected, id, c.nation[id]!, RejectReason.Neutral, NaN);
    return false;
  }
  const a = chooseTransports(world, id, target);
  if (!a) return order(world, id, x, y, pass, 0, transportsPort(world, id, false, true) >= 0 ? RejectReason.NoTransports : RejectReason.NoPort);
  const port = world.ports[a.port]!;
  const here = Math.floor(c.y[id]!) * w + Math.floor(c.x[id]!);
  const r = world.atSize(AT_PORT_CELLS);
  if (near(world, here, port.cell, r) || near(world, here, portSeaOf(world)[a.port]!, r)) {
    c.moving[id] = 0;
    c.home[id] = 0;
    world.paths.delete(id);
  } else if (!order(world, id, (port.cell % w) + 0.5, Math.floor(port.cell / w) + 0.5, pass, 0, RejectReason.NoRoute)) return false;
  const l = bindDivision(world, id, target, a);
  // A new landing takes its escort (ROADMAP R17d); one that a division joins has its own already.
  if (escort && !a.join) escortConvoy(world, l, id);
  return true;
}

/**
 * A march of division `id` to (`x`, `y`) as its landing's own (ROADMAP R55f: a landing that moves its port sends its
 * divisions there): the march alone, its landing untouched (`orderMove` would take it out of it).
 */
export function marchTo(world: World, id: number, x: number, y: number): boolean {
  return order(world, id, x, y, undefined, 0);
}

/**
 * `orderMove`, or with `home` 1 the order of a march home, over any ground but an enemy's (ADR-169,
 * ADR-222; `pass` is then `homeward`'s). `why`: the reason a refusal for want of a way gives.
 */
function order(world: World, id: number, x: number, y: number, pass: Passage | undefined, home: 0 | typeof HOME_MARCH, why: RejectReason = RejectReason.NoRoute, direct = false): boolean {
  const f = world.formations;
  const { w, h } = world.cells;
  const rule = f.has(id) ? world.rules?.templates[f.cols.template[id]!] : undefined;
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  // A fleet does not march (PLAN 4.2b): it sails by an order of its own (`orderSail`, PLAN 4.2c).
  if (!rule || rule.domain !== Domain.land || ty < 0 || ty >= h || tx < 0 || tx >= w) {
    world.out.emit(world.tick, EventKind.MoveRejected, id, 0, RejectReason.NotLand, NaN);
    return false;
  }
  const c = f.cols;
  // In the middle of a step (PLAN 3.5a1) the route begins at the step's nearer end, and the
  // formation walks there from where it stands; `beyond` is the step's other end.
  const was = c.moving[id] === 1 && c.stepFrac[id]! > 0 ? world.paths.get(id) : undefined;
  const at = c.pathStep[id]!;
  const frac = c.stepFrac[id]!;
  const mid = was !== undefined && at < was.length - 1;
  const way = pass ?? (home === HOME_MARCH ? homeward(world, c.nation[id]!) : passageOf(world, c.nation[id]!));
  // Not at an end that is closed to it where the other is open (PLAN 3.12Ro, ADR-226): a path
  // that began on the cell that had barred a march, or had turned a third nation's under a
  // formation held in contact, was barred in its first hour and walked back.
  const shut = (cell: number): boolean => way.ok[way.holder[cell]!] !== 1;
  const near = mid && (frac < 0.5 ? !shut(was[at]!) || shut(was[at + 1]!) : shut(was[at + 1]!) && !shut(was[at]!));
  const origin = mid ? was[near ? at : at + 1]! : Math.floor(c.y[id]!) * w + Math.floor(c.x[id]!);
  const beyond = mid ? was[near ? at + 1 : at]! : -1;
  const nav = navOf(world);
  const target = snapTarget(world, origin, tx, ty);
  let route = null;
  if (target >= 0 && direct) {
    const found = findDirectRoute(nav.grid, nav.graph, rule.mobility as MobilityId, origin, target, way, longestWay(world, origin, target));
    if (found === 'long') {
      refusedLong = true;
      world.out.emit(world.tick, EventKind.MoveRejected, id, c.nation[id]!, RejectReason.LongWay, NaN);
      return false;
    }
    route = found;
  } else if (target >= 0) route = findRoute(nav.grid, nav.graph, rule.mobility as MobilityId, origin, target, way);
  if (!route) {
    // A target on open sea with no land of its own near it (ROADMAP R22g): that is why, not the
    // way by land it was never asked for.
    const open = why === RejectReason.NoRoute && target < 0 && !isLand(world.cells.terrain[ty * w + tx]!);
    world.out.emit(world.tick, EventKind.MoveRejected, id, c.nation[id]!, open ? RejectReason.OpenSea : why, NaN);
    return false;
  }
  noteMove(world, id);
  c.moving[id] = 1;
  c.home[id] = home;
  c.targetCell[id] = target;
  c.pathStep[id] = 0;
  if (mid) {
    // The same step, read from the first cell of the new path: on along it if the route goes
    // by the other end, else back to the nearer end and on from there. Its place is the same.
    const onward = route.cells[1] === beyond;
    const cells = onward ? route.cells : [beyond, ...route.cells];
    c.originCell[id] = cells[0]!;
    c.stepFrac[id] = onward === near ? frac : 1 - frac;
    world.paths.set(id, Int32Array.from(cells));
    return true;
  }
  c.originCell[id] = origin;
  c.stepFrac[id] = 0;
  world.paths.set(id, Int32Array.from(route.cells));
  [c.x[id], c.y[id]] = centre(world, origin);
  return true;
}

/**
 * A march home of formation `id` to cell `to` over the land of states at peace, for one on a piece of its nation's land that no way by open ground leads out of (ROADMAP R565). `way` is
 * `homeward`'s, dry: a state lets a corps through, but does not ferry it over its straits (Sweden's in Pomerania came by ship, and France's in Algiers has no way by Gibraltar and Spain). And no
 * longer than a plan's marches (LONG_WAY): not round by Suez and the Caucasus. Whether it goes.
 */
export function marchHome(world: World, id: number, to: number, way: Passage): boolean {
  const w = world.cells.w;
  return order(world, id, (to % w) + 0.5, Math.floor(to / w) + 0.5, way, HOME_MARCH, RejectReason.NoRoute, true);
}

/**
 * Whether the player's order of formation `id` to (`x`, `y`), land of its nation's, is a march home, in a world with rules of war of its own (`marchHome`; ROADMAP R565): from more of that land, on the
 * same landmass, that no way by open ground leads out of to there; or from the land of another state, that it is on its way over by such an order.
 */
function apartFrom(world: World, id: number, x: number, y: number): boolean {
  const { w, h, controller } = world.cells;
  const c = world.formations.cols;
  const [tx, ty] = [Math.floor(x), Math.floor(y)];
  if (!world.warfare || !world.formations.has(id) || world.offLand(id) || tx < 0 || tx >= w || ty < 0 || ty >= h) return false;
  const n = c.nation[id]!;
  const to = ty * w + tx;
  const from = Math.floor(c.y[id]!) * w + Math.floor(c.x[id]!);
  const { grid, graph } = navOf(world);
  if (controller[to] !== n || grid.component[from] !== grid.component[to]) return false;
  if (controller[from] !== n) return c.home[id] === HOME_MARCH && world.playerOrders.has(id);
  const pieceAt = piecesOf(grid, graph, passageOf(world, n));
  return pieceAt(from) !== pieceAt(to);
}

/**
 * Whether a formation of `nation` on crossing cell `cell` is shut in (PLAN 7.49b2, ADR-589): every
 * exit of the crossing (`exitsOf`) is held by a nation foreign to it. Its plan reaches no front
 * (the crossing is a pocket of open ground) and no repatriation took it, the crossing being nobody's.
 */
function shutIn(world: World, nation: number, cell: number): boolean {
  const exits = exitsOf(navOf(world).ground).get(cell);
  if (!exits || exits.length === 0) return false;
  for (const k of exits) if (!foreignTo(world, nation, world.cells.controller[k]!)) return false;
  return true;
}

/**
 * Whether the cell of the next step of land formation `id`'s march, a foe's (`waitsForFront`), is beside no cell (of four) held by
 * its nation, its realm's or a nation beside it in a war: no front is there to take it (ROADMAP R269).
 */
function noFrontBeside(world: World, id: number): boolean {
  const { w, h, controller } = world.cells;
  const n = world.formations.cols.nation[id]!;
  const next = world.paths.get(id)![world.formations.cols.pathStep[id]! + 1]!;
  const x = next % w;
  for (const k of [next >= w ? next - w : -1, next + w < w * h ? next + w : -1, x > 0 ? next - 1 : next + w - 1, x < w - 1 ? next + 1 : next - w + 1]) {
    const held = k < 0 ? 0 : controller[k]!;
    if (held !== 0 && !world.wars.atWar(n, held) && !foreignTo(world, n, held)) return false;
  }
  return true;
}

export function repatriationSystem(world: World): void {
  if (!isDayStart(world.tick)) return;
  const f = world.formations;
  const c = f.cols;
  const { w, h, controller, supply } = world.cells;
  const { steered } = world;
  const comp = navOf(world).grid.component;
  // The ground of the day's marches home, by nation.
  const ways = new Map<number, Passage>();
  // The player's formations set on their spawn point (ROADMAP R21d): one event for them all.
  let sent = 0;
  f.forEach((id) => {
    if (c.engaged[id] === 1 || !world.rules?.templates[c.template[id]!] || world.offLand(id)) return;
    // On a march: left to it. While the historical track steers, one the AI ordered before the timeline made its formation a
    // stranger ends (R251): to a front of the war that is over. Not a march home, nor one of the timeline's own orders.
    // In every world one that can go no further ends so (R269): its next step a foe's cell that no cell of its side is beside,
    // which the front there will never take.
    const moving = c.moving[id] === 1;
    const stuck = moving && !steered && waitsForFront(world, id) && noFrontBeside(world, id);
    if (moving && (c.home[id] !== 0 || c.retreat[id]! > 0 || world.playerOrders.has(id) || (!steered && !stuck))) return;
    const nation = c.nation[id]!;
    const bloc = blocOf(world, nation);
    // A march by its path: its place may be over a cell beside the path's (a step's way over land).
    const path = moving ? world.paths.get(id) : undefined;
    const cell = path?.[c.pathStep[id]!] ?? Math.floor(c.y[id]!) * w + Math.floor(c.x[id]!);
    const holder = controller[cell]!;
    const shut = holder === 0 && shutIn(world, nation, cell);
    if (!shut && !foreignTo(world, nation, holder)) return;
    // Nor one that leads off that ground to where a network feeds it (come ashore on a neutral's beach beside an ally's land).
    if (moving && !stuck && netFeeds(world, nation, bloc, supply[c.targetCell[id]!]!)) return;
    // Nor one whose step leads off it, to its nation's land or that of one beside it (ROADMAP R257d): the Indians on their
    // last step from Syria into Palestine were set down in India in the first hour of the armistice of Acre.
    const onto = controller[path?.[c.pathStep[id]! + 1] ?? cell]!;
    if (moving && onto !== 0 && !world.wars.atWar(nation, onto) && !foreignTo(world, nation, onto)) return;
    let way = ways.get(nation);
    if (!way) ways.set(nation, (way = homeward(world, nation)));
    // Shut in on a crossing (ADR-589): to the spawn point, not to the nearest of its own cells,
    // which on a strait is an enclave as shut (8011: German Gibraltar, in Nationalist Spain).
    // In the replay to a cell of its nation's network: the nearest may be a pocket where it starves (R251: the Givet salient,
    // a strip of Carpatho-Ukraine).
    const home = shut ? -1 : nearestCellWhere((k) => controller[k] === nation && comp[k] === comp[cell] && (!steered || supply[k] === bloc), c.x[id]!, c.y[id]!, w, h, world.atSize(REPATRIATE_CELLS), world.settings.loopingMap);
    if (home >= 0 && order(world, id, (home % w) + 0.5, Math.floor(home / w) + 0.5, way, HOME_MARCH)) return;
    const at = spawnPoint(world, nation);
    if (!at) return;
    // (One that can go no further stands from here on, where the ways below fail it: asked again tomorrow.)
    if (stuck) {
      c.moving[id] = 0;
      world.paths.delete(id);
    }
    // Further from home than that: to the spawn point on foot, if land leads there. Not while the historical track steers
    // (ROADMAP R251, ADR-1188): there it is set there at once, nor does a war that bars its way keep it where it is.
    if (!steered && comp[Math.floor(at[1]) * w + Math.floor(at[0])] === comp[cell]) {
      if (order(world, id, at[0], at[1], way, HOME_MARCH)) return;
      // A war bars the way (ADR-222): it stands where it is, and is asked again tomorrow.
      if (way.open !== undefined) return;
    }
    world.out.emit(world.tick, EventKind.FormationSentHome, id, nation, c.x[id]!, c.y[id]!);
    if (nation === world.settings.player) sent++;
    // Off the march it was on (the replay's).
    c.moving[id] = 0;
    c.home[id] = 0;
    world.paths.delete(id);
    c.x[id] = at[0];
    c.y[id] = at[1];
  });
  const p = world.settings.player;
  const at = sent > 0 ? spawnPoint(world, p) : null;
  if (at) world.out.emit(world.tick, EventKind.FormationsSentHome, p, sent, at[0], at[1]);
}

/** A march through a fight (ADR-759: the player's order given in contact) goes at this share of its pace while in contact. */
export const WITHDRAW_SPEED = 0.5;

/**
 * Whether land formation `id` holds in its fight (PLAN 1.13): in contact, and not on a player's
 * order given in that fight (ADR-759: a fighting withdrawal, or a push on, marches in contact).
 */
function holdsInFight(world: World, id: number): boolean {
  return world.formations.cols.engaged[id] === 1 && world.playerOrders.get(id)?.through !== true;
}

/** Whether land formation `id` is on a march, no retreat, that the fight it is in holds up (R252c). */
export function heldInFight(world: World, id: number): boolean {
  const c = world.formations.cols;
  return c.moving[id] === 1 && c.retreat[id] === 0 && holdsInFight(world, id);
}

/**
 * Whether land formation `id` on the march waits for the front (PLAN 1.14; ROADMAP R104b): its next step is onto the
 * ground of a nation at war with its own, which it enters only once the territory system has taken the cell. Not in
 * a fight it holds in, nor on the retreat (which walks over such ground).
 */
export function waitsForFront(world: World, id: number): boolean {
  const c = world.formations.cols;
  if (!world.formations.has(id) || c.moving[id] !== 1 || c.retreat[id] !== 0 || holdsInFight(world, id)) return false;
  const path = world.paths.get(id);
  const i = c.pathStep[id]!;
  if (!path || i >= path.length - 1) return false;
  const holder = world.cells.controller[path[i + 1]!]!;
  return holder !== 0 && holder !== c.nation[id] && world.wars.atWar(c.nation[id]!, holder);
}

/** Land formation `id`'s pace on the march, km an hour on ground of cost 1 (its fuel and its buffs; in contact, WITHDRAW_SPEED of it). */
export function marchKmPerHour(world: World, id: number, rule: TemplateRule): number {
  const c = world.formations.cols;
  const fuelled = rule.mobility === Mobility.foot ? 1 : DRY_SPEED + (1 - DRY_SPEED) * c.supply[id]!;
  const fight = c.engaged[id] === 1 ? WITHDRAW_SPEED : 1;
  return rule.speedKmh * MARCH_DUTY * fuelled * fight * Math.max(0.05, 1 + world.buffs.sum('speed', 'nation', c.nation[id]!) + world.buffs.sum('speed', 'formation', id));
}

/**
 * The hours land formation `id` on the march has left to its target at its pace of now, by its
 * path and the ground's costs as `movementSystem` steps them (fallout not counted); Infinity while
 * it does not go on: in a fight (`engaged`), or with its next step on the ground of a nation at
 * war with it, where it waits for the front (PLAN 7.73b). 0 when it is not on the march.
 */
export function marchHoursLeft(world: World, id: number): number {
  return marchLeft(world, id).hours;
}

/** The hours that `marchHoursLeft` tells, and whether a train carries it over some of that way (ROADMAP R559, `railways.ts`). */
export function marchLeft(world: World, id: number): { hours: number; rail: boolean } {
  const c = world.formations.cols;
  if (c.moving[id] !== 1) return { hours: 0, rail: false };
  if (holdsInFight(world, id)) return { hours: Infinity, rail: false };
  const path = world.paths.get(id);
  const rule = world.rules?.templates[c.template[id]!];
  if (!path || !rule) return { hours: Infinity, rail: false };
  const nav = navOf(world);
  const w = world.cells.w;
  const costRow = MOVE_COST[rule.mobility]!;
  const kmPerHour = marchKmPerHour(world, id, rule);
  const rails = new Rails(world);
  const i0 = c.pathStep[id]!;
  if (i0 < path.length - 1 && c.retreat[id] === 0) {
    const holder = world.cells.controller[path[i0 + 1]!]!;
    if (holder !== 0 && holder !== c.nation[id] && world.wars.atWar(c.nation[id]!, holder)) return { hours: Infinity, rail: false };
  }
  let hours = 0;
  let train = false;
  for (let i = i0; i < path.length - 1; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const ay = Math.floor(a / w);
    const by = Math.floor(b / w);
    let dx = (b % w) - (a % w);
    if (dx > 1) dx -= w;
    if (dx < -1) dx += w;
    const ground = world.cells.terrain[b]!;
    const km = stepKm(nav.grid, by > ay ? ay : by, dx, by - ay);
    const onFoot = (km * costRow[ground]!) / (kmPerHour * rule.terrainSpeed[ground]!);
    const rail = rails.pace(id, b);
    const rides = rail > 0 && km / rail < onFoot;
    const seg = rides ? km / rail : onFoot;
    train ||= rides;
    hours += i === i0 ? seg * (1 - c.stepFrac[id]!) : seg;
  }
  return { hours, rail: train };
}

/** Whether cell `b` is of the works of a fortress that a march to `to` is not bound for. */
function passes(world: World, b: number, to: number): boolean {
  const f = worksAt(world, b);
  return f !== undefined && world.forts!.at(world, to) !== f;
}

/**
 * Whether cell `b`, an enemy's of `nation`'s, is one that no edge of its side's land touches, so that no front ever turns it (`territorySystem`), and where its side presses
 * more than the enemy, by the front's own measure. Sardinia's army stood ten months before such a cell of Lombardy's, between two of Austria's (ROADMAP R528).
 */
function openCorner(world: World, nation: number, b: number): boolean {
  const { controller, w } = world.cells;
  const { wars } = world;
  if (worksAt(world, b)) return false;
  for (const k of frontNeighbours(world, b, [])) {
    const n = controller[k]!;
    if (n === nation || (n !== 0 && wars.together(n, nation, controller[b]!))) return false;
  }
  const f = world.formations.cols;
  const reach = world.atSizeWhole(PRESSURE_RADIUS);
  const [x, y] = [b % w, Math.floor(b / w)];
  let [ours, theirs] = [0, GARRISON];
  world.formations.forEach((id) => {
    if (f.retreat[id]! > 0 || world.offLand(id)) return;
    const d = Math.max(Math.abs(wrapDx(world, x, Math.floor(f.x[id]!))), Math.abs(Math.floor(f.y[id]!) - y));
    if (d > reach) return;
    const n = f.nation[id]!;
    const p = (f.strength[id]! / 1000) * (0.5 + 0.5 * f.supply[id]!) * (1 - d / (reach + 1));
    if (n === nation || wars.together(n, nation, controller[b]!)) ours += p;
    else if (n === controller[b] || wars.together(n, controller[b]!, nation)) theirs += p;
  });
  return ours > theirs * defenceOf(world, b);
}

export function movementSystem(world: World): void {
  const f = world.formations;
  const c = f.cols;
  const nav = navOf(world);
  const w = world.cells.w;
  const rails = new Rails(world);
  f.forEach((id) => {
    if (c.moving[id] !== 1 || holdsInFight(world, id)) return; // in contact: holds and fights (PLAN 1.13), but on a player's order given in the fight (ADR-759)
    if (world.isFleet(id)) {
      sailStep(world, id);
      return;
    }
    if (world.embarked.has(id)) return; // aboard: where its transports are (`amphibiousSystem`)
    const path = formationPath(world, id);
    const rule = world.rules?.templates[c.template[id]!];
    if (!path || !rule) {
      c.moving[id] = 0;
      c.home[id] = 0;
      return;
    }
    noteMove(world, id);
    const costRow = MOVE_COST[rule.mobility]!;
    const kmPerHour = marchKmPerHour(world, id, rule);
    let i = c.pathStep[id]!;
    let frac = c.stepFrac[id]!;
    let budget = 1; // hours this tick
    const nation = c.nation[id]!;
    let barred = false;
    let shut = false;
    let foe = false;
    let walled = false;
    while (budget > 0 && i < path.length - 1) {
      const a = path[i]!;
      const b = path[i + 1]!;
      // The ground has changed under the path (PLAN 3.7k): this step is not one any more.
      if (!stepOpen(nav.grid, costRow, a, b)) {
        shut = true;
        frac = 0;
        break;
      }
      // Enemy-held ground is entered only once it flips (PLAN 1.14): the advance follows the front.
      const holder = world.cells.controller[b]!;
      if (holder !== 0 && holder !== nation) {
        // Not a formation on the retreat (PLAN 3.5a): it goes back over ground the enemy has taken behind it.
        // Nor a march home that stands on that enemy's ground (ADR-222): it walks on and out. But not into a fortress of theirs (ROADMAP R554: Prussia rose in April 1813 with 112 of France's formations on
        // their way home from Russia, and one of them marched on through Stettin): round it, as below.
        const out = c.home[id] === HOME_MARCH && world.cells.controller[a] === holder;
        walled = out && shutTo(world, nation, b) && !shutTo(world, nation, a);
        if (world.wars.atWar(nation, holder) && c.retreat[id] === 0 && (!out || walled)) {
          // Nor does a march wait for ground that will not be taken (ROADMAP R236, ADR-1163): a foe's whose front the
          // historical track holds where the march stands (R265b: an ally's, on that ally's land). Its way is made again below by the ground of now, round that foe's (`passageOf`),
          // or it halts here. Not one that stands on that foe's own ground: a way from closed ground walks on it, and
          // would be the same way again. The track sets that one down behind the line at the day's first hour
          // (ROADMAP R239).
          if (c.home[id] !== HOME_MARCH && world.cells.controller[a] !== holder && world.closed(nation, a, holder, b, BorderAct.plan)) {
            shut = true;
            frac = 0;
            break;
          }
          // Nor for the works of a fortress it is not bound for (ROADMAP R528): once a day its way is made again, round them where one leads.
          if (world.forts && isDayStart(world.tick) && c.home[id] !== HOME_MARCH && passes(world, b, c.targetCell[id]!)) {
            shut = true;
            frac = 0;
            break;
          }
          // Nor for ground that no front of its side's touches: a step from corner to corner between two cells of others' (ROADMAP R528). It takes that one itself.
          if (world.warfare && isDayStart(world.tick) && c.home[id] !== HOME_MARCH && openCorner(world, nation, b)) {
            world.setController(b, takerOf(world, nation, b), false, FlipCause.walkIn);
            break;
          }
          // A mark does not wait here (ADR-222): the march home is ordered again below, round
          // this ground, and the walk back is a march as any other from now.
          if (c.home[id] === HOME_MARCH && (frac === 0 || walled)) foe = true;
          else c.home[id] = 0;
          break;
        }
        // Ground that has become a third nation's since the order: the march ends before it.
        // Not a march home (ADR-169): that one crosses it.
        // Nor the way back from such a step (PLAN 3.7l).
        if (c.home[id] === 0 && holder !== world.cells.controller[a] && foreignTo(world, nation, holder) && !(world.warfare && crossable(world, nation).has(holder))) {
          barred = true;
          break;
        }
      }
      const ay = Math.floor(a / w);
      const by = Math.floor(b / w);
      let dx = (b % w) - (a % w);
      if (dx > 1) dx -= w; // wrap
      if (dx < -1) dx += w;
      const ground = world.cells.terrain[b]!;
      const km = stepKm(nav.grid, by > ay ? ay : by, dx, by - ay);
      let segHours = (km * costRow[ground]!) / (kmPerHour * rule.terrainSpeed[ground]!);
      // By train where one goes for it (ROADMAP R559, `railways.ts`).
      const rail = rails.pace(id, b);
      if (rail > 0) segHours = Math.min(segHours, km / rail);
      // Fallout on the cell (PLAN 6.3b): slower across it.
      if (world.fallout.size > 0) segHours /= 1 - FALLOUT_SLOW * falloutAt(world, b);
      const left = segHours * (1 - frac);
      if (budget >= left) {
        budget -= left;
        i++;
        frac = 0;
      } else {
        frac += budget / segHours;
        budget = 0;
      }
    }
    c.pathStep[id] = i;
    c.stepFrac[id] = frac;
    const [ax, ay] = centre(world, path[i]!);
    if (shut) {
      // From the cell behind it, to where it was going, by the ground of now; or it halts there.
      const to = c.targetCell[id]!;
      c.x[id] = ax;
      c.y[id] = ay;
      c.moving[id] = 0;
      world.paths.delete(id);
      // The same order: a march home stays one.
      const home = c.home[id] === HOME_MARCH ? HOME_MARCH : 0;
      c.home[id] = 0;
      order(world, id, (to % w) + 0.5, Math.floor(to / w) + 0.5, undefined, home);
      return;
    }
    if (foe) {
      // Before an enemy's cell (ADR-222): home again from this cell, round the enemy's ground;
      // or the march ends here and the mark with it.
      const to = c.targetCell[id]!;
      c.x[id] = ax;
      c.y[id] = ay;
      c.moving[id] = 0;
      c.home[id] = 0;
      world.paths.delete(id);
      // (In a world with rules of war of its own over no strait and no long way round, as one from a land shut in went: else it halts, and is asked again on another day.)
      if (world.warfare) {
        marchHome(world, id, to, homeward(world, nation, true));
        // Where no way leads round the fortress it halts before it.
        const next = world.paths.get(id)?.[1];
        if (walled && next !== undefined && shutTo(world, nation, next)) {
          c.moving[id] = 0;
          c.home[id] = 0;
          world.paths.delete(id);
        }
      } else order(world, id, (to % w) + 0.5, Math.floor(to / w) + 0.5, undefined, HOME_MARCH);
      return;
    }
    if (barred && frac > 0) {
      // In the middle of the step (PLAN 3.7l, ADR-172): it turns round where it stands and
      // walks back to the cell behind it. That walk is marked, and is not barred in its turn.
      world.paths.set(id, Int32Array.of(path[i + 1]!, path[i]!));
      c.originCell[id] = path[i + 1]!;
      c.targetCell[id] = path[i]!;
      c.pathStep[id] = 0;
      c.stepFrac[id] = 1 - frac;
      c.home[id] = HOME_BACK;
      world.out.emit(world.tick, EventKind.MoveRejected, id, nation, RejectReason.Barred, NaN);
      return;
    }
    if (barred) {
      c.x[id] = ax;
      c.y[id] = ay;
      c.moving[id] = 0;
      world.paths.delete(id);
      world.out.emit(world.tick, EventKind.MoveRejected, id, nation, RejectReason.Barred, NaN);
      return;
    }
    if (i >= path.length - 1) {
      c.x[id] = ax;
      c.y[id] = ay;
      c.moving[id] = 0;
      c.home[id] = 0;
      world.paths.delete(id);
      world.out.emit(world.tick, EventKind.FormationArrived, id, c.nation[id]!, ax, ay);
      return;
    }
    const [x, y, facing] = stepPlace(world, path[i]!, path[i + 1]!, frac);
    c.x[id] = x;
    c.y[id] = y;
    c.facing[id] = facing;
  });
}
