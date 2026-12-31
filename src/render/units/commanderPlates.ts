/**
 * The commanders on the map (ROADMAP R553b, ADR-1449): by each man of the snapshot a plate with his name, at every zoom: a card of the table's paper, his nation's flag and his name. It sits
 * on the head of his formation's own card (its marker, or its stack's; its tag; at the world's zoom his nation's counter, where that stands on his place), or, where none is drawn, on a pin whose
 * foot is the place. One on his way to another formation has a dashed edge, and his plate goes with him.
 *
 * Those of one nation whose plates would lie over one another are one, the first man's in the file with how many more ("Napoleon +3"); a click on it opens the formation of the next of them
 * in turn (`MapView.formationPick`). A plate that would lie over another nation's, or over the card of another formation or a counter, sits at the foot of its own card, or else stands at the
 * nearest free place about it, on a pin (`placeAbout`); the pins are behind them all, and the capitals' flags keep clear of the plates as of the counters (`MapView.drawFlags`).
 *
 * Where the men of a formation are drawn, he is among them himself: a ball of his nation on a horse, in a general's hat (`drawRiders`).
 */
import { UNIT_FONT } from '../labels/fonts';
import { type Camera, type MapGeometry, worldToScreen } from '../camera';
import { drawBall2d } from './ball2d';
import { BALL_R, OUTLINE_RGB } from './ballShader';
import { DRESSES, drawDress, type Shape } from './dress';
import { TOKEN } from './tokenColours';

/** A commander as the snapshot has him. */
export interface CommanderMark {
  /** His row in the scenario's file: who comes first stands, who comes after joins him. */
  row: number;
  nation: number;
  name: string;
  /** Where he is at this frame, cells. */
  x: number;
  y: number;
  /** The formation he is with, or on his way to. */
  formation: number;
  riding: boolean;
  /** The way he looks: +1 to the right, -1 to the left. */
  look: 1 | -1;
  /** The card of his formation that is drawn, CSS px: his plate sits on its head. None: it is on a pin. */
  on?: Box;
  /** CSS px the plate on a pin is over his place: clear of what is drawn there. */
  lift: number;
}

/** A plate as it is drawn, CSS px: of one man, or of several of a nation. */
export interface CommanderPlate {
  nation: number;
  men: CommanderMark[];
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** The middle it is laid out about, and what its pin stands on: his place, or his card's head that it went up from; `pin` false: it sits on the card. */
  px: number;
  py: number;
  pin: boolean;
}

/** A general's hat: the line's of 1805, edged with gold. */
const HAT: readonly Shape[] = [...DRESSES.bicorne.behind, ...DRESSES.bicorne.front.map((x): Shape => ('rod' in x ? { ...x, half: 0.055, fill: [0.93, 0.74, 0.3] } : x))];
const INK = `rgb(${OUTLINE_RGB.map((v) => Math.round(v * 255)).join(', ')})`;

/** A plate's height, its flag's box, and what is left between its parts and edges, CSS px at the units' own size. */
const PLATE_H = 15;
const FLAG_W = 11;
const FLAG_H = 8;
const PAD = 4;
/** Between a plate that left its own place and what is by it. */
const GAP = 2;
/** How far from its man, over and beside him, a plate is looked a place for, and by what steps, CSS px. */
const REACH = 72;
const STEP_X = 6;
const STEP_Y = 3;
/** Nearer than this to him none stands: the foot of its pin is to be seen. */
const CLEAR = 7;
/** What a place costs besides its distance: a px of the plate's middle from over him, and to be under him; and what another must save before the last frame's is left for it. */
const ASIDE = 0.15;
const UNDER = 6;
const KEEPS = 10;
/** Two boxes nearer than this, CSS px, only touch: a plate and the card it sits on. */
const TOUCH = 0.01;

/** The face of a plate's name at size `s`: the units' own, bold. */
export const PLATE_FONT = (s: number): string => `700 ${Math.round(10.5 * s)}px ${UNIT_FONT}`;

