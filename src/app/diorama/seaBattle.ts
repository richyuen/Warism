/**
 * A battle at sea (ADR-1293): the game's sea battle (SPEC §6.2) fought ship by ship on a field of open water. Pure:
 * no page, no clock but its own minutes, the same from the same seed and the same orders.
 *
 * As the game: a gun reaches so far and does its hard attack on a ship (half where the armour beats it), a torpedo
 * its own, less by the screen of the other side's destroyers; only depth charges reach a submarine; a carrier's
 * squadrons strike once in a cycle, each a ship picked by its hit points; a fleet under half the ships it came with
 * breaks off, and a holed ship of one that does is lost or saved by how much it has taken.
 *
 * Its own: where each ship is. A ship fires at what is within its reach of itself (in the game, of its fleet), so
 * who closes and who keeps off is the fight; a salvo hits or misses whole; a torpedo runs to its ship.
 *
 * Under sail (1805 and 1848, ROADMAP R560) more of it is where each ship is and how she lies: she fires to her sides alone, so
 * near her enemy she turns one to him and sails along; shot that runs along a ship does half as much again; and she makes her
 * speed by the wind.
 */
import { stream } from './land';
import {
  APART, BEARS, broadside, CARRIER_CYCLE, DEPTH_EVERY, FIRE_HOUR, gunOn, HIT, LIMIT_MINUTES, LINE_PACE, OPEN_MAX, OPEN_MIN, RAKE, RAKE_ARC, SAIL_APART, SAIL_GAP, SAIL_LINE, SAIL_STAND_OFF, SAIL_TURN_AT,
  SALVO, screenOf, SEA_D, SEA_FIRE_SCALE, SEA_W, shipRule, STAND_OFF, STRIKE_FIRST, STRIKE_FLIGHT, strikeOn, TORPEDO_KM, TORPEDO_RELOAD, WIND_TOWARD, windPace, type ShipRule,
} from './seaRules';

export type SeaSide = 0 | 1;

export interface FleetSpec {
  id: number;
  template: string;
  nation: string;
  came: number;
  /** To the nearest of the enemy's fleets, km. */
  km: number;
  attack: number;
  defense: number;
  /** A ship: its element in the game, its unit, and the share of it shot away already. */
  ships: readonly { e: number; unit: string; wound: number }[];
  /** The squadrons on its carriers. */
  wings: readonly { unit: string; aircraft: number }[];
}

export interface SeaPlan {
  tags: readonly [string, string];
  fleets: readonly [readonly FleetSpec[], readonly FleetSpec[]];
  /** Between the nearest two fleets, in the field's units: km, and under sail quarters of one (`SAIL_UNITS`). */
  range: number;
}

export interface Ship {
  id: number;
  side: SeaSide;
  /** Its fleet: an index of `SeaBattle.fleets`. */
  fleet: number;
  e: number;
  rule: ShipRule;
  /** Km: east, and south. Its bow's way, radians from east toward south. */
  x: number;
  y: number;
  heading: number;
  /** Km a minute now. */
  speed: number;
  hp: number;
  /** Where it is ordered to, and the ship it is ordered at (its id; 0: none). `byHand`: the player's order, which the side's AI leaves alone. */
  goal: { x: number; y: number } | null;
  target: number;
  byHand: boolean;
  /** The minutes of its next salvo, spread of torpedoes and pattern of depth charges. */
  gunAt: number;
  torpedoAt: number;
  depthAt: number;
  /** Gone: sunk, or off the field; and when. */
  out: 'sunk' | 'left' | null;
  outAt: number;
  /** Hit at all, in this battle. */
  hit: boolean;
}

export interface Fleet {
  id: number;
  side: SeaSide;
  template: string;
  nation: string;
  came: number;
  attack: number;
  defense: number;
  wings: readonly { unit: string; aircraft: number }[];
  /** It has broken off: its ships make for their edge and fire no more. */
  leaving: boolean;
}

export interface Torpedo {
  id: number;
  from: number;
  to: number;
  x: number;
  y: number;
  dmg: number;
}

