// Critic run 96 (new; godMode, stability, diplomacyWarDepth): the two new commands of the sim since run 95, off the builder's tests, under the
// world's own rule checkers. A plain 1938 world (heroes optional) with one nation played; every EVERY hours a random act from a generator apart
// from the sim's: God Mode's Set down (R289) of 1 to 6 random land formations of a random nation at war (any state: marching, aboard, in a landing,
// retreating, engaged) on a random land cell held by itself, a foe, or anyone (a refusal is counted by its reason), or a front order (R282) of the
// played nation to a random enemy. Each hour: `worldInvariants`' hourly rules; each day: `diploInvariants`' worldBreaks, and my own:
//   onWater   a land formation not aboard that stands on a cell of no land component (set down into the sea);
//   aboardAshore a formation still aboard after a Set down moved it;
//   refusedMoved a refused Set down that moved a formation;
//   foreignSet  a Set down that put a formation on ground foreign to it.
// On day SAVEDAY the world is saved and loaded into a second sim that takes the same acts: the end hashes must agree (a save loaded bit-identical).
// Usage: npx tsx critic/scripts/c96_godMoveInv.ts <seed> <days> [player tag=GER] [EVERY=6] [heroes]
import { type Command } from '../../src/shared/commands';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { foreignTo } from '../../src/sim/systems/movement';
import { Domain, navOf, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
import { Breaks, worldBreaks as diploWorld, useTags } from '../../tests/helpers/diploInvariants';
import { RULE_SETS, hourChecks } from '../../tests/helpers/worldInvariants';

const seed = Number(process.argv[2] ?? 96701), days = Number(process.argv[3] ?? 365), ptag = process.argv[4] ?? 'GER', EVERY = Number(process.argv[5] ?? 6), heroes = process.argv[6] === 'heroes';
const SAVEDAY = Math.floor(days / 2);
const tag = (n: number): string => NATIONS_1938[n - 1]?.tag ?? `#${n}`;
useTags(tag);
const player = NATIONS_1938.findIndex((n) => n.tag === ptag) + 1;
const mk = (): Sim => new Sim({ scenario: '1938', seed, assets: loadAssets1938(SIZE_1938.w), ...(heroes ? { heroes: 'on' } : {}) } as never);
/** mulberry32 with its state in the open, so that a second arm can go on from the first's place. */
class Rng { constructor(public a: number) { this.a >>>= 0; } next = (): number => { this.a = (this.a + 0x6d2b79f5) >>> 0; let t = this.a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const N = NATIONS_1938.length;
const enemiesOf = (w: World, n: number): number[] => { const o: number[] = []; for (let m = 1; m <= N; m++) if (m !== n && w.nations.cols.living[m] === 1 && w.wars.atWar(n, m)) o.push(m); return o; };
const mine: string[] = [];
const counts = { setDowns: 0, moved: 0, refused: new Map<string, number>(), fromAboard: 0, fromMarch: 0, fromEngaged: 0, fromRetreat: 0, frontOrders: 0, onFoe: 0 };
const landIds = (w: World, n: number): number[] => { const c = w.formations.cols; const out: number[] = []; w.formations.forEach((id) => { if (c.nation[id] === n && (w.rules?.templates[c.template[id]!]?.domain ?? Domain.land) === Domain.land) out.push(id); }); return out; };

function act(s: Sim, r: () => number, count: boolean): void {
  const w = s.world, c = w.formations.cols, W = w.cells.w;
  const atWar: number[] = [];
  for (let n = 1; n <= NATIONS_1938.length; n++) if (w.nations.cols.living[n] === 1 && enemiesOf(w, n).length > 0) atWar.push(n);
  if (r() < 0.25) {
    const foes = enemiesOf(w, player);
    if (foes.length) { s.command({ kind: 'setFrontOrder', nation: player, target: foes[Math.floor(r() * foes.length)]!, stance: Math.floor(r() * 4) as 0 | 1 | 2 | 3 }); if (count) counts.frontOrders++; }
    return;
  }
  const n = atWar.length && r() < 0.85 ? atWar[Math.floor(r() * atWar.length)]! : 1 + Math.floor(r() * NATIONS_1938.length);
  const all = landIds(w, n);
  if (all.length === 0) return;
  const k = 1 + Math.floor(r() * 6);
  const ids = [...new Set(Array.from({ length: k }, () => all[Math.floor(r() * all.length)]!))];
  // The place: of a foe's, of its own, or anywhere (the sea, a neutral's among them).
  const how = r();
  const foes = enemiesOf(w, n);
  const want = how < 0.5 && foes.length ? foes[Math.floor(r() * foes.length)]! : how < 0.75 ? n : -1;
  let cell = Math.floor(r() * w.cells.controller.length);
  if (want >= 0) for (let i = 0; i < 4000; i++) { const k2 = Math.floor(r() * w.cells.controller.length); if (w.cells.controller[k2] === want) { cell = k2; break; } }
  const x = (cell % W) + 0.5, y = Math.floor(cell / W) + 0.5;
  const was = ids.map((id) => [c.x[id]!, c.y[id]!, w.embarked.has(id) ? 1 : 0, c.moving[id]!, c.engaged[id]!, c.retreat[id]!] as const);
  const holder = w.cells.controller[cell]!;
  s.command({ kind: 'godMove', ids, x, y } as Command);
  s.applyNow();
  if (!count) return;
  counts.setDowns++;
  let moved = 0;
  ids.forEach((id, i) => {
    if (!w.formations.has(id)) return;
    const m = c.x[id] !== was[i]![0] || c.y[id] !== was[i]![1];
    if (m) {
      moved++;
      if (was[i]![2]) counts.fromAboard++; if (was[i]![3]) counts.fromMarch++; if (was[i]![4]) counts.fromEngaged++; if (was[i]![5]) counts.fromRetreat++;
      if (w.embarked.has(id)) mine.push(`day ${Math.floor(w.tick / 24)} aboardAshore: formation ${id} of ${tag(n)} is aboard after its Set down`);
      const at = Math.floor(c.y[id]!) * W + Math.floor(c.x[id]!);
      if (navOf(w).grid.component[at] === 0) mine.push(`day ${Math.floor(w.tick / 24)} onWater: formation ${id} of ${tag(n)} set down on a cell of no land`);
      if (foreignTo(w, n, holder)) mine.push(`day ${Math.floor(w.tick / 24)} foreignSet: formation ${id} of ${tag(n)} set down on ${tag(holder)}'s ground, foreign to it`);
      if (holder !== 0 && holder !== n && w.wars.atWar(holder, n)) counts.onFoe++;
    }
  });
  if (moved) counts.moved++;
  else { const why = navOf(w).grid.component[cell] === 0 ? 'sea' : foreignTo(w, n, holder) ? 'foreign' : 'other'; counts.refused.set(why, (counts.refused.get(why) ?? 0) + 1); }
}

function onWater(w: World): string[] {
  const c = w.formations.cols, W = w.cells.w, comp = navOf(w).grid.component, out: string[] = [];
  w.formations.forEach((id) => {
    if ((w.rules?.templates[c.template[id]!]?.domain ?? Domain.land) !== Domain.land || w.embarked.has(id)) return;
    if (comp[Math.floor(c.y[id]!) * W + Math.floor(c.x[id]!)] === 0) out.push(`onWater: land formation ${id} of ${tag(c.nation[id]!)} stands on no land, not aboard`);
  });
  return out.slice(0, 3);
}

const t0 = performance.now();
const a = mk();
a.command({ kind: 'setPlayer', nation: player } as Command);
const breaks = new Breaks();
const hc = hourChecks(a.world, new Set(RULE_SETS), tag, `seed ${seed}`, breaks);
const ra = new Rng(seed ^ 0x9e3779b9);
let b: Sim | null = null, rb: Rng | null = null;
const clear = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
for (let h = 1; h <= days * 24; h++) {
  if (h % EVERY === 0) { act(a, ra.next, true); hc.reset(a.world); if (b && rb) act(b, rb.next, false); }
  a.step(1, hc.check);
  if (b) b.step(1, clear);
  if (h % 24 === 0) { breaks.add(`seed ${seed} day ${h / 24}`, diploWorld(a.world)); for (const l of onWater(a.world)) mine.push(`day ${h / 24} ${l}`); }
  if (h === SAVEDAY * 24) {
    const bytes = a.save();
    b = mk(); b.load(bytes); rb = new Rng(ra.a);
    if (b.hash() !== a.hash()) mine.push(`day ${SAVEDAY} saveLoad: the loaded world's hash ${b.hash().toString(16)} is not the saved one's ${a.hash().toString(16)}`);
  }
}
if (b && b.hash() !== a.hash()) mine.push(`saveLoad: from day ${SAVEDAY}'s save with the same acts the world ends at ${b.hash().toString(16)}, the unsaved one at ${a.hash().toString(16)}`);
console.log(`seed ${seed} to day ${days}, ${ptag} played${heroes ? ', heroes' : ''}: set-downs ${counts.setDowns} (moved ${counts.moved}: from aboard ${counts.fromAboard}, a march ${counts.fromMarch}, a fight ${counts.fromEngaged}, a retreat ${counts.fromRetreat}; onto a foe's ground ${counts.onFoe}; refused ${[...counts.refused].map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}), front orders ${counts.frontOrders}`);
for (const l of breaks.lines) console.log(l);
for (const l of [...new Set(mine.map((m) => m.replace(/formation \d+/, 'formation #')))].slice(0, 20)) console.log(l);
console.log(`end hash ${a.hash().toString(16)}${b ? `, the loaded arm ${b.hash().toString(16)}` : ''}; ${breaks.lines.length + mine.length} broken, ${Math.round((performance.now() - t0) / 1000)} s`);
console.log('done:');
