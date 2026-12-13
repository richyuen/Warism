/**
 * The battle diorama (ADR-1265, ADR-1266): a battle of two nations' formations in contact (SPEC §5) as a cartoon
 * of balls in open country, played by orders. A prototype beside the game, on its own page (`/diorama.html`):
 *
 *   ?seed=7        the draws, and the country where none is named (any whole number; one is taken where none is given)
 *   ?map=meadow    the kind of country: meadow (a river, two bridges, fords) or ridge (a long ridge with two passes);
 *                  the seed sets it out
 *   ?west=FRA      the player's nation, and ?east=GER the enemy's (tags of the 1938 world)
 *   ?auto=1        the AI gives the player's orders too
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
import { Color, DirectionalLight, FogExp2, HemisphereLight, MathUtils, PCFShadowMap, Scene, Sphere, Vector2, Vector3, WebGLRenderer, type Ray } from 'three';
import { thinkSide } from './ai';
import { capitalOf, hasFlag, loadModels, type Models } from './assets';
import { BallView } from './ballView';
import { groundOf, isMoving, living, newBattle, orderAttack, orderHold, orderMove, stepBattle, takeEvents, type Battle, type BattleEvent } from './battle';
import { CameraRig } from './cameraRig';
import { Effects } from './fx';
import { Hud, SPEEDS, type HudState } from './hud';
import { hash01, kindAt } from './land';
import { LandView } from './landView';
import { countryOf, isMap, mapOfSeed } from './maps';
import { Markers, type Hover } from './markers';
import { ENV, SKY, WINDOWS } from './nature';
import { BATTLE_GROUP, Terrain, TERRAIN, terrainDefense, type BallModel } from './rules';
import { gameText, nationName, TEXT } from './strings';

/** Hours of the battle to a second of the page, at the clock's first speed. */
const HOURS_PER_SECOND = 1.5;
/** The battle is stepped by no more than this at once, so that what it tells is shown when it happens. */
const SLICE = 0.05;
/** Seconds after its end that the battle's outcome is put up. */
const END_AFTER = 1.8;
/** A press that moves fewer pixels than this is a click. */
const CLICK_SLOP = 6;
/** A click this far past the field's edge is still a click on its edge. */
const EDGE = 1.5;
/**
 * The haze's density, and the most of it times the distance the whole field is seen from: on a narrow view, seen
 * from far, the field would be half lost in it.
 */
const HAZE = 0.0105;
const HAZE_AT_FIELD = 0.55;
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
const SLOW = 1 / 45;
const FAST = 1 / 80;
/** The camera's home: this far ahead of the middle of the player's line, seen from this far. */
const HOME_AHEAD = 4;
const HOME_DISTANCE = 22;
/** The arrow keys slide the view by this much of the distance it is seen from. */
const NUDGE = 0.12;

interface Game {
  seed: number;
  tags: [string, string];
  map: string;
  battle: Battle;
  view: LandView;
  balls: BallView[];
  title: string;
  nextThink: number;
  outs: [number, number];
  /** Men lost by each ball since the page last put a figure over it, and when it did. */
  lost: Float64Array;
  lostAt: Float64Array;
  /** Seconds since the battle ended, -1 before. */
  ended: number;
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
  /** The picked balls to a place of the field (x east, z south). */
  march(x: number, z: number): number;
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
const canvas = document.getElementById('scene') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud') as HTMLElement;
const veil = document.getElementById('veil');

const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;

const scene = new Scene();
// The far land goes into the haze of the horizon, and the sky's dome is of that colour where it meets it.
scene.background = new Color(SKY.horizon);
const haze = new FogExp2(new Color(SKY.horizon), HAZE);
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
const fx = new Effects();
const markers = new Markers();
scene.add(fx.group, markers.group);

let models: Models;
let game: Game;
let hud: Hud | null = null;
let paused = params.get('paused') === '1';
let speed: number = SPEEDS.includes(Number(params.get('speed')) as (typeof SPEEDS)[number]) ? Number(params.get('speed')) : 1;
let auto = params.get('auto') === '1';
let seconds = 0;
const selected = new Set<number>();
const hover: Hover = { point: null, ball: null };
/** The country the address names, if it names one. */
const mapParam = isMap(params.get('map') ?? '') ? params.get('map')! : null;
/** Where the fight is: the camera leans to it. */
const action = new Vector3();
const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const sphere = new Sphere();
const ground = new Vector3();
const size = new Vector2();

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
  const country = countryOf(map, seed);
  const land = country.land;
  const battle = newBattle(land, tags, BATTLE_GROUP, seed);
  battle.sides[0].ai = auto;
  // The town is one side's: its flag flies on that side's bank.
  const holder: 0 | 1 = hash01(seed, 7, 0x70) < 0.5 ? 0 : 1;
  const title = TEXT.battleOf(capitalOf(tags[holder]));
  const view = new LandView(country, models, tags[holder], holder);
  view.thin(DETAIL[detail]!.grass);
  scene.add(view.group);
  rig.surface = (x, z) => view.surface(x, z);
  // The camera's home: behind the player's line, its army before it.
  rig.frame(land.w / 2, land.d / 2, land.deploy[0].x + HOME_AHEAD, land.deploy[0].y, HOME_DISTANCE);
  const balls = battle.elements.map((e) => {
    const ball = new BallView(e, models[e.rule.model], tags[e.side], view);
    ball.onGone = (at) => fx.puff(at, 0.34, 0xf2efe6, 0.6);
    scene.add(ball.root, ball.over, ball.foot);
    return ball;
  });
  game = {
    seed, tags, map, battle, view, balls, title, nextThink: 0, outs: [0, 0],
    lost: new Float64Array(balls.length), lostAt: new Float64Array(balls.length), ended: -1, banner: '', bannerUntil: 0,
  };
  action.set(land.deploy[0].x + HOME_AHEAD, 0, land.deploy[0].y);
  document.title = `${title} · ${TEXT.page}`;
}

