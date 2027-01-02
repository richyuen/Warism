import { EventKind } from '../../src/shared/events';
import { isLand } from '../../src/shared/terrain';
import { holderOf, ofHolder, RING_CELLS, shelterOf, worksAt, worksOf, type Fortress, type Siege } from '../../src/sim/fortresses';
import { blockadedPorts } from '../../src/sim/systems/seaControl';
import { fedBySea, RAISED_HOURS, STEP } from '../../src/sim/systems/sieges';
import { frontNeighbours } from '../../src/sim/systems/territory';
import { AT_PORT_CELLS } from '../../src/sim/systems/navalCombat';
import { navOf, type World } from '../../src/sim/world';
import { EUROPE, type OldWorld } from './europeFiles';

// ROADMAP R528, ADR-1418 (as ADR-804 asks of every feature that brings rules): the fortresses of a world that has them (`World.forts`), hour by hour, held against the
// scenario's file and not against the world's copy of it.
//   taken    the works of a fortress go to an enemy of its holder's by its fall alone, all at once; else only by what changes land without a fight (a peace, a state's end,
//            a rising, a bond), in its hour;
//   quick    it falls after half its `holds` days at least; one that stands in the sea (`sea`, ROADMAP R536) after half of them with no ship coming to it;
//   whose    a siege is of a fortress its holder still has, led by a nation at war with it, and lasts RAISED_HOURS at most with too few before it; one that a peace or the land's
//            going ended is off the list at the next look (STEP hours);
//   shore    who leads a siege has men on the fortress's own land about it, cell beside cell from its walls and not over a strait (ROADMAP R543); but one with no land beside its cell
//            is held from the nearest shore (Gibraltar, Cronstadt);
//   arms     whoever was in it at its fall is no more;
//   inside   no enemy of its holder's marches into its works: into a cell that was of them an hour ago (one won back into them may have an enemy on it). But he who is on the way over
//            land of a step between two cells that are none of them, where that way leads round water by a corner of them (`World.stepWay`: the coast road under Königsberg); and he who
//            comes ashore where there is no other land to stand on (Valletta fills its island, Elba is one cell of the smallest map); and he who was on the retreat as he took the step,
//            which leads back over ground that the enemy has taken behind him (`retreat.ts`; Spain's army before Ciudad Rodrigo, in the last hour of it on the day the place fell);
//   fight    nobody in the works of a fortress of its side is in a fight;
//   front    where land changed hands, the list of the front's cells (`World.frontier`) is what the land says: a fall that left it alone left the land behind the fortress on no
//            front, and it never turned;
//   told     each fall and each siege raised has its toll in the row after it, of the holder and of who led; a siege is told as it begins once at the most; one that was told is
//            told as it ends, but where a peace or the land's going otherwise ended it.

/** What changes land, or whom it is held by, without a fight: with these in an hour the works may go. */
const POLITICS: ReadonlySet<number> = new Set<number>([
  EventKind.PeaceSigned,
  EventKind.WarEnded,
  EventKind.WarLeft,
  EventKind.NationAnnexed,
  EventKind.NationEliminated,
  EventKind.NationCollapsed,
  EventKind.NationRevived,
  EventKind.RevoltSpawned,
  EventKind.LandCeded,
  EventKind.PuppetCreated,
  EventKind.PuppetReleased,
  EventKind.PuppetRevolt,
  EventKind.CapitalCaptured,
  EventKind.Rising,
]);

/**
 * Whether formation `g` stands on the way of its march's step, over land round water or straight from the one cell's point to the other's, and that step is between two cells that are none of `works`. (On a coast, where a cell's point is not its
 * middle, a straight one may pass by a corner of them too: thirteen Spanish brigades by Ceuta's at size S, in seed 33 of 1805.)
 */
function onItsStep(w: World, g: number, works: readonly number[]): boolean {
  const f = w.formations.cols;
  const [a, b] = f.moving[g] === 1 ? (w.paths.get(g)?.slice(f.pathStep[g]!, f.pathStep[g]! + 2) ?? []) : [];
  if (a === undefined || b === undefined || works.includes(a) || works.includes(b)) return false;
  const way = w.stepWay(a, b) ?? [...w.cellPoint(a), ...w.cellPoint(b), 0, 0];
  const [x, y] = [f.x[g]!, f.y[g]!];
  for (let i = 2; i < (way.length / 3) * 2; i += 2) {
    const [ax, ay] = [way[i - 2]!, way[i - 1]!];
    const [dx, dy] = [way[i]! - ax, way[i + 1]! - ay];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < 0.001) return true;
  }
  return false;
}

