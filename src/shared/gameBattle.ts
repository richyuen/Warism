/**
 * A land battle of the game as data, for whoever fights it elsewhere (the battle diorama, ADR-1279): where it
 * is, who holds the ground, each side's formations as the game holds them, the wings sent at it, the formations
 * on the march to it. Made by `src/sim/systems/gameBattle.ts` from a world, read by `src/app/diorama`. Its
 * result goes back as one command (`resultCommand`, ADR-1281). Plain JSON: it travels in an address.
 */
import type { FlagSpec } from './flags';
import type { BattleResultCommand } from './commands';

/**
 * A hero's fire at a hero takes this share of its health an hour at the most (ADR-1346), in the game and in a battle
 * fought by hand alike: a hero's attack is thousands and the other is one unit, so uncapped the first hour (by hand,
 * the first shot) ended both.
 */
export const HERO_DUEL_SHARE = 0.05;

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
  /**
   * By unit of `data/units/land.json`: its live men, guns or vehicles. `wound`: of a hero's one element, what it has
   * taken, 0 to 1 (its health is 1 − wound; ADR-1341); none where it has taken nothing.
   */
  elements: { unit: string; strength: number; wound?: number }[];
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
  /**
   * That nation's name as the game has it now (a key of the game's text, or `=` and a name given in the game), and
   * the flag of one no scenario gives a flag: a nation founded in the game, whose tag is `N` and its number.
   */
  name?: string;
  flag?: FlagSpec;
  /**
   * A flag drawn in the game for that nation: its 36 by 24 pixels (0xRRGGBB) in runs of a value and a count. And
   * the tag whose flag it flies instead of its own: an identity taken on the historical track.
   */
  pixels?: number[];
  flies?: string;
  /** What its men are worth beside others', in a world with rules of war of its own (`Warfare.worthOf`, by its nations' men): its fire is as much more. None: 1. */
  worth?: number;
}

export interface GameBattle {
  v: 1;
  /** The world whose arms, looks and flags are its own (ROADMAP R560). None: 1938's. */
  world?: '1805' | '1848';
  /** The game's hour, and the day it is (`YYYY-MM-DD`), with the hour of the day where the battle is (by its longitude). */
  tick: number;
  date: string;
  hour: number;
  /** The cell the battle is told at, and its latitude in degrees. */
  x: number;
  y: number;
  lat: number;
  /** The city nearest it, by its name in the game: the battle is called by it. */
  place?: string;
  /** The terrain there: an id of `data/terrain.json`. */
  terrain: string;
  /**
   * The place itself (ADR-1290): a number of its cell (the same place is fought on the same ground), the terrain
   * of the nine cells about it (row by row from the north-west, the cell itself the fifth; off the map: water),
   * and the way from side 0's men to side 1's on the map (east, south; each −1 to 1, both 0 where they stand as one).
   */
  ground?: number;
  around?: string[];
  facing?: [number, number];
  /**
   * The side that fights from a beach (ADR-1291): it does not hold the ground, and most of its men are fed over a
   * beach and by no network of the land (`supplyBeach`): they came by sea and the sea is at their back.
   */
  landing?: 0 | 1;
  /** What is built there: a city (urban ground, or a city of size 3 or more within contact of it), else a village. */
  town: 'village' | 'city';
  /** Cold in the far north and south, else the terrain's own. */
  climate: 'temperate' | 'dry' | 'cold';
  /** The side that holds the ground (most of its men stand, most of the other's march; both standing, the side the cell's controller is of), or null: the two met. */
  holder: 0 | 1 | null;
  /** Side 0 is the side of the formation asked for. */
  sides: [GameSide, GameSide];
  /** A draw for whoever fights it: the same battle at the same hour is fought the same. */
  /** The index of each unit named here in the world's rules: a result goes back by it (`resultCommand`). */
  units: Record<string, number>;
  seed: number;
}

/**
 * The command that takes a fought battle's result back to the world (ADR-1281): of the formations that were in the
 * fight when it was handed over and came onto the field, and of its wings. `asked`: the formation the battle was
 * asked of.
 */
export function resultCommand(
  g: GameBattle,
  asked: number,
  result: {
    formations: readonly { id: number; elements: readonly { unit: string; strength: number; wound?: number }[]; org: number; retreats: boolean; arrived: boolean }[];
    wings: readonly { id: number; unit: string; aircraft: number }[];
  },
): BattleResultCommand {
  const unit = (id: string): number => (g.units as Record<string, number> | undefined)?.[id] ?? -1;
  const late = new Set(g.sides.flatMap((s) => s.formations.filter((f) => f.arrives !== undefined).map((f) => f.id)));
  return {
    kind: 'battleResult', id: asked, tick: g.tick,
    formations: result.formations.filter((f) => f.arrived && !late.has(f.id)).map((f) => ({ id: f.id, left: f.elements.filter((e) => unit(e.unit) >= 0).map((e) => ({ unit: unit(e.unit), strength: e.strength, ...(typeof e.wound === 'number' ? { wound: Math.min(0.999, Math.max(0, e.wound)) } : {}) })), org: Math.min(1, Math.max(0, f.org)), retreats: f.retreats })),
    wings: result.wings.filter((w) => unit(w.unit) >= 0).map((w) => ({ id: w.id, unit: unit(w.unit), aircraft: w.aircraft })),
  };
}

