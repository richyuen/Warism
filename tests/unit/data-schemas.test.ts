import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../../src/ui/i18n/en.json';
import { LAT_BOTTOM_DEG, LAT_TOP_DEG } from '../../src/sim/data/projection';
import { collectKeys, schemaFor, TERRAIN_IDS, validateDataSet, validateFile } from '../../src/sim/data/schemas';
import { SCENARIO_GEOMETRY } from '../../src/shared/scenarios';

// PLAN 1.1: every JSON file under data/ validates against its zod schema (plus the cross-file
// checks); an invalid fixture fails with a readable `<file>: <path>: <message>` error.

const root = path.resolve(import.meta.dirname, '../..');

function readTree(dir: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const walk = (rel: string): void => {
    for (const e of readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('.json')) out[r] = JSON.parse(readFileSync(path.join(dir, r), 'utf8'));
      else throw new Error(`data/${r}: only .json files belong in data/`);
    }
  };
  walk('');
  return out;
}

const data = readTree(path.join(root, 'data'));
const fixtures = readTree(path.join(root, 'tests/fixtures/data-invalid'));

describe('data/** schemas (PLAN 1.1)', () => {
  it('finds the expected data files', () => {
    expect(Object.keys(data).sort()).toEqual(
      expect.arrayContaining(['terrain.json', 'units/land.json', 'units/sea.json', 'units/air.json', 'traits/traits.json',
        'buildings/buildings.json', 'maps/earth/map.json', 'maps/toy/map.json', 'scenarios/1938/scenario.json', 'scenarios/toy/scenario.json']),
    );
    expect(Object.keys(data).filter((f) => f.startsWith('tech/')).length).toBeGreaterThanOrEqual(5);
  });

  for (const file of Object.keys(data).sort()) {
    it(`${file} matches its schema`, () => {
      expect(validateFile(file, data[file])).toEqual([]);
    });
  }

  it('the whole data set passes the cross-file checks', () => {
    expect(validateDataSet(data)).toEqual([]);
  });

  it('every nameKey/descKey exists in the English catalog', () => {
    const missing = collectKeys(data).filter((k) => !(k in en));
    expect(missing).toEqual([]);
  });

  it('every unit class has at least one unit type', () => {
    const classes = new Set(
      Object.keys(data).filter((f) => f.startsWith('units/')).flatMap((f) => (data[f] as { types: { class: string }[] }).types.map((t) => t.class)),
    );
    expect([...classes].sort()).toEqual(
      ['aa', 'armor_h', 'armor_l', 'armor_m', 'art', 'at', 'bb', 'bomber_str', 'bomber_tac', 'ca', 'cas', 'cl', 'cv', 'dd',
        'fighter', 'inf', 'mech', 'mot', 'naval_bomber', 'nuke_missile', 'ss', 'tp', 'transport_air'],
    );
  });

  it('the heavy tank is gated behind a 1942+ tech (SPEC §6.1)', () => {
    const units = (data['units/land.json'] as { types: { id: string; techReq?: string }[] }).types;
    const techs = Object.keys(data).filter((f) => f.startsWith('tech/')).flatMap((f) => (data[f] as { techs: { id: string; year: number }[] }).techs);
    const req = units.find((u) => u.id === 'tank_heavy')!.techReq!;
    expect(techs.find((t) => t.id === req)!.year).toBeGreaterThanOrEqual(1942);
  });

  it('the earth map agrees with the projection constants, and toy geometry comes from data', () => {
    const earth = data['maps/earth/map.json'] as { projection: { latTopDeg: number; latBottomDeg: number }; sizes: { id: string; w: number }[] };
    expect(earth.projection.latTopDeg).toBe(LAT_TOP_DEG);
    expect(earth.projection.latBottomDeg).toBe(LAT_BOTTOM_DEG);
    expect(earth.sizes.map((s) => `${s.id}:${s.w}`)).toEqual(['S:1024', 'M:2048', 'L:4096']);
    expect(SCENARIO_GEOMETRY.toy).toEqual({ map: 'toy', w: 256, h: 128, kmPerCell: 40075 / 256, wrapX: true, scale: 1 });
  });
});

