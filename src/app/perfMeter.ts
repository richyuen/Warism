/**
 * The view's timings on screen (`?perf=1`, ADR-1252): what each part of a frame took on the main thread, how far apart
 * the frames came, and how many snapshots and new boxes the second had. A phone's slow frames could not be told apart
 * from the desk: its numbers are read off its own screen. Nothing is timed without the parameter.
 *
 * Each line is a window of PERF_WINDOW_MS: the mean and the worst of the part in it, ms. `gap` is the time between two
 * drawn frames; a gap much longer than the parts together is time the main thread did not spend on the view (the GPU,
 * the browser, the worker's messages).
 */
export const PERF_WINDOW_MS = 1000;

/** The parts, in the order shown. */
export const PERF_PARTS = ['gap', 'gl', 'names', 'units', 'cities', 'snap'] as const;
export type PerfPart = (typeof PERF_PARTS)[number];

interface Tally {
  sum: number;
  n: number;
  worst: number;
}

/**
 * A gap between frames this long is a slow frame (ADR-1256): kept in the box with what was made or came in before it,
 * the last SLOW_KEPT of them.
 */
export const SLOW_MS = 60;
export const SLOW_KEPT = 4;

export class PerfMeter {
  private tallies = new Map<PerfPart, Tally>();
  private counts = new Map<string, number>();
  /** What was made or came in since the frame before (`note`): the work a gap ending at the next frame waited on. */
  private notes = new Map<string, number>();
  /** The last slow frames: the gap and its notes, the newest last. */
  readonly slow: string[] = [];
  private windowStart = -1;
  private lastFrame = -1;
  /** The text of the last whole window (what is shown). */
  text = '';

  /** Adds `ms` to `part` in the window. */
  add(part: PerfPart, ms: number): void {
    let t = this.tallies.get(part);
    if (!t) this.tallies.set(part, (t = { sum: 0, n: 0, worst: 0 }));
    t.sum += ms;
    t.n++;
    if (ms > t.worst) t.worst = ms;
  }

  /** Counts one of `what` (a snapshot, a box sent) in the window. */
  count(what: string): void {
    this.counts.set(what, (this.counts.get(what) ?? 0) + 1);
  }

  /**
   * Notes `n` of `what` (glyphs made, balls made, a snapshot, a pinch's lift) toward the next frame's gap: a frame's
   * work is done after its code (a phone's canvases and GPU), so it shows in the gap that ends at the frame after.
   */
  note(what: string, n = 1): void {
    if (n > 0) this.notes.set(what, (this.notes.get(what) ?? 0) + n);
  }

  /** Times `fn` as `part`. */
  time<T>(part: PerfPart, fn: () => T, clock: () => number = () => performance.now()): T {
    const t0 = clock();
    try {
      return fn();
    } finally {
      this.add(part, clock() - t0);
    }
  }

  /**
   * A frame was drawn at `now`; `where` says the zoom (shown with the numbers). Returns true when a window closed and
   * `text` is new.
   */
  frame(now: number, where = ''): boolean {
    if (this.lastFrame >= 0) {
      const gap = now - this.lastFrame;
      this.add('gap', gap);
      if (gap >= SLOW_MS) {
        // A count of 1 is the thing alone (`snap`, `lift`); a time (`glyph ms`) always has its number, to a tenth.
        const notes = [...this.notes].map(([k, v]) => (v === 1 && !k.endsWith(' ms') ? k : `${k} ${Number.isInteger(v) ? v : v.toFixed(1)}`)).join(', ');
        this.slow.push(`${gap.toFixed(0).padStart(4)}: ${notes || 'nothing noted'}`);
        if (this.slow.length > SLOW_KEPT) this.slow.shift();
      }
    }
    this.notes.clear();
    this.lastFrame = now;
    if (this.windowStart < 0) this.windowStart = now;
    if (now - this.windowStart < PERF_WINDOW_MS) return false;
    const lines = [where];
    for (const part of PERF_PARTS) {
      const t = this.tallies.get(part);
      if (t && t.n > 0) lines.push(`${part.padEnd(6)} ${(t.sum / t.n).toFixed(1).padStart(5)} ${t.worst.toFixed(1).padStart(6)}`);
    }
    const counts = [...this.counts].map(([k, v]) => `${k} ${v}`).join('  ');
    if (counts) lines.push(counts);
    this.text = lines.filter((l) => l !== '').join('\n');
    this.tallies.clear();
    this.counts.clear();
    this.windowStart = now;
    return true;
  }

