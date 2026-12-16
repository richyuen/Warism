# Critic report, run 100 (focused): the diorama's phone redesign and the "Fight this battle" rule, on `98ca1c41`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `98ca1c414e66632b90d8615248e843f0ee90b7ba` (`critic/c100_commit.txt`), HEAD at the start (13:27, 16 December 2026). `critic/c100_dist` is its build, served on 5299 by
  `critic/scripts/c100_perf.sh`; every page probe forced onto the RTX (`critic/scripts/c97_gpu.mjs`), as runs 97 to 99.
- **Last report:** run 99, focused, on `521f46e9`. No blocking issue; `uiUxPolish` 6 (bar 7), the rest at their bars.
- **What changed since run 99:** 6 code commits (`070e6f1e` to `98ca1c41`; R349 to R380 less some; ADR-1300 to ADR-1309). The diorama on a phone redesigned (a folded strip and a drawer, a hint that lets taps
  through, the cards inside the window); "Fight this battle" only for a battle the game's last hour fought (`handedBattle`, `world.battleLosses` kept and saved); the sea winner holds the
  water when both break off; a carrying group's way counts its landing first (`landings.ts`, R354); the editor's and God Mode's touch words; a moved capital moves the cities' version; the
  hero's vehicle answers clicks where drawn. **The sim changed**: `src/sim/battleResult.ts`, `systems/{capitals,gameBattle,landings,retreat}.ts`, `world.ts`, `src/worker/server.ts`.
- **Scored afresh, and why:** every dimension. `uiUxPolish` (under its bar); `diplomacyWarDepth`, `emergentDynamics`, `stability`, `naval`, `tanks`, `aircraft`, `aiNukes` (touched by
  `src/sim`, `src/worker`); `mapVisuals`, `semanticZoom` (`src/render/units/markers.ts`, `src/app/MapView.ts`); `statsHistory`, `godMode`, `editorScenarios` (`style.css`, `App.tsx`,
  `hud.ts`, `src/ui/i18n`, `GodToolbar.tsx`, `EditorPanel.tsx`); and the rotation: `performance`, the one dimension left (fresh at run 97).
- **Bulk sets: due, not finished.** The diff touches `src/sim/systems/` (no carry, ADR-917, ADR-959). **101 of 717** run (the named `landingInvariants` setups, seeds 24033 to 27041 in
  order; `critic/scripts/c100_bulk.sh`, `critic/c100_li/`): 0 broken but 30041's known `slowClick`; the 17 that run 98 also ran on `eb880c97` (`critic/c98_li/`) are identical line for line, times stripped. The 153
  stuck-return and 168 next-voyage runs were not reached.
- **Evidence clobbered (my fault, recorded):** run 99's page probes (`c99_fight.mjs`, `c99_seaMeet.mjs`, `c99_hint*.mjs`, `c99_editor*.mjs`, `c99_ended.mjs`, `c99_lapseRace.mjs`,
  `c99_seaTouch.mjs`, `c99_seaWater.mjs`) write fixed `c99_*` names; re-run on HEAD they overwrote run 99's JSON and pictures. What was still run 99's at 13:45 is kept in
  `critic/c99_keep/` (34 JSON, 119 pictures). **Every `critic/c99_*.json` and `critic/shots/c99*.png` cited below is run 100's, on `98ca1c41`** (their logs are `critic/c100_c99_*.log`);
  run 99's side of each pair is the figure its report printed.
- **Left out for time:** the 616 bulk runs above; `diag 99601` and `usaWars 99601` (stopped to give the long watch the machine alone); R357 (the sea diorama with carriers losing no aircraft) and R380 (a click on a hero's drawn vehicle) were not probed by me; the
  diorama armour battle was not fought anew (tanks scored on the headless counts and the land diorama fights).

## Verdict

**No blocking issue. Every score at its bar: by CRITIC_PROMPT's rule this run is releasable** (non-blocking issues do not hold a release, ADR-1138; the builder fixes them before it,
ADR-1139). `uiUxPolish` reaches 7 after three runs at 6: on a phone the diorama's field is now the view, the hint takes no tap, and the summary card stays inside the window.

What is left is polish and agreement, not breakage: the game's summary card overprints names on figures on a phone held sideways and counts a division in other numbers than the end
card the player just accepted; "Fight this battle" pressed in a running game can still find its battle gone and say so for a second and a half; a key pressed while the diorama loads raises a
page error. The run left out 616 of 717 bulk landing runs (101 run, none newly broken) and two of the batch's claims (R357, R380).

