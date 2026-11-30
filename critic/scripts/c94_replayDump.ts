// Critic run 94 (new): the replay (1938h, its own seed) as a player would find it: from the yearly start of HEAD, on the
// first of each month of a year: each major's land formations and men, how many fight, march, starve (supply < 0.1) or
// stand on foreign ground; the largest piles (one cell); battles; wars with no formation engaged.
// Usage: npx tsx critic/scripts/c94_replayDump.ts <year> [months=1,4,7,10] [years=1]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';

const year = Number(process.argv[2]);
const months = (process.argv[3] ?? '1,4,7,10').split(',').map(Number);
const years = Number(process.argv[4] ?? 1);
const assets = loadAssets1938(SIZE_1938.w);
const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets });
if (year !== 1938) sim.load(new Uint8Array(gunzipSync(readFileSync(`critic/c94_starts/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const tag = (n: number): string => TAGS_1938H[n - 1] ?? `#${n}`;
const base = dayOfIso('1938-01-01');
const lonLat = (x: number, y: number): string => { const [lo, la] = unproject(x / sim.world.cells.w, y / sim.world.cells.h); return `${la.toFixed(1)}N ${lo.toFixed(1)}E`; };
for (let y = year; y < year + years; y++) {
  for (const m of months) {
    const date = `${y}-${String(m).padStart(2, '0')}-01`;
    const tick = (dayOfIso(date) - base) * 24 + 12;
    if (tick < sim.tick) continue;
    sim.step(tick - sim.tick, quiet);
    const w = sim.world, c = w.formations.cols, W = w.cells.w;
    const per = new Map<number, { f: number; men: number; eng: number; mov: number; dry: number; foreign: number; sea: number }>();
    const piles = new Map<string, { n: number; men: number; eng: number; cell: number; nation: number }>();
    w.formations.forEach((f) => {
      if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land) return;
      const n = c.nation[f]!;
      let p = per.get(n);
      if (!p) per.set(n, (p = { f: 0, men: 0, eng: 0, mov: 0, dry: 0, foreign: 0, sea: 0 }));
      p.f++; p.men += c.strength[f]!;
      if (w.offLand(f)) { p.sea++; return; }
      if (c.engaged[f]) p.eng++;
      if (c.moving[f]) p.mov++;
      if (c.supply[f]! < 0.1) p.dry++;
      const cell = Math.floor(c.y[f]!) * W + (((Math.floor(c.x[f]!) % W) + W) % W);
      const holder = w.cells.controller[cell]!;
      if (holder !== n && holder !== 0 && !w.wars.atWar(n, holder) && !w.wars.sameSide(n, holder)) p.foreign++;
      const k = `${n}:${cell}`;
      let q = piles.get(k);
      if (!q) piles.set(k, (q = { n: 0, men: 0, eng: 0, cell, nation: n }));
      q.n++; q.men += c.strength[f]!; if (c.engaged[f]) q.eng++;
    });
    const wars = w.wars.list.filter((x) => x.sides[0].length && x.sides[1].length).map((x) => `${x.sides[0].slice(0, 2).map(tag).join('+')}/${x.sides[1].slice(0, 2).map(tag).join('+')}`);
    console.log(`== ${date} noon, wars ${wars.length}, majors ${w.battles.majors.length}: ${wars.join(' ')}`);
    for (const [n, p] of [...per].sort((a, b) => b[1].men - a[1].men).slice(0, 12)) console.log(`   ${tag(n)}: ${p.f} formations ${Math.round(p.men / 1000)}k men, engaged ${p.eng}, moving ${p.mov}, aboard ${p.sea}, supply<0.1 ${p.dry}, on a third nation's ground ${p.foreign}`);
    for (const q of [...piles.values()].filter((z) => z.n >= 6 || z.men >= 120000).sort((a, b) => b.men - a.men).slice(0, 14)) console.log(`     pile ${tag(q.nation)} ${q.n} formations ${Math.round(q.men / 1000)}k at ${lonLat((q.cell % W) + 0.5, Math.floor(q.cell / W) + 0.5)} held by ${tag(w.cells.controller[q.cell]!)}, engaged ${q.eng}`);
  }
}
console.log('done:');
