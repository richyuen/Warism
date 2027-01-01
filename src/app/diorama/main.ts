/**
 * The battle diorama (ADR-1265, ADR-1266): a battle of two nations' formations in contact (SPEC §5) as a cartoon
 * of balls in open country, played by orders. A prototype beside the game, on its own page (`/diorama.html`):
 *
 *   ?seed=7        the draws, and the country where none is named (any whole number; one is taken where none is given)
 *   ?map=meadow    the kind of country: meadow (a river, two bridges, fords), ridge (a long ridge with two passes),
 *                  forest (woodland, two roads, clearings), pass (a mountain wall with two passes) or city (streets
 *                  across the field's middle); the seed sets it out
 *   ?terrain=forest&river=1   or the place as the game knows it: the province's terrain (the game's ids), and a river
 *                  in the way; it names the country (`spec.ts`, ADR-1272), where ?map does not. With it, &town=city
 *                  (or village), &stance=defend (attack, meeting) and &climate=cold (dry, temperate; ADR-1274)
 *                  and &landing=1: the attack comes from the sea, fought on the coast (ADR-1275)
 *   ?forces=infantry_div*2:panzer_div+infantry_div@0.8/0.9   the formations each side came with, west then east, by the
 *                  game's land templates: `*n` of one, `@org/supply`, `%strength` (ADR-1276)
 *   #game=...      a battle the game handed over, as data (`handover.ts`; `tools/diorama/fromSave.ts` writes one)
 *   ?air=close_support_group*2:tactical_bomber_group   the wings over the battle, west's then east's (either may be
 *                  empty), by the game's air templates: they strike of themselves (ADR-1277)
 *   ?climate=cold  the country dressed in a climate not its own: snow lying (cold), sand and scrub (dry)
 *   ?west=FRA      the player's nation, and ?east=GER the enemy's (tags of the 1938 world)
 *   ?world=1848    a battle of 1848's time, or 1805's, in place of 1938's: its nations by their tags there, its arms and its years (ROADMAP R560)
 *   ?auto=0        the player gives every order (with none named the AI orders each ball until the player orders
 *                  it, and again once it is handed back: auto-battle by the ball, ADR-1270, ADR-1273)
 *   ?battle=defend a town held by the player (attack: against it; meeting: two like groups)
 *   ?date=1940-05-10&hour=6   the day and hour the battle begins (the game's, when it is one of the game's); with
 *                  none named, a day and an hour of the daylight by the seed (an hour from 21 to 4 is night: dark, and
 *                  no one sees farther than 4, ADR-1271; a gun fires past that at what its side sees, ADR-1273). The clock runs in real time (ADR-1270)
 *   ?weather=fog   clear, fog, rain, heat or snow; with none named, by the seed and the season
 *   ?speed=2       the clock's speed (1, 2, 4), and ?paused=1 to start with it stopped
 *   ?still=1       no sway and no opening sweep of the camera; ?hud=0 no bars: for pictures
 *   ?sun=246,35    where the sun stands, to try a light: degrees round from north by east, and above the horizon
 *                  (and after them, the sun's strength and the sky's: ?sun=246,35,1.9,1.25)
 *   ?detail=1      how much is drawn (0, 1, 2); with none named the page starts at the most and draws less where
 *                  its frames come slowly
 *
 * The models are GLBs made in Blender by `tools/diorama/build_assets.py`; the country is made here (`terrain.ts`);
 * the rules are `battle.ts`'s.
 */
import { handoverOf } from '../../shared/battleHandover';
import { SETUP_FORCES_OLD, SETUP_NATIONS_OF, type SetupTime } from '../../shared/battleSetup';
import { Color, DirectionalLight, FogExp2, HemisphereLight, MathUtils, PCFShadowMap, Scene, Sphere, Vector2, Vector3, WebGLRenderer, type Object3D, type Ray } from 'three';
import { thinkSide } from './ai';
import { bringFlag, bringIdentity, bringNations, bringPixels, capitalOf, hasFlag, loadModels, lookOf, POWDER_MODELS, type Models } from './assets';
import { BallView } from './ballView';
import {
  addElement, aiAlone, callReserve, canPursue, concede, endPursuit, groundOf, handBack, isMoving, lineSlots, living, newBattle, orderAttack, orderHold, orderLine, orderMove, pursue, takeOver, resultOf, stepBattle, takeEvents,
  type Battle, type BattleEvent, type Slot,
} from './battle';
import { warmScene } from './warm';
import { boardAloft, layBoard } from './board';
import { CameraRig } from './cameraRig';
import { Effects } from './fx';
import { wornIn } from './hats';
import { Hud, KINDS as HUD_KINDS, POWDER_KINDS, SPEEDS, type HudState } from './hud';
import { hash01, kindAt } from './land';
import { LandView } from './landView';
import { countryOf, isMap, landingOf, mapOfSeed } from './maps';
import { parseForces, parseWings, type Forces, type Wings } from './forces';
import { FLAG_H as GAME_FLAG_H, FLAG_W as GAME_FLAG_W } from '../../shared/flagPixels';
import { battleOfAddress, planOf, type HandedOver } from './handover';
import { CLIMATES, fieldOf, isSpecTerrain, STANCES, TOWNS, type Field } from './spec';
import { Markers, type Hover } from './markers';
import { ENV, setClimate, SKY, snowLying, WINDOWS, type Climate } from './nature';
import { ATTACK_GROUPS, BATTLE_GROUP, HERO_LOOK, inClimate, isNight, POWDER_UNITS, powderLook, RESERVE_GROUP, Terrain, TERRAIN, terrainDefense, UNITS, unitRule, WEATHERS, type BallModel, type Weather } from './rules';
import { stampLands } from './stamp';
import { DioramaSound, hearAt, HERE, KEY_ON, type Heard, type SoundKind } from './sound';
import { TAP_SLOP, TwoFingers } from './touch';
import { lookAt, WeatherView } from './weather';
import { Standstill } from './standstill';
import { gameText, nameNation, nameShort, nationName, TEXT, unitName } from './strings';

/**
 * The rules' hours (SPEC §5.2's, as `battle.ts` counts) to a second of the page, at the clock's first speed. The
 * clock shown runs in real time (ADR-1270): a second of the page at that speed is a second of the battle's day, so
 * one of the rules' hours is `1 / HOURS_PER_SECOND` seconds on it.
 */
const HOURS_PER_SECOND = 1.5;
/** A battle with no day named begins in one of these years, by its time, between these hours of the day. */
const YEARS: Readonly<Record<SetupTime, readonly [number, number]>> = { '1938': [1938, 1945], '1848': [1848, 1878], '1805': [1805, 1814] };
const DAYLIGHT: readonly [number, number] = [6, 16];
/** The weather a season brings, where none is named: each kind's share, December to February first. */
const SEASONS: readonly Readonly<Partial<Record<Weather, number>>>[] = [
  { snow: 0.45, clear: 0.25, fog: 0.2, rain: 0.1 },
  { clear: 0.45, rain: 0.35, fog: 0.2 },
  { clear: 0.5, heat: 0.35, rain: 0.15 },
  { clear: 0.35, fog: 0.35, rain: 0.3 },
];
/** The battle is stepped by no more than this at once, so that what it tells is shown when it happens. */
const SLICE = 0.05;
/** Seconds after its end that the battle's outcome is put up. */
const END_AFTER = 1.8;
/**
 * A battle the player has won stands still this many of the rules' hours after its end, while the player chooses
 * whether to run the beaten down: at the clock's fourth speed they would be off the field before the choice was read.
 */
const CHOICE_AFTER = 2;
/** A mouse's press that moves fewer pixels than this is a click (a finger's: `TAP_SLOP`). */
const CLICK_SLOP = 6;
/** A click this far past the field's edge is still a click on its edge. */
const EDGE = 1.5;
/** Where the sun stands: degrees round from north by east, and above the horizon. */
const SUN: readonly [number, number] = [246, 35];
/** The sun's strength and the sky's: about π together, so that a flag in the sun has its own colours. */
const LIGHT: readonly [number, number] = [1.9, 1.25];
/**
 * The shadows' picture is of what is looked at: as far about it as a share of the distance it is seen from and
 * `SHADE` more (what stands past the view's edge casts into it), between `SHADE_MIN` and `SHADE_MAX`; the tallest
 * thing that casts; how far off the sun's eye stands.
 */
const SHADE = 4.2;
const SHADE_SHARE = 0.62;
const SHADE_MIN = 10;
const SHADE_MAX = 46;
const SHADE_STEP = 1.25;
const TALL = 4;
const SUN_FAR = 70;
/** What a level of detail draws: the shadows' picture (pixels a side), the share of the grass, the most pixels of the screen to one of the page's. */
const DETAIL: readonly { shadow: number; grass: number; pixels: number }[] = [
  { shadow: 1024, grass: 0.4, pixels: 1 },
  { shadow: 2048, grass: 0.7, pixels: 1.5 },
  { shadow: 4096, grass: 1, pixels: 2 },
];
/** Frames a judgement of the page's pace is made over; a frame slower than `SLOW` seconds draws less, one faster than `FAST` may draw more again. */
const PACE_FRAMES = 50;
/** The camera's home: this far ahead of the middle of the player's line, seen from this far at the nearest. */
const HOME_AHEAD = 4;
const HOME_DISTANCE = 22;
const SLOW = 1 / 45;
const FAST = 1 / 80;
/** Keys held slide the view by this much of the distance it is seen from a second, and turn it by this many pixels of a drag. */
const SLIDE = 0.9;
const TURN = 260;
/** The kinds of battle: a meeting of two like groups, or a town held by the player or against it. */
const KINDS = ['meeting', 'defend', 'attack'] as const;
type Kind = (typeof KINDS)[number];

interface Game {
  seed: number;
  tags: [string, string];
  map: string;
  kind: Kind;
  battle: Battle;
  view: LandView;
  balls: BallView[];
  title: string;
  nextThink: number;
  outs: [number, number];
  /** Men lost by each ball since the page last put a figure over it, and when it did. */
  lost: number[];
  lostAt: number[];
  /** When the battle begins: a day and an hour, as a date is kept (milliseconds since 1970, UTC). */
  start: number;
  weather: Weather;
  /** The hour of the day it begins at, and whether that is night. */
  hourOfDay: number;
  night: boolean;
  /** Seconds since the battle ended (or its pursuit), -1 before and while one is on; the hour the clock stopped at. */
  ended: number;
  stopped: number | null;
  /** The player chose to make no pursuit. */
  letGo: boolean;
  /** The player has given an order in this battle: its end is the player's victory or defeat. */
  commanded: boolean;
  banner: string;
  bannerUntil: number;
}