/** A strike on its way: it falls at `at`. */
export interface Raid {
  at: number;
  from: number;
  to: number;
  dmg: number;
}

export type SeaEvent =
  /** `side`: of a broadside, the side she fires to, 1 to starboard; `raked`: it runs along the ship it is fired at. */
  | { kind: 'salvo'; from: number; to: number; hit: boolean; heavy: boolean; side?: 1 | -1; raked?: boolean }
  | { kind: 'depth'; from: number; to: number; hit: boolean }
  | { kind: 'torpedo'; from: number; to: number; id: number }
  | { kind: 'torpedoEnd'; id: number; to: number; hit: boolean }
  | { kind: 'strike'; from: number; to: number; minutes: number }
  | { kind: 'bombs'; to: number }
  | { kind: 'sunk'; ship: number; holed: boolean }
  | { kind: 'left'; ship: number }
  | { kind: 'breaks'; fleet: number }
  | { kind: 'over'; winner: SeaSide };

export interface SeaBattle {
  seed: number;
  minute: number;
  tags: readonly [string, string];
  /** Its ships are of 1805's or 1848's time. */
  sail: boolean;
  ships: Ship[];
  fleets: Fleet[];
  torpedoes: Torpedo[];
  raids: Raid[];
  /** What happened in the last step, for the page. */
  events: SeaEvent[];
  /** Each side: whether its AI orders its ships; conceded. */
  ai: [boolean, boolean];
  over: { winner: SeaSide; minute: number } | null;
  serial: number;
  rand: () => number;
}

const hypot = (x: number, y: number): number => Math.sqrt(x * x + y * y);
export const afloat = (s: Ship): boolean => s.out === null;
export const shipOf = (b: SeaBattle, id: number): Ship | undefined => b.ships[id - 1];
export const between = (a: Ship, o: Ship): number => hypot(a.x - o.x, a.y - o.y);
/** The edge a side came from and leaves by: side 0 the west. */
export const homeX = (side: SeaSide): number => (side === 0 ? -1 : 1) * (SEA_W / 2);

/** A fleet's place in its side's order: the guns before, the carriers and the transports behind. */
function rear(f: FleetSpec): number {
  const classes = f.ships.map((s) => shipRule(s.unit).cls);
  if (classes.every((c) => c === 'tp')) return 2;
  if (classes.includes('cv')) return 1;
  return 0;
}

/** Where each squadron of a side under sail stands: its line, its first ship's place there, and how many ships that line has. Squadrons stand beside each other, as many ships as a line holds; those that keep to the rear in one of their own. */
function berths(order: readonly FleetSpec[]): { column: number; first: number; of: number }[] {
  const held: number[] = [];
  let back = -1;
  const out = order.map((spec) => {
    const n = spec.ships.length;
    if (rear(spec) !== back || held[held.length - 1]! + n > SAIL_LINE) held.push(0);
    back = rear(spec);
    const column = held.length - 1;
    const first = held[column]!;
    held[column] = first + n;
    return { column, first, of: 0 };
  });
  for (const o of out) o.of = held[o.column]!;
  return out;
}

