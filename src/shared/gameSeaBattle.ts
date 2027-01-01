/**
 * A sea battle of the game as data, for whoever fights it elsewhere (the battle diorama's sea, ADR-1292): each
 * side's fleets as the game holds them, ship by ship, with what each ship has taken, the wings on their carriers,
 * and how far apart they are. Made by `src/sim/systems/gameSeaBattle.ts` from a world, read by `src/app/diorama`.
 * Its result goes back as one command (`seaResultCommand`). Plain JSON: it travels in an address.
 */
import type { FlagSpec } from './flags';
import type { SeaBattleResultCommand } from './commands';

export interface GameShip {
  /** The game's id for its element: a result goes back by it. */
  e: number;
  /** A unit of `data/units/sea.json`, of `data/units/sea1848.json`, or a hero that sails (`data/units/heroes.json`). */
  unit: string;
  /** The ships of the element afloat (one, as the fleets' templates are made), and the share of one more that is shot away. */
  ships: number;
  wound: number;
}

export interface GameSeaWing {
  id: number;
  /** A unit of `data/units/air.json` and its live aircraft: a squadron on a carrier of the fleet. */
  unit: string;
  aircraft: number;
}

export interface GameFleet {
  id: number;
  /** Its template's id in the game's data (`data/templates/sea.json`), for its name. */
  template: string;
  nation: string;
  /** The ships it came into the battle with: under half of them it breaks off, as in the game. */
  came: number;
  /** To the nearest fleet of the enemy's, km. */
  km: number;
  /** What its nation's and its own orders make of its fire, and of the fire on it (1: nothing). */
  attack: number;
  defense: number;
  ships: GameShip[];
  wings: GameSeaWing[];
}

export interface GameSeaSide {
  /** The nation with the most ships in the battle: the side's flag. */
  tag: string;
  nations: string[];
  fleets: GameFleet[];
  /** As a land battle's side has them (`GameSide`). */
  name?: string;
  flag?: FlagSpec;
  pixels?: number[];
  flies?: string;
}

export interface GameSeaBattle {
  v: 1;
  sea: true;
  /** The world its ships are of, where that is not 1938's (ROADMAP R560): whoever fights it goes by that time's rules. */
  world?: '1805' | '1848';
  /** The game's hour, the day it is, and the hour of the day where the battle is. */
  tick: number;
  date: string;
  hour: number;
  /** Where the game tells it, in cells, and its latitude in degrees. */
  x: number;
  y: number;
  lat: number;
  /** The place nearest it, by its name in the game. */
  place?: string;
  /** The sea it is fought on, by the world's name for it (ROADMAP R387). */
  waters?: string;
  /** Between the nearest two fleets at war with each other, km. */
  range: number;
  /** Side 0 is the side of the fleet asked for. */
  sides: [GameSeaSide, GameSeaSide];
  /** The index of each unit named here in the world's rules. */
  units: Record<string, number>;
  /** A draw for whoever fights it: the same battle at the same hour is fought the same. */
  seed: number;
}

/** What a fought sea battle left: by fleet, of each element the ships afloat and what the last of them has taken; and whether the fleet breaks off. */
export interface SeaResult {
  winner: 0 | 1;
  fleets: readonly { id: number; breaks: boolean; ships: readonly { e: number; ships: number; wound: number }[] }[];
}

/** The command that takes a fought sea battle's result back to the world (ADR-1292). `asked`: the fleet the battle was asked of. */
export function seaResultCommand(g: GameSeaBattle, asked: number, result: SeaResult): SeaBattleResultCommand {
  const of = new Map(g.sides.flatMap((s) => s.fleets.map((f) => [f.id, new Set(f.ships.map((s2) => s2.e))] as const)));
  return {
    kind: 'seaBattleResult', id: asked, tick: g.tick,
    fleets: result.fleets.filter((f) => of.has(f.id)).map((f) => ({
      id: f.id, breaks: f.breaks,
      ships: f.ships.filter((s) => of.get(f.id)!.has(s.e)).map((s) => ({ e: s.e, ships: Math.max(0, Math.floor(s.ships)), wound: Math.min(0.999, Math.max(0, s.wound)) })),
    })),
  };
}

/** What a fought sea battle cost, for the game to tell after it: by side and by fleet, ships before and left. */
export interface SeaSummary {
  place: string;
  /** The sea's name, '' with none (R387). */
  waters: string;
  winner: 0 | 1;
  sides: { tag: string; name: string; before: number; left: number; fleets: { id: number; template: string; before: number; left: number; breaks: boolean }[] }[];
}

export function seaSummaryOf(g: GameSeaBattle, result: SeaResult): SeaSummary {
  const by = new Map(result.fleets.map((f) => [f.id, f]));
  const sides = g.sides.map((s) => {
    const fleets = s.fleets.map((f) => {
      const before = f.ships.reduce((n, x) => n + x.ships, 0);
      const r = by.get(f.id);
      const left = r ? Math.min(before, r.ships.reduce((n, x) => n + Math.max(0, Math.floor(x.ships)), 0)) : before;
      return { id: f.id, template: f.template, before, left, breaks: r?.breaks === true };
    });
    return { tag: s.tag, name: s.name ?? `nation.${s.tag}`, before: fleets.reduce((n, f) => n + f.before, 0), left: fleets.reduce((n, f) => n + f.left, 0), fleets };
  });
  return { place: g.place ?? '', waters: g.waters ?? '', winner: result.winner, sides };
}

/** The same battle from the other side: its side 1 first. */
export function seaTurned(g: GameSeaBattle): GameSeaBattle {
  return { ...g, sides: [g.sides[1], g.sides[0]] };
}
