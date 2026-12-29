import { EventKind } from '../../src/shared/events';
import type { MajorBattle } from '../../src/sim/battles';
import { shelterOf } from '../../src/sim/fortresses';
import { cellDist } from '../../src/sim/systems/elements';
import { outOf } from '../../src/sim/systems/fieldBattles';
import { END_CELLS, MAJOR_END_HOURS } from '../../src/sim/systems/majorBattles';
import type { World } from '../../src/sim/world';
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
//   routs    a battle weighs in the war as the share of its army that a side was beaten with: 1 at the most; a fortress that fell (ROADMAP R528) as that which laid down its arms.

interface Was {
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
  /** The file's figures: what the checker judges by, whatever the world has. */
  private readonly rules: (typeof EUROPE)[OldWorld]['warfare']['battles'];
  constructor(
    private readonly tag: (n: number) => string,
    start: OldWorld = '1848',
  ) {
    this.rules = EUROPE[start].warfare.battles;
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
    this.was = { majors: [...w.battles.majors], left: new Map(w.battles.majors.map((m) => [m.id, [...outOf(w, m, 0), ...outOf(w, m, 1)]])), away, routs: new Map(w.wars.list.map((x) => [x.id, [...(x.routs ?? [0, 0])]])), sides: w.wars.list.map((x) => x.sides.map((s) => [...s])) };
  }

  /** After it: the lines the hour broke, `events` its events. */
  check(w: World, events: readonly number[]): string[] {
    const was = this.was;
    this.was = null;
    if (!was || !w.warfare) return [];
    const out: string[] = [];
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
    for (const id of was.away) if (has(id) && f.retreat[id]! > 0 && f.engaged[id] === 1) out.push(`out: a formation of ${tag(f.nation[id]!)}'s fights on its way back`);
    for (const x of w.wars.list) {
      const had = was.routs.get(x.id) ?? [0, 0];
      const fell = [0, 1].map((s) => (x.routs?.[s] ?? 0) - had[s]!);
      const battles = ended.size + falls;
      if (fell.some((r) => !(r >= 0) || r > battles + 1e-9)) out.push(`routs: a side of war ${x.id} was beaten with ${fell.map((r) => r.toFixed(2)).join(' and ')} of its army in ${ended.size} battles and ${falls} falls`);
    }
    return out;
  }
}
