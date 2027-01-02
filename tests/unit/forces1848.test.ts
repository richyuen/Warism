import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { BATTLE_FLEET_INCOME, PARALLEL_INCOME, RICH_INCOME } from '../../src/sim/ai/economic';
import { UPKEEP_SCALE, monthlyAccounts } from '../../src/sim/systems/economy';
import { leaveAlliance } from '../../src/sim/systems/alliances';
import { callSides } from '../../src/sim/systems/war';
import { NATIONS_1848, RULES_1848, TEMPLATES_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import en from '../../src/ui/i18n/en.json';
import statesJson from '../fixtures/states1848.json';
import { loadAssets } from '../../tools/headless/assets';

// ROADMAP R520, ADR-1410: the armies, the fleets and the money of 1 January 1848.

const tags = NATIONS_1848.map((n) => n.tag);
const id = (t: string): number => tags.indexOf(t) + 1;
const living = NATIONS_1848.filter((n) => n.alive !== false).map((n) => n.tag);
const T = RULES_1848.tables;
const world = (): Sim => new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });

/** How many formations of each template the world has. */
function kinds(w: World): Map<string, number> {
  const out = new Map<string, number>();
  w.formations.forEach((f) => {
    const k = TEMPLATES_1848[w.formations.cols.template[f]!]!.id;
    out.set(k, (out.get(k) ?? 0) + 1);
  });
  return out;
}