export interface DioramaDebug {
  ready: boolean;
  /** The battle in brief. */
  state(): Record<string, unknown>;
  /** Runs `seconds` of the page at once, the clock running whether paused or not, and draws. */
  step(seconds: number): void;
  pause(on?: boolean): boolean;
  speed(x: number): void;
  /** Puts the camera at a view: radians, and the distance as a share of the one the field fits in. */
  camera(view: { bearing?: number; height?: number; distance?: number; target?: [number, number, number] } | 'home'): void;
  select(what: 'all' | 'none' | BallModel | number[]): number;
  /** The picked balls to a place of the field (x east, z south); to a line drawn from its left end to its right. */
  march(x: number, z: number, engage?: boolean): number;
  line(x0: number, z0: number, x1: number, z1: number, engage?: boolean): number;
  /** Shows such a line as it is while it is being drawn: how many places it has. */
  preview(x0: number, z0: number, x1: number, z1: number): number;
  /** The player runs the beaten down; calls it off. */
  pursue(): boolean;
  letGo(): void;
  endPursuit(): void;
  /** The player gives the battle up; what the battle came to, once it is over (what a game that asked for it is told). */
  concede(): boolean;
  /** The picked balls back to the AI (ADR-1273). */
  release(): void;
  result(): unknown;
  /** God Mode's hand: a unit for a side at a place; the player's reserve. */
  add(side: 0 | 1, unit: string, x: number, z: number): number;
  reserve(): number;
  attack(id: number): void;
  restart(seed?: number, west?: string, east?: string): void;
  /** Where a place of the ground or a ball is on the page, in CSS pixels. */
  screenOf(what: { at: [number, number] } | { ball: number }): [number, number];
  /** The ground under a point of the page (CSS pixels): where, and its kind; null off the field. */
  groundAt(clientX: number, clientY: number): { x: number; y: number; z: number; kind: string } | null;
  /** The scene's own, for trying a light. */
  three: { renderer: WebGLRenderer; scene: Scene; sun: DirectionalLight; sky: HemisphereLight };
}

declare global {
  interface Window {
    __diorama?: DioramaDebug;
  }
}

const params = new URLSearchParams(location.search);
/**
 * A battle the game handed over (`?game=`, ADR-1279): its place, day, nations and seed are read as if the address
 * had named them one by one; its forces and wings are taken as data.
 */
const handed = ((): HandedOver | null => {
  const g = battleOfAddress(location.hash) ?? battleOfAddress(location.search);
  if (!g) return null;
  const plan = planOf(g);
  for (const n of plan.nations) {
    if (n.flag) bringFlag(n.tag, n.flag, plan.world !== undefined);
    if (n.flies) bringIdentity(n.tag, n.flies);
    if (n.pixels) bringPixels(n.tag, n.pixels, GAME_FLAG_W, GAME_FLAG_H);
    if (n.name) nameNation(n.tag, n.name, plan.world !== undefined);
  }
  params.delete('map');
  for (const [key, value] of Object.entries({ terrain: plan.spec.terrain, town: plan.spec.town, climate: plan.spec.climate, stance: plan.spec.stance, date: plan.date, hour: String(plan.hour), seed: String(plan.seed), west: plan.tags[0], east: plan.tags[1] })) {
    if (value !== undefined) params.set(key, value);
  }
  return plan;
})();
/**
 * The battle is the game's, fought in the game's own page (ADR-1281): this page is a frame of it, and was given a
 * battle. Nothing that would change the battle is offered. It may be fought again, by a press and never by a key
 * (ADR-1283); its result, once final and accepted by the player, goes to the game once, as a message to the page
 * around this one, of this page's own origin.
 */
const ofGame = handed !== null && window.parent !== window;
/** The time of the battle where it is not 1938's: the game's own, or for a battle of the page's own the one the address names (`?world=`, ROADMAP R560). */
const world: '1805' | '1848' | undefined = handed ? handed.world : (['1805', '1848'] as const).find((w) => w === params.get('world'));
/** What each side of a battle of that time has where the address names nothing. */
const OLD_FORCES = `${SETUP_FORCES_OLD.divisions}:${SETUP_FORCES_OLD.divisions}`;
/** The battle is of the time of powder (ROADMAP R560): its forces are of 1805's and 1848's arms. */
let powder = false;
/** The units God Mode sets down in it. */
const setUnits = (): readonly string[] => (powder ? POWDER_UNITS : UNITS);
/** The model a ball of `unit` is drawn as in the army of `tag` in `year`: in a battle of the time of powder its foot wears its nation's hat of that year, as it does on the game's map. */
const lookFor = (unit: string, tag: string, year: number): string => (POWDER_UNITS.includes(unit) ? powderLook(unit, world, wornIn(world, tag, year)) : unitRule(unit).look);
const yearOf = (ms: number): number => new Date(ms).getUTCFullYear();
/** God Mode's hand is offered: in a battle of the page's own, and in the game's when its God Mode is on (`?godmode=1`, ROADMAP R431). */
const godOffered = !ofGame || params.get('godmode') === '1';
let resultSent = false;
/** The times a battle of the game was fought again: each has its own dice, on the same ground (ADR-1285). */
let attempt = 0;
/** The town a battle is called by: the place the game named, else the capital of the side that holds it. */
const townOf = (tag: string): string => handed?.place ?? capitalOf(tag);
const tellGame = (message: Record<string, unknown>): void => window.parent.postMessage({ source: 'warism-diorama', ...message }, location.origin);
const canvas = document.getElementById('scene') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud') as HTMLElement;
const veil = document.getElementById('veil');

const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

const scene = new Scene();
// The far land goes into the haze of the horizon, and the sky's dome is of that colour where it meets it.
scene.background = new Color(SKY.horizon);
const haze = new FogExp2(new Color(SKY.horizon), lookAt('clear', 12).haze);
scene.fog = haze;

// The light of a late afternoon: a warm sun low in the west-south-west, at the viewer's left, whose long shadows fall
// across the field to the right and show the lie of the ground (a sun at the viewer's shoulder lit the field flat);
// and the sky's own, cooler, with the green the ground throws back, strong enough that a shadow is not a hole. With
// no tone mapping and the two summing to about π where the sun falls full, a flag's colours are its own.
const SUN_AT = (params.get('sun') ?? '').split(',').map(Number);
const SUN_BEARING = MathUtils.degToRad(Number.isFinite(SUN_AT[0]) && params.has('sun') ? SUN_AT[0]! : SUN[0]);
const SUN_HEIGHT = MathUtils.degToRad(Number.isFinite(SUN_AT[1]) ? MathUtils.clamp(SUN_AT[1]!, 8, 85) : SUN[1]);
const SUN_FROM = new Vector3(Math.sin(SUN_BEARING) * Math.cos(SUN_HEIGHT), Math.sin(SUN_HEIGHT), -Math.cos(SUN_BEARING) * Math.cos(SUN_HEIGHT));
const skyLight = new HemisphereLight(0xdcebff, 0xb5c592, SUN_AT[3]! > 0 ? SUN_AT[3]! : LIGHT[1]);
const sun = new DirectionalLight(0xfff0d0, SUN_AT[2]! > 0 ? SUN_AT[2]! : LIGHT[0]);
sun.position.copy(SUN_FROM).multiplyScalar(40);
sun.castShadow = true;
// Across the sun's light and up it, as its eye sees the ground.
const SUN_RIGHT = new Vector3(0, 1, 0).cross(SUN_FROM).normalize();
const SUN_UP = new Vector3().crossVectors(SUN_FROM, SUN_RIGHT).normalize();
sun.shadow.camera.near = 1;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(skyLight, sun, sun.target);
/** The light of a clear day: the weather's is so much of it. */
const SUN_LIGHT = sun.intensity;
const SKY_LIGHT = skyLight.intensity;
ENV.sun.value.copy(SUN_FROM);

/** How much is drawn (`DETAIL`), and whether the address fixed it. */
const DETAIL_SET = params.has('detail') ? MathUtils.clamp(Math.round(Number(params.get('detail'))) || 0, 0, DETAIL.length - 1) : -1;
let detail = DETAIL_SET >= 0 ? DETAIL_SET : DETAIL.length - 1;
/** The frames' times since the last judgement; how often more may still be tried; when the detail last changed. */
const paced: number[] = [];
let raises = 2;
let detailAt = 0;
let shadeHalf = 0;

const rig = new CameraRig();
// A battle of the game's is come to from the game's map: the view opens high over the field and the battle waits
// until the game's page shows this one (ADR-1286).
let awaited = ofGame;
/** A rifleman's width in the field's units: what the map's ball is matched to as the diorama takes over (R395). */
const BALL_UNITS = 0.6;
/** The same battle left to the game, once the game's page has reckoned it: said on the end card (ADR-1288). */
let leftToGame: { hours: number; over: boolean; sides: { before: number; left: number; menBefore?: number; menLeft?: number }[] } | null = null;
if (ofGame) {
  rig.fromAbove();
  // Under the clouds its water is the map's printed sea (R456), and there is no frame yet (R459).
  ENV.print.value = 1;
  boardAloft(1);
  window.addEventListener('message', (e: MessageEvent) => {
    if (e.source !== window.parent || e.origin !== location.origin) return;
    const d = e.data as { source?: unknown; kind?: unknown } | null;
    if (d?.source !== 'warism-game') return;
    if (d.kind === 'left') {
      // The same battle left to the game (ADR-1288): only its shape is taken.
      const g = (e.data as { game?: { hours?: unknown; over?: unknown; sides?: unknown } }).game;
      const sides = Array.isArray(g?.sides) ? (g.sides as { before?: unknown; left?: unknown; menBefore?: unknown; menLeft?: unknown }[]) : [];
      if (typeof g?.hours === 'number' && sides.length === 2 && sides.every((s) => typeof s.before === 'number' && typeof s.left === 'number')) {
        // Its men where the game counted them (R352), so the card's lines count the same men.
        const men = sides.every((s) => typeof s.menBefore === 'number' && typeof s.menLeft === 'number');
        leftToGame = { hours: g.hours, over: g.over === true, sides: sides.map((s) => ({ before: s.before as number, left: s.left as number, ...(men ? { menBefore: s.menBefore as number, menLeft: s.menLeft as number } : {}) })) };
      }
      return;
    }
    if (d.kind === 'rise') {
      document.body.classList.add('leaving');
      rig.rise();
    }
    if (d.kind !== 'show' || !awaited) return;
    awaited = false;
    // The press that opened the battle was the game's page's: the browser may let this one sound for it.
    sound.unlock();
    // Looking down on the two armies first: the enemy's line is seen before the camera settles (R404, R409).
    const all = game.battle.elements.filter((x) => !x.out);
    rig.descend(handoverOf((e.data as { map?: unknown }).map), BALL_UNITS, [0, 1].map((side) => all.filter((x) => x.side === side).map((x) => ({ x: x.x, z: x.y }))));
    // Its picture from there drawn, the clouds over it may part (ROADMAP R396).
    requestAnimationFrame(() => requestAnimationFrame(() => tellGame({ kind: 'shown' })));
  });
}
const fx = new Effects();
/** The battle's sound (ADR-1289): made at the first press; a battle of the game's has had the press that opened it. */
const storeOrNull = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
const sound = new DioramaSound(() => new AudioContext(), storeOrNull());
const heardAt = new Vector3();
/** Where a place of the field is heard from: by where it is in the picture, and how far from the camera. */
function hear(at: Vector3): Heard {
  const far = rig.camera.position.distanceTo(at);
  heardAt.copy(at).project(rig.camera);
  return hearAt(heardAt.x, far);
}
const say = (kind: SoundKind, at?: Vector3, vary = 0): void => void sound.play(kind, at ? hear(at) : HERE, seconds, vary);
for (const press of ['pointerdown', 'keydown'] as const) window.addEventListener(press, () => sound.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => sound.setHidden(document.hidden));
const markers = new Markers();
const falling = new WeatherView();
scene.add(fx.group, markers.group, falling.group);

