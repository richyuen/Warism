// Critic run 96 (new; R275's checker change, off the builder's tests): what the new clause of `strangers` (tests/helpers/historyTrack.ts: a march
// whose NEXT step is its own or its side's ground counts as on its way off) lets by that the rule before it did not. The replay's world of SEED
// (its own seed by default) from 1938 for DAYS days; at each day's first hour, for each land formation standing on ground foreign to it (the
// rule's own `foreign`: not its realm's, not at war with it, not beside it in a war), marching with no home flag to a target on foreign ground:
// the rule before R275 counted it idle; R275 excuses it when its next step's holder is not foreign and not at war with it. Counted: the
// formation-days so excused, by nation, and each formation's longest run of days excused (a division "an hour from its own ground" for many days
// would be a stranger the checker no longer sees), with where the longest stood.
// Usage: [SEED=n] npx tsx critic/scripts/c96_strangerClause.ts <days>
import { unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { loadAssets1938 } from '../../tools/headless/assets';
const days = Number(process.argv[2] ?? 1826);
const seed = Number(process.env.SEED ?? SEED_1938H);
const sim = new Sim({ scenario: '1938h', seed, assets: loadAssets1938(SIZE_1938.w) });
const quiet = (w: World): void => { w.out.events.length = 0; w.out.fires.length = 0; };
const tag = (n: number): string => TAGS_1938H[n - 1] ?? `#${n}`;
const run = new Map<number, number>();
const byNation = new Map<string, number>();
let excused = 0, idleOld = 0, longest = { days: 0, what: '' };
const t0 = performance.now();
for (let d = 0; d < days; d++) {
  sim.step(24, quiet);
  const w = sim.world, c = w.formations.cols, W = w.cells.w, H = w.cells.h, lord = w.nations.cols.overlord;
  const realm = (n: number): number => lord[n] || n;
  // As the checker's own two helpers read the wars' records (copied: they are not exported).
  const sameWar = (a: number, b: number): boolean => !w.wars.atWar(a, b) && w.wars.list.some((x) => x.sides.some((s) => s.includes(a) && s.includes(b)));
  const foes = (n: number): number[] => w.wars.list.flatMap((x) => x.sides.flatMap((s, k) => (s.includes(n) ? x.sides[1 - k]! : [])));
  const foeOfBoth = (a: number, b: number): boolean => { const of = foes(a); if (of.includes(b)) return false; const its = new Set(foes(b)); return of.some((d) => its.has(d)); };
  const foreign = (n: number, h: number): boolean => h !== 0 && h !== n && realm(h) !== realm(n) && !w.wars.atWar(n, h) && !sameWar(n, h) && !foeOfBoth(n, h);
  const seen = new Set<number>();
  w.formations.forEach((f) => {
    if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f) || c.engaged[f] === 1 || c.moving[f] !== 1 || c.home[f] !== 0 || c.retreat[f] !== 0) return;
    const n = c.nation[f]!;
    const path = w.paths.get(f);
    const at = path?.[c.pathStep[f]!] ?? Math.floor(c.y[f]!) * W + (((Math.floor(c.x[f]!) % W) + W) % W);
    const holder = w.cells.controller[at]!;
    if (!foreign(n, holder)) return;
    if (!foreign(n, w.cells.controller[c.targetCell[f]!]!)) return;
    // Idle by the rule before R275.
    idleOld++;
    const onto = w.cells.controller[path?.[c.pathStep[f]! + 1] ?? -1] ?? 0;
    if (!(onto !== 0 && !foreign(n, onto) && !w.wars.atWar(n, onto))) return;
    excused++;
    seen.add(f);
    byNation.set(tag(n), (byNation.get(tag(n)) ?? 0) + 1);
    const r = (run.get(f) ?? 0) + 1;
    run.set(f, r);
    if (r > longest.days) { const [lo, la] = unproject((((c.x[f]! % W) + W) % W) / W, c.y[f]! / H); longest = { days: r, what: `formation ${f} of ${tag(n)} on ${tag(holder)}'s ground at ${la.toFixed(1)}N ${lo.toFixed(1)}E, next step ${tag(onto)}'s, to day ${d + 1}` }; }
  });
  for (const f of [...run.keys()]) if (!seen.has(f)) run.delete(f);
}
console.log(`seed ${seed} to day ${days}: formation-days on foreign ground marching to foreign ground with no home flag ${idleOld}; excused by R275's clause ${excused} (${[...byNation].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join(', ')}); the longest run of days excused ${longest.days}${longest.what ? `: ${longest.what}` : ''}; hash ${sim.hash().toString(16)}, ${Math.round((performance.now() - t0) / 1000)} s`);
console.log('done:');
