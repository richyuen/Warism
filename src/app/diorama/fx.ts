/**
 * What flies and bursts over the field (ADR-1265): shots in the air, as long as the battle's clock has them
 * there, and the page's own short-lived marks of what the battle tells: a flash at a muzzle, a burst where a
 * shell lands, dust, sparks off armour, a figure for men lost.
 *
 * And the smoke of black powder (ROADMAP R560): a bank of it before each line that has fired, slow to go, all drifting the way the
 * wind goes. A volley leaves a few blobs of it for some seconds and there are forty volleys a second in a large battle, so it is drawn
 * as one thing (`Smoke`): the blobs are its instances, and each thins by growing smaller.
 */
import {
  BoxGeometry, CanvasTexture, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, OctahedronGeometry, Quaternion,
  RingGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type BufferGeometry, type Object3D,
} from 'three';

interface Item {
  node: Object3D;
  /** Steps it; false once it is done. */
  step(dt: number, hour: number): boolean;
  /** Its own material, where it has one to let go. */
  material?: { dispose(): void };
}

const BLOB = new IcosahedronGeometry(1, 1);
const SPIKE = new OctahedronGeometry(1, 0);
const STREAK = new BoxGeometry(1, 1, 1);
const SHOCK = new RingGeometry(0.72, 1, 28).rotateX(-Math.PI / 2);
const UP = new Vector3(0, 1, 0);
const ease = (t: number): number => 1 - (1 - t) * (1 - t);

const texts = new Map<string, { map: CanvasTexture; aspect: number }>();

function textMap(text: string, colour: string): { map: CanvasTexture; aspect: number } {
  const key = `${colour}|${text}`;
  const had = texts.get(key);
  if (had) return had;
  const font = '800 56px "Barlow Condensed", Barlow, "Segoe UI", system-ui, sans-serif';
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  g.font = font;
  canvas.width = Math.ceil(g.measureText(text).width) + 28;
  canvas.height = 84;
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 12;
  g.strokeStyle = '#1a1a1c';
  g.strokeText(text, canvas.width / 2, canvas.height / 2 + 2);
  g.fillStyle = colour;
  g.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.minFilter = LinearFilter;
  map.generateMipmaps = false;
  const made = { map, aspect: canvas.width / canvas.height };
  texts.set(key, made);
  return made;
}

/** The most blobs of smoke there are at once: the oldest goes for a new one. */
export const SMOKE_MOST = 420;
interface Blob {
  x: number;
  y: number;
  z: number;
  size: number;
  /** Seconds of its life gone, and of all of it. */
  age: number;
  seconds: number;
}

/** The powder's smoke: every blob an instance of one mesh. */
class Smoke {
  readonly mesh = new InstancedMesh(BLOB, new MeshBasicMaterial({ color: 0xf4f1e8, transparent: true, opacity: 0.42, depthWrite: false }), SMOKE_MOST);
  private blobs: Blob[] = [];
  private readonly at = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly place = new Vector3();
  private readonly scale = new Vector3();
  /** The wind: the field's units a second, east and south. */
  wind: readonly [number, number] = [0.16, 0.07];

  constructor() {
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 2;
  }

  get count(): number {
    return this.blobs.length;
  }

  add(x: number, y: number, z: number, size: number, seconds: number): void {
    if (this.blobs.length >= SMOKE_MOST) this.blobs.shift();
    this.blobs.push({ x, y, z, size, age: 0, seconds });
  }

