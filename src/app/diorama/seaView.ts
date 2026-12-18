/**
 * The sea as it is seen (ADR-1293): the water, and each ship of a battle at sea: its model, its nation's flag on
 * the ball that sails it (turned to whoever looks), its guns laid on what it fires at, its wake, what it has
 * taken over it, and its going down. Reads the battle; changes nothing of it.
 */
import {
  AnimationMixer, type AnimationAction, BackSide, CircleGeometry, LoopOnce, LoopRepeat, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, type Object3D, type PerspectiveCamera, PlaneGeometry, type Ray, RingGeometry, ShaderMaterial, SphereGeometry,
  Sprite, SpriteMaterial, UniformsLib, UniformsUtils, Vector3,
} from 'three';
import { flagSkin, isMesh, lookOf, type Models } from './assets';
import { paintSky, skyMaterial } from './nature';
import { afloat, type SeaBattle, type Ship, shipOf } from './seaBattle';
import { SEA_D, SEA_W, SHIP_MODEL } from './seaRules';

/** The two sides' colours: the page's west and east. */
export const SIDE_COLOUR = [0x3d8bff, 0xf0483e] as const;
/** Seconds a ship takes to go down. */
const SINKS = 5;

const linear = (hex: string): Color => new Color(hex);

/** The water: bands of blue that move, white where a crest breaks, into the haze far off. */
function waterMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    fog: true,
    uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uDeep: { value: linear('#1f6fb4') }, uMid: { value: linear('#2f8fd0') }, uLight: { value: linear('#59b4e6') }, uFoam: { value: linear('#eaf6ff') }, uDim: { value: 1 } }]),
    vertexShader: /* glsl */ `
#include <fog_pars_vertex>
varying vec2 vAt;
void main() {
	vec4 world = modelMatrix * vec4( position, 1.0 );
	vAt = world.xz;
	vec4 mvPosition = viewMatrix * world;
	gl_Position = projectionMatrix * mvPosition;
	#include <fog_vertex>
}
`,
    fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uDim;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uLight;
