/**
 * How the diorama's battles go between its two AIs (ADR-1269), for sizing its groups and its rules:
 *
 *     npx tsx tools/diorama/stats.ts [--battles 16] [--map ridge] [--weather fog] [--town]
 *
 * For each kind of country: meeting battles (who wins, west or east), and a town held by each side in turn
 * against what comes for it there (how often its holder keeps it; `--town`: these alone). Each battle on a field of
 * its own seed, in the weather named (clear with none).
 */
import { thinkSide } from '../../src/app/diorama/ai';
import { living, newBattle, stepBattle, takeEvents, type Plan } from '../../src/app/diorama/battle';
import { ALL_MAPS, landingOf, landOf } from '../../src/app/diorama/maps';
import { fieldForces, parseForces, parseWings } from '../../src/app/diorama/forces';
import { ATTACK_GROUPS, BATTLE_GROUP, LIMIT_HOURS, RESERVE_GROUP, STALL_HOURS, WEATHERS, type Weather } from '../../src/app/diorama/rules';

const at = process.argv.indexOf('--battles');
const BATTLES = at >= 0 ? Math.max(2, Number(process.argv[at + 1]) || 16) : 16;
const LIMIT = 1200;
/** The town battles alone. */
const TOWN_ONLY = process.argv.includes('--town');
const named = process.argv[process.argv.indexOf('--weather') + 1] as Weather;
const weather: Weather = process.argv.includes('--weather') && WEATHERS.includes(named) ? named : 'clear';

/** Battles the day's limit ended, and attacks given up with no shot fired for `STALL_HOURS`: not fought out. */
let limited = 0;
let stalled = 0;

function run(map: string, seed: number, plan: Plan): { winner: 0 | 1 | null; hours: number; fell: boolean } {
  const b = newBattle(landOf(map, seed, plan.defender === 0), ['FRA', 'GER'], BATTLE_GROUP, seed, { ...plan, weather, landing: landingOf(map, plan.defender) });
  b.sides[0].ai = true;
  let fell = false;
  while (!b.over && b.hour < LIMIT) {
    thinkSide(b, 0);
    thinkSide(b, 1);
    stepBattle(b, 1);
    for (const e of takeEvents(b)) {
      if (e.type === 'town') fell = true;
      if (e.type === 'airfight') {
        air.fights++;
        // By the side named first, whichever end of the field it has.
        const flip = plan.defender === 1;
        air.shot[0]! += e.lost[flip ? 1 : 0];
        air.shot[1]! += e.lost[flip ? 0 : 1];
        air.off += e.brokeOff[0] + e.brokeOff[1];
      }
      if (e.type === 'air') {
        air.passes++;
        air.lost += e.lost;
        air.off += e.brokeOff;
        air.men += e.hits.reduce((sum, h) => sum + h.men, 0);
      }
    }
  }
  if (!b.over) {
    const left = (s: 0 | 1): string => living(b, s).map((e) => e.rule.id).sort().join(' ');
    console.log(`  unended: ${map} seed ${seed}${plan.defender === undefined ? '' : `, held by ${plan.defender}`}: last shot at ${Math.round(b.lastFire)}, west [${left(0)}], east [${left(1)}]`);
  }
  if (b.over && b.over.hour >= LIMIT_HOURS - 1) {
    limited++;
    console.log(`  ended by the limit: ${map} seed ${seed}${plan.defender === undefined ? '' : `, held by ${plan.defender}`}`);
  }
  else if (b.over && plan.defender !== undefined && b.over.winner === plan.defender && b.over.hour - b.lastFire >= STALL_HOURS - 1) {
    stalled++;
    console.log(`  given up, no shot fired for ${STALL_HOURS} hours: ${map} seed ${seed}, held by ${plan.defender}`);
  }
  return { winner: b.over?.winner ?? null, hours: b.hour, fell };
}

/** Forces in place of the groups: `--forces "infantry_div*2:panzer_div"` (west:east; in a town battle the first holds). */
const forcesAt = process.argv.indexOf('--forces');
const forcesText = forcesAt >= 0 ? (process.argv[forcesAt + 1] ?? '').split(':') : null;
const FORCES = forcesText ? ([parseForces(forcesText[0]!, 1), parseForces(forcesText[1]!, 101)] as const) : null;
if (FORCES) {
  const f = fieldForces(FORCES);
  console.log(`forces: a ball stands for ${f.scale} elements; ${f.balls[0].length} balls against ${f.balls[1].length}`);
}

/** Wings over the battle: `--air "close_support_group*2:"` (west's:east's, either may be empty). */
const airAt = process.argv.indexOf('--air');
const airText = airAt >= 0 ? (process.argv[airAt + 1] ?? ':').split(':') : null;
const AIR = airText ? ([airText[0] ? parseWings(airText[0], 1) : [], airText[1] ? parseWings(airText[1], 101) : []] as const) : null;
/** Aircraft that came, were lost, and men the bombs took, over all the battles. */
const air = { passes: 0, lost: 0, men: 0, off: 0, fights: 0, shot: [0, 0] };

const only = process.argv.indexOf('--map');
// A set piece is fought when it is named: its meeting is no fair fight, and is not counted with the fair kinds'.
for (const map of ALL_MAPS) {
  if (only >= 0 ? process.argv[only + 1] !== map : landingOf(map, 0) !== null) continue;
  const meet = [0, 0, 0];
  let meetHours = 0;
  const held = [0, 0, 0];
  let heldHours = 0;
  let fell = 0;
  for (let seed = 1; seed <= BATTLES; seed++) {
    if (!TOWN_ONLY) {
      const m = run(map, seed, { ...(FORCES ? { forces: FORCES } : {}), ...(AIR ? { air: AIR } : {}) });
      meet[m.winner ?? 2]!++;
      meetHours += m.hours;
    }
    // With forces the first named holds the town in every battle, and is fielded on the side that holds.
    const defender = (seed % 2) as 0 | 1;
    const h = run(map, seed, { defender, attack: ATTACK_GROUPS[map]!, reserve: RESERVE_GROUP, ...(FORCES ? { forces: defender === 0 ? FORCES : ([FORCES[1], FORCES[0]] as const) } : {}), ...(AIR ? { air: defender === 0 ? AIR : ([AIR[1], AIR[0]] as const) } : {}) });
    held[h.winner === null ? 2 : h.winner === defender ? 0 : 1]!++;
    heldHours += h.hours;
    if (h.fell) fell++;
  }
  if (!TOWN_ONLY) console.log(`${map} (${weather}): meeting, west ${meet[0]} east ${meet[1]} unended ${meet[2]}, ${Math.round(meetHours / BATTLES)} hours a battle`);
  console.log(`${map} (${weather}): a town held, its holder ${held[0]} the attacker ${held[1]} unended ${held[2]}, the town taken in ${fell}, ${Math.round(heldHours / BATTLES)} hours a battle`);
}
console.log(`ended by the limit: ${limited}; attacks given up with no shot fired: ${stalled}`);
if (AIR) console.log(`the air: ${air.passes} passes, ${Math.round(air.men)} men to the bombs, ${air.lost.toFixed(1)} aircraft to the ground's fire, ${air.off} wings turned home; ${air.fights} fights in the air, ${air.shot[0]!.toFixed(1)} and ${air.shot[1]!.toFixed(1)} aircraft lost in them`);
