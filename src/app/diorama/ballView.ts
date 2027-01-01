/**
 * A ball as it is seen (ADR-1265, ADR-1266): its model, the clip it plays, and what the page turns of it. The
 * clips of the GLB move the piece (a hop, a recoil, a fall); the page turns the flag and the eyes to the camera,
 * as the game's ball shows its flag whole and unturned, with a glance to where the ball is headed, a tank's gun
 * to its target, and shows the brows of a ball in a fight, the plasters of a hurt one and the crossed eyes of one
 * out. It stands on the ground where the battle has it, hill or hollow: a tank and a gun lie as the slope lies,
 * and the ring of its side lies on the ground about it. A ball of the time of powder that is out has not been knocked
 * out: it broke, and runs for its own edge until it is lost to sight (ROADMAP R560).
 */
import {
  AnimationMixer, Group, LoopOnce, LoopRepeat, MathUtils, Mesh, MeshBasicMaterial, Quaternion, RingGeometry, Sprite, SpriteMaterial, Vector3,
  type AnimationAction, type Camera, type Material, type Object3D,
} from 'three';
import { flagSkin, isMesh, type Model } from './assets';
import { isMoving, type Element } from './battle';
import type { LandView } from './landView';
import { RETREAT_ORG } from './rules';

const GLANCE = MathUtils.degToRad(26);
/** Weights of clips close on what is wanted of them at this rate a second. */
const FADE = 16;
const TURN = 11;
const TURN_HULL = 4.5;
/** Seconds a ball out lies where it fell, and seconds it takes to go. */
const LINGER = 2.6;
const GO = 0.45;
/** The field's units a second a ball that broke runs. */
const RUN = 1.5;

/** A ball smaller than this on the page (its radius, in pixels) is drawn without the dark line round its parts: the line is thinner than a pixel there. */
const LINE_FROM = 11;
/** The ring of a ball's side lies this far over the ground, above the grass it has trodden flat. */
const RING_LIFT = 0.06;
const rings = new Map<number, [RingGeometry, RingGeometry]>();
/** The rings about a footprint: its side's, and the wider one of a picked ball. */
function ringsOf(radius: number): [RingGeometry, RingGeometry] {
  let had = rings.get(radius);
  if (!had) {
    had = [new RingGeometry(radius + 0.02, radius + 0.08, 44).rotateX(-Math.PI / 2), new RingGeometry(radius + 0.11, radius + 0.18, 44).rotateX(-Math.PI / 2)];
    rings.set(radius, had);
  }
  return had;
}
const flat = (color: number, opacity: number): MeshBasicMaterial => new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
const TEAM = [flat(0x2f7bff, 0.85), flat(0xf0483e, 0.85)] as const;
const PICKED = flat(0xfff3a8, 0.95);
const BAR_BACK = new SpriteMaterial({ color: 0x17171a, depthTest: false, depthWrite: false, fog: false });
const BAR_W = 0.46;
const BAR_H = 0.06;
/** A hero's own health, over its bar of order: wider and taller, in the heroes' gold (ADR-1343). */
const HERO_BAR_W = 0.7;
const HERO_BAR_H = 0.09;
const HERO_GOLD = 0xf6c84c;
const UP = new Vector3(0, 1, 0);

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t: number): number => t * t * (3 - 2 * t);

