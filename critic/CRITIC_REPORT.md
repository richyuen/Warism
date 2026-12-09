# Critic report, run 96 (focused): Batches 64 to 68, on `b433ef42`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `b433ef429bcfc5fa1a0a34069e1dbdb320f5d3f8` (`critic/c96_commit.txt`), HEAD at the start; `git diff --stat HEAD -- src data public tools index.html package.json` empty (only
  tracked evidence PNGs modified in the tree), so `critic/c96_dist` is HEAD's build.
- **Last report:** run 95, focused, on `330f9149`.
- **Provenance.** A first attempt of this run (same commit) stopped on a rate limit at about 00:25. Its background jobs, started 23:27 by `critic/scripts/c96_prep.sh`, `c96_chainGo.sh` and `c96_all.sh`,
  kept running and their outputs were on disk. I adopted them: every `c96_*` figure below comes from those jobs or from my own probes (`c96_cueUnder.mjs`, `c96_zoomTiers.mjs`, `c96_holdSpace.mjs`,
  `c96_os3_scen.mjs`). Some inherited file names carry run 95's seed numbers (`c96_diploinv_95001.log` is seed 96001, `c96_lw_95945_alone.log` seed 96945); the seeds below are read from the commands.
- **The performance chain ran alone:** 23:36:50 to 00:12:31, the machine's load 1 % before it (`critic/c96_pf_loadbefore.txt`); no other `c96_` output was written in that window but the chain's own;
  pinned to the performance cores (`c96_chainGo.sh`). The tick of seed 99 was taken twice (start and end of the chain): 1.866 and 1.846 ms, the same hash.
- **The sizes** (ADR-1141): 393 × 659, 393 × 852, 734 × 343, 852 × 393 (touch, pixel ratio 3) and 2560 × 1305. Figures at 1280 × 800 and 1600 × 900 (some inherited probes) are non-blocking only.
- **What changed since run 95:** 80 commits, 77 files under `src`, `data`, `tools` (R258 to R328: Batches 64 to 68: the three starts on the title, countryballs and a battle on the title, captions,
  alerts for the played nation, front orders, breakthrough corridors, hero vehicles, God Mode's Set down, sound and music made in code, R262, R269, R270).
- **Scored afresh, and why:** every dimension. `src/sim/` (`systems/`, `ai/`, `tick.ts`) touches `diplomacyWarDepth`, `emergentDynamics`, `stability`, `naval`, `tanks`, `aircraft`, `aiNukes`; `src/render/`
  and `src/app/MapView.ts` touch `mapVisuals`, `semanticZoom`; `src/app/style.css`, `App.tsx`, `hud.ts`, `game.tsx`, `src/ui/i18n/` touch `uiUxPolish`, `statsHistory`, `godMode`, `editorScenarios`;
  `performance` by the rotation (the only dimension left once the touched are set aside).
- **Not carried:** the sim changed under `src/sim/systems`, `ai`, `tick.ts` and the 20-year hashes moved, so neither "sim unchanged" nor "plain 1938 unchanged" applies: the bulk sets were due.
- **Left out for time / broken probes:** most of the stuck-return and next-voyage bulk sets, part of the headless queue and seven older lanes ("Not finished" below). Inherited probes that open the old title (`title-scenario-1938`, `title-scenario-file` with no Advanced first) failed on
  Batch 65's title: `c85_look` (lane V's every-tier look), `c85_g_editor`'s load step, `c85_os2_scen`. I replaced the look with `c96_zoomTiers.mjs` and the load with `c96_os3_scen.mjs`. A probe broken by a
  renamed path is not a game defect.

## Verdict

**No blocking issue.** Every run-95 non-blocking issue with a bar is met on the same seeds (R94-N1, R94-N2, R94-N3, R94-N4, R95-N1, R95-N3, R92-N1, R92-N2). One new defect at a supported size:
the "Play a nation" start's first instructions are hidden under the nation panel on a phone held sideways (R96-N1). `uiUxPolish` 7 (at its bar) for it; `emergentDynamics` 8 (up from 7).

