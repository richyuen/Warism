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

/** What the water's light is cut to by the weather: one value, for the water, the wakes and the foam at the hulls. */
const DIM = { value: 1 };
const TIME = { value: 0 };

/**
 * The water (ROADMAP R430): a toon sea. Flat blues in two or three tones that the swell moves, and thin white lines
 * of foam that drift and break, as the crests of a drawn sea do: the edges of a moving cell pattern, shown only where
 * a slow patch passes. Drawn by the shader alone: no picture is read. The lines are as wide as a pixel at the least
 * and go out far off, where they would shimmer.
 */
function waterMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    fog: true,
    uniforms: { ...UniformsUtils.merge([UniformsLib.fog, { uDeep: { value: linear('#1563b0') }, uMid: { value: linear('#1f7ccc') }, uLight: { value: linear('#3d98de') }, uFoam: { value: linear('#f2fbff') } }]), uTime: TIME, uDim: DIM },
    vertexShader: /* glsl */ `
#include <fog_pars_vertex>
varying vec2 vAt;
varying float vFar;
void main() {
	vec4 world = modelMatrix * vec4( position, 1.0 );
	vAt = world.xz;
	vFar = distance( world.xyz, cameraPosition );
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
varying float vFar;
#include <fog_pars_fragment>
vec2 hash2( vec2 p ) {
	p = vec2( dot( p, vec2( 127.1, 311.7 ) ), dot( p, vec2( 269.5, 183.3 ) ) );
	return fract( sin( p ) * 43758.5453 );
}
// How far from the nearest edge of a pattern of cells whose middles drift.
float edge( vec2 x, float t ) {
	vec2 n = floor( x );
	vec2 f = fract( x );
	float f1 = 8.0;
	float f2 = 8.0;
	for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) {
		vec2 g = vec2( float( i ), float( j ) );
		vec2 o = 0.5 + 0.38 * sin( t + 6.2831 * hash2( n + g ) );
		vec2 r = g + o - f;
		float d = dot( r, r );
		if ( d < f1 ) { f2 = f1; f1 = d; } else if ( d < f2 ) f2 = d;
	}
	return sqrt( f2 ) - sqrt( f1 );
}
float swell( vec2 p, float t ) {
	return sin( p.x * 0.9 + t * 0.7 + 1.3 * sin( p.y * 0.6 + t * 0.3 ) ) * sin( p.y * 1.1 - t * 0.5 + 1.1 * sin( p.x * 0.5 - t * 0.2 ) );
}
// A line of foam along the edges, a pixel wide at the least, only where the slow patch 'on' passes.
float foam( vec2 x, float t, float wide, float on ) {
	float e = edge( x, t );
	float aa = fwidth( e ) + 0.0001;
	return ( 1.0 - smoothstep( wide, wide + aa, e ) ) * on * clamp( wide / aa, 0.0, 1.0 );
}
void main() {
	float t = uTime;
	float w = 0.6 * swell( vAt * 0.11 + 3.0, t * 0.5 ) + 0.4 * swell( vAt * 0.31, t * 0.8 );
	// The tones: flat, with a soft step between them so that no band crawls.
	float aw = fwidth( w ) + 0.002;
	vec3 col = mix( uDeep, uMid, smoothstep( -0.22 - aw, -0.22 + aw, w ) );
	col = mix( col, uLight, smoothstep( 0.4 - aw, 0.4 + aw, w ) );
	// The foam: the swell carries the pattern a little, and each line shows where the water is high.
	vec2 drift = vec2( 0.35, 0.12 ) * t;
	// Bent, so that no edge is straight: a wide bend and a quick one.
	vec2 bend = 0.5 * vec2( sin( vAt.y * 0.23 + t * 0.4 ), sin( vAt.x * 0.19 - t * 0.3 ) ) + 0.55 * vec2( sin( vAt.y * 1.1 + t * 0.6 + 2.0 * sin( vAt.x * 0.4 ) ), sin( vAt.x * 0.95 - t * 0.5 + 2.0 * sin( vAt.y * 0.45 ) ) );
	// Short strokes, not a net: each edge shows only where a quick patch of its own passes, on the higher water.
	// (The camera stands far off and looks through a long lens: the battle is some hundreds of units from it.)
	float near = 1.0 - smoothstep( 450.0, 900.0, vFar );
	float mid = 1.0 - smoothstep( 1300.0, 2400.0, vFar );
	float high = smoothstep( -0.3, 0.1, w );
	float onMid = smoothstep( 0.12, 0.3, swell( vAt * 0.33 + 2.0, t * 0.45 ) ) * high;
	float onNear = smoothstep( 0.2, 0.4, swell( vAt * 0.8 + 9.0, t * 0.7 ) );
	float line = foam( ( vAt + 2.0 * bend - drift * 1.7 ) * 0.3 + 5.0, t * 0.3, 0.06, onMid ) * mid;
	line = max( line, foam( ( vAt + bend + drift ) * 0.8, t * 0.55, 0.07, onNear ) * near );
	col = mix( col, uFoam, 0.85 * line );
	gl_FragColor = vec4( col * uDim, 1.0 );
	#include <colorspace_fragment>
	#include <fog_fragment>
}
`,
  });
}

