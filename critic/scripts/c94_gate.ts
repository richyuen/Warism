// Critic run 94 (new): does the batch (17b43be8..17b43be8) move a world with no historical track? Headless, HOURS hours of a
// plain 1938 (heroes on or off) or a random world: the state hash at each quarter. Run on HEAD and on critic/wtb/17b43be8.
// Usage: npx tsx critic/scripts/c94_gate.ts <1938|random|toy> <seed> <hours> [heroes] [nations]
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../../tools/headless/assets';
const [scen, seed, hours, heroes, nations] = process.argv.slice(2);
const options: Record<string, unknown> = {};
if (heroes === 'heroes') options.heroes = 'on';
if (scen === 'random') options.nations = Number(nations ?? 20);
const s = new Sim({ scenario: scen, seed: Number(seed), assets: loadAssets1938(SIZE_1938.w), options } as never);
const out: string[] = [];
for (let q = 1; q <= 4; q++) {
  s.step(Math.round(Number(hours) / 4), (w) => { w.out.events.length = 0; w.out.fires.length = 0; });
  out.push((s.hash() >>> 0).toString(16));
}
console.log(`${scen} ${seed} ${hours} ${heroes ?? ''} ${nations ?? ''}: ${out.join(' ')}`);