  step(dt: number): void {
    if (this.blobs.length === 0) {
      this.mesh.count = 0;
      return;
    }
    this.blobs = this.blobs.filter((b) => (b.age += dt) < b.seconds);
    this.blobs.forEach((b, i) => {
      const t = b.age / b.seconds;
      b.x += this.wind[0] * dt;
      b.z += this.wind[1] * dt;
      b.y += 0.05 * dt;
      // Out of the barrels at once, hanging, then gone thin from its edges in.
      const s = b.size * (0.3 + 0.7 * ease(Math.min(1, t * 5))) * (t > 0.55 ? 1 - ease((t - 0.55) / 0.45) : 1);
      this.mesh.setMatrixAt(i, this.at.compose(this.place.set(b.x, b.y, b.z), this.turn, this.scale.set(s, s * 0.7, s)));
    });
    this.mesh.count = this.blobs.length;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    this.blobs = [];
    this.mesh.count = 0;
  }
}

export class Effects {
  readonly group = new Group();
  private readonly smoke = new Smoke();
  private items: Item[] = [];
  private readonly v = new Vector3();

  constructor() {
    this.group.add(this.smoke.mesh);
  }

  /** The blobs of powder's smoke over the field now (tests, and the page's debug state). */
  get smokes(): number {
    return this.smoke.count;
  }

  /** The wind the smoke goes by: the field's units a second, east and south. */
  setWind(x: number, z: number): void {
    this.smoke.wind = [x, z];
  }

  /** A line's volley from about `at` along `dir`: flashes across its front, one after another, and the bank of smoke they leave. `vary`: a number of the line's own. */
  volley(at: Vector3, dir: Vector3, vary: number): void {
    const [px, pz] = [-dir.z, dir.x];
    for (let i = -1; i <= 1; i++) this.spark(this.v.set(at.x + px * i * 0.2, at.y, at.z + pz * i * 0.2), dir, 0.2, 0.35 * ((i + 1 + vary) % 3));
    for (let i = 0; i < 2; i++) {
      const side = (i - 0.5) * 0.42 + 0.1 * Math.sin(vary * 2.3 + i);
      this.smoke.add(at.x + dir.x * 0.32 + px * side, at.y + 0.04 * ((vary + i) % 3), at.z + dir.z * 0.32 + pz * side, 0.24 + 0.05 * ((vary + i) % 3), 2.6 + 0.35 * ((vary + i) % 4));
    }
  }

  /** A tongue of flame `size` long out of a muzzle at `at`, for a moment, after so many of its own lengths of time. */
  private spark(at: Vector3, dir: Vector3, size: number, wait: number): void {
    const { mesh, material } = this.add(SPIKE, 0xffe08a);
    mesh.position.copy(at).addScaledVector(dir, 0.5 * size);
    mesh.quaternion.setFromUnitVectors(UP, dir);
    let t = -wait;
    this.items.push({
      node: mesh,
      material,
      step: (dt) => {
        t += dt / 0.11;
        const k = t < 0 ? 0 : Math.sin(Math.min(1, t) * Math.PI);
        mesh.scale.set(0.3 * size * k + 0.0001, size * k + 0.0001, 0.3 * size * k + 0.0001);
        return t < 1;
      },
    });
  }

  /** A ship's broadside from `at`, the middle of her side (`along`: her bow's way, `out`: her side's): her guns one after another from the bow aft, and the smoke that rolls out before them. */
  broadside(at: Vector3, along: Vector3, out: Vector3, length: number, vary: number): void {
    for (let i = 0; i < 6; i++) {
      const p = (0.3 - 0.12 * i) * length;
      this.v.set(at.x + along.x * p, at.y, at.z + along.z * p);
      this.spark(this.v, out, 0.4, 0.45 * i);
      if (i % 2 === 0) this.smoke.add(this.v.x + out.x * 0.4, at.y + 0.06, this.v.z + out.z * 0.4, 0.55 + 0.08 * ((vary + i) % 3), 4.2 + 0.5 * ((vary + i) % 4));
    }
  }

  /** A field gun's: one great flash, and more smoke than a line's. */
  cannon(at: Vector3, dir: Vector3, vary: number): void {
    this.flash(at, dir, 0.24);
    for (let i = 0; i < 3; i++) this.smoke.add(at.x + dir.x * (0.3 + 0.22 * i), at.y + 0.03 * i, at.z + dir.z * (0.3 + 0.22 * i), 0.26 + 0.06 * ((vary + i) % 3), 3 + 0.4 * ((vary + i) % 3));
  }

