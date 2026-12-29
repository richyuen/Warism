import presetsJson from '../../data/flags/presets.json';
import type { Admin1Meta } from '../../src/shared/admin1';
import { deltaE, parseHex } from '../../src/shared/color';
import { buildFlagAtlas, type FlagPresets, type FlagSpec } from '../../src/shared/flags';
import { geometryOf } from '../../src/shared/scenarios';
import { xxhash32View } from '../../src/sim/core/hash';
import { provincesOf } from '../../src/sim/content';
import { placeCities } from '../../src/sim/data/cities';
import { nearestCellWhere, nearestOwnedCell } from '../../src/sim/data/ownership';
import { buildPoliticalMap, type PoliticalMap } from '../../src/sim/data/politicalMap';
import { frameOf, unproject } from '../../src/sim/data/projection';
import type { NationDef } from '../../src/sim/data/schemas';
import { cellOf } from '../../src/sim/data/terrain';
import { mapInputOf, type EarthScenario } from '../../src/sim/earthWorld';
import { Sim } from '../../src/sim/sim';
import { industrialCapacity } from '../../src/sim/systems/economy';
import type { World } from '../../src/sim/world';
import en from '../../src/ui/i18n/en.json';
import { loadAssets } from '../../tools/headless/assets';
import { earthAdmin1 } from './earth';

// A start of old Europe (1848: ROADMAP R519, ADR-1409; 1805: R534, ADR-1424) measured against a table of the states of its time
// (`tests/fixtures/states18*.json`): how large each was, which towns stood in it, how strong its army. Each check gives what is off; none is `[]`.

/** A row of the table: a state's land, km², and where the figure is from; its army, thousands of men; its towns. */
export interface StateRow {
  state: string;
  km2?: number;
  from?: string;
  men?: number;
  towns: [name: string, lon: number, lat: number][];
}

/** Its political map at one of its sizes. */
export interface Sized extends PoliticalMap {
  w: number;
  h: number;
  scale: number;
}

export class OldEurope {
  readonly tags: readonly string[];
  /** The states of its day: the table has the peoples without one too. */
  readonly living: readonly NationDef[];
  /** The size it is played at. */
  readonly own: string;
  private readonly maps = new Map<string, Sized>();

  constructor(
    readonly id: '1848' | '1805',
    readonly scenario: EarthScenario,
    readonly states: readonly StateRow[],
  ) {
    this.tags = scenario.nations.map((n) => n.tag);
    this.living = scenario.nations.filter((n) => n.alive !== false);
    this.own = scenario.size!;
  }

  at(size: string): Sized {
    let m = this.maps.get(size);
    const { w, h, scale } = geometryOf(this.id, size);
    if (!m) this.maps.set(size, (m = { ...buildPoliticalMap(mapInputOf(this.scenario, loadAssets(this.id, size), w, h)), w, h, scale: scale! }));
    return m;
  }

  world(size?: string): World {
    return new Sim({ scenario: this.id, seed: 1, assets: loadAssets(this.id, size), ...(size === undefined ? {} : { options: { size } }) }).world;
  }

  /** The land of each nation, km², by its id. */
  km2({ owner, w, h }: Sized): Float64Array {
    const out = new Float64Array(this.tags.length + 1);
    const frame = frameOf(w, h);
    for (let y = 0; y < h; y++) {
      const [north, south] = [y, y + 1].map((r) => Math.sin((unproject(0.5, r / h, frame)[1] * Math.PI) / 180)) as [number, number];
      const cell = ((2 * Math.PI * frame.du) / w) * 6371 ** 2 * (north - south);
      for (let x = 0; x < w; x++) out[owner[y * w + x]!]! += cell;
    }
    return out;
  }

  /** The provinces and countries its files name that its map has not. */
  unknown(): string[] {
    const { unknownProvinces, unmappedCountries } = this.at(this.own);
    const table = provincesOf(this.id, earthAdmin1().meta as Admin1Meta[]);
    const known = new Set([...table.map((m) => m.adm0), ...table.map((m) => m.adm1)]);
    const { nations, economy, risings = [], warfare } = this.scenario;
    const named = [
      ...nations.flatMap((n) => [n.cores, n.extraCores].flatMap((c) => [...(c?.provinces ?? []), ...(c?.countries ?? [])])),
      ...Object.values(economy.units ?? {}).flat(),
      ...risings.flatMap((r) => (r.kind === 'people' ? (r.provinces ?? []) : [])),
      ...Object.values(warfare?.aims ?? {}).flatMap((of) => of.flatMap((a) => [...(a.provinces ?? []), ...(a.countries ?? [])])),
    ];
    return [...unknownProvinces, ...unmappedCountries, ...named.filter((c) => !known.has(c))];
  }

