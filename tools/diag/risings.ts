/**
 * ROADMAP R521, ADR-1411: the revolutions of 1848 seed by seed, with their rules checked on each day
 * (`tests/helpers/risingInvariants.ts`): which came, how each people that rose ended, and what is left of Austria.
 *
 * Usage: npx tsx tools/diag/risings.ts <first seed> [last seed] [years] [S|M|L]
 */
import { id1848, playRisings } from '../../tests/helpers/risingInvariants';

const [first, last, years] = [Number(process.argv[2] ?? 1), Number(process.argv[3] ?? process.argv[2] ?? 1), Number(process.argv[4] ?? 2)];
const size = (process.argv[5] ?? 'S') as 'S' | 'M' | 'L';
const date = (tick: number): string => new Date(Date.UTC(1848, 0, 1) + tick * 36e5).toISOString().slice(0, 10);
let broken = 0;
for (let seed = first; seed <= last; seed++) {
  const t = performance.now();
  const run = playRisings(seed, Math.round(years * 365.25), size);
  const nc = run.world.nations.cols;
  broken += run.lines.length;
  const by1850 = run.came.filter((c) => date(c.tick) < '1850-01-01').length;
  console.log(`${seed}: ${by1850} risings by 1850, the first ${date(run.came[0]?.tick ?? 0)}; ${[...run.ends].map(([k, v]) => `${k} ${v}`).join(', ')}; Austria ${nc.living[id1848('HAB')] === 1 ? `at ${Math.round(100 * run.left('HAB'))} % of its land` : 'gone'}`);
  console.log(`   ${run.came.map((c) => `${c.id} ${date(c.tick)}`).join(', ')}`);
  console.log(`   ${run.peaces.map(([a, b, k]) => `${a}>${b} ${date(k)}`).join(', ')}`);
  for (const l of run.lines) console.log(`   BROKEN ${l}`);
  console.log(`   ${run.lines.length} broken, ${Math.round((performance.now() - t) / 1000)} s`);
}
// Red for CI (ADR-805): a broken rule fails the run.
process.exitCode = broken > 0 ? 1 : 0;