export function newSeaBattle(plan: SeaPlan, seed: number): SeaBattle {
  const sail = plan.fleets.some((side) => side.some((f) => f.ships.some((s) => shipRule(s.unit).sail !== undefined)));
  const b: SeaBattle = { seed, minute: 0, tags: plan.tags, sail, ships: [], fleets: [], torpedoes: [], raids: [], events: [], ai: [false, true], over: null, serial: 0, rand: stream(seed ^ 0x5ea5) };
  const open = Math.min(OPEN_MAX, Math.max(OPEN_MIN, plan.range));
  for (const side of [0, 1] as const) {
    const way = side === 0 ? -1 : 1;
    const order = [...plan.fleets[side]].sort((p, q) => rear(p) - rear(q) || p.km - q.km || p.id - q.id);
    // In 1938 each fleet is a line of its own, behind the last.
    const lines = sail ? berths(order) : order.map((spec, column) => ({ column, first: 0, of: spec.ships.length }));
    order.forEach((spec, at) => {
      const { column, first, of } = lines[at]!;
      const fleet = b.fleets.length;
      b.fleets.push({ id: spec.id, side, template: spec.template, nation: spec.nation, came: spec.came, attack: spec.attack, defense: spec.defense, wings: spec.wings, leaving: false });
      // A line abreast, its heaviest ships in the middle; each fleet a line behind the last.
      const ships = [...spec.ships].map((s) => ({ ...s, rule: shipRule(s.unit) })).sort((p, q) => q.rule.hp - p.rule.hp || p.e - q.e);
      const line: typeof ships = [];
      ships.forEach((s, k) => (k % 2 === 0 ? line.push(s) : line.unshift(s)));
      const gap = Math.min(sail ? SAIL_GAP : 2.2, (SEA_D - 8) / Math.max(1, of));
      const x = way * Math.min(SEA_W / 2 - 2, open / 2 + column * 3.4 + (rear(spec) > 0 ? 3 : 0));
      line.forEach((s, k) => {
        const id = b.ships.length + 1;
        b.ships.push({
          id, side, fleet, e: s.e, rule: s.rule, x, y: (first + k - (of - 1) / 2) * gap + (column % 2 === 1 ? gap / 2 : 0), heading: side === 0 ? 0 : Math.PI, speed: 0,
          hp: s.rule.hp * Math.min(1, Math.max(0.02, 1 - s.wound)), goal: null, target: 0, byHand: false,
          gunAt: 1 + (id % SALVO[s.rule.cls]), torpedoAt: 2 + (id % 5), depthAt: 1 + (id % DEPTH_EVERY), out: null, outAt: 0, hit: false,
        });
      });
    });
  }
  return b;
}

/** The id of the fleet God Mode's ships sail in, by side: none of the game's (its ids are 1 and up). */
export const godFleetId = (side: SeaSide): number => -1 - side;

/**
 * A ship more for a side, at a place on the field: how God Mode sets one down (ROADMAP R431). It sails in a fleet of
 * its side's that is no fleet of the game's, whole, and fights as the rest; the result tells nothing of it.
 */
export function addShip(b: SeaBattle, side: SeaSide, unit: string, x: number, y: number): Ship {
  const rule = shipRule(unit);
  let fleet = b.fleets.findIndex((f) => f.id === godFleetId(side));
  if (fleet < 0) fleet = b.fleets.push({ id: godFleetId(side), side, template: '', nation: b.tags[side], came: 0, attack: 1, defense: 1, wings: [], leaving: false }) - 1;
  b.fleets[fleet]!.came++;
  const id = b.ships.length + 1;
  const ship: Ship = {
    id, side, fleet, e: 0, rule, x: Math.min(SEA_W / 2 - 1, Math.max(-SEA_W / 2 + 1, x)), y: Math.min(SEA_D / 2 - 1, Math.max(-SEA_D / 2 + 1, y)), heading: side === 0 ? 0 : Math.PI, speed: 0,
    hp: rule.hp, goal: null, target: 0, byHand: false, gunAt: b.minute + 1 + (id % SALVO[rule.cls]), torpedoAt: b.minute + 2 + (id % 5), depthAt: b.minute + 1 + (id % DEPTH_EVERY), out: null, outAt: 0, hit: false,
  };
  b.ships.push(ship);
  return ship;
}

/** Whether a ship has a weapon another can be hit by: a gun or a torpedo for one on the surface, depth charges for a submarine. */
export const canHurt = (a: ShipRule, o: ShipRule): boolean => (o.cls === 'ss' ? a.asw > 0 : a.hard > 0 || a.torpedo > 0);
/** How near it closes on a ship to fight it: within its torpedoes of a ship worth one, else within its guns. */
export function standOff(a: ShipRule, o: ShipRule): number {
  if (a.sail) return SAIL_STAND_OFF * a.rangeKm;
  if (o.cls === 'ss') return STAND_OFF * a.rangeKm;
  if (a.torpedo > 0 && (o.cls !== 'dd' || a.hard === 0)) return STAND_OFF * a.torpedoKm;
  return STAND_OFF * (a.hard > 0 ? a.rangeKm : a.torpedoKm);
}