/** The commanders themselves at `alpha`, each a mounted ball of radius `r` CSS px at his place, his nation's flag on it. */
export function drawRiders(ctx: CanvasRenderingContext2D, marks: readonly CommanderMark[], cam: Camera, geo: MapGeometry, vw: number, vh: number, alpha: number, r: number, flagOf: (nation: number) => CanvasImageSource | null, colorOf: (nation: number) => string): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const m of marks) {
    const at = geo.wrapX ? m.x + geo.w * Math.round((cam.cx - m.x) / geo.w) : m.x;
    const [x, y] = worldToScreen(cam, at, m.y, vw, vh);
    if (x < -2 * r || y < -2 * r || x > vw + 2 * r || y > vh + 2 * r) continue;
    drawBall2d(ctx, x, y, r, { flag: flagOf(m.nation), tint: colorOf(m.nation), look: m.look, prop: 'horse' });
    drawDress(ctx, HAT, x, y, r / BALL_R, m.look, Math.max(1, 0.1 * r), INK);
  }
  ctx.restore();
}

/** A box on the screen, CSS px. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The point of a plate's edge at `x`, `y` that its pin comes from, and how long the pin is, CSS px. */
function pinOf(p: CommanderPlate, x = p.x, y = p.y): { to: [number, number]; long: number } {
  const to: [number, number] = [Math.min(Math.max(p.px, x), x + p.w), Math.min(Math.max(p.py, y), y + p.h)];
  return { to, long: Math.hypot(p.px - to[0], p.py - to[1]) };
}

const over = (p: Box, q: Box, slack = TOUCH): boolean => p.x < q.x + q.w - slack && q.x < p.x + p.w - slack && p.y < q.y + q.h - slack && q.y < p.y + p.h - slack;

/** How far down from the man's place a plate of height `h` can stand, and what each of these rows costs at the least: the nearest first. The last ones asked for are kept: a frame asks for one kind. */
function rowsOf(h: number, scale: number): Row[] {
  if (kept.h === h && kept.scale === scale) return kept.rows;
  const rows: Row[] = [];
  for (let dy = -REACH * scale - h; dy <= REACH * scale; dy += STEP_Y * scale) {
    const far = Math.max(0, -dy - h, dy);
    rows.push({ dy, far, costs: far + (dy > 0 ? UNDER * scale : 0) });
  }
  kept = { h, scale, rows: rows.sort((a, b) => a.costs - b.costs) };
  return kept.rows;
}
interface Row {
  dy: number;
  far: number;
  costs: number;
}
let kept: { h: number; scale: number; rows: Row[] } = { h: 0, scale: 0, rows: [] };

/**
 * Puts plate `p`, whose own place is taken by one of `boxes`, at the free place about it that is nearest to its man, over him rather than beside or under him; within the view, and with none
 * within REACH it stays. `last`: where it stood in the last frame, from its man: there it stays while that is free and none is nearer by KEEPS, so that it does not jump about as the map moves.
 */
function placeAbout(p: CommanderPlate, boxes: readonly Box[], vw: number, vh: number, scale: number, last: readonly [number, number] | undefined): void {
  const reach = REACH * scale;
  const near = boxes.filter((q) => q.x < p.px + p.w + reach && q.x + q.w > p.px - p.w - reach && q.y < p.py + p.h + reach && q.y + q.h > p.py - p.h - reach);
  const free = (x: number, y: number, slack: number): boolean => x >= 0 && y >= 0 && x + p.w <= vw && y + p.h <= vh && !near.some((q) => over({ x, y, w: p.w, h: p.h }, q, slack));
  let best = Infinity;
  let at: [number, number] = [p.x, p.y];
  if (last) {
    const [x, y] = [p.px + last[0], p.py + last[1]];
    if (free(x, y, TOUCH)) [best, at] = [pinOf(p, x, y).long + ASIDE * Math.abs(x + p.w / 2 - p.px) + (y > p.py ? UNDER * scale : 0) - KEEPS * scale, [x, y]];
  }
  for (const row of rowsOf(p.h, scale)) {
    if (row.costs >= best) break;
    // Out from over him, to the left and to the right: the first free place of a row is its best.
    for (let dx = 0; dx <= p.w / 2 + reach; dx += STEP_X * scale) {
      const long = Math.hypot(Math.max(0, dx - p.w / 2), row.far);
      const costs = long + (row.costs - row.far) + ASIDE * dx;
      if (costs >= best) break;
      if (long < CLEAR * scale) continue;
      const x = [p.px - p.w / 2 - dx, p.px - p.w / 2 + dx].find((v) => free(v, p.py + row.dy, -GAP * scale));
      if (x === undefined) continue;
      [best, at] = [costs, [x, p.py + row.dy]];
      break;
    }
  }
  [p.x, p.y] = at;
}

