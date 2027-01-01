/**
 * The outlines of three coasts for the browser test of the drawn one (`tests/e2e/coastOutline1938.spec.ts`, ROADMAP R515): the lines of Natural Earth 1:10m
 * that the land mask is made from (`run.ts`: the land, and the lakes cut out of it), as whole numbers of 1/64 of a mask pixel. By hand, after `npm run data`:
 *   npx tsx tools/data/outlines.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { project } from '../../src/sim/data/projection';

const ROOT = path.resolve(import.meta.dirname, '../..');
const [W, H, UNIT] = [16384, 8192, 64];
/** Each country's whole coast, in boxes: west, south, east, north. */
const COASTS: Record<string, readonly (readonly [number, number, number, number])[]> = {
  netherlands: [[3.3, 51.3, 7.1, 53.6]],
  norway: [[4.5, 58, 12, 65], [10.5, 65, 17, 69], [14, 69, 31.2, 71.3]],
  greece: [[19.6, 34.8, 28.3, 41]],
};

type Ring = [number, number][];
interface Feature {
  properties: Record<string, unknown>;
  geometry: { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] };
}
const features = (name: string): Feature[] => (JSON.parse(readFileSync(path.join(ROOT, '.cache/data', `${name}.geojson`), 'utf8')) as { features: Feature[] }).features;
const ringsOf = (l: readonly Feature[]): Ring[] => l.flatMap(({ geometry: g }) => (g.type === 'Polygon' ? g.coordinates : g.coordinates.flat()));
const rings = [...ringsOf(features('ne_10m_land')), ...ringsOf(features('ne_10m_lakes').filter((f) => f.properties['featurecla'] !== 'Reservoir' && (f.properties['scalerank'] as number) <= 7))];

const out: Record<string, { box: number[]; lines: number[][] }[]> = {};
for (const [name, boxes] of Object.entries(COASTS)) out[name] = boxes.map(([w, s, e, n]) => {
  const lines: number[][] = [];
  const inside = ([x, y]: [number, number]): boolean => x >= w && x <= e && y >= s && y <= n;
  for (const r of rings) {
    // The runs of the ring within the box: where each begins, then its steps.
    let last: [number, number] | null = null;
    let line: number[] = [];
    for (const q of r) {
      if (!inside(q)) {
        last = null;
        continue;
      }
      const [u, v] = project(q[0], q[1]);
      const p: [number, number] = [Math.round(u * W * UNIT), Math.round(v * H * UNIT)];
      if (last) line.push(p[0] - last[0], p[1] - last[1]);
      else lines.push((line = [...p]));
      last = p;
    }
  }
  const at = (lon: number, lat: number): number[] => {
    const [u, v] = project(lon, lat);
    return [Math.round(u * W * UNIT), Math.round(v * H * UNIT)];
  };
  const part = { box: [...at(w, n), ...at(e, s)], lines: lines.filter((l) => l.length > 2) };
  console.log(name, part.lines.length, 'lines', part.lines.reduce((k, l) => k + l.length / 2, 0), 'points');
  return part;
});
writeFileSync(path.join(ROOT, 'tests/fixtures/coastOutlines.json'), `${JSON.stringify({ comment: 'Three coasts of Natural Earth 1:10m (public domain), by tools/data/outlines.ts: 1/64 of a pixel of the land mask', unit: UNIT, ...out })}\n`);
