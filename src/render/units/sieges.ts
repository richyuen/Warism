/**
 * The marks of a time of fortresses (ROADMAP R528). A fortress is a small star at its town's dot, the outline such a place had on the maps of its time (`starPath`; drawn by
 * `labels/cityLabels.ts`). One that is besieged has a mark over the units, at T0 to T2: the star in a dark disc, and about it a ring that fills from the top, clockwise and in
 * the besiegers' colour, with the share of the siege's time that is gone.
 */
import { SIEGE_STRIDE } from '../../shared/protocol';
import { itemOffsets, worldToScreen, type Camera, type MapGeometry } from '../camera';

/** The disc's radius, CSS px (before the unit size), and the ring's width. */
export const SIEGE_MARK_PX = 9;
export const SIEGE_RING_PX = 3;
const BASTIONS = 6;
/** Where the outline turns in between two bastions, as a share of their reach. */
const WAIST = 0.55;

/** The outline of a star of reach `r` about (x, y), one bastion up. */
export function starPath(ctx: Pick<CanvasRenderingContext2D, 'beginPath' | 'moveTo' | 'lineTo' | 'closePath'>, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let k = 0; k < 2 * BASTIONS; k++) {
    const a = (Math.PI * k) / BASTIONS - Math.PI / 2;
    const d = k % 2 === 0 ? r : r * WAIST;
    if (k === 0) ctx.moveTo(x + d * Math.cos(a), y + d * Math.sin(a));
    else ctx.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  ctx.closePath();
}

export interface SiegeMark {
  fort: number;
  x: number;
  y: number;
  /** From its middle to the ring's outer edge. */
  r: number;
}

/** Draws the marks of `sieges` (a snapshot's, SIEGE_STRIDE each) at `alpha`, each in the colour of who leads the siege; their places on the screen. */
export function drawSieges(ctx: CanvasRenderingContext2D, sieges: ArrayLike<number>, cam: Camera, geo: MapGeometry, vw: number, vh: number, alpha: number, tint: (nation: number) => string, size = 1): SiegeMark[] {
  const out: SiegeMark[] = [];
  if (alpha <= 0.01 || sieges.length === 0) return out;
  const offs = itemOffsets(cam, geo, vw);
  const disc = SIEGE_MARK_PX * size;
  const ring = SIEGE_RING_PX * size;
  const r = disc + ring + 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i + SIEGE_STRIDE <= sieges.length; i += SIEGE_STRIDE) {
    for (const off of offs) {
      const [x, y] = worldToScreen(cam, sieges[i + 1]! + off, sieges[i + 2]!, vw, vh);
      if (x < -r || y < -r || x > vw + r || y > vh + r) continue;
      out.push({ fort: sieges[i]!, x, y, r });
      ctx.fillStyle = 'rgba(34, 27, 20, 0.94)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = ring;
      ctx.strokeStyle = 'rgba(233, 220, 184, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, disc + ring / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = tint(sieges[i + 4]!);
      ctx.beginPath();
      ctx.arc(x, y, disc + ring / 2, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, Math.max(0.02, sieges[i + 5]!)));
      ctx.stroke();
      starPath(ctx, x, y, disc - 1.5 * size);
      ctx.fillStyle = '#f0e2bb';
      ctx.fill();
    }
  }
  ctx.restore();
  return out;
}
