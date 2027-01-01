/**
 * The battle diorama's sea (ADR-1293): a sea battle of the game's (`#sea=`, ADR-1292), or one of the page's own
 * (`?sea=1`, with `seed`, `west`, `east`), fought ship by ship. The page's frame, camera, effects, flags and sound
 * are the land's; the battle (`seaBattle.ts`), its picture (`seaView.ts`) and its bars are its own.
 *
 *     /diorama.html?sea=1&seed=7&west=ENG&east=GER     a battle of the page's own
 *     /diorama.html?sea=1&world=1805&east=FRA           one under sail, of 1805's time or 1848's (ROADMAP R560)
 *     /diorama.html#sea=<a GameSeaBattle as JSON>       a battle of the game's
 *
 * A battle of the game's, in the game's own page: it waits until that page shows it, and its result goes back
 * once, when the player takes it.
 */
import { handoverOf } from '../../shared/battleHandover';
import { SETUP_NATIONS_OF } from '../../shared/battleSetup';
import { Color, DirectionalLight, FogExp2, HemisphereLight, MathUtils, type Object3D, type Ray, Scene, Vector3, WebGLRenderer } from 'three';
import { FLAG_H as GAME_FLAG_H, FLAG_W as GAME_FLAG_W } from '../../shared/flagPixels';
import { bringFlag, bringIdentity, bringNations, bringPixels, flagCanvas, hasFlag, loadModels, lookOf, type Models } from './assets';
import { warmScene } from './warm';
import { boardAloft, layBoard } from './board';
import { CameraRig } from './cameraRig';
import { Effects } from './fx';
import { stream } from './land';
import { ENV, printedOpen } from './nature';
import { isNight } from './rules';
import { thinkSea } from './seaAi';
import { addShip, afloat, concede, newSeaBattle, orderAttack, orderMove, seaResultOf, type SeaBattle, type SeaEvent, type SeaSide, shareLeft, shipOf, stepSea } from './seaBattle';
import { sampleSea, seaBattleOfAddress, seaPlanOf } from './seaHandover';
import { SAIL_IDS, SEA_D, SEA_W, SHIP_CLASSES, SHIP_MODEL, shipRule, type ShipClass, WIND_TOWARD } from './seaRules';
import { SEA_TEXT } from './seaStrings';
import { SeaView } from './seaView';
import { stampLands } from './stamp';
import { DioramaSound, hearAt, HERE, type Heard, KEY_ON, type SoundKind } from './sound';
import { nameNation, nameShort, nationName, unitName } from './strings';
import { TAP_SLOP, TwoFingers } from './touch';
import { lookAt } from './weather';

export interface SeaDebug {
  ready: boolean;
  state(): Record<string, unknown>;
  /** Runs `seconds` of the page at once, the clock running whether paused or not. */
  step(seconds: number): void;
  pause(on?: boolean): boolean;
  speed(x: number): void;
  auto(on: boolean): void;
  select(what: 'all' | 'none' | ShipClass | number[]): number;
  /** The picked ships to a place (x east, z south); at one of the enemy's ships. */
  sail(x: number, z: number): number;
  attack(id: number): number;
  concede(): void;
  /** The camera set where a picture wants it (as the land page's hook). */
  camera(view: { bearing?: number; height?: number; distance?: number; target?: [number, number, number] }): void;
  result(): unknown;
  /** Where a ship is on the page, in CSS pixels. */
  screenOf(ship: number): [number, number];
}
declare global {
  interface Window {
    __sea?: SeaDebug;
  }
}

const params = new URLSearchParams(location.search);
const given = seaBattleOfAddress(location.hash) ?? seaBattleOfAddress(location.search);
const ofGame = given !== null && window.parent !== window;
/** The time of the battle where it is not 1938's: the game's own, or for a battle of the page's own the one the address names (`?world=`, ROADMAP R560). */
const world: '1805' | '1848' | undefined = given ? given.world : (['1805', '1848'] as const).find((w) => w === params.get('world'));
const tagOr = (key: string, fallback: string): string => {
  const t = (params.get(key) ?? fallback).toUpperCase();
  return (world ? SETUP_NATIONS_OF[world].includes(t) : hasFlag(t)) ? t : fallback;
};
const seedParam = Number(params.get('seed'));
let ownSeed = Number.isFinite(seedParam) && params.has('seed') ? Math.abs(Math.trunc(seedParam)) : 7;
/** The heroes the address asks into a battle of the page's own, west and east (`?sea=1&heroes=hero_hood:hero_bismarck`; either may be empty). */
const heroesParam = ((params.get('heroes') ?? '').split(':').concat(['', '']).slice(0, 2)) as [string, string];
let handed = seaPlanOf(given ?? sampleSea(ownSeed, [tagOr('west', 'ENG'), tagOr('east', world ? 'FRA' : 'GER')], heroesParam, world));
for (const n of handed.nations) {
  // (Of 1805 and 1848: its own flag over that of 1938, and its short name.)
  if (n.flag) bringFlag(n.tag, n.flag, world !== undefined);
  if (n.flies) bringIdentity(n.tag, n.flies);
  if (n.pixels) bringPixels(n.tag, n.pixels, GAME_FLAG_W, GAME_FLAG_H);
  if (n.name) nameNation(n.tag, n.name, world !== undefined);
}

const tellGame = (message: Record<string, unknown>): void => window.parent.postMessage({ source: 'warism-diorama', ...message }, location.origin);
const canvas = document.getElementById('scene') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud') as HTMLElement;
const boxEl = document.getElementById('box') as HTMLElement;
const veil = document.getElementById('veil');

const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
const scene = new Scene();
const hourOfDay = handed.hour;
const night = isNight(hourOfDay);
const look = lookAt('clear', hourOfDay);
scene.background = new Color(look.horizon);
const haze = new FogExp2(new Color(look.horizon), look.haze * 0.55);
scene.fog = haze;
/** The horizon's own colour, and the map's open sea: the haze is the one as much as the water is the map's (R456). */
const HORIZON = new Color(look.horizon);
const PRINTED = new Color(printedOpen());
/**
 * The haze is the far sea's (R453): what is looked at stays as clear from however far it is seen. Its thickness is
 * the clear day's out to the distance a desk's opening stands at, and thinner beyond, by as much as the camera is
 * farther; a phone's opening, upright, stands some half as far again.
 */
