/**
 * The diorama's battle (ADR-1265, ADR-1266): two formations of nations at war in contact, as SPEC §5 has a
 * battle, each ball one element. Pure: a state, orders, and a step by hours, with every draw from the seed.
 *
 * As the sim (§5.2): an element keeps a target for `COOLDOWN` hours, else picks one among the enemies it
 * can reach by weight eff × strength × hp × 1/(1 + distance); a volley's damage in the target's units is
 *   eff × fullness × FIRE_SCALE × the ground's attack figure × (ORG_FIRE + (1 − ORG_FIRE) org) × combined arms
 *       × the arms factors ÷ the ground's defence (a target standing still) ÷ hpPerUnit;
 * armour loses whole tanks, one more by a draw; a formation loses org 1 ÷ lossToBreak × the share of its men
 * lost in the hour, and retreats under RETREAT_ORG: the battle's end.
 *
 * The diorama's own (`rules.ts`): the field is open country (`land.ts`), with no tile to it. An element is at a
 * point and marches to a point by the way `land.ts` finds, its pace the ground's under it; two do not stand
 * on one spot (each has a footprint, and those that meet part), nor in a trunk or a rock. A weapon has a
 * reach, and an element on the march does not fire; a volley is `VOLLEY_HOURS` hours of fire at once, and lands
 * when its shot does, where the sim sums an hour's volleys and applies them after. A ball is out of the fight
 * by the formation's rule on itself: its own org is 1 less the share of its men lost ÷ lossToBreak, and under
 * RETREAT_ORG it is knocked out where it stands (a quarter of its men lost). Its formation counts it lost with
 * all its men, and stands twice as long as one on the map (`GROUP_LOSS_TO_BREAK`): a battle here is fought to
 * a finish, three or four balls of ten out, where a rout after the first two would be over before an order
 * was given. A ball of the time of powder (ROADMAP R560) is out with a tenth of its men lost (`UnitRule.breaks`): it broke, and
 * runs from the field with the rest, so that what its formation has left is what the ball had left.
 */
import { HERO_DUEL_SHARE } from '../../shared/gameBattle';
import { canStand, hash01, heightAt, kindAt, navCost, navX, navY, openNode, reachFrom, routeTo, SOLID_SHARE, solidsNear, type Land, type Point, type Reach, type Solid } from './land';
import {
  COMBINED_ARMS, CONTACT_CELLS, COOLDOWN, effectiveness, enterHours, FIRE_SCALE, FLIGHT_HOURS, FLIGHT_HOURS_GUN, GROUP_LOSS_TO_BREAK, IN_THE_OPEN, isClose, isOpen,
  AA_FIRE, AA_REACH, AIR_FIGHT_HOURS, AIR_FIRE, AIR_STRIKE, FLAK_BLUNT, airRule, ATTACK_SUPPLY_LOSS, BREAK_OFF, DISPERSED_STRIKE, HEIGHT_FIRE, STRIKE_EVERY, STRIKE_FIRE, STRIKE_FIRST, STRIKE_RADIUS, type AirRule, LANDING_HOURS, LANDING_ORG, LIMIT_HOURS, NIGHT_SIGHT, HEIGHT_FIRE_MAX, HEIGHT_FIRE_MIN, HEIGHT_REACH, HEIGHT_REACH_MAX, ORG_FIRE, POWDER_FIRE, POWDER_PACE, READY_HOURS, READY_HOURS_GUN,
  RESERVE_HOURS, RETREAT_ORG, STALL_HOURS, SUPPLY_FIRE, SUPPRESSED, Terrain, terrainAttack, terrainDefense, TOWN_HOURS, TOWN_REACH, unitRule, UNSCREENED, VOLLEY_HOURS, WEATHER, WORKS, WORKS_REACH,
  HERO_UNITS, WITHDRAW_SPEED, type Arm, type Group, type UnitRule, type Weather,
} from './rules';
import { fieldForces, formationResult, type Forces, type FormationResult, type WingResult, type Wings } from './forces';

export type SideId = 0 | 1;

export interface Element {
  id: number;
  side: SideId;
  rule: UnitRule;
  /** What is left of its `rule.size` men, guns or tanks. */
  units: number;
  /**
   * A hero's alone (ADR-1341): its health, 1 to 0, as the game holds it (1 − its wound). What reaches it wears this
   * down and it is out when none is left; any other tank is knocked out whole on a draw.
   */
  health?: number;
  /** Where it is on the field: x east, y south, the field's middle at 0, 0. */
  x: number;
  y: number;
  /** The points it marches by, the next first, the last where it is bound. Empty: it stands. */
  path: Point[];
  /** Where it was sent, or null. */
  goal: Point | null;
  /** Its march is after the enemy it was set on: it halts when it bears. */
  chasing: boolean;
  /** Where it is to fight its way to (a move-attack): it halts to fire at what it comes on, and goes on when none is left in reach. */
  march: Point | null;
  /** What is left of its way when it last made some, and the hour: an element that makes none is held up. */
  left: number;
  leftAt: number;
  /** Times it has been held up on this march; until this hour it passes through its own side's. */
  held: number;
  squeeze: number;
  /** The side it goes round what stands in its way: 1 to its right, -1 to its left. */
  veer: 1 | -1;
  /** Radians: 0 east (+x), a quarter turn south (+y). */
  heading: number;
  /** The way it is to face where it is bound (a line drawn for it, ADR-1271), or null: as it comes. */
  face: number | null;
  /** The player has given it an order: its side's AI leaves it alone until it is handed back (ADR-1273). */
  own: boolean;
  /** The enemy it fires at and the hours it keeps it; the one it was ordered to attack (-1: none). */
  target: number;
  keep: number;
  focus: number;
  /** The hour of its next volley. */
  fireAt: number;
  /** Its own org: 1 less the share of its men lost ÷ lossToBreak. Under RETREAT_ORG it is out. */
  org: number;
  /** Out of the fight: knocked out where it stood. */
  out: boolean;
  /** Off the field's edge with its formation in retreat. */
  fled: boolean;
  /** Beaten with no way to its edge: it leaves from the nearest place to it that it can reach (a landing's boats). */
  boats: boolean;
  /** The strikes from the air that hit it since midnight: the next is 1 / (1 + this) on it (the game's rule). */
  struck: number;
  /** The formation it is of (the game's id; -1: of none) and that formation's org as it came, which its fire is by (ADR-1276). */
  formation: number;
  lead: number;
}

export interface Side {
  tag: string;
  /** Run by `ai.ts`. */
  ai: boolean;
  org: number;
  /** Its men in the fight now, at the start, at the hour's start, lost to it this hour (those of a ball out with them). */
  men: number;
  menStart: number;
  menHour: number;
  lostHour: number;
  /** Of the time of powder: its men killed, wounded and missing. One that broke is out of the fight with all its men (`men`), and most of them are alive. */
  fallen: number;
  /** What its men are worth beside others' (the game's `worthOf`: the Grande Armée's, who leads them): its fire is as much more. */
  worth: number;
  /** Its arms with an element left, taken at the hour's start. */
  arms: ReadonlySet<Arm>;
  broke: boolean;
  /** Its supply, 0 to 1: its fire is 0.5 + 0.5 of it (the game's). A defender in its town is in full supply; an attacker's thins as it comes on. */
  supply: number;
  /** What it can still call up, and from which hour. */
  reserve: Group;
  reserveAt: number;
}

/** What a battle is beside a meeting of two like groups: who holds a town against the other, what comes against it, what the holder can call up. */
export interface Plan {
  defender?: SideId;
  attack?: Group;
  reserve?: Group;
  weather?: Weather;
  /** Fought by night: no one fires farther than `NIGHT_SIGHT`. */
  night?: boolean;
  /** The side that came from the sea: its fire is that of half its org at first (`LANDING_ORG`). */
  landing?: SideId | null;
  /**
   * The formations each side came with (`forces.ts`): they are what is fielded, in place of the group, the attack's
   * and the reserve (reinforcements on the march are not fought yet).
   */
  forces?: readonly [Forces, Forces];
  /** What each side's men are worth beside others' (1 with none named): the game's own figure for a battle of the time of powder. */
  worth?: readonly [number, number];
  /** The wings each side has over the battle (`forces.ts`): they strike of themselves; no one orders them (ADR-1277). */
  air?: readonly [Wings, Wings];
}

/** A shot in the air. */
interface Shot {
  at: number;
  shooter: number;
  target: number;
  /** In the target's units. */
  dmg: number;
  serial: number;
}

export type BattleEvent =
  | { type: 'fire'; shooter: number; target: number; hours: number }
  | { type: 'hit'; shooter: number; target: number; units: number; men: number; out: boolean }
  | { type: 'broke'; side: SideId }
  | { type: 'reserve'; side: SideId; count: number }
  | { type: 'town'; side: SideId }
  | { type: 'over'; winner: SideId; reason: Reason }
  /**
   * A side's wings came over (ADR-1277): where they aimed, the aircraft that came and those the ground's fire
   * took, the wings that turned home for good, and what the bombs did to each ball they fell on.
   */
  | { type: 'air'; side: SideId; x: number; y: number; aircraft: number; lost: number; flak: number; brokeOff: number; hits: readonly { target: number; units: number; men: number; out: boolean }[] }
  /** The two sides' wings met over the field: the aircraft each came with and lost, the wings of each that turned home. */
  | { type: 'airfight'; aircraft: readonly [number, number]; lost: readonly [number, number]; brokeOff: readonly [number, number] }
  /** A pursuit's end: the beaten balls knocked out in it, and those that got off the field. */
  | { type: 'pursued'; out: number; fled: number; men: number };

