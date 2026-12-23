/**
 * A nation just taken stays taken (ROADMAP R486, ADR-1397). The page says who is played at once and the worker's statistics
 * follow. Those it had built before it heard came up to 0.8 s after on a loaded machine and said that no one was, and what had
 * been selected since was dropped (`contextLost1938`: red 6 to 9 of 24 at six browsers). Here the page's own client talks to
 * the worker's own server, and the post between them goes when the test says.
 */
import { signal } from '@preact/signals';
import { expect, it, vi } from 'vitest';
import type { Hud } from '../../src/app/hud';
import type { MapView } from '../../src/app/MapView';
import { PlayerControl } from '../../src/app/player';
import { SimClient } from '../../src/app/simClient';
import type { Command } from '../../src/shared/commands';
import type { FromWorker, ToWorker } from '../../src/shared/protocol';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { SimServer } from '../../src/worker/server';
import { assets1938 } from '../helpers/earth';

const GER = NATIONS_1938.findIndex((n) => n.tag === 'GER') + 1;
/** No nation of the world has this id. */
const NOBODY = NATIONS_1938.length + 50;

/** The page's player and client on one side, the worker's server on the other. */
function apart() {
  const toWorker: ToWorker[] = [];
  const toPage: FromWorker[] = [];
  const port: { postMessage: (m: ToWorker) => void; onmessage?: (e: { data: FromWorker }) => void } = { postMessage: (m) => void toWorker.push(m) };
  vi.stubGlobal('Worker', function () {
    return port;
  });
  const sim = new SimClient();
  vi.unstubAllGlobals();
  const view = { selectedFormations: new Set<number>(), selectionNation: 0, controller: {}, followSelection: () => {}, requestDraw: () => {} };
  const hud = { sim, stats: signal(null), command: (cmd: Command) => sim.command(cmd, true) };
  const player = new PlayerControl(hud as unknown as Hud, view as unknown as MapView);
  const server = new SimServer((m) => toPage.push(m));
  server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 1938, assets: assets1938(SIZE_1938.w) } }, 0);
  let now = 0;
  return {
    sim,
    server,
    player,
    selected: view.selectedFormations,
    /** An hour goes by in the worker, and its statistics are posted. */
    hour: () => server.handle({ type: 'step', reqId: 2, n: 1 }, (now += 2000)),
    /** The worker hears what the page has posted. */
    hears: () => {
      now += 2000;
      for (const m of toWorker.splice(0)) server.handle(m, now);
    },
    /** The page reads the statistics the worker has posted: who each says is played. */
    reads: (): number[] => {
      const said: number[] = [];
      for (const m of toPage.splice(0)) {
        if (m.type !== 'nationStats') continue;
        port.onmessage!({ data: m });
        said.push(m.player);
      }
      return said;
    },
  };
}

it('statistics from before a taking or a release do not undo it, and the sim has the last word', () => {
  const { sim, server, player, selected, hour, hears, reads } = apart();
  expect(reads()).toEqual([0]);

  // An hour's statistics are on their way when the page takes Germany and selects two formations.
  hour();
  player.take(GER);
  player.boxSelect([7, 9], false);
  expect(reads(), 'the statistics on their way').toEqual([0]);
  expect(player.nation.value, 'after them').toBe(GER);
  expect([...selected], 'after them').toEqual([7, 9]);
  expect(player.selectedCount.value).toBe(2);
  hears();
  expect(reads(), 'its own').toEqual([GER]);
  expect([...selected], 'after its own').toEqual([7, 9]);

  // The release the same, a click's several commands sent before it.
  sim.commands([{ kind: 'setSetting', key: 'aiEnabled', value: false }], true);
  hour();
  player.release();
  expect(reads(), 'before the release').toEqual([GER]);
  expect(player.nation.value, 'released').toBe(0);
  hears();
  expect(reads().at(-1)).toBe(0);

  // A taking the sim refuses stands until its answer, and is let go.
  hour();
  player.take(NOBODY);
  expect(reads(), 'before it was asked').toEqual([0]);
  expect(player.nation.value, 'not yet answered').toBe(NOBODY);
  hears();
  expect(reads().at(-1)).toBe(0);
  expect(player.nation.value, 'refused').toBe(0);

  // Who is played by the sim's own doing, no word of the page's before it (a load).
  server.handle({ type: 'cmd', cmd: { kind: 'setPlayer', nation: GER }, now: true }, 60_000);
  expect(reads()).toEqual([GER]);
  expect(player.nation.value, "the sim's own").toBe(GER);
});
