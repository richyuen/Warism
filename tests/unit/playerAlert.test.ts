import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { END_KINDS, REPORT_KINDS, type TickerRow } from '../../src/shared/history';
import { callOfAlerts, cueOfAlert, cueOfNews } from '../../src/shared/sound';
import { nextPlayerAlerts, PLAYER_ALERT_HOURS, PLAYER_ALERT_MIN_MS, PLAYER_ALERTS_MAX } from '../../src/shared/playerAlert';
import { HISTORY_STRIDE } from '../../src/sim/history';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { eliminateNation } from '../../src/sim/systems/capitals';
import { historyText } from '../../src/ui/historyText';
import { alertRows, tickerRows } from '../../src/worker/historyRows';
import { assets1938 } from '../helpers/earth';
import { nationId } from '../helpers/sim1938';

// ROADMAP R280 (headlines before tallies) and R281 (the played nation's alerts).

const row = (i: number, tick: number): TickerRow => ({ i, tick, kind: EventKind.WarDeclared, a: 1, b: 2, x: 0, y: 0, an: '', bn: '', of: '' });
const GER = nationId('GER');
const POL = nationId('POL');
const FRA = nationId('FRA');
const ENG = nationId('ENG');
const BRA = nationId('BRA');

describe('the alerts on the screen (R281)', () => {
  it('each once, the newest kept, gone when old and read, none with no nation played', () => {
    const one = nextPlayerAlerts([], [row(5, 10)], 1, 10, 0);
    expect(one.map((a) => a.row.i)).toEqual([5]);
    // Told again by a later message: once. Nothing new: the same array.
    expect(nextPlayerAlerts(one, [row(5, 10)], 1, 12, 100)).toBe(one);
    expect(nextPlayerAlerts(one, [], 1, 12, 100)).toBe(one);
    const many = nextPlayerAlerts(one, [6, 7, 8, 9].map((i) => row(i, 12)), 1, 12, 200);
    expect(many.map((a) => a.row.i)).toEqual([5, 6, 7, 8, 9].slice(-PLAYER_ALERTS_MAX));
    expect(nextPlayerAlerts(one, [], 1, 10 + PLAYER_ALERT_HOURS, PLAYER_ALERT_MIN_MS - 1)).toBe(one);
    expect(nextPlayerAlerts(one, [], 1, 10 + PLAYER_ALERT_HOURS, PLAYER_ALERT_MIN_MS)).toEqual([]);
    expect(nextPlayerAlerts(one, [row(6, 12)], 0, 12, 100)).toEqual([]);
    // Time gone back (an undo): a row not yet come is not shown.
    expect(nextPlayerAlerts(one, [], 1, 9, 100)).toEqual([]);
  });
});

