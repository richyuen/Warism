# Critic report, run 92 (focused): R223 to R253 (Batches 59 to 61), on `f2bd4862`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `f2bd4862c99728c477bcf5a9b651d3f9554756c4`, HEAD at the start (`critic/c92_commit.txt`).
- **Last report:** run 91, focused, on `4f5c5427`.
- **Time:** 13:22 to 15:37 by the machine's clock.
- **The sizes** (ADR-1141): fresh scores rest on 393 × 659, 393 × 852, 734 × 343, 852 × 393 (touch, pixel ratio 3 where a
  probe takes it) and 2560 × 1305. A probe that takes no size ran at its own 1600 × 900 (said where it matters).
- **Left out for time:** a real background tab (as runs 89 to 91); Malta's 18 landings on the page and run 85's nuke-seed
  set; the 12-year watch under the run's load (the performance chain has its own, alone); R240's case, which has no way to
  it on the page (its own entry says so).
- **Faults of mine, mended:** the first headless runner (`c92_runH.sh`) was stopped by me at 14:11 and replaced
  by `c92_runH2.sh`, which claims each line once, so `critic/c92_jobsH.done` was written early and is no proof; every
  job's own log is. `c85_g_editor.mjs` rewrote the tracked `critic/c85_critic_standoff.warsim-scenario` at
  13:57 as in runs 90 and 91 (restored to HEAD's bytes at the end, no diff).

### What changed since run 91

`git diff --stat 4f5c5427 HEAD`: 92 files of code, data, tools and tests (10,779 lines in). Batch 59 (R223 the `slowClick`
checker, R224 massing, ADR-1150), ADR-1151 and 1153 (a lost WebGL context), 1152 (a phone's map at no more than two
device pixels a CSS pixel, no kept frame), 1154 (the ball look builds no figures). Batch 60 (R225 to R234: speed "with no
rule changed"). Batch 61 (R235 to R253, R251, R252: what the user saw of the replay): the movement arrows (who is
advancing is judged in the worker, `src/worker/advancing.ts`), the timeline's holds (`src/sim/systems/movement.ts`,
`src/sim/track.ts`, `src/sim/wars.ts`, `src/sim/ai/operational.ts`, `invasion.ts`, `production.ts`, `amphibious.ts`) and
1,350 lines of `data/scenarios/1938h/timeline.json`.

- **Batches 60 and 61 leave plain 1938's course as it was, to the hour:** the 20-year hashes are 7019 `608d6b5e` and 32019
  `15cc29f9` on HEAD and on `21b070eb` (R224's end, before Batch 60; a worktree) alike (`critic/c92_seed7019_save.log`,
  `c92_seed32019_save.log`; `c92_wt_7019.log`, `c92_wt_32019.log`). Against run 91's `fda52a36` and `61762049` the change is
  R224's alone.
