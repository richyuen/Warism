# Warism — Roadmap

What is still to do after `release-2026-11-03` (ADR-805, the user's decision). PLAN.md and
`docs/PLAN_DONE.md` are the frozen record of the build up to that release.

Rules:
- Work top-down. "continue" means the first unchecked item (PROMPT.md).
- Each item says what it is for, its acceptance test (`AT:` names a figure, its bar and the run that
  reads it, or the case that must hold; ADR-554), and the rules it adds to a checker, when it changes
  a sim rule (ADR-803, ADR-804).
- An item too big for one sitting is split into lettered parts (R3a, R3b), one level only.
- Tick it (`- [x]`) in the commit that finishes it, with one line under it: the evidence. That
  commit's subject starts with the item's id (`R225: …`), so `git log --grep '^R225:'` finds it; no
  follow-up commit names its hash (ADR-1155). Ticked items stay until the batch's release, then move to CHANGELOG.md.
- A flaw found in passing that this cycle did not cause is no item: it goes to "Found, for the user to pick" (ADR-1191).
- A batch ends with a critic run and a release tag (`release-<YYYY-MM-DD>`, PROMPT.md "Releases"; a
  second on one day takes a letter, `release-2026-11-03b`, ADR-820).

## Batch 60 — speed with no rule changed (the user's decision of 2026-11-26, from a profile of `release-2026-11-20`)

What the profile found that costs the game nothing: 25 years of seed 99 by system (`npm run sim -- --profile`), its
years 1 and 19 by function (an esbuild bundle, as the game is built), and Max in the page (`tools/diag/maxStalls.ts`).
Speed-ups only: every result bit for bit as before, the pin of seed 99 unchanged. Timings are paired arms run at once
on separate P-cores (a ratio, not an absolute figure).

- [x] R225 **A massing's refused formations are searched for again every day.** Year 19 of seed 99, at peace:
  `strategicAi` 2.10 of 2.66 ms a tick (0.93 the year before), 71 % of the year's time in `findPath` under `gather`,
  single ticks to 240 ms; at Max the date stood still ten times for 0.25 to 0.7 s and the year took 29.5 s, as long as
  the war-heavy first. Read from the code: R224's second ask replaces the one refused cell `asked()` keeps
  (`World.refusedOrders`), so a formation asked at two points is searched for at both again the next day (ADR-1150 meant
  one extra search per point a day). The memo keeps each refused cell: the same orders, by its own rule. AT: seed 99's
  year 19 from a year-18 save of HEAD ends at HEAD's hash (`2cbef30d`) with `strategicAi`'s mean a tick at most half of
  HEAD's (arms at once, swapped); a unit test red without it (a formation refused at two cells is searched for at
  neither when asked again); the pin unchanged.
  - Done: `asked()` keeps each cell refused to a standing formation (the last and up to 16 before it, `others` of
    `World.refusedOrders`), and `gather` keeps the regions its refused searches walked for the day's asks
    (`keepRegions`, PLAN 7.124, as the operational AI's plan does). The memo alone was not the half: of the year's
    5,743 searches 3,442 were refusals of formations on the march, which keep no memo (`strategicAi` 2.13 → 1.37 ms);
    the regions answer those. Year 19, arms at once and swapped: the hash `2cbef30d` on both; `strategicAi` 2.13 and
    2.11 → 0.57 and 0.56 ms a tick (0.27 of HEAD's), the tick 2.91 and 2.84 → 1.31 and 1.32, ticks over 50 ms 108 → 66.
    Three-nation worlds 91415, 91408 and 91413 × 12 years: every yearly hash the same (and their tick: no gain there).
    `refusedOrders.test`'s new case red on HEAD (6 searches for 0). The pin unchanged. No ADR (ADR-914: PLAN 1.42g's
    memo, PLAN 7.124's regions and ADR-1150's "one extra search per point a day" mended).
- [x] R226 **Max speed waits on a timer between its slices.** At Max the worker's next 12 ms slice is a `setTimeout(0)`
  (`src/worker/entry.ts`), which a browser holds 4 ms or more once timers nest: the page ran 290 to 363 ticks a second
  in seed 99's first two years, about 70 % of what the sim does alone. The next slice by a message to itself. AT:
  `tools/diag/maxStalls.ts 99 - 2` on HEAD's build and this one, each twice, interleaved: each year at least 12 % less
  wall time (a trial: 17 and 16 %), 59 fps or more; a spec at Max: a pause holds the date within 250 ms and a command
  given at Max is applied.
  - Done: ADR-1157. `entry.ts` posts itself a message for the next turn while the speed is Max; the 4 ms timer at a
    fixed speed and while paused. `maxStalls 99 - 2`, the build before and this one, each twice, interleaved: year 1
    31.2 and 31.2 s → 25.2 and 25.2 s (−19 %), year 2 24.2 and 24.1 → 20.1 and 20.1 s (−17 %); 59.5 to 60 fps.
    `maxLoop1938.spec.ts`: a command given at Max applied; a pause taken 3 to 6 ticks after the worker's tick was asked
    and the date held, 16 of 16 under eight workers. The 250 ms of this AT is not what the spec holds (ADR-1156: ticks
    and frames, not the wall): alone the pause was taken in 25 to 38 ms (12 runs); under eight workers two of sixteen
    read over 300 ms with 3 and 4 ticks run. The whole browser suite on the GPU: 551 of 551.
- [x] R227 **Fire records nobody draws.** Combat works out each shot's two element places and a record
  (`World.out.fires`) that the worker throws away unless the view draws elements (T1.5 and closer), and a headless
  run always. AT: with no reader (the headless runner; the worker while its subscription draws no elements) seed 99's
  first two years end at the same hash (`9e8dd1b1`) with combat's mean a tick at least 15 % under HEAD's (a trial: 22 %,
  the tick 3 %); with a reader the records of a war world's hours are HEAD's, number for number (a unit test); the
  specs of the fire drawn pass.
  - Done: ADR-1158. `FireLog.wanted`, set by the reader: the worker before each step as its subscription draws
    elements, `Sim.step` with no taker of its outputs, and the headless runner, the soak and the replay's build (not
    the sweeps' runner, as first committed: its `fleetsStand` reads the volleys, and `aiSweep3` was red without them;
    taken out the same day). While false `combat`, `navalCombat` and `bombardment` write no record and work out no place for one.
    Two years of seed 99 with no reader, arms at once and swapped: the hash `9e8dd1b1` on both, combat 0.390 and 0.382
    → 0.301 and 0.302 ms a tick (−22 %), the tick 2.41 and 2.34 → 2.31 and 2.29. With a reader, against the commit
    before (a scratch test run on both, not kept: a second pin): days 20, 70 and 179 of seed 99, three days each, the
    same 87,188, 104,891 and 14,119 records (ships' guns 656, torpedoes 319, a bombardment's 208 among them), the same
    hash of every number. `fireWanted1938.test.ts` (kept): with no reader no record is written and the state is the
    same; the worker asks for none at T0 and T1, for them at T2. The whole browser suite on the GPU, the gate's run:
    550 of 551 (`relationsTap1938`'s first test under eight workers, green alone: R232).
- [x] R228 **On the S map a sailing fleet's water point is searched for each hour.** `World.seaPoint` asks the fine
  mask on every call (`waterPoint`, `farPoint`), 16 × 16 pixels a cell on S against 8 × 8 on M: S ticks slower than M
  (2.63 against 2.31 ms over three years of seed 99, `farPoint` 28 % of S's time). Kept by cell, as `cellPoint` keeps
  the land's. AT: three years of seed 99 at S end at HEAD's hash (`83341f24`) and tick at or under M's in the same
  arms; `farPoint` under 2 % of S's sampled time; the pin unchanged.
  - Done: `World.seaPoint` keeps each coastal cell's point (for the mask as it is, `LandMask.version`, which
    `addIslet` counts up, and the map's looping), and `farPoint` reads the cell and the eight about it once and leaves a
    pixel that cannot win: the kept points alone left it at 4.5 % of S (each cell's first search, the land's too), now
    0.2 %. Three years of seed 99, arms at once and swapped. S: the hash `83341f24` on both, the tick 2.49 and 2.52 →
    1.56 and 1.58 ms (−37 %), movement 1.03 → 0.21, ticks over 16 ms 686 → 199. M: the hash `32ec3f7f` on both, 2.15
    and 2.14 → 2.07 and 2.11 ms. S a quarter under M (1.59 and 1.54 against 2.09 and 2.11, arms at once). `landMask.test`: the
    search's points are those of the search before on every cell of rough maps at 4, 8 and 16 px a cell, looping and
    not. `seaPointKept.test`: a point searched for once, and again after the mask or the looping changes.
    `worldTemplate.test` lists the kept points among the derived fields (not listed, its comparison printed the 16 MB
    mask they hold and its worker ran out of memory: R230). The pin unchanged. No ADR (a speed-up with no rule in
    it, as R220).
- [x] R229 **`fightSeen1938`'s Japan case times out waiting for a section that is never asked for again** (found by
  R227's run of the whole browser suite; red 1 of 3 on `d547cda1`, before this batch, and 3 of 3 and 2 of 2 on later
  builds, on the GPU). `settleAtZoom` (ADR-1156) waits for a section taken within 1 % of the camera's m/px. A paused
  view asks only when its subscription's key changes, and a flight's last stretch can end inside the key it last asked
  with: a section of 19.7 m/px under a camera at rest at 20, and no other would come. AT: the Japan and the Germany
  case 10 of 10 on the GPU; the whole browser suite green with it.
  - Done: `settleAtZoom` sends the view's own subscription again while the camera is at rest and the section's zoom is
    off (the worker answers with the section as it is). What the specs measure is unchanged. `fightSeen1938` both
    cases × 5: 10 of 10. The whole browser suite, the gate's run: 550 of 551, `relationsTap1938`'s first
    test red under eight workers and green alone (R232; written here at first as its boot's timeout, which was the
    run before). No ADR (ADR-914: ADR-1156's helper mended).
- [x] R230 **The gate calls a unit run green when a test file's worker crashed** (found by R228's first gate run).
  `worldTemplate.test.ts`'s worker ran out of memory (R228's own slip, mended there); vitest reported "1 error" and
  434 of 436 files with no test of that file red, and `npm run check` ran the one red test it had a name for again
  alone and ended green: the file's five tests never ran. `gateReview.test.ts` holds "a file red with no test red"
  and "a run failed with no red named", not a run with a red named and a file lost beside it. AT: a unit run that
  loses a file (a fixture whose worker exits) is red unless that file, run again alone, passes; `gateReview.test.ts`
  holds the case, and the same for a browser spec's worker.
  - Done (ADR-1159): vitest's report gives a lost file as passed, its tests 'pending' or none; the gate reads that as
    the file red (`vitestRed`), runs it again alone, and holds every red of that run against it (`again` kept only an
    id red in both runs: a lost file whose test fails alone would have ended green one step later). A run alone that
    fails with nothing named clears nothing. The browser side: Playwright fails the test a dying worker was running
    and runs the rest elsewhere; the gap was a worker that goes as it loads the file, whose later tests "did not run"
    and read `ok`: red by name now (`playwrightRed`). Held by each stage run for real on a fixture whose workers kill
    themselves, under the vitest and Playwright installed: five new tests, red on HEAD's reading (the unit stage
    there names no red at all). No false alarm on the whole unit suite's report (510 files) or the whole browser
    suite's (551 tests). One change the AT asked for: a run that lost a file and named nothing else was red as it
    stood, and is now red only if the file fails alone too. The nightly run's unit stage reads with the same code.
- [x] R231 **The gate calls a unit run green when vitest caught an error outside the tests beside a red test** (found
  by R230's fixtures). An unhandled rejection in a test file fails vitest's run ("Errors 1 error", exit 1) and leaves
  no trace in the JSON report the gate reads (the fixture's: 7 of 7 tests passed). With no red named the run is the
  stage's red; beside a test red by name that passes alone the gate ends green, as it did with R230's lost file. AT:
  a unit run with such an error beside a red that passes alone is red (by the file vitest says it came from, where it
  names one), unless that file's run alone is clean; `gateReview.test.ts` holds it with a fixture run for real.
  - Done (ADR-1160): vitest hands such errors to its reporters alone, and its JSON reporter leaves them out; the
    gate's vitest runs take a reporter of the gate's own beside it (`tools/gate/vitestErrors.ts`), which writes them
    to a file beside the report. An error with a test file to its name (an Error rejected or thrown while that file's
    worker runs; a lost worker, by the pool's words) is that file's red as a whole, run again alone and red unless
    that run is clean (`errorRed`). One with none is the run's own red, which no run alone clears:
    a rejection of a value that is no Error, and a worker that went as it started, whose file is in no report at all
    (R230's reading of the report's shape cannot see it). `gateReview.test.ts`: the shapes, and the unit stage run for
    real on two fixtures, each beside a test red in the first run alone: an error each time (red: the file) with one
    in the first run alone (run again, clean, not red); an error of no file (red: `stage:test`). On HEAD's reader both
    runs named nothing red. A run alone in which the file is red as a whole clears no red of it (`again`): read by
    its file, an error left in the run alone would have cleared a test red by name beside it (found in review before
    the push; a shape and a fourth file of the fixture hold it). R230's fixture holds the pool's wording: no
    `stage:test` among its reds. Healthy
    runs record no error: the whole unit suite with the reporter (510 files, 2,652 tests; two red by name, a timing
    test and `specRefs` on this item's own SPEC line before git knew the new file), the pin under the sweep config, a
    related run that reaches no test (both files written, nothing red).
    Looser in one case, as the AT has it: a run whose one fault was such an error was red as it stood, and is now
    judged by the file's run alone. Not seen: Linux (the nightly run's unit stage is the first run there), and the
    ten-year suite's whole report.
- [x] R232 **`relationsTap1938`'s first test is red in three of five runs of the whole browser suite** (read in R230's
  runs). "a phone: the first tap after a drag, and after a pinch, selects the nation tapped": after the pinch its
  `node` finds no nation's circle inside the graph, and the tap has nothing to aim at (line 74, `n` null). So in the
  gate's run of 2026-11-26 and both whole runs of 2026-11-27, under eight workers; green alone both times it was run so (14 of 14),
  so the gate passes it. Where it passes in the suite it takes 40 to 45 s. AT: the cause named from the trace of a
  red run; the test 20 of 20 with the suite running beside it, measuring what it measures now.
  - Done: the graph was opened before the year's statistics were in. They come a message behind the picture (0.1 s
    alone); under load the tap on Relations wins, the graph is laid out on the start's ties (65 nodes) and moved on
    to the year's from those places 30 ms later (73 nodes, 40 steps of the layout where a graph opened on the year's
    gets 300), and in that layout the test's pinch leaves two nations in view, both within the 30 px it keeps from
    the edge: none to tap. The spec waits for the statistics of the tick it stepped to, as `relations1938` does; its
    gestures, its picks and what it expects are as they were. Read from the traces of six red runs (the test eight
    times at once, 6 red of 8) against a green one: the same view at every step, the same 73 nations, other places
    from the first snapshot on. The order of the two messages is not in a trace: read from a copy of the test that
    logs them (four of eight at once opened on tick 0's statistics, each red), and forced on a quiet machine
    (Relations opened first, then the year stepped: red alone). With the wait: 8 of 8 eight at once, and 20 of 20
    with the whole suite beside it (the suite at its 8 workers, the 20 at 4 more: each 47 to 59 s, the last done
    seven minutes before the suite was). The suite's own copy, run after the 20 at the suite's own load, green too
    (42 s; the spec 14 of 14). The suite, twelve pages at once while the 20 ran: 550 of 551 (`heroes1938`'s T2 and T3
    test, run in that stretch, timed out a 60 s wait; green alone).
    No ADR (ADR-914: a spec's wait, as its neighbour has it). The worker is as it was: `step` is the tests' call alone.
- [x] R233 **A change of SPEC.md runs no test of it** (found by R231's whole unit run). `specRefs.test.ts` reads
  SPEC.md from the disk and no import reaches it, so the gate, sized by imports, runs nothing for a SPEC line, and a
  name that does not exist goes to `main`: R94a's `chromeCover1938`, red in the nightly run of 2026-11-16; R231's own
  line was red in its whole run until the new file was in git's index, which the checker reads. AT: a change of
  SPEC.md runs `specRefs.test.ts` in `npm run check` (`gate.test.ts` holds the plan), and a file SPEC cites counts
  as soon as it is in the working tree, added or not.
  - Done (ADR-1161): the test joins the gate's unit stage whenever a change can break a line of SPEC.md: SPEC.md
    itself, anything that is not a document (the test reads the tree's names and the code's words too: a file
    renamed or a name gone is a line's miss from the other side), a document gone from the disk (`touchesSpec`,
    `planUnit`). Documents alone with such a change run that test alone (`planGate`); other documents nothing, as
    before. The checker reads the working tree, a file added or not, less what is removed from the disk
    (`loadCorpus`). `gate.test.ts` and `specRefs.test.ts` hold it, four tests red on HEAD. Through the gate for
    real: SPEC.md alone citing a file that is not there: `test` alone, red twice, failed, the tree not recorded;
    the file made and not added: green; another document alone: nothing runs; `docs/PARITY.md` moved away: red.
    The test's file 1.63 → 2.03 s.
- [x] R234 **Two more specs open the relations graph a year on without the year's statistics** (found by R232).
  `relationsLabels1938.spec.ts` and `relationsNamed1938.spec.ts` step a year, wait for the picture's tick and open
  the graph, as `relationsTap1938`'s first test did. Under load the graph is then laid out on the start's ties and
  moved on (R232), so the labels they judge are of one layout or the other by the race. Both green so far. AT: each
  waits for the statistics of the tick it stepped to; eight at once each is green, and its graph's places are the
  same in every run (a digest of the nodes' places, as R232's probe read them).
  - Done: both wait for the statistics of the year before they open the graph, as R232's test does. Read by copies
    of the two specs that log the statistics' tick at the click and a digest of the nodes' places. With the wait: 28
    runs (20 eight at once, 8 two at once), the year's statistics in at every click, one layout a test in every
    run. On HEAD, eight at once: 12 of 20 runs had other places than those, in 6 of the 8 tests (the layout of a
    graph opened ahead of the year's statistics, as R232's forced order showed; the tick at the click does not tell
    them, it was the start's in all 20), and all 20 were green: the labels hold in either. The specs themselves
    eight at once: 8 of 8 and 12 of 12. No ADR (ADR-914: R232's wait).

## Batch 61 — what the user saw (reports of 2026-11-27 on)

- [x] R235 **The movement arrows mislead in the historical replay** (the user, with two pictures of 23 November 1939
  at Strasbourg, far and close: "I think the arrows are misleading here"). A bold arrow is an advance (R96: "only
  show arrows if a country is invading another country or pushing through a front"). On that day five German
  divisions stand in one cell on the Rhine, each under a bold arrow over it, and a French mountain division's points
  far into Germany, on a front the track holds until 10 May 1940: nothing is taken across it. AT: in the replay no
  bold arrow is drawn across a held front (23 November 1939 at Strasbourg at 1,000, 400 and 60 m/px; 4 September
  1939 there, while Poland is fought for; 5 April 1940 there, in the days of a stage elsewhere); the land fought for
  keeps its arrows (Poland that day, the West on 14 May 1940); a free game's advances are the same formations as
  before.
  - Done (ADR-1162): which marches are advances is asked of the world by the worker and sent with the snapshot
    (`FormationFlag.advancing`, `src/worker/advancing.ts`): the same marches, lines and reach as the view judged by,
    and of the land on a line one thing more, that the marcher may take it there today (`World.holdsLand`, by cell,
    as the territory system asks). Reproduced first: the replay (seed 1938) stepped to the day gives the user's two
    pictures, the same divisions by name. Of that day's 153 advances (the West 58, China 95) none can take a cell;
    three weeks on 147 of their formations are in the same cell. After: 153 → 0 that day; 4 September 1939 112 → 17,
    Germany's 7 and Poland's 10 in Poland, none in the West; 5 April 1940, in the days of Norway's stage, none (84 in
    the West with the hold asked of the two nations alone); 14 May 1940 186 → 92, 87 in the West. A free game
    (seed 99, days 120, 240, 365): 90, 25 and 73 advances, the same ids before and after. Held by `moveArrows.test.ts`,
    `advancing1938h.test.ts` (a held front with a stage: none across it, the taker's onto the stage's land alone) and
    `arrowsHeld1938h.spec.ts` (the replay on four days; pictures in `docs/evidence/R235/`). With France looked
    at, its orders across the front are still drawn faint, as any nation's are: R236's.
- [x] R236 **In the historical replay a march whose way crosses a held front stands at it until the hold ends** (found
  by R235). A march waits where its next step is onto an enemy's land until the territory system takes the cell
  (`waitsForFront`, PLAN 1.14), and across a front the track holds no cell is taken (`holdsLand`, R62f2): the
  formation stands with its order for as long as the hold lasts. On 23 November 1939 of the replay 153 marches go
  over a held foe's land (the West 58, China 95); three weeks on 147 of their formations are in the same cell, 145
  with the same order: five German divisions in one cell at Strasbourg, ordered 4 to 7 cells along their own front.
  The cause is read from the code and the lines of the orders, not yet from a run with the wait taken out. AT: the
  cause shown by such a run; on that day and three weeks on no land formation behind a held front has stood 7 days
  with one order whose way is over the held foe's land (it goes round by its own side's land, or the order ends);
  the replay's ten-year tests green, the pin unchanged.
  - Done (ADR-1163): the land of a foe whose front the track holds is closed to a nation's ways as a third
    nation's is (`passageOf`, by `World.holdsPlan`). A way goes round by its own side's land, or the order is
    refused; a march under way whose next step is onto such land is made again where it stands, or halts; in the
    days of a stage between the two the land is open as in any war. The cause by a run: from one save of 23
    November 1939, 155 marches wait at a front, the land ahead of all 155 held, and 21 days on 149 are in the same
    cell with the same order; the same save with the holds taken out, 11 stand so after five days, 4 after 21. Both
    rules by one probe from the replay's start, read as the checker reads (a week or more at a held front with one
    order): 23 November 147 → 0, 14 December 157 → 0; on five more days from 10 September 1939 to 9 May 1940, 98
    to 181 → 0. The day's land marches 269 → 141. Held by `heldFrontMarch1938h.test.ts` (four tests on a timeline
    of its own, three red before) and by the track's checker (`stand`: every day of the replay to 1991, no line on
    its own seed, no warning on seeds 1 to 5). The replay's ten-year tests green (ten files): Paris Germany's from
    10 June 1940 as before, 1,009 French cells on 22 June (936; the bar 500); 40 of the 44 map lines the same, four
    of control by 0.05 points at most; the China front 15.2 % at its start and a year on. The pin unchanged; a
    free game's hash the same by both rules. The tick: the replay's first eight years 1.94 → 1.76 ms, a free game
    the same (pairs at once). `arrowsHeld1938h.spec.ts` by hand, green; the Rhine that day in
    `docs/evidence/R236/`.
    Read on R237's and R238's code, which this item's measuring found and which came first: the probes and the
    checker ask between ticks. The AT's two days by its letter: from ground not the held foe's, none and none;
    on the held foe's own ground five British divisions by the Polish Corridor on 23 November and three on 14
    December still stand a week or more with one order. Ticked on the reading that "behind a held front" is on
    one's own side of it (ADR-1164, the user's decision: "Keep the tick"); those divisions are R239's.
