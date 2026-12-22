/**
 * The field in small (ADR-1269), in a corner of the page: a sketch on paper (ROADMAP R459), the country's kinds of
 * ground in pale washes with an ink line round its waters and towns and a pencil's marks for its woods and heights, a dot
 * a ball, and where the camera looks. A press or a drag on it takes the camera there.
 */
import type { Element } from './battle';
import type { Land } from './land';
import { Terrain } from './rules';

/** The wash of a kind of ground, by its code. */
const COLOURS: Readonly<Record<number, string>> = {
  [Terrain.plains]: '#efe8c8',
  [Terrain.grassland]: '#e6e6c0',
  [Terrain.forest]: '#c3d0a2',
  [Terrain.hills]: '#e2d3a8',
  [Terrain.mountains]: '#d3cbb8',
  [Terrain.marsh]: '#cbd6bd',
  [Terrain.urban]: '#dcb9a0',
  [Terrain.water]: '#a9c6cc',
  [Terrain.crossing]: '#d3dfd6',
  [Terrain.solid]: '#b9a88c',
  [Terrain.desert]: '#f0dfb0',
  [Terrain.tundra]: '#eef0ea',
};
const PAPER = '#efe8c8';
const CLIFF = '#bdb7a8';
const INK = '#2e2c28';
/** Kinds with an ink line round them. */
const OUTLINED: ReadonlySet<number> = new Set([Terrain.water, Terrain.urban, Terrain.solid]);
const SIDES = ['#3a6fc4', '#c8402f'] as const;
/** Pixels to a unit of the field. */
const SCALE = 3;
/** Pixels between a pencil's marks. */
const MARK = 11;

export class Minimap {
  readonly canvas: HTMLCanvasElement;
  private readonly ground = document.createElement('canvas');
  private land: Land | null = null;

  constructor(parent: HTMLElement, jump: (x: number, z: number) => void) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'map';
    parent.appendChild(this.canvas);
    const go = (ev: PointerEvent): void => {
      const land = this.land;
      if (!land) return;
      const r = this.canvas.getBoundingClientRect();
      jump(((ev.clientX - r.left) / r.width - 0.5) * land.w, ((ev.clientY - r.top) / r.height - 0.5) * land.d);
    };
    let down = false;
    this.canvas.addEventListener('pointerdown', (ev) => {
      down = true;
      go(ev);
      // The drag is the map's even when it leaves it (a pointer that is no longer there cannot be held).
      try {
        this.canvas.setPointerCapture(ev.pointerId);
      } catch {
        // Gone already.
      }
    });
    this.canvas.addEventListener('pointermove', (ev) => {
      if (down) go(ev);
    });
    const up = (): void => void (down = false);
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
  }

  /** A new field: its ground is drawn once. */
  set(land: Land): void {
    this.land = land;
    const w = (this.canvas.width = this.ground.width = Math.round(land.w * SCALE));
    const h = (this.canvas.height = this.ground.height = Math.round(land.d * SCALE));
    const kindAt = (x: number, y: number): number => land.kinds[Math.min(land.rows - 1, Math.floor((y / h) * land.rows)) * land.cols + Math.min(land.cols - 1, Math.floor((x / w) * land.cols))]!;
    const wash = document.createElement('canvas');
    wash.width = land.cols;
    wash.height = land.rows;
    const g = wash.getContext('2d')!;
    for (let j = 0; j < land.rows; j++) {
      for (let i = 0; i < land.cols; i++) {
        // What no one crosses is a wall's brown, or a cliff's grey where it is high ground.
        const kind = land.kinds[j * land.cols + i]!;
        g.fillStyle = kind === Terrain.solid && land.ground[j * land.cols + i]! > 2 ? CLIFF : (COLOURS[kind] ?? PAPER);
        g.fillRect(i, j, 1, 1);
      }
    }
    const s = this.ground.getContext('2d')!;
    s.imageSmoothingEnabled = true;
    s.drawImage(wash, 0, 0, w, h);
    // An ink line where a water, a town or a wall ends.
    s.fillStyle = INK;
    s.globalAlpha = 0.6;
    for (let y = 1; y < h; y++) {
      for (let x = 1; x < w; x++) {
        const k = kindAt(x, y);
        if ([kindAt(x - 1, y), kindAt(x, y - 1)].some((o) => o !== k && (OUTLINED.has(o) || OUTLINED.has(k)))) s.fillRect(x, y, 1, 1);
      }
    }
    // The pencil's marks: a tree, a peak, a slope, a reed.
    s.strokeStyle = INK;
    s.lineWidth = 1;
    s.globalAlpha = 0.5;
    s.beginPath();
    for (let row = 0, y = MARK / 2; y < h; y += MARK, row++) {
      for (let x = MARK / 2 + (row % 2) * (MARK / 2); x < w; x += MARK) {
        const k = kindAt(x, y);
        if (k === Terrain.forest) {
          s.moveTo(x - 2.5, y + 1.5);
          s.lineTo(x, y - 3.5);
          s.lineTo(x + 2.5, y + 1.5);
          s.moveTo(x, y + 1.5);
          s.lineTo(x, y + 3.5);
        } else if (k === Terrain.mountains) {
          s.moveTo(x - 4, y + 3);
          s.lineTo(x, y - 3);
          s.lineTo(x + 4, y + 3);
        } else if (k === Terrain.hills) {
          s.moveTo(x - 3, y + 1.5);
          s.quadraticCurveTo(x, y - 3, x + 3, y + 1.5);
        } else if (k === Terrain.marsh) {
          s.moveTo(x - 3, y);
          s.lineTo(x + 3, y);
        }
      }
    }
    s.stroke();
    s.globalAlpha = 1;
  }

  /** The balls where they are, the picked ones ringed; the town; where the camera looks and from which way. */
  draw(elements: readonly Element[], selected: ReadonlySet<number>, town: { x: number; y: number; side: 0 | 1 } | null, view: { bearing: number; target: readonly [number, number, number] }): void {
    const land = this.land;
    if (!land) return;
    const g = this.canvas.getContext('2d')!;
    const { width: w, height: h } = this.canvas;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.ground, 0, 0, w, h);
    const px = (x: number): number => (x / land.w + 0.5) * w;
    const py = (y: number): number => (y / land.d + 0.5) * h;
    if (town) {
      g.fillStyle = '#e8b931';
      g.strokeStyle = SIDES[town.side];
      g.lineWidth = 2;
      g.beginPath();
      g.rect(px(town.x) - 4, py(town.y) - 4, 8, 8);
      g.fill();
      g.stroke();
    }
    for (const e of elements) {
      if (e.out || e.fled) continue;
      g.fillStyle = SIDES[e.side];
      g.strokeStyle = selected.has(e.id) ? '#ffd23e' : INK;
      g.lineWidth = selected.has(e.id) ? 1.6 : 0.8;
      g.beginPath();
      g.arc(px(e.x), py(e.y), 2.6, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // The eye: a wedge opening the way it looks.
    const cx = px(view.target[0]);
    const cy = py(view.target[2]);
    const ax = -Math.sin(view.bearing);
    const ay = -Math.cos(view.bearing);
    g.strokeStyle = INK;
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(cx - ax * 9 - ay * 7, cy - ay * 9 + ax * 7);
    g.lineTo(cx, cy);
    g.lineTo(cx - ax * 9 + ay * 7, cy - ay * 9 - ax * 7);
    g.stroke();
  }
}