export class BallView {
  readonly root = new Group();
  /** What floats over the ball, in the scene's own frame. */
  readonly over = new Group();
  /** What lies on the ground about it, as the ground lies. */
  readonly foot = new Group();
  /** Which way the ground faces under it, eased. */
  private readonly lean = new Vector3(0, 1, 0);
  private readonly tilts: boolean;
  private readonly model: Object3D;
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<string, AnimationAction>();
  private readonly want = new Map<string, number>();
  private base = 'Idle';
  private shot: string | null = null;
  private readonly body: Object3D;
  private readonly head: Object3D;
  private readonly face: Object3D;
  private readonly eyes: Object3D[];
  private readonly brows: Object3D[];
  private readonly dead: Object3D[];
  private readonly plasters: Object3D[];
  /** The dark line round each part: a shell of it, drawn from within. */
  private readonly lines: Object3D[] = [];
  private lined = true;
  private readonly turret: Object3D | undefined;
  private readonly muzzle: Object3D;
  private readonly rifleSide: Group | undefined;
  private readonly ring: Mesh;
  private readonly picked: Mesh;
  private readonly barBack: Sprite;
  private readonly barFill: Sprite;
  private readonly barMaterial = new SpriteMaterial({ color: 0x57d163, depthTest: false, depthWrite: false, fog: false });
  /** A hero's health bar: its back and its fill; none of any other ball. */
  private readonly heroBar: { back: Sprite; fill: Sprite; material: SpriteMaterial } | null = null;
  /** The share of its health bar that is filled as last drawn; -1 where none is drawn. */
  heroShown = -1;
  private yaw: number;
  private turretYaw = 0;
  private blinkAt: number;
  private angryUntil = 0;
  private outAt = -1;
  private goneAt = -1;
  /** How far a ball that broke has run from where it stood. */
  private ran = 0;
  private seconds = 0;
  private selected = false;
  /** Hidden for good: out and gone, or off the field. */
  gone = false;
  /** Called once as the ball goes, with where it was. */
  onGone: ((at: Vector3) => void) | null = null;

  constructor(readonly element: Element, private readonly modelOf: Model, tag: string, private readonly land: LandView) {
    const info = modelOf.info;
    // What stands on tracks or wheels lies as the slope lies; a ball on its own feet stands upright.
    this.tilts = !['infantry', 'foot', 'horse'].includes(element.rule.model);
    this.model = modelOf.scene.clone(true);
    this.root.add(this.model);
    this.model.traverse((o) => {
      if (isMesh(o) && (o.material as Material).name === 'Flag') o.material = flagSkin(tag, info.flag ?? [0, 1]);
    });
    const node = (name: string): Object3D => {
      const o = this.model.getObjectByName(name);
      if (!o) throw new Error(`${modelOf.name}.glb has no ${name}`);
      return o;
    };
    this.body = node('Body');
    this.head = node('Head');
    this.face = node('Face');
    this.eyes = [node('EyeL'), node('EyeR')];
    this.brows = [node('BrowL'), node('BrowR')];
    this.dead = [node('DeadL'), node('DeadR')];
    this.plasters = [node('Plaster1'), node('Plaster2')];
    this.turret = this.model.getObjectByName('Turret');
    this.muzzle = node('Muzzle');
    for (const o of [...this.brows, ...this.dead, ...this.plasters]) o.visible = false;
    // The shells: what is of the line's colour and is no brow nor a dead eye's cross.
    const marks = new Set<Object3D>();
    for (const o of [...this.brows, ...this.dead]) o.traverse((m) => marks.add(m));
    this.model.traverse((o) => {
      if (isMesh(o) && (o.material as Material).name === 'Outline' && !marks.has(o)) this.lines.push(o);
    });
    // A rifle is carried on the side the camera sees: its holder mirrors it across the ball.
    const rifle = this.model.getObjectByName('Rifle');
    if (rifle?.parent) {
      this.rifleSide = new Group();
      rifle.parent.add(this.rifleSide);
      this.rifleSide.add(rifle);
    }

    this.mixer = new AnimationMixer(this.model);
    const beat = (element.id * 0.618) % 1;
    for (const clip of modelOf.clips) {
      const a = this.mixer.clipAction(clip);
      const loops = clip.name === 'Idle' || clip.name === 'March' || clip.name === 'Cheer';
      a.setLoop(loops ? LoopRepeat : LoopOnce, loops ? Infinity : 1);
      a.clampWhenFinished = !loops;
      a.weight = clip.name === 'Idle' ? 1 : 0;
      if (loops) {
        // Each ball on its own beat.
        a.time = beat * clip.duration;
        a.play();
      }
      this.actions.set(clip.name, a);
    }
    this.want.set('Idle', 1);

    const [ring, picked] = ringsOf(element.rule.radius);
    this.ring = new Mesh(ring, TEAM[element.side]);
    this.picked = new Mesh(picked, PICKED);
    this.picked.position.y = 0.004;
    this.picked.visible = false;
    this.foot.add(this.ring, this.picked);
    this.barBack = new Sprite(BAR_BACK);
    this.barFill = new Sprite(this.barMaterial);
    this.barBack.scale.set(BAR_W + 0.04, BAR_H + 0.04, 1);
    this.barFill.center.set(0, 0.5);
    this.barBack.renderOrder = 10;
    this.barFill.renderOrder = 11;
    this.over.add(this.barBack, this.barFill);
    if (element.health !== undefined) {
      const material = new SpriteMaterial({ color: HERO_GOLD, depthTest: false, depthWrite: false, fog: false });
      const back = new Sprite(BAR_BACK);
      const fill = new Sprite(material);
      back.scale.set(HERO_BAR_W + 0.04, HERO_BAR_H + 0.04, 1);
      fill.center.set(0, 0.5);
      back.renderOrder = 10;
      fill.renderOrder = 11;
      this.over.add(back, fill);
      this.heroBar = { back, fill, material };
    }
    this.over.visible = false;

    this.yaw = Math.PI / 2 - element.heading;
    this.blinkAt = 1 + 3 * beat;
    this.place(1);
    this.apply(this.yaw);
  }

