import { describe, expect, it } from 'vitest';
import { LISTED_SCENARIOS, SCENARIO_INFO } from '../../src/shared/scenarios';
import { SUGGESTED } from '../../src/shared/suggested';
import { SCENARIO_1805 } from '../../src/sim/scenario1805';
import en from '../../src/ui/i18n/en.json';
import statesJson from '../fixtures/states1805.json';
import { OldEurope, type StateRow } from '../helpers/oldEurope';

// ROADMAP R534, ADR-1424: the map of 8 September 1805, the day Austria marched into Bavaria, against a table of the states of the time
// (tests/fixtures/states1805.json, each area with where it is from): how large each was and which towns stood in it.

const old = new OldEurope('1805', SCENARIO_1805, statesJson.states as unknown as StateRow[]);

describe('the map of 8 September 1805 (ROADMAP R534)', () => {
  it('its files name nothing the map has not', () => {
    expect(old.own).toBe(SCENARIO_INFO['1805'].defaultSize);
    expect(old.unknown()).toEqual([]);
  });

  it('each state has the land it had: within a tenth, a quarter under 5,000 km²; the table says where each figure is from', () => {
    const sized = old.states.filter((s) => s.km2 !== undefined);
    expect(sized.length).toBeGreaterThan(50);
    expect(sized.filter((s) => !s.from).map((s) => s.state)).toEqual([]);
    expect(old.landOff()).toEqual([]);
    // Every living state has a row, and only they.
    expect(old.states.map((s) => s.state).sort()).toEqual(old.living.map((n) => n.tag).sort());
  });

  it('its towns stand in their states', () => {
    expect(old.states.flatMap((s) => s.towns).length).toBeGreaterThan(600);
    expect(old.townsOff()).toEqual([]);
  });

  it.each(['S', 'M', 'L', 'XL'])('at size %s the world sets each town down on its own state\'s land, and its fortress with it', (size) => {
    const { looked, strays } = old.strays(size);
    expect(looked).toBeGreaterThan(550);
    expect(strays).toEqual([]);
  });

  it.each(['S', 'M', 'L', 'XL'])('at size %s every living state has its capital, a province of its own and all its provinces a cell', (size) => {
    const { drawn, ...off } = old.homeless(size, '05-');
    expect(drawn).toBeGreaterThan(50);
    expect(off).toEqual({ capitals: [], cellless: [], without: [] });
  });

  it('nobody holds land outside its window', () => {
    expect(old.outside()).toBe(0);
  });

  it('neighbours differ in colour: ΔE over 15', () => {
    const { pairs, close } = old.colours();
    expect(pairs).toBeGreaterThan(100);
    expect(close).toEqual([]);
  });

  it('every nation has a flag of its own, its name and its adjective', async () => {
    expect(await old.unnamed(['1938', '1938h', '1848', '1805'])).toEqual([]);
  });

  it('a people under another\'s rule has its own land for core, and its ruler holds it; every state has land that is its own people\'s', () => {
    const { held, coreless } = old.peoples({
      debrecen: [21.6, 47.5],
      warsaw: [21.0, 52.2],
      lublin: [22.57, 51.25],
      bialystok: [23.16, 53.13],
      venice: [12.2, 45.6],
      innsbruck: [11.39, 47.27],
      palermo: [13.4, 37.9],
      athens: [23.7, 38.0],
      helsingfors: [25.0, 60.3],
      christiania: [10.75, 60.0],
      galway: [-8.8, 53.3],
    });
    expect(held).toEqual({
      debrecen: 'HAB holds HUN',
      warsaw: 'PRE holds POL',
      lublin: 'HAB holds POL',
      bialystok: 'PRE holds POL',
      venice: 'HAB holds VNE',
      innsbruck: 'HAB holds TYR',
      palermo: 'NAP holds SIC',
      athens: 'OTT holds HEL',
      // Finland was of the realm.
      helsingfors: 'SVE holds SVE',
      christiania: 'DEN holds NRW',
      galway: 'ENG holds IRE',
    });
    expect(coreless).toEqual([]);
  });

  it('its economy is of its own units, each province held in one of them; the five powers lead, none by a quarter of the world', () => {
    const { unitless, twice, order, first, poor } = old.economy();
    expect({ unitless, twice, poor }).toEqual({ unitless: [], twice: [], poor: [] });
    expect(order.slice(0, 5).sort()).toEqual(['ENG', 'FRA', 'HAB', 'PRE', 'RUE']);
    // France with Belgium, the Rhineland and Piedmont had twice Britain's people.
    expect(order.slice(0, 2)).toEqual(['FRA', 'ENG']);
    expect(first).toBeLessThan(0.25);
  });

  it('all the output and all the people of each unit are in its cells at every size', () => {
    expect(old.short(['S', 'M', 'L', 'XL'])).toEqual([]);
  });

  it('is on the title, and the nations its card suggests are states of its day, each with a word of its own (R537)', () => {
    expect(LISTED_SCENARIOS).toContain('1805');
    const texts = en as Record<string, string>;
    const { nations, first } = SUGGESTED['1805'];
    expect(new Set(nations.map((s) => s.tag)).size).toBe(6);
    for (const { tag } of nations) {
      expect(SCENARIO_INFO['1805'].livingTags, tag).toContain(tag);
      expect(texts[`start.why.1805.${tag}`], tag).toBeTruthy();
    }
    expect(nations.map((s) => s.tag)).toContain(first);
  });
});
