# Critic report, run 94 (focused): Batch 63 (R260, R265, R266, R249, R250, R254, R255, R267, R256), on `49b8eb0d`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `49b8eb0d496c4ea539cd9221e6b31781194c43b6`, HEAD at the start (`critic/c94_commit.txt`); the tree did not change during
  the run (`critic/c94_treewatch.log`, each minute).
- **Last report:** run 93, focused, on `17b43be8`.
- **Time:** 12:53 to about 14:35 by the machine's clock, the machine loaded with my own jobs throughout, so no time in this report is a measurement.
- **The sizes** (ADR-1141): fresh scores rest on 393 × 659, 393 × 852, 734 × 343, 852 × 393 (touch, pixel ratio 3 where a
  probe takes it) and 2560 × 1305. A probe that takes no size ran at its own 1600 × 900.
- **Left out for time:** a real background tab (as runs 89 to 93); Malta's 18 landings and run 85's nuke-seed set (as runs 92 and 93); run 91's
  lanes X, A, E, B; four of the 39 headless jobs, stopped with the report: `c90_peaceTruth` 94411 and 94441 (read as far as they got), `fewNationWars 3 85401`,
  `heldAtEnd 94311` (`critic/scripts/c94_jobsH.txt`; `trackFronts` ran on 94701 in 93701's place). Pictures taken and not looked at: Tunisia and Sicily 1943, the Caucasus, Courland, 20 March and 25 April 1945 and others not cited here. None holds a score under its bar.
- **Not run by me:** R263's `replayProof.ts` (the builder's; my figures are by my own probes), the browser suite.

### What changed since run 93