  /** How whole it is: 1 unhurt, 0 as it goes out. */
  get health(): number {
    return MathUtils.clamp((this.element.org - RETREAT_ORG) / (1 - RETREAT_ORG), 0, 1);
  }

  /** The ball's middle, in the scene. */
  centre(out: Vector3): Vector3 {
    return out.copy(this.root.position).setY(this.root.position.y + (this.modelOf.info.centre ?? 0.3));
  }

  get radius(): number {
    return (this.modelOf.info.radius ?? 0.3) * 1.35;
  }

  /** The mouth of its gun, in the scene, with the piece turned to where it fires. */
  muzzleAt(out: Vector3): Vector3 {
    this.root.updateWorldMatrix(true, true);
    return this.muzzle.getWorldPosition(out);
  }

  setSelected(on: boolean): void {
    this.selected = on;
    this.picked.visible = on && !this.element.out;
  }

  /** The grass lies flat about it this far. */
  get trodden(): number {
    return this.element.rule.radius + 0.3;
  }

  /** It broke, and runs: of the time of powder, and out. */
  private get broke(): boolean {
    return this.element.out && this.element.rule.powder;
  }

  /** Puts it where the battle has it, on the ground there; `k`: how much of the way its height and its lean go at once. */
  private place(k: number): void {
    const e = this.element;
    const x = e.x + (e.side === 0 ? -1 : 1) * this.ran;
    const y = this.land.surface(x, e.y);
    const p = this.root.position;
    p.set(x, p.y + (y - p.y) * k, e.y);
    this.land.normal(x, e.y, _normal);
    this.lean.lerp(_normal, k).normalize();
    this.foot.position.set(x, p.y + RING_LIFT, e.y);
    this.foot.quaternion.setFromUnitVectors(UP, this.lean);
  }

  /** It fires at where `toward` is: the Fire clip, its brows down, the piece snapped round to its mark. */
  fire(toward: Vector3): void {
    if (this.element.out) return;
    const yaw = Math.atan2(toward.x - this.root.position.x, toward.z - this.root.position.z);
    if (this.turret) this.turretYaw = wrap(yaw - this.yaw);
    else this.yaw = yaw;
    this.apply(this.yaw);
    this.play('Fire');
    this.angryUntil = this.seconds + 4;
  }

  hit(): void {
    if (this.element.out || this.shot === 'Die') return;
    const a = this.shot ? this.actions.get(this.shot) : undefined;
    // A shot of its own is not broken off for a hit, nor a flinch for the next hit before it is half done.
    if (a && this.shot === 'Fire' && a.time < a.getClip().duration * 0.7) return;
    if (a && this.shot === 'Hit' && a.time < a.getClip().duration * 0.5) return;
    this.play('Hit');
  }

