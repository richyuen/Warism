import { EventKind } from '../../src/shared/events';
import { Terrain } from '../../src/shared/terrain';
import { massesOf, mightOf } from '../../src/sim/ai/fieldArmies';
import { hasFrontOrders } from '../../src/sim/ai/frontOrders';
import { AiLayer, aiRuns, playerHeld } from '../../src/sim/ai/layers';
import { massPoints } from '../../src/sim/ai/massing';
import type { MajorBattle } from '../../src/sim/battles';
import { shelterOf, worksAt } from '../../src/sim/fortresses';
import { Mobility } from '../../src/sim/nav/grid';
import { piecesOf } from '../../src/sim/nav/pieces';
import { findRoute } from '../../src/sim/nav/provinceGraph';
import { capitalCell } from '../../src/sim/systems/capitals';
import { cellDist, CONTACT_CELLS } from '../../src/sim/systems/elements';
import { outOf } from '../../src/sim/systems/fieldBattles';
import { END_CELLS, MAJOR_END_HOURS } from '../../src/sim/systems/majorBattles';
import { passageOf } from '../../src/sim/systems/movement';
import { GUNS_AT } from '../../src/sim/systems/sieges';
import { frontierOf, frontNeighbours } from '../../src/sim/systems/territory';
import { rulerSide } from '../../src/sim/systems/war';
import { navOf, type World } from '../../src/sim/world';
import { EUROPE, type OldWorld } from './europeFiles';

// ROADMAP R527, ADR-1417 (as ADR-804 asks of every feature that brings rules): the battles of a world with rules of war of its own
// (`World.warfare`), hour by hour, held against the scenario's file and not against the world's copy of it.
//   told     a battle is told once as it begins and once as it ends, and no end is told of one that did not begin; none leaves the list untold;
//   begun    it begins with `men` men in contact, `each` of them on either side, in two camps that are at war, or were as the hour began (a peace of that hour);
//   toll     one that is won has its toll in the row after its end, of one of the winning camp and one of the losing; one that nobody won has none;
//   beaten   whoever of the losing camp is about the field when it ends (after a lull: whoever of it fought) goes back, with `order` of its order at the most and for
//            `hours` hours out of the fight, or has no way and stays; not who is in a fortress of its side (R528);
//   out      nobody on the way back from a battle is in a fight;
//   fought   its list of who fought names no formation twice, nor one that is not of that camp now;
//   left     a nation at war with nobody of the other camp is in no battle, but in the hour that it left the war;
//   stands   no army of an AI's in a war between states stands `days` days on end within `near` cells of an enemy's in the field that it has `odds` times the might of, with all
//            of its enemies about it who are within its reach, and a way to: its generals have forgotten it (STANDS: ROADMAP R542, one that besieges nothing; and nearer, sooner
//            and at less odds, R547, whoever does, but for as many as the siege takes, who see to those inside, R549); not a ruler's whose own people rose, who keeps the most of it at home;
//            nor one that has marched after him so far as he went back before it (R553);
//   idle     no army of an AI's in a war between states stands still, every formation of it, IDLE.days days on end while an enemy holds land of its side's own by the front with no friend
//            within IDLE.about cells, no fortress of the enemy's within IDLE.near and no army of his that has a way there, and IDLE.least of its formations have one (ROADMAP R546);
//   quiet    no war between states goes on in which for the file's `peace.still` days nobody of the one side is in a fight with the other, besieges it or takes land of it, but one that one
//            of the file's `war.holds` leads, and one that is to last to its day (`War.stands`) until then (ROADMAP R544); for games nobody plays (a player's troopships in the yards hold one open);
//   border   nobody of a nation at war is halted on the march to a border where it prepares another war, or one is prepared on it, though it is not there, fights nobody and that war
//            is not given up, nor it in another war than one of years, a revolt of its own among them, which ends that with the day; nor is it called from there to a place more than CALLED cells off, but against an enemy within GATES cells of its capital, for land that
//            an enemy holds there, or back toward that capital, BACK cells at the most or to the capital itself, as an army goes before an enemy beside it that is too strong (`backFrom`: one in Andalusia, before a Spanish one of twice its might);
//            nor TURNS times to any
//            (ROADMAP R561);
//   shut     no army of an AI's, SHUT.army formations or more, has the share SHUT.share of itself and more than SHUT.corps formations stand for SHUT.days days, none of them on the way home, where
//            no way leads to its nation's capital, on the same landmass, nor to an enemy, nor to the border of a war that is prepared (on it: told of), while one does from the capital: but where that is of its
//            nation's land half as large a share, or the way home over any land but an enemy's leads over a strait: a state lets a corps through, it ferries none (ROADMAP R565);
//   empty    no state at war, its army an AI's of EMPTY.army formations or more, leaves a province of its own in an enemy's hands for EMPTY.days days on end with nobody of his within EMPTY.near
//            cells of its middle, while at every look a tenth of its army or more (EMPTY.share) stands within EMPTY.still cells of where it stood at the last with a way there, free to go, and no army
//            of theirs on that way that is more than the tenth would be (nearer to the land than they are, within EMPTY.near cells of the straight line: ROADMAP R571), and less
//            than a tenth is on its way about such land, as near to it and no enemy as near, or goes there and has come EMPTY.gone cells nearer since the last look, however far off (ROADMAP R566, R568);
//   routs    a battle weighs in the war as the share of its army that a side was beaten with: 1 at the most; a fortress that fell (ROADMAP R528) as that which laid down its arms.

