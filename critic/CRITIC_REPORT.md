# Critic report, run 98 (focused): run 97's three blocking issues re-run, on `eb880c97`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `eb880c97b96603b0efe2e090b59b89074fba299b` (`critic/c98_commit.txt`), HEAD at the start (15:25, 15 December 2026). `critic/c98_dist` is its build, served on 5298 by
  `critic/scripts/c98_serve.sh`; every page probe was forced onto the RTX (`critic/scripts/c97_gpu.mjs`, as run 97).
- **Last report:** run 97, focused, on `57359982`. Three blocking issues (R97-B1 to B3), all in the battle fought by hand; `naval` 6, `diplomacyWarDepth` 6, `uiUxPolish` 6, the rest 8.
- **The same machine as run 97** (i7-10870H laptop, RTX 3070 Laptop). Run 97's logs of the same probes on `57359982` are still on its disk (`critic/c97_fight.*`, `critic/c97_seaMeet.*`,
  `critic/c97_seaTouch.*`, `critic/c97_abuse_*`), so every case whose figure moved has its pair from the old commit on this machine without a new worktree.
- **What changed since run 97:** 5 commits. R346 (a finger orders a sea battle; `seaMain.ts`, `seaStrings.ts`), R347 (a battle fought by hand once an hour and never against the retreating;
  `gameBattle.ts`, `worker/server.ts` `fought`, `protocol.ts` `byHand`, `FormationPanel.tsx`, `hud.ts`), R348 (no fleet breaks off in the minute the last of a side goes; `seaBattle.ts`), ADR-1297
  (`critic/scripts` pruned; old probes no longer replayed).
- **Scored afresh, and why:** `naval`, `diplomacyWarDepth`, `uiUxPolish` (under the bar and blocked in run 97; touched), `stability` (touched: `src/sim/systems`, `src/worker`), `mapVisuals` and
  `semanticZoom` (the rotation: the two longest without a fresh score, run 96, first in the DIMENSIONS order among those not otherwise due), `godMode` (touched: `hud.ts`).
- **Touched and due, carried for time (their `fresh` stays run 96):** `emergentDynamics`, `editorScenarios`, `statsHistory`, `tanks`, `aircraft`, `aiNukes` (row 1 by `gameBattle.ts` and
  `server.ts`; row 3 by `hud.ts`). This is the second run running that carries them; what this run has on them is the every-run checkers, one `diag` world (98601) and the statistics probes
  (`c94_chartOver` at three sizes), which I do not stamp as a fresh score. `performance` is carried by rule (not in the rotation, not under its bar).
- **Left out for time:** the bulk landing sets are due (`src/sim/systems/gameBattle.ts` changed, so neither carry applies) and were **run only in part: 16 of 717** (16 of the 396 named
  `landingInvariants` setups, 0 broken; none of the 153 stuck-return or 168 next-voyage runs). They were stopped by `critic/c98_stop.flag` at 16:04 because at three at a time they would have
  taken hours and were slowing the mandatory jobs. The replay's yearly starts took 45 minutes to build under the load, so the replay's probes ran late, after 16:15 (below). The run took 15:25 to 16:35.

## Verdict

**Three blocking issues: one claim that does not hold, and two checker breaks carried from run 97 that CRITIC_PROMPT counts as blocking.** R97-B1, R97-B2 and R97-B3 are fixed, each seen on the case that named it, at the sizes it named, with run 97's log of the same case on
`57359982` as the pair. But R346 also claims "the hint says so on touch", and on a phone the hint is never shown:

1. **R98-B1: the sea diorama's touch hint is hidden at every phone size.** The words are in the page ("Tap a ship or a class to pick, then tap the sea ...") but `diorama.html`'s
   `@media (max-width: 980px) { #hud .hint { display: none } }` hides them at 393, 734 and 852 px wide; at 2560 x 1305 the desk's hint shows (`critic/scripts/c98_seaHint.mjs`,
   `critic/c98_seaHint.log`: `display: none`, box 0 x 0 at all four phone sizes; `critic/shots/c98seaHint_393x852.png`). A player on a phone is told nothing of how to order at sea, which is what
   run 97 reported and R346 says it fixed.
