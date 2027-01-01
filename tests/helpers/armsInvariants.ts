import century from '../../data/tech/century.json' with { type: 'json' };
import squadrons from '../../data/templates/sea1848.json' with { type: 'json' };
import ships from '../../data/units/sea1848.json' with { type: 'json' };
import { dateOfTick, isMonthStart } from '../../src/shared/calendar';
import { EventKind, NewArms } from '../../src/shared/events';
import { traitMod } from '../../src/sim/traits';
import type { World } from '../../src/sim/world';
import type { OldWorld } from './europeFiles';

// ROADMAP R559, ADR-1460 (as ADR-804 asks of every feature that brings rules): the inventions of the century (`data/tech/century.json`), hour by hour, held against the file and not
// against the world's copy of it.
//   early    nobody has one before its year (that state's own, where the file gives it one), nor before the one it is built on;
//   line     who has one that he had not has had a line on it as the hour opened, a day's first; but a state that comes to life, that has of whom it leaves no more than somebody had.
//            And what an army has it keeps;
//   paid     a line goes on by no more in a day than the file's gold over its days, and all of a state's together by no more than what it had set aside: for its men under arms (or its
//            land), and by how good it is at it (its traits);
//   first    on a day on which a state's railways went on, each arm that its army may have had its line, and that went on by all that a day may give it: they are paid for out of what
//            the arms leave;
//   idle     as a month opens nothing is set aside by who has no line and may take none up: so nothing by anybody before the first year of the file;
//   told     an army's new arm has one row of news at the most, in the hour that it has it: it has one when no other army has it, and when its state is one of the eight of the largest
//            income; and it is the first of any army when nobody else has it, living or dead;
//   yards    nobody's yards build a squadron with a ship in it whose invention its state has not;
//   wood     who could build ironclads as the hour opened lays no squadron of the line down (but for a player).
// 1805 has no such file: there nobody knows anything, and nobody sets anything aside.

interface Invention {
  id: string;
  year: number;
  early: Readonly<Record<string, number>>;
  gold: number;
  days: number;
  per: string;
  /** Paid for out of what the others leave. */
  later: boolean;
  /** No army's: only who has a port takes it up. */
  ships: boolean;
  needs: readonly number[];
}
const FILE: readonly Invention[] = (century.techs as readonly { id: string; year: number; early?: Record<string, number>; per?: string; arm?: string; rail?: boolean; cost: { gold: number; days: number }; prereqs: string[] }[]).map((t, _, all) => ({
  id: t.id,
  year: t.year,
  early: t.early ?? {},
  gold: t.cost.gold,
  days: t.cost.days,
  per: t.per ?? '',
  later: t.rail === true,
  ships: t.arm === 'ships',
  needs: t.prereqs.map((p) => all.findIndex((q) => q.id === p)),
}));
/** By a squadron's id, the inventions that its ships want. */
const WANTS: ReadonlyMap<string, readonly number[]> = new Map(
  squadrons.templates.map((t) => {
    const wants = t.elements.map((e) => (ships.types as readonly { id: string; techReq?: string }[]).find((u) => u.id === e.type)?.techReq);
    return [t.id, wants.flatMap((q) => (q === undefined ? [] : [FILE.findIndex((x) => x.id === q)]))];
  }),
);
/** What who can build ironclads lays down no more. */
const WOOD = 'line_squadron';
const IRON = WANTS.get('ironclad_squadron') ?? [];
/** So many men, or km², the file's gold is for, the land by its three quarters' power; and the least times that a state pays. */
const PER = 100_000;
const LEAST = 0.05;
/** How many of the largest incomes have their arms told. */
const TOLD = 8;
/** What an hour may change of an army between its two counts, and roundings. */
const SLACK = 1.02;

const has = (known: number, t: number): boolean => ((known >>> t) & 1) === 1;

interface Was {
  income: number[];
  /** What each has set aside a day. */
  budget: number[];
  men: Map<number, number>;
  land: number[];
  /** By nation and tech (`n * 64 + t`), what is paid of its line. */
  paid: Map<number, number>;
  /** By nation with a line, how good it is at it. */
  good: Map<number, number>;
  month: boolean;
}

/** The soldiers of each nation: nobody on a ship of war is one. */
function menIn(w: World): Map<number, number> {
  const f = w.formations.cols;
  const men = new Map<number, number>();
  for (const id of w.formations.ids()) if (!w.isFleet(id)) men.set(f.nation[id]!, (men.get(f.nation[id]!) ?? 0) + f.strength[id]!);
  return men;
}
function paidIn(w: World): Map<number, number> {
  const r = w.research.cols;
  return new Map(w.research.ids().map((id) => [r.nation[id]! * 64 + r.tech[id]!, r.paid[id]!]));
}

