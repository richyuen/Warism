import { defineConfig } from 'vitest/config';

// ROADMAP R264: the unit tests the gate runs after the crowd, alone (`ALONE` in review.ts, the same files), as
// vitest.config.ts runs them. With no import, so that vite loads it as it is.
export default defineConfig({
  test: {
    include: ['tests/unit/snapshot-perf.test.ts'],
    environment: 'node',
    testTimeout: 90_000,
    setupFiles: ['tests/helpers/setup.ts'],
    fileParallelism: false,
  },
});