  /** A gap in the drawing (the view went idle): the next frame's gap is not counted. */
  idle(): void {
    this.lastFrame = -1;
  }

  /** The window's text and the last slow frames under it (what the box shows, ADR-1256). */
  get shown(): string {
    return this.slow.length > 0 ? `${this.text}\nslow ms:\n${this.slow.join('\n')}` : this.text;
  }
}

/** Whether the page asks for the timings (`?perf=1` or `?perf`). */
export function perfWanted(search: string): boolean {
  const v = new URLSearchParams(search).get('perf');
  return v !== null && v !== '0';
}

/** What a step of the sweep leaves undrawn: the WebGL map and sprites, the nation names, the units' layer, the city canvas. */
export type PerfSkip = 'map' | 'names' | 'units' | 'cities';

/**
 * The sweep (`?perf=sweep`, ADR-1253): while the map is panned or zoomed, the view leaves one part undrawn at a time,
 * for SWEEP_STEP_MS of moving frames each, and times the gaps between the frames of each step. The part whose absence
 * shortens the gaps is the part that makes them long. A phone's 2D canvases and its GPU do their work after the
 * frame's code has run (the 2D commands are kept and drawn at the composite), so the parts' own timings (`PerfMeter`)
 * leave that work out: on an iPhone at T0 they came to some 6 ms of frames 100 ms apart.
 */
export const SWEEP_STEPS: readonly { label: string; skip: readonly PerfSkip[] }[] = [
  { label: 'all drawn', skip: [] },
  { label: 'no map', skip: ['map'] },
  { label: 'no names', skip: ['names'] },
  { label: 'no units', skip: ['units'] },
  { label: 'no cities', skip: ['cities'] },
  { label: 'nothing', skip: ['map', 'names', 'units', 'cities'] },
  // All drawn once more (ADR-1254): the first step is the first two seconds of panning after the page opened, and on
  // the user's phone it alone was slow, whichever part the steps after it left out.
  { label: 'all again', skip: [] },
];
export const SWEEP_STEP_MS = 2000;

export class PerfSweep {
  private step = 0;
  private spent = 0;
  private last = -1;
  private lastText = -1;
  private readonly tallies: Tally[] = SWEEP_STEPS.map(() => ({ sum: 0, n: 0, worst: 0 }));

  /** Whether the step in hand leaves `part` undrawn (none once the sweep is done). */
  skips(part: PerfSkip): boolean {
    return SWEEP_STEPS[this.step]?.skip.includes(part) ?? false;
  }

  get done(): boolean {
    return this.step >= SWEEP_STEPS.length;
  }

  /**
   * A frame was drawn at `now`; `moving`: the camera moved for it. The gap from the frame before counts when both
   * moved. Returns true when `text` should be shown again (a step ended, or half a second went by).
   */
  frame(now: number, moving: boolean): boolean {
    let changed = false;
    if (!this.done && moving && this.last >= 0) {
      const gap = now - this.last;
      const t = this.tallies[this.step]!;
      t.sum += gap;
      t.n++;
      if (gap > t.worst) t.worst = gap;
      this.spent += gap;
      if (this.spent >= SWEEP_STEP_MS) {
        this.step++;
        this.spent = 0;
        changed = true;
      }
    }
    this.last = moving ? now : -1;
    if (changed || now - this.lastText >= 500) {
      this.lastText = now;
      return true;
    }
    return false;
  }

  /** The view went idle (the gesture ended): the next frame's gap is not counted. */
  idle(): void {
    this.last = -1;
  }

  /** Each step's mean and worst gap, ms, and its frames; while it runs, which step is on and how far. */
  get text(): string {
    const lines = [this.done ? 'sweep done: gap ms' : `sweep: keep panning (${this.step + 1}/${SWEEP_STEPS.length} ${Math.round((this.spent / SWEEP_STEP_MS) * 100)}%)`];
    SWEEP_STEPS.forEach((s, i) => {
      const t = this.tallies[i]!;
      if (t.n > 0) lines.push(`${s.label.padEnd(10)} ${(t.sum / t.n).toFixed(1).padStart(6)} ${t.worst.toFixed(0).padStart(5)} ${String(t.n).padStart(4)}`);
    });
    return lines.join('\n');
  }
}

/** Whether the page asks for the sweep (`?perf=sweep`). */
export function perfSweepWanted(search: string): boolean {
  return new URLSearchParams(search).get('perf') === 'sweep';
}
