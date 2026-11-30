// Critic run 94 (new): the long stays on a stranger's ground of c94_dry.ts: 1938 SEED at days: nation N's formations on foreign ground at
// peace: where, whose ground, marching, home flag, way length and step, men, supply. Usage: npx tsx critic/scripts/c94_away.ts <seed> <nation> <day,day,...>
import { SIZE_1938, TAGS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { Domain } from '../../src/sim/world';
import { unproject } from '../../src/sim/data/projection';
import { loadAssets1938 } from '../../tools/headless/assets';
const [seedS, nS, dS] = process.argv.slice(2);
const s = new Sim({ scenario: '1938', seed: +seedS, assets: loadAssets1938(SIZE_1938.w) });
const q = (w: typeof s.world): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const n = +nS, tags = TAGS_1938 as readonly string[];
for (const d of dS.split(',').map(Number)) {
  // 6 hours a step, as c94_dry.ts
  while (s.tick < d * 24) s.step(6, q);
  const w = s.world, c = w.formations.cols, W = w.cells.w, H = w.cells.h;
  const g = new Map<string, { k: number; men: number; sup: number; ids: number[] }>();
  let home = 0, total = 0;
  w.formations.forEach((f) => {
    if (c.nation[f] !== n || w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    total++;
    const x = ((c.x[f]! % W) + W) % W, h = w.cells.controller[Math.floor(c.y[f]!) * W + Math.floor(x)]!;
    if (h === n || h === 0 || w.wars.atWar(n, h) || w.wars.sameSide(n, h)) return;
    let r = h; while (w.nations.cols.overlord[r]) r = w.nations.cols.overlord[r]!;
    if (r === n) return;
    home++;
    const [lo, la] = unproject(x / W, c.y[f]! / H);
    const k = `${la.toFixed(1)}N ${lo.toFixed(1)}E on ${tags[h - 1]} mov ${c.moving[f]} home ${c.home[f]} step ${c.pathStep[f]}`;
    const e = g.get(k) ?? g.set(k, { k: 0, men: 0, sup: 0, ids: [] }).get(k)!;
    e.k++; e.men += c.strength[f]!; e.sup += c.supply[f]!; e.ids.push(f);
  });
  console.log(`day ${d}: ${tags[n - 1]} ${total} land formations, ${home} on a stranger's ground; wars ${w.wars.list.filter((x) => x.sides.flat().includes(n)).map((x) => x.sides.map((y) => y.map((m) => tags[m - 1]).join('+')).join(' v ')).join('; ')}`);
  for (const [k, e] of [...g].slice(0, 14)) console.log(`   ${e.k} (${(e.men / 1000).toFixed(1)}k, supply ${(e.sup / e.k).toFixed(2)}): ${k} ids ${e.ids.slice(0, 4)}`);
}