/** How a battle ends: a side breaks and falls back, has no ball left, or loses the town it held. */
export type Reason = 'retreat' | 'destroyed' | 'town';

export interface Battle {
  seed: number;
  land: Land;
  elements: Element[];
  sides: [Side, Side];
  /** Hours since the first. */
  hour: number;
  shots: Shot[];
  serial: number;
  /** What happened since they were last taken (`takeEvents`). */
  events: BattleEvent[];
  over: { winner: SideId; reason: Reason; hour: number } | null;
  /**
   * The winner runs down the beaten side before it is off the field (ADR-1270): its balls take orders and fire again,
   * the beaten only run. The balls the pursuit knocked out, those that got away and the men it cost them, once it is
   * over (null: none was made).
   */
  pursuit: boolean;
  pursued: { out: number; fled: number; men: number } | null;
  weather: Weather;
  night: boolean;
  /** The side that has given the battle up (`concede`), until the hour's turn ends it. */
  conceded: SideId | null;
  /** The side that came from the sea, if one did (`ashore`). */
  landing: SideId | null;
  /** The forces it is fought for, if it was given any, and the elements a ball stands for (1 with none). */
  forces: readonly [Forces, Forces] | null;
  scale: number;
  /** The steps taken: the order the balls move in turns about on it. */
  steps: number;
  /** The balls still on the march to the battle (`FormationSpec.arrives`), by the hour they come; those of a side whose battle is over do not come. */
  arrivals: { hour: number; side: SideId; unit: string; formation: number; org: number; wound?: number }[];
  /** Each side's wings: the aircraft each has left, whether it has turned home for good, the times it came over. */
  air: readonly [Wing[], Wing[]];
  /** The side that holds a town against the other (null: a meeting of two like groups), the town, the hours the attacker has stood in it alone, whether it is taken. */
  defender: SideId | null;
  town: Point | null;
  held: number;
  taken: boolean;
  /** The hour of the last volley fired (-1: none yet). */
  lastFire: number;
}

/** The longest step `stepBattle` takes at once. */
const STEP = 0.05;
/** A formation in retreat runs. */
const FLEE_SPEED = 1.7;
/** And those who run it down in a pursuit, not far short of that. */
const PURSUE_SPEED = 1.5;
/** Fire at the backs of those who run tells this much more. */
const ROUTED = 2.5;
/** An element set on an enemy halts at this share of its reach from it. */
const CLOSE_TO = 0.92;
/** Hours with no way made before an element is held up, and the hours it then passes through its own. */
const HELD_HOURS = 1;
const SQUEEZE_HOURS = 3;
/** How much of two footprints' overlap is undone in a step. */
const PART = 0.7;
/** The share of their footprints two of one side keep apart while one of them marches: they brush by each other. */
const MARCH_SHARE = 0.6;
/** From the field's edge, a formation in retreat is off it. */
const EDGE = 0.3;
/** A line's files are this far apart beyond their footprints, its ranks this deep. */
const FILE_GAP = 0.26;
const RANK_DEPTH = 1.3;
/** A line drawn wide opens its files to no more than this many times their own gap. */
const SPREAD = 2.5;

const alive = (e: Element): boolean => !e.out && !e.fled;
export const living = (b: Battle, side?: SideId): Element[] => b.elements.filter((e) => alive(e) && (side === undefined || e.side === side));
const dist = (ax: number, ay: number, bx: number, by: number): number => Math.hypot(ax - bx, ay - by);
export const isMoving = (e: Element): boolean => e.path.length > 0;
/** The ground under an element (a `Terrain` code). */
export const groundOf = (b: Battle, e: Element): number => kindAt(b.land, e.x, e.y);
/** Where an element is bound, or where it is. */
export const boundFor = (e: Element): Point => e.goal ?? e;

function armsOf(b: Battle, side: SideId): Set<Arm> {
  const out = new Set<Arm>();
  for (const e of b.elements) if (alive(e) && e.side === side) out.add(e.rule.arm);
  return out;
}

/**
 * Where a side's battle group forms up about the middle of its line: rifles in front, tanks behind them, guns
 * at the back. Across the line (files to the south positive), and ranks back from it.
 */
const DEPLOY_FILES: Readonly<Record<string, readonly number[]>> = {
  // An army of powder: its line, the batteries between its battalions a step behind, horse on both wings.
  foot: [-0.5, 0.5, -1.5, 1.5, -2.5, 2.5, -3.5, 3.5, -4.5, 4.5, -5.5, 5.5, -6.5, 6.5, -7.5, 7.5],
  fieldGun: [-3, 3, -1, 1, -5, 5, -7, 7],
  horse: [-9.5, 9.5, -10.8, 10.8, -12, 12],
  flak: [-7, 7, -9, 9, -11, 11],
  infantry: [-0.5, 0.5, -1.5, 1.5, -2.5, 2.5, -3.5, 3.5, -6.5, 6.5, -7.5, 7.5, -8.5, 8.5, -10.5, 10.5],
  grenadier: [-4.5, 4.5, -5.5, 5.5, -9.5, 9.5],
  armour: [-2, 2, 0, -4, 4, -6, 6, -8, 8, -1, 1],
  artillery: [-1, 1, -3, 3, 0, -5, 5],
};
const DEPLOY_RANK: Readonly<Record<string, number>> = { infantry: 0, grenadier: 0, armour: 1, artillery: 2, flak: 2, foot: 0, fieldGun: 1, horse: 1 };

/** The share of its org a side fires with for having come from the sea: half as it lands, all of it in time. */
export const ashore = (b: Battle, side: SideId): number =>
  b.landing === side ? Math.min(1, LANDING_ORG + ((1 - LANDING_ORG) * b.hour) / LANDING_HOURS) : 1;

export function newBattle(land: Land, tags: readonly [string, string], group: Group, seed = 1, plan: Plan = {}): Battle {
  const side = (tag: string, ai: boolean): Side => ({ tag, ai, org: 1, men: 0, menStart: 0, menHour: 0, lostHour: 0, fallen: 0, worth: 1, arms: new Set(), broke: false, supply: 1, reserve: [], reserveAt: RESERVE_HOURS });
  const defender = plan.defender ?? null;
  // The west's town is the land's; the east's is that turned half about.
  const town = defender === null ? null : { x: land.town.x * (defender === 0 ? 1 : -1), y: land.town.y * (defender === 0 ? 1 : -1) };
  const b: Battle = { seed, land, elements: [], sides: [side(tags[0], false), side(tags[1], true)], hour: 0, shots: [], serial: 0, events: [], over: null, pursuit: false, pursued: null, weather: plan.weather ?? 'clear', night: plan.night ?? false, landing: plan.landing ?? null, forces: plan.forces ?? null, scale: 1, steps: 0, arrivals: [], air: [wingsOf(plan.air?.[0]), wingsOf(plan.air?.[1])], conceded: null, defender, town, held: 0, taken: false, lastFire: -1 };
  for (const s of [0, 1] as const) b.sides[s].worth = plan.worth?.[s] ?? 1;
  if (plan.forces) {
    fieldBalls(b, plan.forces, town, defender);
    return b;
  }
  if (defender !== null) b.sides[defender].reserve = plan.reserve ?? [];
  // The lines stand a little north or south of the middle by the seed, the one as the other turned about.
  const slide = (hash01(seed, 0x2d, 1) - 0.5) * 2;
  for (const s of [0, 1] as const) {
    // A defender forms up before its town, the rest on their own line.
    const at = s === defender && town ? town : land.deploy[s];
    const ahead = s === 0 ? 1 : -1;
    const used: Record<string, number> = {};
    for (const { unit, count } of defender !== null && s !== defender && plan.attack ? plan.attack : group) {
      const rule = unitRule(unit);
      for (let k = 0; k < count; k++) {
        const n = used[rule.model] ?? 0;
        used[rule.model] = n + 1;
        const files = DEPLOY_FILES[rule.model]!;
        const file = (files[n % files.length]! + Math.floor(n / files.length) * 0.5) * 1.05;
        addElement(b, s, unit, at.x - ahead * DEPLOY_RANK[rule.model]! * RANK_DEPTH, at.y + ahead * (file + slide));
      }
    }
  }
  return b;
}

