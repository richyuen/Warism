# Progress log: `release-2026-11-20` to `release-2026-11-30` (archived, ADR-805, ADR-918)

## 2026-11-22 — The map frozen on an iPhone: a lost WebGL context (ADR-1151)

- The user's report: on an iPhone the map stopped scrolling while its names went on. The WebGL context lost (iOS under
  memory pressure) was never handled. Now the game saves and boots again from the save at the same view;
  `contextLost1938.spec.ts` green (chromium). Not reproduced on a device here: the loss is forced with
  `WEBGL_lose_context`.

## 2026-11-22 — Less GPU memory on a phone (ADR-1152)

- The user's decision after ADR-1151: on a touch screen the WebGL map at most at 2 px per CSS px and no kept frame; the
  names at the screen's px. `phoneGpu1938.spec.ts` green (an emulated iPhone at 3 px: map 2, names 3, no kept frame, the
  map on the screen; a desk unchanged); the touch-emulated specs run again: 43 of 49 green; the 6 red (heroes1938, landingMarkMore1938, desk cases among them) red on the commit before too, here (7 there).

## 2026-11-25 — The iPhone fix finished: what was open comes back after a lost context (ADR-1153, branch)

- On branch `fix/iphone-context-keep-view`, not on main. A lost WebGL context now keeps the selected nation, the
  formation's panel, the played nation's selected formations, the top-centre panel and the God tab with the camera.
  Typecheck, lint, `viewAfterLoss.test.ts` 4/4 and the build green. `contextLost1938.spec.ts`'s new test and the six red
  touch specs of 2026-11-22 not run: no browser in the container this was made in.

## 2026-11-26 — No hidden figures at close zoom in the ball look (ADR-1154, branch)

- On branch `fix/iphone-context-keep-view` (pull request 7), not on main. The ball look no longer builds and uploads the
  T3 figures it never draws. Typecheck, lint and the build green; `countryballs1938.spec.ts`'s new check and the
  adapted wait in `heroes1938.spec.ts` not run: no browser in the container.

## 2026-11-26 — The branch's browser specs on the user's PC

- The user ran `contextLost1938`, `countryballs1938`, `heroes1938` and the touch specs (touchMenu, landingsBarPanel,
  phoneLayout, landingMarkMore, traitsTap, relationsTap, phoneGpu) on chromium: 67 of 68 green, the six touch reds of
  2026-11-22 among them. Red: `contextLost1938`'s first test read the camera when the save's tick was on the HUD, before
  the boot had set it (the start view, cx 1024 for 1064): it now waits for the kept view to leave sessionStorage, which
  the boot does in the same task as it sets the camera. Not run again here: no browser.

## 2026-11-26 — The deploy waits on typecheck and lint; the records alone deploy nothing (ADR-1155, branch)

- On branch `ci/gate-deploy-and-slim-checkout`, not on main. `pages.yml`: a typecheck-and-lint job the deploy needs,
  no deploy for a push of Markdown, docs/ or critic/ alone, checkouts without docs/evidence and critic/, the v5 Pages
  actions. PROMPT.md step 9 and ROADMAP.md's rules: the tick in the item's own commit, no hash commit. Typecheck and
  lint green; the build from the sparse tree (63 MB) green here. The workflow itself first runs at the merge.

## 2026-11-26 — Three browser specs wait for the view's state, not for seconds (ADR-1156, branch)

- On branch `test/frame-count-timing`, not on main. `shipMarks1938` and `fightSeen1938` wait for the section of their
  zoom and for rest (`settleAtZoom`), in place of 1.5 s and of "5 s at most, then 400 ms"; `cityNames1938` watches 120
  frames and 100 ticks of the running game in place of four seconds. Typecheck and lint green; the specs not run: no
  browser in the container. Their `knownRed.json` entries stay until a SwiftShader run shows them green.

## 2026-11-26 — The known reds green on SwiftShader on the user's PC; the list emptied (ADR-1156, branch)

- The user ran the 11 files of `tools/gate/knownRed.json` on branch `test/frame-count-timing` with
  `E2E_RENDER=software` (chromium, 4 workers): 22 of 22 green in 8.0 min. `shipMarks1938` at 20 m/px: destroyers 18 px
  (7 ships), cruisers 24.5. `cityNames1938`: 120 frames, 1,388 and 1,349 ticks, no jumps. The list is emptied and
  shipMarks1938's BLOCKERS entry moved to `docs/BLOCKERS_DONE.md`.

## 2026-11-26 — A profile of release-2026-11-20; Batch 60 filed (the user's decision)

- The user asked what could be faster, compromises allowed. Measured on `bc9fa5ed` (i7-13700KF, RTX 4070 Ti), the
  release's commit: this checkout was nine commits behind `main` (to `d547cda1`), none of them in `src/sim`,
  `src/worker` or `src/shared`, and the batch is rebased onto them. Seed 99 × 25 years by system (the sim's
  `--profile`, on 0xFFFF): mean 1.75 ms a tick, year 1 2.77, the quietest 0.93, year 19 (at peace) 2.66 with
  `strategicAi` 2.10. In an esbuild bundle, as the game is built (tsx read 2.30 ms for its 1.97 over three years, one
  pair), the first five years: the AI's layers about a third (operational 15 %, strategic 7, air 5, economic 4,
  invasion 3), combat 15, air 10, supply 10, movement 9, territory 6; year 1 by function: none over 6 %.
- Max in the page (`maxStalls 99 - 2`): 290 and 363 ticks a second in years 1 and 2, about 70 % of the bundle's own; a
  trial with the worker's next slice by a message, each build twice: 30.2 → 25.2 s and 24.2 → 20.2 s, 60 fps kept.
- Trials in a scratch worktree, two years, arms at once: no fire records −3.3 % (combat −22 %, the same hash); the
  operational AI's turn every second day, `operationalAi` 0.39 → 0.22 ms (another world); each element firing every
  second or third hour, within a diverged world's noise (±3 %). The S map slower than M (2.63 against 2.31 ms,
  `farPoint` 28 % of S). The month's first hour 92 to 109 ms (`tickMax` on year 2: economicAi about 50, economy 30).
- Filed as Batch 60 (R225 to R228): the four that change no rule. The compromises (the army AI's cadence, the month's
  accounts by nation, fewer formations, render settings for weak machines) are the user's to choose and are not filed.

## 2026-11-26 — R225: a massing's refused formations are not searched for again every day

- Seed 99's year 19 (at peace, five nations massing most of the year): `strategicAi` 2.13 → 0.56 ms a tick, the tick
  2.9 → 1.3, the same hash (`2cbef30d`); three-nation worlds' hashes the same. Two causes: R224's second ask replaced
  the one refused cell the memo kept (now each is kept), and a formation on the march keeps no memo, 3,442 of the
  year's 5,743 searches (now refused from a region another's search walked that day, `keepRegions`).
- Left in that year's `strategicAi`: the routes found (1,421 orders), each region's first refusal, and `massPoints`,
  `homeByLand` and `borderOnLands` (about 0.2 ms together). `npm run check` green on the rebased tree.

## 2026-11-26 — R226: at Max the worker's next slice comes by a message, not a timer (ADR-1157)

- `maxStalls 99 - 2`, each build twice: year 1 31.2 → 25.2 s, year 2 24.1 → 20.1 s (347 and 435 ticks a second for 280
  and 363), 60 fps kept. `maxLoop1938.spec.ts` (new) 16 of 16 under eight workers; the whole browser suite on the GPU
  551 of 551 (11.6 min), run by hand: the worker's entry is under every spec, and the gate runs only changed specs.
- The spec's first form held the pause to 250 ms of the wall and was red once in eight under eight workers (357 ms, with
  3 ticks run); it now counts ticks and frames, as ADR-1156 has it.

## 2026-11-26 — The gate's test of the known reds takes the emptied list

- `gateReview.test.ts` asked for a list of known reds longer than none; `d547cda1` emptied it (ADR-1156), so the unit
  suite run in full was red on `main` from then (found by R227's gate, the first to run it in full: a change of
  `tests/helpers/aiSweep.ts`). It now asks for a list, and of each entry what it asked before.

## 2026-11-26 — R229: `settleAtZoom` asks again for the section of a camera at rest

- R227's run of the whole browser suite read 549 of 551: `relationsTap1938`'s footer test timed out at its boot under
  eight workers (green alone, as at the release) and `fightSeen1938`'s Japan case timed out in `settleAtZoom`, alone
  too. Not R227's: 3 of 3 red on the commit before it, 1 of 3 on `d547cda1`, the remote's head before this batch. The
  trace: the camera at rest at 20 m/px, the section taken at 19.7, the subscription's key the one last asked with.
  The helper now sends the view's subscription again in that state. `fightSeen1938` × 5: 10 of 10.

## 2026-11-26 — R227: the sim makes a fire record only while a reader wants it (ADR-1158)

- Combat −22 % and the tick about −3 % in seed 99's first two years with no view drawing elements (the hash the same);
  the records with a reader the same as before, number for number, in three windows with land, naval and bombardment
  fire. The switch is the reader's (`FireLog.wanted`); `npm run sim`, the sweeps, the soak and the replay's build run
  with it off, so their tick is the world-zoom page's.
- The AT asked for the comparison with HEAD's records as a unit test; kept as a one-off read (a hash of records in a
  test is a second pin that every combat rule would move), and the kept test holds a reader against none.
- The whole browser suite on the GPU: by hand 549 of 551 (R229's case, and `relationsTap1938`'s boot under eight
  workers); in the gate's run with R229 550 of 551, `relationsTap1938` green alone, as at the release.

## 2026-11-26 — R228: the S map's water points are kept, and the mask's search is cheaper

- Three years of seed 99 at S: 2.5 → 1.57 ms a tick, the same hash; S was slower than M (2.63 against 2.31 at the
  profile) and is a quarter under it. M itself 2 to 3 % less. `World.seaPoint` keeps a coastal cell's point as
  `cellPoint` keeps the land's; `farPoint` no longer reads the mask through `maskBit` for every pair of pixels.
- A mask is shared by the worlds made on it and `addIslet` writes to it: it counts its changes now (`version`), and
  the kept water points go with a change. `cellPoint`'s kept land points are as they were (no such guard; not touched).
- The first gate run on it ended green with `worldTemplate.test.ts` never run: its worker ran out of memory comparing
  the new kept points (they hold the mask) as a field outside the state. Mended in the test's list of derived fields;
  the gate's blind spot for a crashed file is filed as R230, open. The second run: every file, no crash.
- Batch 60's four items and R229 are done; R230 is open. The critic and a release when the user wants one (ADR-1139).

## 2026-11-26 — R227 corrected: the sweeps' runner keeps its fire records

- R227 as committed (`0f79149f`) switched the records off in `tests/helpers/aiSweep.ts` with the other headless loops.
  That runner's `fleetsStand` reads the hour's volleys (a sea battle that begins and ends in one hour names its ships
  only there), and without them `aiSweep3` was red: seed 3, day 96, two fleets "no rule should have touched". `main`
  was so from R227's push until this one; the gate did not see it (of `tests/sweep/` it runs the pin alone), and a
  review of the batch did. The line is out; ADR-1158 and R227's tick say so. The other three loops only empty the
  records (the runner, the soak, the replay's build): checked again.
- With it out: `aiSweep1` to `3` green, and the ten-year suite whole (`npm run test:sweep`): 23 files, 29 tests, on
  the batch's code. That suite had not been run on R225, R227 or R228 before (the gate's pin alone).

## 2026-11-27 — R230: the gate counts a unit file whose worker was lost, and a browser test that did not run (ADR-1159)

- Fixtures first (vitest 5.0.3, Playwright 1.63; a worker that aborts or kills itself in a test, in a hook, as the
  file loads, in the setup file before it). vitest reports the lost file as passed, its tests 'pending' or none, and the error apart from every
  file. Playwright fails the test that was running and runs the rest in another worker; only a worker that goes as it
  loads the file leaves tests that "did not run", read `ok`. The gate reads both as red in their run and runs the file
  again alone. A file red as a whole takes every red of that run: the old `again` kept only an id red in both runs,
  so a lost file whose test fails alone would have ended green one step later.
