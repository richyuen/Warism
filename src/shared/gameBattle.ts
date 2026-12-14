/**
 * A land battle of the game as data, for whoever fights it elsewhere (the battle diorama, ADR-1279): where it
 * is, who holds the ground, each side's formations as the game holds them, the wings sent at it, the formations
 * on the march to it. Made by `src/sim/systems/gameBattle.ts` from a world, read by `src/app/diorama`. Nothing of
 * it goes back to the game yet. Plain JSON: it travels in an address.
 */
export interface GameFormation {
  /** The game's id for it. */
  id: number;
  /** Its template's id in the game's data (`data/templates/*.json`), for its name. */
  template: string;
  /** Its nation's tag. */
  nation: string;
  /** 0 to 1. */
  org: number;
  supply: number;
  /** By unit of `data/units/land.json`: its live men, guns or vehicles. */
  elements: { unit: string; strength: number }[];
  /** On the march to the battle: the hours until it comes. None: it is in it. */
  arrives?: number;
}

export interface GameWing {
  id: number;
  template: string;
  nation: string;
  /** A unit of `data/units/air.json` and its live aircraft. */
  unit: string;
  aircraft: number;
  /** Its mission in the game: only a strike bombs; a patrol meets the enemy's wings and no more. */
  mission: 'strike' | 'patrol';
}

export interface GameSide {
  /** The nation with the most men in the battle: the side's flag. */
  tag: string;
  /** Every nation with a formation in it. */
  nations: string[];
  formations: GameFormation[];
  wings: GameWing[];
}

export interface GameBattle {
  v: 1;
  /** The game's hour, and the day it is (`YYYY-MM-DD`), with the hour of the day where the battle is (by its longitude). */
  tick: number;
  date: string;
  hour: number;
  /** The cell the battle is told at, and its latitude in degrees. */
  x: number;
  y: number;
  lat: number;
  /** The terrain there: an id of `data/terrain.json`. */
  terrain: string;
  /** What is built there: a city (urban ground, or a city of size 3 or more within contact of it), else a village. */
  town: 'village' | 'city';
  /** Cold in the far north and south, else the terrain's own. */
  climate: 'temperate' | 'dry' | 'cold';
  /** The side that holds the ground (most of its men stand, most of the other's march; both standing, the side the cell's controller is of), or null: the two met. */
  holder: 0 | 1 | null;
  /** Side 0 is the side of the formation asked for. */
  sides: [GameSide, GameSide];
  /** A draw for whoever fights it: the same battle at the same hour is fought the same. */
  seed: number;
}

/** The same battle from the other side: its side 1 first. */
export function turned(g: GameBattle): GameBattle {
  return { ...g, holder: g.holder === null ? null : g.holder === 0 ? 1 : 0, sides: [g.sides[1], g.sides[0]] };
}
