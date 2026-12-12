import { describe, expect, it } from 'vitest';
import { PERF_WINDOW_MS, PerfMeter, perfWanted } from '../../src/app/perfMeter';

// ADR-1252: the view's timings on a phone's own screen (`?perf=1`), a window of a second at a time.
describe('the timings on screen (ADR-1252)', () => {
  it('is asked for by the address alone', () => {
    expect(perfWanted('?perf=1')).toBe(true);
    expect(perfWanted('?scenario=1938&perf')).toBe(true);
    expect(perfWanted('?perf=0')).toBe(false);
    expect(perfWanted('?scenario=1938')).toBe(false);
    expect(perfWanted('')).toBe(false);
  });

  it('shows each part of a window of frames: its mean and its worst, then the counts', () => {
    const m = new PerfMeter();
    let now = 0;
    expect(m.frame(now, 'T0 5000 m/px')).toBe(false);
    for (let k = 1; k <= 10; k++) {
      m.add('cities', k === 5 ? 12 : 2);
      m.add('gl', 1);
      if (k % 5 === 0) m.count('snap');
      now += 16;
      m.frame(now, 'T0 5000 m/px');
    }
    // A frame past the window closes it.
    expect(m.frame(PERF_WINDOW_MS, 'T0 5000 m/px')).toBe(true);
    const lines = m.text.split('\n');
    expect(lines[0]).toBe('T0 5000 m/px');
    expect(lines.find((l) => l.startsWith('gl'))).toMatch(/^gl\s+1\.0\s+1\.0$/);
    // The mean of nine frames of 2 ms and one of 12, and the worst.
    expect(lines.find((l) => l.startsWith('cities'))).toMatch(/^cities\s+3\.0\s+12\.0$/);
    // The gaps: ten of 16 ms, and the last frame's of 840.
    expect(lines.find((l) => l.startsWith('gap'))).toMatch(/^gap\s+90\.9\s+840\.0$/);
    expect(lines.at(-1)).toBe('snap 2');
    // The next window starts empty.
    m.frame(PERF_WINDOW_MS + 16);
    expect(m.frame(2 * PERF_WINDOW_MS + 16)).toBe(true);
    expect(m.text).toMatch(/^gap\s+508\.0\s+1000\.0$/);
  });

  it('an idle view does not count its idle time as a gap', () => {
    const m = new PerfMeter();
    m.frame(0);
    m.frame(16);
    m.idle();
    m.frame(5000);
    m.frame(5016);
    expect(m.text.split('\n').find((l) => l.startsWith('gap'))).toMatch(/^gap\s+16\.0\s+16\.0$/);
  });

  it('times a part, also when it throws', () => {
    const m = new PerfMeter();
    let t = 0;
    const clock = (): number => (t += 3);
    expect(m.time('snap', () => 7, clock)).toBe(7);
    expect(() => m.time('snap', () => { throw new Error('no'); }, clock)).toThrow('no');
    m.frame(0);
    m.frame(PERF_WINDOW_MS);
    expect(m.text).toMatch(/snap\s+3\.0\s+3\.0/);
  });
});