function restart(seed = game.seed, tags: [string, string] = game.tags): void {
  newGame(seed, tags);
  const q = new URLSearchParams(location.search);
  q.set('seed', String(seed));
  q.set('west', tags[0]);
  q.set('east', tags[1]);
  history.replaceState(null, '', `${location.pathname}?${q.toString()}`);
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
      if (rule.gun) {
        fx.flash(from, dir.setY(0.5).normalize(), 0.3);
        fx.shell(from, to.setY(target.root.position.y + 0.05), battle.hour, battle.hour + ev.hours);
      } else {
        const heavy = rule.arm === 'armour';
        fx.flash(from, dir, heavy ? 0.26 : 0.15);
        fx.tracer(from, to, battle.hour, battle.hour + ev.hours, heavy);
      }
      action.lerp(to, 0.06);
    } else if (ev.type === 'hit') {
      const shooter = balls[ev.shooter]!.element.rule;
      const target = balls[ev.target]!;
      const at = target.centre(a);
      if (shooter.gun) fx.burst(b.copy(at).setY(target.root.position.y + 0.1), 0.46);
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
        fx.star(at, 0.62);
        fx.text(b.copy(at).setY(at.y + 0.55), TEXT.knockedOut, '#ffd23e', 0.46, 1.5);
      }
    } else if (ev.type === 'broke') {
      game.banner = `${nationName(game.tags[ev.side])}: ${TEXT.broke}`;
      game.bannerUntil = seconds + 3.2;
    } else {
      game.ended = 0;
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

const orders = (): boolean => !auto && !game.battle.over;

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

function march(x: number, z: number): number {
  if (!orders() || selected.size === 0) return 0;
  const { land } = game.battle;
  const px = MathUtils.clamp(x, -land.w / 2, land.w / 2);
  const pz = MathUtils.clamp(z, -land.d / 2, land.d / 2);
  const sent = orderMove(game.battle, [...selected], px, pz);
  fx.mark(a.set(px, game.view.surface(px, pz) + 0.08, pz), 0xfff3a8);
  return sent;
}

function attack(id: number): void {
  const foe = game.battle.elements[id];
  if (!orders() || selected.size === 0 || !foe || foe.side !== 1 || foe.out || foe.fled) return;
  orderAttack(game.battle, [...selected], id);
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
  canvas.style.cursor = !orders() ? 'grab' : ball ? (ball.element.side === 0 ? 'pointer' : selected.size > 0 ? 'crosshair' : 'grab') : hover.point && selected.size > 0 ? 'pointer' : 'grab';
}

let lastClick = { id: -1, at: 0 };

function click(clientX: number, clientY: number, add: boolean): void {
  if (!orders()) return;
  const ray = rayAt(clientX, clientY);
  const ball = pickBall(ray);
  if (ball) {
    const e = ball.element;
    if (e.side === 1) attack(e.id);
    else if (lastClick.id === e.id && performance.now() - lastClick.at < 380) selectKind(e.rule.model);
    else if (add && selected.has(e.id)) {
      selected.delete(e.id);
      ball.setSelected(false);
    } else select([e.id], add);
    lastClick = { id: e.id, at: performance.now() };
    return;
  }
  const at = groundUnder(ray);
  if (at && selected.size > 0) march(at.x, at.z);
  else if (!at) select([]);
}

function hold(): void {
  if (!orders()) return;
  orderHold(game.battle, [...selected]);
}

interface Press {
  x: number;
  y: number;
  button: number;
  moved: boolean;
}
const presses = new Map<number, Press>();
let pinch = 0;

canvas.addEventListener('pointerdown', (ev) => {
  canvas.setPointerCapture(ev.pointerId);
  presses.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, button: ev.button, moved: false });
  rig.hold(true);
  pinch = 0;
});
canvas.addEventListener('pointermove', (ev) => {
  const p = presses.get(ev.pointerId);
  if (!p) {
    if (ev.pointerType === 'mouse') point(ev.clientX, ev.clientY);
    return;
  }
  const dx = ev.clientX - p.x;
  const dy = ev.clientY - p.y;
  if (!p.moved && Math.hypot(dx, dy) < CLICK_SLOP) return;
  p.moved = true;
  p.x = ev.clientX;
  p.y = ev.clientY;
  if (presses.size >= 2) {
    // Two fingers: apart or together for the distance, along for the slide.
    const [p0, p1] = [...presses.values()];
    const gap = Math.hypot(p0!.x - p1!.x, p0!.y - p1!.y);
    if (pinch > 0 && gap > 0) rig.zoom(pinch / gap);
    pinch = gap;
    rig.pan(dx / 2, dy / 2, canvas.clientHeight);
  } else if (p.button === 0 && !ev.shiftKey) rig.orbit(dx, dy);
  else rig.pan(dx, dy, canvas.clientHeight);
  canvas.style.cursor = 'grabbing';
});
const release = (ev: PointerEvent): void => {
  const p = presses.get(ev.pointerId);
  presses.delete(ev.pointerId);
  if (presses.size === 0) rig.hold(false);
  pinch = 0;
  if (!p || ev.type === 'pointercancel') return;
  if (!p.moved) {
    if (p.button === 0) click(ev.clientX, ev.clientY, ev.shiftKey || ev.ctrlKey || ev.metaKey);
    else if (p.button === 2) select([]);
  }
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

window.addEventListener('keydown', (ev) => {
  if (ev.target instanceof HTMLSelectElement || ev.target instanceof HTMLInputElement || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const key = ev.key.toLowerCase();
  if (key === ' ') {
    paused = !paused;
    ev.preventDefault();
  } else if (key === '1') selectKind('infantry');
  else if (key === '2') selectKind('armour');
  else if (key === '3') selectKind('artillery');
  else if (key === 'a') selectKind('all');
  else if (key === 'h') hold();
  else if (key === 'escape') select([]);
  else if (key === 'c') rig.reset();
  else if (key === 'arrowleft') rig.drift(-NUDGE * rig.view().distance, 0);
  else if (key === 'arrowright') rig.drift(NUDGE * rig.view().distance, 0);
  else if (key === 'arrowup') rig.drift(0, NUDGE * rig.view().distance);
  else if (key === 'arrowdown') rig.drift(0, -NUDGE * rig.view().distance);
  else if (key === 'r') restart();
  else if (key === 'n') restart(freshSeed());
  else if (key === '+' || key === '=' || key === 'f') speed = SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) + 1)]!;
  else if (key === '-' || key === 's') speed = SPEEDS[Math.max(0, SPEEDS.indexOf(speed as (typeof SPEEDS)[number]) - 1)]!;
});

