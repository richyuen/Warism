/**
 * How the browser suite's pages draw (ADR-1029, the user's decision): on the machine's GPU when it
 * has one to give, on SwiftShader (the CPU) otherwise.
 *
 * On Windows the pages take the GPU through ANGLE's Direct3D 11 (`GPU_ARGS`); elsewhere (a cloud
 * container, CI: no GPU) they keep SwiftShader. `E2E_RENDER=software` keeps SwiftShader here too.
 * On the GPU the whole chromium suite took 8.7 min at 8 workers, where SwiftShader at 4 took about
 * 40 min a chunk of 20 spec files (2026-11-13): SwiftShader starves its neighbours of CPU, which is
 * why it is held to 4 workers.
 *
 * A test whose measure is SwiftShader's picture (its pixels or its frame times) carries the tag
 * `@swiftshader` and runs on the `swiftshader` project, as do the perf specs.
 */
import { availableParallelism } from 'node:os';

export const GPU = process.env['E2E_RENDER'] !== 'software' && process.platform === 'win32';

/**
 * Chromium's switches for the GPU (headless Chromium draws on SwiftShader without them). On a machine of two GPUs, a
 * laptop, Windows gives the browser the integrated one: the suite asks for the high-performance one, as the bench does
 * (ROADMAP R401, ADR-1323; `tests/e2e/gateGpu.spec.ts` reads which it got). `E2E_GPU=windows` leaves the choice to
 * Windows, for a run to compare with.
 */
export const HIGH_PERFORMANCE = process.env['E2E_GPU'] !== 'windows';
export const GPU_ARGS = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', ...(HIGH_PERFORMANCE ? ['--force_high_performance_gpu'] : [])];

/**
 * The browser suite's workers for `threads` logical processors. On the GPU three to eight processors, at most 8 (ROADMAP R506,
 * ADR-1403): on 16 of them, 6 pages at once do as much in all as 8, each test a quarter quicker, and 10 do less. On
 * SwiftShader half of them, at most 4 (PLAN 1.42f: 4 timed UI specs out on a 4-core machine).
 */
export function e2eWorkers(threads = availableParallelism(), gpu = GPU): number {
  return Math.max(1, gpu ? Math.min(8, Math.floor((threads * 3) / 8)) : Math.min(4, Math.floor(threads / 2)));
}

/** The projects of the browser suite but the clock's and perf, as `npx playwright test` takes them. */
export const SUITE = '--project=chromium --project=swiftshader';

/**
 * The specs that judge the clock (ROADMAP R391, ADR-1327): a run at Max against the time it took, a stop within the
 * hour, sound rendered against time, the director's watch. With eight pages and their sims' workers at once the sim of
 * such a page had a twentieth of its time (`maxGlide1938`: 6 snapshots where there are 130 alone), and some thirty of
 * their tests were red in every run of the suite and green alone. They are a project of their own (`clock`), run
 * after the others at `CLOCK_WORKERS`: all 71 tests green at 2 workers in 32 min, 8 red at 4 (18 December 2026).
 * A spec joins the list when its measure is the clock's and it is red in the suite and green alone; `gate.test.ts`
 * holds each name to a file.
 */
export const CLOCK_SPECS: readonly string[] = [
  'tests/e2e/battleClouds1938.spec.ts',
  'tests/e2e/director1938.spec.ts',
  'tests/e2e/directorFights1938.spec.ts',
  'tests/e2e/fire1938.spec.ts',
  'tests/e2e/flash1938.spec.ts',
  'tests/e2e/invasion1938.spec.ts',
  'tests/e2e/maxGlide1938.spec.ts',
  'tests/e2e/nationEnded1938.spec.ts',
  'tests/e2e/nukeAlertTwo1938.spec.ts',
  'tests/e2e/seaRow1938.spec.ts',
  'tests/e2e/settings1938.spec.ts',
  'tests/e2e/sound1938.spec.ts',
  'tests/e2e/soundBattle1938.spec.ts',
  'tests/e2e/soundNews1938.spec.ts',
  'tests/e2e/soundRender.spec.ts',
  'tests/e2e/trackView1938h.spec.ts',
];
export const CLOCK_WORKERS = 2;
/** The clock's project, as `npx playwright test` takes it. */
export const CLOCK = `--project=clock --workers=${CLOCK_WORKERS}`;

/** The projects a spec file's tests are in: for a run of that file. */
export function suiteOf(file: string): string {
  return CLOCK_SPECS.includes(file) ? '--project=clock' : SUITE;
}
