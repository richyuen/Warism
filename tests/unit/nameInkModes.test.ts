import { describe, expect, it } from 'vitest';
import { landInk, luminance, PRINT_INK, PRINT_WHITE } from '../../src/render/labels/nationLabels';
import {
  FADED_LAND,
  INCOME_HIGH,
  INCOME_LOW,
  landColor,
  MAP_MODES,
  mix,
  modeColor,
  NEUTRAL_COLOR,
  NON_ALIGNED_COLOR,
  ownColours,
  PAPER_LAND,
  PEACE_COLOR,
  SEA_LAND_FADE,
  FALLOUT_FADE,
  type NationColors,
  type Relation,
} from '../../src/shared/mapModes';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R473 (the war-room table polished): a name is lettered for the land it lies on as the map's mode prints it. Its ink
// was its nation's own colour's in every mode: white on the paper of the air's mode, on the faded land of the sea's.

const OWN = NATIONS_1938.map((n) => ({ tag: n.tag, own: parseInt(n.color.slice(1), 16) }));
const RELATIONS: readonly Relation[] = ['self', 'ally', 'enemy', 'subject', 'neutral'];

/** The contrast of `fill` (an rgba) over `land`, as it is drawn: by its opacity. */
function contrast(fill: string, land: number): number {
  const m = /rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(fill)!;
  const a = Number(m[4]);
  const over = [1, 2, 3].map((i, k) => Math.round(Number(m[i]) * a + ((land >> (16 - 8 * k)) & 255) * (1 - a)));
  const [x, y] = [luminance(land), luminance((over[0]! << 16) | (over[1]! << 8) | over[2]!)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Every colour a nation's land may have in a mode, with its name's tag. */
function* lands(): Generator<{ mode: (typeof MAP_MODES)[number]; tag: string; own: number; land: number }> {
  for (const mode of MAP_MODES) {
    for (const { tag, own } of OWN) {
      const base: NationColors = { own, allianceLeader: null, overlord: null, hasPuppets: false };
      const kinds: NationColors[] = [base];
      if (mode === 'alliances') kinds.push(...OWN.map((o) => ({ ...base, allianceLeader: o.own })));
      if (mode === 'puppets') kinds.push({ ...base, hasPuppets: true }, ...OWN.map((o) => ({ ...base, overlord: o.own })));
      if (mode === 'wars') kinds.push({ ...base, atWar: true });
      if (mode === 'diplomacy') kinds.push(...RELATIONS.map((relation) => ({ ...base, relation })));
      if (mode === 'income') for (let i = 0; i <= 20; i++) kinds.push({ ...base, incomeT: i / 20 });
      for (const k of kinds) yield { mode, tag, own, land: landColor(mode, modeColor(mode, k)) };
    }
  }
}

describe('a name in the ink of the land it is on (R473)', () => {
  it('land of no side is the map’s paper, and the land the shader fades is told faded', () => {
    expect([NON_ALIGNED_COLOR, PEACE_COLOR, NEUTRAL_COLOR, FADED_LAND]).toEqual([PAPER_LAND, PAPER_LAND, PAPER_LAND, PAPER_LAND]);
    const red = 0x8c1c1c;
    expect(landColor('political', red)).toBe(red);
    expect(landColor('wars', red)).toBe(red);
    expect(landColor('airControl', red)).toBe(FADED_LAND);
    expect(landColor('seaControl', red)).toBe(mix(red, FADED_LAND, SEA_LAND_FADE));
    expect(landColor('fallout', red)).toBe(mix(red, FADED_LAND, FALLOUT_FADE));
  });

  it('its nation’s own ink on the political map, and in Diplomacy with none selected, alone', () => {
    // There every land is its own colour: `nameInk`, white capitals by the user's choice (ADR-1073).
    expect(MAP_MODES.filter((m) => ownColours(m, false))).toEqual(['political', 'diplomacy']);
    expect(MAP_MODES.filter((m) => ownColours(m, true))).toEqual(['political']);
  });

  it('in every other mode, on whatever colour the land has there, a name is 3:1 or more', () => {
    let least = { c: Infinity, what: '' };
    let n = 0;
    for (const { mode, tag, land } of lands()) {
      if (ownColours(mode, true)) continue;
      const c = contrast(landInk(land).fill, land);
      n++;
      if (c < least.c) least = { c, what: `${tag} in ${mode} on #${land.toString(16).padStart(6, '0')}` };
    }
    process.stderr.write(`names in the modes with other colours: ${n}, the least contrast ${least.c.toFixed(2)} (${least.what})\n`);
    expect(n).toBeGreaterThan(1000);
    expect(least.c, least.what).toBeGreaterThanOrEqual(3);
  });

  it('dark on the paper and on every faded land, white on the reds of war', () => {
    expect(landInk(PAPER_LAND)).toBe(PRINT_INK);
    for (const { own } of OWN) expect(landInk(landColor('seaControl', own))).toBe(PRINT_INK);
    expect(landInk(INCOME_LOW)).toBe(PRINT_INK);
    expect(landInk(INCOME_HIGH)).toBe(PRINT_WHITE);
  });

  it('two inks for every land of every mode, so that a land’s colour moving (Income’s) draws no letter anew', () => {
    const inks = new Set([...lands()].filter((l) => !ownColours(l.mode, true)).map((l) => landInk(l.land)));
    expect([...inks].every((i) => i === PRINT_INK || i === PRINT_WHITE)).toBe(true);
    expect(inks.size).toBe(2);
  });
});