/** The balls of two forces, formed up as a group is and as many ranks deep as they need. */
function fieldBalls(b: Battle, forces: readonly [Forces, Forces], town: Point | null, defender: SideId | null): void {
  const fielded = fieldForces(forces);
  b.scale = fielded.scale;
  const slide = (hash01(b.seed, 0x2d, 1) - 0.5) * 2;
  for (const s of [0, 1] as const) {
    const at = s === defender && town ? town : b.land.deploy[s];
    const ahead = s === 0 ? 1 : -1;
    const used: Record<string, number> = {};
    for (const ball of fielded.balls[s]) {
      if (ball.arrives > 0) {
        b.arrivals.push({ hour: ball.arrives, side: s, unit: ball.unit, formation: ball.formation, org: ball.org, ...(ball.wound ? { wound: ball.wound } : {}) });
        continue;
      }
      const rule = unitRule(ball.unit);
      const n = used[rule.model] ?? 0;
      used[rule.model] = n + 1;
      const files = DEPLOY_FILES[rule.model]!;
      // Past the last file, a rank behind.
      const back = DEPLOY_RANK[rule.model]! + 3 * Math.floor(n / files.length);
      const e = addElement(b, s, ball.unit, at.x - ahead * back * RANK_DEPTH, at.y + ahead * (files[n % files.length]! * 1.05 + slide));
      e.formation = ball.formation;
      e.lead = ball.org;
      if (e.health !== undefined) e.health = 1 - (ball.wound ?? 0);
    }
    b.sides[s].supply = fielded.supply[s];
  }
}

/**
 * An element more for a side, on the free ground nearest a place: how each side is fielded, how a reserve comes
 * up, how God Mode sets one down. Its side has that many more men, to lose as the rest.
 */
export function addElement(b: Battle, side: SideId, unit: string, x: number, y: number): Element {
  const rule = unitRule(unit);
  const p = settle(b, rule, x, y, []);
  const id = b.elements.length;
  const e: Element = {
    id, side, rule, units: rule.size, ...(HERO_UNITS.includes(unit) ? { health: 1 } : {}), x: p.x, y: p.y, path: [], goal: null, chasing: false, march: null, left: 0, leftAt: 0, held: 0, squeeze: 0, veer: id % 2 === 0 ? 1 : -1,
    heading: side === 0 ? 0 : Math.PI, face: null, own: false, target: -1, keep: 0, focus: -1,
    // Each on its own beat, so that a line does not fire as one.
    fireAt: b.hour + READY_HOURS + hash01(b.seed, id, 0x51) * VOLLEY_HOURS,
    org: 1, out: false, fled: false, boats: false, struck: 0, formation: -1, lead: 1,
  };
  b.elements.push(e);
  const men = rule.size * rule.menPerUnit;
  const s = b.sides[side];
  s.men += men;
  s.menStart += men;
  s.menHour += men;
  s.arms = armsOf(b, side);
  return e;
}

/** Whether a side can call up its reserve now. */
export const canReserve = (b: Battle, side: SideId): boolean => !b.over && b.sides[side].reserve.length > 0 && b.hour >= b.sides[side].reserveAt;

/** A side's reserve comes on at its own edge, level with its town, and marches to it. How many came. */
export function callReserve(b: Battle, side: SideId): number {
  if (!canReserve(b, side)) return 0;
  const s = b.sides[side];
  const to = b.town && b.defender === side ? b.town : b.land.deploy[side];
  const edge = (side === 0 ? -1 : 1) * (b.land.w / 2 - 1.5);
  let n = 0;
  for (const { unit, count } of s.reserve) {
    for (let k = 0; k < count; k++, n++) {
      const off = (n % 2 === 0 ? 1 : -1) * Math.ceil(n / 2) * 1.2;
      const e = addElement(b, side, unit, edge, to.y + off);
      sendTo(b, e, to.x + (side === 0 ? -1.5 : 1.5), to.y + off);
    }
  }
  s.reserve = [];
  b.events.push({ type: 'reserve', side, count: n });
  return n;
}

/**
 * The formations whose hour has come march onto the field (ADR-1278), as a reserve does: at their side's edge,
 * bound for its town if it holds one, else for where it formed up. A lander's come in over its beach. Their men
 * are their side's from now: its org is not theirs to restore, they fire by their own as they came (`lead`).
 */
function comeUp(b: Battle): void {
  if (b.arrivals.length === 0) return;
  const due = b.arrivals.filter((a) => a.hour <= b.hour + 1e-9);
  if (due.length === 0) return;
  b.arrivals = b.arrivals.filter((a) => a.hour > b.hour + 1e-9);
  for (const side of [0, 1] as const) {
    const mine = due.filter((a) => a.side === side);
    if (mine.length === 0) continue;
    const to = b.town && b.defender === side ? b.town : b.land.deploy[side];
    const edge = (side === 0 ? -1 : 1) * (b.land.w / 2 - 1.5);
    mine.forEach((a, n) => {
      const off = (n % 2 === 0 ? 1 : -1) * Math.ceil(n / 2) * 1.2;
      const e = addElement(b, side, a.unit, edge, to.y + off);
      e.formation = a.formation;
      e.lead = a.org;
      if (e.health !== undefined) e.health = 1 - (a.wound ?? 0);
      sendTo(b, e, to.x + (side === 0 ? -1.5 : 1.5), to.y + off);
    });
    b.events.push({ type: 'reserve', side, count: mine.length });
  }
}

/** The player takes these in hand: the AI of their side gives them no more orders. */
export function takeOver(b: Battle, ids: readonly number[]): void {
  for (const id of ids) {
    const e = b.elements[id];
    if (e) e.own = true;
  }
}

/** And hands them back: the AI orders them again from its next thought. */
export function handBack(b: Battle, ids: readonly number[]): void {
  for (const id of ids) {
    const e = b.elements[id];
    if (e) e.own = false;
  }
}

/** Whether a side is the AI's alone: it runs it, and the player has none of it in hand. */
export const aiAlone = (b: Battle, s: SideId): boolean => b.sides[s].ai && !b.elements.some((e) => e.side === s && e.own && !e.out && !e.fled);

/** How far anyone sees to fire: the weather's, and the night's. */
export const sightOf = (b: Battle): number => Math.min(WEATHER[b.weather].sight, b.night ? NIGHT_SIGHT : Infinity);
export const reachOf = (b: Battle, rule: UnitRule): number => Math.min(rule.range, sightOf(b));

/** Whether any of `side` still on the field is near enough to `t` to see it in this weather. */
export function spotted(b: Battle, side: SideId, t: Point): boolean {
  const sight = sightOf(b);
  if (sight === Infinity) return true;
  for (const m of b.elements) if (m.side === side && !m.out && !m.fled && Math.hypot(m.x - t.x, m.y - t.y) <= sight) return true;
  return false;
}

/**
 * How far `e` reaches at `t`: its weapon's reach, and farther from higher ground; no farther than the weather lets it
 * see. A gun is laid by what others see (ADR-1273): it reaches its whole range at what any of its side is in sight of.
 */
export function reachAt(b: Battle, e: Element, t: Point): number {
  const up = heightAt(b.land, e.x, e.y) - heightAt(b.land, t.x, t.y);
  const far = e.rule.range + Math.min(HEIGHT_REACH_MAX, Math.max(0, up * HEIGHT_REACH));
  const sight = sightOf(b);
  return far <= sight || (e.rule.gun && spotted(b, e.side, t)) ? far : sight;
}

/** What fire from where `e` stands at where `t` stands is multiplied by: more from above, less from below. */
export function heightFire(b: Battle, e: Point, t: Point): number {
  return Math.min(HEIGHT_FIRE_MAX, Math.max(HEIGHT_FIRE_MIN, 1 + (heightAt(b.land, e.x, e.y) - heightAt(b.land, t.x, t.y)) * HEIGHT_FIRE));
}

const NONE: ReadonlySet<number> = new Set();
const near: Solid[] = [];

/** Whether a unit can stand at a point with no living element's footprint on its own (but those of `but`), nor one of `taken`. */
function free(b: Battle, rule: UnitRule, x: number, y: number, taken: readonly Point[], but: ReadonlySet<number> = NONE): boolean {
  if (!canStand(b.land, rule, x, y)) return false;
  for (const o of b.elements) if (alive(o) && !but.has(o.id) && dist(o.x, o.y, x, y) < (o.rule.radius + rule.radius) * 0.95) return false;
  for (const p of taken) if (dist(p.x, p.y, x, y) < rule.radius * 2) return false;
  return true;
}

/** The free place nearest a point where `rule` can stand: the point itself, or the nearest free point of the march's grid. */
function settle(b: Battle, rule: UnitRule, x: number, y: number, taken: readonly Point[], but: ReadonlySet<number> = NONE): Point {
  const { land } = b;
  const hx = land.w / 2;
  const hy = land.d / 2;
  const px = Math.min(hx, Math.max(-hx, x));
  const py = Math.min(hy, Math.max(-hy, y));
  if (free(b, rule, px, py, taken, but)) return { x: px, y: py };
  const cost = navCost(land, rule);
  let best = -1;
  let bestD = Infinity;
  for (let n = 0; n < cost.length; n++) {
    if (cost[n] === Infinity) continue;
    const d = dist(navX(land.nav, n), navY(land.nav, n), px, py);
    if (d < bestD && free(b, rule, navX(land.nav, n), navY(land.nav, n), taken, but)) {
      bestD = d;
      best = n;
    }
  }
  if (best < 0) throw new Error(`no free ground on ${land.name}`);
  return { x: navX(land.nav, best), y: navY(land.nav, best) };
}

