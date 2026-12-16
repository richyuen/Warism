// ROADMAP R373: the United States over 25 years of plain 1938, one seed: the wars it declared or was declared on, the
// days it was at war, its gold and income each five years, and the world's wars at each year's start.
// Usage: npx tsx tools/diag/usaWars.ts <seed> [years=25]
import { EventKind } from '../../src/shared/events';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../headless/assets';

const seed = Number(process.argv[2] ?? 99601);
const years = Number(process.argv[3] ?? 25);
const s = new Sim({ scenario: '1938', seed, assets: loadAssets1938(SIZE_1938.w) });
const w = s.world;
const USA = NATIONS_1938.findIndex((n) => n.tag === 'USA') + 1;
const tagOf = (n: number): string => NATIONS_1938[n - 1]?.tag ?? String(n);
const declared: string[] = [];
let daysAtWar = 0;
const worldWars: number[] = [];
for (let y = 0; y < years; y++) {
  worldWars.push(w.wars.list.length);
  for (let d = 0; d < 365; d++) {
    s.step(24, (wd) => {
      const ev = wd.out.events;
      for (let i = 0; i < ev.length; i += 6) {
        if (ev[i + 1] === EventKind.WarDeclared && (ev[i + 2] === USA || ev[i + 3] === USA)) declared.push(`y${y + 1} ${tagOf(ev[i + 2]!)} on ${tagOf(ev[i + 3]!)}`);
      }
      wd.out.events.length = 0;
      wd.out.fires.length = 0;
    });
    if (w.wars.list.some((x) => x.sides[0].includes(USA) || x.sides[1].includes(USA))) daysAtWar++;
  }
  if ((y + 1) % 5 === 0) console.log(`year ${y + 1}: gold ${Math.round(w.nations.cols.gold[USA]!)} aggression ${w.nations.cols.aggression[USA]} living ${w.nations.cols.living[USA]}`);
}
console.log(JSON.stringify({ seed, years, declared, daysAtWar, worldWarsAtYearStart: worldWars }));
