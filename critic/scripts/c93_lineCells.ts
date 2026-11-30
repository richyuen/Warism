// Critic run 93 (new): the Eastern Front's line of the replay at dates: the cells of the Axis (GER, ITA, ROM, HUN) beside Soviet-held land and
// those of the Soviets beside theirs: how many no supply network reaches (cells.supply 0), and how many lie in the north (56.5 N and above).
// Usage: [SEED=n] npx tsx critic/scripts/c93_lineCells.ts <startsDir> <YYYY-MM-DD,...>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { isLand } from '../../src/shared/terrain';
import { type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
const [dir, datesS] = process.argv.slice(2);
const dates = datesS!.split(',');
const year = Number(dates[0]!.slice(0, 4));
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (year !== 1938 && !process.env.SEED) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const T = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const axis = new Set(['GER', 'ITA', 'ROM', 'HUN'].map(T)), sov = T('SOV');
for (const iso of dates) {
  const t = (dayOfIso(iso) - dayOfIso('1938-01-01')) * 24 + 12;
  if (t > sim.tick) sim.step(t - sim.tick, quiet);
  const w = sim.world, W = w.cells.w, H = w.cells.h, ctl = w.cells.controller;
  const r = { ax: [0, 0, 0, 0], so: [0, 0, 0, 0] };
  for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x, h = ctl[k]!;
    if (!isLand(w.cells.terrain[k]!)) continue;
    const isA = axis.has(h), isS = h === sov;
    if (!isA && !isS) continue;
    const nb = [y * W + ((x + 1) % W), y * W + ((x + W - 1) % W), k - W, k + W];
    if (!nb.some((m) => isLand(w.cells.terrain[m]!) && (isA ? ctl[m] === sov : axis.has(ctl[m]!)))) continue;
    const la = unproject((x + 0.5) / W, (y + 0.5) / H)[1];
    const v = isA ? r.ax : r.so;
    v[0]++; if (w.cells.supply[k] === 0) v[1]++; if (la >= 56.5) { v[2]++; if (w.cells.supply[k] === 0) v[3]++; }
  }
  console.log(`${iso}: Axis line cells ${r.ax[0]}, off every network ${r.ax[1]}, in the north ${r.ax[2]} (off ${r.ax[3]}); Soviet line cells ${r.so[0]}, off ${r.so[1]}, in the north ${r.so[2]}`);
}
console.log('done:');
