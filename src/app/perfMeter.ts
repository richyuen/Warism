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

export class PerfMeter {
  private tallies = new Map<PerfPart, Tally>();
  private counts = new Map<string, number>();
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
    if (this.lastFrame >= 0) this.add('gap', now - this.lastFrame);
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
}

/** Whether the page asks for the timings (`?perf=1` or `?perf`). */
export function perfWanted(search: string): boolean {
  const v = new URLSearchParams(search).get('perf');
  return v !== null && v !== '0';
}