/**
 * The battle left to the game (ADR-1288): what each of its formations has left (the sum of its elements'
 * strengths; 0: gone) once the formation asked of is in no battle, or after `hours` at the most (`over`: false).
 */
export interface BattleLeft {
  hours: number;
  over: boolean;
  left: Record<string, number>;
  /** Each formation's men before and left (R352): its elements' strengths by their units' men. */
  menBefore?: Record<string, number>;
  men?: Record<string, number>;
}

/** `left` by side: what each side had in the battle and has left, by the game's own play of it. */
export function leftBySide(g: GameBattle, left: BattleLeft): { hours: number; over: boolean; sides: { before: number; left: number; menBefore?: number; menLeft?: number }[] } {
  const sum = (es: readonly { strength: number }[]): number => es.reduce((n, e) => n + e.strength, 0);
  const sides = g.sides.map((s) => {
    const fs = s.formations.filter((f) => f.arrives === undefined);
    const before = fs.reduce((n, f) => n + sum(f.elements), 0);
    const out: { before: number; left: number; menBefore?: number; menLeft?: number } = { before, left: Math.min(before, fs.reduce((n, f) => n + Math.min(sum(f.elements), Math.max(0, Number(left.left[f.id]) || 0)), 0)) };
    if (left.menBefore && left.men) {
      const mb = left.menBefore;
      const ml = left.men;
      out.menBefore = fs.reduce((n, f) => n + Math.max(0, Number(mb[f.id]) || 0), 0);
      out.menLeft = Math.min(out.menBefore, fs.reduce((n, f) => n + Math.min(Math.max(0, Number(mb[f.id]) || 0), Math.max(0, Number(ml[f.id]) || 0)), 0));
    }
    return out;
  });
  return { hours: left.hours, over: left.over, sides };
}

/** What a fought battle cost, for the game to tell after it (ADR-1287): by side, and by formation of each. */
export interface BattleSummary {
  place: string;
  winner: 0 | 1;
  /** The same battle left to the game, where it was reckoned in time (ADR-1288). */
  game?: { hours: number; over: boolean; sides: { before: number; left: number; menBefore?: number; menLeft?: number }[] };
  /** A sea battle's (R387): titled off its place and on its sea, `waters` the sea's name ('' with none). */
  atSea?: { waters: string };
  /** The sides' and formations' figures are men (R382: as the diorama's end card counts them), else elements' strengths or ships. */
  men?: boolean;
  sides: { tag: string; name: string; before: number; left: number; formations: { id: number; template: string; before: number; left: number; retreats: boolean }[] }[];
}

/**
 * The summary of `result` on `g`: before and left, of the formations that fought. Those that never came onto the field
 * are as they were. In men where the result has every formation's (`men`, `lost`: the diorama's end card's count, R382),
 * else in elements' strengths.
 */
export function summaryOf(
  g: GameBattle,
  result: { winner: 0 | 1; formations: readonly { id: number; elements: readonly { unit: string; strength: number }[]; retreats: boolean; arrived: boolean; men?: number; lost?: number }[] },
): BattleSummary {
  const sum = (es: readonly { strength: number }[]): number => es.reduce((n, e) => n + e.strength, 0);
  const count = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const by = new Map(result.formations.map((f) => [f.id, f]));
  const fought = g.sides.flatMap((s) => s.formations.filter((f) => f.arrives === undefined));
  const men = fought.length > 0 && fought.every((f) => count(by.get(f.id)?.men) && count(by.get(f.id)?.lost));
  const sides = g.sides.map((s) => {
    const formations = s.formations.filter((f) => f.arrives === undefined).map((f) => {
      const r = by.get(f.id);
      const before = men ? Math.round(r!.men!) : sum(f.elements);
      const left = !r?.arrived ? before : men ? Math.max(0, before - Math.round(r.lost!)) : Math.min(before, sum(r.elements));
      return { id: f.id, template: f.template, before, left, retreats: r?.arrived === true && r.retreats };
    });
    return { tag: s.tag, name: s.name ?? `nation.${s.tag}`, before: formations.reduce((n, f) => n + f.before, 0), left: formations.reduce((n, f) => n + f.left, 0), formations };
  });
  return { place: g.place ?? '', winner: result.winner, ...(men ? { men: true } : {}), sides };
}

/** The battle with none on the march to it: as the game's own hour has it. */
export function withoutLate(g: GameBattle): GameBattle {
  const sides = g.sides.map((s) => ({ ...s, formations: s.formations.filter((f) => f.arrives === undefined) })) as [GameSide, GameSide];
  return { ...g, sides };
}

/** The same battle from the other side: its side 1 first. */
export function turned(g: GameBattle): GameBattle {
  return { ...g, holder: g.holder === null ? null : g.holder === 0 ? 1 : 0, sides: [g.sides[1], g.sides[0]] };
}