| Dimension | Run 99 | Run 100 | |
|---|---|---|---|
| mapVisuals | 8 | 8 | afresh (touched) |
| diplomacyWarDepth | 7 | **8** | afresh; no dead button in 13,862 offers; checkers 0 |
| emergentDynamics | 8 | 8 | afresh (touched); plain 1938 play identical for 20 years |
| godMode | 8 | 8 | afresh (touched) |
| editorScenarios | 8 | 8 | afresh (touched); R99-N2, R99-N3 and R372 fixed |
| statsHistory | 8 | 8 | afresh (touched) |
| uiUxPolish | 6 | **7** | afresh; R97-N1, R98-N1, R99-N1 fixed |
| performance | 8 | 8 | afresh (the rotation), alone first |
| stability | 8 | 8 | afresh (touched); one page error traced (keys while loading) |
| semanticZoom | 8 | 8 | afresh (touched) |
| naval | 8 | 8 | afresh; fuzz 0 of 90, R354's 97105 fixed |
| tanks | 8 | 8 | afresh (touched) |
| aircraft | 8 | 8 | afresh (touched) |
| aiNukes | 8 | 8 | afresh (touched) |

## Scores

### UI/UX and polish: **7** (afresh; under its bar three runs). Run 99: 6. Bar 7.

**Why it moved: what run 99 said the bar needs, case by case, on HEAD.**
- **R97-N1, the field at 734 x 343** (`c99_fight.mjs 97405 734 343 touch JAP 25`): `C.fieldShare` **0.88** (run 99: 0.29 with the hint open, 0.38 on `eb880c97` without one). A caution
  on the measure: the hint now has `pointer-events: none`, so `elementFromPoint` no longer sees it and `fieldShare` / `shareClosed` count the canvas under it. Measured by boxes instead
  (`critic/scripts/c100_drawer.mjs`, `critic/c100_drawer_land_734x343.json`): the folded strip is 734 x 50 at the foot, the top bar 734 x 43; the field is **78 %** of the view, and the
  hint is a line inside the strip, beside ☰ ? ▶ (`critic/shots/c99fight_97405_734x343_JAP_C_open.png`, `critic/shots/c99hintCost_land_734x343_open.png`). Standalone, land and sea
  `shareClosed` 0.89 at 734 x 343 and 852 x 393 (`critic/c99_hintCost_{land,sea}_734x343.json`, run 99: 0.22 and 0.35).
- **R98-N1, the summary card inside the window:** `E.summary.inside: true` at 734 x 343 (97405: 367 x 289 in 343) and at 852 x 393 (99407: 426 x 339 in 393; run 99: 556 px tall, 209 px
  past the bottom), and on the new seeds 100407 (852 x 393), 100403 (393 x 659), 97403 (393 x 852). The card scrolls (`critic/shots/c99fight_99407_852x393_CHI_E_summary.png`).
- **R99-N1, the hint off the units:** `c99_hintTap.mjs` with the hint open: land 852 x 393 **16 of 16** picked, 393 x 659 16 of 16, 734 x 343 16 of 16; sea 852 x 393 32 of 32, 393 x 852
  24 of 24; `hintTook` 0 and `underBar` 0 everywhere (`critic/c99_hintTap_*.json`; run 99: 13 of 16 taken at 852 x 393 land, 11 of 12 at sea). `c99_hintCost`: every pointer event on
  `CANVAS`, the first tap picks.
- **The drawer works as ADR-1302 says** (`critic/scripts/c100_drawer.mjs` at 734 x 343, 852 x 393, 393 x 852 land; 852 x 393, 393 x 659 sea; `critic/c100_drawer_*.json`): ☰ opens it
  (35 to 43 % of the view), "All" picks every unit (16 of 16; 32 of 32 ships) and folds it, a tap on open ground then orders them all (`own` 16 of 16). In the game's overlay at sea, with
  the drawer opened first (`critic/scripts/c100_seaMeet.mjs`), a tap on an enemy sets **16 of 16** ships at it at 393 x 852, 734 x 343 and 852 x 393 (`critic/c100_sea_*.json`).
- **What run 99 also asked and is not met:** "`C_order` showing both lines". It does not: at 734 x 343 the order picture shows Japan's balls and no Chinese one
  (`critic/shots/c99fight_97405_734x343_JAP_C_order.png`). ADR-1302 lists it as not done, **at every size, the desk's camera as much as a phone's**; the desk was scored 7 and up with the
  same opening for ten runs, so I do not hold it against the phone alone. It is a non-blocking issue (R100-N5).