const HAZE_CLEAR_TO = 80;
const hazeFor = (distance: number): number => look.haze * 0.55 * Math.min(1, HAZE_CLEAR_TO / Math.max(1, distance));
// The land's light: a warm sun low at the viewer's left, and the sky's own.
const SUN_BEARING = MathUtils.degToRad(238);
const SUN_HEIGHT = MathUtils.degToRad(34);
const SUN_FROM = new Vector3(Math.sin(SUN_BEARING) * Math.cos(SUN_HEIGHT), Math.sin(SUN_HEIGHT), -Math.cos(SUN_BEARING) * Math.cos(SUN_HEIGHT));
const skyLight = new HemisphereLight(0xdcebff, 0x7fb0d8, 1.45 * look.sky);
const sun = new DirectionalLight(look.sunColour, 1.7 * look.sun);
sun.position.copy(SUN_FROM).multiplyScalar(40);
scene.add(skyLight, sun, sun.target);
ENV.sun.value.copy(SUN_FROM);

const rig = new CameraRig();
rig.frame(SEA_W / 2, SEA_D / 2, -4, 2, 46);
let awaited = ofGame;
/** The width of a ball whose hull is a middling ship's, in the field's units: what the map's is matched to (R395). */
const SHIP_UNITS = 1.5;
const fx = new Effects();
// Powder's smoke goes with the wind the ships sail by.
fx.setWind(0.4 * Math.cos(WIND_TOWARD), 0.4 * Math.sin(WIND_TOWARD));
scene.add(fx.group);
const storeOrNull = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};
const sound = new DioramaSound(() => new AudioContext(), storeOrNull());
if (ofGame) {
  rig.fromAbove();
  // Under the clouds its water is the map's printed sea (R456), and there is no frame yet (R459).
  ENV.print.value = 1;
  boardAloft(1);
  window.addEventListener('message', (e: MessageEvent) => {
    if (e.source !== window.parent || e.origin !== location.origin) return;
    const d = e.data as { source?: unknown; kind?: unknown } | null;
    if (d?.source !== 'warism-game') return;
    if (d.kind === 'rise') {
      document.body.classList.add('leaving');
      rig.rise();
    }
    if (d.kind !== 'show' || !awaited) return;
    awaited = false;
    // The press that opened the battle was the game's page's: the browser may let this one sound for it.
    sound.unlock();
    rig.descend(handoverOf((e.data as { map?: unknown }).map), SHIP_UNITS);
    // Its picture from there drawn, the clouds over it may part (ROADMAP R396).
    requestAnimationFrame(() => requestAnimationFrame(() => tellGame({ kind: 'shown' })));
  });
}
for (const press of ['pointerdown', 'keydown'] as const) window.addEventListener(press, () => sound.unlock(), { capture: true });
document.addEventListener('visibilitychange', () => sound.setHidden(document.hidden));

// ---------------------------------------------------------------------------------------------------
// The battle
// ---------------------------------------------------------------------------------------------------

/** Minutes of the battle a second of the page at ×1. */
const MINUTES_PER_SECOND = 1;
const SPEEDS = [1, 2, 4, 8] as const;
/** Seconds from the battle's end to its card. */
const END_AFTER = 2.2;
let models: Models;
let battle: SeaBattle;
let view: SeaView | null = null;
let seconds = 0;
let owed = 0;
let paused = false;
let speed = 1;
let auto = true;
let attempt = 0;
let resultSent = false;
let endedFor = -1;
let endShown = false;
const selected = new Set<number>();
/** A finger's mode (ADR-1319): its drag draws a box to pick by, its tap adds a ship or takes it out. */
let picking = false;
/** God Mode's hand is offered: in a battle of the page's own, and in the game's when its God Mode is on (`?godmode=1`, ROADMAP R431). */
const godOffered = !ofGame || params.get('godmode') === '1';
/** The kinds of ship God Mode sets down: one of each class that fights by itself (a carrier has its wings from its fleet, a transport nothing). */
const GOD_SHIPS: readonly string[] = world ? SAIL_IDS.filter((id) => shipRule(id).hard > 0 && (world === '1848' || !shipRule(id).sail!.steam)) : ['battleship', 'cruiser_heavy', 'cruiser_light', 'destroyer', 'submarine'];
/** God Mode: on, the side it sets down for, the kind of ship in its hand. */
const god: { on: boolean; side: SeaSide; unit: string | null } = { on: false, side: 0, unit: null };
let hover = 0;
/** The enemy's ships the picked are ordered at: ringed red. */
const aimed = new Set<number>();
/** What is to happen at a minute of the battle: a shell's fall. */
let later: { at: number; run: () => void }[] = [];
/** Aircraft on a leg of their way, by the battle's minutes; the last leg of each takes it off the page. */
let planes: { node: Object3D; from: Vector3; to: Vector3; start: number; end: number; last: boolean }[] = [];
const chance = stream(0x5ea51de);
const v0 = new Vector3();
const v1 = new Vector3();
const v2 = new Vector3();

const clock = (): number => battle.minute + owed;
function hear(at: Vector3): Heard {
  const far = rig.camera.position.distanceTo(at);
  v2.copy(at).project(rig.camera);
  // The sea's field is some three times the land's across: as near, a third as far.
  return hearAt(v2.x, far / 3);
}
const say = (kind: SoundKind, at?: Vector3, vary = 0): void => void sound.play(kind, at ? hear(at) : HERE, seconds, vary);

function newGame(): void {
  view?.dispose();
  fx.clear();
  for (const p of planes) p.node.removeFromParent();
  planes = [];
  later = [];
  selected.clear();
  picking = false;
  aimed.clear();
  hover = 0;
  owed = 0;
  endedFor = -1;
  endShown = false;
  battle = newSeaBattle(handed.plan, handed.seed + attempt * 7919);
  battle.ai = [auto, true];
  view = new SeaView(models, battle);
  view.dress(look, night ? 0.3 : look.sun);
  scene.add(view.group);
  // The camera's home: the two lines as they open, not the whole of the sea they may come to sail; every ship in view
  // whatever the view's shape (ROADMAP R389; critic run 100, R100-N9: upright, ships from -88 to 448 in 393 px).
  let across = 0;
  let deep = 0;
  for (const s of battle.ships) {
    across = Math.max(across, Math.abs(s.x));
    deep = Math.max(deep, Math.abs(s.y));
  }
  rig.frameOn(SEA_W / 2, SEA_D / 2, 0, 1, Math.max(across * 2.4, deep * 2.7) + 10, battle.ships.map((s) => ({ x: s.x, z: s.y })));
  sound.setBed('clear', night);
  buildHud();
}