let models: Models;
let game: Game;
let hud: Hud | null = null;
let paused = params.get('paused') === '1';
let speed: number = SPEEDS.includes(Number(params.get('speed')) as (typeof SPEEDS)[number]) ? Number(params.get('speed')) : 1;
// Auto-battle unless the address says the player commands (ADR-1270).
let auto = params.get('auto') !== '0';
let seconds = 0;
const selected = new Set<number>();
const hover: Hover = { point: null, ball: null };
/** The country the address names, if it names one. */
let mapParam = isMap(params.get('map') ?? '') ? params.get('map')! : null;
/** The place as the game knows it, if the address gives it and names no kind outright (`spec.ts`). */
const placed: Field | null =
  mapParam === null && isSpecTerrain(params.get('terrain') ?? '')
    ? fieldOf({
        terrain: params.get('terrain')!,
        river: params.get('river') === '1',
        landing: params.get('landing') === '1',
        town: TOWNS.find((t) => t === params.get('town')),
        climate: CLIMATES.find((c) => c === params.get('climate')),
        stance: STANCES.find((s) => s === params.get('stance')),
      })
    : null;
if (placed) mapParam = placed.map;
/** The forces the address gives, west and east (`forces.ts`): `?forces=infantry_div*2:panzer_div+infantry_div@0.8/0.9`. */
let leftOutSaid = false;
const forcesParam = ((): readonly [Forces, Forces] | null => {
  if (handed) return handed.forces[0].length > 0 && handed.forces[1].length > 0 ? handed.forces : null;
  const [west, east] = (params.get('forces') ?? (world ? OLD_FORCES : '')).split(':');
  if (!west || !east) return null;
  try {
    return [parseForces(west, 1), parseForces(east, 101)];
  } catch (err) {
    console.warn(String(err));
    return null;
  }
})();
/** The wings the address gives each side (`forces.ts`): `?air=close_support_group*2:tactical_bomber_group`, either side's may be empty. */
const airParam = ((): readonly [Wings, Wings] | null => {
  if (handed) return handed.air;
  if (world) return null;
  const text = params.get('air');
  if (text === null || !text.includes(':')) return null;
  const [west, east] = text.split(':');
  try {
    return [west ? parseWings(west, 1) : [], east ? parseWings(east, 101) : []];
  } catch (err) {
    console.warn(String(err));
    return null;
  }
})();
/** A climate the address names: the country is dressed in it whatever its kind. */
let climateParam: Climate | null = placed?.climate ?? CLIMATES.find((c) => c === params.get('climate')) ?? null;
/** Said once, when the place has no field of its own yet and is fought on the nearest. */
let standIn = placed !== null && !placed.exact;
let kind: Kind = KINDS.includes(params.get('battle') as Kind) ? (params.get('battle') as Kind) : (placed?.battle ?? 'meeting');
/** The weather the address names, if it names one. */
let weatherParam: Weather | null = WEATHERS.includes(params.get('weather') as Weather) ? (params.get('weather') as Weather) : null;
/** A line being drawn for the picked balls: where each would stand. */
let drawn: Slot[] = [];
/** A finger's modes (ADR-1319), where a mouse has buttons: its drag draws a box to pick by; its next drag is the picked balls' line. */
let picking = false;
let lining = false;
/** God Mode: on, the side it sets down for, the unit in its hand. */
const god: { on: boolean; side: 0 | 1; unit: string | null } = { on: params.get('god') === '1', side: 0, unit: null };
/** Where the fight is: the camera leans to it. */
const action = new Vector3();
const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const sphere = new Sphere();
const ground = new Vector3();
const size = new Vector2();

/** When a battle begins: the day and hour the address names, or a day and an hour of the daylight by the seed. */
function startOf(seed: number): number {
  const named = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(params.get('date') ?? '');
  const hourNamed = Number.parseInt(params.get('hour') ?? '', 10);
  const hour = hourNamed >= 0 && hourNamed <= 23 ? hourNamed : DAYLIGHT[0] + Math.floor(hash01(seed, 0x64, 2) * (DAYLIGHT[1] - DAYLIGHT[0] + 1));
  if (named) {
    const at = Date.UTC(Number(named[1]), Number(named[2]) - 1, Number(named[3]), hour);
    if (Number.isFinite(at)) return at;
  }
  const [first, last] = YEARS[world ?? '1938'];
  const year = first + Math.floor(hash01(seed, 0x64, 0) * (last - first + 1));
  return Date.UTC(year, 0, 1 + Math.floor(hash01(seed, 0x64, 1) * 365), hour);
}

/** The weather of a day, by the seed: what its season brings. */
function weatherOf(seed: number, start: number): Weather {
  const month = new Date(start).getUTCMonth();
  const season = SEASONS[Math.floor(((month + 1) % 12) / 3)]!;
  let u = hash01(seed, 0x77, 3);
  for (const w of WEATHERS) {
    u -= season[w] ?? 0;
    if (u < 0) return w;
  }
  return 'clear';
}

/** The light, the sky and what falls, by the weather. */
function dress(weather: Weather, hourOfDay: number, view: LandView): void {
  const look = lookAt(weather, hourOfDay);
  sun.intensity = SUN_LIGHT * look.sun;
  sun.color.setHex(look.sunColour);
  skyLight.intensity = SKY_LIGHT * look.sky;
  (scene.background as Color).set(look.horizon);
  haze.color.set(look.horizon);
  view.paintSky(look);
  ENV.snow.value = snowLying(look.snow);
  falling.set(look.falls, detail / (DETAIL.length - 1));
}

function newGame(seed: number, tags: [string, string]): void {
  if (game) {
    for (const ball of game.balls) ball.dispose();
    game.view.dispose();
  }
  fx.clear();
  selected.clear();
  hover.point = null;
  hover.ball = null;
  const map = mapParam ?? mapOfSeed(seed);
  // A coast is a landing: someone comes from the sea and someone holds. No meeting there; the player lands.
  if (kind === 'meeting' && landingOf(map, 1) !== null) kind = 'attack';
  // A town held: by the player, or against it; more come against it than hold it, and its holder has a reserve.
  const defender = kind === 'defend' ? 0 : kind === 'attack' ? 1 : null;
  // A coast's sea is at the back of the side that lands: in the east when the player holds the town.
  // A battle of the game's is fought on its place's own ground: the same there every time (ADR-1290).
  const country = countryOf(map, handed?.ground?.seed ?? seed, defender === 0, handed?.ground);
  const land = country.land;
  const start = startOf(seed);
  const weather = weatherParam ?? inClimate(weatherOf(seed, start), climateParam ?? country.climate);
  const hourOfDay = new Date(start).getUTCHours();
  const night = isNight(hourOfDay);
  const battle = newBattle(land, tags, BATTLE_GROUP, seed + attempt * 7919, {
    ...(defender === null ? {} : { defender, attack: ATTACK_GROUPS[map] ?? BATTLE_GROUP, reserve: RESERVE_GROUP, landing: landingOf(map, defender) }),
    ...(forcesParam ? { forces: forcesParam } : {}),
    ...(airParam ? { air: airParam } : {}),
    ...(handed?.worth ? { worth: handed.worth } : {}),
    weather, night,
  });
  // The smoke goes the way the day's wind does: the stronger, the worse the weather.
  const windward = hash01(seed, 5, 0x3a) * Math.PI * 2;
  fx.setWind(Math.cos(windward) * WIND[weather], Math.sin(windward) * WIND[weather]);
  battle.sides[0].ai = auto;
  // The town is one side's: its flag flies on that side's bank.
  const holder: 0 | 1 = defender ?? (hash01(seed, 7, 0x70) < 0.5 ? 0 : 1);
  const title = TEXT.battleOf(townOf(tags[holder]));
  const climate = climateParam ?? country.climate;
  setClimate(climate);
  const view = new LandView(country, models, tags[holder], holder);
  view.thin(DETAIL[detail]!.grass);
  dress(weather, hourOfDay, view);
  sound.setBed(weather, night);
  scene.add(view.group);
  rig.surface = (x, z) => view.surface(x, z);
  // The camera's home: behind the player's line, its army before it, and all of it in view, upright too (ROADMAP R389;
  // critic run 100, R100-N9: balls from x -18 to 446 in 393 px).
  const mine = living(battle, 0);
  const home = { x: mine.reduce((sum, e) => sum + e.x, 0) / mine.length + HOME_AHEAD, z: mine.reduce((sum, e) => sum + e.y, 0) / mine.length };
  rig.frameOn(land.w / 2, land.d / 2, home.x, home.z, HOME_DISTANCE, mine.map((e) => ({ x: e.x, z: e.y })), living(battle, 1).map((e) => ({ x: e.x, z: e.y })));
  game = { seed, tags, map, kind, battle, view, balls: [], title, nextThink: 0, outs: [0, 0], lost: [], lostAt: [], start, weather, hourOfDay, night, ended: -1, stopped: null, letGo: false, commanded: false, banner: '', bannerUntil: 0 };
  if (standIn) {
    game.banner = TEXT.standIn(TEXT.maps[map] ?? map);
    game.bannerUntil = seconds + 6;
    standIn = false;
  } else if (handed && handed.skipped.length > 0 && !leftOutSaid) {
    // Of a battle the game gave: what of it the diorama has no ball for.
    game.banner = TEXT.leftOut(handed.skipped.map((u) => unitName(u)).join(', '));
    game.bannerUntil = seconds + 6;
    leftOutSaid = true;
  } else if (battle.scale > 1) {
    // Forces too large for a ball an element: say what a ball stands for.
    game.banner = TEXT.scale(battle.scale);
    game.bannerUntil = seconds + 6;
  } else if (battle.landing !== null) {
    // A landing says what it costs: the side from the sea fires as half its org until it has found its feet.
    game.banner = TEXT.landed(nationName(tags[battle.landing]));
    game.bannerUntil = seconds + 6;
  }
  drawn = [];
  picking = false;
  lining = false;
  muster();
  hud?.minimap.set(land);
  action.set(home.x, 0, home.z);
  document.title = `${title} · ${TEXT.page}`;
}

/** A formation's name: its template's, or its unit's where it is a unit by itself (`formationOf`). */
const templateName = (id: string): string => ((UNITS as readonly string[]).includes(id) || POWDER_UNITS.includes(id) ? unitName(id) : gameText(`template.${id}`));
/** The field's units a second the smoke drifts, by the weather. */
const WIND: Readonly<Record<Weather, number>> = { clear: 0.16, fog: 0.05, rain: 0.28, heat: 0.07, snow: 0.34 };