/** The screen of `side` against torpedoes now. */
function screen(b: SeaBattle, side: SeaSide): number {
  let dd = 0;
  let big = 0;
  for (const s of b.ships) {
    if (s.side !== side || !afloat(s)) continue;
    if (s.rule.cls === 'dd') dd++;
    else if (s.rule.cls !== 'ss') big++;
  }
  return screenOf(dd, big);
}

function strike(b: SeaBattle, t: Ship, dmg: number): void {
  if (!afloat(t) || dmg <= 0) return;
  t.hit = true;
  t.hp -= dmg;
  if (t.hp <= 0) {
    t.hp = 0;
    t.out = 'sunk';
    t.outAt = b.minute;
    b.events.push({ kind: 'sunk', ship: t.id, holed: false });
  }
}

/** The nearest of the enemy's ships afloat that `pass` takes, within `reach` of `s`; the one it is ordered at before any. */
function pick(b: SeaBattle, s: Ship, reach: number, pass: (o: Ship) => boolean): Ship | null {
  const ordered = shipOf(b, s.target);
  if (ordered && afloat(ordered) && pass(ordered) && between(s, ordered) <= reach) return ordered;
  let best: Ship | null = null;
  let bd = Infinity;
  for (const o of b.ships) {
    if (o.side === s.side || !afloat(o) || !pass(o)) continue;
    const d = between(s, o);
    if (d <= reach && d < bd) [best, bd] = [o, d];
  }
  return best;
}

/** An angle as a turn: from −π to π. */
function turnOf(a: number): number {
  let t = a;
  while (t > Math.PI) t -= 2 * Math.PI;
  while (t < -Math.PI) t += 2 * Math.PI;
  return t;
}
const bearing = (s: Ship, o: Ship): number => Math.atan2(o.y - s.y, o.x - s.x);
/** Whether a ship's broadside bears on another: he is off one of her sides. */
export const bears = (s: Ship, o: Ship): boolean => Math.abs(Math.sin(bearing(s, o) - s.heading)) >= Math.cos(BEARS);
/** Whether her shot runs along him: she is off his bow or his stern. */
export const rakes = (s: Ship, o: Ship): boolean => Math.abs(Math.cos(bearing(s, o) - o.heading)) >= Math.cos(RAKE_ARC);

/**
 * How a ship steers near her enemy under sail, and how much way she keeps on: her bow on him at `SAIL_TURN_AT` of her guns' reach, her
 * side to him at her stand-off, edging away nearer than that. Of the two ways round the one that turns her least; bow on,
 * where they are as far, the one before the wind, so that a line turns as one; neither if it takes her off the field.
 */
function alongside(s: Ship, o: Ship): { heading: number; way: number } {
  const at = bearing(s, o);
  const near = standOff(s.rule, o.rule);
  const lean = Math.min(1, Math.max(-0.22, (between(s, o) - near) / (SAIL_TURN_AT * s.rule.rangeKm - near)));
  let best = s.heading;
  let bc = Infinity;
  for (const side of [1, -1] as const) {
    const h = at + side * (1 - lean) * (Math.PI / 2);
    const y = s.y + 5 * Math.sin(h);
    const x = s.x + 5 * Math.cos(h);
    const off = Math.abs(y) > SEA_D / 2 - 1 || Math.abs(x) > SEA_W / 2 - 1;
    const cost = Math.abs(turnOf(h - s.heading)) - 0.4 * Math.cos(h - WIND_TOWARD) + (off ? 4 : 0);
    if (cost < bc) [best, bc] = [h, cost];
  }
  return { heading: best, way: LINE_PACE + (1 - LINE_PACE) * Math.max(0, lean) };
}