uniform vec3 uFoam;
varying vec2 vAt;
#include <fog_pars_fragment>
float wave( vec2 p, float t ) {
	return sin( p.x * 0.9 + t * 0.7 + 1.3 * sin( p.y * 0.6 + t * 0.3 ) ) * sin( p.y * 1.1 - t * 0.5 + 1.1 * sin( p.x * 0.5 - t * 0.2 ) );
}
void main() {
	float w = 0.5 * wave( vAt * 0.55, uTime ) + 0.3 * wave( vAt * 1.4 + 7.0, uTime * 1.3 ) + 0.4 * wave( vAt * 0.17 + 3.0, uTime * 0.6 );
	vec3 col = w < -0.25 ? uDeep : w < 0.42 ? uMid : uLight;
	col = mix( col, uFoam, step( 0.8, w ) * 0.75 );
	gl_FragColor = vec4( col * uDim, 1.0 );
	#include <colorspace_fragment>
	#include <fog_fragment>
}
`,
  });
}

interface Seen {
  ship: Ship;
  root: Group;
  model: Object3D;
  crew: Object3D | null;
  turrets: { node: Object3D; rest: number }[];
  ring: Mesh;
  halo: Mesh;
  wake: Mesh;
  bar: Sprite;
  fill: Sprite;
  /** Where it is drawn: eased to where it is. */
  x: number;
  z: number;
  yaw: number;
  /** Seconds since it went under; -1: afloat. */
  sunk: number;
  high: number;
  /** A hero's clips (ADR-1338): none for any other ship, which the page alone moves. */
  mixer: AnimationMixer | null;
  actions: Map<string, AnimationAction>;
  /** The clip last asked once. */
  shot: string;
}

const RING = new RingGeometry(0.86, 1, 40);
RING.rotateX(-Math.PI / 2);
const DISC = new CircleGeometry(1, 24);
DISC.rotateX(-Math.PI / 2);
const WAKE = new PlaneGeometry(1, 1);
WAKE.rotateX(-Math.PI / 2);
WAKE.translate(-0.5, 0, 0);

export class SeaView {
  readonly group = new Group();
  private readonly water: Mesh;
  private readonly sky: Mesh;
  private readonly seen: Seen[] = [];
  private readonly torpedoes = new Map<number, Mesh>();
  private readonly v = new Vector3();
  /** What each ship last fired at: its guns stay on it. */
  private readonly aimedAt = new Map<number, number>();

  constructor(models: Models, battle: SeaBattle) {
    this.water = new Mesh(new PlaneGeometry(1800, 1800), waterMaterial());
    this.water.rotation.x = -Math.PI / 2;
    this.water.receiveShadow = false;
    this.sky = new Mesh(new SphereGeometry(700, 24, 12), skyMaterial());
    (this.sky.material as ShaderMaterial).side = BackSide;
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    // The field's edge: a faint line on the water.
    const edge = new Mesh(new PlaneGeometry(SEA_W, SEA_D), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.045, depthWrite: false }));
    edge.rotation.x = -Math.PI / 2;
    edge.position.y = 0.01;
    this.group.add(this.sky, this.water, edge);
    for (const ship of battle.ships) {
      const fleet = battle.fleets[ship.fleet]!;
      const source = lookOf(models, ship.rule.model, SHIP_MODEL[ship.rule.cls]);
      const model = source.scene.clone(true);
      const skin = flagSkin(fleet.nation, source.info.flag ?? [0, 1]);
      const turrets: Seen['turrets'] = [];
      let crew: Object3D | null = null;
      model.traverse((o) => {
        if (isMesh(o) && (o.material as { name?: string }).name === 'Flag') o.material = skin;
        if (/^Turret\d/.test(o.name)) turrets.push({ node: o, rest: o.rotation.y });
        if (o.name === 'Crew') crew = o;
      });
      const root = new Group();
      root.add(model);
      const half = ship.rule.length / 2;
      const ring = new Mesh(RING, new MeshBasicMaterial({ color: 0xffd23e, transparent: true, opacity: 0.95, depthWrite: false }));
      ring.scale.set(half + 0.25, 1, half * 0.5 + 0.25);
      ring.position.y = 0.03;
      ring.visible = false;
      const halo = new Mesh(DISC, new MeshBasicMaterial({ color: SIDE_COLOUR[ship.side], transparent: true, opacity: 0.3, depthWrite: false }));
      halo.scale.set(half + 0.12, 1, half * 0.42 + 0.1);
      halo.position.y = 0.02;
      const wake = new Mesh(WAKE, new MeshBasicMaterial({ color: 0xf3fbff, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }));
      wake.position.set(-half * 0.8, 0.025, 0);
      const high = (source.info.top ?? 1) + 0.35;
      const bar = new Sprite(new SpriteMaterial({ color: 0x1b1b1f, depthTest: false }));
      const fill = new Sprite(new SpriteMaterial({ color: 0x57d163, depthTest: false }));
      bar.renderOrder = 20;
      fill.renderOrder = 21;
      root.add(ring, halo, wake);
      this.group.add(root, bar, fill);
      // A hero's own clips: at rest it plays Idle, each ship on its own beat; the others are played once, when asked.
      const actions = new Map<string, AnimationAction>();
      const mixer = source.clips.length > 0 ? new AnimationMixer(model) : null;
      if (mixer) {
        for (const clip of source.clips) {
          const a = mixer.clipAction(clip);
          const loops = clip.name === 'Idle';
          a.setLoop(loops ? LoopRepeat : LoopOnce, loops ? Infinity : 1);
          a.clampWhenFinished = clip.name === 'Sink';
          if (loops) {
            a.time = ((ship.id * 0.618) % 1) * clip.duration;
            a.play();
          }
          actions.set(clip.name, a);
        }
      }
      this.seen.push({ ship, root, model, crew, turrets, ring, halo, wake, bar, fill, x: ship.x, z: ship.y, yaw: ship.heading, sunk: -1, high, mixer, actions, shot: '' });
    }
  }

  /** The sky's colours and the water's light, by the weather's look. */
  dress(sky: { zenith: string; mid: string; horizon: string; glow: string }, light: number): void {
    paintSky(this.sky.material as ShaderMaterial, sky);
    (this.water.material as ShaderMaterial).uniforms['uDim']!.value = Math.min(1, 0.35 + 0.65 * light);
  }

  /** Where a ship is drawn: its middle on the water (`up`: so far above it). */
  at(id: number, up = 0, into = new Vector3()): Vector3 {
    const s = this.seen[id - 1]!;
    return into.set(s.x, up, s.z);
  }
  /** How high a ship stands: its ball's crown. */
  highOf(id: number): number {
    return this.seen[id - 1]!.high - 0.35;
  }

  /** Plays a hero's clip once from its start (`Fire` at a salvo, `Hit` as it is struck); nothing for a ship with none. */
  private once(id: number, name: string): void {
    const s = this.seen[id - 1];
    const a = s?.actions.get(name);
    if (!a || s!.sunk >= 0) return;
    a.reset().play();
    s!.shot = name;
  }
  fired(id: number): void {
    this.once(id, 'Fire');
  }
  struck(id: number): void {
    this.once(id, 'Hit');
  }
  /** The clip a ship is in, for the page's hook: '' for a ship with none. */
  playing(id: number): string {
    const s = this.seen[id - 1];
    if (!s?.mixer) return '';
    if (s.sunk >= 0 && s.actions.has('Sink')) return 'Sink';
    return s.actions.get(s.shot)?.isRunning() ? s.shot : 'Idle';
  }

  /** The ship under a ray: the nearest whose length the ray passes within, by its model's breadth; 0 for none. */
  pick(ray: Ray, pass: (s: Ship) => boolean = () => true): number {
    let best = 0;
    let bd = Infinity;
    for (const s of this.seen) {
      if (!afloat(s.ship) || !pass(s.ship)) continue;
      this.v.set(s.x, s.high * 0.35, s.z);
      const d = ray.distanceToPoint(this.v);
      const reach = Math.max(0.7, s.ship.rule.length * 0.42);
      if (d < reach && d < bd) [best, bd] = [s.ship.id, d];
    }
    return best;
  }

  /** Where a ray meets the water, or null: it does not, or beyond the field. */
  waterUnder(ray: Ray, past = 2): Vector3 | null {
    if (ray.direction.y >= -1e-4) return null;
    const t = -ray.origin.y / ray.direction.y;
    const p = new Vector3().copy(ray.origin).addScaledVector(ray.direction, t);
    if (Math.abs(p.x) > SEA_W / 2 + past || Math.abs(p.z) > SEA_D / 2 + past) return null;
    p.x = Math.max(-SEA_W / 2 + 1, Math.min(SEA_W / 2 - 1, p.x));
    p.z = Math.max(-SEA_D / 2 + 1, Math.min(SEA_D / 2 - 1, p.z));
    return p;
  }

  /** The ships of a side within a box of the view (each corner −1 to 1). */
  within(camera: PerspectiveCamera, x0: number, y0: number, x1: number, y1: number, side: number): number[] {
    const out: number[] = [];
    for (const s of this.seen) {
      if (s.ship.side !== side || !afloat(s.ship)) continue;
      this.v.set(s.x, 0.2, s.z).project(camera);
      if (this.v.z < 1 && this.v.x >= Math.min(x0, x1) && this.v.x <= Math.max(x0, x1) && this.v.y >= Math.min(y0, y1) && this.v.y <= Math.max(y0, y1)) out.push(s.ship.id);
    }
    return out;
  }

  update(battle: SeaBattle, dt: number, seconds: number, camera: PerspectiveCamera, selected: ReadonlySet<number>, hover: number, aimed: ReadonlySet<number>): void {
    (this.water.material as ShaderMaterial).uniforms['uTime']!.value = seconds;
    this.sky.position.copy(camera.position);
    const k = 1 - Math.exp(-6 * dt);
    for (const s of this.seen) {
      const ship = s.ship;
      if (ship.out === 'left') {
        s.root.visible = s.bar.visible = s.fill.visible = false;
        continue;
      }
      s.mixer?.update(dt);
      s.x += (ship.x - s.x) * k;
      s.z += (ship.y - s.z) * k;
      let turn = ship.heading - s.yaw;
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
      s.yaw += turn * k;
      const under = ship.rule.cls === 'ss' ? -0.02 : 0;
      if (ship.out === 'sunk') {
        // A hero goes down its own way (its `Sink`, as long as the page takes to lower it); another heels and settles by the page's hand.
        const own = s.actions.get('Sink');
        if (s.sunk < 0 && own) {
          for (const [name, a] of s.actions) if (name !== 'Sink') a.stop();
          own.reset().play();
        }
        s.sunk = s.sunk < 0 ? 0 : s.sunk + dt;
        const t = Math.min(1, s.sunk / SINKS);
        s.root.position.set(s.x, under - t * t * (s.high + 0.6), s.z);
        s.root.rotation.set(0, -s.yaw, 0);
        if (own) s.model.rotation.set(0, 0, 0);
        else s.model.rotation.set(0.9 * t, 0, 0.35 * t);
        s.ring.visible = s.halo.visible = s.wake.visible = s.bar.visible = s.fill.visible = false;
        s.root.visible = t < 1;
        continue;
      }
      const sway = ship.id * 1.7;
      s.root.position.set(s.x, under + 0.025 * Math.sin(seconds * 1.3 + sway), s.z);
      s.root.rotation.set(0, -s.yaw, 0);
      s.model.rotation.set(0.035 * Math.sin(seconds * 1.1 + sway), 0, 0.02 * Math.sin(seconds * 0.9 + sway * 0.7));
      // The ball looks at whoever looks at it.
      if (s.crew) s.crew.rotation.y = Math.atan2(camera.position.x - s.x, camera.position.z - s.z) + s.yaw;
      // Its guns on its target, or fore and aft.
      const t = shipOf(battle, this.aimedAt.get(ship.id) ?? 0);
      for (const g of s.turrets) {
        let want = g.rest;
        if (t && afloat(t)) want = -(Math.atan2(t.y - ship.y, t.x - ship.x) - s.yaw);
        let d = want - g.node.rotation.y;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        g.node.rotation.y += d * Math.min(1, 4 * dt);
      }
      const top = ship.rule.kmh / 60;
      const pace = top > 0 ? Math.min(1, ship.speed / top) : 0;
      (s.wake.material as MeshBasicMaterial).opacity = 0.5 * pace;
      s.wake.scale.set(ship.rule.length * (0.5 + 1.1 * pace), 1, ship.rule.length * 0.2 * (0.6 + 0.6 * pace));
      s.ring.visible = selected.has(ship.id) || hover === ship.id || aimed.has(ship.id);
      (s.ring.material as MeshBasicMaterial).color.setHex(aimed.has(ship.id) ? 0xff5a4a : selected.has(ship.id) ? 0xffd23e : 0xffffff);
      // What it has left: shown once it is hit, or picked.
      const share = Math.max(0, ship.hp / ship.rule.hp);
      const show = share < 0.995 || s.ring.visible;
      s.bar.visible = s.fill.visible = show;
      if (show) {
        const far = camera.position.distanceTo(s.root.position);
        // As wide on the page from wherever it is seen, but no wider than its ship from afar: a line of destroyers' bars is not one bar.
        const wide = Math.min(0.045 * far, Math.max(ship.rule.length * 0.75, 0.016 * far));
        const high = 0.007 * far;
        s.bar.position.set(s.x, s.high, s.z);
        s.fill.position.copy(s.bar.position);
        s.bar.scale.set(wide + high * 0.5, high * 1.5, 1);
        const f = Math.max(0.02, share);
        s.fill.scale.set(wide * f, high, 1);
        s.fill.center.set(0.5 / f, 0.5);
        (s.fill.material as SpriteMaterial).color.setHex(share > 0.6 ? 0x57d163 : share > 0.3 ? 0xf2c230 : 0xef5148);
      }
    }
    // Torpedoes: a white streak under way.
    const live = new Set<number>();
    for (const t of battle.torpedoes) {
      live.add(t.id);
      let m = this.torpedoes.get(t.id);
      if (!m) {
        m = new Mesh(WAKE, new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, side: DoubleSide }));
        m.position.set(t.x, 0.03, t.y);
        this.torpedoes.set(t.id, m);
        this.group.add(m);
      }
      const to = shipOf(battle, t.to);
      m.position.x += (t.x - m.position.x) * k;
      m.position.z += (t.y - m.position.z) * k;
      if (to) m.rotation.y = -Math.atan2(to.y - t.y, to.x - t.x);
      m.scale.set(1.5, 1, 0.09);
    }
    for (const [id, m] of this.torpedoes) {
      if (live.has(id)) continue;
      m.removeFromParent();
      (m.material as MeshBasicMaterial).dispose();
      this.torpedoes.delete(id);
    }
  }

  aim(from: number, to: number): void {
    this.aimedAt.set(from, to);
  }

  dispose(): void {
    this.group.removeFromParent();
  }
}
