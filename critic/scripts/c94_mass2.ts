// Critic run 94 (new): c94_mass's hour: the events of the hour (kind, the numbers), and the holders about the border before and after.
import { SIZE_1938, TAGS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../../tools/headless/assets';
import { EventKind } from '../../src/shared/events';
const s = new Sim({ scenario: '1938', seed: 94003, assets: loadAssets1938(SIZE_1938.w), options: { diplomacy: 'random' } } as never);
const q = (w: typeof s.world): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const tags = TAGS_1938 as readonly string[];
const pic = (): string => { const c = s.world.cells, W = c.w; let o = ''; for (let y = 238; y < 252; y++) { for (let x = 1155; x < 1172; x++) o += (tags[c.controller[y * W + x]! - 1] ?? '---') + ' '; o += '\n'; } return o; };
s.step(1200, q);
console.log(pic(), 'living POL', s.world.nations.cols.living[tags.indexOf('POL') + 1]);
const names = Object.fromEntries(Object.entries(EventKind).map(([k, v]) => [v as number, k]));
s.step(1, (w) => { const e = w.out.events; for (let i = 0; i < e.length; i += 6) console.log(names[e[i + 1]!], tags[e[i + 2]! - 1], tags[e[i + 3]! - 1]); q(w); });
console.log(pic(), 'living POL', s.world.nations.cols.living[tags.indexOf('POL') + 1]);
for (let d = 0; d < 20; d++) { s.step(24, (w) => { const e = w.out.events; for (let i = 0; i < e.length; i += 6) if (String(names[e[i + 1]!]).startsWith('Mass') && tags[e[i + 2]! - 1] === 'LIT') console.log('day', w.tick / 24, names[e[i + 1]!], tags[e[i + 3]! - 1]); q(w); }); }
console.log('massing later', JSON.stringify(s.world.massing.get(tags.indexOf('LIT') + 1) ?? null));
