import { describe, expect, it } from 'vitest';
import presetsJson from '../../data/flags/presets.json';
import type { Admin1Meta } from '../../src/shared/admin1';
import { deltaE, parseHex } from '../../src/shared/color';
import { buildFlagAtlas, type FlagPresets, type FlagSpec } from '../../src/shared/flags';
import { geometryOf, LISTED_SCENARIOS, SCENARIO_GEOMETRY, SCENARIO_INFO } from '../../src/shared/scenarios';
import { FIRST_1848, SUGGESTED_1848 } from '../../src/shared/suggested';
import { xxhash32View } from '../../src/sim/core/hash';
import { provincesOf } from '../../src/sim/content';
import { nearestCellWhere, nearestOwnedCell } from '../../src/sim/data/ownership';
import { buildPoliticalMap, type PoliticalMap } from '../../src/sim/data/politicalMap';
import { frameOf, project, unproject } from '../../src/sim/data/projection';
import { cellOf } from '../../src/sim/data/terrain';
import { mapInputOf, passagesHere, passagesOf, straitsOf } from '../../src/sim/earthWorld';
import { NATIONS_1848, SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { industrialCapacity } from '../../src/sim/systems/economy';
import { navOf } from '../../src/sim/world';
import en from '../../src/ui/i18n/en.json';
import statesJson from '../fixtures/states1848.json';
import { loadAssets } from '../../tools/headless/assets';
import { earthAdmin1 } from '../helpers/earth';

// ROADMAP R519, ADR-1409: the map of 1 January 1848, against a table of the states of the time (tests/fixtures/states1848.json):
// how large each was and which towns stood in it. The map it is on is Europe's own (`europeMap.test.ts`, ROADMAP R531).

const OWN = SCENARIO_INFO['1848'].defaultSize;
const tags = NATIONS_1848.map((n) => n.tag);
const living = NATIONS_1848.filter((n) => n.alive !== false);
interface Sized extends PoliticalMap {
  w: number;
  h: number;
  scale: number;
}
const maps = new Map<string, Sized>();
const mapAt = (size: string): Sized => {
  let m = maps.get(size);
  const { w, h, scale } = geometryOf('1848', size);
  if (!m) maps.set(size, (m = { ...buildPoliticalMap(mapInputOf(SCENARIO_1848, loadAssets('1848', size), w, h)), w, h, scale: scale! }));
  return m;
};
const states = statesJson.states as unknown as { state: string; km2?: number; towns: [string, number, number][] }[];

/** The land of each nation of a map, km², by its id. */
function km2({ owner, w, h }: Sized): Float64Array {
  const out = new Float64Array(tags.length + 1);
  const frame = frameOf(w, h);
  for (let y = 0; y < h; y++) {
    const [north, south] = [y, y + 1].map((r) => Math.sin((unproject(0.5, r / h, frame)[1] * Math.PI) / 180)) as [number, number];
    const cell = ((2 * Math.PI * frame.du) / w) * 6371 ** 2 * (north - south);
    for (let x = 0; x < w; x++) out[owner[y * w + x]!]! += cell;
  }
  return out;
}

describe('the map of 1 January 1848 (ROADMAP R519)', () => {
  it('its files name nothing the map has not', () => {
    const { unknownProvinces, unmappedCountries } = mapAt(OWN);
    expect({ unknownProvinces, unmappedCountries }).toEqual({ unknownProvinces: [], unmappedCountries: [] });
    const { meta } = earthAdmin1();
    const table = provincesOf('1848', meta as Admin1Meta[]);
    const known = new Set([...table.map((m) => m.adm0), ...table.map((m) => m.adm1)]);
    const named = [...NATIONS_1848.flatMap((n) => [...(n.cores?.provinces ?? []), ...(n.cores?.countries ?? []), ...(n.extraCores?.provinces ?? []), ...(n.extraCores?.countries ?? [])]), ...Object.values(SCENARIO_1848.economy.units ?? {}).flat()];
    expect(named.filter((c) => !known.has(c))).toEqual([]);
  });

  it('each state has the land it had: within a tenth, a quarter under 5,000 km²', () => {
    const area = km2(mapAt(OWN));
    const off = states.flatMap(({ state, km2: was }) => {
      if (was === undefined) return [];
      const is = area[tags.indexOf(state) + 1]!;
      return Math.abs(is / was - 1) > (was < 5000 ? 0.25 : 0.1) ? [`${state} ${Math.round(is)} of ${was} km²`] : [];
    });
    expect(states.filter((s) => s.km2 !== undefined).length).toBeGreaterThan(38);
    expect(off).toEqual([]);
  });

  it('its towns stand in their states', () => {
    const { owner, w, h, scale } = mapAt(OWN);
    const off = states.flatMap(({ state, towns }) =>
      towns.flatMap(([name, lon, lat]) => {
        const [x, y] = cellOf(lon, lat, w, h);
        return nearestOwnedCell(owner, tags.indexOf(state) + 1, x, y, w, h, 0.75 * scale) < 0 ? [`${name} (${state})`] : [];
      }),
    );
    expect(off).toEqual([]);
  });

  it.each(['S', 'M', 'L', 'XL'])('at size %s every living state has its capital, a province of its own and all its provinces a cell', (size) => {
    const { owner, provinceIds, provinces, terrain, w, h } = mapAt(size);
    const homeless = living.flatMap((n) => {
      const id = tags.indexOf(n.tag) + 1;
      const [x, y] = cellOf(n.capital.lonLat[0], n.capital.lonLat[1], w, h);
      return nearestOwnedCell(owner, id, x, y, w, h, 2) < 0 ? [n.capital.name] : [];
    });
    expect(homeless).toEqual([]);
    // A state is reached, bordered and kept by its provinces' centres (`provinces.ts`): one with none could not be warred on.
    const count = new Uint32Array(provinces.length + 1);
    const sx = new Float64Array(provinces.length + 1);
    const sy = new Float64Array(provinces.length + 1);
    for (let c = 0; c < owner.length; c++) {
      const p = provinceIds[c]!;
      if (p === 0 || terrain[c]! < 2) continue;
      count[p]!++;
      sx[p]! += c % w;
      sy[p]! += Math.floor(c / w);
    }
    const drawn = provinces.filter((p) => p.adm1.startsWith('48-'));
    expect(drawn.length).toBeGreaterThan(100);
    expect(drawn.filter((p) => count[p.id] === 0).map((p) => p.adm1)).toEqual([]);
    const own = new Set<number>();
    const best = new Map<number, [number, number]>();
    for (let c = 0; c < owner.length; c++) {
      const p = provinceIds[c]!;
      if (p === 0 || terrain[c]! < 2 || owner[c] === 0) continue;
      const d = ((c % w) - sx[p]! / count[p]!) ** 2 + (Math.floor(c / w) - sy[p]! / count[p]!) ** 2;
      const b = best.get(p);
      if (!b || d < b[0]) best.set(p, [d, owner[c]!]);
    }
    for (const [, o] of best.values()) own.add(o);
    expect(living.filter((n) => !own.has(tags.indexOf(n.tag) + 1)).map((n) => n.tag)).toEqual([]);
  });

  it('nobody holds land outside its window', () => {
    const { owner, w, h } = mapAt('S');
    const [west, south, east, north] = SCENARIO_1848.ownership.window!;
    let far = 0;
    for (let c = 0; c < owner.length; c++) {
      if (owner[c] === 0) continue;
      const [lon, lat] = unproject(((c % w) + 0.5) / w, (Math.floor(c / w) + 0.5) / h, frameOf(w, h));
      // A province is in or out whole, by its place: one at the edge reaches past it.
      if (lon < west - 12 || lon > east + 12 || lat < south - 6 || lat > north + 8) far++;
    }
    expect(far).toBe(0);
  });

  it('has no canal that was not dug: no ship goes from the Mediterranean to the Red Sea, nor through Holstein (R523)', () => {
    const ids = (day: string): string[] => passagesOf(day).map((p) => p.id);
    expect(ids(SCENARIO_1848.startDate)).toEqual(['bosporus', 'dardanelles', 'magellan_east', 'magellan_west']);
    expect(ids('1869-11-17')).toContain('suez');
    // 1938 has them all, and the map's one list, which what is kept by it is kept by.
    expect(passagesOf('1938-01-01')).toBe(passagesOf('1938-09-01'));
    expect(ids('1938-01-01')).toEqual(expect.arrayContaining(['suez', 'panama', 'kiel']));
    // On its own map those of Europe, one list too.
    const { seaPassages, cells } = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } }).world;
    expect(seaPassages.map((p) => p.id)).toEqual(['bosporus', 'dardanelles']);
    expect(seaPassages).toBe(passagesHere(passagesOf(SCENARIO_1848.startDate), cells.w, cells.h));
  });

  it('has Sicily an island: no army walks to Messina before the train ferry of 1899, in 1938 it does (R523)', () => {
    const ids = (day: string): string[] => straitsOf(day).map((s) => s.id);
    expect(ids('1938-01-01').filter((s) => !ids(SCENARIO_1848.startDate).includes(s))).toEqual(['messina']);
    expect(straitsOf('1938-01-01')).toBe(straitsOf('1938-09-01'));
    // At M: at S a cell is ten times as wide as the strait, and the shores touch.
    const lands = (scenario: '1848' | '1938'): number[] => {
      const w = new Sim({ scenario, seed: 1, assets: loadAssets(scenario, 'M'), options: { size: 'M' } }).world;
      return [[14.06, 37.49], [15.8, 40.64]].map(([lon, lat]) => {
        const [x, y] = cellOf(lon!, lat!, w.cells.w, w.cells.h);
        return navOf(w).grid.component[Math.floor(y) * w.cells.w + Math.floor(x)]!;
      });
    };
    const [caltanissetta, potenza] = lands('1848');
    expect(caltanissetta).toBeGreaterThan(0);
    expect(caltanissetta).not.toBe(potenza);
    const [then, joined] = lands('1938');
    expect(then).toBe(joined);
  });

  it('the page shows its map to the edges: that window, and south of it a strip as deep as the bar of a phone on its side (R522, R531)', () => {
    const { part, at, w, h, wrapX } = geometryOf('1848', 'M');
    expect(wrapX).toBe(false);
    expect(part).toEqual([0, 0, w, h]);
    const frame = frameOf(w, h);
    const [west, south, east, north] = SCENARIO_1848.ownership.window!;
    const [x0, y0] = project(west, north, frame);
    const [x1, y1] = project(east, south, frame);
    for (const edge of [x0, y0]) expect(edge).toBeCloseTo(0, 2);
    expect(x1).toBeLessThan(1);
    // 74 px of bar on a phone 852 px wide that shows the whole width: the window's south edge comes clear of it, and no more.
    const bar = (74 * w) / 852;
    expect((1 - y1) * h).toBeGreaterThanOrEqual(bar);
    expect((1 - y1) * h).toBeLessThan(bar + 3);
    expect(SCENARIO_GEOMETRY['1848'].part).toEqual(part!.map((v) => v * SCENARIO_GEOMETRY['1848'].scale!));
    // It opens on the middle of the German Confederation, with Paris and Pest on an upright phone (32° of longitude).
    const [lon, lat] = unproject(at![0] / w, at![1] / h, frame);
    expect([Math.round(lon), Math.round(lat)]).toEqual([12, 50]);
    // No other scenario's page is of a part.
    expect(Object.values(SCENARIO_GEOMETRY).filter((g) => g.part)).toHaveLength(1);
  });

  it('neighbours differ in colour as 1938\'s do: ΔE over 15', () => {
    const { owner, w } = mapAt(OWN);
    const close = new Map<string, number>();
    const seen = new Set<number>();
    for (let c = 0; c < owner.length - w; c++) {
      const a = owner[c]!;
      if (a === 0) continue;
      for (const b of [(c + 1) % w === 0 ? 0 : owner[c + 1]!, owner[c + w]!]) {
        const key = Math.min(a, b) * 1000 + Math.max(a, b);
        if (b === 0 || b === a || seen.has(key)) continue;
        seen.add(key);
        const d = deltaE(parseHex(NATIONS_1848[a - 1]!.color), parseHex(NATIONS_1848[b - 1]!.color));
        if (d <= 15) close.set(`${tags[a - 1]}-${tags[b - 1]}`, d);
      }
    }
    expect(seen.size).toBeGreaterThan(80);
    expect([...close]).toEqual([]);
  });

  it('every nation has a flag of its own, its name and its adjective', async () => {
    const files = await Promise.all(['1938', '1938h', '1848'].map(async (id) => ((await import(`../../data/scenarios/${id}/flags.json`)) as { default: { flags: Record<string, FlagSpec> } }).default.flags));
    const flags = Object.assign({}, ...files) as Record<string, FlagSpec>;
    const atlas = buildFlagAtlas(tags.map((t) => [t, flags[t]!]), presetsJson.presets as unknown as FlagPresets);
    const same = new Map<number, string>();
    for (const t of tags) {
      const { x, y } = atlas.cells[t]!;
      const cell = new Uint8Array(atlas.cellW * atlas.cellH * 4);
      for (let r = 0; r < atlas.cellH; r++) cell.set(atlas.rgba.subarray(((y + r) * atlas.width + x) * 4, ((y + r) * atlas.width + x + atlas.cellW) * 4), r * atlas.cellW * 4);
      const h = xxhash32View(cell);
      expect(same.get(h), `${t} flies the flag of ${same.get(h)}`).toBeUndefined();
      same.set(h, t);
    }
    const names = en as Record<string, string>;
    expect(tags.filter((t) => !names[`nation.${t}`] || !names[`nation.${t}.adj`])).toEqual([]);
  });

  it('a people under another\'s rule has its own land for core, and its ruler holds it', () => {
    const { world } = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    const { w, h } = world.cells;
    const at = (lon: number, lat: number): string => {
      const [x, y] = cellOf(lon, lat, w, h);
      const c = nearestCellWhere((k) => world.cells.owner[k] !== 0, x, y, w, h, 2, false);
      return `${tags[world.cells.owner[c]! - 1]} holds ${tags[world.provinces.core[world.cells.province[c]!]! - 1]}`;
    };
    expect({ debrecen: at(21.6, 47.5), warsaw: at(21.0, 52.2), milan: at(9.2, 45.5), vicenza: at(11.5, 45.6), palermo: at(13.4, 37.9), schleswig: at(9.5, 54.5), algiers: at(3.1, 36.6), galway: at(-8.8, 53.3) }).toEqual({
      debrecen: 'HAB holds HUN',
      warsaw: 'RUE holds POL',
      milan: 'HAB holds LOM',
      vicenza: 'HAB holds VNE',
      palermo: 'NAP holds SIC',
      schleswig: 'DEN holds SHO',
      algiers: 'FRA holds EMR',
      galway: 'ENG holds IRE',
    });
    // Every state has land that is its own people's.
    const cores = new Set(world.provinces.core.slice(1));
    expect(living.filter((n) => !cores.has(tags.indexOf(n.tag) + 1)).map((n) => n.tag)).toEqual([]);
  });

  it('its economy is of its own units, each province held in one of them; the five powers lead, none by a quarter of the world', () => {
    const { owner, provinceIds, provinces } = mapAt(OWN);
    const listed = Object.values(SCENARIO_1848.economy.units ?? {}).flat();
    expect(new Set(listed).size).toBe(listed.length);
    const held = new Set<number>();
    for (let c = 0; c < owner.length; c++) if (owner[c] !== 0) held.add(provinceIds[c]!);
    held.delete(0);
    const inUnit = new Set(listed);
    expect([...held].map((p) => provinces[p - 1]!.adm1).filter((c) => !inUnit.has(c))).toEqual([]);
    const { world } = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848') });
    const { income } = world.nations.cols;
    const order = living.map((n) => tags.indexOf(n.tag) + 1).sort((a, b) => income[b]! - income[a]!);
    expect(order.slice(0, 5).map((i) => tags[i - 1])).toEqual(['ENG', 'FRA', 'RUE', 'HAB', 'PRE']);
    const total = order.reduce((a, i) => a + income[i]!, 0);
    expect(income[order[0]!]! / total).toBeLessThan(0.25);
    expect(order.filter((i) => !(income[i]! > 0)).map((i) => tags[i - 1])).toEqual([]);
  });

  it('all the output and all the people of each unit are in its cells at every size (R530: at L Russia had 38 of its 68 million, Sweden 0.7 of 3.6)', () => {
    const { gdp, perCapita, defaultPerCapita, usPerCapita, level = 1, units = {} } = SCENARIO_1848.economy;
    for (const size of ['S', 'M', 'L', 'XL']) {
      const w = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', size), options: { size } }).world;
      const unitOf = new Map(Object.entries(units).flatMap(([u, ps]) => ps.map((p) => [w.risings!.province(p), u] as const)));
      const got = new Map(Object.keys(units).map((u) => [u, { econ: 0, pop: 0 }]));
      for (let c = 0; c < w.cells.province.length; c++) {
        const sum = got.get(unitOf.get(w.cells.province[c]!) ?? '');
        if (sum) [sum.econ, sum.pop] = [sum.econ + w.cells.econ[c]!, sum.pop + w.cells.pop[c]!];
      }
      for (const [u, { econ, pop }] of got) {
        const per = perCapita[u] ?? defaultPerCapita;
        expect(Math.abs(econ - 1000 * level * industrialCapacity(gdp[u]!, per, usPerCapita)), `${u} ${size}`).toBeLessThan(1);
        expect(Math.abs(pop - (1e6 * gdp[u]!) / per), `${u} ${size}`).toBeLessThan(1);
      }
    }
  });

  it('is on the title, and the nations its card suggests are states of its day, each with a word of its own (R525)', () => {
    expect(SCENARIO_INFO['1848'].nationTags).toEqual(tags);
    expect(LISTED_SCENARIOS).toContain('1848');
    const texts = en as Record<string, string>;
    const alive = SCENARIO_INFO['1848'].livingTags;
    expect(new Set(SUGGESTED_1848.map((s) => s.tag)).size).toBe(6);
    for (const { tag } of SUGGESTED_1848) {
      expect(alive, tag).toContain(tag);
      expect(texts[`start.why.${tag}`], tag).toBeTruthy();
    }
    expect(SUGGESTED_1848.map((s) => s.tag)).toContain(FIRST_1848);
  });
});