/**
 * Whether a formation of `n`'s from aboard ship has nowhere to come ashore but the works it stands in, at cell `at`: no other land of that landmass near it (the reach of a landing's
 * port, and a cell) is an enemy's of its or its side's.
 */
function nowhereElse(w: World, n: number, at: number, works: readonly number[]): boolean {
  const { w: W, h: H, controller } = w.cells;
  const { component } = navOf(w).grid;
  const r = Math.floor(w.atSize(AT_PORT_CELLS) + 1);
  const [x, y] = [at % W, Math.floor(at / W)];
  for (let j = Math.max(0, y - r); j <= Math.min(H - 1, y + r); j++) {
    for (let i = Math.max(0, x - r); i <= Math.min(W - 1, x + r); i++) {
      const c = j * W + i;
      const o = controller[c]!;
      if (component[c] === component[at] && !works.includes(c) && o !== 0 && (w.wars.atWar(n, o) || ofHolder(w, n, o))) return false;
    }
  }
  return true;
}

/** The land about fortress `x` that who besieges it may stand on: within RING_CELLS of its cell, cell beside cell from its own; null where it has none beside it. */
function landAbout(w: World, x: Fortress): Set<number> | null {
  const { w: W, h: H, terrain } = w.cells;
  const r = w.atSize(RING_CELLS) + 1;
  const [cx, cy] = [x.cell % W, Math.floor(x.cell / W)];
  const out = new Set([x.cell]);
  for (const c of out) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const [i, j] = [(c % W) + dx, Math.floor(c / W) + dy];
      if (i >= 0 && i < W && j >= 0 && j < H && Math.hypot(i - cx, j - cy) <= r && isLand(terrain[j * W + i]!)) out.add(j * W + i);
    }
  }
  return out.size > 1 ? out : null;
}

interface Was {
  /** By fortress, its holder and its works. */
  held: Map<number, { by: number; works: number[] }>;
  sieges: Map<number, Siege>;
  /** By fortress, the sieges whose leader had men on its land (`ashore`), as an hour opened in which they are counted. */
  ashore: Set<number>;
  /** By fortress, the formations sheltered in it, with their nations; and those of an enemy's in its works. */
  inside: Map<number, Map<number, number>>;
  foes: Map<number, Set<number>>;
  /** Who was aboard ship. */
  aboard: Set<number>;
  /** Who was on the retreat. */
  back: Set<number>;
  wars: (readonly number[])[][];
  /** How many cells had changed hands. */
  flips: number;
}

export class SiegeBook {
  private was: Was | null = null;
  /** By siege (its fortress and first hour), the last hour it was of the fortress's holder and in a war. */
  private readonly right = new Map<string, number>();
  /** By the same, of a fortress that stands in the sea, the hours no ship came to it. */
  private readonly shut = new Map<string, number>();
  /** By a fortress's cell, the land about it (`landAbout`): no land comes or goes in a game. */
  private readonly about = new Map<number, Set<number> | null>();
  /** The file's days, and which stand in the sea: what the checker judges by, whatever the world has. */
  private readonly holds: readonly number[];
  private readonly sea: readonly boolean[];
  constructor(
    private readonly tag: (n: number) => string,
    start: OldWorld = '1848',
  ) {
    this.holds = EUROPE[start].holds;
    this.sea = EUROPE[start].sea;
  }

  /** Before an hour. */
  open(w: World): void {
    if (!w.forts) return;
    const held = new Map(w.forts.of(w).map((f) => [f.id, { by: holderOf(w, f), works: worksOf(w, f) }]));
    const inside = new Map<number, Map<number, number>>();
    const foes = new Map<number, Set<number>>();
    if (w.wars.list.length > 0) this.stand(w, inside, foes);
    this.was = { held, sieges: new Map(w.sieges.map((s) => [s.fort, { ...s }])), ashore: new Set(w.tick % STEP === 0 ? w.sieges.filter((s) => this.ashore(w, s)).map((s) => s.fort) : []), inside, foes, aboard: new Set(w.embarked.keys()), back: new Set(w.wars.list.length > 0 ? w.formations.ids().filter((id) => w.formations.cols.retreat[id]! > 0) : []), wars: w.wars.list.map((x) => x.sides.map((s) => [...s])), flips: w.flipLogBase + w.flipCells.length };
  }

