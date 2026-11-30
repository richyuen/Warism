/** ROADMAP R263: the comparison of two codes' figures of the replay, seed by seed (`replayProof.ts`). */

/** A seed's figures by name (`replayProofRead.ts`). */
export type Figures = Record<string, number>;
/** A code's figures by seed. */
export type Runs = Record<string, Figures>;

export interface RedLine {
  name: string;
  /** The seeds on which the figure is worse, with both readings. */
  seeds: { seed: string; base: number; now: number }[];
  /** The two codes' means differ by less than twice the standard error of their seeds: luck alone can make such a line. */
  luck: boolean;
}

/** Worse by this share of the base (ADR-1191 (4): "a fall of a tenth"). */
export const WORSE = 0.1;
/** On this many seeds or more (ADR-1191 (4)). */
export const SEEDS = 2;
/** A change smaller than this is no fall: a share of a line in points, men in men. */
export const FLOOR = { share: 5, men: 25_000 };

const isHunger = (name: string): boolean => name.startsWith('Hunger,');
const isShare = (name: string): boolean => name.endsWith(', %');
/** A line's length is printed and not judged: a longer line is neither better nor worse. */
export const judged = (name: string): boolean => !name.endsWith(': line cells');

const mean = (v: number[]): number => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const variance = (v: number[]): number => (v.length > 1 ? v.reduce((t, x) => t + (x - mean(v)) ** 2, 0) / (v.length - 1) : 0);

/** Whether `now` is a fall of a tenth from `base`: fewer men, less of a line manned, more men starved. */
export function worse(name: string, base: number, now: number): boolean {
  if (!judged(name)) return false;
  const loss = isHunger(name) ? now - base : base - now;
  return loss > WORSE * base && loss >= (isShare(name) ? FLOOR.share : FLOOR.men);
}

/** The figures worse on SEEDS seeds or more, the seeds both sides have; a figure one side lacks reads 0 there. */
export function redLines(base: Runs, now: Runs): RedLine[] {
  const seeds = Object.keys(now).filter((s) => s in base);
  const names = new Set(seeds.flatMap((s) => [...Object.keys(base[s]!), ...Object.keys(now[s]!)]));
  const out: RedLine[] = [];
  for (const name of names) {
    const hit = seeds.map((seed) => ({ seed, base: base[seed]![name] ?? 0, now: now[seed]![name] ?? 0 })).filter((r) => worse(name, r.base, r.now));
    if (hit.length < SEEDS) continue;
    const a = seeds.map((s) => base[s]![name] ?? 0);
    const b = seeds.map((s) => now[s]![name] ?? 0);
    out.push({ name, seeds: hit, luck: Math.abs(mean(a) - mean(b)) < 2 * Math.sqrt((variance(a) + variance(b)) / seeds.length) });
  }
  return out;
}

/** The mean of a figure over a code's seeds. */
export const meanOf = (runs: Runs, name: string): number => mean(Object.values(runs).map((f) => f[name] ?? 0));
