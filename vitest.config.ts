import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    // Constructing ESLint with typescript-eslint takes a few seconds on a cold cache, and since
    // the strategic, operational and economic AIs (PLAN 1.24–1.26) multi-day 1938 simulations
    // can approach 30 s under the parallel worker pool; 90 s keeps them from flaking.
    testTimeout: 90_000,
    // A worker to two threads, which is one a core: 8 of the laptop's 16 (ROADMAP R509, ADR-1405). At vitest's one a thread
    // a test took three to four times as long as alone, and a dozen files or more ran out of time and ran again.
    // GitHub's runner, with fewer threads, keeps vitest's own: one file of 580 ran again there (24 December).
    ...(process.env['CI'] ? {} : { maxWorkers: '50%' }),
    // A 1938 world built once per file, the next ones made from it (ADR-279).
    setupFiles: ['tests/helpers/setup.ts'],
  },
});
