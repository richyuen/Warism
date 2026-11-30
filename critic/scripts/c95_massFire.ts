// Critic run 95 (new): R268, is the checker's rule `mass` fixed or blinded? tests/helpers/diploInvariants.ts's massBreaks off the builder's tests.
//  fire:   the world of SEED with R217's rule out (HOME_PROBE.areaOnly, the code's own probe): the rule must report.
//  case:   94003 (random diplomacy) at tick 1200: with the opening no line, without it the line; with an opening whose nation has no men, the line.
//  loose:  on each 10th day of a world, every nation given a massing on every nation it borders (not stepped): the pairs the checker passes by the opening
//          alone though the AI's own rule (borderOnLands, the same hour) says no. What the new exemption lets by beyond the rule.
// Usage: npx tsx critic/scripts/c95_massFire.ts fire <seed> <nations|0> <days> | case | loose <seed> <scenario|random> <days>
import { diploBreaks, massBreaks, openingOf } from '../../tests/helpers/diploInvariants';
import { HOME_PROBE } from '../../src/sim/ai/strategic';
import { armyLands, borderOnLands } from '../../src/sim/ai/massing';
import { SIZE_1938, TAGS_1938 } from '../../src/sim/scenario1938';
import { Sim } from '../../src/sim/sim';
import { loadAssets1938 } from '../../tools/headless/assets';
const [mode, a, b, c] = process.argv.slice(2);
const mk = (seed: number, diplomacy: string): Sim => new Sim({ scenario: '1938', seed, assets: loadAssets1938(SIZE_1938.w), options: { diplomacy } } as never);
const q = (w: Sim['world']): void => { w.out.events.length = 0; w.out.fires.length = 0; };
if (mode === 'fire') {
  for (const off of [false, true]) {
    (HOME_PROBE as { areaOnly?: boolean }).areaOnly = off;
    const r = diploBreaks({ seed: +a!, diplomacy: 'scenario', days: +c!, probeDays: [], perKind: 4, heroes: false, ...(+b! ? { world: 'random', nations: +b! } : {}) } as never);
    console.log(`fire ${a} nations ${b} to ${c}, R217's rule ${off ? 'OUT' : 'in'}: ${r.length} broken, of mass ${r.filter((l) => l.includes('mass:')).length}`); for (const l of r.slice(0, 4)) console.log('   ' + l);
  }
} else if (mode === 'case') {
  const s = mk(94003, 'random'); s.step(1200, q);
  const o = openingOf(s.world), was = () => new Map<number, number>();
  const tag = (TAGS_1938 as readonly string[]).indexOf('LIT') + 1;
  s.step(1, q);
  const only = (x: string[]) => x.filter((l) => l.includes('LIT')).length;
  console.log('LIT massing', JSON.stringify(s.world.massing.get(tag) ?? null));
  console.log('with the opening', only(massBreaks(s.world, was(), o)), '; without', only(massBreaks(s.world, was(), null)), '; opening with no LIT men', only(massBreaks(s.world, was(), { controller: o.controller, lands: new Map([...o.lands].filter(([n]) => n !== tag)) })));
} else {
  const s = mk(+a!, b!); let pairs = 0, no = 0, loose = 0; const ex: string[] = [];
  for (let d = 0; d < +c!; d += 10) {
    const w = s.world, o = openingOf(w), keep = new Map(w.massing);
    const W = w.cells.w, ct = w.cells.controller, nb = new Map<number, Set<number>>();
    for (let i = 0; i < ct.length; i++) { const n = ct[i]!; if (!n) continue; const m = i % W < W - 1 ? ct[i + 1]! : ct[i + 1 - W]!, v = i + W < ct.length ? ct[i + W]! : 0; for (const t of [m, v]) if (t && t !== n) { for (const [x, y] of [[n, t], [t, n]]) { if (!nb.has(x!)) nb.set(x!, new Set()); nb.get(x!)!.add(y!); } } }
    for (const [n, ts] of nb) for (const t of ts) {
      if (w.nations.cols.living[n] !== 1 || w.nations.cols.living[t] !== 1) continue;
      pairs++; if (borderOnLands(w, n, t, armyLands(w, [n]))) continue; no++;
      w.massing.clear(); w.massing.set(n, { target: t, since: -5 - d } as never);
      if (massBreaks(w, new Map(), o).length === 0) { loose++; if (ex.length < 8) ex.push(`day ${d} ${(TAGS_1938 as readonly string[])[n - 1]} on ${(TAGS_1938 as readonly string[])[t - 1]}`); }
    }
    w.massing.clear(); for (const [k, v] of keep) w.massing.set(k, v);
    s.step(240, q);
  }
  console.log(`loose ${a} ${b} to day ${c}: pairs ${pairs}, the AI's rule says no ${no}, of them passed by the opening ${loose}: ${ex.join('; ')}`);
}
console.log('done:');