/** How high over the water a ship under sail has her guns, and a hull's own wood in splinters. */
const GUN_DECK = 0.26;
const WOOD = [0xc79a63, 0x8a5a30] as const;
/**
 * A broadside as it is seen and heard (ROADMAP R560): her guns one after another along her side, the smoke that rolls out before
 * them, and round shot that throws up splinters where it strikes and water where it does not.
 */
function broadsideOf(from: number, to: number, side: 1 | -1, hit: boolean, now: number): void {
  const seen = view!;
  const s = shipOf(battle, from)!;
  const t = shipOf(battle, to)!;
  const along = new Vector3(Math.cos(s.heading), 0, Math.sin(s.heading));
  const out = new Vector3(-along.z * side, 0, along.x * side);
  const a = seen.at(from, GUN_DECK).addScaledVector(out, 0.1 * s.rule.length);
  fx.broadside(a, along, out, s.rule.length, from);
  for (let k = 0; k < 3; k++) {
    const p = (1 - k) * 0.24;
    const at = seen.at(to, GUN_DECK).add(v0.set(Math.cos(t.heading), 0, Math.sin(t.heading)).multiplyScalar(p * t.rule.length));
    // Short of him, over him or by him.
    if (!hit) at.addScaledVector(out, (k === 1 ? -1 : 1) * (0.9 + 0.6 * chance())).setY(at.y - 0.2);
    const start = now + 0.09 * k;
    fx.shell(a.clone().addScaledVector(along, p * s.rule.length), at, start, start + 0.8, true);
    later.push({ at: start, run: () => say('cannon', a, (from + k) % 5) });
    later.push({ at: start + 0.8, run: () => (hit ? fx.thud(at, WOOD) : fx.puff(at, 0.42, 0xf2fbff, 0.8, new Vector3(0, 1.3, 0), 0.85)) });
  }
}

/** What a step's events are on the page: fire, smoke, words and sound. */
function tell(events: readonly SeaEvent[]): void {
  const seen = view!;
  const now = clock();
  for (const ev of events) {
    if (ev.kind === 'salvo' && ev.side) broadsideOf(ev.from, ev.to, ev.side, ev.hit, now);
    else if (ev.kind === 'salvo' || ev.kind === 'depth') {
      seen.aim(ev.from, ev.to);
      const a = seen.at(ev.from, seen.highOf(ev.from) * 0.45);
      const b = seen.at(ev.to, 0.15);
      const heavy = ev.kind === 'salvo' && ev.heavy;
      if (!ev.hit) b.add(v0.set((chance() - 0.5) * 2.4, 0, (chance() - 0.5) * 2.4));
      if (ev.kind === 'salvo') {
        seen.fired(ev.from);
        fx.flash(a, v0.copy(b).sub(a).setY(0).normalize(), heavy ? 0.6 : 0.36);
        fx.shell(a, b, now, now + 0.7);
        say(heavy ? 'gun' : 'heavy', a, ev.from % 7);
      }
      const size = heavy ? 1.1 : ev.kind === 'depth' ? 0.8 : 0.65;
      later.push({
        at: now + 0.7,
        run: () => {
          if (ev.hit) {
            seen.struck(ev.to);
            fx.burst(b, size);
            say('burst', b, ev.to % 5);
          } else fx.puff(b, size, 0xf2fbff, 0.9, new Vector3(0, 1.1, 0), 0.85);
        },
      });
    } else if (ev.kind === 'torpedoEnd') {
      if (!ev.hit) continue;
      const at = seen.at(ev.to, 0.1);
      fx.burst(at, 1.3);
      fx.puff(at, 1.5, 0xf2fbff, 1.3, new Vector3(0, 1.6, 0), 0.9);
      say('burst', at, 3);
    } else if (ev.kind === 'strike') {
      const from = seen.at(ev.from, 1.2);
      const to = seen.at(ev.to, 1.6);
      const beyond = to.clone().add(v0.copy(to).sub(from).setY(0).normalize().multiplyScalar(26)).setY(5);
      for (let k = 0; k < 3; k++) {
        const node = models.plane.scene.clone(true);
        node.scale.setScalar(0.9);
        node.visible = false;
        scene.add(node);
        const off = new Vector3((k - 1) * 0.9, 0.25 * Math.abs(k - 1), (k - 1) * (k - 1) * 0.7);
        planes.push({ node, from: from.clone().add(off), to: to.clone().add(off), start: now, end: now + ev.minutes, last: false });
        planes.push({ node, from: to.clone().add(off), to: beyond.clone().add(off), start: now + ev.minutes, end: now + ev.minutes + 3, last: true });
      }
      say('air', from);
    } else if (ev.kind === 'bombs') {
      const at = seen.at(ev.to, 0.2);
      fx.burst(at, 1.2);
      fx.burst(at.clone().add(v0.set(0.6, 0, 0.3)), 0.8);
      say('burst', at, 1);
    } else if (ev.kind === 'sunk') {
      const at = seen.at(ev.ship, 0.6);
      fx.puff(at, 1.4, 0x3a3a40, 2.2, new Vector3(0, 0.7, 0), 0.8);
      fx.text(at.clone().setY(seen.highOf(ev.ship) + 0.9), SEA_TEXT.sunk, '#ffd23e', 0.6, 1.6);
      say('out', at, ev.ship % 5);
      selected.delete(ev.ship);
      aimed.delete(ev.ship);
    } else if (ev.kind === 'left') {
      selected.delete(ev.ship);
      aimed.delete(ev.ship);
    } else if (ev.kind === 'breaks') {
      const fleet = battle.fleets[ev.fleet]!;
      const first = battle.ships.find((s) => s.fleet === ev.fleet && afloat(s));
      if (first) {
        const at = seen.at(first.id, seen.highOf(first.id) + 1.1);
        fx.text(at, SEA_TEXT.breaks, fleet.side === 0 ? '#9fc8ff' : '#ffb0a8', 0.6, 2);
        say('broke', at);
      }
      for (const s of battle.ships) if (s.fleet === ev.fleet) selected.delete(s.id);
    } else if (ev.kind === 'over') {
      say(ev.winner === 0 ? 'won' : 'lost');
      endedFor = 0;
    }
  }
}

function stepSim(minutes: number): void {
  owed += minutes;
  while (owed >= 1 && !battle.over) {
    owed -= 1;
    if (auto) thinkSea(battle, 0);
    thinkSea(battle, 1);
    stepSea(battle, 1);
    tell(battle.events);
  }
  if (battle.over) owed = Math.min(owed, 0.99);
}

