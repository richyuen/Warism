# PROGRESS (append-only)

> The log before the last release tag is in `docs/history/`: `PROGRESS-<YYYY-MM>.md` (October) and
> `PROGRESS-<release tag>.md` from November on (ADR-805, ADR-918). Search them; they are not read. The last
> entry before this file: `release-2026-12-23`.

## 2026-12-24 · R505: a red test is run again, not its whole file (ADR-1402)
- R505 (ADR-1402): the gate's second run of a red test is that test by itself in the browser (Playwright's `--test-list`),
  and with the tests before it in its file for the units and the sweep; a file red as a whole in full, as before. Where the
  picked test turns out not to have run, the whole file is. By hand: `gateReview.test.ts` and `gate.test.ts`; the list of
  all 977 browser tests given back to Playwright by name finds 977.

## 2026-12-24 · R506: why the browser suite takes over an hour; six pages at once and no film (ADR-1403)
- R506 (ADR-1403): the laptop the repo moved to on 12 December is most of it (34 s of a worker a test for the desktop's 12), the 169 tests
  added since 18 December the rest. Six workers for eight on 16 threads and no film in the trace: 5 % off a sample run old, new, new, old;
  the whole suite not shown quicker (1.1 h before and after).
- The gate whole, as the config changed: 207 unit tests, 905 browser tests green at the first run, the clock's 69 of 72, the other three
  (`soundBattle1938` one, `soundRender` two) green alone in 7.6 min, each run again by itself (R505's first use).
