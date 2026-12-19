/**
 * God Mode's Halve on the screen (ROADMAP R429, ADR-1356; the user: "it should have some kind of art though when it
 * happens"): a great white-gloved hand, the map's own cartoon of the pancake's gloves, comes up over the middle of
 * the map with its middle finger on its thumb, snaps, and goes to dust with half of the world: a flash, a ring of
 * light out from the fingers, and motes that rise and fade.
 *
 * Its own drawing, from paths alone: no glove of metal, no stones, nothing of anybody else's. On the screen, not the
 * map: the same at every zoom and place. A pure function of the time since it began.
 */

/** The whole of it, ms of the render clock; the snap of the fingers, when the world is halved; the hand's coming. */
export const HALVING_MS = 3600;
export const SNAP_MS = 900;
export const RISE_MS = 500;
/** The motes of dust. */
export const MOTES = 140;
const TAU = Math.PI * 2;

/** What was drawn, for the tests: how far through (0 to 1), whether the fingers have snapped, the hand's and the dust's opacity. */
export interface HalvingShown {
  t: number;
  snapped: boolean;
  hand: number;
  dust: number;
}

/** A number of 0 to 1 from `i` and `k`: the motes' places, the same every time. */
function rnd(i: number, k: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

const ease = (x: number): number => 1 - (1 - x) * (1 - x);

/** A finger: a thick round-ended line from (x0, y0) to (x1, y1), white with a dark edge. */
function finger(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, w: number): void {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2b2620';
  ctx.lineWidth = w + Math.max(2, w * 0.14);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.strokeStyle = '#fbf7ee';
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

/** The hand about (0, 0), its palm of radius `u`, seen from its back, fingers up: `snap` 0 pinched, 1 snapped. */
function hand(ctx: CanvasRenderingContext2D, u: number, snap: number): void {
  const edge = Math.max(2, u * 0.07);
  // The cuff and the wrist.
  ctx.fillStyle = '#fbf7ee';
  ctx.strokeStyle = '#2b2620';
  ctx.lineWidth = edge;
  ctx.beginPath();
  ctx.roundRect(-u * 0.62, u * 0.78, u * 1.24, u * 0.62, u * 0.2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c9342b';
  ctx.beginPath();
  ctx.roundRect(-u * 0.62, u * 1.12, u * 1.24, u * 0.2, u * 0.08);
  ctx.fill();
  ctx.stroke();
  // The fingers curled into the palm behind: the ring finger and the little one.
  finger(ctx, u * 0.42, -u * 0.25, u * 0.5, -u * 0.72, u * 0.4);
  finger(ctx, u * 0.74, -u * 0.05, u * 0.86, -u * 0.42, u * 0.34);
  // The palm.
  ctx.fillStyle = '#fbf7ee';
  ctx.strokeStyle = '#2b2620';
  ctx.lineWidth = edge;
  ctx.beginPath();
  ctx.ellipse(0, u * 0.1, u, u * 0.92, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  // The knuckles on its back: four small bows.
  ctx.lineWidth = edge * 0.7;
  for (const sx of [-0.48, -0.16, 0.16, 0.48]) {
    ctx.beginPath();
    ctx.arc(u * sx, -u * 0.28 + u * 0.1 * Math.abs(sx), u * 0.13, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // The first finger, up; the thumb, across to the middle; the middle finger on the thumb's tip, then down on its root.
  finger(ctx, -u * 0.52, -u * 0.5, -u * 0.66, -u * 1.5, u * 0.42);
  const tip: [number, number] = [-u * 0.02 - u * 0.1 * snap, -u * 1.22 + u * 0.16 * snap];
  finger(ctx, -u * 0.95, -u * 0.1, tip[0], tip[1], u * 0.46);
  const mx = -u * 0.02 + (-u * 0.62 + u * 0.02) * snap;
  const my = -u * 1.3 + (-u * 0.3 + u * 1.3) * snap;
  finger(ctx, u * 0.08, -u * 0.55, mx, my, u * 0.42);
}

/**
 * Draws it at `ms` since it began on a screen of `vw` × `vh` CSS px; null once it is over (nothing drawn).
 */
export function drawHalving(ctx: CanvasRenderingContext2D, vw: number, vh: number, ms: number): HalvingShown | null {
  if (ms < 0 || ms >= HALVING_MS) return null;
  const snapped = ms >= SNAP_MS;
  const since = ms - SNAP_MS;
  const u = Math.max(28, Math.min(vw, vh) * 0.11);
  const cx = vw / 2;
  const cy = vh * 0.5 + u * 0.2;
  // The hand: up from below as it comes, a quick flick at the snap, then to dust over a second.
  const rise = ease(Math.min(1, ms / RISE_MS));
  const handA = snapped ? Math.max(0, 1 - since / 1100) : rise;
  const flick = snapped ? Math.min(1, since / 70) : 0;
  const dustA = snapped ? Math.max(0, Math.min(1, since / 200) * (1 - since / (HALVING_MS - SNAP_MS))) : 0;
  ctx.save();
  // The dusk that comes over the map with it.
  ctx.fillStyle = `rgba(20, 14, 10, ${0.28 * (snapped ? Math.max(0, 1 - since / 1800) : rise)})`;
  ctx.fillRect(0, 0, vw, vh);
  if (snapped) {
    // The flash, and the ring of light out from the fingers.
    const flash = Math.max(0, 1 - since / 420);
    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 246, 224, ${0.6 * flash})`;
      ctx.fillRect(0, 0, vw, vh);
    }
    const ring = Math.min(1, since / 1400);
    if (ring < 1) {
      ctx.strokeStyle = `rgba(255, 236, 190, ${0.85 * (1 - ring)})`;
      ctx.lineWidth = Math.max(2, u * 0.18 * (1 - ring));
      ctx.beginPath();
      ctx.arc(cx, cy - u * 1.2, ease(ring) * Math.hypot(vw, vh) * 0.6, 0, TAU);
      ctx.stroke();
    }
  }
  if (handA > 0) {
    ctx.save();
    ctx.globalAlpha = handA;
    // A wind-up before the snap: it trembles a little, and leans into it.
    const lean = snapped ? 0 : 0.05 * Math.sin(ms / 38) * Math.min(1, ms / SNAP_MS);
    ctx.translate(cx, cy + (1 - rise) * u * 1.6);
    ctx.rotate(-0.12 + lean);
    hand(ctx, u, flick);
    ctx.restore();
    // The spark at the fingers, for a moment.
    if (snapped && since < 260) {
      const s = 1 - since / 260;
      ctx.strokeStyle = `rgba(255, 244, 200, ${s})`;
      ctx.lineWidth = Math.max(2, u * 0.08);
      ctx.lineCap = 'round';
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.2;
        const r0 = u * (0.35 + 0.5 * (1 - s));
        const r1 = u * (0.75 + 0.9 * (1 - s));
        ctx.beginPath();
        ctx.moveTo(cx - u * 0.15 + Math.cos(a) * r0, cy - u * 1.2 + Math.sin(a) * r0);
        ctx.lineTo(cx - u * 0.15 + Math.cos(a) * r1, cy - u * 1.2 + Math.sin(a) * r1);
        ctx.stroke();
      }
    }
  }
  if (dustA > 0) {
    // The dust: motes over the whole of the map, half of them off the hand, drifting up and to the east as they fade.
    const f = since / (HALVING_MS - SNAP_MS);
    for (let i = 0; i < MOTES; i++) {
      const ofHand = i % 2 === 0;
      const x0 = ofHand ? cx + (rnd(i, 0) - 0.5) * u * 2.4 : rnd(i, 0) * vw;
      const y0 = ofHand ? cy + (rnd(i, 1) - 0.6) * u * 3 : rnd(i, 1) * vh;
      const drift = (0.5 + rnd(i, 2)) * f;
      const x = x0 + drift * u * 2.2 + Math.sin(f * 6 + i) * u * 0.12;
      const y = y0 - drift * u * 2.6;
      const r = Math.max(1, u * (0.03 + 0.07 * rnd(i, 3)) * (1 - 0.5 * f));
      ctx.fillStyle = ofHand ? `rgba(240, 232, 214, ${dustA * (0.5 + 0.5 * rnd(i, 4))})` : `rgba(198, 176, 140, ${dustA * (0.4 + 0.5 * rnd(i, 4))})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
  return { t: ms / HALVING_MS, snapped, hand: handA, dust: dustA };
}
