/**
 * God Mode's giant pancake on the map (ROADMAP R423, ADR-1350; after the one of the user's Cities: a pancake on its
 * edge with a breakfast for a face, on two legs in red sneakers, a fork in its hand). The sim has where it is by the
 * hour and its phase (`sim/systems/pancake.ts`); this draws it between the hours on the overlay, from paths alone.
 *
 * Standing (the walk, the crouch, the leap) it is a round face on legs over the place it stands on, as the map's
 * balls stand; flat (lying, sinking) it is the disc the flop lies on, the map's own view of it from above, of the
 * radius the sim crushed. Its drop from the sky plays on the render clock when it is first seen. Pure functions of
 * what is given.
 */
import { worldToScreen, wrapOffsets, SEAM_MARGIN, type Camera, type MapGeometry } from '../camera';

/** The phases as the sim numbers them (`PancakePhase`). */
export const WALK = 0;
export const CROUCH = 1;
export const JUMP = 2;
export const FLAT = 3;
export const SINK = 4;

/**
 * Its radius on the screen at the least, CSS px: far out it is this size at every zoom, as a unit's ball is (the user,
 * 19 December, ROADMAP R425); close in, where the ground its flop flattens is wider than this, it is as large as that
 * ground (ROADMAP R433).
 */
export const PANCAKE_PX = 44;

/** Its radii on the screen, CSS px, across and down: the reach at the view's zoom, `PANCAKE_PX` at the least (ROADMAP R433). */
export function pancakeRadii(reach: { rx: number; ry: number }, scale: number): [number, number] {
  return [Math.max(PANCAKE_PX, reach.rx * scale), Math.max(PANCAKE_PX, reach.ry * scale)];
}
/** The drop from the sky, ms of the render clock, and the height it comes from and leaps to, in its radii. */
export const DROP_MS = 1400;
export const DROP_HEIGHT = 9;
export const LEAP_HEIGHT = 4;
/** A step of its walk, km: the legs swing once in two. */
export const STRIDE_KM = 18;
const TAU = Math.PI * 2;

/** The pancake as the page has it at a frame. */
export interface PancakeView {
  /** Where it stands, cells. */
  x: number;
  y: number;
  phase: number;
  /** How far through its phase it is, 0 to 1. */
  t: number;
  /** The km it has walked: its gait. */
  walked: number;
  /** How far through its drop from the sky it is, 0 to 1 (1: down). */
  drop: number;
  /** 1 walking east, -1 west. */
  facing: number;
}

/** What was drawn, for the tests: where on the screen, how large, how high off the ground (CSS px), and whether it lay flat. */
export interface PancakeShown {
  x: number;
  y: number;
  r: number;
  lift: number;
  flat: boolean;
}

/** How high its feet are off the ground, in its radii: the drop's fall, the leap's arc. */
export function pancakeLift(v: PancakeView): number {
  if (v.drop < 1) return DROP_HEIGHT * (1 - v.drop) * (1 - v.drop);
  return v.phase === JUMP ? LEAP_HEIGHT * Math.sin(Math.PI * Math.min(1, v.t)) : 0;
}