/** Hours to each point of the march's grid from where `e` is (`shut`: points it is to count as closed). */
export function reach(b: Battle, e: Element, limit = Infinity, shut?: Uint8Array): Reach {
  return reachFrom(b.land, e.rule, e.x, e.y, limit, shut);
}

/** What is left of an element's way. */
function wayLeft(e: Element): number {
  let sum = 0;
  let x = e.x;
  let y = e.y;
  for (const p of e.path) {
    sum += dist(x, y, p.x, p.y);
    x = p.x;
    y = p.y;
  }
  return sum;
}

/** Sends `e` to a place by the way found from where it is (`from`: a reach already taken from there). False where there is no way. */
export function sendTo(b: Battle, e: Element, x: number, y: number, from: Reach = reach(b, e)): boolean {
  const path = routeTo(b.land, e.rule, e, from, x, y);
  if (!path) return false;
  // No way goes through a trunk or a rock: a point of it that an element could not stand on is put beside it.
  for (const p of path) {
    for (const s of solidsNear(b.land, p.x, p.y, e.rule.radius + 1, near)) {
      const min = s.r + e.rule.radius * SOLID_SHARE + 0.02;
      const d = dist(p.x, p.y, s.x, s.y);
      if (d >= min) continue;
      const ux = d < 1e-6 ? 1 : (p.x - s.x) / d;
      const uy = d < 1e-6 ? 0 : (p.y - s.y) / d;
      if (!canStand(b.land, e.rule, s.x + ux * min, s.y + uy * min)) continue;
      p.x = s.x + ux * min;
      p.y = s.y + uy * min;
    }
  }
  // A point it stands on is no march.
  while (path.length > 0 && dist(e.x, e.y, path[0]!.x, path[0]!.y) < 0.03) path.shift();
  e.path = path;
  e.goal = path.length > 0 ? { x: path[path.length - 1]!.x, y: path[path.length - 1]!.y } : null;
  e.face = null;
  e.chasing = false;
  e.left = wayLeft(e);
  e.leftAt = b.hour;
  e.held = 0;
  return true;
}

function halt(b: Battle, e: Element): void {
  if (e.path.length > 0) e.fireAt = Math.max(e.fireAt, b.hour + (e.rule.gun ? READY_HOURS_GUN : READY_HOURS));
  e.path = [];
  e.goal = null;
  e.chasing = false;
}

/** A place in a line for an element. */
export interface Slot {
  id: number;
  x: number;
  y: number;
  /** The way it faces there, where the line was drawn (null: as it comes). */
  face: number | null;
}

/**
 * Where the elements of `group` stand in line about a place, facing (fx, fy): rifles and tanks in front, guns
 * behind, each to the file nearest where it stands across the line now. With no `width` each is one rank; with
 * one, the front is no wider than it (more ranks where it is short) and opens out to it where it is long, up to
 * `SPREAD` times the files' own gap.
 */
function lineUp(b: Battle, group: readonly Element[], x: number, y: number, fx: number, fy: number, width: number | null): Slot[] {
  const cx = group.reduce((s, e) => s + e.x, 0) / group.length;
  const cy = group.reduce((s, e) => s + e.y, 0) / group.length;
  // Across the line: the way it faces turned a quarter, to its right.
  const ax = -fy;
  const ay = fx;
  const across = (e: Element): number => (e.x - cx) * ax + (e.y - cy) * ay;
  const kinds: Element[][] = [[], []];
  for (const e of group) kinds[e.rule.gun && group.some((o) => !o.rule.gun) ? 1 : 0]!.push(e);
  const taken: Point[] = [];
  // Those ordered are in no one's way: they go.
  const ordered = new Set(group.map((e) => e.id));
  const out: Slot[] = [];
  let back = 0;
  for (const kind of kinds) {
    if (kind.length === 0) continue;
    kind.sort((p, q) => across(p) - across(q) || p.id - q.id);
    const own = 2 * Math.max(0, ...kind.map((e) => e.rule.radius)) + FILE_GAP;
    const files = width === null ? kind.length : Math.max(1, Math.min(kind.length, Math.floor(width / own) + 1));
    const ranks = Math.ceil(kind.length / files);
    for (let r = 0; r < ranks; r++) {
      // Each rank is the whole line's width: every `ranks`-th of them, so that no one crosses the line to its place.
      const rank = kind.filter((_, k) => k % ranks === r);
      const gap = width === null || rank.length < 2 ? own : Math.min(own * SPREAD, Math.max(own, width / (rank.length - 1)));
      rank.forEach((e, k) => {
        const off = (k - (rank.length - 1) / 2) * gap;
        const p = settle(b, e.rule, x + ax * off - fx * back * RANK_DEPTH, y + ay * off - fy * back * RANK_DEPTH, taken, ordered);
        taken.push(p);
        out.push({ id: e.id, x: p.x, y: p.y, face: width === null ? null : Math.atan2(fy, fx) });
      });
      back++;
    }
  }
  return out;
}

function sendSlots(b: Battle, slots: readonly Slot[], engage: boolean): number {
  let sent = 0;
  for (const p of slots) {
    const e = b.elements[p.id]!;
    e.focus = -1;
    e.march = null;
    if (sendTo(b, e, p.x, p.y)) {
      sent++;
      if (engage) e.march = { x: p.x, y: p.y };
      // Already in its place: it turns where it stands.
      if (p.face !== null && !isMoving(e)) e.heading = p.face;
      e.face = p.face;
    }
  }
  return sent;
}

const able = (b: Battle, ids: readonly number[]): Element[] => ids.map((id) => b.elements[id]!).filter((e) => e && alive(e));

/**
 * The player's march: the elements `ids` to a place, in line across the way they go: rifles and tanks in the
 * front rank, guns behind, each to the file nearest where it stands in the line now. With `engage` it is a
 * move-attack: each halts to fire at the enemy it comes on, and goes on when there is none left in its reach.
 */
export function orderMove(b: Battle, ids: readonly number[], x: number, y: number, engage = false): number {
  const group = able(b, ids);
  if (group.length === 0) return 0;
  const cx = group.reduce((s, e) => s + e.x, 0) / group.length;
  const cy = group.reduce((s, e) => s + e.y, 0) / group.length;
  let fx = x - cx;
  let fy = y - cy;
  const len = Math.hypot(fx, fy);
  if (len < 0.05) {
    fx = group[0]!.side === 0 ? 1 : -1;
    fy = 0;
  } else {
    fx /= len;
    fy /= len;
  }
  return sendSlots(b, lineUp(b, group, x, y, fx, fy, null), engage);
}

/**
 * A line drawn on the ground (ADR-1270): where `ids` would stand in a line from its left end (x0, y0) to its right
 * (x1, y1), facing the way that puts them so; as wide as it is drawn, in more ranks where it is drawn short.
 */
export function lineSlots(b: Battle, ids: readonly number[], x0: number, y0: number, x1: number, y1: number): Slot[] {
  const group = able(b, ids);
  const width = Math.hypot(x1 - x0, y1 - y0);
  if (group.length === 0 || width < 1e-6) return [];
  const ax = (x1 - x0) / width;
  const ay = (y1 - y0) / width;
  return lineUp(b, group, (x0 + x1) / 2, (y0 + y1) / 2, ay, -ax, width);
}

/** The player's march to a line drawn on the ground (`lineSlots`). */
export function orderLine(b: Battle, ids: readonly number[], x0: number, y0: number, x1: number, y1: number, engage = false): number {
  return sendSlots(b, lineSlots(b, ids, x0, y0, x1, y1), engage);
}

/** The player's attack: `ids` fire at `target` while they can reach it, and go to where they can. */
export function orderAttack(b: Battle, ids: readonly number[], target: number): void {
  const t = b.elements[target];
  if (!t || !alive(t)) return;
  for (const id of ids) {
    const e = b.elements[id]!;
    if (!alive(e) || e.side === t.side) continue;
    e.focus = target;
    e.march = null;
    approach(b, e, t);
  }
}

/** `e` to where it reaches `t`: it halts if it bears from where it is, else marches at it until it does. */
function approach(b: Battle, e: Element, t: Element): void {
  if (!b.pursuit && dist(e.x, e.y, t.x, t.y) <= reachAt(b, e, t) * CLOSE_TO) {
    halt(b, e);
    return;
  }
  if (sendTo(b, e, t.x, t.y)) e.chasing = true;
}

/** The player's halt: `ids` stop where they are and keep no target of the player's. */
export function orderHold(b: Battle, ids: readonly number[]): void {
  for (const id of ids) {
    const e = b.elements[id]!;
    if (!alive(e)) continue;
    halt(b, e);
    e.focus = -1;
    e.march = null;
  }
}

/**
 * Whether `e` fires at `t` of its own accord: rifles leave alone the armour they cannot pierce (the player can
 * still set them on it), and that is the grenadiers' and the guns' to deal with.
 */