- **The rule checkers on new seeds, five years each:** `diploInvariants` 96001 (1938), 96003 (random), 96005 (heroes); `worldInvariants` 96051, 96053 (heroes), 96055 (random); the war-and-peace rules on worlds
  of three and two nations (`c90_diploN.ts`) 96601, 96603 each: 10 runs, **0 broken** (`critic/c96_diploinv_*.log`, `c96_wi_*.log`, `c96_diploN*.log`).
  Nine more `diploInvariants` runs to day 1826: run 94's seeds 94001, 94003, 94005 (heroes), 94007, 94009, 94011 (random) and new 96007, 96009 (random), 96011 (random, heroes): **0 broken** (`critic/c96_dip_*.log`).
- **`landingFuzz --seeds 15 --first 96101`:** **0 of 90** broken, `slowClick` 0 of 90 (`critic/c96_landingFuzz.log`).
- **The 20-year hashes of plain 1938:** 7019 `404cf8f2`, 32019 `389dee99` (run 95: `919bc3e3`, `9af7c658`; the sim changed, the pin of seed 99 moved with it: year 1 `8d1bdbdc`, in
  `tests/sweep/baselineHash.test.ts`) (`critic/c96_seed7019_save.log`, `c96_seed32019_save.log`).
- **Monkeys:** five at the five supported sizes (96803, 96811, 96813, 96815, 96817, heroes, DPR 3), the replay of 1944 (96821, 2560 × 1305) and of 1941 (96823, 393 × 852), a random world (96825, 852 × 393):
  8 runs, **0 page errors**, none hung, every world still ticking at the end (`critic/c96_monkey.*.log`, `c96_mk_*.log`).
- **Page errors:** 0 in 360 outputs (`node critic/scripts/c96_scan.mjs`). Two `ERR_NO_BUFFER_SPACE` resource loads at 734 × 343 under the run's full load (a Windows socket limit), not reproduced.

## Scores

### UI/UX and polish: **7** (afresh; touched). Run 95: 8.
- **R96-N1, new: on a phone held sideways the first cue of "Play a nation" is drawn under the nation panel.** The title's Play start opens the game paused with the played nation's panel open and the three
  lines that say what to do ("This nation is yours... Tap one of your armies, then tap where it should go. The world is paused. Press Resume..."). At 852 × 393 and 734 × 343 the panel (z-index 3, later in the
  page) covers the cue's text; only a cut "Got it" shows at its right (`critic/shots/c96title_852x393_playBRA_t3.png`, `_t15.png`: still hidden after 15 s; my own probe at both sizes and with Germany:
  `critic/shots/c96cue_852x393_BRA.png`, `c96cue_734x343_BRA.png`, `critic/c96_cue_*.json`: cue box 249,90 354 × 115 inside the panel 7,46 544 × 267). Upright (393 × 659, 393 × 852) and on the desk the cue is
  on top (`critic/shots/c96title_393x659_playPOL_t3.png`). It is shown once per player and closes on Got it or the first Resume (`FirstCue.tsx`): a player who starts sideways and presses the visible Resume loses it for good. Not blocking: no SPEC line or AT (R278's) claims the cue at these sizes, Got it shows, and the game is playable; it is the new start's first screen on two supported sizes. **What the bar needs:** in
  `c96_cueUnder.mjs 852 393 touch BRA` and `734 343 touch BRA` the cue's three lines drawn whole on top (a screenshot), or placed outside the panel.
- **Fixed on the same cases:** R95-N1 (the replay's God tab at 734 × 343 now shows "Place at once" and its first row without scrolling: `critic/shots/c95gp_rep_734x343_b.png`, panel content 1,647 px under
  172; `critic/c96_godPanel_rep734.log`); R95-N3 (the bottom bar's rows 28 px high at 393 × 659: `critic/c96_godToggle_393.log`); R94-N4 (the chart from the ranking covered 0 % at every size:
  `critic/c96_chartOver.log`).
- **The title (R278, R287, R300, R301, R321b) at the five sizes** (`critic/scripts/c96_title.mjs`, 13 runs; the 734 × 343 watch run, first stopped by the run's load before the title showed, run again: `critic/c96_title_734x343_watch.json`): 0 errors, no sideways scroll; the battle moves; each start opens what it says (Watch: the replay
  running from 1940; Play: the nation taken, paused, at its capital; random: running with captions, none under another element). Seen: `critic/shots/c96title_393x659_playPOL_title.png`,
  `c96title_852x393_playBRA_picked.png`. The year picker 70 × 28 and the other-nation picker 28 high. The Watch card's map at 852 × 393 is cropped to a band with Europe's north and North America cut off.
- **The walk** (`c95_uiWalk.mjs`, 9 walks at the five sizes, the replay and a random world): 0 errors, no control outside the window (`critic/c96_ui_*.log`).
- **Alerts of the played nation (R281, R323):** "Germany declared war on Poland | Show | Resume | ×" at every size; at 734 × 343 its text wraps to four lines in 56 px beside the buttons but is whole
  (`critic/shots/c96feat_96305_734x343_GER_C_alert.png`). Show moves the camera to Germany's side of the war (1062, 292 at 78 to 110 m/px; the front's centre 1117, 273) (`c96_feat_*.json` C).
