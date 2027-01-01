/**
 * ADR-803: the rules of war and peace (`tests/helpers/diploInvariants.ts`) on one run, of 1938 when no other world is asked.
 *
 * Usage: npx tsx tools/diag/diploInvariants.ts <seed> [scenario|random] [days] [probe days, e.g. 30,90,150] [per kind] [--heroes] [--world 1848|1805|random] [--size S|M|L|XL] [--war PRE:FRA:10] [--peaces] [--battles]
 * `--war`: the first goes to war with the second on that day, by hand (ROADMAP R539). `--peaces`: a player makes peace at random, on terms of its own (R554). `--battles`: one fights battles by hand (R560).
 */
import { diploBreaks, type CheckedWorld, type DiploCase } from '../../tests/helpers/diploInvariants';

const args: string[] = [];
let heroes = false;
let world: CheckedWorld = '1938';
let size: string | undefined;
let hand: DiploCase['hand'];
let peaces: DiploCase['peaces'];
let battles: DiploCase['battles'];
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--heroes') heroes = true;
  else if (argv[i] === '--peaces') peaces = {};
  else if (argv[i] === '--battles') battles = {};
  else if (argv[i] === '--world') world = argv[++i] as typeof world;
  else if (argv[i] === '--size') size = argv[++i];
  else if (argv[i] === '--war') {
    const [attacker, defender, day] = argv[++i]!.split(':');
    hand = { attacker: attacker!, defender: defender!, day: Number(day) };
  }
  else args.push(argv[i]!);
}
const seed = Number(args[0] ?? 7019);
const diplomacy = (args[1] ?? 'scenario') as 'scenario' | 'random';
const days = Number(args[2] ?? 180);
const probeDays = (args[3] ?? '30,90,150').split(',').map(Number);
const perKind = Number(args[4] ?? 4);
const t = performance.now();
const lines = diploBreaks({ seed, diplomacy, days, probeDays, perKind, heroes, world, ...(size ? { size } : {}), ...(hand ? { hand } : {}), ...(peaces ? { peaces } : {}), ...(battles ? { battles } : {}) });
for (const l of lines) console.log(l);
console.log(`seed ${seed} ${world} ${diplomacy} to day ${days}: ${lines.length} broken, ${Math.round((performance.now() - t) / 1000)} s`);
if (peaces?.told) console.log(`   peaces at random: ${Object.entries(peaces.told).map(([k, v]) => `${k} ${v}`).join(', ')}`);
if (battles?.told) console.log(`   battles by hand: ${Object.entries(battles.told).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log('done:');
// Red for CI (ADR-805): a broken rule fails the run.
process.exitCode = lines.length > 0 ? 1 : 0;
