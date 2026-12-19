/**
 * A tick that stops the running game sends its statistics before the labels (ROADMAP R427). The played nation's end
 * pauses the game on its tick and its screen comes with the statistics; an annexation's labels were derived first, 1 to
 * 2.7 s on a loaded machine, and the screen stood that long after the pause (`nationEnded1938`: 1,000 ms allowed).
 */
import { expect, it } from 'vitest';
import type { FromWorker } from '../../src/shared/protocol';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { SimServer } from '../../src/worker/server';
import { assets1938 } from '../helpers/earth';

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

it("the played nation's end: its statistics go before the labels of the annexation", () => {
  const msgs: FromWorker[] = [];
  const server = new SimServer((m) => msgs.push(m));
  server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 1938, assets: assets1938(SIZE_1938.w) } }, 0);
  const [HUN, GER] = [id('HUN'), id('GER')];
  server.handle({ type: 'cmds', cmds: [{ kind: 'setSetting', key: 'aiEnabled', value: false }, { kind: 'setPlayer', nation: HUN }] }, 0);
  server.handle({ type: 'speed', speed: 6 }, 0);
  server.handle({ type: 'pause', paused: false }, 0);
  server.pump(0, () => 0);
  server.pump(400, () => 0);
  expect(server.sim!.world.settings.player).toBe(HUN);
  // Long after the labels were last derived: they are due with the annexation.
  server.handle({ type: 'cmds', cmds: [{ kind: 'annexNation', annexer: GER, target: HUN }] }, 60_000);
  const from = msgs.length;
  server.pump(60_400, () => 0);
  const after = msgs.slice(from).map((m) => m.type);
  const stats = msgs.slice(from).find((m): m is Extract<FromWorker, { type: 'nationStats' }> => m.type === 'nationStats');
  expect(stats?.dead.some((d) => d.id === HUN), 'the statistics of its end').toBe(true);
  expect(after).toContain('labels');
  expect(after.indexOf('nationStats'), 'before the labels').toBeLessThan(after.indexOf('labels'));
});
