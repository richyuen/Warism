// Critic run 93 (new): why is Germany's army of the replay not refilled (1943 to 1944)? An hour before each month's first turn
// of the economic AI: the treasury against RESERVE_MONTHS of income, the pool, the land formations short of men and whether
// each may be refilled (and if not, the first reason), whether Germany counts as outnumbered on land; the hour after: how many
// men the turn gave to formations that were there before, and what was ordered.
// Usage: npx tsx critic/scripts/c93_gerRefill.ts <startsDir> <year> <months> [TAG=GER]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { outnumberedOnLand, RESERVE_MONTHS, ARMY_SHARE_WAR, peaceShare } from '../../src/sim/ai/economic';
import { refillable, REFILL_SUPPLY } from '../../src/sim/systems/production';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
const [dir, yearS, monthsS, tag = 'GER'] = process.argv.slice(2);
const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: loadAssets1938(SIZE_1938.w) });
sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${yearS}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const N = TAGS_1938H.indexOf(tag) + 1;
const base = dayOfIso('1938-01-01');
let y = Number(yearS), m = 2;
for (let k = 0; k < Number(monthsS); k++, m++) {
  if (m > 12) { m = 1; y++; }
  const tick = (dayOfIso(`${y}-${String(m).padStart(2, '0')}-01`) - base) * 24 - 1;
  sim.step(tick - sim.tick, quiet);
  const w = sim.world, c = w.formations.cols, n = w.nations.cols;
  const own = new Map<number, number[]>();
  w.formations.forEach((f) => { if (w.rules?.templates[c.template[f]!]?.domain === Domain.land) (own.get(c.nation[f]!) ?? own.set(c.nation[f]!, []).get(c.nation[f]!)!).push(f); });
  const out = outnumberedOnLand(w, own).has(N);
  const why: Record<string, number> = {}; let short = 0, can = 0, missing = 0;
  const before = new Map<number, number>();
  for (const f of own.get(N) ?? []) {
    before.set(f, c.strength[f]!);
    const r = w.rules!.templates[c.template[f]!]!;
    if (c.strength[f]! >= r.manpower) continue;
    short++; missing += r.manpower - c.strength[f]!;
    if (refillable(w, f)) { can++; continue; }
    const cx = ((Math.floor(c.x[f]!) % w.cells.w) + w.cells.w) % w.cells.w, cy = Math.floor(c.y[f]!);
    const reason = w.offLand(f) ? 'aboard' : c.engaged[f] === 1 ? 'engaged' : c.retreat[f] !== 0 ? 'retreat' : c.home[f] !== 0 ? 'home' : c.supply[f]! < REFILL_SUPPLY ? 'supply' : w.cells.controller[cy * w.cells.w + cx] !== N ? 'not its cell' : 'other';
    why[reason] = (why[reason] ?? 0) + 1;
  }
  const g0 = n.gold[N]!, p0 = n.manpower[N]!;
  sim.step(2, quiet);
  let given = 0;
  for (const [f, s] of before) if (w.formations.has(f) && c.nation[f] === N && c.strength[f]! > s) given += c.strength[f]! - s;
  console.log(`${y}-${String(m).padStart(2, '0')}-01 ${tag}: gold ${Math.round(g0)} (reserve ${RESERVE_MONTHS} months ${Math.round(RESERVE_MONTHS * n.income[N]!)}, army cap ${Math.round(ARMY_SHARE_WAR * n.income[N]!)}, peace share ${Math.round(peaceShare(n.aggression[N]!) * n.income[N]!)}, expenses ${Math.round(n.expenses[N]!)}), pool ${Math.round(p0 / 1000)}k; outnumbered ${out}; land formations ${(own.get(N) ?? []).length}, short of men ${short} (missing ${Math.round(missing / 1000)}k), refillable ${can}, not: ${JSON.stringify(why)}; the turn gave ${Math.round(given / 1000)}k men, gold after ${Math.round(n.gold[N]!)}`);
}
console.log('done:');