`git diff --stat 17b43be8 HEAD`: under `src/` the timeline's and the supply's rules alone: `src/sim/track.ts`, `world.ts`, `systems/movement.ts`,
`systems/supply.ts`, `nav/provinceGraph.ts`, `nav/grid.ts`, `ai/operational.ts` (three lines), `systems/{amphibious,combat,territory}.ts` (the
question's new name, `World.closed`), `src/worker/advancing.ts`; `src/shared/advances.ts` a comment; and
`data/scenarios/1938h/timeline.json`. Nothing under `src/render/`, `src/app/` or `src/ui/`.

- **R256 moved every world** (the pin 9aaa81c1 -> ea629de9), by design: no bulk set is carried, and no free world's figure can be compared hash by hash
  with run 93's. Where the same seeds were run on both codes I say so.

### Scored afresh, and why; the rest carried

| Dimension | Why |
|---|---|
| `diplomacyWarDepth`, `emergentDynamics`, `stability`, `naval`, `tanks`, `aircraft`, `aiNukes` | touched: `src/sim/`, `src/worker/`, `data/` (`emergentDynamics` also blocked by R93-B1) |
| `editorScenarios`, `statsHistory` | the rotation: of the five last fresh at run 92 the first two in order |
| `mapVisuals` 8, `godMode` 8 | **carried** from run 93 (`17b43be8`); their probes ran all the same (below), nothing new |
| `uiUxPolish` 8, `performance` 8, `semanticZoom` 8 | **carried** from run 92 (`f2bd4862`) |

### Setup

- **HEAD's build:** `critic/c94_dist` (`critic/scripts/c94_build.sh`, exit 0), on 127.0.0.1:5496, with the replay's 54 yearly starts rebuilt on HEAD
  (`c94_starts.sh`; all 54 differ from run 93's, by design); run 93's build on 5497.
- **The old code:** `git archive 17b43be8` in `critic/wtb/` (`c94_mkwtb.sh`), deleted at the end.
- **Lanes** (`c94_lane*.sh`): M, Mk, C, D, V, P, Stab, N, T, Ctx, K, L, W. Headless: `c94_long.sh`, `c94_runQ.sh` with
  `c94_jobs{E,H,N,C,D,Wait}.txt`, `c94_bulk.sh`, `c94_fixed.sh` (R93-B1's own commands), `c94_fpAll.sh`, `c94_hgAll.sh`, `c94_slq.sh`, `c94_pics.sh`.
- **New scripts:** `c94_dry.ts` (R256, off the builder's checker), `c94_away.ts`, `c94_jam.ts`, `c94_wait.ts`, `c94_jamPage.mjs` (R94-N1),
  `c94_sliverTrace.ts` (R94-N2), `c94_mass.ts`, `c94_mass2.ts` (R94-B1), `c94_rings.py` (R266), `c94_statsExplore.mjs`, `c94_statsPhone.mjs`, `c94_chartOver.mjs` (R94-N4), `c94_fixed.sh`,
  `c94_pics.sh`, `c94_srRev.sh`, `c94_mk.py`.

## Verdict

**R93-B1 is fixed**, on every case of its "Fixed when", on new seeds and on the page. **Every dimension is at its bar.** **One blocking issue, R94-B1,
by the letter of the brief:** a rule checker reports a broken rule on a new seed (`diploInvariants 94003 random`, `mass`). I traced it: the game did nothing
wrong, the checker's question is asked too late in the hour. The brief has every rule a checker reports broken blocking ("Every other rule a checker
reports broken stays blocking", ADR-914) and gives me no leave to waive it; it is as old as the rule (the same on `17b43be8`), no player can
see it, and its fix is the checker's.

**The rule checkers on new seeds:** 10 runs of five years, 9 with 0 broken: `diploInvariants` 94001, 94005 (heroes), **random 94003: 1 broken (R94-B1)**;
`worldInvariants` with its new rule set `supply` 94051, 94053 (heroes), random 94055; the war-and-peace rules on random worlds of three and two nations
(`c90_diploN.ts`) 94601, 94603 each (`critic/c94_diploinv_*.log`, `c94_wi_*.log`, `c94_diploN*_*.log`). Three more of random diplomacy to day
730 (94007, 94009, 94011): 0 broken. The replay's own checker (`c94_track.ts`, to 1991, with its new `pocket`, `lone` and the wider `strangers`) on its
seed 1938 and on 94701, 94703, 94705, 94707: 0 broken (`critic/c94_track_*.log`).

**`landingFuzz --seeds 15 --first 94101`:** 0 of 90 runs broken (`slowClick` 0 of 90; `critic/c94_landingFuzz.log`).

**The 20-year hashes of plain 1938:** 7019 `919bc3e3`, 32019 `9af7c658` (run 93's `608d6b5e`, `15cc29f9`; R256, by design)
(`critic/c94_seed7019_save.log`, `c94_seed32019_save.log`).

**Monkeys:** five on new seeds at the five supported sizes (94803, 94811, 94813, 94815, 94817; 1,020 s), three on the replay of 1944, of 1941 and a random
world (550 s): 0 page errors, none hung (`critic/c94_monkey.*.log`, `c94_mk_*.log`).

**Page errors:** 0 in 494 outputs of this run (`node critic/scripts/c94_scan.mjs`).

## Batch 63 against its claims

| Item | Claim | HEAD | Evidence |
|---|---|---|---|
| R260, R93-B1 (1), own seed | Axis hunger of 1942: at most 250k January to June, 300k the year; German 1943 and 1944 60k and 100k | **met**: 0k, 0k (GER, ITA, ROM, HUN each 0); German 2k, 22k. (1,451k, 1,977k, 234k, 282k) | `critic/c94_fx_hunger_194{2,3,4}.log`, `python critic/scripts/c94_hgRead.py` |
| (2), seeds 1, 3, 93711, 93713 | at most 400k each, January to June | **met**: 0k each; new seed 94713 0k | `critic/c94_fx_hunger_s*.log` |
| (3), the pocket on 3 January, 1 February, 1 March 1942 | at most 25 Axis formations unfed | **met**: 0, 0, 0 (9, 10 and 12 Axis formations there, fed) | `critic/c94_fx_pocket.log` |
| (4), the German army on 1 July 1942 | 1.4M | **met**: 2,211k (seeds 1 to 4, 94711: 2,202k, 2,226k, 2,172k, 2,111k, 2,164k; 94711 on 17b43be8 1,068k) | `critic/c94_fx_army.log`, `c94_fps_*.log` |
| (5), what stood | R92-B1's coverage and men, Normandy 173, Uranus 27 | **met** but Normandy 158 of 200 (accepted at 153 by the user, ADR-1199; my seed 94717 154): coverage within 100 km on 15 January, 15 June, 1 July and 1 October 1944 90, 87, 84, 95 % (Soviet 65, 57, 63, 100); Axis men near on 1 July 673k (seeds 1 to 4: 693k, 585k, 805k, 536k; 94711 603k, 94713 521k); 25 dates of 1941 to 1945 looked at; the five great stages 2,788k at the openings (2,038k), 1,647k at the dates (1,456k), 135 of 140 samples (135) | `critic/c94_fp_head_*.log`, `c94_fps_head_*.log`, `c94_tfcmp.py`, `c94_tf_head.log` |
| R257a's census since | (none) | large stages 1938 to 1954, smaller side's men at the openings: own seed 9,480k (run 93 7,205k), 93717 8,902k (7,388k), 93719 9,882k (7,948k); both engaged samples 672 (732), 666 (683), 693 (737): more men, fights a little shorter | `python critic/scripts/c94_tfAll.py`, `c94_tfYears.py` |
| R260b's other pockets | no German land off every network | every year 1938 to 1953, 1960, 1966 and 1971, all nations: no place with over 15k men of hunger but the Soviet pocket of Vyazma in 1941 (37k, in the fights) | `critic/c94_hg_head_*.log` |
| R260 on the page | the army chart, Ladoga | **met**: the German line of the chart stands at 2.0M to 2.2M until Case Blue (run 93: off a cliff to 0.95M); stacks on the line, "Supply" full; 0 errors | `critic/shots/c94chart_1941_1943-01-01_panel.png`, `c94rs_1942_03-01_37_61_1500_2560x1305.png` |
| R265 | one question of a border, none on its far side | the checker 0 on five seeds; off its `left` (loosened once more by ADR-1202), my own count of spells on a held foe's ground: 35 in 1942 and 1943, 98 in 1944 and 1945, one of 25 hours (a retreat, marching), none longer | `critic/scripts/c94_onFoe.ts`, `critic/c94_onFoe_194*.log` |
| R266 | no ring crosses itself | 0 crossings of 470 rings (three lists that "cross", events 426, 493 and 494, are the landing points of `redeploy` events, not rings) | `python critic/scripts/c94_rings.py` |
| R254 | Americans in Italy, Tunisia, the Pacific | seen: five divisions (61.5k) before Naples on 1 January 1944, 36.9k at Rome's front on 1 July, five (62.3k) on Leyte on 20 February 1945 | `critic/shots/c94rs_1944_01-01_13_41_1200_*`, `c94rs_1945_02-20_121_15_1500_*` |
| R255 | Belgium and Luxembourg at war | seen: the front line runs along both on 1 January 1945, the British (23.9k) and Canadians (9.4k) at it. (698k British stand at London: the kept objection) | `critic/shots/c94rs_1945_01-01_5_51_1200_2560x1305.png` |
| R267 | none starves at the Dongting | Japan's hunger of 1944 under 1k in every place of the box | `critic/c94_hg_head_1944.log`, `critic/shots/c94rs_1944_06-10_113_29_1500_2560x1305.png` |
| R261 | none of Austria's Soviets unfed | **met**: 11 divisions (127k) on 1 November 1947 and 1 March 1948, 0 unfed | `critic/c94_fx_austria.log` |
| R256 | strangers' losses of ten years to 0, garrisons at peace to 0 | **met** off the builder's checker, same seeds on both codes: 1938 94031 strangers 1,843k -> 0.9k men, garrisons at peace 52k -> 0; random 94035 2,682k -> 0, 73k -> 0; 94033 and random 94037 0 and 0. What it brings: R94-N1 | `critic/scripts/c94_dry.ts`, `critic/c94_dry_*.log` |

## Scores

### Diplomacy, war, alliances, puppets, revolts: **8** (scored afresh: touched; holds the blocking R94-B1, which is the checker's)
- **Checkers:** the Verdict. The one line reported is not the game's (R94-B1).
- **R219's cases:** `peaceWeek` 90441 "At peace for now" every day to the war of day 98, and 89406 (the seed that took 89401's place with R256) to that of
  day 1175: "No nation here has a reason for peace that holds: a war may yet come." (`critic/c94_pw_*.log`); 91415's two wars 1 day after a read with no reason.
- **On the page:** the peace line at five sizes (`c90_peace.mjs` 94403, 94407, 94409, 94447, 94449): exit 0, each run's end hash the headless world's,
  5 of 5 (`critic/c94_laneP.out`); R222's rows at the five sizes, 10 runs, exit 0; `fw2_forcewar` 94935, 94939, `peacebtn` at 852 × 393 and 2560 × 1305,
  `manywars`, `rg_relations` ×2, `joinseen`, `histgrep`, `warsof`, `x_few` ×2: exit 0, 0 errors (`critic/c94_laneC.out`).
- **Headless:** 33 few-nation seeds of `c90_peaceTruth`: 71 wars, 3 after a day with reasons, none within 30 days (two of the jobs partial); `c94_peaceHist` 89401 to 89406, 94481 to
  94488, 94491 to 94498: 8, 4 and 3 rows, none during a war, 0 flips back, none within 30 days before a war (`critic/c94_ph*.log`). `warOpening` on run 93's seeds: the defender ahead in
  land at day 30 in 5, 3, 2 of 27, 18, 20 (run 93: 2, 6, 2 of 21, 26, 23); 94211, 94213, 94215: 3, 2, 2 of 19, 22, 21. `c77_piles` with heroes on run 93's
  seeds: none over 4:1 (run 93 one); on new seeds four (not compared): Germany over England 2:9 on 94139 and 2:11 on 94141, Italy over Portugal 1:6 on 94147, all plain, and Germany over the Netherlands 2:9 on 94149 with heroes. `massTold` on run 93's seeds: told 52, a war after 45, 7 given up, 2 told again (run 93: 54, 42, 11, 0; a swing of a few
  on the same seeds, worlds moved); new seeds from 94611: told 55, a war after 46, 9 given up, none told twice. `firstdecl`: 52 first declarations, 0 over 6,000 km. `pragueFall 94201`: day 17. `frontArrivals`: Germany 58 % of its men at Poland's front, Poland 85 %, Japan 60 %, China 93 %.
- **Not 9:** the peace line says nothing of when (run 90's objection).

### Emergent world dynamics: **7** (scored afresh: touched and blocked; at its bar)
- **R93-B1 is fixed** (above), and the replay's East is fought by more men than at any run before: 9 to 10M at the openings of the large stages on three seeds.
- **The free worlds hold:** `c94_dry.ts`: 1.8M to 2.7M men a decade no longer die on a walk home. `c77_topArea` 93097 over 25 years: the first three by land changed 6
  times, 5 orders (run 93 9 and 7, same seed); 94097: 9 and 9. `c77_farConquests` run 93's seeds: 32.0 capitals a seed, 10.0 far (29.2, 9.8); new: 32.0, 11.2. Three
  nations 93401 to 93406: a war on 6 of 6; two 93421 to 93426 on 2 of 6 (as run 93); new: three nations 94401 to 94405 on 5 of 5 (days 61, 125, 96, 25, 1483), two 94421 to 94424 on 2 of 4. `trackFronts 94701`: 24 of 24 land fronts with both sides near, 18 engaged
  (93701 at run 93: 22 and 19). `borderLog 94099`: 19 of 19 maps alike, the record 2.70 % of the save (bar 7 %). `capitalMoves` on the two 20-year saves: 24 moves, 20 to the most-held land; four on 7019 not (Japan twice, the Netherlands, Denmark), not traced.
- **The 12-year watch on the page** (`long_watch2 94945`, heroes, 2560 × 1305, beside other lanes): 59.8 to 60 frames a second each year, the longest gap 133 ms, 3 wars in the
  row in each year, `ok []`.
- **Not 8:** what R256 leaves in plain sight, R94-N1 and R94-N2: whole armies that stand for a year or for forty where they can do nothing. Not blocking: no figure
  of either is a broken rule of a checker, and a player does not leave over them, but the world reads stuck there. **What the bar of 8 needs:** their "Seen better when".

### Stability: **8** (scored afresh: touched)
- **The page against the headless world:** `c88_sameWorldMsgs 88901 400 12`: one end hash, `709735425` (run 93's world `403266384`; R256); `pageHash 88901` 10 of 10 at
  `8ae64a01`, `1307` 10 of 10 at `35b79111`; `c88_playHash 88901 9600 6` 6 of 6 and `c88_playHash2` 5 of 5 at the headless hash of their tick (regenerated on HEAD,
  `critic/c94_headHash_88901_from9600.log`); the long step (9,600 hours, 8 loads a seed) on 94901 to 94911 plain, each load at the headless hash, and 94921, 94923 with heroes: one end hash a seed;
  `workerDeterminism 94059`: all arms `cbf62168`; the peace line's five.
- **I2, save and load** (`c94_slq.sh`): the replay of 1938, 1939, 1940, 1942, 1944, 1945, 1950, 1965: 54 cases, 0 broken; the free worlds 16 cases, 0 broken; 70 in all (`critic/c94_sl_*.log`).
- **What holds besides:** 0 page errors in every output; eight monkeys none hung; `c94_ctxLost` 11 cases, exit 0; five replays to 1991.
- **Not 9:** R92-N2 (R259 open): a running game comes back from a lost context paused, unsaid.

### Naval warfare: **8** (scored afresh: touched)
- **`landingFuzz`:** 0 of 90. **R92-N1's three cases** still broken in their one line each (R258 open); R91-N1's seven: 0 broken (`critic/c94_sc_*.log`, `c94_n1_*.log`).
- **The bulk landing sets** (due): all 717 runs ended: 1 of 396, 0 of 153, 2 of 168 broken. Nothing new is broken: the named 30041 setup 3517 one group (old), and next voyage 30041 and 31175 (old). Files that
  differ from run 93's do so because R256 moved the worlds; no count of broken runs changed.
- **Sea fights:** `seaBattles` 94061 (47 battles, 68 sinkings out of battle), 94069 (57, 22), random 94067 (40, 38); `seaBattlesLook`: 47 of 47 and 57 of 57 seen at their
  camera, 0 with no fleet to see; repulses 94071, 94073: `broken 0`.
- **On the page, new seeds, exit 0, 0 errors** (`critic/c94_laneN.out`): `lland` ×3 (Shanghai "over: 3 landed"), `lhold` (Valletta "over: 2 landed"), `turnback`
  ("cancelled: back at Tokyo, Ōsaka; the AI commands them again"), `whotold`, `lbar` ×2, `lbox` ×2, `nvpage` ×2, `seaclick`, `sb_seaballs`.
- **Not 9:** R92-N1; R94-N1 is the AI's landing on a neutral's beach.

### Tanks: **8**, Aircraft: **8** (scored afresh: touched)
- **On the page, new seeds, exit 0, 0 errors** (`critic/c94_laneT.out`): `c_battle` 94915 and 7781, `k_breakthrough 94979`, `kw_breakthrough 94923`, `kwhist`, `hero` 94425 and
  94427 (393 × 852), `heropanel`; `pl_planes 94925`, `w_wing 94927` (the followed wing's mark in every sample, `noMark` 0).
- **Heroes:** `heroCeiling 94181` 7 of 10 lives at or above the top decile, run 93's seed 93181 8 of 11 (then 3 of 3; its world is another); `heroBattle 94081` exit 0.
  `seaBattles`: 68, 22 and 38 sinkings by carriers' wings.
- **Not 9:** nothing in a battle at 25 m/px says who is winning; a wing at 60 m/px has no tag of its nation.

### AI nuclear use: **8** (scored afresh: touched)
- **On the page:** run 79's 64511 strikes as in runs 85 to 93 ("Soviet Union struck France with an atomic bomb near Paris: 183,000 civilians killed", and Clermont-Ferrand, each
  with "Go to"); this run's own saves 94511 (13 y), 7019 and 32019 (20 y): no AI strike in 400 days, `ok []`. The player's nuke on `a_god_nuke` 94917, 94927: exit 0.
- **Headless, 22 years:** `nukeIntercepts 94501`: 4 launches (bombers 0, stopped 0); `c77_nukecount` run 93's 93505: 17 launched, 17 detonated (run 93: 11, 11); 93507: 3
  launched, 1 intercepted, 2 detonated (18, 18); 94503: none; new 94505: 10 launched, 5 intercepted, 5 detonated; 94507: 16, 0, 16.
- **Not 9:** a faint spot at 600 m/px (R172).

### Editor and scenarios: **8** (scored afresh: the rotation)
- `g_editor` 94921 and, at 2560 × 1305, 94925: fleets, wings and warheads placed, saved as a scenario, started, the wars told (Poland's bombs on Berlin: "334,000 civilians
  killed"); `x_editor` 94443, 94445: a painted province, undo, redo, exported (592 kB) and loaded back with the same owners; `os2_scen`: run 26's file loads and starts; 0 errors in all five
  (`critic/c94_g_editor*.log`, `c94_x_editor*.log`, `c94_os2*.log`).
- **On the replay** the editor at 734 × 343 says before any act: "Any act here ends the replay of history. The wars it froze go on from where their fronts stand..."
  (`critic/shots/c94st_734x343_rep_editor.png`). No control out of the window at 2560 × 1305, 393 × 659 or 734 × 343 (`outside` [] in each).
- **Not 9:** on a phone on its side the panel covers half the map it edits; no undo past a load.

### Statistics and history: **8** (scored afresh: the rotation)
- **The sums agree** (`critic/scripts/c94_statsExplore.mjs`): on the replay of July 1944 History has 1,253 events and the 23 types' counts add up to 1,253 at three sizes; on a random world
  27 and 27; the ten metrics of the chart draw at 2560 × 1305 (looked at: casualties there, men at 734 × 343, casualties at 393 × 659, the army's panel of 1941 to 1943). By touch the Statistics button toggles the ranking, which opens on, and the ranking's Charts opens
  the chart (`c94_statsPhone.mjs`: 393 × 659 and 734 × 343, 0 errors); R94-N4 is what it meets at 734 × 343. The army chart tells R93-B1's cure by itself (above).
- `timeLapse` 94941 (2560 × 1305), 94945 (393 × 852, 734 × 343): the slider, steps and Escape as they were, the world paused at its tick (`critic/shots/c85tl_head_94941_2560x1305_8mid.png`:
  August 1938 in a game of February 1939, the cities and borders of that month); `tlMonths 94947`; `histPlace 94961` at 2560 × 1305 and 393 × 659: each row's "go to" lands in view (the picture of
  Bilbao with its row); 0 errors.
- **Not 9:** nothing in the charts or History marks a change of sides or a nation's army sent home, so the reader meets such steps unexplained (the Soviet line of 1941 falls by 1.2M in the chart).

### Map visuals 8, God Mode 8 (carried from run 93); UI/UX 8, performance 8, semantic zoom 8 (carried from run 92)
- No path of theirs is in the diff. Met in passing, all as before: `look` at the five sizes, `c88_sizes` 94901 and 88901, `markers` 94951 (33 to 71 marks, 0 over another by more than 30 %), `modeRow`, `deskRow`,
  `deskAttack` (`fit0`, `stale`, `covering` []); `undo2` 94211, 94213 (nuke, revolt, nation and city undone to the start hash), `q_god_tools` ×2, `h_god`, `h_godtab` at three sizes, `godpeace`, `god42`,
  `takescore`; `heroPop` (0 to 4 jumps zooming, 1 to 3 panning, 0 in 20 s of play).

## Blocking issues

### R94-B1 (diplomacyWarDepth): `diploInvariants` reports the rule `mass` broken on a world where nothing is wrong

**What is reported:** `npx tsx tools/diag/diploInvariants.ts 94003 random 1826` (the 1938 map, random diplomacy): "94003 random day 50: mass: LIT began a massing on POL with no man on its border's lands", 1 broken
(`critic/c94_diploinv_94003r.log`, `c94_dip94003_60.log`). The same on `17b43be8` (`critic/c94_dip94003_old60.log`): not a regression.

**The cause, traced** (`critic/scripts/c94_mass.ts`, `c94_mass2.ts`): at the start of the hour 1200 to 1201 Lithuania's three divisions (12,460 men each) stand on the land component 56 and Poland holds one cell of its
border, (1164, 244), beside Lithuania's points (1163, 244), (1164, 243), (1165, 244), on the same component: `borderOnLands` is true and the strategic AI begins its massing. Later in that hour the Soviet Union takes that cell. At the hour's end `massPoints` is empty, so `borderOnLands` is false, and the checker, which reads after every system of the tick (`massBreaks` in `stepChecked`), calls the massing begun with no man at the border.
No massing is told (the events of the next 20 days hold none of Lithuania's) and it is gone within days. Nothing a player can see.

**Why it is here and not below:** the brief: an issue "breaks a rule checker", and "Every other rule a checker reports broken stays blocking" (ADR-914, the user's decision, gives `slowClick` the one exception). I do not waive it. It is the
checker's question that is wrong, not the rule.

**Fix:** ask `mass` of the border as the hour opened (keep the points of each nation's neighbours, or `borderOnLands`, from the hour before; or call it broken only where the border is still there), with the case red before and none
on this seed after; the rule itself stays.

**Fixed when:** `npx tsx tools/diag/diploInvariants.ts 94003 random 1826` reads 0 broken with the rule `mass` still able to fire (its own unit case red on the code before R217), and 94001, 94005, 94007, 94009, 94011 stay 0.

## Non-blocking issues (prioritised)

1. **R94-N1 (emergentDynamics, naval): armies set down on a neutral's ground wait there, with an order across an enemy's line they never take, and now do not die of it.** Seen on 4 of 5 plain 1938 seeds over ten years
   (`critic/scripts/c94_wait.ts <seed> 10`: the marches that stood 30 days or more on the ground of a nation at peace with theirs, next step a foe's): 94031 Germany at 6° S 13° E on Portuguese Angola before the Belgian Congo, 20 divisions, 219k men
   at once, up to 354 days, the last of days 2132 to 3650; 94033 the same place, 17 divisions, 143k, 332 days, and Germany on Sweden, Poland and Soviet ground (79k, 65k); 94043 China on Siam (39k, 274 days, open) and the Dutch East Indies' divisions on
   Burma (385 days); 94041 three of 16k (37 days); 99 none. On `17b43be8` the same seeds (another course of the world from the first year) have waits of the kind, the most men at once 18k (94031), 7k (94033), 1k, 13k. `c94_wait.ts` does not measure hunger; `c94_dry.ts` does: there such men starved (the strangers of the R256 row), and R256 feeds them, so they pile up. The page:
   "20 divisions, 218.9k" under a bold arrow at Matadi on 28 July 1944, a German army of 218,900 men in a quiet corner of Africa for a year, war score 0 (`critic/shots/c94jam_94031_d2400_1200.png`), the panel "On the march", "Supply 100%"
   (`..._sel.png`). **Cause, traced** (`critic/scripts/c94_jam.ts 94031 1 25,632,758 2136 2165`): the AI's landing for the Congo comes ashore on Portugal's bank of the river beside it and its next step is a Belgian Congo cell, day after day. Read from the code, not measured: `waitsForFront` has it wait for and
   the territory system never flips (no cell of Germany's beside it), and `repatriationSystem` leaves any march alone (`if (moving && ...) return` outside the replay), so "formations on the land of a nation not of their realm march home" (SPEC §3.5) never asks it.
   More divisions are shipped in for months. The war over (day 2500), they all walk home at once: 18 to 20 German divisions from Angola over the Sahara, Egypt and Anatolia (94033: day 3000 to 3280) (`critic/c94_away_*.log`; that walk is ADR-169's, specified).
   **Seen better when:** `c94_wait.ts` reads no wait of over 60 days and no more than 30k men at once on 94031, 94033, 94041, 94043 and 99 (over ten years); a march that waits on such ground with no front of its own there is sent home or its landing is not made there.
2. **R94-N2 (emergentDynamics, mapVisuals; R262, open): the Soviet Union's slivers of the replay now hold an army.** R93-N2's red strips (on 1 November 1947, by boxes near run 93's: Dalmatia 11 cells, Pescara 3, Trieste 4, the coast from Antwerp to Zealand 1, Belgium's border 2, Carpathia 16; Romania 5 by Odessa, and a yellow strip in the Ukraine in the picture: `critic/c94_holders2.log`)
   draw home the divisions that stood in Hungary and Romania: when the Paris treaties end their occupation on 15 September 1947, the march home goes to the "nearest own cell", and a sliver is one. Own seed, divisions there: Dalmatia 0 before, 16 (173k men) from late September 1947, 27 (300k) from before 1965 to 1990; at the Iron
   Gates 8 (91k) in 1946, 13 (140k) from September 1947 to 1990 (`critic/c94_sliver_head.log`, `c94_sliverTrace.log`; the page: a stack of 173.4k on the coast of Yugoslavia, `critic/shots/c94rs_1947_11-01_16_48_1200_2560x1305.png`). On `17b43be8` own seed 1 division there
   (`c94_sliver_old.log`); seeds 1, 3, 94711 on HEAD 13, 12, 14 and seed 1 on `17b43be8` 18: an old fault, luck of the course. No rule sees it: they are fed, on their own land. **Seen better when:** R262's bar (0 such cells from 1947), and 0 divisions of the Soviet Union in the two boxes on 1 February 1948
   on the own seed and 1, 3, 94711 (`c94_sliverTrace.ts`).
3. **R94-N3 (emergentDynamics): on some seeds a stage takes a whole allied army off the map in an hour.** On 2 to 3 January 1942 the pool takes 39 Italian divisions (378k men) on 94713 and 19 (196k) on 93711 (`SEED=n npx tsx critic/scripts/c94_gone.ts none 1941-12-30 10 ITA`:
   at 56 to 60° N, 40 to 44° E; "pool +377.5k"), and 57k Romanians and as many Hungarians on 94713; the own seed 23k Romanians alone. The men are not lost (they join the pool), but the rule R260a writes the pool as the last resort "with none within reach", and the picture's Italian half of the front is gone between two
   hours with no row. Own seed and seeds 1, 2, 3, 4: none of that size. Not traced further. **Seen better when:** on 94713 under 50k men go to the pool in that hour, or a news row says so.
4. **R94-N4 (statsHistory, uiUxPolish; not a regression, the same on run 93's build): at 734 × 343 (a phone on its side with the browser's bars) the chart opened from the ranking lies under it.** 15 % of the chart, its newest dates, is covered, and its close button lies under a rank row
   (`closeUnder: "rank-row"`): `critic/scripts/c94_chartOver.mjs`, `critic/shots/c94sp_734x343_chart_men.png`, `c94co_734x343.png`. Closing the ranking by its toggle clears it; 0 % at 852 × 393, 393 × 659 and 393 × 852. **Seen better when:** `covered` 0 and `closeUnder` false at 734 × 343.
5. **R92-N1 (naval; R258, open): `slowClick` on the three named runs, unchanged** (92115 setup 3517 two groups, throughout and for 8 days; 92121 setup 15101 two groups): 1 broken each (`critic/c94_sc_*.log`). On 90 new runs: 0.
6. **R92-N2 (uiUxPolish; R259, open): after a lost WebGL context a running game comes back paused, unsaid** (`critic/c94_ctx_desk_running.log`, `c94_ctx_phone_running_max.log`).
7. **Kept:** the heroes' tags' jumps while zooming (`heroPop`), the opened legend over the news on a phone on its side, R172, R192, ADR-1111.

## Run 93's cases re-run

| Run 93 case | Run 93 (`17b43be8`) | HEAD (`49b8eb0d`) | Evidence |
|---|---|---|---|
| R93-B1 (1) to (5) | 1,451k and 1,977k; 888k, 806k, 1,314k, 1,430k; 133, 77, 77; 954k | **fixed**: 0k and 0k; 0k on each; 0, 0, 0; 2,211k; the rest as claimed but Normandy 158 (accepted) | the table above |
| R93-N1 (Austria) | 87k men of hunger in 1947 | **fixed** (R261 by R256): 0 unfed | `critic/c94_fx_austria.log` |
| R93-N2 (slivers; R262 open) | 8 + 11 + 4 + 2 Soviet cells and 17 Romanian | Pescara 3 (9 in a wider box), Dalmatia 11, Trieste 4, the Low Countries 3; Romania 5 by Odessa: not mended (R262 open; R94-N2) | `critic/c94_holders2.log` |
| R92-N1, R92-N2 | open | the same (R258, R259 open) | `critic/c94_sc_*.log`, `c94_ctx_*.log` |
| R92-B1's (1) to (4) | fixed | fixed, and better | above |
| R91-N1's seven; 91415 | 0 broken | 0 broken; two wars, each a day after a read with no reason | `critic/c94_n1_*.log`, `c94_n2_91415_15y.log` |
| Checkers, `landingFuzz` | 0 of 10 and of 5 replays; 0 of 90 | R94-B1 (1 of 10), 0 of 5 replays; 0 of 90 (new seeds) | Verdict |
| 20-year hashes 7019, 32019 | `608d6b5e`, `15cc29f9` | `919bc3e3`, `9af7c658` (R256) | `critic/c94_seed*_save.log` |
| R219 `peaceWeek` 90441, 89401 | as stated | 90441 as it was; 89401's case has moved to 89406 (ADR-1202) | `critic/c94_pw_*.log` |
| R88-B1's cases | one hash; 10/10 ×2; 6/6, 5/5 | one hash `709735425`; 10/10 ×2; 6/6, 5/5 | Stability |
| I2 | 70 cases 0 broken | 70 cases 0 broken | `critic/c94_sl_*.log` |
| Kept `heroPop` | 2 to 10 zooming, 1 to 5 panning | 0 to 4 zooming, 1 to 3 panning, 0 in play | `critic/c94_heroPop.*.log` |
| Bulk landing sets | 1 of 396, 0 of 153, 2 of 168 broken | 1 of 396, 0 of 153, 2 of 168: the same runs | Naval |

## Design objections (none blocking, no score)

- **R256's red lines** (`docs/evidence/R256/red-lines.txt`): the Soviet share of the line on 15 April 1943 beyond the seeds' spread, D-Day 188 -> 158 on the own seed. They are put to the user; my dates read the line of 1 April 1943 at 45 % (Soviet,
  within 100 km) against 64 to 69 % on the neighbouring dates, 98 % for the Axis: thin, not a hole (`critic/c94_fp_head_1943.log`).
- **The replay's long quiets, the British army at London** (698k on 1 January 1945, 24k at the front), **the refills at war**: as run 93 left them.
- **A march home of 600 days** (Angola to Germany, day 3000 to 3280 on 94033): ADR-169's, and R256 makes it whole armies instead of their remains; a player who sees 18 divisions under one flag cross Egypt and Turkey in peace sees a design at work, not a fault.
- **Run 88's two, run 90's on ADR-1145, an old replay save ends its track:** stand as run 93 left them.

## Ideas from other games (not scored)

- **Hearts of Iron IV** lets an army be "in exile" on an ally's soil and shows transit rights; here a neutral's bank of a river serves as a landing ground with no mark that its host has not been asked.
- **Europa Universalis** sends an army "stuck on foreign soil" home by a timer the player can read.

## Strengths (verified)

- **R93-B1's cure is complete**: 0 Axis hunger of 1942 on the own seed and on six others, the pocket empty of starving men, the chart's cliff gone, and the East fought by a third more men than before.
- **R256 does what it says, off its own checker**: 1.8M and 2.7M men a decade saved on the same two seeds, none lost at peace.
</content>
</invoke>
<invoke name="Bash">
<parameter name="command">cd /c/Git/Warism; cat critic/c94_slq.done 2>/dev/null; grep -ah "cases broken" critic/c94_sl_*.log; cat critic/c94_jobsH.progress | wc -l; for d in li sr nv; do ls critic/c94_$d | grep -v tmp | wc -l; done; python critic/scripts/c94_bulkcmp.py | grep broken | cut -c1-260; tail -n 2 critic/c94_ph2_88901_9600_5.log | cut -c1-200; node critic/scripts/c90_phCmp.mjs critic/c94_headHash_88901_from9600.log critic/c94_ph2_88901_9600_5.log | tail -1; date; cat critic/c94_fx_pocket.log | cut -c1-150; grep -c . critic/c94_hg_head_1944.log; grep "JAP" critic/c94_hg_head_1944.log | grep hunger | head -3 | cut -c1-120; grep -a "cells" critic/c94_holders_c93starts.log | head -9; cut -c1-200 critic/c94_holders_c93starts.log