export const preys = (e: Element, t: Element): boolean => !(e.rule.arm === 'infantry' && t.rule.armor > e.rule.piercing);

/** A move-attack's turn: on the march it halts when an enemy it would fire at is in its reach; halted with none, it goes on. */
function engage(b: Battle, e: Element): void {
  const m = e.march!;
  const foe = b.elements.some((t) => alive(t) && t.side !== e.side && preys(e, t) && dist(e.x, e.y, t.x, t.y) <= reachAt(b, e, t) * CLOSE_TO);
  if (isMoving(e)) {
    if (foe) {
      halt(b, e);
      e.march = m;
    }
  } else if (!foe) {
    // On again, to face at its place as it was told to (a march sent anew has no facing of its own).
    const face = e.face;
    if (dist(e.x, e.y, m.x, m.y) < 0.3 || !sendTo(b, e, m.x, m.y)) {
      e.march = null;
      if (face !== null) e.heading = face;
      e.face = null;
    } else e.face = face;
  }
}

const inContact = (b: Battle, e: Element): boolean => b.elements.some((o) => alive(o) && o.side !== e.side && dist(e.x, e.y, o.x, o.y) <= CONTACT_CELLS);

/** Moves `e` by a step if it can stand where that takes it: the whole step, or what of it lies along x or y. */
function shift(b: Battle, e: Element, dx: number, dy: number): boolean {
  const { land } = b;
  if (canStand(land, e.rule, e.x + dx, e.y + dy)) {
    e.x += dx;
    e.y += dy;
    return true;
  }
  if (dx !== 0 && canStand(land, e.rule, e.x + dx, e.y)) {
    e.x += dx;
    return true;
  }
  if (dy !== 0 && canStand(land, e.rule, e.x, e.y + dy)) {
    e.y += dy;
    return true;
  }
  return false;
}

/** The turns a march tries round ground it cannot enter, the least first. */
const VEER = [Math.PI / 6, Math.PI / 3, Math.PI / 2, (Math.PI * 2) / 3];

/**
 * A step of a march along (ux, uy): straight, or along a wall that lies across it, or round a corner in its
 * way by the side it last went round one. False where none of these is open.
 */
function advance(b: Battle, e: Element, ux: number, uy: number, step: number): boolean {
  if (shift(b, e, ux * step, uy * step)) return true;
  for (const a of VEER) {
    for (const side of [e.veer, -e.veer] as const) {
      const c = Math.cos(a * side);
      const s = Math.sin(a * side);
      const dx = (ux * c - uy * s) * step;
      const dy = (ux * s + uy * c) * step;
      if (!canStand(b.land, e.rule, e.x + dx, e.y + dy)) continue;
      e.x += dx;
      e.y += dy;
      e.veer = side as 1 | -1;
      return true;
    }
  }
  return false;
}

function arrive(b: Battle, e: Element): void {
  halt(b, e);
  e.march = null;
  if (e.face !== null) e.heading = e.face;
  e.face = null;
  const fleeing = b.over !== null && b.sides[e.side].broke;
  // Off the field by its edge; or, where no way leads to its edge (the sea is there), from where it was sent: its boats.
  if (fleeing && (Math.abs(e.x - (e.side === 0 ? -1 : 1) * (b.land.w / 2)) <= EDGE || e.boats)) e.fled = true;
}

function move(b: Battle, e: Element, dt: number): void {
  if (e.path.length === 0) return;
  const fleeing = b.over !== null && b.sides[e.side].broke;
  // In a pursuit no one halts to fire: the beaten are run down, and fired at on the move.
  if (e.chasing && !b.pursuit) {
    const foe = b.elements[e.focus];
    if (!foe || !alive(foe)) e.chasing = false;
    else if (dist(e.x, e.y, foe.x, foe.y) <= reachAt(b, e, foe) * CLOSE_TO) {
      halt(b, e);
      return;
    }
  }
  const pace = (fleeing ? FLEE_SPEED : b.pursuit ? PURSUE_SPEED : inContact(b, e) ? WITHDRAW_SPEED : 1) * WEATHER[b.weather].pace[e.rule.mobility];
  const hours = enterHours(e.rule, groundOf(b, e));
  // On ground it could not have entered (pushed there): off it at a walk.
  let left = (dt * pace) / (hours === Infinity ? enterHours(e.rule, Terrain.plains) : hours);
  while (left > 1e-9 && e.path.length > 0) {
    const to = e.path[0]!;
    const d = dist(e.x, e.y, to.x, to.y);
    if (d < 1e-6) {
      e.path.shift();
      continue;
    }
    const step = Math.min(d, left);
    const ux = (to.x - e.x) / d;
    const uy = (to.y - e.y) / d;
    e.heading = Math.atan2(uy, ux);
    if (!advance(b, e, ux, uy, step)) break;
    left -= step;
    if (dist(e.x, e.y, to.x, to.y) < 1e-6) e.path.shift();
  }
  if (e.path.length === 0) {
    arrive(b, e);
    return;
  }
  if (fleeing && Math.abs(e.x - (e.side === 0 ? -1 : 1) * (b.land.w / 2)) <= EDGE) {
    arrive(b, e);
    return;
  }
  // Held up: no way made for an hour. By its goal, it is there; else its own side makes way for it once.
  const way = wayLeft(e);
  if (way < e.left - 0.05) {
    e.left = way;
    e.leftAt = b.hour;
  } else if (b.hour - e.leftAt >= HELD_HOURS) {
    const goal = e.path[e.path.length - 1]!;
    if (e.held > 0 || dist(e.x, e.y, goal.x, goal.y) <= e.rule.radius * 3) arrive(b, e);
    else {
      e.held++;
      e.squeeze = b.hour + SQUEEZE_HOURS;
      e.leftAt = b.hour;
    }
  }
}

/** Footprints that meet part: one on the march gives way to one that stands; each is kept out of trunks and rocks. */
function separate(b: Battle): void {
  const list = b.elements.filter(alive);
  // Turn about with the steps, as the moves are: which of a pair is parted first is no side's to keep.
  if (b.steps % 2 === 1) list.reverse();
  // Twice: in a crowd (two lines at one bridge) what one pair parts, the next presses together again.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i]!;
      for (let j = i + 1; j < list.length; j++) {
        const q = list[j]!;
        const own = p.side === q.side;
        // A rout runs through whatever is in its way.
        if (b.over && (b.sides[p.side].broke || b.sides[q.side].broke)) continue;
        if (own && (p.squeeze > b.hour || q.squeeze > b.hour)) continue;
        const pm = isMoving(p);
        const qm = isMoving(q);
        const min = (p.rule.radius + q.rule.radius) * (own && (pm || qm) ? MARCH_SHARE : 1);
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d >= min) continue;
        // One on the other: apart along a line of their own.
        const a = hash01(b.seed, p.id, q.id) * Math.PI * 2;
        const ux = d < 1e-6 ? Math.cos(a) : dx / d;
        const uy = d < 1e-6 ? Math.sin(a) : dy / d;
        // Enemies do not stand in each other: all of it at once.
        const push = (min - d) * (own ? PART : 1);
        const share = pm === qm ? 0.5 : pm ? 1 : 0;
        // One on the march goes round one that stands, on the side its way lies.
        const slide = (e: Element, ox: number, oy: number, amount: number): boolean => {
          const to = pm !== qm ? e.path[0] : undefined;
          const turn = to ? Math.sign((to.x - e.x) * -oy + (to.y - e.y) * ox) || e.veer : 0;
          return shift(b, e, (ox - oy * turn * 0.6) * amount, (oy + ox * turn * 0.6) * amount) || shift(b, e, ox * amount, oy * amount);
        };
        const gaveP = share > 0 ? slide(p, -ux, -uy, push * share) : true;
        const gaveQ = share < 1 ? slide(q, ux, uy, push * (1 - share)) : true;
        // Where one of two enemies has nowhere to give (a bridge's edge, a wall), the other gives for it.
        if (!own && !gaveP) slide(q, ux, uy, push * share);
        if (!own && !gaveQ) slide(p, -ux, -uy, push * (1 - share));
      }
    }
  }
  // What the passes left: two enemies that a third pressed together again are parted once more, each by half or
  // the one that can give by all (no enemy stands in another, whatever the order they were taken in).
  for (let pass = 0; pass < 3; pass++) {
    let pressed = false;
    for (let i = 0; i < list.length; i++) {
      const p = list[i]!;
      for (let j = i + 1; j < list.length; j++) {
        const q = list[j]!;
        if (p.side === q.side || (b.over && (b.sides[p.side].broke || b.sides[q.side].broke))) continue;
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const d = Math.hypot(dx, dy);
        const over = p.rule.radius + q.rule.radius - d;
        if (over <= 0.02 || d < 1e-6) continue;
        pressed = true;
        const ux = dx / d;
        const uy = dy / d;
        const gaveP = shift(b, p, (-ux * over) / 2, (-uy * over) / 2);
        const gaveQ = shift(b, q, (ux * over) / 2, (uy * over) / 2);
        if (!gaveP && gaveQ) shift(b, q, (ux * over) / 2, (uy * over) / 2);
        if (!gaveQ && gaveP) shift(b, p, (-ux * over) / 2, (-uy * over) / 2);
      }
    }
    if (!pressed) break;
  }
  for (const e of list) {
    for (const s of solidsNear(b.land, e.x, e.y, e.rule.radius + 1, near)) {
      const min = s.r + e.rule.radius * SOLID_SHARE;
      const dx = e.x - s.x;
      const dy = e.y - s.y;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const ux = d < 1e-6 ? Math.cos(e.heading + Math.PI / 2) : dx / d;
      const uy = d < 1e-6 ? Math.sin(e.heading + Math.PI / 2) : dy / d;
      const out = min - d;
      // Out of it, and round it on the side its way lies: a ball does not stand against a tree.
      const to = e.path[0];
      const turn = to ? Math.sign((to.x - e.x) * -uy + (to.y - e.y) * ux) || 1 : 0;
      shift(b, e, ux * out - uy * turn * out * 0.5, uy * out + ux * turn * out * 0.5);
    }
  }
}