/** Smoke over a ship that has taken half of what it can. */
function smoke(dt: number): void {
  for (const s of battle.ships) {
    if (!afloat(s) || s.hp > 0.5 * s.rule.hp) continue;
    if (chance() > dt * (s.hp > 0.25 * s.rule.hp ? 1.6 : 3.2)) continue;
    fx.puff(view!.at(s.id, view!.highOf(s.id) * 0.6, v0), 0.5, 0x33343a, 1.6, v1.set(0.25, 0.9, 0.1).clone(), 0.7);
  }
}

const held = new Set<string>();
function steer(dt: number): void {
  const k = 26 * dt * (rig.view().distance / 40);
  const right = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0);
  const ahead = (held.has('w') || held.has('arrowup') ? 1 : 0) - (held.has('s') || held.has('arrowdown') ? 1 : 0);
  if (right !== 0 || ahead !== 0) rig.drift(right * k, ahead * k);
  const turn = (held.has('e') ? 1 : 0) - (held.has('q') ? 1 : 0);
  if (turn !== 0) rig.orbit(turn * 260 * dt, 0);
}

function advance(dt: number, forced = false): void {
  seconds += dt;
  haze.density = hazeFor(rig.view().distance);
  const running = forced || (!paused && !awaited);
  if (running && !battle.over) stepSim(dt * speed * MINUTES_PER_SECOND);
  if (endedFor >= 0) endedFor += dt;
  const now = clock();
  const due = later.filter((l) => l.at <= now);
  later = later.filter((l) => l.at > now);
  for (const l of due) l.run();
  planes = planes.filter((p) => {
    const t = (now - p.start) / (p.end - p.start);
    if (t >= 1) {
      if (p.last) p.node.removeFromParent();
      return false;
    }
    if (t < 0) return true;
    p.node.visible = true;
    p.node.position.lerpVectors(p.from, p.to, t);
    if (!p.last) p.node.position.y += 2.2 * Math.sin(Math.PI * t);
    // The model's nose is to −z of the page.
    p.node.rotation.y = Math.atan2(-(p.to.x - p.from.x), -(p.to.z - p.from.z));
    return true;
  });
  if (running) smoke(dt);
  steer(dt);
  // The camera leans to where the ships are.
  let n = 0;
  v0.set(0, 0, 0);
  for (const s of battle.ships) {
    if (!afloat(s)) continue;
    v0.x += s.x;
    v0.z += s.y;
    n++;
  }
  if (n > 0) rig.watch(v0.multiplyScalar(1 / n));
  rig.update(dt);
  // The water the map's printed sea as much as the camera is still the map's, eased: a hand on the camera ends the way down (R456).
  boardAloft(rig.mapShare());
  ENV.print.value += (rig.mapShare() - ENV.print.value) * (1 - Math.exp(-6 * dt));
  haze.color.copy(HORIZON).lerp(PRINTED, ENV.print.value);
  (scene.background as Color).copy(haze.color);
  view!.update(battle, dt, seconds, rig.camera, selected, hover, aimed);
  fx.update(dt, now);
  setHud();
}

// ---------------------------------------------------------------------------------------------------
// The page's bars
// ---------------------------------------------------------------------------------------------------

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

interface Bars {
  sides: { bar: HTMLElement; pips: HTMLElement[]; note: HTMLElement }[];
  clock: HTMLElement;
  hint: HTMLElement;
  help: HTMLButtonElement;
  picked: HTMLElement;
  classes: Map<ShipClass, HTMLButtonElement>;
  pause: HTMLButtonElement;
  speeds: HTMLButtonElement[];
  auto: HTMLInputElement;
  breakOff: HTMLButtonElement;
  hand: HTMLElement;
  select: HTMLButtonElement;
  quick: HTMLButtonElement[];
  end: HTMLElement;
  god: { button: HTMLButtonElement; panel: HTMLElement; sides: HTMLButtonElement[]; units: HTMLButtonElement[] } | null;
}
let bars: Bars;
/** The player's ships that take orders: afloat, their fleet not broken off. */
const mine = (): number[] => battle.ships.filter((s) => s.side === 0 && afloat(s) && !battle.fleets[s.fleet]!.leaving).map((s) => s.id);
const orders = (): boolean => !battle.over && !awaited;

function pick(ids: readonly number[], add = false): number {
  if (!add) selected.clear();
  for (const id of ids) selected.add(id);
  aimed.clear();
  return selected.size;
}

function setAuto(on: boolean): void {
  auto = on;
  // Back to the AI, each ship is its again.
  if (on) for (const s of battle.ships) if (s.side === 0) s.byHand = false;
}