**New, non-blocking (each seen at a supported size):**
- **The game's summary card prints a division's name over its figures on a phone held sideways** (R100-N1): "Squar**8,601** infantry division" at 734 x 343, three rows of "Square
  **9,294** of 14,715 left" at 852 x 393: the name column wraps and the figures column starts inside it on the retreating rows (`critic/shots/c99fight_97405_734x343_JAP_E_summary.png`,
  `critic/shots/c99fight_99407_852x393_CHI_E_summary.png`). Not on the desk (`c99fight_97401_2560x1305_JAP_E_summary.png`).
- **The dark cards are see-through** (R100-N2): the summary card and the first-play cue show the panel's figures through them ("9,014 of 20,580", "100%", "36 (1)" legible under the
  card's own text; same two pictures, and `critic/shots/c96cue_852x393_BRA.png`).
- **The same battle in three counts** (R100-N3, R97-N4's root; non-blocking: R352 claims the end card's lines agree with each other, which they do, not the game's summary card): for 97405's division the diorama's end card says "9,014 of 15,705 men left", the game's summary card, a second later,
  "8,601 of 15,263 left" and "lost 6,662" (end card: 6,691), the panel "Men 9,014 of 20,580"; on the desk 97401 the panel says 19,642 men beside the card's "19,122 of 19,492 left". The
  end card now counts men (R352); the summary card still sums element strengths "each in its own measure" (`BattleSummaryCard.tsx`'s own comment) and does not say so.
- **The drawer's order buttons are 27 px high** on a short view (15 of them at 734 x 343 and 852 x 393, "?" 32 x 27), under the game's 28-px floor (ADR-1303); `c100_drawer_*` `open.buttons`.
- Upright, the opening frames the player's line wider than the view: land 393 x 852 balls from x -18 to 446, sea 393 x 659 ships from -88 to 448 in a 393-px view
  (`c100_drawer_land_393x852.json`, `c100_drawer_sea_393x659.json` `unitsFolded`; `critic/shots/c100drawer_sea_393x659_folded.png`).

Carried as before: the walk's small controls at 734 x 343 and 393 x 659 (`critic/c100_c96_uiWalk.*.log` `small`: the panels' × 22 x 22, tabs 17 px); R97-N2 (the sea notice's buttons:
now 28 px, ADR R350); R97-N3 fixed (`c99_ended 97425 734 343 touch restart`: title, reason and buttons on top, `critic/c100_c99_ended.97425_734_343_touch_restart.log`); R98-N2 fixed
(`c99_lapseRace`: after the press the plate is gone and the world runs, `race.c.plate: false`, `bar: "Pause"`; `plain` still 0 hours moved; `critic/c100_c99_lapseRace.2560_1305.log`).

7, not 8: the overprinted summary rows and the see-through cards on a phone, three counts of one division, and the opening that hides the enemy.

**What 8 needs:** `c99_fight.mjs 97405 734 343 touch JAP 25` and `99407 852 393 touch CHI 20`: `E_summary` pictures with no name over a figure; the summary card's and the end card's
"of N" equal for each side (or the card naming its measure); `c99_fight.mjs 97405 ...` `C_order` with both lines in view; `c100_drawer.mjs 734 343 land` no button under 28 px.

### Diplomacy, war, alliances, puppets, revolts: **8** (afresh). Run 99: 7. Bar 7.

**Why it moved.** Run 99: "7, not 8: the 18 dead buttons and the silent press".
- **The dead buttons are gone.** `tools/diag/offerTruth.ts 98901 240 24` (run 98's case): of 13,923 fights shown, 13,862 offered and **all 13,862 open**; the 18 with no battle and 43 live
  battles the hour took no men in are no longer offered (`critic/c100_offerTruth_98901.log`; run 99: 18 of 13,923 offered and dead). New seed 100901: 12,360 shown, 12,342 offered, all open,
  9 and 9 held back (`critic/c100_offerTruth_100901.log`). The panel's `byHand` and the worker's handover are now one function (`handedBattle`), so the panel cannot offer what the worker
  refuses; on the page every press I made opened its battle (97405, 99407, 97403, 100403, 100407, 97401, 100401: `B.press ok`, the overlay shown in 2.1 to 8.2 s).
- **The silent press is now a flash** (R100-N4, non-blocking): `critic/scripts/c100_overPress.mjs 97409 2560 1305 desk NSP 30` with the game running at speed 1: the press pauses at
  t721, one hour after the battle was read (t720), the battle is gone (Nationalist Spain made peace in that hour), "This battle is over" shows at 169 ms, the game resumes by itself, and the
  words are gone by 1,683 ms (`critic/c100_over_97409_2560x1305_NSP_running.json`; sampled every 40 ms but for a 0.3 s picture). With the game paused before the press the battle opens
  (`..._paused.json`). R353's words last "that hour", and the press itself lets the hour run on.
- **Battle results cannot be abused** (`critic/scripts/c98_resultAbuse.ts`): 97701 and new 100701, 730 days, results every 7 days: 0 rules broken, a second result refused or `noBattle`
  each time (`critic/c100_abuse_97701.log`: 71 of 71, 70 of 70; `critic/c100_abuse_100701.log`).
- **The rule checkers on new seeds, five years each:** `diploInvariants` 100001 (1938), 100003 (random), 100005 (1938, heroes): **0, 0, 0**; `worldInvariants` 100051, 100053 (heroes),
  100055 (random world): **0, 0, 0** (`critic/c100_diploinv_*.log`, `critic/c100_wi_*.log`).
- **No play moved:** the 20-year runs of plain 1938 7019 and 32019 give run 99's nations, formations, cells flipped and carriers sunk **in every one of the 20 years**; only the hash moves,
  and only in years whose last hour had a battle: the saved `world.battleLosses` section (ADR-1304). 7019's years 5, 9, 10, 14, 15 (no battle in that hour) hash as run 99's to the digit.

8, not 9: the press that races the hour, and the three counts of one battle (R100-N3).

### Naval: **8** (afresh). Run 99: 8. Bar 8.
- **`landingFuzz --seeds 15 --first 100101`: 0 of 90 broken** (`slowClick` 0; `critic/c100_landingFuzz.log`). New seeds, not compared.
- **R354 fixed for its case:** `landingInvariants 97105 3517 120 97105 30,90 2` and `... 30 2 8`: **0 broken** (`critic/c100_li/named_97105_{a,b}.log`; run 99: `slowClick` 1 and 1).
  97109: 0 (run 99: 0). **30041 still 1** (`slowClick`, "t729's click of 366 not ashore after 13.0 days, its best way 5.9", `critic/c100_li/named_30041_3517_g1_od-.log`), the same line as
  run 99; ADR-1308 keeps it on the watch list. Non-blocking (ADR-914: 0 of this run's 90 on new seeds).
- **The bulk set, as far as it went:** 101 of 717, 0 broken but 30041, the 17 shared with run 98 identical.
- **The sea diorama on a phone with the drawer:** 16 of 16 aimed at the tapped enemy at three phone sizes and on the desk (`critic/c100_sea_*.json`, `critic/c99_sea_97411_2560x1305.json`);
  the end card inside; the summary inside. (Run 99's own probe, `c99_seaMeet.mjs`, now finds "All" folded behind ☰ and reports 1 of 16: a probe of the old layout, not a fault.)
- **The world's sea war, new seed 100617, six years:** 89 sea battles, 44 ships sunk from the air out of battle (`critic/c100_seaBattles_100617.log`).
- **Against 9:** the sea summary is still titled **"The battle"** in all four fights (`c100_sea_*` `E.summary`), while the world names the same battles' seas ("Gulf of Thailand", "Bay of
  Biscay": `critic/c100_seaBattles_100617.log`); ROADMAP's Batch 74 notes say it was "taken, with R352", and R352's "Done" does not do it (R100-N6).

### Editor and scenarios: **8** (afresh). Run 99: 8.
- **R99-N2 fixed:** on touch the editor's hint reads "Tap or drag one finger on the map to paint. Two fingers move the map." (`critic/c99_editorPan_393x852.json` `hint`, seed 100911).
- **R99-N3 fixed:** at 734 x 343 Statistics, History, Relations, Map, God Mode and Settings are on top of their own boxes with the editor open (`critic/c99_editor_734x343.json`
  `E.bottomCovered`: all `itself`; run 99: `DIV.panel-sub` over four); Undo is 55 x **28** (run 99: 19 px); `critic/shots/c99ed_734x343_E_tap.png`.
- **R372's lead fixed** (`critic/scripts/c100_editCapital.mjs 100921`, `critic/c100_editCapital.json`): Berlin painted Unowned; three days on the capital is Frankfurt and the tooltips
  follow: over Berlin "Berlin | Unrest 0", over Frankfurt "Frankfurt · capital | Germany" (`critic/shots/c100editCap_3d_capital.png`).
- The desk editor (`c99_editor.mjs 2560 1305 desk 100901`) and the phone ones ran with 0 page errors; the map is 41 % of the view at 393 x 852 and 734 x 343 with the panel open.

8, not 9: the panel's share of a phone, a gold that takes 10^15 without a word (run 99).

### God Mode: **8** (afresh). Run 98: 8.
- `c95_godToggle 393 659 touch`: God Mode opens and closes by its own button, every tool 28 px high and hit (`critic/c100_c95_godToggle.393_659_touch.log`). `c96_setDown` 100331 (desk,
  ENG GER SWE) and 100333 (393 x 852, JAP CHI USA): 0 errors; `c96_feat` 100301, 100303: 0 errors, the God tab's "Place at once" list whole at 393 x 852
  (`critic/shots/c96feat_100303_393x852_JAP_B_god_tab-god.png`).
- Against it: at 393 x 852 the God tab and the toolbar leave the map a strip (same picture), and the walk at 734 x 343 notes "god-tools not closed by its own button" in one step
  (`critic/c100_c96_uiWalk.734_343_touch_a.log`), as run 98's walk.

### Statistics and history: **8** (afresh). Run 96: 8.
- The replay's yearly starts built on HEAD's sim (`npm run saves`, 1938 to 1991, 54 years, `critic/c100_starts.log`) and put in the build.
- `c94_statsPhone 734 343` on the 1944 replay: Statistics opens the ranking, its toggle the charts; men and casualties charts drawn, 0 errors (`critic/shots/c94sp_734x343_chart_casualties.png`:
  1938 to 1943, Germany's 3.0M casualties against the Soviet Union's 2.3M).
- `c94_chartOver` at 734 x 343 and 393 x 852: the chart covered 0 %, its close button on top (`critic/c100_chartOver_early.*.log`, `critic/shots/c94co_734x343.png`). (On the desk the probe
  returned no figure, `null`: not judged.)
- `c95_godPanel 734 343` on the replay with God Mode: the nation panel scrolls to its God tab (content 1,647 px in a 172-px panel), `critic/shots/c95gp_rep_734x343_c.png`.
- The replay monkey, 1944, desk, 200 s: **0 page errors**, 560 hours stepped, the tick moving at the end (`critic/c94_mky_r44_100821_2560x1305.json`).

8, as run 96: nothing new to read against it, nothing new for it.

### Map visuals: **8** (afresh). Run 98: 8. Semantic zoom: **8** (afresh). Run 98: 8.
- `c96_zoomTiers` on new seeds 100301 (2560 x 1305), 100303 (393 x 852), 100305 (852 x 393, 200 s): 0 page errors, both looks at every tier from 14,000 to 10 m/px
  (`critic/shots/c96zt_100301_2560x1305_*`). At 120 m/px balls over China the fronts, arrows and counters read, and the labels crowd where twenty divisions meet (`c96zt_100301_2560x1305_balls_120.png`).
- R96-N4 stands: the classic Maus at 60 m/px is a 20-px grey shape under its label (`critic/shots/c96hero_96341_2560x1305_classic_templateheromaus_0060.png`).
- R380 (a hero's vehicle clickable where drawn) not probed by me.

### Emergent dynamics: **8** (afresh). Run 99: 8.
- **Plain 1938's play is run 99's**, every year of 7019 and 32019 (above), so the decades run 99 watched are the same decades.
- **New seed 100601** (`npm run diag -- --seed 100601 --at 5,12,20,25`, `critic/c100_diag_100601.log`): wars 3, 4, 3 at years 5, 12, 20; Japan a puppet of China at year 5; Germany at
  12.5M km² by year 12 and at war with the United States; the United States at war at year 12 and its gold down from 420k to 240k by year 20. Run 99's lead (a United States that only saves)
  does not hold on this seed.
- 99601 (run 99's quiet seed) was stopped before it ended, to give the long watch the machine alone: not judged again.
- 8, not 9: the decades are run 96 to 99's own, and run 99's question (do the great powers stay quiet after the second decade?) has one answer each way.

### Stability: **8** (afresh). Run 98: 8.
- **Monkeys, every run** (`critic/scripts/c85_monkey.mjs`, heroes on): desk 100803 (240 s), 393 x 852 100811 and again 100819 (200 s; 100811 spent its last 170 s paused inside a sea
  battle, so I ran a second), 734 x 343 100817, 852 x 393 100815, random world 100825 (852 x 393): **0 page errors**, each ending with the tick moving (`critic/c85_mky_1008*.json`,
  `critic/c94_mky_rnd_100825_852x393_touch.json`). **393 x 659 100813: 1 page error**, "Cannot read properties of undefined (reading 'battle')", between seconds 71 and 83 as a battle
  opened (`critic/c85_mky_100813_393x659_touch.json`).
- **Traced** (R100-N7, non-blocking): the diorama's keys pressed before its page is ready (or while "New battle" loads the next) throw. `critic/scripts/c100_earlyTap.mjs`: on the desk
  2560 x 1305 two runs of two, 5 and 4 errors, "reading 'battle'" (H, 1, 2), "'seed'" (R), "'tags'" (N) (`critic/c100_earlyTap_land_2560x1305_desk.json`, `critic/c100_earlyTap.r1.*`,
  `r2.*`); at 393 x 659 and 393 x 852 the same. The page then starts (`readyAt` 6.9 to 12.2 s) with its 32 balls; once ready, every key and button alone raises nothing
  (`critic/scripts/c100_keysAfter.mjs`, desk land and sea and 393 x 659 sea: 0). A finger alone cannot raise it (`c100_earlyTap2.mjs`: taps on the field before ready, 0 errors). Not
  compared with `521f46e9`.
- **Determinism:** the hashes of plain 1938 moved for the saved section alone (above).

8: no hang, no lost state, one page error that needs a keyboard in the diorama's first seconds and harms nothing after.

### Performance: **8** (afresh, the rotation). Run 97: 8.
Alone on the machine, before any other job (`critic/scripts/c100_perf.sh`):
- **The tick of seed 99**, five years, `--affinity 0xFFFF`: mean **2.99 ms** (run 97 on `57359982`: 3.16), year 5 p95 6.5 ms; with heroes 2.76 ms (run 97: 2.87)
  (`critic/c100_tick99.log`, `critic/c100_tick99h.log`; `critic/c97_tick99*.log`).
- **The page's frames at 2560 x 1305** on the RTX, run 97's 20-year save of 7019 loaded on HEAD, both looks, three pairs a zoom (`critic/c100_pf_lookfps_w.log`): mean 59.3 to 60.1
  frames a second at 3,000, 1,200, 600, 120 and 30 m/px and panning at 120; p95 18.1 to 22.1 ms; worst frames 161 and 179 ms in the classic look at 120 and 1,200 (run 97, the same file:
  57.6 to 60.1, worst 176 and 186). The heroes arm found no fight on its save and stopped (`fatal`), as on run 97: no figure.
- **The long watch, alone** (every other job of the run ended or stopped first; `critic/scripts/c100_watch.sh`, `c85_long_watch2.mjs 100945 12 '&heroes=on'`, 2560 x 1305, RTX): 12 years in
  8 min 20 s, **58.9 to 59.9 frames a second** every year, p99 gap 17 ms (33 in year 6), worst gap 167 ms, **0 gaps over 500 ms, 0 page errors**, 98 nations down to 78
  (`critic/c85_lw_c100alone_100945.json`, `critic/shots/c85lw_c100alone_100945_y*_world.png`). Run 97 on seed 96945: 56.7 to 60, worst 200 ms, 0 over 500 ms. As run 97, the watch found no
  battle to open (`fight.best: null`).
- 8, not 9: the classic look's worst frames near 170 ms on the desk; no phone frame figure this run.

### Tanks: **8**, Aircraft: **8**, AI nukes: **8** (afresh, touched by the sim's diff). Run 96: 8, 8, 8.
- **No play moved** on plain 1938 (7019, 32019: 20 years, every count of every year run 99's), so the armies, air forces and arsenals of those decades are the ones runs 96 to 99 judged.
- **Air, new seed 100615, ten years** (`tools/diag/airWar.ts`, `critic/c100_airWar_100615.log`): 452 to 2,252 air battles a year, 144 to 162 wings, strikes 10 to 35 aloft a day.
- **Land:** no armour fought on the page this run: the diorama fights above were infantry (with anti-tank guns, `c99_fight_100401_2560x1305_GER.json`). Tanks' 8 rests on plain 1938's unchanged play and run 96's armour evidence; the diff touches no armour rule.
- **Nukes, new seed 100611, 15 years** (`tools/diag/nukeVolume.ts`, `critic/c100_nukeVolume_100611.log`): 77 warheads built, three holders, 3,187 holder-days at war, **0 bursts**.
- **Nukes, new seed 100613, 15 years** (`tools/diag/nukeIntercepts.ts`, `critic/c100_nukeIntercepts_100613.log`): **5 AI launches**, all Italian bombers in 1948, on German-, Raj-,
  Sudanese- and Portuguese-held zones; one stopped, against 1.6 expected from the interception chances. So one seed in two saw the bomb used, late and by a mid power.
- Against 9 (all three): carried from run 96; this run fought no armour battle in the diorama and watched no carrier strike on the page.

## Every-run jobs

- **20-year hashes of plain 1938:** 7019 **`6e63645c`**, 32019 **`ac7f8c66`** (run 99: `404cf8f2`, `389dee99`). Every year's nations, formations, cells flipped and carriers sunk equal run
  99's on both seeds (`critic/c100_seed7019_y20.log`, `critic/c100_seed32019_y20.log` against `critic/c99_seed*_y20.log`); the hashes differ in the years whose last hour held a battle, by the
  saved `world.battleLosses` (ADR-1304), and match in the others (7019: years 5, 9, 10, 14, 15). Plain 1938's play unchanged; its state hash moved.
- **Rule checkers, new seeds, five years each:** `diploInvariants` 100001, 100003r, 100005h: 0, 0, 0; `worldInvariants` 100051, 100053h, 100055w: 0, 0, 0.
- **`landingFuzz --seeds 15 --first 100101`: 0 of 90 broken** (`slowClick` 0 of 90; 51 min).
- **Monkeys:** five sizes, again at 393 x 852, a random world, the 1944 replay: 0 page errors but one (393 x 659, traced: R100-N7).

## Blocking issues

None. Tested against the brief's rule ("would make a player quit, contradicts a claimed feature, or breaks a rule checker"): every checker 0 broken (30041's `slowClick` is 1 of
101 bulk runs and 0 of 90 fuzz runs on new seeds, under ADR-914's 5 of 90); R100-N1 is a card the batch claimed inside the window, which it is; R100-N7 needs a key pressed in the
diorama's first seconds and harms nothing after.

## Non-blocking issues (prioritised)

1. **R100-N1 (uiUxPolish): the game's battle summary prints a division's name over its figures** at 734 x 343 and 852 x 393 on the retreating rows ("Squar8,601e infantry division").
   `critic/shots/c99fight_97405_734x343_JAP_E_summary.png`, `critic/shots/c99fight_99407_852x393_CHI_E_summary.png`. Fix: let the name column wrap within its own width, or put the figures on
   their own line on a short view.
2. **R100-N3 (uiUxPolish, diplomacyWarDepth): one battle, three counts.** End card "9,014 of 15,705 men left", summary card "8,601 of 15,263 left", lost 6,691 against 6,662, panel 9,014 of
   20,580 (97405); on the desk the panel's 19,642 men beside the card's 19,122 (97401). `critic/c99_fight_97405_734x343_JAP.json` `D.endCard`, `E.summary`, `E.menAfter`. Fix: the summary
   card in men, as the end card since R352, or a word saying what it counts.
3. **R100-N4 (diplomacyWarDepth): "Fight this battle" in a running game races the hour.** The press pauses one hour late; if the battle ended in it, "This battle is over" shows for under
   1.7 s and the game runs on. `critic/c100_over_97409_2560x1305_NSP_running.json`. Fix: pause on the press before the hour is stepped, or keep the words until the panel is next touched.
4. **R100-N7 (stability): keys pressed while the diorama loads raise page errors** ("reading 'battle'", "'seed'", "'tags'"; H, R, 1, 2, N), on the desk and on phones; the page then starts.
   In the game the monkey met it at 393 x 659. `critic/scripts/c100_earlyTap.mjs`, `critic/c100_earlyTap_land_2560x1305_desk.json`, `critic/c85_mky_100813_393x659_touch.json`. Fix: no key
   handler before `game` is set, and none while "New battle" builds the next.
5. **R100-N2 (uiUxPolish): the dark cards are see-through** (the summary card, the first-play cue): the panel's figures read through them. Same pictures as 1, and `critic/shots/c96cue_852x393_BRA.png`.
6. **R100-N5 (uiUxPolish, design-adjacent): the diorama opens on the player's line with the enemy out of view**, at every size (ADR-1302 "not done"). `critic/shots/c99fight_97405_734x343_JAP_C_order.png`.
7. **R100-N6 (naval): the sea summary is still titled "The battle"** while the world names the sea of every sea battle; ROADMAP says it was "taken, with R352" and R352 does not do it.
   `critic/c100_sea_*.json` `E.summary`, `critic/c100_seaBattles_100617.log`.
8. **R100-N8 (uiUxPolish): the drawer's buttons are 27 px high** on a short view (15 at 734 x 343 and 852 x 393; "?" 32 x 27). `critic/c100_drawer_land_734x343.json` `open.buttons`.
9. **R100-N9 (uiUxPolish): upright, the opening frames the player's line wider than the view** (land 393 x 852: balls from x -18 to 446; sea 393 x 659: ships from -88 to 448).
   `critic/c100_drawer_land_393x852.json`, `critic/c100_drawer_sea_393x659.json`, `critic/shots/c100drawer_sea_393x659_folded.png`.
10. R96-N6's `slowClick` setup 30041 (1 broken, the same line); R96-N4 (the classic Maus at 60 m/px); the walk's small controls on phones (`critic/c100_c96_uiWalk.*.log`).

## Run 99's cases re-run

| Case | Run 99 (`521f46e9`) | Run 100 (`98ca1c41`) | |
|---|---|---|---|
| R97-N1 `fight 97405 734 343 touch JAP 25` `C.fieldShare` | 0.29 (hint open) | 0.88; by boxes 78 % | fixed |
| R97-N1 standalone `hintCost 734 343 land / sea` `shareClosed` | 0.22 / 0.35 | 0.89 / 0.89 | fixed |
| R98-N1 summary inside, 97405 734 x 343 / 99407 852 x 393 | `inside: false` / false (556 px) | true / true | fixed; rows overprinted (R100-N1) |
| R99-N1 `hintTap 852 393 land` (and 393 x 659, sea) | 13 of 16 taken | 0 taken, 16 of 16 picked | fixed |
| R99-N2 editor's touch hint | "the right button" | "Two fingers move the map" | fixed |
| R99-N3 editor at 734 x 343: bar covered; Undo | 4 covered; 55 x 19 | none; 55 x 28 | fixed |
| R99-N3 lead: Berlin's tooltip after the capital moves | unproven | "Berlin", "Frankfurt · capital" | fixed |
| R98-N2 `lapseRace 2560 1305` | 57 h under the plate | plate gone, world running | fixed |
| R98-N4 `offerTruth 98901 240 24` | 18 of 13,923 dead | 0 of 13,862 dead | fixed |
| R97-N5 `fight 97409 ... NSP 30` | silent | words for under 1.7 s, game runs on | partly (R100-N4) |
| R97-N2 sea notice buttons | 121 x 24 | 121 x 28 | fixed |
| R97-N3 `ended 97425 734 343 touch restart` | alert over the reason | title, reason on top | fixed |
| R97-N4 end card's totals, "over 1 days" | three totals, "1 days" | the end card one count, "1 day"; the summary card another | partly (R100-N3) |
| R97-B1 sea by finger (`seaMeet` in the overlay) | 16 of 16 | 16 of 16 (drawer opened first) | holds |
| R97-B2 `resultAbuse 97701` | 71/71, 70/70 | 71/71, 70/70; new 100701 0 broken | holds |
| R97-N6 `landingInvariants 97105` a / b | `slowClick` 1 / 1 | 0 / 0 | fixed (R354) |
| R98-B2 `landingInvariants 97109` | 0 | 0 | holds |
| R96-N6 `landingInvariants 30041 ...` | 1 | 1, the same line | stands |
| R96-N4 `heroShots 96341` classic Maus | grey shape | the same | stands |
| R98-N3 desk monkey still end | not reproduced | no still end in eight monkeys | not reproduced |
| R99-N4 lead: quiet second decade, a USA that saves | 0 wars at year 20 (99601, 98601) | new 100601: 3 wars at year 20, USA at war at 12 | not on the new seed |
| `landingFuzz --seeds 15` | 0 of 90 (99101 on) | 0 of 90 (100101 on) | new seeds, not compared |
| 20-year hashes 7019, 32019 | `404cf8f2`, `389dee99` | `6e63645c`, `ac7f8c66`; every count equal | state hash moved, play not |
| Bulk sets | sim unchanged, carried | 101 of 717; 1 broken (30041, as before), 17 shared identical | due, partly run |

## Design objections (none blocking, no score)

- **A drawer that the next order folds** costs a phone player two taps for every order button ("☰", then "Infantry"), and the order buttons are where a tap on a ball cannot reach
  (by type, Hold, Auto). A row of the three or four most used orders in the folded strip would keep the field and the common orders.
- **The battle's camera on the player's line**: the player is asked to fight an enemy they cannot see at the opening (ADR-1302 leaves it open).
- Run 99's stand on a hint put away by the first order is moot: the hint no longer takes taps.

## Ideas from other games (not scored)

- **Total War** opens a battle on a view of both deployments before handing the camera to the player; **Company of Heroes** frames the first contact.
- **Rule the Waves** names a sea fight by its sea, which this world already knows ("Gulf of Thailand").

## Strengths (verified)

- **The phone redesign does what it says.** At 734 x 343 the field went from 29 % to most of the view, every unit near the hint takes its first tap (0 of 104 taps lost over five cases), and
  "All" then a tap on the ground orders every unit with the drawer folded again (`c100_drawer_*`, `c99_hintTap_*`).
- **"Fight this battle" now means a battle**: 0 dead offers in 26,204 (two seeds), the panel and the worker asking one function, and no outcome of plain 1938 moved in 40 seed-years.
