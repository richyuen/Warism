# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1405 · 2026-12-24 · accepted (the user: "Yes, make all three") · One run a world for the world-rule tests, the unit tests at a worker to two threads (R509)
- **Decision.** The seven `worldInvariants*.test.ts` are four, by world and not by rule set (1938, the random world, 1938 with heroes, 1938 as God
  changes it): each world is run once, as long as its longest rule asked, with every rule set on it. The unit tests run on half
  the processor's threads, 8 of the laptop's 16; under `CI` on vitest's own number.
- **Why.** The seven stepped the same worlds again for each set: 49 runs for 15 worlds. At 16 workers on 8 cores a test took three to four times
  its time alone, and seventeen files ran out of it on 23 December: 35.5 min, and 31 more for the second run. Measured before (ADR-1348):
  at 8 workers the suite is two minutes longer and has one test at its limit for fifteen.
- **Consequences.** What the 49 runs asked for (world, length, rule set) was recorded and compared: all of it is in the 15, and 21,350 days of rules
  are read where 9,170 were. A broken rule is known by its line, not by the file that is red. The whole suite alone on the laptop: 38.9 min,
  three files red (a battle at its 90 s limit, two that judge time), green alone; 40 min with the runs again.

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
