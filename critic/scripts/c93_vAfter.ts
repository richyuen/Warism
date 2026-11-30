// Critic run 93 (new): R251 off the builder's tool: the land formations of each Allied nation in Europe on 8 May 1945 (hour H),
// their men then and the same formations' men on 15 June, 1 August and 1 December 1945; how many are gone; where they stand
// (nation that holds the ground); how many are on foreign ground or unfed (supply under 0.1) at each date.
// Usage: npx tsx critic/scripts/c93_vAfter.ts <startsDir>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { foreignTo } from '../../src/sim/systems/movement';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
const dir = process.argv[2]!;
const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: loadAssets1938(SIZE_1938.w) });
sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/1945.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const base = dayOfIso('1938-01-01');
const to = (iso: string, h = 0): void => { const t = (dayOfIso(iso) - base) * 24 + h; if (t > sim.tick) sim.step(t - sim.tick, quiet); };
const tag = (n: number): string => TAGS_1938H[n - 1] ?? `#${n}`;
to('1945-05-08', 0);
const was = new Map<number, { n: number; men: number }>();
const read = (): { by: Map<number, { k: number; men: number }> } => {
  const w = sim.world, c = w.formations.cols, by = new Map<number, { k: number; men: number }>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const [lo, la] = unproject(c.x[f]! / w.cells.w, c.y[f]! / w.cells.h);
    if (lo < -12 || lo > 42 || la < 35 || la > 72) return;
    const x = by.get(c.nation[f]!) ?? by.set(c.nation[f]!, { k: 0, men: 0 }).get(c.nation[f]!)!;
    x.k++; x.men += c.strength[f]!;
    was.set(f, { n: c.nation[f]!, men: c.strength[f]! });
  });
  return { by };
};
const first = read();
for (const [d, h] of [['1945-05-08', 12], ['1945-05-20', 0], ['1945-06-15', 0], ['1945-08-01', 0], ['1945-12-01', 0]] as [string, number][]) {
  to(d, h);
  const w = sim.world, c = w.formations.cols;
  const now = new Map<number, { k: number; men: number; foreign: number; hungry: number; walking: number; lands: Map<string, number> }>();
  for (const [f, o] of was) {
    const x = now.get(o.n) ?? now.set(o.n, { k: 0, men: 0, foreign: 0, hungry: 0, walking: 0, lands: new Map() }).get(o.n)!;
    if (!w.formations.has(f) || c.nation[f] !== o.n) continue;
    x.k++; x.men += c.strength[f]!;
    if (w.offLand(f)) { x.lands.set('sea', (x.lands.get('sea') ?? 0) + 1); continue; }
    const cx = ((Math.floor(c.x[f]!) % w.cells.w) + w.cells.w) % w.cells.w, cy = Math.floor(c.y[f]!);
    const h2 = w.cells.controller[cy * w.cells.w + cx]!;
    if (foreignTo(w, o.n, h2)) x.foreign++;
    if (c.supply[f]! < 0.1) x.hungry++;
    if (c.home[f] !== 0) x.walking++;
    x.lands.set(tag(h2), (x.lands.get(tag(h2)) ?? 0) + 1);
  }
  console.log(`${d} ${h}:00`);
  for (const [n, o] of [...first.by].sort((a, b) => b[1].men - a[1].men).slice(0, 12)) {
    const x = now.get(n)!;
    console.log(`   ${tag(n)}: ${o.k} formations ${Math.round(o.men / 1000)}k on 8 May 0:00 -> ${x.k} alive, ${Math.round(x.men / 1000)}k men (${((100 * x.men) / Math.max(1, o.men)).toFixed(0)} %), foreign ground ${x.foreign}, unfed ${x.hungry}, on the march home ${x.walking}; on ${[...x.lands].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t, k]) => `${t} ${k}`).join(' ')}`);
  }
}
console.log('done:');
