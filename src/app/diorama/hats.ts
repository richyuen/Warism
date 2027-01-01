/** What the foot of a nation wears on the field in a battle of 1805 or 1848 (ROADMAP R560): what it wears on the game's map in that year. */
import hats1805 from '../../../data/scenarios/1805/hats.json' with { type: 'json' };
import hats1848 from '../../../data/scenarios/1848/hats.json' with { type: 'json' };
import { hatIn, type HatRow } from '../../shared/hats';
import type { Worn } from '../../shared/unitLooks';

const ROWS: Readonly<Record<'1805' | '1848', readonly HatRow[]>> = { '1805': hats1805.hats as readonly HatRow[], '1848': hats1848.hats as readonly HatRow[] };

/** The hat of the nation `tag` in `year` in the world `world`; undefined: what the types of its units wear (and in 1938, which has none). */
export const wornIn = (world: '1805' | '1848' | undefined, tag: string, year: number): Worn | undefined => (world ? hatIn(ROWS[world], tag, year) : undefined);
