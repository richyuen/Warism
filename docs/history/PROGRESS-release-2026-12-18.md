# Progress log: `release-2026-12-17` to `release-2026-12-18` (archived, ADR-805, ADR-918)

## 2026-12-17 · R394, R393: "Fight this battle" comes down onto the formation; on a phone the map's tap opens a panel folded (ADR-1315, ADR-1314)

The user's two of 17 December. R394: the dive went to the battle's cell, 0.1 to 1.5 cells from the pressed formation
on twelve battles of seed 5381 (the closest phone view 0.02 cells wide); now to the formation's block.
`diveTo1938.spec.ts` red before at both sizes, green; `dioramaLink1938` green. R393: on a phone a panel opened by a tap
on the map is folded to a row (flag, name, a formation's sword, the close; 50 px), its name unfolds it; from the page
and at a desk whole. `panelCompact1938.spec.ts` red before on the phone cases, green. `ghostTap1938` takes its targets
from the folded panel a tap opens (its name), `corridorTooltip1938` unfolds the panel before it measures it. The 26
phone specs that use the panels, the four other tap specs and the new ones run by hand: green but
`warBannerRows1938`'s phone row (red on the code before too; to "Found") and the time-lapse and `nationEnded1938`'s Max
case, green alone.

## 2026-12-17 · R395: the map hands a battle over to the diorama where a ball is as wide in both (ADR-1316)

The user's of 17 December: the map zoomed until a ball was some 458 px wide, then the diorama opened with one 2 to 4 px
wide and zoomed in again. Now the map stops, and the diorama opens, where a ball is as wide in both, the enemy on the
same side, under a wisp of cloud; from closer than the diorama's own view the map goes back out to it once; left, the
way is gone back. The reckoning of the same battle left to the game starts once the diorama shows: before, it kept the
map's balls from coming. `battleHandover1938.spec.ts` (three zooms, phone and desk) and `battleHandover.test.ts` new,
green; `dioramaLink1938`, `dioramaSeaLink1938` (the sizes at sea) and `diveTo1938` (the middle of the view) green. Found
by the specs on the way: the wisp took every press of the battle (`#ui > *`); they go through it now.

## 2026-12-17 · R396: clouds close over the map while the diorama loads, and hide the change (ADR-1317)

The user's of 17 December: the page stood still for 1 to 4 s after the press. Now the button says "Preparing the
battle…" at once, the map flies, clouds close with the same words and a way back, the diorama loads under them and is
shown under them, and they part once it has drawn the view it took over. Found by recording the screen: clouds made of
style gradients ran at 5 frames a second on the integrated graphics (painted once into canvases now: 60); the map's slow
closing in under the clouds cost frames nobody saw (gone); the diorama's last picture flashed before its first from the
map's height (the frame says when it has drawn). `battleClouds1938.spec.ts` (phone and desk) and a test of the sleeping
sound context new, green; `battleHandover1938`, `dioramaLink1938`, `dioramaSeaLink1938`, `diveTo1938`, `panelCompact1938`
green.

## 2026-12-17 · R397: the clouds over a battle's loading are flown through (ADR-1318)

The user's of 17 December: R396's clouds looked like a curtain. Now five sheets of cloud come towards the eye and pass it,
before a haze that clears first on the way out, the battle seen between them; the other way round on leaving. Recorded and
looked at on the phone's size and at 1600 x 900. `battleClouds1938.spec.ts` holds that the sheets are painted, with clear
air, that they come nearer, and that they are gone once the battle is in sight.

## 2026-12-17 · R398: the diorama by a finger: Select, Line, turning, and taps that may wobble (ADR-1319)

The user asked whether touch works in the diorama. Tried with touch events: mostly, but not turning the view, picking
several units, drawing a line, or a tap with a wobble. All four are in, by buttons and not by a long press, which the
user rules out for Safari. `src/app/diorama/touch.ts` has the two fingers and the tap's slop for both pages.
`dioramaTouch.spec.ts` (land and sea, two phones' shapes and a tablet upright, and a desk for what must not change).
Pictures looked at. Not tried on an iPhone.

## 2026-12-17 · The Found list of 17 December queued in Batch 77 (ADR-1320); R399: a phone's strip has the orders given most (ADR-1321)

The user took all six of the Found list, in an order: R399 to R404, before R391. R399: on a phone All, Hold and the
reinforcements (land), All and Stop (sea) are in the folded strip, a tap each, the drawer shut. Looked at in the browser
at 393 x 852 (land and sea) and 852 x 393: beside the buttons the upright hint was a column 100 px wide, so it has the
line above them there. `dioramaQuick.spec.ts` new, 13 tests green. Run with `dioramaHint` and `dioramaTouch` at 8
workers, `dioramaHint`'s tap on a unit by the hint was red on land at all four sizes, twice, green alone: logged, the
opening flight was still under way after its 7 s (a unit 20 px from where it was measured). The spec waits for the view
to stand now; 72 green together.

## 2026-12-17 · R400: a battle fought by hand comes back to the man (ADR-1322)

The diorama's summary rounded the men lost by themselves, the game rounds a formation's men before and after: a man
apart where a unit's men are not whole. The summary now says before less after. `dioramaResultMen.test.ts` new (4,000
results, red before); `dioramaHandover.test.ts` and `dioramaBattle.test.ts` green (110 tests with it).

## 2026-12-17 · R401: the browser suite on the discrete GPU (ADR-1323)

`--force_high_performance_gpu` in the suite's switches, `gateGpu.spec.ts` new (the renderer read: the RTX 3070).
Three runs of the whole suite at 8 workers, 1.2 h each: 38 and 33 red on the discrete GPU, 36 on the integrated one.
The eight reds of drawing are gone on the discrete GPU; 26 are red on both and are the processor's (sound against the
clock, runs at Max, the director's watch). Those went to the Found list: the GPU was not the suite's trouble.
The settings panel's low view, red in both discrete runs and not in the integrated one, is green alone on the discrete
GPU (23.6 s; in the suite its world had 28 rows of history of 40 in 90 s: the clock's). What made these reds was not
measured beyond that they are on both GPUs. Found at this gate: `DIORAMA_TESTS` lacked the unit tests of R398 and
R400 (`dioramaTouch`, `dioramaResultMen`), which the diorama's own gate therefore did not run and `gate.test.ts`
would have told at the next gate of code: both named.

## 2026-12-17 · R402: a step of the release's check runs again only when what it reads changed (ADR-1324)

`check:review` keys each step by what it reads and each browser spec by itself; green results at their keys are
taken, red ones never. `gateReview.test.ts`: three new tests (the keys in a repository of its own, what is taken, the
unit tests that read the specs), the steps' list with `test:specs`. Not run for real: the first `check:review` under
the new record runs everything, at the next release. The critic run and the bench of a release are unchanged.

## 2026-12-17 · R403: the war banner's phone row case waits for the row (ADR-1325)

The row had the sim's wars 1.3 s after the step, the case read it at 0.4 s. It polls for Spain's two banners now, its
assertions unchanged. Green alone five times and at 8 workers beside `nationEnded1938` and `directorFights1938`
(which had 7 reds of load in that run of 30 tests, 4 min: the Found list's reds, reproduced without the whole suite).

## 2026-12-17 · R404: a battle from the map opens on both armies (ADR-1326)

The descent takes over above the middle of the two armies where that shows more units, and looks at its home before
it is close; no farther off than R395 has it. `battleOpening1938.spec.ts` new (red before: 31 of 35 and 9 of 35 of
the enemy's at the takeover; now 35 and 30). The page of its own needed nothing: measured, it opens on the whole
field. Seen by counts of units on the page, not by eye.

## 2026-12-18 · R391: the specs that judge the clock in a project of their own (ADR-1327)

`maxGlide1938`'s sample was not the trouble: beside eight pages its sim has a twentieth of its time. Sixteen spec
files (`CLOCK_SPECS`) run after the others at 2 workers: 71 tests green in 32 min; the other 736 at 8 workers 3 red
in 52 min. The gate, `check:review` and `npm run e2e` run the two in turn. The three left are on the Found list.
The gate's own run of both: 1 red of 736 in 48.8 min (`morphRatio1938`) and 1 of 71 in 32.3 min (`battleClouds1938`
on a phone, at 2 workers), each green alone; both on the Found list.

## 2026-12-18 · Critic run 101 (focused, on 13ca12af): no blocking issue, every score at its bar

No blocking issue. `uiUxPolish` 7, every other score 8, all scored afresh, none moved. Run 100's nine issues fixed or
decided; R400's one man off 0 of 6; the strip, Select, Line and two-finger turning hold at four phone sizes; checkers
on six new seeds 0; `landingFuzz` 0 of 90; offers of "Fight this battle" all open (15,779). The sim unchanged since run
100, the bulk sets carried. Five non-blocking issues filed as R405 to R409 (Batch 78), open; four design objections put
to the user. Not a release check: the user asked for the run, not a release. The critic ran as the `critic` subagent
on the session's model.

## 2026-12-18 · R405: upright, a big battle opens with the enemy's line clear of the cards (ADR-1328)

The field was fitted before the cards had their pips, and the home view looked at the player's line alone. Upright it
now looks ahead for the enemy's line, from lower down where that is what fits both, and the cards are folded on a
phone. `battleOpeningCards1938.spec.ts` new: 35 of 35 clear at 393 x 659 and 393 x 852 (red before: 6 and 0). The balls
are no wider (about 8 px; the camera a tenth farther off on the short view): no floor, the whole line stays in view.

## 2026-12-18 · R406: pressed again while the map rises, the map comes back to where it was (ADR-1329)

`MapView.dive` took its "before" from a camera in flight. A dive begun during a rise now takes the rise's end.
`battleAgain1938.spec.ts` new, at a phone on its side and a desk: red before (645 and 674 cells off), to the digit now.

## 2026-12-18 · R410: a phone's panels close by a button 28 px, the war row's sides 28 high (ADR-1330)

The × of six panels was 21.8 x 21.8 and a war banner's sides 16.4 px high. Both 28 now on a phone, the panels' heads
no taller, the ticker lifted above the taller row. `phoneControls1938.spec.ts` new; seventeen phone specs green by hand
(125 tests). The walk's other small controls (tabs, selects, the ticker's rows) are listed in ADR-1330, not taken.

## 2026-12-18 · R407: "Fight this battle" says it is preparing at the press (ADR-1331)

The words waited for the worker's answer. `hud.fightAsked` is set at the press; a second press meanwhile asks nothing.
`battleAsked1938.spec.ts` new, the worker's answer held by the test (red before).

## 2026-12-18 · R408: under the clouds no key reaches the map, and Escape leaves the battle (ADR-1332)

The keys went on to the map under the clouds: its camera, its mode, the panel behind. The hud's first listener stops
them while a battle has the page; Escape under the clouds leaves. `battleKeys1938.spec.ts` new (red before).

## 2026-12-18 · R409: the takeover on the enemy's line where a short view cannot show both (ADR-1333)

The critic's 7 of 30 at 734 x 343 was its battle (one division among five), not the size: R404's battle passes there.
The takeover tries 81 places for the most of the side seen least, and takes the enemy's line where none has most of
both: 28 of 30 on the critic's battle (15 before), the player's whole when it settles. Both lines at the first frame
cannot be had there without undoing the matched heights; said in the ADR.

## 2026-12-18 · R406 repaired: the kept place is the rise's own flight's (ADR-1334)

ADR-1329's fix trusted the kept place during any flight: "To its fight" then "Fight this battle" sent the map back to
the last battle's place. Tied to the rise's own flight; `battleAgain1938` has the case (red on the first fix).
`battleOpeningCards1938` now also runs the critic's own battle at 393 x 659 by a finger: 36 of 36 clear. The other 38
phone-sized spec files green after R410 (201 tests).

## 2026-12-18 · release-2026-12-18: the map and the battle as one flight, and a phone's battle (Batches 77 and 78)

- Critic run 101 (on 13ca12af) was the release check: no blocking issue, every score at its bar (`uiUxPolish` 7, the
  rest 8). Its non-blocking items R405 to R409, and R410 (the user's, from the critic's note on what an 8 needs), done
  before the release with no critic run after them (ADR-1139; the user: "I thought we go to release if there's no
  blockers").
- `npm run check:review` on 25b6e34b: green (0 known red, 0 not known). Unit 3296 of 3312 at first: fifteen tests of
  ten files timed out together (`dioramaBattle`, `efficiency`, `peaceWhy`, `scenario1938`, `snapshot-perf`,
  `strategicAi`, `territory`, `worldInvariantsEconomy`, `worldInvariantsHeroes`, `worldInvariantsSupply`), each file
  green alone. Sweep 27 of 29: `aiSweep1` and `aiSweep2` timed out at 900 s, green alone. Browser 746 of 747
  (`editorDrag1938` red once, green alone; 51.1 min) and the clock's 70 of 71 (`nationEnded1938`: the screen 5,981 ms
  after the pause against 1,000; green alone; 32.6 min). No WARNING historyTrack. The once-reds are on the Found list.
- `npm run bench -- G --gpu-only` PASS: T0 144.9 fps (budget 60), T2 67.3 fps (budget 30). No sweep (ADR-1072).
- Batches 77 and 78, ADR-1314 to ADR-1334 and this log since `release-2026-12-17` archived to `docs/history/`
  (ADR-918); `docs/replayProof.json` made again (ADR-1193).
- Not tested: Safari or a real phone; the Pages deploy.