describe('invalid data fails with readable paths (PLAN 1.1)', () => {
  const errs = (file: string, as: string): string[] => validateFile(as, fixtures[file]);

  it('a wrong type deep inside a unit reports the full path', () => {
    expect(errs('units-bad-type.json', 'units/bad.json')).toEqual([
      'units/bad.json: types[1].stats.speed_kmh: Invalid input: expected number, received string',
    ]);
  });

  it('unknown keys, bad enums and domain/class mismatches are reported per field', () => {
    const e = errs('units-bad-fields.json', 'units/bad.json');
    expect(e).toContain('units/bad.json: types[0]: Unrecognized key: "speed"');
    expect(e).toContain('units/bad.json: types[0].terrainMods: Unrecognized key: "lava"');
    expect(e).toContain('units/bad.json: types[0].mobility: sea units move by ship');
    expect(e).toContain('units/bad.json: types[0].domain: class dd is a sea class');
  });

  it('terrain out of enum order is a set-level error', () => {
    const t = structuredClone(data['terrain.json']) as { terrain: unknown[] };
    t.terrain.reverse();
    expect(validateDataSet({ 'terrain.json': t })).toEqual([`terrain.json: terrain: must list every class once, in enum order: ${TERRAIN_IDS.join(', ')}`]);
  });

  it('cross-file references, duplicates and tech cycles are caught', () => {
    const e = validateDataSet({ ...data, 'tech/bad.json': fixtures['tech-cycle.json'], 'units/bad.json': fixtures['units-bad-ref.json'] });
    expect(e).toContain("units/bad.json: types[0].techReq: unknown tech 'warp_drive'");
    expect(e).toContain("units/land.json: types[0].id: duplicate id 'infantry' (also in units/bad.json)");
    expect(e).toContain('tech: prerequisite cycle tech_a → tech_b → tech_a');
    expect(e).toContain("tech/bad.json: techs[2].prereqs[0]: unknown tech 'missing_tech'");
  });

  it("a fleet may lie in the port of one on its side in a war of the start, as Villeneuve's at Cádiz, and in no other's (ROADMAP R535)", () => {
    const [f, d] = ['scenarios/1805/fleets.json', 'scenarios/1805/diplomacy.json'];
    const { groups } = data[f] as { groups: { nation: string; port: string }[] };
    const { wars, ...rest } = data[d] as { wars: { defenders: string[] }[] };
    expect(groups.some((g) => g.nation === 'FRA' && g.port === 'Cádiz')).toBe(true);
    const at = (port: string, their = wars): string[] => validateDataSet({ ...data, [f]: { comment: '', groups: [{ ...groups.find((g) => g.nation === 'FRA')!, port }] }, [d]: { ...rest, wars: their } });
    const refused = (port: string, holder: string): string[] => [`${f}: groups[0].port: '${port}' is held by '${holder}', neither 'FRA' nor a puppet of it`];
    expect(at('Cádiz')).toEqual([]);
    // Spain out of the war: its port is another's.
    expect(at('Cádiz', wars.map((w) => ({ ...w, defenders: w.defenders.filter((t) => t !== 'ESP') })))).toEqual(refused('Cádiz', 'ESP'));
    expect(at('Lisbon')).toEqual(refused('Lisbon', 'PTG'));
  });

  it('a war of the start may be the rising of a people alone on its side, and of no other (ROADMAP R535)', () => {
    const f = 'scenarios/1805/diplomacy.json';
    const { wars, ...rest } = data[f] as { wars: { attackers: string[]; rising?: string }[] };
    const at = (change: (w: { attackers: string[]; rising?: string }) => object): string[] => validateDataSet({ ...data, [f]: { ...rest, wars: wars.map((w) => (w.rising ? { ...w, ...change(w) } : w)) } });
    expect(wars.filter((w) => w.rising).map((w) => w.rising)).toEqual(['SRB']);
    expect(at(() => ({}))).toEqual([]);
    const refused = (tag: string): string[] => [expect.stringMatching(new RegExp(`${f}: wars\\[\\d\\]\\.rising: '${tag}' is alone on neither side`)) as string];
    expect(at((w) => ({ attackers: [...w.attackers, 'MTN'] }))).toEqual(refused('SRB'));
    expect(at(() => ({ rising: 'MTN' }))).toEqual(refused('MTN'));
  });

  it("a table of hats names nations of its scenario alone and hats there are, a nation's rows in the order of their years (ROADMAP R557)", () => {
    const f = 'scenarios/1848/hats.json';
    const { hats } = data[f] as { hats: { nation?: string; hat: string }[] };
    const at = (change: object): string[] => validateDataSet({ ...data, [f]: { hats: hats.map((h) => (h.nation === 'PRE' ? { ...h, ...change } : h)) } });
    expect(at({})).toEqual([]);
    expect(at({ nation: 'XYZ' })).toEqual([`${f}: unknown nation 'XYZ'`]);
    expect(at({ hat: 'horse' })).toEqual([expect.stringMatching(new RegExp(`^${f}: hats\\[\\d+\\]\\.hat: `)) as string]);
    // Russia has two: the later one first is none of its order, nor are two of one year.
    const rue = hats.filter((h) => h.nation === 'RUE');
    expect(rue).toHaveLength(2);
    for (const rows of [[rue[1], rue[0]], [rue[0], { ...rue[1], from: (rue[0] as unknown as { from: number }).from }]])
      expect(validateDataSet({ ...data, [f]: { hats: rows } })).toEqual([`${f}: hats[1]: the rows of a nation are in the order of their years`]);
  });

  it('scenario map/size references and malformed dates are checked', () => {
    const e = validateDataSet({ ...data, 'scenarios/bad/scenario.json': fixtures['scenario-bad.json'] });
    expect(e).toContain('scenarios/bad/scenario.json: startDate: dates are YYYY-MM-DD');
    const s = { ...(data['scenarios/1938/scenario.json'] as object), id: 'bad', size: 'XXL' };
    expect(validateDataSet({ ...data, 'scenarios/bad/scenario.json': s })).toEqual(["scenarios/bad/scenario.json: size: map 'earth' has no size 'XXL'"]);
  });

  it("a timeline names its scenario's nations (its base's and its own), in date order from the start (ROADMAP R62b)", () => {
    const tl = {
      events: [
        { date: '1938-03-12', kind: 'annex', annexer: 'GER', target: 'AUT' },
        { date: '1939-03-14', kind: 'puppet', overlord: 'GER', subject: 'SLO', autonomy: 30 },
        { date: '1939-01-01', kind: 'release', subject: 'XXX' },
        { date: '1937-12-31', kind: 'allianceLeave', nation: 'ROM' },
        // The identities the track gives, whose flags its flags.json holds (R62i4).
        ...(data['scenarios/1938h/timeline.json'] as { events: { kind: string }[] }).events.filter((e) => e.kind === 'rename'),
      ],
    };
    expect(validateDataSet({ ...data, 'scenarios/1938h/timeline.json': tl })).toEqual([
      'scenarios/1938h/timeline.json: events[2]: 1939-01-01 is before the event above it',
      "scenarios/1938h/timeline.json: events[2]: unknown nation 'XXX'",
      'scenarios/1938h/timeline.json: events[3]: 1937-12-31 is before the event above it',
      "scenarios/1938h/timeline.json: events[3]: 1937-12-31 is before the scenario's start",
    ]);
    expect(validateFile('scenarios/1938h/timeline.json', { events: [{ date: '1938-01-01', kind: 'war', attackers: [], defenders: ['POL'] }] }).length).toBeGreaterThan(0);
    // A timeline's end is its scenario's `endDate` (ROADMAP R83a: the title's period is read from it).
    expect(validateDataSet({ ...data, 'scenarios/1938h/timeline.json': { ...tl, end: '1990-12-31' } }).filter((l) => l.includes('endDate'))).toEqual(["scenarios/1938h/timeline.json: end 1990-12-31 is not its scenario's endDate 1991-12-31"]);
  });

  it('an identity a timeline gives has a flag in its scenario (ROADMAP R62i4)', () => {
    const real = data['scenarios/1938h/timeline.json'] as { events: unknown[] };
    const tl = { ...real, events: [...real.events, { date: '1991-12-31', hour: 5, kind: 'rename', nation: 'FRG', as: 'ZZZ' }] };
    expect(validateDataSet({ ...data, 'scenarios/1938h/timeline.json': tl })).toEqual(["scenarios/1938h/flags.json: flags: no flag for the identity 'ZZZ' its timeline gives"]);
  });

  it('a file under an unknown path has no schema and is rejected', () => {
    expect(schemaFor('misc/notes.json')).toBeUndefined();
    expect(validateFile('misc/notes.json', {})[0]).toMatch(/^misc\/notes\.json: no schema matches this path/);
  });
});

