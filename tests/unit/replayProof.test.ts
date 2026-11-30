import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { redLines, worse, type Runs } from '../../tools/diag/replayProofCompare';

// ROADMAP R263 (ADR-1191 (4)): a figure a tenth worse than the base's on two seeds or more is a red line.
const runs = (name: string, v: number[]): Runs => Object.fromEntries(v.map((x, i) => [String(i + 1), { [name]: x }]));
const MEN = 'Eastern Front, 1944-07-01: Axis men within 200 km';
const SHARE = 'Eastern Front, 1944-07-01: Axis share of the line within 100 km, %';
const HUNGER = 'Hunger, 1942: GER men lost unfed and in no fight';

describe('the comparison of the replay with the last release (R263)', () => {
  it('reads no line of a code against itself', () => {
    for (const n of [MEN, SHARE, HUNGER]) expect(redLines(runs(n, [500_000, 60, 1, 0]), runs(n, [500_000, 60, 1, 0]))).toEqual([]);
  });

  it('needs the fall on two seeds', () => {
    const base = runs(MEN, [500_000, 500_000, 500_000, 500_000]);
    expect(redLines(base, runs(MEN, [100_000, 460_000, 500_000, 900_000]))).toEqual([]);
    const red = redLines(base, runs(MEN, [100_000, 440_000, 500_000, 500_000]));
    expect(red.map((l) => l.seeds.map((s) => s.seed))).toEqual([['1', '2']]);
  });

  it('reads fewer men and less of a line as worse, and more men starved', () => {
    expect([worse(MEN, 500_000, 440_000), worse(MEN, 440_000, 500_000)]).toEqual([true, false]);
    expect([worse(SHARE, 60, 50), worse(SHARE, 50, 60)]).toEqual([true, false]);
    expect([worse(HUNGER, 45_000, 1_451_000), worse(HUNGER, 1_451_000, 45_000)]).toEqual([true, false]);
    // Hunger where the base has none is a rise.
    expect(redLines(runs(MEN, [1, 1]), { 1: { [MEN]: 1, [HUNGER]: 100_000 }, 2: { [MEN]: 1, [HUNGER]: 100_000 } }).map((l) => l.name)).toEqual([HUNGER]);
  });

  it('leaves out a tenth of little, and the length of the line', () => {
    expect([worse(MEN, 30_000, 10_000), worse(SHARE, 20, 17), worse(HUNGER, 1_000, 20_000)]).toEqual([false, false, false]);
    expect(worse('Eastern Front, 1944-07-01: line cells', 400, 100)).toBe(false);
  });

  it('says of a line whether the seeds’ own spread can make it', () => {
    const base = runs(MEN, [500_000, 300_000, 700_000, 400_000]);
    expect(redLines(base, runs(MEN, [400_000, 250_000, 700_000, 500_000])).map((l) => l.luck)).toEqual([true]);
    expect(redLines(base, runs(MEN, [100_000, 90_000, 110_000, 100_000])).map((l) => l.luck)).toEqual([false]);
  });

  it('has the last release’s figures kept, of four seeds', () => {
    expect(existsSync('docs/replayProof.json')).toBe(true);
    const kept = JSON.parse(readFileSync('docs/replayProof.json', 'utf8')) as { tag: string; runs: Runs };
    expect(kept.tag).toMatch(/^release-\d{4}-\d\d-\d\d/);
    expect(Object.keys(kept.runs).sort()).toEqual(['1', '1938', '3', '5']);
    expect(Object.values(kept.runs).every((f) => (f[MEN] ?? 0) > 0 && (f['Army, 1942-07-01: GER men'] ?? 0) > 0)).toBe(true);
  });
});
