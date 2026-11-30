// Critic run 94 (new): independent of the checker's `left` rule (loosened by R257c: `off`, `leftIt`): hour by hour, each land formation
// ashore on the ground of a foe its nation is held off from there (World.closed, stand), in spells of consecutive hours (any cells of that
// holder), outside the days of a stage between them as the game itself asks it. Counts by the spell's length, the longest, and those over
// 24 and 48 hours by nation and holder, with the share on a march. Usage: [SEED=n] npx tsx critic/scripts/c94_onFoe.ts <startsDir> <year> <years>
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { BorderAct, Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { dayOfIso } from '../../src/shared/calendar';
const [dir, yearS, yearsS] = process.argv.slice(2);
const year = Number(yearS), years = Number(yearsS ?? 1);
const sim = new Sim({ scenario: '1938h', seed: Number(process.env.SEED ?? SEED_1938H), assets: loadAssets1938(SIZE_1938.w) });
const base = dayOfIso('1938-01-01');
if (year !== 1938 && !process.env.SEED) sim.load(new Uint8Array(gunzipSync(readFileSync(`${dir}/${year}.sav`))));
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const t0 = (dayOfIso(`${year}-01-01`) - base) * 24, t1 = (dayOfIso(`${year + years}-01-01`) - base) * 24;
if (sim.tick < t0) sim.step(t0 - sim.tick, quiet);
const tag = (n: number): string => TAGS_1938H[n - 1] ?? `#${n}`;
interface Sp { n: number; h: number; hours: number; moving: number; since: number }
let cur = new Map<number, Sp>();
const ended: Sp[] = [];
while (sim.tick < t1) {
  sim.step(1, quiet);
  const w = sim.world, c = w.formations.cols, W = w.cells.w;
  const next = new Map<number, Sp>();
  if (w.steered) w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const n = c.nation[f]!, cell = Math.floor(c.y[f]!) * W + (((Math.floor(c.x[f]!) % W) + W) % W);
    const h = w.cells.controller[cell]!;
    if (h === 0 || h === n || !w.wars.atWar(n, h) || !w.closed(n, cell, h, cell, BorderAct.stand)) return;
    const was = cur.get(f);
    next.set(f, was && was.n === n && was.h === h ? { ...was, hours: was.hours + 1, moving: was.moving + c.moving[f]! } : { n, h, hours: 1, moving: c.moving[f]!, since: w.tick });
  });
  for (const [f, s] of cur) { const x = next.get(f); if (!x || x.since !== s.since) ended.push(s); }
  cur = next;
}
for (const s of cur.values()) ended.push(s);
const b = [0, 0, 0, 0, 0];
for (const s of ended) b[s.hours <= 1 ? 0 : s.hours <= 6 ? 1 : s.hours <= 24 ? 2 : s.hours <= 48 ? 3 : 4]!++;
const long = ended.filter((s) => s.hours > 24).sort((x, y) => y.hours - x.hours);
const by = new Map<string, number>();
for (const s of long) by.set(`${tag(s.n)} on ${tag(s.h)}`, (by.get(`${tag(s.n)} on ${tag(s.h)}`) ?? 0) + 1);
console.log(`${year} for ${years} y: ${ended.length} spells on a held foe's ground: 1 h ${b[0]}, 2-6 h ${b[1]}, 7-24 h ${b[2]}, 25-48 h ${b[3]}, over 48 h ${b[4]}; the longest ${long.slice(0, 6).map((s) => `${tag(s.n)} on ${tag(s.h)} ${s.hours} h from ${new Date(Date.UTC(1938, 0, 1) + s.since * 3600e3).toISOString().slice(0, 10)} (marching ${((100 * s.moving) / s.hours).toFixed(0)} %)`).join('; ')}`);
console.log(`   over 24 h: ${[...by].sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
console.log('done:');