describe('scenario cross-checks catch broken nation, diplomacy, city and ownership data (PLAN 1.3–1.5)', () => {
  type Nations = { nations: { tag: string; traits: string[]; overlord?: { tag: string; autonomy: number }; capital: { name: string } }[] };
  type Dip = { alliances: { members: string[] }[]; wars: { attackers: string[]; defenders: string[] }[]; guarantees: { guarantor: string; target: string }[] };
  type Cities = { cities: { name: string; capitalOf?: string }[] };
  const base = 'scenarios/1938/';
  const withEdits = (edit: (f: { n: Nations; d: Dip; c: Cities; o: { byCountry: Record<string, string | null> } }) => void): string[] => {
    const f = {
      n: structuredClone(data[`${base}nations.json`]) as Nations,
      d: structuredClone(data[`${base}diplomacy.json`]) as Dip,
      c: structuredClone(data[`${base}cities.json`]) as Cities,
      o: structuredClone(data[`${base}ownership.json`]) as { byCountry: Record<string, string | null> },
    };
    edit(f);
    return validateDataSet({ ...data, [`${base}nations.json`]: f.n, [`${base}diplomacy.json`]: f.d, [`${base}cities.json`]: f.c, [`${base}ownership.json`]: f.o });
  };
  const idx = (n: Nations, tag: string): number => n.nations.findIndex((x) => x.tag === tag);

  it('mutually exclusive traits', () => {
    const e = withEdits(({ n }) => n.nations[idx(n, 'GER')]!.traits.push('pacifist'));
    expect(e).toContain(`${base}nations.json: nations[${idx(data[`${base}nations.json`] as Nations, 'GER')}].traits: 'militarist' excludes 'pacifist'`);
  });

  it('puppets of puppets', () => {
    const e = withEdits(({ n }) => (n.nations[idx(n, 'MAN')]!.overlord = { tag: 'CAN', autonomy: 10 }));
    expect(e.some((m) => m.endsWith("overlord.tag: 'CAN' is itself a puppet"))).toBe(true);
  });

  it('a nation in two alliances, on both sides of a war, or a dead nation in diplomacy', () => {
    const e = withEdits(({ d }) => {
      d.alliances[1]!.members.push('GER');
      d.wars[0]!.defenders.push('NSP');
      d.guarantees.push({ guarantor: 'ETH', target: 'ITA' });
    });
    expect(e.some((m) => /alliances\[1\]\.members\[\d+\]: 'GER' is already in 'anti_comintern'/.test(m))).toBe(true);
    expect(e.some((m) => /wars\[0\]\.defenders\[\d+\]: 'NSP' is on both sides/.test(m))).toBe(true);
    expect(e.some((m) => /guarantees\[\d+\]\.guarantor: 'ETH' is not alive/.test(m))).toBe(true);
  });

  it('a capital city with the wrong name, or a living nation without one', () => {
    const e = withEdits(({ c }) => {
      c.cities.find((x) => x.capitalOf === 'GER')!.name = 'Bonn';
      delete c.cities.find((x) => x.capitalOf === 'POL')!.capitalOf;
    });
    expect(e.some((m) => m.endsWith("is not GER's capital 'Berlin'"))).toBe(true);
    expect(e.some((m) => /no capital city for nations\[\d+\] 'POL'/.test(m))).toBe(true);
  });

  it('ownership that names an unknown nation', () => {
    const e = withEdits(({ o }) => (o.byCountry['DEU'] = 'XXX'));
    expect(e).toContain(`${base}ownership.json: byCountry.DEU: unknown nation 'XXX'`);
  });
});