function buildHud(): void {
  hudRoot.textContent = '';
  const title = handed.place ? SEA_TEXT.battleOff(handed.place, handed.waters) : handed.waters ? SEA_TEXT.battleIn(handed.waters) : SEA_TEXT.battleAtSea;
  document.title = `${title} · ${SEA_TEXT.page}`;
  const top = el('div', 'top');
  const sides: Bars['sides'] = [];
  const side = (s: SeaSide): HTMLElement => {
    const box = el('div', `side ${s === 0 ? 'west' : 'east'}`);
    box.dataset['testid'] = `sea-side-${s}`;
    const flag = el('canvas', 'flag');
    flag.width = 144;
    flag.height = 96;
    flag.getContext('2d')!.drawImage(flagCanvas(battle.tags[s]), 0, 0, flag.width, flag.height);
    const who = el('div', 'who');
    who.append(el('div', 'name', nationName(battle.tags[s])));
    const bar = el('div', 'bar');
    const fill = el('i');
    bar.append(fill);
    const pips = el('div', 'pips');
    const list: HTMLElement[] = [];
    for (const ship of battle.ships) {
      if (ship.side !== s) continue;
      const cls = ship.rule.cls;
      const pip = el('span', `pip${cls === 'bb' || cls === 'cv' ? ' armour' : cls === 'ca' || cls === 'cl' ? ' grenadier' : ''}`);
      pip.title = unitName(ship.rule.id);
      pip.dataset['ship'] = String(ship.id);
      pips.append(pip);
      list.push(pip);
    }
    const note = el('div', 'supply');
    who.append(bar, pips, note);
    box.append(flag, who);
    sides.push({ bar: fill, pips: list, note });
    return box;
  };
  const middle = el('div', 'middle');
  middle.append(el('div', 'title', title));
  const clockEl = el('div', 'clock');
  middle.append(clockEl);
  top.append(side(0), middle, side(1));
  const bottom = el('div', 'bottom');
  const hint = el('div', 'hint');
  const ordersEl = el('div', 'panel orders');
  const all = el('button', '', SEA_TEXT.all);
  all.dataset['testid'] = 'sea-all';
  all.addEventListener('click', () => void (orders() && pick(mine())));
  ordersEl.append(all);
  const classes = new Map<ShipClass, HTMLButtonElement>();
  for (const cls of SHIP_CLASSES) {
    if (!battle.ships.some((s) => s.side === 0 && s.rule.cls === cls)) continue;
    const b = el('button');
    b.addEventListener('click', (ev) => void (orders() && pick(mine().filter((id) => shipOf(battle, id)!.rule.cls === cls), ev.shiftKey)));
    classes.set(cls, b);
    ordersEl.append(b);
  }
  const stop = el('button', '', SEA_TEXT.stop);
  const halt = (): void => {
    if (!orders()) return;
    for (const id of selected) {
      const s = shipOf(battle, id)!;
      s.goal = null;
      s.target = 0;
      s.byHand = true;
    }
    aimed.clear();
  };
  stop.addEventListener('click', halt);
  const breakOff = el('button', '', SEA_TEXT.breakOff);
  breakOff.dataset['testid'] = 'sea-break-off';
  const sure = el('span', 'sure hidden');
  const yes = el('button', '', SEA_TEXT.yes);
  yes.dataset['testid'] = 'sea-break-off-yes';
  const no = el('button', '', SEA_TEXT.no);
  sure.append(SEA_TEXT.breakOffSure, yes, no);
  breakOff.addEventListener('click', () => sure.classList.toggle('hidden'));
  no.addEventListener('click', () => sure.classList.add('hidden'));
  yes.addEventListener('click', () => {
    sure.classList.add('hidden');
    if (orders()) concede(battle, 0);
  });
  const picked = el('div', 'count');
  ordersEl.append(stop, breakOff, sure, picked);
  const controls = el('div', 'panel controls');
  // On a phone the hint stands over the field until the first order, letting taps through to the ships under it
  // (ROADMAP R370); "?" puts it away and brings it back (R358). A short view folds the orders and controls behind
  // one button, a drawer the next order closes (R349).
  const fold = el('button', 'fold', SEA_TEXT.fold);
  fold.title = SEA_TEXT.foldTitle;
  fold.dataset['testid'] = 'sea-fold';
  fold.addEventListener('click', () => foldDrawer(bottom.classList.contains('drawer')));
  controls.append(fold);
  ordersEl.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest('button');
    if (b && b !== breakOff) foldDrawer(true);
  });
  const help = el('button', 'help', SEA_TEXT.help);
  help.title = SEA_TEXT.helpTitle;
  help.dataset['testid'] = 'sea-help';
  help.addEventListener('click', () => (hintOpen = !hintOpen));
  controls.append(help);
  const pause = el('button', 'pause', '⏸');
  pause.dataset['testid'] = 'sea-pause';
  pause.addEventListener('click', () => (paused = !paused));
  controls.append(pause);
  const speeds = SPEEDS.map((x) => {
    const b = el('button', '', `${x}×`);
    b.addEventListener('click', () => (speed = x));
    controls.append(b);
    return b;
  });
  const check = (text: string, on: boolean, title: string, change: (on: boolean) => void, testid: string): HTMLInputElement => {
    const label = el('label');
    const input = el('input');
    input.type = 'checkbox';
    input.checked = on;
    input.dataset['testid'] = testid;
    input.addEventListener('change', () => change(input.checked));
    label.title = title;
    label.append(input, text);
    controls.append(label);
    return input;
  };
  check(SEA_TEXT.sound, sound.isOn, '', (on) => {
    sound.setOn(on);
    try {
      window.localStorage.setItem(KEY_ON, on ? '1' : '0');
    } catch {
      // Not kept: the page has no store.
    }
  }, 'sea-sound');
  const autoEl = check(SEA_TEXT.auto, auto, SEA_TEXT.autoTitle, setAuto, 'sea-auto');
  // The page's own battle: another, the land's, the title. After God Mode, the land page's order (ROADMAP R448).
  const leave: HTMLElement[] = [];
  if (!ofGame) {
    const again = el('button', '', SEA_TEXT.again);
    again.dataset['testid'] = 'sea-again';
    again.addEventListener('click', () => restart(ownSeed + 1));
    const home = el('a', 'home', SEA_TEXT.menu);
    home.href = world ? `${location.pathname}?world=${world}` : location.pathname;
    const title = el('a', 'home', SEA_TEXT.title);
    title.href = './';
    title.dataset['testid'] = 'sea-title';
    leave.push(again, home, title);
  }
  // God Mode's hand (ROADMAP R431): a side, and the ship to set down for it.
  let godBars: Bars['god'] = null;
  const godPanel = el('div', 'panel god hidden');
  if (godOffered) {
    const button = el('button', 'god-switch', SEA_TEXT.god);
    button.title = SEA_TEXT.godTitle;
    button.dataset['testid'] = 'sea-god';
    button.addEventListener('click', () => {
      god.on = !god.on;
      if (!god.on) god.unit = null;
      // A phone's drawer covers the sea its hand is for: the choices stand over the folded strip (ROADMAP R451).
      foldDrawer(true);
    });
    controls.append(button);
    godPanel.dataset['testid'] = 'sea-god-panel';
    const sideButtons = ([0, 1] as const).map((s) => {
      const b = el('button', 'side-pick', nationName(battle.tags[s]));
      b.dataset['testid'] = `sea-god-side-${s}`;
      b.addEventListener('click', () => (god.side = s));
      return b;
    });
    const unitButtons = GOD_SHIPS.map((unit) => {
      const b = el('button', '', unitName(unit));
      b.dataset['unit'] = unit;
      b.dataset['testid'] = `sea-god-${unit}`;
      b.addEventListener('click', () => (god.unit = god.unit === unit ? null : unit));
      return b;
    });
    const off = el('button', 'god-off', SEA_TEXT.godOff);
    off.title = SEA_TEXT.godOffTitle;
    off.dataset['testid'] = 'sea-god-off';
    off.addEventListener('click', () => {
      god.on = false;
      god.unit = null;
    });
    godPanel.append(...sideButtons, el('span', 'vs', '+'), ...unitButtons, off);
    godBars = { button, panel: godPanel, sides: sideButtons, units: unitButtons };
  }
  // A finger's mode, over the field and not in the drawer (ADR-1319).
  const hand = el('div', 'hand hidden');
  const select = el('button', '', SEA_TEXT.select);
  select.title = SEA_TEXT.selectTitle;
  select.dataset['testid'] = 'sea-select';
  select.addEventListener('click', () => (picking = !picking));
  hand.append(select);
  // A phone's folded strip: the orders given most, a tap each with the drawer shut (ADR-1321).
  const quick = el('div', 'quick');
  const quickAll = el('button', '', SEA_TEXT.all);
  quickAll.title = SEA_TEXT.allTitle;
  quickAll.dataset['testid'] = 'sea-quick-all';
  quickAll.addEventListener('click', () => void (orders() && pick(mine())));
  const quickStop = el('button', '', SEA_TEXT.stop);
  quickStop.title = SEA_TEXT.stopTitle;
  quickStop.dataset['testid'] = 'sea-quick-stop';
  quickStop.addEventListener('click', halt);
  quick.append(quickAll, quickStop);
  controls.append(...leave);
  bottom.append(hint, hand, quick, godPanel, ordersEl, controls);
  const end = el('div', 'end hidden');
  end.dataset['testid'] = 'sea-end';
  hudRoot.append(top, bottom, end);
  bars = { sides, clock: clockEl, hint, help, picked, classes, pause, speeds, auto: autoEl, breakOff, hand, select, quick: [quickAll, quickStop], end, god: godBars };
  layBoard(hudRoot);
  resize();
}

