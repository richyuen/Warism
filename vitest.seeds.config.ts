import { defineConfig } from 'vitest/config';

// The historical track's five other seeds (ADR-950, ADR-959): what its checker finds on them is printed as a warning, and
// they fail only if the track does not run to its end or its arsenals are not history's. GitHub's nightly runs them
// (`.github/workflows/nightly.yml`), and since ROADMAP R508 (ADR-1404, the user's decision) no release check: they were
// over half of the sweep stage's work. By hand: `npx vitest run --config vitest.seeds.config.ts Seed3`.
export default defineConfig({
  test: {
    include: ['tests/sweep/historyTrack1938hSeed*.test.ts'],
    environment: 'node',
  },
});
