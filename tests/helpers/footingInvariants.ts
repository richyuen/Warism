import file1805 from '../../data/scenarios/1805/warfare.json' with { type: 'json' };
import file1848 from '../../data/scenarios/1848/warfare.json' with { type: 'json' };
import { isMonthStart } from '../../src/shared/calendar';
import { EventKind } from '../../src/shared/events';
import { HISTORY_STRIDE } from '../../src/sim/history';
import { monthlyAccounts, UPKEEP_SCALE } from '../../src/sim/systems/economy';
import { refillable } from '../../src/sim/systems/production';
import { PlayerOrderKind, type World } from '../../src/sim/world';
import type { OldWorld } from './europeFiles';

// ROADMAP R589 (as ADR-804 asks of every feature that brings rules): the footing of peace (`src/sim/footing.ts`), hour by hour, held against the scenario's file and not against the world's copy of it.
//   kept     while a state calls nobody up, the men that it has on leave are in its pool, every one of them: nobody else has them;
//   heir     those on leave of a state that joins another in that hour (annexed, or in a union) are the other's from there on;
//   home     somebody goes on leave on a month's first alone, and not of a state that at both ends of that hour fights, prepares a war or knows of one prepared on it, nor of one that has fought within `after` months;
//   class    the men on leave grow in a month by those whom the formations sent and by a twelfth of the file's `class` of who is with the colours at the most; and by no recruit once they are as many as its formations are short of;
//   part     a formation sends `month` of its men home at a time at the most and keeps `least` of them; one that is in a fight, on the march, on an order or outside its own country sends nobody;
//   back     who has called his men up for five weeks on end has nobody on leave, or no formation short of men that has been at rest in his own country as long: one is filled up in four, and who comes home from a lost
//            battle is short anew (Prussia in seed 3 of 1805: off half filled, beaten on day 551, home on day 556 with 7,200 men of 8,510);
//   early    nobody declares the war that he prepares while more than a tenth of those he called up are still on leave, in the first `days` of his preparing it;
//   aboard   nor goes a formation aboard for another's shore that is short of more than a tenth of its men, while they are on their way to it in its own country;
//   size     of a state that has called nobody up for a year and a half, each formation of a year's standing that rests in its own country has no more than its part of its men: what the state's army cost it as the game began,
//            as a share of its income (the file's `share` for one that came later), of its income of today, over what all its formations cost at full strength; the most of the last twelve months, for an income goes up and down, a
//            formation raised in peace leaves each of the others a smaller part (Wallachia's one brigade and a division beside it: 1 and .32 in a month), and the men go home by tenths.
//   low      an army that has been calm as long, and whose state had a year's income in hand on each first of the last twelve months, as much on the last as on the first of them, and has men for it, costs no less than four fifths of
//            that share of the least of those incomes (or of what it costs whole): one that came home beaten has been filled up to its footing of peace.

const FILES = { '1805': file1805.footing, '1848': file1848.footing };
const MONTH = 730.5;
const WEEKS = 35 * 24;
const CALM = 18 * MONTH;
const YEAR = 365 * 24;

/** Whether nation `n` has a war, prepares one or knows of one prepared on it. */
const calling = (w: World, n: number): boolean => w.wars.fights(n) || w.massing.has(n) || [...w.massTold].some((by) => w.massing.get(by)?.target === n);

/** What tells one formation from another: its number is given to a new one once it is gone. */
const keyOf = (w: World, id: number): number => w.formations.generation[id]! * 1e6 + id;

/** Whether formation `id` rests in its own country, on nobody's order. */
function rests(w: World, id: number): boolean {
  const f = w.formations.cols;
  const order = w.playerOrders.get(id);
  if (w.offLand(id) || w.heroes.has(id) || (order !== undefined && order.kind !== PlayerOrderKind.kept)) return false;
  if (f.engaged[id] === 1 || f.moving[id] === 1 || f.retreat[id] !== 0) return false;
  const c = Math.floor(f.y[id]!) * w.cells.w + Math.floor(f.x[id]!);
  return w.cells.owner[c] === f.nation[id] && w.cells.controller[c] === f.nation[id];
}

