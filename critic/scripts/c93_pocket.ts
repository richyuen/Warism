// Critic run 93 (new): how the Axis armies come to starve in the pocket east of Ladoga (held ground north of 59.95 N, 33 to 42 E, south of
// 62.5 N, no network). Own seed from a yearly start, hour by hour from day A to day B of the year: each land formation of the Axis that
// comes into the pocket on the march or goes out of it, with its order's giver (the planner's ask, read by OP_PROBE.ask), its men and
// supply at that hour; how many men it loses inside; how many die inside (gone) or come out. Totals by month and nation.
// Usage: npx tsx critic/scripts/c93_pocket.ts <startsDir> <year> <dayA> <dayB>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { OP_PROBE } from '../../src/sim/ai/operational';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
const [dir, yS, aS, bS] = process.argv.slice(2);
const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: loadAssets1938(SIZE_1938.w) });
sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${yS}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const W = sim.world.cells.w, H = sim.world.cells.h;
const GER = TAGS_1938H.indexOf('GER') + 1, SOV = TAGS_1938H.indexOf('SOV') + 1;
// The pocket's cells, asked each day: Germany's land with no network, joined, north of 59.95 N between 33 and 42 E.
const inBox = (cell: number): boolean => { const [lo, la] = unproject(((cell % W) + 0.5) / W, (Math.floor(cell / W) + 0.5) / H); return la > 59.9 && la < 62.6 && lo > 32.5 && lo < 42; };
const t0 = sim.tick;
sim.step(Number(aS) * 24, quiet);
let cells = 0, netted = 0;
interface R { in: number; inMen: number; out: number; outMen: number; lost: number; gone: number; goneMen: number; days: number; ordered: number; from: Map<string, number> }
const by = new Map<string, R>();
const get = (k: string): R => by.get(k) ?? by.set(k, { in: 0, inMen: 0, out: 0, outMen: 0, lost: 0, gone: 0, goneMen: 0, days: 0, ordered: 0, from: new Map() }).get(k)!;
let was = new Map<number, { n: number; men: number }>();
const asked = new Map<number, number>();
OP_PROBE.now = () => 0;
OP_PROBE.ask = (q: { id: number; to: number }) => void asked.set(q.id, q.to);
const month = (t: number): string => new Date(Date.UTC(1938, 0, 1) + t * 3600000).toISOString().slice(0, 7);
const orders = new Map<string, number>();
while (sim.tick < t0 + Number(bS) * 24) {
  asked.clear();
  sim.step(1, quiet);
  const w = sim.world, c = w.formations.cols, ctl = w.cells.controller;
  if (sim.tick % 24 === 12) { cells = 0; netted = 0; for (let k = 0; k < ctl.length; k++) if (ctl[k] === GER && inBox(k)) { cells++; if (w.cells.supply[k] !== 0) netted++; } }
  for (const [id, to] of asked) if (ctl[to] === GER && inBox(to) && w.cells.supply[to] === 0 && w.formations.has(id)) { const k = `${month(sim.tick)} ${TAGS_1938H[c.nation[id]! - 1]}`; orders.set(k, (orders.get(k) ?? 0) + 1); }
  const now = new Map<number, { n: number; men: number }>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const n = c.nation[f]!;
    if (n === SOV || !w.wars.atWar(n, SOV)) return;
    const cell = Math.floor(c.y[f]!) * W + (((Math.floor(c.x[f]!) % W) + W) % W);
    if (ctl[cell] !== GER || !inBox(cell) || w.cells.supply[cell] !== 0) return;
    const men = c.strength[f]!;
    now.set(f, { n, men });
    const r = get(`${month(sim.tick)} ${TAGS_1938H[n - 1]}`);
    r.days += 1 / 24;
    const p = was.get(f);
    if (!p || p.n !== n) { r.in++; r.inMen += men; } else if (p.men > men) r.lost += p.men - men;
  });
  for (const [f, p] of was) if (!now.has(f)) {
    const r = get(`${month(sim.tick)} ${TAGS_1938H[p.n - 1]}`);
    if (w.formations.has(f) && c.nation[f] === p.n) { r.out++; r.outMen += c.strength[f]!; } else { r.gone++; r.goneMen += p.men; }
  }
  was = now;
}
console.log(`the pocket on the last day: ${cells} German cells in the box, ${netted} of them on a network`);
for (const [k, r] of [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1))) console.log(`${k}: came in ${r.in} (${(r.inMen / 1000).toFixed(0)}k men), went out ${r.out} (${(r.outMen / 1000).toFixed(0)}k), gone inside ${r.gone} (${(r.goneMen / 1000).toFixed(1)}k), lost inside ${(r.lost / 1000).toFixed(0)}k men; ${r.days.toFixed(0)} formation-days; the planner's orders to its cells ${orders.get(k) ?? 0}`);
console.log('done:');
