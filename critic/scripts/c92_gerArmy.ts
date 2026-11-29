// Critic run 92 (new): why are there so few Germans on the replay's Eastern Front of 1943 to 1945? Headless, the replay's own
// seed from a yearly start, each month's first at noon: of each nation asked for, its land formations and men, the recruitable
// pool, gold, income, expenses, whether it is bankrupt, what is in training, and the men lost since the last line (the
// statistics' casualties); and how many of its land formations were begun, merged or gone in the month.
// Usage: npx tsx critic/scripts/c92_gerArmy.ts <startsDir> <fromYear> <toIso> <TAG,TAG...>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';

const [dir, yearS, toS, tagsS] = process.argv.slice(2);
const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: loadAssets1938(SIZE_1938.w) });
if (Number(yearS) !== 1938) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${yearS}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const tags = tagsS!.split(',');
const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const base = dayOfIso('1938-01-01');
const last = new Map<string, { cas: number; ids: Set<number>; men: number }>();
let y = Number(yearS), m = 1;
for (;;) {
  const iso = `${y}-${String(m).padStart(2, '0')}-01`;
  if (iso > toS!) break;
  const tick = (dayOfIso(iso) - base) * 24 + 12;
  if (tick > sim.tick) sim.step(tick - sim.tick, quiet);
  const w = sim.world, c = w.formations.cols, n = w.nations.cols;
  for (const t of tags) {
    const a = id(t);
    if (!w.nations.has(a)) { console.log(`${iso} ${t}: none`); continue; }
    const ids = new Set<number>();
    let men = 0, hungry = 0;
    w.formations.forEach((f) => {
      if (c.nation[f] !== a || w.rules?.templates[c.template[f]!]?.domain !== Domain.land) return;
      ids.add(f); men += c.strength[f]!;
      if ((c.supply?.[f] ?? 1) < 0.5) hungry++;
    });
    let train = 0;
    w.production.forEach((p) => { if (w.production.cols.nation[p] === a && w.rules?.templates[w.production.cols.template[p]!]?.domain === Domain.land) train++; });
    const was = last.get(t);
    const cas = n.casualties[a]!;
    const born = was ? [...ids].filter((f) => !was.ids.has(f)).length : 0, gone = was ? [...was.ids].filter((f) => !ids.has(f)).length : 0;
    console.log(`${iso} ${t}: ${ids.size} land formations, ${Math.round(men / 1000)}k men (${was ? (men - was.men >= 0 ? '+' : '') + Math.round((men - was.men) / 1000) + 'k' : '-'}); +${born} -${gone}; hungry ${hungry}; lost ${was ? Math.round((cas - was.cas) / 1000) : 0}k; pool ${Math.round(n.manpower[a]! / 1000)}k; training ${train}; gold ${Math.round(n.gold[a]!)}, income ${Math.round(n.income[a]!)}, expenses ${Math.round(n.expenses[a]!)}${n.bankrupt[a] ? ', BANKRUPT' : ''}`);
    last.set(t, { cas, ids, men });
  }
  m++; if (m > 12) { m = 1; y++; }
}
console.log('done:');
