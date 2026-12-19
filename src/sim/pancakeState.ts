/**
 * God Mode's giant pancake as the world holds and saves it (ROADMAP R422, `systems/pancake.ts`): by itself, so the world
 * imports no system for it.
 */

/** Its phases, in their order. */
export const PancakePhase = { Walk: 0, Crouch: 1, Jump: 2, Flat: 3, Sink: 4 } as const;
export type PancakePhase = (typeof PancakePhase)[keyof typeof PancakePhase];

/** The pancake about, as the world holds and saves it. */
export interface Pancake {
  x: number;
  y: number;
  /** Where it was an hour ago (the page draws it between the two). */
  px: number;
  py: number;
  /** Where it walks to. */
  tx: number;
  ty: number;
  phase: PancakePhase;
  /** The tick its phase began at. */
  since: number;
  /** Its toll so far: the men of formations lost and the people killed. */
  men: number;
  people: number;
}

/** The numbers of a pancake in a save's section, and back. */
export function pancakeToSection(p: Pancake): number[] {
  return [p.x, p.y, p.px, p.py, p.tx, p.ty, p.phase, p.since, p.men, p.people];
}
export function pancakeFromSection(d: ArrayLike<number> | undefined): Pancake | null {
  if (!d || d.length < 10) return null;
  const phase = d[6]!;
  if (!(phase >= PancakePhase.Walk && phase <= PancakePhase.Sink)) return null;
  return { x: d[0]!, y: d[1]!, px: d[2]!, py: d[3]!, tx: d[4]!, ty: d[5]!, phase: phase as PancakePhase, since: d[7]!, men: d[8]!, people: d[9]! };
}
