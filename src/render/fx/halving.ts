/**
 * God Mode's Halve on the screen (ROADMAP R429, ADR-1356; the user: "it should have some kind of art though when it
 * happens"): a great hand in a knight's steel gauntlet comes up over the middle of the map, its thumb and middle
 * finger coming together, presses them, and snaps: the middle finger whips down onto the heel of the hand, where a
 * comic's burst and its sound's bows say so, the thumb flies up; it holds there a moment and goes to dust with half
 * of the world: a flash, a ring of light, and motes that rise and fade (the snap and the gauntlet: ROADMAP R434, the
 * user: "make the snap so it looks more like a snap", "the glove more like a medieval gauntlet").
 *
 * Its own drawing, from paths alone: plain riveted steel plate as a museum's, no gold, no stones, nothing of anybody
 * else's. On the screen, not the map: the same at every zoom and place. A pure function of the time since it began.
 */

/** The whole of it, ms of the render clock; the snap of the fingers, when the world is halved; the hand's coming. */
export const HALVING_MS = 3600;
export const SNAP_MS = 900;
export const RISE_MS = 500;
/** The motes of dust. */
export const MOTES = 140;
const TAU = Math.PI * 2;

/** After the snap: the fingers' whip, the hand held as it snapped, its going to dust, the burst where the finger landed. */
export const WHIP_MS = 60;
export const HOLD_MS = 450;
export const FADE_MS = 900;
export const BURST_MS = 420;
/** The points of the burst. */
export const BURST_POINTS = 11;

/**
 * What was drawn, for the tests: how far through (0 to 1), whether the fingers have snapped, the hand's and the dust's
 * opacity, how far the thumb and the middle finger are from each other before the snap (1 apart, 0 pressed), how far
 * the middle finger has come down (0 on the thumb, 1 on the heel of the hand), the burst's opacity.
 */
export interface HalvingShown {
  t: number;
  snapped: boolean;
  hand: number;
  dust: number;
  apart: number;
  whip: number;
  burst: number;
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

const EDGE = '#22262d';
const STEEL = '#aeb7c1';
const SHADE = '#7f8994';
const LIGHT = '#e6ebf0';
const BRASS = '#c9a24a';

type Pt = [number, number];
const mix = (p: Pt, q: Pt, k: number): Pt => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];