export class ArmsBook {
  /** As a day's first hour opens. */
  private was: Was | null = null;
  /** By nation, what it knew an hour ago, and whether it lived. */
  private knew: number[] = [];
  private lived: number[] = [];
  /** What was in the yards and the depots an hour ago. */
  private building = new Set<number>();
  private readonly file: readonly Invention[];
  constructor(
    private readonly tag: (n: number) => string,
    start: OldWorld = '1848',
  ) {
    this.file = start === '1848' ? FILE : [];
  }

  /** The year from which nation `n` may have tech `t`, by the file. */
  private year(n: number, t: number): number {
    return this.file[t]!.early[this.tag(n)] ?? this.file[t]!.year;
  }

  /** Before an hour. */
  open(w: World): void {
    if (!w.warfare) return;
    const c = w.nations.cols;
    this.knew = Array.from(c.tech0);
    this.lived = Array.from(c.living);
    this.building = new Set(w.production.ids());
    this.was = null;
    if (w.tick % 24 !== 0) return;
    const paid = paidIn(w);
    this.was = {
      income: Array.from(c.income),
      budget: Array.from(c.research),
      men: menIn(w),
      land: Array.from(w.landCounts().owned),
      paid,
      good: new Map([...paid.keys()].map((k) => [Math.floor(k / 64), Math.max(0.05, 1 + traitMod(w, Math.floor(k / 64), 'research'))])),
      month: isMonthStart(w.startDay, w.tick),
    };
  }

  /** After it: the lines the hour broke, `events` its events. */
  check(w: World, events: readonly number[]): string[] {
    if (!w.warfare) return [];
    const { was, knew, lived, tag, file } = this;
    const c = w.nations.cols;
    const out: string[] = [];
    const { year } = dateOfTick(w.startDay, w.tick - 1);
    const name = (t: number): string => file[t]?.id ?? `tech ${t}`;
    /** The new ones, `[nation, tech]`, of who had a line. */
    const ready: [number, number][] = [];
    w.nations.forEach((n) => {
      const [before, now] = [knew[n] ?? 0, c.tech0[n]!];
      if (before === now) return;
      const born = lived[n] !== 1 && c.living[n] === 1;
      for (let t = 0; t < 32; t++) {
        if (has(before, t) && !has(now, t)) out.push(`line: ${tag(n)} has the ${name(t)} no more`);
        if (has(before, t) || !has(now, t)) continue;
        if (!file[t]) out.push(`line: ${tag(n)} knows tech ${t}, which is none of the file's`);
        else if (born) {
          if (!knew.some((k, m) => m !== n && has(k, t))) out.push(`line: ${tag(n)} comes to life with the ${name(t)}, and nobody had it to give`);
        } else {
          if (was?.paid.has(n * 64 + t)) ready.push([n, t]);
          else out.push(`line: ${tag(n)} has the ${name(t)} with no line on it`);
          if (year < this.year(n, t)) out.push(`early: ${tag(n)} has the ${name(t)} in ${year}, and may from ${this.year(n, t)}`);
          for (const p of file[t]!.needs) if (!has(before, p)) out.push(`early: ${tag(n)} has the ${name(t)} and not the ${name(p)}`);
        }
      }
    });
    if (file.length > 0)
      for (const id of w.production.ids()) {
        const p = w.production.cols;
        const t = w.rules!.templates[p.template[id]!]!.id;
        for (const q of WANTS.get(t) ?? []) if (!has(c.tech0[p.nation[id]!]!, q)) out.push(`yards: ${tag(p.nation[id]!)} builds a ${t} and has not the ${name(q)}`);
        if (t === WOOD && !this.building.has(id) && p.nation[id] !== w.settings.player && IRON.every((q) => has(knew[p.nation[id]!] ?? 0, q))) out.push(`wood: ${tag(p.nation[id]!)} lays down a ${t}, and can build ironclads`);
      }
    this.news(w, events, ready, out);
    if (was) this.money(w, was, year, out);
    return out;
  }

