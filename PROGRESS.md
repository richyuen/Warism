# PROGRESS (append-only)

> The log before the last release tag is in `docs/history/`: `PROGRESS-<YYYY-MM>.md` (October) and
> `PROGRESS-<release tag>.md` from November on (ADR-805, ADR-918). Search them; they are not read. The last
> entry before this file: `release-2026-12-23`.

## 2026-12-24 · R505: a red test is run again, not its whole file (ADR-1402)
- R505 (ADR-1402): the gate's second run of a red test is that test by itself in the browser (Playwright's `--test-list`),
  and with the tests before it in its file for the units and the sweep; a file red as a whole in full, as before. Where the
  picked test turns out not to have run, the whole file is. By hand: `gateReview.test.ts` and `gate.test.ts`; the list of
  all 977 browser tests given back to Playwright by name finds 977.
