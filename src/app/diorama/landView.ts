/**
 * The land as it is seen (ADR-1266 to ADR-1268): the ground the page makes (`terrain.ts`), with what it grows and
 * sets on it. The houses, the bridges and the mills are models, set where the country has them; the page adds the water, grass (taller
 * where the corn stands and in the marsh, none on the road), flowers, the map's trees, the town's flag, the sky and
 * its clouds. A ray is met with the ground where the ground is, hill or hollow.
 *
 * What it costs to draw goes by what is looked at, not by the field's size: the grass and the flowers are rings of
 * a pattern about where the camera looks (`nature.ts`), the trees stand in groves a dozen across, each drawn only
 * where it is in view and in a plainer form from afar.
 */
import {
  Color, DataTexture, DataUtils, DoubleSide, Group, HalfFloatType, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry,
  Quaternion, RedFormat, RGBAFormat, SphereGeometry, UnsignedByteType, Vector3, BufferAttribute, BufferGeometry, type Camera, type Material, type MeshStandardMaterial,
  type Object3D, type Ray, type ShaderMaterial,
} from 'three';
import { clothOf, isMesh, type ModelName, type Models } from './assets';
import { deckAt, groundAt, hash01, heightAt, kindAt, stream, type Land } from './land';
import { ENV, flowerMaterial, grassMaterial, landMaterial, paintSky, skyMaterial, waterMaterial } from './nature';
import type { Country } from './terrain';
import { Terrain } from './rules';

/**
 * The rings of grass about where the camera looks: how far each one's pattern repeats, how far apart its tufts
 * are set, and how much wider and taller they are drawn (the far ring's are fewer and fatter: a meadow from
 * afar is clumps).
 */
const GRASS_RINGS: readonly { span: number; gap: number; wide: number; high: number }[] = [
  { span: 14, gap: 0.15, wide: 1, high: 1 },
  { span: 40, gap: 0.42, wide: 2.4, high: 1.45 },
];
/** The flowers' ring. */
const FLOWERS = { span: 22, gap: 0.42 };
/** A flower's stalk. */
const STALK = new Color('#6f9a3a');
/**
 * The trees stand in groves this far across (smaller, and there are hundreds of meshes of four trees each, which
 * cost more to go through than their trees to draw); one this far from the eye is drawn in its plainer form, and
 * back in its own from a little nearer.
 */
const GROVE = 24;
const GROVE_FAR = 54;
const GROVE_NEAR = 49;
/** How far a ray is followed for the ground, and by what steps. */
const PICK_FAR = 260;
const PICK_STEP = 0.2;
const UP = new Vector3(0, 1, 0);

/** Where the clouds stand at first: x, y, z, size. */
const CLOUDS: readonly (readonly [number, number, number, number])[] = [
  [-70, 30, -120, 15], [10, 38, -150, 20], [95, 27, -105, 13], [-150, 34, -40, 17], [150, 31, -20, 15], [-110, 42, 80, 18], [60, 36, 130, 16], [-20, 46, -90, 12], [130, 44, 90, 19], [-60, 28, 150, 14],
];

/** Trees of one grove, in both their forms. */
interface Grove {
  centre: Vector3;
  near: InstancedMesh[];
  far: InstancedMesh[];
  plain: boolean;
}

export class LandView {
  readonly group = new Group();
  /** Where the town's flag flies, on the ground. */
  readonly flagAt = new Vector3();
  private readonly sky: Mesh;
  private readonly sails: Object3D[] = [];
  private readonly clouds: { node: Object3D; speed: number }[] = [];
  private cloth: { geometry: BufferGeometry; rest: Float32Array; width: number } | null = null;
  private readonly owned: { dispose(): void }[] = [];
  private readonly groves: Grove[] = [];
  /** The rings of grass and of flowers, and how many pieces each has when all are drawn. */
  private readonly rings: { mesh: InstancedMesh; all: number }[] = [];
  /** How flat the grass is trodden at each point of the fine grid, and the points last written. */
  private treadData = new Uint8Array(0);
  private treadMap: DataTexture | null = null;
  private trodden: number[] = [];
  /** What is painted on the ground at each point of the fine grid: four weights a point. */
  private readonly paint: Float32Array;
  /** The whole land's heights, on the lines of its mesh. */
  private readonly xs: Float64Array;
  private readonly zs: Float64Array;
  private readonly far: Float32Array;

