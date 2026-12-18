# Critic report, run 101 (focused): the battle's handover, its clouds and a finger's diorama, on `13ca12af`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `13ca12af539892e2a4b7655b18b5d262a4529442` (`critic/c101_commit.txt`), HEAD at the start (05:27, 18 December 2026). `critic/c101_dist` is its build, served on 5299 by
  `critic/scripts/c101_perf.sh`; every page probe forced onto the RTX (`critic/scripts/c97_gpu.mjs`), as runs 97 to 100.
- **Last report:** run 100, focused, on `98ca1c41`. No blocking issue; every score at its bar (`uiUxPolish` 7).
- **What changed since run 100:** 18 commits (R381 to R404; ADR-1310 to ADR-1327). Run 100's non-blocking issues taken before the release tag (one count of a battle on the summary card,
  opaque cards, a press that stays paused, keys before the battle, the drawer's buttons, the player's line whole at the opening, sea battles named). Then Batch 77: a phone's panel folded
  to its name at the map's tap (R393), the dive onto the formation (R394), the map handing over where a ball is as wide in both views (R395), clouds over the loading (R396, R397), the
  diorama by a finger (Select, Line, two-finger turning: R398), the strip's quick orders (R399), a result back to the man (R400), a takeover above both armies (R404), and gate work
  (R391, R401 to R403). **The sim did not change** (`git diff --stat 98ca1c41 HEAD -- src/sim data public/data` is empty); `src/worker/server.ts` (the sea battle's name) and
  `src/shared/gameBattle.ts` did.
- **Scored afresh, and why:** every dimension. `diplomacyWarDepth`, `emergentDynamics`, `stability`, `naval`, `tanks`, `aircraft`, `aiNukes` (touched: `src/worker/server.ts`);
  `mapVisuals`, `semanticZoom` (`src/app/MapView.ts`); `uiUxPolish`, `statsHistory`, `godMode`, `editorScenarios` (`style.css`, `App.tsx`, `hud.ts`, `game.tsx`, `src/ui/i18n`); and the
  rotation: every `fresh` was run 100's, so "besides those above" left `performance` alone.
- **Bulk sets: sim unchanged, carried** (ADR-917): the diff under `src/sim`, `data`, `public/data` is empty, and the 20-year hashes of plain 1938 end at run 100's (below). Carried with
  run 100's own gap: it ran 101 of the 717 (0 newly broken); the other 616 have still not been run on this sim.
- **The replay's yearly starts** are run 100's (`critic/c100_starts`, built on this sim; the build's own copy is byte-equal for 1944 and 1991).
- **Left out for time:** R357 (a sea diorama whose carriers lose no aircraft) and R380 (a click on a hero's drawn vehicle), as in run 100; the handover's ball widths (R395) were not measured
  by me, only its camera (never farther off after the takeover, 6 of 6); a nation's folded panel (R393) was not tapped, only a formation's; `KIND=armour` in my probe also matched
  `anti_tank`, so one armour battle was fought in the diorama (the desk), not two; the page probes ran beside the long jobs, so their seconds are a loaded machine's, but for the performance chain, the long watch and `c101_quiet.sh`'s cases (alone).

## Verdict

**No blocking issue. Every score at its bar: by CRITIC_PROMPT's rule this run is releasable** (non-blocking issues do not hold a release, ADR-1138).

All nine of run 100's numbered issues are fixed or decided (R100-N5 by ADR-1310 and R404), and the batch's claims hold where they were made. What the batch left is small and on a
phone with a real battle: the opening that keeps the player's whole line in view stands so far off with 28 to 36 balls a side that a ball is 9 CSS px wide, at 393 x 659 the enemy's line
then lies under the title and side cards (9 of 36 where a player can see them), and in fog both are specks. And "the map is where it was" breaks when "Fight this battle" is pressed
again while the map is still rising.

**A correction made inside this run:** my first fights read a tap aimed at ball 0 as picking its neighbour (3 of 3 big phone battles). That was the probe: the battle was running and
the camera still coming down. Paused, with the camera standing and the machine quiet, taps pick the ball aimed at in 69 of 72 (below). No finding stands on the first reading.

| Dimension | Run 100 | Run 101 | |
|---|---|---|---|
| mapVisuals | 8 | 8 | afresh (touched) |
| diplomacyWarDepth | 8 | 8 | afresh (touched); checkers 0; one count of a battle |
| emergentDynamics | 8 | 8 | afresh (touched); plain 1938 identical to the hash |
| godMode | 8 | 8 | afresh (touched) |
| editorScenarios | 8 | 8 | afresh (touched) |
| statsHistory | 8 | 8 | afresh (touched) |
| uiUxPolish | 7 | 7 | afresh (touched); six issues fixed, the phone's big battles new |
| performance | 8 | 8 | afresh (the rotation) |
| stability | 8 | 8 | afresh (touched); 0 page errors in seven monkeys |
| semanticZoom | 8 | 8 | afresh (touched) |
| naval | 8 | 8 | afresh (touched); fuzz 0 of 90 |
| tanks | 8 | 8 | afresh (touched); an armoured division fought by hand |
| aircraft | 8 | 8 | afresh (touched) |
| aiNukes | 8 | 8 | afresh (touched) |

No score moved, so no case was built on `98ca1c41` beside HEAD (ADR-917); run 100's side of each pair below is the figure its report printed, or its files kept in `critic/c100_keep/`
(85 JSON, 262 pictures, copied before any probe ran).

## Scores

### UI/UX and polish: **7** (afresh). Run 100: 7. Bar 7.

**Run 100's "what 8 needs", case by case** (`critic/scripts/c101_fight.mjs`: run 99's probe with the panel tapped on the map, the clouds' timeline, the opening's frames, the card's
overlaps and background; `critic/c101_fight_*.json`, read by `critic/scripts/c101_show.py`):
- **No name over a figure (R100-N1): met.** `E.card.overlaps` is empty in all six fights (97405 at 734 x 343, 99407 at 852 x 393, 101403 at 393 x 659, 101405 at 393 x 852, 97401 and
  101401 at 2560 x 1305); the figures stand under the name, at the right (`critic/shots/c101fight_97405_734x343_JAP_E_summary.png`; run 100: "Squar8,601e infantry division").
- **The cards opaque (R100-N2): met.** The summary card's background is `rgb(16, 20, 26)`, opacity 1, in all six; the first cue hides the panel under it
  (`critic/shots/c96cue_852x393_BRA.png`).
- **One count (R100-N3): met, to the man.** 97405: end card "Japan: 8,988 of 15,912 men left", summary card "8,988 of 15,912 left" and "lost 6,924 of 15,912 men", the panel after 8,988,
  the panel before 15,912 (run 100: 9,014 of 15,705, 8,601 of 15,263, 9,014 of 20,580). The other five the same: 4,472, 7,385, 12,434, 19,684 and 5,120 men on the card and in the
  panel; each side's "lost" on the summary is the end card's "of N" less its "left" (99407: 67,878 less 64,609 is 3,269). R400's one man off: 0 of 6.
- **`C_order` with both lines in view: not met as asked, and decided** (ADR-1310: not taken; R404: the takeover shows both). What R404 claims, measured each frame from the takeover
  (`opening` of `c101_fight`; alone on a quiet machine `critic/scripts/c101_open.mjs`, `critic/c101_open_*.json`, which counts a ball in view two ways: in the builder's spec's band,
  y from 60 to the height less 100, and with the canvas on top at its point): at the desk the enemy whole at the first frame, 7 of 7 (97401) and 8 of 8 (101401), and for the first
  second; at 852 x 393 (99407; the claim is "over six in ten of each") 21 of 24 of the enemy and 33 of 36 of the player's with the canvas on top, and by the spec's band 20 of 24 of
  the enemy but **14 of 36** of the player's (the band cuts the lower 100 px of a 366-px frame, where the player's line stands in plain sight: the player sees it, the spec's own
  measure would not pass my battle); never farther off after the takeover
  (`fartherBy` 0 in 6 of 6); the player's line whole once the camera stands (36 of 36, 33 of 33, 28 of 28 on the phones, 22 of 22 and 22 of 22 two seconds in on the desk). Upright,
  where ROADMAP says "the home view there has both": at 393 x 852 3 of 3 of the enemy in the band and 2 of 3 with the canvas on top when the camera stands (101405): it holds. At
  393 x 659 35 of 36 in the band and **9 of 36** where a player can see them, 4 of 36 two seconds on (101403): the rest are under the title and the side cards, which are opaque (looked at:
  `critic/shots/c101open_101403_393x659_stands.png` shows the player's two rows and no enemy ball) (R101-N1). At 734 x 343,
  a size the claim does not name, the takeover has 7 of 30 of the enemy (97405).
- **No drawer button under 28 px (R100-N8): met** (`critic/c100_drawer_land_{734x343,852x393,393x852}.json`, `..._sea_{852x393,393x659}.json`: `open` none under 28; run 100: 15 at 27).
  **The line inside the view upright (R100-N9): met** (balls from x 64 to 349 of 393 on land, ships from 35 to 339; run 100: -18 to 446, -88 to 448).

**The batch, by a finger** (`critic/scripts/c101_strip.mjs`, new: touch, a pixel ratio of 3, CDP touches; `critic/c101_strip_{land,sea}_*.json`, eight cases, 0 page errors):
- **The strip (R399)** at 734 x 343, 852 x 393, 393 x 659 and 393 x 852, land and sea: All and Hold (Stop at sea) in the folded strip, every button whole, apart, on top and 28 px high
  or more (35 x 28 the smallest), the hint 361 to 615 px wide and not clipped; one tap on All picks 16 of 16 balls and 34 of 34 ships, one on Hold or Stop changes every one, the drawer
  shut before and after; the field 0.72 to 0.88 of the view (`critic/shots/c101strip_land_734x343_S.png`). 734 x 343 and 393 x 659 are not in the builder's spec; they hold.
- **Select, Line, turning (R398):** on land, Select on and the pick emptied, three taps on the player's balls pick three (393 x 659; at the other sizes, begun from All's 16, they changed the pick) and give no order (0 goals moved); a box drawn by a finger
  picks every ball in view (16 of 16; 15 of 15 at 393 x 659) and gives no order; Line sends 16 of 16 to a line drawn across open ground
  (`critic/shots/c101strip_land_734x343_L.png`); two fingers turned by 60 degrees turn the view by 46 to 48 (bearing -1.571 to between -0.756 and -0.726 rad) at all eight. At sea, the
  pick emptied first (my first sea runs still had All's 34 picked and showed nothing; run again): the box picks 34 of 34 and orders nothing (734 x 343, 393 x 659), and a tap at a
  ship's own point picks that ship in 12 of 12 with Select on and 12 of 12 with it off, at 393 x 852 and 734 x 343 (`critic/scripts/c101_seaTap.mjs`, `critic/c101_seaTap_*.json`).
- **The folded panel (R393):** at 734 x 343 a tap on formation 377's block opens a row 462 x 50 with its name, a sword 36 x 32 and a close 32 x 32, the map in view; at 393 x 852 379 x 50
  (`critic/shots/c101fight_97405_734x343_JAP_A2_tapped.png`; `A2` of 97405 and 101405). In two other phone cases my scan found no point where the map picks the formation (a stack), so
  the panel was opened from the page: 2 tapped of 4.
- **The clouds (R396, R397)** (`critic/scripts/c101_clouds.mjs`, new): in a paused game the button reads "Preparing the battle…" within 150 ms of the press (4 of 4), the clouds close in
  2.4 to 2.7 s with the note and "Leave the battle" inside the window (`critic/shots/c101fight_97401_2560x1305_JAP_B_clouds.png`); left under them the map is back at its camera to the
  digit, paused, the hash held (393 x 852 `c101_clouds_leave_101501`, desk `..._leave_settled_101503`). The phone turned under the clouds (393 x 852 to 852 x 393) and back: the
  diorama's controls all inside its window each way, the field 0.87 and 0.77 (`c101_clouds_rotate_101509_393x852.json`).

**New, non-blocking (each at a supported size):**
- **R101-N1: a big battle from the game opens small on a phone, and at 393 x 659 with the enemy under the cards.** The opening stands back until the player's whole line is in view
  (R389). With the page's own 16 balls that is 22 to 36 units off. From the game: 99407 (852 x 393, 36 balls of the player's) 30.6 off; 101403 (393 x 659, 33 balls) 60.4; 101405
  (393 x 852, 28 balls) 76.5, where ADR-1310 itself refused 73 to 104 as "too small to tap on a phone". Measured on the page of its own with the camera set to those distances
  (`critic/scripts/c101_ballPx.mjs`, `critic/c101_ballPx_*.json`): a ball is 9.0 CSS px wide at 76.5 off at 393 x 852 (18.6 at the page's own 36.4), 8.9 at 59.9 off at 393 x 659 (18.0 at
  its own 28.9), 10.1 at 30.7 off at 852 x 393 (13.8 at 22). (`critic/shots/c101fight_101405_393x852_GER_C_order.png`: the army a clump in the top third, two thirds of the view empty
  wood.) At 393 x 659 the title and the two side cards take the top 205 px of a 632-px frame, and the enemy's line stands under them: 9 of 36 with the canvas on top when the camera
  stands; in fog both armies are pale specks (`critic/shots/c101fight_101403_393x659_JAP_C_open.png`, `critic/shots/c101open_101403_393x659_stands.png`).
  **The taps themselves hold:** paused, the camera standing, every ball of the player's in view tapped at its own point: 24 of 24 picked at 393 x 852, 22 of 24 at 393 x 659, 23 of 24 at
  852 x 393 (`T` of `critic/c101_open_*.json`); the three misses are balls drawn within 5 px of another, whose neighbour was picked.
- **R101-N2: pressed again while the map rises, the map is not where it was.** `c101_clouds.mjs ... again` (pressed, left under the clouds, pressed 300 ms later, left; then 15 s): at
  852 x 393 the camera ends at 1762.88, 382.56, scale 6.27 where it was at 1801.56, 384.97, scale 11.12; on the desk at 1811.34, scale 25.59, from 1819.02, scale 33.40; standing still
  there (the same at 8 and 15 s; `critic/c101_clouds_again_101511_852x393.json`, `..._101513_2560x1305.json`). `MapView.dive` takes "before" from a camera still in flight. R395's
  "left, the map is where it was" holds for one press (above).
- **R101-N3: in a running game the button's words come a third of a second after the press.** `critic/scripts/c101_runPress.mjs` (new), alone on a quiet machine, six presses each:
  the game pauses 5 to 16 ms after the press and the button first reads "Preparing the battle…" after 36 to 401 ms on the desk (101537; four of six at 353 to 401) and 48 to 375 ms at
  393 x 852 (101535; five of six at 328 to 375); from a paused game under 150 ms. R396 says "at once". With twelve sims and four browsers running beside it the same wait was 214 to
  1,347 ms over 12 presses (101531, 101533). All 24 presses opened their battle. Small.
- **R101-N4: keys reach the map under the clouds.** Escape under the closed clouds closes the formation's panel behind them and leaves the battle coming (`c101_clouds_escape_101505`,
  `..._101507`: `afterEscape.panel` null, `diorama` true); Space does not resume the game.
