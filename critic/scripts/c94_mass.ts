// Critic run 94 (new): 1938 with random diplomacy, SEED, around a massing the checker calls broken: NATION's land formations hour by
// hour (place, land component, embarked, men, moving, engaged), the massing, the border points' components, the cells held.
// Usage: npx tsx critic/scripts/c94_mass.ts <seed> <TAG index or name> <target> <fromHour> <toHour>
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../../tools/headless/assets';
import { massPoints, armyLands, borderOnLands } from '../../src/sim/ai/massing';
import { navOf } from '../../src/sim/world';
import { TAGS_1938 } from '../../src/sim/scenario1938';
const [seedS, a, b, fS, tS] = process.argv.slice(2);
const s = new Sim({ scenario: '1938', seed: +seedS, assets: loadAssets1938(SIZE_1938.w), options: { diplomacy: 'random' } } as never);
const q = (w: typeof s.world): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const tags = TAGS_1938 as readonly string[];
const n = tags.indexOf(a) + 1, t = tags.indexOf(b) + 1;
s.step(+fS, q);
for (let i = +fS; i <= +tS; i++) {
  const w = s.world, f = w.formations.cols, comp = navOf(w).grid.component, W = w.cells.w;
  const rows: string[] = [];
  w.formations.forEach((id) => { if (f.nation[id] !== n || w.isFleet(id) || w.isWing(id)) return; const c = Math.floor(f.y[id]!) * W + Math.floor(f.x[id]!); rows.push(`${id}@${f.x[id]!.toFixed(1)},${f.y[id]!.toFixed(1)} comp ${comp[c]} ctl ${tags[w.cells.controller[c]! - 1]} ${w.embarked.has(id) ? 'EMB' : ''} men ${f.strength[id]!.toFixed(0)} mov ${f.moving[id]} eng ${f.engaged[id]}`); });
  let held = 0; for (const c of w.cells.controller) if (c === n) held++;
  const p = massPoints(w, n, t);
  console.log(`tick ${w.tick} day ${(w.tick / 24).toFixed(2)} living ${w.nations.cols.living[n]} cells ${held} massing ${JSON.stringify(w.massing.get(n) ?? null)} points ${p.map((c) => `${c % W},${Math.floor(c / W)}:${comp[c]}`).join(' ')} onLands ${borderOnLands(w, n, t, armyLands(w, [n]))} wars ${w.wars.list.filter((x) => x.sides.flat().includes(n)).map((x) => x.sides.map((y) => y.map((m) => tags[m - 1]).join('+')).join(' v ')).join('; ')}\n   ${rows.join('\n   ')}`);
  s.step(1, q);
}