const freshSeed = (): number => 1 + Math.floor(Math.random() * 99999);

// ---------------------------------------------------------------------------------------------------
// A frame
// ---------------------------------------------------------------------------------------------------

function advance(dt: number, forced = false): void {
  seconds += dt;
  const { battle, balls, view } = game;
  const running = forced || !paused;
  if (running) stepSim(dt * speed * HOURS_PER_SECOND);
  if (game.ended >= 0) game.ended += dt;
  figures();

  rig.watch(action);
  rig.update(dt);
  const winner = battle.over?.winner;
  const zoom = canvas.clientHeight / 2 / Math.tan(MathUtils.degToRad(rig.camera.fov / 2));
  for (const ball of balls) {
    const side = ball.element.side;
    ball.update(dt, rig.camera, running, winner === side, winner !== undefined && winner !== side, zoom);
  }
  view.update(seconds, dt, rig.camera);
  country();
  fx.update(dt, battle.hour);
  if (hover.ball && (hover.ball.gone || hover.ball.element.out)) hover.ball = null;
  markers.update(battle, view, balls, selected, hover, orders(), seconds);
  hud?.set(hudState());
}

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
  haze.density = Math.min(HAZE, HAZE_AT_FIELD / Math.max(1, v.distance));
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
  });
  let info = '';
  if (hover.ball) {
    const e = hover.ball.element;
    info = TEXT.ball(nationName(tags[e.side]), gameText(e.rule.nameKey), Math.ceil(e.units), e.rule.size, gameText(TERRAIN[groundOf(battle, e)]!.nameKey));
  } else if (hover.point && selected.size > 0) {
    const code = kindAt(battle.land, hover.point.x, hover.point.z);
    const first = battle.elements[[...selected][0]!]!;
    if (code !== Terrain.solid) info = TEXT.ground(gameText(TERRAIN[code]!.nameKey), terrainDefense(first.rule, code));
  }
  let over: HudState['over'] = null;
  if (battle.over && game.ended >= END_AFTER) {
    const { winner, reason, hour } = battle.over;
    const loser = nationName(tags[winner === 0 ? 1 : 0]);
    const hours = Math.round(hour);
    over = {
      headline: auto ? TEXT.autoOver(nationName(tags[winner])) : winner === 0 ? TEXT.victory : TEXT.defeat,
      won: auto || winner === 0,
      lines: [reason === 'retreat' ? TEXT.retreat(loser, hours) : TEXT.destroyed(loser, hours), auto ? TEXT.tallyAuto(game.outs[0], game.outs[1]) : TEXT.tally(game.outs[0], game.outs[1])],
    };
  }
  return {
    title: game.title,
    hour: Math.floor(battle.over ? battle.over.hour : battle.hour),
    paused,
    speed,
    auto,
    sides: [side(0), side(1)],
    selected: selected.size,
    hint: battle.over ? TEXT.hintOver : selected.size > 0 ? TEXT.hintOrders : TEXT.hintIdle,
    info,
    banner: seconds < game.bannerUntil ? game.banner : '',
    over,
  };
}