- Carried: the walk's small controls on phones (`critic/c101_c96_uiWalk.*.log` `small`, as run 100's line for line at the start: the war row's sides 16 px, the panels' × 22 x 22);
  "god-tools not closed by its own button" in one step of each walk, as before.

7, not 8: run 100's four asks are met or decided, and the finger's diorama works. What holds it: at 393 x 659 a big battle's enemy is under the cards and its balls 9 px wide
(R101-N1), the map left elsewhere by a second press (R101-N2), and the game's own bars on a phone, unchanged for five runs (the panels' × 22 x 22, the war row 16 px high).

**What 8 needs:** `c101_open.mjs 101403 393 659 touch JAP 20`: `O.stands.enemy` with most of the enemy's balls having the canvas on top (9 of 36 now), or the cards folded while the
field is fought; `c101_clouds.mjs 101511 852 393 touch JAP 20 again` and `101513 2560 1305 desk JAP 20 again`: `sameCam: true`; `c96_uiWalk.mjs 734 343 touch a` and `393 659 touch a`:
no close button under 28 px in `small`.

### Diplomacy, war, alliances, puppets, revolts: **8** (afresh). Run 100: 8. Bar 7.
- **The rule checkers on new seeds, five years each:** `diploInvariants` 101001 (1938), 101003 (random), 101005 (1938, heroes): **0, 0, 0**; `worldInvariants` 101051, 101053 (heroes),
  101055 (random world): **0, 0, 0** (`critic/c101_diploinv_*.log`, `critic/c101_wi_*.log`).