export class FootingBook {
  private readonly rule: (typeof FILES)['1848'] & { stays?: Readonly<Record<string, number>> };
  /** By nation, the share of its income that its army is to cost in peace: reckoned here as the game begins, and the world's own where the book is opened later. */
  private readonly share = new Map<number, number>();
  private leave = new Map<number, number>();
  /** By nation, the men in its pool, and on a month's first those of its formations at full strength. */
  private pools = new Map<number, number>();
  private whole = new Map<number, number>();
  private called = new Set<number>();
  /** By nation, the hour since which it calls its men up on end, or calls nobody; and the last in which it fought. */
  private readonly since = new Map<number, [called: boolean, tick: number]>();
  private readonly fought = new Map<number, number>();
  /** By formation (`keyOf`), the hour in which it was first seen; of those of the start long before. */
  private readonly seen = new Map<number, number>();
  /** By formation (`keyOf`) of a state that has men on leave and calls them up, the day's first hour since which it rests in its own country. */
  private rested = new Map<number, number>();
  /** By nation, its part on the last twelve months' firsts. */
  private readonly parts = new Map<number, number[]>();
  /** By nation, the months of income in its treasury on those firsts, and what share of its income its army may cost. */
  private readonly purse = new Map<number, number[]>();
  private readonly least = new Map<number, number[]>();
  /** By nation, those on leave as the last of them had gone. */
  private readonly most = new Map<number, number>();
  /** As the hour opens: of who has more than a tenth of them still away, the war he prepares, on whom and since which day, and his formations at home that are short of men (`keyOf`: their men, and of how many). */
  private prepared = new Map<number, readonly [on: number, day: number]>();
  private waits = new Map<number, readonly [men: number, whole: number]>();
  /** As a month's first opens, each formation's men and whether it rests. */
  private men: Map<number, [men: number, rests: boolean]> | null = null;

  constructor(
    private readonly tag: (n: number) => string,
    start: OldWorld,
    w: World,
  ) {
    this.rule = FILES[start];
    if (w.tick === 0) {
      const [upkeep] = this.costs(w);
      const { gross } = monthlyAccounts(w, w.rules!.tables);
      w.nations.forEach((n) => {
        if ((upkeep.get(n) ?? 0) > 0 && gross[n]! > 0) this.share.set(n, ((this.rule.stays?.[tag(n)] ?? this.rule.starts) * upkeep.get(n)!) / gross[n]!);
      });
    } else for (const [n, x] of w.footing) { this.share.set(n, x.share); this.most.set(n, Math.max(x.called, x.leave)); } // (A run is checked in stretches: of a later one the start is not to be seen.)
    for (const id of w.formations.ids()) this.seen.set(keyOf(w, id), -Infinity);
    this.open(w);
  }

  /** What each nation's land formations cost a month, as they are and at full strength. */
  private costs(w: World): [now: Map<number, number>, full: Map<number, number>] {
    const f = w.formations.cols;
    const { templateUpkeep, templateStrength } = w.rules!.tables;
    const [now, full] = [new Map<number, number>(), new Map<number, number>()];
    for (const id of w.formations.ids()) {
      const whole = templateStrength[f.template[id]!] ?? 0;
      if (whole <= 0 || w.isFleet(id) || w.isWing(id)) continue;
      const [n, cost] = [f.nation[id]!, UPKEEP_SCALE * (templateUpkeep[f.template[id]!] ?? 0)];
      now.set(n, (now.get(n) ?? 0) + (cost * f.strength[id]!) / whole);
      full.set(n, (full.get(n) ?? 0) + cost);
    }
    return [now, full];
  }

  /** Before an hour. */
  open(w: World): void {
    const f = w.formations.cols;
    for (const [n, x] of w.footing) this.most.set(n, x.leave > (this.leave.get(n) ?? x.leave) + 0.5 ? x.leave : Math.max(this.most.get(n) ?? 0, x.leave));
    this.leave = new Map([...w.footing].map(([n, x]) => [n, x.leave]));
    this.pools = new Map([...w.footing].map(([n]) => [n, w.nations.cols.manpower[n]!]));
    this.whole = new Map();
    this.called = new Set();
    w.nations.forEach((n) => {
      if (calling(w, n)) this.called.add(n);
      if (w.wars.fights(n)) this.fought.set(n, w.tick);
      const now = this.called.has(n);
      if (this.since.get(n)?.[0] !== now) this.since.set(n, [now, w.tick]);
    });
    for (const id of w.formations.ids()) if (!this.seen.has(keyOf(w, id))) this.seen.set(keyOf(w, id), w.tick);
    const awaited = new Set([...this.called].filter((n) => this.away(w, n) > 0.1 * (this.most.get(n) ?? 0) + 1));
    this.prepared = new Map([...w.massing].filter(([n]) => awaited.has(n)).map(([n, m]) => [n, [m.target, m.since]]));
    const whole = (id: number): number => w.rules!.templates[f.template[id]!]?.manpower ?? 0;
    this.waits = new Map(w.formations.ids().filter((id) => awaited.has(f.nation[id]!) && !w.isFleet(id) && f.strength[id]! < 0.9 * whole(id) - 1 && rests(w, id) && refillable(w, id)).map((id) => [keyOf(w, id), [f.strength[id]!, whole(id)]]));
    if (w.tick % 24 === 0) {
      const rested = new Map<number, number>();
      for (const id of w.formations.ids()) if (this.called.has(f.nation[id]!) && (this.leave.get(f.nation[id]!) ?? 0) >= 1 && rests(w, id)) rested.set(keyOf(w, id), this.rested.get(keyOf(w, id)) ?? w.tick);
      this.rested = rested;
    }
    this.men = isMonthStart(w.startDay, w.tick) ? new Map(w.formations.ids().map((id) => [id, [f.strength[id]!, rests(w, id)]])) : null;
    if (this.men) for (const id of w.formations.ids()) if (!w.isFleet(id) && !w.isWing(id)) this.whole.set(f.nation[id]!, (this.whole.get(f.nation[id]!) ?? 0) + whole(id));
  }

