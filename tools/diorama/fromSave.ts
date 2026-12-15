/**
 * The battles of a world, as the diorama is given them (ADR-1279): a 1938 world of a seed after so many hours, or
 * a save of one, its land battles listed largest first, each with the address that opens the diorama on it.
 *
 *     npx tsx tools/diorama/fromSave.ts --seed 99 --hours 8760 [--load FILE] [--top 5] [--json]
 *
 * `--json`: the battles' data, one a line, and nothing else.
 */
import { readFileSync } from 'node:fs';
import { Sim } from '../../src/sim/sim';
import { SIZE_1938, TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { gameBattleOf, gameBattles } from '../../src/sim/systems/gameBattle';
import { gameSeaBattleOf, gameSeaBattles } from '../../src/sim/systems/gameSeaBattle';
import { seaAddressOf, seaPlanOf } from '../../src/app/diorama/seaHandover';
import { stateHash } from '../../src/sim/core/state';
import { addressOf } from '../../src/app/diorama/handover';
import { fieldForces } from '../../src/app/diorama/forces';
import { planOf } from '../../src/app/diorama/handover';
import { loadAssets1938 } from '../headless/assets';

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? (process.argv[at + 1] ?? fallback) : fallback;
}
const seed = Number(arg('seed', '99'));
const hours = Number(arg('hours', '8760'));
const top = Number(arg('top', '5'));
const load = arg('load', '');
const json = process.argv.includes('--json');

const sim = new Sim({ scenario: '1938', seed, assets: loadAssets1938(SIZE_1938.w) });
if (load) sim.load(new Uint8Array(readFileSync(load)));
else sim.step(hours);
const world = sim.world;
const tagOf = (n: number): string => TAGS_1938[n - 1] ?? `N${n}`;
const before = stateHash(world.parts());
const all = gameBattles(world);
if (!json) console.log(`seed ${seed}, hour ${world.tick}: ${all.length} land battles`);
for (const { formation } of all.slice(0, top)) {
  const g = gameBattleOf(world, formation, { tagOf, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 });
  if (!g) continue;
  if (json) {
    console.log(JSON.stringify(g));
    continue;
  }
  const plan = planOf(g);
  const fielded = fieldForces(plan.forces);
  const side = (s: 0 | 1): string => {
    const f = g.sides[s].formations;
    const men = f.reduce((sum, x) => sum + x.elements.reduce((m, e) => m + e.strength, 0), 0);
    return `${g.sides[s].nations.join('+')} ${f.filter((x) => !x.arrives).length} formations${f.some((x) => x.arrives) ? ` (+${f.filter((x) => x.arrives).length} on the march)` : ''}, ${men} strong, ${g.sides[s].wings.length} wings`;
  };
  console.log(`\n${g.date} ${g.hour}h at ${g.x},${g.y} (${g.lat}°): ${g.terrain}, ${g.town}, ${g.climate}; ${g.holder === null ? 'the two met' : `${g.sides[g.holder].tag} holds`}${g.landing === undefined ? '' : `; ${g.sides[g.landing].tag} fights from a beach`}`);
  console.log(`  ${side(0)}\n  ${side(1)}`);
  console.log(`  a ball for ${fielded.scale} elements: ${fielded.balls[0].length} against ${fielded.balls[1].length}${plan.skipped.length > 0 ? `; left out: ${plan.skipped.join(', ')}` : ''}`);
  console.log(`  /diorama.html${addressOf(g)}`);
}
// The sea's battles (ADR-1292, ADR-1293): each with the address that opens the diorama's sea on it.
const seas = gameSeaBattles(world);
if (!json) console.log(`\n${seas.length} sea battles`);
for (const { fleet } of seas.slice(0, top)) {
  const g = gameSeaBattleOf(world, fleet, { tagOf, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 });
  if (!g) continue;
  if (json) {
    console.log(JSON.stringify(g));
    continue;
  }
  const plan = seaPlanOf(g);
  const side = (s: 0 | 1): string => `${g.sides[s].nations.join('+')} ${g.sides[s].fleets.length} fleets, ${g.sides[s].fleets.reduce((n, f) => n + f.ships.length, 0)} ships`;
  console.log(`\n${g.date} ${g.hour}h at ${g.x},${g.y} (${g.lat}°)${g.place ? `, off ${g.place}` : ''}: the range ${g.range} km`);
  console.log(`  ${side(0)}\n  ${side(1)}${plan.skipped.length > 0 ? `\n  left out: ${plan.skipped.join(', ')}` : ''}`);
  console.log(`  /diorama.html${seaAddressOf(g)}`);
}
if (stateHash(world.parts()) !== before) throw new Error('the world changed');
