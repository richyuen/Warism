/**
 * ROADMAP R559: who has the inventions of the century, and when. Games of the world of 1848; by invention and state the first year, the middle and the last year in which it had it over the games, and
 * in how many it had it at all. `--purse`: what each of them earned a month and had under arms at the start of some years, which the table's prices (`data/tech/century.json`) stand on.
 *
 * Usage: npx tsx tools/diag/inventions.ts [first seed] [last seed] [years] [S|M|L|XL] [--purse] [--json <file>]
 */
import { writeFileSync } from 'node:fs';
import { dateOfTick } from '../../src/shared/calendar';
import { NATIONS_1848, RULES_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { soldiersOf } from '../../src/sim/systems/research';
import { loadAssets } from '../headless/assets';

const plain = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--json');
const [first, last, years] = [plain[0] ?? '1', plain[1] ?? plain[0] ?? '1', plain[2] ?? '30'].map(Number) as [number, number, number];
const size = (plain[3] ?? 'S') as 'S' | 'M' | 'L' | 'XL';
const purse = process.argv.includes('--purse');
const out = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1]! : '';
const WHO = ['ENG', 'FRA', 'PRE', 'HAB', 'RUE', 'OTT', 'SRD', 'ESP', 'NAP', 'SVE', 'DEN', 'NED', 'BEL', 'BAV', 'PTG', 'SWI', 'HEL', 'SRB'];
const PURSES = [1850, 1858, 1866, 1874];
const id = (tag: string): number => NATIONS_1848.findIndex((n) => n.tag === tag) + 1;

/** By seed and state, the date (in years) on which it had each invention; 0: it never had it. */
const games: { seed: number; had: Record<string, number[]> }[] = [];
const purses = new Map<string, [gold: number, men: number][]>();
for (let seed = first; seed <= last; seed++) {
  const sim = new Sim({ scenario: '1848', seed, assets: loadAssets('1848', size), options: { size } });
  const w = sim.world;
  const c = w.nations.cols;
  const had: Record<string, number[]> = Object.fromEntries(WHO.map((t) => [t, RULES_1848.techs.map(() => 0)]));
  let was = dateOfTick(w.startDay, 0).year;
  for (let d = 0; d < years * 365.25; d += 15) {
    sim.step(15 * 24);
    const { year, month } = dateOfTick(w.startDay, w.tick);
    for (const t of WHO) RULES_1848.techs.forEach((_, k) => {
      if (had[t]![k] === 0 && c.living[id(t)] === 1 && (c.tech0[id(t)]! >>> k) & 1) had[t]![k] = year + (month - 1) / 12;
    });
    if (purse && year !== was && PURSES.includes(year)) {
      const men = soldiersOf(w);
      for (const t of WHO) if (c.living[id(t)] === 1) purses.set(`${t} ${year}`, [...(purses.get(`${t} ${year}`) ?? []), [c.income[id(t)]!, men.get(id(t)) ?? 0]]);
    }
    was = year;
  }
  games.push({ seed, had });
}
const middle = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? NaN;
RULES_1848.techs.forEach((t, k) => {
  console.log(`\n${t.id} (from ${t.year}${[...(t.early ?? [])].map(([n, y]) => `, ${NATIONS_1848[n - 1]!.tag} ${y}`).join('')}): the first game, the middle, the last; in how many of ${games.length}`);
  for (const s of WHO) {
    const l = games.map((g) => g.had[s]![k]!).filter((y) => y > 0);
    // Of the middle game: a state that never had it counts as later than all.
    const all = middle(games.map((g) => g.had[s]![k]! || Infinity));
    console.log(`  ${s}  ${l.length > 0 ? `${Math.min(...l).toFixed(1)}  ${all === Infinity ? 'never' : all.toFixed(1)}  ${Math.max(...l).toFixed(1)}` : '-'}  ${l.length}`);
  }
});
if (purse) {
  console.log('\na month\'s income and the thousands under arms, the middle of the games');
  for (const s of WHO) console.log(`  ${s}  ${PURSES.filter((y) => purses.has(`${s} ${y}`)).map((y) => { const l = purses.get(`${s} ${y}`) ?? []; return `${y}: ${middle(l.map((x) => x[0])).toFixed(0)} ${(middle(l.map((x) => x[1])) / 1000).toFixed(0)}`; }).join('   ')}`);
}
if (out) writeFileSync(out, JSON.stringify(games));