function setHud(): void {
  for (const s of [0, 1] as const) {
    const part = bars.sides[s]!;
    const share = shareLeft(battle, s);
    part.bar.style.width = `${Math.round(share * 100)}%`;
    part.bar.className = share > 0.6 ? '' : share > 0.3 ? 'worn' : 'spent';
    let left = 0;
    for (const pip of part.pips) {
      const ship = shipOf(battle, Number(pip.dataset['ship']))!;
      if (ship.out !== 'sunk') left++;
      pip.classList.toggle('out', ship.out !== null);
    }
    part.note.textContent = SEA_TEXT.afloat(left, part.pips.length);
  }
  bars.clock.textContent = SEA_TEXT.clock(handed.date, battle.minute, battle.sail);
  bars.pause.textContent = paused ? '▶' : '⏸';
  bars.pause.classList.toggle('on', paused);
  bars.speeds.forEach((b, k) => b.classList.toggle('on', speed === SPEEDS[k]));
  bars.auto.checked = auto;
  const live = mine();
  for (const [cls, b] of bars.classes) {
    const units = live.map((id) => shipOf(battle, id)!.rule).filter((r) => r.cls === cls).map((r) => r.id);
    const n = units.length;
    b.textContent = `${battle.sail ? SEA_TEXT.sailClass(cls, units) : SEA_TEXT.classes[cls]} ${n}`;
    b.disabled = n === 0 || !orders();
  }
  bars.breakOff.disabled = !orders() || live.length === 0;
  for (const b of bars.quick) b.disabled = !orders();
  const kinds = new Map<string, number>();
  for (const id of selected) {
    const u = shipOf(battle, id)!.rule.id;
    kinds.set(u, (kinds.get(u) ?? 0) + 1);
  }
  bars.picked.textContent = SEA_TEXT.picked(selected.size, kinds);
  bars.hand.classList.toggle('hidden', !byTouch || !orders());
  bars.select.classList.toggle('on', picking);
  bars.select.setAttribute('aria-pressed', String(picking));
  // The mode says what its drag does, the hint put away or not; the "?" is lit while it stands, as the land's is (R491).
  const open = hintOpen || (byTouch && (picking || god.on));
  bars.hint.classList.toggle('open', open);
  bars.help.classList.toggle('on', open);
  if (bars.god) {
    bars.god.button.classList.toggle('on', god.on);
    bars.god.panel.classList.toggle('hidden', !god.on);
    bars.god.sides.forEach((b, k) => b.classList.toggle('on', god.side === k));
    for (const b of bars.god.units) b.classList.toggle('on', b.dataset['unit'] === god.unit);
  }
  bars.hint.textContent = god.on ? (god.unit ? (byTouch ? SEA_TEXT.hintGodTouch : SEA_TEXT.hintGod)(unitName(god.unit), nationName(battle.tags[god.side])) : SEA_TEXT.hintGodIdle) : byTouch && picking ? SEA_TEXT.hintPickingTouch : handed.skipped.length > 0 && battle.minute < 20 ? SEA_TEXT.skipped(handed.skipped.map(unitName).join(', ')) : `${auto ? (byTouch ? SEA_TEXT.hintAutoTouch : SEA_TEXT.hintAuto) : byTouch ? SEA_TEXT.hintTouch : SEA_TEXT.hint}${battle.sail ? ` · ${SEA_TEXT.hintSail}` : ''}`;
  if (battle.over !== null && endedFor > END_AFTER && !endShown) showEnd();
}

function showEnd(): void {
  endShown = true;
  const result = seaResultOf(battle)!;
  const card = el('div', 'card');
  const won = result.winner === 0;
  card.append(el('h1', won ? 'won' : 'lost', won ? SEA_TEXT.won : SEA_TEXT.lost));
  for (const s of [0, 1] as const) {
    const rows = new Map<string, { unit: string; lost: number; of: number }>();
    for (const ship of battle.ships) {
      if (ship.side !== s) continue;
      let r = rows.get(ship.rule.id);
      if (!r) rows.set(ship.rule.id, (r = { unit: ship.rule.id, lost: 0, of: 0 }));
      r.of++;
      if (ship.out === 'sunk') r.lost++;
    }
    const list = [...rows.values()];
    const p = el('p', '', SEA_TEXT.lostOf(nationName(battle.tags[s]), list.reduce((n, r) => n + r.lost, 0), list.reduce((n, r) => n + r.of, 0)));
    p.dataset['testid'] = `sea-lost-${s}`;
    card.append(p);
    const by = SEA_TEXT.lostBy(list);
    if (by) {
      const small = el('p', '', by);
      small.style.opacity = '0.7';
      small.style.fontSize = '13px';
      card.append(small);
    }
  }
  card.append(el('p', '', SEA_TEXT.took(result.minutes)));
  const buttons = el('div', 'buttons');
  if (ofGame) {
    const take = el('button', 'big', SEA_TEXT.toGame);
    take.title = SEA_TEXT.toGameTitle;
    take.dataset['testid'] = 'sea-to-game';
    take.addEventListener('click', sendResult);
    buttons.append(take);
  } else {
    const again = el('button', 'big', SEA_TEXT.again);
    again.addEventListener('click', () => restart(ownSeed + 1));
    buttons.append(again);
  }
  card.append(buttons);
  bars.end.textContent = '';
  bars.end.append(card);
  bars.end.classList.remove('hidden');
  stampLands(() => say('stamp'));
}