function sail(b: SeaBattle, s: Ship): void {
  const fleet = b.fleets[s.fleet]!;
  let to: { x: number; y: number } | null;
  let stop = 0.3;
  /** The enemy she turns her side to: the one she is ordered at, once he is near; at rest, the nearest in her reach. */
  let facing: Ship | null = null;
  if (fleet.leaving) to = { x: homeX(s.side) * 1.2, y: s.y };
  else {
    const t = shipOf(b, s.target);
    if (t && afloat(t)) {
      to = t;
      stop = standOff(s.rule, t.rule);
      if (broadside(s.rule) && between(s, t) <= SAIL_TURN_AT * s.rule.rangeKm) facing = t;
    } else {
      s.target = 0;
      to = s.goal;
      if (!to && broadside(s.rule)) facing = pick(b, s, s.rule.rangeKm, () => true);
    }
  }
  const top = (s.rule.kmh / 60) * windPace(s.rule, s.heading);
  let want = 0;
  if (facing) {
    const { heading, way } = alongside(s, facing);
    const turn = turnOf(heading - s.heading);
    s.heading += Math.max(-s.rule.turn, Math.min(s.rule.turn, turn));
    // At rest she only turns.
    if (to) want = top * way * Math.max(0.35, Math.cos(turn));
  } else if (to) {
    const d = hypot(to.x - s.x, to.y - s.y);
    if (d > stop) {
      const turn = turnOf(Math.atan2(to.y - s.y, to.x - s.x) - s.heading);
      s.heading += Math.max(-s.rule.turn, Math.min(s.rule.turn, turn));
      // Slower through a turn: no ship swings about at full speed.
      want = Math.min(top * Math.max(0.35, Math.cos(turn)), d - stop);
    } else if (to === s.goal) s.goal = null;
  }
  s.speed += Math.max(-top / 3, Math.min(top / 3, want - s.speed));
  s.x += Math.cos(s.heading) * s.speed;
  s.y += Math.sin(s.heading) * s.speed;
  if (fleet.leaving) {
    if (Math.abs(s.x) >= SEA_W / 2) {
      // Off the field. A holed ship is lost or saved by what it has taken, as the game has one that breaks off.
      const holed = 1 - s.hp / s.rule.hp;
      if (holed > 0 && b.rand() < holed) {
        s.out = 'sunk';
        b.events.push({ kind: 'sunk', ship: s.id, holed: true });
      } else {
        s.out = 'left';
        s.hp = s.rule.hp;
        b.events.push({ kind: 'left', ship: s.id });
      }
      s.outAt = b.minute;
    }
    return;
  }
  s.x = Math.max(-SEA_W / 2 + 1, Math.min(SEA_W / 2 - 1, s.x));
  s.y = Math.max(-SEA_D / 2 + 1, Math.min(SEA_D / 2 - 1, s.y));
}

function fire(b: SeaBattle, s: Ship): void {
  const fleet = b.fleets[s.fleet]!;
  const r = s.rule;
  const scale = (o: Ship): number => fleet.attack / b.fleets[o.fleet]!.defense;
  if (r.hard > 0 && r.rangeKm > 0 && b.minute >= s.gunAt) {
    const t = pick(b, s, r.rangeKm, (o) => o.rule.cls !== 'ss' && (!r.sail || bears(s, o)));
    if (t) {
      s.gunAt = b.minute + SALVO[r.cls];
      const hit = b.rand() < HIT;
      const raked = r.sail !== undefined && rakes(s, t);
      b.events.push({ kind: 'salvo', from: s.id, to: t.id, hit, heavy: r.cls === 'bb' || r.cls === 'ca', ...(r.sail ? { side: Math.sin(bearing(s, t) - s.heading) > 0 ? 1 : -1, raked } : {}) });
      if (hit) strike(b, t, (gunOn(r, t.rule) * scale(t) * (raked ? RAKE : 1) * SALVO[r.cls]) / FIRE_HOUR / HIT);
    }
  }
  if (r.torpedo > 0 && b.minute >= s.torpedoAt) {
    // At a ship worth a torpedo before a destroyer.
    const t = pick(b, s, r.torpedoKm, (o) => o.rule.cls !== 'ss' && o.rule.cls !== 'dd') ?? pick(b, s, r.torpedoKm, (o) => o.rule.cls !== 'ss');
    if (t) {
      s.torpedoAt = b.minute + TORPEDO_RELOAD;
      const dmg = (r.torpedo * SEA_FIRE_SCALE * scale(t) * (t.rule.cls === 'dd' ? 1 : screen(b, t.side)) * TORPEDO_RELOAD) / FIRE_HOUR;
      const id = ++b.serial;
      b.torpedoes.push({ id, from: s.id, to: t.id, x: s.x, y: s.y, dmg });
      b.events.push({ kind: 'torpedo', from: s.id, to: t.id, id });
    }
  }
  if (r.asw > 0 && b.minute >= s.depthAt) {
    const t = pick(b, s, r.rangeKm, (o) => o.rule.cls === 'ss');
    if (t) {
      s.depthAt = b.minute + DEPTH_EVERY;
      const hit = b.rand() < HIT;
      b.events.push({ kind: 'depth', from: s.id, to: t.id, hit });
      if (hit) strike(b, t, (r.asw * SEA_FIRE_SCALE * scale(t) * DEPTH_EVERY) / FIRE_HOUR / HIT);
    }
  }
}

