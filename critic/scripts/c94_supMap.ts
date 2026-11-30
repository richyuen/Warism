// Critic run 94 (new): a character map of who holds the ground and whether a supply network reaches it, with the land formations
// on it, of a box of the replay at a date. Letters: the holder's first letter, upper case on its bloc's or a partner's network, lower
// case off any; '~' water, '.' nobody's land; a digit instead: that many land formations of the Axis stand in the cell (9 = 9 or more),
// '#': unfed ones only (supply under 0.05).
// Usage: [SEED=n] npx tsx critic/scripts/c94_supMap.ts <startsDir> <YYYY-MM-DD> <lon0> <lon1> <lat0> <lat1>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { project, unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { isLand } from '../../src/shared/terrain';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
const [dir, iso, a, b, c0, d] = process.argv.slice(2);
const year = Number(iso!.slice(0, 4));
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (year !== 1938 && !process.env.SEED) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const t = (dayOfIso(iso!) - dayOfIso('1938-01-01')) * 24 + 12;
if (t > sim.tick) sim.step(t - sim.tick, quiet);
const w = sim.world, c = w.formations.cols, W = w.cells.w, H = w.cells.h;
const p0 = project(Number(a), Number(d)), p1 = project(Number(b), Number(c0));
const x0 = Math.floor(p0[0] * W), x1 = Math.floor(p1[0] * W), y0 = Math.floor(p0[1] * H), y1 = Math.floor(p1[1] * H);
const forms = new Map<number, { n: number; fed: number; who: Map<string, number>; men: number }>();
w.formations.forEach((f) => {
  if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
  const cell = Math.floor(c.y[f]!) * W + (((Math.floor(c.x[f]!) % W) + W) % W);
  const r = forms.get(cell) ?? forms.set(cell, { n: 0, fed: 0, who: new Map(), men: 0 }).get(cell)!;
  r.n++; r.men += c.strength[f]!; if (c.supply[f]! >= 0.05) r.fed++;
  const t2 = TAGS_1938H[c.nation[f]! - 1]!; r.who.set(t2, (r.who.get(t2) ?? 0) + 1);
});
console.log(`${iso} noon, columns ${x0}..${x1}, rows ${y0}..${y1}; lon ${a}..${b}, lat ${d} (top) to ${c0}`);
for (let y = y0; y <= y1; y++) {
  let s = '';
  for (let x = x0; x <= x1; x++) {
    const k = y * W + x;
    if (!isLand(w.cells.terrain[k]!)) { s += '~'; continue; }
    const f = forms.get(k);
    const h = w.cells.controller[k]!;
    if (f && process.env.FORMS !== '0') { s += f.fed === 0 ? '#' : f.n > 9 ? '9' : String(f.n); continue; }
    if (h === 0) { s += '.'; continue; }
    const ch = TAGS_1938H[h - 1]![0]!;
    s += w.cells.supply[k] !== 0 ? ch : ch.toLowerCase();
  }
  const [, la] = unproject(0, (y + 0.5) / H);
  console.log(`${la.toFixed(1).padStart(5)} ${s}`);
}
