// Critic run 99 (R98-B3's fix, R360, checked by its facts, not by the edited checker): the 1938 world with random diplomacy, seed 97003:
// the wars in the world before any hour is stepped (tick 0), and the WarDeclared events of the first hour and of day 1. The builder's
// account: NED's war on BRA is one the seed drew for the start (randomDiplomacy), told in the first hour's events.
// Usage: npx tsx critic/scripts/c99_startWars.ts [seed=97003]
import { Sim } from '../../src/sim/sim';
import { EventKind } from '../../src/shared/events';
import { SIZE_1938, NATIONS_1938 } from '../../src/sim/scenario1938';
import { assets1938 } from '../../tests/helpers/earth';
const seed = Number(process.argv[2] ?? 97003);
const tag = (n: number): string => NATIONS_1938[n - 1]?.tag ?? `#${n}`;
const s = new Sim({ scenario: '1938', seed, assets: assets1938(SIZE_1938.w), options: { diplomacy: 'random' } });
const w = s.world;
console.log(`tick ${w.tick}: wars ${w.wars.list.map((x) => `${x.id}:${x.sides[0].map(tag).join('+')} v ${x.sides[1].map(tag).join('+')}`).join(' | ')}`);
const start = new Set(w.wars.list.map((x) => x.id));
for (let h = 0; h < 24; h++) {
  s.step(1, () => undefined);
  const ev = w.out.events;
  for (let i = 0; i < ev.length; i += 6) if (ev[i + 1] === EventKind.WarDeclared) {
    const war = w.wars.list.find((x) => x.sides[0][0] === ev[i + 2] && x.sides[1][0] === ev[i + 3]);
    console.log(`t${w.tick} WarDeclared ${tag(ev[i + 2]!)} on ${tag(ev[i + 3]!)}: war ${war?.id} ${war && start.has(war.id) ? 'in the world at tick 0' : 'NEW'}`);
  }
  ev.length = 0; // the step keeps the events for a caller that takes them (Sim.step with a callback): cleared after each hour's read
}