- **Run 100's "8, not 9" answered:** the three counts are one (above); the press that raced the hour now stays paused with its words: `c100_overPress.mjs 97409 2560 1305 desk NSP 30`:
  paused at 33 ms, "This battle is over" from 2.07 s and still there at the end of the probe (`critic/c100_over_97409_2560x1305_NSP_running.json`; run 100: gone by 1.68 s, the game
  running on); my own case 101521 the same words, still up 15 s on (`critic/c101_clouds_running_s1_101521_2560x1305.json`).
- **Offers are true:** `tools/diag/offerTruth.ts 101901 240 24` (new seed): 15,853 fights shown, 15,779 offered and **all 15,779 open**; 7 with no battle and 67 the hour took no men in
  are not offered (`critic/c101_offerTruth_101901.log`). The sim is run 100's, so 98901 and 100901 were not run again.
- **Results cannot be abused:** `critic/scripts/c98_resultAbuse.ts 101701 730 7 4` (new seed): 0 rules broken; a second result refused or `noBattle` each time (wipe the foe 74 of 74,
  wipe one's own 73 of 73, half of both 74 of 74, both retreat 70 of 70, org to zero 73 of 73; `critic/c101_abuse_101701.log`).
- **A press in a running game opens its battle: 24 of 24** (`critic/c101_runPress_*.json`, four seeds, desk and 393 x 852); left, the hash held in every
  fight's second press (`F.hashHeldOnLeave` 5 of 5) and after a save and load no battle of the fought hour is offered again (`H.offered` empty, 6 of 6).

8, not 9: nothing new in the diplomacy itself this batch; the handover's silent third of a second (R101-N3).

### Naval: **8** (afresh). Run 100: 8. Bar 8.
- **`landingFuzz --seeds 15 --first 101101`: 0 of 90 broken** (`slowClick` 0 of 90; 48 min; `critic/c101_landingFuzz.log`). New seeds, not compared.
- **30041** (`landingInvariants 30041 3517 120 30041 30,90 1`): **1 broken**, `slowClick`, "t729's click of 366 not ashore after 13.0 days, its best way 5.9": run 100's line to the
  word (`critic/c101_li/named_30041_3517_g1_od-.log`); the sim is the same. Non-blocking (ADR-914).
- **R100-N6 fixed:** the sea fight is "Battle off Mito, North Pacific Ocean" on the diorama's title and on the game's summary card at four sizes (`critic/c100_sea_97413_393x852.json`,
  `..._97417_734x343.json`, `..._101415_852x393.json`, `critic/c99_sea_97411_2560x1305.json`: `C.state.title`, `E.summary.text`; run 100: "The battle").
- **The sea by a finger:** in the game's overlay a tap on an enemy sets 16 of 16 ships at it at 393 x 852, 734 x 343, 852 x 393 and on the desk (`D.aimedAtIt`); the end card and the
  summary inside the window, their counts one (101415: "Japan lost 5 of 16 ships" and "lost 5 of 16 ... 11 of 16 left"). The strip at sea: All 34 of 34, Stop, Select's box 34 of 34 from an empty pick,
  a tap on a ship 24 of 24 (`critic/c101_strip_sea_*.json`, `critic/c101_seaTap_*.json`).
- **The world's sea war, new seed 101617, six years:** 57 sea battles, 106 sinkings out of battle from carriers' wings, each battle named by its sea (`critic/c101_seaBattles_101617.log`).

8, not 9: 30041's known line; no new sea rule to judge.

### Tanks: **8** (afresh). Run 100: 8. Bar 8.
- **An armoured division fought by hand** (run 100 fought none): `KIND=armour c101_fight.mjs 101401 2560 1305 desk GER 40`: Germany's Armoured division 40 (light and medium tanks,
  motorised infantry, heavy artillery) with six fighter groups against a Swiss mountain division at Vaduz, in snow. 22 balls against 8, "Light tanks" among the order buttons
  (`critic/shots/c101fight_101401_2560x1305_GER_C_order.png`); a right-click order taken (`own: true`, its march set); the end card "Germany: 5,120 of 5,434 men left", the summary
  "5,120 of 5,434 left", the panel 5,120; "Left to the game: Germany would lose 141 of 5,434, Switzerland 2,119 of 7,331".
