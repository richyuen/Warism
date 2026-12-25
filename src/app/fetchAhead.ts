import { geometryOf } from '../shared/scenarios';
import simWorker from '../worker/entry.ts?worker&url';

/** What the worker asks for to open a game of the Earth, in the order it is missed most (`SimServer.initWithAssets`; the heights last). */
const KINDS = ['landmask', 'provinces', 'admin1-meta', 'terrain', 'elevation'];

/**
 * The files a game of the Earth opens with, fetched while the title screen stands (ROADMAP R510, ADR-1406): the game's
 * page then has them from the browser's cache. One after another and behind whatever else the page loads; none for who
 * asked the browser to save data. One that fails is the game's own to ask for again.
 */
export async function fetchAhead(): Promise<void> {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const get = async (url: string | URL, cache: RequestCache = 'default'): Promise<Response> => fetch(url, { priority: 'low', cache });
  try {
    const base = new URL('data/earth/', document.baseURI);
    await (await get(simWorker)).arrayBuffer();
    const { assets } = (await (await get(new URL('manifest.json', base), 'no-cache')).json()) as { assets: { path: string; kind: string; width: number }[] };
    const { w } = geometryOf('1938');
    for (const kind of KINDS) {
      const a = assets.find((x) => x.kind === kind && (x.width === w || !assets.some((y) => y.kind === kind && y.width === w)));
      if (a) await (await get(new URL(a.path, base))).arrayBuffer();
    }
  } catch {
    // No network, or a page left on the way.
  }
}