- **Settings (R307, R308):** the three volumes set to 25 % and the three switches off are kept in storage (`warsim.volume`, `musicVolume`, `soundVolume`, `cues`, `uiSounds`, `battleSounds`) and read back by the title's page after Main menu (`sound2` 0.25 each); Main menu asks Leave / Stay and the title then offers the saved game's Continue (`critic/c96_feat_96301_2560x1305_GER.json` G). **A held Space is one press (R322):** held 1.5 s
  with key repeats, paused went true to false once and stayed; two presses toggled twice (`critic/c96_holdSpace.json`).
- **Not 8:** R96-N1; the breakthrough corridor on a phone is a dashed box with no word on a tap (the tap opens the nation's panel; the legend is folded) (`critic/shots/c96sheet_cor.png`).

### Performance: **8** (afresh; the rotation)
- **The tick of seed 99, five years, pinned:** 1.866 and 1.846 ms, hash `824a2886`; year 1 2.478 ms (budget 2.4, SPEC §tick; run 95 2.676) (`critic/c96_tick99.log`, `c96_tick99b.log`). Run 95's 1.560 was on
  another course of the world (the sim changed; years 2 and 3 here flip 25 to 28k cells against 8 to 28k): not compared. With heroes 1.753 ms (run 95: 2.106) (`c96_tick99h.log`).
- **Frames at 2560 × 1305 at a battle spot, 3,000 to 30 m/px, both looks** (`node critic/scripts/c86_pfsum.mjs critic/c96_pf_lookfps_*.log`): least mean 59.6 / 59.6 / 59.7 / 59.7 frames a second (plain run 94 save,
  heroes twice, run 89 save), highest p95 18.7 ms, worst frame 117 to 132 ms (run 95: 59.6 to 59.7; 18.4; 117 to 126). The heroes' spot has 45 formations engaged.
- **`lookFps 7019`:** forced 58.8 frames a second at least, p95 18 ms (`critic/c96_lookfps.log`). **The individual tier** (Classic, 64111): 10,854 figures at 60 (`c96_xic.log`). **Touch:** 59.6 fps at 360 ticks/s, 60.0 at
  432 with one selected (`c96_tm_touch.alone.log`).
- **The replay** 1942 at Max and 1944, 26,131 to 30 m/px standing and panning: 59 frames a second at least, p95 at most 18.3 ms, worst 104 ms once at 30 m/px (`critic/c96_rf_*.log`).
- **Max answers:** desk "Paused" after 12 ms (worst 14), the last tick 29 ms after the click (worst 144), 60 fps at 306 ticks/s; phone 15 ms, 33, 60 fps at 312 (`critic/c96_ml_*.log`; run 95's 373 and 380 were on
  other seeds: new seeds, not compared).
- **The sound's cost (new, R297 to R327):** the same world at Max over a land fight, 60 s with the music and every cue playing, against every volume at 0, and again: 60.0 to 60.1 frames a second in each
  second but one (59.6) in all three arms, 477 to 480 ticks/s each, the heap 73 to 84 MB (`critic/c96_mf_a_96947.json`). Hidden 8 s: 0 notes, 0 cues (R320).
- **The 12-year watch at 2560 × 1305 alone** (96945, heroes): 59.8 to 60 fps each year, longest gap 83 ms (`critic/c96_lw_95945_alone.log`).
- **Not 9:** the year-1 tick of seed 99 over its 2.4 ms budget; one frame over 100 ms in a few samples, as every run.

### Map visuals: **8** (afresh; touched)
- **My own tiers** (`critic/scripts/c96_zoomTiers.mjs`; the inherited look lane broke on the new title): the largest fight of 96971 after 120 days (37 engaged, Soviet Union against Romania) at 14,000 to 10 m/px in
  both looks at 2560 × 1305 (`critic/shots/c96sheet_zt_desk.png`), and 96973 after 200 days at 393 × 852 (`c96sheet_zt_phone.png`): names, fronts' glow, occupied hatching and counters read at each tier; 0 errors.
- **Corridors (R286, R293):** on the desk the dashed box, the tooltip "Poland's breakthrough: 10 days left" and the legend's line, gone at the end (`critic/c96_cor_96321_2560x1305.json`, shots
  `c96cor_96321_*`); flags no longer drawn as a corridor's line.