describe('the armies, fleets and money of 1848 (ROADMAP R520)', () => {
  it('each army has the men it had, within 15 %; a state with under two thousand has none', () => {
    const { world: w } = world();
    const men = new Map<string, number>();
    w.formations.forEach((f) => {
      const n = w.formations.cols.nation[f]!;
      if (RULES_1848.templates[w.formations.cols.template[f]!]!.domain === Domain.land) men.set(tags[n - 1]!, (men.get(tags[n - 1]!) ?? 0) + w.formations.cols.strength[f]!);
    });
    const table = new Map((statesJson.states as unknown as { state: string; men?: number }[]).map((s) => [s.state, s.men]));
    expect([...table.values()].filter((v) => v !== undefined).length).toBeGreaterThan(40);
    const off = living.flatMap((t) => {
      const [is, was] = [(men.get(t) ?? 0) / 1000, table.get(t) ?? 0];
      return was === 0 ? (is === 0 ? [] : [`${t} has ${is}`]) : Math.abs(is / was - 1) > 0.15 ? [`${t} ${is.toFixed(1)} of ${was}`] : [];
    });
    expect(off).toEqual([]);
  });

  it('what is to be had is of the time: foot, horse and guns, ships of sail and steam, each with its name', () => {
    expect(RULES_1848.templates.filter((t) => t.domain !== Domain.land && t.domain !== Domain.sea)).toEqual([]);
    expect(T.templateUpkeep.filter((u) => !(u > 0))).toEqual([]);
    expect((TEMPLATES_1848 as unknown as { id: string; nameKey: string }[]).filter((t) => !(t.nameKey in en)).map((t) => t.id)).toEqual([]);
    // To research: the inventions of its thirty years alone, none that it has at the start (ROADMAP R559).
    expect(RULES_1848.techs.filter((t) => t.year <= 1848 || t.year >= 1878).map((t) => t.id)).toEqual([]);
  });

  it('the five powers are rich enough for the great powers\' build rules, and each but Russia\'s and Austria\'s conscripts pays its men', () => {
    const { world: w } = world();
    const { gross } = monthlyAccounts(w, T);
    const powers = ['ENG', 'FRA', 'RUE', 'HAB', 'PRE'];
    expect(powers.filter((t) => gross[id(t)]! < Math.max(PARALLEL_INCOME, RICH_INCOME))).toEqual([]);
    // The four with a battle fleet or a hope of one build ships of the line; Prussia had no fleet and builds none so dear.
    expect(powers.filter((t) => gross[id(t)]! >= BATTLE_FLEET_INCOME)).toEqual(['ENG', 'FRA', 'RUE', 'HAB']);
    // No army eats more than its state takes in.
    const up = new Float64Array(tags.length + 1);
    w.formations.forEach((f) => (up[w.formations.cols.nation[f]!]! += UPKEEP_SCALE * T.templateUpkeep[w.formations.cols.template[f]!]!));
    expect(living.filter((t) => up[id(t)]! > gross[id(t)]!).map((t) => `${t} ${up[id(t)]!.toFixed(1)} of ${gross[id(t)]!.toFixed(1)}`)).toEqual([]);
  });

  it('Prussia on Bavaria: nobody of the Holy Alliance while it stands; once it has parted, Austria is with Bavaria', () => {
    const { world: w } = world();
    const [PRE, BAV, HAB] = [id('PRE'), id('BAV'), id('HAB')];
    expect(callSides(w, PRE, BAV)[1]).toEqual([BAV]);
    expect(callSides(w, id('FRA'), BAV)[1].map((n) => tags[n - 1])).toEqual(expect.arrayContaining(['BAV', 'HAB', 'PRE']));
    leaveAlliance(w, PRE);
    expect(callSides(w, PRE, BAV)[1].map((n) => tags[n - 1])).toContain('HAB');
    expect(callSides(w, HAB, BAV)[1].map((n) => tags[n - 1])).toContain('PRE');
  });

  // Ten years on five seeds by hand (PROGRESS, R520); in peace no seed differs from another.
  it('three years of peace: nobody bankrupt, nobody gone, nothing built that is not of the time', () => {
    const s = world();
    const w = s.world;
    const nc = w.nations.cols;
    // Every state left alone: no revolution comes (ROADMAP R521), and below 15 nobody declares a war (`strategic.ts`).
    w.risings = null;
    for (const t of living) nc.aggression[id(t)] = Math.min(14, nc.aggression[id(t)]!);
    const before = kinds(w);
    const broke = new Set<string>();
    let wars = 0;
    for (let m = 0; m < 36; m++) {
      s.step(730, (x) => {
        for (let i = 0; i < x.out.events.length; i += 6) if (x.out.events[i + 1] === EventKind.WarDeclared) wars++;
        x.out.events.length = 0;
      });
      for (const t of living) if (nc.bankrupt[id(t)] === 1) broke.add(t);
    }
    expect({ wars, broke: [...broke], dead: living.filter((t) => nc.living[id(t)] !== 1) }).toEqual({ wars: 0, broke: [], dead: [] });
    const after = kinds(w);
    const more = [...after].filter(([k, v]) => v > (before.get(k) ?? 0)).map(([k]) => k);
    expect(more).toContain('line_division');
    const built = new Set(['line_division', 'line_brigade', 'line_squadron', 'frigate_squadron', 'steam_squadron', 'troopship_group']);
    expect(more.filter((k) => !built.has(k))).toEqual([]);
  }, 60_000);
});

describe('troopships', () => {
  it('are merchantmen hired for the voyage, there within six weeks of the order (Walcheren in 1809: 36 to 38 days), long before any ship is built', () => {
    for (const scenario of ['1805', '1848'] as const) {
      const { rules } = new Sim({ scenario, seed: 1, assets: loadAssets(scenario, 'S'), options: { size: 'S' } }).world;
      const days = (template: string): number => rules!.templates.find((x) => x.id === template)!.days;
      expect(days('troopship_group'), scenario).toBeGreaterThanOrEqual(35);
      expect(days('troopship_group'), scenario).toBeLessThanOrEqual(42);
      // (No steam in 1805.)
      for (const k of ['line_squadron', 'frigate_squadron', ...(scenario === '1848' ? ['steam_squadron'] : [])]) expect(days(k), `${scenario} ${k}`).toBeGreaterThan(5 * days('troopship_group'));
    }
  });
});
