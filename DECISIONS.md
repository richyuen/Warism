# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1334 · 2026-12-18 · accepted · R406's remembered place is the rise's own flight's; R405 and R410 checked wider

- **Context:** a review of the batch before the critic run. ADR-1329 (R406) kept where a rise flies to and trusted
  it at the next dive "while a flight is under way": any flight. After one battle the place stayed kept; "To its
  fight" (a flight) and then "Fight this battle" while it flew took the last battle's "before", and leaving sent the
  map there. Caused this cycle, so fixed in the batch.
- **Decision:** the controller tells its flight apart (`CameraController.flight`); `rise` keeps its own, and a dive
  takes the kept place only while that same flight is under way.
- **Evidence:** `battleAgain1938.spec.ts` gains the case: after the first two battles the map is flown elsewhere and
  lands, a second flight begins, the battle is pressed and left. Red on ADR-1329's code (back at 1024, 512 from 724,
  412 at both sizes); now where it was at the press.
- **R405 on the critic's own battle:** `battleOpeningCards1938` gains seed 101403 with heroes, 20 days, formation
  379, 393 x 659 by a finger (run 101's "what 8 needs" case: 9 of 36): 36 of 36 of the enemy's clear, 33 of 33 of the
  player's, the camera 67.5 off. The spec logs the line's width and its closest two balls: 3.4 to 9.3 px apart, so a
  ball drawn wider would cover its neighbour. ADR-1328's "about 8 px" is the critic's measure (8.9 px at 59.9 off)
  scaled to 63.8 and 67.5 off, not measured here.
- **R410 on the other phone-sized specs:** the 38 spec files with a phone's view that ADR-1330's seventeen left out:
  180 tests green at 4 workers, and the four of the clock's 21 green.

----

## ADR-1333 · 2026-12-18 · accepted · The takeover looks down on the best place among the two armies; on the enemy's line where both cannot be seen (R409)

- **Context:** critic run 101's fifth: at 734 x 343 the takeover showed 7 of 30 of the enemy's, where 852 x 393 had 21
  of 24. Not the size: R404's own battle (formation 392, 34 against 35) has 23 of 34 and 27 of 35 at 734 x 343, before
  and after. The critic's battle is one division among five (seed 97405 with heroes, 25 days, formation 377): 6 of 18
  of the player's and 15 of 30 of the enemy's here. R404 chose between two places, its home and the armies' middle.
- **What a short view can show:** the takeover is from where a ball is as wide as on the map (R395, the user's), 43
  units off here, looking down: a view 343 px high shows between its bars a strip of the field about a dozen units
  deep. These two lines are farther apart than that. No place shows most of both.
- **Decision:** `descend` takes the two sides' units and tries 81 places across the box they stand in. Where some
  place has more than six in ten of each side in view: the one with the most of the side seen least. Where none has:
  the one with the most of the enemy's; the player's own line is where the camera is going, and is whole when it
  stands (R389). No farther off for it (R395).
- **Not done:** farther off at the takeover, or a slanted view there, for both lines: either undoes the matched
  heights the user asked for.
- **Evidence:** `battleOpening1938.spec.ts` gains 734 x 343 on R404's battle (R404's bar, green before and after:
  not the finding) and on the critic's: 28 of 30 of the enemy's at the takeover (red before: 15), none of the
  player's there, 18 of 18 where it settles. For that case alone the bar on the player's line at the first frame is
  not asked: it cannot be met. The other four cases as they were (the desk whole, 852 x 393 27 of 34 and 28 of 35).
  `battleOpeningCards1938`, `battleHandover1938`, `dioramaLink1938`, `dioramaSeaLink1938` green.
- **Seen in passing:** upright (393 x 852) the takeover now has the enemy's line (35 of 35) and not the player's in
  the spec's band, where it had the reverse; it settles on both as before (R405).

----

## ADR-1332 · 2026-12-18 · accepted · While a battle has the page no key reaches the map; under the clouds Escape leaves (R408)

- **Context:** critic run 101 (R101-N4): under the clouds Escape closed the formation's panel behind them and the
  battle still came. Measured here: the arrows and W, D moved the map's camera, the number keys changed its mode.
- **Decision:** from the press of "Fight this battle" until the battle is left, a `keydown` on the game's window
  stops at the hud's first listener (in the capture): nothing of the map, the panels, the map modes or the clock
  hears it. Under the clouds (the diorama not yet shown) Escape is "Leave the battle". Once the diorama is shown the
  keys are its own frame's, and Escape on the game's window does nothing: a battle is not left by a slip of a key.
  A key's own doing is not prevented (Enter on the focused "Leave the battle", Tab, the browser's keys).