/** The enemy `e` fires at: the one it was ordered to, the one it keeps, or a new pick by weight; -1 for none in reach. */
function targetOf(b: Battle, e: Element): number {
  const reaches = (t: Element | undefined): t is Element => !!t && alive(t) && t.side !== e.side && dist(e.x, e.y, t.x, t.y) <= reachAt(b, e, t) + 1e-9;
  if (reaches(b.elements[e.focus])) return e.focus;
  if (e.keep > 0 && reaches(b.elements[e.target])) return e.target;
  const cand: Element[] = [];
  const cum: number[] = [];
  let total = 0;
  for (const t of b.elements) {
    if (!reaches(t) || !preys(e, t)) continue;
    const w = (effectiveness(e.rule, t.rule) * t.units * t.rule.hpPerUnit) / (1 + dist(e.x, e.y, t.x, t.y));
    if (w <= 0) continue;
    total += w;
    cand.push(t);
    cum.push(total);
  }
  if (cand.length === 0) return -1;
  const u = hash01(b.seed, Math.round(b.hour * 64), e.id) * total;
  return cand[cum.findIndex((c) => c > u)]?.id ?? cand[cand.length - 1]!.id;
}

/** Whether `e` stands in its side's prepared ground: a town's holder, about the town, while it holds it. */
export const inWorks = (b: Battle, e: Element): boolean => b.town !== null && e.side === b.defender && !b.taken && !isMoving(e) && dist(e.x, e.y, b.town.x, b.town.y) <= WORKS_REACH;

/** A volley's damage in the target's units: SPEC §5.2's sum for `VOLLEY_HOURS` hours of fire. */
export function volley(b: Battle, e: Element, t: Element): number {
  const us = e.rule;
  const ut = t.rule;
  const terrain = groundOf(b, t);
  const mine = b.sides[e.side];
  const theirs = b.sides[t.side];
  const allArms = mine.arms.has('infantry') && mine.arms.has('artillery') && mine.arms.has('armour');
  // By its supply (the sim's 0.5 + 0.5 × supply), by its org, with its side's three arms; from above or below; in the weather.
  const shooter = (SUPPLY_FIRE + (1 - SUPPLY_FIRE) * mine.supply) * (ORG_FIRE + (1 - ORG_FIRE) * mine.org * ashore(b, e.side) * e.lead) * (allArms ? COMBINED_ARMS : 1) * heightFire(b, e, t) * ((us.model === 'foot' ? WEATHER[b.weather].musket : undefined) ?? WEATHER[b.weather].fire[us.arm] ?? 1) * mine.worth * (us.powder ? POWDER_FIRE * (b.pursuit ? 1 : POWDER_PACE) : 1);
  const def = (isMoving(t) ? 1 : terrainDefense(ut, terrain) * (inWorks(b, t) ? WORKS : 1)) / (b.pursuit && theirs.broke ? ROUTED : 1);
  const screen = ut.arm === 'armour' && isClose(terrain) && !theirs.arms.has('infantry') ? UNSCREENED : 1;
  const guns = us.arm === 'at' && theirs.arms.has('artillery') ? SUPPRESSED : 1;
  const open = us.arm === 'armour' && ut.armor === 0 && isOpen(terrain) && !theirs.arms.has('at') ? IN_THE_OPEN : 1;
  return ((effectiveness(us, ut) * (e.units / us.size) * FIRE_SCALE * terrainAttack(us, terrain) * shooter * screen * guns * open) / def / ut.hpPerUnit) * VOLLEY_HOURS;
}

function fire(b: Battle, e: Element): void {
  const id = targetOf(b, e);
  if (id < 0) {
    e.fireAt = b.hour + 0.25;
    return;
  }
  const t = b.elements[id]!;
  if (id !== e.target || e.keep <= 0) {
    e.target = id;
    e.keep = COOLDOWN;
  }
  e.keep -= VOLLEY_HOURS;
  e.heading = Math.atan2(t.y - e.y, t.x - e.x);
  e.fireAt = b.hour + VOLLEY_HOURS;
  let dmg = volley(b, e, t);
  if (dmg <= 0) return;
  // A hero's fire at a hero, as the game's (ADR-1346): a share of its health for each hour of the volley at the most.
  if (e.health !== undefined && t.health !== undefined) dmg = Math.min(dmg, HERO_DUEL_SHARE * VOLLEY_HOURS);
  const hours = e.rule.gun ? FLIGHT_HOURS_GUN : FLIGHT_HOURS;
  b.shots.push({ at: b.hour + hours, shooter: e.id, target: id, dmg, serial: b.serial++ });
  b.lastFire = b.hour;
  b.events.push({ type: 'fire', shooter: e.id, target: id, hours });
}

function strike(b: Battle, s: Shot): void {
  const t = b.elements[s.target]!;
  if (!alive(t)) return;
  const hit = lose(b, t, s.dmg, s.serial);
  b.events.push({ type: 'hit', shooter: s.shooter, target: t.id, ...hit });
}

/** What a ball loses to fire that reached it, of its own units: taken from it and from its side. */
function lose(b: Battle, t: Element, dmg: number, serial: number): { units: number; men: number; out: boolean } {
  let lost = dmg;
  if (t.health !== undefined) {
    // A hero: one great tank that takes it as the game's does, a share of its health at a time.
    t.health = Math.max(0, t.health - dmg);
    if (t.health > 0) return { units: 0, men: 0, out: false };
    lost = t.units;
  } else if (t.rule.arm === 'armour') {
    // A tank is knocked out or it is not: whole tanks, and one more by a draw on the rest.
    const whole = Math.floor(lost);
    lost = whole + (hash01(b.seed, serial, 0x77) < lost - whole ? 1 : 0);
  }
  lost = Math.min(lost, t.units);
  if (lost <= 0) return { units: 0, men: 0, out: false };
  t.units -= lost;
  t.org = Math.max(0, 1 - (1 - t.units / t.rule.size) / t.rule.breaks);
  const men = lost * t.rule.menPerUnit;
  const out = t.org < RETREAT_ORG;
  // A ball out is lost to its formation with the men it has left.
  const gone = men + (out ? t.units * t.rule.menPerUnit : 0);
  const side = b.sides[t.side];
  side.men = Math.max(0, side.men - gone);
  side.fallen += men;
  side.lostHour += gone;
  if (b.pursuit && b.pursued) b.pursued.men += gone;
  if (out) {
    t.out = true;
    if (b.pursuit && b.pursued) b.pursued.out++;
    t.path = [];
    t.goal = null;
    t.chasing = false;
  }
  return { units: lost, men, out };
}

/** A wing over a battle. */
export interface Wing {
  id: number;
  template: string;
  cover: boolean;
  rule: AirRule;
  start: number;
  aircraft: number;
  off: boolean;
  strikes: number;
}
const wingsOf = (wings: Wings | undefined): Wing[] => (wings ?? []).map((w) => ({ id: w.id, template: w.template, cover: w.cover === true, rule: airRule(w.unit), start: w.aircraft, aircraft: w.aircraft, off: false, strikes: 0 }));

/**
 * The wings of the two sides meet over the field (ADR-1278) before either bombs, by the game's rule: each aircraft
 * fires its `aa` x `AIR_FIRE` an hour, for `AIR_FIGHT_HOURS`, spread over the enemy's wings by their aircraft,
 * / the target's defence and hit points. Both sides' losses are of the aircraft that came: neither fires first. A
 * wing a quarter down turns home and does not bomb. What each side's bombs are worth for the air it holds
 * (`AIR_STRIKE`): 1 where only one side flew or neither has any air attack.
 */