/** The aircraft in the air over the field: each flies a straight pass and is gone. */
interface Flight {
  node: Object3D;
  from: Vector3;
  to: Vector3;
  t: number;
  seconds: number;
  puffs: number;
}
const flights: Flight[] = [];
/** When the last strike's banner went up: a second in the same frame is said with it. */
let airBannerAt = -1;
const FLY_HEIGHT = 5.5;
const FLY_SECONDS = 2.6;

/** A side's wings pass over a place, from its own side of the field: a few aircraft for the many, flak about them if any fell. */
function flyOver(side: 0 | 1, x: number, z: number, aircraft: number, lost: number, higher = 0): void {
  const model = models.plane;
  const way = side === 0 ? 1 : -1;
  const n = Math.min(5, Math.max(1, Math.round(aircraft / 10)));
  for (let k = 0; k < n; k++) {
    const node = model.scene.clone(true);
    // The model's nose is to +z as it is loaded (Blender's -Y); it flies along x.
    node.rotation.y = way > 0 ? Math.PI / 2 : -Math.PI / 2;
    node.scale.setScalar(1.5);
    const off = (k - (n - 1) / 2) * 1.3;
    const back = Math.abs(k - (n - 1) / 2) * 1.1;
    const y = game.view.surface(x, z) + FLY_HEIGHT + higher;
    scene.add(node);
    flights.push({ node, from: new Vector3(x - way * (34 + back), y, z + off), to: new Vector3(x + way * (34 - back), y, z + off), t: 0, seconds: FLY_SECONDS, puffs: lost > 0.01 ? 2 + Math.min(4, Math.round(lost * 2)) : 0 });
  }
}

function fly(dt: number): void {
  for (let k = flights.length - 1; k >= 0; k--) {
    const f = flights[k]!;
    const before = f.t;
    f.t += dt / f.seconds;
    f.node.position.lerpVectors(f.from, f.to, Math.min(1, f.t));
    f.node.rotation.z = 0.12 * Math.sin(f.t * 9 + k);
    // Flak bursts about it as it nears where it aimed.
    if (f.puffs > 0 && before < 0.5 && f.t >= 0.3 && Math.floor(f.t * 20) !== Math.floor(before * 20)) {
      fx.puff(new Vector3(f.node.position.x + Math.sin(k * 7 + f.t * 40), f.node.position.y + 0.5 * Math.cos(k * 3 + f.t * 31), f.node.position.z + Math.cos(k * 5 + f.t * 37)), 0.5, 0x3a3a3a, 0.9);
      f.puffs--;
    }
    if (f.t >= 1) {
      scene.remove(f.node);
      flights.splice(k, 1);
    }
  }
}

/** A ball for each element that has none yet: those the battle began with, a reserve come up, what God Mode set down. */
function muster(): void {
  const { battle, balls, view, tags } = game;
  for (let i = balls.length; i < battle.elements.length; i++) {
    const e = battle.elements[i]!;
    const ball = new BallView(e, lookOf(models, lookFor(e.rule.id, tags[e.side], yearOf(game.start)), e.rule.model), tags[e.side], view);
    ball.onGone = (at) => fx.puff(at, 0.34, 0xf2efe6, 0.6);
    scene.add(ball.root, ball.over, ball.foot);
    balls.push(ball);
    game.lost.push(0);
    game.lostAt.push(0);
  }
}

function restart(seed = game.seed, tags: [string, string] = game.tags): void {
  newGame(seed, tags);
  standstill.reset();
  if (still) hintOpen = false;
  still = false;
  const q = new URLSearchParams(location.search);
  q.set('seed', String(seed));
  q.set('battle', kind);
  if (mapParam) q.set('map', mapParam);
  if (weatherParam) q.set('weather', weatherParam);
  q.set('auto', auto ? '1' : '0');
  q.set('west', tags[0]);
  q.set('east', tags[1]);
  history.replaceState(null, '', `${location.pathname}?${q.toString()}${location.hash}`);
}

// ---------------------------------------------------------------------------------------------------
// The battle's clock, and what it tells
// ---------------------------------------------------------------------------------------------------

function stepSim(hours: number): void {
  const battle = game.battle;
  let left = hours;
  while (left > 1e-9) {
    if (battle.hour >= game.nextThink - 1e-9) {
      for (const s of [0, 1] as const) if (battle.sides[s].ai) thinkSide(battle, s);
      // A side's reserve may have come up.
      muster();
      game.nextThink = Math.floor(battle.hour + 1e-9) + 1;
    }
    const d = Math.min(left, SLICE, Math.max(1e-6, game.nextThink - battle.hour));
    stepBattle(battle, d);
    left -= d;
    tell(takeEvents(battle));
  }
}

function tell(events: readonly BattleEvent[]): void {
  const { battle, balls } = game;
  for (const ev of events) {
    if (ev.type === 'fire') {
      const shooter = balls[ev.shooter]!;
      const target = balls[ev.target]!;
      const to = target.centre(a);
      shooter.fire(to);
      const from = shooter.muzzleAt(b);
      const rule = shooter.element.rule;
      const dir = c.copy(to).sub(from).normalize();
      if (rule.model === 'fieldGun') {
        fx.cannon(from, dir.setY(0.12).normalize(), ev.shooter + battle.serial);
        say('cannon', from, ev.shooter);
        fx.shell(from, to.setY(target.root.position.y + 0.05), battle.hour, battle.hour + ev.hours, true);
      } else if (rule.model === 'horse') {
        // At a sabre's length: no shot flies.
        fx.sparks(c.copy(from).lerp(to, 0.5), 0xf2f4f8, 4, 0.3);
        say('sabres', from, ev.shooter);
      } else if (rule.model === 'foot') {
        fx.volley(from, dir.setY(0).normalize(), ev.shooter + battle.serial);
        say('volley', from, ev.shooter);
      } else if (rule.gun) {
        fx.flash(from, dir.setY(0.5).normalize(), 0.3);
        say('gun', from, ev.shooter);
        fx.shell(from, to.setY(target.root.position.y + 0.05), battle.hour, battle.hour + ev.hours);
      } else {
        const heavy = rule.arm === 'armour';
        fx.flash(from, dir, heavy ? 0.26 : 0.15);
        say(heavy ? 'heavy' : 'rifle', from, ev.shooter);
        fx.tracer(from, to, battle.hour, battle.hour + ev.hours, heavy);
      }
      action.lerp(to, 0.06);
    } else if (ev.type === 'hit') {
      const shooter = balls[ev.shooter]!.element.rule;
      const target = balls[ev.target]!;
      const at = target.centre(a);
      if (shooter.gun && !shooter.powder) say('burst', at, ev.target);
      if (ev.units <= 0) say('ping', at, ev.shooter);
      if (ev.out) say('out', at);
      if (shooter.powder && shooter.gun) fx.thud(b.copy(at).setY(target.root.position.y + 0.08));
      else if (shooter.gun) fx.burst(b.copy(at).setY(target.root.position.y + 0.1), 0.46);
      else if (shooter.arm === 'armour') fx.burst(at, 0.2);
      else fx.sparks(at, 0xfff2a0, 3, 0.3);
      if (ev.units <= 0) {
        // Off its armour.
        fx.sparks(at, 0xffffff, 5, 0.42);
        if ((battle.serial + ev.shooter) % 4 === 0) fx.text(b.copy(at).setY(at.y + 0.4), TEXT.ping, '#e6ecf2', 0.22, 0.7);
      }
      target.hit();
      game.lost[ev.target] = game.lost[ev.target]! + ev.men;
      if (ev.out) {
        target.knockOut();
        game.outs[target.element.side]++;
        selected.delete(ev.target);
        target.setSelected(false);
        if (target.element.rule.powder) fx.text(b.copy(at).setY(at.y + 0.55), TEXT.routed, '#ffd23e', 0.4, 1.5);
        else {
          fx.star(at, 0.62);
          fx.text(b.copy(at).setY(at.y + 0.55), TEXT.knockedOut, '#ffd23e', 0.46, 1.5);
        }
      }
    } else if (ev.type === 'airfight') {
      // The two sides' wings meet over the middle of the field, higher than a strike flies.
      say('air');
      flyOver(0, 0, -2, ev.aircraft[0], ev.lost[0], 2.5);
      flyOver(1, 0, 2, ev.aircraft[1], ev.lost[1], 2.5);
      game.banner = TEXT.airFight;
      game.bannerUntil = seconds + 2.6;
      airBannerAt = -1;
    } else if (ev.type === 'air') {
      // The wings come over: aircraft across the field over where they aimed, flak at them, the bombs where they fell.
      flyOver(ev.side, ev.x, ev.y, ev.aircraft, ev.lost);
      say('air');
      for (const h of ev.hits) {
        const target = balls[h.target]!;
        const at = target.centre(a);
        say('burst', at, h.target);
        if (h.out) say('out', at);
        fx.burst(b.copy(at).setY(target.root.position.y + 0.1), 0.6);
        target.hit();
        game.lost[h.target] = game.lost[h.target]! + h.men;
        if (h.out) {
          target.knockOut();
          game.outs[target.element.side]++;
          selected.delete(h.target);
          target.setSelected(false);
          fx.star(at, 0.62);
        }
      }
      // Both sides' wings in one hour: the page says so, not the one that came second.
      if (seconds < game.bannerUntil && game.banner === TEXT.airFight) continue;
      game.banner = ev.brokeOff > 0 ? TEXT.wingOff(nationName(game.tags[ev.side])) : airBannerAt === seconds ? TEXT.airStrikes : TEXT.airStrike(nationName(game.tags[ev.side]));
      game.bannerUntil = seconds + 2.6;
      airBannerAt = seconds;
    } else if (ev.type === 'broke') {
      say('broke');
      game.banner = `${nationName(game.tags[ev.side])}: ${TEXT.broke}`;
      game.bannerUntil = seconds + 3.2;
    } else if (ev.type === 'reserve') {
      muster();
      say('bugle');
      game.banner = `${nationName(game.tags[ev.side])}: ${TEXT.reserveCame}`;
      game.bannerUntil = seconds + 2.6;
    } else if (ev.type === 'town') {
      say('town');
      const town = townOf(game.tags[battle.defender ?? 0]);
      game.banner = ev.side === battle.defender ? TEXT.townBack(town) : TEXT.townFell(town);
      game.bannerUntil = seconds + 3.2;
    } else {
      // The end, or a pursuit's: the clock stops, and the outcome is put up.
      if (ev.type === 'over') say(ev.winner === 0 ? 'won' : 'lost');
      game.ended = 0;
      game.stopped = battle.hour;
      drawn = [];
      for (const id of selected) balls[id]!.setSelected(false);
      selected.clear();
    }
  }
}

/** A figure over each ball for the men it has lost since the last: one now and then, not one a volley. */
function figures(): void {
  const { balls, lost, lostAt } = game;
  for (let i = 0; i < balls.length; i++) {
    const n = Math.round(lost[i]!);
    if (n < 1 || seconds - lostAt[i]! < 1.3) continue;
    const ball = balls[i]!;
    lost[i] = 0;
    lostAt[i] = seconds;
    if (ball.gone) continue;
    const at = ball.centre(a);
    fx.text(at.setY(at.y + 0.5), `−${n}`, ball.element.side === 0 ? '#ff9c8f' : '#ffffff', 0.25, 1);
  }
}