  /** The states that have not the land they had: within a tenth, a quarter under 5,000 km². */
  landOff(): string[] {
    const area = this.km2(this.at(this.own));
    return this.states.flatMap(({ state, km2: was }) => {
      if (was === undefined) return [];
      const is = area[this.tags.indexOf(state) + 1]!;
      return Math.abs(is / was - 1) > (was < 5000 ? 0.25 : 0.1) ? [`${state} ${Math.round(is)} of ${was} km²`] : [];
    });
  }

  /** The towns that do not stand in their state. */
  townsOff(): string[] {
    const { owner, w, h, scale } = this.at(this.own);
    return this.states.flatMap(({ state, towns }) =>
      towns.flatMap(([name, lon, lat]) => {
        const [x, y] = cellOf(lon, lat, w, h);
        return nearestOwnedCell(owner, this.tags.indexOf(state) + 1, x, y, w, h, 0.75 * scale) < 0 ? [`${name} (${state})`] : [];
      }),
    );
  }

  /** At `size`: the towns of the table that the world sets down on another's land than their state's (`placeCities`), each with who has it: a fortress is his in whose land its town stands. */
  strays(size: string): { looked: number; strays: string[] } {
    const { owner, w, h } = this.at(size);
    const strays: string[] = [];
    let looked = 0;
    for (const c of placeCities(this.scenario.cities, this.tags, owner, w, h)) {
      const [lon, lat] = this.scenario.cities[c.def]!.lonLat;
      const row = this.states.find((s) => s.towns.some(([name, x, y]) => name === c.name && Math.abs(x - lon) < 0.3 && Math.abs(y - lat) < 0.3));
      if (!row) continue;
      looked++;
      if (this.tags[c.owner - 1] !== row.state) strays.push(`${c.name} (${row.state}): ${this.tags[c.owner - 1]}`);
    }
    return { looked, strays };
  }

  /**
   * At `size`: the capitals that do not stand in their state, the provinces drawn for the time (`prefix`) without a cell, how many those are, and
   * the states without a province of their own: a state is reached, bordered and kept by its provinces' centres (`provinces.ts`), and one with
   * none could not be warred on.
   */
  homeless(size: string, prefix: string): { capitals: string[]; cellless: string[]; drawn: number; without: string[] } {
    const { owner, provinceIds, provinces, terrain, w, h } = this.at(size);
    const capitals = this.living.flatMap((n) => {
      const [x, y] = cellOf(n.capital.lonLat[0], n.capital.lonLat[1], w, h);
      return nearestOwnedCell(owner, this.tags.indexOf(n.tag) + 1, x, y, w, h, 2) < 0 ? [n.capital.name] : [];
    });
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
    const best = new Map<number, [number, number]>();
    for (let c = 0; c < owner.length; c++) {
      const p = provinceIds[c]!;
      if (p === 0 || terrain[c]! < 2 || owner[c] === 0) continue;
      const d = ((c % w) - sx[p]! / count[p]!) ** 2 + (Math.floor(c / w) - sy[p]! / count[p]!) ** 2;
      const b = best.get(p);
      if (!b || d < b[0]) best.set(p, [d, owner[c]!]);
    }
    const own = new Set([...best.values()].map(([, o]) => o));
    const drawn = provinces.filter((p) => p.adm1.startsWith(prefix));
    return {
      capitals,
      cellless: drawn.filter((p) => count[p.id] === 0).map((p) => p.adm1),
      drawn: drawn.length,
      without: this.living.filter((n) => !own.has(this.tags.indexOf(n.tag) + 1)).map((n) => n.tag),
    };
  }

  /** The cells held outside its window: a province is in or out whole, by its place, and one at the edge reaches past it. */
  outside(): number {
    const { owner, w, h } = this.at('S');
    const [west, south, east, north] = this.scenario.ownership.window!;
    let far = 0;
    for (let c = 0; c < owner.length; c++) {
      if (owner[c] === 0) continue;
      const [lon, lat] = unproject(((c % w) + 0.5) / w, (Math.floor(c / w) + 0.5) / h, frameOf(w, h));
      if (lon < west - 12 || lon > east + 12 || lat < south - 6 || lat > north + 8) far++;
    }
    return far;
  }

  /** The pairs of neighbours, and those whose colours are within ΔE 15 of each other. */
  colours(): { pairs: number; close: string[] } {
    const { owner, w } = this.at(this.own);
    const colour = this.scenario.nations.map((n) => parseHex(n.color));
    const seen = new Set<number>();
    const close: string[] = [];
    for (let c = 0; c < owner.length - w; c++) {
      const a = owner[c]!;
      if (a === 0) continue;
      for (const b of [(c + 1) % w === 0 ? 0 : owner[c + 1]!, owner[c + w]!]) {
        const key = Math.min(a, b) * 1000 + Math.max(a, b);
        if (b === 0 || b === a || seen.has(key)) continue;
        seen.add(key);
        const d = deltaE(colour[a - 1]!, colour[b - 1]!);
        if (d <= 15) close.push(`${this.tags[a - 1]}-${this.tags[b - 1]} ${d.toFixed(1)}`);
      }
    }
    return { pairs: seen.size, close };
  }

