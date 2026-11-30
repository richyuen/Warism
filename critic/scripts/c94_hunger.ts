// Critic run 94 (new): who starves in the replay, and where. Headless, the replay's own seed (SEED: another, from 1938) from a yearly start;
// every 6 hours each land formation ashore: its supply, whether engaged, its men; the men it lost since 6 hours before are
// put down to hunger (supply under 0.05 at both readings and not engaged at either), to a fight (engaged at either), or other;
// a formation gone is put down by its last reading (merged or disbanded ones too: 'gone'). Per month and nation: men lost each way,
// the mean number of formations unfed, the longest spell unfed; and the places (2 x 2 degrees) with the most men lost to hunger, with whose
// land it is, whether a foe's cell is beside (a front cell) and how many formation-days unfed there.
// Usage: [SEED=n] npx tsx critic/scripts/c94_hunger.ts <startsDir> <year> <fromMonth> <toMonth> <TAG,TAG...|all> [top=12]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';

const [dir, yearS, fromS, toS, tagsS, topS] = process.argv.slice(2);
const year = Number(yearS), top = Number(topS ?? 12);
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (year !== 1938 && !process.env.SEED) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const tag = (n: number): string => TAGS_1938H[n - 1] ?? `#${n}`;
const tags = tagsS === 'all' ? null : new Set(tagsS!.split(','));
const base = dayOfIso('1938-01-01');
const mdays = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();
interface Last { n: number; men: number; sup: number; eng: boolean; spell: number; place: string; holder: number; front: boolean; supNet: boolean; x: number; y: number }
let last = new Map<number, Last>();
const W = sim.world.cells.w, H = sim.world.cells.h;
const placeOf = (x: number, y: number): string => { const [lo, la] = unproject(x / W, y / H); return `${(Math.floor(la / 2) * 2 + 1)}N ${(Math.floor(lo / 2) * 2 + 1)}E`; };
for (let m = Number(fromS); m <= Number(toS); m++) {
  const y = year + Math.floor((m - 1) / 12), mm = ((m - 1) % 12) + 1;
  const t0 = (dayOfIso(`${y}-${String(mm).padStart(2, '0')}-01`) - base) * 24, t1 = t0 + mdays(y, mm) * 24;
  if (sim.tick < t0) sim.step(t0 - sim.tick, quiet);
  const by = new Map<number, { hunger: number; fight: number; other: number; gone: number; goneHungry: number; goneN: number; unfed: number; samples: number; spell: number; forms: number; unfedFront: number; unfedHome: number }>();
  const places = new Map<string, { men: number; days: number; n: number; holder: Map<string, number>; front: number; net: number; spell: number }>();
  const get = (n: number): NonNullable<ReturnType<typeof by.get>> => by.get(n) ?? by.set(n, { hunger: 0, fight: 0, other: 0, gone: 0, goneHungry: 0, goneN: 0, unfed: 0, samples: 0, spell: 0, forms: 0, unfedFront: 0, unfedHome: 0 }).get(n)!;
  let samples = 0;
  while (sim.tick < t1) {
    sim.step(6, quiet);
    samples++;
    const w = sim.world, c = w.formations.cols, ctl = w.cells.controller;
    const now = new Map<number, Last>();
    w.formations.forEach((f) => {
      const n = c.nation[f]!;
      if (tags && !tags.has(tag(n))) return;
      if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
      const x = ((c.x[f]! % W) + W) % W, yy = c.y[f]!;
      const cell = Math.floor(yy) * W + Math.floor(x);
      const sup = c.supply[f]!, eng = c.engaged[f]! === 1;
      const was = last.get(f);
      const front = [cell - 1, cell + 1, cell - W, cell + W].some((k) => k >= 0 && k < ctl.length && ctl[k] !== 0 && w.wars.atWar(n, ctl[k]!));
      const hungry = sup < 0.05;
      const L: Last = { n, men: c.strength[f]!, sup, eng, spell: hungry ? (was?.n === n ? was.spell : 0) + 0.25 : 0, place: placeOf(x, yy), holder: ctl[cell]!, front, supNet: w.cells.supply[cell]! !== 0, x, y: yy };
      now.set(f, L);
      const r = get(n);
      r.forms++;
      if (hungry) { r.unfed++; if (front) r.unfedFront++; if (c.home[f] !== 0) r.unfedHome++; }
      r.spell = Math.max(r.spell, L.spell);
      if (hungry) {
        const key = `${tag(n)} ${L.place}`;
        const p = places.get(key) ?? places.set(key, { men: 0, days: 0, n: 0, holder: new Map(), front: 0, net: 0, spell: 0 }).get(key)!;
        p.days += 0.25; p.n++; if (front) p.front++; if (L.supNet) p.net++; p.spell = Math.max(p.spell, L.spell);
        const h = tag(L.holder); p.holder.set(h, (p.holder.get(h) ?? 0) + 1);
        if (was && was.n === n && !was.eng && !eng && was.sup < 0.05 && was.men > L.men) p.men += was.men - L.men;
      }
      if (was && was.n === n) {
        const d = was.men - L.men;
        if (d > 0) { if (was.eng || eng) r.fight += d; else if (was.sup < 0.05 && sup < 0.05) r.hunger += d; else r.other += d; }
      }
    });
    for (const [f, L] of last) if (!now.has(f) || now.get(f)!.n !== L.n) { if (w.formations.has(f) && w.offLand(f)) continue; const r = get(L.n); r.gone += L.men; r.goneN++; if (L.sup < 0.05 && !L.eng) r.goneHungry += L.men; }
    last = now;
  }
  console.log(`== ${y}-${String(mm).padStart(2, '0')}`);
  for (const [n, r] of [...by].sort((a, b) => b[1].hunger + b[1].fight - a[1].hunger - a[1].fight).slice(0, 8)) console.log(`   ${tag(n)}: ${(r.forms / samples).toFixed(0)} formations, unfed ${(r.unfed / samples).toFixed(1)} (on a front cell ${(r.unfedFront / samples).toFixed(1)}, on the march home ${(r.unfedHome / samples).toFixed(1)}), longest unfed ${r.spell.toFixed(1)} d; men lost: hunger ${(r.hunger / 1000).toFixed(1)}k, fights ${(r.fight / 1000).toFixed(1)}k, other ${(r.other / 1000).toFixed(1)}k; formations gone ${r.goneN} (${(r.gone / 1000).toFixed(1)}k men, unfed and unengaged ${(r.goneHungry / 1000).toFixed(1)}k)`);
  for (const [k, p] of [...places].sort((a, b) => b[1].men - a[1].men).slice(0, top)) if (p.men >= 1000) console.log(`      ${k}: ${(p.men / 1000).toFixed(1)}k men lost to hunger, ${p.days.toFixed(0)} formation-days unfed, longest ${p.spell.toFixed(0)} d, on a front cell ${((100 * p.front) / p.n).toFixed(0)} %, on somebody's network ${((100 * p.net) / p.n).toFixed(0)} %, ground of ${[...p.holder].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, q]) => `${t} ${((100 * q) / p.n).toFixed(0)} %`).join(', ')}`);
}
console.log('done:');
