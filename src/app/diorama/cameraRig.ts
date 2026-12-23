/**
 * The diorama's camera (ADR-1265, ADR-1266): it floats over open country. It circles a point of the ground at a
 * bearing, a height and a distance that close on what is asked of them, keeps above the ground it is over, and
 * adds a slow sway of its own, which stills while a hand is on it. It opens low and far, on the whole valley, and
 * comes in to the field; left to itself it leans toward where the fight is.
 */
import type { BattleHandover } from '../../shared/battleHandover';
import { MathUtils, PerspectiveCamera, Raycaster, Vector2, Vector3, type Ray } from 'three';

export interface View {
  /** Radians round the field: 0 from the south, looking north. */
  bearing: number;
  /** Radians above the ground. */
  height: number;
  /** From the point looked at. */
  distance: number;
  target: Vector3;
}

const FOV = 40;
const HEIGHT_MIN = MathUtils.degToRad(5);
const HEIGHT_MAX = MathUtils.degToRad(80);
export const HOME_HEIGHT = MathUtils.degToRad(31);
/**
 * A view taller than it is wide (a phone held upright) has its home behind the player's line, looking along the
 * field, and higher: from the south the field's twenty across left it a third of the view's height.
 */
const UPRIGHT = 0.85;
const HOME_BEARING = -Math.PI / 2;
const UPRIGHT_HEIGHT = MathUtils.degToRad(38);
/** How far round from its home the camera opens. */
const OPENS = -0.62;
/** How fast the camera closes on what is asked of it, a second; and while it opens. */
const RATE = 3.2;
const RATE_OPENING = 0.95;
/** From high over the field: how high it looks down from, how far off as a multiple of the fitting distance, and how fast it comes down. */
const ALOFT_HEIGHT = MathUtils.degToRad(82);
const ALOFT_DISTANCE = 2.4;
/** The way down from there, and back up (ROADMAP R395), in seconds: longer the farther it comes and the more it turns. */
const DESCENT_LEAST = 1.5;
const DESCENT_MOST = 3.2;
/** How long the clouds over the hand-over take to part, s (`PARTED_MS` of the game's overlay): the water is the map's until then (R456). */
const CLOUDS_PART_S = 1.1;
const RISE_S = 0.75;
/** Taking over above the two armies' middle (R404): so much longer on the way down, and looking at its home by this share of it. */
const OVER_S = 0.7;
const TARGET_BY = 0.65;
/** The places tried for the takeover: so many steps each way across the box the two armies stand in. */
const OVER_GRID = 8;
const OVER_MOST = 0.6;
/** How much of the way to the fight the camera leans. */
const LEAN = 0.3;
/** The camera keeps this far above the ground under it, and the point it looks at this far above the ground there. */
const CLEAR = 0.8;
const EYE = 0.35;
/** The home view that keeps points in sight: each point this far in from the sides (in the view's -1 to 1) and from the bars; and this much farther, for the sway. */
const KEEP_EDGE = 0.92;
const KEEP_MARGIN = 0.04;
const KEEP_SWAY = 1.04;
/** Upright, the home view looks at most this far ahead of where it was asked to, a unit at a time, for the enemy's line (R405). */
const AHEAD_MOST = 24;
const AHEAD_FARTHER = 1.12;
const UPRIGHT_HEIGHTS = [38, 34, 30, 26].map((d) => MathUtils.degToRad(d));
/** The point looked at may leave the field by this much. */
const PAST = 3;

