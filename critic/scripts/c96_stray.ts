// Critic run 96 (new; R94-N2's bar, R262): the stray patches of every nation's land in the replay at dates (tests/helpers/strayPatches.ts: owned
// cells joined by sides and corners, at most 40, not the nation's largest body, with another nation's land beside), from a yearly start of the
// own seed (or SEED from 1938). For each date: the nations with any, their patches and cells; the Soviet Union's by place.
// Usage: [SEED=n] npx tsx critic/scripts/c96_stray.ts <startsDir> <fromYear> <YYYY-MM-DD>...
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dayOfIso } from '../../src/shared/calendar';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import type { World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { strayPatches } from '../../tests/helpers/strayPatches';
const [dir, yS, ...dates] = process.argv.slice(2);
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (!process.env.SEED && yS !== '1938') sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${yS}.sav`))));
const q = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const base = dayOfIso('1938-01-01');
for (const d of dates) {
  const t = (dayOfIso(d) - base) * 24; if (sim.tick < t) sim.step(t - sim.tick, q);
  const w = sim.world, W = w.cells.w, H = w.cells.h; const rows: string[] = []; let all = 0;
  for (let n = 1; n <= TAGS_1938H.length; n++) {
    if (w.nations.cols.living[n] !== 1) continue;
    const p = strayPatches(w, n); if (!p.length) continue;
    const cells = p.reduce((s, x) => s + x.cells, 0); all += cells;
    rows.push(`${TAGS_1938H[n - 1]} ${p.length} patches ${cells} cells (${p.slice(0, 4).map((x) => { const [lo, la] = unproject(((x.at % W) + 0.5) / W, (Math.floor(x.at / W) + 0.5) / H); return `${x.cells} at ${la.toFixed(1)}N ${lo.toFixed(1)}E`; }).join(', ')})`);
  }
  console.log(`${d}: ${all} stray cells; ${rows.sort((a, b) => Number(b.split(' ')[3]) - Number(a.split(' ')[3])).slice(0, 12).join('; ')}`);
}
console.log(`hash ${sim.hash().toString(16)}`); console.log('done:');
