// Critic run 92 (new): the headless state hash (decimal, as the page's sim.hash()) of 1938 SEED after HOURS, or of the replay
// from its yearly start of HEAD (critic/c92_starts/<year>.sav; 1938: from its first hour) after HOURS.
// Usage: npx tsx critic/scripts/c92_headHash.ts <1938|1938h> <seed|year> <hours>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../../tools/headless/assets';
const [scen, a, hoursS] = process.argv.slice(2);
const assets = loadAssets1938(SIZE_1938.w);
const s = scen === '1938h' ? new Sim({ scenario: '1938h', seed: SEED_1938H, assets }) : new Sim({ scenario: '1938', seed: Number(a), assets });
if (scen === '1938h' && a !== '1938') s.load(new Uint8Array(gunzipSync(readFileSync(`critic/c92_starts/${a}.sav`))));
// The page's games of the replay carry the second seed (`after`, 9 in the probe's URL): part of the state.
if (scen === '1938h') s.world.track!.afterSeed = 9;
s.step(Number(hoursS), (w) => { w.out.events.length = 0; w.out.fires.length = 0; });
console.log(scen, a, hoursS, s.hash());
