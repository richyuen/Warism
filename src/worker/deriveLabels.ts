/**
 * Nation label curves (SPEC §8, PLAN 1.29), derived from the controller layer (not sim state).
 *
 * Per nation, the 4-connected component holding its capital (when ≥ MIN_CELLS, else its largest;
 * x unwrapped across the date line during the flood) gives a principal axis (PCA, read left to right). Along it, the robust extent [5%, 95%]
 * of the projected cells has length L; the mean perpendicular offsets of the cells near 10%, 50%
 * and 90% of it give three mid-line points, and the quadratic Bézier through them (control
 * c = 2·p1 − (p0 + p2)/2) is the label's baseline. Half-thickness = 1.2 × the perpendicular
 * standard deviation. Components under MIN_CELLS get no label. Cost: one flood over all
 * controlled cells, so the worker recomputes at most every few seconds.
 */

import { bezierAt } from '../shared/nationLabels';

export const MIN_CELLS = 24;

/**
 * The turn and the curve of a name (ROADMAP R92b, ADR-1082; the user: "white upright country names"; "POLAND" ran
 * at 60 degrees). A baseline is turned at most MAX_TILT from level: a land whose long axis is steeper has its name
 * along the axis at MAX_TILT through its middle, as long as the land is there (`fit` with a strip). Unless the land
 * is so narrow that such a name would be under STEEP_KEEP of the one along its axis (Chile, Norway): that land keeps
 * the name along its axis. And a baseline bows at most MAX_BEND of its length to either side.
 */
export const MAX_TILT = (30 * Math.PI) / 180;
export const STEEP_KEEP = 0.4;
export const MAX_BEND = 0.15;

/**
 * How much of a baseline may lie on another nation's land (ROADMAP R465, ADR-1391; the user: "Norway looks drawn on the
 * wrong place?"). One line through the middle of a land that bends about its neighbour leaves it: at MAX_TILT Norway's
 * went over Sweden for 0.71 of its length and came back in the far north. A baseline over MAX_STRAY is cut to its
 * longest stretch on no other nation's land before the two ways of laying it are weighed.
 */
export const MAX_STRAY = 0.15;
const STRAY_STEPS = 64;
/** Half a capital's height for a cell of a label's half-thickness (its font is twice that, a capital 0.7 of the font). */
const CAP_HALF = 0.7;

/** Whose the land at a point is: the named nation's, no one's (the sea), another's. */
type Whose = (x: number, y: number) => number;
const [SEA, OWN, FOREIGN] = [0, 1, 2];

export function deriveNationLabels(controller: Uint16Array, w: number, h: number, wrapX: boolean, capitals: ReadonlyMap<number, number> = new Map()): Float64Array {
  const n = w * h;
  const comp = new Int32Array(n).fill(-1);
  const ux = new Float64Array(n); // unwrapped x of each cell in its component
  // Per nation, the largest component: [nation] → {start, size}.
  const best = new Map<number, { start: number; size: number }>();
  /** The cells of each component. */
  const sizes: number[] = [];
  // A cell is put on it once, when it is given its component: no array is made for a cell (ROADMAP R462).
  const stack = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    const id = controller[s]!;
    if (id === 0 || comp[s] !== -1) continue;
    const mine = sizes.length;
    let size = 0;
    let top = 0;
    comp[s] = mine;
    ux[s] = s % w;
    stack[top++] = s;
    while (top > 0) {
      const c = stack[--top]!;
      size++;
      const x = c % w;
      const at = ux[c]!;
      // Above, below, to the left and to the right, over the date line where the map goes round.
      let m = c - w;
      if (m >= 0 && comp[m] === -1 && controller[m] === id) {
        comp[m] = mine;
        ux[m] = at;
        stack[top++] = m;
      }
      m = c + w;
      if (m < n && comp[m] === -1 && controller[m] === id) {
        comp[m] = mine;
        ux[m] = at;
        stack[top++] = m;
      }
      m = x > 0 ? c - 1 : wrapX ? c + w - 1 : -1;
      if (m >= 0 && comp[m] === -1 && controller[m] === id) {
        comp[m] = mine;
        ux[m] = at - 1;
        stack[top++] = m;
      }
      m = x < w - 1 ? c + 1 : wrapX ? c - w + 1 : -1;
      if (m >= 0 && comp[m] === -1 && controller[m] === id) {
        comp[m] = mine;
        ux[m] = at + 1;
        stack[top++] = m;
      }
    }
    sizes.push(size);
    const b = best.get(id);
    if (!b || size > b.size) best.set(id, { start: s, size });
  }
  // The labelled component: the one holding the capital when it is big enough (France's name
  // belongs on France, not on Algeria), else the largest.
  const bestComp = new Map<number, number>();
  /** Of each component: which of the labelled ones it is, or -1. */
  const slot = new Int32Array(sizes.length).fill(-1);
  const xs = new Map<number, Float64Array>();
  const ys = new Map<number, Float64Array>();
  const cols: { x: Float64Array; y: Float64Array; n: number }[] = [];
  for (const [id, { start, size }] of best) {
    const cap = capitals.get(id);
    const capComp = cap !== undefined && controller[cap] === id ? comp[cap]! : -1;
    const of = capComp >= 0 && sizes[capComp]! >= MIN_CELLS ? capComp : size >= MIN_CELLS ? comp[start]! : -1;
    if (of < 0) continue;
    bestComp.set(id, of);
    slot[of] = cols.length;
    const col = { x: new Float64Array(sizes[of]!), y: new Float64Array(sizes[of]!), n: 0 };
    cols.push(col);
    xs.set(id, col.x);
    ys.set(id, col.y);
  }
  // One pass: gather each nation's cells in its labelled component.
  for (let c = 0; c < n; c++) {
    const of = comp[c]!;
    if (of < 0 || slot[of]! < 0) continue;
    const col = cols[slot[of]!]!;
    col.x[col.n] = ux[c]! + 0.5;
    col.y[col.n++] = Math.floor(c / w) + 0.5;
  }
  const out: number[] = [];
  for (const id of [...bestComp.keys()].sort((a, b) => a - b)) {
    const at: Whose = (x, y) => {
      const cx = Math.floor(x);
      const cy = Math.floor(y);
      if (cy < 0 || cy >= h || (!wrapX && (cx < 0 || cx >= w))) return SEA;
      const c = controller[cy * w + (((cx % w) + w) % w)]!;
      return c === id ? OWN : c === 0 ? SEA : FOREIGN;
    };
    const label = labelOf(xs.get(id)!, ys.get(id)!, at);
    if (label) out.push(id, ...label, xs.get(id)!.length);
  }
  return Float64Array.from(out);
}