function draw(): void {
  renderer.render(scene, rig.camera);
}

function resize(): void {
  const w = canvas.clientWidth || window.innerWidth;
  const h = canvas.clientHeight || window.innerHeight;
  renderer.setSize(w, h, false);
  // What the page's bars cover of the view: the field is fitted between them.
  const top = hudRoot.querySelector('.top')?.getBoundingClientRect();
  const bottom = hudRoot.querySelector('.bottom')?.getBoundingClientRect();
  rig.resize(w, h, top && top.height > 0 ? top.bottom + 8 : 0, bottom && bottom.height > 0 ? h - bottom.top + 8 : 0);
  // The haze is the far land's: the field itself stays clear from however far its whole is seen.
}

async function start(): Promise<void> {
  models = await loadModels();
  const tag = (key: string, fallback: string): string => {
    const t = (params.get(key) ?? fallback).toUpperCase();
    return hasFlag(t) ? t : fallback;
  };
  const seed = Number.parseInt(params.get('seed') ?? '', 10);
  newGame(Number.isFinite(seed) ? seed : freshSeed(), [tag('west', 'FRA'), tag('east', 'GER')]);
  if (params.get('hud') !== '0') {
    hud = new Hud(hudRoot, {
      select: (what) => selectKind(what),
      hold,
      pause: () => (paused = !paused),
      speed: (x) => (speed = x),
      auto: (on) => {
        auto = on;
        game.battle.sides[0].ai = on;
        if (on) select([]);
      },
      rematch: () => restart(),
      fresh: () => restart(freshSeed()),
      nations: (west, east) => restart(game.seed, [west, east]),
    });
  }
  setDetail(detail);
  resize();
  window.addEventListener('resize', resize);
  if (params.get('still') === '1') {
    rig.floats = false;
    rig.settle();
  }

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

  window.__diorama = {
    ready: true,
    state: () => {
      const { battle } = game;
      return {
        seed: game.seed, map: game.map, tags: game.tags, title: game.title, hour: battle.hour, paused, speed, auto, over: battle.over, outs: game.outs,
        org: battle.sides.map((s) => s.org), men: battle.sides.map((s) => Math.round(s.men)), selected: [...selected],
        balls: battle.elements.map((e) => ({
          id: e.id, side: e.side, unit: e.rule.id, x: e.x, y: e.y, height: game.balls[e.id]!.root.position.y, goal: e.goal, moving: isMoving(e), ground: TERRAIN[groundOf(battle, e)]!.id,
          units: e.units, org: e.org, out: e.out, fled: e.fled, target: e.target, focus: e.focus,
        })),
        camera: rig.view(),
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
    attack,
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
});