function airFight(b: Battle): [number, number] {
  const up = [0, 1].map((s) => b.air[s]!.filter((w) => !w.off && w.aircraft > 0));
  if (up[0]!.length === 0 || up[1]!.length === 0) return [1, 1];
  const came = up.map((list) => list.reduce((sum, w) => sum + w.aircraft, 0));
  const power = up.map((list) => list.reduce((sum, w) => sum + w.aircraft * w.rule.aa, 0));
  const lost: [number, number] = [0, 0];
  const brokeOff: [number, number] = [0, 0];
  const down = up.map((list, s) => list.map((w) => Math.min(w.aircraft, (power[1 - s]! * AIR_FIRE * AIR_FIGHT_HOURS * w.aircraft) / came[s]! / Math.max(1, w.rule.defense) / w.rule.hpPerUnit)));
  up.forEach((list, s) =>
    list.forEach((w, k) => {
      w.aircraft -= down[s]![k]!;
      lost[s as SideId] += down[s]![k]!;
      if (w.aircraft <= w.start * (1 - BREAK_OFF)) {
        w.off = true;
        brokeOff[s as SideId]++;
      }
    }),
  );
  b.events.push({ type: 'airfight', aircraft: [came[0]!, came[1]!], lost, brokeOff });
  const all = power[0]! + power[1]!;
  const share = (s: number): number => (all > 0 ? 1 + AIR_STRIKE * ((2 * power[s]!) / all - 1) : 1);
  return [share(0), share(1)];
}

/** Whether a side's wings fly now: by day, in weather a pilot sees the ground through. */
export const canStrike = (b: Battle): boolean => !b.night && sightOf(b) === Infinity;

/**
 * A side's wings come over (ADR-1277), of themselves. They aim where the enemy's balls are thickest (those in
 * contact count double: the line is what the army asks for). The balls of the struck side within `AA_REACH` of
 * that fire first, by the game's rule (aa x strength / size x `AA_FIRE`, shared among the wings by their
 * aircraft, / the aircraft's defence and hit points); a wing down to 1 - `BREAK_OFF` of its aircraft turns home
 * after this pass and comes no more. What is left bombs the balls within `STRIKE_RADIUS`: each aircraft
 * `STRIKE_FIRE` x its attack on the target / the target's hit points, shared among those balls, a quarter on
 * one out of contact, 1 / (1 + k) on one struck k times today, and all of it less for the ground's fire
 * (`FLAK_BLUNT`, the diorama's own). A ball stands for `scale` elements: its fire at
 * the aircraft is that many's, and what it loses is spread over that many.
 */
function airStrike(b: Battle, side: SideId, held = 1): void {
  const wings = b.air[side].filter((w) => !w.off && w.aircraft > 0 && !w.rule.fighter && !w.cover);
  const foes = living(b, side === 0 ? 1 : 0);
  if (wings.length === 0 || foes.length === 0) return;
  const touch = new Map(foes.map((e) => [e.id, inContact(b, e)]));
  let aim = foes[0]!;
  let best = -1;
  for (const e of foes) {
    let score = 0.001 * hash01(b.seed, e.id, 0xa1 + Math.floor(b.hour));
    for (const o of foes) if (dist(e.x, e.y, o.x, o.y) <= STRIKE_RADIUS) score += touch.get(o.id) ? 2 : 1;
    if (score > best) {
      best = score;
      aim = e;
    }
  }
  const came = wings.reduce((sum, w) => sum + w.aircraft, 0);
  let flak = 0;
  for (const e of foes) if (dist(e.x, e.y, aim.x, aim.y) <= AA_REACH) flak += (e.rule.aa * e.units * AA_FIRE * b.scale) / e.rule.size;
  let lost = 0;
  let brokeOff = 0;
  for (const w of wings) {
    const down = Math.min(w.aircraft, (flak * w.aircraft) / came / Math.max(1, w.rule.defense) / w.rule.hpPerUnit);
    w.aircraft -= down;
    lost += down;
    w.strikes++;
    if (w.aircraft <= w.start * (1 - BREAK_OFF)) {
      w.off = true;
      brokeOff++;
    }
  }
  const under = foes.filter((e) => dist(e.x, e.y, aim.x, aim.y) <= STRIKE_RADIUS);
  const hits: { target: number; units: number; men: number; out: boolean }[] = [];
  for (const t of under) {
    let dmg = 0;
    for (const w of wings) dmg += (w.aircraft * effectiveness(w.rule, t.rule) * STRIKE_FIRE) / t.rule.hpPerUnit;
    dmg *= (held * (touch.get(t.id) ? 1 : DISPERSED_STRIKE)) / (1 + t.struck) / under.length / b.scale / (1 + flak / FLAK_BLUNT);
    t.struck++;
    hits.push({ target: t.id, ...lose(b, t, dmg, b.serial++) });
  }
  b.events.push({ type: 'air', side, x: aim.x, y: aim.y, aircraft: came, lost, flak, brokeOff, hits });
}

/**
 * A town held (ADR-1269, ADR-1270): its holder is in full supply; the attacker's thins as its middle comes on from
 * its own line to the town. The town is lost when the attacker has stood in it alone for `TOWN_HOURS`, and the
 * battle with it. True when it fell.
 */
function holdTown(b: Battle): boolean {
  const { defender, town } = b;
  if (defender === null || !town || b.taken) return false;
  const attacker: SideId = defender === 0 ? 1 : 0;
  const inTown = (s: SideId): number => living(b, s).filter((e) => dist(e.x, e.y, town.x, town.y) <= TOWN_REACH).length;
  b.held = inTown(attacker) > 0 && inTown(defender) === 0 ? b.held + 1 : 0;
  if (b.held >= TOWN_HOURS) {
    b.taken = true;
    b.events.push({ type: 'town', side: attacker });
    return true;
  }
  const mine = living(b, attacker);
  const from = b.land.deploy[attacker].x;
  const cx = mine.length > 0 ? mine.reduce((s, e) => s + e.x, 0) / mine.length : from;
  const on = Math.min(1, Math.max(0, (cx - from) / (town.x - from)));
  b.sides[attacker].supply = 1 - ATTACK_SUPPLY_LOSS * on;
  return false;
}

/** An element ordered at an enemy that has gone out of its reach goes after it. */
function follow(b: Battle): void {
  for (const e of b.elements) {
    const t = b.elements[e.focus];
    if (!alive(e) || !t) continue;
    if (!alive(t)) {
      e.focus = -1;
      e.chasing = false;
    } else if (b.pursuit || (!isMoving(e) && dist(e.x, e.y, t.x, t.y) > reachAt(b, e, t))) approach(b, e, t);
  }
}

/** The hour's turn: the org that goes with the hour's losses, the arms left, a retreat, the end. */
function hourEnd(b: Battle): void {
  for (const s of [0, 1] as const) {
    const side = b.sides[s];
    if (side.lostHour > 0 && side.menHour > 0) side.org = Math.max(0, side.org - side.lostHour / side.menHour / GROUP_LOSS_TO_BREAK);
    side.lostHour = 0;
    side.menHour = side.men;
    side.arms = armsOf(b, s);
  }
  if (b.over) {
    if (b.pursuit) {
      follow(b);
      // One of the beaten with no way left to its edge has given itself up.
      for (const e of living(b, b.over.winner === 0 ? 1 : 0)) if (!isMoving(e)) e.fled = true;
    }
    return;
  }
  comeUp(b);
  // Midnight: a ball is struck afresh. Then the wings, where they fly: both sides' in the hour, the one by the seed first.
  const hours = Math.round(b.hour);
  if (hours % 24 === 0) for (const e of b.elements) e.struck = 0;
  if (hours >= STRIKE_FIRST && (hours - STRIKE_FIRST) % STRIKE_EVERY === 0 && canStrike(b)) {
    const held = airFight(b);
    const first: SideId = hash01(b.seed, hours, 0xa0) < 0.5 ? 0 : 1;
    airStrike(b, first, held[first]);
    airStrike(b, first === 0 ? 1 : 0, held[first === 0 ? 1 : 0]);
  }
  const fell = holdTown(b);
  follow(b);
  const gone = ([0, 1] as const).map((s) => living(b, s).length === 0);
  // A town's holder does not fall back from it: it stands until it has no ball left or the town is lost (ADR-1270).
  // And an AI come for it gives it up where the fight has died away with neither able to end it (a player's attack is the player's to end).
  const stalled = b.defender !== null && aiAlone(b, b.defender === 0 ? 1 : 0) && b.lastFire >= 0 && b.hour - b.lastFire >= STALL_HOURS;
  // The day's end, between AIs: the attack that has not carried its town, or of two met the one that has lost the more.
  const late = b.hour >= LIMIT_HOURS;
  const share = (s: SideId): number => b.sides[s].men / Math.max(1, b.sides[s].menStart);
  const spent = (s: SideId): boolean => late && aiAlone(b, s) && (b.defender !== null || (aiAlone(b, s === 0 ? 1 : 0) && share(s) <= share(s === 0 ? 1 : 0)));
  const broke = b.sides.map((side, s) => b.conceded === s || (s === b.defender ? fell : side.org < RETREAT_ORG || stalled || spent(s as SideId)));
  if (!gone[0] && !gone[1] && !broke[0] && !broke[1]) return;
  // Both in one hour: the one with less org left goes, then the one with fewer men.
  const worse = (s: SideId): number => (gone[s] ? 2 : 0) + (broke[s] ? 1 : 0);
  let loser: SideId = worse(0) > worse(1) ? 0 : 1;
  if (worse(0) === worse(1)) loser = b.sides[0].org !== b.sides[1].org ? (b.sides[0].org < b.sides[1].org ? 0 : 1) : b.sides[0].men <= b.sides[1].men ? 0 : 1;
  const winner: SideId = loser === 0 ? 1 : 0;
  const reason: Reason = gone[loser] ? 'destroyed' : loser === b.defender ? 'town' : 'retreat';
  b.sides[loser].broke = true;
  b.over = { winner, reason, hour: b.hour };
  b.shots = [];
  if (reason !== 'destroyed') b.events.push({ type: 'broke', side: loser });
  b.events.push({ type: 'over', winner, reason });
  // The beaten formation makes for its own edge; the other stands.
  for (const e of living(b)) {
    e.focus = -1;
    e.target = -1;
    e.march = null;
    e.path = [];
    e.goal = null;
    e.chasing = false;
  }
  const { land: ground } = b;
  const edge = (loser === 0 ? -1 : 1) * (ground.w / 2);
  for (const e of living(b, loser)) {
    if (Math.abs(e.x - edge) <= EDGE) {
      e.fled = true;
      continue;
    }
    // The nearest point of its edge it has a way to.
    const from = reach(b, e);
    const cost = navCost(ground, e.rule);
    let best = -1;
    for (let n = loser === 0 ? 0 : ground.nav.cols - 1; n < cost.length; n += ground.nav.cols) {
      if (from.hours[n] === Infinity) continue;
      if (best < 0 || from.hours[n]! < from.hours[best]!) best = n;
    }
    if (best < 0) {
      best = openNode(ground, cost, edge, e.y, ground.w);
      e.boats = true;
    }
    if (best < 0 || !sendTo(b, e, navX(ground.nav, best), navY(ground.nav, best), from)) e.fled = true;
    e.squeeze = Infinity;
  }
}