/** [x0, y0, cx, cy, x2, y2, length, thickness] for a cell set, or null when degenerate. */
function labelOf(xs: Float64Array, ys: Float64Array, at: Whose): number[] | null {
  const m = xs.length;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < m; i++) {
    mx += xs[i]!;
    my += ys[i]!;
  }
  mx /= m;
  my /= m;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (let i = 0; i < m; i++) {
    const dx = xs[i]! - mx;
    const dy = ys[i]! - my;
    sxx += dx * dx;
    syy += dy * dy;
    sxy += dx * dy;
  }
  // The long axis, read left to right: its angle from level, within a quarter turn either way.
  let theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  if (Math.cos(theta) < 0) theta += Math.PI;
  theta = Math.atan2(Math.sin(theta), Math.cos(theta));
  const axis = fit(xs, ys, mx, my, theta, false);
  const along = kept(axis, at);
  if (Math.abs(theta) <= MAX_TILT) return along === axis ? along : roomed(along, at);
  // Steeper than a name is turned: across the land at MAX_TILT, through its middle.
  const across = fit(xs, ys, mx, my, Math.sign(theta) * MAX_TILT, true);
  const level = kept(across, at);
  const pick = (one: number[] | null, other: number[] | null): number[] | null => (one && (!other || one[6]! >= STEEP_KEEP * other[6]!) ? one : other);
  const best = pick(level, along);
  // The line it would have had if none was cut: the name is as it always was.
  return best === pick(across, axis) ? best : roomed(best, at);
}

/** `label`, or where more than MAX_STRAY of its baseline is on another nation's land its longest stretch that is not. */
function kept(label: number[] | null, at: Whose): number[] | null {
  if (!label) return null;
  const [x0, y0, cx, cy, x2, y2, length, thickness] = label as [number, number, number, number, number, number, number, number];
  let stray = 0;
  let from = 0;
  let [a, b] = [0, 0];
  for (let i = 0; i < STRAY_STEPS; i++) {
    if (at(...bezierAt(x0, y0, cx, cy, x2, y2, (i + 0.5) / STRAY_STEPS)) === FOREIGN) {
      stray++;
      from = i + 1;
    } else if (i + 1 - from > b - a) [a, b] = [from, i + 1];
  }
  if (stray <= MAX_STRAY * STRAY_STEPS || b === a) return label;
  // The same curve from `t0` to `t1`: its ends, and the control point where their tangents meet.
  const [t0, t1] = [a / STRAY_STEPS, b / STRAY_STEPS];
  const p0 = bezierAt(x0, y0, cx, cy, x2, y2, t0);
  const p2 = bezierAt(x0, y0, cx, cy, x2, y2, t1);
  const on = (p: number, c: number, q: number): number => (1 - t0) * (1 - t1) * p + (t0 + t1 - 2 * t0 * t1) * c + t0 * t1 * q;
  return [p0[0], p0[1], on(x0, cx, x2), on(y0, cy, y2), p2[0], p2[1], length * (t1 - t0), thickness];
}

/**
 * A name that had to be moved off its neighbour, given the room there is beside it: its line slid sideways, by whole
 * cells, to where the nearest of another nation's land is furthest from it, on its own land for three quarters of its
 * way, and its letters no taller than reach that land. The sea is room.
 */