- Plain 1938's play is run 100's to the hash (below), so the armies of those decades are the ones judged before.
- Against 9: by hand the mountain division was destroyed to the last of 7,331 men in 1 min 53 s where the game would take 2,119 in a day; one fight, on the desk only.

### Aircraft: **8** (afresh). Run 100: 8. Bar 8.
- **Air, new seed 101615, ten years** (`tools/diag/airWar.ts`, `critic/c101_airWar_101615.log`): 776 to 1,484 air battles a year in years 6 to 10, 135 to 148 wings, 18 to 44 aloft a
  day, strikes 10 to 27 a day.
- In the diorama: 101401's six fighter groups are on the end card by wing ("Fighter group: 0 of 30 aircraft lost", six lines); 99407 announced "Japan: air strike" across the field.
- 106 ships sunk out of battle by carriers' wings in six years of 101617.
- Against 9: no carrier strike watched on the page; R357 not probed.

### AI nukes: **8** (afresh). Run 100: 8. Bar 8.
- **New seed 101611, 15 years** (`tools/diag/nukeVolume.ts`, `critic/c101_nukeVolume_101611.log`): 76 warheads built, 5,324 holder-days at war, 10 uses decided, **6 bursts** (none
  by year 5, 1 by year 10, 6 by year 15), none on a target with ten times the civilians (`civOver10x` 0), no answer in kind (`backs` 0). Run 100's seed had 0 bursts of 77 built.
