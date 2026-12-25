# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1404 · 2026-12-24 · accepted (the user: "drop seeds too") · The historical track's five other seeds: GitHub's nightly, no release check (R508)
- **Decision.** `npm run test:sweep`, and so `check:full` and `check:review`, leave out `historyTrack1938hSeed1` to `Seed5`. They have a
  config of their own (`vitest.seeds.config.ts`), which the nightly runs. A release reads the last nightly's log for their
  warnings (PROMPT.md, RELEASES 3). The scenario's own seed, the one every game plays, stays in both.
- **Why.** They are 11,760 of the sweep step's 22,080 s of work, warn and bar nothing (ADR-950), and one release check since
  has had a warning of theirs (15 November, R88a). The nightly has run the same five all along.
- **Consequences.** What a change made on a release's day does to those seeds is known the night after it, not before. A warning
  leaves the nightly green: it is read for, not waited for. `gate.test.ts` holds each sweep test to one part of the
  nightly, and every one but the five to the release check.

## ADR-1403 · 2026-12-24 · accepted · The browser suite at three workers to eight processors, a failed test's trace without its film (R506)
- **Decision.** On the GPU the suite runs floor(3/8 of the logical processors) pages at once, at most 8: 6 on 16 threads, 8 on 24 as
  before. A failed test keeps its trace (actions, page snapshots, network, sources) but not the film of the page; a picture of the page as
  it failed is kept instead. SwiftShader's rule (half, at most 4) and the clock's two workers stay.
- **Why.** Eight pages filled a 16-thread machine and waited on each other. Old, new, new, old on the same 64 tests: 324, 292, 305,
  308 s, the tests' own time 2,186 s to 1,601. Ten workers, in one run: no better in all, two tests red.
- **Consequences.** A small gain in time (5 % there; 20 % in one run earlier that day; none seen in the whole suite, 1.1 h before and
  after, on different days). What it does buy is room: a test is nearer its time alone, so further from its timeout. A red that
  needs the film is run by hand with `--trace=retain-on-failure`. Why the suite is so much slower than in November is the machine, and
  the tests added since.

## ADR-1402 · 2026-12-24 · accepted · A red test is run again, not its whole file (R505)
- **Decision.** The second run of a red browser test is that test alone. Of a red unit or sweep test it is the tests of its
  file up to the last red one. A file red as a whole (lost, not loaded, an error outside its tests) runs in full, as before, and
  so does one whose picked test did not run.
- **Why.** One red of `soundRender` had 28 tests run again, 32 min of the check of 23 December. The browser suite is
  `fullyParallel` and no spec makes a series or a `beforeAll` (a test holds them to it), so a browser test stands on none
  before it. A unit file's tests are one worker's in their order, and some keep something between them (126 of 580 files have a
  `let` outside their tests): by itself a test spoiled by the one before it would pass, and a real red be cleared.
- **Consequences.** What clears a red is as strict as it was but for what comes after the red test in its file, which
  cannot have caused it. A unit red late in its file saves little.