- `gateReview.test.ts`: five new tests, two of them the stages themselves on a fixture written under `.cache/gate`
  (`unitRedTwice` and `e2eRedTwice`, given the fixture's config and report). On HEAD's reading all five are red, and
  the unit stage on the fixture names no red at all, as on 2026-11-26; on the change the file is green (14 tests, 30 s
  alone under the browser suite's load: nine runs of vitest and Playwright inside it).
- False alarms were looked for on whole runs, since for this change the gate runs the gate's own tests only: the unit
  suite's report before the change and on it (510 files, 2,644 and 2,649 tests: no test 'pending', no file without
  tests; `snapshot-perf` red by name in each, as under the suite's load before) and the browser suite's on the GPU (551
  tests: none skipped, none not run). In the whole unit suite the two fixture tests take 41 s each (300 s allowed).
  The perf project's report and the pin's under the sweep config (one test each) read clean too; the other ten-year
  tests' report, which `npm run check:review` reads with the same code, was not run for this.
- Not seen yet: the fixture tests on Linux. The nightly run's unit stage is their first run there.
- That browser run found a fault in the new test itself: 28 of its tests failed with their traces gone. A Playwright
  config with no output folder takes `test-results` beside the nearest package.json, the suite's own, and empties it
  as it starts; my fixture did so twice while the suite was writing there. The fixture has its own folder now and
  the test checks that it was used. Run again with the test twice beside it: 550 of 551, `test-results` untouched.
- The one red of that run is `relationsTap1938`'s first test, green alone (14 of 14): after its pinch no node is
  found to tap. The same in the first run and in the gate's run of 2026-11-26, where R227's and R229's ticks called
  it the boot's timeout (that was the by-hand run before; the ticks are corrected). Filed as R232.
- One thing changes that was red before: a run that lost a file and named nothing else failed as it stood; it is now
  judged by the file's run alone, as the AT asked. A file that runs out of memory by what it does fails alone too.
- Found beside it and filed, not done (R231): an unhandled rejection that loses no file, beside a red test that passes
  alone, still ends green. vitest's JSON report has no trace of it.

## 2026-11-27 — R231: the gate reads the errors vitest caught outside the tests (ADR-1160)

- Read in vitest's code (5.0.3): a run's unhandled errors go to its reporters at the run's end, and the JSON reporter
  takes the test files alone. So a reporter of the gate's own beside it (`tools/gate/vitestErrors.ts`, given on the
  command line as the other two are), which writes them to a file beside the report. The gate names that file for
  each run (`GATE_VITEST_ERRORS`): a fixture's run inside the gate's own unit run would otherwise inherit the name
  and write over the gate's.
- Probes first, one run a case on a scratch fixture. An Error rejected or thrown while a file's worker runs comes
  with the file's path; a rejection of a string with none; a lost worker's error is the pool's and names its file
  only in its cause's last words. `process.exit` in a test fails the test by name; a timer that throws after the
  file's last test, and a worker killed after it, leave no error (exit 0).
- One more probe, of what R230 could not see: a worker that goes as it starts (a node flag it does not know). Two
  errors with no file in them, and a report with neither file in it: no test, no file. Beside a red that passes alone
  the gate would have ended green there too. So an error with no file is the run's own red (`stage:test`) and no run
  alone clears it; one with a file is that file's red as a whole, judged by its run alone (`errorRed`).
- `gateReview.test.ts`: three new tests (the shapes; the unit stage on two fixtures) and the command's. Red on HEAD's
  reader: both fixture runs come back with nothing red. The fixtures now leave a mark when a file is run again,
  R230's too: "run again and clean" read the same as "never noticed" before. R230's fixture expects what it did,
  which holds the pool's wording (no `stage:test`).
- The first version of the change moved the hole one run later, found in review before the push. A test red by its
  name whose run alone passed it and left an error was cleared: that run now named `(the file)`, which the test's
  own id is not, where before the change it named nothing, was its own failure, and kept the test red. `again` now
  holds a run alone in which the file is red as a whole to have cleared nothing. Stricter by it in two cases that
  were green: a worker lost in the run alone, a file that does not load there. A shape and a fourth file of the
  fixture hold it, both red on the first version (18 of 18 on the change, 22 s alone).
- Beside the tests, since this change's own gate runs the gate's tests alone (run before the rule of the run alone
  and the fixture's fourth file, which change the gate's own tests and no other run's reading):
  - the whole unit suite with the reporter: 510 files, 2,652 tests, no error recorded, no file red as a whole. Two
    tests red by name: `snapshot-perf` (the timing test, as before) and `specRefs` §10, on my own SPEC line: the
    checker reads git's index, and the new file was not in it yet. Green once added. The gate would not have run
    that test for this change (no import reaches SPEC.md);
  - the pin under the sweep config: one test, no error recorded;
  - a related run that reaches no test (`CHANGELOG.md`): both files written, nothing red. A later commit of
    documents and code no test reaches takes that path;
  - a change of the reporter alone reaches the gate's tests (2 files, 31 tests): `review.ts` imports the variable's
    name from it.
- In that whole run `gateReview.test.ts` took 130 s of a worker's time (85 s before): its four fixture tests 47, 38,
  15 and 29 s, 300 s allowed each. The fourth file adds one run alone to the second of them.
- Looser in one case, as the AT has it: a run whose one fault was such an error was red as it stood, and is now
  judged by the file's run alone. Stricter in one: an error with no file is red with a red named beside it or not.
- Not seen: Linux (the nightly run's unit stage is the first run there), and the ten-year suite's whole report, which
  `npm run check:review` reads with the same code.
- Filed from the whole run's second red: R233, a change of SPEC.md runs no test of it (`specRefs` is reached by no
  import; it has let a stale name through before, R94a's, red in the nightly run of 2026-11-16).

## 2026-11-27 — R232: relationsTap1938's first test waits for the year's statistics before it opens the graph

- Reproduced without the suite: the test eight times at once (`--repeat-each=8 --workers=8`, on the GPU): 6 red of 8,
  each at line 74 with no nation to tap after the pinch, as in the suite's runs.
- From the six red runs' traces (their DOM snapshots, read by a scratch parser) against a green run's alone: the view
  is the same at every step (after the drag; after the pinch 309.9 392.1 106.7×150.0 at zoom 6.00), so the gestures
  are not the cause. The graph has the same 73 nations, 6 wars and 114 lines; its places differ from the first
  snapshot of the graph on, and do not move again within a run, the selections included. After the pinch the red
  runs have two nations wholly in view, each within the 30 px the test keeps from the graph's edge (9 units of the
  drawing at that zoom, by the graph's box of 355 × 500 px: n27 3 units inside it at the right, n80 7 at the
  bottom); the green run has n1 and n7 near the middle.
- Why the places differ is not in a trace. From a scratch copy of the test that logs the worker's statistics and the
  graph's places (a config of its own, its own output folder): alone the year's statistics come 113 ms after the
  picture's tick and the graph opens at 304 ms. Eight at once, four runs opened the graph on the statistics of tick 0
  (65 nodes) and had the year's 28 to 39 ms later, which moved the graph on from the start's places (73 nodes): no
  nation to tap in each. The other four opened on the year's and found n7. The order forced on a quiet machine with
  one worker (Relations opened first, the year stepped after): the same places, and no nation.
- Read in the code: the statistics trail the step's reply by a turn of the worker's timer. `maybeStats` in `handle`
  is given the time the step arrived, a tenth of a second after the start's statistics and inside their throttle of
  a second, so the pump sends them. `step` has no caller in `src` outside the worker: no player meets it, and the
  worker is left as it is.
- The spec now waits for the statistics of the tick it stepped to, as `relations1938.spec.ts` does. Its gestures, its
  picks and what it expects are as they were: it sees the layout of its green runs every time.
- Eight at once again: 8 of 8. With the whole browser suite beside it (the suite at its 8 workers, the test 20 times
  at 4 more, started 33 s after it; a preview server of the run's own, the 20 in their own output folder): 20 of 20,
  each 47 to 59 s, the last done seven minutes before the suite was. The suite's own copy of the test ran after the
  20 were done, at the suite's own load: green in 42 s, the spec's 14 tests all green. The suite itself (12.1 min,
  twelve pages at once for the 4.6 min of the 20): 550 of 551; `heroes1938.spec.ts:169` ran in that stretch (from
  266 s to 326 s of the suite, the 20 from 30 s to 308 s), timed out a 60 s wait, and is green alone (50 s). None of
  the suite's traces was lost (no ENOENT in its log).
- By hand: `npx playwright test tests/e2e/relationsTap1938.spec.ts:24 --project=chromium --repeat-each=8 --workers=8`
  before and after; the same with `--repeat-each=20 --workers=4 --output=<a folder of its own>` beside
  `npx playwright test --project=chromium --project=swiftshader`; `tests/e2e/heroes1938.spec.ts:169` alone.
- The same wait is missing in two specs that are green, `relationsLabels1938` and `relationsNamed1938`: filed as
  R234, not changed here.

## 2026-11-27 — R233: the gate runs the test of what SPEC.md cites whenever a change can break a line (ADR-1161)

- `specRefs.test.ts` reads two things from the disk that no import reaches: SPEC.md, and the tree (its files' names,
  the code's words). The item named the first; the second is the same hole from the other side (a file renamed or
  a name removed that a line cites), so the rule is one: the test joins the unit stage for SPEC.md, for anything
  that is not a document, and for a document that is gone (SPEC.md cites a few by their path, `docs/PARITY.md`
  among them). A document edited or added can break no line and runs nothing, as before.
- The planner: `planGate` gives a change of documents alone the unit stage when one of them can break a line;
  `planUnit` adds the test to the related files, and it is the stage alone when no source changed (a spec, a
  workflow, a page ran no unit stage before). The test's path is a constant the gate's test checks on the disk:
  the related run passes with no tests, and a renamed test would have gone green in silence.
- The checker's tree is the working tree: `git ls-files --cached --others --exclude-standard` less `--deleted`,
  where it read the index. R231's line was red until its new file was added; a file removed and not staged counted.
- Tests first, four red on HEAD: the plan's cases in `gate.test.ts` (three), and in `specRefs.test.ts` a scratch
  repository with a file added, one made after, one ignored and one added and removed. 27 of 27 on the change.
- Through `npm run check` for real (the code committed first, so that each tree had one change):
  - SPEC.md citing `tools/gate/noSuchFileR233.ts`: `gate: test`, the test red in the run and again alone ("2391: …
    (no such file)"), `gate: FAILED at test`, `green.json` untouched;
  - that file made and not added: typecheck → lint → test → build, the related run naming the file and the test,
    12 of 12, green;
  - both taken back, a blank line on CHANGELOG.md: "no code changed", nothing runs;
  - `docs/PARITY.md` moved away, nothing else changed: `test` alone, red ("41: docs/PARITY.md (no such file)").
- The test's file takes 2.03 s where it took 1.63: one more test, and the two listings (0.13 and 0.27 s).
- It amends two rules of the gate's size, one of them the user's (ADR-280: by imports): said in ADR-1161.

## 2026-11-27 — R234: relationsLabels1938 and relationsNamed1938 wait for the year's statistics too

- The same three lines as R232's test: step a year, wait for the picture's tick, open Relations. Read by copies of
  the two specs with a log (the statistics' tick at the click; a digest of the nodes' places once the labels are
  drawn and 1.5 s later), run by a config of their own with its own output folder.
- With the wait: 28 runs (20 eight at once, 8 two at once), the year's statistics in at every click, and each test
  the same places in every run.
- On HEAD, eight at once (the labels' two tests four times, the names' six twice): 20 of 20 green, and 12 of the 20
  had other places than their test has with the wait, in 6 of the 8 tests; two tests had both layouts among their
  runs. Those 12 are told by their places alone: the tick logged at the click was the start's in all 20 (it is read
  as soon as the picture's tick is in, before the click lands), so it does not say which runs' graphs opened ahead
  of the year's statistics. That this is what gives the other places is R232's finding (its order forced, alone).
- So these specs were not red by the race: what they hold (no two labels overlapping, each 10 px high, every nation
  at war or allied named, each truce its own line) held in either layout. Which layout a run judged was the race's.
- In none of the 48 logged runs did the places move between the two reads (the labels drawn; 1.5 s later).
- By hand: `npx playwright test tests/e2e/relationsLabels1938.spec.ts --project=chromium --repeat-each=4 --workers=8`
  (8 of 8) and `tests/e2e/relationsNamed1938.spec.ts` with `--repeat-each=2` (12 of 12).
- What the specs no longer see: the layout of a graph that was open while the world moved on (laid out on older
  ties, then given 40 steps a message). That is the graph a player with Relations open has, and no spec holds its
  labels now but by chance before. Not filed: no red was seen in it (12 runs of it green here).

## 2026-11-27 — R235: a march is an advance only onto land that can be taken today (ADR-1162; the user's report)

- The user sent two pictures of the replay's 23 November 1939 at Strasbourg, far and close: "I think the arrows are
  misleading here". Reproduced by a scratch run of the built game (the replay, seed 1938, stepped 691 days; the
  camera on Infantry division 723): the same divisions by name at both zooms, the same arrows.
- What each arrow stood for, from the view's own list at 1,000, 400, 150 and 60 m/px. The five German divisions
  (23, 573, 719, 723, 913) are in one cell on the Rhine, each ordered 4 to 7 cells along its own front, to a cell
  Germany holds, on a line that clips French land: a bold arrow each, over the river. The far picture's blue arrow
  into Germany is one French mountain division (244), ordered to a cell 63 east and 41 north that Germany holds.
- Followed for three weeks: none of the five moves. Of that day's 153 advances (Germany 24, France 25, the United
  Kingdom 9; Japan 27, China 54, Manchukuo 12, Mengjiang 2) 147 formations are in the same cell 21 days on, 145 with
  the same order. The track holds both fronts (R62f2): no land is taken across them, and a march waits for the land
  ahead to be taken (PLAN 1.14). The arrows said "advance" where none can be; the orders themselves are R236.
- The fix is where the judgement is made. The view knew who is at war, not where the track holds: the worker now
  says which marches are advances (`FormationFlag.advancing`), by the same rule on the same lines, asking of the
  land one thing more: may the marcher take it there today (`World.holdsLand`, by cell). By the two nations alone
  (`holdsPlan`) it is wrong in the days of a stage: the replay's 5 April 1940, four days before Germany's stage in
  Southern Norway, run with that question, has 84 advances back in the West (Germany 53, France 28, the United
  Kingdom 3) and the browser spec red; by the cell, none. (I first wrote this of Poland in September 1939, wrongly:
  that is a war the track holds no front of, with no stage. Found in review before the push.)
- Before and after, the formations on an advance by id, from the built game: a free game (seed 99, days 120, 240,
  365) 90, 25, 73 and the same ids; the replay on 4 September 1939 112 → 17 (Germany 7, Poland 10, none in the
  West), on 23 November 1939 153 → 0, on 14 May 1940 186 → 92 (87 in the West: the Low Countries, the Rhine and
  France's east by a box of cells).
- Tests: the rule's case in `moveArrows.test.ts` (23 of 23); `advancing1938h.test.ts` on a timeline of its own (a held
  front with a stage; 2 tests, 6 s); `arrowsHeld1938h.spec.ts` on four days of the replay at three zooms (56 s),
  its pictures in `docs/evidence/R235/` and looked at: no arrow at Strasbourg far or close; the West's arrows on 14
  May 1940. `orderLines1938.spec.ts` by hand: 2 of 2.
- What it costs a snapshot: 0.06 ms at the median, 0.16 at the 95th (seed 99 a year on: 999 formations, 509 on the
  march, 8 wars, 73 advances; 300 calls), of a budget of 2. The view judged the same on every snapshot before.
  `snapshot-perf`'s world has no war and does not measure it.
- The gate: `src/shared` is one of the sim's inputs, so every test's saved world was made again in its unit run (422
  files). Nine of them were red in that run, by tests past their 90 s and by `snapshot-perf`'s budget under the load,
  and each green alone. The pin of seed 99 is unchanged.
- Still there, and told to the user: with France looked at, its orders across the front are faint arrows (R89b
  draws a looked-at nation's marches); and at the world's zoom arrows lie under the counters, two of a nation
  reversed on one line. Not changed unasked.
- The nightly run of 2026-11-27 (45996417446, on `0af83759`) is green, its unit stage on Linux too: the first run
  there of R230's and R231's fixture tests (`gateReview.test.ts`, 18 tests in 19.8 s). Its first run had two reds
  by name, `scenario1938` (green alone) and `snapshot-perf` (on the runner's list): `ci unit: green`.

## 2026-11-27 — R237: a question between two ticks no longer changes the replay's course

- Found while measuring R236. Two probes ran the replay under one rule to 23 November 1939 and stood on different
  hashes: one stepped straight there, the other a day at a time, asking `World.holdsPlan` of the waiting marches.
- Narrowed on the scenario's own seed, six ways to that day: one step; a day a step; and a day a step with one
  thing asked between: `holdsPlan` once, `holdsLand` once, `waitsForFront` of every formation, the hash. All stand
  on the plain run's hash every marked day but the two that ask of a hold: the plain run's to day 620, another
  from day 650 (HEAD: 1a5c4ff4 on day 691 plain, f752c64b with `holdsLand` asked).
- The cause. `Track.openStages` keeps an hour's open stages by the tick's number, made at the first asking: of the
  events applied by then (`next`) and of the men in each stage's area (`outnumbered`, ADR-977). `step` raises the
  tick's number at its end, so a question between two ticks is asked under the coming hour's number, before that
  hour's commands and events, and its list is the one the hour's systems find. At a stage's own hour the stage is
  still in it: combat, the planners and the territory system treat its land as open an hour more.
- Who asks between ticks: in `src`, the worker alone, since R235 (`advancing` asks `holdsLand` of each cell a
  march's line crosses, at every picture). So I4 (SPEC §2.6: what a view asks leaves the hash unchanged) was
  broken for a world with a track, on `main` since R235's push this morning: the replay a player watched went by
  when its pictures were made. Read on the replay itself through the worker's server, a picture of the whole
  world once a day: another hash than the plain run's by day 300 (279a6586 for 1dce0bc2), 58a39e70 on day 691.
  A free game has no track and asks nothing of it.
- The fix: `step` begins by telling the track (`Track.tickBegins`), which forgets the list; the hour's list is of
  the hour's own first asking, as in a run where nobody asks between. After: the plain run's hash on every marked
  day by each of the ways above and through the worker's server (691 pictures), and the plain run's own hashes
  as before, to 26 July 1953 (twelve marks, a plain run of HEAD beside one of the fix).
- A second change was tried with it and taken out: the list kept by the events applied too (made again after each
  event of an hour). That is not this item: it changes the plain replay from 1944 on (the same hash on 1 January
  1944, another on 1 January 1945), since an arrival of the timeline's asks while its hour's events are applied
  (`forces`, R82b). Filed as R238 with what it measured.
- Tests: `trackAsked1938h.test.ts` on a timeline of its own (Germany and Poland held, a stage on 15 January 1938).
  Two tests of the mechanism, red before: asked before the tick of the stage's hour and again by a system in that
  tick (the hold must stand on the land the stage has just given); asked in the stage's days, then by a system
  after another has left Germany a man a formation (the stage must be shut by the men of the hour). Four of I4 on
  two seeds: the three questions of a hold after every tick, and the worker's picture after every tick (384
  pictures, each asking), against a plain run, day by day. Those four are green before too: in that small world no
  list kept from a question changed an outcome. `server.test.ts` holds I4 on the toy world, which has no track.
- The plain run is what the ten-year tests run, and their figures are the nightly run's (2026-11-27, on `0af83759`):
  ten files, 11 tests; `historyMatch1938h`'s 44 map lines to the digit, Paris Germany's from 10 June 1940, 936
  French cells on 22 June, 10,734 Soviet cells after 1 December 1941, the Soviet army 3,396k; the China front 15.2 %,
  809k, 381k and 59.4 % without the hold; the ten free worlds' days to a first war the same ten.
- By hand, the browser specs that run the replay: `arrowsHeld1938h`, `replayYear1938h`, `scenario1938h` and
  `trackView1938h`, 14 of 14. The arrows spec prints what it printed at R235 (17 advances on 4 September 1939,
  none on 5 April 1940, 92 on 14 May, 87 of them in the West).
- No ADR (ADR-914): I4 is SPEC §2.6's, and the fix states no new rule. It stands on ADR-974 (a stage's days),
  ADR-977 (`outnumbered`) and ADR-1162 (the worker's question), whose tests are green before and after:
  `trackFight1938h`, `advancing1938h`, `moveArrows.test.ts`.
- The gate: the sim changed, so every test's saved world was made again in its unit run (436 files). One red in
  that run, `snapshot-perf` past its 90 s under the load, green alone (46 s). The pin of seed 99 is unchanged.

## 2026-11-27 — R238: an hour's open stages are made again after each of its events

- Found by R237: its first fix also kept the list by the events applied, and with that the plain replay went
  another way from 1944 on. Taken out there, done here on its own, since it changes the replay.
- The cause. An hour's list of open stages is made at the hour's first asking and kept for the hour. One event
  asks while it is applied: an arrival on land an enemy holds whose owner is at peace with the arrival's nation
  (`forces`, R82b: whether the cell is the land of a stage open for its side; the Allies in Vichy's Normandy). So
  the hour's list was of the events and the men up to that arrival. A stage applied after it in that hour stayed
  open for the hour; the arrivals after it were not counted when the track judged whether the stage's taker was far
  outnumbered (ADR-977).
- The fix: `applyDue` tells the track after each event (`Track.eventApplied`), which forgets the list, as `step`
  does when a tick begins. The other form tried in R237 (the list kept by the count of events applied) gives the
  same replay: the same hashes on twelve marks to 26 July 1953.
- Where the replay parts: a plain run of R237's code beside one of this, the hash each day of 1944: the same to
  5 June, another from 6 June. That is the hour of the D-Day arrivals: several `forces` events in one hour, the
  first of them asking before the others had landed.
- What it moves, by the ten-year tests on this code (ten files, 11 tests, green): nothing they print but one
  figure. `historyMatch1938h`'s 44 map lines to the digit, Paris from 10 June 1940, 936 French cells, 10,734
  Soviet cells, the Soviet army 3,396k; the China front as before; of the ten free worlds after 1953, the ninth
  seed's first war 16 days after the end where it was 17. No `WARNING historyTrack` line.
- Tests: `trackHourEvents1938h.test.ts`, two tests on timelines of their own, red before for the reasons named:
  "the hold stands on the land the stage gave, in the hour it gave it" (false before), and "its days are open by
  the men of the hour" (shut before). In both, Warsaw's cell is made a third nation's land held by Poland, so the
  German arrival there asks as Normandy's did; each test checks that it did ask while the events were applied.
- By hand, the browser specs that run the replay (`arrowsHeld1938h`, `replayYear1938h`, `scenario1938h`,
  `trackView1938h`): 14 of 14.
- No ADR (ADR-914): ADR-974 opens a stage's days "before an `occupy` stage not yet applied", and ADR-977 counts
  the men "this hour"; the code now does both within the hour of several events.
- The gate: the sim changed, so every test's saved world was made again in its unit run (437 files). Two red in
  that run by tests past their 90 s under the load (`scenario1938`, `snapshot-perf`), each green alone. The pin of
  seed 99 is unchanged.

## 2026-11-27 — R236: no way over the land of a foe whose front the historical track holds (ADR-1163)

- The cause, by a run (the replay on its own seed, the rule as it was): on 23 November 1939, 269 land marches, 155
  of them waiting at a front, the land ahead of all 155 held (Germany's 23, France's 25, the United Kingdom's 8,
  Japan's 28, China's 57, Manchukuo's 12, Mengjiang's 2). 21 days on, 149 are in the same cell with the same order,
  each still waiting. From the same state with the holds taken out (`TRACK_PROBE.holdsOff`), 11 stand so after five
  days and 4 after 21: the wait is the hold's.
- Why they were ordered there. The planners plan no attack across a held front (`foesOf`), but `passageOf` opened
  an enemy's land to every way, so a march to the marcher's own land was routed over the foe's where that was
  shorter: along a front that bends (the five divisions at Strasbourg), to an exclave, by an order from before the
  hold. The march then waited for land that nobody takes (PLAN 1.14).
- The rule (ADR-1163): the land of a foe whose front the track holds is closed to a nation's ways, as a third
  nation's is (`passageOf`, by `World.holdsPlan`); a march under way whose next step is onto it is made again from
  where it stands, or halts; in the days of a stage between the two the land is open as in any war.
- Its first form made every waiting march's way again, also one that stands on the held foe's own ground. A way from
  closed ground walks on it, so that way came out the same, every hour: the checker's first run failed on British
  divisions by the Polish Corridor. The rule leaves those marches as they were, the checker counts them apart
  (`TrackRun.stranded`), and they are R239.
- The checker (ADR-804): the track's has the rule `stand`, asked every day of the replay to 1991: no march waits
  `STAND_DAYS` (7) with one order at a front the timeline holds, from ground not the foe's, no stage's days open
  between the two. No line on the replay's own seed, no `WARNING historyTrack` on seeds 1 to 5.
- The measuring went wrong once. The first probes and the checker's new rule ask `holdsPlan` between two ticks, and
  two probes of one rule stood on different hashes: the asking changed the course (R237), and an arrival's asking
  within an hour did the like (R238). Both were mended first, and everything here was read again on their code. A
  probe's hash is now checked against a plain run's: on 23 November 1939 c43d19b9 by this rule, 1a5c4ff4 before.
- Both rules by one probe from the replay's start (a march waiting at a held front from ground not the foe's, a
  week or more with one order; before → after): 10 September 1939 99 → 0; 15 October 131 → 0; 23 November
  147 → 0; 14 December 157 → 0; 1 February 1940 181 → 0; 5 April 98 → 0; 9 May 98 → 0. The land marches under way
  on 23 November 269 → 141, on 5 April 213 → 110. Apart, on the held foe's own ground: 6 → 5 British divisions on
  23 November, 3 → 3 on 14 December.
- The ten-year tests, green (ten files, 11 tests), against the same run on R238's code. `historyMatch1938h`: Paris
  Germany's from 10 June 1940 in both; French cells Germany's on 22 June 936 → 1,009 (the bar 500); Soviet cells
  the Axis's after 1 December 1941 10,734 → 11,020 (6,000); the Soviet army of 1 November 1942 3,396k → 4,005k
  (2,000k). 40 of the 44 map lines the same; four of control moved: 1 December 1941 whole 99.19 → 99.14 %, right
  96.2 → 96.1 %, astray 0.56 → 0.61 % (its bar 1 %); 1 November 1942 whole 99.39 → 99.36 %; 5 June 1944 whole
  99.32 → 99.29 %; 1 June 1945 whole 99.44 → 99.46 %. `chinaFront1938h`: Japan holds 15.2 % of China on 1 November
  1938 and a year on, in both; China's army there 809k → 746k, a year held 381k → 390k (the bar 0.4 of the
  start's); without the hold Japan would hold 63.3 % (59.4 %). The ten free worlds' days to a first war the same.
- A free game has no hold: seed 99 over three years ends on the same hash by both rules (32ec3f7f), and the pin
  is unchanged.
- The tick, by pairs run at once, each rule on two cores of its own, the masks then swapped (bundles of the
  runner as players' builds are made, `--affinity`): the replay's first eight years 2.01 and 1.87 ms before, 1.81
  and 1.72 after (1.94 → 1.76 at the mean: fewer marches under way, 269 → 141 on the day above); a free game over
  three years 1.83 and 1.75 before, 1.78 and 1.75 after: the two cores differ by more than the rules.
- Drawn: `arrowsHeld1938h.spec.ts` by hand with the other three browser specs of the replay, 14 of 14 (17 advances
  on 4 September 1939, none on 5 April 1940, 75 on 14 May, 66 of them in the West, Germany's 30). Its pictures of
  23 November 1939 looked at, two of them kept in `docs/evidence/R236/`: at 400 m/px the two armies in their cells
  along the Rhine from Luxembourg to Basel and no arrow; with France looked at, at 1,000 m/px, none into Germany
  (R235 had left France's orders across the front drawn faint).
- Tests: `heldFrontMarch1938h.test.ts` on a timeline of its own (four tests, three red before): a march to its
  own land beyond goes round and arrives, never waiting at the held front; with no way round, and onto the foe's
  land, the order is refused; a march under way from before the hold is made again and arrives, or halts on its
  own land; in a stage's days the taker's march onto the stage's land is ordered. `advancing1938h.test.ts` orders
  its marches as before a hold now, since across one none is ordered.
- The decisions it stands on (ADR-803) are in ADR-1163 with their tests, green on R238's code and on this.
  SPEC §4.2 (a march's passage; the hourly step) and §7.7 (a hold) say the rule.
- The gate: a helper of the tests changed, so the whole unit suite ran, every saved world made again (514 files).
  Two red in that run: `snapshot-perf` past its 90 s under the load, and `nukeStrikeAgain1938`, whose worker was
  lost (exit code 3221225477); each green alone. The pin of seed 99 is unchanged.
- Before the push, three things read again. The tick rests on a reading of the AT (a formation "behind a held
  front" is on its own side of it): by the AT's letter five and three British divisions on German-held ground still
  stand so on its two days. Written as ADR-1164, proposed, the user's decision. "Three of four red before": run
  again on this base with the movement rule as it was, three red, the stage's test green. And a God Mode order
  across a held front while the replay runs, which no test sends: it is now refused as `NoRoute`, whose words name
  nations outside the war, and the replay ends all the same, as it does for any `moveFormation`; before, the order
  was given. Filed as R240.

## 2026-11-27 — R241: an advance's arrow ends at the cell its march presses on (ADR-1165; the user's report)

- The user answered what R235 had asked: "The issue was that the arrows in far zoom looked like they crossed far into
  enemy territory, but at close zoom it looked like it was in held territory for the French divisions". That is not
  the held front alone: it is how long an arrow is.
- The cause, from the drawing: an arrow is the first 70 to 136 px of its march's line on the screen (`ARROW_LONG_PX`
  and three widths), a bold one at least 26 px, at every zoom. The line of a march on land is straight from the
  formation to its target (the snapshot's way of a march is those two points, PLAN 7.4g3). So the arrow is 4 to 8
  km at 60 m/px, inside its own cell, and 70 to 136 km at 1,000 m/px, well past the front, though the march waits
  before the first cell an enemy holds.
- Measured first, on fronts that have arrows (the user's scene has none since R235 and R236): the replay's 14 May
  1940 in the West and a free game (seed 99, day 120). The part of each bold arrow past where it first comes onto
  land an enemy holds, in cells, by a spec that reads the frame's arrows and the frame's own map: none at 60
  m/px, a median of 1.66 and 5.16 at the most at 1,000 m/px, 6.15 and 23.91 at 5,000 (the West); 2.11 and 4.15,
  6.30 and 22.91 (the free game).
- Found on the way: which march is an advance was asked of that same straight line (R96, R235). On 14 May 1940 in
  the West the line calls 63 marches advances and the route 52, 41 of them the same. Of Germany's 30 by the line,
  14 have routes with none of the enemy's land (marches along the Rhine to land Germany holds, their lines over a
  French cell) and 6 come to it more than 100 km off. So a march along one's own side of a front had an attack's
  arrow: the user's reading again, in a war that is fought.
- The rule (ADR-1165): the worker walks the march's route to the first cell an enemy holds (`pressesAt`): within 100
  km of where the formation stands and to be taken today, the march is an advance and the cell's point goes with the
  snapshot (`front`). The arrow is drawn from the formation to that point. A march behind the lines, faint for the
  nation looked at, is cut before the first land an enemy holds along its line (`ownSideLength`).
- Two things corrected while testing. The reach was first measured along the route (a winding route 5.8 cells long
  to a cell 5 away was out of reach where the line had it in), then from the last cell of the route the formation
  had reached (up to a cell and a half behind where it stands): it is as the crow flies from where it stands, and
  the route then has 11 of the line's 12 advances at hour 48 of a free war and 21 of its 24 at hour 96.
- After, by the same spec (`arrowReach1938h.spec.ts`, red before in ten places, green): at 1,000 m/px a median of
  0.67 and 1.33 at the most in the West, 0.82 and 1.47 in the free game; no arrow more than a cell and a half past
  the front at 60 to 1,000 m/px (13 of 23 and 14 of 21 before). At 2,500 and 5,000 m/px every arrow is the least
  length or its own line, whichever is longer: 3.32 and 6.64 cells past at the most (13.23 and 23.91 before). A
  cell is 7.8 and 3.9 px there, smaller than the 26 px of R96's sign, which is kept.
- Looked at (`docs/evidence/R241/`, before and after at 1,000 and 400 m/px): at 400 m/px each arrow runs from its
  stack to the front and ends just across the line, Belgium's, France's and Germany's alike; at 1,000 m/px the long
  arrows into Germany (the Netherlands' to Cologne among them) are short wedges on the line. At 5,000 m/px the
  picture is the same before and after but for two arrows in Norway: the counters cover the rest.
- Whether the shorter arrows still show: the tips of 8 of 23 arrows at 400 m/px and 13 of 27 at 1,000 lie under a
  marker's box (7 of 25 and 9 of 23 before), mostly the defender's on the cell pressed.
- Tests: `moveArrows.test.ts` has the route's rule where it had the line's (`advances` is gone): each of its cases,
  and those the route brings (round a corner of the enemy's land the line lies over; the reach from where the
  formation stands; the first of the enemy's cells not to be taken, whatever lies beyond). `advancing1938h.test.ts`:
  on the 1938 map a march presses on the first Polish cell of its route; a German march over German land, a cell
  beside its route made Poland's under its line, is no advance (the line's rule, run once from git, said one).
  `server.test.ts`: a snapshot in flight has 23 buffers, one more.
- By hand: `orderLines1938.spec.ts`, `arrowsHeld1938h.spec.ts` and the new spec, green. The first's guard that the
  arrows are on the names' canvas counted more than 50 points of their middle lines, three arrows' worth; this war
  has two arrows at 1,500 m/px now, and the guard is more than 20 (R96 had lowered its neighbour the same way).
  The arrows spec prints 13 advances on 4 September 1939 (17), none on 5 April 1940, 64 on 14 May (75), 55 of them
  in the West, Germany's 16 (30).
- Cost: the worker's question 0.063 ms a snapshot at the median, 0.10 at the 95th (seed 99 a year on: 1,111
  formations, 509 on the march, 8 wars, 69 advances; 0.06 and 0.16 for the line's at R235). `npm run bench -- G`
  PASS: T0 402 fps, T2 151 fps, draw cpu 1.6 and 5.5 ms.
- The gate: `src/shared` is one of the sim's inputs, so every test's saved world was made again in its unit run (425
  files). One red in that run, `snapshot-perf` past its 90 s under the load, green alone (a steady snapshot 0.61 ms
  at the median, 1.00 at the 95th; its budget 2). The two changed specs ran in the gate's browser stage, green. The pin of seed 99 is
  unchanged.
- Before the push, asked: do the advances that had arrows still have them, or were short arrows that press one
  cell cut away by each other? Counted in the page on this commit and its parent, the advancing formations well
  inside the view that are in no bold arrow: Germany on Poland (seed 1938) at hour 48, 1 of 12 before and 1 of 11
  after at 1,500 and 1,000 m/px (so the two arrows at 1,500 m/px are ten formations in two, not arrows lost); at
  hour 96, 1 of 23 and none of 21; the West on 14 May 1940, 2 of 71 and 1 of 60 at 1,000 m/px, 3 of 48 and 1 of 31
  at 400, 3 of 71 and 6 of 60 at 1,500. A handful both times, by `cutAtCrossing`: filed as R242. SPEC's sentence
  says what the spec measured, on its two fronts: the free game's worst arrow is 1.47 cells past the front against
  the bar of 1.5 (an arrow is a straight line to the cell pressed and may clip another of the enemy's first).

## 2026-11-27 — ADR-1164 ruled: R236's tick stays

- The user, asked twice whether R236 stays ticked on the reading its tick rests on (a formation "behind a held
  front" is on its own side of it) or is open again until R239 is done: "Keep the tick". ADR-1164 is the user's
  decision; ROADMAP's R236 names it. The formations that wait on a held foe's own ground are R239's, as filed.
- Open in Batch 61: R239 (those formations), R240 (a God Mode march across a held front) and R242 (an advance whose
  arrow is cut away). The loop is stopped since the usage limit of this morning: the user's to start again.

## 2026-11-27 — R239: the formations the timeline leaves on a held foe's ground are set down behind the line (ADR-1166)

- The case: a hold keeps a formation on the held foe's own ground from fighting, the land under it is taken by no
  one, and its march waits before each of that foe's cells. R236 closed that ground to ways from outside and left
  those on it as they were (ADR-1163's decision 4; ADR-1164, the user's "Keep the tick").
- Read first, how each came to stand there (`.cache/r239/strand.ts`, the replay's own seed on HEAD to 1991, every
  day's first hour): 539 episodes of 447 formations, 75,055 formation-days, 68,628 waiting on a march and 6,393 with
  no order. The ground changed under 366 of them: a `transfer` sets no formation down (the Easter Offensive of 1
  April 1972 under 330 American formations, 68,179 days, 157 of them gone before the armistice; Poland's partition
  under 7 British divisions, all gone by 20 January 1940; France freed under 6 German; the NPFL's Liberia, the
  Sinai, Manchukuo's end). A hold closed over 99 on ground already the foe's (61 Soviet on Germany's from 2 December
  1941, 16 German on the Soviet Union's, Ceylon's and Australia's on Japan's from July 1942, Hungary's and
  Slovakia's in 1944). 30 are Soviet arrivals on land Germany had taken; 5 had war come to them where they stood
  (Italy's on Germany's ground, October 1943); 39 walked onto it, 30 of them for one day.
- The rule (ADR-1166, `setDownLeft` in `track.ts`): at a day's first hour, after the hour's events, each land
  formation that stands, or waits on a march before an enemy's cell, on the ground of a foe its nation holds a
  front with (no stage's days open between the two) is set down as a stage's cut-off formations are (R66c): the
  nearest land of its own or an ally's within 40 cells, two to a cell. With none in reach it is taken off, its men
  back to the pool. Left alone: a march that does not wait, one aboard, one kept for its stage, a hero with nowhere
  to go. One rule asked each day, for every cause.
- The look asks `holdsPlan`, which makes the hour's list of open stages before the hour's systems ask (R237, R238):
  the track forgets the list after the look. Checked: the look alone, setting nothing down, leaves the replay on
  HEAD's hash on 19 marked days to 30 December 1991. With the rule the course is the same to 28 September 1939 and
  another from 1 October (the British divisions at the partition).
- After, the same probe: 121 formation-days (102 episodes of 80 formations), the longest 5 days. Set down 195, taken
  off 21 to 1991 (`TRACK_PROBE.onLeft`): the United States' on the NLF's ground 74 and none; the Soviet Union's on
  Germany's 43 and none; Germany's on the Soviet Union's 29 and none; the United Kingdom's on Germany's 5 and 10;
  Germany's on France's 8 and 2; Pakistan's on Bangladesh's 8 and none; Italy's on Germany's none and 6.
- Tests: `trackLeft1938h.test.ts`, seven, each red on HEAD's `track.ts`: land ceded under Poland's formations by a
  `transfer` at hour 0, 1 and 23; a stage's days and their end; an ally's land where it is nearest; none in reach
  (the pool, against the same world with the look off); those left alone. Two corrected while writing: the pool was
  first compared over a day of the economy (now against a twin world with `TRACK_PROBE.leftOff`), and the ally's
  case had Czech land within reach of the Rhineland (two tests now).
- The checker (ADR-804, `tests/helpers/historyTrack.ts`): `stand` without the exception R236 gave it
  (`TrackRun.stranded` is gone), and `left`. `left` was first "on a held foe's ground at two days' first hours
  running": red on the own seed on three days (1417, 2421, 2425) and warned on seeds 2, 3 and 5. Read hour by hour
  for the last two (`.cache/r239/second.ts`): a Romanian and a German formation, guests on Finland's front in
  August 1944, are set down on Finland's next cell at 00:00, the Soviet Union takes that cell by 08:00 (it fights
  Finland freely from 9 June 1944, when the Finnish front's hold ends; the guests are held off from it by the
  Eastern Front's), and the next morning finds them on its ground again, a cell further back. The rule did what it
  says there, so `left`'s bar of two days is by the cell; and a second bar holds the item's AT for those guests: no
  formation found on that foe's ground seven days running, in whatever cells. The six files on both bars: no line
  on the own seed (its longest five days), no warning on seeds 1 to 4, one on seed 5 (a Romanian formation, seven
  days running to 22 August 1944). That remainder is filed as R243. With the look off (`TRACK_PROBE.leftOff`, a
  scratch test, not kept) the checker's first 790 days tell `left` on day 636 and `stand` on day 641, both of the
  British by the Corridor.
- The replay's ten-year tests (ten files) green; against R236's run: Paris Germany's from 14 June 1940 (10 June;
  the bar the 22nd), 766 French cells on 22 June (1,009; the bar 500), 9,401 Soviet cells the Axis's after 1
  December 1941 (11,020; the bar 6,000), the Soviet army of 1 November 1942 4,365k (4,005k). Five of the 44 map
  lines move, all of control: 1 December 1941 right 96.1 → 95.5 % and astray 0.61 → 0.35 %; right up by 0.2 to 1.8
  points on 1 July 1940, 1 November 1942, 5 June 1944 and 1 June 1945. The China front and the free worlds' days as
  before.
- The fronts' census (`tools/diag/trackFronts.ts 1938 1942-01-01 1945-06-01`): large land fronts with both sides
  near 20 of 25 (21 of 24; the bar two thirds, ADR-969); both engaged at the stage's hour 11 (14; R66d's bar 9);
  Uranus engaged at its hour (15 Soviet and 22 Axis formations); D-Day both engaged in 101 of 200 samples (81; the
  bar a third, R77); the Sixth Army near Stalingrad's stage (14 formations, 161k; R76d). With the rule on the two
  other seeds those items name: 37701 both near 21 of 24, both engaged 11, Uranus 4 and 4, D-Day 99 of 200; 38701
  18 of 24, 11, 26 and 13, 91 of 200.
- The tick (pairs at once on cores of their own, masks swapped): the replay 1938-45 1.78 → 1.90 ms; a free game
  1.78 and 1.78 ms on the same hash (32ec3f7f after three years). The replay's rise is 1943 and 1944 (2.37 → 2.77
  and 2.33 → 2.75 ms), and by `--profile` it is the combat system's time there (0.46 → 0.77 and 0.41 → 0.80 ms).
  Not the look: timed in the run it is 0.04 to 0.06 ms a day, 0.002 ms a tick, 2.1 ms at the most; and the look
  alone on HEAD's course is 1.75 → 1.78 ms, inside what the two cores differ by. What in the new course costs the
  combat system that time is not read (the shots that hit: 265,514 → 365,988 in 1943, 189,539 → 191,311 in 1944).
  The hour of the 1972 transfer (1 April 1972, 00:00), the longest tick of those days: 98.9 ms before, 81.9 ms
  with the rule.
- By hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h` and `trackView1938h`, 15 of 15
  on the new course. The arrows' spec prints 13 advances on 4 September 1939 as before, none on 5 April 1940, and
  135 on 14 May (64), 126 of them in the West, Germany's 87 (16). Asked why (`.cache/r239/may40.ts`): the same
  armies (161 German land formations both times), another day of the campaign: 18 German marches wait before a cell
  for 3, 56 German formations fight for 19.
- Before the push, asked. (1) "Both engaged" fell from 14 fronts to 11: is there a bar on it? R66d's, 9 on the own
  seed, and R76d's and R77's on three seeds (Uranus, D-Day, the Sixth Army at Stalingrad): all read, all kept (the
  census above). (2) Are the five specs run by hand every spec that steps the replay? `1938h` is in those five
  files of `tests/e2e` and in no other. (3) `left` "in one cell" was drawn after its first run failed, as R236's
  `stand` was (ADR-1164): the bar of a week in any cells was added, the six seeds run again, and the guests' hops
  filed as R243 with seed 5's warning. SPEC's line on the checker (§7.7) names `stand` and `left`.
- The gate, twice (the second for the checker's second bar): `tests/helpers/` changed, so the unit stage ran whole
  (515 files, 2,682 tests), each test's saved world made again the first time (a sim input changed). One red in
  each run, `snapshot-perf` past its 90 s under the load, green alone (a steady snapshot 0.73 ms at the median,
  1.20 at the 95th; its budget 2). The pin of seed 99 is unchanged. No spec changed, so the browser stage was left
  out: the five above by hand.

## 2026-11-27 — The loop stopped by the user; R243 by the small cure (ADR-1167), put first

- The user stopped the loop (`/loop off`) after R239 and asked why each item finds new ones, then what the cure
  is. Both answers are in ADR-1167: one root (the replay's freezes are by pair of nations, under rules written for
  fronts that move), checks that look harder each time, every cause filed, the first report misread; and the cure,
  a freeze by the border on the map, where a formation stands deciding and not whose it is.
- Ruled by the user ("Yes try it"): R243 by the small version, a formation on an ally's land takes that ally's
  front. The full cure is not taken. R243 is put first of the open items so that "continue" takes it: the builder's
  ordering, then ruled by the user when asked ("Yes, R243 first"; before it the builder had advised R240 first, the
  one a player can meet).
- Not ruled: which of R240 and R242 are still fixed (asked, not answered). Open as filed, after R243.
- The deploy of R239's push: success.
- For the next sitting (the context cleared and the machine restarted, so nothing of this session's scratchpad is
  counted on): the probes and scripts of R236 to R239 are in `.cache/r239/`, ignored by git. `strand.ts` (who
  stands on a held foe's ground, by cause and pair), `second.ts` (three days hour by hour for one pair), `marks.ts`
  (the replay's hash on marked days, the set-downs by pair), `may40.ts`, `look.ts`; `bundle4.mjs` bundles one of
  them with files of the sim swapped for copies beside it (the before and after arms); `r236_all.sh` and
  `r236_track.sh` run the replay's ten-year tests (ten files) and the checker's six, their logs into that folder;
  `r236_compare.py` reads the figures of two such logs; `r239_time.sh` and `r239_profcmp.mjs` are the tick pairs
  and the tick by system; `r239_census.mjs` sums two logs of `tools/diag/trackFronts.ts`. R239's own ten-year run
  is `r239_all.log.txt` (its own-seed checker file is red there, on `left`'s first wording; the figures are the
  code's), R236's `r236_all_v2.log.txt`; R239's census `fronts.after.log`, with 37701's and 38701's beside it.
  In the logs kept there, `head` and `before` are the code before R239, and `rule` and `after` are R239's: R243's
  "before". The copies of `track.ts` and the bundles made of them are deleted, so no arm of R239's is taken for
  HEAD: an arm is made anew (`git show <commit>:src/sim/track.ts` into a copy beside `bundle4.mjs`, then the
  bundle), and `r239_time.sh` and `r239_prof.sh` fail until their two bundles are built again.

## 2026-11-28 — R243: a guest fights as its host does on its host's land, and is set down in the hour its cell is taken (ADR-1168)

- The case (R239's remainder; ADR-1167, the user's "Yes try it"): a hold is between two nations wherever they stand,
  so German and Romanian formations on Finland's front neither fought the Soviet Union nor left the cells it took in
  the summer of 1944; R239's look set each a cell back each morning (29 set-downs of Germany's on the Soviet Union's
  ground, seven mornings running on seed 5).
- Read first, as ADR-1167 asked. (1) A cell still falls under a guest that defends it, and the guest's men count for
  its host there already: territory sums the defence by the holder's side and the attack by `together`, hold or
  none (`territory.ts`). (2) A host's own formation on a cell that is taken stays in it and fights on; the track does
  not touch it (a constructed world: Germany against Poland and Czechoslovakia, Czechoslovakia held, a stack of ten
  German divisions two cells off to take the cell by pressure). (3) The reach, by a probe of every pair in contact
  at each day's first hour (`.cache/r243/reach.ts`, the hold asked of the nations and of the stand-ins): on R239's
  course the two answers differ on 378 formation-days to 1991, 72 where a guest would fight (Germany's and Romania's
  on Finland's in 1944, the United States' on British-held ground in September 1944) and 306 where it would not
  (South Africa's and others' on Kenya's and the Sudan's held fronts in 1940 and 1941, Germany's on Finland's in the
  autumn of 1941). The probe's hashes are R239's on six marked days: it asks and changes nothing.
- Part one (`World.standsFor`, asked by `findBattles`): on the land of an ally in its war with the foe a formation is
  held as that ally is. Screened alone before anything else was built: the history match and the own seed's checker
  green, the course R239's to 1 January 1940, and the hop still there (26 set-downs of Germany's on the Soviet
  Union's ground from 23 June 1944).
- The lost cell, three attempts.
  1. *It stays and fights*: on an enemy's ground, its own nation held off, a formation is of the front whose land
     the look would set it down on (within 40 cells), and the look leaves it. Twin tests, a guest against a host's
     own formation, the hour swept: the same. The whole proof ran on it: Paris from 13 June 1940, 861 French cells,
     10,040 Soviet cells, the Soviet army 4,097k; the census's both engaged 9 on the own seed (on its bar), D-Day 88,
     72 and 162 of 200; the look's set-downs of Germany's on the Soviet Union's ground 11, all onto Germany's own
     land. A bar added to `left` for this attempt at the advisor's word ("not a week on that ground in no fight")
     told a German formation on seeds 3 and 5: the fight gone on, it stood behind the foe's line, Finland's up to 22
     cells behind (seed 3: 215 formation-days there in a fight, 208 in none).
  2. *The same with its host's land beside it* (one cell). Screened on four seeds to day 2,500 before any long run
     (the checker bundled, two minutes a seed): the same bar told a German formation on the own seed (day 2,445) and
     on seeds 2 and 3. The bar was not redrawn. R239's log had said it (`second.ger.log`, formation 896 "waits"): the
     planner gives a formation on a lost cell a march, a way from closed ground walks over it, and the next step is
     a Soviet cell.
  3. *Set down in the hour the cell falls*, by R239's own set-down, called by the territory system with the hour's
     flips (`Track.groundTaken`). Screened on six seeds to day 2,500: no line.
- Before the push, the review (the advisor's question, measured): the set-down, R239's look and the checker's `left`
  all asked a stage's days by the two nations (`holdsPlan`), so while a stage of the pair was in its days anywhere
  each passed over every formation of the two. The whole proof of attempt 3 was green on it, six seeds without a
  warning, and German guests stood on cells Finland lost in the days of the Soviet stage of 31 August and of
  Petsamo's transfer, not fighting: 37 formation-days on the own seed and 81 on seed 5, seven mornings running at
  the most (`.cache/r243/window.ts`, to 1991). Now asked by the formation's own cell (`World.holdsAt`), in the
  set-down at a flip, in the day's look (ADR-1166's decision 3, amended) and in `left`: none on the own seed, 2 and
  3 formation-days on seeds 3 and 5, each a single morning. The commit of attempt 3 was not pushed; this entry is of
  the code as pushed, proved again in full.
- Tests: `trackGuest1938h.test.ts`, 36 on two seeds, 34 red before. The fight (19, eighteen red before): both ways;
  the foe on its own land or on the host's; the guest alone or beside a host's formation; a stage's days on a frozen
  front; a puppet host named by the hold alone; on its own land either way (green before). The lost cell (17,
  sixteen red without the set-down of a flip): the cell taken at three hours of the day, alone or beside a host's
  formation (it fought for the cell; in that hour it stands on its host's land a cell back; the host's formation
  stays; the foe come on, it fights again); the line driven back twelve cells in eight days under an idle guest
  (never on the foe's ground at an hour's end); three guests on a cell; no land of its side in reach (taken off in
  that hour, its men in the pool); a stage's days open elsewhere (red by the two nations); left alone in that hour
  (green before). `trackAsked1938h` asks the new question after every tick beside the old ones (I4).
- The checker (ADR-804): `left` is its first wording again, found two mornings running on a held foe's ground in
  whatever cells (R239 had narrowed it to one cell and a week because of these guests), a stage's days by the cell;
  a rule `guest`, a formation that stands for another nation found two mornings running out of a fight that nation
  fights there, or in one it is held off from. With R239's combat swapped in, `guest` tells both kinds within 2,500
  days of the own seed. On the six seeds to 1991: no line on the own seed, no warning on seeds 1 to 5.
- The hop, by the track's set-downs to 1991 on the own seed, told apart by cause: of Germany's on the Soviet Union's
  ground the day's look 29 → 1 (23 August 1944, onto Germany's own land), Romania's 5 → none, Finland's 2 → none; in
  the hour a cell fell 113, five German formations on Finland's front on 39 days from 21 June to 18 September 1944,
  each onto Finland's land; no other pair has one.
- The replay's ten-year tests (ten files) green; against R239's run: Paris from 14 June 1940 and 766 French cells on
  22 June as before; 10,249 Soviet cells the Axis's after 1 December 1941 (9,401; the bar 6,000); the Soviet army of
  1 November 1942 4,006k (4,365k). Four of the 44 map lines move, all of control: 1 June 1941 right 96.3 → 96.4 %; 1
  December 1941 right 95.5 → 96.4 %, astray 0.35 → 0.48 %; 1 November 1942 right 96.3 → 96.9 %; 5 June 1944 astray
  0.33 → 0.32 %. The China front as before; the free worlds' days to a first war the same but one (11 for 15). The
  replay's hash is R239's on 1 January 1940 and another on 1 January 1941.
- The fronts' census (`tools/diag/trackFronts.ts <seed> 1942-01-01 1945-06-01`), own seed, 37701, 38701: large land
  fronts with both sides near 18 of 23, 20 of 23, 19 of 24 (R239: 20 of 25, 21 of 24, 18 of 24; the bar two thirds);
  both engaged at the stage's hour 12, 12, 12 (11, 11, 11; R66d's bar 9 on the own seed); Uranus engaged at its hour,
  Soviet and Axis formations 15 and 6, 76 and 12, 17 and 6; D-Day both engaged in 174, 133 and 126 of 200 samples
  (101, 99, 91; the bar a third); the Sixth Army near Stalingrad's stage 14 formations and 161k on the own seed.
- The tick (pairs at once on cores of their own, masks swapped): the replay 1938-45 1.90 → 1.79 ms (1.97 and 1.84
  against 1.75 and 1.83): the course's. The set-down of a flip by itself, on one course (the replay to 1944, the
  same hash with and without it): the territory system 0.298 ms a tick either way by `--profile` (0.2980 without it,
  0.2985 with), inside what untouched systems differ by. A pre-filter by nation was written for it, read the same
  (0.2967 and 0.3003) and was taken out again: nothing to gain; the code pushed is the code proved. A free game the same hash (32ec3f7f after three years) and the same tick by
  core (1.95 and 1.73 against 1.94 and 1.74 ms).
- By hand, on the code as pushed: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h` and
  `trackView1938h`, 15 of 15; their prints of 1939 and 1940 are R239's (the same course).
- What the rule costs, said plainly. A guest set down at a flip does not do what its host's formation does there
  (attempt 1 did, and stranded it): it is moved a cell back with the line. The frozen way: South Africa's, Southern
  Rhodesia's, the Belgian Congo's, Palestine's and Transjordan's formations on Kenya's and the Sudan's held fronts
  no longer fight Italy (1,739 formation-days in contact on its own course, 1940 to 1942). And the marches that wait
  on an ally's frozen line, which `stand` does not see because it asks by the two nations, are 75 and 6,711
  formation-days on this course for 72 and 2,524 on R239's: "no `stand` line" is true by the pair only. Filed as
  R244.
- Filed: R244 (those marches) and R245 (a stage's days open to one war's side: the Americans outside France's stage
  of 15 September 1944, 33 formation-days on R239's course).
- The gate, three times on code (attempts 1 and 3, and the code as pushed): `tests/helpers/` changed, so the unit
  stage ran whole (516 files; 2,718 tests on the last). One red in each run, `snapshot-perf` past its 90 s in the
  crowd (141 s), green alone (a steady snapshot 0.73 ms at the median, 1.22 at the 95th; its budget 2), as in
  R239's. The pin of seed 99 unchanged. No spec changed: the five above by hand.
- Scratch, ignored by git, for a later sitting: `.cache/r243/`. `reach.ts` (where the two answers differ, on HEAD's
  code) and `reach2.ts` (on the rule's own course, with the marches of R244); `window.ts` (the formations a stage's
  days elsewhere leave on a held foe's ground); `check.ts` with `run.mjs` (the checker on a seed for some days:
  `SEED=3 DAYS=2500 node .cache/r243/run.mjs check.cell.mjs`, after `node .cache/r243/bundle4.mjs check cell`; run
  by an import, because the bundle holds `tools/diag/historyMatch.ts`, whose own command line starts when the
  bundle is node's entry); `marks.ts` and `left.ts` (the set-downs by pair, and one by one, by cause);
  `r243_all.sh` (the ten files), `r243_time.sh` (the tick pairs). Logs: `*.fin.*` are the code as pushed, `*.d.*`
  attempt 3 before the review, `r243_all.log.txt` and `*.rule.*` attempt 1, `check.r1.*` attempt 2, `*.base.*`
  part one alone, `*.head.*` R239's code.

## 2026-11-28 — R240: an order given while the historical track runs ends it before it is judged (ADR-1169)
- The cause, read on HEAD by the item's own tests: a German march onto Poland's held land, sent while the track runs,
  is told `MoveRejected` `NoRoute` ("no way that keeps off the ground of nations outside its wars"), then
  `CommandApplied`, then `TrackEnded` by intervention, the division standing; the same order sent again is given. The
  order was judged before the end, by the holds its own command ended (`passageOf` asks `holdsPlan`, ADR-1163).
- The AT's first way: the order is carried out by the world its command sets free. Not the second (a refusal that
  names the hold and leaves the replay running): every command is an intervention (ADR-945), an order refused across
  a third nation would still end the replay, and the timeline's `redeploy` counts its orders by the command's answer.
- The rule (`tick.ts` alone): `applyCommand` takes `intervene`, which `applyPendingCommands` gives while the track
  runs; the order's case calls it once its own refusals are past (another nation's formation named, one on the
  retreat), so the track ends and the order is judged after: no hold, the occupations given back (`returnHeld`), a
  war whose hold outlives the timeline at peace. A march, a sailing, a wing's mission and rebase, a paradrop alike;
  any other command ends the track once carried out, as before; the timeline's own orders give no `intervene`.
- Siblings checked for what the track decides in their judgment: of the orders only the march's way reads a hold
  (`passageOf`). A fleet's (`orderSail`, its passages by the banks' holders), a wing's (`orderMission`,
  `orderRebase`: its side's airbases by holder), a paradrop's (`paradropPlan`: the cell's holder), a landing's
  (`tryLanding`, `neutralLanding`) and the hour's landing orders (`landingOrders`, `bestWayHours`: no passage) read
  the ground and the wars, which the end changes (land given back, a white peace): judged after it now, each tested
  on ground given back (the rebase to Warsaw's airbase `NoBase`, the paradrop on Poznań `NoRoute`). The other kinds
  `applyCommand` counts as carried out whatever the answer: the order to build (`queueFormation`) reads nothing of
  the track; `offerPeace` and `proposeAlliance` neither (`peaceVerdict` by the war's score and weariness), and both
  are the played nation's, after the end. No order's judgment draws chance (none in `movement`, `sail`, `air`,
  `airLift`, `amphibious`, `landings`, `production`), so the streams the end draws anew from the second seed change
  none.
- Where it is met: in the page every order is the played nation's (`Player.click`), and taking a nation (`setPlayer`)
  ends the track first. The case is a command sent while the track runs through the sim's API, `window.__warsim`:
  the critic's probes and the tests.
- Tests: `trackOrder1938h.test.ts`, 15, 13 red before (the two green before and after: a `redeploy` across the held
  front refused with the track running on, and a stage's days). On two fronts, Germany on Poland (seed 1938) and
  Japan on China (seed 5: two seeds of one front are the same marches in their first five days, nothing left to
  chance under a hold): a march onto the held foe's land 1, 3 and 8 cells past the front, 6 hours, 1, 2, 3 and 5 days
  in, of a formation standing and of one in the middle of a step, its nation named and not, by a tick and by
  `applyNow`, 120 combinations a front: 84 and 108 with a formation to order (Germany's: 30 standing, 48 in a step,
  6 a player's march that met the enemy in its hour, given and told `Contact`, ADR-759; Japan's: 60 and 48). Several
  marches in one hour (three, and every one found). Each kind refused for its own reason after `TrackEnded`: across
  a nation outside the war (`NoRoute`, the right reason there, the formation standing), a fleet sent inland, a strike
  and a rebase half a world away, a paradrop from no airbase. The guards refused and ending nothing (another
  nation's formation named for a march, a paradrop, a mission, a rebase; no number; off the map; on the retreat),
  the first order taken then ending it. On Germany and Poland: a march to its own land beyond Poland's, with a way
  round and with none (given over Poland's land); a hold that outlives the timeline (the white peace before the
  order, which it refuses); ground the track gave Germany at peace (a march, a rebase, a paradrop refused at once, no
  barred step the hours after). `trackIntervention1938h.test.ts`: a march and a wing's mission added to its 13
  kinds, green before too.
- The checker (ADR-804): the track's own (`historyTrack1938h`) sends no command, so it cannot see this rule. The
  war-and-peace checker's lines of the world (`worldBreaks`: `held`, `realm`) are asked after the order in three of
  the tests (several marches in one hour, on both fronts; the white peace; ground given back): none. On ground given
  back, the track's own occupation is read before the order (`held: GER on POL`) and none after.
- On the replay itself, by a probe not kept (1 July 1940 06:00, China's front held and France's occupied zone held by
  Germany at peace with Vichy, the checker's `held` lines 5): a Japanese march three cells onto China's land ends the
  track and is given, over 4 Chinese cells, with no refusal three hours on; a German march from a cell of the zone to
  another ends it, the zone is Vichy's again (`held` lines 0), and the march is given by ADR-149 (who stands on closed
  ground walks on it, as after any peace: Vichy's ground is foreign to Germany, `foreignTo`).
- Green before and after (ADR-803): `trackIntervention1938h` (ADR-945), `trackEndHeld1938h` (ADR-1060),
  `trackEndHolds1938h` (ADR-1063, ADR-1067), `heldFrontMarch1938h` (ADR-1163), `leaveTrack1938h`, `trackRunner1938h`
  (ADR-924), `trackAsked1938h` (I4 with a track), `paradrop1938`, `serverAirOrderNews`: 36 tests in 9 files.
- The replay's course: a run with no command never enters the change, and the timeline's events give no
  `intervene`. Its own seed on both codes, 1 January 1939, 1940 and 1941: 5a620a81, 151ef136, 1469d966 (past 1940's
  `redeploy` events). Its ten-year tests stand on that course and were not run again. The pin of seed 99 by the gate.
- The tick: nothing in its path changes; the replay's three years 1.38 and 1.37 ms a tick by the two codes, one run
  each on cores of their own (not a pair).
- No browser spec: nothing drawn or told changes, and none sends an order into a running track. Of the 629 files of
  `tests/e2e`, `tests/sweep`, `tools` and `critic/scripts` that send a march, a paradrop or a wing's order, none
  names the historical world (`1938h`, the replay), read file by file: the stages the gate left out (the browser
  specs, every sweep test but the pin) cannot meet the change.
- The gate, twice on the code (the second after SPEC.md's lines were wrapped again): the unit tests related to the
  change, 441 files and 2,068 tests. One red in each run, `snapshot-perf` past its 90 s in the crowd (137 s and
  141 s), green alone (a steady snapshot 0.70 and 0.73 ms at the median; its budget 2), as in R239's and R243's
  gates. The pin of seed 99 unchanged; the build green.

## 2026-11-28 — The user on R243, and R244 split (ADR-1170)

- The user asked how R243 went and whether to extend it. Answered from ADR-1168 (every bar of its AT met, deployed:
  the Pages deploy and the nightly health of its commit green) and from a probe read after it
  (`.cache/r243/arrows244.ts`, run on R243's code and on R239's, each run's hash on 1 January 1941 that of its code's
  course): every march R244 counts is flagged by the worker as an advance onto a cell no holder beside it may take,
  on the own seed to 9 February 1942 3,568 formation-days on R243's code and 1,979 on R239's, counted in a fight or
  not (R239's 147 in a fight: the fights its guests no longer have, R244's "since its guests there no longer fight",
  are not most of why its days rose; R244b says so now). The rule is R235's; R243's course changed how often it is
  met.
- Ruled ("Yes, do the arrows first"): R244 in two parts, R244a the arrows, taken before R242; R244b the marches, as
  filed, with two reads named (who orders them; whether a way can be shut at one border and open at another). Asked in
  the same message, "Should we do the full cure?": answered at the end of R244a's sitting (ADR-1170).

## 2026-11-28 — R244a: an advance presses on a cell the territory system may take, asked of the holders beside it (ADR-1171)

- The case (ADR-1170): the worker asked whether a march may take the cell it presses on of the march's own nation
  (`holdsLand(nation, holder, cell)`), the territory system takes a cell for the holder of a cell beside it
  (`holdsLand(an, d, c)`), the men of those fighting beside it counted for it (PLAN 1.42b). A guest on an ally's held
  front, its own nation free, was drawn advancing onto cells none of which could be taken: the Sudan's and Kenya's
  fronts with Italy, held to May 1943.
- The rule (`advancing.ts`, `mayTake`; the worker alone): asked of each holder of a cell beside it (`frontNeighbours`)
  at war with its holder that the march's men count for (its own nation, or one beside it: `Wars.together`), not held
  off there (`World.holdsLand`, by cell); with no cell of its side beside it (a landing), of its own nation as before.
- Tests: `advancing1938h.test.ts`, six more, four red before (soft asserts on the code before: the Polish guest at
  Czechoslovakia's held line flagged, the Czechoslovak guest at Poland's fought front not, and two holds' hours on the
  Polish guest flagged still); the hosts' own marches and the no-hold case green before. Its three tests of R235 and
  R241 green before and after.
- The checker: a rule `arrows` (no formation flagged as an advance onto a cell that no holder beside it on its side
  may take, the timeline holding it), asked apart from the worker's function. Screened bundled on the own seed to day
  1,200 (`.cache/r244a/check.ts`, `bundle.mjs`: R237's bundler with any file of `src/` swapped): on R243's
  `advancing.ts` 5 lines (Palestine's from day 958, Transjordan's 961, Southern Rhodesia's 980, the Belgian Congo's
  1,017, South Africa's 1,020), on R244a's none.
- A free game (`.cache/r244a/free.ts`, seed 99): the advances by both rules the same formations and the same cells,
  94, 26 and 72 on days 120, 240 and 365. The worker's km a cell and the projection's the same (19.5679).
- The replay in the page, `arrowsHeld1938h.spec.ts` with a case of 1 January 1941: 6 marches of the guests at the
  Sudan's border with Libya and Kenya's with Somaliland (South Africa's 3, Southern Rhodesia's, Palestine's,
  Transjordan's), none drawn advancing; on R243's code 6 of 6, and 4 bold arrows of theirs in each of the four views
  (1,000 and 400 m/px at both lines). Pictures before and after, `docs/evidence/R244a/` (at 400 m/px the arrow runs
  from Palestine's and Transjordan's divisions over the held line into Libya; at 1,000 it lies under the counters).
- The replay's own seed to 1991, both rules asked at each day's first hour (`.cache/r244a/diff.ts`): formation-days on
  an advance 26,468 → 19,242. No longer 7,302: East Africa 7,058 (South Africa's on the Sudan's land 2,540, to
  November 1942, and on Kenya's 617; the Raj's 1,291; the Belgian Congo's 1,010; Palestine's 678; Transjordan's 676;
  Southern Rhodesia's 246), Ceylon's on the Raj's land before Japan's 124 (May to July 1942), Germany's on Finland's
  before the Soviet Union's 120 (October and November 1941, Finland's front held). Now 76: Germany's on Finland's
  front from 21 June to 19 September 1944 55 (R243's guests, fighting there), the British on Poland's land in
  September 1939 11, Finland's on Germany's land in 1941 5, the Sudan's on British land in June 1941 3, two single
  days. The course is R243's: the hashes on six marked days (1939 to 1991) the same as `.cache/r243/reach2.fin.log`'s.
- The checker's six seeds to 1991 (`tests/sweep/historyTrack1938h*.test.ts`, 1,226 s): green, no line on the own
  seed, no warning on seeds 1 to 5.
- The worker's question over every formation, both rules in turn in one run (`.cache/r244a/time.ts`, the median of
  21 rounds of 20 calls): 14 May 1940 (135 advances by both) 0.103 → 0.116 ms; 1 January 1941 (9 → 0) 0.030 →
  0.026; 10 June 1944 (1 and 1) 0.156 → 0.185. The worker asks it once a snapshot, of the formations shown.
- By hand: `arrowsHeld1938h` (its new case of 1941 too), `arrowReach1938h`, `orderLines1938`: 3 files, 4 tests, green.
- The frame budgets, `npm run bench -- G`: PASS, T0 174.4 fps (budget 60), T2 82.5 (budget 30); the code before
  R244a in the same sitting 172.7 and 81.3. Both near half of R241's 402 and 151 on its day: the machine's that day,
  the two codes alike. `draw cpu p50` reads 9.60 and 9.80 against its 6 on both codes, a note of the bench beside its
  verdict.
- The gate: `tests/helpers/` changed, so the unit stage ran whole (517 files, 2,739 tests). 13 reds in 12 files in the
  crowd, all of time (timeouts of 90 and 240 s in the world checkers, `efficiency`, `peaceWhy` and `trackHeld`; the
  1938 world built in 5.2 s for its 2, a snapshot 7.3 ms for its 2, territory 34.7 for its 25), each green alone; R243's
  gates had one (`snapshot-perf`). The machine read slow that morning, as the bench did. The pin of seed 99 unchanged;
  the build green; `arrowsHeld1938h` green in its stage.
- Found after the push, by R244a's own probe on its code (`.cache/r244a/leak.ts`, R244's marches to October 1944): a
  march that comes to the foe's cell corner-wise from its host's held land is asked of its own nation (decision 3), so
  Finland's divisions on German-held ground before the Soviet Union's are drawn advancing still, 34 formation-days from
  1 August to 12 September 1944; no other of R244's marches is. The checker's `arrows` asks the same way and does not
  see them. Filed: R244c, before R242. And R244b notes that its fix ends the marches `arrowsHeld1938h`'s case of 1941
  counts, so that case is carried to R244b's rule, not dropped.

## 2026-11-28 — The user parks the full cure with R244b (ADR-1170)

- Asked at the end of R244a's sitting, with the builder's advice "not now" (ADR-1170): the full cure of the holds
  (ADR-1167) parked with R244b until after this batch's release, or the cure the next batch. Ruled: "Yes, park it".
- R244b, as filed and without its box, and a line for the cure moved to a section of ROADMAP.md of their own under
  the batches, "Parked until after Batch 61's release": not a batch, so no open item; "continue" takes neither and the
  critic does not wait on them. Batch 61's open items are now R244c, R242 and R245, then the critic run and the
  release, at whose stop the parked section is put to the user with what is next.
- R244a's Pages deploy green (13 min).

## 2026-11-28 — R244c: a march that comes to the foe's cell corner-wise is asked of the holder of the cell it comes from (ADR-1172)

- The case (found after R244a's push by its own probe, `.cache/r244a/leak.ts`): R244a asked a march whose cell no cell
  of its side touches of its own nation (ADR-1171's decision 3, "a landing from the sea, a route that comes to it
  corner-wise"). A route steps 8-way, so it comes to the foe's cell from a cell of its side that touches it at a corner
  alone: a Finnish division on German-held ground east of Leningrad, Germany's front with the Soviet Union held and
  Finland's free, was drawn advancing onto a Soviet cell across that held front from 1 August to 12 September 1944.
- The rule (the worker alone): `pressesAt` gives its `takes` the route's cell before the one pressed on (`advances.ts`;
  for the cell a march stands on, over the front, none: -1); `mayTake` (`advancing.ts`) asks the holder of that cell
  where it is of the march's side against the cell's holder (its own nation, or one beside it: `Wars.together`), else
  its own nation as before. The checker's `arrows` asks the same way, apart from the worker (the cell come from found in
  the route from the march's step on).
- Tests: `advancing1938h.test.ts`, ten more on two seeds (its helpers shared by R244a's and R244c's cases now, R244a's
  march the same). Red before, six, both ways (soft asserts on HEAD: the Polish guest at a corner of Czechoslovakia's
  held land flagged, the Czechoslovak guest at a corner of Poland's fought land not; at 1 and 3 cells in, and at each of
  the three corners the box has, none to the south-east). In the same tests, as the territory system has it, green
  before too: the cell at Poland's corner taken for Poland within six holds' hours (a cell between first), the one at
  Czechoslovakia's Germany's still, the Polish guest waiting before it; the hosts' own corner-wise marches as before.
  Green before and after, four: with no hold both guests corner-wise advances; a march from deep in Germany's land,
  come from Germany's cell, asked of its own nation (Poland's an advance, Czechoslovakia's not). `moveArrows.test.ts`,
  one more: what `takes` is asked with (the cell come from, corner-wise and in a line, from the march's step on; for
  the cell a march stands on, none).
- The checker screened bundled on the own seed to day 2,480 (`.cache/r244c/check.ts`, `bundle.mjs` with HEAD's
  `advancing.ts` and `advances.ts` swapped in): on R244a's worker 1 line (Finland's, at the first hour of 1 August 1944,
  the checker's label day 2,403), on R244c's none; 143 s each.
- The replay's own seed to 1991, both rules asked at each day's first hour (`.cache/r244c/diff.ts`, R244a's worker as
  `advancingOld.ts`): formation-days on an advance 19,242 → 19,222. No longer 40: Finland's division on German ground
  before the Soviet Union's, from a German cell (1 August to 12 September 1944); its cells taken from their holder
  within 7 days 0, within 30 days 0. Now 20: German formations on Finnish ground before the Soviet Union's, from Finnish
  cells, 16 (27 August to 18 September 1944, Finland's front free and Germany's held). The diff read all their cells
  "taken within 30 days", 5 within 7: by `.cache/r244c/armistice.ts` (after the push, the advisor's question), all 12
  stayed the Soviet Union's until the first hour of 19 September, when Finland's armistice gave them back to it, their
  owner; none was taken by the fighting. The "now" direction's proof is the unit test's corner cell, taken for Poland.
  British ones on Polish ground before Germany's, from Polish cells, 4 (27 and 28 September 1939: Poland's front with
  Germany free, the United Kingdom's held, as R244a's 11 British days at that front in the 4-way; not taken, Poland gone
  on the 29th: `.cache/r244c/poland.ts`). The course R244a's: the hashes on the six marked days the same as
  `.cache/r244a/diff.fin.log`'s.
- What the clause meets, by R244c's rule on that run: of the advances whose cell no cell of their side touches, 251
  formation-days come from a cell of a nation of the march's side (asked of it now), 1,612 from its own, 3,455 from the
  foe's land and 495 from another foe's (a march over the front there too), none from a cell nobody holds: a land route
  has no water step and a landing makes the cell it comes ashore on its nation's (PLAN 4.5b), so "a landing" asked of
  its own nation is in practice a march on the foe's land.
- A free game (`.cache/r244c/free.ts`, seed 99, both rules): the same advances, formation for formation and cell for
  cell, 94, 26 and 72 on days 120, 240 and 365.
- R244's marches to 6 October 1944 (`.cache/r244c/leak.ts`): 6,777 formation-days, none drawn advancing (34 on R244a's
  code); the hash a866bfaf, R244a's run's.
- In the page (`.cache/r244c/look.spec.ts`, the replay from its 1944 start, rebuilt by `npm run saves` on this code:
  its hash fcedfa58, R244a's course's), 8 August 1944 at Finland's front: 3 Finnish marches near the division, all drawn
  advancing before; after, the division not (two others on Soviet-held ground in the north still are, asked of
  Finland's own nation as before). Finland's bold arrows 3 → 2 at 1,000 m/px, 1 → 0 at 400 and at 150; with Finland
  looked at, its march bold before and faint after, to its own side (`ownSideLength`). Pictures before and after,
  `docs/evidence/R244c/`.
- The checker's six seeds to the track's end (`tests/sweep/historyTrack1938h*.test.ts`, `.cache/r244c/track.sh`, 658 s;
  R244a's 1,226 on a slow morning): green, no line on the own seed, no warning on seeds 1 to 5, each track run to its end.
- The worker's question over every formation, both rules in one run (`.cache/r244c/time.ts`, bundled, alone; the median
  of 21 rounds of 20 calls): 14 May 1940 (135 advances by both) 0.050 → 0.053 ms; 1 January 1941 (none) 0.017 →
  0.020; 10 June 1944 (1) 0.096 → 0.092; 8 August 1944 (3 → 2) 0.085 → 0.085. The worker asks it once a snapshot, of
  the formations shown.
- The frame budgets, `npm run bench -- G`: PASS, T0 398.5 fps (budget 60), T2 154.8 (budget 30), draw cpu p50 1.60 and
  5.40 (6); R241's day 402 and 151, R244a's slow one 174.4 and 82.5.
- The gate: `tests/helpers/` changed, so the unit stage ran whole (517 files, 2,750 tests). One red in the crowd,
  `snapshot-perf` (timed out at 90 s: its first full sync took 139 s in the crowd), green alone (43 s; the steady median
  0.602 ms, p95 0.946, against its 2), as in R243's and R244a's gates. The pin of seed 99 unchanged; the build green.
- By hand: `arrowsHeld1938h` (its figures as R244a's: 6 marches of the guests at the Sudan's and Kenya's lines on 1
  January 1941, none advancing; 135 advances on 14 May 1940), `arrowReach1938h`, `orderLines1938`: 3 files, 4 tests,
  green.

## 2026-11-28 — R242: an advance cut away by an arrow of its nation it would cross is drawn as one with it (ADR-1173)

- The case: an arrow of fewer men stops before one of its nation it would cross (ADR-1074), and one left shorter than
  `ARROW_SHORTEST_PX` was drawn nowhere: an advance in view with no arrow, its men in no arrow's width.
- Read first on HEAD (`.cache/r242/count.spec.ts`, `probe.ts`): the advancing formations whose block stands 60 px or
  more inside the view, against the marches of the frame's bold arrows; and the draw's layout run again in Node on what
  the view draws from (each layer's marches, the camera), which gave the page's arrows in every view, to name each one's
  cause. Germany on Poland (seed 1938) at hour 48: none of 0 at 300 m/px, 1 of 6 at 600, 1 of 11 at 1,000 and 1,500, 1
  of 22 at 4,000; at hour 96 none of 5, 12, 21 and 21 at 300 to 1,500, 5 of 37 at 4,000. The West on the replay's 14 May
  1940: none at 60 and 150 m/px, 11 of 82 at 400, 4, 2 and 4 of 131 at 1,000, 1,500 and 2,500. Every one cut away, each
  by one arrow: no other cause. Eight of the 11 at 400 m/px were one arrow of 54,331 men, 94.6 px long and cut at its
  root to 8.6 px. The item was read on R241's code (1 of 31 at 400 m/px, 1, 6 and 2 of 60), with 64 advances that day;
  HEAD has 135 (which commit since moved the replay's course was not read).
- The rule (`moveArrows.ts`): `crossingCut` is `cutAtCrossing` that also says which of the others it stops before (the
  one whose crossing cuts it shortest, by its place among those given; `cutAtCrossing` is its way). In `drawMoveArrows`,
  an advance whose outline is too short after the cut joins that arrow: its men are added and the arrow's outline is
  made again at the width of the men together, along its way as it was laid; its ids are the arrow's. A march behind the
  lines so cut is drawn nowhere, as before. Asked by the whole width, as the cut is.
- Run offline first on HEAD's reads (`.cache/r242/offline.ts`, the module's own `drawMoveArrows` on each view, and a
  replica of the loop that matched it): none in no bold arrow in any view; each arrow's men and width its marches'; 16
  joins in the views, each joined formation within 10 px of the side of the arrow it joins, or on it; the arrows 0.2 to
  2.1 px wider; the joins turned 0° to 135° from the arrow joined, 13 of them 40° to 90°; the most of the 4 px gap taken
  from an arrow cut against one that grew after it, 0.21 px.
- Tests: `moveArrows.test.ts`, six more (ADR-1173's list; 28 → 34); on HEAD's drawing with `crossingCut` added, four red
  (the join, with a nation looked at, the cut after a join, the scatter) and two green (which arrow cuts, with
  `cutAtCrossing` as before; a march behind the lines never joined). `tests/e2e/arrowsInView.ts` (new): the advancing
  formations well inside the view in no bold arrow, and the bold arrows whose men or width are not their formations';
  asked in `orderLines1938.spec.ts`'s war at every hour and zoom (1,000 and 300 m/px added; the names under the arrows
  looked at at the three zooms they were) with nothing and with Poland looked at, and in `arrowReach1938h.spec.ts`'s
  sweeps (1,500 m/px added to the far zooms). On HEAD's drawing: the war red at hour 24, 1,500 m/px (1 of 7); the reach
  red in twelve places (the West 11 of 82 at 400 m/px, 4, 2, 4 and 18 at 1,000 to 5,000, the same with Germany looked
  at; seed 99 1 of 52 at 2,500 and 4 of 64 at 5,000, the same with Italy looked at). On this code all green: 0
  everywhere. `arrowsHeld1938h` by hand, green (its figures as R244c's).
- In the page on this code (`count.spec.ts` again, and the specs): none of the advancing formations in view in no bold
  arrow on any scene at any zoom. Pictures before and after (`docs/evidence/R242/`, the West on 14 May 1940 at 400 m/px:
  the whole view, the changed part enlarged three times, before left and after right, and the pixels that changed): a
  German arrow, a French one and a British one wider, nothing else moved. A view with no join, Poland at 600 m/px at
  hour 96, is the same pixel for pixel; in the West at 1,000 m/px and Poland at 4,000 at hour 96 the arrows lie under
  the markers and counters, and 57 and 165 px changed.
- The frame budgets, `npm run bench -- G`: PASS, T0 402.3 fps (budget 60), T2 151.2 (budget 30), draw cpu p50 1.60 and
  5.50 ms (6); R241's 402 and 151, R244c's 398.5 and 154.8.
- The gate: `tests/e2e/arrowsInView.ts` is new, so the browser stage ran whole: 553 tests green, none run again; the
  unit stage the two files the change reaches (46 tests, `specRefs.test.ts` among them); typecheck, lint and build
  green. The full run rewrote tracked evidence shots and the critic's scenario file: put back (`git checkout`).
- After the gate (the advisor's question: the figures of the joins were of 16 views, not the heaviest), the two sweeps'
  views not read before, on this code and offline on its reads (`LABEL=wide`: the West at 5,000 m/px, seed 99's day 120
  at 400 to 5,000): none in no bold arrow; 9 joins more, among them 13 German formations on the body of a German arrow
  at 5,000 m/px heading back 154° from it (that arrow at the most width already, 22 px: unchanged). Over the 22 views:
  25 joins, each joined formation within 10 px of the side of the arrow it joins or on it, the arrows up to 2.1 px
  wider, 19 turns of 40° to 90° (two 0°, four 135° or more); the most of a gap taken still 0.21 px.

## 2026-11-28 — R245: in a stage's days a nation at war with the stage's foe in a war of its own fights it there (ADR-1174)

- The case (found by R243's probe): a stage's days lift the holds in its area for its taker's side and their foes, the
  side being the nations on the taker's side of one war's record. The United States' war with Germany is a record of its
  own, so in the days of France's stage of September 1944 American formations beside British ones did not fight.
- Counted first, on HEAD, at each day's first hour, six seeds (1938, 1 to 5) to 1991 (`.cache/r245/count.ts`): in the
  days of an open stage no formation is held off so, on any seed; the 110, 165, 186, 537, 271 and 127 formation-days it
  finds are of the taker's own side, in the days of stages ADR-977 keeps shut. R243 had closed the replay's case: the 12
  American divisions in France stand on British-held ground to 15 September and stand for the United Kingdom. The count
  is not blind (`control.ts`, the own seed from its 1944 start): asked by the two nations, as before R243, 27
  formation-days, 17 of 8 formations on British ground (9 to 15 September, every one in the fight as they stand) and 10
  in the window's first hour.
- The rule (`track.ts`): `fightOpen` lifts the hold between a nation at war with the taker and one that fights it beside
  the taker (`besideTaker`: the taker, its side, or a nation at war with that foe and not with the taker). The fight
  alone: `takeOpen`, `pairOpen`, `outnumbered` and what an `occupy` counts as its taker's are as before. The ground a
  formation stands on is asked apart, `World.holdsGround` (`Track.groundOpen`, the taker's side as before): the set-down
  of those left on a held foe's ground and the checker's `left`.
- Why apart: first built with one question (`holdsAt`) for both, the marked hashes of seeds 3 and 5 left HEAD's between 1
  January 1944 and 1953. A counter in the new clause named it: 5 questions, Bulgaria beside France against Germany, 10 to
  14 September 1944, one a day (the day's look, no fight). Traced (`bul.ts`): a Bulgarian division alone on its way west
  (seed 3 in Germany, at 6.9° E, 48.8° N; seed 5 in occupied France, at 3.7° E), Bulgaria at war with Germany from the
  9th, in the area of France's stage. HEAD takes it off at 00:00 on the 10th (12,292 and 12,268 men to the pool); with
  one question it stood there without supply to the 15th (11,102 men), then was taken off (seed 3) or marched on
  through France (seed 5, 10,223 men and falling on the 19th). With two, the course is HEAD's again.
- Tests: `trackBeside1938h.test.ts` (new, 18 tests on two seeds; 15 red on HEAD's `track.ts` and `world.ts`; the three
  guards green before and after; the ground's test red with one question). On HEAD the taker's own formation in the same
  cell fights its six hours of six and the one beside it none. `trackFight1938h`, `trackGuest1938h`, `trackLeft1938h`
  green before and after.
- By hand in the replay (`placed.ts`, from the 1944 start, 9 September 1944, the area of France's stage): an American
  division beside a German one on France's cell, on a cell of its own and on Germany's 0 hours of 6 in a fight before
  and 6 after (157 and 70 men lost); on a British cell 6 both.
- The checker (ADR-804): `stage` in `historyTrack.ts`, its stages, areas and shut days worked out apart from the track's
  (`stagesOpen`); the contacts shared with `guest` (`inContact`, taken out of it). On R239's combat with the old rule
  (bundled, the own seed to day 2,460, 148 s) 12 lines, 11 of `guest` as R243 read them and one of `stage`: an American
  formation a second day in contact with a German one in the days of France's stage, day 2,442. With R239's combat and
  this rule 10, none of `stage`. The six files to the track's end (`track.sh`, 640 s): green, no line on the own seed, no
  warning on seeds 1 to 5.
- The course (`course.ts`, the rule with a counter, asked of every two formations near each other in every hour): HEAD's
  hash on 28 September and 1 October 1939, 1 January 1941 and 1944, 26 July 1953 and 30 December 1991 on seeds 1938 and
  1 to 5 (c9042f97, 7cea62ef, 540baf13, 1a5e5109, 65e419fe, 287b8a11 on the last), and on 37701 and 38701 at each first
  of January to 1 July 1945 (d5b420cb, e65bfcd7); the clause opened nothing. So the replay's ten-year tests were not run
  again: their figures, the census and D-Day's bar on the three seeds are R243's, by the same course.
- The tick (the replay 1938-45, pairs at once on cores of their own, masks swapped, the same hash 65a06864): 1.79 →
  1.83 ms in two pairs (+1.9 and +2.6 %), 1.81 → 1.79 in a third by system (-1.5 %); the old build against itself the
  same way 1.80 and 1.80. By system combat, which alone asks the rule, is 0.395 → 0.397 ms a tick, and the rest scatters
  both ways: no change read.
- Found on the way, not this item's, filed and parked until the user says (ADR-1175, proposed, the user's decision):
  R246, the Svalbard ring takes the North Cape too, and the British army (90 of 90 formations at the start of 1944), the
  American (121 of 127) and much of the German stand on that border from 1941 to 1945; R247, the American divisions in
  France are sent home as the ground becomes France's, and none stands in Western Europe from 18 September 1944 to the
  war's end. In the page on 1 January 1944 (the 1944 start, `look.spec.ts`; `docs/evidence/R246/`): no army in Britain,
  France or the west of Germany, the stacks at Hammerfest.
- The gate: `tests/helpers/` changed, so the unit stage ran whole (518 files, 2,774 tests). One red in the crowd,
  `snapshot-perf` (timed out at 90 s), green alone (43 s; the steady median 0.716 ms, p95 1.176, against its 2), as in
  R243's, R244a's and R244c's gates. The pin of seed 99 unchanged; typecheck, lint and build green. No browser spec's
  code changed, and the replay draws what it drew (its course is HEAD's).
- After the push (the advisor's question: the guard of a stage ADR-977 keeps shut was added after the red run): the
  committed test file on the old `track.ts` and `world.ts`, 15 red and 3 green, that guard among the green. The replay's
  browser specs were not run by hand: its course is HEAD's.

## 2026-11-28 — R246 and R247 join Batch 61 (ADR-1175, the user's decision)

- The user: "Yes, take both". R246 and R247 moved from ROADMAP.md's parked section to Batch 61 after R245, with their
  boxes, R246 first; the critic run and the release after R247. The full cure of the holds and R244b stay parked.

## 2026-11-28 — R246a: the Allies' Svalbard and Jan Mayen are the islands alone (ADR-931's ring mended)

- The case (found by R245's count; ADR-1175): the ring of the `transfer` of 10 June 1940 and of its return on 8 May 1945
  took 116 cells of Finnmark's coast, a British land border with Germany, and the armies stood at it. Read by province
  (`.cache/r246/codes.ts`): of the ring's 1,775 land cells 1,653 are Svalbard's (1,614 coded NOR-901, 39 with no code), 6
  Jan Mayen's (coded NOR-75, Nordland) and 116 the mainland's (105 coded NOR-1062, 11 with no code). So the land is named
  by a ring still, an L. The timeline's own maps draw the two islands apart from the coast, and the match had told it
  since R62g1 ("ENG for GER 106" on 1 July 1940).
- The mend: both rings an L, north of 73.5° N east of the Greenwich meridian. No event added (a History row names an event
  by its number). The annexation an hour later gives the 116 cells to Germany, the birth of 8 May 1945 gives them back
  (its ring has all 3,181 of the mainland's cells, 0 outside).
- `trackSvalbard1938h.test.ts` (new, two tests, red before: 116 mainland cells in each ring; the North Cape British): the
  rings' cells are those of the maps of 1 July 1940 and 1 June 1945; the four events run on a world, the islands British
  and the mainland German with no cell of the one beside the other's, then all Norway's.
- Where the armies stand (`svalbard.ts` on the rebuilt starts, `armies.ts`, `stack.ts`): ROADMAP R246a. On eight seeds,
  each day of 11 June 1940 to 7 May 1945: none of Norway's mainland held by anyone but Germany.
- The course from 10 June 1940 is another (own seed 1941-01-01 80f04191, 1944-01-01 6946933f, eight years 260f1d62; the
  old ring, put back by the probe, gives R245's 2645b867 and fcedfa58). First `historyMatch1938h` alone (548 s), green:
  Paris from 14 June 1940 and 766 French cells on 22 June as before, 10,111 Soviet cells after 1 December 1941, the Soviet
  army 3,781k on 1 November 1942; owners right 98.5 (98.0), 97.8 (97.4), 97.9 (97.5), 98.2 (97.9), 97.7 (97.4), 97.1 %
  (97.1) on the maps of 1940-07-01 to 1945-06-01, the land held right 97.7 (97.3), 96.6 (96.4), 95.0 (96.4), 96.0 (96.9),
  96.4 (96.6), 96.0 % (96.5). Then the nine others at once (714 s; the checker on six seeds, the China front, the free
  world after the replay), green, no line and no warning of the checker's.
- The census (`trackFronts.ts`, 1942 to mid-1945): 1938 near 21 of 25, engaged 16; 37701 19 of 24, 13; 38701 20 of 25,
  11; D-Day 168, 154, 105 of 200 samples; Uranus 26, 27, 23 of 28; the Sixth Army by Stalingrad 14 formations, 161k, on
  each. No steering was needed.
- Browser specs by hand: `arrowsHeld1938h` (its case of 1 January 1941 has 3 marches of the guests at the Sudan's and
  Kenya's lines, its floor), `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`: 15 passed.
- The tick, the replay's eight years (two runs at once on cores of their own, swapped): 1.836 → 1.626 and 1.766 → 1.735
  ms. Another course, fewer formations standing in one stack: no claim.
- Looked at (1 January 1944, `docs/evidence/R246/*-after.png`): no army at the North Cape; 13 British formations at
  London; a stack of 25 British ones at Djibouti, Italy's strips in Ethiopia, the Americans' foothold in Borneo.
- Stands on: ADR-931 (Svalbard handed to the Allies: as it says, the islands), ADR-932 (the hold of 25 June 1940 stays),
  ADR-934, ADR-937; no rule changed, so no checker rule (ADR-914).
- What the mend changed for the worse: East Africa (ADR-1176; R246b, next). A probe's slip found while counting it: my
  first counts of East Africa, the Pacific and Norway's mainland took land from forest on (`terrain >= 4`; plains are 2)
  and were low (591 for 1,046, 112 for 170, 3,008 for 3,181); counted again, the figures above and in ROADMAP are of all
  land. The test and the bars never used it.
- Found and not this item's, parked until the user says (ADR-1177): R248. R247's and R244b's figures are of the course
  before: noted at each.

## 2026-11-28 — R246c: a `withdraw` turns back its nation's boats bound for the land it leaves (ADR-1178)

- Found by R246b's read: with Italy's army of East Africa taken on 19 May 1941 the Axis's boats at sea that hour still
  landed at Assab and Berbera, and the British army stood round one cell for years (`stands.ts`, `landers.ts`, `flips.ts`).
  A hold between Italy and Britain did not change it. So the rule first, alone, and East Africa on top of it.
- The rule: `turnBack` (`track.ts`), called by `withdraw` after its formations; `nearestOwnPort` and `sailHome` take the
  land not to sail to. One decision of the sim's, reached only from that event.
- `trackBoats1938h.test.ts` (new, 6 tests; 4 red on R246a's code, 2 controls green on both): a boat 0, 1, 6, 24 and 96
  hours out and two hours from landing, two hours of the day, captured or withdrawn, one and two aboard, seeds 1938 and 7;
  the land its foe's two hours on. Two slips of its first drafts: the port's cell is not the landing's (Massawa lands one
  cell off), and the one "0 h out" goes ashore within the event's own hour. Read again on HEAD's code after they were mended.
- The checker's `boats` (`tests/helpers/historyTrack.ts`): on R246a's code red on seeds 2, 3, 37701 and 38701 (day 1602),
  with the rule no line (`check.ts`, bundled): seeds 1938 and 1 to 5 to 1991, 37701 and 38701 to day 1660. Seed 1's two
  boats land nowhere on the Philippines on R246a's code either: no line on it.
- Where the rule decides (`bound.ts`, every withdraw on eight seeds): Corregidor, seeds 1, 2, 3, 37701, 38701. Marks of
  the own seed equal R246a's (24 days of 1940 to 1945, the end 3a885d5e), compared as text: awk took `7848e650` for a number.
- Census (`trackFronts.ts`) on 37701 and 38701, the Pacific before and after: ROADMAP R246c, R248.
- Green by hand on it: `trackBoats1938h`, `trackLevers1938h`, `trackLeft1938h`, `trackFight1938h`, `landing1938`,
  `landingRepulse1938`, `invasionBound1938`, `ferry1938` (50 tests), `specRefs`. No hot path touched: the tick not read
  again (an event's work, and one set asked at a port when a port is sought with one).
- The gate: `tests/helpers/` changed, so the unit stage ran whole (520 files, 2,782 tests). One red in the crowd,
  `snapshot-perf`, green alone, as in R243's to R245's gates. The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-28 — R246b: Italian East Africa is taken whole, its army with it (ADR-932's East Africa mended; ADR-1176)

- Read first (`strips.ts`, `stands.ts`, `landers.ts`, `flips.ts`): the rings of Ethiopia's birth and of Eritrea and Somalia
  pass by 127 of Italy's 4,615 cells; the armies behind them fight on; German divisions come by the ferry (10 on 19 May on
  the own seed, to Italy's front), and the boats under way that hour land after the army is taken. That last is a rule's,
  not the timeline's: R246c, done and pushed first.
- The mend (`timeline.json`): three events on 19 May 1941 (`withdraw` ITA `captured`, `withdraw` GER, `occupy` ENG of ENG in
  British Somaliland), the rings of six events, Ethiopia's birth by `countries`. No hold between Italy and Britain: drafted,
  and it changed nothing the rule had not (ADR-1178). 1,207 events are 1,210; a save of the old timeline ends its track with a
  row, as always (`timelineHash`).
- `trackEastAfrica1938h.test.ts` (new, 4 tests, red on HEAD's timeline): the events run on a world, in their order, against the
  map of 1 June 1941. Two figures of its first draft were wrong and were the test's: the map's list by country does not name
  four cells with no province, and the colonies' cells are counted without it now. Run again red and green after that.
- The course is another from 5 May 1941 (own seed 1942-01-01 37b995d2, 1944-01-01 4ae709b0, eight years 56f33186; R246c's
  260f1d62). First `historyMatch1938h` alone (532 s), green, and the census; then the starts rebuilt and the nine other
  ten-year tests (730 s; the checker on six seeds, the China front, the free world after the replay), green, no line and no
  warning of the checker's. Figures: ROADMAP R246b.
- The Sixth Army near Stalingrad's stage 19 formations, 192k, on the own seed (14, 161k before and on the two other seeds).
- Browser specs by hand: `arrowsHeld1938h` (1 January 1941 still 3 marches at the two lines, its floor), `arrowReach1938h`,
  `replayYear1938h`, `scenario1938h`, `trackView1938h`: 15 passed.
- Looked at (`docs/evidence/R246/*-R246b.png`): the Horn on 1 January 1942 and 1944, Eritrea and Somalia hatched British,
  Ethiopia whole, no strip; Borneo on 1 January 1944, the line of American and British stacks across it.
- The tick, the replay's eight years (a pair at once, cores swapped): 1.67 → 1.66 and 1.60 → 1.78 ms. Another course: no
  claim.
- What it changed for the worse: the armies' pile in Borneo (R248; ADR-1177 rewritten with the figures, still the user's).
- Found and not this item's: R249 (lone coast cells with no province at the independences named by code; 53 in 1991).
- Stands on: ADR-932 (the events' days, the owners: as it says), ADR-1178 (the boats), ADR-1176; no rule changed, so no checker
  rule (ADR-914).
- The gate: `data/` changed, so the unit stage ran whole (521 files, 2,786 tests). One red in the crowd, `snapshot-perf`,
  green alone, as before. The pin of seed 99 unchanged; typecheck, lint, build green.
- Read again after the push on the committed tree, the eight seeds and seven dates (the advisor's question: some of those
  figures were the draft's bundle): the cells held by Italy or Germany between 20 and 55° E, 12° S and 22° N are Libya's 270
  by Kufra on the four dates to 4 November 1942 and none on 14 May, 9 and 10 September 1943, on each. The draft's bundle
  read another hash on seed 2 on 20 May 1941 (9fff3ba2 for 6ed9b853, alike from 1 June): it sent the boats to any port of
  their nation's, the lost land's own too, as a bundle of today's tree without that clause does (9fff3ba2 again).

## 2026-11-28 — R248 joins Batch 61 (ADR-1177, the user's decision)

- The user: "Yes, let's take R248 before critic run". R248 moved from ROADMAP.md's parked section to Batch 61 after R247, with
  its box; the critic run and the release after it. R249, the full cure of the holds and R244b stay parked.

## 2026-11-28 — R247: a war of the timeline's may be fought beside another; the American army stays in France (ADR-1179)

- Read first (`homes.ts`, from the war records, six seeds to 1991): formations sent home from the ground of a nation with a
  foe of their own are Americans alone (France in September 1944 on all six; Morocco on two, Italy on three). Then which
  cure, an A/B from one save (`ab.ts`, v1 to v4: ADR-1179); the advisor read v4 before it was built.
- The cure: `War.beside` and `Wars.fightBeside`, `addBeside`, `inOneWar` (`wars.ts`), a `war` event's `beside`
  (`schemas.ts`, `track.ts`), the stages' side and the land freed in their days by `inOneWar` (`track.ts`,
  `territory.ts`); two events of the timeline. A save of the old timeline ends its track with a row, as always.
- `trackOneSide1938h.test.ts` (new, 11 tests, all red on R246b's code and timeline); `trackBeside1938h.test.ts` runs its
  cases for a linked record too (27 tests); `territory.test.ts`'s case. Mutants: `takerSide` by `sameSide` 3 red, `freed` by
  `sameSide` 1 red. Two slips of a first draft, the test's own: a war of January 1938 named a nation not yet born, and the
  event was passed over in silence (the test now asserts none is); a cell the linked nation presses goes to the taker.
- The checker's `home` (`tests/helpers/historyTrack.ts`): red on R246b's code on the six seeds (ADR-1179), no line on the
  tree; its own `inOneWar`, from the records, in the stage's side and in `heldByTimeline`.
- What the link decides, by the call site (`sitecount.ts`, seeds 1938, 1, 2, 3; hashes equal to plain runs'): ADR-1179. No
  cell's taking differs by it.
- Where it differs from R246b first: own seed and seed 1 25 January 1943, seed 2 30 December 1942. R248's figures of 22 July
  1942 stand.
- The full proof: `historyMatch1938h` (504 s) and the census at once; the starts rebuilt; the nine other ten-year tests
  (667 s), green, no line and no warning of the checker's. Figures: ROADMAP R247.
- Browser specs by hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`:
  15 passed.
- Looked at (`docs/evidence/R247/`): 1 January 1945, the American army from Cherbourg to Rennes; none before.
- The tick, the replay's eight years (a pair at once, cores swapped): 1.78 → 1.69 and 1.68 → 1.81 ms. Another course from
  1943: no claim.
- Not this item's, filed: R250 (the hours between two events of one day), R251 (the march home at the surrender), R252 (the
  army idle in Normandy, and in Algeria on seeds 3 and 4); R251 and R252 put to the user (ADR-1180).
- The gate: `data/` changed, so the unit stage ran whole (522 files, 2,807 tests). One red in the crowd, `snapshot-perf`,
  green alone, as before. The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-28 — R248b: Suez, 1956: the ceasefire's land is the stages', and Britain and France leave the war (ADR-1181)

- Found by the checker rule of R248 (`taken`, next), run to 1991 on eight seeds: in November 1956 the only lines that are
  not Asia's. Read hour by hour (`suezprobe.ts`): Egypt's 4 formations follow Israel's line over 23 cells of the Sinai and
  take back Port Said's two on the day of the landing.
- The mend (`timeline.json`): the two stages' rings again an hour after the ceasefire's hold; `leave` on 22 December (the
  first draft had no `leave`: a boat landed at Port Said in the New Year on seeds 2 and 4). 1,210 events are 1,213.
- `trackSuez1938h.test.ts` (new, 2 tests, red on the timeline before): the events run on a world, in their order.
- Committed before R248a's part of the file, so that the checker's new rule has no line on either commit. The full proof
  ran once, on the file with both parts (R248a's entry).
- Stands on: ADR-985 (the days and the hold of Suez), ADR-1166 (R240's set-down); no rule changed, so no checker rule here.
- The gate: `data/` changed, so the unit stage ran whole (523 files, 2,809 tests). One red in the crowd, `snapshot-perf`, green
  alone, as before. The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-28 — R248a: Japan's conquests of 1941–42 take the allies' armies too (ADR-1182)

- Read first (`.cache/r248/foothold.ts`, `cells.ts`, `flips.ts`, `who.ts`): the roots, on eight seeds. Then the mends,
  variants of the timeline (`apply.py` writes them from 745ef496's file): ROADMAP's likely one leaves most of the land;
  the decision has none on eight seeds (ADR-1182).
- The mend (`timeline.json`): nine `withdraw` events, the Indies' stage wider, the Pacific's hold moved, New Guinea's
  new, Hong Kong on three maps. 1,213 events are 1,223; a save of the timeline before ends its track with a row, as
  always.
- `trackAsia1938h.test.ts` (new, 8 tests, red on R247's timeline): the events run on a world, in their order. Its
  drafts' slips: Portugal's Timor is the map's and no stage's; a formation put ashore takes nothing without the cell it
  stands on.
- The checker's `taken` (`tests/helpers/historyTrack.ts`), `stagesDue` split out of `stagesOpen`. A first draft asked
  the maps and had false lines in the east; the rule asks the stages of the running war. A hole closed: in an event's
  own hour a noted cell that left its taker is let go only if an event gave it, its owner changed or the two are no
  longer at war.
- The full proof, once, on the file with R248b's events in it: `historyMatch1938h` and the census at once; the starts
  rebuilt; the nine other ten-year tests (682 s), green, no line and no warning of the checker's on its six seeds.
  `taken` as a probe (`taken3.ts`) on eight seeds to 1991: no line. Figures: ROADMAP R248a.
- The advisor, asked at the census: 37701's 8 is no miss (the bar is the own seed's), Changsha a part of its own, the
  armies' pile moved and not gone.
- Browser specs by hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`: 15
  passed.
- Looked at (`docs/evidence/R248/`, 1 January 1944): Borneo Japan's, half of it hatched American before with about a
  hundred formations on its line, in 1943 too; Hong Kong Japan's; Burma, the stack at Chittagong.
- The tick, the replay's eight years (a pair at once, cores swapped): 1.79 → 1.77 and 1.65 → 1.65 ms by core. Another course
  from December 1941: no claim.
- Filed: R248c (Changsha, next), R253 (armies shipped to held fronts); ADR-1180 rewritten with this course's figures,
  R251 and R252 too.
- The gate: `data/` and `tests/helpers/` changed, so the unit stage ran whole (524 files, 2,817 tests). One red in the
  crowd, `snapshot-perf`, green alone, as before. The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — R248c: Changsha, June 1944: the divisions that took the city are set down before it (ADR-1183)

- Read first, by a trace (`plan.ts`, the plans of both nations sector by sector, the own seed and seed 5): why neither
  side went for the other across 134 km (ADR-1183). Japan's plan attacks, but an attacking sector's target is the
  enemy cell nearest its centre; China's sends the garrison to Henan. The contact was chance on every course, and an
  objective weighs the allotment and not the target.
- Then the mend, by variants of the timeline from the eight seeds' worlds of 1 June 1944 (`sweep.ts`, five sweeps, 82
  variants a seed, in process; every figure in ADR-1183): the four set down nearer are, by themselves, in a fight on
  at most 7 seeds of 8; the decision, two of the four in contact with the garrison on 14 June and the garrison kept,
  on 8 of 8.
- The mend (`timeline.json`, `apply.py` writes it from 0743ff9c's file): `count` 4 to 2, a new `forces` event, the
  garrison's `kept`. 1,223 events are 1,224; a save of the timeline before ends its track with a row, as always.
- `trackChangsha1938h.test.ts` (new, 3 tests; two red on the timeline before): the events run on a world, in their
  order, with the AI off and on. No rule changed, so no checker rule here.
- The census of the eight seeds and `historyMatch1938h` (501 s) first, at once; the starts rebuilt (54 years); the
  nine other ten-year tests (702 s), green, no line and no warning of the checker's on its six seeds. Figures: ROADMAP
  R248c.
- Browser specs by hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`:
  15 passed.
- Looked at (`docs/evidence/R248c/`, 16 June 1944 from the 1944 start, 400 m/px before and after and 120 m/px after;
  1200 m/px and 120 m/px before looked at and not kept): the garrison gone from the city before; after, two Japanese
  divisions before it, in a fight with its four (swords at the stack), and the news' line.
- No code of the sim changed: no tick measured. ADR-1180's figures are R248a's course, which is this one to 8 June
  1944 (said there).
- The gate: `data/` changed, so the unit stage ran whole (525 files, 2,820 tests). One red in the crowd,
  `snapshot-perf`, green alone, as before. The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — R253, R252 and R251 join Batch 61 (ADR-1180, the user's decision)

- The user: "Let's do all three". R253, R252 and R251 moved from ROADMAP.md's parked section to Batch 61 after R248c,
  with their boxes, in that order; the critic run and the release after them. R249, R250, R244b and the full cure of
  the holds stay parked.

## 2026-11-29 — R253a: boats that go aboard in the hour of a `withdraw` turn back too (mends ADR-1178)

- Found by R253's proof: with its rule the checker's six seeds had one line, `taken` on seed 1: 220 cells of the
  Netherlands Indies' stage the Americans' at the hold of 20 May 1942. Traced (`.cache/r253/java.ts`): two divisions
  aboard at Samoa at 00:00 on 9 March for Java, an ally's open front in that hour, after the `withdraw` of the same
  hour had turned back what was at sea; the stage comes at 01:00, they land on 1 April, and two more follow them to
  what is now their own front.
- The mend: the hour after, the withdraw's boats are looked for once more. Read from the events and the hour, so
  nothing is kept in a save. A wider rule was read and not taken (`lands.ts`, `after.ts`, eight seeds to June 1945,
  this course and R253's): that a voyage turns back when its port falls to a foe at sea and no objective names it. 3
  to 12 formations a seed are aboard for such a port (Brielle and Le Havre in May to July 1940, Hong Kong, Malaya and
  Borneo in 1941-42), some of them ashore on their own side's land instead; every foothold made so is gone within 200
  days but Japan's on the Philippines, its own stage's land, and the one on Java. Not an item.
- ADR-1178's read "on eight seeds to September 1945 no voyage ends on a cell closed to it" has an exception on this
  course: on seeds 1938, 1, 2 and 4 a Canadian division lands at Le Havre on 1 July 1940, on a cell of Germany's, its
  front with which is held from 25 June (the landing frees the cell to its owner, Vichy France), and is sent home the
  next hour.
- Stands on (ADR-803): ADR-1178 (`withdraw` and its boats; every test of `trackBoats1938h` green before and after),
  ADR-932, 933 and 968 (what stands in the ring), ADR-949 and ADR-643 (which landings the AI plans, untouched), PLAN
  4.5b (how a boat turned back comes ashore): `trackLevers1938h`, `trackLeft1938h`, `landingRepulse1938`,
  `invasionBound1938`, `ferry1938`, `landing1938` in the gate's run, green.
- The gate: `tests/helpers/` changed, so the unit stage ran whole (525 files, 2,824 tests). One red in the crowd,
  `snapshot-perf`, green alone, as before. The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — R253: a front the timeline holds is none to ship an army to, nor to raise one for (ADR-1184)

- Read first, by a trace of every land formation that went aboard for its own side's land and every one raised, with
  the front it was for (`trace.ts`, eight seeds to June 1945): three choices ask which front an army is brought to
  (`planFerry`, `musterPoint`, `wantsFerry`), and none asked whether the timeline holds it. The figures are
  ADR-1184's.
- Then the rule, by variants (`mk.py` to `mk6.py` write the copies; eight seeds each, the census on sixteen and on 24
  where eight did not settle it). Six were rejected by their figures (ADR-1184): one had Germany's army drawn to the
  coast for Somaliland in 1942, one a German camp at Rotterdam, one a pile in Alaska for the one at Chittagong.
- The mend: `World.passesBy`, `Track.oneFront`, `onFrozenFront` (`territory.ts`), `frozenTheatre` (`production.ts`),
  the ferry's `openCells` (`invasion.ts`) and `wantsFerry` (`economic.ts`). With no track steering each is as before;
  the pin of seed 99 unchanged.
- The proof found two holes: boats aboard in a withdraw's hour on seed 1 (R253a, its own commit, before this one), and
  on the own seed, on 30 December 1949, the strait at Haikou that neither the checker's `raises` nor the rule's
  `onFrozenFront` counted. The checker run bundled to 1945 had not reached it: the first ten-year proof did, and its
  second run is the one quoted. The course did not move with the strait (the census of sixteen seeds the same to the
  byte, and the hashes of 1 January 1943 and 1945 on six seeds).
- `trackShips1938h.test.ts` (new, 17 tests, 12 red with HEAD's `invasion.ts`, `economic.ts` and `production.ts`); the
  checker's `ships` and `raises`; the match's piles. The census on sixteen seeds, the starts rebuilt (54 years), the
  ten ten-year tests (717 s, 11 green). Figures: ROADMAP R253.
- Browser specs by hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`:
  15 passed. Looked at (`docs/evidence/R253/`, six pictures, before from the published build with its own starts): 22
  American (217k) and 4 British formations at Chittagong, 17 British (192k) at Gibraltar, stacks of 12k to 274k strung
  over Canada; after, the Raj's and Japan's own on the Burma line, nobody at Gibraltar, 1.13M at Washington, 154k at
  San Francisco, 39k in Alaska.
- The gate: `tests/helpers/` changed, so the unit stage ran whole (526 files, 2,841 tests). One red in the crowd,
  `snapshot-perf`, green alone, as before. The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — R252b: boats bound for a coast the timeline holds their nation off from turn back (ADR-1185)

- Found by R252a's proof (the save's desync, next): with its draft the own seed's D-Day read 69 samples of 200, its
  defenders 450k men at the opening where every other seed has 74k to 86k. Traced (`.cache/r252a/ger.ts`, `pocket.ts`,
  `who.ts`): a Canadian division aboard since before 25 June 1940 lands by Amsterdam on 2 July, the hold a week old,
  and keeps one cell to 1944.
- How often (`closed.ts`, sixteen seeds to September 1945): on R253's course a landing on a coast closed to it on
  seven, all in July 1940 at Le Havre, where R253a's read had seen it; on the draft's course on twelve, three of them
  in the Low Countries. No voyage but these.
- The mend asks `World.holdsLand` of the cell each boat is bound for, each hour. The checker's `coasts` reads the
  holds from the timeline's events and the open stages by its own reading.
- Its own proof: the census on sixteen seeds, the yearly starts rebuilt (54), the ten ten-year tests (11 green), the
  checker on six seeds; figures in ROADMAP R252b. A false line of `arrows` on seed 1 traced and the checker's question
  mended.
- Browser specs by hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`:
  15 passed.
- The gate: `tests/helpers/` changed, so the unit stage ran whole (526 files, 2,847 tests). One red in the crowd,
  `snapshot-perf`, green alone, as before. The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — R252c: a formation on a held foe's ground whose march a fight holds up is set down too (mends ADR-1166)

- Found by R252a's proof: its checker had three lines on this course, none of the new rule's. Two (`stage`, seeds 1
  and 5, 25 January 1945) are the checker's own (a German division on the Social Republic's land at the Adriatic end
  of the Gothic Line, in the box of a Soviet stage: R252a mends the question). The third (`home`, the own seed, 29
  September 1944: a Bulgarian formation marches home from France's ground) is this item's.
- Traced (`.cache/r252a/ita.ts`): the division marches from the Balkans for Normandy as Germany's ally; on 9 September
  Bulgaria is at war with Germany and the division in a fight by Sézanne. The look of the 10th passes it by: on a
  march, and not waiting (`waitsForFront` is false in a fight). Five days there, then France's ground round it, and
  the march goes on to its end on the Channel, where it is a stranger and walks home.
- The checker's `left` had the rule's own exemption (the clause was copied), so six clean seeds proved nothing of it:
  it asks by the cell now, whatever the order.
- Its own proof: the yearly starts rebuilt (54), the ten ten-year tests (11 green), the census on sixteen seeds with a
  counter in the clause, the checker with the old rule on six seeds to June 1945; figures in ROADMAP R252c. Browser
  specs by hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`: 15
  passed.
- The gate: `tests/helpers/` changed, so the unit stage ran whole (526 files, 2,855 tests, 432 s; `snapshot-perf` red
  in the run and green alone, as the gate runs it again). The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — R252a: a replay saved and loaded goes on as the one played on (ADR-1186)

- Found by R252's test, whose worlds went another way after a save: `saveload.ts` over the yearly starts (41 of 288
  pairs of 15 days), and the same with `frontParts` forgotten each hour (none). What a part's making asked is not in
  its key.
- Two readings of a partner's held front tried on sixteen seeds to 22 June 1940 (the plainer one leaves the British at
  Nice to May); the campaign in the West measured with the buff at 2.0, 2.15, 2.3 and 2.5. The footholds at the freeze
  (`foot.ts`, 96 runs: one).
- Two items found by its proof went first: R252b (boats bound for a coast closed since they sailed) and R252c (a march
  a fight holds up).
- The checker's new rule `saved` is run by the six ten-year tests. Its proof's first run: lines of `stage` on seeds 1
  and 5 and of `home` on the own seed (R252c's entry); its second, on R252c: two lines of `left` on the own seed, a
  Hungarian division in Karelia (8 August 1944: beaten at 64.2° N 34.7° E, its retreat ends at 03:00 of the 9th in the
  cell that midnight found it in, and it waits there to the 10th, when the look takes it) and a Romanian one on the
  20th. The question asked by the cell, R252c's; it asks by the place now.
- With that, R252c's line "on the code before lines on seeds 1938 and 2" is corrected in ROADMAP: those two were
  retreats as well. By the place the code before has no line on the six seeds of R252b's course, and one on R252a's
  (the own seed, 10 September 1944: the Bulgarian division R252c was made for), none with the clause.
- Its own proof: the census on sixteen seeds, the yearly starts rebuilt (54), the ten ten-year tests (the own seed's
  again alone: two tests, 696 s), 1,296 pairs from the starts, a tick pair; figures in ROADMAP R252a. Browser specs by hand:
  `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`: 15 passed; two changed
  with the item, ADR-1186.
- The gate: `data/` and `tests/helpers/` changed, so the unit stage ran whole (527 files, 2,867 tests, 439 s;
  `snapshot-perf` red in the run and green alone, as the gate runs it again; the two changed specs, 2 passed). The pin
  of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — R252: the armies of Normandy at the line in the autumn of 1944 (ADR-1187)

- Read first (`why.ts`, from the own seed's start of 1945): the American planner's 20 sectors are all in the Pacific;
  the front with Germany is France's and frozen, so what it has in France has no sector. Variants of the events tried
  on six seeds, on the course of that hour (`monthly.ts`): the Americans in September and November, November's ring
  from 4.5° E (the own seed's 4 of 15 left behind west of it); the British and Canadians with them, idle in Normandy
  as well on that course on five seeds of six; November's ring over France north of 47.3° (15 of 15): taken.
- Its test's worlds went another way after a save: R252a, done first (with R252b and R252c, found by R252a's proof).
  Run again on that code, before and after, with the figures in ROADMAP R252.
- Its proof: the test red before and green after, the census on sixteen seeds, the checker's six seeds to 1991 (0
  lines), the yearly starts rebuilt (54), the ten-year tests (11 passed, 840 s beside the starts). Browser specs by
  hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`, `trackView1938h`: 15 passed.
  Pictures of 1 January 1945 looked at, before and after. Nothing for the tick.
- The gate: `data/` changed, so the unit stage ran whole (528 files, 2,870 tests; `snapshot-perf` red in the run and
  green alone, as the gate runs it again). The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — R251: the armies of a peace go home with their men (ADR-1188)

- Read first: the AT's "with their pools" is true of any loss (pools of 3 to 7 million), so it is read by the same
  formations, wherever they stand. Traced on seed 2 (`trace.ts`); then the cause read over the whole replay
  (`home.ts`), which is why the mend is a rule and not one date's events.
- Drafts measured on six seeds: the feeding alone (divisions starved in the Givet pocket and in the British zone of
  Austria); with the marches of the AI's turned home (the bar met; 13 Commonwealth formations on Siam's beach sent
  home by it, found by listing every formation sent home, `sent.ts`); with the march's own cell and its end asked (a
  march over a border's corner, 57 such steps on the 1938 map); with the timeline's orders of 8 May (all 15 Americans
  in their zone on six seeds). Two armies with no home left lived on as stacks (Vichy's 674 days, Hungary's up to 541:
  `stretch.ts`): the two `withdraw` events.
- Its proof: the test red before on 27 of 30 and green after, the census on sixteen seeds, the checker with the new
  rule on six seeds to 1991 before and after, the yearly starts rebuilt (54), the ten-year tests (11 passed, 1,395 s
  beside the starts). Browser specs by hand: `arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`, `scenario1938h`,
  `trackView1938h`: 15 passed. Pictures of 15 June 1945 looked at, before and after. The tick of two months of 1944
  2.19 ms before and 2.20 with it (both at once, swapped).
- The gate: `data/`, `tests/helpers/` changed, so the unit stage ran whole (2,900 tests in 529 files, 440 s;
  `snapshot-perf` red in the crowded run and green alone). The pin of seed 99 unchanged; typecheck, lint, build green.

## 2026-11-29 — critic run 92 (focused, on f2bd4862): ADR-829's exit

- Mode focused (ADR-1138), all fourteen dimensions scored afresh (thirteen touched by Batches 59 to 61, `performance`
  by the rotation): `emergentDynamics` 7, the others 8: every score at its bar. One blocking issue, R92-B1; two
  non-blocking, R92-N1 and R92-N2. The rule checkers on new seeds 0 broken (10 runs; the replay's checker to 1991 on
  five seeds 0 lines), `landingFuzz` 3 of 90 `slowClick`, page errors 0 in 605 outputs, the 20-year hashes of plain
  1938 7019 `608d6b5e` and 32019 `15cc29f9` (R224's change alone: Batches 60 and 61 leave them). Run 91's R91-N1 and
  R91-N2 fixed on their own cases.
- **ADR-829's exit:** R92-B1 is a regression by R236 (and by later items of Batch 61) of the armies on the replay's
  fronts. The loop stops: ADR-1189, proposed, the user's decision. Filed as Batch 62: R257 (R92-B1), R258 (R92-N1),
  R259 (R92-N2). Its design objections are in no dimension under its bar (ADR-843): not filed; the one on the refills'
  three-month reserve (ADR-615) bears on R257 and is in ADR-1189.
- **ADR-1189 written, the loop stopped (ADR-829):** R257's options for the user, drafted and measured (`.cache/r257/`;
  no source change): (a) the planner mans a held front along its length, the refills keep no reserve in the replay's
  wars and the timeline gives Germany 26 divisions (recommended), (b) the planner and the timeline alone (52
  divisions), (c) R236's clause out, (d) the full cure of the holds, (e) the bar.

## 2026-11-29 — R257 (ADR-1189, the user's "Option (a)"): the replay's Eastern Front manned

- **R257d** (first, its rule stands without the others): `repatriationSystem` left out a march whose step leads off
  the stranger's ground, to its nation's land or that of one beside it. Found by R257's checker on the planner's draft
  (own seed, `home`, 14 July 1941: t866 of the Raj at 0.87 of its step from a Syrian cell to a Palestinian one, Syria
  its owner's again in that hour, its march's end in Lebanon unfed: set down in India) and on seed 4 (a Slovak
  division from Hungary onto German ground, 27 January 1945). Not an ordinary world's: there a march is left to
  itself. `tests/unit/trackStranger1938h.test.ts`, two cases (the peace at hours 0 and 13), red before (`0 0`, sent
  home) and green; its 32 tests green.
- **R257a:** `planNation`'s held sectors, `manHeld` (`src/sim/ai/operational.ts`), only while the track steers.
  `tests/unit/trackManned1938h.test.ts` (Germany and Poland, the Soviet Union and Poland, at war and held from the
  first hour): within 4 cells ≥ 0.9 and within 2 ≥ 0.75 of each side's line on day 60, no order onto the held foe's
  land, at most 10 orders from day 30 to 60; red on the planner before (within 4 cells Germany 46 % and the Soviet
  Union 55 %, 131 and 233 orders). The checker's new rule `orders` (no order onto a held foe's land, the holds read
  from the events): 11 lines by day 900 of the own seed before, 0 after.
- The checker's lines that R257's drafts brought, traced: `home` (two seeds) R257d's; `left` (two seeds, the Soviets'
  marches along Finland's border, turned round and back over the same corner of a Finnish cell a day later to the
  hour) its own reading, now asked whether the formation left that ground between (`leftIt`, by the hour); Canton's
  cells north of Hong Kong (China's, freed by its garrison) and a Bulgarian division in Normandy at Bulgaria's change
  of sides: the timeline's (R257c).
- R257a's tick (both at once on separate performance cores, swapped): 60 days of 1944 2.17 ms with it and 2.19 before
  (three rounds), of 1942 2.85 and 3.11 (two).
- **R257b:** `refill` (`src/sim/ai/economic.ts`) keeps `WAR_RESERVE_MONTHS` for a nation at war while the track steers
  and its army's upkeep is under `peaceShare` of its income, else `RESERVE_MONTHS` as before.
  `tests/unit/refill.test.ts`, two tests: on one month's income a German division bled to half gets `REFILL_MONTH` of
  its men back at war under the track (0 before), none with its army over that share, at peace, or in a war of an
  ordinary 1938 world. The tests of ADR-435, 437, 514 and 615 green before and after (`refill`, `economicAi`,
  `navyBudget1938`).
- **R257c:** the timeline's German divisions (`data/scenarios/1938h/timeline.json`, 1,251 events): 26 as the option
  says (two every other month from 15 December 1942 to 15 December 1944, at Warsaw, from August 1944 at Breslau), and
  28 for Case Blue (12 in the Donets Basin on 5 July 1942, 16 on the Don on 10 August, each kept for its stage): with
  the 26 alone the own seed's Stalingrad had no fight. The checker's lines mended by the timeline: the Japanese 38th
  Division before Hong Kong, Bulgaria's divisions in the West disbanded. `npm run data -- --check` clean.
- R257's proof: the yearly starts rebuilt; the ten-year tests (ten files, 11 tests, 770 s beside the starts') green
  with no warning of a seed's checker; the new bars of the own seed in `historyMatch1938h` (74 (84), 69 (84), 68 (74)
  and 56 (77) % along the line on the four dates of 1944, 519k Axis men on 1 July, Stalingrad's days of fighting 4 and
  5 of 7; red on 00fd8c1a, before R257: 21 (30), 15 (24), 20 (27) and 2 (39) %, 90k, 0 and 0 days); the census on six
  seeds (ADR-1189's figures); the replay's five specs by hand (15 passed); pictures in `docs/evidence/R257/`, the
  before of 00fd8c1a's build with its own starts.

## 2026-11-29 — critic run 93 (focused, on 17b43be8): ADR-829's exit again

- Mode focused (ADR-1138); nine dimensions scored afresh (seven touched by R257, `mapVisuals` and `godMode` by the
  rotation): `emergentDynamics` 7, the others 8, every score at its bar. One blocking issue, R93-B1; four
  non-blocking, R92-N1 and R92-N2 (open: R258, R259), R93-N1 and R93-N2. R92-B1 fixed on its four cases. The rule
  checkers on new seeds 0 broken (10 runs; the replay's checker to 1991 on five seeds 0 lines), `landingFuzz` 0 of 90,
  page errors 0 in 470 outputs, the 20-year hashes of plain 1938 as run 92's, five free worlds hash for hash
  f2bd4862's. The scratch `landingFuzz` of R258's draft ran beside it for most of it, so no time in it is a
  measurement (its own word).
- **ADR-829's exit:** R93-B1 is a regression of R257a. Filed as Batch 63: R260 (R93-B1), R261 (R93-N1), R262 (R93-N2).
  Its design objections are in no dimension under its bar (ADR-843): not filed; the one on a held line weighed by its
  cells alone bears on R260. ADR-1190 to follow.
- **ADR-1190 (proposed, the user's decision):** R93-B1 traced (the Soviet stages' rings close at 59.9° N and by a
  straight line in the south, and leave four pockets; the planner of R257a mans them; the set-down asks nothing of
  supply) and six options drafted, five of them measured from 1938 on five to twelve seeds (scratch: `.cache/r260/`;
  no source file changed). Recommended (a): the timeline's rings on history's lines with one set-down rule; own seed
  Axis hunger of 1942 0 (HEAD 1,976k), the German army of 1 July 1942 1,960k (954k), the battles as HEAD's or better.
  The loop stops for the decision.
- **ADR-1190 accepted, the user's decision: (a)** ("Let's do a, but let's just set it up to run after clearing
  context."). R260 split into R260a (the set-down rule) and R260b (the timeline), each written whole in ROADMAP with
  its draft's path; R258 and R259 moved behind it, after the critic run, with their drafts (`.cache/r258/r258.patch`,
  `r259.patch`). The drafts apply to this commit (`git apply --check`); no source file changed. The rule narrowed to a
  stage's set-downs (ADR-1190's last entry: the wider draft broke 19 tests of ADR-1166 and ADR-1168). The rule alone,
  on HEAD's timeline, is a step and not the cure (own seed 700k of January to June 1942 for 1,451k; the five seeds in
  ROADMAP R260a): the two parts are proved together and pushed at once. **Next: R260a.**

## 2026-11-29 — the process's changes (ADR-1191) and the parked items in Batch 63 (ADR-1192)

- The user asked why the batches since the release took so long, then accepted the six changes and put every parked
  item before the next critic run. Documents alone: PROMPT.md, ROADMAP.md, DECISIONS.md. New items: R263 (the
  comparison with the last release), R264 (the gate), R265 (the full cure). Nothing built. **Next: R263.**

## 2026-11-30 — R263: the replay's proof compared with the last release (ADR-1191 (4), ADR-1193)

- `tools/diag/replayProof.ts` with its reader and its comparison; `tests/unit/replayProof.test.ts` (6 tests);
  `docs/replayProof.json` made on release-2026-11-20 (bc9fa5ed). AT read: f2bd4862 93 red (48 the Eastern Front's),
  17b43be8 34 (the hunger of 1942 on four seeds), HEAD against itself 0; 2.2 min a code. The critic's own figures of R92-B1 come
  out of it to the point (own seed, 15 January, 1 July and 1 October 1944).
- Luck measured on HEAD (four seeds against four others): 26 and 13 red lines, 1 and 2 beyond the seeds' spread. Put to
  the user in ADR-1193. No source of the sim touched. **Next: R264.**

## 2026-11-30 — R264: the gate does not run again what it has proved (ADR-1191 (5))

- Three changes of `tools/gate/`: a tree matched without its documents, `snapshot-perf` after the crowd, the timeline's
  readers by a list that a guard in every unit file's setup keeps whole. `checkpoint.ts` reads the sim's inputs for its
  key past the guard. Figures in ROADMAP R264. No source of the sim touched.
- The gate: `tests/helpers/` changed, so the unit stage ran whole (531 files, 2,916 tests, four of them new; no red),
  pin unchanged, 8.4 min. **Next: R260a.**

## 2026-11-30 — R260a: a stage sets its left-behind down on land that feeds them (ADR-1190 (a))

- `stillFed` and `fallBackCell` (`src/sim/track.ts`), as drafted; `tests/unit/trackFedGround1938h.test.ts`. Proved
  together with R260c and R260b and pushed with them; the figures are R260b's entry.

## 2026-11-30 — R260c: one that walks back to ground the foe has taken too is set down at once

- `retreatsOff` (`src/sim/track.ts`) narrows R243's exemption of the retreating; its case in `trackGuest1938h.test.ts`.
  Found by R260b's proof (seed 5, day 2422), one cause of its own.

## 2026-11-30 — R260b: the timeline's rings follow history's lines; R260's parts built (ADR-1190 (a), ADR-1194)

- The Soviet stages' rings end at Finland's line of 1941, take in the Caucasus, the Kuban, the Crimea and Estonia on
  their dates; the Finnish front's armies march south in September 1944. Own seed's hunger of 1942: 1,977k -> 0.
- The checker's `pocket`, four hunger bars in the ten-year test, pictures in `docs/evidence/R260/`. Figures in ROADMAP.
- Put to the user: the red lines left (ADR-1194), Normandy 158 (173), ADR-1193's point. **Next: R265 with R244b.**

## 2026-11-30 — R265a: the holds asked by one question of a border (ADR-1195)

- R265's first sitting: the callers and the ADRs read, three parts. Most of the cure stood already; ways and the step
  are left (R265b, R244b's). R244b's marches traced to their order: the planner's, all.
- `World.closed` with its act: the six seeds' hashes to 1991 R260b's. **Next: R265b.**

## 2026-11-30 — R266: no ring of the timeline crosses itself

- 22 rings of the Eastern Front (10 July 1941 to 31 May 1944), their first two corners swapped; the test. Found by R265b's
  proof (seed 3's Romanians); proved and pushed with R265b.

## 2026-11-30 — R265b (R244b): ways and the step before a foe's cell go by the border (ADR-1196)

- A march free against a foe is not led over an ally's held border: 108, 66 and 83 marches of a week or more -> 0.
  Group proof with R266 and R265c (ROADMAP R265b). The tick: own seed and seed 1 -1 to 0 %, seed 3 +5 to 8 % (its course).

## 2026-11-30 — R265c: the closed border by formations placed by hand; R265's parts done

- Four cases. R265's box open on two readings of the bar (BLOCKERS). **Next: the timeline's four (R254, R255, R250, R249).**

## 2026-11-30 — R249: a lone coast cell goes with the land beside it (ADR-1197)

- `src/sim/track.ts` `loneCells`; the timeline's four patches dropped; the judge's map mended. Proof with R254.

## 2026-11-30 — R250: none sent home between two events of a day (ADR-1198)

- The hours of 8 September 1943 and 27 February 1945; Sicily. Proof with R254.

## 2026-11-30 — R255: freed Belgium and Luxembourg fight Germany (ADR-1198)

- Proof with R254.

## 2026-11-30 — R254: the United States' divisions in the Pacific, Tunisia and Italy (ADR-1198); the group's proof

- Specs by hand: arrowReach, arrowsHeld, replayYear, scenario1938h, trackView (15 of 15). The own seed's Normandy reads 188
  (bar 173 of R260). **Next: R256 (moves the pin).**

## 2026-11-30 — the user's decisions: R260 and R265 accepted, R267 filed (ADR-1199)

- **Next: R267 (the Dongting divisions), then R256.**

## 2026-11-30 — R267: the Japanese divisions west of the Dongting lake are fed (ADR-1200)

- 1944's hunger of Japan 113k -> 0. Specs by hand: arrowReach, arrowsHeld, replayYear, scenario1938h, trackView (15 of 15).
  A draft's checker line on seed 2 (an Indian division's retreat ended in the first hour of a day after the ceasefire of 1962: it went home the
  next day) is gone on the final course. **Next: R256 (moves the pin).**

## 2026-11-30 — the user's decisions: the replay's red lines within the spread, and those beyond it so far (ADR-1201)

- **Next: R256.**

## 2026-11-30 — R260a: `stillFed` writes its loop's bound itself (ADR-1143); main's `loopBounds` was red

- Red since 111a69dc: the test reads the sources from the disk, so `vitest related` never runs it. The course is unchanged.

## 2026-11-30 — R256: strangers, and garrisons no foe shuts in, are fed in every world (ADR-1202); R261 by it

- The pin moved. Specs by hand: arrowReach, arrowsHeld, replayYear, scenario1938h, trackView. **Next: the critic (focused), with R258, R259 and R262 open.**

## 2026-11-30 — critic run 94 (focused, on 49b8eb0d)

- Nine dimensions fresh: `emergentDynamics` 7, the others 8, every score at its bar. One blocking issue, R94-B1, the checker's and no
  regression (R268); four non-blocking (R94-N1 R269, R94-N2 with R262, R94-N3 R270, R94-N4 R271), R92-N1 and R92-N2 open
  (R258, R259). R93-B1 fixed on all five of its cases. Checkers on new seeds 1 broken of 10 (R94-B1), the replay's 0 of 5 to
  1991, `landingFuzz` 0 of 90, page errors 0 of 494. Objections in no dimension under its bar (ADR-843): not filed.

## 2026-11-30 — R268 (R94-B1): `mass` asks of the hour the AI chose in

- `tests/helpers/diploInvariants.ts`; nothing under `src/`. **Next: the critic again (focused), R258, R259, R262, R269 to R271 open.**

## 2026-11-30 — critic run 95 (focused, on 330f9149): the release check (ADR-1139)

- Three dimensions fresh (`diplomacyWarDepth`, `uiUxPolish`, `performance`, each 8), the rest carried: `emergentDynamics` 7, the others 8.
  No blocking issue; R94-B1 fixed and its rule not blinded. New, not blocking: R95-N1 (R272), R95-N3 (R273), R95-N2 (the
  watch list). Checkers on new seeds 0 broken of 13, the replay's 0, `landingFuzz` 0 of 90. **Next: R258.**

## 2026-11-30 — R258 (R92-N1): no landing waits for a group freed far away (ADR-1203)

- `landings.ts`, `slowClick.ts`. **Next: R259.**

## 2026-11-30 — R259 (R92-N2): a running game goes on after a lost WebGL context (ADR-1151, ADR-1153)

- `viewAfterLoss.ts`, `game.tsx`. By hand: `contextLost1938` (8). **Next: R262, R269, R270 (the replay's course: one proof).**

## 2026-11-30 — R275: `strangers` leaves a march whose next step is home

- `tests/helpers/historyTrack.ts`. Nothing under `src/`.

## 2026-11-30 — R262 (R93-N2, R94-N2): no slivers of the wrong flag after 1945 (ADR-1204)

- Proved with R270 and R269. **Next: R270.**

## 2026-11-30 — R274: the Soviet Karelian Front (ADR-1205)

- Found by the group's proof of R262, R270 and R269 and proved with them. **Next: R262.**

## 2026-11-30 — R270 (R94-N3): an allied army is not taken off the map by a stage (ADR-1206)

- Proved with R262 and R269. **Next: R269.**

## 2026-11-30 — R269 (R94-N1): no army waits for a year on a neutral's ground (ADR-1207); the pin moved

- `movement.ts`, `amphibious.ts`. The whole unit suite, `sweep:quick`. **Next: R271.**

## 2026-11-30 — R271, R272, R273: the phone's chart, God Mode's panel, the bar's rows (ADR-1208)

- `style.css`, `phoneTaps1938.spec.ts`. By hand: 231 tests at phone sizes. **Next: the release.**

## 2026-11-30 — The release checks after Batch 63; release-2026-11-30

- Critic run 95 on 330f9149: no blocking issue, every score at its bar, the release check (ADR-1138); what was open and not blocking fixed
  before the release with no run after it (R258, R259, R262, R269 to R273, and R274 and R275 of their proof; ADR-1139).
- `check:review` green on 7f3bc3a9: unit 2988 of 2989 (snapshot-perf green alone); browser 570 of 571 (shipMarks1938's T3 green alone); the other stages
  green; 0 known red, 0 not known; no `WARNING historyTrack`. No sweep (ADR-1072). `bench -- G --gpu-only` PASS (T0 404.4 fps, T2
  154.7 fps).
- CHANGELOG entry; Batches 60–63, ADR-1151 to ADR-1209 and the log since release-2026-11-20 archived (ADR-918);
  `docs/replayProof.json` made again (ADR-1193).