- **New seed 101613, 15 years** (`tools/diag/nukeIntercepts.ts`, `critic/c101_nukeIntercepts_101613.log`): **2 AI launches**, both British bombers on German-held zone 64 in 1948 (air
  superiority 0.85 and 0.28), both burst, against 0.70 stopped expected from the interception chances.
- So the bomb fell on both new seeds, after the fifth year, by a power at war.
- Against 9: counted headless, as since run 96: no AI launch watched on the page this run.

### Map visuals: **8** (afresh). Run 100: 8. Semantic zoom: **8** (afresh). Run 100: 8.
- `c96_zoomTiers` on new seeds 101301 (2560 x 1305), 101303 (393 x 852), 101305 (734 x 343, 120 days): 0 page errors, both looks at every tier from 14,000 to 10 m/px
  (`critic/shots/c96zt_101301_2560x1305_*`). At 1,200 m/px the front in north China reads at a glance: the lit border, the occupied land hatched, counters with their strengths, the
  arrows (`c96zt_101301_2560x1305_balls_1200.png`); at 120 m/px classic a hundred divisions' labels crowd between Taiyuan and Xiangtai and can still each be read
  (`c96zt_101301_2560x1305_classic_120.png`).
- **The dive (R394, R395):** the map comes down onto the pressed formation and stops at a scale of 256 (phones) to 656 (desk), the diorama takes over under closed clouds, and in 6 of 6
  fights its camera is at no frame farther off than at the takeover (`opening.fartherBy` 0). The ball widths of the two views were not measured by me.
- R96-N4 stands: the classic Maus at 60 m/px is a 20-px grey shape under its label (`critic/shots/c96hero_96341_2560x1305_classic_templateheromaus_0060.png`). R380 not probed.

8, not 9: the crowding at 120 m/px and the Maus, as before.

