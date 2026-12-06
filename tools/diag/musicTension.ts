/**
 * ROADMAP R297 (ADR-1220): the music's tension over a run, as the game hears it. Each day the land of the nations at war
 * over `TENSION_FULL` (`tensionOf`), eased over a month (`easeTension`); printed as each year's mean, least and most, with the
 * share of the land in a war fought within ten days beside it (`WarsFought`, the first measure's), and drawn as an SVG of the
 * tension and each layer's level by day.
 *
 * R298 (ADR-1221): with a nation played (`player`: a 1938 tag, an id, or `first`, the first living nation), the tension
 * heard is that nation's (`playerTension`: its wars, the fronts the game draws for it, its men), its world's beside it. The
 * run is the AI's: the nation is set as played only while its fronts are read, so its course is the watched one's.
 *
 * Usage: npx tsx tools/diag/musicTension.ts [1938h|1938|random] [seed] [years] [out.svg] [player]
 *   1938h: the replay (its seed by default) from 1938; 1938: the 1938 world free; random: a random world of 60 nations.
 */
import { writeFileSync } from 'node:fs';
import { dateOfTick } from '../../src/shared/calendar';
import { easeTension, layerLevels, MUSIC_LAYERS, playerTension, TENSION_FULL, tensionOf } from '../../src/shared/music';
import { playerFronts } from '../../src/sim/ai/frontOrders';
import { landStandings } from '../../src/sim/landArea';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { warsWithBattle } from '../../src/sim/systems/warBattle';
import type { World } from '../../src/sim/world';
import { WarsFought } from '../../src/worker/warsFought';
import { loadAssets1938 } from '../headless/assets';

const scenario = (process.argv[2] ?? '1938h') as '1938h' | '1938' | 'random';
const seed = Number(process.argv[3] || (scenario === '1938h' ? SEED_1938H : 7));
const years = Number(process.argv[4] ?? (scenario === '1938h' ? 54 : 20));
const who = process.argv[6] ?? '';
const out = process.argv[5] || `.cache/musicTension_${scenario}_${seed}${who ? '_' + who : ''}.svg`;

const sim = new Sim({ scenario, seed, assets: loadAssets1938(SIZE_1938.w), options: scenario === 'random' ? { nations: 60 } : {} });
const fought = new WarsFought();
const player = ((): number => {
  if (!who) return 0;
  if (/^\d+$/.test(who)) return Number(who);
  if (who === 'first') {
    let first = 0;
    sim.world.nations.forEach((id) => {
      if (first === 0 && sim.world.nations.cols.living[id] === 1) first = id;
    });
    return first;
  }
  const i = NATIONS_1938.findIndex((n) => n.tag === who);
  if (i < 0) throw new Error(`no nation ${who}`);
  return i + 1;
})();

/** The share of the living nations' land in a war with a battle in the last ten days (R297's first measure, beside it). */
let foughtShare = 0;
/** The world's tension now, beside the played nation's (R298). */
let worldNow = 0;
/** The tension of `world` now, as `Sound.onStats` reads a statistics message. */
function raw(world: World): number {
  const nc = world.nations.cols;
  const land = landStandings(world);
  const men = new Map<number, number>();
  world.formations.forEach((f) => men.set(world.formations.cols.nation[f]!, (men.get(world.formations.cols.nation[f]!) ?? 0) + world.formations.cols.strength[f]!));
  const nations: { id: number; landShare: number; men: number }[] = [];
  world.nations.forEach((id) => {
    if (nc.living[id] === 1) nations.push({ id, landShare: land.area[id]! / Math.max(1, land.owned), men: men.get(id) ?? 0 });
  });
  const ids = world.wars.list.map((w) => w.id);
  const f = fought.of(world, ids, warsWithBattle(world));
  const wars = world.wars.list.map((w) => ({ attackers: w.sides[0], defenders: w.sides[1], fought: f.has(w.id) }));
  foughtShare = tensionOf(nations, wars.filter((w) => w.fought)) * TENSION_FULL;
  worldNow = tensionOf(nations, wars);
  if (player === 0) return worldNow;
  const was = world.settings.player;
  world.settings.player = player;
  const fronts = playerFronts(world);
  world.settings.player = was;
  return playerTension(player, nations, wars, fronts, worldNow) ?? worldNow;
}