/** The short view's drawer of orders and controls: folded (true) or open (ROADMAP R349). */
function foldDrawer(folded: boolean): void {
  const bottom = hudRoot.querySelector('.bottom');
  bottom?.classList.toggle('drawer', !folded);
  bottom?.querySelector('.fold')?.classList.toggle('on', !folded);
}

/** The battle's result to the game's page, once. */
function sendResult(): void {
  const result = seaResultOf(battle);
  if (!ofGame || !result || resultSent) return;
  resultSent = true;
  tellGame({ kind: 'result', sea: true, winner: result.winner, fleets: result.fleets });
  tellGame({ kind: 'close' });
}

function restart(seed: number): void {
  if (given) attempt++;
  else {
    ownSeed = seed;
    handed = seaPlanOf(sampleSea(ownSeed, [battle.tags[0], battle.tags[1]], heroesParam, world));
  }
  newGame();
}

// ---------------------------------------------------------------------------------------------------
// The hand
// ---------------------------------------------------------------------------------------------------

function rayAt(clientX: number, clientY: number): Ray {
  const r = canvas.getBoundingClientRect();
  return rig.ray(((clientX - r.left) / r.width) * 2 - 1, -(((clientY - r.top) / r.height) * 2 - 1));
}

/** God Mode's hand (ROADMAP R431): the ship in it for its side, on the water under a press. Its id; 0: none set down. */
function setDown(clientX: number, clientY: number): number {
  if (!godOffered || !god.on || !god.unit || battle.over !== null || !view) return 0;
  const at = view.waterUnder(rayAt(clientX, clientY));
  if (!at) return 0;
  const ship = addShip(battle, god.side, god.unit, at.x, at.z);
  view.add(battle, ship);
  // The side's panel counts it, and its class has a button.
  buildHud();
  setHud();
  return ship.id;
}

/** The picked ships' order by a press on the sea: at the enemy's ship under it, or to the water there. */
function order(clientX: number, clientY: number): void {
  if (!orders() || selected.size === 0) return;
  const ray = rayAt(clientX, clientY);
  const foe = view!.pick(ray, (s) => s.side === 1);
  const ids = [...selected];
  if (foe !== 0) {
    hintOpen = false;
    foldDrawer(true);
    orderAttack(battle, ids, foe);
    aimed.clear();
    aimed.add(foe);
    fx.mark(view!.at(foe, 0.2), 0xff5a4a);
    say('order');
    return;
  }
  const at = view!.waterUnder(ray);
  if (!at) return;
  hintOpen = false;
  foldDrawer(true);
  orderMove(battle, ids, at.x, at.z);
  aimed.clear();
  fx.mark(at.setY(view!.surface(at.x, at.z) + 0.2), 0xffd23e);
  say('order');
}

interface Press {
  x: number;
  y: number;
  x0: number;
  y0: number;
  button: number;
  does: 'box' | 'pan' | 'orbit';
  moved: boolean;
  touch: boolean;
}
const presses = new Map<number, Press>();
/** On a short view the hint stands over the field until the player's first order (ROADMAP R358). */
let hintOpen = true;
/** The page is used by a finger: said by the first touch, and before it by a screen with no fine pointer. */
let byTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
/** A mouse's press that moves fewer pixels than this is a click (a finger's: `TAP_SLOP`). */
const SLOP = 5;
const two = new TwoFingers();
function drawBox(p: Press | null): void {
  if (!p) {
    boxEl.style.display = 'none';
    return;
  }
  boxEl.style.display = 'block';
  boxEl.style.left = `${Math.min(p.x, p.x0)}px`;
  boxEl.style.top = `${Math.min(p.y, p.y0)}px`;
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
  const does: Press['does'] = touch && picking ? 'box' : touch || ev.button === 2 ? 'pan' : ev.button === 1 || ev.altKey ? 'orbit' : 'box';
  presses.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, button: ev.button, does, moved: false, touch });
  if (touch && presses.size >= 2) {
    // Two fingers are the camera's, whatever the first had begun; neither is a tap.
    for (const p of presses.values()) {
      p.does = 'pan';
      p.moved = true;
    }
    drawBox(null);
  }
  two.reset();
  if (presses.get(ev.pointerId)!.does !== 'box') rig.hold(true);
  if (ev.button === 1) ev.preventDefault();
});
canvas.addEventListener('pointermove', (ev) => {
  const p = presses.get(ev.pointerId);
  if (!p) {
    if (ev.pointerType === 'mouse' && view) {
      hover = view.pick(rayAt(ev.clientX, ev.clientY));
      const s = shipOf(battle, hover);
      canvas.style.cursor = !orders() || !s ? 'default' : s.side === 0 ? 'pointer' : selected.size > 0 ? 'crosshair' : 'default';
    }
    return;
  }
  let dx = ev.clientX - p.x;
  let dy = ev.clientY - p.y;
  if (!p.moved) {
    if (Math.hypot(dx, dy) < (p.touch ? TAP_SLOP : SLOP)) return;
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
    return;
  }
  if (p.does === 'box') drawBox(p);
  else if (p.does === 'orbit') rig.orbit(dx, dy);
  else rig.pan(dx, dy, canvas.clientHeight);
});
const release = (ev: PointerEvent): void => {
  const p = presses.get(ev.pointerId);
  presses.delete(ev.pointerId);
  if (presses.size === 0) rig.hold(false);
  two.reset();
  drawBox(null);
  if (!p || ev.type === 'pointercancel' || !view) return;
  if (!p.moved) {
    if (god.on && god.unit && (p.touch ? presses.size === 0 : p.button === 0)) setDown(p.touch ? p.x0 : ev.clientX, p.touch ? p.y0 : ev.clientY);
    else if (p.button === 2) order(ev.clientX, ev.clientY);
    else if (p.touch && orders() && presses.size === 0) {
      // By a finger (ROADMAP R346): a tap on a ship of one's own picks it (the one picked, tapped again, is let go);
      // with ships picked, a tap anywhere else is their order, at the enemy ship under it or to the water there.
      // Under Select a tap adds a ship or takes it out, and orders nothing. A tap is where the finger came down.
      const own = view.pick(rayAt(p.x0, p.y0), (s) => s.side === 0 && !battle.fleets[s.fleet]!.leaving);
      if (picking) {
        if (own !== 0) pick(selected.has(own) ? [...selected].filter((id) => id !== own) : [...selected, own]);
      } else if (own !== 0) pick(selected.size === 1 && selected.has(own) ? [] : [own]);
      else if (selected.size > 0) order(p.x0, p.y0);
    } else if (p.button === 0 && orders()) {
      const id = view.pick(rayAt(ev.clientX, ev.clientY), (s) => s.side === 0 && !battle.fleets[s.fleet]!.leaving);
      if (id !== 0) pick([id], ev.shiftKey);
      else if (!ev.shiftKey) pick([]);
    }
  } else if (p.does === 'box' && orders()) {
    const r = canvas.getBoundingClientRect();
    const nx = (x: number): number => ((x - r.left) / r.width) * 2 - 1;
    const ny = (y: number): number => -(((y - r.top) / r.height) * 2 - 1);
    const live = new Set(mine());
    pick(view.within(rig.camera, nx(p.x0), ny(p.y0), nx(ev.clientX), ny(ev.clientY), 0).filter((id) => live.has(id)), ev.shiftKey || p.touch);
  }
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', () => (hover = 0));
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());
canvas.addEventListener('wheel', (ev) => {
  ev.preventDefault();
  rig.zoom(Math.exp(ev.deltaY * 0.0011));
}, { passive: false });
window.addEventListener('keydown', (ev) => {
  // No battle yet while the page loads: a key then is nothing (ROADMAP R384).
  if (battle === undefined) return;
  if (ev.target instanceof HTMLInputElement || ev.target instanceof HTMLSelectElement) return;
  const key = ev.key.toLowerCase();
  if (key === ' ') {
    paused = !paused;
    ev.preventDefault();
  } else if (key === 'escape') {
    if (god.unit) god.unit = null;
    else pick([]);
  } else if (key === 'g' && godOffered) {
    god.on = !god.on;
    if (!god.on) god.unit = null;
  }
  else if (key === 'home') rig.reset();
  else held.add(key);
});
window.addEventListener('keyup', (ev) => held.delete(ev.key.toLowerCase()));
window.addEventListener('blur', () => held.clear());