- **Not 9:** the corridor unexplained on a phone; a hero's counter name over a faint copy of the stack's figure under it at 2,500 m/px (`critic/shots/c96sheet_hero.png`, Yamato).

### Semantic zoom: **8** (afresh; touched)
- **Hero vehicles (R288a to c, R290, R291):** Bismarck, Maus, Yamato, O-I and the rest at 2,500, 900, 250 and 60 m/px in both looks, desk and phone (`critic/c96_hero_*.json`, `critic/shots/c96sheet_hero.png`): the balls look
  draws the vehicle with its nation's ball as crew, the classic its silhouette in the tint; the tag and arrow start at the marker. Tiers as above.
- **Not 9:** in the classic look at 60 m/px the Maus is a dark blob of about 8 px under its tag (`c96hero_96341_2560x1305_classic_templateheromaus_0060.png`) while the balls look shows a tank.

### Diplomacy, war, alliances, puppets, revolts: **8** (afresh; touched)
- Checkers above, 0 broken; run 94's named 94003 (random) and 94001: 0 (`critic/c96_dip_94003r.log`, `c96_dip_94001.log`). R217's rule still able to fire: 89404 with it out 1 broken, in 0; the exemption
  passes 0 of 2,670 and 2,563 pairs the AI's rule refuses (`critic/c96_mf_*.log`).
- **On the page, new seeds:** the peace line on five worlds (96403, 96407, 96409, 96447, 96449), each page's hash the headless world's, 5 of 5 (`critic/c96_laneP.out`); lane C's 17 probes exit 0.
- **Front orders (R282, R285)**, 15 days each from the same start (`critic/c96_front_*.log`): the whole nation's land, one run a stance. Germany against Poland (96351): Attack +23.3k km², Hold +11.7k, AI +7.7k, Pull back -22.4k.
  Japan against China (96353): Attack -7.0k, Hold +7.3k; the Soviet Union against Poland (96355): Hold +22.1k, Attack +19.2k, AI +17.5k. Pull back loses land in all three; Attack beats Hold in one of three.
  On the phones the orders are in the Actions tab, each 28 px or more (`critic/shots/c96feat_96305_734x343_GER_D_actions.png`); the probe's first tap on the enemy missed its menu, the second opened it.
- **War banners (R277):** each side's nations and "& n" (`critic/c96_feat_*.json` E).
- **Not 9:** run 95's (the peace line says nothing of when; pile-ons unexplained), and Japan's Attack above.

### Emergent dynamics: **8** (afresh; touched). Run 95: 7.
- **Why up:** run 94's "Not 8" were R94-N1 and R94-N2 (armies standing a year or forty where they can do nothing), and R94-N3. Same seeds, both commits:
  - R94-N1: `c94_wait.ts` on 94031, 94033, 94041, 94043, 99 over ten years: **0 places** each (run 95 on 94031: Germany on Portugal's Angolan land, 20 divisions, 219k, 354 days); new seeds 96041, 96043: 0 places (`critic/c96_wait_*.log`, `c95_wait_94031.log`). (The probe lists waits of 30 days or more; run 95's
    41- to 74-day ones are gone too.)
  - R94-N2: 0 Soviet divisions in the two boxes on 1 February 1948 on the own seed and seeds 1, 3, 94711 (run 94: 16 at Dalmatia, 13 at the Iron Gates; 13, 12, 14) (`critic/c96_sliverTrace_*.log`); no Soviet stray
    patch on 1947-11-01 or 1948-02-01 (`c96_stray_*.log`: what remains are colonial enclaves, e.g. Portuguese Goa and Timor).
  - R94-N3: 94713, 3 January 1942: 0 Italian divisions sent to the pool (run 95: 39, 377.5k); over 120 days from 1 November 1941, Italy 1 formation of 0.5k, Germany none (`critic/c96_gone_94713*.log`).