- The sim changed under `src/sim/systems/` and `src/sim/ai/`, so no bulk set of run 91's report is carried (ADR-917, ADR-959): each of
  them ran (Malta's landings on the page, left out there too, are left out again).

### Scored afresh, and why: all fourteen

| Dimension | Why |
|---|---|
| `diplomacyWarDepth`, `emergentDynamics`, `stability`, `naval`, `tanks`, `aircraft`, `aiNukes` | touched: `src/sim/`, `data/`, `src/worker/` |
| `mapVisuals`, `semanticZoom` | touched: `src/render/units/moveArrows.ts`, `src/app/MapView.ts` |
| `uiUxPolish`, `statsHistory`, `godMode`, `editorScenarios` | touched: `src/app/game.tsx` (and `uiUxPolish` by `src/app/`) |
| `performance` | the rotation: the one dimension the diff does not touch (ADR-1138, ADR-1147; `semanticZoom`, the longest without a fresh score, is touched) |

### Setup

- **HEAD's build:** `critic/c92_dist` (`sh critic/scripts/c92_build.sh`, build exit 0), served on 127.0.0.1:5492 with the
  54 yearly starts of the replay rebuilt on HEAD (`sh critic/scripts/c92_starts.sh`); run 91's build, `critic/c91_dist`
  with its own starts, on 5493 for pairs.
- **The code before the batches:** a worktree `critic/wt` at `21b070eb` (its `node_modules` a link, unlinked before it went)
  and plain copies by `git archive` in `critic/wtb/<commit>` for the bisect.
- **Lanes** (`critic/scripts/c92_lane*.sh` by `c92_groups.sh`, each sourcing `c92_r.sh`; copies of run 91's on new seeds
  92xxx): M monkeys, Mk monkeys on replay and random pages (new), C God Mode and diplomacy, V map visuals, D editor,
  scenarios and stats, N naval, T tanks, aircraft and nukes, P the peace line, Ctx the lost WebGL context (new), Stab
  stability, and run 91's named cases X, A, L, E, B. Headless: `c92_long.sh` (every-run jobs), `c92_jobsH.txt`
  (`c92_runH.sh`, `c92_runH2.sh`), `c92_jobsN.txt`, `c92_bulk.sh`; `c92_chainPerf.sh` alone at the end.
- **New scripts:** `c92_frontPresence.ts` (who stands on the replay's Eastern Front), `c92_bisect.sh`, `c92_fpSeeds.sh`,
  `c92_gerArmy.ts`, `c92_gerRefill.ts`, `c92_tfcmp.py` (the builder's census, two codes), `c92_replayShots.mjs`,
  `c92_fights.ts`, `c92_replayDump.ts`, `c92_vAfter.ts` (R251 off the builder's tool), `c92_saveload.ts` with `c92_slq.sh`
  (I2: R252a), `c92_track.ts` (the replay's checker on other seeds), `c92_arrowTruth.ts` (R235, R241), `c92_ctxLost.mjs`,
  `c92_shotT3.mjs`, `c92_closeHash.mjs` with `c92_headHash.ts`, `c92_oldSave.ts`, `c92_maxLatency.mjs`,
  `c92_replayFps.mjs`, `c92_monkeyUrl.mjs`, `c92_abl236.sh` (R236's clause taken out), `c92_free44.mjs`, `c92_bulkRev.sh`,
  `c92_indClassic.mjs`, `c92_assemble.py`, `c92_json.py`.
- **At the end:** both preview servers and every browser and job of mine stopped (nothing listens on 5492 or 5493); the worktree's `node_modules` link
  removed first, then the worktree by `git worktree remove` (its only untracked files, four copies of my probes, deleted before); `critic/wtb`
  deleted (`c92_bisect.sh` and `c92_abl236.sh` make it again); the repo's own `node_modules` whole; of tracked files only this report and
  its JSON differ from HEAD. Ten untracked pictures under `docs/evidence/` are older than this run.

## Verdict

**One blocking issue, R92-B1** (`emergentDynamics` 8 → 7, at its bar; every other dimension at its bar): in the replay every
player sees, the Eastern Front of 1943 to 1945 has almost no Germans on it, and the builder's own census of its stages
reads half the men at the stages' openings (964k for 1,950k) and under a third at their dates (300k for
1,049k) of what it read before Batch 60. Run 91's R91-N1 and R91-N2 are fixed on their own cases.

**The rule checkers on new seeds:** 10 runs of five years, 0 broken: `diploInvariants` 92001, 92005 (heroes), random
92003; `worldInvariants` 92051, 92053 (heroes), random 92055; the war-and-peace rules on random worlds of three and two
nations (`c90_diploN.ts`) 92601 and 92603 each (`critic/c92_diploinv_*.log`, `c92_wi_*.log`, `c92_diploN*_*.log`). And the
replay's own checker (`c92_track.ts`, to 1991) on its seed 1938 and on 92701, 92703, 92705, 92707: 0 broken, no line
(`critic/c92_track_*.log`).

**`landingFuzz --seeds 15 --first 92101`:** 3 of 90 runs broken, every one `slowClick` (under 5 of 90, so not blocking:
ADR-914); R92-N1 (`critic/c92_landingFuzz.log`).

**The 20-year hashes of plain 1938:** 7019 `608d6b5e`, 32019 `15cc29f9` (run 91's `fda52a36`, `61762049`: R224's change, above).

**Monkeys:** five on new seeds at the five supported sizes (92803, 92811, 92813, 92815, 92817; 1,020 s in all) and three on
pages of their own: the replay of 1944 at 2560 × 1305 (200 s), of 1941 at 393 × 852 (200 s), a random world at 852 × 393
(150 s): 0 page errors, none hung (`critic/c92_monkey.*.log`, `critic/c92_mk_*.log`).

**Page errors:** 0 in 605 outputs of this run (`node critic/scripts/c92_scan.mjs`).

## Batches 59 to 61 against their claims

What I re-measured off the builder's own tools where I could (a probe of mine, or the same case on both codes):

| Item | Claim | HEAD | Evidence |
|---|---|---|---|
| R223 (R91-N1) | the seven named landing runs 0 broken | **met**: 27037, 31103 ×2, 31153, 31157, 31165 and 90103, 0 broken each; 3 of 90 on new seeds (R92-N1) | `critic/c92_n1_*.log` |
| R224 (R91-N2, ADR-1150) | 91415 goes to war or says why | **met**: wars on days 587 and 1754; reasons from day 1890 on 3,585 of 4,938 peace days (run 91: none in 5,475) | `critic/c92_n2_91415_15y.log` |
| ADR-1151, 1153 (a lost WebGL context) | the page comes back where it stood | **met** on 12 cases at all sizes (running, at Max, booting, in the editor, God, History, Relations, zoomed to 30 m/px, twice): 4 to 5 s, camera and panels kept, 0 errors. It comes back **paused**, unsaid (R92-N2) | `critic/c92_ctx_*.log`, `critic/shots/c92ctx_*` |
| ADR-1152 (a phone's map) | two device pixels a CSS pixel, the screenshot whole | **met**: the game's own picture 1179 × 2556 at 393 × 852, not black, F2 on the desk too | `critic/c92_st_*.json` |
| ADR-1154 (balls draw no figures) | 0 figures in the ball look, Classic as before | **met**: balls 0; Classic 4,935, 7,061 and 792 figures at 15 m/px and back, eight switches while time runs, 0 errors | `critic/c92_st_*.json` |
| Batch 60 (R225 to R228) | no rule changed, bit for bit | **met**: 20-year hashes as `21b070eb`'s (above) | `critic/c92_wt_*.log` |
| R227 (fire records for drawn views alone) | looking moves nothing | **met**: the page closely watched at Max ends at the headless hash on 1938 92911 (2483482246) and on the replay of 1941 (3438461696) | `critic/c92_ch_a.log`, `c92_ch_b.log` |
| R235, R241 to R244c (the arrows) | a bold arrow is an advance | **met**: free 92905: of 1,046 advances of 6 h or more 57 % see their cell taken in 72 h, one in 1,046 stood a week with nothing taken near; replay 1941 69 % of 531, none. Bold arrows on the pages of the Eastern Front: 28 May 1944 32 (run 91's build) → 3, 1 July 35 → 5, 26 August 17 → 2, 10 January 1945 in the West 25 → 0, where the thinner front (R92-B1) also counts. A march still flickers between advance and not (5.7 and 10.3 a 100 formation-days) | `critic/c92_at_92905.log`, `c92_at_r1941.log` |
| R236 to R240, R243 (who stands at a held front) | none stands a week with one order over it | the checker is clean (above); **but R92-B1 begins at R236's commit** | `critic/c92_fpb_*.log` |
| R246a, R252 (Arctic and Normandy armies) | gone, and marched up | **met** by sight: no British or American pile in the Arctic in 1942; on 10 January 1945 American stacks of 92k, 32k and 28k on the Moselle and the Rhine before Germans, none there on run 91's build | `critic/shots/c92rs_1945_01-10_7_50_1500_2560x1305.png`, `critic/shots/old/` |
| R251 | the armies of 8 May 1945 home with their men, fed | **met** off the builder's tool: on 15 June 1945 the USA's 15 formations at 111 to 114 % of their men, SOV and ENG 100 %, 0 on foreign ground, 0 unfed | `critic/c92_va_head.log` |
| R252a (I2: a replay saved and loaded goes on as it was) | the same hash | **met** on 70 cases: the replay at 1938, 1939, 1940, 1942, 1944, 1945, 1950 and 1965, 1938 with heroes from day 900 and 2500, a random world; 10, 30, 60 and 120 days each, 0 broken | `critic/c92_sl_*.log` |

## Scores

### Map visuals and readability: **8** (scored afresh: touched)
- **Every tier at the five sizes, new seeds, 0 errors** (`look` 92901 at 2560 × 1305 on days 45, 180 and 400; 92903 at
  393 × 852, 92907 at 852 × 393, 92909 at 734 × 343, 92911 at 393 × 659). Europe at 3,000 m/px on 10 February 1939 at
  2560 × 1305: the names on their land, counts on flags, the heroes' plates, the war row, the legend and the news clear of
  each other (`critic/shots/c85look_92901_2560x1305_d400_3eur3000.png`); a front of dozens of divisions at 250 m/px on 1 July
  1938, each with its tag on a leader line, two bold arrows (`critic/shots/c85look_92901_2560x1305_d180_f0_250m.png`);
  Germany on the upright phone, news, row and bars whole (`critic/shots/c85phone_92903_393x852_d240_3eur3000.png`).
- **The page's boxes in the map modes at the five sizes** (`c88_sizes` 92901, 88903, 88901; `critic/c92_sz_*.log`): 0 errors,
  `outs` [] in every state; the covers are the ones SPEC allows and run 88 named (the opened legend over the news, and the
  opened ranking over the row's end, on a phone on its side).
- **Run 86's own cases:** `modeRow` 85901 and 84901, `deskAttack` 92907, 88907: `fit0` [], `stale` [], `covering` [] in every mode, 0 errors (`critic/c92_mr_*.log`,
  `c92_da_*.log`).
- **The arrows are judged** (R235 and its children): in a free war (92905) 57 % of the advances drawn for 6 hours or more see their cell fall
  within three days, and 69 % of the cells taken had one near in the day before; in the replay 69 % of 531 (table above). The bold
  arrows on the Eastern Front's pictures fall from 35 to 5 (1 July 1944), but the front itself is thinner on HEAD (R92-B1), so the count is
  no measure of the rule.
- **The ball look, the Classic look and the game's own screenshot** at the supported sizes: `c92_shotT3` ×3, exit 0 (table).
- **Not 9:** kept: the heroes' plates over labels (ADR-1111; "Sovetsky Soyuz" over the Bosporus in the picture above); the
  AI's bomb as a faint spot (R172).

### Diplomacy, war, alliances, puppets, revolts: **8** (scored afresh: touched)
- **Run 91's R91-N2 is fixed on its own case** (table above); R219's cases hold: `peaceWeek` 90441 "At peace for now" every
  day to the war of day 98, 89401 to that of day 1603 (`critic/c92_pw_90441.log`, `critic/c92_pw_89401.log`); on the 24 seeds of
  ADR-1148's AT 62 wars, 0 within 30 days of a day with reasons, 1 after one (as run 91; `FILES="c92_pt3b_* c92_pt2c_* c92_pt3c_*"
  bash critic/scripts/c92_peaceWars.sh`).
- **New seeds, the line's honesty** (`c90_peaceTruth.ts` on 3-nation 92411 to 92418 and 2-nation 92441 to 92448, ten years): 28 wars,
  two after a day with reasons (92413's 136 days on, and one 1,206 on), none within 30 days; every read and unread hash the same
  (`FILES="c92_pt3n_* c92_pt2n_*" bash critic/scripts/c92_peaceWars.sh`).
- **On the page:** the peace line at five sizes (`c90_peace.mjs` 92403, 92407, 92409, 92447, 92449): exit 0, each run's end
  hash the headless world's at its hour, 5 of 5 (`critic/c92_laneP.out`).
- **Checkers:** 10 runs on new seeds, 0 broken (Verdict).
- **Headless, new seeds:** `warOpening` 92211, 92213, 92215 over three years: 137 wars; the defender ahead in land at day 30 in 3, 0
  and 2 of 23, 22 and 17 (`critic/c92_warOpening.log`; run 91's seeds: 4, 2, 0 of 29, 24, 22; new seeds, not compared). `c77_firstdecl` on
  ten seeds: 57 first declarations in 60 days, 0 over 6,000 km. `c77_piles` at day 365: one war over 4:1 on five plain seeds (ITA
  vs POR 1:5 on 92147), two on five with heroes (ITA vs FRA 2:9 on 92151, ITA vs TUR 1:5 on 92157). `pragueFall 92201`: Prague on day 14.
  `c77_massTold` on three seeds: told 55, a war after 52, given up 3 (`critic/c92_massTold.log`). `frontArrivals` at day 60: Germany 64 % of
  its men at the Polish front, Japan 67 % at China's, China 93 % at Japan's (`critic/c92_fa_922*.log`).
- **On the page, new seeds, all exit 0 with 0 errors** (`critic/c92_laneC.out`): `fw2_forcewar` 92935 and 92939, `peacebtn`
  92217 at 852 × 393 and 2560 × 1305 ("5 February 1938 Germany made peace with Poland"), `manywars 92219` at 393 × 852,
  `rg_relations` 92929 at 2560 × 1305 and 92931 at 393 × 852, `joinseen 92427`, `histgrep` and `warsof` 92309; `c88_relSaid
  88905 400`: `cut` [] at all five sizes (`critic/c92_rs_88905_400.log`).
- **Not 9:** the line still says nothing of when (run 90's design objection, kept by ADR-1148).

### Emergent world dynamics: 8 → **7** (scored afresh; at its bar; holds the blocking R92-B1)
- **Why it moves:** R92-B1 (below), shown on both codes with the same seeds and dates: the replay of 1943 to 1945, the part
  of it the CHANGELOG sells by its battles, has on 1 July 1944 20 % of its Eastern Front's Axis cells with an Axis formation within 100 km
  where the code before Batch 60 has 65 %, and 5 German formations within 200 km of the line for 82. The free worlds, which are most of what is scored here, hold:
- **Few-nation worlds** (`fewNationWars`): three nations 92401 to 92406 a war on 6 of 6 (first days 66 to 757); two nations 92421 to 92426 on 3 of
  6 (days 153, 1224, 3245; run 91's seeds: 5 of 6 and 2 of 6; new seeds, not compared); run 90's 89401 to 89406 still 5 of 6, 85401 a war on
  day 110, as run 91 (`critic/c92_few*.log`).
- **`c77_topArea 92097`, 25 years:** the first three by land changed 11 times, 10 orders (run 91's seed: 5 and 6; new seed, not compared)
  (`critic/c92_toparea_92097.log`). **`c77_farConquests`**, five seeds, two years: 27.4 capitals taken a seed, 8.8 far (run 91: 28.2, 9.8).
- **`borderLog 92099`, 20 years:** 19 of 19 yearly maps alike after replay, the record 2.47 % of the save (bar 7 %). **`capitalMoves`** on the two
  20-year saves: 7 moves, 7 on the most-held land of 7 possible. **`heldAtEnd 92311`:** 0 held lines at the track's end.
- **The 12-year watch, alone** (`long_watch2 92945`, heroes on): 59.7 to 60 fps each year, the longest gap between frames 83 ms, 2 or 3 wars in the
  row in each of the 12 years, `ok []` (`critic/c92_lw_92945_alone.log`; run 91: 59.8 to 60.1, 83 ms).
- **Not 8:** R92-B1. **What would earn 8 again:** its "Fixed when".

### God Mode: **8** (scored afresh: touched)
- **New seeds, exit 0 with 0 errors** (`critic/c92_*` logs): `a_god_nuke` 92917 and 92927, `q_god_tools` 92919 and 92923,
  `undo2` 92211 and 92213 (nuke, revolt, nation and city each undone to the start hash), `fw2_forcewar` 92935 and 92939,
  `h_god`; `h_godtab` at 393 × 852, 393 × 659 and 852 × 393 ("Any God Mode act ends the replay of history" told before the
  act, the track's end told after it).
- **The replay on starts rebuilt on HEAD:** `godpeace 1942 JAP 'United States'`, `god42 1942 92542`, `takescore 1942 GER 240`:
  exit 0, `errors` [].
- **Not 9:** as runs 90 and 91 (R172's ring; the phone's God toolbar two rows of the upright view).

### Editor and scenarios: **8** (scored afresh: touched)
- `g_editor` 92921 and 92925 (at 2560 × 1305), `x_editor` 92443 and 92445, `os2_scen` on run 26's standoff scenario: exit 0
  with 0 errors. `g_editor 92921` ends with the editor's Poland sending bombers against Berlin, stopped and told ("13 February
  1938 Poland's bomber carrying a warhead was stopped short of its target near Berlin: no burst").
- **Scenarios:** the replay loaded at eight years, the random world, plain 1938 and the saves of runs 79, 89 and 91 all load
  and go on (`c92_oldSave.ts`); an old replay save ends its track with its row, by design.
- **Not 9:** as run 91.

### Stats and history: **8** (scored afresh: touched)
- **R222 on the page** (`critic/c92_phh_*.json`): "1 January 1938 The world is at peace: none outmatches another" (89403) at
  2560 × 1305, 393 × 852, 734 × 343, 852 × 393; "2 April 1938 The world is at peace: rivals too far over the sea" (55404) at
  2560 × 1305 and 393 × 659; new worlds 92403 and 92405 ("for now": no row), 92443 (at war: 69 rows), 92445 ("none outmatches
  another"): 10 runs, nothing cut, exit 0.
- `timeLapse` 92941 at 2560 × 1305 and 92945 at 393 × 852 and 734 × 343, `tlMonths 92947` (0 months unlike), `histPlace 92961` at
  2560 × 1305 and 393 × 659, `saveload_page 92937` (same), `x_continue 92415` (same): exit 0 with `errors` [].
- `c92_peaceHist.ts` on 89401 to 89406, 92481 to 92488 and 92491 to 92498, ten years: 12 PeaceHeld rows on 22 seeds, none during a war, none
  flipping back, none within 30 days before a war (`critic/c92_ph*.log`).
- **Not 9:** a world "at peace for now" holds no row.

### UI/UX and polish: **8** (scored afresh: touched)
- **At the five sizes:** History's peace row, the peace line, the lost context's return, the movement arrows and the time-lapse
  (above); nothing cut, nothing out of the view.
- **Run 90's and run 88's named UI cases:** `c88_sizes 88903` 0 errors, `c88_relSaid 88905 400` `cut` [] at all sizes; lanes A and B
  (runs 86's and 87's cases) exit 0 (9 of 9 and 18 of 18; `critic/c92_laneA.out`, `c92_laneB.out`), and lanes X, L and E (5, 3 and 34
  of 34) with `heroPop`, `deathTitle`, `bannerRank`, `bannerFlip`, `bannerLoad`, `rotate`, `phoneRow`, `phoneToDesk`.
- **The lost WebGL context:** the page comes back in 4 to 5 s with its panels; R92-N2: a running game comes back paused, and
  nothing says so.
- **Not 9:** kept: the opened legend over the news on a phone on its side; a panel over the news on a phone.

### Performance: **8** (scored afresh: the rotation)
- **The run:** `sh critic/scripts/c92_chainPerf.sh`, from 14:57:57 to 15:25:42, with no other job of mine running (every lane, the
  bulk sets and the headless jobs ended; only the two preview servers; the machine's load 1 to 3 % at the start). Every stage
  exits 0 (`critic/c92_pf.status`).
- **The tick of seed 99 over five years:** plain 1.665 ms mean, hash `242be86c` (`critic/c92_tick99.log`; run 91: 1.808 ms, the
  same hash); with heroes 1.636 ms, `95b922e2` (`critic/c92_tick99h.log`; 1.695 ms, the same hash). The same worlds, one run each,
  not paired: 8 % and 3.5 % faster, within what a sequential pair drifts.
- **Frames at 2560 × 1305 at 7019's year-20 battle spot, 3,000 to 30 m/px in both looks** (`node critic/scripts/c86_pfsum.mjs`):

  | World | Least mean fps | Least 4-s sample | Highest p95 | Worst frame | Run 91 |
  |---|---|---|---|---|---|
  | Plain, HEAD's own year-20 save | no formation engaged at load: no battle spot (as run 91; `critic/c92_pf_lookfps_w.log`) | | | | the same |
  | Plain, run 89's year-20 save loaded on HEAD | 59.7 | 58.8 | 17.9 ms | 119 ms | 59.6; 18.3; 130 |
  | With heroes (run 79's save), twice | **59.7 and 59.6** | **58.8 and 58.8** | 18.1 ms | 125 and 127 ms | 59.7 and 59.6; 58.9 and 58.8; 18.1; 123 and 120 |

  - R220's bar (58.5 a sample) holds at its spot, 1,200 m/px classic: `[60, 60, 59.1]` and `[60.1, 60, 58.8]`; the least of the other cells is
    120 m/px classic, 58.8 in both (`critic/c92_pf_lookfps_wh.log`, `c92_pf_lookfps_wh2.log`, `c92_pf_lookfps_w89save.log`).
- **`lookFps 7019`** on HEAD's year-20 save: forced 58.8 to 60 frames/s over the 40 samples of its tiers, p95 at most 18.1 ms, a draw of
  0.8 to 2.7 ms, the longest 5.5 (`critic/c92_lookfps.log`; run 91: 58.8 to 60, 0.8 to 2.9, 19.1).
- **The individual tier:** `c85_x_indfps 64111` draws no figure since ADR-1154 (its look is the balls'; 60 fps, `critic/c92_xi.log`), so I ran it in
  the Classic look (`c92_indClassic.mjs 64111`, `critic/c92_xic.log`): **10,854 figures at 60 fps** at 28 m/px, p95 16.7 ms, worst 17 ms (run 91's count and
  its 60 fps); 12 m/px at Max, with none drawn, 59.6 fps and a worst frame of 67 ms (run 91's 67).
- **The replay** (new): 1942 at Max from 26,131 to 30 m/px, standing and panning: the browser's frames 59.2 a second at least and the map's draws 55
  (both at 30 m/px), p95 at most 18.9 ms, up to 13,549 elements, up to 1,666 ticks in 4 s, the worst frame 111 ms at 30 m/px; 1944 at ×7 (96 hours a second) 60
  to 60.2 fps (draws 59.9), p95 at most 18.1, worst 24 ms (`critic/c92_rf_r42max.log`, `c92_rf_r44x.log`).
- **Max answers at once** (R226; `c92_maxLatency.mjs`): at the desk over 30 pauses the bar reads "Paused" 12 ms after the click (worst 14), the last
  tick lands 29 ms after it (worst 146; 12 ticks, worst 24), the wheel answers in 66 ms (worst 219), 60 fps at 296 ticks/s, no long task; on the
  393 × 852 phone over 15: 15 ms (18), 32 ms (99), 60 fps at 320 ticks/s. Run 91's build at the desk: 12 (13), 29 (62; 8 ticks, 18), 65 (189),
  60.2 fps at 221 ticks/s: a third more ticks a second at the same frames (`critic/c92_ml_desk.log`, `c92_ml_phone.log`, `c92_ml_desk_old.log`).
- **Touch (`tm_touch`):** 59.6 fps with 352 ticks/s and nothing selected, 60.0 with 523 and one selected (`critic/c92_tm_touch.alone.log`;
  run 91: 59.5 with 255).
- **The 12-year watch on the page alone at 2560 × 1305** (`long_watch2 92945`, heroes on): 59.7 to 60 fps each year, longest gap 83 ms
  (`critic/c92_lw_92945_alone.log`).
- **Run 79's 7019 year-20 save** loads and runs a year at 1.692 ms a tick, ending at `916c1563` (run 91's; 1.804 ms). **The time-lapse of
  20 years** plays with `errors` [] (`critic/c92_loadold_7019.log`, `c92_tm_lapse20.log`).
- **Not 9:** the worst single frame at the battle spot is still 119 to 127 ms at Max (7 to 8 frames missed), and of 30 pauses the worst lands
  its last tick 146 ms after the click (62 ms on run 91's build).

### Stability: **8** (scored afresh: touched)
- **The page against the headless world:** 
  - `c88_sameWorldMsgs 88901 400 12`: one end hash, `403266384` (run 91's) (`critic/c92_swm_88901_400_12.log`).
  - `pageHash 88901` against the headless year hash `41707ffc`: 10 of 10; `pageHash 1307`: 10 of 10 at `865dd99c`
    (`critic/c92_pageHash_88901.log`, `c92_pageHash_1307.log`).
  - `c88_playHash 88901 9600 6`: 6 of 6, and `c88_playHash2` 5 of 5, at the headless hash of their tick (`node
    critic/scripts/c90_phCmp.mjs critic/c90_headHash_88901_from9600.log critic/c92_ph_88901_9600_6.log`; the probe's own "0 of 6" reads
    run 88's stale file, as runs 90 and 91 said).
  - The long step (`c89_longStep`, one step of 9,600 hours, 8 loads a seed) on six new plain seeds 92901 to 92911 and two with heroes
    92921, 92923: one end hash a seed, each plain one the headless hash (`critic/c92_ls_head_9600.log`,
    `c92_ls_head_heroes_9600.log`, `c92_headHash_929*.log`).
  - `workerDeterminism 92059 4380 24`: all arms `eac598fa` (`critic/c92_wd_92059.log`).
  - The peace line's reads: 5 of 5 page runs at the headless hash, and 40 headless seeds read daily end where unread ones do.
  - The replay: the checker's five seeds to 1991 clean; 70 save-and-load cases (table above); the page's replay of 1941 at the
    headless hash.
- **What holds besides:** 0 page errors in every output; eight monkeys, 1,570 s, none hung; `c92_ctxLost` 12 of 12; `saveload_page
  92937` and `x_continue 92415` exit 0; 10 checker runs, 5 replay checker runs to 1991, 70 save-and-load cases (I2), 90
  `landingFuzz` runs; looking closely moves nothing (two hashes, table above).
- **Not 9:** as run 91 (no player route to R88-B1's old fault ruled out; one seed pins it).

### Semantic zoom to unit level: **8** (scored afresh: touched, `src/app/MapView.ts`, `src/render/`)
- **`look` at the five sizes** shows a mark at every tier, 14,000 to 30 m/px (above); `sb_seaballs`, `w_wing 92927` and `pl_planes`
  (a mark at every tier in both looks) and `c_battle` (Classic figures at 25 m/px: 7781 and 92915) exit 0, 0 errors.
- **The ball look at T3 builds no figures, the Classic look 792 to 7,061**; eight switches while time runs change nothing
  else (`critic/c92_st_*.json`).
- **The kept case** `heroPop 85905 300`: 2 jumps zooming, 5 panning and 5 in play (run 91: 12 and 11; the count moves with the
  probe's timing: `heroPop 88905` 6 and 9, 56901 9 and 1, 57905 5 and 1, `critic/c92_heroPop.*.log`).
- **Not 9:** the heroes' tags' jumps while zooming (kept).

### Naval warfare: **8** (scored afresh: touched)
- **`landingFuzz` on 15 new seeds:** 3 of 90 broken, `slowClick` each (R92-N1), under ADR-914's 5. **R91-N1's seven cases:** 0
  broken.
- **The bulk landing sets, in full** (due: the sim changed): 
  - The 396 named `landingInvariants` setups (as run 91's files): 1 broken (30041 setup 3517 one group, "t729's click of 366 not ashore
    after 13.0 days, its best way 5.9": old, as runs 90 and 91; run 91's 27037 is fixed by R223); 278 the same to the line, 118 differ, 112
    of them in the `slowClick` lines alone (R223) and six in a landing's days (26033, 27047 ×2, 27053, 27057, 29039; 0 broken).
  - Stuck-return: 0 broken of 153 (run 91: 1, 27037), 152 the same. Next voyage: 2 of 168 (30041 and 31175, setup 3517 one group, both
    of run 91's six; its other four, R91-N1's, fixed), 164 the same.
  - `bash critic/scripts/c92_bulk.sh`, `c92_bulkRev.sh`, `c92_bulkcmp.sh`; `critic/c92_bulkcmp.log`.
- **Sea fights of three new worlds** (`seaBattles` 92061: 70 battles and 47 sinkings out of battle; 92069: 30 and 8; random 92067: 53 and 84);
  `seaBattlesLook`: 70 of 70 and 30 of 30 seen at their camera, 0 with no fleet to see (7 and 2 with one side alone)
  (`critic/c92_sbl_*.log`). **Repulses** (`c77_repulse` 92071, 92073): `broken 0`.
- **On the page, new seeds, all exit 0 with 0 errors** (`critic/c92_laneN.out`): `lland` ×3 (Norwich: "the transports of their
  landing were sunk, and no others can come to their port: the landing is over"; Bremerhaven and Shanghai landed), `lhold 92905`
  (Valletta, "at sea: under attack by United Kingdom, held up" to the probe's end at 200 hours), `turnback 92901` ("cancelled:
  back at Tokyo, Ōsaka; the AI commands them again"), `whotold 92215`, `lbar 92221` at 393 × 852 and 734 × 343, `lbox 92223` at
  852 × 393 and 2560 × 1305 ("at sea: lands in about 3 days", then 2), `nvpage` ×2, `seaclick 92913`, `sb_seaballs`.
- **Not 9:** a held-up landing still says nothing of how long (`lhold`); R92-N1.

### Tanks: **8** (scored afresh: touched)
- **On the page at 2560 × 1305, heroes on, new seeds, exit 0 with 0 errors** (`critic/c92_laneT.out`): `c_battle 92915` and
  7781, `k_breakthrough 92979`, `kw_breakthrough 92923` ("God opened a breakthrough for Germany near Berlin"), `kwhist 92951` (told
  in History and its CSV), `hero` 92425 and 92427 (393 × 852), `heropanel 92929`.
- **Heroes headless:** `heroBattle 92081` and `heroCeiling 92181`: "17 of 23 lives at or above the top decile" (run 91's seed: 7 of 14; new seeds,
  not compared) (`critic/c92_heroCeiling3_92181.log`).
- **Not 9:** nothing in a battle at 25 m/px says which side is winning; heroes' lives under the decile.

### Aircraft: **8** (scored afresh: touched)
- `pl_planes 92925 GER POL` at 2560 × 1305: a mark at every tier from 3,000 to 25 m/px in both looks; `w_wing 92927`: the
  followed wing's mark kept at 3,000 m/px on 58 of 58 samples, the camera on it. Exit 0, 0 errors.
- `seaBattles`: 47, 8 and 84 sinkings out of battle by carriers' wings.
- **Not 9:** a wing at 60 m/px has no tag saying whose it is (as runs 90 and 91).

### AI nuclear use: **8** (scored afresh: touched)
- **Headless, 22 years:** `nukeIntercepts 92501`: 5 launches, 0 stopped; `c77_nukecount` 92503: 8 launched, 8 detonated; 92505: 12 and 12; 92507: 8
  launched, 1 intercepted, 7 detonated (`critic/c92_nukeIntercepts_92501.log`, `critic/c92_nc_*.log`; run 91's seeds: 0, 0, 0 and 3; new
  seeds, not compared). 1938's course is R224's, and the hashes above are equal before and after Batches 60 and 61.
- **On the page:** run 79's 64511 year-13 save strikes as in runs 85 to 91 ("Soviet Union struck France with an atomic bomb near
  Brive: 0 civilians killed; 18,471 men and 73 guns lost", "Go to"). This run's saves of 7019, 32019 (year 20) and 92511 (year
  13): no strike in 400 days, `ok []` (`critic/c92_an_ainuke.*.log`).
- **Not 9:** as run 91 (a faint spot at 600 m/px; the page case rests on one old save).

## Blocking issues

### R92-B1 (emergentDynamics): in the replay the Eastern Front is hardly manned from 1943, and by the summer of 1944 has almost no Germans on it: the claimed battles of 1943 to 1945 have one army

**It blocks as "contradicts a claimed feature"** (and not as "a player would quit"): "**Armies on the replay's fronts.** Stalingrad,
Normandy and the other great battles are fought by armies standing on them" (CHANGELOG, release-2026-11-13), after the user's
decision that "the armies stand on the fronts at each stage and fight there" (ADR-958, which named run 63's objection, stages that move
fronts "with no armies there", as what to cure). The page plays one replay, its own seed 1938: every player sees this run. The "before" below is the
last release's sim: `release-2026-11-20` to `21b070eb` changed no file under `src/sim`, `data` or `public/data`.

**Not what SPEC specifies.** I object to neither R236 nor R253 as rules, nor to the holds. SPEC §7.7 says of an army that waits at home
"what a stage needs the timeline sets down", and on Germany's side of the Eastern stages after Stalingrad it sets down nothing (its `forces`
from 1942: 14 German divisions at Stalingrad on 24 October 1942, 8 in Normandy on 1 April 1944, and Soviet ones at Moscow, 20 to 30 a time,
to May 1944); ADR-958's "middle ground" lets a stage move the line where the armies cannot, and did not ask for a line with no army on it: the same stages read 134 of 140 samples engaged two
batches ago. The batches' records read the East by engaged samples alone (ADR-1183: Bagration 210 and the Vistula 201 of 224 over eight
seeds, at R248c's course; HEAD's own seed 14 and 19 of 28), never by men or by how much of the line is held.

**What a player sees** (the same hours on run 91's build and on HEAD, 2560 × 1305, 3,000 m/px; left run 91, right HEAD):
- 28 May 1944, in the window of "Leningrad freed, Ukraine, Odessa, the Crimea" (`critic/shots/c92_east_pair_28may1944.png`): run 91's
  build has Soviet stacks at ten places from Leningrad to the Crimea, four German marks (9k to 37k) by them and German arrows the
  length of the line; HEAD has two Soviet stacks at its middle (1.33M and 892k), a German mark of 500 men by Lake Ladoga and no
  other on the line.
- 26 August 1944, two days into the window of "Bagration and Lvov-Sandomierz; Romania" (`c92_east_pair_26aug1944.png`): run 91's build has
  Soviet stacks at six places, German marks of 18k, 19k and 6k and the arrows of both sides; HEAD has no German mark between the
  Baltic and Romania, and the Soviets in two stacks (1.41M and 606k). 1 July between them the same (`c92_east_pair_1jul1944.png`: 1.28M and
  647k, no German mark; run 91's build 54k Germans before 392k Soviets at Pskov).
- 20 March 1945 (`critic/shots/c92rs_1945_03-20_20_52_3000_2560x1305.png`, run 91's build `critic/shots/old/c92rs_old_1945_03-20_20_52_3000.png`):
  run 91's build has 966k Soviets on the Oder before Berlin and 33k Germans in the city; HEAD has the Oder empty, no mark at Berlin,
  and 1.16M and 1.04M Soviets in Silesia. (The West is the other way about, R252: 164k Americans on the Rhine on HEAD, none on run 91's.)
(A "+1" beside a stack is another nation's men under it; the counts below are the headless world's. The game says of the replay: "the
same world every game, with no seed or option to choose".)

**The line's coverage** (`c92_frontPresence.ts`: share of the front's Axis cells with an Axis formation within 100 km, and with a
Soviet one in brackets; formations and men within 200 km of it). HEAD's starts rebuilt on HEAD, the code before Batch 60
(`21b070eb`) on run 91's:

| Own seed (what players see) | Before | HEAD |
|---|---|---|
| 1 July 1942 | 59 (48) %, Axis 268 formations 1,738k | 35 (36) %, 331 and 2,586k |
| 1 July 1943 | 62 (65) %, 208 and 800k | 39 (41) %, 161 and 409k |
| 15 January 1944 | 64 (62) %, 109 and 500k | **21 (30) %, 40 and 160k** |
| 15 June 1944 | 67 (65) %, 105 and 441k | **15 (24) %, 22 and 111k (5 German)** |
| 1 July 1944 | 65 (60) %, 97 and 429k (82 German) | **20 (27) %, 21 and 99k (5 German)** |
| 1 October 1944 | 49 (81) %, 55 and 268k | **4 (40) %, 4 and 22k** |
| 1 March 1945 | 30 (57) %, 53 and 270k | 10 (64) %, 22 and 91k |
| the mean of 24 dates, January 1942 to April 1945 | 56 (59) % | 27 (38) % |

(`critic/c92_fp_wt_*.log`, `critic/c92_fp_head_*.log`.) **Not the own seed's luck**: the replay's other seeds, from 1938 on both codes
(`bash critic/scripts/c92_fpSeeds.sh 1 2 3 4`, `critic/c92_fps_*.log`), on 1 July 1944, Axis (Soviet) coverage and Axis men within
200 km: before → HEAD: own 65 (60) %, 429k → 20 (27) %, 99k; seed 1 51 (54) %, 476k → 19 (27) %, 129k; seed 2
53 (67) %, 410k → 37 (24) %, 181k; seed 3 45 (47) %, 469k → 36 (35) %, 156k; seed 4 62 (73) %, 435k → 45 (44) %, 247k. Lower on
every seed, 444k to 162k men in the mean, German formations near the line 82, 86, 84, 77, 85 → 5, 14, 57, 39, 31; the own seed, the
one that is played, is the worst of the five.

**The builder's own census** (`tools/diag/trackFronts.ts`, own seed, HEAD `critic/c92_tf_head.json`, before `critic/c92_tf_wt.json`;
`python critic/scripts/c92_tfcmp.py`, `critic/c92_tfcmp.log`): the five great Eastern stages of June 1943 to January 1945, the weaker
side within 120 km at the window's opening and left at the date, and the samples with both in a fight, of 28:

| Stage (its date) | Opening: before → HEAD | At its date | Both engaged |
|---|---|---|---|
| Kursk, Orel, Kharkov (31 August 1943) | 504k → 290k | 264k → 107k | 27 → 27 |
| Smolensk, the Dnieper, Kiev (31 December 1943) | 388k → 268k | 193k → 45k | 27 → 26 |
| Leningrad, Ukraine, the Crimea (31 May 1944) | 474k → 110k | 294k → 25k | 27 → 15 |
| Bagration, Lvov, Romania (31 August 1944, 2,598 cells) | 369k → **46k** | 148k in 44 formations → **6k in 3, against 2.0M** | 27 → 14 |
| The Vistula to the Oder (31 January 1945) | 215k → 250k | 150k → 117k | 26 → 19 |
| all five | 1,950k → 964k | 1,049k → 300k | 134 → 101 of 140 |

ADR-970's own measure (the smaller side near at the large Eastern stages of 1942 to 1945, at their dates) was 1.22M before
R66c and 3.24M after it, 2.76M before Batch 60 and is 1.94M now. **Said against it:** the user's bar (ADR-969) counts fronts, not
men, and it passes: 19 of 24 large land fronts with both sides near, 14 engaged (18 of 23 and 9 before). The 1942 stages are no
worse than before (Uranus 27 of 28 samples against 5). "Near" is met by the 6k men of three formations; that is why the bar sees
nothing.

**The German army behind it** (`c92_gerArmy.ts`, `critic/c92_ga_head.log`, `c92_ga_wt.log`): 2,053k men in June 1941 (1,742k
before), 519k on 1 January 1943 (612k), 319k on 1 July 1943 (608k), **128k in 34 formations on 1 January 1944 (429k in 98)**,
226k in 34 on 1 July 1944 (464k in 100), with 4.0 to 4.2M men in the pool and 13,000 gold idle. It goes in three months: December
1942 −502k and 73 formations, March 1943 −243k and 58, December 1943 −183k and 47 (before −286k, −162k and −152k). It is not rebuilt:
refills keep back three months' income in wartime (`economic.ts` `refill`, `RESERVE_MONTHS`; ADR-615's rule, Design objections), so 1 June 1943 finds 123
of 124 formations short of 1,067k men, 116 of them refillable, 13.1k gold of which 11.0k is held back, and 0 to 37k men a month given
(`c92_gerRefill.ts`; the same rule on both codes).

**Where it began.** The same seed on the commits of Batch 61, from 1938 (`bash critic/scripts/c92_bisect.sh`, `critic/c92_fpb_*.log`),
1 July 1944, Axis (Soviet) coverage: 65 (60) % on `21b070eb`, R235 `a550761c` and R238 `3b47a2ab`, the same course; **50 (21) %
on R236 `d184c065`** (15 January 1944: 64 (62) → 37 (32) %), and on every commit since: 62 (36), 54 (46), 40 (30), 38 (45), 36 (24),
31 (37), 34 (31), 20 (27). R236 (ADR-1163) closed the ground of a foe whose front the track holds to every way of the holders'
(`passageOf`, `src/sim/systems/movement.ts:137`). With that one clause taken out of HEAD (`sh critic/scripts/c92_abl236.sh`,
`critic/c92_fpb_abl236.log`) the own seed reads 1 July 1942 80 (73) % with 87 Axis formations (HEAD 35 (36) % with 331), 1 July 1943 59 (53) %
(39 (41)), 15 January 1944 57 (54) % with 72 German formations (21 (30) %, 26) and 1 July 1944 41 (51) % with 53 (20 (27) % with 5; before
65 (60) % with 82). **A lead, not a cause:** the ablated world is its own course (Germany's army is 401k by 1 July 1942 there), and I did
not trace the marches. The reading it suggests: since R236 a march along a held front whose way crosses the bulge goes round or is
refused, so the formations stand where the last stage set them down, in stacks, and a window that opens on a stack takes the stack
(above). What lowers it again after R248c (the engaged samples) was not bisected.

**Fix:** trace what the planners' orders along a frozen front meet since R236 (a way round by their own side's land that
`passageOf` refuses, or a march never ordered), so that a front the timeline freezes is manned along its length again; or set the armies of
the Eastern stages down as Normandy's are (`forces`, `kept` to their stage). And give the census a bar that counts men (the weaker
side's at the large Eastern stages), as ADR-970's measure did. Why Germany's army never grows back is the refills' reserve (ADR-615; Design
objections), and is asked of no fix here.
**Fixed when:** (1) on starts rebuilt on the mended code (`sh critic/scripts/c92_starts.sh`), `npx tsx critic/scripts/c92_frontPresence.ts critic/c92_starts
1944 01-15,06-15,07-01,10-01` reads on the own seed Axis and Soviet coverage of at least 50 (50) % at the first three dates and 40 (60) % at
the last (before: 64 (62), 67 (65), 65 (60), 49 (81); HEAD: 21 (30), 15 (24), 20 (27), 4 (40)); (2) on seeds 1 to 4 at least 350k Axis men stand
within 200 km of the line on 1 July 1944 (before 476k, 410k, 469k, 435k; HEAD 129k, 181k, 156k, 247k; `bash critic/scripts/c92_bisect.sh
f2bd4862 21b070eb` makes the two code copies `c92_fpSeeds.sh` reads, then `bash critic/scripts/c92_fpSeeds.sh 1 2 3 4`); (3) `npx tsx
tools/diag/trackFronts.ts 1938 1943-06-01 1945-02-01` reads the five stages above with at least 1.8M at the openings, 0.9M at the dates
and 130 of 140 samples (compare `python critic/scripts/c92_tfcmp.py`); (4) the pages of the pictures show both sides along the line from
the Baltic to Romania as on run 91's build (`BASE=http://127.0.0.1:<port> node critic/scripts/c92_replayShots.mjs 1944 2560x1305
"05-28@31,49,3000;07-01@27,54,3000;08-26@25,53,3000"`; 1945: `"01-10@7,50,1500;03-20@20,52,3000"`); and the batch's own
gains stay (D-Day, Uranus, 19 of 24 fronts near, the checker's six seeds, R236's `stand`).

## Non-blocking issues (prioritised)

1. **R92-N1 (naval): `slowClick` on 3 of 90 new `landingFuzz` runs** (ADR-914: under 5, not blocking; HEAD with R223's checker).
   92115 setup 3517 two groups, orders throughout: "t573's click of 366 not ashore after 13.9 days, its best way 6.9" (ashore after
   23.3 days, 16.4 over its best way, the worst of the run); 92115 setup 3517 two groups, orders for 8 days: "t48's click of 367
   not ashore after 12.6 days, its best way 5.6"; 92121 setup 15101 two groups: "t779's click of 270,271,272,273 not ashore after
   9.5 days, its best way 2.4" (`npx tsx tools/diag/landingInvariants.ts 92115 3517 120 92115 30,90 2`, `... 92115 30 2 8`,
   `... 92121 15101 120 92121 30,90 2`; `critic/c92_sc_92115_a.log`, `c92_sc_92115_b.log`, `c92_sc_92121.log`). Run 91: 0 of 90 on its
   seeds. **Seen better when:** the voyage of each named (held up, re-clicked or sailed round) and the three end with 0 broken
   with R223's rule as it is.
2. **R92-N2 (uiUxPolish): after a lost WebGL context a running game comes back paused, and nothing says so.** On all sizes: a phone at
   Max and a desk at ×5 (the speed a game opens at) each come back in 4 to 5 s with the camera and the panels where they were, the top bar reading "Paused"
   (`critic/c92_ctx_phone_running_max.log`, `c92_ctx_desk_running.log`; `critic/shots/c92ctx_phone_running_max_after.png`). The pause
   itself is sensible (a phone's tab was in the background); the player meets a still world with no word why. **Seen better
   when:** a line in the news or by the bar says the picture was lost and the game paused, or the game goes on as it was.
3. **Kept:** the heroes' tags' jumps while zooming (`heroPop`), the opened legend over the news on a phone on its side, R172, R192,
   ADR-1111.

## Run 91's cases re-run

| Run 91 case | Run 91 (`4f5c5427`) | HEAD (`f2bd4862`) | Evidence |
|---|---|---|---|
| R91-N1: 27037, 31103 ×2, 31153, 31165, 31157 and 90103 (`slowClick`) | 1 broken (five named cases), 90103 0 | **fixed** (R223): 0 broken on all seven | `critic/c92_n1_*.log` |
| R91-N2: random 91415, 15 years | no war, no reason, "for now" 5,475 days | **fixed** (R224): wars on days 587 and 1754; a reason on 3,585 of 4,938 peace days from day 1890 | `critic/c92_n2_91415_15y.log` |
| Run 90's and 91's checkers, `landingFuzz` | 10 runs 0 broken; 0 of 90 | 10 runs 0 broken, 5 replay runs 0 broken; 3 of 90 (R92-N1; new seeds) | Verdict |
| 20-year hashes 7019, 32019 | `fda52a36`, `61762049` | `608d6b5e`, `15cc29f9` (R224; `21b070eb` the same) | `critic/c92_seed*_save.log`, `c92_wt_*.log` |
| Replay's starts | 54 of 54 the same bytes as run 90 | 54 of 54 differ (Batch 61's course), by design | `critic/c92_starts.log` |
| R219 `peaceWeek` 90441, 89401; the 24 seeds | "for now" to the war; 0 of 62 within 30 days | the same (62 wars, 0 within 30 days, 1 after a reason) | `critic/c92_pw_*.log` |
| R222's History rows 89403, 55404 | rows at five sizes | the same; none on 92403 and 92405 ("for now"), one on 92445 | `critic/c92_phh_*.json` |
| R88-B1's cases (`sameWorldMsgs`, `pageHash` ×2, `playHash` ×2) | one hash; 10/10; 6/6 | one hash `403266384`; 10/10, 10/10; 6/6 and 5/5 | Stability |
| `fewNationWars 3 89401 6 10`; 85401 | 5 of 6; day 110 | 5 of 6; day 110 | `critic/c92_few3_89401.log`, `c92_few3_85401.log` |
| Run 91's lanes X, A, L, E, B (runs 86 to 89's cases) | exit 0 | exit 0 (5, 9, 3, 34 and 18 cases) | `critic/c92_lane{X,A,L,E,B}.out` |
| Kept `heroPop 85905` | 12 zooming, 11 panning | 2 and 5 (the count moves with the probe's timing) | `critic/c92_heroPop.85905_300_head.log` |
| Bulk landing sets | all; R91-N1 | all: 1 of 396, 0 of 153, 2 of 168 broken, each of them old; R91-N1's named ones fixed | Naval |
| Performance chain | tick 1.808 ms `242be86c`; heroes least sample 58.8 | tick 1.665 ms `242be86c`; heroes least sample 58.8 | Performance |

## Design objections (none blocking, no score)

- **The replay's long quiets** (SPEC §7.7: from 1942 the fronts move by their stages alone): months with no land fight anywhere:
  31 March to 24 August 1943 (146 days), 31 December 1943 to 18 May 1944 (139), 15 September 1944 to 24 January 1945 (131), and in Asia
  851 days from 1 September 1939 to 30 December 1941 (`critic/c92_fights_head.log`; the same before). For a watched war, half of 1943
  and 1944 is still frames.
- **The American and British armies at home** (R253, R254, the user's "not now"): 111 of 155 American formations, 1.3M men, in one
  stack at Washington on 1 January 1945, 66 of 78 British at London. It is told by no line.
- **The refills' three-month reserve at war** (ADR-615 left it to the refills as "rules of their own" when it freed a warring nation's orders of it; SPEC
  §3.7 names a warship's price alone, and the code's comment still says "under what bounds a new order"). Germany, the replay's 1 June 1943: 124
  formations, 123 short by 1,067k men, 116 refillable, 13.1k gold of which 11.0k is kept back (3 months of 3.7k), 3.7M men in the pool; the month's
  turns give 0 to 37k men (`critic/scripts/c92_gerRefill.ts`). In the **free game from 1944** (`BASE=... node critic/scripts/c92_free44.mjs 1944 GER,SOV
  0,30,60,120,180`, `critic/c92_free44_head.log`, `c92_free44_old.log`) Germany's army goes from 103k to 30k in 8 formations in 120 days on HEAD (400k to 22k
  in 13 on run 91's build) with 11.4k (12.5k) gold and 4.0M (4.2M) men unused to the 180th day. A nation sits on gold and men while its army is
  skeletons, and it is why the replay's Germany never grows back (R92-B1); both codes alike, and a plain 1938 nation at war was not read.
- **An old replay save ends its track** (by design, told: "History's course ended: the game was saved with another timeline"): every
  release that edits the timeline ends every kept replay game.
- **Run 88's two** (the opened legend over the news on a phone on its side; the ranking's toggle hidden while the legend is open) and
  **run 90's on ADR-1145** (the peace line is silent on when) stand.

## Ideas from other games (not scored)

- **Hearts of Iron IV** shows a front's balance as a number on the line; the replay's fronts would tell at a glance which are manned.
- **Ages of Conflict** lets a small custom world start with a set aggression (as runs 89 to 91 said).
- A "to the next battle" jump (the director has the flight) would carry a viewer over the replay's quiet months (above).

## Strengths (verified)

- **Batch 61's cures hold off the builder's own tools**: an army fed and home with its men at the surrender (100 % of the SOV's and ENG's,
  0 unfed), no pile in the Arctic, American stacks on the Rhine,
  and a replay that is the same world after a save and a load (70 of 70).
- **Batch 60's speed-ups moved nothing**: two 20-year worlds are the hours they were, and looking closely at 60 m/px while Max runs
  leaves the world at the headless hash (two cases).