/** A phone, where the orders and controls fold into a drawer (`diorama.html`'s media rule). */
const PHONE = '(max-height: 460px), (max-width: 560px)';
let bottomInset = 0;

function resize(): void {
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  const top = hudRoot.querySelector('.top')?.getBoundingClientRect();
  const bar = hudRoot.querySelector('.bottom');
  const bottom = bar?.getBoundingClientRect();
  // A phone's open drawer lies over the field: the field stays fitted to the folded strip (ROADMAP R349).
  if (!bar?.classList.contains('drawer') || !matchMedia(PHONE).matches) bottomInset = bottom && bottom.height > 0 ? h - bottom.top + 8 : 0;
  rig.resize(w, h, top && top.height > 0 ? top.bottom + 8 : 0, bottomInset);
}

async function start(): Promise<void> {
  // A hero's own model is fetched only where the battle has it (ADR-1336, ADR-1338).
  // Those God Mode may set down too, where they are no part of what every battle of 1938's has.
  const looks = new Set(handed.plan.fleets.flatMap((side) => side.flatMap((f) => f.ships.map((s) => shipRule(s.unit).model))));
  if (world && (godOffered || !given)) for (const id of SAIL_IDS) looks.add(shipRule(id).model);
  const [loaded] = await Promise.all([loadModels([...looks]), world && !given ? bringNations(world).then((tags) => tags.forEach(nameShort)) : undefined]);
  models = loaded;
  if (ofGame) sound.prepare();
  newGame();
  window.addEventListener('resize', resize);
  if (params.get('still') === '1') {
    rig.floats = false;
    rig.settle();
  }
  advance(0);
  const seen = (): void => renderer.render(scene, rig.camera);
  await warmScene(renderer, scene, rig.camera, () => {
    seen();
    rig.atHome(seen);
  });
  let last = performance.now();
  const frame = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    advance(dt);
    renderer.render(scene, rig.camera);
    requestAnimationFrame(frame);
  };
  advance(0);
  renderer.render(scene, rig.camera);
  requestAnimationFrame(frame);
  veil?.remove();
  if (ofGame) tellGame({ kind: 'ready', ballPx: rig.homeBallPx(SHIP_UNITS) });
  window.__sea = {
    ready: true,
    state: () => ({
      sea: true, sail: battle.sail, smokes: fx.smokes, ofGame, awaited, seed: battle.seed, minute: battle.minute, paused, speed, auto, tags: battle.tags, title: document.title, over: battle.over, selected: [...selected],
      ships: battle.ships.map((s) => ({ id: s.id, side: s.side, fleet: battle.fleets[s.fleet]!.id, unit: s.rule.id, look: lookOf(models, s.rule.model, SHIP_MODEL[s.rule.cls]).name, clip: view?.playing(s.id) ?? '', x: s.x, z: s.y, heading: s.heading, lie: view ? { ...view.lieOf(s.id) } : null, hp: s.hp, out: s.out, target: s.target, leaving: battle.fleets[s.fleet]!.leaving })),
      share: [shareLeft(battle, 0), shareLeft(battle, 1)], skipped: handed.skipped, sound: { on: sound.isOn, context: sound.state, made: { ...sound.made } }, camera: rig.view(), haze: haze.density, print: ENV.print.value, tookOver: rig.tookOverAt(SHIP_UNITS), resultSent, endShown,
    }),
    step: (s) => {
      for (let left = s; left > 0; left -= 0.05) advance(Math.min(0.05, left), true);
      renderer.render(scene, rig.camera);
    },
    pause: (on) => (paused = on ?? !paused),
    speed: (x) => (speed = x),
    auto: setAuto,
    select: (what) => pick(what === 'all' ? mine() : what === 'none' ? [] : Array.isArray(what) ? what.filter((id) => mine().includes(id)) : mine().filter((id) => shipOf(battle, id)!.rule.cls === what)),
    sail: (x, z) => {
      if (orders()) orderMove(battle, [...selected], x, z);
      return selected.size;
    },
    attack: (id) => {
      if (orders()) orderAttack(battle, [...selected], id);
      return selected.size;
    },
    concede: () => concede(battle, 0),
    camera: (v) => {
      rig.set(v);
      advance(0);
      renderer.render(scene, rig.camera);
    },
    result: () => seaResultOf(battle),
    screenOf: (ship) => {
      const p = view!.at(ship, 0.2).project(rig.camera);
      const r = canvas.getBoundingClientRect();
      return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height];
    },
  };
}

start().catch((err: unknown) => {
  console.error(err);
  if (veil) veil.textContent = SEA_TEXT.failed;
  if (ofGame) tellGame({ kind: 'failed' });
});
