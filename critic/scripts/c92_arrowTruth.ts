// Critic run 92 (new): do the bold arrows (the worker's `advancing`) tell the truth? Headless, hour by hour for DAYS days from
// FROM, in a free world (1938, seed) or the replay from a yearly start of HEAD:
//   flicker  an advance's flag off and on again within 24 hours (a spell broken by a gap of 1 to 23 h), per 100 formation-days;
//   taken    of the spells of 6 h or more, how many see the cell they press on change to a holder of their side (or leave the
//            foe's hands) within 72 h of the spell's start; how many last 7 days and more with no cell taken anywhere within 2 cells;
//   covered  of the land cells that changed hands by fighting (an enemy at war took it), how many had a bold arrow of the taker's
//            side pressing within 2 cells of it in the 24 hours before.
// Usage: npx tsx critic/scripts/c92_arrowTruth.ts free <seed> <fromDay> <days>
//        npx tsx critic/scripts/c92_arrowTruth.ts replay <year> <fromDayOfYear> <days>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import type { World } from '../../src/sim/world';
import { advancing } from '../../src/worker/advancing';
import { loadAssets1938 } from '../../tools/headless/assets';

const [mode, aS, fromS, daysS] = process.argv.slice(2);
const assets = loadAssets1938(SIZE_1938.w);
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const sim = mode === 'replay' ? new Sim({ scenario: '1938h', seed: SEED_1938H, assets }) : new Sim({ scenario: '1938', seed: Number(aS), assets });
if (mode === 'replay') sim.load(new Uint8Array(gunzipSync(readFileSync(`critic/c92_starts/${aS}.sav`))));
sim.step(Number(fromS) * 24, quiet);
const DAYS = Number(daysS);
const KM = 19.57;
interface Spell { id: number; nation: number; start: number; last: number; cell: number; cells: Set<number>; done: boolean }
const live = new Map<number, Spell>();
const ended: Spell[] = [];
const lastSeen = new Map<number, number>();
let flickers = 0, formHours = 0;
const flips: { cell: number; by: number; from: number; t: number }[] = [];
const pressed: { t: number; cell: number; nation: number }[] = [];
let prev = sim.world.cells.controller.slice();
const t0 = sim.tick;
for (let h = 0; h < DAYS * 24; h++) {
  const w = sim.world;
  const ids: number[] = [];
  w.formations.forEach((f) => ids.push(f));
  const adv = advancing(w, ids, KM);
  formHours += adv.size;
  for (const [id, cell] of adv) {
    pressed.push({ t: w.tick, cell, nation: w.formations.cols.nation[id]! });
    const s = live.get(id);
    if (s) { s.last = w.tick; s.cells.add(cell); continue; }
    const was = lastSeen.get(id);
    if (was !== undefined && w.tick - was < 24) flickers++;
    live.set(id, { id, nation: w.formations.cols.nation[id]!, start: w.tick, last: w.tick, cell, cells: new Set([cell]), done: false });
  }
  for (const [id, s] of [...live]) if (!adv.has(id)) { live.delete(id); ended.push(s); lastSeen.set(id, s.last); }
  for (const id of adv.keys()) lastSeen.set(id, w.tick);
  sim.step(1, quiet);
  const now = sim.world.cells.controller;
  for (let i = 0; i < now.length; i++) if (now[i] !== prev[i] && prev[i] !== 0 && now[i] !== 0 && sim.world.wars.atWar(prev[i]!, now[i]!)) flips.push({ cell: i, by: now[i]!, from: prev[i]!, t: sim.tick });
  prev = now.slice();
}
for (const s of live.values()) ended.push(s);
const W = sim.world.cells.w;
const near = (a: number, b: number, d: number): boolean => { let dx = Math.abs((a % W) - (b % W)); if (dx > W / 2) dx = W - dx; return Math.max(dx, Math.abs(Math.floor(a / W) - Math.floor(b / W))) <= d; };
const wars = sim.world.wars;
const spells = ended.filter((s) => s.last - s.start >= 5);
let taken = 0, long = 0;
for (const s of spells) {
  if (flips.some((f) => s.cells.has(f.cell) && (f.by === s.nation || wars.sameSide(f.by, s.nation)) && f.t >= s.start && f.t <= s.start + 72)) taken++;
  if (s.last - s.start >= 24 * 7 && !flips.some((f) => near(f.cell, s.cell, 2) && f.t >= s.start && f.t <= s.last)) long++;
}
let covered = 0;
for (const f of flips) if (pressed.some((p) => p.t <= f.t && p.t >= f.t - 24 && (p.nation === f.by || wars.sameSide(p.nation, f.by)) && near(p.cell, f.cell, 2))) covered++;
console.log(`${mode} ${aS} from +${fromS} d, ${DAYS} d: advance formation-days ${(formHours / 24).toFixed(0)}, spells ${ended.length} (${spells.length} of 6 h or more); flickers ${flickers} (${((100 * flickers) / Math.max(1, formHours / 24)).toFixed(1)} per 100 formation-days); spells whose cell was taken within 72 h ${taken} of ${spells.length} (${((100 * taken) / Math.max(1, spells.length)).toFixed(0)} %); spells of 7 days with no cell taken within 2 cells ${long}; cells taken by fighting ${flips.length}, with a bold arrow of the taker's side within 2 cells in the 24 h before ${covered} (${((100 * covered) / Math.max(1, flips.length)).toFixed(0)} %); ticks ${t0} to ${sim.tick}`);
console.log('done:');
