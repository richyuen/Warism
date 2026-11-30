// Critic run 94 (new): who comes to the Soviet slivers of Dalmatia and the Iron Gates: own seed (SEED: another, from 1938), from a yearly start,
// each day: land formations of SOV newly in either box, where they stood 1 day and 10 days before (degrees), on whose ground, home flag, marching,
// and the order's target. Usage: [SEED=n] npx tsx critic/scripts/c94_sliverTrace.ts <startsDir> <fromYear> <to YYYY-MM-DD>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
const [dir, yS, to] = process.argv.slice(2);
const base = dayOfIso('1938-01-01');
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (!process.env.SEED) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${yS}.sav`))));
const q = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const t0 = (dayOfIso(`${yS}-01-01`) - base) * 24; if (sim.tick < t0) sim.step(t0 - sim.tick, q);
const end = (dayOfIso(to) - base) * 24, sov = TAGS_1938H.indexOf('SOV') + 1;
const hist = new Map<number, string[]>(); let inB = new Set<number>();
const agg = new Map<string, number>();
while (sim.tick < end) {
  sim.step(24, q);
  const w = sim.world, c = w.formations.cols, W = w.cells.w, H = w.cells.h, now = new Set<number>();
  w.formations.forEach((f) => {
    if (c.nation[f] !== sov || w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const x = ((c.x[f]! % W) + W) % W, [lo, la] = unproject(x / W, c.y[f]! / H);
    const h = TAGS_1938H[w.cells.controller[Math.floor(c.y[f]!) * W + Math.floor(x)]! - 1] ?? '-';
    const t = c.targetCell[f]!, [tl, tb] = unproject(((t % W) + 0.5) / W, (Math.floor(t / W) + 0.5) / H);
    const s = `${la.toFixed(1)}N ${lo.toFixed(1)}E on ${h}${c.moving[f] ? ` -> ${tb.toFixed(1)}N ${tl.toFixed(1)}E home ${c.home[f]}` : ''}`;
    const l = hist.get(f) ?? []; l.push(s); if (l.length > 11) l.shift(); hist.set(f, l);
    if ((lo > 14 && lo < 19 && la > 42 && la < 45.3) || (lo > 20.8 && lo < 23 && la > 43.5 && la < 45.2)) { now.add(f); if (!inB.has(f)) { const k = `${new Date(Date.UTC(1938, 0, 1) + sim.tick * 3600e3).toISOString().slice(0, 10)} in at ${s}; a day before ${l[l.length - 2]}; 10 days before ${l[0]}`; agg.set(k, (agg.get(k) ?? 0) + 1); console.log(`${f} ${k}`); } }
  });
  inB = now;
}
console.log(`in the boxes at ${to}: ${inB.size}`);
console.log('done:');
