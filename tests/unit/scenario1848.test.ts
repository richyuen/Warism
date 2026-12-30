import { describe, expect, it } from 'vitest';
import { geometryOf, LISTED_SCENARIOS, SCENARIO_GEOMETRY, SCENARIO_INFO } from '../../src/shared/scenarios';
import { SUGGESTED } from '../../src/shared/suggested';
import { frameOf, project, unproject } from '../../src/sim/data/projection';
import { cellOf } from '../../src/sim/data/terrain';
import { passagesHere, passagesOf, straitsOf } from '../../src/sim/earthWorld';
import { SCENARIO_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { navOf } from '../../src/sim/world';
import en from '../../src/ui/i18n/en.json';
import { loadAssets } from '../../tools/headless/assets';
import statesJson from '../fixtures/states1848.json';
import { OldEurope, type StateRow } from '../helpers/oldEurope';

// ROADMAP R519, ADR-1409: the map of 1 January 1848, against a table of the states of the time (tests/fixtures/states1848.json):
// how large each was and which towns stood in it. The map it is on is Europe's own (`europeMap.test.ts`, ROADMAP R531).

const old = new OldEurope('1848', SCENARIO_1848, statesJson.states as unknown as StateRow[]);
const { tags } = old;

describe('the map of 1 January 1848 (ROADMAP R519)', () => {
  it('its files name nothing the map has not', () => {
    expect(old.own).toBe(SCENARIO_INFO['1848'].defaultSize);
    expect(old.unknown()).toEqual([]);
  });

  it('each state has the land it had: within a tenth, a quarter under 5,000 km²', () => {
    expect(old.states.filter((s) => s.km2 !== undefined).length).toBeGreaterThan(38);
    expect(old.landOff()).toEqual([]);
  });

  it('its towns stand in their states', () => {
    expect(old.townsOff()).toEqual([]);
  });

  it.each(['S', 'M', 'L', 'XL'])('at size %s the world sets each town down on its own state\'s land, and its fortress with it', (size) => {
    const { looked, strays } = old.strays(size);
    expect(looked).toBeGreaterThan(550);
    expect(strays).toEqual([]);
  });

  it.each(['S', 'M', 'L', 'XL'])('at size %s every living state has its capital, a province of its own and all its provinces a cell', (size) => {
    const { drawn, ...off } = old.homeless(size, '48-');
    expect(drawn).toBeGreaterThan(100);
    expect(off).toEqual({ capitals: [], cellless: [], without: [] });
  });

  it('nobody holds land outside its window', () => {
    expect(old.outside()).toBe(0);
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
    // The pages of old Europe alone are of a part, the same one.
    expect(Object.values(SCENARIO_GEOMETRY).filter((g) => g.part)).toHaveLength(2);
    expect(SCENARIO_GEOMETRY['1805']).toEqual(SCENARIO_GEOMETRY['1848']);
  });

  it('neighbours differ in colour as 1938\'s do: ΔE over 15', () => {
    const { pairs, close } = old.colours();
    expect(pairs).toBeGreaterThan(80);
    expect(close).toEqual([]);
  });

  it('every nation has a flag of its own, its name and its adjective', async () => {
    expect(await old.unnamed(['1938', '1938h', '1848'])).toEqual([]);
  });

  it('a people under another\'s rule has its own land for core, and its ruler holds it; every state has land that is its own people\'s', () => {
    const { held, coreless } = old.peoples({ debrecen: [21.6, 47.5], warsaw: [21.0, 52.2], milan: [9.2, 45.5], vicenza: [11.5, 45.6], palermo: [13.4, 37.9], schleswig: [9.5, 54.5], algiers: [3.1, 36.6], galway: [-8.8, 53.3] });
    expect(held).toEqual({
      debrecen: 'HAB holds HUN',
      warsaw: 'RUE holds POL',
      milan: 'HAB holds LOM',
      vicenza: 'HAB holds VNE',
      palermo: 'NAP holds SIC',
      schleswig: 'DEN holds SHO',
      algiers: 'FRA holds EMR',
      galway: 'ENG holds IRE',
    });
    expect(coreless).toEqual([]);
  });

  it('its economy is of its own units, each province held in one of them; the five powers lead, none by a quarter of the world', () => {
    const { unitless, twice, order, first, poor } = old.economy();
    expect({ unitless, twice, poor }).toEqual({ unitless: [], twice: [], poor: [] });
    expect(order.slice(0, 5)).toEqual(['ENG', 'FRA', 'RUE', 'HAB', 'PRE']);
    expect(first).toBeLessThan(0.25);
  });

  it('all the output and all the people of each unit are in its cells at every size (R530: at L Russia had 38 of its 68 million, Sweden 0.7 of 3.6)', () => {
    expect(old.short(['S', 'M', 'L', 'XL'])).toEqual([]);
  });

  it('is on the title, and the nations its card suggests are states of its day, each with a word of its own (R525)', () => {
    expect(SCENARIO_INFO['1848'].nationTags).toEqual(tags);
    expect(LISTED_SCENARIOS).toContain('1848');
    const texts = en as Record<string, string>;
    const alive = SCENARIO_INFO['1848'].livingTags;
    const { nations, first } = SUGGESTED['1848'];
    expect(new Set(nations.map((s) => s.tag)).size).toBe(6);
    for (const { tag } of nations) {
      expect(alive, tag).toContain(tag);
      expect(texts[`start.why.1848.${tag}`], tag).toBeTruthy();
    }
    expect(nations.map((s) => s.tag)).toContain(first);
  });
});
