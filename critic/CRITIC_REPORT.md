# Critic report, run 93 (focused): R257 (Batch 62, ADR-1189's option (a)), on `17b43be8`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `17b43be81960cd10b47efdf040554b2ed02df7fe`, HEAD at the start (`critic/c93_commit.txt`); the tree did not change during
  the run (`critic/c93_treewatch.log`, each minute).
- **Last report:** run 92, focused, on `f2bd4862`.
- **Time:** 19:20 to 21:03 by the machine's clock. A builder's `landingFuzz` in `.cache/r258/wt` ran beside this run for most of it, so
  no time in this report is a measurement.
- **The sizes** (ADR-1141): fresh scores rest on 393 × 659, 393 × 852, 734 × 343, 852 × 393 (touch, pixel ratio 3 where a
  probe takes it) and 2560 × 1305. A probe that takes no size ran at its own 1600 × 900 (said where it matters).
- **Left out for time:** a real background tab (as runs 89 to 92); Malta's 18 landings on the page and run 85's nuke-seed set (both left
  out by run 92 too); lane D (editor, scenarios, statistics: carried dimensions); run 91's lanes X, A, E, B (runs 86 to 89's cases, none behind an
  issue of run 92; what is kept of them ran as lanes K and L); `c93_arrowTruth.ts`, `c93_closeHash.mjs` and `c93_free44.mjs` (run 92's cases of a score or an
  objection that this diff does not reach). Of the 39 every-run headless jobs (`critic/scripts/c93_jobsH.txt`: free worlds, but for `trackFronts`, `heldAtEnd` and `trackTexts`, the replay's) 38 ended; one was stopped with the report: `c90_peaceTruth 3 93411`, 6 of its 8 seeds read. No score can move by it (free worlds have f2bd4862's hashes).
- **Faults of mine, mended:** a first `c93_replayShots.mjs` without `BASE` asked a port nobody served and was run again; a copy of
  `c93_gerArmy.ts` on f2bd4862's starts with HEAD's code went to nothing.

### What changed since run 92

