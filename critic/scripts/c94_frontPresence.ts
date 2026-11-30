// Critic run 94 (new): who stands on the Eastern Front of the replay (1938h, its own seed). On dates of 1941 to 1945, the front
// between the Soviet Union and the Axis in Europe (the Axis's cells beside a Soviet cell, the two at war): how many front
// cells, how many have an Axis (a Soviet) land formation within 100 and 200 km, how many formations and men of each side
// stand within 200 km of the front; and the Western and Italian fronts' Germans by theatre.
// Usage: npx tsx critic/scripts/c94_frontPresence.ts <startsDir> <year> <MM-DD,MM-DD...>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';

const [dir, yearS, datesS] = process.argv.slice(2);
const year = Number(yearS);
// SEED in the environment: another seed of the replay (headless only; the page always plays its own), from its first hour.
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
if (year !== 1938) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const SOV = id('SOV');
const base = dayOfIso('1938-01-01');
const km = (lo1: number, la1: number, lo2: number, la2: number): number => {
  const r = Math.PI / 180, a = Math.sin(((la2 - la1) * r) / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(((lo2 - lo1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};
for (const md of datesS!.split(',')) {
  const iso = md.length === 10 ? md : `${year}-${md}`;
  const tick = (dayOfIso(iso) - base) * 24 + 12;
  sim.step(tick - sim.tick, quiet);
  const w = sim.world, c = w.formations.cols, W = w.cells.w, H = w.cells.h, ctl = w.cells.controller;
  const front: { lo: number; la: number; n: number }[] = [];
  for (let cell = 0; cell < ctl.length; cell++) {
    const h = ctl[cell]!;
    if (h === 0 || h === SOV || !w.wars.atWar(h, SOV)) continue;
    const x = cell % W, y = Math.floor(cell / W);
    const nb = [cell - 1, cell + 1, cell - W, cell + W];
    if (!nb.some((k) => k >= 0 && k < ctl.length && ctl[k] === SOV)) continue;
    const [lo, la] = unproject((x + 0.5) / W, (y + 0.5) / H);
    if (la < 36 || lo < -12 || lo > 62) continue;
    front.push({ lo, la, n: h });
  }
  const forms: { side: 'ax' | 'sov'; lo: number; la: number; men: number; nation: number }[] = [];
  let gerAll = 0, gerMen = 0, axisAll = 0, axisMen = 0;
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const n = c.nation[f]!;
    const sov = n === SOV || w.wars.sameSide(n, SOV);
    const ax = !sov && w.wars.atWar(n, SOV);
    if (n === id('GER')) { gerAll++; gerMen += c.strength[f]!; }
    if (!sov && !ax) return;
    if (ax) { axisAll++; axisMen += c.strength[f]!; }
    const [lo, la] = unproject(c.x[f]! / W, c.y[f]! / H);
    forms.push({ side: sov ? 'sov' : 'ax', lo, la, men: c.strength[f]!, nation: n });
  });
  const near = (side: 'ax' | 'sov', d: number): number => front.filter((p) => forms.some((f) => f.side === side && Math.abs(f.la - p.la) < d / 100 && km(f.lo, f.la, p.lo, p.la) <= d)).length;
  const atFront = (side: 'ax' | 'sov', d: number): { n: number; men: number; by: Map<string, number> } => {
    const r = { n: 0, men: 0, by: new Map<string, number>() };
    for (const f of forms) if (f.side === side && front.some((p) => Math.abs(f.la - p.la) < d / 100 && km(f.lo, f.la, p.lo, p.la) <= d)) { r.n++; r.men += f.men; const t = TAGS_1938H[f.nation - 1]!; r.by.set(t, (r.by.get(t) ?? 0) + 1); }
    return r;
  };
  const a = atFront('ax', 200), s = atFront('sov', 200);
  const pc = (k: number): string => (front.length ? `${((100 * k) / front.length).toFixed(0)} %` : '-');
  console.log(`${iso}: front ${front.length} Axis cells; with an Axis formation within 100 km ${pc(near('ax', 100))}, 200 km ${pc(near('ax', 200))}; with a Soviet one ${pc(near('sov', 100))}, ${pc(near('sov', 200))}. Within 200 km of it: Axis ${a.n} formations ${Math.round(a.men / 1000)}k men (${[...a.by].map(([t, n]) => `${t} ${n}`).join(' ')}), Soviet ${s.n} ${Math.round(s.men / 1000)}k. All Germans on land ${gerAll} (${Math.round(gerMen / 1000)}k), Axis at war with the Soviets ${axisAll} (${Math.round(axisMen / 1000)}k)`);
}
console.log('done:');
