import { configDefaults, defineConfig } from 'vitest/config';

// Long headless sweeps (PLAN 1.24 AT: 10-year runs on 3 seeds). They run as their own stage of
// `npm run check`, after the unit tests, so their CPU load cannot disturb timing-sensitive tests.
export default defineConfig({
  test: {
    include: ['tests/sweep/**/*.test.ts'],
    // The historical track's five other seeds warn and bar nothing (ADR-950): GitHub's nightly runs them and no release
    // check does (`vitest.seeds.config.ts`; ROADMAP R508, ADR-1404, the user's decision).
    exclude: [...configDefaults.exclude, 'tests/sweep/historyTrack1938hSeed*.test.ts'],
    environment: 'node',
    testTimeout: 900_000,
    // Eight at a time, the machine's cores (ROADMAP R428, ADR-1355): at the default of 16 the 23 files slowed each
    // other threefold and the ten-year AI runs (330 s alone) took 834 to 982 s against their 900.
    maxWorkers: 8,
  },
});
