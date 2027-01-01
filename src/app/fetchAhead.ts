import type { ScenarioId } from '../shared/protocol';
import { geometryOf } from '../shared/scenarios';
import simWorker from '../worker/entry.ts?worker&url';

/** What the worker asks for to open a game on a map with files, in the order it is missed most (`SimServer.initWithAssets`; the heights and the coast's finer bits last). */
const KINDS = ['landmask', 'provinces', 'admin1-meta', 'terrain', 'elevation', 'shore'];

/** The maps asked for already, each at its size, and the last of their files on its way. */
const asked = new Set<string>();
let last: Promise<void> = Promise.resolve();

/**
 * The files a game of `scenario` opens with (at `size` of its map; its own when not given), fetched while the title screen stands (ROADMAP R510,
 * ADR-1406; each map's of its own, R532): the game's page then has them from the browser's cache. One after another and behind whatever else the page
 * loads; none for who asked the browser to save data. One that fails is the game's own to ask for again.
 */
export function fetchAhead(scenario: ScenarioId, size?: string): Promise<void> {
  const { map, w } = geometryOf(scenario, size);
  const key = `${map}-${w}`;
  if (asked.has(key) || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return last;
  asked.add(key);
  return (last = last.then(() => fetchMap(map, w)));
}

async function fetchMap(map: string, w: number): Promise<void> {
  const get = async (url: string | URL, cache: RequestCache = 'default'): Promise<Response> => fetch(url, { priority: 'low', cache });
  try {
    const base = new URL(`data/${map}/`, document.baseURI);
    await (await get(simWorker)).arrayBuffer();
    const { assets } = (await (await get(new URL('manifest.json', base), 'no-cache')).json()) as { assets: { path: string; kind: string; width: number }[] };
    for (const kind of KINDS) {
      const a = assets.find((x) => x.kind === kind && (x.width === w || !assets.some((y) => y.kind === kind && y.width === w)));
      if (a) await (await get(new URL(a.path, base))).arrayBuffer();
    }
  } catch {
    // No network, or a page left on the way.
  }
}