`git diff --stat f2bd4862 HEAD`: 13 files of code, data and tests. Batch 62 (R257, ADR-1189, the user's "Option (a)"):
`src/sim/ai/operational.ts` (R257a: while the track steers, a sector none of whose front cells has beside it a foe's land that the planner's ways
lead onto is held: not attacked, weighed by its cells, manned one formation to a cell by `manHeld`), `src/sim/ai/economic.ts` (R257b: the refills
of a nation at war keep no reserve while its army stands under its peacetime share), `src/sim/systems/movement.ts` (R257d), and
`data/scenarios/1938h/timeline.json` (R257c: 26 German divisions from December 1942 to December 1944, 28 for Case Blue, the Japanese 38th before
Hong Kong, Bulgaria's divisions of the West withdrawn), SPEC §3.5, §3.7, §7.7 and tests. Nothing under `src/render/`, `src/app/` or `src/ui/`.
R258 (R92-N1) and R259 (R92-N2) are open.

- **No world without the timeline moved:** five free worlds (1938 93931 plain and 93933 with heroes, random 93935 with heroes of 20 nations,
  93937 of 60, 93939 of 3 for two years) have one hash on HEAD's code and on f2bd4862's at each of four quarters (`critic/scripts/c93_gate.ts`,
  `critic/c93_gate_head.log`, `c93_gate_old.log`), and the 20-year hashes of plain 1938 are run 92's (below).
- The sim changed under `src/sim/systems/` and `src/sim/ai/`, so no bulk set of run 92's report is carried (ADR-917, ADR-959): they ran (Naval).

### Scored afresh, and why; the rest carried

| Dimension | Why |
|---|---|
| `diplomacyWarDepth`, `emergentDynamics`, `stability`, `naval`, `tanks`, `aircraft`, `aiNukes` | touched: `src/sim/`, `data/` (`emergentDynamics` also blocked by R92-B1) |
| `mapVisuals`, `godMode` | the rotation: all fourteen were fresh at run 92, ties in order, the first two not touched |
| `editorScenarios` 8, `statsHistory` 8, `uiUxPolish` 8, `performance` 8, `semanticZoom` 8 | **carried** from run 92 (`f2bd4862`) |

### Setup

- **HEAD's build:** `critic/c93_dist` (`sh critic/scripts/c93_build.sh`, exit 0), on 127.0.0.1:5494 with the 54 yearly starts of the replay
  rebuilt on HEAD (`sh critic/scripts/c93_starts.sh`, all 54 differ from f2bd4862's, by design); run 92's build with its own starts on 5495.
- **Code copies** by `git archive` in `critic/wtb/` (`critic/scripts/c93_mkwtb.sh`): `f2bd4862` (run 92's), `21b070eb` (the code before Batch
  60, the last release's sim), and two of HEAD with one change each for R93-B1 (`critic/scripts/c93_abl.py`). Deleted at the end.
- **Lanes** (`critic/scripts/c93_lane*.sh` by `c93_groups.sh`; run 92's on new seeds 93xxx): M, Mk, C, V, N, T, P, Ctx, Stab, K, L, W. Headless:
  `c93_long.sh` (every-run jobs), `c93_runQ.sh` with `c93_jobsE.txt`, `c93_jobsH.txt`, `c93_jobsN.txt`, `c93_bulk.sh`, `c93_slq.sh`.
- **New scripts:** `c93_hunger.ts` with `c93_hgAll.sh`, `c93_hgSeeds.sh`, `c93_hgSum.py`, `c93_hgRead.py` (who starves in the replay, and
  where), `c93_pocket.ts` (a pocket's traffic and the planner's orders into it), `c93_boxMen.ts`, `c93_lineCells.ts`, `c93_supMap.ts`,
  `c93_holders.ts`, `c93_onFoe.ts`, `c93_gone.ts`, `c93_vAfter.ts`, `c93_abl.py`, `c93_gate.ts`, `c93_starvePage.mjs`, `c93_armyChart.mjs`, `c93_tfAll.py`, `c93_tfYears.py`,
  `c93_fpSeeds.sh`, `c93_fpSeedsOld.sh`, `c93_fpAll.sh`, `c93_runQ.sh`, `c93_mkwtb.sh`, `c93_ringAt.py`, `c93_bulkcmp.py`.

## Verdict

**One blocking issue, R93-B1** (`emergentDynamics` 7, at its bar; every other dimension at its bar). **Run 92's R92-B1 is fixed** on all
four of its cases. R93-B1 is the price: the planner that now mans the whole of a held front mans ground no supply reaches. In the replay every
player sees, 1.45 million Axis men starve in the first half of 1942 with no fight, most of them in a German pocket east of Lake Ladoga that a
stage of the timeline cuts off on 2 January, into which the planner goes on sending divisions until the summer. The German army halves between 1 January
and 1 July 1942 (1,903k to 954k) and nothing on the page says why.

**The rule checkers on new seeds:** 10 runs of five years, 0 broken: `diploInvariants` 93001, 93005 (heroes), random 93003;
`worldInvariants` 93051, 93053 (heroes), random 93055; the war-and-peace rules on random worlds of three and two nations
(`c90_diploN.ts`) 93601 and 93603 each (`critic/c93_diploinv_*.log`, `c93_wi_*.log`, `c93_diploN*_*.log`). The replay's
own checker (`c93_track.ts`, to 1991, with its new rule `orders`) on its seed 1938 and on 93701, 93703, 93705, 93707: 0 broken
(`critic/c93_track_*.log`). None of them asks whether an army is fed on its own side's ground.

**`landingFuzz --seeds 15 --first 93101`:** 0 of 90 runs broken (`slowClick` 0 of 90; `critic/c93_landingFuzz.log`).

**The 20-year hashes of plain 1938:** 7019 `608d6b5e`, 32019 `15cc29f9`, run 92's (`critic/c93_seed7019_save.log`, `c93_seed32019_save.log`).

**Monkeys:** five on new seeds at the five supported sizes (93803, 93811, 93813, 93815, 93817; 1,020 s) and three on pages of their own (the
replay of 1944 at 2560 × 1305, of 1941 at 393 × 852, a random world at 852 × 393; 550 s): 0 page errors, none hung (`critic/c93_monkey.*.log`,
`c93_mk_*.log`).

**Page errors:** 0 in 470 outputs of this run (`node critic/scripts/c93_scan.mjs`).

## R257 against its claims

Re-measured off the builder's tools where I could.

| Item | Claim | HEAD | Evidence |
|---|---|---|---|
| R92-B1 (1), coverage of 1944 (own seed) | 50 (50) % on 15 January, 15 June, 1 July; 40 (60) % on 1 October | **met**: 74 (84), 68 (85), 67 (66), 55 (77); 25 dates from 15 December 1941 to 25 April 1945 read 48 to 97 (48 to 98) % | `critic/c93_fp_case1.log`, `c93_fp_head_194*.log` |
| R92-B1 (2), Axis men within 200 km on 1 July 1944 | 350k on seeds 1 to 4 | **met**: 539k, 456k, 514k, 432k; new seeds 93711, 93713, 93715 466k, 469k, 436k (f2bd4862 236k, 126k, 135k) | `critic/c93_fps_head_*.log`, `c93_fps_old_*.log` |
| R92-B1 (3), the five stages of June 1943 to January 1945 | 1.8M at the openings, 0.9M at the dates, 130 of 140 samples | **met**: 2,038k, 1,456k, 135 | `python critic/scripts/c93_tfcmp.py critic/c93_tf_head.json critic/c93_tf_old.json` |
| R92-B1 (4), the pages | both sides along the line | **met** (eight pictures, each looked at: 28 May, 1 July, 26 August, 15 October 1944, 10 and 25 January, 20 March, 25 April 1945; 0 errors): both sides along the line from Estonia to Romania (at 3,000 m/px most marks hold both, "171.5k +1"); 10 January 1945 German divisions every few dozen kilometres from Memel to Slovakia; 20 March 85k at Danzig, 37k on the Oder, 50k and 24k before Slovakia and Vienna, where run 92's build has one of 16k | `critic/shots/c93rs_1944_*`, `c93rs_1945_*`; run 92's `critic/shots/c92rs_1945_03-20_20_52_3000_2560x1305.png` |
| R257a | no order onto the land of a held foe; the line manned | **met** as stated: the checker's `orders` 0 on five seeds; independent of its loosened `left`, 25 spells on a held foe's ground in 1942 and 1943 and 43 in 1944 and 1945, none over 24 hours (f2bd4862 3 and 8). **But R93-B1** | `critic/c93_onFoe_head_*.log` |
| R257a's other fronts | (none) | the census of all large stages 1938 to 1954, smaller side's men: own seed 7,603k at the openings (f2bd4862 6,570k), both engaged 759 of 2,520 (608); 93717 7,379k (5,838k), 683 (590); 93719 8,182k (5,555k), 757 (575). Every year from 1943 on better; 1942 on the own seed worse (1,605k for 2,036k), on the other two better | `critic/c93_tf_*.json`, `python critic/scripts/c93_tfYears.py ...` |
| R257b | refills keep no reserve under the peacetime share | the own seed's army of 1 July 1944 is 695k (a bar of the builder's: met); Germany's monthly turns of 1943 give 12k to 34k men, those of February to August 1942 3k to 28k, with 94 to 141 formations refillable, short by 1.0M to 1.6M men, and 2.0k to 2.3k gold lying: what bounds the turn I did not trace | `critic/c93_gr_1942.log`, `c93_gr_1943.log` |
| R257c | the armies of Case Blue, reserves | on the page: twelve divisions (149.5k) in one stack in the Donets on 6 July 1942, told ("5 July 1942 The German armies of Case Blue in the Donets Basin"). Stalingrad's stage (25 August) is fought: 199k against 562k, 14 of 28 samples (f2bd4862 0k, 0); Uranus 27 of 28; Normandy 173 of 200 (145) | `critic/shots/c93rs_1942_07-06_38_48_1500_2560x1305.png`, `critic/c93_tf_head.json` |
| R257d | a march mid-step off a stranger's ground makes the step | `strangers` 0 on five seeds; off the checker, no victor's army unfed from June 1945 to December (`c93_hunger.ts`, all nations). On 1 August and 1 December 1945 the victors' armies of 8 May stand at 100 % of their men (the Soviet Union's, 267 of 267 formations, 3,106k), 101 to 103 % (the United Kingdom's, 88 of 89) and 110 to 111 % (the United States', 15 of 15), none unfed, none on foreign ground (`critic/scripts/c93_vAfter.ts`). | `critic/c93_track_*.log`, `c93_hg_head_1945.log`, `c93_va_head.log` |

## Scores

### Map visuals and readability: **8** (scored afresh: the rotation)
- **Every tier at the five sizes, new seeds, 0 errors** (`look` 93901 at 2560 × 1305 on days 45, 180 and 400; 93903 at 393 × 852, 93907 at
  852 × 393, 93909 at 734 × 343, 93911 at 393 × 659). Europe at 3,000 m/px on 6 February 1939: names on their land, counts on flags, the heroes' plates, the
  war row, the legend and the news clear of each other (`critic/shots/c85look_93901_2560x1305_d400_3eur3000.png`); a front in Korea at 250 m/px,
  two dozen divisions each with its tag on a leader, the line and the nuclear-yellow of a battle on it
  (`critic/shots/c85look_93901_2560x1305_d400_f0_250m.png`); the world at 14,000 (`..._d400_1world14000.png`); Germany on the upright and the
  sideways phone, the bars, news and war row whole (`critic/shots/c85phone_93903_393x852_d240_3eur3000.png`,
  `c85phone_93907_852x393_d120_3eur3000.png`).
- **Markers** (`c88_markers` 93951, days 10 to 30, 600 to 1,800 m/px): 33 to 72 marks, none over another by more than 30 %; **the page's boxes in the map modes**
  (`c88_sizes` 93901, 88901 at the five sizes): 0 errors, `outs` []; `modeRow` 85901 and 84901, `deskAttack` 93907: `fit0` [], `stale` [],
  `covering` [] in every mode (`critic/c93_sz_*.log`, `c93_mr_*.log`, `c93_dr_*.log`, `c93_da_*.log`).
- **The replay's pictures** (above): 22 of the Eastern Front at 1,500 and 3,000 m/px, 0 errors; stacks read by their flag, count and `×n`.
- **Not 9:** kept: the heroes' plates over labels (ADR-1111; "Maus 206.0k" half under "Sovetsky Soyuz" at 14,000 m/px in the picture above); the
  AI's bomb as a faint spot (R172); R93-N2's slivers.

### Diplomacy, war, alliances, puppets, revolts: **8** (scored afresh: touched)
- **Checkers:** 10 runs on new seeds and five replays to 1991, 0 broken (Verdict).
- **R219's cases hold:** `peaceWeek` 90441 "At peace for now" every day to the war of day 98, 89401 to that of day 1603 (`critic/c93_pw_*.log`); run 92's
  91415 as it was: wars on days 587 and 1754, a reason on 3,585 of 4,938 peace days (`critic/c93_n2_91415_15y.log`).
- **On the page:** the peace line at five sizes (`c90_peace.mjs` 93403, 93407, 93409, 93447, 93449): exit 0, each run's end hash the headless
  world's at its hour, 5 of 5 (`critic/c93_laneP.out`).
- **On the page, new seeds, all exit 0 with 0 errors** (`critic/c93_laneC.out`): `fw2_forcewar` 93935 and 93939, `peacebtn` 93217 at 852 × 393 and 2560 × 1305
  ("5 February 1938 Germany made peace with Poland"), `manywars 93219` at 393 × 852, `rg_relations` 93929 at 2560 × 1305 and 93931 at 393 × 852,
  `joinseen 93427`, `histgrep` and `warsof` 93309, `x_few` 89403 and 93403.
- **Headless:** ADR-1148's 24 seeds: 62 wars, 1 after a day with reasons, none within 30 days of one (as run 92); fourteen new worlds of two and three nations (`c90_peaceTruth.ts` 2 93441 to 93448,
  3 93411 to 93416): 25 wars, 1 after a day with reasons (36 days), none within 30; every read and unread hash the same, 41 of 41 (`FILES="c93_pt3n_* c93_pt2n_*" bash critic/scripts/c93_peaceWars.sh`).
  `c93_peaceHist.ts` on 22 seeds (89401 to 89406, 93481 to 93488, 93491 to 93498): 15 PeaceHeld rows, none during a war, 0 flips back, none within 30 days before a war (`critic/c93_ph3_*.log`, `c93_ph2_93491.log`).
  `warOpening` 93211, 93213, 93215 over three years: 163 wars; the defender ahead in land at day 30 in 2, 6 and 2 of 21, 26 and 23 with a border that ran 30 days (`critic/c93_warOpening.log`; run 92's seeds: 3, 0, 2 of 23, 22, 17; new
  seeds, not compared). `c77_firstdecl` on ten seeds: 47 first declarations in 60 days, 0 over 6,000 km. `c77_piles` at day 365: none over 4:1 on five plain seeds, one on five with heroes (ITA vs POL 1:7 on 93153).
  `pragueFall 93201`: Prague on day 17. `frontArrivals` at day 60: Germany 60 % of its men at the Polish front, Poland 97 % at Germany's, Japan 75 % at China's, China 90 % at Japan's (`critic/c93_fa_*.log`).
  `c77_massTold` on three seeds: told 54, a war after 42, given up 11 (7 called off in a row, 4 with the war come another way), 1 open, 0 told twice, 0 told again after a call-off; 23 wars after a massing never told (run 92's seeds: 52 of 55 told, 28 never told; new
  seeds, not compared; 19 to 34 in runs 74 to 92) (`critic/c93_massTold.log`).
- **Not 9:** the line still says nothing of when (run 90's design objection, kept by ADR-1148).

### Emergent world dynamics: **7** (scored afresh; at its bar; holds the blocking R93-B1)
- **R92-B1, which held it at 7, is fixed** (above): the Eastern Front of 1943 to 1945 has two armies on it again, on the own seed and seven others, and
  the great stages of those years are fought by twice the men (2,038k for 964k at the openings).
- **Why it stays 7:** R93-B1 (below), a regression of R257a, shown on the same seeds on both codes.
- **The 12-year watch on the page** (`long_watch2 93945`, heroes on, 2560 × 1305, beside the other lanes): 59.8 to 60 frames a second each
  year, the longest gap 133 ms, 1 to 3 wars in the row in each of the 12 years, `ok []` (`critic/c93_long_watch2.93945_12__heroes_on_hon.log`).
- **The free worlds hold** (hashes are f2bd4862's; new seeds, not compared with run 92's): three nations 93401 to 93406 a war on 6 of 6 (first days 96 to 216), run 90's 89401 to 89406 on 5 of 6 and 85401 a war on day 110 (as run 92);
  two nations 93421 to 93426 on 2 of 6 (days 58 and 3,205; run 92's seeds 3 of 6) (`critic/c93_few*.log`). `c77_topArea 93097`, 25 years: the first three by land changed 9 times, 7 orders (run 92's seed 11 and 10)
  (`critic/c93_toparea_93097.log`). `c77_farConquests`, five seeds, two years: 29.2 capitals taken a seed, 9.8 far (27.4 and 8.8) (`critic/c93_farc.log`). `borderLog 93099`, 20 years: 19 of 19 yearly maps alike after
  replay, the record 2.86 % of the save (bar 7 %). `capitalMoves` on the two 20-year saves: 7 moves, 7 on the most-held land of 7 possible. `heldAtEnd 93311`: 0 held lines at the track's end.
- **The replay's fronts on a new seed** (`trackFronts 93701`): of 24 land fronts of the large stages both sides are near on 22 and both engaged on 19 (`critic/c93_tf_93701.log`).
- **Not 8:** R93-B1. **What would earn 8 again:** its "Fixed when".

### God Mode: **8** (scored afresh: the rotation)
- **New seeds, exit 0 with 0 errors** (`critic/c93_laneC.out`): `a_god_nuke` 93917 and 93927, `q_god_tools` 93919 and 93923, `undo2` 93211 and 93213
  (nuke, revolt, nation and city each undone to the start hash), `fw2_forcewar` 93935 and 93939, `h_god`; `h_godtab` at 393 × 852, 393 × 659 and
  852 × 393 ("Any God Mode act ends the replay of history" told before the act, "History's course ended at your first intervention" after it).
- **The replay on starts rebuilt on HEAD:** `godpeace 1942 JAP 'United States'`, `god42 1942 93542`, `takescore 1942 GER 240`: exit 0, `errors` [].
- **Breakthrough** (`k_breakthrough` 93979, `kw_breakthrough` 93923, `kwhist` 93951): told in the news, in History and in its CSV.
- **Not 9:** as runs 90 to 92 (R172's ring; the phone's God toolbar two rows of the upright view).

### Editor and scenarios, stats and history, UI/UX and polish, performance, semantic zoom: **8** each (carried from run 92, `f2bd4862`)
- No path of theirs is in the diff. Met in passing: `saveload_page 93937` and `x_continue 93415` the same world; R222's History rows at the
  five sizes (`critic/c93_phh.*.log`, 10 runs, nothing cut); the lost WebGL context on 11 cases (R92-N2 stands: below); `heroPop` 85905, 56901, 57905
  and 88905 (2 to 10 jumps zooming, 1 to 5 panning, none in 20 s of play; run 92: 2 to 9 and 1 to 9); `legendOpen 84901` 0 errors.

### Stability: **8** (scored afresh: touched)
- **The page against the headless world:** `c88_sameWorldMsgs 88901 400 12`: one end hash, `403266384` (run 92's); `pageHash 88901` 10 of 10 at
  `41707ffc`, `pageHash 1307` 10 of 10 at `865dd99c`; `c88_playHash 88901 9600 6` 6 of 6 and `c88_playHash2` 5 of 5 at the headless hash of their tick
  (`node critic/scripts/c90_phCmp.mjs critic/c90_headHash_88901_from9600.log critic/c93_ph_88901_9600_6.log`); the long step (`c89_longStep`, 9,600 hours,
  8 loads a seed) on six new plain seeds 93901 to 93911 and two with heroes 93921, 93923: one end hash a seed, each plain one the headless hash
  (`critic/c93_ls_head*_9600.log`, `c93_headHash_939*.log`); `workerDeterminism 93059 4380 24` all four arms `e4528ea6`; the peace line's five page runs at the headless hash.
- **I2, save and load** (`c93_slq.sh`): the replay at 1938, 1939, 1940, 1942, 1944, 1945, 1950 and 1965 (54 saves), 1938 with heroes from
  day 900 and plain from day 2500, a random world: 70 cases, the same at 10, 30, 60 and 120 days, 0 broken (`critic/c93_sl_*.log`).
- **What holds besides:** 0 page errors in every output; eight monkeys, 1,570 s, none hung; `c93_ctxLost` 11 cases, 0 errors, back in 4 to 5 s
  with the camera and the panels; the checkers, 90 `landingFuzz` runs, five replays to 1991.
- **Not 9:** as run 91 (no player route to R88-B1's old fault ruled out; one seed pins it).

### Naval warfare: **8** (scored afresh: touched)
- **`landingFuzz` on 15 new seeds:** 0 of 90 broken (run 92: 3 of 90 on its seeds). **R92-N1's three cases** are still broken, each in its one `slowClick` line
  as run 92 had it (R258 is open). **R91-N1's seven:** 0 broken (`critic/c93_sc_*.log`, `c93_n1_*.log`).
- **The bulk landing sets, in full** (due: the sim changed): every one of the 717 files is run 92's to the line, the seconds stripped: the 396 named `landingInvariants` setups 1 broken (30041 setup 3517 one
  group, old), stuck-return 0 of 153, next voyage 2 of 168 (30041 and 31175, setup 3517 one group, old) (`critic/scripts/c93_bulk.sh`, `c93_bulkRev.sh`, `python critic/scripts/c93_bulkcmp.py`, `critic/c93_bulkcmp_py.log`).
- **Sea fights of three new worlds** (`seaBattles` 93061: 52 battles and 63 sinkings out of battle; 93069: 54 and 45; random 93067: 36 and 9);
  `seaBattlesLook`: 52 of 52 and 54 of 54 seen at their camera, 0 with no fleet to see (2 and 6 with one side alone) (`critic/c93_sbl_*.log`). **Repulses** (`c77_repulse`
  93071, 93073): `broken 0`.
- **On the page, new seeds, all exit 0 with 0 errors** (`critic/c93_laneN.out`): `lland` ×3 (Norwich: "the transports of their landing were sunk, and no others can
  come to their port: the landing is over"; Bremerhaven and Shanghai "over: 3 landed"), `lhold 93905` (Valletta "over: 2 landed"), `turnback 93901` ("cancelled: back at
  Tokyo, Ōsaka; the AI commands them again"), `whotold 93215`, `lbar 93221` at 393 × 852 and 734 × 343, `lbox 93223` at 852 × 393 and 2560 × 1305 ("at sea:
  lands in about 3 days", then 2), `nvpage` ×2, `seaclick 93913`, `sb_seaballs`.
- **Not 9:** a held-up landing says nothing of how long; R92-N1.

### Tanks: **8** (scored afresh: touched)
- **On the page, new seeds, exit 0 with 0 errors** (`critic/c93_laneT.out`): `c_battle` 93915 and 7781 (marks at 3,000 m/px, 5,643 and 6,234 elements at 900,
  figures at 250 and closer), `k_breakthrough 93979`, `kw_breakthrough 93923`, `kwhist 93951`, `hero` 93425 and 93427 (393 × 852), `heropanel 93929`.
- **The gate:** free worlds have f2bd4862's hashes, so every battle of them is run 92's. `heroBattle 93081`: exit 0; `heroCeiling 93181`: 3 of 3 lives at or above the top decile (run 92's seed 17 of 23; new seeds, not compared) (`critic/c93_heroBattle_93081.log`, `c93_heroCeiling3_93181.log`).
- **Not 9:** nothing in a battle at 25 m/px says which side is winning; heroes' lives under the decile.

### Aircraft: **8** (scored afresh: touched)
- `pl_planes 93925 GER POL` at 2560 × 1305: a mark at every tier in both looks, `errors` []; `w_wing 93927`: the followed wing's mark kept at
  3,000 m/px on 55 of 55 samples, the camera on it.
- `seaBattles`: 63, 45 and 9 sinkings out of battle by carriers' wings. `peacebtn`'s and the replay's news tell the month's strikes ("Japan's air force struck
  China over the past month").
- **Not 9:** a wing at 60 m/px has no tag saying whose it is (as runs 90 to 92).

### AI nuclear use: **8** (scored afresh: touched)
- **On the page:** this run's own year-13 save of 93511 strikes ("Germany struck France with an atomic bomb near Mindelo: 3,000 civilians killed; 22,366 men
  and 80 guns lost", and near Funchal), run 79's 64511 as in runs 85 to 92 ("Soviet Union struck France with an atomic bomb near Paris: 183,000 civilians
  killed"), each with its "Go to"; 7019 and 32019 (year 20): none in 400 days, `ok []` (`critic/c93_an_ainuke.*.log`).
- **Headless, 22 years:** `nukeIntercepts 93501`: 8 launches, 0 stopped (expected 0.40); `c77_nukecount` 93503: none launched; 93505: 11 launched, 11 detonated; 93507: 18 and 18; 0 intercepted (`critic/c93_nukeIntercepts_93501.log`,
  `c93_nc_*.log`; run 92's seeds: 5 and 0, 8, 12, 8 with 1 intercepted; new seeds, not compared).
- **Not 9:** as run 91 (a faint spot at 600 m/px).

## Blocking issues

### R93-B1 (emergentDynamics): in the replay 1.45 million Axis men starve in the first half of 1942 with no fight, in a pocket the planner mans and the timeline cuts off

**What a player sees** (own seed, the run every player watches; 2560 × 1305, HEAD):

- The chart of the armies (Statistics, "Army (men)"): Germany's line falls off a cliff in January 1942, from 1.9M to 1.37M in a month and to 0.95M by July, with
  no battle anywhere in Europe from 31 December 1941 to 17 July 1942 (`critic/shots/c93chart_1941_1943-01-01_panel.png`; run 92's build, where it stands at 1.8M until Case
  Blue: `critic/shots/c93chart_old_1941_1943-01-01_panel.png`). On the firsts of January to July the page has 1,901,945, 1,365,555, 1,316,438, 1,159,125,
  1,051,023, 988,590 and 950,850 German men; no row of the news or of History speaks of it (`critic/c93_starvePage.log`).
- The map: German stacks of ×14 (70.9k), ×7, ×11 (83.2k) and ×8 march round Lake Ladoga through Finland into a hatched German land east of it, on whose line stand
  Italian and German divisions of 673 to 2.9k men (`critic/shots/c93rs_1942_03-01_37_61_1500_2560x1305.png`; run 92's build, the same land empty:
  `critic/shots/c93old_1942_03-01_37_61_1500_2560x1305.png`). Selected on 1 March: "Infantry division 165 ... Germany Men 5,025 of 12,460 Supply 0% ... On
  the march", "Infantry division 300 ... Italy Men 3,585 of 12,460 Supply 0% ... Holding", "Infantry division 479 ... Men 613 of 12,460 Supply 0% ... On the
  march" (`critic/shots/c93starve_37_2560x1305.png`, `_39_`, `_34.5_`).

**The figures** (`critic/scripts/c93_hunger.ts`: every 6 hours each land formation ashore; men lost while unfed (supply under 0.05) and out of any fight, and in fights; the
whole timeline's run, months of 1942):

| Axis men (GER, ITA, ROM, HUN) lost in 1942 | HEAD | f2bd4862 (run 92's) | 21b070eb (the last release's sim) |
|---|---|---|---|
| to hunger, January to June, own seed | **1,451k** (GER 998k, ITA 372k, ROM 48k, HUN 33k) | 44k | 128k |
| to hunger, the year, own seed | **1,977k** (GER 1,397k, ITA 477k) | 45k | 148k |
| in fights, the year, own seed | 591k | 2,057k | 568k |
| German, January to June, seeds 1, 2, 3, 93711, 93713 | 506k, 887k, 506k, 913k, 857k | 48k, 908k, 12k (and 1,103k set into the pool, below), 166k, 29k | not run |
| Italian, the same | 302k, 411k, 220k, 339k, 501k | 131k, 383k, 43k, 58k, 64k | not run |

In January 70 German and 31 Italian formations are unfed on the mean day; the longest stays 197 days. Later years, German men to hunger: 1943 234k (f2bd4862 14k), 1944 282k (50k),
1945 50k (0k): other ground off every network that the planner mans (the Kuban and the Caucasus in January to April 1944, about 130k; north of Leningrad in June and September 1944
to January 1945, about 100k; Estonia in February 1945, 45k) (`critic/c93_hg_*.log`, `c93_hgs_*.log`; `python critic/scripts/c93_hgSum.py 1942,1943,1944,1945 10`, `c93_hgRead.py`).

**The cause, traced:**

- **R257a's held sectors weigh their cells, fed or not.** The hold of 1 December 1941 makes the whole line held, and the planner spreads the Axis armies along it, one to a cell, also into
  the German bulge between Ladoga and Lake Onega (489 German cells on HEAD; 252 on f2bd4862, 276 on 21b070eb): on 1 January 80 Axis formations, 769k men, stand there
  (72 of them German or Italian); f2bd4862 none.
- **The timeline's stage of 2 January 1942 ("The Moscow counter-offensive: Tikhvin ... retaken") takes the land south of 59.9° N and leaves the bulge without a network**, and in its first
  hour sets 51 more German formations (420k men) and five of its allies down into it: the set-down of those a stage leaves behind its line (R66c) goes to the nearest land of their own, and asks nothing of supply.
  From 46 to 97 German formations in one hour, all unfed on 3 January (`npx tsx critic/scripts/c93_boxMen.ts critic/c93_starts 1942-01-02T00,1942-01-02T01,1942-01-02T06
  "pocket:32.5,41.5,59.9,62.6"`; f2bd4862: 9).
- **Then the planner sends more.** Its orders onto the pocket's cells, January to July: 62, 70, 59, 49, 57, 59, 40 (f2bd4862: 32, 0, 0, 0; 21b070eb: 6, 0, 2, 2); German formations that
  come in, February to July: 27, 45, 28, 32, 32, 28 (166k, 278k, 216k, 159k, 183k, 109k men), and their losses there 72k, 180k, 131k, 111k, 96k, 78k (`critic/scripts/c93_pocket.ts`,
  `critic/c93_pocket_1942.log`, `c93_pocket_old_1942.log`, `c93_pocket_21b_1942.log`).
- **How much of the line is like that:** of the Axis's cells beside Soviet land no network reaches 77 of 238 from 15 January to December 1942 (3 of 156 on 1 January), 118 of 228 on 1 July
  1944, 143 of 338 on 15 January 1945 and 192 of 402 on 20 March (`critic/scripts/c93_lineCells.ts`, `critic/c93_line_a.log`, `c93_line_b.log`).
- **Taken out, it goes:** HEAD with R257a's held sectors off and nothing else (a copy, `critic/scripts/c93_abl.py` ablA): hunger January to June GER 22k, ITA 103k; 2 formations in the
  pocket on 1 January and 13 on the 2nd (`critic/c93_hg_ablA.log`, `c93_pocket_men_ablA.log`).

**Why blocking.** It would make a player quit: the war in the East is the centrepiece of the replay (the CHANGELOG's "Armies on the replay's fronts. Stalingrad, Normandy and the other great battles are fought by
armies standing on them"), and in the winter of 1942 the player who watches it sees that army come apart with no enemy in sight and no word why: the chart falls off a cliff, whole corps march round a lake to a panel that says
"Supply 0%". It takes more than three men for each one the year's fights take (1,977k for 591k). It is a regression of an item ticked since the last release (R257a: 44k to 1,451k men on the same seed, ablA back to 146k), and the rules it
joins disagree (the goal "rules that agree"): the planner orders armies, month after month, onto ground where SPEC §4.1 kills 2 % of them a day, and the set-down that ADR-968 wrote because armies left behind the
line starved (120k men in two months) sets 56 formations down to starve. On the own seed the army is missed where it counts: Case Blue (24 July 1942) opens with 241k Germans against 427k (f2bd4862 961k against 1,075k) and takes 43k
and 25k men (141k and 197k), and the builder gave it 28 divisions by the timeline because "the own seed's Stalingrad had no fight with the 26 alone" (ADR-1189).
Not a design objection: SPEC §7.7 and ADR-1189's (a) have a held line manned along its length and weighed by its cells; neither says, nor did ADR-1189's table ask, what of cells no network reaches, and the design that does speak of
them (§4.1's attrition, ADR-968's set-down) is against it. The rule checkers do not look.

**What is to be said against it:** the army of 1 July 1942 is no smaller than the last release's (954k for 1,012k) and its mean engaged of 1942 is like it (6.8 for 7.4; f2bd4862 19.7), so a player of the
release loses no battle he had; R257 made the battles of 1943 to 1945 twice as strong, Moscow's (20 of 28 samples, 0 on f2bd4862) and Stalingrad's are fought at all, and on seeds 93717 and 93719 the census of 1942
is better on HEAD too (1,309k and 1,464k for 710k and 784k); f2bd4862 starved as many on seed 2 and on seed 3 the same stage of 2 January took 138 German formations, 1,103k men, off
the map into the pool in one hour (HEAD, own seed: 22 formations, 154k; `critic/scripts/c93_gone.ts`, `critic/c93_gone_1942.log`, `c93_gone_old_s3.log`), so it is an old stage's fault that R257a's manning
makes worse. Nobody asked ADR-1189's option (a) for supply: it was measured by coverage, and a starving division
covers a line as well as a fed one.

**Fix (one of, or both):**
(1) in `planNation`, count and man only those cells of a held sector that a network reaches, keep no formation in a sector with none, and have those that stand there march out; and
set a stage's left-behind down on fed land (`setDownLeft`, `withdraw`). A draft of the first half alone (four lines, `c93_abl.py` ablB): German army 1,555k on 1 July 1942 (954k) and 965k on 1 July 1943 (684k),
German hunger January to June 337k (998k), R92-B1's four coverages kept (67 (70), 68 (82), 55 (79) and 63 (94) %, 444k men on 1 July 1944), but the Italians and the 92 German formations of 2 January stay
where the stage put them (ITA 487k), so the set-down is the other half (`critic/c93_hg_ablB.log`, `c93_fp_ablB.log`, `c93_pocket_men_ablB.log`);
(2) the timeline gives the pocket away: the stage of 2 January 1942 takes its land too (no German stood between Ladoga and Onega in 1942), and the pockets of Leningrad, Estonia and the Kuban go on their dates.
And a checker rule, for the next such: no formation of the AI's found unfed on ground it is kept on for longer than a march, under a hold.

**Fixed when:** on rebuilt starts, (1) own seed, `npx tsx critic/scripts/c93_hunger.ts <starts> 1942 1 12 GER,ITA,ROM,HUN,SOV 4` (sums by `python critic/scripts/c93_hgRead.py <log>`) reads Axis hunger (GER + ITA + ROM + HUN) of at most
250k in January to June and 300k in the year (HEAD 1,451k and 1,977k; f2bd4862 44k and 45k; 21b070eb 128k and 148k; HEAD without R257a's held sectors 146k and 147k), and the same of 1943 and 1944 at most 60k and 100k German
(HEAD 234k, 282k; f2bd4862 14k, 50k); (2) seeds 1, 3, 93711 and 93713 (`SEED=n npx tsx critic/scripts/c93_hunger.ts none 1942 1 12 GER,ITA,ROM,HUN,SOV 4`) at most 400k in January to June each (HEAD 888k, 806k, 1,314k,
1,430k; f2bd4862 190k, 66k, 260k, 111k); (3) own seed, `npx tsx critic/scripts/c93_boxMen.ts <starts> 1942-01-03,1942-02-01,1942-03-01 "pocket:32.5,41.5,59.9,62.6"` reads at most 25 Axis formations unfed on each date
(HEAD 133, 77, 77; f2bd4862 10, 1, 0; without R257a's held sectors 13 on each), so the stage's set-down is mended too, or the pocket has gone; (4) own seed, `npx tsx critic/scripts/c93_frontPresence.ts <starts> 1942 07-01` reads "All Germans on
land" at least 1.4M men (HEAD 954k; the draft 1,555k); (5) R92-B1's cases (1) to (4), Normandy's 173 of 200, Uranus's 27 of 28 and the checker's six seeds stay as they are.

## Non-blocking issues (prioritised)

1. **R92-N1 (naval; R258, open): `slowClick` on the three named runs, unchanged.** 92115 setup 3517 two groups throughout ("t573's click of 366 not ashore after 13.9 days, its best way
   6.9"), the same for 8 days ("t48's click of 367 not ashore after 12.6 days, its best way 5.6"), 92121 setup 15101 two groups ("t779's click of 270,271,272,273 not ashore after 9.5
   days, its best way 2.4"): 1 broken each, as run 92 (`critic/c93_sc_*.log`). On 90 new runs: 0.
2. **R92-N2 (uiUxPolish; R259, open): after a lost WebGL context a running game comes back paused, unsaid.** Two running cases (a desk at ×5 and a phone at Max) come back paused at their tick
   with camera and panels; nothing says so (`critic/c93_ctx_desk_running.log`, `c93_ctx_phone_running_max.log`).
3. **R93-N1 (emergentDynamics): the Soviet divisions of Austria starve from 15 September 1947** (peacetime; both codes). "The Paris treaties in force: Hungary sovereign" ends the land link
   to the Soviet zone of Austria, and the divisions there lose their supply and 20 % of their men in the first fortnight: HEAD 87k men in September to December 1947 and 10k in early 1948 (8 formations at 48° N,
   13 to 17° E, 108 days unfed; 763k and 96k on f2bd4862, where 70 stood there) (`critic/c93_hg_head_1947.log`, `c93_hg_old_1947.log`, `critic/c93_sup_1947.log`;
   `critic/shots/c93rs_1947_11-01_16_48_1200_2560x1305.png`: the Soviet stacks of 9.9k, 22.4k and 4.9k by Vienna). The `strangers` rule does not see them (they stand on land their own nation holds). **Seen better
   when:** none unfed on 1 November 1947 (`c93_boxMen.ts`), or they go home by the treaty.
4. **R93-N2 (mapVisuals): the replay leaves slivers of the wrong flag for decades** (both codes). From 8 May 1945 to 1991 the Soviet Union holds and owns 8 cells of Italy's Adriatic coast near
   Pescara, 11 of Dalmatia's coast (a Soviet division on them), 4 by Trieste, and single cells at Antwerp and Eupen: the Reich's leftovers ("and the rest under Soviet rule"); Romania 11 cells in
   Podolia and 6 by Odessa, from the same year to 1991 (`critic/scripts/c93_holders.ts`, `critic/c93_holders_head.log`, `c93_holders_old.log`; the picture above, red strips on Italy's and Dalmatia's coasts and a yellow one
   in the Ukraine). **Seen better when:** 0 such cells from 1947.
5. **Kept:** the heroes' tags' jumps while zooming (`heroPop`), the opened legend over the news on a phone on its side, R172, R192, ADR-1111.

## Run 92's cases re-run

| Run 92 case | Run 92 (`f2bd4862`) | HEAD (`17b43be8`) | Evidence |
|---|---|---|---|
| R92-B1 (1) to (4) | 21 (30), 15 (24), 20 (27), 4 (40) %; 129k to 247k; 964k, 300k, 101 of 140; almost no Germans | **fixed**: 74 (84), 68 (85), 67 (66), 55 (77) %; 432k to 539k; 2,038k, 1,456k, 135 of 140; both sides along the line | the table above |
| R92-N1 | 1 broken each | the same (R258 open) | `critic/c93_sc_*.log` |
| R92-N2 | paused, unsaid | the same (R259 open) | `critic/c93_ctx_*.log` |
| R91-N1's seven; 91415 | 0 broken; wars on days 587 and 1754 | the same | `critic/c93_n1_*.log`, `c93_n2_91415_15y.log` |
| Checkers, `landingFuzz` | 10 runs and 5 replays 0 broken; 3 of 90 | 10 and 5, 0 broken; 0 of 90 (new seeds) | Verdict |
| 20-year hashes 7019, 32019 | `608d6b5e`, `15cc29f9` | the same | `critic/c93_seed*_save.log` |
| Replay's starts | rebuilt | 54 of 54 differ (R257, by design) | `critic/c93_starts.log` |
| R219 `peaceWeek` 90441, 89401; R222's rows 89403, 55404 | as stated | the same | `critic/c93_pw_*.log`, `c93_phh.*.log` |
| R88-B1's cases | one hash; 10/10 ×2; 6/6, 5/5 | one hash `403266384`; 10/10 ×2; 6/6, 5/5 | Stability |
| I2 (70 save-and-load cases) | 0 broken | 0 broken | `critic/c93_sl_*.log` |
| Kept `heroPop 85905`, 56901, 57905, 88905 | 2 and 5; 9 and 1; 5 and 1; 6 and 9 | 2 and 2; 10 and 1; 5 and 2; 6 and 5 (zooming and panning) | `critic/c93_heroPop.*.log` |
| Bulk landing sets | 1 of 396, 0 of 153, 2 of 168 broken | the same, every file to the line | Naval |

## Design objections (none blocking, no score)

- **A held line is weighed by its cells alone** (SPEC §7.7, ADR-1189's (a), the user's). Where the line runs round pockets the timeline left behind, the Red Army mans them too:
  on 20 January 1945 2,183k of its 3,049k men stand in the north (56.5 to 64° N), round Leningrad, Estonia, Courland and Ladoga, with 129k Germans in there, and the Vistula-Oder is fought by 798k;
  on f2bd4862 527k and 2,493k. On 25 April 1945 1,716k of 3,009k (251k of 2,813k) (`critic/scripts/c93_boxMen.ts`, `critic/c93_boxMen_head.log`, `c93_boxMen_old.log`; the picture of 20 March 1945: 636k
  Soviets in one stack in the woods north of Leningrad, 92k before Berlin). 180 of the line's 338 Axis cells lie there. The battle the war ends with has a third of its army; the cure may be the timeline's (R93-B1).
- **The replay's long quiets** (SPEC §7.7: from 1942 the fronts move by their stages alone): Europe with no land fight 31 December 1941 to 17 July 1942 (198 days), 31 March to 24 August 1943 (146),
  31 December 1943 to 24 May 1944 (145), 15 September 1944 to 21 January 1945 (128); Asia 851 days from 1 September 1939 and 729 from 20 May 1942 (`critic/c93_fights_head.log`).
- **The refills at war** (ADR-615, ADR-1189: R257b frees them while the army stands under its peacetime share): Germany of February to August 1942 is short by 1.05M to 1.6M men in 204 to 213 formations, 94 to 141
  of them refillable, with 2.0k to 2.3k gold and 2.6M to 2.8M men in the pool, and a month's turn gives 3k to 28k men (`critic/c93_gr_1942.log`; the bound not traced). With R93-B1 the army does not come back.
- **The American and British armies at home** (R253, R254, the user's "not now"); **an old replay save ends its track** (by design, told); **run 88's two** (the opened legend over the news
  on a phone on its side; the ranking's toggle hidden while the legend is open); **run 90's on ADR-1145** (the peace line is silent on when): all stand as run 92 left them.

## Ideas from other games (not scored)

- **Hearts of Iron IV** puts a skull and the days left on a division without supply; here the map has no mark for an army that starves, only a "Supply 0%" in a panel nobody opens.
- A news row for an army cut off ("120,000 men are cut off east of Ladoga") would make a pocket a story instead of a loss.

## Strengths (verified)

- **R92-B1's cure is real**: coverage, men, stages and pictures all better than the last release's sim on eight seeds, and nothing outside the replay moved (five free worlds hash for hash, two 20-year worlds).
- **The same world every way it is asked**: 70 saves loaded and played on, 8 × 8 long steps, 20 page runs of a year, all at the headless hash.
