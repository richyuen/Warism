import { describe, expect, it } from 'vitest';
import straitsJson from '../../data/maps/earth/straits.json';
import { Terrain, TERRAIN_IDS } from '../../src/shared/terrain';
import { loadTerrain, type StraitDef } from '../../src/sim/data/terrain';
import { groundsOf } from '../../src/ui/grounds';
import en from '../../src/ui/i18n/en.json';
import { earthFile } from '../helpers/earth';

// ROADMAP R493 (ADR-1399): the Terrain mode's key said "Terrain types" and no more. It lists the grounds the map has.

const straits = straitsJson.straits as unknown as StraitDef[];
/** A colour of its own for each class. */
const colors = TERRAIN_IDS.map((_, i) => 0x101010 * (i + 1));
const LAND = TERRAIN_IDS.slice(Terrain.Plains);
const names = (cells: Uint8Array): string[] => groundsOf(cells, colors).map(([, key]) => key.replace('terrain.', ''));

describe("the Terrain key's grounds", () => {
  for (const [w, h] of [[2048, 1024], [1024, 512]] as const) {
    it(`${w}×${h}: every land class but Urban, in the table's order; Urban too once a cell is`, () => {
      const cells = loadTerrain(new Uint8Array(earthFile(`terrain-${w}x${h}.u8.wsz`)), w, h, straits).terrain;
      expect(names(cells)).toEqual(LAND.filter((n) => n !== 'urban'));
      const painted = cells.slice();
      painted[painted.length - 1] = Terrain.Urban;
      expect(names(painted)).toEqual(LAND);
    });
  }

  it("each in its class's colour, by a name of en.json", () => {
    const all = groundsOf(Uint8Array.from(TERRAIN_IDS, (_, i) => i), colors);
    expect(all.map(([color]) => color)).toEqual(colors.slice(Terrain.Plains));
    for (const [, key] of all) expect(Object.keys(en), key).toContain(key);
  });

  it('none for the sea and the straits, nor for a world with no land', () => {
    expect(names(Uint8Array.from([Terrain.Water, Terrain.Crossing]))).toEqual([]);
    expect(names(new Uint8Array(0))).toEqual([]);
  });
});