function roomed(label: number[] | null, at: Whose): number[] | null {
  if (!label) return null;
  const [x0, y0, cx, cy, x2, y2, length, thickness] = label as [number, number, number, number, number, number, number, number];
  const chord = Math.max(1e-9, Math.hypot(x2 - x0, y2 - y0));
  const [vx, vy] = [-(y2 - y0) / chord, (x2 - x0) / chord];
  const most = CAP_HALF * thickness;
  const N = 32;
  let best = { off: 0, room: -1 };
  // From where it is outward, so that of two as good the nearer is kept.
  for (let k = 0; k <= 2 * Math.ceil(most); k++) {
    const off = k % 2 ? (k + 1) / 2 : -k / 2;
    let room = most;
    let own = 0;
    for (let i = 0; i <= N; i++) {
      const [bx, by] = bezierAt(x0, y0, cx, cy, x2, y2, i / N);
      const [px, py] = [bx + off * vx, by + off * vy];
      if (at(px, py) === OWN) own++;
      // Not at its ends: a cut line begins and ends at a border, and the letters stand within it.
      if (i < N / 8 || i > (7 * N) / 8) continue;
      for (let d = 0; d < room; d += 0.5) if (at(px + d * vx, py + d * vy) === FOREIGN || at(px - d * vx, py - d * vy) === FOREIGN) room = d;
    }
    if (own >= 0.75 * (N + 1) && room > best.room) best = { off, room };
  }
  if (best.room <= 0) return label;
  const [dx, dy] = [best.off * vx, best.off * vy];
  return [x0 + dx, y0 + dy, cx + dx, cy + dy, x2 + dx, y2 + dy, length, best.room / CAP_HALF];
}

/**
 * The baseline along the axis at `theta` through (mx, my). `strip`: the axis is not the land's long one, so the
 * name's reach is the land's along that line, not the whole land's shadow on it: only the cells within a strip
 * about the line count for its ends and its mid-line.
 */
function fit(xs: Float64Array, ys: Float64Array, mx: number, my: number, theta: number, strip: boolean): number[] | null {
  const m = xs.length;
  const ux = Math.cos(theta);
  const uy = Math.sin(theta);
  const vx = -uy;
  const vy = ux;
  const tAll = new Float64Array(m);
  const sAll = new Float64Array(m);
  let s2 = 0;
  for (let i = 0; i < m; i++) {
    const dx = xs[i]! - mx;
    const dy = ys[i]! - my;
    tAll[i] = dx * ux + dy * uy;
    sAll[i] = dx * vx + dy * vy;
    s2 += sAll[i]! * sAll[i]!;
  }
  const spread = Math.sqrt(s2 / m);
  // The strip: half the land's spread across the line either side of it, two cells at least.
  const half = strip ? Math.max(2, 0.5 * spread) : Infinity;
  // Those kept moved to the front, in their order.
  let k = 0;
  for (let i = 0; i < m; i++) {
    if (Math.abs(sAll[i]!) > half) continue;
    tAll[k] = tAll[i]!;
    sAll[k++] = sAll[i]!;
  }
  if (k < 3) return null;
  const t = tAll.subarray(0, k);
  const s = sAll.subarray(0, k);
  const sorted = t.slice().sort();
  const lo = sorted[Math.floor(0.05 * (k - 1))]!;
  const hi = sorted[Math.floor(0.95 * (k - 1))]!;
  const L = hi - lo;
  if (L < 3) return null;
  const thickness = 1.2 * spread;
  /** The land's middle across the line at `frac` of the reach: where along the line, and how far to its side. */
  const mid = (frac: number): [number, number] => {
    const ti = lo + frac * L;
    let sum = 0;
    let cnt = 0;
    for (let i = 0; i < k; i++) {
      if (Math.abs(t[i]! - ti) < L / 10) {
        sum += s[i]!;
        cnt++;
      }
    }
    return [ti, cnt > 0 ? sum / cnt : 0];
  };
  const point = ([ti, si]: [number, number]): [number, number] => [mx + ti * ux + si * vx, my + ti * uy + si * vy];
  const [m0, m1, m2] = [mid(0.1), mid(0.5), mid(0.9)];
  // Across a land at MAX_TILT the two ends stand as far to the line's side as each other: the chord is at MAX_TILT,
  // and no steeper for the land's lean (at 75 degrees a slab's name came out at 32).
  if (strip) m0[1] = m2[1] = (m0[1] + m2[1]) / 2;
  const p0 = point(m0);
  const p2 = point(m2);
  let p1 = point(m1);
  // The bow: the middle no further from the chord's middle than MAX_BEND of the length.
  const [bx, by] = [p1[0] - 0.5 * (p0[0] + p2[0]), p1[1] - 0.5 * (p0[1] + p2[1])];
  const bow = Math.hypot(bx, by);
  const most = MAX_BEND * 0.8 * L;
  if (bow > most) p1 = [0.5 * (p0[0] + p2[0]) + (bx * most) / bow, 0.5 * (p0[1] + p2[1]) + (by * most) / bow];
  const cx = 2 * p1[0] - 0.5 * (p0[0] + p2[0]);
  const cy = 2 * p1[1] - 0.5 * (p0[1] + p2[1]);
  return [p0[0], p0[1], cx, cy, p2[0], p2[1], 0.8 * L, thickness];
}