/** The carriers' strikes of the minute: each squadron of a fleet with a carrier afloat at one ship, picked by its hit points. */
function launch(b: SeaBattle): void {
  if (b.minute < STRIKE_FIRST || (b.minute - STRIKE_FIRST) % (CARRIER_CYCLE * FIRE_HOUR) !== 0) return;
  b.fleets.forEach((fleet, k) => {
    if (fleet.leaving || fleet.wings.length === 0) return;
    const carrier = b.ships.find((s) => s.fleet === k && afloat(s) && s.rule.cls === 'cv');
    if (!carrier) return;
    const targets = b.ships.filter((o) => o.side !== fleet.side && afloat(o) && o.rule.cls !== 'ss');
    if (targets.length === 0) return;
    for (const wing of fleet.wings) {
      let total = 0;
      for (const o of targets) total += o.hp;
      let at = b.rand() * total;
      let t = targets[targets.length - 1]!;
      for (const o of targets) {
        at -= o.hp;
        if (at < 0) {
          t = o;
          break;
        }
      }
      const dmg = (wing.aircraft * strikeOn(wing.unit, t.rule) * fleet.attack) / b.fleets[t.fleet]!.defense;
      if (dmg <= 0) continue;
      b.raids.push({ at: b.minute + STRIKE_FLIGHT, from: carrier.id, to: t.id, dmg });
      b.events.push({ kind: 'strike', from: carrier.id, to: t.id, minutes: STRIKE_FLIGHT });
    }
  });
}

/** Whether a fleet has anything that can hurt a ship of the enemy's afloat. */
function armed(b: SeaBattle, k: number): boolean {
  const fleet = b.fleets[k]!;
  const mine = b.ships.filter((s) => s.fleet === k && afloat(s));
  const theirs = b.ships.filter((o) => o.side !== fleet.side && afloat(o));
  if (fleet.wings.length > 0 && mine.some((s) => s.rule.cls === 'cv') && theirs.some((o) => o.rule.cls !== 'ss')) return true;
  return mine.some((s) => theirs.some((o) => canHurt(s.rule, o.rule)));
}

/** What each side has left of its ships' hit points, of what they have whole. */
export function shareLeft(b: SeaBattle, side: SeaSide): number {
  let had = 0;
  let has = 0;
  for (const s of b.ships) {
    if (s.side !== side) continue;
    had += s.rule.hp;
    if (s.out !== 'sunk') has += s.hp;
  }
  return had > 0 ? has / had : 0;
}

function end(b: SeaBattle, winner: SeaSide): void {
  b.over = { winner, minute: b.minute };
  b.events.push({ kind: 'over', winner });
}

/** A side gives the battle up: every fleet of it breaks off. */
export function concede(b: SeaBattle, side: SeaSide): void {
  b.fleets.forEach((f, k) => {
    if (f.side !== side || f.leaving) return;
    f.leaving = true;
    b.events.push({ kind: 'breaks', fleet: k });
  });
}