// ---------------------------------------------------------------------------------------------------
// The player's hand
// ---------------------------------------------------------------------------------------------------

/** Whether the player's hand gives orders: not once it is over, but in a pursuit of the player's. Under auto-battle too: an order takes a ball from the AI. */
const orders = (): boolean => !game.battle.over || game.battle.pursuit;

/** An order of the player's: the balls it is given to are the player's until handed back (ADR-1273). */
function inHand(ids: readonly number[]): void {
  takeOver(game.battle, ids);
  game.commanded = true;
  standstill.reset();
  hintOpen = false;
  hud?.fold(true);
}

/** On a short view the hint stands over the field until the player's first order (ROADMAP R358); "?" brings it back. */
let hintOpen = true;
/** The battle stands still, and whether it did a frame ago: the hint says so as it begins, and "?" puts it away (ROADMAP R502). */
const standstill = new Standstill();
let still = false;
/** The page is used by a finger: said by the last press, and before any by a screen with no fine pointer. */
let byTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/** The picked balls back to the AI. */
function giveBack(): void {
  if (!orders()) return;
  handBack(game.battle, [...selected]);
}

/** The player runs the beaten down (ADR-1270): the battle goes on for its side alone. */
function runDown(): boolean {
  const { battle } = game;
  if (battle.over?.winner !== 0 || game.letGo || !pursue(battle)) return false;
  game.ended = -1;
  game.stopped = null;
  game.nextThink = 0;
  game.banner = TEXT.pursuitOn;
  game.bannerUntil = seconds + 2.2;
  return true;
}

/** The battle is held for the player's choice: won, the beaten still on the field, a pursuit neither made nor passed up. */
const choosing = (): boolean => {
  const { battle } = game;
  return battle.over?.winner === 0 && canPursue(battle) && !game.letGo && battle.hour >= battle.over.hour + CHOICE_AFTER;
};

/** The player lets the beaten go: they leave the field as they would have. */
function letGo(): void {
  game.letGo = true;
}

function callOff(): void {
  endPursuit(game.battle);
  tell(takeEvents(game.battle));
}

/** The player gives the battle up (ADR-1271): its side falls back at the hour's turn. */
function giveUp(): boolean {
  if (!concede(game.battle, 0)) return false;
  select([]);
  game.banner = TEXT.conceded;
  game.bannerUntil = seconds + 2;
  return true;
}

/** What the picked balls are about, in words. */
function doing(): string {
  const count: Record<string, number> = {};
  let n = 0;
  for (const id of selected) {
    const e = game.battle.elements[id]!;
    if (e.out || e.fled) continue;
    n++;
    const what = e.focus >= 0 ? 'attack' : e.march ? 'engage' : isMoving(e) ? 'march' : e.target >= 0 && e.keep > 0 ? 'fire' : 'stand';
    count[what] = (count[what] ?? 0) + 1;
  }
  if (n === 0) return '';
  const said = TEXT.orders(n, Object.keys(TEXT.doing).filter((k) => count[k]).map((k) => [TEXT.doing[k]!, count[k]!] as const));
  // Under auto-battle: how many of them the player has in hand.
  const own = [...selected].filter((id) => game.battle.elements[id]!.own && !game.battle.elements[id]!.out && !game.battle.elements[id]!.fled).length;
  return auto && own > 0 ? `${said} · ${TEXT.yours(own, n)}` : said;
}

function select(ids: readonly number[], add = false): number {
  if (!add) {
    for (const id of selected) game.balls[id]!.setSelected(false);
    selected.clear();
  }
  for (const id of ids) {
    const e = game.battle.elements[id];
    if (!e || e.side !== 0 || e.out || e.fled) continue;
    selected.add(id);
    game.balls[id]!.setSelected(true);
  }
  return selected.size;
}

function selectKind(what: 'all' | 'none' | BallModel): number {
  if (what === 'none' || !orders()) return select([]);
  return select(living(game.battle, 0).filter((e) => what === 'all' || e.rule.model === what).map((e) => e.id));
}

/** The picked balls to a place: a move-attack (they halt to fire at what they come on), or a march that stops for nothing. */
function march(x: number, z: number, engage = false): number {
  if (!orders() || selected.size === 0) return 0;
  const { land } = game.battle;
  const px = MathUtils.clamp(x, -land.w / 2, land.w / 2);
  const pz = MathUtils.clamp(z, -land.d / 2, land.d / 2);
  inHand([...selected]);
  const sent = orderMove(game.battle, [...selected], px, pz, engage);
  if (sent > 0) say('order');
  fx.mark(a.set(px, game.view.surface(px, pz) + 0.08, pz), engage ? 0xffb347 : 0xfff3a8);
  return sent;
}

/** The picked balls to a line drawn on the ground, from its left end to its right. */
function marchLine(x0: number, z0: number, x1: number, z1: number, engage = false): number {
  if (!orders() || selected.size === 0) return 0;
  inHand([...selected]);
  const sent = orderLine(game.battle, [...selected], x0, z0, x1, z1, engage);
  if (sent > 0) say('order');
  const mx = (x0 + x1) / 2;
  const mz = (z0 + z1) / 2;
  fx.mark(a.set(mx, game.view.surface(mx, mz) + 0.08, mz), engage ? 0xffb347 : 0xfff3a8);
  return sent;
}

/** God Mode's hand: a unit for a side, on the free ground nearest a place. */
function setDown(side: 0 | 1, unit: string, x: number, z: number): number {
  const { battle } = game;
  if (battle.over || !setUnits().includes(unit)) return -1;
  const { land } = battle;
  const e = addElement(battle, side, unit, MathUtils.clamp(x, -land.w / 2 + 0.5, land.w / 2 - 0.5), MathUtils.clamp(z, -land.d / 2 + 0.5, land.d / 2 - 0.5));
  muster();
  const ball = game.balls[e.id]!;
  fx.puff(a.set(e.x, game.view.surface(e.x, e.y) + 0.3, e.y), 0.5, 0xffe9a8, 0.7);
  ball.root.position.set(e.x, game.view.surface(e.x, e.y), e.y);
  return e.id;
}

function reserve(): number {
  const came = orders() ? callReserve(game.battle, 0) : 0;
  muster();
  return came;
}

function attack(id: number): void {
  const foe = game.battle.elements[id];
  if (!orders() || selected.size === 0 || !foe || foe.side !== 1 || foe.out || foe.fled) return;
  inHand([...selected]);
  orderAttack(game.battle, [...selected], id);
  say('order');
  const ball = game.balls[id]!;
  fx.mark(a.copy(ball.root.position).setY(ball.root.position.y + 0.08), 0xff4a3d);
}

function pickBall(ray: Ray): BallView | null {
  let best: BallView | null = null;
  let bestD = Infinity;
  for (const ball of game.balls) {
    if (ball.gone || ball.element.out || ball.element.fled) continue;
    sphere.center.copy(ball.centre(a));
    sphere.radius = ball.radius;
    const hit = ray.intersectSphere(sphere, b);
    if (!hit) continue;
    const d = hit.distanceToSquared(ray.origin);
    if (d < bestD) {
      bestD = d;
      best = ball;
    }
  }
  return best;
}

function rayAt(clientX: number, clientY: number): Ray {
  const r = canvas.getBoundingClientRect();
  return rig.ray(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1));
}

/** Where a ray meets the field's ground (a little past its edge is its edge), or null. */
function groundUnder(ray: Ray): Vector3 | null {
  const hit = game.view.pick(ray, ground);
  if (!hit) return null;
  const { land } = game.battle;
  const hx = land.w / 2;
  const hz = land.d / 2;
  if (Math.abs(hit.x) > hx + EDGE || Math.abs(hit.z) > hz + EDGE) return null;
  hit.x = MathUtils.clamp(hit.x, -hx, hx);
  hit.z = MathUtils.clamp(hit.z, -hz, hz);
  hit.y = game.view.surface(hit.x, hit.z);
  return hit;
}

function point(clientX: number, clientY: number): void {
  const ray = rayAt(clientX, clientY);
  hover.ball = pickBall(ray);
  const at = hover.ball ? null : groundUnder(ray);
  hover.point = at ? (hover.point ?? new Vector3()).copy(at) : null;
  const ball = hover.ball;
  canvas.style.cursor = god.on && god.unit ? 'copy' : !orders() ? 'default' : ball ? (ball.element.side === 0 ? 'pointer' : selected.size > 0 ? 'crosshair' : 'default') : 'default';
}

/** A ball of the player's picked too, or let go of. */
function toggle(ball: BallView): void {
  const { id } = ball.element;
  if (selected.delete(id)) ball.setSelected(false);
  else select([id], true);
}

let lastClick = { id: -1, at: 0 };

/** A press of the left button (or a tap) that did not move: a ball of the player's is picked; God Mode sets down what is in its hand. */
function click(clientX: number, clientY: number, add: boolean, touch: boolean): void {
  const ray = rayAt(clientX, clientY);
  if (god.on && god.unit) {
    const at = groundUnder(ray);
    if (at) setDown(god.side, god.unit, at.x, at.z);
    return;
  }
  if (!orders()) return;
  const ball = pickBall(ray);
  if (touch && picking) {
    // Select: a tap adds a ball or takes it out, and orders nothing.
    if (ball?.element.side === 0) toggle(ball);
    return;
  }
  if (ball) {
    const e = ball.element;
    if (e.side === 1) attack(e.id);
    else if (lastClick.id === e.id && performance.now() - lastClick.at < 380) selectKind(e.rule.model);
    else if (add) toggle(ball);
    else select([e.id]);
    lastClick = { id: e.id, at: performance.now() };
    return;
  }
  // A finger has no right button: its tap on the ground is the order. A mouse's click on the ground lets go.
  if (touch) order(clientX, clientY, true);
  else if (!add) select([]);
}

/** The right button's order: at an enemy, attack it; at the ground, go there (fighting on the way, or not). */
function order(clientX: number, clientY: number, engage: boolean): void {
  if (!orders() || selected.size === 0) return;
  const ray = rayAt(clientX, clientY);
  const ball = pickBall(ray);
  if (ball && ball.element.side === 1) {
    attack(ball.element.id);
    return;
  }
  const at = groundUnder(ray);
  if (at) march(at.x, at.z, engage);
}

function hold(): void {
  if (!orders()) return;
  inHand([...selected]);
  orderHold(game.battle, [...selected]);
}

/** The player's balls whose middles are in a box of the page are picked. */
function selectBox(x0: number, y0: number, x1: number, y1: number, add: boolean): void {
  if (!orders()) return;
  const r = canvas.getBoundingClientRect();
  const ids: number[] = [];
  for (const ball of game.balls) {
    const e = ball.element;
    if (e.side !== 0 || e.out || e.fled || ball.gone) continue;
    ball.centre(a).project(rig.camera);
    if (a.z > 1) continue;
    const px = r.left + ((a.x + 1) / 2) * r.width;
    const py = r.top + ((1 - a.y) / 2) * r.height;
    if (px >= Math.min(x0, x1) && px <= Math.max(x0, x1) && py >= Math.min(y0, y1) && py <= Math.max(y0, y1)) ids.push(e.id);
  }
  select(ids, add);
}