export class CameraRig {
  readonly camera = new PerspectiveCamera(FOV, 1, 0.3, 900);
  private readonly now: View = { bearing: OPENS, height: MathUtils.degToRad(11), distance: 30, target: new Vector3() };
  private readonly want: View = { bearing: 0, height: HOME_HEIGHT, distance: 20, target: new Vector3() };
  private readonly home = new Vector3(0, EYE, 0.6);
  /** The field's middle: the whole of it is fitted about this. */
  private readonly middle = new Vector3(0, EYE, 0);
  /** How far the home view is seen from; 0: from where the whole field fits. */
  private homeDistance = 0;
  /** What the home view keeps in sight (`frameOn`): both lines as they open; empty: `homeDistance`. */
  private keep: { x: number; z: number }[] = [];
  private keepDistance = 0;
  private keepNearest = 0;
  /** What the home view shows too where it can (`frameOn`): the enemy's line as it opens; and the home asked for. */
  private also: { x: number; z: number }[] = [];
  private readonly asked = new Vector3(0, EYE, 0.6);
  private halfW = 10;
  private halfD = 7;
  private readonly attend = new Vector3();
  /** The units it goes after when they leave its view (`follow`), and the one it is looking at. */
  private led: readonly { x: number; z: number }[] | null = null;
  private after: Vector3 | null = null;
  private fitDistance = 20;
  private homeBearing = 0;
  private homeHeight = HOME_HEIGHT;
  private held = false;
  private sway = 1;
  /** Whether it sways when no hand is on it. */
  floats = true;
  private own = false;
  private first = true;
  private opening = true;
  /** It opens from high over the field and waits there until `descend` (ADR-1286). */
  private aloft = false;
  private waits = false;
  /** A movement of a set time under way: from a view, to the home view or (`to`) a view of its own; `t` seconds of `of` gone. */
  private moving: { from: View; to: View | null; t: number; of: number } | null = null;
  /** Where it took over from the map's camera. */
  private tookOver: View | null = null;
  private seconds = 0;
  private readonly raycaster = new Raycaster();
  private readonly probe = new PerspectiveCamera(FOV, 1, 0.3, 900);
  /** The height of what is under a place: the land's, once there is one. */
  surface: (x: number, z: number) => number = () => 0;

  /**
   * A field: half of it across and deep, and the camera's home on it: the point looked at and the distance it is
   * seen from, behind the player's line. The camera goes there.
   */
  frame(halfW: number, halfD: number, x: number, z: number, distance: number): void {
    this.keep = [];
    this.place(halfW, halfD, x, z, distance);
  }

  /**
   * A field, and the camera's home looking at (x, z) from `nearest` off, or farther where that is what keeps every one
   * of `points` in view between the page's bars at the home bearing and height (ROADMAP R389; critic run 100: upright,
   * the player's line was wider than the view). Never farther than the whole field.
   */
  frameOn(halfW: number, halfD: number, x: number, z: number, nearest: number, points: readonly { x: number; z: number }[], also: readonly { x: number; z: number }[] = []): void {
    this.keep = points.map((p) => ({ x: p.x, z: p.z }));
    this.also = also.map((p) => ({ x: p.x, z: p.z }));
    this.keepNearest = nearest;
    this.asked.set(x, EYE, z);
    this.place(halfW, halfD, x, z, nearest);
    this.lookAhead();
    this.want.target.copy(this.home);
    this.attend.copy(this.home);
    if (this.first) this.now.target.copy(this.home);
    else {
      this.want.distance = this.homeAt();
      this.want.height = this.homeHeight;
    }
  }

  /**
   * Where the home view looks, and from how far, to keep its points in sight. Upright, the line kept fills the
   * view's width from wherever it is looked at, so the view looks ahead of it, as far as shows the most of `also`
   * between the page's bars: the enemy's line stood under the title and the sides' cards (ROADMAP R405; critic run
   * 101, R101-N1: 9 of 36 where a player could see them at 393 x 659).
   */
  private lookAhead(): void {
    this.home.copy(this.asked);
    if (this.keep.length === 0) return;
    const [heightPx, topPx, bottomPx] = this.viewport;
    this.keepDistance = this.fitKeep(this.camera.aspect, heightPx, topPx, bottomPx);
    if (this.camera.aspect >= UPRIGHT || this.also.length === 0) return;
    const view = (): View => ({ bearing: this.homeBearing, height: this.homeHeight, distance: this.homeAt(), target: this.home.clone() });
    const put = (ahead: number): void => void this.home.set(this.asked.x - Math.sin(this.homeBearing) * ahead, EYE, this.asked.z - Math.cos(this.homeBearing) * ahead);
    // From lower down the two lines are closer on the page: the first height from which the enemy's is whole with the
    // camera little farther off for it; failing that, the one that shows the most of it.
    let best = { height: this.homeHeight, ahead: 0, distance: this.keepDistance, seen: -1 };
    for (const height of UPRIGHT_HEIGHTS) {
      this.homeHeight = height;
      put(0);
      const least = this.fitKeep(this.camera.aspect, heightPx, topPx, bottomPx);
      for (let ahead = 0; ahead <= AHEAD_MOST; ahead++) {
        put(ahead);
        this.keepDistance = ahead === 0 ? least : this.fitKeep(this.camera.aspect, heightPx, topPx, bottomPx);
        if (this.keepDistance > least * AHEAD_FARTHER) break;
        const seen = this.seen(view(), this.also);
        if (seen > best.seen) best = { height, ahead, distance: this.keepDistance, seen };
        if (seen === this.also.length) break;
      }
      if (best.seen === this.also.length) break;
    }
    this.homeHeight = best.height;
    put(best.ahead);
    this.keepDistance = best.distance;
  }

