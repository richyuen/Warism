// Critic run 99 (R98-B2's fix, R359, checked by its facts, not by the edited checker): on landingInvariants 97109 (setup 3517, one group,
// orders 97109), hours 538 to 546: who controls and owns Foochow's port cell and Jiaxing's, landing 4's port and divisions each hour, and
// division 365's nearest port (transportsPort) each hour. The builder's account: 365 made landing 4 at Jiaxing in the hour Japan took
// Foochow, and the next hour the landing was Foochow's. Usage: npx tsx critic/scripts/c99_farPortTrace.ts [seed=97109] [from=538] [to=546]
import { landingBreaks } from '../../tests/helpers/landingInvariants';
import { transportsPort } from '../../src/sim/systems/amphibious';
import type { World } from '../../src/sim/world';
const seed = Number(process.argv[2] ?? 97109), from = Number(process.argv[3] ?? 538), to = Number(process.argv[4] ?? 546);
const rows: string[] = [];
const portIdx = (w: World, re: RegExp): number => w.ports.findIndex((p) => re.test(p.name));
const look = (w: World, tag: string): void => {
  if (w.tick < from || w.tick > to) return;
  const foo = portIdx(w, /^Foochow|^Fuzhou/i), jia = portIdx(w, /^Jiaxing/i);
  const cell = (i: number) => (i < 0 ? 'none' : `${w.ports[i]!.name}: owner ${w.cells.owner[w.ports[i]!.cell]} ctrl ${w.cells.controller[w.ports[i]!.cell]}`);
  const L = w.landings.get(4);
  const near = w.formations.has(365) ? transportsPort(w, 365, false) : -2;
  rows.push(`t${w.tick} ${tag} | ${cell(foo)} | ${cell(jia)} | landing4 ${L ? `port ${w.ports[L.port]!.name} state ${L.state} divs [${[...L.divisions.keys()]}]` : 'none'} | 365 nearest ${near >= 0 ? w.ports[near]!.name : near}`);
};
const breaks = landingBreaks({ seed, setup: 3517, days: 30, orders: seed, probeDays: [], groups: 1, hour: (w) => look(w, 'after') });
console.log(rows.join('\n'));
console.log('breaks:', JSON.stringify(breaks));
