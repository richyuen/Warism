/**
 * What the foot of a nation wears in a year, by the table of its scenario (`hats.json`, ROADMAP R557): on the game's map (`src/worker/hats.ts`) and on the
 * field of a battle fought by hand (`src/app/diorama/hats.ts`) alike.
 */
import type { Hat, Worn } from './unitLooks';

/** A row of the table: from the first day of the year `from`, `nation`'s, or that of all who have no row. */
export interface HatRow {
  nation?: string | undefined;
  hat: Hat;
  militia?: true | undefined;
  from: number;
}

/** What the foot of `tag` wears in `year`: by its own latest row, or for a nation that has no row at all by the latest of those for all; undefined: what the types of its units do. */
export function hatIn(rows: readonly HatRow[], tag: string | undefined, year: number): Worn | undefined {
  const own = rows.filter((r) => r.nation !== undefined && r.nation === tag);
  const last = (own.length > 0 ? own : rows.filter((r) => r.nation === undefined)).filter((r) => r.from <= year).at(-1);
  return last && { hat: last.hat, ...(last.militia ? { militia: true as const } : {}) };
}