- **Also swallowed meanwhile:** F2 (the map's screenshot), Ctrl+A.
- **Evidence:** `battleKeys1938.spec.ts` (new), the clouds held closed by the test: nine keys held two frames each
  leave the camera, the map mode, the pause and the speed as they were (red before: the camera 0.08 cells off, the
  scale 402 to 395, the mode "puppets"); Escape leaves, the panel still open, the map back to the digit; a second
  Escape then closes the panel. `battleClouds1938`, `battleHandover1938`, `dioramaLink1938`, `dioramaEarlyKeys`,
  `battleAsked1938`, `battleAgain1938` green after.

----

## ADR-1331 · 2026-12-18 · accepted · "Fight this battle" says it is preparing at the press (R407)

- **Context:** critic run 101 (R101-N3): in a running game the button read "Preparing the battle…" 36 to 401 ms after
  the press: the words waited for `hud.diorama`, which is set when the worker has told the battle, and a running
  game's worker is in its hour.
- **Decision:** `hud.fightAsked` holds the formation from the press until the worker has answered; the button's words
  and `aria-busy` read it too. A second press meanwhile asks nothing (before, two presses inside the worker's answer
  asked twice).
- **Evidence:** `battleAsked1938.spec.ts` (new): the worker's answer is held by the test until the button has been
  read, so no time is judged. Red before ("Fight this battle" while held). `battleClouds1938` green after.
- **Not measured:** the milliseconds themselves on a running game; the words now come with the next render after
  the press.

----

## ADR-1330 · 2026-12-18 · accepted · On a phone the panels' close buttons and the war row's sides are 28 px (R410)

- **Context:** the critic's walk has listed "the panels' × 22 x 22, the war row 16 px high" for five runs, and run 101
  names them as one of three things that hold `uiUxPolish` at 7. The user: "add it".
- **Decision:** at 600 px wide or less, or 500 px high or less: every panel's close button (`.panel-close`,
  `.nuke-close`) is 28 x 28, with 3 px of it outside its box so that no panel's head is taller (the first try made
  the relations graph 145 px high on a phone on its side, under `relationsTap1938`'s 150); a war banner's sides and
  the "+N" are 28 px high, the banner 36 from 24; the ticker stands 12 px higher above the row.
- **The swords are not a target of their own:** their press is the banner's (the war's battle), and the banner is 170
  px wide or more. Counted as the banner in the spec.
- **Not taken, and still in the walk's `small` (under 24 px one way):** the ticker's rows (18 high), the panels' tabs
  (17), "Take control" and "Release control" (19), the ranking's and the legend's toggles (14, 16), the settings',
  history's and relations' selects (19 to 21), the editor's tools (19), the relations' zoom (27 x 20), the player's
  label (15). Each is a layout of its own on a phone; put to the user.
- **Evidence:** `phoneControls1938.spec.ts` (new) at 734 x 343 and 393 x 659: red before (× 21.8 x 21.8, sides 16.4
  high), every one 28 or more now and its corners its own to tap. By hand after: `phoneLayout1938`, `phoneTaps1938`,
  `ticker1938`, `warBannerRows1938`, `peaceLine`, `panelCompact1938`, `relationsTap1938`, `touchMenu1938`,
  `chromeCover1938`, `barNarrow1938`, `landingsBar1938`, `landingsBarPanel1938`, `warToDeath1938`, `nukeAlert1938`,
  `carrierStrikeRow1938`, `seaClosingRow1938`, `orderRowsBrief1938`: green (125 tests).
- **Not tested:** the critic's walk itself (its script writes into `critic/`); the other specs that read the war row
  at a desk's size, which the rule does not reach.

----

## ADR-1329 · 2026-12-18 · accepted · A dive begun while the map rises is from where the rise was going (R406)

- **Context:** critic run 101 (R101-N2): "Fight this battle" pressed again 300 ms after leaving a battle, and left
  again, left the map elsewhere. `MapView.dive` took "where the camera was" from a camera still flying back.
- **Decision:** `rise` keeps where it flies to (`risingTo`); a `dive` begun while that flight is under way takes it
  as its "before". A flight ended, or the camera taken by hand (no flight), and the camera's own place is "before" as
  it was.
