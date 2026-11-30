/**
 * ROADMAP R263: one run of the historical replay (1938h) from 1 January 1938 to 1 January 1946 on SEED, its figures as
 * JSON to OUT: the great fronts on dates, the great powers' men, the men lost unfed and in no fight. Bundled by
 * `replayProof.ts` against the working tree or a past commit's, so it imports only what the sim had at the last releases.
 */
import { writeFileSync } from 'node:fs';
import { dayOfIso } from '../../src/shared/calendar';
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../headless/assets';

const seed = Number(process.env.SEED);
const sim = new Sim({ scenario: '1938h', seed, assets: loadAssets1938(SIZE_1938.w) });
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};
const day0 = dayOfIso('1938-01-01');
const tickOf = (iso: string, hour = 0): number => (dayOfIso(iso) - day0) * 24 + hour;
const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
const tag = (n: number): string => TAGS_1938H[n - 1] ?? `#${n}`;
const W = sim.world.cells.w;
const H = sim.world.cells.h;
const figures: Record<string, number> = {};

/** A front: the land of nations at war with `foes[0]` beside land of `foes`, in the box [west, east, south, north]. */
interface Front {
  name: string;
  sides: [string, string];
  foes: string[];
  box: [number, number, number, number];
  dates: string[];
}
const FRONTS: Front[] = [
  // The box and the side's ground as critic run 92's count of R92-B1 (c92_frontPresence.ts), its dates of 1944 among these.
  {
    name: 'Eastern Front',
    sides: ['Axis', 'Soviet'],
    foes: ['SOV'],
    box: [-12, 62, 36, 90],
    dates: ['1941-12-15', '1942-07-01', '1942-11-01', '1943-04-15', '1943-07-01', '1944-01-15', '1944-06-15', '1944-07-01', '1944-10-01', '1945-01-20', '1945-03-20'],
  },
  { name: 'Western Front', sides: ['Axis', 'Allied'], foes: ['ENG', 'USA', 'FRA'], box: [-6, 16, 46.5, 56], dates: ['1944-07-01', '1944-10-01', '1945-01-20', '1945-03-20'] },
  { name: 'Italian Front', sides: ['Axis', 'Allied'], foes: ['ENG', 'USA', 'FRA'], box: [8, 19, 36, 45.5], dates: ['1944-01-15', '1944-07-01', '1944-10-01', '1945-03-20'] },
  { name: 'China Front', sides: ['Japanese', 'Chinese'], foes: ['CHI', 'CCP'], box: [95, 125, 18, 45], dates: ['1940-07-01', '1942-07-01', '1944-07-01', '1945-03-20'] },
];
const POWERS = ['GER', 'SOV', 'ENG', 'USA', 'FRA', 'ITA', 'JAP', 'CHI'];