  /** Where round shot comes down: earth thrown up, or a ship's splinters, and no fire. */
  thud(at: Vector3, thrown: readonly [number, number] = [0xb7ab94, 0x8b8478]): void {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + at.x * 3;
      this.puff(this.v.set(at.x + Math.cos(a) * 0.1, at.y, at.z + Math.sin(a) * 0.1), 0.15 + 0.03 * i, thrown[i % 2 ? 1 : 0], 0.55 + 0.1 * i, new Vector3(Math.cos(a) * 0.35, 0.7, Math.sin(a) * 0.35), 0.85);
    }
  }

  private add(geometry: BufferGeometry, colour: number, opacity = 1): { mesh: Mesh; material: MeshBasicMaterial } {
    const material = new MeshBasicMaterial({ color: colour, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    const mesh = new Mesh(geometry, material);
    // Nothing of it until its first step gives it its size: it may be drawn once before that.
    mesh.scale.setScalar(0.0001);
    this.group.add(mesh);
    return { mesh, material };
  }

  /** A puff: a blob that swells, drifts and thins. */
  puff(at: Vector3, size: number, colour: number, seconds = 0.7, drift: Vector3 | null = null, opacity = 0.9): void {
    const { mesh, material } = this.add(BLOB, colour, opacity);
    mesh.position.copy(at);
    const move = drift ? drift.clone() : new Vector3(0, 0.35, 0);
    let t = 0;
    mesh.rotation.set(at.x * 7, at.z * 5, at.y * 3);
    this.items.push({
      node: mesh,
      material,
      step: (dt) => {
        t += dt / seconds;
        mesh.scale.setScalar(size * (0.35 + 0.65 * ease(Math.min(1, t * 1.6))));
        mesh.position.addScaledVector(move, dt);
        material.opacity = opacity * (1 - Math.max(0, (t - 0.35) / 0.65));
        return t < 1;
      },
    });
  }

  /** The flash at a muzzle: a spike along the shot, a core, a wisp of smoke after. */
  flash(at: Vector3, dir: Vector3, size: number): void {
    const { mesh, material } = this.add(SPIKE, 0xffe36b);
    mesh.position.copy(at).addScaledVector(dir, size * 0.9);
    mesh.quaternion.setFromUnitVectors(UP, dir);
    const core = this.add(BLOB, 0xffffff);
    core.mesh.position.copy(at);
    let t = 0;
    this.items.push({
      node: mesh,
      material,
      step: (dt) => {
        t += dt / 0.13;
        const k = Math.sin(Math.min(1, t) * Math.PI);
        mesh.scale.set(size * 0.5 * k, size * 1.5 * k, size * 0.5 * k);
        return t < 1;
      },
    });
    this.items.push({
      node: core.mesh,
      material: core.material,
      step: () => {
        core.mesh.scale.setScalar(size * 0.42 * Math.sin(Math.min(1, t) * Math.PI) + 0.0001);
        return t < 1;
      },
    });
    this.puff(this.v.copy(at).addScaledVector(dir, size), size * 0.55, 0xf2efe6, 0.55, new Vector3(dir.x * 0.5, 0.3, dir.z * 0.5), 0.7);
  }

  /** A bullet or a tank's shot: a streak from `from` to `to` while the battle's hour runs from `start` to `end`. */
  tracer(from: Vector3, to: Vector3, start: number, end: number, heavy: boolean): void {
    const { mesh, material } = this.add(STREAK, heavy ? 0xffb347 : 0xfff2a0);
    const a = from.clone();
    const b = to.clone();
    const dir = b.clone().sub(a);
    const length = dir.length();
    dir.normalize();
    mesh.quaternion.setFromUnitVectors(UP, dir);
    const tail = Math.min(length * 0.6, heavy ? 0.75 : 0.5);
    const thick = heavy ? 0.06 : 0.032;
    this.items.push({
      node: mesh,
      material,
      step: (_dt, hour) => {
        const t = (hour - start) / (end - start);
        const head = Math.min(1, Math.max(0, t)) * length;
        const back = Math.max(0, head - tail);
        mesh.position.copy(a).addScaledVector(dir, (head + back) / 2);
        mesh.scale.set(thick, Math.max(0.02, head - back), thick);
        return t < 1;
      },
    });
  }

  /** A shell: a dark ball in an arc from `from` to `to`, smoke behind it. `round`: round shot, which flies low and leaves none. */
  shell(from: Vector3, to: Vector3, start: number, end: number, round = false): void {
    const { mesh, material } = this.add(BLOB, 0x2b2b30);
    const a = from.clone();
    const b = to.clone();
    const rise = round ? 0.12 + 0.06 * a.distanceTo(b) : 0.7 + 0.22 * a.distanceTo(b);
    mesh.scale.setScalar(0.075);
    let smoke = 0;
    this.items.push({
      node: mesh,
      material,
      step: (dt, hour) => {
        const t = Math.min(1, Math.max(0, (hour - start) / (end - start)));
        mesh.position.lerpVectors(a, b, t);
        mesh.position.y += rise * 4 * t * (1 - t);
        smoke += dt;
        if (!round && smoke > 0.05 && t > 0.03) {
          smoke = 0;
          this.puff(mesh.position, 0.085, 0xe9e6dd, 0.5, new Vector3(0, 0.08, 0), 0.6);
        }
        return t < 1;
      },
    });
  }

  /** Where a shell lands: fire, a ring over the ground, smoke and earth. */
  burst(at: Vector3, size: number): void {
    const fire = this.add(BLOB, 0xffb02e);
    fire.mesh.position.copy(at);
    const core = this.add(BLOB, 0xfff6c4);
    core.mesh.position.copy(at);
    const ring = this.add(SHOCK, 0xfff0c0, 0.8);
    ring.mesh.position.copy(at).setY(at.y - size * 0.3);
    let t = 0;
    this.items.push({
      node: fire.mesh,
      material: fire.material,
      step: (dt) => {
        t += dt / 0.34;
        const k = Math.min(1, t);
        fire.mesh.scale.setScalar(size * (0.3 + 0.75 * ease(k)) * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1) + 0.0001);
        core.mesh.scale.setScalar(size * 0.6 * Math.max(0, 1 - k * 1.8) + 0.0001);
        ring.mesh.scale.setScalar(size * (0.4 + 1.5 * ease(k)));
        ring.material.opacity = 0.8 * (1 - k);
        return t < 1;
      },
    });
    this.items.push({ node: core.mesh, material: core.material, step: () => t < 1 });
    this.items.push({ node: ring.mesh, material: ring.material, step: () => t < 1 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + at.x * 3;
      this.puff(this.v.set(at.x + Math.cos(a) * size * 0.35, at.y, at.z + Math.sin(a) * size * 0.35), size * (0.36 + 0.1 * (i % 3)), i % 2 ? 0x8b8478 : 0xd9d2c4, 0.8 + 0.1 * i,
        new Vector3(Math.cos(a) * 0.45, 0.5, Math.sin(a) * 0.45), 0.85);
    }
  }

  /** Sparks: short streaks thrown out from `at`. */
  sparks(where: Vector3, colour: number, n = 5, reach = 0.4): void {
    const at = where.clone();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + at.z * 9 + at.x * 5;
      const dir = new Vector3(Math.cos(a), 0.5 + 0.5 * Math.sin(a * 3), Math.sin(a)).normalize();
      const { mesh, material } = this.add(STREAK, colour);
      mesh.quaternion.setFromUnitVectors(UP, dir);
      let t = 0;
      this.items.push({
        node: mesh,
        material,
        step: (dt) => {
          t += dt / 0.22;
          const k = Math.min(1, t);
          mesh.position.copy(at).addScaledVector(dir, reach * ease(k));
          mesh.scale.set(0.022, 0.12 * (1 - k) + 0.01, 0.022);
          return t < 1;
        },
      });
    }
  }

  /** A star where a ball goes out: spikes all round, then smoke. */
  star(where: Vector3, size: number): void {
    const at = where.clone();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dir = new Vector3(Math.cos(a), Math.sin(a) * 0.9 + 0.25, Math.sin(a * 2) * 0.35).normalize();
      const { mesh, material } = this.add(SPIKE, i % 2 ? 0xfff6c4 : 0xffd23e);
      mesh.quaternion.setFromUnitVectors(UP, dir);
      let t = 0;
      this.items.push({
        node: mesh,
        material,
        step: (dt) => {
          t += dt / 0.38;
          const k = Math.min(1, t);
          const s = Math.sin(k * Math.PI);
          mesh.position.copy(at).addScaledVector(dir, size * (0.35 + 0.6 * ease(k)));
          mesh.scale.set(size * 0.11 * s + 0.0001, size * 0.42 * s + 0.0001, size * 0.11 * s + 0.0001);
          return t < 1;
        },
      });
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.6;
      this.puff(this.v.set(at.x + Math.cos(a) * 0.12, at.y, at.z + Math.sin(a) * 0.12), size * 0.4, 0xf2efe6, 0.9, new Vector3(Math.cos(a) * 0.3, 0.45, Math.sin(a) * 0.3), 0.85);
    }
  }

  /** An order taken: a ring on the ground that widens and thins. */
  mark(at: Vector3, colour: number): void {
    const { mesh, material } = this.add(SHOCK, colour, 0.9);
    mesh.position.copy(at);
    let t = 0;
    this.items.push({
      node: mesh,
      material,
      step: (dt) => {
        t += dt / 0.45;
        const k = Math.min(1, t);
        mesh.scale.setScalar(0.15 + 0.4 * ease(k));
        material.opacity = 0.9 * (1 - k);
        return t < 1;
      },
    });
  }

  /** Words over the field: they rise and thin. */
  text(at: Vector3, text: string, colour: string, size = 0.34, seconds = 1.1): void {
    const { map, aspect } = textMap(text, colour);
    const material = new SpriteMaterial({ map, depthTest: false, depthWrite: false, transparent: true });
    const sprite = new Sprite(material);
    sprite.renderOrder = 20;
    sprite.position.copy(at);
    sprite.scale.set(size * aspect * 0.6, size * 0.6, 1);
    this.group.add(sprite);
    let t = 0;
    this.items.push({
      node: sprite,
      material,
      step: (dt) => {
        t += dt / seconds;
        const pop = t < 0.15 ? 0.6 + 0.4 * (t / 0.15) : 1;
        sprite.scale.set(size * aspect * pop, size * pop, 1);
        sprite.position.y += dt * 0.45;
        material.opacity = 1 - Math.max(0, (t - 0.6) / 0.4);
        return t < 1;
      },
    });
  }

  /** Steps what is in the air: by the page's seconds, and by the battle's hour for its shots. */
  update(dt: number, hour: number): void {
    this.smoke.step(dt);
    if (this.items.length === 0) return;
    // An item may add others as it steps: those wait for the next frame.
    const now = this.items;
    this.items = [];
    const keep: Item[] = [];
    for (const item of now) {
      if (item.step(dt, hour)) keep.push(item);
      else {
        item.node.removeFromParent();
        item.material?.dispose();
      }
    }
    this.items = keep.concat(this.items);
  }

  clear(): void {
    this.smoke.clear();
    for (const item of this.items) {
      item.node.removeFromParent();
      item.material?.dispose();
    }
    this.items = [];
  }
}