describe('what the worker tells (R280, R281)', () => {
  const name = (n: number): string => `=n${n}`;

  it('a war and those called in: told to the nation they are of, and why it joined', () => {
    const s = new Sim({ scenario: '1938', seed: 99, assets: assets1938(SIZE_1938.w) });
    s.world.settings.aiEnabled = false;
    s.step(1);
    const from = s.world.history.length;
    s.command({ kind: 'declareWar', attacker: GER, defender: POL });
    s.step(2);
    const of = (n: number): TickerRow[] => alertRows(s.world, from, n, name);
    const kinds = (n: number): number[] => of(n).map((r) => r.kind);
    expect(kinds(GER)).toContain(EventKind.WarDeclared);
    expect(kinds(POL)).toContain(EventKind.WarDeclared);
    expect(of(0)).toEqual([]);
    expect(of(BRA)).toEqual([]);
    // One called in is told of it by its joining, with why.
    const war = s.world.wars.list.find((w) => w.sides[0].includes(GER) && w.sides[1].includes(POL))!;
    const called = [FRA, ENG].filter((x) => war.sides[1].includes(x));
    expect(called.length, 'Poland has a friend in the war').toBeGreaterThan(0);
    for (const n of called) {
      const r = of(n).find((x) => x.kind === EventKind.WarJoined)!;
      expect(r, String(n)).toBeDefined();
      expect(['alliance', 'guarantee']).toContain(r.as);
      expect(historyText(r)).toMatch(/joined the war on .* side, as its (ally|guarantor)/);
    }
    // From the next row on, none is told again.
    expect(alertRows(s.world, s.world.history.length, GER, name)).toEqual([]);
    // Poland's capital taken: told to the two, and to no other.
    const then = s.world.history.length;
    const taken = (n: number): number => alertRows(s.world, then, n, name).filter((r) => r.kind === EventKind.CapitalCaptured).length;
    const { w } = SIZE_1938;
    const [cx, cy] = [Math.floor(s.world.nations.cols.capitalX[POL]!), Math.floor(s.world.nations.cols.capitalY[POL]!)];
    s.command({ kind: 'paintControl', x: cx, y: cy, r: 3, nation: GER });
    for (let h = 0; h < 24 * 4 && taken(GER) === 0; h++) s.step(1);
    expect(s.world.cells.controller[cy * w + cx]).toBe(GER);
    expect([taken(GER), taken(POL), taken(called[0]!), taken(BRA)]).toEqual([1, 1, 0, 0]);
    // The peace, named for the two leaders: told to the one called in too.
    const end = s.world.history.length;
    s.command({ kind: 'forcePeace', war: war.id });
    s.step(1);
    const peace = (n: number): number => alertRows(s.world, end, n, name).filter((r) => r.kind === EventKind.PeaceSigned).length;
    expect([peace(GER), peace(POL), peace(BRA)]).toEqual([1, 1, 0]);
    for (const n of called) expect(peace(n), String(n)).toBe(1);
  });

  // ROADMAP R503 (critic run 103, R103-N4): "Germany made peace with Luxembourg" under VICTORY, over the ticker's "Luxembourg
  // was annexed by Germany".
  it('a war that ends with the loser annexed by the winner: one alert, the annexation, with the peace\'s stamp', () => {
    const s = new Sim({ scenario: 'toy', seed: 1 });
    const w = s.world;
    const [A, B, C, D] = [1, 2, w.nations.create(), w.nations.create()];
    const said = (n: number): unknown[] => alertRows(w, 0, n, name).map((r) => [r.tick, historyText(r), r.stamp]);
    w.tick = 30;
    const h = w.history;
    h.record(10, EventKind.WarDeclared, A, C, NaN, NaN);
    h.record(10, EventKind.WarJoined, D, A, NaN, NaN);
    h.record(20, EventKind.PeaceSigned, A, C, NaN, NaN);
    h.record(20, EventKind.NationAnnexed, C, A, NaN, NaN);
    h.record(20, EventKind.NationEliminated, C, 0, NaN, NaN);
    w.peaces.push({ tick: 20, a: A, b: C, lead: 90, won: [A, D], lost: [C] });
    expect(said(A).at(-1)).toEqual([20, 'N3 was annexed by n1', 'victory']);
    expect(said(D).at(-1), 'an ally of the winner').toEqual([20, 'N3 was annexed by n1', 'victory']);
    expect(said(C).filter((r) => (r as unknown[])[0] === 20), 'the loser: its end, once').toEqual([[20, 'N3 was annexed by n1', 'defeat']]);
    // Annexed by another than the peace's winner (God Mode), and a peace with no annexation: as they were.
    h.record(25, EventKind.PeaceSigned, B, D, NaN, NaN);
    h.record(25, EventKind.NationAnnexed, D, A, NaN, NaN);
    w.peaces.push({ tick: 25, a: B, b: D, lead: 90, won: [B], lost: [D] });
    expect(said(B)).toEqual([[25, 'N2 made peace with n4', 'victory']]);
  });

  // ROADMAP R323: the played nation's own end. Before, it had the peace's or the capital's alert and of the end itself the
  // ticker's row as any nation's.
  it('the played nation annexed, collapsed or destroyed: one alert of its own, with its words and a place; none of the end of another', () => {
    const HUN = nationId('HUN');
    const ended = (how: 'annexed' | 'collapsed' | 'destroyed', victim: number): { s: Sim; from: number; capital: number[] } => {
      const s = new Sim({ scenario: '1938', seed: 99, assets: assets1938(SIZE_1938.w) });
      s.world.settings.aiEnabled = false;
      s.step(1);
      const from = s.world.history.length;
      const capital = [s.world.nations.cols.capitalX[victim]!, s.world.nations.cols.capitalY[victim]!];
      if (how === 'annexed') s.command({ kind: 'annexNation', annexer: GER, target: victim });
      else if (how === 'collapsed') s.command({ kind: 'collapseNation', nation: victim });
      else eliminateNation(s.world, victim);
      s.step(2);
      expect(s.world.nations.cols.living[victim], how).toBe(0);
      return { s, from, capital };
    };
    const cases = [
      ['annexed', HUN, EventKind.NationAnnexed, /^N\d+ was annexed by n\d+$/],
      ['collapsed', POL, EventKind.NationCollapsed, /^N\d+ collapsed$/],
      ['destroyed', POL, EventKind.NationEliminated, /^N\d+ was destroyed$/],
    ] as const;
    for (const [how, victim, kind, words] of cases) {
      const { s, from, capital } = ended(how, victim);
      const mine = alertRows(s.world, from, victim, name);
      // One alert of the end: an annexation and a collapse are followed by "destroyed" in the log, told once.
      expect(mine.map((r) => r.kind), how).toEqual([kind]);
      const r = mine[0]!;
      expect(r.a, how).toBe(victim);
      expect(historyText(r), how).toMatch(words);
      // Its Show has a place: the capital the nation's columns hold after its end. Annexed or destroyed, where it stood;
      // collapsed, the columns have moved it (37 cells on this seed), still in the land it had.
      if (how === 'collapsed') expect(Math.hypot(r.x - capital[0]!, r.y - capital[1]!), how).toBeLessThan(60);
      else expect([r.x, r.y], how).toEqual(capital);
      expect([r.x, r.y], how).toEqual([s.world.nations.cols.capitalX[victim], s.world.nations.cols.capitalY[victim]]);
      // The log has the second row all the same, and the ticker both.
      const logged: number[] = [];
      for (let i = from * HISTORY_STRIDE; i < s.world.history.rows.length; i += HISTORY_STRIDE) if (END_KINDS.has(s.world.history.rows[i + 1]!)) logged.push(s.world.history.rows[i + 1]!);
      expect(logged, how).toEqual(kind === EventKind.NationEliminated ? [kind] : [kind, EventKind.NationEliminated]);
      // Another nation's end is no alert: not the annexer's, not a neighbour's, not a nation's far away.
      for (const n of [GER, FRA, BRA].filter((x) => x !== victim)) expect(alertRows(s.world, from, n, name), `${how}, ${n}`).toEqual([]);
      // Told once: from the next row on nothing.
      expect(alertRows(s.world, s.world.history.length, victim, name)).toEqual([]);
    }
    // The bell is the alert's cue, after the call (R318): alone, and with the peace that ended it in the same message
    // (the entry's case: annexed at a peace, the peace's bells were what followed the call).
    for (const [, , kind] of cases) {
      expect(cueOfAlert(kind)).toBe('death');
      const told = callOfAlerts([{ ...row(7, 5), kind: EventKind.PeaceSigned }, { ...row(8, 5), kind }], 1, { world: 1, i: 6 });
      expect([told.call, told.cue]).toEqual([true, 'death']);
      expect(cueOfNews('peace', told.cue)).toBe('death');
    }
  });

  it('a month of war: no tally in the ticker while it has a headline; with none, the tallies', () => {
    const s = new Sim({ scenario: '1938', seed: 1, assets: assets1938(SIZE_1938.w) });
    s.command({ kind: 'declareWar', attacker: GER, defender: POL });
    s.step(24 * 32);
    const rows = s.world.history.rows;
    const kindAt = (i: number): number => rows[i + 1]!;
    let tallies = 0;
    for (let i = 0; i < rows.length; i += HISTORY_STRIDE) if (REPORT_KINDS.has(kindAt(i))) tallies++;
    expect(tallies, 'tallies in the log').toBeGreaterThan(0);
    const t = tickerRows(s.world, name);
    expect(t.length).toBeGreaterThan(0);
    expect(t.filter((r) => REPORT_KINDS.has(r.kind))).toEqual([]);
    // The headlines taken out of the log: the tallies are what there is to tell.
    for (let i = 0; i < rows.length; i += HISTORY_STRIDE) if (!REPORT_KINDS.has(kindAt(i))) rows[i + 1] = EventKind.CommandApplied;
    const only = tickerRows(s.world, name);
    expect(only.length).toBeGreaterThan(0);
    for (const r of only) expect(REPORT_KINDS.has(r.kind)).toBe(true);
  });
});
