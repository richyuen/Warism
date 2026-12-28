/**
 * What is stamped on the news of the end of a war of the played nation's (ROADMAP R460, ADR-1387): won, lost, a peace
 * that gives every place back, or over with none signed. By the peace as the sim signed it (`World.peaces`): the event
 * names the two leaders, and neither the score nor the allies.
 */
import { EventKind } from './events';

export type WarStamp = 'victory' | 'defeat' | 'peace' | 'over';

/** A peace signed: when, the leaders (`a` the victor's), the lead it was signed on, and both sides. */
export interface PeaceTold {
  tick: number;
  a: number;
  b: number;
  lead: number;
  won: readonly number[];
  lost: readonly number[];
  /** Whether anything changed hands by it, in a world where a peace may ask little (ROADMAP R526); absent: the lead tells. */
  took?: boolean;
}

/** `white`: the lead under which a peace gives every place back (the sim's `WHITE_PEACE`). Null: not the end of a war of `player`'s. */
export function warStamp(row: { tick: number; kind: number; a: number; b: number }, peaces: readonly PeaceTold[], player: number, white: number): WarStamp | null {
  if (row.kind === EventKind.WarEnded) return 'over';
  if (row.kind !== EventKind.PeaceSigned) return null;
  const p = peaces.find((q) => q.tick === row.tick && q.a === row.a && q.b === row.b);
  if (!p) return 'over';
  if (p.took === undefined ? p.lead < white : !p.took) return 'peace';
  return p.won.includes(player) ? 'victory' : p.lost.includes(player) ? 'defeat' : 'peace';
}