- **Evidence:** `battleAgain1938.spec.ts` (new), at 852 x 393 and 1600 x 900: the second press is made when the hud
  has let the battle go and the controller says it flies (a state, not a time: no bar on the clock). Red before: the
  map at 1669, 411 and a scale of 1.47 from 1024, 512 and 0.35; and at 1698, 406 and 33.94 from 0.79. Now back to the
  digit at both.

----

## ADR-1328 · 2026-12-18 · accepted · Upright, the diorama's home view looks ahead for the enemy's line, and the cards are folded (R405)

- **Context:** critic run 101 (R101-N1): at 393 x 659 a battle of 36 balls a side opened with 9 of 36 of the enemy's
  balls where a player could see them; the rest under the title and the sides' cards. Measured here on formation 392's
  battle (34 against 35), a ball counted only where the canvas is on top at its point: 6 of 35 at 393 x 659 and 0 of 35
  at 393 x 852. `battleOpening1938`'s upright case (R404: "the home view there has both") passed: its band starts 60 px
  down and the cards ended 182 px down.
- **Three causes.** (1) The field was fitted once, before the cards had their pips: the rig knew a top bar of 72 px
  for cards that ended at 182. (2) The home view looked at the player's line and stood off until it fitted the width:
  the enemy's line lay wherever that left it. (3) The cards themselves took three tenths of a short view.
- **Decision.**
  - The field is fitted again whenever the top cards change size (a `ResizeObserver`; a `still` page settles at once).
  - Upright (`aspect < 0.85`), `frameOn` takes the enemy's line too: the home view looks up to 24 units ahead of where
    it was asked to, and from 38, 34, 30 or 26 degrees up, the first that has every enemy ball between the bars with the
    camera at most 1.12 times as far off as the player's line alone needs; failing that, what shows the most of them.
    Wider views are as they were. The sea is as it was (it keeps every ship already).
  - At 560 px wide or less the cards are folded: the title over the date and the weather on one line, a flag 30 x 20,
    pips 7 px. They end 128 px down where they ended 182.
- **Not done: a floor under the ball's width** (the critic's other fix). The player's whole line in view is the
  user's rule (ADR-1310), and a line of 17 balls across fills 393 px whatever the camera does; a floor would put its
  ends off the page. The balls are a little smaller for the enemy's line: the camera stands 63.8 off at 393 x 659 where
  it stood 57.2, and 77.2 at 393 x 852 where it stood 74.0 (a ball about 8 px wide). Put to the user.
- **Evidence:** `battleOpeningCards1938.spec.ts` (new): red before at both sizes (6 of 35 and 0 of 35), now 35 of 35
  of the enemy's and 34 of 34 of the player's clear at both. `battleOpening1938`, `battleHandover1938`,
  `dioramaTouch`, `dioramaSeaTouch`, `dioramaHint`, `dioramaQuick`, `dioramaLink1938`, `dioramaEarlyKeys` green (the
  touch spec was red at first: the re-fit moved a `still` page's camera; hence the settle).
- **Not tested:** the critic's own probe (`c101_open.mjs`: it writes over run 101's evidence); Safari; a real phone.

----

## ADR-1327 · 2026-12-18 · accepted · The specs that judge the clock run after the others, two at a time (R391, and R401's Found entry)

- **Context:** `maxGlide1938` was red in the suite and green alone at two releases; R391 asked for a sample big enough
  to be green in the suite. R401 found some thirty such tests, on either GPU, and left them on the Found list; the
  user's order for this batch took "any other found" items.
- **What was measured:**
  - The sample is not it. Alone, 156 of 240 frames have the sprites partway (twice, and 23 to 29 of 40 before).
    Beside `nationEnded1938`, `directorFights1938` and `soundRender` at 8 workers: 156 of 288, 105 of 240, 40 of 240,
    with 6 to 8 snapshots of new ticks where there are 130 alone. The page's sim has a twentieth of its time, the
    sprites stand at the end of a step and wait, and the spec says so truthfully. No sample makes that green.
  - Sixteen spec files held every red seen twice in four runs of the suite. By themselves: 8 of their 71 tests red at
    4 workers (24 min), none at 2 (32 min).
  - The other 736 tests at 8 workers without them: 3 red in 52 min, each green alone, against some 35 red in 72 min.
