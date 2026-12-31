/**
 * ROADMAP R521, ADR-1411: the revolutions of 1848, and what hung by a thread in Napoleon's Europe (`--world 1805`, R536), seed by seed, with their rules checked on
 * each day (`tests/helpers/risingInvariants.ts`): which came, how each that rose or went to war ended, and what is left of Austria, or of France.
 *
 * Usage: npx tsx tools/diag/risings.ts <first seed> [last seed] [years] [S|M|L|XL] [--world 1848|1805] [--heroes] (with the commanders of the time, R553)
 */
import { id1805, id1848, playRisings } from '../../tests/helpers/risingInvariants';

const at = process.argv.indexOf('--world');
const world = at >= 0 && process.argv[at + 1] === '1805' ? '1805' : '1848';
const heroes = process.argv.includes('--heroes');
const args = process.argv.slice(2).filter((a, i) => a !== '--heroes' && (at < 0 || (i !== at - 2 && i !== at - 1)));
const [first, last, years] = [Number(args[0] ?? 1), Number(args[1] ?? args[0] ?? 1), Number(args[2] ?? 2)];
const size = args[3] ?? 'S';
/** The start, the day its first risings are counted to, and whose land is told of. */
const { from, by, of, name, id } = world === '1805' ? { from: Date.UTC(1805, 8, 8), by: '1810-01-01', of: 'FRA', name: 'France', id: id1805 } : { from: Date.UTC(1848, 0, 1), by: '1850-01-01', of: 'HAB', name: 'Austria', id: id1848 };
const date = (tick: number): string => new Date(from + tick * 36e5).toISOString().slice(0, 10);
let broken = 0;
for (let seed = first; seed <= last; seed++) {
  const t = performance.now();
  const run = playRisings(seed, Math.round(years * 365.25), size, heroes ? { options: { size, heroes: 'on' } } : {}, world);
  const nc = run.world.nations.cols;
  broken += run.lines.length;
  const early = run.came.filter((c) => date(c.tick) < by).length;
  console.log(`${seed}: ${early} by ${by.slice(0, 4)}${run.came.length > 0 ? `, the first ${date(run.came[0]!.tick)}` : ''}; ${[...run.ends].map(([k, v]) => `${k} ${v}`).join(', ')}; ${name} ${nc.living[id(of)] === 1 ? `at ${Math.round(100 * run.left(of))} % of its land` : 'gone'}`);
  console.log(`   ${run.came.map((c) => `${c.id} ${date(c.tick)}`).join(', ')}`);
  console.log(`   ${run.peaces.map(([a, b, k]) => `${a}>${b} ${date(k)}`).join(', ')}`);
  for (const l of run.lines) console.log(`   BROKEN ${l}`);
  console.log(`   ${run.lines.length} broken, ${Math.round((performance.now() - t) / 1000)} s`);
}
// Red for CI (ADR-805): a broken rule fails the run.
process.exitCode = broken > 0 ? 1 : 0;
