// Critic run 94 (new): who holds the land cells of boxes of the replay at a date, and whose they are in the books (owner).
// Usage: [SEED=n] npx tsx critic/scripts/c94_holders.ts <startsDir> <YYYY-MM-DD> <name:lon0,lon1,lat0,lat1>...
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { project } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { isLand } from '../../src/shared/terrain';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
import type { World } from '../../src/sim/world';
const [dir, iso, ...boxes] = process.argv.slice(2);
const year = Number(iso!.slice(0, 4));
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (year !== 1938 && !process.env.SEED) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const t = (dayOfIso(iso!) - dayOfIso('1938-01-01')) * 24 + 12;
if (t > sim.tick) sim.step(t - sim.tick, quiet);
const w = sim.world, W = w.cells.w, H = w.cells.h;
const tag = (n: number): string => (n === 0 ? '-' : TAGS_1938H[n - 1] ?? `#${n}`);
for (const b of boxes) {
  const [name, r] = b.split(':'); const [a, c, d, e] = r!.split(',').map(Number);
  const p0 = project(a!, e!), p1 = project(c!, d!);
  const m = new Map<string, number>();
  for (let y = Math.floor(p0[1] * H); y <= Math.floor(p1[1] * H); y++) for (let x = Math.floor(p0[0] * W); x <= Math.floor(p1[0] * W); x++) {
    const k = y * W + (((x % W) + W) % W);
    if (!isLand(w.cells.terrain[k]!)) continue;
    const key = `${tag(w.cells.controller[k]!)} (books ${tag(w.cells.owner[k]!)})`;
    m.set(key, (m.get(key) ?? 0) + 1);
  }
  console.log(`${iso} ${name}: ${[...m].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
}
console.log('done:');
