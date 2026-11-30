// Critic run 94 (new): invariant I2 off the builder's own cases: save -> load -> play on == played on, at hours of my own
// (not a year's first day, not 5 days), for 10, 30, 60 and 120 days. The replay (1938h) from a yearly start of HEAD
// (critic/c94_starts/<year>.sav), or a free world (1938 or random, seed) stepped FROM days first.
// Usage: npx tsx critic/scripts/c94_saveload.ts replay <year> <cases> <rngSeed>
//        npx tsx critic/scripts/c94_saveload.ts 1938|random <seed> <fromDay> <cases> <rngSeed> [heroes]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import type { World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';

const mode = process.argv[2]!;
const assets = loadAssets1938(SIZE_1938.w);
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const DAYS = [10, 30, 60, 120];
let rngS = 1;
const rnd = (): number => { rngS = (rngS + 0x6d2b79f5) >>> 0; let t = Math.imul(rngS ^ (rngS >>> 15), 1 | rngS); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
let make: () => Sim;
let main: Sim;
let cases: number;
let label: string;
if (mode === 'replay') {
  const year = Number(process.argv[3]);
  cases = Number(process.argv[4] ?? 6);
  rngS = Number(process.argv[5] ?? 92) >>> 0;
  label = `replay ${year}`;
  make = () => new Sim({ scenario: '1938h', seed: SEED_1938H, assets });
  main = make();
  if (year !== 1938) main.load(new Uint8Array(gunzipSync(readFileSync(`critic/c94_starts/${year}.sav`))));
} else {
  const seed = Number(process.argv[3]);
  const from = Number(process.argv[4] ?? 0);
  cases = Number(process.argv[5] ?? 6);
  rngS = Number(process.argv[6] ?? 92) >>> 0;
  const heroes = process.argv[7] === 'heroes';
  label = `${mode} ${seed} from day ${from}${heroes ? ' heroes' : ''}`;
  make = () => new Sim({ scenario: mode as '1938', seed, assets, ...(heroes ? { options: { heroes: 'on' } } : {}) } as never);
  main = make();
  main.step(from * 24, quiet);
}
const t0 = main.tick;
// The save hours: spread over a year, at hours of the day that are not 0.
const hours = Array.from({ length: cases }, (_, i) => Math.floor(((i + rnd()) / cases) * 8760)).map((h) => (h % 24 === 0 ? h + 1 + Math.floor(rnd() * 22) : h)).sort((a, b) => a - b);
interface Case { at: number; bytes: Uint8Array; h0: number; main: Map<number, number> }
const list: Case[] = [];
const end = t0 + Math.max(...hours) + DAYS[DAYS.length - 1]! * 24;
const wanted = new Map<number, Case[]>();
const saveAt = new Set(hours.map((h) => t0 + h));
const started = performance.now();
while (main.tick < end) {
  if (saveAt.has(main.tick)) {
    const c: Case = { at: main.tick, bytes: new Uint8Array(main.save()), h0: main.hash(), main: new Map() };
    list.push(c);
    for (const d of DAYS) { const k = main.tick + d * 24; if (!wanted.has(k)) wanted.set(k, []); wanted.get(k)!.push(c); }
  }
  const stops = [...saveAt, ...wanted.keys()].filter((k) => k > main.tick);
  const next = stops.length ? Math.min(...stops) : end;
  main.step(next - main.tick, quiet);
  for (const c of wanted.get(main.tick) ?? []) c.main.set((main.tick - c.at) / 24, main.hash());
}
let bad = 0;
for (const c of list) {
  const s = make();
  s.load(c.bytes);
  const res: string[] = [];
  if (s.hash() !== c.h0) res.push('hash after load differs');
  for (const d of DAYS) {
    s.step(c.at + d * 24 - s.tick, quiet);
    if (s.hash() !== c.main.get(d)) { res.push(`differs at ${d} d`); }
  }
  if (res.length) bad++;
  console.log(`${label}: saved at hour ${c.at} (+${c.at - t0}): ${res.length ? `BROKEN ${res.join('; ')}` : 'same at 10, 30, 60, 120 days'}`);
}
console.log(`${label}: ${bad} of ${list.length} cases broken, ${Math.round((performance.now() - started) / 1000)} s`);
console.log('done:');
