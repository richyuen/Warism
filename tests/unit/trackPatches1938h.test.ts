import { expect, it } from 'vitest';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { project } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import type { World } from '../../src/sim/world';
import { assets1938 } from '../helpers/earth';

// ROADMAP R262 (critic run 93, R93-N2). The Reich's end tiles Europe by rings; what they left of it, two or three cells by a
// border or a coast, was annexed with the rest and stayed the Soviet Union's to 1991 (Dalmatia, Pescara, Belgium), where its
// divisions then marched home to. An `annex` with `patches` gives such a patch to the nation about it.

const { w: W, h: H } = SIZE_1938;
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
const cellAt = (lon: number, lat: number): number => {
  const [u, v] = project(lon, lat);
  return Math.floor(v * H) * W + Math.floor(u * W);
};
type Ring = [number, number][];
const box = (lon: number, lat: number, d: number): Ring => [[lon - d, lat - d], [lon + d, lat - d], [lon + d, lat + d], [lon - d, lat + d]];
/** A patch of Albania's in France, one beside Germany's border, one of some hundred cells in Poland; then Germany annexes Albania. */
const run = (patches: number | undefined): World => {
  const tl: TimelineFile = {
    events: [
      { date: '1938-01-02', kind: 'transfer', to: 'ALB', from: ['FRA'], ring: box(2.5, 46.5, 0.3) },
      { date: '1938-01-02', kind: 'transfer', to: 'ALB', from: ['FRA'], ring: box(7.6, 48.4, 0.45) },
      { date: '1938-01-02', kind: 'transfer', to: 'ALB', from: ['POL'], ring: box(20.5, 51.5, 1.5) },
      { date: '1938-01-03', kind: 'annex', annexer: 'GER', target: 'ALB', ...(patches === undefined ? {} : { patches }) },
    ],
  };
  const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(W) }, tl);
  sim.step(25, quiet);
  const { owner } = sim.world.cells;
  for (const c of [cellAt(2.5, 46.5), cellAt(7.6, 48.4), cellAt(20.5, 51.5), cellAt(20.0, 41.0)]) expect(owner[c]).toBe(id('ALB'));
  sim.step(25, quiet);
  expect(sim.world.nations.cols.living[id('ALB')]).toBe(0);
  return sim.world;
};

it("an annexation's stray patches go to the nation about them; those by the annexer's land, and the large, to the annexer", () => {
  const w = run(40);
  const at = (lon: number, lat: number): string => `${TAGS_1938H[w.cells.owner[cellAt(lon, lat)]! - 1]}, held by ${TAGS_1938H[w.cells.controller[cellAt(lon, lat)]! - 1]}`;
  expect(at(2.5, 46.5)).toBe('FRA, held by FRA');
  expect(at(7.6, 48.4)).toBe('GER, held by GER');
  expect(at(20.5, 51.5)).toBe('GER, held by GER');
  expect(w.nations.cols.living[id('FRA')]).toBe(1);
});

it('with no `patches` all of it is the annexer\'s, as before', () => {
  const w = run(undefined);
  expect(w.cells.owner[cellAt(2.5, 46.5)]).toBe(id('GER'));
});