### Emergent dynamics: **8** (afresh). Run 100: 8.
- **Plain 1938 is run 100's to the hash** (7019, 32019: below), so its decades are the ones run 96 to 100 watched.
- **New seed 101601** (`npm run diag -- --seed 101601 --at 5,12,20,25`, `critic/c101_diag_101601.log`): six wars at year 5 (Japan and China 1,825 days in, Finland's five
  against the Soviet Union's two, France against the Netherlands, Peru against Ecuador), Germany down to 102k km² by year 5 and at war with the Soviet Union again at year 12; four wars at
  year 12; the United States with Canada its puppet and 452k gold at year 12, in no war. By year 20 one war (Iraq's three against Greece's four), France at 17.2M km² with Germany and Poland its puppets,
  the Soviet Union a puppet of China; two Balkan wars at year 25; the United States at 719k and 863k gold, in no war at any of the four dates.
- 8, not 9: run 99's lead shows again on this seed: a quiet third decade (1 and 2 small wars at years 20 and 25) and a United States that takes Canada and Mexico as puppets and
  then only saves.

### God Mode: **8** (afresh). Run 100: 8.
- `c95_godToggle 393 659 touch`: every tool 28 px high and hit (`critic/c101_c95_godToggle.393_659_touch.log`, `critic/shots/c95gt_393x659.png`). `c96_setDown` 101331 (desk, ENG GER
  SWE) and 101333 (393 x 852, JAP CHI USA), `c96_feat` 101301 and 101303, `c96_touchMenu` 101351: 0 errors each.
- Against it, as run 100: "god-tools not closed by its own button" in one step of each of the four walks.

### Editor and scenarios: **8** (afresh). Run 100: 8.
- `c99_editor` on new seeds at 2560 x 1305 (101901), 393 x 852 (101903), 734 x 343 (101905): 0 page errors; at 734 x 343 one tap paints and Undo takes it back (`undoAfterTap` 1,
  `undoAfterUndo` 0), the bar's buttons on top of their own boxes. `c99_editorPan 393 852 101911`: the hint "Tap or drag one finger on the map to paint. Two fingers move the map."
- 8, not 9: as run 100 (the panel's share of a phone).

### Statistics and history: **8** (afresh). Run 100: 8.
- `c94_statsPhone 734 343` on the 1944 replay: the ranking, then the charts; 0 errors (`critic/shots/c94sp_734x343_chart_casualties.png`). `c94_chartOver` at 734 x 343 and 393 x 852:
  the chart covered 0 %, its close not under anything (`critic/c101_c94_chartOver.*.log`; on the desk the probe again returned `null`: not judged). `c95_godPanel 734 343` on the
  replay: the nation panel scrolls to its God tab (content 1,647 px in 172).
- The replay monkey, 1944, desk, 200 s: 0 page errors, the tick from 52,776 to 53,719 (`critic/c101_c95_monkeyUrl.101821_200_2560_1305.log`). **Its end stood still** (R98-N3's
  symptom): resumed, at speed 2 with "Pause" on the bar, at 20 m/px, the tick moved 0 in 5 s and 55 frames were drawn (11 a second; the sample before it was paused)
  (`critic/c101_mky_101821_first.json`, `critic/shots/c101mky_101821_first_end.png`); twelve sims and six other browsers were running. The same monkey again, alone: the tick from
  52,823 to 55,261, 60 ticks and 301 frames in the last 5 s, 0 page errors (`critic/c101_mky_101821_again.log`). Not reproduced alone; kept on the list (R101-N5).
- `c99_lapseRace 2560 1305`: after the press the plate is gone and the world runs (103 hours on); `plain` 0 hours moved.

### Stability: **8** (afresh). Run 100: 8.
- **Monkeys, every run** (`critic/scripts/c85_monkey.mjs`, heroes on): desk 101803 (240 s), 393 x 852 101811, 734 x 343 101817, 393 x 659 101813, 852 x 393 101815 (200 s each, 180 at
  734 x 343), a random world 101825 (852 x 393), the 1944 replay 101821: **0 page errors in all seven**, none hung, none gone; the replay's stood still at its end on the loaded machine and ran when run again alone (R101-N5, under statistics) (`critic/c101_c85_monkey.*.log`,
  `critic/c101_c95_monkeyUrl.*.log`). Run 100: one error at 393 x 659.
- **R100-N7 fixed:** `c100_earlyTap.mjs 2560 1305 desk land`: 84 acts before and after the page is ready (6.3 s), **0 errors** (`critic/c100_earlyTap_land_2560x1305_desk.json`; run
  100: 5 and 4).
- Every new probe of this run (six fights, eight strips, eleven cloud cases, 24 running presses, three openings): 0 page errors; one console error on the desk, "The AudioContext encountered an
  error from the audio device", in a case that opened and left a battle six times (`critic/c101_clouds_twice_101513_2560x1305.json`).
- **Determinism:** the 20-year hashes are run 100's (below).

8: no page error, no lost state, no hang that came again; one still end under load (R101-N5) keeps it from 9.

### Performance: **8** (afresh, the rotation). Run 100: 8.
Alone on the machine, before any other job (`critic/scripts/c101_perf.sh`):
- **The tick of seed 99**, five years, `--affinity 0xFFFF`: mean **3.06 ms** (run 100: 2.99), year 5 p95 6.6 ms, final hash `824a2886` as run 100's; with heroes 2.88 ms (run 100:
  2.76), hash `20ce6ca5` as run 100's (`critic/c101_tick99.log`, `critic/c101_tick99h.log`). The same sim: 2 to 4 % is the machine.
- **The page's frames at 2560 x 1305** on the RTX, run 97's 20-year save of 7019 loaded on HEAD, both looks, three pairs a zoom (`critic/c101_pf_lookfps_w.log`): mean 58.3 to 60.1
  frames a second at 3,000, 1,200, 600, 120 and 30 m/px and panning at 120; p95 18.1 to 24.7 ms; worst frames 175 and 198 ms in the classic look at 1,200 and 120 (run 100: 59.3 to
  60.1, worst 179 and 161). The heroes arm found no fight on its save and stopped (`fatal`), as on runs 97 and 100.