/** The breakfast face on a disc of radius `r` about (0, 0), squashed down by `sy`. */
function face(ctx: CanvasRenderingContext2D, r: number, sy: number, facing: number): void {
  ctx.save();
  ctx.scale(1, sy);
  // Its edge, seen a little from the side it walks to, then the top of it.
  ctx.fillStyle = '#9a5f24';
  ctx.beginPath();
  ctx.ellipse(-facing * r * 0.1, r * 0.04, r, r, 0, 0, TAU);
  ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#f0c97a');
  g.addColorStop(0.7, '#dba24f');
  g.addColorStop(1, '#b97a30');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  // Syrup from the top of its head, running down in three drips.
  ctx.fillStyle = 'rgba(122, 62, 12, 0.82)';
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, -r * 0.78);
  ctx.quadraticCurveTo(0, -r * 1.12, r * 0.62, -r * 0.78);
  ctx.quadraticCurveTo(r * 0.6, -r * 0.42, r * 0.46, -r * 0.5);
  ctx.quadraticCurveTo(r * 0.34, -r * 0.7, r * 0.2, -r * 0.56);
  ctx.quadraticCurveTo(r * 0.1, -r * 0.3, -r * 0.04, -r * 0.58);
  ctx.quadraticCurveTo(-r * 0.2, -r * 0.74, -r * 0.34, -r * 0.56);
  ctx.quadraticCurveTo(-r * 0.5, -r * 0.36, -r * 0.62, -r * 0.78);
  ctx.fill();
  // The pat of butter on it.
  ctx.save();
  ctx.translate(-r * 0.08, -r * 0.82);
  ctx.rotate(-0.2);
  ctx.fillStyle = '#fff3a8';
  ctx.fillRect(-r * 0.17, -r * 0.1, r * 0.34, r * 0.2);
  ctx.fillStyle = '#f1d968';
  ctx.fillRect(-r * 0.17, r * 0.05, r * 0.34, r * 0.05);
  ctx.restore();
  for (const side of [-1, 1]) {
    // An eye of whipped cream, a blueberry in it, a chocolate chip for a brow.
    ctx.fillStyle = '#fffdf6';
    ctx.beginPath();
    ctx.arc(side * r * 0.36, -r * 0.16, r * 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#27306b';
    ctx.beginPath();
    ctx.arc(side * r * 0.36 + facing * r * 0.05, -r * 0.13, r * 0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(side * r * 0.36 + facing * r * 0.05 - r * 0.03, -r * 0.17, r * 0.03, 0, TAU);
    ctx.fill();
    ctx.save();
    ctx.translate(side * r * 0.36, -r * 0.44);
    ctx.rotate(side * 0.3);
    ctx.fillStyle = '#4a2a14';
    ctx.fillRect(-r * 0.15, -r * 0.045, r * 0.3, r * 0.09);
    ctx.restore();
    // A slice of banana for a cheek.
    ctx.fillStyle = '#f7e7a0';
    ctx.beginPath();
    ctx.arc(side * r * 0.6, r * 0.2, r * 0.13, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#e2c766';
    ctx.lineWidth = Math.max(1, r * 0.03);
    ctx.stroke();
  }
  // A strawberry for a nose.
  ctx.fillStyle = '#d8283a';
  ctx.beginPath();
  ctx.moveTo(-r * 0.13, r * 0.0);
  ctx.quadraticCurveTo(0, -r * 0.1, r * 0.13, r * 0.0);
  ctx.quadraticCurveTo(r * 0.1, r * 0.2, 0, r * 0.27);
  ctx.quadraticCurveTo(-r * 0.1, r * 0.2, -r * 0.13, r * 0.0);
  ctx.fill();
  ctx.fillStyle = '#3f9a3a';
  ctx.fillRect(-r * 0.08, -r * 0.07, r * 0.16, r * 0.05);
  // A rasher of bacon for a smile.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a8382c';
  ctx.lineWidth = Math.max(2, r * 0.13);
  ctx.beginPath();
  ctx.arc(0, r * 0.22, r * 0.44, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#f0b9a0';
  ctx.lineWidth = Math.max(1, r * 0.035);
  ctx.beginPath();
  ctx.arc(0, r * 0.22, r * 0.44, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

/** A leg from the hip (hx, hy) to a foot `len` below, swung by `swing` px, in a red sneaker. */
function leg(ctx: CanvasRenderingContext2D, hx: number, hy: number, len: number, swing: number, r: number, facing: number): void {
  const fx = hx + swing;
  const fy = hy + len;
  ctx.strokeStyle = '#7a4a1e';
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(fx, fy);
  ctx.stroke();
  ctx.fillStyle = '#d62b2b';
  ctx.beginPath();
  ctx.ellipse(fx + facing * r * 0.1, fy, r * 0.24, r * 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(fx + facing * r * 0.1 - r * 0.24, fy + r * 0.05, r * 0.48, r * 0.06);
}

/** An arm from the shoulder to a gloved hand; with `fork`, a fork held up in it. */
function arm(ctx: CanvasRenderingContext2D, sx: number, sy: number, hx: number, hy: number, r: number, fork: boolean): void {
  ctx.strokeStyle = '#7a4a1e';
  ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  if (fork) {
    ctx.strokeStyle = '#c9ced6';
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.beginPath();
    ctx.moveTo(hx, hy + r * 0.2);
    ctx.lineTo(hx, hy - r * 0.7);
    for (const k of [-1, 0, 1]) {
      ctx.moveTo(hx + k * r * 0.09, hy - r * 0.7);
      ctx.lineTo(hx + k * r * 0.09, hy - r * 0.98);
    }
    ctx.moveTo(hx - r * 0.09, hy - r * 0.7);
    ctx.lineTo(hx + r * 0.09, hy - r * 0.7);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(hx, hy, r * 0.13, 0, TAU);
  ctx.fill();
}

/** What was drawn of the reach, for the tests: its middle and half-widths on the screen (CSS px). */
export interface ReachShown {
  x: number;
  y: number;
  rx: number;
  ry: number;
  flat: boolean;
}

/**
 * The ground the flop flattens (ROADMAP R432), on the map under the figure, which far out is larger than it
 * (ADR-1352, ADR-1360) and so does not say: a ring at the sim's reach, dashed while the pancake is on its feet (where it would
 * come down), whole and filled once it lies there. `reach`: the sim's, in cells east-west and north-south at its row
 * (a cell is narrower in km toward the poles, so the ring is wider there).
 */
export function drawPancakeReach(ctx: CanvasRenderingContext2D, v: PancakeView, reach: { rx: number; ry: number }, cam: Camera, geo: MapGeometry, vw: number, vh: number): ReachShown | null {
  const [rx, ry] = [reach.rx * cam.scale, reach.ry * cam.scale];
  const flat = v.phase === FLAT || v.phase === SINK;
  let shown: ReachShown | null = null;
  ctx.save();
  for (const off of wrapOffsets(cam, geo, vw, SEAM_MARGIN)) {
    const [x, y] = worldToScreen(cam, v.x + off, v.y, vw, vh);
    if (x < -rx - 4 || x > vw + rx + 4 || y < -ry - 4 || y > vh + ry + 4) continue;
    shown = { x, y, rx, ry, flat };
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.fillStyle = flat ? 'rgba(150, 84, 20, 0.22)' : 'rgba(150, 84, 20, 0.08)';
    ctx.fill();
    ctx.setLineDash([]);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 244, 214, 0.7)';
    ctx.stroke();
    ctx.setLineDash(flat ? [] : [9, 7]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(110, 56, 10, 0.9)';
    ctx.stroke();
  }
  ctx.restore();
  return shown;
}

/** Draws the pancake (in the CSS-px transform of `ctx`) wherever the view shows it; returns what the last of them was, null when out of view. */
export function drawPancake(ctx: CanvasRenderingContext2D, v: PancakeView, reach: { rx: number; ry: number }, cam: Camera, geo: MapGeometry, vw: number, vh: number, now: number): PancakeShown | null {
  // As large as the ground it flattens where that is larger than its least size: standing, a round face as tall as
  // the reach is from north to south; lying, the reach's own oval.
  const [across, r] = pancakeRadii(reach, cam.scale);
  const lift = pancakeLift(v) * r;
  const flat = v.phase === FLAT || v.phase === SINK;
  let shown: PancakeShown | null = null;
  ctx.save();
  for (const off of wrapOffsets(cam, geo, vw, SEAM_MARGIN)) {
    const [x, y] = worldToScreen(cam, v.x + off, v.y, vw, vh);
    const room = r * 3 + lift;
    if (x < -room || x > vw + room || y < -room || y - lift > vh + room) continue;
    shown = { x, y, r, lift, flat };
    ctx.save();
    ctx.translate(x, y);
    if (flat) {
      ctx.scale(across / r, 1);
      // From above, on its back: the disc the flop lies on, wobbling like batter, its sneakers and gloves at its edge.
      const sink = v.phase === SINK ? Math.min(1, v.t) : 0;
      const land = v.phase === FLAT ? Math.min(1, v.t * 12) : 1;
      const wob = 1 + (v.phase === FLAT ? 0.025 * Math.sin(now / 160) * (1 - 0.5 * land) : 0);
      // The dust the flop throws out, in the first twelfth of its lying.
      if (land < 1) {
        ctx.strokeStyle = `rgba(235, 225, 200, ${0.8 * (1 - land)})`;
        ctx.lineWidth = Math.max(2, r * 0.12);
        ctx.beginPath();
        ctx.arc(0, 0, r * (1 + 0.9 * land), 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1 - sink;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.arc(r * 0.05, r * 0.07, r * (1 - 0.25 * sink), 0, TAU);
      ctx.fill();
      const s = (1 - 0.25 * sink) * wob;
      ctx.scale(s, s / wob / wob);
      for (const side of [-1, 1]) {
        leg(ctx, side * r * 0.3, r * 0.9, r * 0.22, 0, r, side);
        arm(ctx, side * r * 0.9, 0, side * r * 1.15, -r * 0.15, r, false);
      }
      face(ctx, r, 1, 0);
    } else {
      // The shadow under it, smaller the higher it is.
      const high = Math.min(1, lift / (DROP_HEIGHT * r));
      ctx.fillStyle = `rgba(0, 0, 0, ${0.32 * (1 - 0.6 * high)})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (0.9 - 0.4 * high), r * (0.3 - 0.13 * high), 0, 0, TAU);
      ctx.fill();
      // The crouch squashes it; the last of the leap turns it onto its back; the drop flips it as it falls.
      const crouch = v.phase === CROUCH ? Math.sin(Math.PI * Math.min(1, v.t) * 0.5) : 0;
      const tip = v.phase === JUMP && v.t > 0.6 ? (v.t - 0.6) / 0.4 : 0;
      const flip = v.drop < 1 ? Math.abs(Math.cos(v.drop * Math.PI * 3)) : 1;
      const step = v.phase === WALK && v.drop >= 1 ? (v.walked / STRIDE_KM) * Math.PI : 0;
      const bob = Math.abs(Math.sin(step)) * r * 0.08;
      const legs = r * 0.5 * (1 - 0.6 * crouch) * (1 - tip);
      const cy = -lift - legs - r * (1 - 0.2 * crouch) + bob;
      const swing = Math.sin(step) * r * 0.28;
      if (legs > 1) {
        leg(ctx, -r * 0.3, cy + r * 0.86, legs + r * 0.14 - bob, swing, r, v.facing || 1);
        leg(ctx, r * 0.3, cy + r * 0.86, legs + r * 0.14 - bob, -swing, r, v.facing || 1);
      }
      arm(ctx, -r * 0.92, cy, -r * 1.2, cy + r * 0.3 - swing * 0.6, r, false);
      arm(ctx, r * 0.92, cy, r * 1.25, cy - r * 0.25 + swing * 0.3, r, true);
      ctx.translate(0, cy);
      face(ctx, r, (1 - 0.2 * crouch) * flip * (1 - 0.15 * tip), v.facing);
    }
    ctx.restore();
  }
  ctx.restore();
  return shown;
}