/** A ship's wake (R430): two arms of foam that open behind it and a churned streak between, flat white, by its pace. */
function wakeMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { uTime: TIME, uDim: DIM, uPace: { value: 0 }, uFoam: { value: linear('#f2fbff') } },
    vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`,
    fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uDim;
uniform float uPace;
uniform vec3 uFoam;
varying vec2 vUv;
void main() {
	// 'u': 0 at the stern, 1 at the wake's end. 'v': 0 on its middle, 1 at its side.
	float u = 1.0 - vUv.x;
	float v = abs( vUv.y - 0.5 ) * 2.0;
	float arm = 1.0 - smoothstep( 0.07, 0.13 + 0.05 * u, abs( v - ( 0.14 + 0.72 * u ) ) );
	float beat = 0.5 + 0.5 * sin( u * 26.0 + uTime * 5.0 + 3.0 * sin( v * 9.0 ) );
	float churn = ( 1.0 - smoothstep( 0.0, 0.1 + 0.25 * u, v ) ) * step( 0.35 + 0.5 * u, beat );
	float a = max( arm * ( 1.0 - smoothstep( 0.55, 1.0, u ) ), churn * ( 1.0 - smoothstep( 0.3, 0.9, u ) ) );
	a *= smoothstep( 0.0, 0.04, u ) * uPace;
	if ( a < 0.02 ) discard;
	gl_FragColor = vec4( uFoam * uDim, 0.85 * a );
	#include <colorspace_fragment>
}
`,
  });
}

/** The foam where a hull meets the water (R430): a ragged white rim about the ship, that moves. One for all ships. */
const HULL_FOAM = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uTime: TIME, uDim: DIM, uFoam: { value: linear('#f2fbff') } },
  vertexShader: /* glsl */ `
varying vec2 vUv;
varying float vBeat;
void main() {
	vUv = uv;
	vBeat = modelMatrix[ 3 ].x * 1.7 + modelMatrix[ 3 ].z * 2.3;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}
`,
  fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uDim;
uniform vec3 uFoam;
varying vec2 vUv;
varying float vBeat;
void main() {
	vec2 p = ( vUv - 0.5 ) * 2.0;
	float r = length( p );
	float at = atan( p.y, p.x );
	float rag = 0.05 * sin( at * 7.0 + uTime * 1.6 + vBeat ) + 0.035 * sin( at * 13.0 - uTime * 2.3 + vBeat );
	float a = smoothstep( 0.66 + rag, 0.7 + rag, r ) * ( 1.0 - smoothstep( 0.86 + rag, 0.9 + rag, r ) );
	if ( a < 0.02 ) discard;
	gl_FragColor = vec4( uFoam * uDim, 0.8 * a );
	#include <colorspace_fragment>
}
`,
});

interface Seen {
  ship: Ship;
  root: Group;
  model: Object3D;
  crew: Object3D | null;
  turrets: { node: Object3D; rest: number }[];
  ring: Mesh;
  halo: Mesh;
  wake: Mesh;
  foam: Mesh;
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

  constructor(private readonly models: Models, battle: SeaBattle) {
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
    for (const ship of battle.ships) this.add(battle, ship);
  }

  /** A ship more to draw: each the battle began with, and one God Mode set down (ROADMAP R431). */
  add(battle: SeaBattle, ship: Ship): void {
    {
      const fleet = battle.fleets[ship.fleet]!;
      const source = lookOf(this.models, ship.rule.model, SHIP_MODEL[ship.rule.cls]);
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
      const wake = new Mesh(WAKE, wakeMaterial());
      wake.position.set(-half * 0.8, 0.025, 0);
      const foam = new Mesh(DISC, HULL_FOAM);
      foam.scale.set(half + 0.5, 1, half * 0.42 + 0.42);
      foam.position.y = 0.012;
      foam.visible = ship.rule.cls !== 'ss';
      const high = (source.info.top ?? 1) + 0.35;
      const bar = new Sprite(new SpriteMaterial({ color: 0x1b1b1f, depthTest: false }));
      const fill = new Sprite(new SpriteMaterial({ color: 0x57d163, depthTest: false }));
      bar.renderOrder = 20;
      fill.renderOrder = 21;
      root.add(ring, halo, wake, foam);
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
      this.seen.push({ ship, root, model, crew, turrets, ring, halo, wake, foam, bar, fill, x: ship.x, z: ship.y, yaw: ship.heading, sunk: -1, high, mixer, actions, shot: '' });
    }
  }

  /** The sky's colours and the water's light, by the weather's look. */
  dress(sky: { zenith: string; mid: string; horizon: string; glow: string }, light: number): void {
    paintSky(this.sky.material as ShaderMaterial, sky);
    DIM.value = Math.min(1, 0.35 + 0.65 * light);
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
    TIME.value = seconds;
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
        s.ring.visible = s.halo.visible = s.wake.visible = s.foam.visible = s.bar.visible = s.fill.visible = false;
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
      (s.wake.material as ShaderMaterial).uniforms['uPace']!.value = pace;
      s.wake.scale.set(ship.rule.length * (0.8 + 1.4 * pace), 1, ship.rule.length * 0.5 * (0.6 + 0.6 * pace));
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