- **The long watch, alone:** every other job of the run ended first (`critic/scripts/c101_watch.sh`, `c85_long_watch2.mjs 101945 12 '&heroes=on'`, 2560 x 1305, RTX): 12 years in
  9 min 25 s, **59.1 to 60.0 frames a second** every year, p99 gap 17 ms (33 in year 8), worst gap 183 ms, **0 gaps over 500 ms, 0 page errors**, 99 nations down to 74
  (`critic/c85_lw_c101alone_101945.json`, `critic/shots/c85lw_c101alone_101945_y*_world.png`). Run 100 on seed 100945: 58.9 to 59.9, worst 167 ms, 0 over 500 ms.
- **The diorama alone** (new this run, `critic/scripts/c101_open.mjs`, after every other job): a battle from the game at 393 x 852 with 31 balls 59.6 frames a second, worst frame 33 ms
  (101405); at 393 x 659 with 69 balls in fog 56.8, worst 67 ms (101403).
- 8, not 9: the classic look's worst frames near 200 ms on the desk; no frame figure of the map on a phone.

## Every-run jobs

- **20-year hashes of plain 1938:** 7019 **`6e63645c`**, 32019 **`ac7f8c66`**: run 100's, and every year's hash, nations, formations and cells flipped of both runs equal run 100's
  (`critic/c101_seed7019_y20.log`, `critic/c101_seed32019_y20.log` against `critic/c100_seed*_y20.log`). Plain 1938 unchanged.
- **Rule checkers, new seeds, five years each:** `diploInvariants` 101001, 101003r, 101005h: 0, 0, 0; `worldInvariants` 101051, 101053h, 101055w: 0, 0, 0.
- **`landingFuzz --seeds 15 --first 101101`: 0 of 90 broken** (`slowClick` 0 of 90).
- **Monkeys:** five sizes, a random world, the 1944 replay: 0 page errors.

## Blocking issues

None. Tested against the brief's rule ("would make a player quit, contradicts a claimed feature, or breaks a rule checker"): every checker 0 broken (30041 apart, ADR-914). R404's
upright claim ("the home view there has both") holds where it was made and tested, 393 x 852 (3 of 3 in the spec's band, 2 of 3 uncovered); at 393 x 659 it holds by the spec's own
measure (35 of 36) and fails only by mine (9 of 36 uncovered): a claim met by its test and thin for the player, so non-blocking (R101-N1). R101-N2 needs a second press inside the
map's rise and harms no state (the hash held).

## Non-blocking issues (prioritised)

1. **R101-N1 (uiUxPolish): a big battle from the game opens small on a phone, the enemy under the cards at 393 x 659.** 28 to 36 balls a side: 30.6 to 76.5 units off against 22, a ball
   9 to 10 CSS px wide where the page's own battle has 14 to 19; at 393 x 659 9 of 36 of the enemy uncovered when the camera stands (35 of 36 by the spec's band); specks in fog.
   `critic/c101_open_101403_393x659.json` (`O.stands`), `critic/c101_ballPx_*.json`, `critic/shots/c101fight_101403_393x659_JAP_C_open.png`,
   `critic/shots/c101fight_101405_393x852_GER_C_order.png`. Fix: a floor under the ball's width at the opening, and the side cards folded to a line on a short upright view.
2. **R101-N2 (uiUxPolish, mapVisuals): "Fight this battle" pressed again while the map rises leaves the map elsewhere.** `critic/c101_clouds_again_101511_852x393.json`,
   `critic/c101_clouds_again_101513_2560x1305.json` (`before.cam` against `after15s.cam`). Fix: `MapView.dive` keeps the `before` of a rise still under way.
3. **R101-N3 (uiUxPolish): a third of a second between the press in a running game and the button's "Preparing the battle…"** (36 to 401 ms over 12 presses alone; 214 to 1,347 ms
   on a loaded machine; in a paused game under 150 ms). `critic/c101_runPress_*.json` (`firstWordMs`). Fix: the words at the press, before the worker answers.
4. **R101-N4 (uiUxPolish): Escape under the clouds closes the panel behind them** and the battle still comes. `critic/c101_clouds_escape_101507_2560x1305.json`. Fix: the clouds take the
   keys, or Escape leaves as the button does.
