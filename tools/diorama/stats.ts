/**
 * How the diorama's battles go between its two AIs (ADR-1269), for sizing its groups and its rules:
 *
 *     npx tsx tools/diorama/stats.ts [--battles 16] [--map ridge]
 *
 * For each kind of country: meeting battles (who wins, west or east), and a town held by each side in turn
 * against what comes for it there (how often its holder keeps it). Each battle on a field of its own seed.
 */
import { thinkSide } from '../../src/app/diorama/ai';
import { newBattle, stepBattle, takeEvents, type Plan } from '../../src/app/diorama/battle';
import { landOf, MAP_NAMES } from '../../src/app/diorama/maps';
import { ATTACK_GROUPS, BATTLE_GROUP, RESERVE_GROUP } from '../../src/app/diorama/rules';

const at = process.argv.indexOf('--battles');
const BATTLES = at >= 0 ? Math.max(2, Number(process.argv[at + 1]) || 16) : 16;
const LIMIT = 1200;

function run(map: string, seed: number, plan: Plan): { winner: 0 | 1 | null; hours: number; fell: boolean } {
  const b = newBattle(landOf(map, seed), ['FRA', 'GER'], BATTLE_GROUP, seed, plan);
  b.sides[0].ai = true;
  let fell = false;
  while (!b.over && b.hour < LIMIT) {
    thinkSide(b, 0);
    thinkSide(b, 1);
    stepBattle(b, 1);
    if (takeEvents(b).some((e) => e.type === 'town')) fell = true;
  }
  return { winner: b.over?.winner ?? null, hours: b.hour, fell };
}

const only = process.argv.indexOf('--map');
for (const map of MAP_NAMES) {
  if (only >= 0 && process.argv[only + 1] !== map) continue;
  const meet = [0, 0, 0];
  let meetHours = 0;
  const held = [0, 0, 0];
  let heldHours = 0;
  let fell = 0;
  for (let seed = 1; seed <= BATTLES; seed++) {
    const m = run(map, seed, {});
    meet[m.winner ?? 2]!++;
    meetHours += m.hours;
    const defender = (seed % 2) as 0 | 1;
    const h = run(map, seed, { defender, attack: ATTACK_GROUPS[map]!, reserve: RESERVE_GROUP });
    held[h.winner === null ? 2 : h.winner === defender ? 0 : 1]!++;
    heldHours += h.hours;
    if (h.fell) fell++;
  }
  console.log(`${map}: meeting, west ${meet[0]} east ${meet[1]} unended ${meet[2]}, ${Math.round(meetHours / BATTLES)} hours a battle`);
  console.log(`${map}: a town held, its holder ${held[0]} the attacker ${held[1]} unended ${held[2]}, the town taken in ${fell}, ${Math.round(heldHours / BATTLES)} hours a battle`);
}
