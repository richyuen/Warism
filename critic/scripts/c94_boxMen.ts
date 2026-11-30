// Critic run 94 (new): land formations and men ashore by nation in boxes at dates of the replay (who stands where).
// Usage: [SEED=n] npx tsx critic/scripts/c94_boxMen.ts <startsDir> <YYYY-MM-DD[Thh],...> (noon by default) <name:lon0,lon1,lat0,lat1>...
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
const [dir, datesS, ...boxes] = process.argv.slice(2);
const dates = datesS!.split(',');
const year = Number(dates[0]!.slice(0, 4));
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (year !== 1938 && !process.env.SEED) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
for (const iso of dates) {
  const [day, hh] = iso.split('T'); const t = (dayOfIso(day!) - dayOfIso('1938-01-01')) * 24 + (hh === undefined ? 12 : Number(hh));
  if (t > sim.tick) sim.step(t - sim.tick, quiet);
  const w = sim.world, c = w.formations.cols, W = w.cells.w, H = w.cells.h;
  const tag = (n: number): string => TAGS_1938H[n - 1] ?? `#${n}`;
  for (const b of boxes) {
    const [name, r] = b.split(':'); const [a, e, d, g] = r!.split(',').map(Number);
    const m = new Map<string, [number, number, number, number]>();
    w.formations.forEach((f) => {
      if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
      const [lo, la] = unproject((((c.x[f]! % W) + W) % W) / W, c.y[f]! / H);
      if (lo < a! || lo > e! || la < d! || la > g!) return;
      const k = tag(c.nation[f]!); const v = m.get(k) ?? m.set(k, [0, 0, 0, 0]).get(k)!;
      v[0]++; v[1] += c.strength[f]!; if (c.engaged[f] === 1) v[2]++; if (c.supply[f]! < 0.05) v[3]++;
    });
    console.log(`${iso} ${name}: ${[...m].sort((x, y) => y[1][1] - x[1][1]).slice(0, 7).map(([k, v]) => `${k} ${v[0]} (${(v[1] / 1000).toFixed(0)}k; engaged ${v[2]}, unfed ${v[3]})`).join(', ')}`);
  }
}
console.log('done:');
