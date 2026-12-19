/**
 * The worker's ticking at a fixed speed is cut by the clock (ROADMAP R417, ADR-1344). Beside seven other workers a
 * tick of the 1938 world took 15 ms; the ticks owed after a slow second were stepped in one go, 26 to 47 of them in
 * 400 to 750 ms, and the page had a snapshot every 0.3 to 2.3 s (`godMove1938`: a set-down first seen 2 to 8 cells
 * from where it stood). A pump ticks for FIXED_SLICE_MS at the most and then sends; what it could not step is owed
 * still and stepped in the turns after.
 */
import { describe, expect, it } from 'vitest';
import type { FromWorker } from '../../src/shared/protocol';
import { FIXED_SLICE_MS, SimServer } from '../../src/worker/server';

function start(speed: number): { server: SimServer; snapshots: () => number; ack: () => void } {
  const msgs: FromWorker[] = [];
  const server = new SimServer((m) => msgs.push(m));
  server.handle({ type: 'init', reqId: 1, init: { scenario: 'toy', seed: 1 } }, 0);
  server.handle({ type: 'speed', speed }, 0);
  server.handle({ type: 'pause', paused: false }, 0);
  const snaps = (): Extract<FromWorker, { type: 'snapshot' }>[] => msgs.filter((m): m is Extract<FromWorker, { type: 'snapshot' }> => m.type === 'snapshot');
  let acked = 0;
  const ack = (): void => {
    // An ack may bring the snapshot that waited on it: until none is in flight.
    while (acked < snaps().length) server.handle({ type: 'ack', seq: snaps()[acked++]!.snap.seq, buffers: [] }, 0);
  };
  ack();
  return { server, snapshots: () => snaps().length, ack };
}

describe('the worker\'s ticking at a fixed speed, by the clock (ADR-1344)', () => {
  it('a machine that keeps the speed steps all it owes in the one pump', () => {
    const { server } = start(256);
    server.pump(0, () => 0);
    const from = server.sim!.tick;
    server.pump(1000, () => 0);
    expect(server.sim!.tick - from).toBe(256);
  });

  it('a slow machine steps for the slice, sends, and steps the rest in the turns after', () => {
    const { server, snapshots, ack } = start(256);
    server.pump(0, () => 0);
    ack();
    const from = server.sim!.tick;
    const sent = snapshots();
    // A clock on which every tick takes 10 ms: 256 owed are 2.56 s in one go.
    let clock = 0;
    const slow = (): number => (clock += 10);
    server.pump(1000, slow);
    const first = server.sim!.tick - from;
    expect(first, 'ticks of one slice').toBeGreaterThanOrEqual(1);
    expect(first, 'ticks of one slice').toBeLessThanOrEqual(Math.ceil(FIXED_SLICE_MS / 10) + 1);
    expect(snapshots(), 'a snapshot after the slice').toBe(sent + 1);
    // No time passes: what is still owed is stepped in the turns after, a slice and a snapshot each, none let go.
    ack();
    let pumps = 1;
    for (; server.sim!.tick - from < 256 && pumps < 1000; pumps++) {
      const before = snapshots();
      server.pump(1000, slow);
      expect(snapshots(), 'a snapshot a turn').toBe(before + 1);
      ack();
    }
    expect(server.sim!.tick - from, 'all it owed, and no more').toBe(256);
    server.pump(1000, slow);
    expect(server.sim!.tick - from, 'all it owed, and no more').toBe(256);
    expect(pumps, 'in slices').toBeGreaterThanOrEqual(Math.floor(256 / (Math.ceil(FIXED_SLICE_MS / 10) + 1)));
  });
});