  /** What a day's lines cost, and what is set aside for none. */
  private money(w: World, was: Was, year: number, out: string[]): void {
    const { file, tag, knew } = this;
    const c = w.nations.cols;
    const now = paidIn(w);
    const men = menIn(w);
    const spent = new Map<number, number>();
    /** By nation and tech, by how much its line went on, and by how much it may in a day. */
    const went = new Map<number, [more: number, most: number]>();
    for (const k of new Set([...was.paid.keys(), ...now.keys()])) {
      const [n, t] = [Math.floor(k / 64), k % 64];
      const rule = file[t];
      if (!rule || c.living[n] !== 1) continue;
      const before = was.paid.get(k) ?? 0;
      // One that is ready has no line any more.
      const more = (now.get(k) ?? (has(c.tech0[n]!, t) ? rule.gold : before)) - before;
      const good = was.good.get(n) ?? Math.max(0.05, 1 + traitMod(w, n, 'research'));
      if (more > ((rule.gold * good) / rule.days) * SLACK) out.push(`paid: ${tag(n)}'s ${rule.id} went on by ${more.toFixed(2)} in a day, and may by ${((rule.gold * good) / rule.days).toFixed(2)}`);
      went.set(k, [more, (rule.gold * good) / rule.days]);
      const size = rule.per === 'men' ? Math.min(was.men.get(n) ?? 0, men.get(n) ?? 0) / PER : (was.land[n]! / PER) ** 0.75;
      spent.set(n, (spent.get(n) ?? 0) + (more * (rule.per === '' ? 1 : Math.max(LEAST, size))) / good);
    }
    for (const [n, gold] of spent) if (gold > was.budget[n]! * SLACK + 1e-6) out.push(`paid: ${tag(n)}'s lines went on by ${gold.toFixed(2)} gold's worth in a day, and it had set ${was.budget[n]!.toFixed(2)} aside`);
    for (const [k, [more]] of went) {
      const [n, t] = [Math.floor(k / 64), k % 64];
      if (!file[t]!.later || more <= 1e-9) continue;
      file.forEach((rule, q) => {
        if (rule.later || rule.ships || has(knew[n]!, q) || has(c.tech0[n]!, q) || this.year(n, q) > year || !rule.needs.every((p) => has(knew[n]!, p))) return;
        const [by, most] = went.get(n * 64 + q) ?? [0, 0];
        if (most === 0 || by * SLACK < most) out.push(`first: ${tag(n)}'s ${file[t]!.id} went on, and its ${rule.id} ${most === 0 ? 'had no line' : `by ${by.toFixed(2)} of ${most.toFixed(2)}`}`);
      });
    }
    if (!was.month) return;
    w.nations.forEach((n) => {
      if (c.living[n] !== 1 || !(c.research[n]! > 0)) return;
      const line = [...now.keys()].some((k) => Math.floor(k / 64) === n);
      const may = file.some((rule, t) => !has(c.tech0[n]!, t) && this.year(n, t) <= year && rule.needs.every((p) => has(c.tech0[n]!, p)));
      if (!line && !may) out.push(`idle: ${tag(n)} sets ${c.research[n]!.toFixed(2)} a day aside in ${year} with nothing to have for it`);
    });
  }

  /** The news of the hour against those that are `ready` in it. */
  private news(w: World, events: readonly number[], ready: readonly (readonly [number, number])[], out: string[]): void {
    const { was, knew, lived, tag, file } = this;
    const told = new Map<number, boolean>();
    for (let i = 0; i + 5 < events.length; i += 6) {
      if (events[i + 1] !== EventKind.NewArms) continue;
      const [n, t] = [events[i + 2]!, Math.floor(events[i + 3]! / NewArms.each)];
      if (told.has(n * 64 + t)) out.push(`told: ${tag(n)}'s ${file[t]?.id ?? t} twice`);
      told.set(n * 64 + t, events[i + 3]! % NewArms.each === NewArms.first);
      if (!ready.some(([m, s]) => m === n && s === t)) out.push(`told: ${tag(n)}'s ${file[t]?.id ?? t}, which it has not from this hour`);
    }
    for (const [n, t] of ready) {
      const first = !knew.some((k, m) => m !== n && has(k, t)) && !ready.some(([m, s]) => m !== n && s === t);
      let rank = 1;
      for (let m = 1; m < was!.income.length; m++) if (m !== n && lived[m] === 1 && was!.income[m]! > was!.income[n]!) rank++;
      const row = told.get(n * 64 + t);
      if (row === undefined && (first || rank <= TOLD)) out.push(`told: nobody was told of ${tag(n)}'s ${file[t]!.id}${first ? ', the first of any army' : `, of income ${rank}`}`);
      if (row !== undefined && row !== first) out.push(`told: ${tag(n)}'s ${file[t]!.id} ${row ? 'as the first of any army, which it is not' : 'and not that it is the first of any army'}`);
      if (row === false && rank > TOLD && n !== w.settings.player) out.push(`told: ${tag(n)}'s ${file[t]!.id}, neither the first nor of a great state's army`);
    }
  }
}
