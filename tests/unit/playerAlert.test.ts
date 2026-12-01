import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { REPORT_KINDS, type TickerRow } from '../../src/shared/history';
import { nextPlayerAlerts, PLAYER_ALERT_HOURS, PLAYER_ALERT_MIN_MS, PLAYER_ALERTS_MAX } from '../../src/shared/playerAlert';
import { HISTORY_STRIDE } from '../../src/sim/history';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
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
