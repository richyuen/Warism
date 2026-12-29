import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { BATTLE_FLEET_INCOME, PARALLEL_INCOME, RICH_INCOME } from '../../src/sim/ai/economic';
import { NATIONS_1805, RULES_1805, TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { monthlyAccounts, UPKEEP_SCALE } from '../../src/sim/systems/economy';
import { Domain, type DomainId, type World } from '../../src/sim/world';
import en from '../../src/ui/i18n/en.json';
import statesJson from '../fixtures/states1805.json';
import { loadAssets } from '../../tools/headless/assets';

// ROADMAP R535, ADR-1424: the armies, the fleets and the money of 8 September 1805.

const tags = NATIONS_1805.map((n) => n.tag);
const id = (t: string): number => tags.indexOf(t) + 1;
const living = NATIONS_1805.filter((n) => n.alive !== false).map((n) => n.tag);
const T = RULES_1805.tables;
const world = (): Sim => new Sim({ scenario: '1805', seed: 1, assets: loadAssets('1805', 'S'), options: { size: 'S' } });
const states = statesJson.states as unknown as { state: string; men?: number; menFrom?: string; ships?: number; shipsFrom?: string }[];

/** What each nation's formations of a domain come to, by `of` a formation. */
function sums(w: World, domain: DomainId, of: (f: number) => number): Map<string, number> {
  const out = new Map<string, number>();
  const { nation, template } = w.formations.cols;
  w.formations.forEach((f) => {
    if (RULES_1805.templates[template[f]!]!.domain !== domain) return;
    const t = tags[nation[f]! - 1]!;
    out.set(t, (out.get(t) ?? 0) + of(f));
  });
  return out;
}
/** The states whose figure is not within `share` of the table's; one without a figure is to have none. */
function off(is: ReadonlyMap<string, number>, was: ReadonlyMap<string, number | undefined>, share: number): string[] {
  return living.flatMap((t) => {
    const [a, b] = [is.get(t) ?? 0, was.get(t) ?? 0];
    return b === 0 ? (a === 0 ? [] : [`${t} has ${a}`]) : Math.abs(a / b - 1) > share ? [`${t} ${a.toFixed(1)} of ${b}`] : [];
  });
}

describe('the armies, fleets and money of 1805 (ROADMAP R535)', () => {
  it('each army has the men it had, within 15 %, and each fleet its ships of the line; the table says where each figure is from', () => {
    const { world: w } = world();
    expect(states.filter((s) => s.men !== undefined).length).toBeGreaterThan(35);
    expect(states.filter((s) => (s.men !== undefined && !s.menFrom) || (s.ships !== undefined && !s.shipsFrom)).map((s) => s.state)).toEqual([]);
    expect(off(sums(w, Domain.land, (f) => w.formations.cols.strength[f]! / 1000), new Map(states.map((s) => [s.state, s.men])), 0.15)).toEqual([]);
    // A squadron of the line is four ships.
    const line = TEMPLATES_1805.findIndex((t) => t.id === 'line_squadron');
    expect(off(sums(w, Domain.sea, (f) => (w.formations.cols.template[f] === line ? 4 : 0)), new Map(states.map((s) => [s.state, s.ships])), 0.15)).toEqual([]);
  });

  it('what is to be had is of the time: foot, horse and guns, ships of sail and none of steam, each with its name', () => {
    expect(RULES_1805.templates.filter((t) => t.domain !== Domain.land && t.domain !== Domain.sea)).toEqual([]);
    expect(T.templateUpkeep.filter((u) => !(u > 0))).toEqual([]);
    expect((TEMPLATES_1805 as unknown as { id: string; nameKey: string }[]).filter((t) => !(t.nameKey in en)).map((t) => t.id)).toEqual([]);
    expect(JSON.stringify(TEMPLATES_1805)).not.toContain('steam');
    expect(RULES_1805.techs ?? []).toEqual([]);
  });

  it("the five powers are rich enough for the great powers' build rules, and no army eats more than its state takes in", () => {
    const { world: w } = world();
    const { gross } = monthlyAccounts(w, T);
    const powers = ['ENG', 'FRA', 'RUE', 'HAB', 'PRE'];
    expect(powers.filter((t) => gross[id(t)]! < Math.max(PARALLEL_INCOME, RICH_INCOME))).toEqual([]);
    expect(powers.filter((t) => gross[id(t)]! >= BATTLE_FLEET_INCOME)).toEqual(expect.arrayContaining(['ENG', 'FRA', 'RUE']));
    const up = new Float64Array(tags.length + 1);
    w.formations.forEach((f) => (up[w.formations.cols.nation[f]!]! += UPKEEP_SCALE * T.templateUpkeep[w.formations.cols.template[f]!]!));
    expect(living.filter((t) => up[id(t)]! > gross[id(t)]!).map((t) => `${t} ${up[id(t)]!.toFixed(1)} of ${gross[id(t)]!.toFixed(1)}`)).toEqual([]);
  });

  it('three years left in peace: nobody bankrupt, nobody gone, nothing built that is not of the time', () => {
    const s = world();
    const w = s.world;
    const nc = w.nations.cols;
    // The wars of the day are ended, none comes by the draw (ROADMAP R536), and below 15 nobody declares one (`strategic.ts`).
    w.wars.list.length = 0;
    w.risings = null;
    for (const t of living) nc.aggression[id(t)] = Math.min(14, nc.aggression[id(t)]!);
    const count = (): Map<string, number> => {
      const out = new Map<string, number>();
      w.formations.forEach((f) => void out.set(TEMPLATES_1805[w.formations.cols.template[f]!]!.id, (out.get(TEMPLATES_1805[w.formations.cols.template[f]!]!.id) ?? 0) + 1));
      return out;
    };
    const before = count();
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
    const more = [...count()].filter(([k, v]) => v > (before.get(k) ?? 0)).map(([k]) => k);
    expect(more).toContain('line_division');
    const built = new Set(['line_division', 'line_brigade', 'line_squadron', 'frigate_squadron', 'troopship_group']);
    expect(more.filter((k) => !built.has(k))).toEqual([]);
  }, 60_000);
});
