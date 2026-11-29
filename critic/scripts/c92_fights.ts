// Critic run 92 (new): how much of the Second World War the replay (1938h, its own seed) fights. Every 6 hours from
// 1 September 1939 to 2 September 1945: the land formations engaged (a formation's `engaged`), in the world and by theatre
// (Europe, North Africa and the Middle East, East Asia and the Pacific), the major battles, the land cells that changed
// holder that quarter day. Per year: the share of samples with any fight, with ten formations or more in one, the mean;
// the longest spells with none. Runs from tick 0, so it runs on any commit (copied into a worktree).
// Usage: npx tsx critic/scripts/c92_fights.ts [out.json]
import { writeFileSync } from 'node:fs';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';

const out = process.argv[2];
const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: loadAssets1938(SIZE_1938.w) });
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const base = dayOfIso('1938-01-01');
const from = (dayOfIso('1939-09-01') - base) * 24, to = (dayOfIso('1945-09-02') - base) * 24;
sim.step(from - sim.tick, quiet);
interface S { day: number; all: number; eu: number; na: number; as: number; majors: number; flips: number }
const rows: S[] = [];
let prev = sim.world.cells.controller.slice();
while (sim.tick < to) {
  sim.step(6, quiet);
  const w = sim.world, c = w.formations.cols, W = w.cells.w, H = w.cells.h;
  const s: S = { day: sim.tick / 24, all: 0, eu: 0, na: 0, as: 0, majors: w.battles.majors.length, flips: 0 };
  w.formations.forEach((f) => {
    if (!c.engaged[f] || w.rules?.templates[c.template[f]!]?.domain !== Domain.land) return;
    s.all++;
    const [lo, la] = unproject(c.x[f]! / W, c.y[f]! / H);
    if (la > 36 && lo > -12 && lo < 62) s.eu++;
    else if (la <= 37 && lo > -20 && lo < 62) s.na++;
    else if (lo > 62) s.as++;
  });
  const now = w.cells.controller;
  for (let i = 0; i < now.length; i++) if (now[i] !== prev[i]) s.flips++;
  prev = now.slice();
  rows.push(s);
}
const iso = (d: number): string => new Date(Date.UTC(1938, 0, 1) + d * 86400000).toISOString().slice(0, 10);
for (let y = 1939; y <= 1945; y++) {
  const r = rows.filter((x) => iso(x.day).startsWith(String(y)));
  const pct = (k: (x: S) => boolean): string => `${((100 * r.filter(k).length) / r.length).toFixed(0)} %`;
  const mean = (k: (x: S) => number): string => (r.reduce((a, x) => a + k(x), 0) / r.length).toFixed(1);
  console.log(`${y}: samples ${r.length}; any fight ${pct((x) => x.all > 0)}, >= 10 formations ${pct((x) => x.all >= 10)}, mean ${mean((x) => x.all)}; Europe any ${pct((x) => x.eu > 0)}, >= 10 ${pct((x) => x.eu >= 10)}, mean ${mean((x) => x.eu)}; Africa+ME any ${pct((x) => x.na > 0)}; Asia+Pacific any ${pct((x) => x.as > 0)}, mean ${mean((x) => x.as)}; a major battle ${pct((x) => x.majors > 0)}; cells flipped in all ${r.reduce((a, x) => a + x.flips, 0)}`);
}
// The longest spells with no land fight in the world, and in Europe.
for (const [name, k] of [['world', (x: S) => x.all], ['Europe', (x: S) => x.eu], ['Asia', (x: S) => x.as]] as const) {
  const spells: [number, number][] = [];
  let start = -1;
  rows.forEach((x, i) => { if (k(x) === 0) { if (start < 0) start = i; } else if (start >= 0) { spells.push([start, i - 1]); start = -1; } });
  if (start >= 0) spells.push([start, rows.length - 1]);
  spells.sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
  console.log(`longest spells with no fight, ${name}: ${spells.slice(0, 8).map(([a, b]) => `${iso(rows[a]!.day)} to ${iso(rows[b]!.day)} (${((b - a + 1) / 4).toFixed(0)} d)`).join('; ')}`);
}
if (out) writeFileSync(out, JSON.stringify(rows));
console.log('done:');
