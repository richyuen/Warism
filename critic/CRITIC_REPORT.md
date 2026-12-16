# Critic report, run 99 (focused): run 98's three blocking issues re-run, on `521f46e9`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `521f46e97a76121fe6b8f16998201a0c146d1336` (`critic/c99_commit.txt`), HEAD at the start (21:52, 15 December 2026). `critic/c99_dist` is its build, served on 5299 by
  `critic/scripts/c99_serve.sh`; every page probe was forced onto the RTX (`critic/scripts/c97_gpu.mjs`), as runs 97 and 98.
- **Last report:** run 98, focused, on `eb880c97`. Three blocking issues (R98-B1 the sea diorama's touch hint hidden on a phone, R98-B2 `farPort` on 97109, R98-B3 `lift` on random 97003);
  `uiUxPolish` 6 (bar 7), `naval` 7 (bar 8), `diplomacyWarDepth` 7, the rest 8.
- **The same machine as runs 97 and 98** (i7-10870H laptop, RTX 3070 Laptop). Run 98's logs of the same probes on `eb880c97` are still on its disk (`critic/c98_*`), so each moved figure has
  its pair from the old commit without a new worktree.
- **What changed since run 98:** 3 code commits. R358 (`diorama.html`, `src/app/diorama/{hud,main,seaMain,seaStrings,strings}.ts`: on a short view the hint stands over the field until the
  first order; a tap puts it away, "?" brings it back; touch words on the land page), R359 (`tests/helpers/landingInvariants.ts`: `farPort` judges a landing by the ports of the hour it was made
  in), R360 (`tests/helpers/diploInvariants.ts`: the wars a game begins with are no declaration of the AI's). Two decisions (ADR-1298, ADR-1299). **No file under `src/sim`, `data`,
  `public/data` or `src/worker` changed** (`git diff --stat eb880c97 HEAD -- src/sim data public/data src/worker` is empty).
- **Scored afresh, and why:** `uiUxPolish` (blocked and under its bar in run 98; touched by `src/app/diorama/`), `naval` (blocked by R98-B2, under its bar), `diplomacyWarDepth` (blocked by
  R98-B3), and the rotation: `emergentDynamics` and `editorScenarios` (with `statsHistory`, `tanks`, `aircraft`, `aiNukes` the longest without a fresh score, run 96; the first two in the DIMENSIONS
  order).
- **Carried:** `mapVisuals`, `semanticZoom`, `godMode`, `stability` (run 98), `performance` (run 97), `statsHistory`, `tanks`, `aircraft`, `aiNukes` (run 96). The last four were touched by run 98's
  diff and carried for time there; this run's diff does not touch them and they are not first in the rotation, so they stay carried a third run, their `fresh` at run 96. They are first in next
  run's rotation (`statsHistory`, `tanks`).
- **Bulk sets: sim unchanged, carried** (ADR-917). Plainly: what is carried is run 98's figure, **16 of 717** run (0 broken), the rest never run on `eb880c97` or since. The landing checker changed
  (R359) but only in `farPort`'s reference port; the 90 fuzz runs and four named setups below ran on it.
- **Not re-run from run 98:** `seaTouch` at 852 x 393, 393 x 659 and 734 x 343, `seaMeet 97415`, `seaWater` at 393 x 659, 393 x 852 and 852 x 393, the replay's probes (God panel on 1944 at 734 x 343, the replay monkey), `c94_chartOver` and `c94_statsPhone`.
- **The run's span:** 21:52 to 23:25, over the hour (the page watch and the sweep).
- **Left out for time:** the sweep stopped after year 20 of 25 (five of eight seeds reported year 20) and the page watch after year 10 of 12; the replay's yearly starts were not built (no replay probe this run; `statsHistory` and the replay are carried). No performance figure is judged (the machine carried
  the checkers, the fuzz and the watch at once).

## Verdict

**No blocking issue. Not releasable: `uiUxPolish` is still under its bar (6 of 7).**

R98-B1, R98-B2 and R98-B3 are fixed. For B2 and B3 the fix is to the checker, so a checker that now reports 0 proves only that it agrees with itself; I checked the two facts each fix rests on
with scripts of my own, and both hold (below). R98-B1's hint is drawn at all four phone sizes, on top, put away by a tap and brought back by "?".

But the hint now stands where the player's front line stands. On the land page at 852 x 393, **13 of the player's 16 balls lie under the hint or within 16 px of it (1 to 5 px measured) at the opening, and a tap on any
of them is taken by the hint** (the browser moves a tap that lands near an element onto it): the hint goes, nothing is picked; the second tap works. With the hint put away first, 16 of 16 are
picked. It costs one tap, so it is not blocking; it is the reason the run-98 probe that ordered a ball at 734 x 343 in the game now fails (`selectedAfterPress [0]`, `own: true` on `eb880c97`;
`[]`, `own: false` on HEAD).

`uiUxPolish` stays at 6 because what run 98 said its 7 needs, besides R98-B1, still stands: at 734 x 343 the land diorama's field is 29 % of the view in the game with the hint open (run 98: 38 %), and on the standalone page 22 % with the hint put away (sea 35 %); the summary card runs off the window at 734 x 343 and now also at 852 x 393 on a new seed.

| Dimension | Run 98 | Run 99 | |
|---|---|---|---|
| mapVisuals | 8 | 8 | carried (run 98) |
| diplomacyWarDepth | 7 | 7 | afresh; R98-B3 fixed; 18 dead buttons in 13,923 stand |
| emergentDynamics | 8 | 8 | afresh (rotation) |
| godMode | 8 | 8 | carried (run 98) |
| editorScenarios | 8 | 8 | afresh (rotation) |
| statsHistory | 8 | 8 | carried (run 96) |
| uiUxPolish | 6 | 6 | afresh; R98-B1 fixed; R97-N1 and R98-N1 hold it |
| performance | 8 | 8 | carried (run 97) |
| stability | 8 | 8 | carried (run 98) |
| semanticZoom | 8 | 8 | carried (run 98) |
| naval | 7 | **8** | afresh; R98-B2 fixed and the fix's fact shown |
| tanks | 8 | 8 | carried (run 96) |
| aircraft | 8 | 8 | carried (run 96) |
| aiNukes | 8 | 8 | carried (run 96) |

## Scores

### Naval: **8** (afresh). Run 98: 7. Bar 8.

**Why it moved.** Run 98: "What the bar (8) needs: `landingInvariants 97109 3517 ...` 0 `farPort` broken, or the break traced to the checker and the checker fixed; and `landingFuzz --seeds 15` on
new seeds with no rule but `slowClick` broken." Both:
- **97109: 0 broken** (`critic/c99_li/named_97109.log`; run 98, the same setup on `eb880c97`: `farPort` 1, `critic/c98_li/named_97109.log`).
- **The fix's fact, shown without the checker's verdict** (`critic/scripts/c99_farPortTrace.ts`, `critic/c99_farPortTrace_97109.log`): through t541 Foochow's port cell is China's (controller
  69); in the hour to t542 its controller becomes Japan's (75); at t542 landing 4 is made with 365 alone at **Jiaxing**, at t543 its port is **Foochow**. 365's nearest port is Jiaxing through t541 and
  Foochow from t542. So the landing was made by the ports of its hour and moved to Foochow the hour after, as R359 says. The change is narrow in effect: `nearBefore` differs from the old reckoning only
  for a division whose nearest port changed hands in that very hour; a port lost in the hour can only make the rule stricter.
- **`landingFuzz --seeds 15 --first 99101`: 0 of 90 broken** (`critic/c99_landingFuzz.log`; `slowClick` 0 of 90). New seeds, not compared with run 98's 0 of 90.
- Run 98's named `slowClick` setups break as before (non-blocking by ADR-914, each one run): 97105 both shapes 1 ("t118's click of 366 not ashore after 12.6 days, its best way 5.6"), 30041 1
  ("t729's click of 366 not ashore after 13.0 days, its best way 5.9") (`critic/c99_li/named_97105_{a,b}.log`, `named_30041_3517_g1_od-.log`).
- The finger at sea (R97-B1) still does what the mouse does: "All" picks 32, a tap on enemy 36 sets all 32 at it (`critic/c99_seaTouch.393_852_touch.log`); in the game's overlay a tap on an enemy set
  16 of 16 at it at 393 x 852, 734 x 343, 852 x 393 and on the desk (`critic/c99_sea_97413_393x852.json`, `97417_734x343`, `99415_852x393`, `97411_2560x1305`, `D.aimedAtIt`). The winner holds in
  97411, 97413, 97417, 99415 (`breaks: false`); 99411 is the both-broke-off case run 98 noted (7 and 7 left, both leaving).

**Against 9:** the sea summary is still titled "The battle", no place; the sea-meet notice's buttons are 121 x 24 on a phone (R97-N2, `A.fight` in the `c99_sea_*` files); at 734 x 343 the sea page's
canvas is 35 % of the view with the hint away and 28 % with it (`critic/c99_hintCost_sea_734x343.json`), and at 852 x 393 the hint takes the tap on 11 of the 12 ships next to it (uiUxPolish).

### Diplomacy, war, alliances, puppets, revolts: **7** (afresh). Run 98: 7. Bar 7.

- **R98-B3 fixed:** `diploInvariants 97003 random 1826`: **0 broken** (`critic/c99_diploinv_97003r.log`; run 98: 1, "lift: NED declared on BRA over the sea, 0 men to lift for a room of 0").
- **The fix's fact, shown** (`critic/scripts/c99_startWars.ts`, `critic/c99_startWars_97003.log`): before any hour is stepped, 97003 (random diplomacy) already has war 3, NED against BRA, COL and ECU,
  and war 4, GER against AUT and ITA; the first hour's `WarDeclared` rows are those two wars, which were in the world at tick 0, and no other declaration follows in the first day. New seed 99003 the same (AUT on SWI, ECU on COL at tick 0). R360
  exempts only wars present at tick 0, and only in the first hour (`pileBreaks` and `liftBreaks` at tick 1); a war the AI declares in hour one is still judged. Narrow.
- **The rule checkers on new seeds, five years each:** `diploInvariants` 99001 (1938), 99003 (random), 99005 (1938, heroes), 99007 (random): **0, 0, 0, 0**; `worldInvariants` 99051, 99053
  (heroes), 99055 (random world): **0, 0, 0** (`critic/c99_diploinv_*.log`, `critic/c99_wi_*.log`).
- **R97-B2 stays fixed:** `c98_resultAbuse.ts 97701 730 7 4`: after a result with both sides halved or both retreating the battle is gone (71 of 71, 70 of 70 `second:noBattle`), 0 rules broken
  (`critic/c99_abuse_97701.log`), as run 98. A battle fought by hand twice at the same tick: no formation in two battles in `AGAIN=2 c99_fight` 97401, 97403, new seed 99401
  (`critic/c99_fight_*_JAP.json`, `F.rounds`).
- **R98-N4 stands** (non-blocking): `c98_offerTruth.ts 98901 240 24`: of 13,923 daily cases the panel shows "Fight this battle", 13,905 open a battle and 18 do not (`noContactHeld`), the same 18 as
  run 98 (`critic/c99_offerTruth_98901.log`). ADR-1298 filed R366 for it.
- **R97-N5 stands:** `c99_fight 97409 ... NSP 30`: the press on Albacete is taken ("ok") and nothing opens in 180 s; the game runs on (`critic/c99_fight.97409_2560_1305_desk_NSP_30.log`,
  `critic/shots/c99fight_97409_2560x1305_NSP_error.png`).

7, not 8: the 18 dead buttons and the silent press, both filed (R366), both met on the page by a player who presses where the game offers.

### UI/UX and polish: **6** (afresh). Run 98: 6. Bar 7.

**R98-B1 fixed.** `critic/scripts/c98_seaHint.mjs` (run 98's probe, unchanged) on HEAD: the touch hint is `display: block`, on top at its middle, at 393 x 852 (box 377 x 46), 393 x 659,
852 x 393 and 734 x 343 (649 x 29) (`critic/c99_seaHint.log`; run 98: `display: none`, 0 x 0 at all four). My wider probe `critic/scripts/c99_hint.mjs` (land and sea, the five sizes;
`critic/c99_hint.log`): on both pages at all four phone sizes the hint is drawn, on top, its words whole (no clipping, its top inside the window), touch words ("Pick balls and tap the ground or an
enemy to take them over"); a tap on it puts it away, "?" (32 x 30) brings it back, the first order (All, then a tap on open ground) puts it away. On the desk there is no "?" and the hint is the old
line. In the game at 734 x 343 the hint lies over the side boxes' rows of balls and the top of the field (`critic/shots/c99fight_97405_734x343_JAP_C_open.png`). `critic/shots/c99hint_land_393x852_A.png`, `c99hint_sea_734x343_A.png`.

**New, non-blocking: the hint stands on the player's front line and takes the taps meant for it.** `critic/scripts/c99_hintTap.mjs` (the player's units on the field, the hint open, one tap each;
`HINT=closed` the control): land 852 x 393, 13 of 16 balls under the hint or within 16 px of it (1 to 5 px measured), every one of those 13 taps taken by the hint and nothing picked; with the hint away first, 16 of 16
picked (`critic/c99_hintTap_land_852x393.json`, `_closed.json`; `critic/shots/c99hintTap_land_852x393.png`: the hint across France's front row). Land 393 x 659: 9 of 13 taken (13 of 13 with it
away); land 393 x 852: 3 of 14; sea 393 x 852: 8 of 12; sea 852 x 393: 11 of the 12 ships next to it (13 of 13 picked with it away). The mechanism (`critic/scripts/c99_hintCost.mjs`,
`critic/c99_hintCost_land_852x393.json`): a tap 1.3 px below the hint's edge, with the canvas on top at that point, has its `pointerdown`, `pointerup` and `click` on `DIV.hint`; the second tap picks the
ball and a tap on the ground then orders it (`own: true`). One tap lost, then it works. The same thing broke run 98's own case: `c99_fight.mjs 97405 734 343 touch JAP 25` taps ball 3 at the hint's
edge and picks nothing (`C.selectedAfterPress []`, `C.afterOrder.own false`; run 98 on `eb880c97`: `[0]`, `own: true`).

**Why it did not move.** Run 98: "What the bar (7) needs: R98-B1, and R97-N1 ... (`C.fieldShare` above 0.6 ...) the same for the sea page (`canvasShare` above 0.6); and the summary card inside the
window at 734 x 343." R98-B1 is done; the rest is not:
- **R97-N1 stands.** In the game at 734 x 343, `c99_fight 97405` `C.fieldShare` **0.29** with the hint open (run 98: 0.38 with no hint). On the standalone page (two more control rows than the game's overlay, a 40-point grid against the fight probe's 20), with the hint put away: land 0.22,
  sea 0.35 (open: 0.21 and 0.28); the in-game figure with the hint put away was not measured, so 0.38 to 0.29 is partly the hint (`critic/c99_hintCost_{land,sea}_734x343.json`, `critic/shots/c99hintCost_land_734x343_closed.png`). At 734 x 343 every one of the player's balls (16) and ships (32)
  lies under a panel at the opening (`c99_hintTap` `underBar`). 852 x 393: 0.46 land with the hint away. `c99_seaWater.mjs 734 343` `canvasShare` 0.239 (run 98: 0.32), the hint counted.
- **R98-N1 stands and spreads.** The summary card at 734 x 343: box 179, 46, 377 x 303 in a 343-px window, `inside: false` (`critic/c99_fight_97405_734x343_JAP.json` `E.summary`), as run 98. New seed
  99407 at **852 x 393**: "Battle of Nanking Won", box 213, 46, 426 x **556** in a 393-px window, `inside: false` (`critic/c99_fight_99407_852x393_CHI.json`,
  `critic/shots/c99fight_99407_852x393_CHI_E_summary.png`): eleven Chinese divisions listed, the card runs 209 px past the bottom.
- R97-N2 (the sea notice's 22 to 24 px buttons) stands; R97-N3 stands (`critic/c99_ended.97425_734_343_touch_restart.log`: `nation-ended-how` under `player-alert-show`); R97-N4 stands ("over 1
  days", three totals; `c99_fight_97405` `D.endCard`); R98-N2 stands: `critic/scripts/c99_lapseRace.mjs` (run 98's, renamed), the time-lapse plate up and the world 57 hours further in 4 s with the bar
  at "Pause" (`critic/c99_lapseRace.2560_1305.log`, `race`); without the press it holds (`plain`: 0).
- The editor on a phone (editorScenarios, below): its hint speaks of a right button; at 734 x 343 its panel lies over Statistics, History, Relations and Map.

**What holds.** The desk is as run 98 found it: from the game the field is 94 to 95 % of the view, the summary inside (`c99_fight_97401`, `99401`). Upright on a phone the fight works (`c99_fight 97403`
393 x 852 and new 99403 393 x 659: `afterOrder.own: true`).

**What the bar (7) needs:** R97-N1 and R98-N1 as run 98 wrote them: `c99_fight.mjs 97405 734 343 touch JAP 25` `C.fieldShare` above 0.6 with its `C_order` picture showing both lines, and
`c99_hintCost.mjs 734 343 sea` `shareClosed` above 0.6; `c99_fight.mjs 97405 ...` and `c99_fight.mjs 99407 852 393 touch CHI 20` `E.summary.inside: true`. And the hint off the units:
`c99_hintTap.mjs 852 393 land` with no unit `under` or `near` (or none of their taps taken), at each phone size.

### Editor and scenarios: **8** (afresh, the rotation). Run 96: 8.

What I did, by the editor's own controls (`critic/scripts/c99_editor.mjs`, `critic/c99_editor_2560x1305.json`):
- **Annex** (Germany takes Poland, seed 99901): Poland's 2,222 cells, 49 formations and 421,440 men go to Germany at once (Germany 2,626 to 4,848 cells, 87 to 136 formations), Poland dead; 30 days run
  without a page error (`critic/shots/c99ed_2560x1305_A_annex_30d.png`). The annex adds no undo step; SPEC 9.5 gives undo to painting only, so that is as specified.
- **Gold** set to -5,000,000,000 and to 10^15 for Luxembourg: taken as typed; 60 days on, Luxembourg has 10^15 + 27 and the same one formation of 3,000 men; no nation's figures went
  non-finite (`B.nonFinite: []`). Nothing guards a nonsense figure; nothing breaks either.
- **Painting a capital away** (`critic/scripts/c99_editCapital.mjs`, `critic/c99_editCapital.json`, seed 99921): Berlin's land painted Unowned with the largest brush (32) by one click: Germany 2,626 to
  855 cells, Berlin still its capital while paused; three days on the capital is **Frankfurt**. Germany's formations go from 87 to 59 in those three days while its formations that are not wings stay at 59 (land and fleets), so 28 wings went; why (their bases' cells now unowned, SPEC 5.11's bases "held by its cell's controller") I did not trace: a lead. The terrain layer offers land classes only (no water), as SPEC says.
- **Scenario file**: exported as `c99-edited.warism-scenario` (3.7 MB), loaded into a fresh 1938 world by the editor's input: the scenario hash the same before and after (3096096018, tick 2520),
  "Loaded "c99 edited"." The same file chosen on the title screen starts in 12.9 s at 16 April 1938 (`critic/c99_os3_c99.log`). Run 10's old file is refused, "made by an older version of Warism, and
  this one cannot start it" (`critic/c99_os3_c10.log`): it lacks a section other than `nations.traits`, which ADR-885 and SPEC 9.5 refuse by design.
- **On a phone** (`c99_editor.mjs 393 852 touch`, `734 343 touch`; `critic/scripts/c99_editorPan.mjs`): a tap paints (undo 1) and the Undo button undoes it; one finger dragged paints, two fingers
  move the map (`critic/c99_editorPan_393x852.json`, `852x393`). The panel covers 36 % of the view at 393 x 852 and 43 % at 734 x 343 (`critic/shots/c99ed_393x852_E_tap.png`).

**Against it (non-blocking):** on touch the editor's hint says "Click or drag on the map to paint. **The right button moves the map.**" A phone has no right button and the hint never says two
fingers (`c99_editorPan` `hint`): the class of fault R98-B1 was, in the editor, though here both gestures work. At 734 x 343 the editor's panel lies over the bottom bar's Statistics, History,
Relations and Map buttons (`critic/c99_editor_734x343.json` `E.bottomCovered`: `DIV.panel-sub` on top of each), as run 98's walk found. Undo and Redo are 55 x 19 px on a phone. A lead, not proven: a city tooltip over Berlin read "Berlin · capital" in the 15-day picture while `C.after15.berlin.capitalOf` was 0 (`critic/shots/c99ed_2560x1305_C_unowned_15d.png`), but that tooltip may be one left open under a still mouse.

8, not 9: the phone's hint, the panel over the bar at 734 x 343, small undo buttons.

### Emergent dynamics: **8** (afresh, the rotation). Run 96: 8.

- **A new seed watched on the page for ten years** (`critic/scripts/c85_long_watch2.mjs 99945 12 '&heroes=on' _c99` at 2560 x 1305, stopped after year 10 for time; `critic/c85_lw_c99_99945.json`,
  `critic/shots/c85lw_c99_99945_y01..y10_world.png`): a war in every one of the ten years, and different wars: Germany on Denmark and France on Portugal in 1938, Italy against Iraq and its ten
  allies in 1940, France taking Cuba's capital in 1941, Italy holding Greenland from 1943, Brazil against Argentina, Germany across Persia to the Gulf by 1945 (`y07`), the Soviet Union shedding
  a breakaway ("Free Bagmati Zone broke away", 1945), the United States against Canada in 1946, Czechoslovakia against Germany in 1948. nations alive 97 in year 1 falling to 69 by year 10 (conquests and annexations); 0 page errors; no frame gap over 500 ms
  (longest 350 ms, page loaded by the sweep beside it).
- **Headless, 25 years** (`npm run diag -- --seed S --at 5,12,20,25`, `critic/c99_diag_99601.log`, `99603`, `98601`): wars at the snapshots 6, 2, 0, 3 (99601); 5, 1, 3, 2 (99603); 7, 4, 0, 0
  (98601, run 98's lead). **A sweep of 8 new seeds, 25 years** (`critic/scripts/c99_sweep.sh`, `critic/c99_sweep.log`, stopped after year 20 for time): at year 10, 0 to
  5 wars a seed (one seed, 99702, at 0); at year 20, 1 to 4 in each of the five seeds that reached it, nuclear strikes on two, warheads 116 to 152 in 3 to 6 nations.
- **Against it (leads, non-blocking):** the world thins in its second decade: two of three diag seeds stand at **0 wars** at year 20 and 98601 again at year 25 (a snapshot, not a year: the sweep's
  "years with war" was not reached). In all three diag seeds the **United States is at war at no snapshot in 25 years and hoards its gold**: 174k at year 5, 448k at 12, 712k to 720k at 20,
  838k to 873k at 25, against an income of 5.7k a month (`USA` lines). In two seeds the Soviet Union ends year 25 at 93k and 75k men for 16 % and 12 % of the world's land, exhausted by China
  (exhaustion 93 and 100).

8, as run 96: the first decade is varied and readable on the page, and the sweep keeps wars going at year 20. Not 9: the quiet second decade on some seeds and a great power that only saves.

### Carried: `mapVisuals` 8, `semanticZoom` 8, `godMode` 8, `stability` 8 (run 98); `performance` 8 (run 97); `statsHistory` 8, `tanks` 8, `aircraft` 8, `aiNukes` 8 (run 96)

Seen in passing, not scored: the every-run monkeys at the five sizes and a random world met **0 page errors** and no frozen end (`critic/c85_mky_998*`, `critic/c99_c95_monkeyUrl.99825_*`); R98-N3's
case, the desk monkey 98803 (`critic/scripts/c99_monkey.mjs`, run 98's renamed), ended with the tick moving (3,869 to 3,874 in 5 s, frames drawn; `critic/c99_mky_98803_2560x1305.json`): not
reproduced again, as in run 98's four other tries. R96-N4 stands (`c96_heroShots 96341`: the classic Maus at 60 m/px a 20-px grey shape, `critic/shots/c96hero_96341_2560x1305_classic_templateheromaus_0060.png`).

## Every-run jobs

- 20-year hashes of plain 1938: 7019 **`404cf8f2`**, 32019 **`389dee99`**, run 98's to the digit (`critic/c99_seed7019_y20.log`, `c99_seed32019_y20.log`): plain 1938 unchanged.
- Rule checkers, new seeds, five years each: `diploInvariants` 99001, 99003r, 99005h, 99007r: 0, 0, 0, 0; `worldInvariants` 99051, 99053h, 99055w: 0, 0, 0.
- `landingFuzz --seeds 15 --first 99101`: **0 of 90 broken** (`slowClick` 0 of 90).
- Monkeys: above.

## Blocking issues

None.

## Non-blocking issues (prioritised)

1. **R97-N1 (uiUxPolish): the diorama's panels cover the field at 734 x 343** (in the game 29 % with the hint open; standalone 22 % land, 35 % sea with the hint away; every unit under a panel at the opening) and 852 x 393 (standalone land 46 %). Holds
   `uiUxPolish` under its bar.
2. **R98-N1 (uiUxPolish): the battle summary card runs off the window** at 734 x 343 (97405) and **at 852 x 393** (99407: 556 px tall in 393). Holds `uiUxPolish` under its bar.
3. **R99-N1 (uiUxPolish, naval): the diorama's hint stands on the player's front line and takes the taps meant for it** (852 x 393 land: 13 of 16; sea 11 of 12; 393 x 659 land 9 of 13); one tap
   lost, the second works. `critic/c99_hintTap_*.json`, `critic/c99_hintCost_land_852x393.json`, `critic/shots/c99hintTap_land_852x393.png`. Fix: place the hint where no unit stands at the opening
   (above the top bar's line, or under the bottom bar), or let a tap that reaches a unit pick it as well as put the hint away.
4. **R99-N2 (editorScenarios): the editor's hint on touch speaks of "the right button"** and not of two fingers. `critic/c99_editorPan_393x852.json`.
5. **R98-N2 (uiUxPolish, stability): the time-lapse plate over a running world** (57 hours in 4 s). `critic/c99_lapseRace.2560_1305.log`.
6. **R98-N4 / R97-N5 (diplomacyWarDepth): 18 dead "Fight this battle" buttons in 13,923; the silent press** (R366 filed).
7. **R99-N3 (editorScenarios): at 734 x 343 the editor's panel covers Statistics, History, Relations and Map; Undo and Redo 55 x 19 px; and a lead: the Berlin tooltip may say "capital" after the capital moved.**
8. R97-N2, R97-N3, R97-N4 stand; R96-N4 (the classic Maus); R96-N6 and R97-N6's `slowClick` setups (30041, 97105 two); the sea summary's title "The battle".
9. R98-N3 (one frozen monkey end in run 98): not reproduced on HEAD; carried as a lead.
10. **R99-N4 (emergentDynamics, lead): a quiet second decade on some seeds (0 wars at year 20 on 99601 and 98601) and a United States at war at no snapshot in 25 years, its gold 838k to 873k at year 25 on an income of 5.7k.** `critic/c99_diag_*.log`.

## Run 98's cases re-run

| Case | Run 98 (`eb880c97`) | Run 99 (`521f46e9`) | |
|---|---|---|---|
| R98-B1 `c98_seaHint.mjs` (four phone sizes) | `display: none`, 0 x 0 | drawn, on top, 377 x 46 / 649 x 29 | fixed |
| R98-B2 `landingInvariants 97109 3517 120 97109 30,90 1` | `farPort` 1 | 0 broken; the hour's port change shown by `c99_farPortTrace.ts` | fixed |
| R98-B3 `diploInvariants 97003 random 1826` | 1 broken, day 0 | 0 broken; the war at tick 0 shown by `c99_startWars.ts` | fixed |
| R97-N1 `fight 97405 734 343 touch JAP 25` | field 0.38, the order taken | field 0.29 (hint open), the tap taken by the hint | stands; worse with the hint |
| R98-N1 summary at 734 x 343 | `inside: false` | `inside: false`; also 852 x 393 (99407) | stands, spreads |
| R98-N2 `lapseRace` | 126 h under the plate | 57 h | stands |
| R98-N3 desk monkey 98803 | one still end of 12 | ticking at the end | not reproduced |
| R98-N4 `offerTruth 98901 240 24` | 18 of 13,923 | 18 of 13,923 | stands (R366) |
| R97-N2 sea notice buttons | 121 x 24 | 121 x 24 | stands |
| R97-N3 `ended 97425 734 343 touch restart` | alert over the reason | the same | stands |
| R97-N4 end card's totals, "over 1 days" | yes | yes | stands |
| R97-N5 `fight 97409 ... NSP 30` | silent | silent | stands |
| R97-B1 `seaTouch 393 852 touch`; `seaMeet` in the overlay | fixed | fixed (32 at 36; 16 of 16 aimed) | holds |
| R97-B2 `AGAIN fight 97401`, 97403; `resultAbuse 97701` | no repeat; 71/71, 70/70 | no repeat; 71/71, 70/70 | holds |
| R97-B3 `seaMeet 97411` | winner holds | winner holds | holds |
| R97-N6 `landingInvariants 97105` (two shapes) | `slowClick` 1, 1 | 1, 1, the same lines | stands |
| R96-N6 `landingInvariants 30041 3517 ... 1` | 1 | 1 | stands |
| R96-N4 `heroShots 96341` classic Maus 60 m/px | grey shape | the same | stands |
| `landingFuzz --seeds 15` | 0 of 90 (98101 on) | 0 of 90 (99101 on) | new seeds, not compared |
| `diag 98601` (run 98's lead) | 1 war at year 15 | 0 wars at years 20 and 25 | lead stands |
| 20-year hashes 7019, 32019 | `404cf8f2`, `389dee99` | the same | plain 1938 unchanged |
| Bulk sets | 16 of 717 run | not run | sim unchanged, carried |

## Design objections (none blocking, no score)

- **A hint that a tap on the field puts away** (R358): any first tap near it is spent on the hint. A hint that stands aside (a line in the bar, or a card with its own "Got it") would cost no order.
- Run 98's stand: retry without limit; a battle of days fought in two minutes with the world stopped; a whole front fought by hand in one paused hour (ADR-1298 keeps it).
- The editor takes a gold of -5 billion or 10^15 without a word.

## Ideas from other games (not scored)

- **Total War** puts the battle's hints in a tutorial strip above the unit cards, never over the field; **Company of Heroes** on touch ports shows its first-time hints as cards that pause the game.
- **Rule the Waves** reports a sea fight under the name of the sea or the nearest coast.

## Strengths (verified)

- **The three fixes hold under facts the checkers do not see.** Foochow changed hands in the very hour landing 4 was made at Jiaxing (`c99_farPortTrace_97109.log`); NED's war on Brazil was in the
  world before the first hour (`c99_startWars_97003.log`). Neither checker was loosened beyond that.
- **The editor's scenario file is exact**: a world annexed, enriched and cut by hand, exported, loads with the same hash in another world and from the title screen.