interface Press {
  x: number;
  y: number;
  /** Where it went down. */
  x0: number;
  y0: number;
  button: number;
  touch: boolean;
  /** What its drag does: draws a box to pick by, turns the view, slides it, draws the line the picked balls are to form (from this place of the ground). */
  does: 'box' | 'orbit' | 'pan' | 'line';
  from: { x: number; z: number } | null;
  moved: boolean;
}
const presses = new Map<number, Press>();
const two = new TwoFingers();
const boxEl = document.getElementById('box');

function drawBox(p: Press | null): void {
  if (!boxEl) return;
  boxEl.style.display = p ? 'block' : 'none';
  if (!p) return;
  boxEl.style.left = `${Math.min(p.x0, p.x)}px`;
  boxEl.style.top = `${Math.min(p.y0, p.y)}px`;
  boxEl.style.width = `${Math.abs(p.x - p.x0)}px`;
  boxEl.style.height = `${Math.abs(p.y - p.y0)}px`;
}

canvas.addEventListener('pointerdown', (ev) => {
  try {
    canvas.setPointerCapture(ev.pointerId);
  } catch {
    // A pointer the page made itself has nothing to capture.
  }
  const touch = ev.pointerType !== 'mouse';
  byTouch = touch;
  // The first finger down: one whose lifting the browser never told of is no second finger.
  if (touch && ev.isPrimary) presses.clear();
  // A mouse: the left button draws a box (with Alt it turns the view, as the middle button does); the right draws the
  // line the picked balls are to form, and with none picked slides the view. A finger slides, but under Select draws
  // the box and under Line the line.
  const at = (touch ? lining : ev.button === 2) && orders() && selected.size > 0 ? groundUnder(rayAt(ev.clientX, ev.clientY)) : null;
  const does: Press['does'] = at ? 'line' : touch && picking ? 'box' : touch || ev.button === 2 ? 'pan' : ev.button === 1 || ev.altKey ? 'orbit' : 'box';
  presses.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, button: ev.button, touch, does, from: at ? { x: at.x, z: at.z } : null, moved: false });
  if (touch && presses.size >= 2) {
    // Two fingers are the camera's, whatever the first had begun; neither is a tap.
    for (const p of presses.values()) {
      p.does = 'pan';
      p.moved = true;
    }
    drawBox(null);
    drawn = [];
  }
  two.reset();
  if (presses.get(ev.pointerId)!.does === 'orbit' || presses.get(ev.pointerId)!.does === 'pan') rig.hold(true);
  if (ev.button === 1) ev.preventDefault();
});
canvas.addEventListener('pointermove', (ev) => {
  const p = presses.get(ev.pointerId);
  if (!p) {
    if (ev.pointerType === 'mouse') point(ev.clientX, ev.clientY);
    return;
  }
  let dx = ev.clientX - p.x;
  let dy = ev.clientY - p.y;
  if (!p.moved) {
    if (Math.hypot(dx, dy) < (p.touch ? TAP_SLOP : CLICK_SLOP)) return;
    p.moved = true;
    // The view goes with the finger from here, not by a jump.
    if (p.touch) dx = dy = 0;
  }
  const was = { x: p.x, y: p.y };
  p.x = ev.clientX;
  p.y = ev.clientY;
  if (presses.size >= 2) {
    // Two fingers: apart or together for the distance, round each other for the bearing, along for the slide.
    const [p0, p1] = [...presses.values()];
    if (p !== p0 && p !== p1) return;
    const by = two.move(p === p0 ? p1! : p0!, was, p);
    rig.zoom(by.zoom);
    rig.turn(by.turn);
    rig.pan(dx / 2, dy / 2, canvas.clientHeight);
  } else if (p.does === 'box') {
    drawBox(p);
    return;
  } else if (p.does === 'line') {
    const to = groundUnder(rayAt(ev.clientX, ev.clientY));
    if (to && p.from && orders()) drawn = lineSlots(game.battle, [...selected], p.from.x, p.from.z, to.x, to.z);
    canvas.style.cursor = 'crosshair';
    return;
  } else if (p.does === 'orbit') rig.orbit(dx, dy);
  else rig.pan(dx, dy, canvas.clientHeight);
  canvas.style.cursor = 'grabbing';
});
const release = (ev: PointerEvent): void => {
  const p = presses.get(ev.pointerId);
  presses.delete(ev.pointerId);
  if (presses.size === 0) rig.hold(false);
  two.reset();
  drawBox(null);
  const line = drawn;
  drawn = [];
  if (!p || ev.type === 'pointercancel') return;
  const add = ev.shiftKey;
  if (p.does === 'line' && p.moved && p.from) {
    // To the line as it was last shown.
    const to = groundUnder(rayAt(ev.clientX, ev.clientY));
    // Line is for one line.
    if (to || line.length > 0) lining = false;
    if (to) marchLine(p.from.x, p.from.z, to.x, to.z, !(ev.ctrlKey || ev.metaKey));
    else if (line.length > 0) {
      inHand(line.map((s) => s.id));
      for (const s of line) orderMove(game.battle, [s.id], s.x, s.y, !(ev.ctrlKey || ev.metaKey));
    }
    point(ev.clientX, ev.clientY);
    return;
  }
  if (!p.moved) {
    // A finger's tap is where it came down; under Line it is no order, the line still to be drawn.
    if (p.touch) {
      if (!lining) click(p.x0, p.y0, add, true);
    } else if (p.button === 0) click(ev.clientX, ev.clientY, add, false);
    else if (p.button === 2) order(ev.clientX, ev.clientY, !(ev.ctrlKey || ev.metaKey));
  } else if (p.does === 'box' && presses.size === 0) selectBox(p.x0, p.y0, ev.clientX, ev.clientY, add || p.touch);
  point(ev.clientX, ev.clientY);
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', () => {
  hover.point = null;
  hover.ball = null;
});
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  rig.zoom(Math.exp(ev.deltaY * 0.0011));
}, { passive: false });

/** The keys held that move the camera. */
const held = new Set<string>();
const CAMERA_KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown']);

window.addEventListener('keydown', (ev) => {
  // No battle yet while the page loads: a key then is nothing (ROADMAP R384; critic run 100, R100-N7: "reading 'battle'").
  if (game === undefined) return;
  if (ev.target instanceof HTMLSelectElement || ev.target instanceof HTMLInputElement || ev.altKey) return;
  const key = ev.key.toLowerCase();
  if (ev.ctrlKey || ev.metaKey) {
    // As everywhere: all of them.
    if (key === 'a') {
      selectKind('all');
      ev.preventDefault();
    }
    return;
  }
  if (CAMERA_KEYS.has(key)) {
    held.add(key);
    ev.preventDefault();
  } else if (key === ' ') {
    paused = !paused;
    ev.preventDefault();
  } else if ((powder ? POWDER_KINDS : HUD_KINDS).some((k) => k.key === key)) selectKind((powder ? POWDER_KINDS : HUD_KINDS).find((k) => k.key === key)!.model);
  else if (key === 'h') hold();
  else if (key === 'u') giveBack();
  else if (key === 't') reserve();
  else if (ofGame && ((key === 'g' && !godOffered) || key === 'r' || key === 'n')) return;
  else if (key === 'g') god.on = !god.on;
  else if (key === 'escape') {
    if (drawn.length > 0) {
      // A line let go of: no order.
      drawn = [];
      for (const p of presses.values()) if (p.does === 'line') p.from = null;
    } else if (god.unit) god.unit = null;
    else select([]);
  } else if (key === 'c') rig.reset();
  else if (key === 'r') restart();
  else if (key === 'n') restart(freshSeed());
  else if (key === '+' || key === '=') speed = SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1)]!;
  else if (key === '-') speed = SPEEDS[Math.max(0, SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) - 1)]!;
});
window.addEventListener('keyup', (ev) => held.delete(ev.key.toLowerCase()));
window.addEventListener('blur', () => held.clear());

/** The camera by the keys held: W A S D or the arrows slide it, Q and E turn it. */
function steer(dt: number): void {
  if (held.size === 0) return;
  const on = (...keys: string[]): number => (keys.some((k) => held.has(k)) ? 1 : 0);
  const right = on('d', 'arrowright') - on('a', 'arrowleft');
  const ahead = on('w', 'arrowup') - on('s', 'arrowdown');
  const by = SLIDE * rig.view().distance * dt;
  if (right !== 0 || ahead !== 0) rig.drift(right * by, ahead * by);
  const turn = on('e') - on('q');
  if (turn !== 0) rig.orbit(turn * TURN * dt, 0);
}

const freshSeed = (): number => 1 + Math.floor(Math.random() * 99999);

// ---------------------------------------------------------------------------------------------------
// A frame
// ---------------------------------------------------------------------------------------------------

function advance(dt: number, forced = false): void {
  seconds += dt;
  const { battle, balls, view } = game;
  const running = (forced || (!paused && !awaited)) && !choosing();
  if (running) stepSim(dt * speed * HOURS_PER_SECOND);
  if (running) {
    // Between the AIs alone the rules end it (`LIMIT_HOURS`): said where the player has a hand in it.
    const now = standstill.watch(battle) && !aiAlone(battle, 0);
    if (now !== still) hintOpen = now;
    still = now;
  }
  if (game.ended >= 0) game.ended += dt;
  figures();

  steer(dt);
  rig.watch(action);
  if (!battle.over) rig.follow(auto && selected.size === 0 ? living(battle, 0).map((e) => ({ x: e.x, z: e.y })) : null);
  rig.update(dt);
  // The water the map's printed sea as much as the camera is still the map's, eased: a hand on the camera ends the way down (R456).
  boardAloft(rig.mapShare());
  ENV.print.value += (rig.mapShare() - ENV.print.value) * (1 - Math.exp(-6 * dt));
  const winner = battle.over?.winner;
  const zoom = canvas.clientHeight / 2 / Math.tan(MathUtils.degToRad(rig.camera.fov / 2));
  for (const ball of balls) {
    const side = ball.element.side;
    ball.update(dt, rig.camera, running, winner === side && !battle.pursuit, winner !== undefined && winner !== side, zoom);
  }
  view.update(seconds, dt, rig.camera);
  country();
  fx.update(dt, battle.hour);
  fly(dt);
  if (hover.ball && (hover.ball.gone || hover.ball.element.out)) hover.ball = null;
  markers.update(battle, view, balls, selected, hover, orders(), seconds, drawn);
  const looked = rig.view();
  falling.update(seconds, looked.target, looked.distance, zoom);
  if (lining && (!orders() || selected.size === 0)) lining = false;
  hud?.set(hudState());
  if (hud && (frames++ & 3) === 0) hud.minimap.draw(battle.elements, selected, battle.town && battle.defender !== null ? { ...battle.town, side: battle.taken ? (battle.defender === 0 ? 1 : 0) : battle.defender } : null, rig.view());
}