- [x] R237 **A question asked of the historical track between two ticks changes the replay's course** (found by
  R236's probes: two runs of the replay under one rule stood on different hashes on 23 November 1939, one of them
  asking `holdsPlan` once a day). The track keeps the stages whose days of fighting are open in an hour
  (`Track.openStages`, R66d), made at the hour's first asking, of the events applied by then and of the men then in
  each stage's area (ADR-977). A tick's number is the coming hour's from the end of the tick before, so a question
  between two ticks makes the list before the hour's commands and events, and the hour's systems go by it: at a
  stage's own hour its land is fought for an hour more. Since R235 the worker asks at every picture (which marches
  are advances: `World.holdsLand`), so the replay in the page went by when its pictures were made: I4 (SPEC §2.6)
  broken for a world with a track, on `main` since R235. AT: the replay stepped through the worker with a picture a
  day stands on the plain run's hash on every marked day; a test red before; the plain run's own course unchanged
  (its hashes, and the ten-year tests' figures the nightly run's).
  - Done: the list is a tick's own: `step` begins by forgetting it (`Track.tickBegins`). The replay on its own seed
    to 23 November 1939, before: the plain run 1a5c4ff4 that day; through the worker's server with a picture of
    the world a day, another hash by day 300 and 58a39e70 that day; by `holdsLand` or `holdsPlan` alone, asked
    once a day, the plain run's hash to day 620 and another from day 650. After: each of them the plain run's hash
    on every marked day, the plain run's own as before, and so to 26 July 1953 (twelve marks). Held by
    `trackAsked1938h.test.ts`: two tests of the mechanism, red before (a stage's own hour; a stage's days with the
    taker's men gone within the tick), and four of I4 on a world with a track, on two seeds (the three questions of
    a hold after every tick; the worker's picture after every tick, 384 of them, each asking), green before too
    in that small world. No ADR (ADR-914: a mend of I4; it stands on ADR-974, ADR-977 and ADR-1162). What R235
    read of the replay in the page after its change (its spec's prints, its pictures) was of a page that asked;
    its spec holds bars, not those figures.
- [x] R238 **Within an hour the open stages are made before the hour's later events** (found by R237). The list of
  an hour's open stages is made at its first asking and kept for the hour. An arrival of the timeline's asks while
  the hour's events are applied (`forces`, R82b: whether its cell is the land of a stage open for its side), so the
  list is of the men and events up to that arrival: the arrivals and stages that follow in the same hour are not
  in it, and the hour's systems go by it. With the list made again after each event (kept by the events applied,
  as the holds' list is, R72b) the replay goes another way from 1944 on: its hash the same on 1 January 1944,
  another on 1 January 1945 and after. Measured so, on R237's code: the ten-year tests green, the 44 map lines
  and the figures of `historyMatch1938h` and `chinaFront1938h` the nightly run's to the last digit; of the ten
  free worlds after 1953 one meets its first war a day sooner (16 days for 17). AT: a test red before (two events
  of one hour, the list asked between them); the replay's ten-year tests green with their figures named; the pin
  unchanged.
  - Done: the track forgets the list after each event it applies (`Track.eventApplied`, in `applyDue`), as `step`
    does when a tick begins (R237): whoever asks next makes it of the hour so far, and the hour's systems of all
    its events. Held by `trackHourEvents1938h.test.ts`, two tests red before, each with an arrival that asks as
    Normandy's did (on land an enemy holds, its owner's at peace with the arrival's nation): a stage applied after
    it in the same hour (the hold must stand on the stage's land in that hour); forty divisions set down after it
    in an hour of a stage's days, Germany far outnumbered before them (the stage must be open by the men of the
    hour). The replay's course: the plain run's hash the same on every day of 1944 to 5 June and another from 6
    June, the hour of the D-Day arrivals (several `forces` events in one hour, the first of them asking). The
    ten-year tests on this code, green (ten files): the 44 map lines and every figure of `historyMatch1938h` and
    `chinaFront1938h` the nightly run's; the ten free worlds' days to a first war the same but one (16 for 17).
    The four browser specs of the replay by hand, 14 of 14. The pin unchanged. No ADR (ADR-914: a mend of
    ADR-974's "a stage not yet applied" and ADR-977's "this hour").
- [x] R239 **In the historical replay a formation on a held foe's own ground waits there until the hold ends** (found
  by R236). The land of a foe whose front the track holds is closed ground, and who stands on closed ground may
  walk on it and out of it (ADR-149): but each step to that foe's next cell waits for the front (PLAN 1.14), which
  no one moves. So a formation the hold found on the foe's ground stands with its order, as R236's marches did at
  the front. On the replay's own seed, in formation-days past a week (`TrackRun.stranded`, printed by
  `historyTrack1938h`): the United States' on the National Liberation Front's (Vietnam) 60,578, South Korea's
  there 882, the Philippines' there 588, French Indochina's there 100; the Soviet Union's on Germany's 1,754, the
  United Kingdom's on Germany's 451, Italy's on Germany's 108; Ceylon's on Japan's 773, Australia's there 112;
  Hungary's on the Soviet Union's 198, Germany's there 172, Slovakia's there 42; Liberia's on the NPFL's 142;
  Germany's on France's 113; the Khmer Rouge's on Cambodia's 4; Japan's on the United States' 2. The British are
  five divisions on German-held ground by the Polish Corridor on 23 November 1939 and three on 14 December (six on
  15 October, none by February), on land Poland's at the start but one: the hold of the West stands between them
  and the Germans from 3 September, Poland's fall left them behind its line, and its partition is a `transfer`,
  which sets no formation down as a stage does (R66c). How the others came to stand there is not read yet (a line
  the timeline drew over them, or ground walked onto in a stage's days). AT: each pair's cause read from a run; on
  the replay's own seed no formation waits `STAND_DAYS` on a held foe's own ground (`stranded` empty, the checker's
  `stand` rule without its exception: it walks out, or is set down on its own side's land); the replay's ten-year
  tests green, the pin unchanged.
  - Done (ADR-1166): at a day's first hour, after the hour's events, the track sets down every land formation that
    stands, or waits on a march, on the ground of a foe its nation holds a front with, no stage's days open between
    the two (`setDownLeft`): on the nearest land of its own or an ally's, two to a cell, as a stage's cut-off
    formations are (R66c); with none within 40 cells it is taken off, its men back to the pool. Left alone: a march
    that does not wait, one aboard, one a `forces` event keeps for its stage, a hero with no land in reach. Each
    pair's cause, from a run of R241's code to 1991 (539 episodes of 447 formations, 75,055 formation-days): the
    ground changed under 366 (a `transfer` sets nothing down: the Easter Offensive of 1 April 1972 under 330
    American formations, 157 of them gone before the armistice; Poland's partition under 7 British; France freed
    under 6 German; Liberia, the Sinai, Manchukuo's end); a hold closed over 99 on ground already the foe's (61
    Soviet on Germany's from 2 December 1941; Ceylon's and Australia's on Japan's; Hungary's and Slovakia's on the
    Soviet Union's); 30 Soviet arrivals on land Germany had taken; war come to 5 where they stood (Italy's on
    Germany's, October 1943); 39 walked onto it, 30 of them for a day. With the rule 121 formation-days, the longest
    5; set down 195, taken off 21 (the United States' on the NLF's ground 74 and none; the United Kingdom's on
    Germany's 5 and 10; Italy's on Germany's none and 6). The checker's `stand` without its exception, and a rule
    `left` beside it (no formation in one cell of a held foe's ground at two days' first hours running, nor on that
    ground seven days running in whatever cells): no line on the own seed to 1991, no warning on seeds 1 to 4, one
    on seed 5 (R243); with the rule switched off both tell the British by the Corridor within 790 days. Held by `trackLeft1938h.test.ts`, seven tests red before (land ceded at hours 0, 1 and
    23; a stage's days and their end; an ally's land; none in reach; those left alone). The replay's ten-year tests
    green (ten files): Paris Germany's from 14 June 1940 (10 June), 766 French cells on 22 June (1,009; the bar
    500), 9,401 Soviet cells after 1 December 1941 (11,020; the bar 6,000), the Soviet army 4,365k (4,005k); 39 of
    the 44 map lines the same, five of control inside their bars; the China front and the free worlds as before.
    The course is the same to 28 September 1939 and another from 1 October; the look alone changes nothing (19
    marked days to 1991). The pin unchanged; a free game the same hash and tick. The replay's tick 1.78 → 1.90 ms
    over its first eight years, five sixths of it the land combat of 1943 and 1944 in this course; the look itself
    0.002 ms a tick. The replay's five browser specs by hand, 15 of 15. The census's bars kept on the own seed (both
    near 20 of 25 large land fronts; both engaged 11 for 14, R66d's bar 9; Uranus engaged at its hour; D-Day 101 of
    200 samples) and, with the rule, on 37701 and 38701. Left, R243: guests on a front fought beside them (Germany's
    and Romania's on Finland's land in 1944) are set down a cell back each morning as the Soviet Union takes the
    cell they stood on: five days running at the most on the own seed, seven on seed 5.
- [x] R243 **In the replay a guest on an ally's front that is fought falls back a cell a day, held off from the foe
  that takes it** (found by R239; to be done by the rule the user chose on 2026-11-27, "Yes try it", and first of
  the open items, "Yes, R243 first": ADR-1167). A hold is between two nations wherever they stand (ADR-929). The
  Finnish front's hold ends on 9 June 1944 and the Soviet Union fights Finland freely to the armistice of 19
  September, taking its land cell by cell;
  the Eastern Front's hold (Germany, Italy, Romania, Hungary against the Soviet Union) stands to May 1945. So
  German and Romanian formations on Finland's land neither fight for the cell they stand on nor leave it. Since
  R239 the track sets such a formation down on Finland's next cell at the day's first hour, and that cell is taken
  by 08:00 the same day (read hour by hour, 20 to 22 August 1944: a German and a Romanian formation; a Finnish one
  the same on Germany's land on 18 November 1941, before the Eastern Front's hold). On the replay's own seed five
  days running at the most; on seed 5 a Romanian formation seven days running to 22 August 1944 (`WARNING
  historyTrack`: `left`). The rule to try, the small version of ADR-1167's cure: a formation on the land of an ally
  in its war is held, or not, as that ally is against the foe it faces there (where it stands decides, not whose
  it is). So a German on Finland's land fights the Soviet Union beside Finland from 9 June 1944, and one on an
  ally's frozen front is frozen there, its own nation's front free or not. ADR-1167 lists what the item settles,
  and first of all whether a cell still goes to the foe under a guest that defends it (territory asks by the cells'
  holders: if it does, opening combat alone is not enough, and the guest counts for its host there or retreats as
  its host's formations do); then: combat asks by the formations' nations and has their cells; planning and ways
  ask by the pair; R239's look and the checker's `left` must not take a guest out of its fight. AT: a test
  red before (a guest on an ally's land whose front with a foe is free, its own nation held off from that foe: it
  fights for the cell beside its ally; one on an ally's frozen front does not, its own nation's front free); on
  the replay's six seeds no `left` or `stand` line and no warning (seed 5's gone); the replay's ten-year tests
  green, their figures named against R239's run (kept in `.cache/r239/r239_all.log.txt`, or run again on R239's
  commit); the census's bars on
  seeds 1938, 37701 and 38701 (both engaged at 9 large land fronts or more on the own seed, Uranus engaged at its
  hour, D-Day in a third of its samples, the Sixth Army near Stalingrad); the tick logged; the pin unchanged. If a
  bar is missed: a BLOCKERS entry, and the choice back to the user (park R243, or ADR-1167's full cure).
  - Done (ADR-1168): in a fight a formation is taken for the holder of the ground it stands on, where that holder is
    an ally in its war with the foe (`World.standsFor`, asked by combat's pairing): on an ally's fought front it
    fights, on an ally's frozen front it does not. And in the hour a cell is taken by fighting, each formation on it
    that is held off from its taker is set down as the day's look sets down (`Track.groundTaken`, R239's set-down
    called by the territory system): a guest falls back with its host's line. Read first: a guest's men count for
    its host in territory already, and the cell falls all the same; a host's own formation stays on a lost cell and
    fights on; the ally's land alone left the hop (26 set-downs of Germany's on the Soviet Union's ground for 29).
    The lost cell took three attempts. A guest of its host's front while that host's land was the nearest behind it
    (40 cells) held every bar of the replay, and stood a week in no fight behind the foe's line on seeds 3 and 5 (up
    to 22 cells behind; 208 formation-days on seed 3). With the host's land beside it, the same on the own seed and
    seeds 2 and 3: its planner's march waits before a Soviet cell. Set down at the flip, no formation is on the
    foe's ground after the hour its cell fell. Found by the review before the push: that set-down, R239's look and
    the checker all passed a formation over while a stage's days were open for its two nations anywhere, so German
    guests stood on cells Finland lost in the days of a Soviet stage a front away (37 formation-days on the own
    seed, 81 on seed 5, seven mornings running at the most); a stage's days are now asked by the formation's own
    cell (`World.holdsAt`), and those are none and 3 single mornings. After, on the own seed to 1991: the look's
    set-downs of Germany's on the Soviet Union's ground 29 → 1; Romania's 5 → none, Finland's 2 → none; 113 in the
    hour a cell fell, five German formations on Finland's front on 39 days from 21 June to 18 September 1944, each
    onto Finland's land. The checker (`left` at its first wording again: found two mornings running on a held foe's
    ground, in whatever cells; a rule `guest` for the fight both ways, red on R239's combat): no line on the own
    seed, no warning on seeds 1 to 5. Held by `trackGuest1938h.test.ts`, 36 tests on two seeds, 34 red before (the
    hour, the foe's side of the line, alone or beside a host's formation, one guest or three, a stage's days there
    and elsewhere, a puppet host, no land in reach swept). The replay's
    ten-year tests green (ten files): Paris from 14 June 1940 and 766 French cells on 22 June as before (the course
    is R239's to 1940), 10,249 Soviet cells after 1 December 1941 (9,401; the bar 6,000), the Soviet army 4,006k
    (4,365k); 40 of the 44 map lines the same, four of control inside their bars (1 December 1941 right 95.5 → 96.4
    %, astray 0.35 → 0.48 %); the China front as before; one free world's first war on day 11 for 15. The census on
    1938, 37701 and 38701: both near 18 of 23, 20 of 23 and 19 of 24 large land fronts; both engaged 12 on each (the
    bar 9 on the own seed; 11 before); Uranus engaged at its hour on all three; D-Day 174, 133 and 126 of 200
    samples (the bar 67); the Sixth Army near Stalingrad, 14 formations and 161k. The tick: the replay's first eight
    years 1.90 → 1.79 ms, a free game the same on the same hash (pairs at once, masks swapped). The pin unchanged.
    The replay's five browser specs by hand, 15 of 15. What the rule costs the other way: South Africa's and four
    more nations' formations on Kenya's and the Sudan's held fronts no longer fight Italy (1,739 formation-days in
    contact, 1940 to 1942), and marches waiting at such lines are 6,711 formation-days for 2,524 (R244). Filed:
    R244, R245.
- [x] R240 **In the replay a God Mode march across a held front is refused for the wrong reason, and ends the replay
  all the same** (found by R236's review). A command applied while the replay runs ends it (R62j), and
  `moveFormation` counts as applied whether or not its order is given (a refused order is told by `MoveRejected`).
  Before R236 a march ordered across a held front was given, and the replay it ended left it free to go. Since
  R236 the order is judged by the hold that its own command is about to end: refused as `NoRoute` ("there is no
  way by land that keeps off the ground of nations outside its wars", which the held foe is not), the formation
  stays, the replay ends; the same order given again is carried out. Read on a timeline of its own (Germany and
  Poland held, a German division ordered onto Poland's land three cells off): `MoveRejected` with `NoRoute`,
  `CommandApplied`, `TrackEnded` by intervention, the division standing; before R236 `CommandApplied`,
  `TrackEnded`, the division on the march. AT: such an order is carried out by the world its command sets free, as
  before R236, or is refused with a reason that names the hold and leaves the replay running; a test sends the
  command across a held front, and across a nation outside the war, where today's reason is the right one.
  - Done (ADR-1169), the first way: an order's command ends the track once its own refusals are past and before the
    order is judged (`applyCommand`'s `intervene`), so it is judged by the world the end sets free: no hold, the
    occupations the track excused given back, a war whose hold outlives the timeline at peace. Every order kind (a
    march or a sailing, a wing's mission or rebase, a paradrop); a command refused ends nothing; the timeline's own
    `redeploy` keeps the holds and ends nothing. Held by `trackOrder1938h.test.ts`, 15 tests, 13 red before: on two
    fronts (Germany on Poland, seed 1938; Japan on China, seed 5) a march onto the held foe's land 1, 3 and 8 cells
    past the front, 6 hours to 5 days in, standing and in the middle of a step, its nation named and not, by a tick
    and by `applyNow` (84 and 108 cases): `TrackEnded`, then the order given over the foe's land; several in one hour;
    across a nation outside the war `NoRoute`, the right reason there, after the end; a fleet's, a wing's and a
    paradrop's refusals after it; the guards ending nothing; and on Germany and Poland a `redeploy` refused with the
    track running on, a stage's days, a hold that outlives the timeline (refused by its white peace), ground given
    back (a march, a rebase, a paradrop onto it refused at once). `trackIntervention1938h.test.ts` lists a march and a
    wing's mission too. In the page an order is the played nation's, and taking a nation ends the track first: the
    case is a command sent by the sim's API (the critic's probes, the tests). The replay's course the same (its hash
    on 1 January 1939, 1940 and 1941 by both codes); the pin unchanged; nothing drawn changes, no browser spec.
- [x] R241 **At a far zoom the arrows cross far into the enemy's land; close up they stay in their own** (the user,
  2026-11-27, of the report R235 took up: "The issue was that the arrows in far zoom looked like they crossed far
  into enemy territory, but at close zoom it looked like it was in held territory for the French divisions"). An
  arrow is drawn along the first 70 to 136 px of its march's line at every zoom (ADR-1074), a bold one never under
  26 px (R96), and the line of a march on land is straight from the formation to its target: the same arrow is a
  few km inside its own cell at 60 m/px and 100 km past the front at 1,000. The user's own scene has no arrow since
  R235 and R236 (the Rhine was a held front); on a front fought for it reads the same way. AT: on the replay's 14
  May 1940 in the West and in a free game (seed 99, day 120), at 60, 150, 400 and 1,000 m/px no bold arrow lies more
  than a cell and a half past the front; at 2,500 and 5,000 m/px, where a cell is under an arrow's least length,
  none further past it than that length; the faint arrows of a nation looked at lie on its own side; a spec red
  before; the frame budgets kept.
  - Done (ADR-1165): an advance's arrow ends at the cell its march presses on, the first of its route that an enemy
    holds and it may take: where it will wait (PLAN 1.14). The worker finds it by the route (`pressesAt`) and sends
    it with the snapshot (`front`). Which march is an advance is asked of the route too, no longer of the line: on
    14 May 1940, of Germany's 30 advances in the West by the line, 14 were marches along its own side of the front
    and 6 not yet within reach. A march behind the lines is drawn as far as its own side goes (`ownSideLength`).
    By `arrowReach1938h.spec.ts`, red before in ten places, the part of a bold arrow past the front, median and
    most, in cells, before → after: the West at 400 m/px 0.49 and 2.16 → 0.52 and 0.87; at 1,000 1.66 and 5.16 →
    0.67 and 1.33 (more than a cell and a half past: 13 of 23 arrows → none of 27); at 2,500 3.32 and 13.23 → 2.56
    and 3.32; at 5,000 6.15 and 23.91 → 5.88 and 6.64. The free game at 1,000 m/px 2.11 and 4.15 → 0.82 and 1.47
    (14 of 21 → none of 22); at 5,000 6.30 and 22.91 → 5.88 and 6.64. Faint arrows over an enemy's land at 5,000
    m/px: 0.51 and 3.32 cells at the most → none. Past 1,000 m/px a cell is smaller than the least length (26 px
    are 3.3 cells at 2,500 m/px, 6.6 at 5,000): there an arrow is that sign, R96's, and no longer. Held too by
    `moveArrows.test.ts` (the route's rule, case for case with the line's it replaces) and `advancing1938h.test.ts`
    (a march over its own land whose line lies over a corner of the enemy's is no advance; the line's rule said
    one). The worker's question 0.06 ms a snapshot as before; `npm run bench -- G` PASS (T0 402 fps, T2 151 fps).
    `orderLines1938.spec.ts` and `arrowsHeld1938h.spec.ts` by hand, green. The first's guard that the arrows
    are on the names' canvas (the points of their middle lines there, 21 an arrow) is more than 20 where it was
    more than 50: at 1,500 m/px that war's 12 advances in view were 3 arrows, its 11 are 2. The advancing
    formations in view that are in no arrow at all: 1 to 3 on three scenes before, none to 6 after (R242).
    Pictures before and after at 1,000 and 400 m/px in `docs/evidence/R241/`.
- [x] R244a **In the replay a guest's march at an ally's frozen line is drawn as an advance, and stands there for
  months** (found after R243, `.cache/r243/arrows244.ts`; split from R244 and taken before R242 by the user's
  decision, "Yes, do the arrows first": ADR-1170). A bold arrow is an advance, a march onto land it may take today
  (R235, ADR-1162), and the worker asks it of the march's own nation (`advancing.ts`: `World.holdsLand(nation,
  holder, cell)`). The territory system takes a cell for the holder of a cell beside it, at war with the cell's
  holder and not held off from it there, the men of the nations fighting beside that holder counted for it
  (`territory.ts`: `holdsLand(an, d, c)`, `Wars.together`). For a guest the two differ: a South African division on
  the Sudan's land, its nation free against Italy and the Sudan's front with Italy held, presses on an Italian cell
  that no holder beside it may take. On the replay's own seed to 9 February 1942, the marches on an ally's land
  before a foe's cell, the ally's front with it held and the marcher's own free, counted at each day's first hour,
  in a fight or not: on R243's code 3,568 formation-days, every one flagged as an advance and none onto a cell the
  holder of its ground may take (East Africa 3,476: South Africa's, the Raj's, the Belgian Congo's, Palestine's,
  Transjordan's and Southern Rhodesia's on the Sudan's and Kenya's lines; Germany's on Finland's before the Soviet
  Union's in 1941, 92); on R239's code 1,979 (East Africa 1,414; Germany's, Italy's and Romania's on Finland's in
  the autumn of 1941, 565), each flagged too. The rule is R235's; R243's course changed how often it is met. The
  other way round, a guest of a nation held off from a foe, on an ally's fought front, presses on a cell its host
  takes, and is no advance. AT: a test red before (a march on an ally's frozen line, its nation free, is no advance;
  one on an ally's fought front, its nation held off, is one; a host's own march and a march with no hold as
  before); the checker a rule `arrows` (no formation flagged as an advance onto a cell that no holder beside it on
  its side may take, the timeline holding it), red on R243's code on the own seed, no line on the six seeds; a free
  game's advances the same formations as before (seed 99, days 120, 240 and 365); the replay's course and the pin
  unchanged; the arrows' specs green by hand; the frame budgets kept.
  - Done (ADR-1171): asked as the territory system takes a cell (`advancing.ts`, `mayTake`): by each holder of a
    cell beside it (`frontNeighbours`) at war with its holder that the march's men count for (its own nation, or one
    beside it: `Wars.together`), not held off from it there; where no cell of its side touches it (a landing), by its
    own nation as before. The worker alone. Held by `advancing1938h.test.ts`, six tests more on two seeds, four red
    before (a guest at an ally's held line, its nation free, no advance, the cell its foe's two holds' hours on; one
    at an ally's fought front, its nation held off, an advance, the cell taken for its host; the hosts' own marches,
    and with no hold, as before); the checker's `arrows`, red on R243's code on the own seed by day 1,020, no line on
    the six seeds to 1991. The replay to 1991 on the own seed: formation-days on an advance 26,468 → 19,242, no
    longer 7,302 (East Africa 7,058; Ceylon's before Japan's 124; Germany's on Finland's held front in 1941 120), now
    76 (Germany's on Finland's fought front in 1944 55); its course R243's. A free game the same advances (seed 99,
    94, 26 and 72). `arrowsHeld1938h.spec.ts` on 1 January 1941: the guests' 6 marches at the Sudan's and Kenya's
    lines, 6 drawn advancing before and 4 bold arrows in each of four views, none after (pictures before and after
    in `docs/evidence/R244a/`); `arrowReach1938h` and `orderLines1938` green by hand. The worker's question 0.03 to
    0.19 ms a call over every formation, at most 0.03 more; `npm run bench -- G` PASS (T0 174.4 fps, T2 82.5; the code
    before it 172.7 and 81.3 in the same sitting). The pin unchanged.
- [x] R244c **A guest's march that comes to the foe's cell corner-wise is drawn as an advance still** (found after
  R244a's push by its own probe, `.cache/r244a/leak.ts`; the arrows, first by the user's decision: ADR-1170). R244a
  asks whether a march may take the cell it presses on of the holders of the cells beside it on the march's side
  (`mayTake`), and where no cell of its side touches that cell, of the march's own nation, as R235 did (for a landing
  from the sea). A route steps corner-wise too (8-way, no corner cut): from a cell of its side's to a foe's cell that
  touches none of its side's. On the own seed Finland's divisions on German-held ground before the Soviet Union's,
  pressing from a German cell, are drawn advancing on 34 formation-days from 1 August to 12 September 1944 (Germany's
  front with the Soviet Union held, Finland's free); no other of R244's marches is, to October 1944. The checker's
  `arrows` asks the same way and passes them over. AT: where no cell of its side touches the cell, asked of the holder
  of the cell its route presses from when that holder is of its side (its own nation, or one beside it), else of its
  own nation (a landing); a test red before (a guest's march corner-wise from its host's held land; a landing as
  before); the checker's `arrows` asked the same way, red on R244a's code on the own seed, no line on the six seeds; a
  free game's advances the same; the replay's course and the pin unchanged.
  - Done (ADR-1172): `pressesAt` gives its `takes` the route's cell before the one pressed on, and `mayTake` asks its
    holder where it is of the march's side, else the march's own nation (`advancing.ts`; the worker alone). Held by
    `advancing1938h.test.ts`, ten tests more on two seeds, six red before both ways (a Polish guest at a corner of
    Czechoslovakia's held land flagged, a Czechoslovak one at a corner of Poland's fought land not; 1 and 3 cells in;
    each of the border's three corners), with the cells as the territory system has them (Poland's corner cell taken
    for Poland, Czechoslovakia's not, the guest waiting before it); four green before and after (no hold; a march from
    the foe's own land, asked of its own nation: "a landing", which in the run is always that, none comes from a cell
    nobody holds); `moveArrows.test.ts` one more. The checker's `arrows` asked the same way: on R244a's worker a line
    at the first hour of 1 August 1944 (Finland's), on R244c's none to day 2,480; the six seeds to the track's end no
    line, no warning (658 s). The replay's own seed to 1991: formation-days on an advance 19,242 → 19,222 (no longer
    40, Finland's on German ground, its cells never taken; now 16, Germany's on Finnish ground at Finland's free front,
    its cells taken by no one before the armistice of 19 September gave them back to Finland, and 4, Britain's on
    Poland's free front in its last two days); its course R244a's (six marked hashes).
    A free game the same advances (seed 99: 94, 26, 72). In the page on 8 August 1944, Finland's bold arrows 3 → 2 at
    1,000 m/px, 1 → 0 at 400 and 150 (pictures in `docs/evidence/R244c/`). The worker's question 0.017 to 0.096 ms a
    call over every formation, at most 0.003 more; `npm run bench -- G` PASS (T0 398.5 fps, T2 154.8).
    `arrowsHeld1938h`, `arrowReach1938h` and `orderLines1938` green by hand. The pin unchanged.
- [x] R242 **An advance whose arrow is cut away by one it would cross has no arrow** (found by R241's review). An
  arrow that would cross another of its nation stops before it (`cutAtCrossing`), and one left shorter than
  `ARROW_SHORTEST_PX` is not drawn: its formations are in no arrow, and their men in no arrow's width. Counted on
  three scenes, the advancing formations well inside the view that are in no bold arrow: Germany on Poland in a
  free game (seed 1938, hours 48 and 96) none or 1 of 11 to 21 at 300 to 1,500 m/px, 5 of 37 at 4,000; the West on
  14 May 1940 1 of 60 at 1,000 m/px, 1 of 31 at 400, 6 of 60 at 1,500, 2 of 60 at 2,500 (before R241: 2 of 71, 3 of
  48, 3 of 71, 3 of 71). AT: on those scenes at those zooms every advancing formation in view is in a bold arrow
  (one cut away joins the arrow that cuts it, its men in that arrow's width); the frame budgets kept.
  - Done (ADR-1173): an advance's arrow cut so short is drawn as one with the arrow that cut it (`crossingCut` says
    which), its marches that arrow's and its men in that arrow's width, the arrow along its way as it was laid; a march
    behind the lines so cut is drawn nowhere, as before (ADR-1075). Read first on HEAD (`.cache/r242/count.spec.ts`; the
    draw's layout run again on what the view draws from gave the page's arrows in every view): every advance in view in
    no bold arrow was cut away so, each by one arrow. HEAD's counts are not the item's, which were read on R241's code
    (64 advances that day; HEAD has 135): Germany on Poland 1 of 6 to 22 at 600 to 4,000 m/px at hour 48, 5 of 37 at
    4,000 at hour 96; the West 11 of 82 at 400 m/px, 4, 2 and 4 of 131 at 1,000, 1,500 and 2,500, 18 of 135 at 5,000;
    seed 99's day 120 1 of 52 at 2,500 and 4 of 64 at 5,000. After, none on any of them at 60 to 5,000 m/px, with
    nothing and with a nation looked at, and each bold arrow's men and width its formations'. In the 22 views read the
    25 joins' formations stand within 10 px of the side of the arrow they join, or on it; those arrows up to 2.1 px
    wider; of the 4 px gap of an arrow cut before one that grew after, 0.21 px taken at the most. Held by
    `moveArrows.test.ts` (six tests, four red on HEAD's drawing), `orderLines1938.spec.ts` (red on HEAD at hour 24,
    1,500 m/px; 1,000 and 300 m/px added) and `arrowReach1938h.spec.ts` (red on HEAD in twelve places; 1,500 m/px
    added), both by `tests/e2e/arrowsInView.ts`; `arrowsHeld1938h` green by hand. Pictures before and after in
    `docs/evidence/R242/` (the West at 400 m/px: a German, a French and a British arrow wider by 2.1, 0.8 and 2.1 px).
    `npm run bench -- G` PASS (T0 402.3 fps, T2 151.2; draw cpu p50 1.60 and 5.50 ms).
- [x] R245 **In the replay a stage's days are open to one war's side alone: the Americans stand outside France's
  stage of September 1944** (found by R243's probe; ADR-1168). A stage's days lift a hold for its taker's side and
  their foes (`Track.fightOpen`, R66d), and its side is the taker or a nation on its side of one war's record
  (`Wars.sameSide`). The United States' war with Germany is a record of its own (11 December 1941, ADR-934), with
  neither France nor the United Kingdom in it; the two are on one side only by the war with Japan. So in the days of
  a French stage (France freed, 15 September 1944: from the 8th) British formations in its area fight the Germans
  and American ones beside them do not. Read at a day's first hour on the own seed: on R239's course 33
  formation-days of American formations on British-held ground in contact with German ones, 8 to 15 September 1944;
  since R243 those on British-held ground fight as the United Kingdom does (27 on its course), and those on their
  own ground or France's still do not (not counted yet). AT: counted on the six seeds, no formation of a nation at
  war with a stage's foe beside its taker (`Wars.together`) stands in the stage's area in its days in contact with
  that foe and out of the fight; a test red before; the replay's ten-year tests green, D-Day's bar (a third of its
  samples) on seeds 1938, 37701 and 38701; the pin unchanged.
  - Done (ADR-1174): in a stage's days, in its area, a nation at war with a foe of the stage's taker, in whatever war,
    and not with the taker, fights that foe there (`Track.fightOpen`); the fight alone: its land, plans and ways, and
    what it has on the foe's ground (`World.holdsGround`, asked apart now), are as before. `Wars.together` by the letter
    asks for one side of one record and leaves the item's own case out: read as at war with the foe and not with the
    taker. Counted first, on HEAD at each day's first hour, six seeds to 1991: no formation is held off so in an open
    stage (R243 had closed the replay's case: the Americans there stand on British-held ground, for the United Kingdom);
    the 110 to 537 formation-days a seed it finds are the taker's own side's in stages ADR-977 keeps shut. Not blind:
    asked by the two nations, as before R243, the own seed reads 27 formation-days of Americans, 8 to 15 September 1944.
    Put there by hand on 9 September 1944, an American division beside a German one was in the fight 0 hours of 6 on
    France's cell, on a cell of its own and on Germany's, 6 on a British one; now 6 on each. Held by
    `trackBeside1938h.test.ts` (18 tests, 15 red before: the war's record, the hour, the ground, the company, the ids'
    order and the seed swept) and the checker's `stage`, green on its six seeds to 1991 with no line and no warning; on
    R239's combat and the old rule it tells the Americans of September 1944 and no one else. The replay's course is
    HEAD's, hash for hash, on seeds 1938 and 1 to 5 to 1991 and on 37701 and 38701 to July 1945, the new clause opening
    none in any hour: the ten-year figures and D-Day's bar are HEAD's. First built with one question for the fight and
    the ground, seeds 3 and 5 left that course (a Bulgarian division left five days behind the German line, unsupplied):
    hence the two. The tick on the same hash 1.79 → 1.83 and 1.81 → 1.79 ms (two pairs of runs and a third by system), combat 0.395
    → 0.397. The pin unchanged. Filed: R246, R247 (ADR-1175).
- [x] R246a **In the replay the British and American armies, and much of Germany's, stand in the Arctic from 1941 to 1945**
  (found by R245's count; ADR-1175). The ring of "Svalbard and Jan Mayen, held by the Allies" (the timeline's `transfer`
  of 10 June 1940, R62g1, and its return of 8 May 1945) is the box from 10° W to 35° E and 70.5° to 82° N. It takes the
  1,653 land cells of Svalbard, the 6 of Jan Mayen, and 116 of Norway's mainland: Finnmark's coast with the North Cape,
  a land border of the United Kingdom's with Germany, where the AI sends its armies and the hold of 25 June 1940 ("no
  land front between Germany and Britain") keeps them, idle, to D-Day. Read on the yearly starts of the own seed, the
  formations in the box of northern Norway (cells 1120–1200 by 90–130, `.cache/r245/svalbard.ts`), 1941 to 1945: British
  19 of 19, 47 of 48, 71 of 71, 90 of 90 (769k men) and 93 of 100; American 65 of 109 (1943), 121 of 127 (1,352k) and 130
  of 163; German 12 of 194, 37 of 223, 37 of 79, 37 of 70 (366k of 540k) and 38 of 66. On 9 May 1945 130 American and 94
  British formations are sent home from Norway. R62g2 read Britain's 765 cells in northern Norway in June 1941 as a
  landing (ADR-932): perhaps this border, not read. Pictures of 1 January 1944 in `docs/evidence/R246/`: no army in
  Britain, France or the west of Germany. The likely mend, the same in both events: an L that keeps north of
  73.5° N east of the Greenwich meridian. AT: both rings take Svalbard's 1,653 cells and Jan Mayen's 6 and none of the
  mainland's (a test of the timeline, red before); on the own seed's yearly starts of 1941 to 1945 at most a tenth of
  the British and of the American land formations stand in that box, and where they stand is named; the replay's
  ten-year tests green with their figures, D-Day's bar (a third of its samples) on seeds 1938, 37701 and 38701, the
  fronts' census at its bars; the checker's six seeds; the pin unchanged. (R246 as filed; R246b split from it, ADR-1176.)
  - Done (the ring of ADR-931 mended, no rule and no event added): an L in both events, north of 73.5° N east of the
    Greenwich meridian. It takes the 1,659 cells the timeline's own maps of 1 July 1940 and 1 June 1945 draw, and none of
    the mainland's 116; the birth of 8 May 1945 has all 3,181 of the mainland's cells in its ring. A ring, not province
    codes: 39 of Svalbard's cells have none and Jan Mayen's 6 are coded as Nordland's. Held by
    `trackSvalbard1938h.test.ts` (both red before: 116 mainland cells, the North Cape British). In the AT's box on the
    rebuilt starts of 1941 to 1945: none of 16, 20, 45, 64 and 76 British formations, none of 72, 93, 100, 122 and 156
    American (Soviet ones alone, at Petsamo, in 1941 and 1945). On eight seeds (1938, 1 to 5, 37701, 38701), each day of
    the 1,792 from 11 June 1940 to 7 May 1945: no cell of Norway's mainland held by anyone but Germany, none British
    beside a German one; no British or American formation in the Arctic on any quarter's first day. Where they stand
    (own seed): the British in East Africa from 1940 (16 of 16 at the start of 1941), in 1944 25 of 64 in French
    Somaliland (199k of 449k men), 13 in Britain (90k), 10 in the Sudan; in 1945 15 in France; the Americans at home to
    1942, then in Borneo (20 of 100 at the start of 1943, 42 of 122 in 1944, 444k of 1,352k men) and 74 at home, 29 of
    them in Alaska; in 1945 49 in Borneo and 60 in New Guinea of 156. Those piles are not this ring's: R246b, R248. The
    match: owners right on 1 July 1940 98.0 → 98.5 % ("ENG for GER 106" was in its list since R62g1), the land held a
    little less (1 December 1941 96.4 → 95.0 % right, its bar 90: East Africa, R246b). Paris from 14 June 1940 and 766
    French cells on the 22nd, as before; 10,111 Soviet cells after the stage of 1 December 1941 (10,249; bar 6,000); the
    Soviet army 3,781k on 1 November 1942 (4,006k; bar 2,000k). The replay's ten-year tests green, the checker on six
    seeds with no line and no warning. The census on 1938, 37701 and 38701: large land fronts with both sides near 21 of
    25, 19 of 24, 20 of 25 (18 of 23, 20 of 23, 19 of 24; bar two thirds), both engaged 16, 13, 11 (12 each; bar 9), D-Day
    168, 154 and 105 of 200 samples (174, 133, 126; bar 67), Uranus 26, 27, 23 of 28. The replay's five browser specs
    green by hand. The tick on the replay's eight years 1.84 → 1.63 and 1.77 → 1.73 ms (a pair at once, cores swapped;
    another course). Pictures before and after in `docs/evidence/R246/`.
- [x] R246c **In the replay formations at sea for a land their army is taken from land there days later and hold it for
  years** (found by R246b's read; ADR-1178; done before R246b, which stands on it). A `withdraw` takes the land formations
  standing in its ring. One aboard a transport bound for that land sails on, lands after the surrender and takes the cell
  it stands on. With East Africa's army taken on 19 May 1941 (R246b's draft) Axis boats at sea that hour still land at
  Assab (own seed, 3 Italian formations and 4 German) and Berbera (seeds 2 and 4, German), and 39 to 50 British formations
  stand round the one cell, to November 1942 or December 1943, with or without a hold between Italy and Britain. In the
  replay as it stands the case is Corregidor's (6 May 1942): of the timeline's 53 withdraws, on eight seeds (1938, 1 to 5,
  37701, 38701; `.cache/r246/bound.ts`), it alone has boats bound for its ring in its hour, 2, 3, 2, 2 and 3 American
  divisions on seeds 1, 2, 3, 37701 and 38701. On four of the five they land on Mindanao, and the United States holds 249
  to 251 of the stage's 785 cells from then on. AT: on those eight seeds no formation at sea in the hour of its nation's
  `withdraw` comes ashore from that voyage on the land of the ring; the own seed's course, with no such boat, hash for
  hash R246a's; a test red before that sweeps the hours out at sea, the hour of the day, the army captured or withdrawn and
  the men aboard on two seeds; a checker rule, red on R246a's code; the checker's six seeds; the census at its bars and
  D-Day's on 37701 and 38701; the pin unchanged.
  - Done (a rule of the event's, ADR-1178): a `withdraw` turns back its nation's formations at sea for the ring's land.
    Their transports sail for the nearest port of their nation's off it, and they go ashore where those stand next, as a
    landing thrown back does. Held by `trackBoats1938h.test.ts` (6 tests, 4 red on R246a's code, its two controls green
    before and after: a boat bound beside the ring, another nation's boat bound into it). The checker's new rule, `boats`,
    reads the landings: on R246a's code it tells the Americans of 6 May 1942 on seeds 2, 3, 37701 and 38701 (day 1602) and
    nothing on seed 1, whose boats do not land; with the rule no line on seeds 1938 and 1 to 5 to 1991 and on 37701 and
    38701 to day 1660. The own seed: 24 marked days of 1 July 1940 to 1 September 1945 and the end of the 2nd (3a885d5e),
    hash for hash R246a's. The census on 37701 and 38701: large land fronts with both sides near 22 of 24 and 19 of 25 (19
    of 24 and 20 of 25; bar two thirds), both engaged 12 and 10 (13 and 11; bar 9), D-Day 125 and 122 of 200 samples (154
    and 105; bar 67), Uranus 27 and 27 of 28 (27 and 23). On those five seeds the Philippines are Japan's whole; the
    Americans who turned back go to Burma on four of them (R248). The pin unchanged.
- [x] R246b **In the replay Italy's army of East Africa is not taken in May 1941: with the British army there (R246a) Italy
  has Eritrea, and on some seeds Somalia, to September 1943** (found by R246a's read; ADR-1176). The timeline gives
  Ethiopia back on 5 May 1941 and Eritrea and Somalia to Britain's hands on the 19th (ADR-932), takes no army there, and
  no hold keeps Italy and Britain apart on land before 4 November 1942: what stands behind the new line fights on. With
  the British army in the Arctic the Empire's few divisions still had all but 34 cells by September. With it there, and
  German divisions (10, 66k men, on 19 May on the own seed; how they come is not read), Italy holds of East Africa's land
  (32–52° E, 3° S–19° N; `.cache/r246/eastafrica.ts`) on 1 December 1941 1,046, 34, 1,844, 34, 1,518 and 34 cells on seeds
  1938 and 1 to 5 (34, 34, 289, 34, 34, 34 on R245's course), on 14 May 1943 406, 34, 1,728, 34, 1,728 and 34 (34 on each).
  On the own seed that is Eritrea to September 1943 and British Somaliland to early 1942, and the British army stands
  round it: 41 of its formations (255k men) in East Africa on 4 November 1942, 25 of 64 idle in French Somaliland from
  1943 to April 1945. And on both courses the rings leave Italy strips: from 1941 30 cells of Ethiopia's Gambela salient
  (33.1–34.4° E, 7.0–8.4° N) and 4 at its south (39.5° E, 3.5° N), from September 1943 84 at Cape Guardafui (49.0–51.2° E,
  9.6–11.9° N), 8 by Assab and 1 at 36.5° E, 14.8° N; 43 of the 127 are Italy's to 1991 ("ITA for ETH 42" in the match), and
  14 formations of the Empire (74k men) stood at the Gambela strip at the start of 1942, part of what R244b counts. The
  likely mend, the timeline's: the Axis's formations in Italian East Africa taken on 19 May 1941 (Amba Alagi), as at
  Tunis and Messina; the rings drawn over the strips. AT: on seeds 1938 and 1 to 5 Italy and Germany hold at most 10 cells
  of East Africa on 1 December 1941, 4 November 1942 and 14 May 1943 and none on 10 September 1943; "ITA for ETH" gone from
  the match; a test of the timeline red before; on the own seed's starts of 1942 to 1945 where the British stand is named;
  the replay's ten-year tests green with their figures, D-Day's bar on the three seeds, the census at its bars; the
  checker's six seeds; the pin unchanged.
  - Done (the timeline's alone, on R246c; three events added, no hold): on 19 May 1941 a `withdraw` takes Italy's
    formations in East Africa (Amba Alagi, `captured`), one sends Germany's home, an `occupy` gives Britain British
    Somaliland back; Eritrea's and Somalia's rings (of 1941, 1943, 1950 and 1952) take each colony whole; Ethiopia's
    birth names its land by country. Held by `trackEastAfrica1938h.test.ts` (4 tests, all red before): Italy's 4,615
    cells there against the map of 1 June 1941, drawn apart from the events (3,008 Ethiopia's, 1,607 Italy's in
    Britain's hands; four have no province, which the map does not name); the army taken, its men lost, the Germans' in
    the pool, the British there still; British Somaliland back; whole after 1943, 1950 and 1952. On eight seeds (1938, 1
    to 5, 37701, 38701) no cell of East Africa is Italy's or Germany's on 20 May, 1 June and 1 December 1941, 4 November
    1942, 14 May and 10 September 1943 (`stands.ts`, `eastafrica.ts`; bars 10 and none). "ITA for ETH" is gone from the
    match; two coast cells of Somalia stay Italy's after 1960 (43 before: R249). Where the British stand on the own
    seed's starts: 1942 7 of 23 formations (74k of 161k men) in British Somaliland, 5 in the Sudan, 3 in Sarawak, 7 at
    sea; 1943 21 of 28 (180k of 254k) in Borneo and at Hong Kong, 5 in East Africa; 1944 28 of 37 (249k of 340k) in
    Borneo and at Hong Kong, 4 at home, none in East Africa; 1945 41 of 58 (388k of 519k) in Borneo and at Hong Kong, 6
    in France. That pile is R248's, and this item made it larger: ADR-1177. The ten-year tests green, the checker on six
    seeds with no line and no warning: Paris from 14 June 1940 and 766 French cells on the 22nd, as before; 10,863
    Soviet cells after the stage of 1 December 1941 (10,111; bar 6,000); the Soviet army 4,123k on 1 November 1942
    (3,781k; bar 2,000k); owners right on the six maps of 1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5, 98.0, 97.6 %
    (98.5, 97.8, 97.9, 98.2, 97.7, 97.1), the land held right 97.7, 97.4, 97.0, 95.0, 94.6, 93.5 % (97.7, 96.6, 95.0,
    96.0, 96.4, 96.0; bar 90): better to 1941 by East Africa, worse from 1942 by Borneo. The census on 1938, 37701 and
    38701: large land fronts with both sides near 18, 19, 19 of 24 (21 of 25, 22 of 24, 19 of 25 before; bar two
    thirds), both engaged 13, 14, 13 (16, 12, 10; bar 9), D-Day 143, 163 and 176 of 200 samples (168, 125, 122; bar 67),
    Uranus 27, 27, 26 of 28. The replay's five browser specs green by hand. The tick on the replay's eight years 1.67 →
    1.66 and 1.60 → 1.78 ms (a pair at once, cores swapped; another course). Pictures in `docs/evidence/R246/`
    (`*-R246b.png`): the Horn on 1 January 1942 and 1944 with no strip of Italy's, Borneo on 1 January 1944.
- [x] R247 **In the replay the American army leaves Europe in September 1944** (found by R245's count; ADR-1175). The 12
  American divisions in France (120k men) are sent home overseas from 15 to 17 September 1944 as the ground becomes
  France's (`FormationSentHome`), and from the 18th to 10 May 1945 no American formation stands in Western Europe
  (`.cache/r245/yanks.ts`). An idle formation on ground foreign to it is sent home at 00:00, and ground is foreign that
  is not its bloc's, a foe's or a nation's of its side in one war's record (`foreignTo`, `Wars.sameSide`): the United
  States' war with Germany and France's are two records, so they are strangers there, as they were in R245. The own seed
  to 1954 has no other case of a formation sent home from the ground of a nation fighting the same foe (`sent.ts`); six
  American ones left Italy's ground so on 14 September 1943, Italy not yet at war with Germany. First the read: which
  cure. The rules that ask `sameSide` of ground (`foreignTo`, the land and supply rules beside it); or the timeline's
  records (a `war` event that names beside whom it is fought: the United States of one side with the United Kingdom from
  1941 and with France from 13 November 1942, no new pair at war). Joining the United States into France's war would put
  Romania, Hungary, Bulgaria and Croatia at war with the United Kingdom too. AT: on the own seed and seeds 1 and 2 no land
  formation of a nation at war with Germany is sent home from the ground of another nation at war with Germany (12 on the
  own seed today); American formations stand in Western Europe (36° to 56° N, 10° W to 15° E) on the first of each month
  from October 1944 to May 1945 (none today); a test red before; a checker rule of the cure's; the replay's ten-year
  tests green with their figures, D-Day's bar on the three seeds; the checker's six seeds; the pin unchanged. (The figures
  above are of R245's course. R246a moved it from June 1940: 18 American formations, 204k men, stand in France on 1
  September 1944 and none on 1 October; R246b again from May 1941: read again when it starts.)
  - Done (a word of the timeline's records, ADR-1179): a `war` event may name beside whom it is fought (`beside`); the two
    sides are partners (`Wars.sameSide`), no pair more is at war, and in a stage the taker's side stays one war's record's
    (`Wars.inOneWar`). The United States' war with Germany (11 December 1941) and the Kingdom of Italy's (13 October 1943)
    are fought beside the United Kingdom's, with France's in it. Read again on R246b's course (`.cache/r247/homes.ts`, from
    the war records, to 1991): sent home from the ground of a nation with a foe of their own are Americans alone, from
    France 19, 15, 17, 20, 15 and 15 (seeds 1938 and 1 to 5), from Morocco 2 and 1 (seeds 2 and 4), from Italy 3, 6 and 2
    (seeds 2 to 4); now none, on any of the six. On the first of each month from October 1944 to May 1945 American
    formations stand in the AT's box on each: 19 (193k men) on the own seed, 16, 16, 41, 28 and 16 (178k, 178k, 462k, 270k,
    165k) on seeds 1 to 5, supply 1.00; none on any before. They stand and are fed, and they are idle: those of France in
    Normandy, none in a fight, none east of 1° E until the end of April, 4 to 10 on the march to 3.7° E on 1 May; 22 of
    seed 3's and 12 of seed 4's in Algeria (R252). Held by `trackOneSide1938h.test.ts` (11 tests, all red before), by the
    linked record among the records of `trackBeside1938h.test.ts` (27 tests, 18 before) and by `territory.test.ts`; the
    checker's `home` tells France's on R246b's code on all six seeds, Morocco's on two, Italy's on three and no other
    line. By the call site on four seeds to September 1945 no cell changes hands by the link (ADR-1179). The course is
    R246b's, day for day, to 25 January 1943 (own seed, seed 1) and 30 December 1942 (seed 2). The ten-year tests green,
    the checker on six seeds with no line and no warning: Paris from 14 June 1940 and 766 French cells on the 22nd, 10,863
    Soviet cells after the stage of 1 December 1941 (bar 6,000), the Soviet army 4,123k on 1 November 1942 (bar 2,000k), all
    as before; owners right on the six maps of 1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5, 98.0, 97.6 %, the land held
    right 97.7, 97.4, 97.0, 95.0, 94.6, 93.5 % (as before; bar 90); the match's own count of Americans in Western Europe 19
    on each of the eight days. The census on 1938, 37701 and 38701: large land fronts with both sides near 17, 20, 21 of 24
    (18, 19, 19 before; bar two thirds), both engaged 14, 13, 12 (13, 14, 13; bar 9), D-Day 154, 166 and 77 of 200 samples
    (143, 163, 176; bar 67; on 38701 the Germans keep 50k of 85k men, 19k of 86k before), Uranus 27, 27, 26 of 28
    (27, 27, 26). The replay's five browser specs green by hand (15 passed). The tick on the replay's eight years
    1.78 → 1.69 and 1.68 → 1.81 ms (a pair at once, cores swapped; another course). Pictures in `docs/evidence/R247/` of 1
    January 1945, before and after. Filed: R250, R251, R252 (ADR-1180).
- [x] R248a **In the replay a foothold the AI makes in Asia before 22 July 1942 stays to 1945, and the American and the
  British army mass at it** (found by R246a's read; ADR-1177). Japan's stages of 1942 take the Indies (9 March) and the
  Philippines (6 May, the Americans in their ring taken); landings the AI makes before and after them are not undone,
  and the hold of 22 July 1942 ("The Pacific: the timeline's stages") freezes the line they reached. The planner masses
  the armies at it. By seed on 22 July 1942 on R246b's course (`.cache/r246/pacific.ts`; cells of land that is not its
  holder's by the start of 1938): the own seed 953 of Borneo American and 14 British; seeds 1 to 5 Burma 342 American,
  Borneo 962 British, 387 British, 935 British, 943 American; 37701 Borneo 604 British and Burma 3 American; 38701
  Borneo 846 British. On the own seed on 1 January 1944 86 of 124 American formations (942k of 1,383k men) stand in
  Borneo, and 28 of 37 British (249k of 340k) there and at Hong Kong, none of them in a fight; in 1945 118 of 157 in the
  Indies and Sarawak, and 41 of 58. On R246a's course it was 170 cells and 42 of 122 American (the British in French
  Somaliland); on R245's none on the own seed and seed 4, the Philippines (225 to 251 cells) on 1, 2, 3 and 5; R246c
  took the Philippines' away, and its Americans went to Burma on four seeds. The likely mend, the timeline's: on the
  hold's day the land of the Indies, British Borneo, the Philippines and Burma held as the map of 1 November 1942 draws
  it, the formations on it withdrawn. AT: on seeds 1938 and 1 to 5 neither the United States nor the United Kingdom
  holds a cell of Borneo, Java, Sumatra, the Philippines or Burma that the map of 1 November 1942 gives Japan, from 23
  July 1942 to 1 January 1944; on the own seed's starts of 1943 and 1944 at most a tenth of the American and of the
  British formations stand there, and where they stand is named; the land held right on 1 November 1942, 5 June 1944 and
  1 June 1945 at least R246a's (96.0, 96.4, 96.0 %; 95.0, 94.6, 93.5 now); a test of the timeline red before; the
  replay's ten-year tests green with their figures, D-Day's bar, the census at its bars; the checker's six seeds; the
  pin unchanged. (R248 as filed; R248b found by its checker rule, R248c split from it: ADR-1182.)
  - Done (the timeline's data, no rule of the sim; ADR-1182, which has the roots and the variants read): Hong Kong's
    garrison taken on 25 December 1941; on 9 March 1942 the allies in the Indies and Borneo sent home and the stage over
    all of Borneo, whoever holds or owns it; the Americans of Burma with the rest on 20 May; the Pacific's hold from 20
    May and not 22 July; New Guinea's front held from 9 March; Hong Kong Japan's on the maps of 1942, 1944 and June
    1945. On the eight seeds (1938, 1 to 5, 37701, 38701), each day from 23 July 1942 to 1 January 1944, no cell of the
    AT's land is the United States' or the United Kingdom's (529 days of 529 before, 340 to 1,176 cells, on 1938 and 1
    to 5), and on 1 January 1943 and 1944 no formation of theirs stands there (89 of 124 American and 28 of 37 British
    in Borneo on the own seed in 1944, 107 of 128 in Burma on seed 1). Where they stand, the own seed, Americans: 1943
    106 (1,173k men), some 60 on the march across Canada, 15 at sea, 10 at Chittagong, 6 in New Guinea; 1944 118
    (1,274k), 52 in Canada, 22 at Chittagong (217k), 18 in Algeria, 15 in New Guinea; British: 1943 20 (229k), 14 in
    East Africa, 5 at Gibraltar; 1944 23 (259k), 8 in the Fezzan, 7 at London, 3 at Chittagong, 2 in Chad. So the pile
    in Borneo is gone, and a part of it stands at Chittagong before a front of the Raj's that the timeline holds: 10 to
    39 American formations of 114 to 125 on the six seeds on 1 January 1944 and 22 to 72 on 1 June, carried by the
    ferry, as before (28 on seed 4 before): R253, put to the user (ADR-1180). Held by `trackAsia1938h.test.ts` (8 tests,
    red before) and by the checker's new rule `taken`: on R247's timeline it tells the footholds, Hong Kong and Canton
    on all six seeds and no other line (to day 1,680), and Suez's on all eight to 1991 (R248b); on the file no line on
    eight seeds to 1991. The ten-year tests green (682 s), the checker on six seeds with no line and no warning: Paris
    from 14 June 1940 and 766 French cells on the 22nd, 10,863 Soviet cells after the stage of 1 December 1941 (bar
    6,000), as before; the Soviet army 3,932k on 1 November 1942 (4,123k; bar 2,000k); owners right on the six maps of
    1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5, 98.0, 97.6 %, as before; the land held right 97.7, 97.4, 97.0,
    97.3, 97.3, 97.2 % (the last three 95.0, 94.6, 93.5 before; the AT 96.0, 96.4, 96.0). The census on 1938, 37701 and
    38701: large land fronts with both sides near 20 of 23, 20 of 23, 20 of 24 (17, 20, 21 of 24 before; bar two
    thirds), both engaged at the hour 11, 8, 10 (14, 13, 12; bar 9 on the own seed), D-Day 175, 126 and 143 of 200
    samples (154, 166, 77; bar 67), Uranus 27, 26, 24 of 28 (27, 27, 26). On eight seeds, with the windows' samples:
    near 19.8 of 23.5 on the mean (19.6 of 23.6), engaged at the hour 10.9 (13.4), samples with both in a fight 307
    (326), D-Day 102 to 175 (77 to 170); the fall is of four stages (ADR-1182), one of them Ichigo's at Changsha, 8
    seeds of 8 at the hour before and 2 now: R248c. American formations in Western Europe on the first of each month
    from October 1944 to May 1945 (R247's AT): 15 on the own seed (160k men, 19 before), 17, 18, 26, 16 and 16 on seeds
    1 to 5, supply 1.00. The replay's five browser specs green by hand (15 passed). The tick on the replay's eight years
    1.79 → 1.77 and 1.65 → 1.65 ms by core (a pair at once, cores swapped; another course). Pictures in `docs/evidence/R248/` of
    1 January 1944, before and after: Borneo, Hong Kong, Burma with Chittagong's stack.
- [x] R248b **In the replay Egypt has back a part of the Sinai and Port Said through the ceasefire of 1956** (found by
  the checker rule R248 brings, `taken`; ADR-1181). The timeline gives Israel the Sinai on 2 November 1956 and Britain
  Port Said on the 6th, and holds the fronts from the ceasefire of the 7th; in the days between Egypt's army walks back
  over a part of both and has it through the hold. AT: on eight seeds (1938, 1 to 5, 37701, 38701) no cell of the two
  stages' land is Egypt's from the hour after the ceasefire's events, Port Said's to 22 December 1956 and the Sinai's to 8
  March 1957; a test of the timeline red before; the checker's six seeds; the map of 1 December 1956 no lower.
  - Done (the timeline's data, no rule of the sim): an hour after the hold of 7 November 1956 the rings of the two stages
    again (`occupy`, with no note), and on 22 December Britain and France out of the war (`leave`). Read hour by hour
    (`.cache/r248/suezprobe.ts`, `taken3.ts`), each of the eight seeds alike: before, Egypt's 4 formations walk back over 23
    of the Sinai's 194 cells from 3 to 6 November and both of Port Said's on the 6th, theirs to 8 March 1957 and 22
    December; now 194 are Israel's and 2 Britain's from 02:00 on 7 November, and no cell Egypt's to those dates. With the two
    stages alone a boat under way for Port Said landed there in January and February 1957 on seeds 2 and 4: hence the
    `leave`. Held by `trackSuez1938h.test.ts` (2 tests, red before). The map of 1 December 1956: 99.1 % of the land that
    moved held right, as before, 99.79 % of the whole (99.78). The checker's six seeds and the ten-year tests: R248a, whose
    events were in the file they ran on.
- [x] R248c **In the replay Japan's 11th Army no longer fights for Changsha in June 1944** (found by R248a's census;
  ADR-1182 decision 8; R248a's own, ADR-1176's reasoning: a batch does not close on what its item changed for the
  worse). The timeline sets down four Japanese divisions at Yueyang on 8 June 1944 and four Chinese at Changsha
  (ADR-976), 134 km apart, and the stage's days open on the 11th. On R247's course the four marched south from that day
  for the beachhead at Hong Kong (targets 114.2,22.8 and 113.3,22.3) and met the Chinese on the way: in a fight at the
  stage's hour on 8 seeds of 8, 72 of 224 samples of the window. Hong Kong is Japan's now, and they go to the front in
  Henan, or stand by the lake: 2 seeds of 8, 23 samples. Not read: why neither side goes for the other across 50 km
  while the window is open. Drafts, read on the eight seeds (`.cache/r248/chread.py`): an objective of Japan's at
  Changsha changes nothing; the army set down at 28.6° N (the Laodao, where it stood in fact by 8 June) 7 of 8 and 139
  samples, 2 of 28 on seed 5; at 28.75° N 5 of 8 and 104. AT: on the eight seeds in a fight at the hour on at least 7
  and at least 72 samples in all, the place swept (four or more within 40 km) and each figure named; a test of the
  timeline red before; the census on 1938, 37701 and 38701 at its bars and D-Day's; the replay's ten-year tests green
  with their figures; the checker's six seeds; the pin unchanged.
  - Done (the timeline's data, no rule of the sim; ADR-1183, which has the trace and the variants read): two of the
    four Japanese divisions arrive at Yueyang on 8 June, and two, the 34th and the 58th, on 14 June at 113.05° E 28.4°
    N, 23 km from the garrison at Changsha (the day they closed on the city, in fact; it fell on the 18th); the
    garrison stays in the city to the stage's hour. Why neither side went for the other: an attacking sector's target
    is the enemy cell nearest its centre, so the four at Yueyang took the cells round their landing place, unfed, and
    China's planner sent three of the garrison's four to Henan at 18:00 on the 11th, the day the window opened (the
    own seed; on seed 5 two leave by the 14th): where they met they met by chance. The place, swept, on the eight
    seeds (1938, 1 to 5, 37701, 38701), eight places within 40 km of the city on 14 June, the seeds in a fight at the
    hour and the samples of 224: in contact with the garrison (six places, up to 23 km) 8 and 130 each, out of contact
    (28.45 and 28.55° N) 3 and 43, 4 and 49. With the file itself 8 seeds of 8 and 130 samples (2 and 23 before, 8 and
    72 on R247's course; the AT 7 and 72). Held by `trackChangsha1938h.test.ts` (3 tests, two red before). The census
    on 1938, 37701 and 38701: large land fronts with both sides near 19 of 23, 18 of 23, 18 of 24 (bar two thirds),
    both engaged at the hour 12, 10, 12 (bar 9 on the own seed), D-Day 180, 118 and 124 of 200 samples (bar 67),
    Uranus 27, 26, 24 of 28; on the eight, with the windows' samples, near 19.3 of 23.5 on the mean (19.8 before),
    engaged 12.8 (10.9), samples with both in a fight 326 (307; 326 on R247's). The ten-year tests green (702 s), the
    checker on six seeds with no line and no warning; the match: Paris from 14 June 1940 and 766 French cells on the
    22nd, 10,863 Soviet cells after the stage of 1 December 1941, the Soviet army 3,932k on 1 November 1942, owners
    right on the six maps of 1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5, 98.0, 97.6 % and the land held right
    97.7, 97.4, 97.0, 97.3, 97.3, 97.2 %, each as before. American formations in Western Europe on the first of each
    month from October 1944 to May 1945 on the own seed: 15. The replay's five browser specs green by hand (15
    passed). Pictures in `docs/evidence/R248c/` of 16 June 1944, before and after.
- [x] R253a **In the replay boats that go aboard in the hour of a `withdraw` sail on for the land it leaves** (found
  by R253's proof: the checker's `taken`, on seed 1 of its course). A `withdraw` turns back its nation's boats at sea
  for the land (R246c, ADR-1178) in its hour, 00:00, and the AI gives its orders in that hour after it, the land its
  side's until the stage an hour later: a nation whose invasion turn falls on the day ships more there. Two American
  divisions went aboard at Samoa for Java on 9 March 1942, in the hour the Indies were left, landed on it on 1 April,
  and with two more after them held 220 cells of Japan's stage from the hold of 20 May to 1945. AT: a division that
  goes aboard in the withdraw's hour, after it, turns back in the next and comes ashore off the land, and another
  nation's sails on (a test, red before); the checker's `boats` has those; where the rule decides on the eight seeds
  is named; the pin unchanged.
  - Done (a mend of ADR-1178's rule, so no ADR of its own): `turnBackLate` (`src/sim/track.ts`): in the hour after a
    withdraw's, before that hour's events, its nation's boats are looked for again. Held by `trackBoats1938h.test.ts`
    (four new tests on two seeds, two of them red before: two divisions aboard at the hour's end, captured or
    withdrawn, the land taken an hour or a day later, turn back in the next hour and come ashore on Italy's own land
    off it; Germany's, aboard in that hour too, lands where it was bound; one that goes aboard an hour later sails
    on). The checker's `boats` has the formations that go aboard in the hour. Where it decides, on the eight seeds
    (1938, 1 to 5, 37701, 38701) to 1951, past the timeline's last withdraw: nowhere on this course (R248c's), hash
    for hash at five dates each with and without it, so the ten-year tests' figures are R248c's; on R253's course on
    seed 1 alone, the two at Samoa, where without it the checker's `boats` fires on day 1551 and `taken` on day 1600,
    and with it neither.
- [x] R253 **In the replay the armies are shipped to, and raised at, fronts the timeline holds** (found by R248a's read;
  ADR-1180). American formations at Chittagong, before the Raj's line with Japan in Burma, held from 20 May 1942 to
  1945: 22, 10, 10, 39, 24 and 21 of 114 to 125 on 1 January 1944 (seeds 1938 and 1 to 5), 33 (347k men), 22, 22, 72
  (814k), 33 and 36 of 122 to 131 on 1 June, none in a fight; every one came by sea (`.cache/r248/arrive.ts`, the own
  seed and seed 3). British at Gibraltar 17, 26, 21, 32, 28 and 20 of 50 to 71 on 1 January 1945, every one raised
  there; Americans in Samoa raised there (41 and 38), and others on the march by land across Canada to Nome (31 there on
  seed 1 in 1944). From the code and not traced: the ferry's front is the nation's own cells, else its allies', beside
  any foe, held or not (`invasionAi`, `planFerry`; ADR-617), where the operational planner passes a partner's held front
  by (ADR-971). Where a new division is raised was not read. The likely mend, the sim's while the timeline steers: a
  frozen front (`frozenFront`; not the Phoney War's) is no front to ship to or to raise for, so an army waits at home
  until its stage; a trace of both choices first. AT: on seeds 1938 and 1
  to 5 at most a tenth of the American and of the British formations stand within 150 km of Chittagong and of Gibraltar
  on 1 January and 1 June 1944 and 1 January 1945, and where they stand is named; a test red before; a checker rule; the
  replay's ten-year tests green with their figures, D-Day's bar, the census at its bars; the checker's six seeds; the
  tick; the pin unchanged.
  - Done (ADR-1184, which has the trace and the variants): while the track steers, a front it holds is none to ship
    to, to raise for or to want transports for. Traced first (R248c's course, eight seeds together): 302 American
    formations shipped to the Raj's frozen front, 308 to their own frozen one in New Guinea and 146 to Australia's, 98
    and 46 to Tunisia's, and the free army on the march to the ports; the British raised at Gibraltar, 274 Americans
    in Samoa and 87 Germans at Tarvisio and in Epirus for fronts over the sea. An ally's front is passed by where the
    timeline holds the two or has frozen the nation's own with that foe, but for one hold of both from their war's
    first day (the Phoney War); a nation's own frozen front is none to ship to, and one to raise for only where a city
    of its own reaches it by land and lies nearer than home (Japan's in Korea). Held by `trackShips1938h.test.ts` (17
    tests, 12 red before), by the checker's new rules `ships` and `raises` (lines on all six seeds before, none now to
    1991) and by `historyMatch1938h` (the piles). Within 150 km of Chittagong no American or British formation and of
    Gibraltar none, at the three dates, on the eight seeds (1938, 1 to 5, 37701, 38701; the AT a tenth). Where they
    stand: the Americans at home, 110 to 113 of 120 to 125 on 1 January 1944, 119 or 120 of 127 to 134 on 1 June, 130
    to 132 of 155 to 159 on 1 January 1945 (at Washington 91 to 96, 99 to 102 and 111 to 115), in Alaska 6 to 11, in
    Samoa and Hawaii 2 to 4, in Western Europe the timeline's 15 from October 1944; none in Canada, India or the
    Mediterranean. The British in England, 35 to 53 of 39 to 64, 45 to 63 of 49 to 74 and 59 to 77 of 70 to 91; in
    southern Libya 2 to 6, up to 5 each at 20° N 22° E and in Oman, 3 at Kuwait or Basra, 3 to 7 in Normandy in 1945.
    The census on sixteen seeds (1938, 1 to 13, 37701, 38701): large land fronts 24.3 a seed, with both sides near
    19.9, engaged at the hour 14.0, samples with both in a fight 364 (23.5, 19.4, 12.5 and 319 before); no seed under
    a bar: near at least two thirds on each, D-Day 104 of 200 samples the least (bar 67); the own seed 21 of 25, 15
    engaged (bar 9), D-Day 127, Uranus 24 of 28; 37701 19 of 24, 12, 163, 27; 38701 19 of 24, 15, 159, 27. The
    ten-year tests green (717 s), the checker on six seeds with no line and no warning; the match, R248c's figures in
    brackets: Paris from 15 June 1940 (the 14th) and 895 French cells on the 22nd (766), 10,462 Soviet cells after the
    stage of 1 December 1941 (10,863), the Soviet army 3,656k on 1 November 1942 (3,932k); owners right on the six
    maps of 1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5, 98.0, 97.6 % and the land held right 97.7, 97.4, 97.0,
    97.3, 97.3, 97.2 %, the twelve as before. American formations in Western Europe on the first of each month from
    October 1944 to May 1945 on the own seed: 15. The tick: by core 1.795 to 1.713 and 1.646 to 1.600 ms over the
    replay's eight years (the pair at once, the cores swapped; another course). The replay's five browser specs green
    by hand (15 passed). Pictures in `docs/evidence/R253/`, before and after: North America and Chittagong on 1
    January 1944, Gibraltar on 1 January 1945. Left: no American army in the Pacific, Tunisia or Italy (R254, parked).
- [x] R252b **In the replay boats land on a coast the timeline has closed to their nation since they sailed** (found
  by R252a's proof). Britain's front with Germany is frozen on 25 June 1940, with the ferry of that month at sea for
  ports that are Germany's by then. On R253's course a Canadian division lands at Le Havre on 1 July, or two Indian
  ones on the 5th, on seven seeds of sixteen (1938, 1, 4, 6, 8, 9, 12); the cell is Vichy's again and they are sent
  home (R253a's read). On the draft of R252a a beach in the Low Countries stays the lander's to 1944 on three seeds of
  sixteen: on the own seed one Canadian cell by Amsterdam, at which 115 of 178 German formations stand on 5 June 1944.
  AT: boats bound for a foe's cell that the timeline holds their nation off from turn back (a test, red before),
  others sail on; a checker rule, with lines on the own seed before and none after on the six; the replay's ten-year
  tests green with their figures, D-Day's bar, the census at its bars; the pin unchanged.
  - Done (ADR-1185): `shutCoast` (`src/sim/systems/amphibious.ts`): while the track steers, boats bound for a cell of
    a foe's that their nation may not take (`World.holdsLand`) turn back in that hour as from a beach they are thrown
    back from. Held by `trackBoats1938h.test.ts` (three new tests on two seeds, six red before) and by the checker's
    `coasts` (lines on seeds 1938, 1, 4 and 6 by July 1940 without the rule; none on the six to 1991 with it). The
    census on sixteen seeds (1938, 1 to 13, 37701, 38701): large land fronts 24.1 a seed, with both sides near 20.0,
    engaged at the hour 13.9, samples 353 (24.3, 19.9, 14.0 and 364 before); no seed under a bar: near at least two
    thirds on each, D-Day 70 of 200 samples the least (bar 67); the own seed 22 of 24, 13 engaged (bar 9), D-Day 139,
    Uranus 27 of 28; 37701 19 of 24, 13, 166, 27; 38701 19 of 24, 15, 159, 27. The ten-year tests green (780 s beside
    a census), the checker's six seeds with no line but a false one on seed 1 (`arrows`, its question mended with the
    item, ADR-1185; the six to June 1945 none); the match, R253's figures in brackets: Paris from 15 June 1940 and 895
    French cells on the 22nd (the same), 10,107 Soviet cells after the stage of 1 December 1941 (10,462), the Soviet
    army 4,052k on 1 November 1942 (3,656k); owners right on the six maps of 1940-07-01 to 1945-06-01 98.5, 98.1,
    98.2, 98.5, 98.0, 97.6 % and the land held right 97.7, 97.4, 97.1, 97.4, 97.3, 97.2 %. The replay's five browser
    specs green by hand (15 passed). Nothing here for the tick (a question an hour of each formation aboard).
- [x] R252c **In the replay a division on a held foe's ground is left there while a fight holds up its march** (found
  by R252a's proof). The day's first hour sets down what the timeline leaves on a held foe's ground (R239), but not
  one on a march that does not wait, which goes by itself; and a march that a fight holds up was passed over as such a
  one. On R252a's course (the own seed) a Bulgarian division, bound for Normandy as Germany's ally, stands in a fight
  at 48.8° N 3.7° E when Bulgaria changes sides (9 September 1944): it fights five days on Germany's ground, to
  France's stage, marches on through France and goes home from Normandy. ADR-1174 reads the same division, in no
  fight, as taken off on its first morning. The checker's `left` passed over the same marches. AT: in a fight on a
  held foe's ground, with a march ordered, a formation is set down at the day's first hour (a test, red before); one
  that goes by itself, and the taker's own in a stage's days, are left; the checker asks by the cell; the replay's
  ten-year tests green with their figures, D-Day's bar, the census at its bars; the pin unchanged.
  - Done (mends ADR-1166 and ADR-1174's third decision, no ADR of its own): `setDownLeft` (`src/sim/track.ts`) takes a
    march that a fight holds up (`heldInFight`) as one that stands. Held by `trackBeside1938h.test.ts` (8 new tests,
    red before: a war apart or fought beside the taker's, the march on into the foe or to its own land beside it, two
    seeds; the taker's own in its fight beside it left there) and by the checker's `left`, which asks of a march that
    does not wait, too, whether two days' first hours find it in the one place (by the cell in this commit, by the
    place since R252a: the lines first told here of the code before, seeds 1938 and 2, were retreats that ended in
    their cell): on R252a's course a line on the own seed without the clause (10 September 1944, the Bulgarian
    division), none on the six to 1991 with it. On sixteen seeds to September 1945 the clause decides for 71
    formations, each in a fight as a transfer or a hold comes in a day's first hour: 42 British at Poland's partition
    (28 September 1939), 5 British at the hold of 25 June 1940, 21 German as France is freed (15 September 1944), 3
    German at Königsberg (9 April 1945): set down in that hour and no longer a day later. The census on sixteen seeds
    (1938, 1 to 13, 37701, 38701; R252b's in brackets): large land fronts 24.2 a seed (24.1), with both sides near
    20.1 (20.0), engaged at the hour 13.5 (13.9), samples with both in a fight 364 (353); no seed under a bar: near at
    least two thirds on each, D-Day 88 of 200 samples the least (70; bar 67); the own seed 22 of 24, 15 engaged (bar
    9), D-Day 88, Uranus 27 of 28. The ten-year tests green (11, 829 s beside the starts'), the checker's six seeds
    with no line; the match: Paris from 12 June 1940 and 872 French cells on the 22nd (15 June, 895), 10,385 Soviet
    cells after the stage of 1 December 1941 (10,107), the Soviet army 3,281k on 1 November 1942 (4,052k; bar 2,000k);
    owners right on the six maps of 1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5, 98.0, 97.6 % and the land held
    right 97.7, 97.4, 97.2, 97.5, 97.4, 97.2 %. The replay's five browser specs green by hand (15 passed). Nothing
    here for the tick (the same look once a day).
- [x] R252a **In the replay a game saved and loaded goes another way than the one played on** (found by R252's proof).
  The planner keeps the cells of each front from plan to plan (PLAN 7.139), and what their making asked of the
  timeline's holds is not asked again as a hold begins or ends or a stage's days open and close; a save keeps no
  front. 41 of 288 pairs of 15 days from the own seed's yearly starts of 1938 to 1956 end in another world; with no
  front kept, none. AT: a replay's world saved and loaded in any hour has the hash of the one played on (a test, red
  before, over holds that begin and end and a stage's days); a checker rule, with lines on the six seeds before and
  none after; no pair of the yearly starts' differs; the replay's ten-year tests green with their figures, D-Day's
  bar, the census at its bars; the tick; the pin unchanged.
  - Done (ADR-1186): while the track steers a front's part is kept by the foes it is with, asked at each plan
    (`frontsOn`, `src/sim/ai/operational.ts`): its own land's every enemy (with a frozen front, none of a hold that
    freezes no war), a partner's those the partner may fight and the one front of two allies held from their war's
    first day (`World.oneFront`). Held by `trackSaved1938h.test.ts` (12 tests, 11 red before) and by the checker's
    `saved` (a save every 120 days, 720 from 1950, played on for five: lines on all six seeds before, read every 60
    days, the first on 14 May 1938; none on the six to 1991). From the 54 yearly starts 1,296 pairs of 15 days, none
    differs. The British of the Phoney War man its line by rule (24 of 32 by the border on 1 February 1940, 16 before;
    ADR-1186), so the German attack of May 1940 is 2.3 (2.0), Paris by 22 June on 15 of sixteen seeds; and Germany's
    own land in the Low Countries is its again as Britain's front is frozen (an `occupy`, one run of 96). The census
    on sixteen seeds (R252c's in brackets): large land fronts 24.0 a seed (24.2), with both sides near 20.5 (20.1),
    engaged at the hour 13.4 (13.5), samples with both in a fight 360 (364); no seed under a bar: near at least two
    thirds on each, D-Day 112 of 200 samples the least (88; bar 67); the own seed 20 of 24, 13 engaged (bar 9), D-Day
    166, Uranus 27 of 28. The ten-year tests green: ten of eleven in one run (1,196 s beside a census and two
    campaigns), the own seed's checker with two lines of `left` in it, both a retreat that ended in its cell: the
    question R252c had made asks by the place now, and the own seed's alone is green (two tests, 696 s alone); the
    checker's six seeds with no line. The match: Paris from 12 June 1940 and 884 French cells on the 22nd (12 June,
    872), 10,773 Soviet cells after the stage of 1 December 1941 (10,385), the Soviet army 4,730k on 1 November 1942
    (3,281k; bar 2,000k); owners right on the six maps of 1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5, 98.0, 97.6
    % and the land held right 97.7, 97.4, 97.1, 97.4, 97.3, 97.2 %. The replay's five browser specs green by hand (15
    passed; two changed with the item, ADR-1186). The tick: the planner's part 0.23 to 0.27 ms a tick over the
    replay's eight years, each code on its own course (on one state, 1942 from its start, 0.44 to 0.40); the tick 1.63
    to 1.81, 1942's 2.30 to 3.19 and 1943's 2.15 to 2.52: the combat of the stages' days (0.53 to 1.13 in 1942). In
    other worlds nothing.
- [x] R252 **In the replay the American army of France stands idle in Normandy from September 1944 to May 1945** (found by
  R247's read; ADR-1180). On R248a's course (`.cache/r248/monthly.ts`) 15 divisions (160k men) on the own seed, 17, 18,
  26, 16 and 16 on seeds 1 to 5, none in a fight and none east of 1.1° E to the end of April (seed 4's 5.2° from
  December); why the planner leaves them there is not read. 18 more on the own seed, 4 to 25 on the others, stand in
  Algeria, most by Bône, ferried there from February to June 1943 for the Tunisian front. The likely mend, the
  timeline's: a `redeploy` of the American army to the West Wall in September 1944. AT: on seeds 1938 and 1 to 5 at
  least half of the Americans in Western Europe stand within 200 km of the line with Germany on 1 January and 1 March
  1945, and at most 2 in Algeria from 1 January 1944; a test red before; the replay's ten-year tests green with their
  figures, D-Day's bar, the census at its bars; the checker's six seeds; the pin unchanged.
  - Done (ADR-1187): four `redeploy` events of the timeline's: on 15 September 1944 the Americans of Normandy to the
    Moselle, the British to Lille and Maubeuge, the Canadians by Dunkirk; on 23 November the Americans to the Saar and
    the Rhine. Read why they stood: their front is France's and frozen, no sector of theirs (ADR-971). Held by
    `trackWest1938h.test.ts` (3 tests, red before) and by `historyMatch1938h`'s two bars. On the six seeds
    (`monthly.ts`) of 15 Americans in Western Europe 1, 0, 1, 0, 2 and 2 within 200 km of the line before on 1 January
    and 1 March 1945, all 15 with it on both days on each (within 30 km), none in Algeria from January 1944. The
    census on sixteen seeds (R252a's in brackets): large land fronts 24.0 a seed (24.0), with both sides near 20.6
    (20.5), engaged at the hour 13.9 (13.4), samples with both in a fight 373 (360); no seed under a bar: near at
    least two thirds on each, D-Day 112 of 200 samples the least (112; bar 67); the own seed 22 of 24, 16 engaged (bar
    9), D-Day 166, Uranus 27 of 28. The ten-year tests green (11, 840 s beside the starts'), no warning of a seed's
    checker, and the checker's six seeds to 1991 with no line; the match as R252a's to September 1944: Paris from 12
    June 1940 and 884 French cells on the 22nd, 10,773 Soviet cells after the stage of 1 December 1941, the Soviet
    army 4,730k on 1 November 1942; owners right on the six maps of 1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5,
    98.0, 97.6 % and the land held right 97.7, 97.4, 97.1, 97.4, 97.3, 97.2 %. The replay's five browser specs green
    by hand (15 passed); pictures in `docs/evidence/R252/`. Found: Belgium and Luxembourg neutral from their freeing
    (R255, parked).
- [x] R251 **In the replay the armies on an ally's ground march home unfed at the surrender** (found by R247's read;
  ADR-1180). On 8 May 1945 Germany's wars end, and with them every side: what stands on an ally's ground is a stranger
  there at 00:00 and walks to its own zone without supply. Read on R248a's course (`.cache/r248/ve.ts`), all of a
  nation's in Europe and North Africa, 8 May to 15 June: Americans 288k to 110k men (own seed), 206k to 125k, 245k to
  158k, 369k to 257k, 301k to 136k and 513k to 139k (seeds 1 to 5); those of Western Europe alone 160k on 1 May to 102k
  on 1 June (own seed); Soviets 1,060k to 937k, 1,132k to 984k, 368k to 346k, 448k to 395k, 1,410k to 1,175k, 1,187k to
  1,151k; British 376k to 338k on the own seed, 1k to 28k men fewer on the others. On R247's course the Americans of
  France 193k to 119k (own seed, 1 June); the rule took the others' men before R247 as after it. The likely mend, the
  timeline's: a `withdraw` of each army on an ally's ground after the zones of that day are drawn; or the sim's (a march
  home over ground at peace is fed), every world's. AT: on seeds 1938 and 1 to 5 the men of the United States, the
  United Kingdom, Canada and the Soviet Union in Europe and their pools together are no fewer on 15 June 1945 than 95 %
  of 8 May's; a test red before; the replay's ten-year tests green with their figures; the checker's six seeds; the pin
  unchanged.
  - Done (ADR-1188), by the sim for every such date while the track steers, and by the timeline: a formation on ground
    foreign to it is fed there and on its march home; the march ends on its nation's own network, or with none in
    reach over land, or a war across its way, it is set on its spawn point at once; a stranger on a march the AI
    ordered goes home too, unless the march leads to where it is fed. On 8 May 1945 a `redeploy` to their zones for
    the Americans, the British and the Canadians; `withdraw` for Vichy's army (27 November 1942) and Hungary's (8 May
    1945), left with no home. The AT read by the same formations (the pools of 3 to 7 million make "with their pools"
    true of any loss): their men of 8 May on 15 June, seeds 1938 and 1 to 5, before and after: Americans 88.8, 78.4,
    44.2, 103.3, 65.5, 89.7 % and 111.2, 111.8, 110.0, 108.6, 111.5, 120.1 %; Canadians 99.4, 80.4, 81.1, 79.2, 78.5,
    98.3 % and 100.0 % on each; Soviets 95.1, 99.6, 89.8, 98.4, 98.1, 94.0 % and 100.0 % on each but seed 4's 99.6 %;
    British 98.0 to 99.7 % and 100.0 %. Held by `trackStranger1938h.test.ts` (30 tests, 27 red before),
    `historyMatch1938h` and the checker's new rule `strangers` (no line on six seeds to 1991; 158, 173, 152, 160, 147
    and 164 before). The census on sixteen seeds (R252's in brackets): large land fronts 24.0 a seed (24.0), with both
    sides near 20.4 (20.6), engaged at the hour 14.4 (13.9), samples with both in a fight 367 (373); no seed under a
    bar: near at least two thirds on each, D-Day 140 of 200 samples the least (112; bar 67); the own seed 19 of 24, 14
    engaged (bar 9), D-Day 145, Uranus 27 of 28. The ten-year tests green (11, 1,395 s beside the starts'), no warning
    of a seed's checker; the match: Paris from 12 June 1940, 916 French cells on the 22nd (884), 10,210 Soviet cells
    after the stage of 1 December 1941 (10,773; bar 6,000), the Soviet army 3,614k on 1 November 1942 (4,730k; bar
    2,000k; 3,281k to 4,730k on the last items' courses); owners right on the six maps of 1940-07-01 to 1945-06-01
    98.5, 98.1, 98.2, 98.5, 98.1, 97.6 % (98.5, 98.1, 98.2, 98.5, 98.0, 97.6) and the land held right 97.7, 97.4,
    96.8, 97.1, 97.2, 97.2 % (97.7, 97.4, 97.1, 97.4, 97.3, 97.2). The replay's five browser specs green by hand (15
    passed); pictures in `docs/evidence/R251/`; the tick of two months of 1944 2.19 ms before and 2.20 with it (both
    at once, swapped). Found: the general question, with the armies of West Germany in 1949 and the garrisons of
    enclaves that no network reaches (R256, parked).

## Batch 62 — critic run 92's findings (focused, on f2bd4862; one blocking issue, a regression)

ADR-829's exit: R92-B1 is a regression, by R236 (ticked since release-2026-11-20) and by what came after it in Batch
61, of the armies on the replay's fronts (ADR-958, ADR-970; CHANGELOG release-2026-11-13). Every score is at its bar
(`emergentDynamics` 7, the others 8). The loop stopped for ADR-1189; the user's decision (2026-11-29): "Option (a)". R257
is built as its four parts, one cause each; the critic ran again after it (run 93, Batch 63). R258 and R259, open, stand
in Batch 63 after R260.
- [x] R257 **R92-B1 (blocking): in the replay the Eastern Front is hardly manned from 1943, and by the summer of 1944
  has almost no Germans on it.** Own seed, 1 July 1944: 20 % of the front's Axis cells have an Axis formation within
  100 km (27 % a Soviet one), 5 German formations within 200 km of the line (21b070eb, before Batch 60: 65 (60) %,
  82); seeds 1 to 4 129k, 181k, 156k and 247k Axis men there (476k, 410k, 469k, 435k). The census of the five great
  Eastern stages of June 1943 to January 1945: the weaker side 964k men at the openings and 300k at the dates (1,950k
  and 1,049k), both engaged in 101 of 140 samples (134). Bisected: it begins at R236 (`d184c065`, ADR-1163: 50 (21) %)
  and falls again after R248c, not bisected. `critic/scripts/c92_frontPresence.ts`, `c92_bisect.sh`, `c92_fpSeeds.sh`,
  `c92_tfcmp.py`. AT (the report's "Fixed when"): (1) on starts rebuilt on the mended code (`sh
  critic/scripts/c92_starts.sh`), `npx tsx critic/scripts/c92_frontPresence.ts critic/c92_starts 1944
  01-15,06-15,07-01,10-01` reads on the own seed Axis and Soviet coverage of at least 50 (50) % at the first three
  dates and 40 (60) % at the last; (2) on seeds 1 to 4 at least 350k Axis men within 200 km of the line on 1 July 1944
  (`c92_fpSeeds.sh`); (3) `npx tsx tools/diag/trackFronts.ts 1938 1943-06-01 1945-02-01` reads the five stages with at
  least 1.8M men at the openings, 0.9M at the dates and 130 of 140 samples (`c92_tfcmp.py`); (4) the pages of the
  report's pictures show both sides along the line from the Baltic to Romania (`c92_replayShots.mjs`); and the batch's
  gains stay (D-Day, Uranus, 19 of 24 fronts near, the checker's six seeds, R236's `stand`).
  - [x] R257d **In the replay a march in the middle of its step off a stranger's ground is set down at home** (found
    by R257's checker: an Indian division on its last step from Syria into Palestine, in the first hour of the
    armistice of Acre, set down in India, own seed; a Slovak one from Hungary onto German ground, seed 4). R251 ends
    an AI's march on ground that has become foreign, by the cell its step leaves, whatever the cell it is on its way
    to. AT: such a march makes its step and stands there; one whose step leads nowhere but on is sent home as before;
    the test red before.
  - [x] R257a **The planner mans a held front along its length** (ADR-1189 (a)): AT: no order onto the land of a foe
    whose front the timeline holds (the checker's `orders`), each side's line of a held front manned within 4 cells
    for 90 % of it and within 2 for 75 %, at most 10 orders in a month of it at rest; the test red before.
  - [x] R257b **In the replay's wars the refills keep no reserve** while the army stands under its peacetime share
    (ADR-1189 (a), ADR-615's rule). AT: such a nation's divisions refilled on one month's income, not one over its
    share, at peace or in an ordinary world; the test red before.
  - [x] R257c **The timeline's German divisions** (ADR-1189 (a)), and what the checker's six seeds ask of it. AT:
    R257's (1) to (4), its bars in the ten-year test, the checker's six seeds 0 lines.
    - Done (ADR-1189): 26 German divisions as the option says, 28 for Case Blue (the own seed's Stalingrad had no
      fight without them), the Japanese 38th Division before Hong Kong, Bulgaria's divisions in the West disbanded at
      its change of sides. (1) On the rebuilt starts 74 (84), 68 (85), 67 (66) and 55 (77) %; (2) seeds 1 to 4 539k,
      456k, 514k and 432k men; (3) 2,039k at the openings, 1,457k at the dates, 135 of 140 samples; (4) both sides
      stand along the line from the Baltic to Romania (`docs/evidence/R257/`, before and after: 24 August 1942, 1 July
      1944 from two heights, 10 January 1945). The gains stay: near 21 of 24 (HEAD 19), engaged 17, D-Day 173 of 200
      samples (the least of six seeds 147), Uranus 27 of 28, Stalingrad's two stages 14 and 22 of 28 (HEAD 0 and 0),
      the checker's six seeds 0 lines to 1991 (`stand` among them). The ten-year tests green (11, 770 s), no warning
      of a seed's checker; the match: Paris from 11 June 1940, 832 French cells on the 22nd (916), 10,669 Soviet cells
      after the stage of 1 December 1941 (10,210), the Soviet army 2,952k on 1 November 1942 (3,614k); owners right on
      the six maps of 1940-07-01 to 1945-06-01 98.5, 98.1, 98.2, 98.5, 98.1, 97.6 % (the same) and the land held right
      97.7, 97.4, 96.9, 97.3, 97.3, 97.2 % (97.7, 97.4, 96.8, 97.1, 97.2, 97.2). The replay's five browser specs green
      by hand (15 passed).

## Batch 63 — critic run 93's findings (focused, on 17b43be8; one blocking issue, a regression), and what run 92 left open

ADR-829's exit: R93-B1 is a regression of R257a, ticked since release-2026-11-20. Run 92's R92-B1 is fixed on its four
cases; every score is at its bar (`emergentDynamics` 7, the others 8). The loop stopped for ADR-1190; the user's
decision (2026-11-29): "Let's do a, but let's just set it up to run after clearing context." **The order, top-down**
(ADR-1191, ADR-1192, the user's decision of 2026-11-29): R263 and R264, the process's; R260 as its two parts, one cause
each, the rule first; what was parked (R265, R244b, R254, R255, R250, R249, R256); then the critic runs (focused) with
R258, R259, R261 and R262 open (ADR-1138); then those four, and what that run finds that does not block, before the
release, with no critic run after them (ADR-1139); then PROMPT.md "RELEASES" steps 3 to 5. The drafts named
below lie on this machine's disk, not in git (`.cache/`); each item says enough to make its draft again without them.

**The process's changes first (ADR-1191): they guard and shorten what follows.**

- [x] R263 **The replay's proof is compared with the last release** (ADR-1191 (4)). The bars are fixed floors, mostly on
  the own seed: R236 emptied the Eastern Front and R257a starved 1.45 million men inside every one of them. A tool
  (`tools/diag/`, in `docs/TOOLS.md`) runs the replay on seeds 1938, 1, 3 and 5 and prints, beside the same figures of
  the last release's code and of the commit before: each side's men and the share of line cells with a formation within
  100 and 200 km on the great fronts (the dates of R92-B1), each great power's men on 1 January and 1 July, men lost
  unfed and in no fight by nation and year. The release's figures are kept in a file, made again at each tag. A fall of
  a tenth on two seeds or more is a red line; it is named, and either mended or put to the user. AT: run on f2bd4862
  against `release-2026-11-20` it is red for the Eastern Front, on 17b43be8 for the hunger of 1942; HEAD against itself
  reads no line; its time is named.
  - Done (2026-11-30, ADR-1193): `npx tsx tools/diag/replayProof.ts` (`replayProofRead.ts`, `replayProofCompare.ts`,
    `tests/unit/replayProof.test.ts`), the release's figures in `docs/replayProof.json`. f2bd4862 against the release: 93
    red of 365, 48 of them the Eastern Front's (own seed 1 July 1944 Axis and Soviet coverage 65 -> 20 and 60 -> 27 %, as
    run 92 read); 17b43be8: 34 red, the hunger of 1942 on all four seeds (German 224k, 390k, 292k and 145k -> 1,397k,
    832k, 506k and 1,185k; Italian, Romanian and Hungarian with it) and no share of the line within 100 km; HEAD (its
    sim 17b43be8's, taken from the cache by the bundle's hash) against HEAD 0. 2.2 min for a code's four seeds (eight runs
    at once took as long), 1 s for a code already read. By luck alone (HEAD's seeds against 2, 4, 7 and 9 of the same code, both ways)
    26 and 13 lines, 1 and 2 of them beyond the seeds' spread: each line says which (ADR-1193's question).
  - **HEAD's 34 lines against the release,** for R260b's proof (28 beyond the spread): the hunger of 1942 to 1944 (6
    nations and years; R260's) and China's of 1938 (0 -> 25k on three seeds; not R260's); Britain's army 1941 to 1944 (1 January 1941 124k -> 48k on seed 1, 3 of 4 seeds; 1943
    521k -> 340k), Italy's 1942 and 1943 (278k -> 167k on 1 January 1943), China's 1945 and its men at its front, the
    Soviets' of 1940 to 1943 and their men within 200 km on 1 November 1942 (-18 %) and 1 October 1944, the Allies at
    Normandy on 1 July 1944 (-20 %). What R260 leaves of them is mended in the batch or put to the user.
- [x] R264 **The gate does not run again what it has proved** (ADR-1191 (5)). Read in the 60 hours from 2026-11-26: 13
  full gates ran again because only records had changed on an uncommitted tree (1.8 h); `snapshot-perf` was red in the
  crowd in 35 of 66 saved logs and green alone; a change of `data/scenarios/1938h/timeline.json` alone, or of
  `tests/helpers/historyTrack.ts`, ran all of some 530 unit files. AT: (1) a green gate's tree is matched without its
  documents: records edited after it run nothing, or with SPEC.md or a document gone `specRefs.test.ts` alone; a code
  file edited runs as today; (2) `snapshot-perf.test.ts` runs after the crowd and alone, once, its bar as it is; (3) a
  change of that timeline alone runs every unit file that reaches it (found by a run that fails when the file is read
  by a test the list lacks, so that a new test cannot be missed), and `historyTrack.ts` runs those that import it, all
  else of `data/` and `tests/helpers/` as today; each held by a case of the gate's own tests, red before. The unit
  stage's time before and after is named; `check:full` and `check:review` as they are.
  - Done (2026-11-30, ADR-1191 (5)): (1) `documentsSince` (`tools/gate/check.ts`): the newest passed tree that differs
    by documents alone; read live on this item, its records edited after its green gate of 8.4 min: SPEC.md's test
    alone, 7 s; then nothing, 1 s. (2) `ALONE` (`tools/gate/review.ts`, `tools/gate/alone.config.ts`): out of the
    crowd, run after it once; in a related run only where the imports reach it. (3) `tools/gate/timelineTests.json`, 46
    of 531 files, recorded by a full run; `tests/helpers/timelineGuard.ts` fails any unit file that reads the
    timeline (its module or the disk) off the list. `historyTrack.ts`: no unit file imports it. With other code changed
    beside them, that code's importers run too; with anything else of `data/` or `tests/helpers/`, all.
    Unit stage: a change of the timeline 63 s (419 s in full and 46 s for `snapshot-perf` again alone, red in the crowd);
    of `historyTrack.ts` 5 s (the same); a full run 416 s and 47 s, `snapshot-perf` green. Tests: two in
    `gate.test.ts`, two in `gateReview.test.ts` (fixtures run for real).

**Then run 93's blocking issue** (one proof for its two parts).

- [x] R260 (one bar not as it was; accepted by the user, ADR-1199) **R93-B1 (blocking): in the replay 1.45 million Axis men starve in the first half of 1942 with no fight, in
  a pocket the planner mans and the timeline cuts off.** Own seed, January to June 1942, men lost unfed and out of any
  fight (GER, ITA, ROM, HUN): 1,451k (f2bd4862 44k, 21b070eb 128k); the year 1,977k (45k, 148k) against 591k in its
  fights; the German army 1,903k on 1 January and 954k on 1 July. R257a's held sectors weigh and man their cells
  whether a network reaches them or not (77 of the line's 238 Axis cells have none from 2 January 1942); the stage of
  2 January 1942 cuts off the German land between Ladoga and Onega and sets 56 more formations down in it (R66c's
  set-down asks nothing of supply), and the planner orders 40 to 70 a month in. HEAD with the held sectors off: 146k.
  Other ground off every network the same way: the Kuban and the Caucasus, north of Leningrad, Estonia (German hunger
  234k in 1943, 282k in 1944). `critic/scripts/c93_hunger.ts`, `c93_hgRead.py`, `c93_boxMen.ts`, `c93_pocket.ts`,
  `c93_lineCells.ts`, `c93_abl.py`. AT (the report's "Fixed when"), on rebuilt starts: (1) own seed, `npx tsx
  critic/scripts/c93_hunger.ts <starts> 1942 1 12 GER,ITA,ROM,HUN,SOV 4` (sums by `python critic/scripts/c93_hgRead.py
  <log>`) reads Axis hunger of at most 250k in January to June and 300k in the year, and the same of 1943 and 1944 at
  most 60k and 100k German; (2) seeds 1, 3, 93711 and 93713 (`SEED=n npx tsx critic/scripts/c93_hunger.ts none 1942 1
  12 GER,ITA,ROM,HUN,SOV 4`) at most 400k in January to June each (888k, 806k, 1,314k, 1,430k); (3) own seed, `npx tsx
  critic/scripts/c93_boxMen.ts <starts> 1942-01-03,1942-02-01,1942-03-01 "pocket:32.5,41.5,59.9,62.6"` at most 25 Axis
  formations unfed on each date (133, 77, 77); (4) own seed, `npx tsx critic/scripts/c93_frontPresence.ts <starts>
  1942 07-01` "All Germans on land" at least 1.4M men (954k); (5) R92-B1's cases (1) to (4), Normandy's 173 of 200,
  Uranus's 27 of 28 and the checker's six seeds as they are.
  - [x] R260a **A stage sets its left-behind down on land that feeds them** (ADR-1190 (a); `fallBackCell` and its
    callers, `src/sim/track.ts`; R66c: ADR-968, ADR-973). For a formation an `occupy` or a `withdraw` leaves behind
    its line: the nearest land of its own side's (`blocOf`) that feeds it, within twice FALL_BACK_CELLS; else the
    nearest of an ally's in its war that feeds it, within FALL_BACK_CELLS; else the nearest of either's, as before;
    the pool for one with none. Feeds: a network of its side's (`netFeeds` of `cells.supply`) that the cell stays on
    with the stage's land taken out (`stillFed`: a flood over the networks' cells outside it from the cities their
    holder owns; the layer itself is refreshed twice a day), or the beach's (`supplyBeach`). The day's look and the
    hour a cell is taken (`setDownLeft`: R239, ADR-1166; R243, ADR-1168) set down as before: the draft measured for
    ADR-1190 had the rule there too, and 19 tests of `trackGuest1938h` and `trackLeft1938h` fell with it. AT: a unit
    test red before: a stage of each kind, at two hours and on two seeds, the nearest land outside its ring a pocket
    of the nation's that no network reaches: every formation it leaves behind on fed land of its side's, two to a cell
    at most; with an ally's fed land alone in reach, on that; with none fed, on the nearest as before; the tests of
    ADR-968, ADR-973, ADR-1166 and ADR-1168 as they are; the pin as it is (a steered world's rule). SPEC §7.7's
    sentence of R66c.
    - Draft: `.cache/r260/a_rule.patch` (`git apply`; lint and types clean; with R260b's the 370 unit tests of the
      replay, `npx vitest run tests/unit/track 1938h timeline supply`, green). The rule alone, on HEAD's timeline: the
      370 green too; seeds 1938, 1, 3, 93711 and 93713 Axis hunger of January to June 1942 700k, 1,287k, 951k, 205k
      and 861k (HEAD 1,451k, 888k, 805k, 1,313k, 1,429k), German of 1943 341k, 303k, 251k, 5k and 283k (235k, 260k,
      11k, 283k, 296k), of 1944 36k, 57k, 33k, 85k and 91k (284k, 303k, 308k, 330k, 312k): a step and not the cure,
      since the pocket stays on the map. So both parts are built and proved together (the replay's long proof,
      R260b's), then committed as two, the rule first, and pushed at once.
    - Done (2026-11-30): `tests/unit/trackFedGround1938h.test.ts`, 24 cases (two kinds, two hours, two seeds, the three
      grounds), 16 of them red before; the rule's older tests as they are; pin unchanged. Proved with R260b.
  - [x] R260c **One that walks back to ground the foe has taken too is set down at once** (found in R260b's proof: seed
    5's two lines of the checker's `left`, day 2422). A German and a Hungarian formation on the retreat, their last
    cell taken in the same hour, ended their walk on the foe's ground each day and stood there until the next morning's
    look: R243's hour (`setDownLeft`, ADR-1168) passes over one on the retreat. Now only one that still has ground to
    go to (`retreatsOff`); one that stands, or whose last cell is its own side's, as before.
    - Done (2026-11-30): a case in `tests/unit/trackGuest1938h.test.ts` (retreats of one and two steps, the last cell the
      foe's or the host's, two seeds), red before; seed 5 reads 0 lines on R260b's draft timeline (2 before).
  - [x] R260b **The timeline's rings follow history's lines** (ADR-1190 (a); `data/scenarios/1938h/timeline.json`).
    Each Soviet stage of the East is a pair, Germany's `withdraw` (hour 0) and the Soviets' `occupy` (hour 1), whose
    one ring ends `…,[50,41],[50,59.9]`. With FIN =
    `[50,63.6],[35.9,63.6],[35.6,62.1],[33.2,60.95],[30.6,60.85],[30.1,60.17],[29.4,60.2]` (Finland's line of 1941)
    and TAMAN = `[38.4,45.5],[38.0,44.8],[37.3,44.6],[37.0,43.0],[50,41]`: 1942-01-02 `[50,59.9]` becomes FIN;
    1942-12-31 (after `[37.4,45.0]`) `[37.0,44.7],[37.0,43.0],[50,41]`, FIN; 1943-03-31 and 1943-08-31 (after
    `[37.6,46.4]`) TAMAN, FIN; 1943-12-31 (after `[33.7,46.15]`) `[36.7,45.6],[36.6,45.0],[36.5,43.0],[50,41]`, FIN;
    1944-05-31 (after `[30.2,45.9]`) `[31.0,44.0],[37.0,43.0],[50,41]`, FIN, `[28.0,59.8]`, and in the four rings of
    that date (the Soviets' `withdraw` and Germany's `occupy` of hours 2 and 3 too, the other way round) `[27.8,58.8]`
    becomes `[27.7,59.0],[27.4,58.6],[27.6,58.1]`; 1944-08-31 `[50,59.9]` becomes `[50,60.2],[30.0,60.0],[28.0,59.8]`;
    1945-01-31 `[50,60.2],[27.0,59.95],[21.0,59.5]`. A new event after 1944-09-19's Petsamo `transfer`: `redeploy`
    (hour 2, SOV, share 0.85) from `[20,59.9],[45,59.9],[45,71.5],[20,71.5]` to
    `[22.6,54.5],[22.0,53.2],[21.4,52.5],[21.6,51.5],[21.8,50.6],[21.8,49.6],[24.2,57.0],[23.4,55.9]` ("The armies of
    the Finnish front moved to Poland and the Baltic"). AT: R260's (1) to (5) on rebuilt starts (`npm run saves`).
    Rules and bars it adds: the own seed's men lost unfed and in no fight in `tests/sweep/historyMatch1938h.test.ts`
    (R260 (1)'s four figures at their bars, red before); a rule of the checker (`tests/helpers/historyTrack.ts`), red
    before and 0 lines on the six seeds: no AI's formation unfed, in no fight and off any march on its side's ground
    while a hold freezes its front, for longer than a march; the bound is the build's, set from what the six seeds
    read on the final code (30 days is a guess not read yet), so a line under it is no missed bar; R261's Soviets in
    Austria are at peace, not this rule's. Then `npm run data -- --check`; the ten-year tests (`npx vitest run
    --config vitest.sweep.config.ts tests/sweep/historyMatch1938h.test.ts` and `historyTrack1938h*`; their output
    searched for WARNING); the replay's five specs
    (`tests/e2e/{arrowReach,arrowsHeld,replayYear,scenario,trackView}1938h.spec.ts`); R263's comparison (`--before` the commit before R260a), the lines listed under R263 read again and
    those left mended or put to the user; pictures before and after in
    `docs/evidence/R260/` (the pocket on 1 February 1942, the Caucasus on 5 January 1944, the Baltic on 5 February
    1945); SPEC §7.7.
    - Done (2026-11-30, ADR-1194), on rebuilt starts: R260 (1) Axis hunger January to June 1942 0k, the year 0k; German
      1943 1k, 1944 8k. (2) seeds 1, 3, 93711 and 93713 0k each. (3) unfed in the pocket 0, 0, 0. (4) the German army
      on 1 July 1942 1,960k. (5) R92-B1: Axis coverage of the Eastern line of 1944 85, 87, 89 and 93 % (noon, the critic's script; the ten-year test, at
      midnight, 85, 88, 89 and 92 % and 562k men), Axis men within 200 km on 1 July 1944 572k (654k, 719k, 693k, 516k, 685k on seeds 1, 3, 5, 93711, 93713); the great stages'
      openings 2,702k men and dates 1,619k, 142 of 168 samples (HEAD 2,045k, 1,463k, 135); Uranus 27 of 28; the
      checker's six seeds 0 lines. **One bar not as it was: Normandy on the own seed 158 of 200 (HEAD 173)**, with the
      Crimea's tip (its rings, not R260c). Sixteen seeds: mean 165, least 146; HEAD on six: mean 159, least 147: no
      fall over seeds; the standing bar (67) holds. Not re-scoped here: BLOCKERS, the user's (ADR-1194).
    - The hunger bars are in `tests/sweep/historyMatch1938h.test.ts`; the checker's rule `pocket` (30 days, 6 of a
      nation's) is red on the old code and reads 0 on six seeds to 1991; ten-year tests green, no WARNING; the five
      specs green; `npm run data -- --check` clean; pictures before and after looked at.
    - R263's comparison: against the release 22 red (5 within the spread), no hunger among them; against the commit
      before R260a 18 (10 within); every line in `docs/evidence/R260/red-lines.txt`. Left, and why: ADR-1194. All put to the user.
    - Draft: `.cache/r260/a_timeline.patch` (`git apply`; made by `mk_timeline.py` with the parts `nckep`, then the
      `redeploy`; `python .cache/r260/difft.py` prints what it changes). Left to do beside the tests: the Crimea's
      southern tip (the German stages' rings run `[33.4,44.35],[35.0,44.6]` and leave a Soviet cell at Yalta: e.g.
      `[33.4,44.2],[34.4,44.3],[35.2,44.7]`, then measured again); seed 5's two lines of the checker traced to their
      cause and mended, or the checker's reading corrected with the proof (day 2422, below; HEAD 0 on all six).
    - Both drafts together, from 1938 on twelve seeds (1938, 1 to 5, 7, 93711, 93713, 93715, 93717, 93719;
      `.cache/r260/`: `bash .cache/r260/q.sh <parallel> <label:seed …>` runs `meas.<label>.mjs`, made by
      `TLJSON=<timeline> node .cache/r260/bundle.mjs meas <label> track.ts=<copy in .cache/r260>`, 4 minutes a seed;
      `rd.py` reads them): own seed Axis hunger 0 in January to June 1942, 0 in the year, German 1k in 1943 and 14k in
      1944; the twelve 0, 0 to 2k, 0 to 4k and 11k to 29k; the pocket 0, 0, 0; the German army of 1 July 1942 1,960k;
      large fronts near 22 of 24, engaged 17, Normandy 173 of 200 samples (157 the least of six seeds), Uranus 27 of
      28, Stalingrad's stages 27, 27 and 27 of 28, the five great stages 2,570k men at the openings and 1,518k at the
      dates, 136 of 140 samples. The checker's six seeds to 1991 (`bash .cache/r257/chk.sh r260P3 r260P3`): 0 lines on
      1938 and 1 to 4, two on seed 5 (day 2422, 19 August 1944: `left`, a German and a Hungarian formation found a
      second day on Soviet ground whose front the timeline holds; the wider draft's one line there was another,
      `strangers`, on day 2699).

**Then what was parked** (the user, 2026-11-29: "add all the parked items before the next critic as well"; ADR-1192).
Three groups, each proved once, on its last commit, and pushed at once (ADR-1191 (3)): R265 with R244b; R254, R255, R250
and R249, all the timeline's; R256, which moves the pin. An AT's "the replay's ten-year tests, the census, the checker's
six seeds" is its group's proof, with R263's comparison (the lines listed under R263 among them). After R260 and not before: R260's drafts are measured on today's
holds, and it is a blocking regression.

- [x] R266 **Twenty-two rings of the Eastern Front cross themselves** (found in R265b's proof; older than
  `release-2026-11-20`). Their first two corners stood the wrong way round (44 N before 60.5 N at 20 E), so a wedge of
  the German rear, from the Baltic to the lower Dniester, was no stage's: what the fighting left there the hold of 1
  December 1941 froze. On R265b's course of seed 3 a Soviet pocket of 7 cells and 25 Romanian ones off every network at 29.8 E
  48.2 N, where Romania's planner sent 8 to 12 of its 8 to 16 formations in turn and they starved (the checker's `pocket`,
  day 1812). AT: no ring crosses itself (a unit test, red before); the checker's line gone; the group's proof (R265b's).
  - Done (2026-11-30): the two corners swapped in all 22; `tests/unit/trackRings1938h.test.ts`. A cause of its own,
    committed before R265b and proved with it.
- [x] R265 (two readings of its bar accepted by the user, ADR-1199) **The full cure of the holds: a freeze is a border, not a pair of nations** (ADR-1167). The timeline's 81
  holds name nations and dates and no place, and are asked by pair in about a dozen places (combat, territory,
  movement, the operational AI, the arrows). The cure: a freeze is the closed border between the land two sides hold;
  one question, of two cells: is the border between them closed (no shot, step, way, plan or capture across it); where
  a formation stands decides and not whose it is; nobody stands on its far side, seen to when a border closes or an
  event moves it. Its first sitting reads the callers and the ADRs it could contradict (ADR-803: 1163, 1166, 1168,
  1169, 1172, 1174, 1184 to 1186 and 1189 at least), says what becomes of `standsFor`, `holdsGround` and the two
  set-downs, and splits it into lettered parts here. AT: the four questions (`holds`, `holdsAt`, `holdsLand`,
  `holdsPlan`) answered by the one, no caller asking by pair but those the ADR names with their reason (the holds with
  `air`, R74h); a formation placed by hand on each side of a held border, its own nation's, a guest's and a stranger's,
  on two fronts and two seeds, does not cross, shoot, plan or take; the tests of the ADRs above green or changed by an
  ADR that says why; the replay's ten-year tests, the census and the checker's six seeds at their bars; R263's
  comparison without a red line; the tick of 1938 to 1945 within 3 %; the pin unchanged; SPEC §7.7. Several sittings
  (its cost as read, ADR-1170). The stop: three failed attempts, or a missed bar, is a BLOCKERS entry and the next item.
  - [x] R265a **One question** (ADR-1195): `World.closed(a, cell, b, cell, act)` answers the fight, the ground stood on,
    land taken, plans; `holdsAt`, `holdsHere`, `holdsGround` and `holdsLand` gone, `holdsPlan` it asked of no place. AT:
    no course changes: the checker's six seeds to 1991 on the hashes of R260b, and the pin.
    - Done (2026-11-30): six seeds (1938, 1 to 5) to 1991 on the hashes of R260b (2515316718, 1057456935, 409393840, 141137442,
      3797032779, 2705180211), 0 lines; the replay's unit tests as they were but for the question's name.
  - [x] R265b **Ways and the step before a foe's cell by the border** (R244b's item and AT, below; ADR-1195): a step from
    the land of an ally whose front with a foe is held onto that foe's land is closed to a nation free against it,
    in `findPath` by the two cells' holders and in the march under way; from its own land and its other allies' open.
    - Done (2026-11-30, ADR-1196): `Passage.borders`, asked by `findPath`, by the route over the provinces
      (`coarseByHolder`, part by part where a border runs inside one) and by the march under way (`World.closed`).
      R244b's marches of a week or more, own seed and seeds 1 and 3 to July 1945: 108, 66 and 83 -> 0, 0, 0. The checker's
      `stand` asks by where the march stands: lines on the rule before (10 on the own seed to day 1500, from day 982 on
      seed 1), none now. Tests: `trackBorder1938h` (7, all red before); `arrowsHeld1938h.spec.ts`'s
      case asks that none of the guests waits at the Sudan's and Kenya's lines.
    - R244b's last question, measured: in a stage's days marches of its pair wait outside its area as ADR-1163 has them, 7 to
      12 days (the days' length; the Raj's before Japan's up to 54, its stages' long days), some 1,700 a seed to July 1945:
      left, a way is by holders and a stage's area by cells.
    - The group's proof, with R266 and R265c: the checker's six seeds to 1991 0 lines; the ten-year tests green, no
      WARNING (Axis hunger of 1942 0k, German 1943 2k, 1944 5k; Paris from 16 June 1940, 840 French cells); the census
      on sixteen seeds near 21.8 of 24.0, engaged 16.9, samples 446 (21.8, 16.4, 447); least near share 0.875, D-Day 148
      the least (146), own seed 153 (158); R92-B1's coverage 87, 71, 80, 100 %. R263's comparison: against the commit before
      18 red, 17 within the seeds' spread; against the release 21; `docs/evidence/R265/red-lines.txt`. The tick of 1938 to
      1945, pairs at once, cores swapped, against the commit before (R266): own seed -1.6 and -0.9 %, seed 1 -0.2 and -0.4 %,
      seed 3 +8.1 and +4.9 % (bar 3): that course has 3 % more formations in 1942 to 1945 and 17 % more engaged in 1942;
      a profile gives the rule's own calls 0.8 %. The five specs by hand 15 of 15, on the yearly starts built anew.
  - [x] R265c **The AT's formations placed by hand**: one on each side of a held border, its own nation's, a guest's
    and a stranger's, on two fronts and two seeds, does not cross, shoot, plan or take; the tick; SPEC §7.7.
    - Done (2026-11-30): `tests/unit/trackPlaced1938h.test.ts`, Germany's and the Soviet Union's fronts with Poland, two seeds, ten days, the AI on.
      A stranger is a nation in no war (its march home crosses any ground but an enemy's, ADR-169); one in a war of its own
      stands for itself (ADR-1174; the wider rule was tried, ADR-1196). Against AT: "one question, no caller by pair but those
      the ADR names" (ADR-1195), the pin unchanged, R263 read by the seeds' spread (ADR-1195): the user's
      to confirm (BLOCKERS; the parent box stays open for it).
- [x] R244b (R265b) **In the replay a march of a nation free against a foe waits on an ally's frozen line** (found by R243's
  probe; ADR-1168; its arrows are R244a, ADR-1170). Two reads first, named when it was split: who orders these marches
  (the planner gives a partner's front that partner's foes, `foesOf`, and the marches were not traced to their order);
  and whether a way can be shut at one border and left open at another (`passageOf` opens or shuts a nation's land
  whole, by its holder: "round by its side's land" past the Sudan's line to a front that is fought may need a question
  of two cells, ADR-1167's full cure). A march waits before a cell an enemy holds until the territory system takes it
  (PLAN 1.14). Land is taken by the cells' holders (`holdsLand`), so across an ally's held front none is, whoever
  stands there. R236 closed a held foe's land to ways by the marcher's own nation (`passageOf`, `holdsPlan`), and a
  marcher whose nation is free against that foe is still routed over it: it stands on its ally's land with its order
  for as long as the hold lasts. The checker's `stand` asks by the two nations too and does not see it. Read on the
  replay's own seed to 1991 (`.cache/r243/reach.ts`: marches of a week or more with one order on an ally's land before
  a foe's cell, the ally's front held, the marcher's free): on R239's course 72 marches and 2,524 formation-days; on
  R243's 75 and 6,711 (ADR-1168). Not mostly for the fights its guests there no longer have: counted with days in a
  fight, to 9 February 1942, 1,979 formation-days on R239's code, 147 of them in a fight, and 3,568 on R243's (R244a);
  why they stand longer is not read. On R243's course: South Africa's on the Sudan's land before Italy's 27 marches
  and 2,325 days, the longest 203; the Raj's there 11 and 1,185; the Belgian Congo's 11 and 916; Palestine's and
  Transjordan's 5 each, 638 and 636; South Africa's and Southern Rhodesia's on Kenya's 8 and 816; Germany's on
  Finland's before the Soviet Union's 3 and 92 (the autumn of 1941); Ceylon's on the Raj's before Japan's 3 and 79;
  Finland's on Germany's 2 and 24 (August 1944). And `stand`, with the step R236 shuts, still asks a stage's days by
  the two nations (`holdsPlan`), as `left` did before R243 (ADR-1168's decision 5): a march outside the stage's area
  is passed over in those days and its count begins again; not measured yet. AT: that measured; `stand` asked by where
  the march stands (the hold of the nation it stands for, `World.standsFor`) tells them on R243's code and is clean on
  the six seeds after: such a march goes round by its side's land or its order ends, as R236's do; a test red before;
  the replay's ten-year tests green, their figures named; the pin unchanged. Its marches are those of
  `arrowsHeld1938h.spec.ts`'s case of 1 January 1941 (R244a: 3 or more of the guests' at the Sudan's and Kenya's
  lines, none drawn advancing): ended, that case asks R244b's rule there (none waits at those lines), in the commit
  that ends them, and is not dropped. (Its counts are of R243's course; R246a moved it from June 1940, and on 1
  January 1941 that case has 3 marches at the two lines, its floor; R246b from May 1941. R252a's: on the own seed to
  July 1945 132 marches of a week or more and 4,486 formation-days, 50 and 2,485 before it; the case finds its day
  since, the first of days ten apart from 27 September 1940 with three.)
- [x] R254 **In the replay the United States has no army in the Pacific, in Tunisia or in Italy** (found by R253's proof;
  ADR-1184). The stages there take the land for it by the timeline (Morocco, Attu and Kiska, Sicily, Hollandia,
  Sansapor, Guam, Leyte, Okinawa), and no division of its stands on it: since R253 none is shipped to a front the
  timeline holds, and the timeline's American `forces` are the 15 of Normandy. Read on eight seeds: of 120 to 125
  American formations on 1 January 1944 110 to 113 wait at home, of 155 to 159 on 1 January 1945 130 to 132 (111 to
  115 in one stack at Washington), 15 in France, 6 to 11 in Alaska, 2 to 4 in Samoa and Hawaii. The likely mend, the
  timeline's: a few divisions by `forces` at those stages, kept to their stage, then the AI's. AT: on seeds 1938 and 1
  to 5 at least 10 American formations in the Pacific west of Hawaii on 1 January 1945, and at least 4 in Italy on 1
  January 1944 and 1945; a test red before; the replay's ten-year tests green with their figures, D-Day's bar, the
  census at its bars; the checker's six seeds; the pin unchanged.
  - Done (2026-11-30, ADR-1198). Seeds 1938 and 1 to 5: 5 Americans in Italy on 1 January 1944 and 1945, 12 in the Pacific's west
    on 1 January 1945 (0 and 0). The ten-year match asks it (red before). Pictures: `docs/evidence/R254/`.
  - The group's proof (R249, R250, R255 and R254, together): the checker's six seeds to 1991 0 lines; the ten-year tests green, no
    WARNING (Axis hunger of 1942 0k, German 1943 1k, 1944 6k; Paris 16 June 1940, 840 cells; coverage of 1944 86, 78, 81, 96 %);
    the census on sixteen seeds near 22.7 of 24.0, engaged 16.8, samples 459 (21.8, 16.9, 446), least near share 0.913, D-Day
    188 on the own seed, least 148; R263 against HEAD 6 red, 4 within the spread; two beyond: the Axis's men and share in the
    West on 20 March 1945. Read on nine seeds they are 0 to 45k on HEAD (mean 17k) and 0 to 18k here (mean 4k): the last
    divisions left there march east in the first days of March. Of the four items R255 alone keeps 17k, R250 and R254 alone
    13k and 14k (five seeds, HEAD 24k on those): no one line of them is its cause. `docs/evidence/R254/red-lines.txt`; put to the user.
    The tick, own seed, pairs at once, cores swapped: +1.2 and +0.3 %. Five specs by hand 15 of 15, on starts built anew.
- [x] R255 **In the replay freed Belgium and Luxembourg are neutral** (found by R252's read). Born in September 1944 they
  join no war: on 1 January 1945 28 cells of Germany's border are Belgium's and 4 Luxembourg's, at peace (the
  Netherlands on 5 May 1945), and the line in the West is France's 24 cells from Luxembourg to Basel. So no army of
  the West stands in Belgium, the Ardennes are no front, and the British wait at Lille (R252); and no stage is told in
  the West between 23 November 1944 and the zones of 8 May 1945. The likely mend, the timeline's: each a belligerent
  at its birth (`join`), on the Western Allies' side of the hold of that autumn, and the armies' orders of R252 to
  history's places. AT: on seeds 1938 and 1 to 5 Belgium and Luxembourg are at war with Germany from their birth to 8
  May 1945, and on 1 January 1945 at least two thirds of the British and Canadians of the West stand within 100 km of
  Germany's cells; a test red before; the replay's ten-year tests green with their figures, the maps' figures no
  lower, D-Day's bar, the census at its bars; the checker's six seeds; the pin unchanged.
  - Done (2026-11-30, ADR-1198): `hold` and `join` at each birth; the British and Canadians to northern Belgium. Seeds 1938 and 1
    to 5: at war from birth, and on 1 January 1945 all 8 to 9 of the British and Canadians of the West within 100 km of
    Germany's cells (2 to 6 of 4 to 9 before on four seeds). `trackHours1938h` (red before); the ten-year match asks it. `trackWest1938h`'s case
    of R252's order, the British and Canadians at the border of a neutral Belgium, is now of northern Belgium, at war. Proof R254's.
- [x] R250 **In the replay formations are sent home in the hours between two events of one day** (found by R247's read). The
  timeline's events of a day come an hour after one another, and an idle formation on ground foreign to it is sent home at
  00:00. On 8 September 1943 Italy leaves the Axis's war at hour 0, a neutral from that hour: of the Allies on its ground 4
  British and an Australian (own seed), 14 British and 4 Americans (seed 1), 18 Americans and an Australian (seed 3), 17
  Americans (seed 4) are sent home, and what stays stands on a neutral's ground to 13 October. On 27 February 1945
  the Philippines are born at hour 0, the United States' puppet from hour 1 and of its war from hour 3: an American
  formation is sent home. The likely mend, the timeline's: the hours of those events in another order, or the Kingdom's
  co-belligerence from 8 September. AT: on seeds 1938 and 1 to 5 none sent home from Italy's ground on 8 September 1943 nor
  from the Philippines' on 27 February 1945; a test red before; the replay's ten-year tests green with their figures; the
  checker's six seeds; the pin unchanged.
  - Done (2026-11-30, ADR-1198): the day's events begin in its second hour (nobody is sent home but at a day's first), so Libya,
    Eritrea and Somalia are Britain's again before anyone is asked; Sicily stays the Americans' to the Kingdom's war of 13
    October. Seeds 1938 and 1 to 5: none sent home from Italy's ground on 8 September 1943 (17 to 29 before), none from the
    Philippines' on 27 February 1945 (3 to 4 Japanese before). `trackHours1938h` (red before, two seeds). Proof R254's.
- [x] R249 **In the replay a lone coast cell stays its colonial owner's at an independence** (found by R246b's read). An
  event that names its land by `countries` or `provinces` (R69b) passes by the land cells with no province, single cells
  on the coast. On the yearly starts (`.cache/r246/noprov.ts`), such cells owned by a nation that owns none of the land
  beside them: none in 1946, 11 in 1961, 34 in 1975, 53 in 1991 (18 the United Kingdom's, from Kuwait's coast to Fiji; 8
  Australia's in Papua New Guinea; 5 French West Africa's; 4 Pakistan's in Bangladesh; Italy's two in Somalia). R80l
  mended Libya's alone, by a ring. The likely mend, the events': land named by code takes the cells of its `from` with
  no province whose land neighbours it all takes. AT: none on the starts of 1961, 1975 and 1991; a test red before; the
  match's figures no lower; the replay's ten-year tests green; the pin unchanged.
  - Done (2026-11-30, ADR-1197): `loneCells`, for land named by code; the timeline's four patches of it are gone (Libya's last
    cells, Lamu, Zanzibar's coast, the annexation of the last of British East Africa). The own seed's 1946, 1961, 1975 and
    1991: 0, 0, 0, 0 (0, 11, 34, 53). The map it is judged by had the same cells wrong (`referenceOwners`), mended with it: whole
    and moved-right on the 44 readings no lower than HEAD's on that map (strays +0.01 % on five, of 0.1); on the old map 0.01
    lower from 1956. `trackLandByCode1938h` (red before); the checker's `lone` every 90 days, six seeds 0 lines. The group's
    proof is R254's.
- [x] R267 **In the replay a few Japanese divisions starve west of the Dongting lake, June 1944 to 1945** (found by R260b's
  proof; the user's, ADR-1199; older than `release-2026-11-20`). At 111 to 113 E, 29.5 N up to four stand unfed a month and
  more at once; Japan's hunger of 1944 reads 115k men at `release-2026-11-20`, 114k before R260 and as much after. AT: on seeds 1938 and 1
  to 5 no Japanese formation between 110 and 114 E, 28.5 and 30.5 N unfed 30 days running from June 1944 to August 1945;
  Japan's men of 1944 lost unfed at most half of before; a test red before; the replay's ten-year tests green with their
  figures, the maps' figures no lower, the census at its bars; the checker's six seeds; R263's comparison; the pin unchanged.
  - Done (2026-11-30, ADR-1200). The cause: no stage gave Japan the land between Wuhan's front and the Changsha stage's, so no
    network of Japan's reached any of what 1944's stages gave, and whoever the planner sent there starved. A stage of 8 June
    1944 gives Yueyang and the railway from Wuhan; Guilin's ring meets Changsha's. On seeds 1938 and 1 to 5 no Japanese formation in
    the box is unfed a day from June 1944 to August 1945 (before: 185 to 229 days running), Japan's men of 1944 lost unfed 112k to
    115k -> 0, of 1945 19k to 20k -> 0. `trackIchigo1938h` (703 of 732 cells off the network before, none now); the ten-year match asks
    the figure. Proof: the checker's six seeds to 1991 0 lines; the ten-year tests green, the maps' figures no lower; the census on
    sixteen seeds near 23.7 of 24.0, engaged 17.5, samples 466 (22.7, 16.8, 459), least near share 0.958, D-Day 176 (least 154);
    R263 against HEAD 4 red, all within the spread; the tick +1.0 and +1.9 %; five specs 15 of 15 on starts built anew. Picture:
    `docs/evidence/R267/`.
- [x] R256 **A peace leaves armies to starve on the way home, in every world but the replay** (the general question R251
  leaves; ADR-1188). In an ordinary game, and after a replay's end, a formation on the ground of a nation at peace
  with its own walks home unfed, 2 % of its men a day, however far over land (ADR-169), and stands where it is when a
  war bars the way (ADR-222): in the replay to 1975 2.86M men on the own seed before R251. An alliance makes no guest:
  in the replay the American and British armies of West Germany go home on 23 May 1949. And land of a nation's that no
  network of its reaches and no foe holds in (the British zone of Austria, 1945 to 1955; a strip of the Carpathians)
  starves its own garrison. To decide: feed a stranger everywhere; let an ally's army stay; feed a garrison at peace.
  It moves the pin of seed 99. AT (set when the user took it, ADR-1192): first a count on HEAD of men lost unfed by
  formations at peace with the holder of their ground, and by garrisons at peace that no network feeds (seeds 99, 7 and
  1938, ten years; the replay's own seed to 1975); an ADR takes of the three what the count asks for; after it each
  count at most a tenth of HEAD's; a test red before for each rule taken; `npm run sweep:quick` at its bars; the pin
  moved in its own commit. R261's date (1 November 1947) is read with it: if 0 are unfed, R261 is ticked by it.
  - Done (2026-11-30, ADR-1202): a stranger is fed in every world, and on its realm's ground off every network a formation of a nation
    in no war, or one no foe and no water is beside (`quietPatch`). Strangers' losses of ten years 1,635k, 1,310k and 1,251k men
    (seeds 99, 7, 1938) -> 0; garrisons at peace 43k, 137k, 2k -> 0; the replay's to 1975 397k -> 0. The pin 9aaa81c1 -> ea629de9.
    `sweep:quick` at its bars (limits 10 of 10). Tests red before: two of `supply.test.ts`, `worldInvariantsSupply` (new rule
    set), `movement`, `trackStranger1938h`; the replay checker's own lines 6 -> 0.
  - The replay's proof: the checker's six seeds to 1991 0 lines; the ten-year tests green, no WARNING (Axis hunger of 1942 0k,
    Germany 1943 2k, 1944 22k of 100k; coverage of 1944 91, 87, 85, 95 %); the census on sixteen seeds near 23.8 of 23.9, engaged
    16.8, samples 461 (HEAD 22.7 of 24.0, 16.8, 459), least near share 0.958, D-Day 158 on the own seed (188), least 150. The
    tick, pairs at once, cores swapped: +0.4 and +0.6 %. Five specs by hand, 15 of 15, on starts built anew.
  - R263 against HEAD 10 red, 8 within the spread; two beyond: the Soviet share of the line of 15 April 1943 (within 100 km 72 ->
    61 %). Italy's men of 1942 are 156k more on the four seeds: HEAD's seeds 1938 and 3 disband 27 formations on 1 January 1942
    (of eight seeds those two; none of the eight now): R270's cause (the stage's pool), not a threshold of money as first written here. `docs/evidence/R256/red-lines.txt`; put to the user.

- [x] R268 **R94-B1 (blocking): `diploInvariants` reports `mass` on a world where nothing is wrong** (new seed 94003, random
  diplomacy, day 50; the same on 17b43be8). The strategic AI begins Lithuania's massing on Poland with its men at the border; the
  Soviet Union takes that border's one cell later in the hour, and `massBreaks` reads the hour's end. AT: `npx tsx
  tools/diag/diploInvariants.ts 94003 random 1826` 0 broken, the rule still red on the code before R217, 94001, 94005,
  94007, 94009 and 94011 0; a test of the case red before.
  - Done (2026-11-30): `mass` is asked of the hour's end and, where that says no, of the day's first hour as it opened, when the AI
    chose (`openingOf`). 94003, 94007, 94009, 94011 random, 94001 and 94005 (with heroes too): 0 broken to day 1826; the test red before;
    with R217's rule taken out 89404 is red as it was. No source of the game changed.

**Here the critic runs** (focused, PROMPT.md "RELEASES" steps 1 and 2; ADR-1138), with R258, R259 and R262 open (R261 done by R256). Run 94 was it: R268 blocks; the critic
runs again after it with those and R269, R270 and R271 open. **Run 95 (on 330f9149) is the release check:**
no blocking issue, every score at its bar; the open items below before the release, with no critic run after them.
A blocking issue of it becomes an item above them; with none, and every score at its bar, that run is the release
check and the three below are done, with what it finds that does not block, and no critic run after them (ADR-1139).

- [x] R258 **R92-N1: `slowClick` on 3 of 90 new `landingFuzz` runs** (ADR-914: under 5, not blocking; with R223's
  checker). 92115 setup 3517, two groups, orders throughout: "t573's click of 366 not ashore after 13.9 days, its best
  way 6.9" (ashore after 23.3); the same, orders for 8 days: "t48's click of 367 not ashore after 12.6 days, its best
  way 5.6"; 92121 setup 15101, two groups: "t779's click of 270,271,272,273 not ashore after 9.5 days, its best way
  2.4" (`npx tsx tools/diag/landingInvariants.ts 92115 3517 120 92115 30,90 2`, `... 92115 30 2 8`, `... 92121 15101
  120 92121 30,90 2`). AT: the voyage of each named (held up, re-clicked or sailed round), and the three end with 0
  broken with R223's rule as it is.
  - Draft: `.cache/r258/r258.patch` (`git apply`; `src/sim/systems/landings.ts`, `tests/helpers/slowClick.ts`). 92121:
    its four divisions stood ten days at Cardiff beside group 1069 for group 1076, freed off the Caribbean.
    `freedGroup` takes for a gathering landing only a group at its port or there within its wait (`thereWithin`:
    `callWithin`), and `redirectGathering`'s join only such groups or those carrying, the others the AI's again.
    92115's two are the checker's: a division that a later click takes away takes its best way with it, and one whose
    later click leaves it in the same landing is, ashore, still its first. That changes R223's checker, which the AT
    as filed keeps as it is: an ADR, with the case that still breaks on the old rule (92121 does). Read: the three 0
    broken; `landingInvariants1938` and `slowClick1938` green (28 tests); the critic's 90 runs (`--seeds 15 --first
    92101`) 0 broken (3 on HEAD); 66 fresh runs (first 258001) 1 broken on both (258001 setup 3517, two groups, t312's
    click of 365: another kind). To do: named runs in `tests/unit/landingInvariants1938.test.ts`; SPEC's sentences on
    `redirectGathering` and `World.freed`; the named setups and the fuzz before and after; the pin.
  - Done (2026-11-30, ADR-1203): the draft. 92121: its four waited at Cardiff for a group freed far away; 92115's two were judged
    by a division no longer the click's. The three 0 broken (1 each on HEAD, run the same day), in the unit test by name;
    `landingFuzz` first 92101 0 of 90 (3 on HEAD), first 268001 0 of 90; `landingInvariants1938` and `slowClick1938` green.
    Against AT: "R223's rule as it is" (the checker's two needed a change of it): ADR-1203, told to the user. The pin unchanged.
- [x] R259 **R92-N2: after a lost WebGL context a running game comes back paused, and nothing says so** (ADR-1151,
  ADR-1153: a phone at Max and a desk at ×5, 4 to 5 s, the camera and panels where they were, the bar "Paused").
  `critic/scripts/c92_ctxLost.mjs`. AT: at the five supported sizes a line in the news or by the bar says that the
  picture was lost and the game paused, or the game goes on as it was; a spec red before.
  - Draft: `.cache/r258/r259.patch` (`git apply`; `src/app/viewAfterLoss.ts`, `src/app/game.tsx`,
    `tests/unit/viewAfterLoss.test.ts`, `tests/e2e/contextLost1938.spec.ts`): the game goes on as it was. `running` is
    kept with the view; after the boot a game that ran is unpaused, and a loss before the boot is done does not
    overwrite what the first loss kept. The unit test green (4); the spec (the five sizes, and two losses in a row)
    NOT RUN. To do: the spec red on HEAD and green; SPEC's line of ADR-1151 and ADR-1153.
  - Done (2026-11-30): the game goes on as it was; a paused one stays paused, and a loss while it boots keeps what the first kept. Six of
    `contextLost1938`'s eight cases new, red before (five sizes; two losses in a row), green now.
- [x] R261 **R93-N1: the Soviet divisions of Austria starve from 15 September 1947** (peacetime; both codes). The
  Paris treaties end the land link to the Soviet zone of Austria: 87k men in September to December 1947 and 10k in
  early 1948 (8 formations at 48° N, 13 to 17° E, 108 days unfed). The checker's `strangers` does not see them (they
  stand on land their own nation holds). AT: none unfed on 1 November 1947 (`c93_boxMen.ts`), or they go home by the
  treaty; a test red before.
  - Done by R256 (2026-11-30): on 1 November 1947 and 1 March 1948 0 of the 11 Soviet divisions there unfed, nor on 1 November
    1950; they stay (the zone is theirs until 1955). Red before: the checker's `strangers`, day 3545.
- [x] R262 **R93-N2: the replay leaves slivers of the wrong flag for decades** (both codes). From 8 May 1945 to 1991
  the Soviet Union holds and owns 8 cells of Italy's Adriatic coast near Pescara, 11 of Dalmatia's coast (a Soviet
  division on them), 4 by Trieste and single cells at Antwerp and Eupen; Romania 11 cells in Podolia and 6 by Odessa
  (`critic/scripts/c93_holders.ts`). AT: 0 such cells from 1947, measured at the same dates; a bar in the ten-year
  test red before.
  - Run 94's R94-N2: the slivers draw home the divisions of Hungary and Romania from 15 September 1947: 16 (173k men), later 27 (300k) in
    Dalmatia and 13 at the Iron Gates on the own seed. AT besides: 0 Soviet divisions in the two boxes on 1 February 1948 on
    the own seed and 1, 3, 94711 (`critic/scripts/c94_sliverTrace.ts`).
  - Done (2026-11-30, ADR-1204): the annexation of Germany on 8 May 1945 takes no patch of at most 40 cells beside none of the
    Soviet Union's land (`patches`, `strayPatches`): each goes to the nation about it; two handovers of Romania's Podolia and Odessa on 31 August
    1944, two about the Beskids and Lake Ohrid on 8 May 1945. Seeds 1938, 1, 3 and 94711 on 1 February 1948: 0 such patches; 0 Soviet
    divisions in R94-N2's two boxes. `trackPatches1938h` and the ten-year match's bar (1947, 1961, 1985), both red before. Proved with R270
    and R269 (R269's "Done").
- [x] R269 **R94-N1: armies set down on a neutral's ground wait there for a year, with an order across an enemy's line they never take** (R256
  feeds what starved there). The AI's landing for the Congo comes ashore on Portugal's bank; its next step is a foe's cell that
  no cell of its nation is beside (`waitsForFront`), and `repatriationSystem` leaves a march alone: 20 German divisions (219k men) at
  Matadi, up to 354 days (94031), 17 on 94033. AT: `critic/scripts/c94_wait.ts` no wait of over 60 days and no more than
  30k men at once on 94031, 94033, 94041, 94043 and 99, ten years; a test red before. Moves the pin.
  - Done (2026-11-30, ADR-1207): an AI's landing is for no beach foreign to it (`landingOf`'s `nation`), one whose beach became a
    neutral's on the way takes the next or sails home, and a march on foreign ground whose next step is a foe's cell beside no cell of its
    side ends: home, or it stands where no way leads there (ADR-222) and is asked again each day. `c94_wait`, ten years: no wait of 30 days or more on 94031, 94033, 94041, 94043 and 99 (354 days and 219k men before), nor
    on 94001 and 94011. `neutralBeach1938` (10, eight red before). `sweep:quick` green (10 of 10 on the limits); the unit suite, whole, green but
    for `snapshot-perf` (red under load, green alone).
  - The proof of R262, R270 and R269 together, against 9e7319f7: with R274 (ADR-1205): the checker's six seeds to 1991 0 lines (one before R275's); the ten-year
    tests green, no WARNING (Axis hunger of 1942 0k, German 1943 4k, 1944 14k; Paris 18 June 1940, 779 French cells; coverage of 1944 92 (70), 85 (82), 91 (94),
    94 (92) %); the census on sixteen seeds near 23.7 of 24.0, engaged 17.1, samples 459 (23.8, 16.8, 461), least near share 0.957, D-Day 165 on the own
    seed, least 142 (158, 150); R263 3 red, all within the spread (`docs/evidence/R262/red-lines.txt`). Italian formations of 94713 and 93711 0 gone.
    The tick, own seed, pairs at once, cores swapped: +0.8 and +1.5 %. Five specs by hand, 15 of 15, on starts built anew.
    A course on the way (R270 with R269, without R274) had a quiet Normandy on seed 3 (97 of 200 samples): both armies stood by, no cause of these rules; gone with R274's.
- [x] R270 **R94-N3: on some seeds a stage takes a whole allied army off the map in an hour** (2 to 3 January 1942: 39 Italian divisions,
  378k men, on 94713; 19 on 93711, to the pool; before R256 27 divisions on the own seed and 3; `c94_gone.ts none 1941-12-30 10
  ITA`). AT: under 50k men of it on 94713, or a news row that says so; the cause traced first.
  - Done (2026-11-30, ADR-1206). The cause: the stage of 2 January 1942 set them down on an ally's fed land within 40 steps alone, and
    theirs was 41 and more off. Now as far as their own (80). 94713 and 93711, Italy, Romania and Hungary: no formation gone (39 and 19
    of Italy's before); seeds 1938, 3, 93711 and 94713 have 75, 70, 66 and 71 Italian formations in the East on 15 January 1942. Eight
    cases of `trackFedGround1938h`, red before. Proved with R262 and R269.
- [x] R275 **The checker's `strangers` reports a division an hour from home** (found by the proof of R262, R270 and R269; seed 5, 9 May 1945: an Italian
  formation in Carinthia, bound over Italy for France, its next step Italy's own land, which the game leaves to it, R257d). AT: the line gone, nothing of
  the rule else.
  - Done (2026-11-30): such a step is on its way, as a march home is. Seed 5 0 lines (1 before), the other five as they were; a wait at that step cannot last, nothing bars
    a step onto its own side's land.
- [x] R274 **The replay's Soviet Union has nobody on the Finnish half of its line** (found by the proof of R262, R270 and R269). On 15
  January 1944 none of its divisions stood along the 150 cells north of 60 N but a few stragglers, so the ten-year test's bar (50 % of the
  line's cells with a Soviet formation within 100 km) was met by where those were: 65 % on HEAD's own seed, 49.7 with R270,
  50.0 to 71 over twelve seeds of HEAD. AT: at least six Soviet divisions north of 63 N, fed, on 1 July 1943, 15 January and 1 July 1944 (the ten-year
  test, red before); the group's proof.
  - Done (2026-11-30, ADR-1205): eight of the twenty divisions of 15 January 1943 are the Karelian Front (Murmansk, Kandalaksha, Ukhta, Belomorsk, two each),
    kept to 4 September 1944. Ten seeds on 15 January 1944: 62 to 79 %, mean 69; the own seed 71 (49 to 77, mean 60, without). Proved with R262.
- [x] R271 **R94-N4: at 734 × 343 the chart opened from the ranking lies under it** (15 % of it and its close button; the same on run 93's
  build). AT: `critic/scripts/c94_chartOver.mjs` `covered` 0 and `closeUnder` false there.
  - Done (2026-11-30): on a phone on its side the ranking gives way to the charts and is back as they close
    (`phoneTaps1938`, red before: 70 points covered).
- [x] R272 **R95-N1: at 734 × 343 the replay with God Mode on leaves a nation's panel with none of its content** (the bottom bar takes 160
  of 343 px, the panel keeps 128 and its heading, Take control, red line and tabs take all; `critic/scripts/c95_godPanel.mjs 734 343 rep`).
  AT: at least 60 px of a tab's content there without scrolling; a spec red before.
  - Done (2026-11-30, ADR-1208): in a view at most 400 px high, with a nation's panel open, the God tools' heading and red line give way; the red line of
    the panel stands beside Take control, the replay's next event beside the date. 60 px and more of each of its three tabs (5 before; `phoneTaps1938`).
- [x] R273 **R95-N3: on a phone the bottom bar's buttons are 22 px high** and nothing about them answers a tap (the speed's 22 × 27, the
  camera's 21 × 36, rows 25 px apart; the title's year slider 16, Replay / Play free 23; `critic/scripts/c95_godToggle.mjs`). AT: each row
  answers taps over at least 28 px at the four touch sizes; a spec red before. R95-N2 (a world at 0 ticks under sixty processes, not
  reproduced in ten runs) is on the watch list.
  - Done (2026-11-30): every button of the bar, God Mode's too, 28 px high on a phone; the title's year slider, Replay and Play free
    the same (`phoneTaps1938`, red before at all four sizes).

## Found, for the user to pick (ADR-1191 (2))

Flaws found in passing that this cycle did not cause: one entry each, no box, with what a player sees, since which
release, and its cost as guessed. Not a batch: "continue" takes none and the critic does not wait on them. The list is
put to the user with the message after a critic run, and again at the stop after the tag; the loop does not wait for the
answer. An entry goes into a batch, with its box, only when the user says. Those parked since ADR-1170 went into
Batch 63 (ADR-1192).

- **The gate does not run the tests that read the sources from the disk** (`loopBounds`, `lint-rules`, `dmath`): they import
  nothing of `src/`, so `vitest related` leaves them out, and `loopBounds` was red on `main` from 111a69dc (29 November 2026) until
  the next full run. A player sees nothing. Since ADR-1143's test (R215). Guess: an hour (run them with `specRefs` on any change in `src/`, 4 s).

## Released

- `release-2026-11-03b` (2026-11-03): R0a–R0i and Batch 1 (R1–R5, R7–R15), in CHANGELOG.md for
  players; the items with their evidence in `docs/history/ROADMAP-release-2026-11-03b.md`.
- `release-2026-11-10` (2026-11-10): Later (R6, R16–R44) and Batches 3–13 (R34–R58), and R61a of the release
  checks, in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-11-10.md`.
- `release-2026-11-11` (2026-11-11): Batches 14–16 (R59, R60, R61a's follow-ups, R62 the historical track, R63, R64), in
  CHANGELOG.md for players; the items with their evidence in `docs/history/ROADMAP-release-2026-11-11.md`.
- `release-2026-11-13` (2026-11-13): Batches 17–23 (R65–R79: armies on the replay's fronts, Cold War blocs, a start from any
  year, the replay to 1975, a faster tick, runs 63–67's findings, the gate on the GPU), in CHANGELOG.md for players; the
  items with their evidence in `docs/history/ROADMAP-release-2026-11-13.md`.
- `release-2026-11-15` (2026-11-15): Batches 24–31 (R80–R88: the replay to 1991, run 67's "not 9" items, the year's
  card, runs 68–72's findings, the release checks), in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-11-15.md`.
- `release-2026-11-17` (2026-11-17): Batches 32–42 (R89–R137: the map's look, a war's opening and its fronts, the review
  of the game's pictures, runs 73–75's findings), in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-11-17.md`.
- `release-2026-11-19` (2026-11-19): Batches 43–53 (R138–R199: the director, the borders' time-lapse, History's rows to their place,
  the sea lift, the phone's layouts and war row, runs 76–85's findings; the first release on one focused run,
  ADR-1138), in CHANGELOG.md for players; the items with their evidence in `docs/history/ROADMAP-release-2026-11-19.md`.
- `release-2026-11-20` (2026-11-20): Batches 54–59 (R200–R224: the narrow desk's legend and war row, the phones' bars, the long step's
  world, the peace line of few nations and its reasons in History, wars only where an army stands or a lift carries it,
  a massing's army that finds a way, runs 86–91's findings), in CHANGELOG.md for players; the items with their evidence
  in `docs/history/ROADMAP-release-2026-11-20.md`.
