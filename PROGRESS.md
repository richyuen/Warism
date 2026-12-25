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

## 2026-12-24 · Batch 87 filed (the user); R507: the sound tests' samples handed over packed
- The user, asked about reducing or consolidating the tests: "Yes, make all three, drop seeds too, and let's see what we can do about opening
  the game faster". R507 to R510.
- R507: `soundRender.spec.ts` has its samples from the page as base64 of 32-bit samples, not as numbers in text (`rendered`; its 60 calls
  rewritten by a script over the syntax tree). By hand: the file on the clock's project, 29 passed in 7.2 min (31.4 min of tests before);
  its 191 printed measures compared with the gate's log of 24 December: the same to the last digit.

## 2026-12-24 · R508: the historical track's five other seeds run on GitHub alone (ADR-1404)
- R508 (ADR-1404, the user's decision): `vitest.sweep.config.ts` leaves them out, `vitest.seeds.config.ts` has them, `nightly.yml` runs
  each sweep test in one of five parts. By hand: `gate.test.ts` (a new test, and red on three breaks made for it); the release's
  command on the nightly of 24 December (b5bad90e): five green files, no warning.

## 2026-12-24 · R509: one run a world for the world-rule tests, the unit tests at half the threads (ADR-1405)
- R509 (ADR-1405, the user's choice): the seven `worldInvariants*` files are four, each world run once with every rule set on it (15 runs, 3,050 days,
  for 49 and 9,170); `vitest.config.ts` asks for a worker to two threads, but on GitHub. By hand: every world, length and rule set the 49
  asked for, written down by a hook as they ran, is in the 15; two breaks made in the sim (a strike's warhead not spent, a desertion left
  out) are both told.
- The gate whole, twice. The first was red at its last step, `snapshot-perf` at 2.09 ms for 2: a build and browser tests of mine ran beside
  it. The second, the machine left alone: 2,335 s and three files red (`dioramaBattle` out of its 90 s, `scenario1938` and `territory` over
  their time), the same three as in the first, green alone in a minute; the pin where it was.
- The advisor did not answer for R508 nor R509 (asked three times, timed out each time); the two went without it.