/**
 * Every ship's way in a minute. Under sail they go at once, each by where all lay before it: a side that moves first is
 * answered by the other within the minute, and how two lines lie to each other is the fight there. The side in the west,
 * the player's, lost two battles in three between equal fleets by it.
 */
function sailAll(b: SeaBattle): void {
  if (!b.sail) {
    for (const s of b.ships) if (afloat(s)) sail(b, s);
    return;
  }
  const to = b.ships.map((s) => {
    const { x, y } = s;
    if (afloat(s)) sail(b, s);
    const then = { x: s.x, y: s.y };
    [s.x, s.y] = [x, y];
    return then;
  });
  b.ships.forEach((s, k) => Object.assign(s, to[k]));
}

/** One minute a step. */
export function stepSea(b: SeaBattle, minutes = 1): void {
  b.events = [];
  for (let n = 0; n < minutes && !b.over; n++) {
    b.minute++;
    sailAll(b);
    // Apart: two ships too near push off, each half the way.
    const apart = b.sail ? SAIL_APART : APART;
    for (let i = 0; i < b.ships.length; i++) {
      const a = b.ships[i]!;
      if (!afloat(a)) continue;
      for (let j = i + 1; j < b.ships.length; j++) {
        const o = b.ships[j]!;
        if (!afloat(o)) continue;
        const dx = o.x - a.x;
        const dy = o.y - a.y;
        const d = hypot(dx, dy);
        if (d >= apart) continue;
        const push = (apart - d) / 2;
        const [ux, uy] = d > 1e-6 ? [dx / d, dy / d] : [0, 1];
        a.x -= ux * push;
        a.y -= uy * push;
        o.x += ux * push;
        o.y += uy * push;
      }
    }
    for (const s of b.ships) if (afloat(s) && !b.fleets[s.fleet]!.leaving) fire(b, s);
    launch(b);
    // Torpedoes run to their ships.
    b.torpedoes = b.torpedoes.filter((t) => {
      const to = shipOf(b, t.to)!;
      if (!afloat(to)) {
        b.events.push({ kind: 'torpedoEnd', id: t.id, to: t.to, hit: false });
        return false;
      }
      const d = hypot(to.x - t.x, to.y - t.y);
      if (d <= TORPEDO_KM) {
        const hit = b.rand() < HIT;
        b.events.push({ kind: 'torpedoEnd', id: t.id, to: t.to, hit });
        if (hit) strike(b, to, t.dmg / HIT);
        return false;
      }
      t.x += ((to.x - t.x) / d) * TORPEDO_KM;
      t.y += ((to.y - t.y) / d) * TORPEDO_KM;
      return true;
    });
    b.raids = b.raids.filter((r) => {
      if (r.at > b.minute) return true;
      const to = shipOf(b, r.to)!;
      if (afloat(to)) {
        b.events.push({ kind: 'bombs', to: to.id });
        strike(b, to, r.dmg);
      }
      return false;
    });
    // Who breaks off: a fleet under half the ships it came with; one with nothing that can hurt the enemy, once it is hit.
    // Not in the minute the last of a side went: the battle is over then, and the side left holds the water (with no
    // enemy afloat nothing "can hurt the enemy", and every battle won was the winner's breaking off; critic run 97).
    // Under sail one with nothing that can hurt him goes by the game's rule alone (R560): its hunters are hardly faster
    // than it, and at the first hit every convoy was off the field before they were up with it, which in the game is lost.
    const both = [0, 1].every((side) => b.ships.some((s) => s.side === side && afloat(s)));
    b.fleets.forEach((fleet, k) => {
      if (fleet.leaving || !both) return;
      const mine = b.ships.filter((s) => s.fleet === k && afloat(s));
      if (mine.length === 0) return;
      if (2 * mine.length < fleet.came || (!b.sail && mine.some((s) => s.hit) && !armed(b, k))) {
        fleet.leaving = true;
        b.events.push({ kind: 'breaks', fleet: k });
      }
    });
    const left = [0, 1].map((side) => b.ships.some((s) => s.side === side && afloat(s)));
    if (!left[0] || !left[1]) {
      const winner: SeaSide = left[0] ? 0 : left[1] ? 1 : shareLeft(b, 0) > shareLeft(b, 1) ? 0 : 1;
      end(b, winner);
    } else if ([0, 1].every((side) => b.fleets.every((f) => f.side !== side || f.leaving || !b.ships.some((s) => b.fleets[s.fleet] === f && afloat(s))))) {
      // Both break off: the side with more of its ships left holds the water and wins (ADR-1305, R365); its fleets are
      // not sent back as on the retreat (`seaResultOf`).
      end(b, shareLeft(b, 0) > shareLeft(b, 1) ? 0 : 1);
    } else if (b.minute >= LIMIT_MINUTES) end(b, shareLeft(b, 0) >= shareLeft(b, 1) ? 0 : 1);
  }
}

