/**
 * The battles of a world, as the diorama is given them (ADR-1279): a world of a seed after so many hours, or
 * a save of one, its land battles listed largest first, each with the address that opens the diorama on it.
 *
 *     npx tsx tools/diorama/fromSave.ts --seed 99 --hours 8760 [--scenario 1848] [--size M] [--load FILE] [--top 5] [--json]
 *     npx tsx tools/diorama/fromSave.ts --seed 1 --scenario 1805 --compare --hours 600 --until 8760 [--men 8000] [--top 20]
 *
 * `--json`: the battles' data, one a line, and nothing else. `--compare` (ROADMAP R560): the battles from that hour on until the other, each as it begins,
 * with so many men or more on its smaller side, fought to its end by the diorama's two AIs and taken back by a copy of the world, and left to the game on another
 * (ADR-1288): what each side loses in the one and in the other. With `--sea` its sea battles instead, with so many ships or more (`--ships`, 4) on the smaller side.
 */
import { readFileSync } from 'node:fs';
import { Sim } from '../../src/sim/sim';
import { contentOf } from '../../src/sim/content';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { gameBattleOf, gameBattles, handedBattle, leftToGame } from '../../src/sim/systems/gameBattle';
import { gameSeaBattleOf, gameSeaBattles } from '../../src/sim/systems/gameSeaBattle';
import { seaAddressOf, seaPlanOf } from '../../src/app/diorama/seaHandover';
import { thinkSea } from '../../src/app/diorama/seaAi';
import { newSeaBattle, seaResultOf, stepSea } from '../../src/app/diorama/seaBattle';
import { seaResultCommand, type GameSeaBattle } from '../../src/shared/gameSeaBattle';
import { stateHash } from '../../src/sim/core/state';
import { addressOf } from '../../src/app/diorama/handover';
import { fieldForces } from '../../src/app/diorama/forces';
import { planOf } from '../../src/app/diorama/handover';
import { thinkSide } from '../../src/app/diorama/ai';
import { newBattle, resultOf, stepBattle } from '../../src/app/diorama/battle';
import { landOf } from '../../src/app/diorama/maps';
import { BATTLE_GROUP } from '../../src/app/diorama/rules';
import { fieldOf } from '../../src/app/diorama/spec';
import { flagSpecOf } from '../../src/app/flagStore';
import type { FlagSpec } from '../../src/shared/flags';
import { leftBySide, resultCommand, withoutLate, type GameBattle } from '../../src/shared/gameBattle';
import { Refusal } from '../../src/shared/commands';
import { elementIndex } from '../../src/sim/systems/elements';
import { nearestCity } from '../../src/sim/systems/majorBattles';
import { applyCommand } from '../../src/sim/tick';
import { loadAssets, loadAssets1938, tagsOf } from '../headless/assets';

function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? (process.argv[at + 1] ?? fallback) : fallback;
}
const seed = Number(arg('seed', '99'));
const hours = Number(arg('hours', '8760'));
const top = Number(arg('top', '5'));
const load = arg('load', '');
const json = process.argv.includes('--json');
const compare = process.argv.includes('--compare');
const scenario = arg('scenario', '1938') as '1938' | '1848' | '1805';
const size = arg('size', 'M') as 'S' | 'M' | 'L' | 'XL';