  readonly land: Land;

  constructor(country: Country, private readonly models: Models, townTag: string, holder: 0 | 1) {
    const land = country.land;
    this.land = land;
    // The ground: a vertex a crossing of the country's lines; each square two triangles, cut from its north-west
    // corner to its south-east (`land.ts` reads a height the same way).
    const { xs, zs } = country;
    const cols = xs.length;
    const rows = zs.length;
    this.xs = xs;
    this.zs = zs;
    this.far = country.heights;
    const position = new Float32Array(cols * rows * 3);
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) position.set([xs[i]!, country.heights[j * cols + i]!, zs[j]!], (j * cols + i) * 3);
    }
    const index = new Uint32Array((cols - 1) * (rows - 1) * 6);
    for (let j = 0, k = 0; j < rows - 1; j++) {
      for (let i = 0; i < cols - 1; i++, k += 6) {
        const nw = j * cols + i;
        index.set([nw, nw + cols, nw + cols + 1, nw, nw + cols + 1, nw + 1], k);
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('paint', new BufferAttribute(country.paint, 4));
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.computeVertexNormals();
    const material = landMaterial();
    const ground = new Mesh(geometry, material);
    ground.name = 'Land';
    // It takes shadows and casts none: a hill's own would crawl on it.
    ground.receiveShadow = true;
    ground.frustumCulled = false;
    this.group.add(ground);
    this.owned.push(geometry, material);
    // What is painted on the field's own grid.
    const farX = (cols - land.cols) / 2;
    const farZ = (rows - land.rows) / 2;
    this.paint = new Float32Array(land.cols * land.rows * 4);
    for (let j = 0; j < land.rows; j++) {
      const from = ((j + farZ) * cols + farX) * 4;
      this.paint.set(country.paint.subarray(from, from + land.cols * 4), j * land.cols * 4);
    }
    // What stands on it: each a copy of its model, where the country has it.
    for (const p of country.props) {
      const node = models[p.model].scene.clone(true);
      node.position.set(p.x, p.y, p.z);
      node.rotation.y = p.turn;
      node.scale.setScalar(p.scale);
      this.group.add(node);
      const sails = node.getObjectByName('Sails');
      if (sails) this.sails.push(sails);
    }

    this.water();
    this.grass();
    this.flowers();
    this.trees();
    this.flag(townTag, holder);
    this.sky = new Mesh(new SphereGeometry(330, 32, 16), skyMaterial());
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.group.add(this.sky);
    this.owned.push(this.sky.geometry, this.sky.material as Material);
    this.cloudsUp();
  }

  /** The sky's colours, by the weather. */
  paintSky(sky: { zenith: string; mid: string; horizon: string; glow: string }): void {
    paintSky(this.sky.material as ShaderMaterial, sky);
  }

  /** The height of what is under a place: the field's ground or the bridge's deck, the far land past the fine grid, the water where it lies over them. */
  surface(x: number, z: number): number {
    const { land } = this;
    const inside = x >= land.x0 && z >= land.y0 && x <= land.x0 + (land.cols - 1) * land.cell && z <= land.y0 + (land.rows - 1) * land.cell;
    return Math.max(0, inside ? heightAt(land, x, z) : this.farAt(x, z));
  }

  private farAt(x: number, z: number): number {
    const { xs, zs } = this;
    const span = (lines: Float64Array, v: number): [number, number] => {
      let lo = 0;
      let hi = lines.length - 1;
      if (v <= lines[0]!) return [0, 0];
      if (v >= lines[hi]!) return [hi - 1, 1];
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (lines[mid]! <= v) lo = mid;
        else hi = mid;
      }
      return [lo, (v - lines[lo]!) / (lines[hi]! - lines[lo]!)];
    };
    const [i, u] = span(xs, x);
    const [j, v] = span(zs, z);
    const w = xs.length;
    const at = (jj: number, ii: number): number => this.far[jj * w + ii]!;
    return (at(j, i) * (1 - u) + at(j, i + 1) * u) * (1 - v) + (at(j + 1, i) * (1 - u) + at(j + 1, i + 1) * u) * v;
  }

  /** Which way the ground faces at a place of the field, into `out`. */
  normal(x: number, z: number, out: Vector3): Vector3 {
    const e = 0.12;
    const { land } = this;
    return out.set(heightAt(land, x - e, z) - heightAt(land, x + e, z), 2 * e, heightAt(land, x, z - e) - heightAt(land, x, z + e)).normalize();
  }

  /** Where a ray meets the ground, or null where it meets none within sight. */
  pick(ray: Ray, out: Vector3): Vector3 | null {
    const o = ray.origin;
    const d = ray.direction;
    let before = 0;
    if (o.y < this.surface(o.x, o.z)) return null;
    for (let t = PICK_STEP; t <= PICK_FAR; t += PICK_STEP * (1 + t * 0.02)) {
      const x = o.x + d.x * t;
      const z = o.z + d.z * t;
      const h = o.y + d.y * t - this.surface(x, z);
      if (h <= 0) {
        // Between the last step and this: halved until it is close.
        let lo = before;
        let hi = t;
        for (let k = 0; k < 14; k++) {
          const mid = (lo + hi) / 2;
          if (o.y + d.y * mid - this.surface(o.x + d.x * mid, o.z + d.z * mid) > 0) lo = mid;
          else hi = mid;
        }
        return out.copy(d).multiplyScalar(hi).add(o);
      }
      before = t;
    }
    return null;
  }

  private water(): void {
    const { land } = this;
    // The ground's heights as a picture: the water is coloured by how deep it lies.
    const data = new Uint16Array(land.cols * land.rows);
    for (let i = 0; i < data.length; i++) data[i] = DataUtils.toHalfFloat(land.ground[i]!);
    const heights = new DataTexture(data, land.cols, land.rows, RedFormat, HalfFloatType);
    heights.minFilter = LinearFilter;
    heights.magFilter = LinearFilter;
    heights.needsUpdate = true;
    ENV.heights.value = heights;
    ENV.landMin.value.set(land.x0 - land.cell / 2, land.y0 - land.cell / 2);
    ENV.landSize.value.set(land.cols * land.cell, land.rows * land.cell);
    ENV.field.value.set(land.w / 2, land.d / 2);
    // What is painted on it, as a picture too: the grass reads its colour and its thinning there. Where none
    // grows (water, a wall's foot, the bridge) it is all bare earth.
    const paint = new Uint8Array(land.cols * land.rows * 4);
    for (let j = 0; j < land.rows; j++) {
      for (let i = 0; i < land.cols; i++) {
        const at = (j * land.cols + i) * 4;
        const grows = this.grows(land.x0 + i * land.cell, land.y0 + j * land.cell);
        for (let k = 0; k < 4; k++) paint[at + k] = Math.round(255 * Math.min(1, Math.max(0, this.paint[at + k]!)));
        if (!grows) paint[at] = 255;
      }
    }
    const painted = new DataTexture(paint, land.cols, land.rows, RGBAFormat, UnsignedByteType);
    painted.minFilter = LinearFilter;
    painted.magFilter = LinearFilter;
    painted.needsUpdate = true;
    ENV.paint.value = painted;
    this.treadData = new Uint8Array(land.cols * land.rows);
    const tread = new DataTexture(this.treadData, land.cols, land.rows, RedFormat, UnsignedByteType);
    tread.minFilter = LinearFilter;
    tread.magFilter = LinearFilter;
    tread.needsUpdate = true;
    ENV.tread.value = tread;
    this.treadMap = tread;
    this.owned.push(painted, tread);
    const material = waterMaterial();
    const mesh = new Mesh(new PlaneGeometry(660, 660).rotateX(-Math.PI / 2), material);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.owned.push(heights, material, mesh.geometry);
  }

  /** Whether grass grows at a place: not in the water, on the shingle, on a wall's foot or on the bridge. */
  private grows(x: number, z: number): boolean {
    const { land } = this;
    if (groundAt(land, x, z) < 0.04 || deckAt(land, x, z) !== null) return false;
    for (const b of land.bridges) if (Math.abs(x - b.x) < b.halfLength + 0.1 && Math.abs(z - b.y) < 1.05) return false;
    return kindAt(land, x, z) !== Terrain.solid;
  }

  /**
   * A ring of a pattern: pieces set `gap` apart over a square `span` across, each turned its own way, with four
   * draws of its own; in no order, so that the first of them are spread as evenly as all.
   */
  private ring(geometry: BufferGeometry, material: Material | Material[], span: number, gap: number, seed: number): InstancedMesh {
    const next = stream(seed);
    const n = Math.max(1, Math.floor(span / gap));
    const step = span / n;
    const count = n * n;
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const matrices = new Float32Array(count * 16);
    const draws = new Float32Array(count * 4);
    const m = new Matrix4();
    const q = new Quaternion();
    const at = new Vector3();
    const one = new Vector3(1, 1, 1);
    for (let k = 0; k < count; k++) {
      const cell = order[k]!;
      const x = ((cell % n) + next()) * step;
      const z = (Math.floor(cell / n) + next()) * step;
      q.setFromAxisAngle(UP, next() * Math.PI * 2);
      m.compose(at.set(x, 0, z), q, one);
      matrices.set(m.elements, k * 16);
      draws.set([next(), next(), next(), next()], k * 4);
    }
    const own = geometry.clone();
    own.setAttribute('aRand', new InstancedBufferAttribute(draws, 4));
    const mesh = new InstancedMesh(own, material, count);
    mesh.instanceMatrix.array.set(matrices);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    // It is wherever the camera looks.
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.owned.push(own, mesh);
    this.rings.push({ mesh, all: count });
    return mesh;
  }

  private grass(): void {
    const source = this.first('tuft');
    const height = this.models.tuft.info.height ?? 0.2;
    GRASS_RINGS.forEach((r, i) => {
      // A ring begins where the finer one within it gives out.
      const material = grassMaterial(height, [r.span, r.wide, r.high, i > 0 ? GRASS_RINGS[i - 1]!.span / 2 : 0]);
      this.owned.push(material);
      this.tufts += this.ring(source.geometry, material, r.span, r.gap, 0x9a55 + i).count;
    });
  }

  /** Tufts of grass in the rings. */
  tufts = 0;

  /** Flowers in drifts over the open meadow. */
  private flowers(): void {
    const scene = this.models.flower.scene;
    const height = this.models.flower.info.height ?? 0.17;
    scene.traverse((o) => {
      if (!isMesh(o)) return;
      const name = (o.material as Material).name;
      const petal = name === 'Petal';
      const material = flowerMaterial(height, petal ? (o.material as MeshStandardMaterial).color : STALK, name, [FLOWERS.span, 1, 1, 0], petal);
      this.owned.push(material);
      // The stalk and the head of a flower are one draw of the pattern.
      this.ring(o.geometry, material, FLOWERS.span, FLOWERS.gap, 0xf10e);
    });
  }

  /** How much of the grass is drawn: a share of each ring's pieces. */
  thin(share: number): void {
    for (const r of this.rings) r.mesh.count = Math.max(1, Math.round(r.all * Math.min(1, Math.max(0, share))));
  }

  /** Where the camera looks: the grass is set about it. */
  attend(x: number, z: number): void {
    ENV.grassAt.value.set(x, z);
  }

  /** Where the balls stand, and how far about each the grass lies flat. */
  tread(places: readonly { x: number; z: number; r: number }[]): void {
    const { land, treadData } = this;
    for (const i of this.trodden) treadData[i] = 0;
    this.trodden = [];
    for (const p of places) {
      const i0 = Math.max(0, Math.floor((p.x - p.r - land.x0) / land.cell));
      const i1 = Math.min(land.cols - 1, Math.ceil((p.x + p.r - land.x0) / land.cell));
      const j0 = Math.max(0, Math.floor((p.z - p.r - land.y0) / land.cell));
      const j1 = Math.min(land.rows - 1, Math.ceil((p.z + p.r - land.y0) / land.cell));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const d = Math.hypot(land.x0 + i * land.cell - p.x, land.y0 + j * land.cell - p.z) / p.r;
          const t = Math.min(1, Math.max(0, (d - 0.55) / 0.45));
          const v = Math.round(255 * (1 - t * t * (3 - 2 * t)));
          const at = j * land.cols + i;
          if (v > treadData[at]!) {
            if (treadData[at] === 0) this.trodden.push(at);
            treadData[at] = v;
          }
        }
      }
    }
    if (this.treadMap) this.treadMap.needsUpdate = true;
  }

  /**
   * The map's trees, grove by grove: an instanced mesh for each part of each kind's model, in its own form
   * and in its plainer one (the model's `Far`, where it has one).
   */
  private trees(): void {
    const { land, models } = this;
    const groves = new Map<string, { kind: string; cx: number; cz: number; list: { t: Land['trees'][number]; n: number }[] }>();
    land.trees.forEach((t, n) => {
      const gx = Math.floor(t.x / GROVE);
      const gz = Math.floor(t.y / GROVE);
      const key = `${t.kind}:${gx}:${gz}`;
      let g = groves.get(key);
      if (!g) {
        g = { kind: t.kind, cx: (gx + 0.5) * GROVE, cz: (gz + 0.5) * GROVE, list: [] };
        groves.set(key, g);
      }
      g.list.push({ t, n });
    });
    const m = new Matrix4();
    const place = new Matrix4();
    const q = new Quaternion();
    const tint = new Color();
    for (const g of groves.values()) {
      const model = models[g.kind as ModelName];
      if (!model) throw new Error(`no model of the tree ${g.kind}`);
      model.scene.updateMatrixWorld(true);
      const grove: Grove = { centre: new Vector3(g.cx, this.surface(g.cx, g.cz), g.cz), near: [], far: [], plain: false };
      model.scene.traverse((o) => {
        if (!isMesh(o)) return;
        let plain = false;
        for (let p: Object3D | null = o; p; p = p.parent) if (p.name === 'Far') plain = true;
        const mesh = new InstancedMesh(o.geometry, o.material, g.list.length);
        const leaves = o.geometry.hasAttribute('color');
        g.list.forEach(({ t, n }, i) => {
          place.compose(new Vector3(t.x, t.h, t.y), q.setFromAxisAngle(UP, t.turn), new Vector3(t.size, t.size * (0.92 + 0.16 * hash01(n, 7, 0x51)), t.size));
          mesh.setMatrixAt(i, m.multiplyMatrices(place, o.matrixWorld));
          if (leaves) {
            // No two crowns the one green.
            const light = 0.88 + 0.24 * hash01(n, 3, 0x52);
            const warm = hash01(n, 5, 0x53) - 0.5;
            mesh.setColorAt(i, tint.setRGB(light * (1 + 0.14 * warm), light, light * (1 - 0.12 * warm)));
          }
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.visible = !plain;
        this.group.add(mesh);
        this.owned.push(mesh);
        (plain ? grove.far : grove.near).push(mesh);
      });
      this.groves.push(grove);
    }
  }

  /** The first mesh of a model. */
  private first(name: ModelName): Mesh {
    let found: Mesh | null = null;
    this.models[name].scene.traverse((o) => {
      if (!found && isMesh(o)) found = o;
    });
    if (!found) throw new Error(`${name}.glb has no mesh`);
    return found;
  }

  /** The town's flag: on the bank of the side that holds it (the map is the same turned half about). */
  private flag(tag: string, holder: 0 | 1): void {
    const { land } = this;
    const turn = holder === 0 ? 1 : -1;
    const x = land.town.x * turn;
    const z = land.town.y * turn;
    this.flagAt.set(x, heightAt(land, x, z), z);
    const pole = this.models.flagpole.scene.clone(true);
    pole.position.copy(this.flagAt);
    pole.traverse((o) => {
      if (!isMesh(o) || (o.material as Material).name !== 'Cloth') return;
      const geometry = o.geometry.clone();
      const material = clothOf(tag, DoubleSide);
      o.geometry = geometry;
      o.material = material;
      o.castShadow = true;
      this.cloth = { geometry, rest: Float32Array.from((geometry.getAttribute('position') as BufferAttribute).array), width: this.models.flagpole.info.cloth?.[0] ?? 0.6 };
      this.owned.push(geometry, material, material.map!);
    });
    this.group.add(pole);
    this.pole = pole;
  }

  private pole: Object3D | null = null;

  private cloudsUp(): void {
    const material = new MeshLambertMaterial({ color: 0xffffff, vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.32 });
    this.owned.push(material);
    CLOUDS.forEach(([x, y, z, size], i) => {
      const node = this.models.cloud.scene.clone(true);
      node.traverse((o) => {
        if (!isMesh(o)) return;
        o.material = material;
        o.castShadow = false;
        o.receiveShadow = false;
      });
      node.position.set(x, y, z);
      node.scale.set(size, size * 0.6, size);
      node.rotation.y = hash01(i, 1, 0x11) * 6.283;
      this.group.add(node);
      this.clouds.push({ node, speed: 0.5 + 0.5 * hash01(i, 2, 0x12) });
    });
  }

  /** The land's own motion: the wind in the grass and the trees, the water, the mill, the flag, the clouds. */
  update(seconds: number, dt: number, camera: Camera): void {
    ENV.time.value = seconds;
    this.sky.position.copy(camera.position);
    // A grove far from the eye in its plainer form, where its trees have one.
    for (const g of this.groves) {
      if (g.far.length === 0) continue;
      const d = g.centre.distanceTo(camera.position);
      const plain = g.plain ? d > GROVE_NEAR : d > GROVE_FAR;
      if (plain === g.plain) continue;
      g.plain = plain;
      for (const mesh of g.near) mesh.visible = !plain;
      for (const mesh of g.far) mesh.visible = plain;
    }
    for (const sails of this.sails) sails.rotateZ(dt * 0.85);
    if (this.cloth) {
      const { geometry, rest, width } = this.cloth;
      const pos = geometry.getAttribute('position') as BufferAttribute;
      const x0 = rest.reduce((lo, v, i) => (i % 3 === 0 ? Math.min(lo, v) : lo), Infinity);
      for (let i = 0; i < pos.count; i++) {
        // Held at the pole, freer toward the fly.
        const u = (rest[i * 3]! - x0) / width;
        const wave = Math.sin(u * 7 - seconds * 5.2) * 0.055 + Math.sin(u * 3.1 - seconds * 2.3 + rest[i * 3 + 1]! * 9) * 0.025;
        pos.setXYZ(i, rest[i * 3]! - 0.02 * u * u, rest[i * 3 + 1]! - 0.035 * u * u + 0.01 * u * Math.sin(seconds * 3.1), rest[i * 3 + 2]! + u * wave);
      }
      pos.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    // The clouds go with the wind, and come round again.
    const wind = ENV.wind.value;
    for (const c of this.clouds) {
      c.node.position.x += wind.x * c.speed * dt * 0.6;
      c.node.position.z += wind.y * c.speed * dt * 0.6;
      if (c.node.position.x > 190) c.node.position.x -= 380;
      if (c.node.position.z > 190) c.node.position.z -= 380;
    }
  }

  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.pole?.removeFromParent();
    this.group.removeFromParent();
  }
}