- **Decision:**
  - `CLOCK_SPECS` (`tools/gate/render.ts`) names those sixteen; a Playwright project `clock` has them and `chromium`
    leaves them out. The gate, `check:review` and `npm run e2e` run the others first, then `--project=clock
    --workers=2`. A red test of either is run again alone as before. A changed clock spec is run in its project.
  - A spec joins the list when its measure is the clock's and it is red in the suite and green alone, seen twice.
  - `maxGlide1938` samples 240 frames; its bars are as they were.
- **Why not fewer workers for all:** the other 736 are green at 8 but for three; at 2 the suite would take hours.
  **Why not a bar that gives way under load:** that is a test weakened; the measure is right and the load was wrong.
- **Consequences:** the suite is 84 min in two runs with three files run again alone, where it was 72 min and some
  thirty-five files run again alone (the release's browser stage took 2 h 11 min). A clock spec named by hand with
  `--project=chromium` finds no test: `--project=clock` (CLAUDE.md). `gate.test.ts`: the runs, each name a file.
  R391's AT asked for five runs of the suite; `maxGlide1938` was run five times at 2 workers beside
  `directorFights1938` (155 to 168 of 240, green), once in the clock project's whole run (green), and with a step at
  Max given no length (0 of 240, red). ADR-1323's reds of load are these; its Found entry is closed by this.

----

## ADR-1326 · 2026-12-17 · accepted · A battle from the map is taken over above the middle of the two armies (R404)

- **Context:** critic run 100 (R100-N5): the diorama opens on the player's line with the enemy out of view. ADR-1310
  declined a home view of both lines (balls four to five times smaller, too small to tap) and left "an opening that
  shows both deployments before it settles" to the user, who took it (ADR-1320). ADR-1316 (R395) since made the
  opening from the map a way down from the map's own height, which may go no farther off.
- **What was measured first:** the page of its own opens from 0.8 of the distance its whole field fits in: every unit
  of both sides in view for 1.5 s (a phone sideways) to 3 s (upright, a desk). Nothing to do there. From the map, at
  the takeover: 31 of the enemy's 35 in view at a desk and none 0.5 s on; 9 of 35 on a phone held sideways; upright
  none, and all 35 once settled, the home view there being far enough off for both.
- **Decision** (`CameraRig.descend`, the land battle):
  - The camera takes over looking down on the middle of the two armies, where more of the battle's units are in view
    from there than from over its home (counted between the page's bars); else over its home as before (upright).
  - The distance is R395's: a ball as wide as the map's. It goes no farther off.
  - The way down is 0.7 s longer then, and what it looks at is its home by 0.65 of the way, before it is close: led
    the other way (looking at the middle until late) the player's own line left the view in mid flight.
- **Result:** at 1600 x 900 both armies whole at the takeover and for the first tenth of the way; at 852 x 393 30 of
  35 and 27 of 34 (the map's ball size leaves no room for both whole); at 393 x 852 as before.
- **Not done:** the home view at a desk and sideways still shows the player's line alone (ADR-1310's reason stands:
  the balls' size). The sea's opening is not touched: its home keeps both fleets' ships in view already.
- **Consequences:** `battleOpening1938.spec.ts` (new; red before at the desk and sideways); `battleHandover1938`,
  `dioramaLink1938`, `dioramaSeaLink1938`, `dioramaHint`, `diveTo1938` green with it; `battleClouds1938` at
  393 x 852 red once beside them at 4 workers and green alone, as in every suite run of the day (the Found list).

----

## ADR-1325 · 2026-12-17 · accepted · `warBannerRows1938`'s phone row waits for the row, not 400 ms (R403)

- **Context:** the case forces two wars of Nationalist Spain's, makes peace in the others and reads the banner row.
  Alone it found one war of Spain's on the row, twice; in the suite it was green.
- **What was found:** at the case's hour the sim has Spain's wars and no other, as the case itself asserts before it
  reads the row. The row is drawn from the HUD's figures, which with the game paused come about a second after the
  sim's: logged every 250 ms, the row had "Spain ⚔ Italy | Japan ⚔ China" until 1.1 s and Spain's two from 1.3 s. The
  case read at 0.4 s. Under the suite's load its own steps took longer than the figures did.
- **Decision:** the case polls the row until it has two banners of Spain's (20 s at most), then asserts all it did.
  The code is not changed: figures a second late on a paused game are the HUD's pace, not a flaw of the row.
- **Consequences:** green alone five times (19 to 26 s) and at 8 workers beside two heavy specs.

----

## ADR-1324 · 2026-12-17 · accepted · A step of `check:review` is run again only when what it reads changed (R402)

- **Context:** `check:review` kept its results under one key, the whole tree but its documents. At
  `release-2026-12-17` a change of one browser spec ran every stage again, some three hours (ADR-1313), and the user
  asked why a test's change reruns what cannot read it.
- **Decision:** a key a step (`stepKeys`, `tools/gate/review.ts`), the tree without what the step cannot read:
  - typecheck, lint and build: the whole tree, as before (a minute together).
  - the unit tests: without `tests/e2e`. The two that read the specs from the disk, the gate's own
    (`SPEC_READERS`), have a step to themselves at the whole tree's key (`test:specs`); it takes the unit step's
    result where that ran in the same run.
  - the sweep: without `tests/e2e` and `tests/unit`.
  - the browser suite: by spec. A spec's key is the tree without the unit tests, the sweep and every spec file, and
    its own file's hash; the perf specs' step the same with theirs. The suite runs the specs with no green result at
    their key, by name (60 to a run: a command line's length), all of them as one run as before.
  - A result is taken only when it is at the step's key and green. A red one is written, and the step runs again:
    a run cut off after a red spec runs that spec again, not the suite.
  - The record's old shape holds nothing to take: the first run after this runs all.
- **Why these lines:** no unit test but the gate's two names the specs' folder in its code, which a test holds
  (`gateReview.test.ts` reads each); the sweep's tests import `src/` and `tests/helpers` alone; one spec reads
  `tests/unit/dmath-golden.*`, which is no test and stays in the specs' key. A helper beside the specs
  (`tests/e2e/*.ts`) moves every spec. Where a line was in doubt the file stays in the key: a sweep test moves the
  unit step's.
- **What it does not do:** a spec green alone at its key is not run again under the load of the whole suite; the
  release's suite run was what found `maxGlide1938` (R391). A release after a change of source runs all of it, as
  before. `npm run check:full` keeps no result.
- **The release's other checks are as they were.** A critic run before every release (ADR-1039, ADR-1138) and the
  bench after it (ADR-1139) are the user's rules; a release whose game is the last tag's to the byte could go without
  both, and that is put to the user, not taken.

----

## ADR-1323 · 2026-12-17 · accepted · The browser suite asks Windows for the high-performance GPU (R401)

- **Context:** on a laptop of two GPUs Windows gives a browser the integrated one. The suite's pages drew on the Intel
  UHD beside an RTX 3070, and the release's check had 41 first-time reds at 8 workers (ADR-1312, ADR-1313).
- **Decision:** `--force_high_performance_gpu` joins `GPU_ARGS` (`tools/gate/render.ts`), as the bench has it.
  `tests/e2e/gateGpu.spec.ts` reads the page's renderer: never the CPU's, and the discrete adapter where Windows lists
  one. `E2E_GPU=windows` leaves the choice to Windows, for a run to compare with.
- **What was measured** (the whole suite, 804 tests, 8 workers, 17 December; each run 1.2 h): 38 and 33 red on the
  discrete GPU, 36 on the integrated one. The reds of drawing (`camera`, `countryballs1938`, `fightCamera1938`,
  `formationClickPanel1938`, `godMove1938`, `labelFades1938`, `morphRatio1938`, `timeLapse1938`) were in the
  integrated run and in neither discrete one (one integrated run: two runs alike differed by nine tests, so this
  is likely and not shown). 26 tests were red on both and are not drawing: sound rendered against the clock, runs at
  Max, the director's watch. `settings1938`'s low view was red in both discrete runs alone, and is green alone there:
  its world was 12 rows of history short in 90 s.
- **Why:** the frame-rate specs should measure the GPU a player's browser would be given when asked, and it costs a
  switch. It is not what the R392 note hoped: most of the suite's first-time reds are on either GPU, and the suite is
  no shorter for it. Their cause was not measured; they judge the clock, with eight pages and their sims' workers on
  eight cores.
- **Consequences:** the reds of load stay, each run again alone by the gate; they are on ROADMAP's Found list for the
  user. This processor has cores of one class, so R328's pinning does nothing here. `render.ts`'s 8.7 min of 13
  November is no longer the suite's time; the comment is left as dated.

----

## ADR-1322 · 2026-12-17 · accepted · A formation's men lost by hand are its men before less its men after (R400)

- **Context:** the game counts a formation's men as its elements' strengths by their units' men, rounded
  (`recomputeStrength`); a unit's men are its manpower over its size, not whole. The diorama's result
  (`formationResult`) rounded the sum of the men lost: before less after, each rounded, can be a man from it. So the
  summary said 6,382 left and the panel, after the game took the result, 6,381.
- **Decision:** `lost` is `round(men before) - round(men after)`, the two figures the game shows. What the game takes
  (each unit's strength left) is as it was; only the figure told changes, by a man at most.
- **No sim rule:** `src/app/diorama/forces.ts` is the diorama's; `battleResult` is untouched and seed 99's pin stands.
- **At sea** the result is whole ships and a share of damage each; no sum is rounded twice.

----

## ADR-1321 · 2026-12-17 · accepted (the user's request) · A phone's folded strip has the diorama's most given orders (R399)

- **Context:** since ADR-1302 a phone's orders and controls are a drawer behind ☰, which the next order shuts: two taps
  an order (critic run 100's design objection). ADR-1319 put Select and Line over the field for the same reason.
- **Decision:**
  - The folded strip has, after ☰, "?" and the pause: on land **All**, **Hold** and the **reinforcements** (only where the
    player has some, off until their hour, as the drawer's); at sea **All** and **Stop**. One tap each; the drawer is
    not opened by them.
  - They are buttons of their own (`.quick`), drawn only in the folded strip. The drawer is whole as it was, so what
    shows that it is shut (its "All" hidden) still does.
  - Upright the hint has the line above the strip's buttons: beside them it was a column 100 px wide.
  - Shown by the view's size, as the drawer is, not by a finger's use: a narrow window with a mouse pays the two taps
    too.
- **Rejected:** the orders in the `.hand` column over the field (five buttons of 40 px on a phone held sideways take
  the field); Concede and Break off in the strip (a tap by mistake ends the battle); the kinds of unit (a tap on a
  unit twice picks its kind).

----

## ADR-1320 · 2026-12-17 · accepted (the user's decision) · The Found list of 17 December goes into Batch 77

- **Context:** asked what to do besides the roadmap, the list was put to the user, who took all six: "let's do those
  two" (the orders on a phone, the one man off), "then gate speed, then smaller map items and any other found or
  roadmap items, then critic run."
- **Decision:** R399 to R404 in Batch 77, in the user's order, before R391: the orders on a phone (R399), the one man
  off (R400), the gate's GPU (R401) and reruns sized to the change (R402), the war banner's phone row (R403), the
  opening on both deployments (R404). R401 before R391, whose bar is five suite runs: the GPU changes what they
  measure. The critic runs when the batch has no open item (ADR-1039); the user asked for the run, not a release.
- **R402 changes rules of the user's** (ADR-1039, ADR-1138, ADR-1139: what a release reruns): by the user's yes to
  "gate speed"; its ADR names what changes.
- **R404 stands against ADR-1310 and ADR-1316** (R386 was not taken; a battle from the game goes no farther off than
  the map left it): read first, and put to the user if the two cannot both hold.

----

## ADR-1319 · 2026-12-17 · accepted (the user's request) · A finger's modes in the diorama are buttons, not a long press (R398)

- **Context:** a finger could slide, pinch, pick one unit and order it. It could not turn the view, pick several units
  freely or draw a formation's line, and a tap that slid 5 or 6 px was lost. The game's map picks by a long press; the
  user says that does not work on Safari, which sends no such event and has its own use for a held finger.
- **Decision:**
  - **Select** (land and sea), a button over the field by the right thumb, not in the drawer: while it is on one finger
    draws the box a mouse does, a tap adds a unit or takes it out, and nothing is ordered (a tap that misses a unit would
    send the army off). What a box picks is added. Two fingers are the camera's whatever the mode.
  - **Line** (land, with balls picked): the next drag is the line they form, as the mouse's right drag; it is off again
    after one. A tap under it orders nothing.
  - A mode on says in the hint's place what its drag does. Both are shown only while the page is used by a finger.
  - **Two fingers** also turn the view, the ground with them, once they have gone 10 degrees round (a pinch rolls a
    little); at sea they now slide it too.
  - **A tap** may slide 14 px (`TAP_SLOP`), and counts where the finger came down. A mouse's click is as it was.
  - On the page a held finger selects no text and opens no menu (`user-select`, `-webkit-touch-callout`).
- **Rejected:** a long press timed by the page (Safari's own gestures begin on the same hold, and nothing says it is there);
  the buttons in the drawer (two taps for each change of mode).
- **Not checked:** Safari itself; the specs send touch events to Chromium.

----

## ADR-1318 · 2026-12-17 · accepted (the user's request) · The clouds over a battle's loading are flown through (R397)

- **Context:** ADR-1317's two banks closed from the sides and parted to them: "more like a curtain" (the user).
- **Decision** (changes ADR-1317's look; its order of things stands):
  - A haze nothing is seen through, and before it five sheets of cloud (`src/ui/clouds.ts`), each growing as one over its
    distance, thin when far and when past, one after another without end. Leaving the battle they go the other way: the
    camera rises.
  - Parting, the haze clears first and the last sheets rush past after it, so the battle is first seen between clouds.
  - The clouds are billows of folded noise lit from above, painted once a session into three canvases of 512 px (two are
    used again, mirrored), 64 rows at a time while the map flies: 0.15 s in all on the laptop.
  - Still only transforms and opacities. 1.1 s after they part the sheets are taken away, so that the battle's frames do
    not pay for them.
- **Measured** on the integrated graphics: 60 frames a second under the clouds between the page's stalls, on the phone's size
  and at 1600 × 900; with the battle in sight too, some 35 at 1600 × 900. The stalls are the loading's, as before;
  recorded, the screen stood still for 0.5 s at the most in a first battle and a third.
- **Rejected:** clouds in a shader of their own (the page's thread would have to draw them, and it is held).

----

## ADR-1317 · 2026-12-17 · accepted (the user's request) · Clouds close over the map while the diorama loads, and hide the change from one to the other (R396)

- **Context:** the diorama's page runs on the game's own thread, so its loading holds the game's page: after the press
  nothing moved for 1 to 4 s, then the map flew. Measured on the laptop's integrated graphics, a first battle: models
  0.35 s, the field built 0.6 s, the first picture 1.4 s or more, the browser's first audio context 0.75 s just as the
  battle showed.
- **Decision** (changes ADR-1316's order, its fade, its wisp and its slow closing in, which are gone):
  - **The order:** the button says "Preparing the battle…" at the press; the map flies to the handover; two banks of
    cloud close over it (0.45 s), with the same words and "Leave the battle"; only then is the diorama's frame made. The
    overlay shows under the closed clouds, and they part when the frame says it has drawn the view it took over, so a
    ball of the map is never seen turning into one of the diorama. The sizes match as before (R395).
  - **The way out:** the diorama's camera goes up, the clouds close over it and part from the map.
  - **The clouds move while the page is held:** only transforms and opacities, under way before the loading begins, which
    the browser carries on by itself. Each bank is painted once into a small canvas (`src/ui/cloudBank.ts`): as gradients
    of the style they were painted again for every frame, 5 a second.
  - **A shorter hold** (`src/app/diorama/warm.ts`): the graphics card's programs are made beside the page's work, and what
    three asks of each is asked before the first picture, not in the middle of it, where each answer waited for all that
    picture had sent; the battle's two views are drawn once unseen. The audio context is made under the clouds too, and
    sleeps until the battle shows (`DioramaSound.prepare`).
  - **A slow line:** the frame is waited for 30 s, not 6, for there is a way back; a frame that fails says so and is shown
    with its words.
  - **Less motion asked for:** the clouds are there and gone, and stand still.
- **What is left:** on the integrated graphics at 1600 × 900 the page is held up to 1.7 s at a time for a first battle and
  0.6 to 0.8 s for later ones; recorded, the clouds stood still for up to 0.7 s of a later battle's (the first was not
  recorded after the last change). The phone's size, on the same machine: no stop of the clouds over 0.3 s.
- **Rejected:** a spinner over the frozen map (it says wait, and the change from sprites to models stays in sight); the
  first picture sent to the card in parts (slower, and no smoother).

----

## ADR-1316 · 2026-12-17 · accepted (the user's request) · The map hands a battle over to the diorama where a ball is as wide in both (R395)

- **Context:** the user, of the dive of ADR-1286: "it zooms in really close to the countryball sprites on the main map
  so they're really big, and then it switches to diorama and goes back to a large height again and zooms in". The map
  went to 1 m a pixel, a ball some 450 px wide; the diorama opened 2.4 times as far off as its whole field fits, a ball
  2 to 4 px wide. The user took the matched heights, and asked "what happens when the map camera is already zoomed in
  all the way?".
- **Decision** (changes ADR-1286's dive and opening):
  - **One measure:** the width of a ball on the screen. `src/shared/battleHandover.ts` says where the map stops: from
    farther out, at the least of a range (6.6 px on a phone held upright, 10.6 px on a 900 px high desk); inside the
    range it stays at the player's zoom; closer than the diorama's own view of its field it goes back out to that, once.
    The diorama tells that view's ball with its `ready` (it goes by the battle's width: 9 px on a phone, 32 px at the
    desk for the battle measured). A fleet's are twice as large.
  - **The way down:** the diorama opens at the height that shows a ball as wide as the map's, looking down, the enemy's
    side of the field where the enemy is on the map (`GameBattle.facing`; at sea the fight's place from the fleet), and
    comes down and round behind the player's line in 1.5 to 3.2 s. It never goes farther off. A hand on it ends it.
  - **The map's balls first:** the overlay shows once the sim has sent the elements (at most 0.9 s more), so that balls
    fade into balls and not a figure a formation. They came late because the same press had the worker reckon "the same
    battle left to the game" (ADR-1288): that is asked for once the diorama shows.
  - **Waiting**, the map closes in slowly (12% a second, at most half as close again) and does not stand still. The
    time the page itself stands still, as the diorama's program loads, is not counted as the flight's.
  - **The fade:** 0.55 s under a wisp of cloud; the overlay's own growing (1.12 to 1) is gone, it put the sizes apart.
  - **The way out:** the diorama's bars go, its camera goes up to where it took over (0.75 s), then the map shows and
    goes back to the player's view.
  - **Less motion asked for** (`prefers-reduced-motion`): no fade, no wisp and no wait for the way up.
- **Consequences:** `battleHandover1938.spec.ts` and `battleHandover.test.ts` (new); `dioramaSeaLink1938` checks the
  sizes at sea; `diveTo1938` looks for the formation at the middle of the view, as the map no longer goes as close as it
  can. The page still stands still for a moment after the press while the diorama's program loads, as before.

----

## ADR-1315 · 2026-12-17 · accepted · The dive of "Fight this battle" onto the formation pressed (R394)

- **Context:** the user saw the map go off to one side of their formation as it came down for the battle. Measured on
  seed 5381 at day 21, twelve battles: the dive's point, the battle's cell (`GameBattle.x/y`, the middle of the
  holder's men or of all), stood 0.1 to 1.5 cells from the pressed formation's block, in no one direction; the closest
  view is 0.02 cells wide on a phone, so the formation was out of view.
- **Decision:** the dive goes to the pressed formation's block, as its panel has it (`Hud.diveAt`), at sea too; the
  battle's cell only for a battle opened without its formation's panel. The battle's cell stays the battle's place: its
  ground, its seed, its name and the diorama's addresses are its.
- **Consequences:** `dioramaLink1938` checks the camera on the block; `diveTo1938.spec.ts` (new).

----

## ADR-1314 · 2026-12-17 · accepted (the user's request) · On a phone the map's tap opens a panel folded to its name (R393)

- **Context:** on a phone a nation's or a formation's panel took the screen's width and most of its height at the first
  tap. The user: "Maybe a small panel at first with just the name + a small fight this battle icon button for
  formations until you tap the name and it expands to a full panel".
- **Decision:**
  - **What folds:** a panel opened by a tap or click on the map (`MapView.onTap` around the pick, `Hud.panelCompact`),
    on a phone (`PHONE_QUERY`, upright and on its side). Opened from the page (a list's row, a chip, "Go to country", a
    refusal's reason, the first cue's start) it is whole: there the player asked for the panel. At a desk nothing
    folds.
  - **The fold:** where the panel stands, a row high (50 px): the flag, the name with an arrow, the close; a formation's
    "Fight this battle" as its sword (a button 36 by 32 px) where it may be fought by hand, and under the row what its
    press or its last order came to (R383's "battle over", the order's notice).
  - **Unfolding:** a tap on the name. A folded nation's name unfolds it; unfolded, the name goes to the capital as
    before (R283).
  - **Close:** a folded formation's closed shows its nation's folded too (the fold kept), not a whole panel at once.
  - **Around it:** the rules that clear the top of the view for an open panel (the ranking, the landings, the legend,
    the caption, the alerts) stand as for the whole panel: the fold stands where it stands.
- **Consequences:** `panelCompact1938.spec.ts` (new). The specs that tap the map on a phone and then read a panel's rows
  tap its name first.

----