const days: { tick: number; raw: number; t: number; fought: number; world: number }[] = [];
let t = raw(sim.world);
days.push({ tick: sim.world.tick, raw: t, t, fought: foughtShare, world: worldNow });
const end = years * 365;
const started = Date.now();
for (let d = 1; d <= end; d++) {
  sim.step(24);
  const r = raw(sim.world);
  t = easeTension(t, r, 24);
  days.push({ tick: sim.world.tick, raw: r, t, fought: foughtShare, world: worldNow });
  if (d % 365 === 0) process.stderr.write(`${scenario} ${seed}: year ${d / 365} of ${years}, ${((Date.now() - started) / 1000).toFixed(0)} s\n`);
}

const year = (tick: number): number => dateOfTick(sim.world.startDay, tick).year;
const byYear = new Map<number, number[]>();
const foughtByYear = new Map<number, number[]>();
const worldByYear = new Map<number, number[]>();
for (const x of days) {
  byYear.set(year(x.tick), [...(byYear.get(year(x.tick)) ?? []), x.t]);
  foughtByYear.set(year(x.tick), [...(foughtByYear.get(year(x.tick)) ?? []), x.fought]);
  worldByYear.set(year(x.tick), [...(worldByYear.get(year(x.tick)) ?? []), x.world]);
}
const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;
const lines = [`${scenario} seed ${seed}${player ? `, ${who} (${player}) played` : ''}: the music's tension by year (mean, least, most; the layers at the mean)`];
for (const [y, v] of byYear) {
  const m = v.reduce((a, b) => a + b, 0) / v.length;
  const l = layerLevels(m);
  // R304: the days the war layer is the loudest (a mean of the tension hides one that flips between the crisis and the war).
  const warLeads = v.filter((x) => layerLevels(x).war > layerLevels(x).crisis).length / v.length;
  lines.push(`${y}: ${m.toFixed(2)} (${Math.min(...v).toFixed(2)} to ${Math.max(...v).toFixed(2)})  peace ${l.peace.toFixed(2)} crisis ${l.crisis.toFixed(2)} war ${l.war.toFixed(2)}; war loudest ${(warLeads * 100).toFixed(0)} % of days; land in a war fought within ten days ${mean(foughtByYear.get(y)!).toFixed(2)}${player ? `; the world's ${mean(worldByYear.get(y)!).toFixed(2)}` : ''}`);
}
process.stdout.write(lines.join('\n') + '\n');

// The drawing: the tension (black) and each layer's level (peace green, crisis amber, war red) by day, a line a year.
const W = 1200;
const H = 360;
const M = { l: 44, r: 12, t: 28, b: 30 };
const x = (i: number): number => M.l + (i / Math.max(1, days.length - 1)) * (W - M.l - M.r);
const y = (v: number): number => M.t + (1 - v) * (H - M.t - M.b);
const path = (f: (d: (typeof days)[number]) => number): string => days.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(f(d)).toFixed(1)}`).join('');
const colour: Record<string, string> = { peace: '#3a8f4a', crisis: '#d08a12', war: '#c62f1c' };
const ticks: string[] = [];
let last = -1;
days.forEach((d, i) => {
  const yr = year(d.tick);
  if (yr !== last) {
    last = yr;
    ticks.push(`<line x1="${x(i)}" y1="${M.t}" x2="${x(i)}" y2="${H - M.b}" stroke="#ddd"/>`);
    if ((yr % (years > 25 ? 5 : 2)) === 0) ticks.push(`<text x="${x(i) + 2}" y="${H - 12}" font-size="12">${yr}</text>`);
  }
});
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="sans-serif">
<rect width="${W}" height="${H}" fill="#fff"/>
<text x="${M.l}" y="18" font-size="14">${scenario} seed ${seed}${player ? `, ${who} played` : ''}: the music's tension (black) and its layers (peace green, crisis amber, war red)</text>
${ticks.join('\n')}
${[0, 0.5, 1].map((v) => `<line x1="${M.l}" y1="${y(v)}" x2="${W - M.r}" y2="${y(v)}" stroke="#bbb"/><text x="6" y="${y(v) + 4}" font-size="12">${v}</text>`).join('\n')}
<path d="${path((d) => d.raw)}" fill="none" stroke="#999" stroke-width="0.6"/>
${player ? `<path d="${path((d) => d.world)}" fill="none" stroke="#3060c0" stroke-width="1" stroke-dasharray="4 3"/>` : ''}
${MUSIC_LAYERS.map((k) => `<path d="${path((d) => layerLevels(d.t)[k])}" fill="none" stroke="${colour[k]}" stroke-width="1.4"/>`).join('\n')}
<path d="${path((d) => d.t)}" fill="none" stroke="#000" stroke-width="2"/>
</svg>`;
writeFileSync(out, svg);
process.stderr.write(`wrote ${out}\n`);