  knockOut(): void {
    this.outAt = this.seconds;
    if (this.broke) {
      this.shot = null;
      this.want.clear();
      this.want.set(this.base, 1);
      for (const o of this.brows) o.visible = false;
      this.foot.visible = false;
      this.over.visible = false;
      return;
    }
    this.play('Die');
    for (const o of this.eyes) o.visible = false;
    for (const o of this.brows) o.visible = false;
    for (const o of this.dead) o.visible = true;
    this.foot.visible = false;
    this.over.visible = false;
  }

  /** The clip it is in, for the page's hook: the one-shot over the loop under it. */
  get clip(): string {
    return this.shot ?? this.base;
  }

  private play(name: string): void {
    const a = this.actions.get(name);
    if (!a) return;
    a.reset();
    a.play();
    a.weight = Math.max(a.weight, 0.35);
    this.shot = name;
    this.want.clear();
    this.want.set(name, 1);
  }

  private setBase(name: string): void {
    if (this.base === name) return;
    this.base = name;
    if (!this.shot) {
      this.want.clear();
      this.want.set(name, 1);
    }
  }

  private apply(yaw: number): void {
    this.root.quaternion.setFromAxisAngle(UP, yaw);
    if (this.tilts) this.root.quaternion.premultiply(_tilt.setFromUnitVectors(UP, this.lean));
  }