2. **R98-B2: `farPort` broken on 97109 (landingInvariants), on HEAD as on `57359982`.** "t542 farPort: 365 made landing 4 at Jiaxing, 25 days to its water; by Foochow 8"
   (`critic/c98_li/named_97109.log`). Run 97 listed it non-blocking (R97-N6, ROADMAP R354); CRITIC_PROMPT's OUTPUT exempts only `slowClick`: "Every other rule a checker reports broken
   stays blocking". I found no decision exempting `farPort`.
3. **R98-B3: `lift` broken on random world 97003, day 0 (diploInvariants), on HEAD as on `57359982` and `b433ef42`.** "NED declared on BRA over the sea, 0 men to lift for a room of 0"
   (`critic/c98_diploinv_97003r.log`). Run 97 listed it non-blocking (R97-N7, ROADMAP R355); by the same rule it is blocking. ROADMAP's own note says it may be the checker's first hour; if so, the
   fix is the checker's, traced.

Outside the battle fought by hand the build is where run 97 left it: plain 1938 ends at run 97's hashes after 20 years on both seeds, the rule checkers break nothing new on six new seeds, and the page-error
monkeys met no page error.

`uiUxPolish` stays under its bar: run 97 named two things its 7 needs, R97-B1 gone and R97-N1 (the land diorama's panels over the field on a phone held sideways). B1 is gone but its hint is not
seen (R98-B1); N1 stands to the figure (38 % of the view at 734 x 343), and the sea page has the same fault there (32 %).

| Dimension | Run 97 | Run 98 | |
|---|---|---|---|
| mapVisuals | 8 | 8 | afresh (rotation) |
| diplomacyWarDepth | 6 | **7** | afresh; R97-B2 fixed; R98-B3 blocks |
| emergentDynamics | 8 | 8 | carried (touched, for time) |
| godMode | 8 | 8 | afresh (touched) |
| editorScenarios | 8 | 8 | carried (touched, for time) |
| statsHistory | 8 | 8 | carried (touched, for time) |
| uiUxPolish | 6 | 6 | afresh; blocked by R98-B1; R97-N1 holds it |
| performance | 8 | 8 | carried |
| stability | 8 | 8 | afresh |
| semanticZoom | 8 | 8 | afresh (rotation) |
| naval | 6 | **7** | afresh; R97-B1, R97-B3 fixed; R98-B2 blocks |
| tanks | 8 | 8 | carried (touched, for time) |
| aircraft | 8 | 8 | carried (touched, for time) |
| aiNukes | 8 | 8 | carried (touched, for time) |

## Scores

### Naval: **7** (afresh). Run 97: 6. Bar 8.

**Why it moved, with the pair.** Run 97 wrote that the bar needs R97-B1 and R97-B3 fixed. Both are, on the same cases and machine:

- **R97-B1 fixed.** `c98_seaTouch.mjs 393 852 touch` (`critic/c98_seaTouch.393_852_touch.log`): "All" picks 32; a tap on enemy ship 36 sets all 32 at it (targets `[36]`); a tap on water
  clears every target and in 20 s all 32 are under way. Run 97, the same probe on `57359982` (`critic/c97_seaTouch.393_852_touch.log`): after the tap on the enemy 0 picked and the AI's 16 targets
  left as they were. The same at 852 x 393, 393 x 659 and 734 x 343 (`critic/c98_seaTouch.*_touch.log`); inside the game's overlay at 393 x 852, 734 x 343, 852 x 393 and 393 x 659 a tap on an enemy
  set 16 of 16 at it (`critic/c98_seaMeet.97413_*`, `97417_*`, `98415_*`, `98419_*`, field `D.aimedAtIt`). The touch hint's words are in the page ("Tap a ship or a class to pick, then tap the sea ... two
  fingers to zoom") but never drawn on a phone (R98-B1, under UI/UX). Water taps near the ships: 40 of 40 sail at 393 x 659, 36 of 40 at 852 x 393, 29 of 40 at 734 x 343
  (`critic/scripts/c98_seaWater.mjs`, `critic/c98_seaWater.*.log`); the misses lie past the far edge of the sea box, and a right-click with a mouse at the same point of 734 x 343 does nothing
  either (`critic/c98_seaTouch.734_343_desk.log`), so it is the field's edge, not the finger.
- **R97-B3 fixed.** `c98_seaMeet.mjs 97411 2560 1305 desk 4`: Japan wins with 10 of 16, fleet 1468 `breaks: false`, the summary "Battle squadron 10 of 16 left" with no "retreating"
  (`critic/c98_seaMeet.97411_2560_1305_desk_4.log`, `critic/shots/c98sea_97411_2560x1305_E_summary.png`). Run 97 on `57359982`: 1468 and 1469 both `breaks: true`
  (`critic/c97_seaMeet.97411_2560_1305_desk_4.log`). Seven of seven on HEAD: run 97's four cases (97411 desk, 97413 393 x 852, 97415 852 x 393, 97417 734 x 343) and new seeds 98411 (desk),
  98415 (852 x 393) and 98419 (393 x 659), where Japan lost and the winner, China's 1469, holds (`breaks: false`).
  Headless, 600 diorama sea battles fought by both AIs (`critic/scripts/c98_seaWin.ts`, `critic/c98_seaWin.log`): every battle ended by a side sunk or gone left the winner holding (567 of 567);
  the winner is returned as leaving only where both sides had broken off (33; `seaBattle.ts` `stepSea`'s comment: "Both break off: the field is nobody's, and the battle whose more is left"). That is a rule of the code, not of a decision I found (ADR-1293 says only that a fleet that breaks off is shown "retreating"); it is not R97-B3's path. A non-blocking note: a winner returned as retreating in 33 of 600 AI battles.

**What still stands (non-blocking).**
- `landingFuzz --seeds 15 --first 98101`: **0 of 90 broken** (`critic/c98_landingFuzz.log`); new seeds, not compared with run 97's 3 of 90.
- R96-N6's setup (30041/3517, one group): **1 broken**, as in runs 96 and 97 (`critic/c98_li/named_30041_3517_g1_od-.log`). R97-N6's named setups break as on `57359982`: 97105 both setups `slowClick` 1 ("t118's click of 366 ... ashore after 14.0 days, its best way 5.6"), 97109 `farPort` 1 ("365 made landing 4 at Jiaxing, 25 days to its water; by Foochow 8") (`critic/c98_li/named_97105_*.log`, `named_97109.log`).
- The sea-meet notice's buttons on a phone: 121 x 24, 47 x 22, 15 x 22 at 393 x 852, 734 x 343, 852 x 393, 393 x 659 (R97-N2, `A.fight` in each `c98_seaMeet` log).
- The sea summary's title is still "The battle", no place (`critic/shots/c98sea_97411_2560x1305_E_summary.png`).
- The sea page at 734 x 343: the canvas is on top at 32 % of the view (`c98_seaWater.734_343.log` `canvasShare`), the sides' boxes and two button rows over the rest
  (`critic/shots/c98seaTouch_734x343_touch_2_afterWater.png`); a tap on the water drawn beyond the field does nothing and says nothing.

7, under the bar of 8: R98-B2, a checker's rule broken (`farPort` on 97109). Also against it: the summary has no place, a sea fight by hand at 734 x 343 is fought through a 45-px band.

**What the bar (8) needs:** `landingInvariants 97109 3517 ...` (the setup of `critic/c98_li/named_97109.log`) 0 `farPort` broken, or the break traced to the checker and the checker fixed; and `landingFuzz --seeds 15` on new seeds with no rule but `slowClick` broken.

### Diplomacy, war, alliances, puppets, revolts: **7** (afresh). Run 97: 6. Bar 7.

**Why it moved, with the pair.** Run 97 wrote that the bar needs R97-B2 fixed. It is:
- `AGAIN=4 c98_fight.mjs 97401 2560 1305 desk JAP 20` (`critic/c98_fight.97401_2560_1305_desk_JAP_20.log`): the first battle (Yangquan, formations 377 and 443, tick 481) accepted; China's
  division 3,531 of 6,422 left, retreating. The next battle the world offers at that tick is Taiyuan, another battle; four more rounds at tick 481 fought Taiyuan, Taiyuan (another union),
  Xiangtai and Handan, and **no formation was in two of them** (5, 8, 6 and 2 formations, no repeat). Run 97 on `57359982` (`critic/c97_fight.97401_2560_1305_desk_JAP_20.log`): rounds 2, 3 and 4 at tick
  481 were all `[377, 443]`, China's division fought to 0. The same on 97403 at 393 x 852 (rounds of other battles, no repeat), on new seeds 98401 (Kanchanaburi, three more rounds, no repeat) and
  98407 at 852 x 393.
- Headless, `c98_resultAbuse.ts 98701 730 7 4` (`critic/c98_abuse_98701.log`): after a result with both sides halved or both retreating the battle is no longer there (55 of 55, 53 of 53
  `second:noBattle`). On run 97's own seed, `c98_resultAbuse.ts 97701 730 7 4`: no battle 71 of 71 and 70 of 70 (`critic/c98_abuse_97701.log`), where `57359982` took the second result 60 of
  60 and 59 of 59 (`critic/c97_abuse_97701.log`). 0 rules broken in both.
- The rule checkers on new seeds: `diploInvariants` 98001 (1938), 98003 (random), 98005 (1938, heroes) five years each, **0 broken**; `worldInvariants` 98051, 98053 (heroes), 98055 (random),
  0 broken (`critic/c98_diploinv_*.log`, `critic/c98_wi_*.log`).

**What still stands (non-blocking).**
- **R97-N7 stands, now R98-B3 (blocking by CRITIC_PROMPT's rule):** random 97003, day 0, "lift: NED declared on BRA over the sea, 0 men to lift for a room of 0" (`critic/c98_diploinv_97003r.log`).
- **New: the panel still offers fights it will not open, rarely.** `critic/scripts/c98_offerTruth.ts 98901 240 24` (`critic/c98_offerTruth_98901.log`): of 13,923 daily cases where the worker's
  `enemyOf` gives an engaged formation not on the retreat a fight (the panel's button), 13,905 open a battle and **18 do not**: each has no contact held and its only enemy in reach is on the retreat
  (e.g. hour 2928, ten Soviet divisions against Yugoslav 685, retreat 24). R347's commit says the panel "offers no fight it would not open"; a press there is the silent no-op of R97-N5.
- R97-N5 itself stands: `c98_fight.mjs 97409 ... NSP 30`, the press on a battle that ended in that hour, nothing opens and nothing is said; the game runs on (`critic/shots/c98fight_97409_2560x1305_NSP_error.png`).
- **Lead, read not proven:** R347's "once in an hour" lives in the worker's memory (`server.ts` `fought`), not in the world: a save or a reload clears it, and the sim itself takes a second
  result at the same tick when nobody retreats (`orgZero: again: taken` 54 of 54 in `critic/c98_abuse_98701.log`). My page arm (`c98_fight` part H: save, load, ask again) found nothing offered in
  six runs, but every first battle there ended with the loser retreating, which R347's other half already excludes, so it does not test the memory. Not a finding.

7 and not 8: a checker break on a random world's first hour (R98-B3), and 18 dead buttons in 13,923. It is at its bar in quality, but R98-B3 is blocking: fixed when `diploInvariants 97003 random` gives 0 broken.

Why R98-N4 is not blocking when R98-B1 is: R98-B1's claim fails at every phone size on the page; R98-N4 is 18 of 13,923 headless cases (0.13 %), not seen on the page, and the press there opens nothing rather than doing something wrong.

### UI/UX and polish: **6** (afresh). Run 97: 6. Bar 7.

**Why it did not move.** Run 97: "What the bar (7) needs: R97-B1 gone ... and R97-N1". B1 is gone (above), but the hint that was to go with it is not seen (R98-B1), and N1 stands:
- **R98-B1 (blocking).** The touch hint is `display: none` at 393 x 852, 393 x 659, 852 x 393 and 734 x 343 (`critic/c98_seaHint.log`); `c98_seaTouch`'s `keysLine` found the words only because
  it reads the page's text, not what is drawn (`critic/shots/c98seaTouch_393x852_touch_0.png` has no hint on it). The land diorama's hint is hidden by the same rule on a phone (run 97's `hints: []`).
- **R97-N1 stands (holds the bar).** The land diorama from the game at 734 x 343: the field is 38 % of the view (`critic/c98_fight.97405_734_343_touch_JAP_25.log` `C.fieldShare` 0.38, run 97 the same),
  `critic/shots/c98fight_97405_734x343_JAP_C_order.png`; at 852 x 393, 0.58 (`critic/c98_fight.98407_852_393_touch_CHI_20.log`). The sea page at 734 x 343 the same, 32 % (above).
- **New: the battle summary card runs off the window at 734 x 343.** "Battle of Taiyuan Lost": box 179, 46, 377 x 303 in a 343-px window (`E.summary.inside: false`); its columns wrap a word
  to a line ("Light / infantry / division") and the list of China's divisions is cut at the bottom (`critic/shots/c98fight_97405_734x343_JAP_E_summary.png`).
- R97-N2 (the notice's 22 to 24 px buttons), R97-N3 (the played nation's alert over the nation-ended screen at 734 x 343: `nation-ended-how` under `player-alert-show`,
  `critic/c98_ended.97425_734_343_touch_restart.log`), R97-N4 (one division, three totals: "Japan: 4,545 of 7,740 men left", "Square infantry division: 6,505 of 15,705 men lost", summary "lost
  6,458 of 15,263"; "over 1 days", `c98_fight.97405` `D.endCard`), R97-N5 (silent press): all stand. None was on the batch: ROADMAP R349 to R353 are open.
- **New: the time-lapse can be left over a running world.** `critic/scripts/c98_lapseRace.mjs`: the plate opened on a running game (`openTimeLapse` pauses, then waits for the worker) and the
  game resumed during that wait (`hud.togglePause()` called in the same turn as `hud.openTimeLapse()`, not a key press; a player's Space in that window is the same call, untested by real input): the plate is up, the bar says "Pause", and the world ran 126 hours in 4 s beneath the past month's map (`critic/c98_lapseRace.log`, `race`;
  `critic/shots/c98lapse_race_2560x1305.png`). Without the press it holds (`plain`: 0). This is R158's case by another door.
- The walk (`c96_uiWalk`) at the five sizes: the same small controls as run 96 (the war row's sides 16 px high, the panels' close crosses 22 px), and at 734 x 343 the editor's panel and its
  import button lie over the bottom bar's Map, Statistics, History and Relations (`critic/c98_c96_uiWalk.734_343_touch_a.log`, "editor-btn").

**What holds.** The finger at sea now does all the mouse does (Naval), though nothing on the screen says how. On the desk the fight from the game reads as run 97 found it (button first in the panel, 1.1 s to the overlay, field 94 %,
the summary inside and on top: `critic/shots/c98fight_97401_2560x1305_JAP_E_summary.png`). Upright on a phone the land fight works (`c98_fight.97403` `C.afterOrder.own: true`).

**What the bar (7) needs:** R98-B1 (above), and R97-N1: at 734 x 343 and 852 x 393 the land diorama's panels folded so that the two lines of balls are in sight at once (`c98_fight.mjs 97405 734 343 touch JAP 25`
`C.fieldShare` above 0.6, and its `C_order` picture showing both lines), the same for the sea page (`c98_seaWater.mjs 734 343` `canvasShare` above 0.6); and the summary card inside the window at
734 x 343 (`c98_fight.mjs 97405 ...` `E.summary.inside: true`).

### Stability: **8** (afresh). Run 97: 8.

- 20-year hashes of plain 1938: 7019 `404cf8f2`, 32019 `389dee99`, run 97's to the digit, and their 1- and 5-year hashes too (`critic/c98_seed7019_y20.log`, `c98_seed32019_y20.log` against
  `critic/c97_seed7019_save.log`, `c97_seed32019_save.log`): **plain 1938 unchanged**.
- Monkeys: 5 at the five sizes (`critic/c98_c85_monkey.*.log`), 4 more on the desk (`critic/c98_mk2_*.log`, with the console's warnings and the page's workers kept), a random world at
  852 x 393 (`critic/c98_c95_monkeyUrl.98825_150_852_393_touch.log`), the replay of 1944 at 2560 x 1305 (`critic/c98_mk_r44.log`, ticks 53,211 to 56,869): **0 page errors** (the page's `pageerror` listener; a throw inside a worker was never shown to reach it), no page that stopped
  answering. (The replay's first two tries, `critic/c98_c95_monkeyUrl.98821_*` and `critic/c98_mk_r44_b.log`, ran before the replay's starts and their `years.json` were in the build and are
  void.) One end froze (below).
- **New, not reproduced: one frozen end.** The first desk monkey (98803, 2560 x 1305) ended with the game "running" (bar "Pause", Speed x8, `paused: false`) and the tick at 2161 for its last
  two samples and the 5 s after (25 s and more), frames stopping too; the page answered (`critic/c98_mky_98803_first.json`, `critic/shots/c98mky_98803_first_end.png`). The same seed twice more and
  three other seeds did not do it (`critic/c98_monkey_98803_again.log`, `critic/c98_mk2_*.log`). A second desk run of 98803 ended with the tick still for 5 s under an open time-lapse with the bar reading "Pause" (`critic/c98_mky_98803_2560x1305.json`),
  a second still-tick end, cause unknown (the race arm shows the world running under the plate, so the race does not explain it). I cannot tell whether the first was the worker stopping or the view's tick not being read; it stays a non-blocking issue, 1 of 12 monkeys.
- `worldInvariants` and `diploInvariants` on six new seeds: 0 broken (Diplomacy). `c98_resultAbuse` 98701 and 98705 (sea): 0 rules broken.
- The lost GL context's recovery (`c95_ctxLost.mjs desk_running`): back at the continue address in 2.75 s, the world 14.8 s later, running, the camera kept (`critic/c98_ctxLost_desk_running.log`).

### Map visuals: **8** (afresh, the rotation). Run 97: 8 (carried from 96).

`c96_zoomTiers` 98301 at 2560 x 1305 and 98303 at 393 x 852 (both looks, seven tiers), 98305 at 852 x 393 (`critic/shots/c96zt_983*`). At 14,000 m/px the world reads at once (names across
nations, hero tags at their places: `critic/shots/c96zt_98301_2560x1305_balls_14000.png`); at 400 m/px the Soviet-Romanian front is a glowing line with a breakthrough box and its 83 % marker, the
occupied land banded (`..._balls_400.png`). Against 9: at 400 m/px counters overlap at the front (a "6.6k" over another's figure near Focsani); at 30 m/px labels of neighbouring divisions touch
("Rifle division 51" and "74"); on a phone at 120 m/px the labels cover most of the view (`critic/shots/c96zt_98303_393x852_balls_120.png`); at 10 m/px classic the line between two divisions runs
through a division's name (`..._classic_10.png`).

### Semantic zoom: **8** (afresh, the rotation). Run 97: 8 (carried from 96).

The same seven tiers, both looks, three sizes: each tier a step from the last (counters, then balls by element, then figures); `c96_heroShots 96341` and new seed 98341 (every living hero at
2,500 / 900 / 250 / 60 m/px). Against 9: at 10 m/px classic the soldiers of Japan and China are the same khaki on a khaki field, the sides told only by the tags
(`critic/shots/c96zt_98303_393x852_classic_10.png`); **R96-N4 stands**, the classic Maus at 60 m/px a 20-px grey shape (`critic/shots/c96hero_96341_2560x1305_classic_templateheromaus_0060.png`).

### God Mode: **8** (afresh, touched). Run 97: 8 (carried from 96).

`c96_setDown` 98331 (2560 x 1305, England at war with Germany) and 98333 (393 x 852, Japan): three divisions set down on the foe's capital at once, over the sea, at a neutral's, undone ("Undone: the
world as it was on 1 January 1938") and again, by the bar's tool and a real click or tap (`critic/c98_c96_setDown.*.log`, `critic/shots/c96sd_98331_*`); `c95_godToggle 393 659 touch`: every
God tool 28 px and hit; `c96_feat` 98301 and 98303: the God tab in the nation panel at both sizes (`critic/shots/c96feat_98303_393x852_JAP_B_god_tab-god.png`). The panel on the replay of 1944 at
734 x 343 (R95-N1's case, `critic/c98_godPanel_rep734.log`): God Mode on, the panel 46 to 229 px with its own scroller (172 px over 1,647 of content after the God tab), scrolled
(`critic/shots/c95gp_rep_734x343_c.png`). Against 9: at 734 x 343 that is a 172-px window on 1,647 px of tab.

### Carried: `emergentDynamics` 8, `editorScenarios` 8, `statsHistory` 8, `tanks` 8, `aircraft` 8, `aiNukes` 8 (run 96), `performance` 8 (run 97)

Seen in passing, not scored: `diag` 98601 (`critic/c98_diag_98601.log`) has 5 wars in year 3, 2 in year 8 and **1 in year 15** (92, 79, 80 nations): one seed quiet by its fifteenth year, a lead
for the next fresh `emergentDynamics`; on 98301 Bulgaria took Bucharest in February 1938 and the Soviet
Union broke into Romania (`critic/shots/c96zt_98301_2560x1305_balls_400.png`). The statistics' chart at 393 x 852 and 734 x 343 sits clear of the ranking (`critic/c98_c94_chartOver.*.log`); at 734 x 343 on the replay the Statistics button opens the ranking and its charts of
men and casualties (`critic/c98_statsPhone_734_c.log`, `critic/shots/c94sp_734x343_chart_men.png`). An AI
nuke on Nationalist Spain at Zaragoza in January 1938 shows in a monkey's end text (`critic/c98_mky_98809_2560x1305.json`). The machine was loaded throughout (the 20-year runs ticked at 13.5 ms):
no performance figure of this run is judged.

## Every-run jobs

- Rule checkers, new seeds, five years each: `diploInvariants` 98001, 98003r, 98005h: 0, 0, 0; `worldInvariants` 98051, 98053h, 98055w: 0, 0, 0.
- `landingFuzz --seeds 15 --first 98101` (`critic/c98_landingFuzz.log`, 49 min): **0 of 90 broken** (`slowClick` 0 of 90, under ADR-914's five). Run 97: 3 of 90 on other seeds; new seeds, not compared.
- Monkeys: above. 20-year hashes: above.

## Blocking issues

1. **R98-B1 (uiUxPolish; R346's claim): the sea diorama's touch hint is hidden at every phone size.** Evidence: `critic/c98_seaHint.log` (`display: none`, 0 x 0 at 393 x 852, 393 x 659,
   852 x 393, 734 x 343; shown at 2560 x 1305), `critic/shots/c98seaHint_393x852.png`; cause read, not changed: `diorama.html` `@media (max-width: 980px)` hides `#hud .hint`. Fix: show the
   hint on a short view in some form (a line under the bar, a first-time card, a "?" that opens it), at least while nothing has been ordered. **Seen fixed when:** `c98_seaHint.mjs` gives the
   touch hint a box over 0 and on top at each phone size.
2. **R98-B2 (naval; a checker's rule): `farPort` broken on 97109.** `critic/c98_li/named_97109.log`, "365 made landing 4 at Jiaxing, 25 days to its water; by Foochow 8". Seen fixed when the
   same setup gives 0 `farPort`, or the checker's reckoning is shown wrong and fixed.
3. **R98-B3 (diplomacyWarDepth; a checker's rule): `lift` broken on random 97003, day 0.** `critic/c98_diploinv_97003r.log`. Seen fixed when `diploInvariants 97003 random` gives 0 broken.

## Non-blocking issues (prioritised)

1. **R97-N1 (uiUxPolish): the land diorama's panels cover the field at 734 x 343 (38 %) and 852 x 393 (58 %); the sea page the same at 734 x 343 (32 %).** Holds `uiUxPolish` under its bar.
2. **R98-N1 (uiUxPolish): the battle summary card runs off the window at 734 x 343 and wraps its columns a word to a line.** `critic/shots/c98fight_97405_734x343_JAP_E_summary.png`.
3. **R98-N2 (uiUxPolish, stability): the time-lapse plate can stand over a running world** when the game is resumed while it loads (126 hours in 4 s). `critic/c98_lapseRace.log`.
4. **R98-N3 (stability): one monkey of twelve ended with the game "running" and the tick still for 25 s or more**, not reproduced. `critic/c98_mky_98803_first.json`.
5. **R98-N4 (diplomacyWarDepth, uiUxPolish): the panel offers "Fight this battle" where none opens, 18 of 13,923** (an engaged formation whose only enemy in reach retreats). `critic/c98_offerTruth_98901.log`.
6. **R97-N2 to R97-N5 stand** (the notice's small buttons; the alert over the ended screen; three totals and "over 1 days"; the silent press).
7. **R96-N6 stands** (30041, 1 `slowClick`: "t729's click of 366 not ashore after 13.0 days, its best way 5.9"); 97105's two `slowClick` (R97-N6). **R96-N4 stands** (the classic Maus).
8. The sea summary's title "The battle"; a tap on the sea beyond the field silent.
9. Leads, read not tested: R347's hour lives in the worker, not the world (a save or reload clears it; the sim takes a second result at the same tick when nobody retreats, 54 of 54 headless);
   run 97's R356 (1938 tables for any scenario) and R357 (a carrier's squadrons lost at sea not in the result) are open in ROADMAP and were not tested.

## Run 97's cases re-run

| Case | Run 97 (`57359982`) | Run 98 (`eb880c97`) | |
|---|---|---|---|
| R97-B1 `c97/98_seaTouch 393 852 touch` (and 852 x 393, 393 x 659, 734 x 343) | tap on enemy: 0 picked, nothing aimed | 32 aimed at the tapped ship; water: under way | fixed |
| R97-B1 in the overlay `seaMeet` 97413, 97417 | picked 16, then 0 | 16 of 16 aimed | fixed |
| R97-B2 `AGAIN=4 fight 97401 2560 1305 desk JAP 20` | rounds 2-4 `[377, 443]` at tick 481 | no formation in two battles | fixed |
| R97-B2 `fight 97403 393 852 touch` | two more rounds on the same | other battles, no repeat | fixed |
| R97-B2 `resultAbuse` (halfBoth / bothRetreat second) | taken 60/60, 59/59 (97701) | no battle 71/71, 70/70 (97701); 55/55, 53/53 (98701) | fixed |
| R97-B3 `seaMeet 97411 2560 1305 desk 4` | 1468 and 1469 `breaks: true` | 1468 false, 1469 true | fixed |
| R97-B3 `seaMeet` 97413, 97415, 97417 | winner retreating | winner holds | fixed |
| R97-N1 `fight 97405 734 343 touch JAP 25` | field 38 % | 38 % | stands |
| R97-N2 notice buttons on phones | 121 x 24, 47 x 22, 15 x 22 | the same | stands |
| R97-N3 `ended 97425 734 343 touch restart` | alert over the reason line | the same | stands |
| R97-N4 end card's three totals | yes | yes | stands |
| R97-N5 `fight 97409 ... NSP 30` | silent | silent | stands |
| R97-N6 `landingFuzz` | 3 of 90 (97101 on) | 0 of 90 (98101 on) | new seeds, not compared |
| R97-N6 setups 97105 (two), 97109 (farPort now R98-B2) | slowClick 2, farPort 1 | 97105: slowClick 1 and 1 ("t118's click of 366 ... ashore after 14.0 days, its best way 5.6"); 97109: farPort 1, the same line | stands |
| R97-N7 `diploInvariants 97003 random` | 1 broken, day 0 | 1 broken, the same line | stands, now R98-B3 |
| R96-N4 `c96_heroShots 96341` Maus classic 60 m/px | grey blob | the same | stands |
| R96-N6 `landingInvariants 30041 3517 ... 1` | 1 broken | 1 broken | stands |
| 20-year hashes 7019, 32019 | `404cf8f2`, `389dee99` | the same | plain 1938 unchanged |
| Bulk sets | due, not run | due, 16 of 717 run (0 broken) | left out in part |

## Design objections (none blocking, no score)

- **Run 97's three stand** (retry without limit; a battle of days fought in two minutes with the world stopped, its losses taken at once; the sea-meet pause on by default). One more case: on 97405 the
  game's own reckoning of the hour was "0 of 15,263 lost ... 0 of 28,182 lost, over 1 days", and the fight by hand cost Japan 6,458 men; a battle the world would not have fought that day is offered
  and fought to a rout.
- **The whole front in one hour.** R347 stops a battle being fought twice, but nothing stops a player fighting every battle of a front by hand in the same paused hour (five in a row on 97401, four on
  98401), each at the diorama's bloodier rate.

## Ideas from other games (not scored)

- **Total War** shows the battles of a turn as a queue the player chooses from, with "auto-resolve" beside each, rather than one battle per formation panel; it would also answer R98-N4.
- **Rule the Waves** reports a sea fight under the name of the sea or the nearest coast.

## Strengths (verified)

- **The three fixes are clean on every probe that found the faults**, at every size that showed them, and the headless arms agree: 600 AI sea battles with no winner sent home by R97-B3's
  path, and the result-abuse world takes no second result for a battle whose sides fell back (`critic/c98_seaWin.log`, `critic/c98_abuse_98701.log`).
- **Nothing outside them moved.** Plain 1938 ends at run 97's hashes at 1, 5 and 20 years on two seeds, and six new checker seeds break nothing.
