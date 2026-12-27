import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ScenarioId } from '../../src/shared/protocol';
import { SCENARIO_INFO } from '../../src/shared/scenarios';
import { contentOf } from '../../src/sim/content';
import { Domain } from '../../src/sim/world';

/** What a scenario's page and worker read of it comes from one place (ROADMAP R518, ADR-1408). */
describe('a scenario carries its own data', () => {
  const ids = Object.keys(SCENARIO_INFO) as ScenarioId[];

  it.each(ids)('%s: its rules are of its own templates, and its table is the one the page is told', (id) => {
    const c = contentOf(id);
    expect(c.rules.templates.map((t) => t.id)).toEqual(c.templates.map((t) => t.id));
    expect(c.rules.tables.templateStrength).toHaveLength(c.templates.length);
    expect(c.rules.tables.templateUpkeep).toHaveLength(c.templates.length);
    // Every division costs its nation something each month; a hero does not.
    c.rules.templates.forEach((t, i) => expect(t.domain !== Domain.land || t.hero === true || c.rules.tables.templateUpkeep[i]! > 0).toBe(true));
    expect(c.nations.map((n) => n.tag)).toEqual(SCENARIO_INFO[id].nationTags);
    expect(c.towns.every((t) => t.length > 0)).toBe(true);
  });

  it.each(ids)('%s: what its AI builds is among its templates', (id) => {
    const { mix, templates } = contentOf(id);
    const all = [mix.infantry, mix.cadre, mix.motorised, ...mix.armour, ...Object.values(mix.fleets ?? {}), ...Object.values(mix.wings ?? {})];
    for (const t of all) expect(templates[t]?.id).toBeDefined();
  });

  it("the worker names no scenario's tables: it asks the scenario of its world", () => {
    const dir = join(__dirname, '..', '..', 'src', 'worker');
    const naming = readdirSync(dir).filter((f) => /sim\/scenario\d|data\/scenarios\//.test(readFileSync(join(dir, f), 'utf8')));
    expect(naming).toEqual([]);
  });
});