  /** The nations that fly another's flag, and those without a name or an adjective. */
  async unnamed(files: readonly string[]): Promise<string[]> {
    const tables = await Promise.all(files.map(async (id) => ((await import(`../../data/scenarios/${id}/flags.json`)) as { default: { flags: Record<string, FlagSpec> } }).default.flags));
    const flags = Object.assign({}, ...tables) as Record<string, FlagSpec>;
    const atlas = buildFlagAtlas(this.tags.map((t) => [t, flags[t]!]), presetsJson.presets as unknown as FlagPresets);
    const same = new Map<number, string>();
    const names = en as Record<string, string>;
    const out: string[] = [];
    for (const t of this.tags) {
      const { x, y } = atlas.cells[t]!;
      const cell = new Uint8Array(atlas.cellW * atlas.cellH * 4);
      for (let r = 0; r < atlas.cellH; r++) cell.set(atlas.rgba.subarray(((y + r) * atlas.width + x) * 4, ((y + r) * atlas.width + x + atlas.cellW) * 4), r * atlas.cellW * 4);
      const h = xxhash32View(cell);
      if (same.has(h)) out.push(`${t} flies the flag of ${same.get(h)}`);
      same.set(h, t);
      if (!names[`nation.${t}`] || !names[`nation.${t}.adj`]) out.push(`${t} has no name`);
    }
    return out;
  }

  /** Who holds whose land at each of `places` (longitude, latitude), and the states without land that is their own people's. */
  peoples(places: Readonly<Record<string, readonly [number, number]>>): { held: Record<string, string>; coreless: string[] } {
    const world = this.world('S');
    const { w, h } = world.cells;
    const held = Object.fromEntries(
      Object.entries(places).map(([name, [lon, lat]]) => {
        const [x, y] = cellOf(lon, lat, w, h);
        const c = nearestCellWhere((k) => world.cells.owner[k] !== 0, x, y, w, h, 2, false);
        return [name, `${this.tags[world.cells.owner[c]! - 1]} holds ${this.tags[world.provinces.core[world.cells.province[c]!]! - 1]}`];
      }),
    );
    const cores = new Set(world.provinces.core.slice(1));
    return { held, coreless: this.living.filter((n) => !cores.has(this.tags.indexOf(n.tag) + 1)).map((n) => n.tag) };
  }

  /** The provinces held that are in no unit of its economy or in two, its states by their income, the first's share of all, and those with none. */
  economy(): { unitless: string[]; twice: string[]; order: string[]; first: number; poor: string[] } {
    const { owner, provinceIds, provinces } = this.at(this.own);
    const listed = Object.values(this.scenario.economy.units ?? {}).flat();
    const held = new Set<number>();
    for (let c = 0; c < owner.length; c++) if (owner[c] !== 0) held.add(provinceIds[c]!);
    held.delete(0);
    const inUnit = new Set(listed);
    const { income } = this.world().nations.cols;
    const order = this.living.map((n) => this.tags.indexOf(n.tag) + 1).sort((a, b) => income[b]! - income[a]!);
    return {
      unitless: [...held].map((p) => provinces[p - 1]!.adm1).filter((c) => !inUnit.has(c)),
      twice: listed.filter((c, i) => listed.indexOf(c) !== i),
      order: order.map((i) => this.tags[i - 1]!),
      first: income[order[0]!]! / order.reduce((a, i) => a + income[i]!, 0),
      poor: order.filter((i) => !(income[i]! > 0)).map((i) => this.tags[i - 1]!),
    };
  }

  /** The units of its economy whose output or people are not all in their cells, at each of `sizes`. */
  short(sizes: readonly string[]): string[] {
    const { gdp, perCapita, defaultPerCapita, usPerCapita, level = 1, units = {} } = this.scenario.economy;
    return sizes.flatMap((size) => {
      const w = this.world(size);
      const code = this.at(size).provinces;
      const unitOf = new Map(Object.entries(units).flatMap(([u, ps]) => ps.map((p) => [p, u] as const)));
      const got = new Map(Object.keys(units).map((u) => [u, { econ: 0, pop: 0 }]));
      for (let c = 0; c < w.cells.province.length; c++) {
        const sum = got.get(unitOf.get(code[w.cells.province[c]! - 1]?.adm1 ?? '') ?? '');
        if (sum) [sum.econ, sum.pop] = [sum.econ + w.cells.econ[c]!, sum.pop + w.cells.pop[c]!];
      }
      return [...got].flatMap(([u, { econ, pop }]) => {
        const per = perCapita[u] ?? defaultPerCapita;
        const [output, people] = [1000 * level * industrialCapacity(gdp[u]!, per, usPerCapita), (1e6 * gdp[u]!) / per];
        return Math.abs(econ - output) < 1 && Math.abs(pop - people) < 1 ? [] : [`${u} at ${size}: ${econ.toFixed(0)} of ${output.toFixed(0)}, ${pop.toFixed(0)} of ${people.toFixed(0)} thousand`];
      });
    });
  }
}