  /**
   * A frame: `dt` seconds of the page, of which `moved` says whether the battle's clock ran (a ball on the march
   * stands still with it). `cheers`: its side has the field. `zoom`: the pixels a length of 1 takes at a distance
   * of 1 from the eye.
   */
  update(dt: number, camera: Camera, running: boolean, cheers: boolean, fleeing: boolean, zoom: number): void {
    if (this.gone) return;
    const e = this.element;
    this.seconds += dt;
    const info = this.modelOf.info;
    const lined = ((info.radius ?? 0.3) * zoom) / Math.max(0.5, camera.position.distanceTo(this.root.position)) >= LINE_FROM;
    if (lined !== this.lined) {
      this.lined = lined;
      for (const o of this.lines) o.visible = lined;
    }

    // Going: a ball out sinks after it has lain a while, one off the field goes at once.
    if (e.fled && this.goneAt < 0) this.goneAt = this.seconds;
    if (this.outAt >= 0 && this.goneAt < 0 && this.seconds - this.outAt > LINGER) this.goneAt = this.seconds;
    if (this.goneAt >= 0) {
      const k = (this.seconds - this.goneAt) / GO;
      if (k >= 1) {
        this.gone = true;
        this.root.visible = false;
        this.over.visible = false;
        this.foot.visible = false;
        this.onGone?.(this.centre(new Vector3()));
        return;
      }
      this.root.scale.setScalar(1 - ease(k));
    }

    const runs = this.broke;
    if (runs) this.ran += dt * RUN;
    const marching = runs || (isMoving(e) && !e.out);
    if (!e.out || runs) {
      this.place(Math.min(1, dt * 14));
      this.setBase(marching ? 'March' : cheers ? 'Cheer' : 'Idle');
      const want = Math.PI / 2 - (runs ? (e.side === 0 ? Math.PI : 0) : e.heading);
      if (marching || !this.turret) this.yaw += wrap(want - this.yaw) * Math.min(1, dt * (this.turret ? TURN_HULL : TURN));
      if (this.turret && marching) this.turretYaw += wrap(0 - this.turretYaw) * Math.min(1, dt * 3);
      this.apply(this.yaw);
    }

    // Clips: the one-shot over the loop under it.
    if (this.shot) {
      const a = this.actions.get(this.shot)!;
      if (this.shot !== 'Die' && (!a.isRunning() || a.time >= a.getClip().duration - 0.03)) {
        this.shot = null;
        this.want.clear();
        this.want.set(this.base, 1);
      }
    }
    for (const [name, a] of this.actions) {
      const target = this.want.get(name) ?? 0;
      const w = a.weight + (target - a.weight) * Math.min(1, dt * FADE);
      a.weight = Math.abs(w - target) < 0.004 ? target : w;
    }
    // A march stands still with the clock; a flight is hurried.
    this.mixer.update(marching && !running && !runs ? 0 : dt * ((fleeing || runs) && marching ? 1.5 : 1));

    // The flag and the eyes to the camera.
    const mid = this.root.position.y + (info.centre ?? 0.3);
    const cx = camera.position.x - this.root.position.x;
    const cz = camera.position.z - this.root.position.z;
    const bearing = wrap(Math.atan2(cx, cz) - this.yaw);
    const up = Math.atan2(camera.position.y - mid, Math.hypot(cx, cz));
    if (!e.out || runs) {
      this.body.rotation.set(-up, bearing, 0, 'YXZ');
      // The head: to the camera, less a glance toward where the ball is headed.
      const glance = Math.sign(bearing) * Math.min(Math.abs(bearing), GLANCE);
      this.head.rotation.set(0, bearing - glance, 0);
      this.face.rotation.set(-Math.min(up, MathUtils.degToRad(info.faceMax ?? 30)), 0, 0);
      if (this.turret) this.turret.rotation.y = this.turretYaw;
      if (this.rifleSide) {
        // The ball's right is toward -X in its own frame: where the camera is on its left, the rifle changes sides.
        const side = Math.sin(bearing);
        if (side > 0.2) this.rifleSide.scale.x = -1;
        else if (side < -0.2) this.rifleSide.scale.x = 1;
      }
      // Its face: a blink now and then, brows down in a fight, a plaster a third of its health lost.
      if (this.seconds >= this.blinkAt) this.blinkAt = this.seconds + 1.6 + 3.2 * ((e.id * 0.37 + this.seconds * 0.11) % 1);
      const shut = this.blinkAt - this.seconds > 0 && this.blinkAt - this.seconds < 0.11;
      for (const o of this.eyes) o.scale.y = shut ? 0.12 : 1;
      const angry = this.seconds < this.angryUntil && !cheers;
      for (const o of this.brows) o.visible = angry;
      const health = this.health;
      this.plasters[0]!.visible = health < 0.67;
      this.plasters[1]!.visible = health < 0.34;

      // Its health over its head, once it is hurt or picked.
      // A hero's own health is always over it: it is the one of its kind, and what it loses here it keeps.
      const hero = this.heroBar;
      const show = (health < 0.995 || this.selected || hero !== null) && !fleeing && !runs;
      this.over.visible = show;
      this.heroShown = -1;
      if (show) {
        const right = _right.setFromMatrixColumn(camera.matrixWorld, 0);
        const top = this.root.position.y + (info.top ?? 0.7) + 0.2;
        this.barBack.position.set(this.root.position.x, top, this.root.position.z);
        this.barFill.position.copy(this.barBack.position).addScaledVector(right, -BAR_W / 2);
        this.barFill.scale.set(Math.max(0.001, BAR_W * health), BAR_H, 1);
        this.barMaterial.color.setHex(health > 0.6 ? 0x57d163 : health > 0.3 ? 0xf2c230 : 0xef5148);
        if (hero) {
          const left = MathUtils.clamp(e.health ?? 0, 0, 1);
          hero.back.position.set(this.root.position.x, top + BAR_H / 2 + 0.05 + HERO_BAR_H / 2, this.root.position.z);
          hero.fill.position.copy(hero.back.position).addScaledVector(right, -HERO_BAR_W / 2);
          hero.fill.scale.set(Math.max(0.001, HERO_BAR_W * left), HERO_BAR_H, 1);
          hero.material.color.setHex(left > 0.3 ? HERO_GOLD : 0xef5148);
          this.heroShown = left;
        }
      }
      if (this.selected) this.picked.scale.setScalar(1 + 0.05 * Math.sin(this.seconds * 6));
    }
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.barMaterial.dispose();
    this.heroBar?.material.dispose();
    this.root.removeFromParent();
    this.over.removeFromParent();
    this.foot.removeFromParent();
  }
}

const _right = new Vector3();
const _normal = new Vector3();
const _tilt = new Quaternion();