  /** Whether who leads siege `s` has men on the land about its fortress (`landAbout`), or that has none. */
  private ashore(w: World, s: Siege): boolean {
    const x = w.forts!.byId(w, s.fort);
    if (!x) return true;
    if (!this.about.has(x.cell)) this.about.set(x.cell, landAbout(w, x));
    const land = this.about.get(x.cell)!;
    const f = w.formations.cols;
    return land === null || w.formations.ids().some((id) => f.nation[id] === s.by && !w.offLand(id) && land.has(Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!)));
  }

  /** The cells that changed hands this hour, and those beside them, that are on the front's list and should not be, or the other way about. */
  private offFront(w: World, from: number): number[] {
    const list = w.frontier;
    if (!list || w.frontierWars !== w.wars.version) return [];
    const { controller } = w.cells;
    const near = new Set<number>();
    for (let i = Math.max(0, from - w.flipLogBase); i < w.flipCells.length; i++) for (const c of [w.flipCells[i]!, ...frontNeighbours(w, w.flipCells[i]!, [])]) near.add(c);
    return [...near].filter((c) => list.has(c) !== (controller[c] !== 0 && frontNeighbours(w, c, []).some((k) => controller[k] !== 0 && w.wars.atWar(controller[c]!, controller[k]!))));
  }

  /** Who is in the works of which fortress: `inside` of its side, `foes` of its enemies. */
  private stand(w: World, inside: Map<number, Map<number, number>>, foes: Map<number, Set<number>>): void {
    const f = w.formations.cols;
    w.formations.forEach((id) => {
      if (w.offLand(id)) return;
      const at = worksAt(w, Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!));
      if (!at) return;
      if (shelterOf(w, id)) inside.set(at.id, (inside.get(at.id) ?? new Map<number, number>()).set(id, f.nation[id]!));
      else if (w.wars.atWar(f.nation[id]!, holderOf(w, at))) foes.set(at.id, (foes.get(at.id) ?? new Set<number>()).add(id));
    });
  }

  /** After it: the lines the hour broke, `events` its events. */
  check(w: World, events: readonly number[]): string[] {
    const was = this.was;
    this.was = null;
    if (!was || !w.forts) return [];
    const out: string[] = [];
    const { tag } = this;
    const f = w.formations.cols;
    const { controller } = w.cells;
    const name = (id: number): string => w.forts!.byId(w, id)?.name ?? `#${id}`;
    const wasAtWar = (x: number, y: number): boolean => was.wars.some(([a, b]) => (a!.includes(x) && b!.includes(y)) || (a!.includes(y) && b!.includes(x)));
    const fell = new Map<number, number>();
    const over = new Set<number>();
    let political = false;
    for (let i = 0; i < events.length; i += 6) {
      const [kind, a, b] = [events[i + 1]!, events[i + 2]!, events[i + 3]!];
      if (POLITICS.has(kind)) political = true;
      const siege = kind === EventKind.SiegeBegan || kind === EventKind.FortressFell || kind === EventKind.SiegeRaised;
      if (kind === EventKind.SiegeToll) {
        const before = events[i - 5];
        if (before !== EventKind.SiegeBegan && before !== EventKind.FortressFell && before !== EventKind.SiegeRaised) out.push('told: a toll with no siege before it');
      }
      if (!siege) continue;
      const toll = events[i + 7] === EventKind.SiegeToll;
      const s = was.sieges.get(a);
      if (!toll) out.push(`told: of the siege of ${name(a)}, with no toll`);
      else if (events[i + 8] !== was.held.get(a)?.by || events[i + 9] !== b || !(events[i + 11]! > 0)) out.push(`told: ${name(a)}, ${tag(was.held.get(a)?.by ?? 0)}'s, as ${tag(events[i + 8]!)}'s with ${events[i + 11]} men, before ${tag(events[i + 9]!)}, led by ${tag(b)}`);
      if (kind === EventKind.SiegeBegan && s?.told) out.push(`told: the siege of ${name(a)} began twice`);
      if (kind === EventKind.SiegeRaised && !s?.told) out.push(`told: a siege of ${name(a)} was raised that was not told of`);
      if (kind !== EventKind.SiegeBegan) over.add(a);
      if (kind !== EventKind.FortressFell) continue;
      fell.set(a, b);
      const days = !s ? 0 : this.sea[a - 1] ? (this.shut.get(`${a} ${s.since}`) ?? 0) / 24 : (w.tick - s.since) / 24;
      if (!s || days < this.holds[a - 1]! / 2) out.push(`quick: ${name(a)} fell after ${days.toFixed(1)} days${this.sea[a - 1] ? ' with no ship coming to it' : ''}, which holds ${this.holds[a - 1]}`);
      // Whoever was in it is no more (his number may be another's by now, but not one that stands there).
      for (const [id, n] of was.inside.get(a) ?? []) {
        const x = w.forts.byId(w, a);
        if (x && w.formations.has(id) && f.nation[id] === n && !w.offLand(id) && x.reach.includes(Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!))) out.push(`arms: a formation of ${tag(n)}'s stands in ${name(a)}, which fell`);
      }
    }
    for (const [id, x] of was.held) {
      const gone = x.works.filter((c) => controller[c] !== x.by);
      // One that fell in the hour of the peace that gave it back is whole its holder's again (seed 10: Rastatt, that Bavaria took of Baden on the day Baden gave in).
      if (fell.has(id) && gone.length < x.works.length && !(political && gone.length === 0)) out.push(`taken: ${name(id)} fell to ${tag(fell.get(id)!)}, ${x.works.length - gone.length} of the ${x.works.length} cells of its works did not`);
      if (gone.length === 0 || fell.has(id) || political) continue;
      const to = controller[gone[0]!]!;
      out.push(`taken: ${gone.length} of the ${x.works.length} cells of ${name(id)}, ${tag(x.by)}'s, are ${tag(to)}'s with no fall${wasAtWar(x.by, to) ? '' : ', at peace'}`);
    }
    const now = new Map(w.sieges.map((s) => [s.fort, s]));
    // One whose fortress is another's by now went with that, up to STEP hours ago, and `taken` has told of it (seed 10 of 1805: Pamplona, France's until a peace gave it back to Spain, before it the Dutch).
    const whose = (id: number): number => (w.forts!.byId(w, id) ? holderOf(w, w.forts!.byId(w, id)!) : 0);
    for (const [id, s] of was.sieges) if (s.told && !now.has(id) && !over.has(id) && !political && whose(id) === s.of && w.wars.atWar(s.of, s.by)) out.push(`told: the siege of ${name(id)} is over, and nobody was told`);
    let closed: Uint8Array | undefined;
    for (const s of w.sieges) {
      const x = w.forts.byId(w, s.fort);
      if (!x) continue;
      const key = `${s.fort} ${s.since}`;
      if (!this.right.has(key) || (holderOf(w, x) === s.of && w.wars.atWar(s.of, s.by))) this.right.set(key, w.tick);
      else if (w.tick - this.right.get(key)! > STEP) out.push(`whose: a siege of ${x.name}, ${tag(s.of)}'s, by ${tag(s.by)}: it is ${tag(holderOf(w, x))}'s, and they are ${w.wars.atWar(s.of, s.by) ? 'at war' : 'at peace'}`);
      if (this.sea[s.fort - 1] && !fedBySea(w, x, (closed ??= blockadedPorts(w)))) this.shut.set(key, (this.shut.get(key) ?? 0) + 1);
      // Counted in this hour (`siegeSystem` counts every STEP), and nobody there before it or after. (Seed 55 at S: Hungary's last stood before Arad in their own Temesvár, which fell when they had been counted.)
      if (w.tick - s.last <= 1 && was.sieges.has(s.fort) && !was.ashore.has(s.fort) && !this.ashore(w, s)) out.push(`shore: ${tag(s.by)} besieges ${x.name}, ${tag(s.of)}'s, with nobody on its land`);
      if (w.tick - s.last > RAISED_HOURS + STEP) out.push(`whose: the siege of ${x.name} goes on ${w.tick - s.last} hours after the last were before it`);
    }
    if (w.wars.list.length === 0) return out;
    const off = this.offFront(w, was.flips);
    if (off.length > 0) out.push(`front: ${off.length} cells where land changed hands are on the front and not on its list, or the other way about (${off.slice(0, 3).map((c) => `${c % w.cells.w},${Math.floor(c / w.cells.w)} of ${tag(controller[c]!)}`).join('; ')})`);
    const inside = new Map<number, Map<number, number>>();
    const foes = new Map<number, Set<number>>();
    this.stand(w, inside, foes);
    for (const l of inside.values()) for (const id of l.keys()) if (f.engaged[id] === 1 && !political) out.push(`fight: a formation of ${tag(f.nation[id]!)}'s fights in a fortress of its side`);
    for (const [id, l] of foes) {
      const x = was.held.get(id)!;
      if (political || x.by !== holderOf(w, w.forts.byId(w, id)!)) continue;
      for (const g of l) {
        if (was.foes.get(id)?.has(g) || was.back.has(g) || !wasAtWar(f.nation[g]!, x.by) || !x.works.includes(Math.floor(f.y[g]!) * w.cells.w + Math.floor(f.x[g]!))) continue;
        if (onItsStep(w, g, x.works)) continue;
        if (was.aboard.has(g) && nowhereElse(w, f.nation[g]!, Math.floor(f.y[g]!) * w.cells.w + Math.floor(f.x[g]!), x.works)) continue;
        out.push(`inside: a formation of ${tag(f.nation[g]!)}'s marched into ${name(id)}, ${tag(x.by)}'s`);
      }
    }
    return out;
  }
}