let frames = 0;

/** Tells the country where the balls are and where the camera looks: the grass lies flat about each ball and is set about what is looked at, what stands before a ball opens, the shadows are of what is in view. */
function country(): void {
  const camera = rig.camera;
  renderer.getDrawingBufferSize(size);
  ENV.view.value.copy(size);
  ENV.aspect.value = size.x / Math.max(1, size.y);
  const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
  let trod = 0;
  let near = 0;
  for (const ball of game.balls) {
    if (ball.gone) continue;
    const p = ball.root.position;
    const t = (treads[trod] ??= { x: 0, z: 0, r: 0 });
    t.x = p.x;
    t.z = p.z;
    t.r = ball.trodden;
    trod++;
    if (ball.element.out) continue;
    const depth = -b.copy(ball.centre(a)).applyMatrix4(camera.matrixWorldInverse).z;
    if (depth <= 0.5) continue;
    a.project(camera);
    if (Math.abs(a.x) > 1.2 || Math.abs(a.y) > 1.2) continue;
    const w = (windows[near] ??= { x: 0, y: 0, depth: 0, radius: 0 });
    w.x = a.x;
    w.y = a.y;
    w.depth = depth;
    // A window about the ball and a little of the ground it stands on, in half-heights of the view.
    w.radius = (ball.radius * 1.5) / (depth * tan);
    near++;
  }
  treads.length = trod;
  windows.length = near;
  game.view.tread(treads);
  // The nearest the eye have the windows there are.
  windows.sort((p, q) => p.depth - q.depth);
  for (let n = 0; n < WINDOWS; n++) {
    const w = windows[n];
    if (w) ENV.seen.value[n]!.set(w.x, w.y, w.depth, w.radius);
    else ENV.seen.value[n]!.set(1e6, 1e6, 1, 1e-3);
  }
  // The grass about what is looked at, a little toward the eye: the ground nearest it is what is seen largest.
  const v = rig.view();
  const pull = Math.min(5, 0.22 * v.distance * Math.cos(v.height));
  game.view.attend(v.target[0] + Math.sin(v.bearing) * pull, v.target[2] + Math.cos(v.bearing) * pull);
  shade(v);
  // The haze is the far land's: what is looked at stays clear from however far it is seen.
  const look = lookAt(game.weather, game.hourOfDay);
  haze.density = Math.min(look.haze, look.hazeAtField / Math.max(1, v.distance));
}

const treads: { x: number; z: number; r: number }[] = [];
const windows: { x: number; y: number; depth: number; radius: number }[] = [];

/** The shadows' picture: of the ground about what is looked at, its grain still on the ground while the camera only slides. */
function shade(v: { distance: number; target: readonly [number, number, number] }): void {
  const want = MathUtils.clamp(v.distance * SHADE_SHARE + SHADE, SHADE_MIN, SHADE_MAX);
  const half = SHADE_STEP ** Math.round(Math.log(want) / Math.log(SHADE_STEP));
  const cam = sun.shadow.camera;
  if (half !== shadeHalf) {
    shadeHalf = half;
    const up = half * Math.sin(SUN_HEIGHT);
    cam.left = -half;
    cam.right = half;
    cam.top = up + TALL * Math.cos(SUN_HEIGHT) + 1;
    cam.bottom = -up - 1;
    cam.far = SUN_FAR + half * Math.cos(SUN_HEIGHT) + 12;
    cam.updateProjectionMatrix();
  }
  const texel = (2 * half) / sun.shadow.mapSize.x;
  c.set(v.target[0], 0, v.target[2]);
  const across = c.dot(SUN_RIGHT);
  const along = c.dot(SUN_UP);
  c.addScaledVector(SUN_RIGHT, Math.round(across / texel) * texel - across).addScaledVector(SUN_UP, Math.round(along / texel) * texel - along);
  sun.target.position.copy(c);
  sun.position.copy(c).addScaledVector(SUN_FROM, SUN_FAR);
}

