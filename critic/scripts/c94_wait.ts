// Critic run 94 (new): marches that wait on a stranger's ground: 1938 SEED, YEARS, each day each land formation on the ground of a nation at peace with
// its own (not of its realm, no war on one side), marching but not home, that stood within 0.05 cells for 30 days or more: by nation, place and the
// holder of its next step, the most at once (formations, men) and the longest wait. Usage: npx tsx critic/scripts/c94_wait.ts <seed> <years>
import { SIZE_1938, TAGS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { Domain } from '../../src/sim/world';
import { unproject } from '../../src/sim/data/projection';
import { loadAssets1938 } from '../../tools/headless/assets';
const [seedS, yS] = process.argv.slice(2);
const s = new Sim({ scenario: '1938', seed: +seedS, assets: loadAssets1938(SIZE_1938.w) });
const tags = TAGS_1938 as readonly string[];
const q = (w: typeof s.world): void => { w.out.events.length = 0; w.out.fires.length = 0; };
let was = new Map<number, { x: number; y: number; d: number; n: number; men: number }>();
const by = new Map<string, { most: number; men: number; longest: number; from: number; to: number; forms: Set<number>; died: number }>();
while (s.tick < +yS * 365 * 24) {
  s.step(24, q);
  const w = s.world, c = w.formations.cols, W = w.cells.w, H = w.cells.h, now: typeof was = new Map(), today = new Map<string, { k: number; men: number }>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f) || c.moving[f] !== 1 || c.home[f] !== 0 || c.engaged[f] === 1) return;
    const n = c.nation[f]!, x = c.x[f]!, y = c.y[f]!, cell = Math.floor(y) * W + ((Math.floor(x) % W) + W) % W, h = w.cells.controller[cell]!;
    if (h === 0 || h === n || w.wars.atWar(n, h) || w.wars.sameSide(n, h)) return;
    const lord = w.nations.cols.overlord; let a = h, b = n; while (lord[a]) a = lord[a]!; while (lord[b]) b = lord[b]!; if (a === b) return;
    const p = was.get(f), d = p && p.n === n && Math.abs(p.x - x) < 0.05 && Math.abs(p.y - y) < 0.05 ? p.d + 1 : 0;
    now.set(f, { x, y, d, n, men: c.strength[f]! });
    if (d < 30) return;
    const path = w.paths.get(f), nx = path?.[c.pathStep[f]! + 1], nh = nx === undefined ? 0 : w.cells.controller[nx]!;
    const [lo, la] = unproject(x / W, y / H);
    const k = `${tags[n - 1]} at ${la.toFixed(0)}N ${lo.toFixed(0)}E on ${tags[h - 1]}, next ${nh ? tags[nh - 1] : '-'}${nh && w.wars.atWar(n, nh) ? ' (war)' : ''}`;
    const t = today.get(k) ?? today.set(k, { k: 0, men: 0 }).get(k)!; t.k++; t.men += c.strength[f]!;
    const e = by.get(k) ?? by.set(k, { most: 0, men: 0, longest: 0, from: s.tick / 24, to: 0, forms: new Set(), died: 0 }).get(k)!;
    e.longest = Math.max(e.longest, d); e.to = s.tick / 24; e.forms.add(f); if (t.k > e.most) { e.most = t.k; e.men = t.men; }
  });
  was = now;
}
console.log(`seed ${seedS}: ${by.size} places`);
for (const [k, e] of [...by].sort((a, b) => b[1].men - a[1].men).slice(0, 8)) console.log(`   ${k}: most at once ${e.most} (${(e.men / 1000).toFixed(0)}k), ${e.forms.size} formations in all, longest ${e.longest} d, days ${e.from.toFixed(0)} to ${e.to.toFixed(0)}`);
console.log('done:');