/**
 * The plates of `marks` (in the order of their rows) in a view of `vw` × `vh` CSS px; `widthOf` gives a text's width in PLATE_FONT(scale); `taken`: the boxes that no plate is to lie over;
 * `held`: where those that left their own place stood in the last frame, from their men, by the first man's row (kept up here).
 */
export function layoutPlates(marks: readonly CommanderMark[], cam: Camera, geo: MapGeometry, vw: number, vh: number, scale: number, widthOf: (text: string) => number, taken: readonly Box[] = [], held = new Map<number, readonly [number, number]>()): CommanderPlate[] {
  const out: CommanderPlate[] = [];
  const h = PLATE_H * scale;
  const wide = (text: string): number => widthOf(text) + (FLAG_W + 3 * PAD) * scale;
  /** Over the middle; by an edge of the view within it, as long as the man is, and out of it with him. */
  const across = (px: number, w: number): number => Math.min(Math.max(px - w / 2, Math.min(0, px)), Math.max(vw, px) - w);
  /** The men of `q` on the plate `p`, whose first man comes before theirs. */
  const join = (p: CommanderPlate, q: CommanderPlate): void => {
    p.men.push(...q.men);
    p.men.sort((a, b) => a.row - b.row);
    p.text = `${p.men[0]!.name} +${p.men.length - 1}`;
    p.w = wide(p.text);
    p.x = across(p.px, p.w);
  };
  // Who shares one: those of a nation whose own places are over one another; widened by them, it may be over the next. A man who is out of the view shares none.
  const beyond: CommanderPlate[] = [];
  for (const m of marks) {
    const at = geo.wrapX ? m.x + geo.w * Math.round((cam.cx - m.x) / geo.w) : m.x;
    const [px, py] = m.on ? [m.on.x + m.on.w / 2, m.on.y] : worldToScreen(cam, at, m.y, vw, vh);
    const w = wide(m.name);
    if (px + w < 0 || px - w > vw || py < 0 || py - m.lift - h > vh) continue;
    const top = m.on ? m.on.y - h : py - m.lift - h;
    // At the head of the view it is under him, or at his card's foot.
    let p: CommanderPlate = { nation: m.nation, men: [m], text: m.name, x: across(px, w), y: top >= 0 ? top : m.on ? m.on.y + m.on.h : py + m.lift, w, h, px, py, pin: m.on === undefined };
    if (px < 0 || px > vw || py > vh) {
      beyond.push(p);
      continue;
    }
    out.push(p);
    for (;;) {
      const q = out.find((o) => o !== p && o.nation === p.nation && over(p, o));
      if (!q) break;
      const [first, last] = out.indexOf(p) < out.indexOf(q) ? [p, q] : [q, p];
      join(first, last);
      out.splice(out.indexOf(last), 1);
      p = first;
    }
  }
  // Where each stands: who has a card first, then those on pins. One that stood elsewhere in the last frame has its own place again with some room to spare.
  const placed: Box[] = [...taken];
  for (const p of [...out.filter((o) => !o.pin), ...out.filter((o) => o.pin)]) {
    const { row, on } = p.men[0]!;
    const last = held.get(row);
    const free = (y: number): boolean => {
      const slack = !last || (Math.abs(p.x - p.px - last[0]) < 1 && Math.abs(y - p.py - last[1]) < 1) ? TOUCH : -GAP * scale;
      return !placed.some((q) => q !== on && over({ x: p.x, y, w: p.w, h }, q, slack));
    };
    if (free(p.y)) held.delete(row);
    else {
      if (on && on.y + on.h + h <= vh && free(on.y + on.h)) p.y = on.y + on.h;
      else {
        placeAbout(p, on ? [...placed, on] : placed, vw, vh, scale, last);
        p.pin = true;
      }
      held.set(row, [p.x - p.px, p.y - p.py]);
    }
    placed.push(p);
  }
  // His plate goes out of the view with him, unless another is in its way: then he has none.
  for (const p of beyond) if (!placed.some((q) => over(p, q) && q !== p.men[0]!.on)) placed.push(out[out.push(p) - 1]!);
  return out;
}

