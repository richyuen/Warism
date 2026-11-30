import { unproject } from '../../src/sim/data/projection';
import { TAGS_1938H } from '../../src/sim/scenario1938h';
import { neighbours4 } from '../../src/sim/nav/grid';
import { Domain, type World } from '../../src/sim/world';

/**
 * The Eastern Front of the historical replay (ROADMAP R257c, ADR-1189; the measure of critic run 92's `c92_frontPresence.ts`):
 * the cells of the Soviet Union's foes beside one of its own (from 36° N, 12° W to 62° E), the share of them with a land
 * formation ashore of either side within `NEAR_KM`, and the men of each side within `AT_KM` of one.
 */
export const NEAR_KM = 100;
export const AT_KM = 200;

export interface EastFront {
  cells: number;
  axis: number;
  soviet: number;
  axisMen: number;
  sovietMen: number;
}

export function eastFront(w: World): EastFront {
  const c = w.formations.cols;
  const { w: W, h: H, controller } = w.cells;
  const SOV = TAGS_1938H.indexOf('SOV') + 1;
  const front: [number, number][] = [];
  const nb: number[] = [];
  for (let k = 0; k < controller.length; k++) {
    const h = controller[k]!;
    if (h === 0 || h === SOV || !w.wars.atWar(h, SOV)) continue;
    if (!neighbours4(k, W, H, w.settings.loopingMap, nb).some((q) => controller[q] === SOV)) continue;
    const [lon, lat] = unproject(((k % W) + 0.5) / W, (Math.floor(k / W) + 0.5) / H);
    if (lat >= 36 && lon >= -12 && lon <= 62) front.push([lon, lat]);
  }
  const r = Math.PI / 180;
  const within = (lon: number, lat: number, [LON, LAT]: readonly [number, number], km: number): boolean => {
    if (Math.abs(lat - LAT) > km / 100) return false;
    const a = Math.sin(((lat - LAT) * r) / 2) ** 2 + Math.cos(LAT * r) * Math.cos(lat * r) * Math.sin(((lon - LON) * r) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(a)) <= km;
  };
  const near = [new Uint8Array(front.length), new Uint8Array(front.length)];
  const men = [0, 0];
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const n = c.nation[f]!;
    const soviet = n === SOV || w.wars.sameSide(n, SOV);
    if (!soviet && !w.wars.atWar(n, SOV)) return;
    const side = soviet ? 1 : 0;
    const [lon, lat] = unproject(c.x[f]! / W, c.y[f]! / H);
    let at = false;
    front.forEach((p, i) => {
      if (!within(lon, lat, p, AT_KM)) return;
      at = true;
      if (within(lon, lat, p, NEAR_KM)) near[side]![i] = 1;
    });
    if (at) men[side] = men[side]! + c.strength[f]!;
  });
  const share = (s: Uint8Array): number => (front.length > 0 ? s.reduce((a, b) => a + b, 0) / front.length : 0);
  return { cells: front.length, axis: share(near[0]!), soviet: share(near[1]!), axisMen: men[0]!, sovietMen: men[1]! };
}
