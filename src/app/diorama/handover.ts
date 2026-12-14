/**
 * A battle the game hands over (ADR-1279): its data (`src/shared/gameBattle.ts`, made by the sim) to what the
 * diorama fights, and to the address that carries it. Pure: no page.
 *
 * The player's side is the data's side 0 and fights from the west. A side of several nations fights under the
 * flag of the one with the most men. What the diorama cannot field is left out and said: a unit that is not of
 * the land's data, a formation with nothing left of what it can field, an aircraft that is not of the air's.
 */
import type { GameBattle, GameFormation } from '../../shared/gameBattle';
import type { Forces, FormationSpec, Wings } from './forces';
import { airRule, unitRule } from './rules';
import type { BattleSpec } from './spec';

export interface HandedOver {
  spec: BattleSpec;
  tags: readonly [string, string];
  forces: readonly [Forces, Forces];
  air: readonly [Wings, Wings];
  seed: number;
  date: string;
  hour: number;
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
    }).map((w) => ({ id: w.id, template: w.template, unit: w.unit, aircraft: w.aircraft })),
  );
  return {
    spec: { terrain: g.terrain, town: g.town, climate: g.climate, stance: g.holder === null ? 'meeting' : g.holder === 0 ? 'defend' : 'attack' },
    tags: [g.sides[0].tag, g.sides[1].tag],
    forces: [forces[0]!, forces[1]!],
    air: [air[0]!, air[1]!],
    seed: g.seed, date: g.date, hour: g.hour, skipped,
  };
}

/** The address that opens the diorama on it (its query, from the `?`). */
export const addressOf = (g: GameBattle): string => `?game=${encodeURIComponent(JSON.stringify(g))}`;

/** The battle an address carries, or null: none, or not one. */
export function battleOfAddress(search: string): GameBattle | null {
  const text = new URLSearchParams(search).get('game');
  if (!text) return null;
  try {
    const g = JSON.parse(text) as GameBattle;
    return g.v === 1 && Array.isArray(g.sides) && g.sides.length === 2 && typeof g.terrain === 'string' ? g : null;
  } catch {
    return null;
  }
}
