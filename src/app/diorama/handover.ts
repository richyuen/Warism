/**
 * A battle the game hands over (ADR-1279): its data (`src/shared/gameBattle.ts`, made by the sim) to what the
 * diorama fights, and to the address that carries it. Pure: no page.
 *
 * The player's side is the data's side 0 and fights from the west. A side of several nations fights under the
 * flag of the one with the most men. What the diorama cannot field is left out and said: a unit that is not of
 * the land's data, a formation with nothing left of what it can field, an aircraft that is not of the air's.
 */
import { FLAG_H, FLAG_W } from '../../shared/flagPixels';
import type { FlagSpec } from '../../shared/flags';
import { decodeRunsU32 } from '../../shared/mapImport';
import type { GameBattle, GameFormation } from '../../shared/gameBattle';
import type { Forces, FormationSpec, Wings } from './forces';
import { airRule, isNight, unitRule } from './rules';

/** The hour a battle handed over by night opens at. */
export const FIRST_LIGHT = 5;
import type { BattleSpec } from './spec';

export interface HandedOver {
  spec: BattleSpec;
  tags: readonly [string, string];
  forces: readonly [Forces, Forces];
  air: readonly [Wings, Wings];
  seed: number;
  date: string;
  hour: number;
  /** The city the battle is called by, where the game named one. */
  place?: string;
  /** Each side's nation as the game names it, and the flag of one founded there. */
  nations: readonly { tag: string; name?: string; flag?: FlagSpec; pixels?: Uint32Array; flies?: string }[];
  /** What was left out, for the page to say. */
  skipped: string[];
}

const known = (id: string, rule: (id: string) => unknown): boolean => {
  try {
    rule(id);
    return true;
  } catch {
    return false;
  }
};

/** A flag drawn in the game, from its runs; nothing where they are not a whole flag's. */
function drawnOf(runs: unknown): { pixels?: Uint32Array } {
  if (!Array.isArray(runs) || !runs.every((n) => Number.isInteger(n))) return {};
  const pixels = decodeRunsU32(runs as number[], FLAG_W * FLAG_H);
  return pixels ? { pixels } : {};
}

/** What the diorama fights of a battle the game gave. */
export function planOf(g: GameBattle): HandedOver {
  const skipped: string[] = [];
  const formationOf = (f: GameFormation): FormationSpec | null => {
    const elements = f.elements.filter((e) => {
      const ok = known(e.unit, unitRule) && e.strength > 0;
      if (!ok && !skipped.includes(e.unit)) skipped.push(e.unit);
      return ok;
    });
    if (elements.length === 0) return null;
    return { id: f.id, template: f.template, org: Math.min(1, Math.max(0, f.org)), supply: Math.min(1, Math.max(0, f.supply)), elements, ...(f.arrives ? { arrives: f.arrives } : {}) };
  };
  const forces = g.sides.map((s) => s.formations.map(formationOf).filter((f): f is FormationSpec => f !== null));
  const air = g.sides.map((s) =>
    s.wings.filter((w) => {
      const ok = known(w.unit, airRule) && w.aircraft > 0;
      if (!ok && !skipped.includes(w.unit)) skipped.push(w.unit);
      return ok;
    }).map((w) => ({ id: w.id, template: w.template, unit: w.unit, aircraft: w.aircraft, ...(w.mission === 'patrol' ? { cover: true } : {}) })),
  );
  return {
    spec: { terrain: g.terrain, town: g.town, climate: g.climate, stance: g.holder === null ? 'meeting' : g.holder === 0 ? 'defend' : 'attack' },
    tags: [g.sides[0].tag, g.sides[1].tag],
    forces: [forces[0]!, forces[1]!],
    air: [air[0]!, air[1]!],
    // A battle is fought by day or by night throughout: one handed over in the dark opens at first light.
    seed: g.seed, date: g.date, hour: isNight(g.hour) ? FIRST_LIGHT : g.hour, skipped,
    ...(typeof g.place === 'string' && g.place !== '' ? { place: g.place } : {}),
    nations: g.sides.map((s) => ({ tag: s.tag, ...(typeof s.name === 'string' ? { name: s.name } : {}), ...(Array.isArray(s.flag?.layers) ? { flag: s.flag! } : {}), ...drawnOf(s.pixels), ...(typeof s.flies === 'string' ? { flies: s.flies } : {}) })),
  };
}

/** The address that opens the diorama on it: after the `#`, which no server is sent (a large battle is some kilobytes). */
export const addressOf = (g: GameBattle): string => `#game=${encodeURIComponent(JSON.stringify(g))}`;

/** The battle an address carries (its part from the `#`, or its query), or null: none, or not one. */
export function battleOfAddress(address: string): GameBattle | null {
  const text = new URLSearchParams(address.replace(/^[#?]/, '')).get('game');
  if (!text) return null;
  try {
    const g = JSON.parse(text) as GameBattle;
    if (!(g.v === 1 && Array.isArray(g.sides) && g.sides.length === 2 && typeof g.terrain === 'string')) return null;
    // One that cannot be planned is none.
    planOf(g);
    return g;
  } catch {
    return null;
  }
}