  /** The men of nation `n` on leave, as many as its pool still has. */
  private away(w: World, n: number): number {
    return Math.min(this.leave.get(n) ?? 0, w.nations.cols.manpower[n]!);
  }

  /** After it: the lines it broke. */
  check(w: World): string[] {
    const { rule, tag, men } = this;
    const nc = w.nations.cols;
    const f = w.formations.cols;
    const out: string[] = [];
    const full = (id: number): number => w.rules!.templates[f.template[id]!]?.manpower ?? 0;
    const hour = w.tick - 1;
    /** Who took in a state that joined his in this hour, and how many of that one's men were on leave, at the least and, with those it may have sent home in the same hour before its end, at the most. */
    const joined = new Map<number, [least: number, most: number]>();
    const { rows } = w.history;
    for (let i = rows.length - HISTORY_STRIDE; i >= 0 && rows[i] === hour; i -= HISTORY_STRIDE) {
      if (rows[i + 1] !== EventKind.NationAnnexed && rows[i + 1] !== EventKind.PuppetIntegrated) continue;
      const [from, to] = [rows[i + 2]!, rows[i + 3]!];
      const had = Math.min(this.leave.get(from) ?? 0, this.pools.get(from) ?? 0);
      const [least, most] = joined.get(to) ?? [0, 0];
      joined.set(to, [least + had, most + had + (men ? 0.2 * (this.whole.get(from) ?? 0) : 1)]);
    }
    for (const [to, [least]] of joined) {
      const more = (w.footing.get(to)?.leave ?? 0) - (this.leave.get(to) ?? 0);
      if (!calling(w, to) && !this.called.has(to) && more < 0.99 * least - 1) out.push(`heir: ${tag(to)} takes in a state that had ${Math.round(least)} men on leave, and has ${Math.round(more)} more`);
    }
    /** Who sent somebody home in this hour. */
    const sent = new Set<number>();
    for (const [n, x] of w.footing) {
      const calls = calling(w, n);
      if (x.leave < 0) out.push(`kept: ${tag(n)} has ${x.leave} men on leave`);
      if (!calls && !this.called.has(n) && x.leave > nc.manpower[n]! + 1) out.push(`kept: ${tag(n)} has ${Math.round(x.leave)} men on leave, and ${Math.round(nc.manpower[n]!)} in its pool`);
      if (x.leave <= (this.leave.get(n) ?? 0) + (joined.get(n)?.[1] ?? 0) + 0.5) continue;
      sent.add(n);
      if (!men) out.push(`home: men of ${tag(n)} go home, and it is no month's first`);
      if (calls && this.called.has(n)) out.push(`home: men of ${tag(n)} go home, and it has a war or one in hand`);
      const last = this.fought.get(n);
      if (last !== undefined && hour - last < rule.after * MONTH - 1) out.push(`home: men of ${tag(n)} go home ${((hour - last) / MONTH).toFixed(1)} months after it fought`);
    }
    for (const [n, [called, tick]] of this.since) {
      if (!called || hour - tick < WEEKS || !calling(w, n) || (w.footing.get(n)?.leave ?? 0) < 1 || nc.manpower[n]! < 1) continue;
      const short = w.formations.ids().find((id) => f.nation[id] === n && !w.isFleet(id) && f.strength[id]! < 0.97 * full(id) && hour - (this.rested.get(keyOf(w, id)) ?? hour) >= WEEKS && rests(w, id) && refillable(w, id));
      if (short !== undefined) out.push(`back: ${tag(n)} has ${Math.round(w.footing.get(n)!.leave)} men on leave and a formation short of ${Math.round(full(short) - f.strength[short]!)}, and has called them up for ${Math.round((hour - tick) / 24)} days`);
    }
    for (const war of w.wars.list) {
      const [n] = war.sides[0] as [number];
      const plan = war.startTick === hour && !war.rising ? this.prepared.get(n) : undefined;
      if (plan && war.sides[1].includes(plan[0]) && Math.floor(hour / 24) - plan[1] < rule.days) out.push(`early: ${tag(n)} declares the war that it prepares on ${tag(plan[0])} on the ${Math.floor(hour / 24) - plan[1]}th day, with ${Math.round(this.away(w, n))} of ${Math.round(this.most.get(n)!)} men still on leave`);
    }
    for (const [id, { target }] of w.embarked) {
      const [n, was] = [f.nation[id]!, this.waits.get(keyOf(w, id))];
      if (was && n !== w.settings.player && w.cells.controller[target] !== n) out.push(`aboard: a formation of ${tag(n)}'s goes aboard with ${Math.round(was[0])} of ${was[1]} men, and the others are on their way to it`);
    }
    if (!men) return out;
    for (const [id, [had, at]] of men) {
      if (!w.formations.has(id) || !sent.has(f.nation[id]!) || w.isFleet(id) || f.strength[id]! >= had - 0.5) continue;
      const [went, whole] = [had - f.strength[id]!, full(id)];
      if (!at) out.push(`part: ${tag(f.nation[id]!)} sends men of a formation home that is not at rest in its own country`);
      if (went > rule.month * whole + 1) out.push(`part: a formation of ${tag(f.nation[id]!)}'s sends ${Math.round(went)} of ${Math.round(whole)} home at a time`);
      if (f.strength[id]! < rule.least * whole - 1) out.push(`part: a formation of ${tag(f.nation[id]!)}'s keeps ${Math.round(f.strength[id]!)} of ${Math.round(whole)} men`);
    }
    // Who was taken in for the fallen.
    for (const n of sent) {
      if (joined.has(n) || nc.living[n] !== 1) continue;
      const all = w.formations.ids().filter((id) => f.nation[id] === n && !w.isFleet(id) && !w.isWing(id));
      let [gone, there, lack] = [0, 0, 0];
      for (const id of all) {
        const had = men.get(id)?.[0] ?? full(id); // (One raised in this hour was whole.)
        gone += Math.max(0, had - f.strength[id]!);
        there += Math.max(had, f.strength[id]!);
        lack += full(id) - f.strength[id]!;
      }
      const { leave } = w.footing.get(n)!;
      const recruits = leave - (this.leave.get(n) ?? 0) - gone;
      if (recruits > (rule.class / 12) * there + all.length) out.push(`class: ${tag(n)}, ${Math.round(there)} men with the colours, takes in ${Math.round(recruits)} recruits in a month`);
      if (recruits > all.length && leave > lack + all.length) out.push(`class: ${tag(n)} takes in ${Math.round(recruits)} recruits with ${Math.round(leave)} men on leave, and its formations are short of ${Math.round(lack)}`);
    }
    // What each keeps with the colours once it has been calm for long.
    const [now, whole] = this.costs(w);
    const { gross } = monthlyAccounts(w, w.rules!.tables);
    for (const [n, [called, tick]] of this.since) {
      if (nc.living[n] !== 1 || !((whole.get(n) ?? 0) > 0)) continue;
      const last = [...(this.parts.get(n) ?? []), Math.min(1, Math.max(rule.least, ((this.share.get(n) ?? rule.share) * Math.max(0, gross[n]!)) / whole.get(n)!))].slice(-12);
      this.parts.set(n, last);
      const purse = [...(this.purse.get(n) ?? []), gross[n]! > 0 ? nc.gold[n]! / gross[n]! : 0].slice(-12);
      this.purse.set(n, purse);
      const least = [...(this.least.get(n) ?? []), Math.min(whole.get(n)!, (this.share.get(n) ?? rule.share) * Math.max(0, gross[n]!))].slice(-12);
      this.least.set(n, least);
      if (called || hour - tick < CALM || n === w.settings.player) continue;
      const part = Math.max(...last);
      const over = [...men].filter(([id, [, at]]) => at && w.formations.has(id) && f.nation[id] === n && !w.isFleet(id) && !w.isWing(id) && hour - (this.seen.get(keyOf(w, id)) ?? hour) > YEAR && rests(w, id) && f.strength[id]! > (part + 0.1) * full(id) + 60);
      if (purse.length === 12 && Math.min(...purse) >= 12 && purse[11]! >= purse[0]! && nc.manpower[n]! - (w.footing.get(n)?.leave ?? 0) > 5000 && now.get(n)! < 0.8 * Math.min(...least))
        out.push(`low: ${tag(n)}, calm for ${((hour - tick) / MONTH).toFixed(0)} months and with ${Math.min(...purse).toFixed(0)} months' income in hand, pays ${Math.round(now.get(n)!)} for its army and would in peace pay ${Math.round(Math.min(...least))}`);
      if (over.length > 0) out.push(`size: ${tag(n)}, calm for ${((hour - tick) / MONTH).toFixed(0)} months, keeps more than ${(100 * part).toFixed(0)} % of its men in ${over.length} formations`);
    }
    return out;
  }
}