/** A finger of plate through `pts` (its root, its joints, its tip), `w` wide: steel with a dark edge, a light down it, a lame across each bone and a rivet at each joint. */
function digit(ctx: CanvasRenderingContext2D, pts: Pt[], w: number): void {
  const path = (dx: number): void => {
    ctx.beginPath();
    ctx.moveTo(pts[0]![0] + dx, pts[0]![1]);
    for (const q of pts.slice(1)) ctx.lineTo(q[0] + dx, q[1]);
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = w + Math.max(2, w * 0.16);
  path(0);
  ctx.strokeStyle = STEEL;
  ctx.lineWidth = w;
  path(0);
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = w * 0.2;
  path(-w * 0.2);
  // The lames: a seam across the middle of each bone.
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = Math.max(1, w * 0.07);
  ctx.lineCap = 'butt';
  for (let i = 1; i < pts.length; i++) {
    const [p, q] = [pts[i - 1]!, pts[i]!];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [nx, ny] = [(-(q[1] - p[1]) / len) * w * 0.5, ((q[0] - p[0]) / len) * w * 0.5];
    const m = mix(p, q, 0.55);
    ctx.beginPath();
    ctx.moveTo(m[0] - nx, m[1] - ny);
    ctx.lineTo(m[0] + nx, m[1] + ny);
    ctx.stroke();
  }
  ctx.fillStyle = SHADE;
  for (const q of pts.slice(1, -1)) {
    ctx.beginPath();
    ctx.arc(q[0], q[1], w * 0.2, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
}

/** Where on the hand the thumb and the middle finger press, and where the finger lands: the heel of the hand, by the thumb's root (in palms). */
const PINCH: Pt = [0.1, -1.72];
const HEEL: Pt = [-0.42, -0.02];

/**
 * The gauntlet about (0, 0), its hand plate of radius `u`, fingers up: `apart` 1 with the thumb and the middle finger
 * open, 0 pressed tip to tip; `whip` 0 pressed, 1 snapped (the finger down across the hand on its heel, the thumb up).
 */
function hand(ctx: CanvasRenderingContext2D, u: number, apart: number, whip: number): void {
  const edge = Math.max(2, u * 0.07);
  const at = (p: Pt): Pt => [p[0] * u, p[1] * u];
  ctx.lineJoin = 'round';
  // The cuff: a flared bell of plate to the forearm, a ridge down it, a brass rim with rivets, a band at the wrist.
  ctx.fillStyle = STEEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = edge;
  ctx.beginPath();
  ctx.moveTo(-u * 0.6, u * 0.8);
  ctx.lineTo(u * 0.6, u * 0.8);
  ctx.lineTo(u * 1.02, u * 2.05);
  ctx.lineTo(-u * 1.02, u * 2.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = LIGHT;
  ctx.beginPath();
  ctx.moveTo(-u * 0.42, u * 0.9);
  ctx.lineTo(-u * 0.24, u * 0.9);
  ctx.lineTo(-u * 0.5, u * 1.84);
  ctx.lineTo(-u * 0.78, u * 1.84);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = edge * 0.6;
  ctx.beginPath();
  ctx.moveTo(0, u * 0.9);
  ctx.lineTo(0, u * 1.86);
  ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.lineWidth = edge;
  ctx.beginPath();
  ctx.moveTo(-u * 0.95, u * 1.86);
  ctx.lineTo(u * 0.95, u * 1.86);
  ctx.lineTo(u * 1.02, u * 2.05);
  ctx.lineTo(-u * 1.02, u * 2.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = SHADE;
  ctx.beginPath();
  ctx.roundRect(-u * 0.66, u * 0.72, u * 1.32, u * 0.24, u * 0.08);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = LIGHT;
  ctx.lineWidth = edge * 0.5;
  for (const sx of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.arc(u * sx, u * 0.84, u * 0.05, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  // The fingers curled into the palm behind: the ring finger and the little one, bent over at their joints.
  digit(ctx, [at([0.44, -0.3]), at([0.52, -0.82]), at([0.36, -0.5])], u * 0.36);
  digit(ctx, [at([0.76, -0.08]), at([0.88, -0.52]), at([0.72, -0.24])], u * 0.3);
  // The plate over the back of the hand, a seam across it.
  ctx.fillStyle = STEEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = edge;
  ctx.beginPath();
  ctx.ellipse(0, u * 0.1, u, u * 0.92, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = LIGHT;
  ctx.lineWidth = u * 0.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, u * 0.1, u * 0.78, Math.PI * 1.08, Math.PI * 1.4);
  ctx.stroke();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = edge * 0.6;
  ctx.beginPath();
  ctx.arc(0, -u * 0.5, u * 1.2, Math.PI * 0.3, Math.PI * 0.7);
  ctx.stroke();
  // The knuckle plate's four domes.
  ctx.fillStyle = LIGHT;
  for (const sx of [-0.5, -0.17, 0.17, 0.5]) {
    ctx.beginPath();
    ctx.arc(u * sx, -u * 0.42 + u * 0.14 * Math.abs(sx), u * 0.15, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  // The first finger, up. The thumb: to the pinch, and up past it when the finger is gone from its tip. The middle
  // finger: hooked over to the thumb's tip, then down across the hand onto its heel.
  digit(ctx, [at([-0.52, -0.5]), at([-0.78, -1.04]), at([-1.0, -1.6])], u * 0.38);
  const open = 0.34 * apart;
  const thumbTip = mix([PINCH[0] - open, PINCH[1] + open * 0.5], [-0.36, -1.78], whip);
  digit(ctx, [at([-0.9, -0.02]), at(mix([-0.6, -0.96], [-0.7, -0.92], whip)), at(thumbTip)], u * 0.42);
  const joint = mix([0.6 + open * 0.5, -1.4], [-0.02, -0.86], whip);
  const tip = mix([PINCH[0] + open, PINCH[1] - open * 0.3], HEEL, whip);
  digit(ctx, [at([0.14, -0.52]), at(joint), at(tip)], u * 0.38);
}

/** The burst where the finger landed, about (0, 0): a comic's star of `BURST_POINTS` points, `r` to its points. */
function burst(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let k = 0; k < BURST_POINTS * 2; k++) {
    const a = (k / (BURST_POINTS * 2)) * TAU - 0.3;
    const d = k % 2 === 0 ? r * (0.82 + 0.18 * rnd(k, 9)) : r * 0.46;
    if (k === 0) ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d);
    else ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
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
  // The hand: up from below as it comes, its thumb and middle finger closing; pressed and trembling; the whip of the
  // snap; held as it snapped, then to dust.
  const rise = ease(Math.min(1, ms / RISE_MS));
  const handA = snapped ? Math.max(0, Math.min(1, 1 - (since - HOLD_MS) / FADE_MS)) : rise;
  const apart = snapped ? 0 : 1 - ease(Math.min(1, ms / (RISE_MS * 1.2)));
  const whip = snapped ? Math.min(1, since / WHIP_MS) : 0;
  const burstA = snapped && since < BURST_MS ? 1 - (since / BURST_MS) * (since / BURST_MS) : 0;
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
    // The press before the snap: it trembles ever more, and leans into it; the snap kicks it back.
    const press = snapped ? 0 : Math.max(0, (ms - RISE_MS) / (SNAP_MS - RISE_MS));
    const lean = snapped ? 0.16 * Math.exp(-since / 110) : 0.05 * Math.sin(ms / 30) * press - 0.06 * press;
    ctx.translate(cx, cy + (1 - rise) * u * 1.6);
    ctx.rotate(-0.12 + lean);
    hand(ctx, u, apart, whip);
    if (snapped && since < 170) {
      // The finger's way down, smeared: a bow of light from the thumb's tip to the heel of the hand.
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.6 * (1 - since / 170)})`;
      ctx.lineWidth = u * 0.34;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(PINCH[0] * u, PINCH[1] * u);
      ctx.quadraticCurveTo(u * 0.5, -u * 0.7, HEEL[0] * u, HEEL[1] * u);
      ctx.stroke();
    }
    if (burstA > 0) {
      // Where it landed: the burst, growing as it goes, and the sound's bows out from it on either side.
      const grow = ease(Math.min(1, since / 140));
      ctx.globalAlpha = burstA;
      ctx.translate(HEEL[0] * u, HEEL[1] * u);
      ctx.fillStyle = '#fff1a6';
      ctx.strokeStyle = EDGE;
      ctx.lineWidth = Math.max(2, u * 0.06);
      ctx.lineJoin = 'miter';
      burst(ctx, u * (0.5 + 0.55 * grow));
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, u * 0.03);
      burst(ctx, u * (0.24 + 0.24 * grow));
      ctx.strokeStyle = `rgba(255, 246, 214, 0.95)`;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const r = u * (1.25 + 0.42 * k + 0.5 * grow);
        ctx.lineWidth = Math.max(2, u * (0.1 - 0.02 * k));
        for (const side of [0, Math.PI]) {
          ctx.beginPath();
          ctx.arc(0, 0, r, side - 0.34, side + 0.34);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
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
  return { t: ms / HALVING_MS, snapped, hand: handA, dust: dustA, apart, whip, burst: burstA };
}