5. **The takeover at 734 x 343 (uiUxPolish):** 7 of 30 of the enemy in view at the first frame, where 852 x 393 has 21 of 24 (22 of 24 in the first run of 99407) (R404 names 852 x 393; 734 x 343 is the same phone with
   Safari's bars). `critic/c101_fight_97405_734x343_JAP.json` (`opening.first`).
6. **R101-N5 (stability, R98-N3's symptom): the 1944 replay monkey's game stood still at its end on a loaded machine** (resumed, speed 2, at 20 m/px: 0 ticks and 55 frames in the last 5 s, about 11 frames a second); run again alone it ran (60 ticks, 301 frames). `critic/c101_mky_101821_first.json`, `critic/c101_mky_101821_again.log`. Once, under twelve sims: not judged as a
   hang; the case to watch is `QS='?scenario=1938h&year=1944&mode=replay&heroes=on' c95_monkeyUrl.mjs 101821 200 2560 1305` beside other work.
7. R96-N6's `slowClick` setup 30041; R96-N4 (the classic Maus at 60 m/px); the walk's small controls on phones and "god-tools not closed by its own button".

## Run 100's cases re-run

| Case | Run 100 (`98ca1c41`) | Run 101 (`13ca12af`) | |
|---|---|---|---|
| R100-N1 summary rows, 97405 734 x 343 / 99407 852 x 393 | name over figures | `overlaps` none, 6 of 6 fights | fixed |
| R100-N2 see-through cards | figures read through | `rgb(16, 20, 26)`, opacity 1 | fixed |
| R100-N3 one battle, three counts (97405) | 9,014 / 8,601 / 9,014 of three totals | 8,988 of 15,912 on all three | fixed |
| R100-N4 `overPress 97409 ... NSP 30` | words under 1.7 s, the game runs on | paused, the words stay | fixed |
| R100-N5 the enemy out of view at the opening | at every size | takeover: 7 of 7, 8 of 8 (desk), 21 and 22 of 24 (852 x 393, two runs); the home view as before | decided (ADR-1310), partly (R404) |
| R100-N6 the sea summary's title | "The battle" | "Battle off Mito, North Pacific Ocean" | fixed |
| R100-N7 `earlyTap 2560 1305 desk land` | 5 and 4 page errors | 0 in 84 acts | fixed |
| R100-N8 drawer buttons, 734 x 343 and 852 x 393 | 15 at 27 px | none under 28 | fixed |
| R100-N9 the line wider than the view upright | -18 to 446; -88 to 448 | 64 to 349; 35 to 339 | fixed (small with big battles: R101-N1) |
| R97-N1 `fight 97405 734 343` `C.fieldShare` | 0.88 | 0.86 | holds |
| R98-N1 summary inside the window | true | true, 6 of 6 | holds |
| R99-N1 `hintTap 734 343 land` | 16 of 16 picked | 16 of 16 (`critic/c99_hintTap_land_734x343.json`) | holds |
| R99-N2, R99-N3 the editor on a phone | fixed | hint and Undo as run 100 | holds |
| R98-N2 `lapseRace 2560 1305` | plate gone, world running | the same | holds |
| R98-N4 `offerTruth` | 0 dead of 13,862 (98901), 12,342 (100901) | 0 dead of 15,779 (new 101901) | holds |
| R98-N3 a monkey's still end | not reproduced in eight | the 1944 replay monkey, once, on a loaded machine; ran when alone | seen once (R101-N5) |
| R97-B1 sea by finger (`c100_seaMeet`) | 16 of 16 | 16 of 16 at four sizes | holds |
| R97-B2 `resultAbuse` | 0 broken (97701, 100701) | 0 broken (new 101701) | holds |
| R97-N3 `ended 97425 734 343 touch restart` | title, reason on top | every part on top of itself, 0 errors | holds |
| R96-N6 `landingInvariants 30041 ...` | 1 (`slowClick`) | 1, the same line | stands |
| R96-N4 `heroShots 96341` classic Maus | grey shape | the same | stands |
| Walks, four sizes | small controls on phones | the same lines | stands |
| `landingFuzz --seeds 15` | 0 of 90 (100101 on) | 0 of 90 (101101 on) | new seeds, not compared |
| 20-year hashes 7019, 32019 | `6e63645c`, `ac7f8c66` | `6e63645c`, `ac7f8c66` | identical |
| Bulk sets | 101 of 717, 1 broken (30041) | sim unchanged, carried | carried |
| Monkeys | 1 page error (393 x 659) | 0 page errors in seven | not seen again |
| Performance: tick 99; frames at 2560 x 1305 | 2.99 ms; 59.3 to 60.1 | 3.06 ms; 58.3 to 60.1 | holds |

## Design objections (none blocking, no score)

- **"The player's line whole" as the opening's rule** (ADR-1310, R389) scales the view to the army: the rule that refused both lines for balls "too small to tap" (73 to 104 units off)
  now stands 76.5 off for one line of 28 on a phone. The taps still pick (69 of 72), so this is a matter of what the player can read, and the rule is the user's.
- **A hand-fought battle can destroy what the game would only bruise:** 101401's mountain division lost 7,331 of 7,331 by hand against "2,119 of 7,331, over 1 day" left to the game.
  The card says both, which is honest; the gap is wide.
- **Clouds for 7 to 8 s** on this machine with other work running (`B.timeline`: closed at 0.9 to 5.5 s, shown 6.2 to 8.2 s later): flown through as asked (R397), and a long time to
  look at them for a first battle.

## Ideas from other games (not scored)

- **Total War** deploys with the camera free and the army's cards along the foot: a tap on a card picks the unit however small it is drawn; the diorama's side cards already draw one
  dot a ball.
- **Company of Heroes** on a tablet grows a unit's touch target as the view goes out.

## Strengths (verified)

- **One battle, one count.** Six fights at five sizes: the diorama's end card, the game's summary card and the formation's panel give the same men to the man, the game's own reckoning
  beside them, and a save and load offers no fought hour twice.
- **The finger's diorama does what it says** at all four phone shapes, two of them outside the builder's spec: All, Hold, Select's box and taps, Line and turning, 0 page errors in
  eight cases, and every one of run 100's nine numbered issues is fixed or decided.