/** Draws the pins of the plates that stand on one, behind all that is on the canvas: no number is crossed out. */
export function drawPins(ctx: CanvasRenderingContext2D, plates: readonly CommanderPlate[], colorOf: (nation: number) => string, scale: number): void {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  for (const p of plates) {
    const { to, long } = pinOf(p);
    if (!p.pin || long < 2) continue;
    // (The last drawn lies under the others: the foot first, then its edge and the line.)
    ctx.fillStyle = colorOf(p.nation);
    ctx.beginPath();
    ctx.arc(p.px, p.py, 2 * scale, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = TOKEN.ink;
    ctx.beginPath();
    ctx.arc(p.px, p.py, 3.25 * scale, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = TOKEN.ink;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(...to);
    ctx.lineTo(p.px, p.py);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws the plates; `picked`: the formation whose panel is open, its commander's plate framed. */
export function drawPlates(
  ctx: CanvasRenderingContext2D,
  plates: readonly CommanderPlate[],
  alpha: number,
  flagOf: (nation: number) => CanvasImageSource | null,
  colorOf: (nation: number) => string,
  scale: number,
  picked: number,
): void {
  if (alpha <= 0.01 || plates.length === 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = PLATE_FONT(scale);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const p of plates) {
    const corner = 3 * scale;
    const card = (dx: number, dy: number, grow = 0): void => {
      ctx.beginPath();
      ctx.roundRect(p.x + dx - grow, p.y + dy - grow, p.w + 2 * grow, p.h + 2 * grow, corner + grow);
    };
    ctx.fillStyle = TOKEN.shadow;
    card(scale, 2 * scale);
    ctx.fill();
    ctx.fillStyle = TOKEN.army;
    card(0, 0);
    ctx.fill();
    // His nation's colour along the head of the card: a formation's own card has it at its end or foot.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = colorOf(p.nation);
    ctx.fillRect(p.x, p.y, p.w, 2.5 * scale);
    ctx.restore();
    const flag = flagOf(p.nation);
    const [fx, fy] = [p.x + PAD * scale, p.y + (p.h - FLAG_H * scale) / 2 + scale];
    if (flag) ctx.drawImage(flag, fx, fy, FLAG_W * scale, FLAG_H * scale);
    ctx.fillStyle = TOKEN.ink;
    ctx.fillText(p.text, fx + (FLAG_W + PAD) * scale, p.y + p.h / 2 + 1.25 * scale);
    const chosen = picked !== 0 && p.men.some((m) => m.formation === picked);
    ctx.strokeStyle = TOKEN.edge;
    ctx.lineWidth = (chosen ? 2 : 1) * scale;
    // On the road: the edge dashed, as a march's line is.
    ctx.setLineDash(p.men[0]!.riding ? [4 * scale, 2.5 * scale] : []);
    card(0, 0);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/** The formations of the plate under a CSS-px point, the topmost one's, in the order of its men; none: []. */
export function plateAt(plates: readonly CommanderPlate[], sx: number, sy: number): number[] {
  for (let i = plates.length - 1; i >= 0; i--) {
    const p = plates[i]!;
    if (sx >= p.x && sx <= p.x + p.w && sy >= p.y && sy <= p.y + p.h) return p.men.map((m) => m.formation).filter((f, k, all) => f !== 0 && all.indexOf(f) === k);
  }
  return [];
}