/** Of `stands`: the days, the distances to the enemy's army and from that to its friends (cells of the map's default size), the odds, and whether of those too who besiege a fortress. */
const STANDS = [{ days: 30, near: 10, about: 16, odds: 4, sieges: false }, { days: 20, near: 5, about: 8, odds: 3, sieges: true }];
/** Of `idle`: the days, the formations with a way there, and how far a friend and an enemy's fortress are from it (cells of the map's default size). */
const IDLE = { days: 30, least: 3, about: 26, near: 10 };

/** Of `border`: how often one is turned from the way to a border to another place before it is said; and, in cells of the default size, how far off a place is that it is not called to at all, and an enemy from its capital for whom it is. */
const TURNS = 3;
const CALLED = 16;
const BACK = 21;
const GATES = 10;

/** Of `shut`: the formations of the army, the share of it and the formations that it takes, the days, and how many from one look to the next. */
const SHUT = { army: 10, share: 0.25, corps: 4, days: 60, every: 10 };

/** Of `empty`: the formations of the army, the share of it that stands still, how near nobody is (cells of the map's default size), the days, and how many from one look to the next. */
const EMPTY = { army: 10, share: 0.1, near: 10, still: 2, gone: 5, days: 60, every: 10 };

/** A formation on the march to `to`, a point of its nation's border with `t`, where one of the two prepares a war on the other. */
interface Bound {
  id: number;
  to: number;
  n: number;
  t: number;
}

/** Of `stands`: the days so far, and where the enemy's army and the middle of those by it were on the first of them. */
interface Stood {
  days: number;
  foe: readonly [x: number, y: number];
  own: readonly [x: number, y: number];
}

interface Was {
  bound: Bound[];
  majors: MajorBattle[];
  /** The formations two hours or more from the end of their way back. */
  away: Set<number>;
  /** By battle, the nations of it that were out of the war. */
  left: Map<number, number[]>;
  routs: Map<number, readonly number[]>;
  sides: (readonly number[])[][];
}

export class BattleBook {
  private was: Was | null = null;
  private readonly begun = new Set<number>();
  /** By the row of STANDS, a nation and the strongest formation of an enemy's army: the days on end that its own has stood by it, and where the two were as they began (`stands`). */
  private stood = new Map<string, Stood>();
  /** By nation, the days on end that its army has stood still with land to win back (`idle`). */
  private idled = new Map<number, number>();
  /** By nation, the days that a large part of its army has been where no way leads out (`shut`). */
  private shutFor = new Map<number, number>();
  /** By formation, the cell it stood on at the last look; and by nation and province, the days that this has been left to an enemy (`empty`). */
  private stoodAt = new Map<number, number>();
  private leftFor = new Map<string, number>();
  /** By massing and formation, how often it was turned from the way there (`border`). */
  private readonly turned = new Map<string, number>();
  /** By war, the last hour in which something was done in it, and the land each side held of the other's then (`quiet`). */
  private readonly done = new Map<number, { tick: number; held: string }>();
  /** The file's figures: what the checker judges by, whatever the world has. */
  private readonly file: (typeof EUROPE)[OldWorld]['warfare'];
  private readonly rules: (typeof EUROPE)[OldWorld]['warfare']['battles'];
  constructor(
    private readonly tag: (n: number) => string,
    start: OldWorld = '1848',
  ) {
    this.file = EUROPE[start].warfare;
    this.rules = this.file.battles;
  }

  /** Before an hour. */
  open(w: World): void {
    if (!w.warfare) return;
    const f = w.formations.cols;
    const away = new Set<number>();
    if (w.wars.list.length > 0) {
      w.formations.forEach((id) => {
        if (f.retreat[id]! > 1) away.add(id);
      });
    }
    for (const m of w.battles.majors) this.begun.add(m.id);
    this.was = { bound: this.bound(w), majors: [...w.battles.majors], left: new Map(w.battles.majors.map((m) => [m.id, [...outOf(w, m, 0), ...outOf(w, m, 1)]])), away, routs: new Map(w.wars.list.map((x) => [x.id, [...(x.routs ?? [0, 0])]])), sides: w.wars.list.map((x) => x.sides.map((s) => [...s])) };
  }

  /** Who of a nation at war is on the march to a point of its border with another, where one of the two prepares a war on the other. */
  private bound(w: World): Bound[] {
    const f = w.formations.cols;
    const out: Bound[] = [];
    for (const [m, { target }] of w.massing) for (const [n, t] of [[m, target], [target, m]] as const) {
      if (!w.wars.nations().has(n)) continue;
      const points = new Set(massPoints(w, n, t));
      w.formations.forEach((id) => {
        if (f.nation[id] === n && f.moving[id] === 1 && points.has(f.targetCell[id]!)) out.push({ id, to: f.targetCell[id]!, n, t });
      });
    }
    return out;
  }

