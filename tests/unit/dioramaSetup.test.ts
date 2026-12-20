/**
 * The main menu's battle by itself (ADR-1282): everything the menu offers is something the diorama takes.
 */
import { describe, expect, it } from 'vitest';
import { hasFlag } from '../../src/app/diorama/assets';
import { fieldForces, parseForces, parseWings } from '../../src/app/diorama/forces';
import { wantsSea } from '../../src/app/diorama/seaHandover';
import { isMap } from '../../src/app/diorama/maps';
import { TEXT } from '../../src/app/diorama/strings';
import { SETUP_AIR, SETUP_DEFAULT, SETUP_FIELDS, SETUP_FORCES, SETUP_GROUNDS, SETUP_KINDS, SETUP_NATIONS, SETUP_WEATHERS, setupAddress } from '../../src/shared/battleSetup';
import en from '../../src/ui/i18n/en.json' with { type: 'json' };

describe('the main menu sets up a battle of the diorama\'s (ADR-1282)', () => {
  const text = en as Record<string, string>;
  it('offers nations with a flag and a name, the diorama\'s fields, kinds and weathers, each with its words', () => {
    for (const tag of SETUP_NATIONS) {
      expect(hasFlag(tag), tag).toBe(true);
      expect(text[`nation.${tag}`], tag).toBeTruthy();
    }
    expect([...SETUP_FIELDS].sort()).toEqual(Object.keys(TEXT.maps).sort());
    for (const f of SETUP_FIELDS) {
      expect(isMap(f)).toBe(true);
      expect(text[`title.battle.field.${f}`]).toBeTruthy();
    }
    expect([...SETUP_KINDS].sort()).toEqual(Object.keys(TEXT.kinds).sort());
    for (const k of SETUP_KINDS) expect(text[`title.battle.kind.${k}`]).toBeTruthy();
    expect(SETUP_WEATHERS.filter((w) => w !== '').sort()).toEqual(Object.keys(TEXT.weathers).sort());
    for (const w of SETUP_WEATHERS) expect(text[`title.battle.weather.${w || 'any'}`]).toBeTruthy();
  });

  it('its forces and aircraft are lines the diorama fields, within its balls', () => {
    for (const [key, line] of Object.entries(SETUP_FORCES)) {
      expect(text[`title.battle.forces.${key}`]).toBeTruthy();
      if (line === '') continue;
      const side = parseForces(line, 1);
      expect(side.length).toBeGreaterThan(0);
      const fielded = fieldForces([side, parseForces(line, 101)]);
      for (const s of [0, 1] as const) expect(fielded.balls[s].length).toBeGreaterThan(0);
    }
    for (const [key, lines] of Object.entries(SETUP_AIR)) {
      expect(text[`title.battle.air.${key}`]).toBeTruthy();
      for (const line of lines) if (line !== '') expect(parseWings(line, 1).length).toBeGreaterThan(0);
    }
  });

  it('the address is the diorama\'s page beside the game\'s, with what was picked', () => {
    expect(setupAddress(SETUP_DEFAULT)).toBe('diorama.html?west=FRA&east=GER&map=meadow&battle=meeting&forces=infantry_div*2%2Bpanzer_div%3Ainfantry_div*2%2Bpanzer_div'.replaceAll('*', '*'));
    const q = new URLSearchParams(setupAddress({ west: 'JAP', east: 'CHI', field: 'coast', kind: 'attack', weather: 'rain', forces: 'group', air: 'yours' }).split('?')[1]);
    expect(Object.fromEntries(q)).toEqual({ west: 'JAP', east: 'CHI', map: 'coast', battle: 'attack', weather: 'rain', air: 'close_support_group+fighter_group:' });
  });

  it('offers the open sea beside the land\'s fields, whose address is the sea\'s page with the two sides alone (R449)', () => {
    expect(SETUP_GROUNDS).toEqual([...SETUP_FIELDS, 'sea']);
    expect(text['title.battle.field.sea']).toBeTruthy();
    const address = setupAddress({ ...SETUP_DEFAULT, west: 'ENG', field: 'sea', weather: 'fog', air: 'both' });
    expect(address).toBe('diorama.html?sea=1&west=ENG&east=GER');
    expect(wantsSea('', address.split('?')[1]!)).toBe(true);
  });
});