const RAD = Math.PI / 180;
const km = (lo1: number, la1: number, lo2: number, la2: number): number => {
  const a = Math.sin(((la2 - la1) * RAD) / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin(((lo2 - lo1) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};

function readFront(fr: Front, date: string): void {
  const w = sim.world;
  const c = w.formations.cols;
  const ctl = w.cells.controller;
  const lead = id(fr.foes[0]!);
  const foes = new Set(fr.foes.map(id));
  const line: { lo: number; la: number }[] = [];
  for (let k = 0; k < ctl.length; k++) {
    const h = ctl[k]!;
    if (h === 0 || foes.has(h) || !w.wars.atWar(h, lead)) continue;
    if (![k - 1, k + 1, k - W, k + W].some((m) => m >= 0 && m < ctl.length && foes.has(ctl[m]!) && w.wars.atWar(h, ctl[m]!))) continue;
    const [lo, la] = unproject(((k % W) + 0.5) / W, (Math.floor(k / W) + 0.5) / H);
    if (lo >= fr.box[0] && lo <= fr.box[1] && la >= fr.box[2] && la <= fr.box[3]) line.push({ lo, la });
  }
  const forms: { side: 0 | 1; lo: number; la: number; men: number }[] = [];
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const n = c.nation[f]!;
    const foe = foes.has(n) || w.wars.sameSide(n, lead);
    if (!foe && !w.wars.atWar(n, lead)) return;
    const [lo, la] = unproject((((c.x[f]! % W) + W) % W) / W, c.y[f]! / H);
    forms.push({ side: foe ? 1 : 0, lo, la, men: c.strength[f]! });
  });
  const beside = (a: { lo: number; la: number }, b: { lo: number; la: number }, d: number): boolean => Math.abs(a.la - b.la) < d / 100 && km(a.lo, a.la, b.lo, b.la) <= d;
  const at = `${fr.name}, ${date}`;
  figures[`${at}: line cells`] = line.length;
  for (const side of [0, 1] as const) {
    const of = forms.filter((f) => f.side === side);
    for (const d of [100, 200])
      figures[`${at}: ${fr.sides[side]} share of the line within ${d} km, %`] = line.length ? Math.round((100 * line.filter((p) => of.some((f) => beside(f, p, d))).length) / line.length) : 0;
    figures[`${at}: ${fr.sides[side]} men within 200 km`] = Math.round(of.filter((f) => line.some((p) => beside(f, p, 200))).reduce((t, f) => t + f.men, 0));
  }
}

function readPowers(date: string): void {
  const c = sim.world.formations.cols;
  const men = new Map<number, number>();
  sim.world.formations.forEach((f) => {
    if (sim.world.rules?.templates[c.template[f]!]?.domain === Domain.land) men.set(c.nation[f]!, (men.get(c.nation[f]!) ?? 0) + c.strength[f]!);
  });
  for (const p of POWERS) figures[`Army, ${date}: ${p} men`] = Math.round(men.get(id(p)) ?? 0);
}

const looks: { tick: number; read: () => void }[] = [];
for (const fr of FRONTS) for (const d of fr.dates) looks.push({ tick: tickOf(d, 12), read: () => readFront(fr, d) });
for (let y = 1939; y <= 1946; y++) for (const d of [`${y}-01-01`, `${y}-07-01`]) if (d <= '1946-01-01') looks.push({ tick: tickOf(d), read: () => readPowers(d) });
looks.sort((a, b) => a.tick - b.tick);

// Every 6 hours, as critic run 93's count (c93_hunger.ts): the men a land formation ashore lost since the look before
// are hunger's where both looks find it unfed and in no fight.
const UNFED = 0.05;
interface Last {
  nation: number;
  men: number;
  unfed: boolean;
  engaged: boolean;
}
let last = new Map<number, Last>();
const hunger = new Map<string, number>();
const end = tickOf('1946-01-01');
for (let q = 0; ; sim.step(6, quiet)) {
  const w = sim.world;
  const c = w.formations.cols;
  const year = new Date(Date.UTC(1938, 0, 1) + (sim.tick - 1) * 3600000).getUTCFullYear();
  const now = new Map<number, Last>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f)) return;
    const l: Last = { nation: c.nation[f]!, men: c.strength[f]!, unfed: c.supply[f]! < UNFED, engaged: c.engaged[f] === 1 };
    now.set(f, l);
    const was = last.get(f);
    if (!was || was.nation !== l.nation || !was.unfed || !l.unfed || was.engaged || l.engaged || was.men <= l.men) return;
    const key = `Hunger, ${year}: ${tag(l.nation)} men lost unfed and in no fight`;
    hunger.set(key, (hunger.get(key) ?? 0) + was.men - l.men);
  });
  last = now;
  while (q < looks.length && sim.tick >= looks[q]!.tick) looks[q++]!.read();
  if (sim.tick >= end) break;
}
for (const [k, v] of hunger) figures[k] = Math.round(v);
writeFileSync(process.env.OUT!, JSON.stringify({ seed, hash: String(sim.hash()), figures }));
