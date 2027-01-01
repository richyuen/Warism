import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FromWorker } from '../../src/shared/protocol';
import { Terrain } from '../../src/shared/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { SimServer } from '../../src/worker/server';
import { landMaskFile, mapFineShore } from '../../tools/headless/assets';
import { assets1938, EARTH_DIR } from '../helpers/earth';

// ROADMAP R510 (ADR-1406): a game continued as its page asks for it. The worker fetches the map's files from the site and
// makes a world with them, and the saved one is loaded into it before any of it is shown. That world is the map alone (R511).
describe('a game continued, from the site\'s files (R510)', () => {
  const asked = new Map<string, RequestInit | undefined>();
  beforeEach(() => {
    asked.clear();
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      const name = path.basename(new URL(url).pathname);
      asked.set(name, init);
      return Promise.resolve(new Response(readFileSync(path.join(EARTH_DIR, name))));
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('its own terrain is on the map; a save asked for before it is loaded is refused; the list of files is the site\'s of today', async () => {
    // A marsh painted in the editor, land as before.
    const played = new Sim({ scenario: '1938', seed: 99, assets: assets1938(SIZE_1938.w) });
    const { terrain } = played.world.cells;
    const at = terrain.findIndex((t, c) => c > terrain.length / 4 && t === Terrain.Plains);
    played.command({ kind: 'editPaint', layer: 'terrain', tool: 'brush', x: (at % SIZE_1938.w) + 0.5, y: Math.floor(at / SIZE_1938.w) + 0.5, x2: 0, y2: 0, r: 0, value: Terrain.Marsh, mask: null });
    played.applyNow();
    expect(terrain[at]).toBe(Terrain.Marsh);

    const sent: FromWorker[] = [];
    const server = new SimServer((m) => void sent.push(m));
    const of = <T extends FromWorker['type']>(type: T): Extract<FromWorker, { type: T }>[] => sent.filter((m): m is Extract<FromWorker, { type: T }> => m.type === type);
    server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 99 }, assetBase: 'https://site.test/data/earth/', loads: true }, 0);
    await vi.waitFor(() => expect(of('landMask')).toHaveLength(1), { timeout: 30_000 });
    expect(of('error')).toEqual([]);
    expect(of('mapLayers')[0]!.terrain.data[at]).toBe(Terrain.Plains);

    // The way to the main menu saves first (`toMenu`): kept, the new world would take the saved one's place.
    server.handle({ type: 'save', reqId: 2 }, 0);
    expect(of('error').map((m) => m.reqId)).toEqual([2]);
    expect(of('reply').map((m) => m.reqId)).toEqual([1]);

    server.handle({ type: 'load', reqId: 3, bytes: played.save() }, 0);
    server.pump(4, () => 4);
    expect(of('terrainLayer')).toHaveLength(1);
    expect(of('terrainLayer')[0]!.landChanged).toBe(false);
    expect(Buffer.compare(of('terrainLayer')[0]!.data, terrain)).toBe(0);
    // The map of a world held has no city on it: they come with the game's.
    expect(of('mapLayers')[0]!.cities).toEqual([]);
    expect(of('cityLayer').map((m) => m.cities.length)).toEqual([played.world.cities.count]);
    server.handle({ type: 'save', reqId: 4 }, 0);
    expect(of('reply').map((m) => m.reqId)).toEqual([1, 3, 4]);
    // One whose coast is another than the new world's: the page leaves the fine one.
    terrain[at] = Terrain.Water;
    server.handle({ type: 'load', reqId: 5, bytes: played.save() }, 8);
    server.pump(12, () => 12);
    expect(of('terrainLayer').map((m) => m.landChanged)).toEqual([false, true]);

    // A page of a new version with the list of the one before, kept by the browser, would find no file of a new kind in it.
    expect(asked.get('manifest.json')).toEqual({ cache: 'no-cache' });
    expect([...asked.keys()].filter((n) => /^(provinces|landmask|shore|terrain|admin1)-/.test(n)).sort()).toEqual(['admin1-meta.json.wsz', 'landmask-16384x8192.bits.wsz', 'provinces-2048x1024.u16.wsz', 'shore-16384x8192.u16.wsz', 'terrain-2048x1024.u8.wsz']);
  }, 60_000);

  it('with no game kept its new world has the map of any other, its cities after the rest of it', async () => {
    const [held, open] = await Promise.all([true, false].map(async (loads) => {
      const sent: FromWorker[] = [];
      const server = new SimServer((m) => void sent.push(m));
      server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 99 }, assetBase: 'https://site.test/data/earth/', loads }, 0);
      await vi.waitFor(() => expect(sent.filter((m) => m.type === 'landMask')).toHaveLength(1), { timeout: 30_000 });
      if (loads) server.handle({ type: 'begin' }, 0);
      server.pump(4, () => 4);
      const map = sent.find((m) => m.type === 'mapLayers')!;
      const after = sent.filter((m) => m.type === 'cityLayer');
      return { map: { ...map, cities: [] }, first: map.cities, after: after.map((m) => m.cities), hash: server.sim!.hash() };
    }));
    expect(open!.first.length).toBeGreaterThan(300);
    expect(held!.first).toEqual([]);
    expect(held!.after).toEqual([open!.first]);
    expect(open!.after).toEqual([]);
    expect(held!.hash).toBe(open!.hash);
    const layers = (m: typeof open): unknown => [Buffer.compare(m!.map.terrain.data, open!.map.terrain.data), Buffer.compare(m!.map.land.data, open!.map.land.data), Buffer.from(m!.map.province.buffer).equals(Buffer.from(open!.map.province.buffer)), m!.map.templates, m!.map.techs];
    expect(layers(held)).toEqual(layers(open));
  }, 60_000);

  it('the coast\'s finer bits come with the land mask; the map does not wait for them, and where they do not come the mask does all the same (R515)', async () => {
    const shoreFile = 'shore-16384x8192.u16.wsz';
    const world = async (shore: () => Promise<Response>): Promise<{ sent: FromWorker[]; server: SimServer }> => {
      vi.stubGlobal('fetch', (url: string) => {
        const name = path.basename(new URL(url).pathname);
        return name === shoreFile ? shore() : Promise.resolve(new Response(readFileSync(path.join(EARTH_DIR, name))));
      });
      const sent: FromWorker[] = [];
      const server = new SimServer((m) => void sent.push(m));
      server.handle({ type: 'init', reqId: 1, init: { scenario: '1938', seed: 99 }, assetBase: 'https://site.test/data/earth/' }, 0);
      await vi.waitFor(() => expect(sent.filter((m) => m.type === 'mapLayers')).toHaveLength(1), { timeout: 30_000 });
      return { sent, server };
    };
    const maskOf = async (sent: FromWorker[]): Promise<Extract<FromWorker, { type: 'landMask' }>> => {
      await vi.waitFor(() => expect(sent.filter((m) => m.type === 'landMask')).toHaveLength(1), { timeout: 30_000 });
      return sent.find((m) => m.type === 'landMask')!;
    };

    let come: (r: Response) => void = () => {};
    const { sent, server } = await world(() => new Promise((ok) => (come = ok)));
    await vi.waitFor(() => expect(sent.filter((m) => m.type === 'elevation')).toHaveLength(1), { timeout: 30_000 });
    expect(sent.filter((m) => m.type === 'landMask')).toEqual([]);
    come(new Response(readFileSync(path.join(EARTH_DIR, shoreFile))));
    const both = await maskOf(sent);
    // The mask is the world's, with the islets it gave it; the finer bits go by the one in the file.
    const own = server.sim!.world.landMask!;
    expect(Buffer.compare(both.mask.bits, own.bits)).toBe(0);
    expect(Buffer.compare(both.mask.bits, landMaskFile('earth').bits)).not.toBe(0);
    const want = mapFineShore('earth');
    expect([both.shore!.tw, both.shore!.th, both.shore!.which.length, both.shore!.rows.length]).toEqual([want.tw, want.th, want.which.length, want.rows.length]);
    expect([both.shore!.which.findIndex((v, i) => v !== want.which[i]), both.shore!.rows.findIndex((v, i) => v !== want.rows[i])]).toEqual([-1, -1]);

    const none = await world(() => Promise.resolve(new Response('', { status: 404 })));
    const alone = await maskOf(none.sent);
    expect(alone.shore).toBeUndefined();
    expect(Buffer.compare(alone.mask.bits, both.mask.bits)).toBe(0);
    expect(none.sent.filter((m) => m.type === 'error')).toEqual([]);
  }, 60_000);
});