/** Sets how much is drawn. */
function setDetail(level: number): void {
  detail = MathUtils.clamp(level, 0, DETAIL.length - 1);
  detailAt = seconds;
  const d = DETAIL[detail]!;
  if (sun.shadow.mapSize.x !== d.shadow) {
    sun.shadow.mapSize.set(d.shadow, d.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
  }
  game.view.thin(d.grass);
  falling.set(lookAt(game.weather, game.hourOfDay).falls, detail / (DETAIL.length - 1));
  const pixels = Math.min(window.devicePixelRatio || 1, d.pixels);
  if (renderer.getPixelRatio() !== pixels) {
    renderer.setPixelRatio(pixels);
    resize();
  }
}

/** Judges the page's pace by the time its frames take, and draws less where they come slowly (a page not looked at is not judged: its frames are held back). */
function pace(frame: number): void {
  if (DETAIL_SET >= 0 || document.hidden || frame <= 0 || frame > 0.25 || seconds - detailAt < 1.2) return;
  paced.push(frame);
  if (paced.length < PACE_FRAMES) return;
  const median = paced.sort((p, q) => p - q)[PACE_FRAMES >> 1]!;
  paced.length = 0;
  if (median > SLOW && detail > 0) setDetail(detail - 1);
  else if (median < FAST && detail < DETAIL.length - 1 && raises > 0 && seconds - detailAt > 12) {
    raises--;
    setDetail(detail + 1);
  }
}

function hudState(): HudState {
  const { battle, tags } = game;
  const side = (s: 0 | 1): HudState['sides'][number] => ({
    tag: tags[s],
    org: battle.sides[s].org,
    balls: battle.elements.filter((e) => e.side === s).map((e) => ({ model: e.rule.model, left: !e.out && !e.fled })),
    supply: battle.defender === null ? null : battle.sides[s].supply,
  });
  const mine = battle.sides[0];
  let info = '';
  if (hover.ball) {
    const e = hover.ball.element;
    info = TEXT.ball(nationName(tags[e.side]), unitName(e.rule.id), Math.ceil(e.units), e.rule.size, gameText(TERRAIN[groundOf(battle, e)]!.nameKey));
  } else if (hover.point && selected.size > 0) {
    const code = kindAt(battle.land, hover.point.x, hover.point.z);
    const first = battle.elements[[...selected][0]!]!;
    if (code !== Terrain.solid) info = TEXT.ground(gameText(TERRAIN[code]!.nameKey), terrainDefense(first.rule, code));
  }
  let over: HudState['over'] = null;
  if (battle.over && !battle.pursuit && game.ended >= END_AFTER) {
    const { winner, reason, hour } = battle.over;
    const loser = nationName(tags[winner === 0 ? 1 : 0]);
    const time = TEXT.span(onClock(hour));
    const lines = [reason === 'town' ? TEXT.townLost(loser, townOf(tags[battle.defender ?? 0]), time) : reason === 'retreat' ? TEXT.retreat(loser, time) : TEXT.destroyed(loser, time)];
    // What it cost each side (the result a game that asked for the battle is told: `resultOf`).
    // A battle of the game's counts each side's men as its formations have them, the lines below too (R352: the field's
    // men were a share of them, and a division read three totals).
    const fought = resultOf(battle)!;
    fought.sides.forEach((r, side) => {
      const sum = (key: 'fielded' | 'out' | 'fled'): number => r.units.reduce((k, u) => k + u[key], 0);
      const fs = fought.formations.filter((f) => f.side === side);
      const menStart = battle.forces && fs.length > 0 ? fs.reduce((n, f) => n + f.men, 0) : r.menStart;
      const men = battle.forces && fs.length > 0 ? menStart - fs.reduce((n, f) => n + f.lost, 0) : r.men;
      lines.push(TEXT.sideResult(nationName(r.tag), men, menStart, sum('out'), sum('fled'), sum('fielded'), powder));
    });
    if (battle.pursued) lines.push(TEXT.pursued(battle.pursued.out, Math.round(battle.pursued.men), battle.pursued.fled, powder));
    // Of forces the game gave: what each of the player's formations lost (the enemy's are in the result all the same).
    for (const f of resultOf(battle)!.formations) if (f.side === 0 && lines.length < 9) lines.push(TEXT.formationResult(templateName(battle.forces![0].find((x) => x.id === f.id)!.template), f.lost, f.men));
    for (const w of resultOf(battle)!.wings) if (w.side === 0 && lines.length < 10) lines.push(TEXT.wingResult(gameText(`template.${battle.air[0].find((x) => x.id === w.id)!.template}`), w.lost, w.aircraft + w.lost, w.brokeOff));;
    if (leftToGame) {
      const days = Math.max(1, Math.round(leftToGame.hours / 24));
      // In men where the game counted them (R352), else in its elements' strengths.
      const before = (i: 0 | 1): number => Math.round(leftToGame!.sides[i]!.menBefore ?? leftToGame!.sides[i]!.before);
      const lost = (i: 0 | 1): number => before(i) - Math.round(leftToGame!.sides[i]!.menLeft ?? leftToGame!.sides[i]!.left);
      lines.push(TEXT.leftToGame(nationName(tags[0]), lost(0), before(0), nationName(tags[1]), lost(1), before(1), days, leftToGame.over));
    }
    over = {
      headline: auto && !game.commanded ? TEXT.autoOver(nationName(tags[winner])) : winner === 0 ? TEXT.victory : TEXT.defeat,
      won: (auto && !game.commanded) || winner === 0,
      lines,
      // The player's alone to choose (ADR-1270): the enemy's AI lets a beaten player go.
      pursue: winner === 0 && canPursue(battle) && !game.letGo,
    };
    const result = resultOf(battle)!;
    // Held until the player accepts it (ADR-1283): until then the battle may be fought again.
    if (ofGame && result.final) {
      over.back = true;
      lines.push(TEXT.resultHeld);
    }
  }
  return {
    title: game.title,
    clock: game.start + onClock(game.stopped ?? battle.hour) * 1000,
    weather: game.weather,
    night: game.night,
    paused,
    speed,
    auto,
    idle: !orders(),
    inHand: [...selected].filter((id) => game.battle.elements[id]!.own).length,
    pursuit: battle.pursuit,
    sides: [side(0), side(1)],
    selected: selected.size,
    doing: doing(),
    still,
    canConcede: !battle.over && battle.conceded === null,
    hint: battle.pursuit
      ? TEXT.hintPursuit
      : battle.over
        ? ofGame ? TEXT.hintOverGame : TEXT.hintOver
        : lining
          ? TEXT.hintLineTouch
        : drawn.length > 0
          ? TEXT.hintLine
          : god.on
            ? god.unit
              ? (byTouch ? TEXT.hintGodTouch : TEXT.hintGod)(unitName(god.unit), nationName(tags[god.side]))
              : TEXT.hintGodIdle
            : still
              ? byTouch ? TEXT.hintStillTouch : auto ? TEXT.hintStill : TEXT.hintStillOff
            : picking && byTouch
              ? TEXT.hintPickingTouch
            : auto && selected.size === 0
              ? byTouch ? TEXT.hintAutoTouch : TEXT.hintAuto
              : selected.size > 0
                ? byTouch ? TEXT.hintOrdersTouch : TEXT.hintOrders
                : byTouch ? TEXT.hintIdleTouch : TEXT.hintIdle,
    // A mode says what its drag does, the hint put away or not.
    hintOpen: hintOpen || (byTouch && (picking || lining || god.on)),
    byTouch,
    picking,
    lining,
    info,
    banner: seconds < game.bannerUntil ? game.banner : '',
    over,
    kind,
    map: game.map,
    reserve: mine.reserve.length > 0 ? { count: mine.reserve.reduce((n, g) => n + g.count, 0), seconds: Math.max(0, Math.ceil((mine.reserveAt - battle.hour) / HOURS_PER_SECOND)) } : null,
    god: { ...god },
    ...(powder ? { powder } : {}),
  };
}

/** The clock's whole seconds for so many of the rules' hours. */
const onClock = (hours: number): number => Math.floor(hours / HOURS_PER_SECOND + 1e-6);

function draw(): void {
  renderer.render(scene, rig.camera);
}

/** A phone, where the orders and controls fold into a drawer (`diorama.html`'s media rule). */
const PHONE = '(max-height: 460px), (max-width: 560px)';
let bottomInset = 0;

function resize(): void {
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  // What the page's bars cover of the view: the field is fitted between them.
  const top = hudRoot.querySelector('.top')?.getBoundingClientRect();
  const bar = hudRoot.querySelector('.bottom');
  const bottom = bar?.getBoundingClientRect();
  // A phone's open drawer lies over the field: the field stays fitted to the folded strip (ROADMAP R349).
  if (!bar?.classList.contains('drawer') || !matchMedia(PHONE).matches) bottomInset = bottom && bottom.height > 0 ? h - bottom.top + 8 : 0;
  rig.resize(w, h, top && top.height > 0 ? top.bottom + 8 : 0, bottomInset);
  // The haze is the far land's: the field itself stays clear from however far its whole is seen.
}

async function start(): Promise<void> {
  // A hero's own model is fetched only where the battle has it (ADR-1336), and the old arms' where the battle is of their time (ROADMAP R560).
  // The nations of its time first, for a battle of the page's own: the address may name one that 1938 has not.
  if (world && !handed) (await bringNations(world)).forEach(nameShort);
  const tag = (key: string, fallback: string): string => {
    const t = (params.get(key) ?? fallback).toUpperCase();
    return hasFlag(t) ? t : fallback;
  };
  const tags: [string, string] = [tag('west', 'FRA'), tag('east', world ? 'HAB' : 'GER')];
  const named = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isFinite(named) ? named : freshSeed();
  const fielded = (forcesParam ?? []).flatMap((side, s) => side.flatMap((f) => f.elements.map((e): [string, string] => [e.unit, tags[s]!])));
  powder = fielded.some(([unit]) => POWDER_UNITS.includes(unit));
  // God Mode may set down any of them.
  const set = powder && godOffered ? POWDER_UNITS.flatMap((unit) => tags.map((t): [string, string] => [unit, t])) : [];
  const looks = new Set([...fielded, ...set].filter(([unit]) => POWDER_UNITS.includes(unit) || unit in HERO_LOOK).map(([unit, t]) => lookFor(unit, t, yearOf(startOf(seed)))));
  // In one of the page's own another nation may be picked in the bar and another year drawn by a new battle: all there are.
  if (powder && !handed) for (const look of POWDER_MODELS) looks.add(look);
  models = await loadModels([...looks]);
  if (ofGame) sound.prepare();
  newGame(seed, tags);
  const withHud = params.get('hud') !== '0';
  if (withHud) {
    hud = new Hud(hudRoot, {
      select: (what) => selectKind(what),
      hold,
      release: giveBack,
      pause: () => (paused = !paused),
      speed: (x) => (speed = x),
      sound: (on) => {
        sound.setOn(on);
        try {
          localStorage.setItem(KEY_ON, on ? '1' : '0');
        } catch {
          /* storage unavailable: the switch just does not persist */
        }
      },
      auto: (on) => {
        auto = on;
        game.battle.sides[0].ai = on;
        // Ticked: the AI has every ball again, those ordered while it was off too.
        if (on) handBack(game.battle, game.battle.elements.filter((e) => e.side === 0).map((e) => e.id));
        if (on) select([]);
        // The address says who commands, for a page loaded again.
        const q = new URLSearchParams(location.search);
        q.set('auto', on ? '1' : '0');
        history.replaceState(null, '', `${location.pathname}?${q.toString()}${location.hash}`);
      },
      rematch: () => {
        if (ofGame) attempt++;
        restart();
      },
      fresh: () => restart(freshSeed()),
      back: () => {
        const result = resultOf(game.battle);
        if (!ofGame || !result?.final || resultSent) return;
        resultSent = true;
        tellGame({ kind: 'result', winner: result.winner, formations: result.formations, wings: result.wings });
        tellGame({ kind: 'close' });
      },
      nations: (west, east) => restart(game.seed, [west, east]),
      hint: (open) => (hintOpen = open),
      picking: (on) => {
        picking = on;
        lining = false;
      },
      lining: (on) => {
        lining = on;
        picking = false;
      },
      reserve,
      kind: (k) => {
        if (KINDS.includes(k as Kind)) kind = k as Kind;
        restart();
      },
      map: (m) => {
        if (isMap(m)) mapParam = m;
        // A kind named on the bar is that kind as it is: the place's climate goes with the place (the address's own stays).
        climateParam = CLIMATES.find((c) => c === params.get('climate')) ?? null;
        restart();
      },
      weather: (w) => {
        if (WEATHERS.includes(w as Weather)) weatherParam = w as Weather;
        restart();
      },
      pursue: () => void runDown(),
      letGo,
      endPursuit: callOff,
      concede: () => void giveUp(),
      god: (on) => {
        god.on = on;
        if (!on) god.unit = null;
      },
      godSide: (side) => (god.side = side),
      godUnit: (unit) => (god.unit = unit),
      jump: (x, z) => rig.look(x, z),
      ended: () => stampLands(() => say('stamp')),
    }, ofGame, sound.isOn, godOffered, powder, world && !handed ? SETUP_NATIONS_OF[world] : undefined);
  }
  hud?.minimap.set(game.battle.land);
  setDetail(detail);
  if (withHud) layBoard(hudRoot);
  resize();
  window.addEventListener('resize', resize);
  // The sides' cards grow as their pips are drawn, after the first fitting: the field is fitted again under them (R405).
  const cards = hudRoot.querySelector('.top');
  if (cards && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      resize();
      if (params.get('still') === '1') rig.settle();
    }).observe(cards);
  }
  if (params.get('still') === '1') {
    rig.floats = false;
    rig.settle();
  }

  advance(0);
  const seen = (): void => {
    game.view.update(seconds, 0, rig.camera);
    country();
    draw();
  };
  await warmScene(renderer, scene, rig.camera, () => {
    seen();
    rig.atHome(seen);
  });
  let last = performance.now();
  const frame = (now: number): void => {
    const took = Math.max(0, (now - last) / 1000);
    const dt = Math.min(0.05, took);
    last = now;
    pace(took);
    advance(dt);
    draw();
    requestAnimationFrame(frame);
  };
  advance(0);
  draw();
  requestAnimationFrame(frame);
  veil?.remove();

  if (ofGame) tellGame({ kind: 'ready', ballPx: rig.homeBallPx(BALL_UNITS) });
  window.__diorama = {
    ready: true,
    state: () => {
      const { battle } = game;
      return {
        sound: { on: sound.isOn, context: sound.state, made: { ...sound.made } },
        ground: handed?.ground ?? null,
        seed: game.seed, dice: battle.seed, map: game.map, kind: game.kind, weather: game.weather, night: game.night, start: game.start, clock: TEXT.clock(game.start + onClock(game.stopped ?? battle.hour) * 1000),
        pursuit: battle.pursuit, pursued: battle.pursued, drawn, falling: falling.count, town: battle.town, taken: battle.taken, supply: battle.sides.map((side) => side.supply), tags: game.tags, title: game.title, hour: battle.hour, paused, speed, auto, over: battle.over, outs: game.outs,
        org: battle.sides.map((s) => s.org), men: battle.sides.map((s) => Math.round(s.men)), selected: [...selected],
        balls: battle.elements.map((e) => ({
          id: e.id, side: e.side, unit: e.rule.id, look: lookOf(models, lookFor(e.rule.id, game.tags[e.side], yearOf(game.start)), e.rule.model).name, clip: game.balls[e.id]!.clip, ...(e.health !== undefined ? { health: e.health, healthShown: e.health > 0 ? game.balls[e.id]!.heroShown : -1 } : {}), x: e.x, y: e.y, height: game.balls[e.id]!.root.position.y, goal: e.goal, moving: isMoving(e), ground: TERRAIN[groundOf(battle, e)]!.id,
          units: e.units, org: e.org, out: e.out, fled: e.fled, target: e.target, focus: e.focus, march: e.march, heading: e.heading, own: e.own,
        })),
        camera: rig.view(),
        tookOver: rig.tookOverAt(BALL_UNITS),
        tufts: game.view.tufts,
        detail,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      };
    },
    step: (s) => {
      for (let t = 0; t < s - 1e-9; t += 1 / 30) advance(Math.min(1 / 30, s - t), true);
      draw();
    },
    pause: (on) => (paused = on ?? !paused),
    speed: (x) => {
      if ((SPEEDS as readonly number[]).includes(x)) speed = x;
    },
    camera: (v) => {
      if (v === 'home') rig.settle();
      else rig.set(v);
      advance(0);
      draw();
    },
    select: (what) => (Array.isArray(what) ? select(what) : selectKind(what)),
    march,
    line: marchLine,
    preview: (x0, z0, x1, z1) => {
      drawn = orders() ? lineSlots(game.battle, [...selected], x0, z0, x1, z1) : [];
      advance(0);
      draw();
      return drawn.length;
    },
    pursue: runDown,
    letGo,
    endPursuit: callOff,
    concede: giveUp,
    release: giveBack,
    result: () => resultOf(game.battle),
    attack,
    add: setDown,
    reserve,
    restart: (s, west, east) => restart(s ?? game.seed, [west ?? game.tags[0], east ?? game.tags[1]]),
    three: { renderer, scene, sun, sky: skyLight },
    screenOf: (what) => {
      const at = 'at' in what ? new Vector3(what.at[0], game.view.surface(what.at[0], what.at[1]), what.at[1]) : game.balls[what.ball]!.centre(new Vector3());
      at.project(rig.camera);
      const r = canvas.getBoundingClientRect();
      return [r.left + ((at.x + 1) / 2) * r.width, r.top + ((1 - at.y) / 2) * r.height];
    },
    groundAt: (clientX, clientY) => {
      const at = groundUnder(rayAt(clientX, clientY));
      return at ? { x: at.x, y: at.y, z: at.z, kind: TERRAIN[kindAt(game.battle.land, at.x, at.z)]!.id } : null;
    },
  };
}

start().catch((err: unknown) => {
  console.error(err);
  if (veil) veil.textContent = TEXT.failed;
  if (ofGame) tellGame({ kind: 'failed' });
});
