/**
 * The marks of the player's hand on the field (ADR-1265, ADR-1266): the place under the pointer, the ball under
 * it, where the picked balls are bound and by what way, whom they were set on, and how far a picked ball reaches.
 * A mark lies on the ground as the ground lies, hill or hollow, and is drawn over the grass that would hide it.
 */
import { BufferAttribute, BufferGeometry, CircleGeometry, ConeGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, Vector3 } from 'three';
import type { BallView } from './ballView';
import { reachOf, type Battle, type Slot } from './battle';
import type { LandView } from './landView';

const flat = (g: BufferGeometry): BufferGeometry => g.rotateX(-Math.PI / 2);
const CURSOR = flat(new RingGeometry(0.2, 0.27, 32));
const GOAL = flat(new RingGeometry(0.15, 0.22, 28));
const PIN = new ConeGeometry(0.09, 0.2, 10).rotateX(Math.PI);
const DOT = flat(new CircleGeometry(0.045, 10));
/** Over the grass: drawn last, whatever stands before it. */
const tone = (color: number, opacity: number): MeshBasicMaterial => new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, fog: false });
const WHITE = tone(0xffffff, 0.85);
const GOLD = tone(0xfff3a8, 0.95);
const GOLD_FAINT = tone(0xfff3a8, 0.5);
const RED = tone(0xff4a3d, 0.95);
const FAINT = tone(0xffffff, 0.34);
/** Rings of reach are drawn for so many picked balls at most: more is a tangle. */
const REACH_MAX = 3;
/** A way is dotted this far apart, with so many dots at most. */
const DOT_GAP = 0.42;
const DOTS_MAX = 220;
const SEGMENTS = 96;
const UP = new Vector3(0, 1, 0);
const LIFT = 0.07;

export interface Hover {
  /** The place on the ground under the pointer (null: none), and the ball. */
  point: Vector3 | null;
  ball: BallView | null;
}

/** A band round a place at a distance, laid on the ground. */
class Band {
  readonly mesh: Mesh;
  private readonly position: BufferAttribute;

  constructor(material: MeshBasicMaterial, private readonly width: number) {
    const geometry = new BufferGeometry();
    this.position = new BufferAttribute(new Float32Array((SEGMENTS + 1) * 2 * 3), 3);
    geometry.setAttribute('position', this.position);
    const index: number[] = [];
    for (let k = 0; k < SEGMENTS; k++) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 20;
  }

  set(view: LandView, x: number, z: number, radius: number): void {
    for (let k = 0; k <= SEGMENTS; k++) {
      const a = (k / SEGMENTS) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      for (let side = 0; side < 2; side++) {
        const r = radius + (side === 0 ? -this.width : 0);
        const px = x + c * r;
        const pz = z + s * r;
        this.position.setXYZ(k * 2 + side, px, view.surface(px, pz) + LIFT, pz);
      }
    }
    this.position.needsUpdate = true;
  }
}

export class Markers {
  readonly group = new Group();
  private readonly cursor = new Mesh(CURSOR, WHITE);
  private readonly over: Band;
  private readonly pools: Mesh[][] = [[], [], [], []];
  private readonly aims: Band[] = [];
  private readonly reaches: Band[] = [];
  private readonly normal = new Vector3();

  constructor() {
    this.cursor.visible = false;
    this.cursor.renderOrder = 21;
    this.over = new Band(GOLD, 0.07);
    this.over.mesh.visible = false;
    this.group.add(this.cursor, this.over.mesh);
  }

  private take(pool: number, i: number, geometry: BufferGeometry, material: MeshBasicMaterial): Mesh {
    const list = this.pools[pool]!;
    let m = list[i];
    if (!m) {
      m = new Mesh(geometry, material);
      m.renderOrder = 21;
      list[i] = m;
      this.group.add(m);
    }
    m.visible = true;
    return m;
  }

  private band(list: Band[], i: number, material: MeshBasicMaterial, width: number): Band {
    let b = list[i];
    if (!b) {
      b = new Band(material, width);
      list[i] = b;
      this.group.add(b.mesh);
    }
    b.mesh.visible = true;
    return b;
  }