  private place(halfW: number, halfD: number, x: number, z: number, distance: number): void {
    this.halfW = halfW;
    this.halfD = halfD;
    this.home.set(x, EYE, z);
    this.homeDistance = distance;
    this.own = false;
    this.after = null;
    this.want.target.copy(this.home);
    this.attend.copy(this.home);
    if (this.first) this.now.target.copy(this.home);
    else {
      this.fitDistance = this.fit(this.camera.aspect, this.viewport[0], this.viewport[1], this.viewport[2]);
      this.want.bearing = this.homeBearing + Math.round((this.now.bearing - this.homeBearing) / (Math.PI * 2)) * Math.PI * 2;
      this.want.height = this.homeHeight;
      this.want.distance = this.homeAt();
    }
  }

  private viewport: [number, number, number] = [800, 96, 100];
  private homeAt(): number {
    if (this.keep.length > 0) return Math.min(Math.max(this.keepNearest, this.keepDistance), this.fitDistance);
    return this.homeDistance > 0 ? Math.min(this.homeDistance, this.fitDistance) : this.fitDistance;
  }

  /**
   * The viewport changed: where the camera's home is for its shape, and the distance the whole field is seen
   * from there, between the bars of the page (`topPx`, `bottomPx`: what they cover).
   */
  resize(width: number, height: number, topPx = 96, bottomPx = 100): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    // Behind the player's line, looking along the field; higher where the view is taller than wide.
    this.homeBearing = HOME_BEARING;
    this.homeHeight = this.camera.aspect < UPRIGHT ? UPRIGHT_HEIGHT : HOME_HEIGHT;
    this.viewport = [height, topPx, bottomPx];
    this.fitDistance = this.fit(this.camera.aspect, height, topPx, bottomPx);
    this.lookAhead();
    if (!this.own) this.want.distance = this.homeAt();
    if (!this.own) {
      this.want.bearing = this.homeBearing;
      this.want.height = this.homeHeight;
    }
    // It opens from farther off, and round to one side.
    if (this.first) {
      this.now.distance = this.fitDistance * 0.8;
      this.now.bearing = this.homeBearing + OPENS;
    }
    if (this.aloft && this.waits) {
      this.now.distance = this.fitDistance * ALOFT_DISTANCE;
      this.now.bearing = this.homeBearing;
      this.now.height = ALOFT_HEIGHT;
    }
    this.first = false;
  }

  /** The least distance from which the field fits the view at the home bearing and height. */
  private fit(aspect: number, heightPx: number, topPx: number, bottomPx: number): number {
    const p = this.probe;
    p.aspect = aspect;
    p.updateProjectionMatrix();
    // The page's bars cover the top and the bottom: so many pixels of each, as a share of the view.
    const topBar = Math.min(0.3, topPx / Math.max(1, heightPx)) * 2;
    const bottomBar = Math.min(0.3, bottomPx / Math.max(1, heightPx)) * 2;
    const corner = new Vector3();
    const fits = (d: number): boolean => {
      this.put(p, { bearing: this.homeBearing, height: this.homeHeight, distance: d, target: this.middle });
      p.updateMatrixWorld(true);
      for (const x of [-this.halfW, this.halfW]) {
        for (const z of [-this.halfD, this.halfD]) {
          corner.set(x, 0.4, z).project(p);
          if (Math.abs(corner.x) > 0.97 || corner.y > 1 - topBar || corner.y < -1 + bottomBar) return false;
        }
      }
      return true;
    };
    let lo = 4;
    let hi = 400;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid;
      else lo = mid;
    }
    return hi;
  }

  /** The least distance from which every point kept is in view at the home bearing and height, looking at the home. */
  private fitKeep(aspect: number, heightPx: number, topPx: number, bottomPx: number): number {
    const p = this.probe;
    p.aspect = aspect;
    p.updateProjectionMatrix();
    const topBar = Math.min(0.3, topPx / Math.max(1, heightPx)) * 2;
    const bottomBar = Math.min(0.3, bottomPx / Math.max(1, heightPx)) * 2;
    const at = new Vector3();
    const target = new Vector3(this.home.x, this.surface(this.home.x, this.home.z) + EYE, this.home.z);
    // A ball or a ship stands about a unit high and as wide: its foot and its top, and room for the camera's sway.
    const fits = (d: number): boolean => {
      this.put(p, { bearing: this.homeBearing, height: this.homeHeight, distance: d, target });
      p.updateMatrixWorld(true);
      for (const k of this.keep) {
        const ground = this.surface(k.x, k.z);
        for (const y of [ground, ground + 1.2]) {
          at.set(k.x, y, k.z).project(p);
          if (at.z > 1 || Math.abs(at.x) > KEEP_EDGE || at.y > 1 - topBar - KEEP_MARGIN || at.y < -1 + bottomBar + KEEP_MARGIN) return false;
        }
      }
      return true;
    };
    let lo = 2;
    let hi = 600;
    if (!fits(hi)) return hi;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) hi = mid;
      else lo = mid;
    }
    return hi * KEEP_SWAY;
  }

  private put(camera: PerspectiveCamera, v: View): void {
    const c = Math.cos(v.height);
    camera.position.set(v.target.x + v.distance * Math.sin(v.bearing) * c, v.target.y + v.distance * Math.sin(v.height), v.target.z + v.distance * Math.cos(v.bearing) * c);
    // Over the ground it is over, hill or wood's edge.
    const floor = this.surface(camera.position.x, camera.position.z) + CLEAR;
    if (camera.position.y < floor) camera.position.y = floor;
    camera.lookAt(v.target);
  }

  /** A hand on the camera: it stops swaying, and its opening is over. */
  hold(on: boolean): void {
    this.held = on;
    if (on) this.opening = false;
  }

  /** Turns it by a drag of `dx`, `dy` pixels. */
  orbit(dx: number, dy: number): void {
    this.own = true;
    this.opening = false;
    this.want.bearing -= dx * 0.0055;
    this.want.height = MathUtils.clamp(this.want.height + dy * 0.0045, HEIGHT_MIN, HEIGHT_MAX);
  }

  /** Turns it by `angle` radians, the ground clockwise on the page for more than 0 (two fingers: ADR-1319). */
  turn(angle: number): void {
    this.own = true;
    this.opening = false;
    this.want.bearing += angle;
  }

  /** Slides the point looked at by a drag of `dx`, `dy` pixels over a view `heightPx` high. */
  pan(dx: number, dy: number, heightPx: number): void {
    this.own = true;
    this.opening = false;
    const perPixel = (2 * this.want.distance * Math.tan(MathUtils.degToRad(FOV / 2))) / Math.max(1, heightPx);
    const s = Math.sin(this.want.bearing);
    const c = Math.cos(this.want.bearing);
    // Right on the screen is (cos, 0, −sin) on the ground; up on the screen is away from the camera.
    const right = -dx * perPixel;
    const away = (dy * perPixel) / Math.max(0.35, Math.sin(this.want.height));
    this.slide(right * c - away * s, -right * s - away * c);
  }

  /** Slides the point looked at over the ground: `right` and `ahead` as the camera looks. */
  drift(right: number, ahead: number): void {
    this.own = true;
    this.opening = false;
    const s = Math.sin(this.want.bearing);
    const c = Math.cos(this.want.bearing);
    this.slide(right * c - ahead * s, -right * s - ahead * c);
  }

  /** Looks at a place of the field, from where it is. */
  look(x: number, z: number): void {
    this.own = true;
    this.opening = false;
    this.want.target.x = MathUtils.clamp(x, -this.halfW - PAST, this.halfW + PAST);
    this.want.target.z = MathUtils.clamp(z, -this.halfD - PAST, this.halfD + PAST);
  }

  private slide(dx: number, dz: number): void {
    this.want.target.x = MathUtils.clamp(this.want.target.x + dx, -this.halfW - PAST, this.halfW + PAST);
    this.want.target.z = MathUtils.clamp(this.want.target.z + dz, -this.halfD - PAST, this.halfD + PAST);
  }

  /** Nearer (`factor` under 1) or farther. */
  zoom(factor: number): void {
    this.own = true;
    this.opening = false;
    this.want.distance = MathUtils.clamp(this.want.distance * factor, 3.2, this.fitDistance * 1.1);
  }

  /** Back to where it began, the fight in view. */
  reset(): void {
    this.own = false;
    this.after = null;
    // By the shorter way round.
    this.want.bearing = this.homeBearing + Math.round((this.now.bearing - this.homeBearing) / (Math.PI * 2)) * Math.PI * 2;
    this.want.height = this.homeHeight;
    this.want.distance = this.homeAt();
    this.want.target.copy(this.home);
  }

  /** Puts it at once at a view (the parts not given as they are wanted now; the distance in shares of the one the field fits in): for a picture. */
  set(view: Partial<Omit<View, 'target'>> & { target?: readonly [number, number, number] }, own = true): void {
    this.own = own;
    this.opening = false;
    if (view.bearing !== undefined) this.want.bearing = view.bearing;
    if (view.height !== undefined) this.want.height = view.height;
    if (view.distance !== undefined) this.want.distance = view.distance * this.fitDistance;
    if (view.target) this.want.target.set(...view.target);
    this.now.bearing = this.want.bearing;
    this.now.height = this.want.height;
    this.now.distance = this.want.distance;
    this.now.target.copy(this.want.target);
    this.sway = 0;
    this.put(this.camera, this.now);
    this.camera.updateMatrixWorld(true);
  }

  /** At once to its home (for a picture). */
  settle(): void {
    this.set({ bearing: this.homeBearing, height: this.homeHeight, distance: this.homeAt() / this.fitDistance, target: [this.home.x, this.home.y, this.home.z] }, false);
  }

  /** Where the fight is: left to itself the camera leans that way. */
  watch(point: Vector3): void {
    this.attend.copy(point);
  }

  /**
   * The units an auto-battle leads for the player, or null (some picked, or the player's own orders: where it looks after
   * them it stays, for a pick must not swing the view off the unit picked). Left to itself the camera goes
   * after them when the last of them has left its view, and home again once that view has them all (ROADMAP R499;
   * critic run 102: a hero alone was driven off and left an empty field).
   */
  follow(units: readonly { x: number; z: number }[] | null): void {
    this.led = units;
  }

  /** Where the camera left to itself looks: by its home, leaning to the fight, or after the units that left that view. */
  private lookAt(): void {
    this.want.target.lerpVectors(this.home, this.attend, LEAN);
    const units = this.led;
    // Held, or none left: it stays where they were.
    if (units && units.length > 0) {
      const inView = this.seen(this.want, units);
      if (this.after ? inView === units.length : inView > 0) this.after = null;
      else {
        // The one nearest their middle, so that it is one of them that is looked at.
        const mx = units.reduce((sum, u) => sum + u.x, 0) / units.length;
        const mz = units.reduce((sum, u) => sum + u.z, 0) / units.length;
        const far = (u: { x: number; z: number }): number => Math.hypot(u.x - mx, u.z - mz);
        const u = units.reduce((best, v) => (far(v) < far(best) ? v : best));
        this.after = (this.after ?? new Vector3()).set(u.x, EYE, u.z);
      }
    }
    if (this.after) this.want.target.copy(this.after);
  }

  /**
   * The view opens from high over the field, looking almost straight down, as a map seen from above ends, and
   * stays there until `descend`. Called before the first frame.
   */
  fromAbove(): void {
    this.aloft = true;
    this.waits = true;
    this.now.height = ALOFT_HEIGHT;
  }

  /**
   * It takes over from the game's map and comes down to its home view (ROADMAP R395): from the height where a ball of
   * `ballUnits` across is as wide on the page as the map's (no closer than home, no farther than where it waited), the
   * enemy's side of the field where the enemy is on the map, north up. With nothing told it comes from where it waited.
   * `armies`: the two sides' units. It takes over looking down on the place among them from which the most of the
   * side seen least is in view, where that is more than over its home: the enemy's line is seen before it settles
   * behind the player's (ROADMAP R404), and one division among five is not left with a third of itself and half of
   * them (R409; critic run 101). It goes no farther off for it.
   */
  descend(map: BattleHandover | null = null, ballUnits = 1, armies: readonly (readonly { x: number; z: number }[])[] = []): void {
    this.waits = false;
    if (map) {
      const off = (ballUnits * this.viewport[0]) / (2 * Math.tan(MathUtils.degToRad(FOV) / 2) * map.ballPx);
      this.now.distance = Math.min(this.fitDistance * ALOFT_DISTANCE, Math.max(this.homeAt(), off));
      // The field's east is the enemy's side: on the page it points the way the enemy lies on the map.
      const bearing = map.facing ? Math.atan2(map.facing[1], map.facing[0]) : this.homeBearing;
      this.now.bearing = this.homeBearing + Math.atan2(Math.sin(bearing - this.homeBearing), Math.cos(bearing - this.homeBearing));
    }
    let longer = 0;
    const sides = armies.filter((a) => a.length > 0);
    if (map && sides.length > 1) {
      // Where most of each side can be in view, by the share of the side seen least. Where not (a short view shows a
      // strip of the field a dozen units deep from as close as the map's balls are wide), by the share of the last
      // side, the enemy's: the player's own line is where the camera is going. Then by how many units in all.
      const score = (target: Vector3): number => {
        const seen = sides.map((a) => this.seen({ ...this.now, target }, a));
        const shares = seen.map((n, i) => n / sides[i]!.length);
        const least = Math.min(...shares);
        return (least > OVER_MOST ? 2000 + least * 1000 : shares[shares.length - 1]! * 1000) + seen.reduce((sum, n) => sum + n, 0);
      };
      const all = sides.flat();
      const lo = { x: Math.min(...all.map((u) => u.x)), z: Math.min(...all.map((u) => u.z)) };
      const hi = { x: Math.max(...all.map((u) => u.x)), z: Math.max(...all.map((u) => u.z)) };
      let best = score(this.now.target);
      let there: Vector3 | null = null;
      for (let i = 0; i <= OVER_GRID; i++) {
        for (let j = 0; j <= OVER_GRID; j++) {
          const x = lo.x + ((hi.x - lo.x) * i) / OVER_GRID;
          const z = lo.z + ((hi.z - lo.z) * j) / OVER_GRID;
          const at = new Vector3(x, this.surface(x, z) + EYE, z);
          const s = score(at);
          if (s > best) {
            best = s;
            there = at;
          }
        }
      }
      if (there) {
        this.now.target.copy(there);
        longer = OVER_S;
      }
    }
    this.tookOver = { ...this.now, target: this.now.target.clone() };
    const way = Math.abs(Math.log(this.now.distance / this.want.distance)) + 0.4 * Math.abs(this.now.bearing - this.want.bearing);
    this.moving = { from: { ...this.tookOver, target: this.now.target.clone() }, to: null, t: 0, of: Math.min(DESCENT_MOST, DESCENT_LEAST + 0.7 * way) + longer };
  }

  /** How many of `points` are in sight from a view, between the page's bars. */
  private seen(view: View, points: readonly { x: number; z: number }[]): number {
    const p = this.probe;
    p.aspect = this.camera.aspect;
    p.updateProjectionMatrix();
    this.put(p, view);
    p.updateMatrixWorld(true);
    const [heightPx, topPx, bottomPx] = this.viewport;
    const topBar = Math.min(0.3, topPx / Math.max(1, heightPx)) * 2;
    const bottomBar = Math.min(0.3, bottomPx / Math.max(1, heightPx)) * 2;
    const at = new Vector3();
    let n = 0;
    for (const k of points) {
      at.set(k.x, this.surface(k.x, k.z) + 0.6, k.z).project(p);
      if (at.z <= 1 && Math.abs(at.x) <= KEEP_EDGE && at.y <= 1 - topBar && at.y >= -1 + bottomBar) n++;
    }
    return n;
  }

  /** `draw` with the camera at its home view, and back: what only that view shows is ready before it is seen (R396). */
  atHome(draw: () => void): void {
    this.put(this.camera, { ...this.want, target: this.want.target });
    this.camera.updateMatrixWorld(true);
    draw();
    this.put(this.camera, this.now);
    this.camera.updateMatrixWorld(true);
  }

  /** How wide a ball `ballUnits` across is on the page in the home view, px. */
  homeBallPx(ballUnits: number): number {
    return (ballUnits * this.viewport[0]) / (2 * Math.tan(MathUtils.degToRad(FOV) / 2) * this.homeAt());
  }

  /** Where it took over from the map: its bearing and how wide a ball `ballUnits` across was there, px (tests). */
  tookOverAt(ballUnits: number): { bearing: number; ballPx: number } | null {
    const v = this.tookOver;
    return v && { bearing: v.bearing, ballPx: (ballUnits * this.viewport[0]) / (2 * Math.tan(MathUtils.degToRad(FOV) / 2) * v.distance) };
  }

  /**
   * How much the camera is still the map's (R456): 1 while it waits aloft for the map, where it took over and while
   * the clouds over it part (`CLOUDS_PART_S`), then falling to 0 by the end of its way down to the battle; rising again
   * on its way back up. The water is the map's printed sea by it.
   */
  mapShare(): number {
    if (this.waits) return 1;
    const m = this.moving;
    if (!m) return 0;
    return m.to ? m.t / m.of : 1 - MathUtils.smoothstep(m.t, CLOUDS_PART_S, Math.max(CLOUDS_PART_S + 0.8, m.of));
  }

  /** Back up to where it took over from the map: the battle is left. */
  rise(): void {
    if (!this.tookOver) return;
    const to = this.tookOver;
    // By the shorter way round.
    const round = Math.round((this.now.bearing - to.bearing) / (Math.PI * 2)) * Math.PI * 2;
    this.held = false;
    this.moving = { from: { ...this.now, target: this.now.target.clone() }, to: { ...to, bearing: to.bearing + round, target: to.target.clone() }, t: 0, of: RISE_S };
  }

  update(dt: number): void {
    this.seconds += dt;
    if (!this.own) this.lookAt();
    // The point looked at lies on the ground.
    this.want.target.y = this.surface(this.want.target.x, this.want.target.z) + EYE;
    // A hand on the camera ends its way down, not its way out.
    if (this.moving && !this.moving.to && !this.opening) this.moving = null;
    if (this.moving) {
      const m = this.moving;
      m.t = Math.min(m.of, m.t + dt);
      const to = m.to ?? this.want;
      const p = m.t / m.of;
      // It is under way from the first moment, as the map's camera was, and lands softly.
      const e = 0.3 * p * (2 - p) + 0.7 * p * p * (3 - 2 * p);
      this.now.bearing = m.from.bearing + (to.bearing - m.from.bearing) * e;
      this.now.height = m.from.height + (to.height - m.from.height) * e;
      // Even steps of the size on the page.
      this.now.distance = m.from.distance * Math.pow(to.distance / m.from.distance, e);
      // On the way down what it looks at is home before it is close (R404): the player's line stays in view.
      this.now.target.lerpVectors(m.from.target, to.target, m.to ? e : MathUtils.smoothstep(p, 0, TARGET_BY));
      if (p >= 1 && !m.to) {
        this.moving = null;
        this.opening = false;
      }
    } else {
      const k = this.waits ? 0 : 1 - Math.exp(-(this.opening ? RATE_OPENING : RATE) * dt);
      this.now.bearing += (this.want.bearing - this.now.bearing) * k;
      this.now.height += (this.want.height - this.now.height) * k;
      this.now.distance += (this.want.distance - this.now.distance) * k;
      this.now.target.lerp(this.want.target, k);
    }
    if (this.opening && !this.waits && !this.moving && Math.abs(this.now.height - this.want.height) < 0.01 && Math.abs(this.now.bearing - this.want.bearing) < 0.01) this.opening = false;
    const still = this.held || !this.floats;
    this.sway += ((still ? 0 : 1) - this.sway) * (1 - Math.exp(-(still ? 8 : 0.8) * dt));
    const t = this.seconds;
    const s = this.sway;
    this.put(this.camera, {
      bearing: this.now.bearing + s * 0.04 * Math.sin(t * 0.23),
      height: this.now.height + s * 0.012 * Math.sin(t * 0.31 + 1.3),
      distance: this.now.distance * (1 + s * 0.012 * Math.sin(t * 0.19 + 0.6)),
      target: _target.copy(this.now.target).setY(this.now.target.y + s * 0.06 * Math.sin(t * 0.47)),
    });
    this.camera.updateMatrixWorld(true);
  }

  /** The ray under a point of the view, each of `x` and `y` from -1 to 1. */
  ray(x: number, y: number): Ray {
    this.raycaster.setFromCamera(_point.set(x, y), this.camera);
    return this.raycaster.ray;
  }

  /** The view as it is, for the page's own account of itself. */
  view(): { bearing: number; height: number; distance: number; fit: number; target: [number, number, number] } {
    return { bearing: this.now.bearing, height: this.now.height, distance: this.now.distance, fit: this.fitDistance, target: [this.now.target.x, this.now.target.y, this.now.target.z] };
  }
}

const _target = new Vector3();
const _point = new Vector2();
