import fortresses1805 from '../../data/scenarios/1805/fortresses.json' with { type: 'json' };
import nations1805 from '../../data/scenarios/1805/nations.json' with { type: 'json' };
import warfare1805 from '../../data/scenarios/1805/warfare.json' with { type: 'json' };
import fortresses1848 from '../../data/scenarios/1848/fortresses.json' with { type: 'json' };
import nations1848 from '../../data/scenarios/1848/nations.json' with { type: 'json' };
import warfare1848 from '../../data/scenarios/1848/warfare.json' with { type: 'json' };
import type { WarfareFile } from '../../src/sim/data/schemas';

// The files of the starts with rules of war of their own (`World.warfare`; ROADMAP R526 to R528, R535): what the checkers of
// these rules judge by, whatever the world has.

export type OldWorld = '1848' | '1805';

interface Files {
  warfare: WarfareFile;
  /** By fortress of the file, in its order, the days it holds. */
  holds: readonly number[];
  /** And whether it stands in the sea (ROADMAP R536). */
  sea: readonly boolean[];
  /** Whose vassal each nation is as the scenario starts, by tag. */
  lords: ReadonlyMap<string, string>;
}

const lordsOf = (nations: readonly { tag: string; overlord?: { tag: string } }[]): Map<string, string> => new Map(nations.flatMap((n) => (n.overlord ? [[n.tag, n.overlord.tag] as const] : [])));

export const EUROPE: Record<OldWorld, Files> = {
  '1848': { warfare: warfare1848 as unknown as WarfareFile, holds: fortresses1848.fortresses.map((x) => x.holds), sea: fortresses1848.fortresses.map((x) => 'sea' in x), lords: lordsOf(nations1848.nations) },
  '1805': { warfare: warfare1805 as unknown as WarfareFile, holds: fortresses1805.fortresses.map((x) => x.holds), sea: fortresses1805.fortresses.map((x) => 'sea' in x), lords: lordsOf(nations1805.nations) },
};
/** The files of the world of `scenario`: 1848's for one without rules of war of its own, where nothing is judged by them. */
export const europeOf = (scenario: string): OldWorld => (scenario === '1805' ? '1805' : '1848');
