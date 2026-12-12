import { describe, expect, it } from 'vitest';
import { PERF_WINDOW_MS, PerfMeter, PerfSweep, perfSweepWanted, perfWanted, SLOW_KEPT, SLOW_MS, SWEEP_STEP_MS, SWEEP_STEPS } from '../../src/app/perfMeter';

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

  // ADR-1256: a stutter on the phone after PR 22 came now and then; each slow gap is kept with what the frame before it
  // made or took in, so the phone's own screen says what the slow ones have in common.
  it('keeps the last SLOW_KEPT slow gaps, each with what was noted since the frame before', () => {
    const m = new PerfMeter();
    let now = 0;
    m.frame(now);
    // A frame that made glyphs and took in a snapshot, then a slow gap.
    m.note('glyphs', 8);
    m.note('snap');
    m.note('balls', 0);
    now += SLOW_MS + 20;
    m.frame(now);
    // Notes of a quick gap are dropped with it.
    m.note('balls', 3);
    now += 16;
    m.frame(now);
    // A slow gap with nothing noted.
    now += 200;
    m.frame(now);
    expect(m.slow).toEqual(['  80: glyphs 8, snap', ' 200: nothing noted']);
    // A time is shown with its number, also at 1, to a tenth (ADR-1258).
    m.note('glyph ms', 1);
    m.note('glyph ms', 0.25);
    now += 90;
    m.frame(now);
    expect(m.slow.at(-1)).toBe('  90: glyph ms 1.3');
    m.slow.splice(-1);
    for (let k = 0; k < SLOW_KEPT; k++) {
      m.note('lift');
      now += 100 + k;
      m.frame(now);
    }
    expect(m.slow).toEqual([' 100: lift', ' 101: lift', ' 102: lift', ' 103: lift']);
    // A gap just under SLOW_MS is not slow.
    now += SLOW_MS - 1;
    m.frame(now);
    expect(m.slow.length).toBe(SLOW_KEPT);
    // The box shows them under the window's text.
    m.frame(now + PERF_WINDOW_MS);
    expect(m.text).not.toContain('slow');
    const lines = m.shown.split('\n');
    expect(lines.slice(0, lines.indexOf('slow ms:')).join('\n')).toBe(m.text);
    const at = lines.indexOf('slow ms:');
    expect(at).toBeGreaterThan(0);
    expect(lines.slice(at + 1)).toEqual([' 101: lift', ' 102: lift', ' 103: lift', '1000: nothing noted']);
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

// ADR-1253: the parts' timings came to 6 ms of frames 100 ms apart on an iPhone at T0; the rest is the canvases' and the
// GPU's, done after the frame's code. The sweep leaves one part undrawn at a time and times the gaps of each step.
describe('the sweep (ADR-1253)', () => {
  it('is asked for as perf=sweep, which shows the timings too', () => {
    expect(perfSweepWanted('?perf=sweep')).toBe(true);
    expect(perfWanted('?perf=sweep')).toBe(true);
    expect(perfSweepWanted('?perf=1')).toBe(false);
  });

  it('leaves each part undrawn in its turn, for SWEEP_STEP_MS of moving frames, then nothing', () => {
    const s = new PerfSweep();
    let now = 0;
    const seen: string[] = [];
    for (let step = 0; step < SWEEP_STEPS.length; step++) {
      const skipped = (['map', 'names', 'units', 'cities'] as const).filter((p) => s.skips(p));
      expect(skipped).toEqual([...SWEEP_STEPS[step]!.skip]);
      seen.push(SWEEP_STEPS[step]!.label);
      s.frame(now, true);
      // The first frame of the step counts its gap from the step before's last.
      const gap = 20 * (step + 1);
      for (let k = 0; k < Math.ceil(SWEEP_STEP_MS / gap); k++) s.frame((now += gap), true);
      // A pause between strokes is not a gap.
      s.idle();
      now += 5000;
    }
    expect(s.done).toBe(true);
    expect((['map', 'names', 'units', 'cities'] as const).some((p) => s.skips(p))).toBe(false);
    const lines = s.text.split('\n');
    expect(lines[0]).toBe('sweep done: gap ms');
    expect(lines).toHaveLength(SWEEP_STEPS.length + 1);
    // Each step's gaps as they came: 20 ms in the first, 40 in the second…
    expect(lines[1]).toMatch(/^all drawn\s+20\.0\s+20\s+100$/);
    expect(lines[2]).toMatch(/^no map\s+40\.0\s+40\s+50$/);
    expect(lines[6]).toMatch(/^nothing\s+120\.0\s+120\s+17$/);
    // All drawn once more at the end, to tell the first seconds after the page opened from the whole frame (ADR-1254).
    expect(lines[7]).toMatch(/^all again\s+140\.0\s+140\s+15$/);
  });

  it('a frame the camera did not move for counts no gap', () => {
    const s = new PerfSweep();
    s.frame(0, true);
    s.frame(500, false);
    s.frame(520, true);
    s.frame(540, true);
    expect(s.text.split('\n')[1]).toMatch(/^all drawn\s+20\.0\s+20\s+1$/);
  });
});