/**
 * A side gives the battle up (ADR-1271): at the hour's turn it falls back as one that broke, and a town it held is
 * lost with it. What the player's "End battle" does; the game it is linked to will need it to leave a fight.
 */
export function concede(b: Battle, side: SideId): boolean {
  if (b.over || b.conceded !== null) return false;
  b.conceded = side;
  return true;
}

/** What a battle came to, for whoever asked for it to be fought (ADR-1271): by side, the men and the balls of each kind. */
export interface BattleResult {
  winner: SideId;
  reason: Reason;
  hours: number;
  /** A town was fought for, and its holder lost it. */
  townLost: boolean;
  sides: readonly {
    tag: string;
    org: number;
    men: number;
    menStart: number;
    /** By unit, in the order fielded: fielded, knocked out, off the field (those of the beaten that got away). */
    units: readonly { unit: string; fielded: number; out: number; fled: number; left: number }[];
  }[];
  pursued: { out: number; fled: number; men: number } | null;
  /** The elements a ball stood for, and, of a battle given forces, what each formation came out with (`forces.ts`). */
  scale: number;
  formations: readonly FormationResult[];
  /** No more will come of it: the beaten are off the field or let go, no pursuit is on. Until then the losses may grow. */
  final: boolean;
  /** What each wing came back with. */
  wings: readonly WingResult[];
}

export function resultOf(b: Battle): BattleResult | null {
  if (!b.over) return null;
  const sides = ([0, 1] as const).map((s) => {
    const units: { unit: string; fielded: number; out: number; fled: number; left: number }[] = [];
    for (const e of b.elements) {
      if (e.side !== s) continue;
      let u = units.find((x) => x.unit === e.rule.id);
      if (!u) units.push((u = { unit: e.rule.id, fielded: 0, out: 0, fled: 0, left: 0 }));
      u.fielded++;
      if (e.out) u.out++;
      else if (e.fled) u.fled++;
      else u.left++;
    }
    const side = b.sides[s];
    return { tag: side.tag, org: side.org, men: Math.round(side.men), menStart: Math.round(side.menStart), units };
  });
  const winner = b.over.winner;
  const formations = (b.forces ?? []).flatMap((force, s) => {
    const side = s as SideId;
    // The share of its strength a set of balls lost: one knocked out is lost whole. One of the time of powder that broke is not: it ran, with most of its men.
    const lostOf = (balls: readonly Element[]): number | null =>
      balls.length === 0 ? null : balls.reduce((sum, e) => sum + (e.out && !e.rule.powder ? 1 : 1 - e.units / e.rule.size), 0) / balls.length;
    // Of the game's own: what God Mode set down (of no formation) is not theirs to lose (ROADMAP R431).
    const sideLoss = lostOf(b.elements.filter((e) => e.side === side && e.formation >= 0)) ?? 0;
    return force.map((f) => {
      const mine = b.elements.filter((e) => e.side === side && e.formation === f.id);
      // Still on the march when it ended: nothing of it was in the battle.
      // By its hour, not by its balls: a small one may have no ball of its own.
      const arrived = (f.arrives ?? 0) <= b.over!.hour + 1e-9;
      return formationResult(f, side, (unit) => lostOf(mine.filter((e) => e.rule.id === unit)), lostOf(mine) ?? sideLoss, b.sides[side].org, winner !== side, arrived,
        (unit) => {
          const hero = mine.find((e) => e.rule.id === unit && e.health !== undefined && !e.out);
          return hero ? Math.min(0.999, 1 - hero.health!) : undefined;
        });
    });
  });
  const final = !b.pursuit && living(b, winner === 0 ? 1 : 0).every((e) => e.fled);
  return { winner, reason: b.over.reason, hours: b.over.hour, townLost: b.defender !== null && winner !== b.defender, sides, pursued: b.pursued, scale: b.scale, formations, final, wings: b.air.flatMap((list, s) => list.map((w): WingResult => ({ id: w.id, unit: w.rule.id, side: s as SideId, aircraft: Math.round(w.aircraft), lost: w.start - Math.round(w.aircraft), brokeOff: w.off, strikes: w.strikes }))) };
}

/** Whether the winner can still run the beaten side down: it broke (it was not destroyed) and has balls on the field yet. */
export const canPursue = (b: Battle): boolean => b.over !== null && !b.pursuit && b.pursued === null && living(b, b.over.winner === 0 ? 1 : 0).length > 0;

/**
 * The winner goes after the beaten side (ADR-1270): its balls take orders and fire again, on the move too and with
 * no halt to make ready, until none of the beaten is left on the field. The beaten run faster than they marched
 * (`FLEE_SPEED`): it is the tanks that catch men on foot.
 */
export function pursue(b: Battle): boolean {
  if (!canPursue(b)) return false;
  b.pursuit = true;
  b.pursued = { out: 0, fled: 0, men: 0 };
  return true;
}

/** The pursuit is over: called off, or no one left to run down. */
export function endPursuit(b: Battle): void {
  if (!b.pursuit || !b.over || !b.pursued) return;
  b.pursuit = false;
  b.shots = [];
  const loser: SideId = b.over.winner === 0 ? 1 : 0;
  b.pursued.fled = b.elements.filter((e) => e.side === loser && !e.out).length;
  for (const e of living(b, b.over.winner)) {
    halt(b, e);
    e.focus = -1;
    e.target = -1;
    e.march = null;
  }
  b.events.push({ type: 'pursued', ...b.pursued });
}

/** Steps the battle by `hours`. */
export function stepBattle(b: Battle, hours: number): void {
  let left = hours;
  while (left > 1e-9) {
    const dt = Math.min(STEP, left);
    left -= dt;
    const before = Math.floor(b.hour + 1e-9);
    b.hour += dt;
    // In a pursuit the winner's balls alone fight on.
    const fights = (e: Element): boolean => alive(e) && (!b.over || (b.pursuit && e.side === b.over.winner));
    // A move-attack halts for no one in a pursuit: it is a march.
    if (!b.pursuit) for (const e of b.elements) if (fights(e) && e.march) engage(b, e);
    // Who moves first has the ground first: turn about each step, so that neither side is always the first (ADR-1276).
    b.steps++;
    const last = b.elements.length - 1;
    const back = b.steps % 2 === 1;
    for (let k = 0; k <= last; k++) {
      const e = b.elements[back ? last - k : k]!;
      if (alive(e)) move(b, e, dt);
    }
    separate(b);
    if (b.shots.length > 0) {
      const due = b.shots.filter((s) => s.at <= b.hour);
      if (due.length > 0) {
        b.shots = b.shots.filter((s) => s.at > b.hour);
        for (const s of due) strike(b, s);
      }
    }
    for (const e of b.elements) if (fights(e) && (b.pursuit || !isMoving(e)) && b.hour >= e.fireAt) fire(b, e);
    if (Math.floor(b.hour + 1e-9) > before) hourEnd(b);
    if (b.pursuit && living(b, b.over!.winner === 0 ? 1 : 0).length === 0) endPursuit(b);
  }
}

/** The events since the last call. */
export function takeEvents(b: Battle): BattleEvent[] {
  const out = b.events;
  b.events = [];
  return out;
}
