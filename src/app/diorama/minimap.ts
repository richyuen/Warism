/**
 * The field in small (ADR-1269), in a corner of the page: the country by its kinds of ground, a dot a ball, and
 * where the camera looks. A press or a drag on it takes the camera there.
 */
import type { Element } from './battle';
import type { Land } from './land';
import { Terrain } from './rules';

/** The colour of a kind of ground, by its code. */
const COLOURS: Readonly<Record<number, string>> = {
  [Terrain.plains]: '#a9c86a',
  [Terrain.grassland]: '#8fbf5f',
  [Terrain.forest]: '#3f7a43',
  [Terrain.hills]: '#b3a76a',
  [Terrain.mountains]: '#8d8a80',
  [Terrain.marsh]: '#6f9c7c',
  [Terrain.urban]: '#c9b79c',
  [Terrain.water]: '#4d8fd0',
  [Terrain.crossing]: '#9cc8e8',
  [Terrain.solid]: '#6e5a48',
  [Terrain.desert]: '#dcc88e',
  [Terrain.tundra]: '#dfe6ea',
};
const SIDES = ['#3f8cff', '#ef4a3f'] as const;
/** Pixels to a unit of the field. */
const SCALE = 3;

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
    this.canvas.width = land.w * SCALE;
    this.canvas.height = land.d * SCALE;
    this.ground.width = land.cols;
    this.ground.height = land.rows;
    const g = this.ground.getContext('2d')!;
    for (let j = 0; j < land.rows; j++) {
      for (let i = 0; i < land.cols; i++) {
        // What no one crosses is a wall's brown, or a cliff's grey where it is high ground.
        const kind = land.kinds[j * land.cols + i]!;
        g.fillStyle = kind === Terrain.solid && land.ground[j * land.cols + i]! > 2 ? '#6f6c66' : (COLOURS[kind] ?? '#8fbf5f');
        g.fillRect(i, j, 1, 1);
      }
    }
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
      g.fillStyle = '#ffd23e';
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
      g.strokeStyle = selected.has(e.id) ? '#ffe45c' : '#14213d';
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
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(cx - ax * 9 - ay * 7, cy - ay * 9 + ax * 7);
    g.lineTo(cx, cy);
    g.lineTo(cx - ax * 9 + ay * 7, cy - ay * 9 - ax * 7);
    g.stroke();
  }
}