const fresh = (): Sim => (scenario === '1938' ? new Sim({ scenario, seed, assets: loadAssets1938(SIZE_1938.w) }) : new Sim({ scenario, seed, assets: loadAssets(scenario, size), options: { size } }));
const sim = fresh();
if (load) sim.load(new Uint8Array(readFileSync(load)));
else sim.step(hours);
const world = sim.world;
const names = {
  tagOf: tagsOf(scenario), templates: world.rules!.templates.map((t) => t.id), units: world.rules!.units.map((u) => u.id), ...(scenario === '1938' ? {} : { world: scenario }),
};
/** A battle as the game's page sends it: called by the nearest town, and of 1805 or 1848 with each side's name and flag, which the diorama's page has not of itself (ROADMAP R560). */
function sent<S extends { tag: string; name?: string; flag?: FlagSpec }, G extends { x: number; y: number; place?: string; sides: [S, S] }>(battle: G): G {
  const city = nearestCity(world, battle.x, battle.y);
  const place = city === 0 ? '' : (world.cityNames.get(city) ?? contentOf(scenario).towns[world.cities.cols.def[city]!] ?? '');
  const g = place === '' ? battle : { ...battle, place };
  if (scenario === '1938') return g;
  const of = (s: S): S => {
    const flag = flagSpecOf(s.tag);
    return { ...s, name: `nation.${s.tag}`, ...(flag ? { flag } : {}) };
  };
  return { ...g, sides: [of(g.sides[0]), of(g.sides[1])] };
}
/** A copy of the world. */
function twin(): Sim {
  const copy = fresh();
  copy.load(sim.save());
  return copy;
}
/** Battle `g`, that of formation `id`, on the diorama's field between its two AIs, to the end, and its result taken by a copy of the world: who won, and the share of its men each side is without. */
function onTheField(g: GameBattle, id: number): { winner: 0 | 1; hours: number; lost: number[] } | null {
  const plan = planOf(withoutLate(g));
  const field = fieldOf(plan.spec);
  const b = newBattle(landOf(field.map, plan.seed), plan.tags as [string, string], BATTLE_GROUP, plan.seed, {
    forces: plan.forces, air: plan.air, weather: 'clear', ...(plan.worth ? { worth: plan.worth } : {}), ...(field.battle === 'meeting' ? {} : { defender: field.battle === 'defend' ? 0 : 1 }),
  });
  b.sides[0].ai = true;
  for (let h = 0; h < 1200 && !resultOf(b)?.final; h++) {
    thinkSide(b, 0);
    thinkSide(b, 1);
    stepBattle(b, 1);
  }
  const r = resultOf(b);
  if (!r) return null;
  const { world: w } = twin();
  const men = (s: number): number => g.sides[s]!.formations.reduce((n, f) => n + (w.formations.has(f.id) ? (elementIndex(w).get(f.id) ?? []).reduce((m, e) => m + w.elements.cols.strength[e]! * (w.rules!.units[w.elements.cols.unit[e]!]?.menPerUnit ?? 0), 0) : 0), 0);
  const before = [men(0), men(1)];
  if (applyCommand(w, resultCommand(g, id, r)) !== Refusal.None) return null;
  return { winner: r.winner, hours: b.hour, lost: [0, 1].map((s) => 1 - men(s) / Math.max(1, before[s]!)) };
}
const pc = (v: number): string => `${(100 * v).toFixed(1)} %`;
/** A formation fought over is in no battle told again for so many hours. */
const AGAIN = 240;
/** The battles from now until the hour `until`, by hand and left to the game. */
function compareAll(until: number, least: number): void {
  const compared: { hand: number[]; left: number[]; same: boolean }[] = [];
  const seen = new Map<number, number>();
  for (;;) {
    for (const { formation, men } of gameBattles(world)) {
      if (compared.length >= top || Math.min(...men) < least) continue;
      const read = handedBattle(world, formation, names);
      if (!read) continue;
      const g = withoutLate(read);
      const ids = g.sides.flatMap((s) => s.formations.map((f) => f.id));
      const known = ids.some((f) => world.tick - (seen.get(f) ?? -Infinity) < AGAIN);
      for (const f of ids) seen.set(f, world.tick);
      if (known) continue;
      const hand = onTheField(g, formation);
      const copy = twin();
      const left = leftBySide(g, leftToGame(copy.world, () => copy.step(1), formation)!);
      if (!hand) continue;
      const lost = left.sides.map((s) => 1 - s.menLeft! / Math.max(1, s.menBefore!));
      compared.push({ hand: hand.lost, left: lost, same: hand.lost[0]! < hand.lost[1]! === lost[0]! < lost[1]! });
      const side = (s: 0 | 1): string => `${g.sides[s].tag} ${Math.round(left.sides[s]!.menBefore!)} men, lost by hand ${pc(hand.lost[s]!)}, left to the game ${pc(lost[s]!)}`;
      console.log(`${g.date} ${g.terrain}: ${side(0)}; ${side(1)}; ${g.sides[hand.winner].tag} won on the field in ${Math.round(hand.hours)} hours; ${left.hours} left to the game`);
    }
    if (world.tick >= until || compared.length >= top) break;
    sim.step(6, (w) => void (w.out.fires.length = 0));
  }
  const middle = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
  const ratio = compared.flatMap((c) => [0, 1].map((s) => c.hand[s]! / Math.max(0.001, c.left[s]!)));
  console.log(`${compared.length} battles: a side loses by hand ${pc(middle(compared.flatMap((c) => c.hand)))} in the middle, left to the game ${pc(middle(compared.flatMap((c) => c.left)))}; the one ${middle(ratio).toFixed(2)} times the other; the same side the worse in ${compared.filter((c) => c.same).length}`);
}
/** The ships afloat of each side of sea battle `g` in a world. */
function shipsIn(w: typeof world, g: GameSeaBattle): number[] {
  const index = elementIndex(w);
  return g.sides.map((s) => s.fleets.reduce((n, f) => n + (w.formations.has(f.id) ? (index.get(f.id) ?? []).reduce((m, e) => m + w.elements.cols.strength[e]!, 0) : 0), 0));
}
/** The sea battles from now until the hour `until`, by hand and left to the game: the share of its ships each side is without at the end of each. */
function compareSeas(until: number, least: number): void {
  const compared: { hand: number[]; left: number[]; same: boolean }[] = [];
  const seen = new Map<number, number>();
  for (;;) {
    for (const { fleet, ships } of gameSeaBattles(world)) {
      if (compared.length >= top || Math.min(...ships) < least) continue;
      const g = gameSeaBattleOf(world, fleet, names);
      if (!g) continue;
      const ids = g.sides.flatMap((s) => s.fleets.map((f) => f.id));
      const known = ids.some((f) => world.tick - (seen.get(f) ?? -Infinity) < AGAIN);
      for (const f of ids) seen.set(f, world.tick);
      if (known) continue;
      const before = shipsIn(world, g);
      const b = newSeaBattle(seaPlanOf(g).plan, g.seed);
      while (!b.over) {
        thinkSea(b, 0);
        thinkSea(b, 1);
        stepSea(b, 1);
      }
      const r = seaResultOf(b)!;
      const taken = twin();
      if (applyCommand(taken.world, seaResultCommand(g, fleet, r)) !== Refusal.None) continue;
      const hand = shipsIn(taken.world, g).map((n, s) => 1 - n / Math.max(1, before[s]!));
      const copy = twin();
      let hours = 0;
      for (; hours < 720 && copy.world.seaBattles.some((q) => ids.some((f) => q.fleets.includes(f))); hours++) copy.step(1);
      const lost = shipsIn(copy.world, g).map((n, s) => 1 - n / Math.max(1, before[s]!));
      compared.push({ hand, left: lost, same: hand[0]! < hand[1]! === lost[0]! < lost[1]! });
      const side = (s: 0 | 1): string => `${g.sides[s].tag} ${before[s]} ships, lost by hand ${pc(hand[s]!)}, left to the game ${pc(lost[s]!)}`;
      console.log(`${g.date}: ${side(0)}; ${side(1)}; ${g.sides[r.winner].tag} won by hand in ${b.minute} minutes; ${hours} hours left to the game`);
    }
    if (world.tick >= until || compared.length >= top) break;
    sim.step(1, (w) => void (w.out.fires.length = 0));
  }
  const middle = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
  console.log(`${compared.length} sea battles: a side loses by hand ${pc(middle(compared.flatMap((c) => c.hand)))} of its ships in the middle, left to the game ${pc(middle(compared.flatMap((c) => c.left)))}; the same side loses more in ${compared.filter((c) => c.same).length}`);
}
if (compare) {
  if (process.argv.includes('--sea')) compareSeas(Number(arg('until', '0')), Number(arg('ships', '4')));
  else compareAll(Number(arg('until', '0')), Number(arg('men', '8000')));
  process.exit(0);
}
const before = stateHash(world.parts());
const all = gameBattles(world);
if (!json) console.log(`seed ${seed}, hour ${world.tick}: ${all.length} land battles`);
for (const { formation } of all.slice(0, top)) {
  const g = gameBattleOf(world, formation, names);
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
  console.log(`  /diorama.html${addressOf(sent(g))}`);
}
// The sea's battles (ADR-1292, ADR-1293): each with the address that opens the diorama's sea on it.
const seas = gameSeaBattles(world);
if (!json) console.log(`\n${seas.length} sea battles`);
for (const { fleet } of seas.slice(0, top)) {
  const g = gameSeaBattleOf(world, fleet, names);
  if (!g) continue;
  if (json) {
    console.log(JSON.stringify(g));
    continue;
  }
  const plan = seaPlanOf(g);
  const side = (s: 0 | 1): string => `${g.sides[s].nations.join('+')} ${g.sides[s].fleets.length} fleets, ${g.sides[s].fleets.reduce((n, f) => n + f.ships.length, 0)} ships`;
  console.log(`\n${g.date} ${g.hour}h at ${g.x},${g.y} (${g.lat}°)${g.place ? `, off ${g.place}` : ''}: the range ${g.range} km`);
  console.log(`  ${side(0)}\n  ${side(1)}${plan.skipped.length > 0 ? `\n  left out: ${plan.skipped.join(', ')}` : ''}`);
  console.log(`  /diorama.html${seaAddressOf(sent(g))}`);
}
if (stateHash(world.parts()) !== before) throw new Error('the world changed');
