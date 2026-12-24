# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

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