- **The replay's hunger (R93-B1's commands):** 1942 0.5k, 1943 10.2k, 1944 50.8k men lost unfed (run 94: 0.5k, 8.1k, 53.8k); seeds 1, 3, 93711, 93713, 96713 of 1942: 0 to 6.4k; 1 July 1942: 96 % of the Axis
  front within 100 km of an Axis formation (`critic/c96_fx_*.log`).
- **Not 9:** a world of 1938 still runs much as before at its long end (run 94's stand); R256's leftovers.

### God Mode: **8** (afresh; touched)
- **Set down (R289):** three English divisions near London set down on Berlin by one click (1023, 275 to 1100, 268: `steps[0].at`), Japan's and Germany's alike; refusals name why ("Not done: the place is at sea or off the map: a formation stands on land."; "that land is held by a nation they
  are not at war with: troops set down there would be sent home."); Undo puts them back at home, at 2560 × 1305, 393 × 852, 734 × 343 (`critic/c96_setDown.*.log`).
- God's tools, nukes, undo, force-war, the God tab at three phone sizes: lane C, exit 0, 0 errors; the God tab at 734 × 343 in the replay (above).
- **Not 9:** God Mode's acts in the replay still end it with one red line of warning (a design choice; noted only).

### Editor and scenarios: **8** (afresh; touched)
- `c85_g_editor 96921` on HEAD: armies, fleets, warheads placed, a fleet inland refused, the scenario exported (`critic/c85_critic_standoff.warsim-scenario`, written 00:34); loaded back through the
  title's Advanced by `c96_os3_scen.mjs`: "Critic standoff 8 · World history · 1 January 1938 | Start this scenario", 6.2 s, paused on 1 January 1938, 0 errors (`critic/c96_os3_head.json`); run 26's file loads
  too, with "Made before nation traits" (`c96_os3_c26.json`).
- **Not 9:** the file input now sits behind Advanced: a player who saved a scenario has to know to look there.

### Statistics and history: **8** (afresh; touched)
- R94-N4 met (above). History's search on 96309 (France, 540 days, "joined") lists each join with its date ("14 January 1938 Luxembourg joined the Anglo-French Entente"), the nation's war list from it whole (`critic/c96_histgrep.96309_FRA_540_joined.log`, `c96_warsof.96309_FRA_540.log`). The walk's ranking, charts and History at the five sizes, on the replay and a random world: 0 errors, no control outside (`critic/c96_ui_*.log`, `critic/shots/c96ui_rep_2560x1305_09_ranking-charts.png`).
- **Not 9:** little new to see here beyond the fix; run 94's reasons stand.

### Stability: **8** (afresh; touched)
- `workerDeterminism 96059` (4,380 hours): plain, quiet, start and every arm end at `4e90420d`, the same (`critic/c96_wd_95059.log`). Monkeys 8 runs, 0 errors; 360 outputs, 0 page errors; page and headless hashes equal on 5 worlds; the lost-WebGL cases (lane Ctx): 11 of 11 exit 0, each back with its panels; **R92-N2 met**: `desk_running` and `phone_running_max` running before the loss and running after it (run 95: paused after, unsaid) (`critic/c96_ctx_*.log`). R95-N2 (a world standing still under
  load) not seen: every monkey's world ticked to its end.

### Naval: **8** (afresh; touched)
- `landingFuzz` 0 of 90; R92-N1's three named runs: **0 broken** each (run 95: 1 each) (`critic/c96_sc_*.log`); lane N: a sea battle's row clicked ("⚓ Sea battle: Nationalist Spain against Spanish Republic") puts the camera on it at 47 m/px (`critic/c96_seaclick.96913.log`); Italy's landing on Malta ordered on the
  page (96211): 142 told rows, each with the wait in days ("its landing sailed before it reached the port; it goes on the next voyage, in about 8 days") (`critic/c85_nvpage_ITA_96211_12_1600x900.json`, 1600 × 900, non-blocking size).
- **Not 9:** carried (landings' long gathering: 8.1 days with 2.9 of them gaining no ground on 92115, a note only).

### Tanks: **8**, Aircraft: **8**, AI nukes: **8** (afresh; touched)
- Lane T's probes, 0 errors: the tank battle of 96915 at 3,000 to 10 m/px, 5,676 elements at 900 m/px, 7 wrecks drawn at 25 and 10 m/px, contact shown at 250 and 80 (balls look; the individual tier is the classic's, above); planes of 96925 marked at 25 to 120 m/px; a wing followed at 3,000 m/px with its mark in 51 of 53 samples
  (`critic/c96_c_battle.*.log`, `c96_pl_planes.*.log`, `c96_w_wing.96927.log`). The AI's nukes on the page from the 20-year saves of 7019 and 32019: no strike in the two days watched, the nuclear pause on
  (`critic/c85_an_7019y20.json`, `c85_an_32019y20.json`). Headless, 22 years (`critic/scripts/c77_nukecount.ts`): 96505 no launch; 96507 9 launches, 6 intercepted, 3 detonated (`critic/c96_nc_*.log`);
  earlier runs' seeds give 0 to 36, a third of them 0: new seeds, not compared.
- **Not 9:** carried from run 94.

## Blocking issues

None.

## Non-blocking issues (prioritised)

1. **R96-N1 (uiUxPolish; new): the first cue of "Play a nation" hidden under the nation panel at 852 × 393 and 734 × 343.** Above. **Seen better when:** `c96_cueUnder.mjs 852 393 touch BRA` and
   `734 343 touch BRA` show the three lines whole.
2. **R96-N2 (diplomacyWarDepth; new): Attack does not out-gain Hold.** 15 days from the same start, whole-nation land: Japan on China (96353) Attack -7.0k km², Hold +7.3k; the Soviet Union on Poland (96355) Attack
   +19.2k, Hold +22.1k; only Germany on Poland (96351) Attack +23.3k against Hold +11.7k (`critic/c96_front_*.log`). One run a stance: a lead, not a measure. **Seen better when:** over three seeds of each of the
   three pairs, Attack gains more land at that front than Hold.
3. **R96-N3 (uiUxPolish, mapVisuals; new): a breakthrough corridor on a phone has no word.** A tap on it opens the nation; the legend's line is under the folded legend (`critic/shots/c96sheet_cor.png`).
   **Seen better when:** a tap on a corridor at 393 × 852 says whose breakthrough and how long.
4. **R96-N4 (semanticZoom; new): the classic look's hero tank at 60 m/px is a dark blob** (`critic/shots/c96sheet_hero.png`). **Seen better when:** the Maus at 60 m/px classic reads as a tank.
5. **R96-N5 (performance; seen in every page log): the music's audio context is made before a gesture on a direct link** ("The AudioContext was not allowed to start", 101 outputs). It starts after the first click
   (`c96_mf_a_96947.json`: `running`); no sound is lost, the console warns.
6. **R96-N6 (naval; `slowClick`, under ADR-914's 5 %): one named bulk setup breaks it, as on runs 93 and 94:** `landingInvariants 30041 3517 120 30041 30,90 1`: t729's click of formation 366 ashore after
   15.4 days, its best way 5.9 (`critic/c96_li/named_30041_3517_g1_od-.log`). 1 of 396 named; 0 of 90 on new seeds. **Seen better when:** that run reports 0 broken.
7. **Kept:** the heroes' tags' jumps while zooming, the opened legend over the news on a phone on its side, R172, R192, ADR-1111.

## Run 95's cases re-run

| Run 95 case | Run 95 (`330f9149`) | HEAD (`b433ef42`) | Evidence |
|---|---|---|---|
| R94-B1's `diploInvariants 94003 random 1826` | 0 | 0 | `critic/c96_dip_94003r.log` |
| R217's rule able to fire (89404 out / in) | 1 / 0 | 1 / 0 | `critic/c96_mf_fire_89404.log` |
| R94-N1 `c94_wait` 94031 (and 94033, 94041, 94043, 99) | 219k, 354 d | **0 places** (each) | `critic/c96_wait_*.log` |
| R94-N2 slivers, own seed, 1, 3, 94711 | open | **0** in the boxes | `critic/c96_sliverTrace_*.log` |
| R94-N3 94713 | 377.5k | **0** | `critic/c96_gone_94713.log` |
| R95-N1 God tab 734 × 343 | no content | **first row shown** | `critic/shots/c95gp_rep_734x343_b.png` |
| R94-N4 chart at 734 × 343 | 15 % covered | **0** | `critic/c96_chartOver.log` |
| R95-N3 bar's buttons | 22 px | **28 px** | `critic/c96_godToggle_393.log` |
| R92-N1 slowClick 92115 ×2, 92121 | 1 each | **0** each | `critic/c96_sc_*.log` |
| R95-N2 world standing still | once | not seen (8 monkeys) | `critic/c96_mk_*.log` |
| R92-N2 lost WebGL context while running | paused after, unsaid | **running after** | `critic/c96_ctx_*.log` |
| Checkers; `landingFuzz` | 0 of 10; 0 of 90 | 0 of 10; 0 of 90 (new seeds) | Verdict |
| 20-year hashes 7019, 32019 | `919bc3e3`, `9af7c658` | `404cf8f2`, `389dee99` (sim changed) | `critic/c96_seed*_save.log` |
| `peaceWeek` 90441, 89406 | day 98, day 1175 | ran, exit 0 | `critic/c96_laneP.out` |
| Bulk landing sets | carried | due: named 396 of 396, 1 broken (`slowClick`, the same file as run 94's); stuck returns 12 of 153, 0; next voyages not run | `critic/c96_li/`, `c96_sr/` |

## Not finished (left for time)

Stopped at the cutoff by `critic/scripts/c96_stopAll.sh` (the queue's flag, then the run's processes by command line; the builder's preview on 4174 left alone).
- **Bulk sets:** the 396 named `landingInvariants` setups ended: 1 broken, `slowClick` on `named_30041_3517_g1_od-` (t729's click of 366 ashore after 15.4 days, its best way 5.9), the same file broken in run 94's and run 93's sets;
  367 of 396 the same as run 94's word for word (`bash critic/scripts/c96_bulkcmp.sh`, `critic/c96_li/`). Stuck returns 12 of 153 ended (0 broken, the same as run 94's); next voyages 0 of 168.
- **Headless queue** (`critic/scripts/c96_jobsAll.txt`): 52 of 78 ended (with three run by hand); not ended: `c96_pt3n_95411.log`, `c96_pt2n_95441.log`, `c96_ph2_95491.log`, `c96_few3.log`, `c96_few2.log`, `c96_firstdecl.log`, `c96_piles_p.log`, `c96_piles_h.log`, `c96_massTold.log`, `c96_fa_95205.log`, `c96_heroCeiling3_96181.log`, `c96_dry_96031.log`, `c96_dry_96035.log`, `c96_toparea_96097.log`, `c96_farc.log`, `c96_pt3b_89401.log`, `c96_pt3b_90411.log`, `c96_pt3c_90431.log`, `c96_pt2c_90441.log`, `c96_pt3n_94411.log`, `c96_pt2n_94441.log`, `c96_pt1n_94461.log`, `c96_ph3_89401.log`, `c96_ph3_94481.log`, `c96_ph2_94491.log`, `c96_tf_head.log`.
- Lanes L, Stab, W, X, A, E, B (older cases of run 85 to 94) had only begun.

## Design objections (none blocking, no score)

- Music on by default (R298): every first page of a link warns in the console and the first click starts a full score; a player in an office meets sound unasked. The user's decision (ADR-1220); noted only.
- Run 94's stand: R256's red lines, the replay's long quiets, a march home of 600 days.

## Ideas from other games (not scored)

- **Polytopia** shows its first hint as a bubble anchored to the thing it names (the unit, the button) rather than a box over the map: R96-N1 could not happen.

## Strengths (verified)

- **The fixes hold on the very seeds that showed the faults:** 94031's year-long German stand in Angola, 94713's 39 Italian divisions sent to the pool, the Soviet slivers of 1947: all 0 on HEAD.
- **The sound is free:** at Max over a land fight, music and cues playing give the same 60 frames a second and 480 ticks a second as silence, and nothing plays in a hidden tab.