/** Orders: ships of a side to a place, keeping their order about its middle (closed up where they were spread wide). */
export function orderMove(b: SeaBattle, ids: readonly number[], x: number, y: number, byHand = true): void {
  const ships = ids.map((id) => shipOf(b, id)).filter((s): s is Ship => s !== undefined && afloat(s) && !b.fleets[s.fleet]!.leaving);
  if (ships.length === 0) return;
  const cx = ships.reduce((n, s) => n + s.x, 0) / ships.length;
  const cy = ships.reduce((n, s) => n + s.y, 0) / ships.length;
  const spread = Math.max(1, ...ships.map((s) => hypot(s.x - cx, s.y - cy)));
  const close = Math.min(1, ((b.sail ? 2.4 : 1.2) * Math.sqrt(ships.length)) / spread + 0.35);
  for (const s of ships) {
    s.goal = { x: Math.max(-SEA_W / 2 + 1, Math.min(SEA_W / 2 - 1, x + (s.x - cx) * close)), y: Math.max(-SEA_D / 2 + 1, Math.min(SEA_D / 2 - 1, y + (s.y - cy) * close)) };
    s.target = 0;
    s.byHand = byHand;
  }
}

/** Orders: ships at one of the enemy's. Those with nothing that can hurt it are not sent. */
export function orderAttack(b: SeaBattle, ids: readonly number[], target: number, byHand = true): void {
  const t = shipOf(b, target);
  if (!t || !afloat(t)) return;
  for (const id of ids) {
    const s = shipOf(b, id);
    if (!s || !afloat(s) || s.side === t.side || b.fleets[s.fleet]!.leaving) continue;
    if (!canHurt(s.rule, t.rule)) continue;
    s.target = t.id;
    s.goal = null;
    s.byHand = byHand;
  }
}

/** What the battle left, by fleet and element, for the game (`SeaResult` of `src/shared/gameSeaBattle.ts`). Null: not over. */
export function seaResultOf(b: SeaBattle): { winner: SeaSide; minutes: number; fleets: { id: number; breaks: boolean; ships: { e: number; ships: number; wound: number }[] }[] } | null {
  if (!b.over) return null;
  // God Mode's fleets (R431) are none of the game's: left out.
  const fleets = b.fleets.flatMap((fleet, k) => {
    if (fleet.id < 0) return [];
    const by = new Map<number, { e: number; ships: number; wound: number }>();
    for (const s of b.ships) {
      if (s.fleet !== k) continue;
      let row = by.get(s.e);
      if (!row) by.set(s.e, (row = { e: s.e, ships: 0, wound: 0 }));
      if (s.out === 'sunk') continue;
      row.ships++;
      // A ship still on the field when it ended keeps what it has taken; one that got away was saved whole.
      row.wound = Math.max(row.wound, Math.min(0.999, Math.round((1 - s.hp / s.rule.hp) * 1000) / 1000));
    }
    const any = [...by.values()].some((r) => r.ships > 0);
    // The winner holds the water (ADR-1305): none of its fleets breaks off, even one that turned for its edge before
    // the other side broke off too or went down; every loser's fleet with a ship left does.
    return [{ id: fleet.id, breaks: any && fleet.side !== b.over!.winner, ships: [...by.values()].sort((p, q) => p.e - q.e) }];
  });
  return { winner: b.over.winner, minutes: b.over.minute, fleets };
}