  /** Whether an enemy of nation `n` stands before its capital. */
  private threatened(w: World, n: number): boolean {
    const f = w.formations.cols;
    const { capitalX, capitalY } = w.nations.cols;
    return w.formations.ids().some((id) => w.wars.atWar(n, f.nation[id]!) && !w.offLand(id) && cellDist(w, f.x[id]!, f.y[id]!, capitalX[n]!, capitalY[n]!) <= w.atSize(GATES + 1));
  }

  /** Each hour: whom of `was`, bound for a border an hour ago, its generals halted on the way, or called to a place far off, or turned to one nearer too often. */
  private kept(w: World, was: readonly Bound[]): string[] {
    const f = w.formations.cols;
    const out: string[] = [];
    // (Seed 9, March 1812: Belgium rose at midnight, France's plan of noon had its men on the way to Austria's border back, and the war prepared there was off the list at the next midnight.)
    const other = (n: number): boolean => w.wars.list.some((x) => x.sides.some((side) => side.includes(n)) && !w.warfare?.longWar(x));
    for (const { id, to, n, t } of was) {
      if (other(n) || !w.formations.has(id) || f.nation[id] !== n || w.offLand(id) || f.engaged[id] === 1 || f.retreat[id]! > 0) continue;
      const massing = [w.massing.get(n)?.target === t ? n : 0, w.massing.get(t)?.target === n ? t : 0].find((m) => m !== 0);
      const points = massing === undefined ? [] : massPoints(w, n, t);
      if (!points.includes(to)) continue;
      const said = `its border with ${this.tag(t)}`;
      if (f.moving[id] !== 1) {
        if (Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!) !== to) out.push(`border: a formation of ${this.tag(n)}'s was halted on its way to ${said}`);
      } else if (!points.includes(f.targetCell[id]!)) {
        const now = f.targetCell[id]!;
        const key = `${massing} ${w.massing.get(massing!)!.since} ${id}`;
        this.turned.set(key, (this.turned.get(key) ?? 0) + 1);
        const [x, y] = [(now % w.cells.w) + 0.5, Math.floor(now / w.cells.w) + 0.5];
        const { capitalX, capitalY } = w.nations.cols;
        const [far, left, was] = [cellDist(w, f.x[id]!, f.y[id]!, x, y), cellDist(w, x, y, capitalX[n]!, capitalY[n]!), cellDist(w, f.x[id]!, f.y[id]!, capitalX[n]!, capitalY[n]!)];
        const home = now === capitalCell(w, n) || (far <= w.atSize(BACK) && left < was) || (w.wars.atWar(n, w.cells.controller[now]!) && left <= w.atSize(GATES + 1));
        if (!home && far > w.atSize(CALLED) && !this.threatened(w, n)) out.push(`border: a formation of ${this.tag(n)}'s was called to a place far off on its way to ${said}`);
        else if (this.turned.get(key) === TURNS) out.push(`border: a formation of ${this.tag(n)}'s was turned round ${TURNS} times on its way to ${said}`);
      }
    }
    return out;
  }

  /** Each hour: the wars between states in which nothing was done for longer than they may go on so, told once a day. */
  private quiet(w: World): string[] {
    const f = w.formations.cols;
    const fighting: number[] = [];
    w.formations.forEach((id) => void (f.engaged[id] === 1 && fighting.push(id)));
    const { occupied } = w.landCounts();
    const out: string[] = [];
    for (const x of w.wars.list) {
      if (x.rising || x.inner) continue;
      const [A, D] = x.sides;
      const held = [[A, D] as const, [D, A] as const].map(([a, d]) => d.reduce((s, v) => a.reduce((k, o) => k + (occupied.get(v * 65536 + o) ?? 0), s), 0)).join();
      const [ours, theirs] = [A, D].map((side) => fighting.filter((id) => side.includes(f.nation[id]!))) as [number[], number[]];
      const met = (a: number, b: number): boolean => (w.isFleet(a) ? w.seaBattles.some((r) => r.fleets.includes(a) && r.fleets.includes(b)) : !w.offLand(b) && cellDist(w, f.x[a]!, f.y[a]!, f.x[b]!, f.y[b]!) <= 2 * w.atSize(CONTACT_CELLS));
      const sits = w.sieges.some((s) => w.tick - s.last < 24 && ((A.includes(s.of) && D.includes(s.by)) || (D.includes(s.of) && A.includes(s.by))));
      const was = this.done.get(x.id);
      if (!was || was.held !== held || sits || ours.some((a) => theirs.some((b) => met(a, b)))) {
        this.done.set(x.id, { tick: w.tick, held });
        continue;
      }
      const days = (w.tick - was.tick) / 24;
      if (w.tick % 24 !== 0 || days <= this.file.peace.still + 1 || w.tick <= (x.stands ?? 0) + 24 || x.sides.some((side) => this.file.war?.holds[this.tag(side[0]!)] !== undefined)) continue;
      out.push(`quiet: the war of ${this.tag(A[0]!)} on ${this.tag(D[0]!)} goes on after ${Math.floor(days)} days in which nobody fought, besieged or took land, over ${this.file.peace.still}`);
    }
    return out;
  }

  /** Once a day: whose army stands by one that it could beat, and has for the days of STANDS. */
  private forgotten(w: World): string[] {
    const f = w.formations.cols;
    const cellOf = (id: number): number => Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!);
    const inWars = w.wars.nations();
    const land = new Map<number, number[]>([...inWars].map((n) => [n, []]));
    w.formations.forEach((id) => {
      if (!w.offLand(id)) land.get(f.nation[id]!)?.push(id);
    });
    const { grid, graph } = navOf(w);
    const now = new Map<string, Stood>();
    const out: string[] = [];
    const rulers = w.wars.list.filter((x) => rulerSide(x) >= 0 && !x.rising!.arms).map((x) => x.sides[rulerSide(x) as 0 | 1][0]!);
    for (const war of w.wars.list) {
      if (war.rising || war.inner) continue;
      for (const s of [0, 1] as const) {
        const armies = massesOf(w, war.sides[1 - s]!.flatMap((m) => land.get(m) ?? []).filter((id) => !worksAt(w, cellOf(id))));
        for (const n of war.sides[s]) {
          if (!aiRuns(w, n, AiLayer.army) || hasFrontOrders(w, n) || war.corps?.some(([m]) => m === n) || rulers.includes(n)) continue;
          const foes = [...inWars].filter((o) => w.wars.atWar(n, o)).flatMap((o) => land.get(o)!);
          const besieges = (id: number): boolean => w.sieges.some((q) => w.forts?.before(w, cellOf(id)).some((x) => x.id === q.fort));
          const free = land.get(n)!.filter((id) => f.engaged[id] !== 1 && f.retreat[id] === 0 && f.home[id] === 0 && f.org[id]! >= this.rules.fit && !playerHeld(w, id) && !(w.forts && shelterOf(w, id)));
          for (const [i, at] of STANDS.entries()) for (const m of armies) {
            if (m.might < this.rules.each || m.ids.some((id) => f.engaged[id] === 1)) continue;
            const near = free.filter((id) => cellDist(w, f.x[id]!, f.y[id]!, m.x, m.y) <= w.atSize(at.near) && (at.sieges || !besieges(id))).sort((a, b) => f.strength[b]! - f.strength[a]! || a - b);
            const walls = new Set(at.sieges ? near.flatMap((id) => w.forts?.before(w, cellOf(id)) ?? []) : []);
            const inside = foes.filter((id) => walls.has(shelterOf(w, id)!));
            // The men that the sieges take, of those who sit before the works first, and what might that leaves: a man of one state is worth more than one of another's (R565: 26 French divisions before Cádiz).
            const bound = GUNS_AT * inside.reduce((k, id) => k + f.strength[id]!, [...walls].reduce((k, x) => k + x.garrison, 0));
            const [sit, stand] = [near.filter((id) => at.sieges && besieges(id)), near.filter((id) => !(at.sieges && besieges(id)))].map((ids) => ({ men: ids.reduce((k, id) => k + f.strength[id]!, 0), might: ids.reduce((k, id) => k + mightOf(w, id), 0) })) as [{ men: number; might: number }, { men: number; might: number }];
            const left = (l: { men: number; might: number }, men: number): number => (l.men > 0 ? l.might * Math.max(0, 1 - men / l.men) : 0);
            const might = left(sit, bound) + left(stand, Math.max(0, bound - sit.men));
            if (near.length === 0 || might < at.odds * m.might) continue;
            const pass = passageOf(w, n);
            const ways = new Map<number, boolean>();
            const way = (to: number): boolean => ways.get(to) ?? (ways.set(to, findRoute(grid, graph, Mobility.foot, cellOf(near[0]!), to, pass) !== null), ways.get(to)!);
            if (!way(m.cell)) continue;
            const friends = foes.filter((id) => !m.ids.includes(id) && !inside.includes(id) && cellDist(w, f.x[id]!, f.y[id]!, m.x, m.y) <= w.atSize(at.about) && way(cellOf(id))).reduce((k, id) => k + mightOf(w, id), 0);
            if (might < at.odds * (m.might + friends)) continue;
            const key = `${i} ${n} ${m.ids.reduce((a, b) => (f.strength[b]! > f.strength[a]! || (f.strength[b] === f.strength[a] && b < a) ? b : a))}`;
            const men = near.reduce((k, id) => k + f.strength[id]!, 0);
            const own = [near.reduce((k, id) => k + f.x[id]! * f.strength[id]!, 0) / men, near.reduce((k, id) => k + f.y[id]! * f.strength[id]!, 0) / men] as const;
            // Who marches after one that goes back before him stands by nobody: 79,000 Russians followed 18,000 Swedes down the length of Sweden, 100 km behind them.
            const was = this.stood.get(key);
            const chase = was !== undefined && cellDist(w, ...was.foe, m.x, m.y) > w.atSize(at.near) && cellDist(w, ...was.own, ...own) > w.atSize(at.near);
            const since = was && !chase ? was : { days: 0, foe: [m.x, m.y] as const, own };
            const days = since.days + 1;
            now.set(key, { ...since, days });
            if (days === at.days) out.push(`stands: ${Math.round(might / 1000)}k of ${this.tag(n)}'s have stood ${days} days by ${Math.round((m.might + friends) / 1000)}k of ${this.tag(f.nation[m.ids[0]!]!)}'s, with a way to them`);
          }
        }
      }
    }
    this.stood = now;
    return out;
  }

  /** Once a day: whose army has stood still for IDLE.days while an enemy holds land of its side's own that nobody is by. */
  private idle(w: World): string[] {
    const f = w.formations.cols;
    const { w: W, owner, controller } = w.cells;
    const cellOf = (id: number): number => Math.floor(f.y[id]!) * W + Math.floor(f.x[id]!);
    const inWars = [...w.wars.nations()].sort((a, b) => a - b);
    const land = new Map<number, number[]>(inWars.map((n) => [n, []]));
    w.formations.forEach((id) => {
      if (!w.offLand(id)) land.get(f.nation[id]!)?.push(id);
    });
    const { grid, graph } = navOf(w);
    const now = new Map<number, number>();
    const out: string[] = [];
    const nb: number[] = [];
    for (const n of inWars) {
      const own = land.get(n)!;
      if (own.length < IDLE.least || !aiRuns(w, n, AiLayer.army) || hasFrontOrders(w, n)) continue;
      if (w.wars.list.some((x) => x.sides.some((side) => side.includes(n)) && (x.rising || x.inner || x.corps?.some(([m]) => m === n)))) continue;
      if (own.some((id) => f.moving[id] === 1 || f.engaged[id] === 1 || f.retreat[id] !== 0 || f.home[id] !== 0 || playerHeld(w, id) || (w.forts?.before(w, cellOf(id)).length ?? 0) > 0)) continue;
      const free = own.filter((id) => f.org[id]! >= this.rules.fit && !(w.forts && shelterOf(w, id)));
      const mine = (m: number): boolean => m === n || w.wars.sameSide(n, m);
      const friends = inWars.filter((m) => m !== n && mine(m)).flatMap((m) => land.get(m)!);
      const armies = massesOf(w, inWars.filter((m) => w.wars.atWar(n, m)).flatMap((m) => land.get(m)!));
      const forts = (w.forts?.of(w) ?? []).filter((x) => w.wars.atWar(n, controller[x.cell]!));
      const off = (c: number, x: number, y: number): number => cellDist(w, (c % W) + 0.5, Math.floor(c / W) + 0.5, x, y);
      const pass = passageOf(w, n);
      const way = (from: number, to: number): boolean => grid.component[from] === grid.component[to] && findRoute(grid, graph, Mobility.foot, from, to, pass) !== null;
      // One cell of it to a square: a search for each would be one for each cell of a long front.
      const side = w.atSize(IDLE.near);
      const lost = new Map<string, number>();
      for (const c of frontierOf(w)) {
        if (!mine(controller[c]!)) continue;
        for (const k of frontNeighbours(w, c, nb)) if (mine(owner[k]!) && w.wars.atWar(n, controller[k]!) && !worksAt(w, k)) lost.set(`${Math.floor((k % W) / side)} ${Math.floor(k / W / side)}`, k);
      }
      const left = [...lost.values()].find((k) => {
        if (friends.some((id) => off(k, f.x[id]!, f.y[id]!) <= w.atSize(IDLE.about)) || forts.some((x) => off(k, (x.cell % W) + 0.5, Math.floor(x.cell / W) + 0.5) <= side)) return false;
        const near = free.sort((a, b) => off(k, f.x[a]!, f.y[a]!) - off(k, f.x[b]!, f.y[b]!) || a - b).slice(0, IDLE.least);
        return near.length === IDLE.least && near.every((id) => way(cellOf(id), k)) && !armies.some((m) => way(m.cell, k));
      });
      if (left === undefined) continue;
      const days = (this.idled.get(n) ?? 0) + 1;
      now.set(n, days);
      if (days === IDLE.days) out.push(`idle: ${this.tag(n)}'s army has stood still for ${days} days with land of ${this.tag(owner[left]!)}'s in ${this.tag(controller[left]!)}'s hands and nobody on it`);
    }
    this.idled = now;
    return out;
  }

  /** Every EMPTY.every days: who has left land of its own that nobody is on to an enemy for EMPTY.days, with a tenth of its army standing still. */
  private empty(w: World): string[] {
    const f = w.formations.cols;
    const { owner, controller } = w.cells;
    const { grid, graph } = navOf(w);
    const cellOf = (id: number): number => Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!);
    const was = this.stoodAt;
    this.stoodAt = new Map();
    const armies = new Map<number, number[]>();
    w.formations.forEach((id) => {
      if (w.offLand(id)) return;
      this.stoodAt.set(id, cellOf(id));
      armies.set(f.nation[id]!, [...(armies.get(f.nation[id]!) ?? []), id]);
    });
    /** Whether a formation is where it was at the last look, or by it: an army before another shifts a cell or two (France's before Narbonne, 1812). */
    const still = (id: number): boolean => {
      const c = was.get(id);
      return c !== undefined && cellDist(w, f.x[id]!, f.y[id]!, (c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5) <= w.atSize(EMPTY.still);
    };
    const now = new Map<string, number>();
    const out: string[] = [];
    for (const n of [...w.wars.nations()].sort((a, b) => a - b)) {
      const own = armies.get(n) ?? [];
      if (own.length < EMPTY.army || !aiRuns(w, n, AiLayer.army) || hasFrontOrders(w, n)) continue;
      const foes = [...armies].filter(([m]) => w.wars.atWar(n, m)).flatMap(([, l]) => l);
      const free = own.filter((id) => still(id) && f.moving[id] !== 1 && f.engaged[id] !== 1 && f.retreat[id] === 0 && f.home[id] === 0 && f.org[id]! >= this.rules.fit && !playerHeld(w, id) && (w.forts?.before(w, cellOf(id)).length ?? 0) === 0 && !(w.forts && shelterOf(w, id)));
      if (free.length < EMPTY.share * own.length) continue;
      const pieceAt = piecesOf(grid, graph, passageOf(w, n));
      const at = free.map((id) => pieceAt(cellOf(id)));
      const tenth = EMPTY.share * own.reduce((k, id) => k + mightOf(w, id), 0);
      const hosts = massesOf(w, foes).filter((m) => m.might > tenth);
      /** Whether one of their armies stands on the way from `id` to (x, y): Mantua lay behind fifty Italian formations, and Austria's 44 stood before those (autumn 1849, seed 2 at S). */
      const barred = (id: number, x: number, y: number): boolean => {
        const [dx, dy] = [x - f.x[id]!, y - f.y[id]!];
        const far = Math.hypot(dx, dy);
        return hosts.some((m) => {
          const [ax, ay] = [m.x - f.x[id]!, m.y - f.y[id]!];
          return Math.hypot(dx - ax, dy - ay) < far && ax * dx + ay * dy < far * far && Math.abs(ax * dy - ay * dx) <= w.atSize(EMPTY.near) * far;
        });
      };
      let most: [days: number, province: number] | undefined;
      const left: { a: number; c: number; x: number; y: number }[] = [];
      const by = (id: number, x: number, y: number): boolean => cellDist(w, f.x[id]!, f.y[id]!, x, y) <= w.atSize(EMPTY.near);
      const off = (c: number, x: number, y: number): number => cellDist(w, (c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5, x, y);
      // (Of a province: a coast's cell that is of none, one of them by Marseilles, is no land that an army goes for.)
      for (let a = 1; a < graph.nodeCount; a++) {
        const c = graph.centre[a]!;
        if (c < 0 || w.cells.province[c] !== a || owner[c] !== n || !w.wars.atWar(n, controller[c]!) || worksAt(w, c)) continue;
        const [x, y] = [(c % w.cells.w) + 0.5, Math.floor(c / w.cells.w) + 0.5];
        if (foes.some((id) => by(id, x, y)) || free.filter((id, i) => at[i] === pieceAt(c) && !barred(id, x, y)).length < EMPTY.share * own.length) continue;
        left.push({ a, c, x, y });
      }
      // (Who has a tenth out already takes it back as fast as they march: Hungary in the autumn of 1850, the rest of its army shut up in its capital. So does who has it on the way there:
      // from St Petersburg to the Caucasus is two months, 1812, seed 99. On the way is who has come nearer since the last look by a quarter of what ten days' march makes: not France's few of 1813, seed 3,
      // for Nantes one day and for Magdeburg the next, of whom three at the most of fifty made any way. Which land it is does not matter: that nearest the front is another on most days, ROADMAP R568.)
      const goes = (id: number): boolean => {
        const [from, to] = [was.get(id), f.targetCell[id]!];
        if (from === undefined || f.moving[id] !== 1 || !left.some((p) => off(to, p.x, p.y) <= w.atSize(EMPTY.near))) return false;
        const [x, y] = [(to % w.cells.w) + 0.5, Math.floor(to / w.cells.w) + 0.5];
        return off(from, x, y) - cellDist(w, f.x[id]!, f.y[id]!, x, y) >= w.atSize(EMPTY.gone);
      };
      const about = own.filter((id) => !still(id) && (goes(id) || (left.some((p) => by(id, p.x, p.y)) && !foes.some((e) => by(id, f.x[e]!, f.y[e]!)))));
      if (about.length >= EMPTY.share * own.length) continue;
      for (const { a, c } of left) {
        const key = `${n} ${a}`;
        const days = (this.leftFor.get(key) ?? 0) + EMPTY.every;
        now.set(key, days);
        if (days === EMPTY.days && (!most || days > most[0])) most = [days, c];
      }
      if (most) out.push(`empty: ${this.tag(n)} has left land of its own at ${most[1] % w.cells.w},${Math.floor(most[1] / w.cells.w)} to ${this.tag(controller[most[1]]!)} for ${most[0]} days with nobody on it; ${free.length} of its ${own.length} formations stand still`);
    }
    this.leftFor = now;
    return out;
  }

  /** Whether a way over land leads from where formation `id` of nation `n` stands to cell `seat`, over anybody's land but an enemy's, and over no strait. */
  private dry(w: World, n: number, id: number, seat: number): boolean {
    const { w: W, controller } = w.cells;
    const { grid } = navOf(w);
    const f = w.formations.cols;
    const from = Math.floor(f.y[id]!) * W + Math.floor(f.x[id]!);
    const seen = new Uint8Array(controller.length);
    const open = (c: number): boolean => grid.component[c] !== 0 && w.cells.terrain[c] !== Terrain.Crossing && !w.wars.atWar(n, controller[c]!);
    const stack = [from];
    seen[from] = 1;
    while (stack.length > 0) {
      const c = stack.pop()!;
      if (c === seat) return true;
      for (const k of [c - W, c + W, c % W > 0 ? c - 1 : -1, c % W < W - 1 ? c + 1 : -1]) {
        if (k < 0 || k >= seen.length || seen[k] !== 0 || !open(k)) continue;
        seen[k] = 1;
        stack.push(k);
      }
    }
    return false;
  }

  /** Every SHUT.every days: whose army has a large part of itself where no way leads out, and has for SHUT.days. */
  private shut(w: World): string[] {
    const f = w.formations.cols;
    const { controller } = w.cells;
    const { grid, graph } = navOf(w);
    const cellOf = (id: number): number => Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!);
    const armies = new Map<number, number[]>();
    w.formations.forEach((id) => {
      if (!w.offLand(id)) armies.set(f.nation[id]!, [...(armies.get(f.nation[id]!) ?? []), id]);
    });
    const now = new Map<number, number>();
    const out: string[] = [];
    for (const [n, all] of armies) {
      const seat = capitalCell(w, n);
      const own = seat < 0 ? [] : all.filter((id) => grid.component[cellOf(id)] === grid.component[seat]);
      if (own.length < SHUT.army || !aiRuns(w, n, AiLayer.army)) continue;
      const pieceAt = piecesOf(grid, graph, passageOf(w, n));
      const there = new Map<number, number>();
      const used = new Set([-1]);
      for (const id of own) {
        const p = pieceAt(cellOf(id));
        if (p === pieceAt(seat)) continue;
        if (f.home[id] !== 0) used.add(p);
        else if (!playerHeld(w, id)) there.set(p, (there.get(p) ?? 0) + 1);
      }
      const large = [...there].filter(([p, k]) => !used.has(p) && k > SHUT.corps && k >= SHUT.share * own.length);
      if (large.length === 0) continue;
      // How much of its land is where, by the provinces' middles; and where it has an enemy, or is to have one.
      const land = new Map<number, number>();
      let whole = 0;
      for (let a = 1; a < graph.nodeCount; a++) {
        const c = graph.centre[a]!;
        if (c < 0 || controller[c] !== n || grid.component[c] !== grid.component[seat]) continue;
        land.set(pieceAt(c), (land.get(pieceAt(c)) ?? 0) + graph.cells[a]!);
        whole += graph.cells[a]!;
      }
      w.formations.forEach((id) => {
        if (w.wars.atWar(n, f.nation[id]!) && !w.offLand(id)) used.add(pieceAt(cellOf(id)));
      });
      const against = [...w.nations.ids().filter((m) => w.wars.atWar(n, m)), ...[...w.massing].flatMap(([m, { target }]) => (m === n ? [target] : target === n && w.massTold.has(m) ? [m] : []))];
      for (const m of against) for (const p of massPoints(w, n, m)) used.add(pieceAt(p));
      if (!used.has(pieceAt(seat))) continue;
      const [p, k] = large.find(([q, i]) => !used.has(q) && i > (2 * own.length * (land.get(q) ?? 0)) / whole && this.dry(w, n, own.find((id) => pieceAt(cellOf(id)) === q)!, seat)) ?? [-1, 0];
      if (p < 0) continue;
      const days = (this.shutFor.get(n) ?? 0) + SHUT.every;
      now.set(n, days);
      if (days === SHUT.days) out.push(`shut: ${k} of the ${own.length} formations of ${this.tag(n)}'s have stood for ${days} days where no way leads to its capital, nor to an enemy`);
    }
    this.shutFor = now;
    return out;
  }

  /** After it: the lines the hour broke, `events` its events. `hand`: not an hour but a battle fought by hand was between the two looks (ROADMAP R560): what goes by the day is not counted again. */
  check(w: World, events: readonly number[], hand = false): string[] {
    const was = this.was;
    this.was = null;
    if (!was || !w.warfare) return [];
    const out: string[] = !hand && w.tick % 24 === 0 && w.wars.list.length > 0 ? [...this.forgotten(w), ...this.idle(w)] : [];
    if (!hand && w.tick % (24 * SHUT.every) === 0) out.push(...this.shut(w));
    if (!hand && w.tick % (24 * EMPTY.every) === 0) out.push(...this.empty(w));
    if (!hand) out.push(...this.quiet(w), ...this.kept(w, was.bound));
    const { tag } = this;
    const f = w.formations.cols;
    const nc = w.nations.cols;
    const has = (id: number): boolean => w.formations.has(id);
    const atWar = (x: number, y: number): boolean => w.wars.atWar(x, y) || was.sides.some(([a, b]) => (a!.includes(x) && b!.includes(y)) || (a!.includes(y) && b!.includes(x)));
    const known = new Map([...was.majors, ...w.battles.majors].map((m) => [m.id, m]));
    const ended = new Set<number>();
    let tolls = 0;
    let falls = 0;
    for (let i = 0; i < events.length; i += 6) {
      const [kind, a, b] = [events[i + 1]!, events[i + 2]!, events[i + 3]!];
      if (kind === EventKind.BattleToll) tolls++;
      if (kind === EventKind.FortressFell) falls++;
      if (kind === EventKind.MajorBattleStarted) {
        if (this.begun.has(a)) out.push(`told: battle ${a} began twice`);
        this.begun.add(a);
        const m = known.get(a);
        if (!m) continue; // begun and over in the hour
        const came = [0, 1].map((k) => (m.fought ?? []).reduce((s, x) => s + (x[1] === k ? x[2] : 0), 0));
        if (came[0]! + came[1]! < this.rules.men || Math.min(...came) < this.rules.each) out.push(`begun: battle ${a} with ${Math.round(came[0]!)} men against ${Math.round(came[1]!)}`);
      }
      if (kind !== EventKind.MajorBattleEnded) continue;
      if (!this.begun.has(a) || ended.has(a)) out.push(`told: battle ${a} ended ${ended.has(a) ? 'twice' : 'and never began'}`);
      ended.add(a);
      const toll = events[i + 7] === EventKind.BattleToll;
      if (toll !== (b !== 0)) out.push(`toll: battle ${a}, ${b !== 0 ? `won by ${tag(b)}, has none` : 'that nobody won, has one'}`);
      if (toll) tolls--;
      const m = known.get(a);
      if (!m || !toll) continue;
      const loser = events[i + 9]!;
      const k = m.camps[0].includes(loser) ? 0 : 1;
      if (events[i + 8] !== b || !m.camps[k].includes(loser) || !m.camps[1 - k]!.includes(b)) out.push(`toll: of battle ${a}, won by ${tag(b)}: ${tag(events[i + 8]!)} over ${tag(loser)}`);
      // The beaten about the field, while their war goes on.
      const reach = w.atSize(END_CELLS);
      const fought = w.tick - 1 - m.lastTick >= MAJOR_END_HOURS ? new Set((m.fought ?? []).map((x) => x[0])) : null;
      w.formations.forEach((id) => {
        const n = f.nation[id]!;
        if (!m.camps[k].includes(n) || (fought && !fought.has(id)) || nc.living[n] !== 1 || !w.wars.atWar(n, b) || w.offLand(id) || cellDist(w, f.x[id]!, f.y[id]!, m.x, m.y) > reach || (w.forts && shelterOf(w, id))) return;
        if (f.retreat[id] === 0 ? f.moving[id] === 1 : f.org[id]! > this.rules.order + 1e-9 || f.retreat[id]! > this.rules.hours) out.push(`beaten: a formation of ${tag(n)}'s with ${f.org[id]!.toFixed(2)} of its order, ${f.retreat[id]} hours out of the fight`);
      });
    }
    if (tolls > 0) out.push(`toll: ${tolls} told with no battle's end before them`);
    const now = new Set(w.battles.majors.map((m) => m.id));
    for (const m of was.majors) if (!now.has(m.id) && !ended.has(m.id)) out.push(`told: battle ${m.id} of ${tag(m.camps[0][0]!)} and ${tag(m.camps[1][0]!)} is over and not told`);
    for (const m of w.battles.majors) {
      if (!this.begun.has(m.id)) out.push(`told: battle ${m.id} goes on and was not told`);
      if (m.startTick === w.tick - 1 && !m.camps[0].some((x) => m.camps[1].some((y) => atWar(x, y)))) out.push(`begun: battle ${m.id} between ${tag(m.camps[0][0]!)} and ${tag(m.camps[1][0]!)}, who are at peace`);
      const left = m.camps.flatMap((_, k) => outOf(w, m, k as 0 | 1));
      for (const n of left) if (was.left.get(m.id)?.includes(n)) out.push(`left: battle ${m.id} still has ${tag(n)}, who is out of the war`);
      const seen = new Set<number>();
      for (const [id, camp] of m.fought ?? []) {
        if (id === 0) continue;
        if (seen.has(id)) out.push(`fought: battle ${m.id} has a formation twice`);
        seen.add(id);
        // Its nation gone in this hour, the number may be another's: it is struck out in the next.
        if (has(id) && left.length === 0 && !m.camps[camp].includes(f.nation[id]!)) out.push(`fought: battle ${m.id} has a formation of ${tag(f.nation[id]!)}'s in a camp it is not of`);
      }
    }
    // (`engaged` is the hour's until the next: right after a battle by hand it still has who broke in that hour.)
    if (!hand) for (const id of was.away) if (has(id) && f.retreat[id]! > 0 && f.engaged[id] === 1) out.push(`out: a formation of ${tag(f.nation[id]!)}'s fights on its way back`);
    for (const x of w.wars.list) {
      const had = was.routs.get(x.id) ?? [0, 0];
      const fell = [0, 1].map((s) => (x.routs?.[s] ?? 0) - had[s]!);
      const battles = ended.size + falls;
      if (fell.some((r) => !(r >= 0) || r > battles + 1e-9)) out.push(`routs: a side of war ${x.id} was beaten with ${fell.map((r) => r.toFixed(2)).join(' and ')} of its army in ${ended.size} battles and ${falls} falls`);
    }
    return out;
  }
}
