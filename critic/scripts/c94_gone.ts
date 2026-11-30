// Critic run 94 (new): the land formations of a nation that leave the map of the replay, hour by hour from a date, with where each last
// stood, its men, supply and order, and what the nation's pool of men did in that hour (to the pool, or gone for good).
// Usage: [SEED=n] npx tsx critic/scripts/c94_gone.ts <startsDir> <YYYY-MM-DD> <days> <TAG>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
const [dir, iso, daysS, tagS] = process.argv.slice(2);
const year = Number(iso!.slice(0, 4));
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (year !== 1938 && !process.env.SEED) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const t0 = (dayOfIso(iso!) - dayOfIso('1938-01-01')) * 24;
if (t0 > sim.tick) sim.step(t0 - sim.tick, quiet);
const N = TAGS_1938H.indexOf(tagS!) + 1;
interface L { men: number; x: number; y: number; sup: number; mov: number; home: number; eng: number }
const read = (): Map<number, L> => { const m = new Map<number, L>(); const w = sim.world, c = w.formations.cols; w.formations.forEach((f) => { if (c.nation[f] !== N || w.rules?.templates[c.template[f]!]?.domain !== Domain.land) return; m.set(f, { men: c.strength[f]!, x: c.x[f]!, y: c.y[f]!, sup: c.supply[f]!, mov: c.moving[f]!, home: c.home[f]!, eng: c.engaged[f]! }); }); return m; };
let last = read();
const W = sim.world.cells.w, H = sim.world.cells.h;
for (let h = 0; h < Number(daysS) * 24; h++) {
  const p0 = sim.world.nations.cols.manpower[N]!;
  sim.step(1, quiet);
  const now = read(), dp = sim.world.nations.cols.manpower[N]! - p0;
  const gone = [...last].filter(([f]) => !now.has(f));
  if (gone.length > 0) {
    const men = gone.reduce((s, [, l]) => s + l.men, 0);
    const at = gone.slice(0, 5).map(([f, l]) => { const [lo, la] = unproject((((l.x % W) + W) % W) / W, l.y / H); return `${f} ${la.toFixed(1)}N ${lo.toFixed(1)}E ${(l.men / 1000).toFixed(1)}k sup ${l.sup.toFixed(2)}${l.mov ? ' marching' : ''}${l.home ? ' home' : ''}${l.eng ? ' engaged' : ''}`; });
    console.log(`${new Date(Date.UTC(1938, 0, 1) + sim.tick * 3600e3).toISOString().slice(0, 13)} ${tagS}: ${gone.length} gone, ${(men / 1000).toFixed(1)}k men; pool ${dp >= 0 ? '+' : ''}${(dp / 1000).toFixed(1)}k; ${at.join('; ')}`);
  }
  last = now;
}
console.log('done:');