  /** Lays a flat mark on the ground at a place, as the ground lies there. */
  private lay(m: Mesh, view: LandView, x: number, z: number): void {
    m.position.set(x, view.surface(x, z) + LIFT, z);
    m.quaternion.setFromUnitVectors(UP, view.normal(x, z, this.normal));
  }

  update(battle: Battle, view: LandView, balls: readonly BallView[], selected: ReadonlySet<number>, hover: Hover, orders: boolean, seconds: number, line: readonly Slot[] = []): void {
    for (const list of this.pools) for (const m of list) m.visible = false;
    for (const b of this.aims) b.mesh.visible = false;
    for (const b of this.reaches) b.mesh.visible = false;
    const pulse = 1 + 0.06 * Math.sin(seconds * 7);

    // Under the pointer: an enemy to set the picked balls on, one of the player's to pick, a place to march to.
    const ball = hover.ball;
    this.over.mesh.visible = ball !== null && (ball.element.side === 0 ? orders : orders && selected.size > 0);
    if (ball && this.over.mesh.visible) {
      this.over.mesh.material = ball.element.side === 0 ? GOLD : RED;
      this.over.set(view, ball.root.position.x, ball.root.position.z, (ball.element.rule.radius + 0.2) * pulse);
    }
    // A line being drawn: a ring where each ball would stand, as large as the ball.
    line.forEach((p, k) => {
      const ring = this.take(3, k, GOAL, WHITE);
      this.lay(ring, view, p.x, p.y);
      ring.scale.setScalar((battle.elements[p.id]!.rule.radius / 0.22) * pulse);
    });
    this.cursor.visible = orders && ball === null && hover.point !== null && selected.size > 0 && line.length === 0;
    if (this.cursor.visible && hover.point) {
      this.lay(this.cursor, view, hover.point.x, hover.point.z);
      this.cursor.scale.setScalar(pulse);
    }

    let goals = 0;
    let dots = 0;
    let aims = 0;
    let reaches = 0;
    const aimed = new Set<number>();
    for (const id of selected) {
      const e = battle.elements[id]!;
      if (e.out || e.fled) continue;
      if (e.goal && e.path.length > 0 && !e.chasing) {
        // Where it is bound: a ring on the ground, a pin that bobs over it; its way in dots.
        const ring = this.take(0, goals, GOAL, GOLD);
        this.lay(ring, view, e.goal.x, e.goal.y);
        const pin = this.take(1, goals++, PIN, GOLD);
        pin.position.set(e.goal.x, view.surface(e.goal.x, e.goal.y) + 0.42 + 0.06 * Math.sin(seconds * 5 + id), e.goal.y);
        let x = e.x;
        let z = e.y;
        let carry = DOT_GAP * 1.4;
        for (const p of e.path) {
          const len = Math.hypot(p.x - x, p.y - z);
          for (let d = carry; d < len && dots < DOTS_MAX; d += DOT_GAP) {
            const px = x + ((p.x - x) * d) / len;
            const pz = z + ((p.y - z) * d) / len;
            this.take(2, dots++, DOT, GOLD_FAINT).position.set(px, view.surface(px, pz) + LIFT, pz);
          }
          carry = (((carry - len) % DOT_GAP) + DOT_GAP) % DOT_GAP;
          x = p.x;
          z = p.y;
        }
      }
      const foe = e.focus >= 0 ? balls[e.focus] : undefined;
      if (foe && !foe.element.out && !foe.element.fled && !aimed.has(e.focus)) {
        aimed.add(e.focus);
        this.band(this.aims, aims++, RED, 0.08).set(view, foe.root.position.x, foe.root.position.z, (foe.element.rule.radius + 0.26) * pulse);
      }
      if (selected.size <= REACH_MAX) this.band(this.reaches, reaches++, FAINT, 0.035).set(view, e.x, e.y, e.rule.gun ? e.rule.range : reachOf(battle, e.rule));
    }
  }
}
