# Critic report, run 95 (focused): R268, on `330f9149`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `330f914909c0b5a56773c6557ab34256d6ad0aa5`, HEAD at the start and at the end (`critic/c95_commit.txt`).
- **Last report:** run 94, focused, on `49b8eb0d`.
- **Time:** 14:46 to 16:05. The performance chain first and alone (14:49:25 to 15:17:57); everything else together after it, the machine at 90 to 100 %, so no
  other time here is a measurement.
- **The sizes** (ADR-1141): 393 × 659, 393 × 852, 734 × 343, 852 × 393 (touch, pixel ratio 3 where a probe takes it) and 2560 × 1305.
- **What changed since run 94:** `git diff --stat 49b8eb0d HEAD -- src data public tools index.html package.json` is empty: the one rule of `tests/helpers/diploInvariants.ts`, its
  test, and documents. **The game is the same game:** HEAD's build is run 94's file for file (`diff -rq critic/c95_dist critic/c94_dist`: exit 0, the replay's 54 starts among them), so no
  page-side figure can have moved by code.
- **Scored afresh, and why:** `diplomacyWarDepth` (blocked by R94-B1), `uiUxPolish` and `performance` (the rotation: the first two in order of the three last fresh at run 92). The rest
  **carried**.
- **Carried, "sim unchanged":** the bulk landing sets, run 94's headless job lists (but those re-run below), R93-B1's cases, the replay's hunger and fronts.
- **Left out for time:** the last of lane E's and B's runs (rotations of the war row and the like; 37 of their runs ended, all exit 0) and lane A's last four; a background tab; run 94's God Mode, tank, air and
  naval page lanes (the same build); `massTold`'s and others' old seeds. Lane probes named `c94phh_`, `c94mky_` write to run 94's picture names.
- **Setup:** `critic/c95_dist` on 127.0.0.1:5495; lanes `critic/scripts/c95_lane*.sh`, `c95_all.sh`, `c95_jobsA.txt`, `c95_long.sh`, `c95_chainPerf.sh`. New scripts: `c95_massFire.ts`, `c95_uiWalk.mjs`,
  `c95_godPanel.mjs`, `c95_godToggle.mjs`, `c95_modeTap.mjs`, `c95_monkeyLog.mjs`, `c95_sheet.py`, `c95_mkscripts.sh`.

## Verdict

**R94-B1 is fixed, and the rule is not blinded. No blocking issue. Every dimension is at its bar.**

- **The rule checkers on new seeds:** `diploInvariants` 95001, random 95003, 95005 (heroes), `worldInvariants` 95051, 95053 (heroes), random 95055, the war-and-peace rules on random worlds of three and
  two nations (`c90_diploN.ts`) 95601, 95603 each: 10 runs of five years, **0 broken**; three more with random diplomacy (95007, 95009, 95011 with heroes): 0 broken
  (`critic/c95_diploinv_*.log`, `c95_wi_*.log`, `c95_diploN*.log`, `c95_dip_*.log`). The replay's own checker to 1991 on 95701: 0 broken (`critic/c95_track_95701.log`).
- **`landingFuzz --seeds 15 --first 95101`:** 0 of 90 runs broken (`slowClick` 0 of 90; `critic/c95_landingFuzz.log`).
- **The 20-year hashes of plain 1938:** 7019 `919bc3e3`, 32019 `9af7c658`: run 94's, as they must be (`critic/c95_seed7019_save.log`, `c95_seed32019_save.log`).
- **Monkeys:** five at the five supported sizes (95803, 95811, 95813, 95815, 95817), three on the replay of 1944, of 1941 and a random world, then ten more on the replay: 18 runs, 0 page errors, none hung
  (`critic/c95_monkey.*.log`, `c95_mk_*.log`, `c95_mkl_*.log`). One ended with its world standing still under full load: R95-N2, not reproduced.
- **Page errors:** 0 in 301 outputs (`node critic/scripts/c95_scan.mjs`).

## Scores

### Diplomacy, war, alliances, puppets, revolts: **8** (scored afresh: it was blocked)
- **R94-B1, "Fixed when":** `npx tsx tools/diag/diploInvariants.ts 94003 random 1826` 0 broken; 94001, 94005 (heroes), and 94007, 94009, 94011 random to 1826: 0 (`critic/c95_dip_94*.log`).
- **Is the rule still able to fire?** (`critic/scripts/c95_massFire.ts`, off the builder's tests.)
  - With R217's rule out (the code's own probe `HOME_PROBE.areaOnly`), 89404 of three nations: "day 5: mass: #2 began a massing on #3 with no man on its border's lands", 1 broken; with it in, 0 in ten years (`c95_mf_fire_89404.log`).
  - The case itself at tick 1200 of 94003: with the opening 0 lines, without it 1, with an opening in which Lithuania has no men 1 (`c95_mf_case.log`).
  - What the exemption lets by beyond the AI's own rule: on two worlds of 730 days, every bordering pair each tenth day, 59,656 pairs; the AI's rule says no to 5,529; the opening passes **0** of them
    (`c95_mf_loose_s.log`, `c95_mf_loose_r.log`).
  - Read: only `buffs` runs before `strategicAi` (`src/sim/sim.ts` `SYSTEM_NAMES_1938`), so the hour's opening is what the AI saw.
- **On the page, new seeds, exit 0, 0 errors:** R219's two cases as they were (`peaceWeek` 90441: "At peace for now" to the war of day 98; 89406: to that of day 1175, "No nation here has a reason for peace that holds: a war
  may yet come."); R222's rows at the five sizes, 10 runs; the peace line on five new worlds (95403, 95407, 95409, 95447, 95449), each run's end hash the headless world's, 5 of 5 (`critic/c95_laneP.out`); `fw2_forcewar` ×2, `peacebtn` at 852 × 393 and
  2560 × 1305 (the refusal says why: "They refuse: lead the war score by 25 (now +0), or wear them out"), `manywars`, `rg_relations` ×2, `x_few` ×2, `joinseen`, `histgrep`, `warsof`, `x_continue` (`sameAfter` true), `saveload_page` (`same`, `same2` true)
  (`critic/c95_laneC.out`).
- **Headless, new seeds:** `peaceTruth` 14 worlds asked for (12 read, the jobs stopped with the report): 18 wars, 0 after a day with reasons, the same end hash read and unread; `peaceHist` 95481 to 95488 and 95491 to 95498: 2 and 4 rows, 0 during a war, 0 flips back, 0 within 30 days before
  a war; `firstdecl` 58 first declarations, 0 over 6,000 km; `warOpening` 95211 to 95215: 143 wars, the defender ahead in land at day 30 in 3, 4, 3 of 21, 21, 24; `massTold` told 50, a war after 45, 5 given up, none twice; `frontArrivals 95205`: Germany 97 % of its men
  at Poland's front on day 60. Three nations 95401 to 95406: a war on 6 of 6 (days 102, 1097, 1280, 986, 109, 22); two, 95422 to 95426: 2 of 5. `c77_piles`: over 4:1 three plain (Germany over the Netherlands 2:9 on 95139, Spain over France 1:7, Italy over Switzerland 2:12 on 95141) and one with heroes (2:10 on 95149): run 94's sort, not compared.
- **Not 9:** the peace line says nothing of when (run 90's objection); the pile-ons on a neutral by its guarantors stand at up to 2:12 with no word in the war's row of why so many.

### UI/UX and polish: **8** (scored afresh: the rotation)
- **The walk** (`critic/scripts/c95_uiWalk.mjs`, new: each screen by its own buttons, audited for cut text, controls outside the window or under another, Escape, errors): 9 walks (1938 at the five sizes, the replay of 1944 at 393 × 852, 734 × 343 and 2560 × 1305, a random world
  at 2560 × 1305): 0 errors, no control outside, no sideways scroll; the one cut text is the carrier strike's row by 3 px with an ellipsis (`critic/c95_ui_*.log`; looked at: `critic/shots/c95sheet_393.png`, `c95sheet_734.png`, `c95sheet_852.png`, `c95sheet_2560.png`,
  `c95sheet_rep734.png`). What it reported as low contrast is text on a gradient (seen: readable), as "covered" the news under an opened panel (kept).
- **The sizes' boxes** (`c88_sizes 88903`) 0 errors, `covers` and `outs` []; `c88_relSaid 88905` `cut` [] at all; `c88_rowJitter` no move of the row's marks but single off-centre samples; lanes X, A, B, E (runs 85 to 87's cases): 37 runs ended, 37 exit 0 (`critic/c95_lane{X,A2,B2,E2}.out`).
- **The map-mode button and God Mode** opened and shut by the same button (`c95_modeTap.mjs`, `c95_godToggle.mjs`), desk and phone. History's count says "0 of 0 events" for 70 ms, then 145 (a phone, the machine loaded).
- **A lost WebGL context:** 11 cases, exit 0, 0 errors, each back with its panels; R92-N2 is as it was (`desk_running`, `phone_running_max`: running before, paused after, unsaid).
- **Not 9:** R95-N1 and R94-N4 at 734 × 343; R92-N2; R95-N3 (targets 22 px high); kept: the opened legend over the news on a phone on its side.

### Performance: **8** (scored afresh: the rotation)
- **The run:** `sh critic/scripts/c95_chainPerf.sh`, alone, the machine's load 1 % just before; every stage exit 0 (`critic/c95_pf.status`).
- **The tick of seed 99 over five years:** plain 1.560 ms mean, hash `175c9e87` (year 1's `ea629de9` is the pin); run 92 1.665 ms on another course of the world (`critic/c95_tick99.log`). With heroes 2.106 ms, `22367c5a` (run 92: 1.636): not a slower rule but a fuller
  world: 83 wars declared and 117 capitals taken in the five years against run 92's 59 and 60 (`critic/c95_tick99h.log`, `c92_tick99h.log`); year 1, the likest, 2.980 against 2.756. Not paired: no score moves by it. Run 79's year-20 save of 7019 a year on: 1.732 ms (1.692) (`c95_loadold_7019.log`).
- **Frames at 2560 × 1305 at a battle spot, 3,000 to 30 m/px in both looks** (`node critic/scripts/c86_pfsum.mjs`); each world has its spot (12, 45, 45, 15 formations engaged):

  | World | Least mean fps | Highest p95 | Worst frame | Run 92 |
  |---|---|---|---|---|
  | Plain, run 94's year-20 save (this sim's) | 59.7 | 18.4 ms | 117 ms | no spot |
  | Heroes (run 79's save), twice | 59.6, 59.7 | 18.1 ms | 126, 122 ms | 59.7, 59.6; 18.1; 125, 127 |
  | Plain, run 89's save | 59.7 | 18.1 ms | 117 ms | 59.7; 17.9; 119 |

  R220's bar at its spot (1,200 m/px classic): `[60, 60.2, 58.8]`, `[60.2, 60.1, 58.8]` (bar 58.5).
- **`lookFps 7019`:** 40 samples, forced 58.5 to 60 frames/s, p95 at most 18.3 ms, the worst frame 139 ms. **The individual tier** (Classic, 64111): 10,854 figures at 60 fps. **Touch:** 59.5 fps at 376 ticks/s, 59.8 at 419 with one selected.
- **The replay:** 1942 at Max and 1944 at 96 hours a second, 26,131 to 30 m/px, standing and panning: 60 fps at least, p95 at most 18.2 ms, worst 21 ms (`critic/c95_rf_*.log`).
- **Max answers at once:** the desk over 30 pauses: "Paused" after 12 ms (worst 14), the last tick 29 ms after the click (worst 129), the wheel 66 ms (worst 215), 60 fps at 373 ticks/s, no long task; the phone 15, 33 (worst 116), 59.9 fps at 380 (`critic/c95_ml_*.log`).
- **The 12-year watch on the page alone at 2560 × 1305** (`long_watch2 95945`, heroes): 59.7 to 60.1 fps each year, longest gap 83 ms, `ok []` (`critic/c95_lw_95945_alone.log`). The time-lapse of 20 years: `errors` [].
- **Not 9:** one frame of 115 to 139 ms in a few of the battle spot's samples at Max, as every run.

### Carried
`mapVisuals` 8, `godMode` 8 (run 93, `17b43be8`); `semanticZoom` 8 (run 92, `f2bd4862`); `emergentDynamics` **7**, `editorScenarios` 8, `statsHistory` 8, `stability` 8, `naval` 8, `tanks` 8, `aircraft` 8, `aiNukes` 8 (run 94, `49b8eb0d`). The build is the same, file for file. `stability` besides:
`workerDeterminism 95059` all four arms `4650f799`.

## Blocking issues

None.

## Non-blocking issues (prioritised)

1. **R94-N1 (emergentDynamics, naval; R269 open): unchanged.** `c94_wait.ts 94031 10`: Germany at 6° S 13° E on Portugal's land before the Belgian Congo, 20 divisions at once (219k), up to 354 days, days 2132 to 3650 (`critic/c95_wait_94031.log`). **Seen better when:** as run 94 wrote: no wait over 60 days and no
   more than 30k men at once on 94031, 94033, 94041, 94043, 99 over ten years.
2. **R94-N2 (emergentDynamics, mapVisuals; R262 open): sim unchanged, carried.** Bar as run 94's.
3. **R94-N3 (emergentDynamics; R270 open): unchanged.** 94713: 39 Italian divisions (377.5k) to the pool at 01:00 on 3 January 1942 (`critic/c95_gone_94713.log`, run 94's file).
4. **R95-N1 (uiUxPolish, godMode; not a regression, the same build): at 734 × 343 the replay with God Mode on leaves a nation's panel with none of its content.** The bottom bar takes 160 px of the 343 (the warning "Any God Mode act ends the replay..." on two lines, the tools, the buttons, the date's three lines);
   the panel keeps 128, of which the heading, Take control, its red line and the tabs take all: Overview, Economy and God look the same whichever is tapped, with nothing to say there is more under them (a scroll of 117 px over 1,682). 180 px at 852 × 393, 266 at 393 × 659; 186 in a free world at 734 × 343
   (`critic/scripts/c95_godPanel.mjs 734 343 rep`, `critic/shots/c95gp_rep_734x343_a.png`, `_b.png`). **Seen better when:** the panel shows at least 60 px of a tab's content there without scrolling.
5. **R94-N4 (statsHistory, uiUxPolish; R271 open): unchanged.** At 734 × 343 the chart opened from the ranking is covered 15 %, its close button under a rank row; 0 at the other sizes (`critic/c95_chartOver.log`).
6. **R95-N2 (stability; seen once, not reproduced): a running world stood still.** The monkey on the replay of 1941 at 393 × 852 (95823, DPR 3), started with some sixty other processes: after its acts had opened a new 1938 world, from 101 s the tick went 1469, 1471, 1476, 1478 in steps of ten seconds and then stayed at 1478 for 70 s,
   unpaused in four samples, History "0 of 0 events"; after the last resume at Max 0 ticks and 9 frames in 5 s, no error, the page answering (`critic/c95_mky_r41_first.json`, `critic/shots/c95mky_r41_first_{121,151,181,end}.png`). The replay of 1944 beside it also ended 5 s with 0 ticks (157 frames). Ten runs since under 90 % load (five of the same
   seed, four of others at 200 s, one at 110 s): each ticked (5 to 1,740 ticks in the last 5 s) at 263 to 302 frames (`critic/c95_mkl_*.log`). Likely a worker starved by my own load; filed so that a second sight is not taken for the first. **Seen better when:** it is not seen again; a case under normal load would make it a defect of stability.
7. **R95-N3 (uiUxPolish): on a phone the bottom bar's buttons are 22 px high** (22 × 27 for the speed's, 21 × 36 the camera's; rows 25 px apart) and nothing around them answers a tap (`c95_godToggle.mjs 393 659 touch`: `hit+` 0, 0); the title screen's year slider 16 px, Replay / Play free 23. They are the page's most tapped controls; a fingertip is
   about 44. **Seen better when:** each row answers taps over at least 28 px.
8. **R92-N1 (naval; R258 open): `slowClick` on the three named runs, unchanged:** 92115 setup 3517 two groups throughout and for 8 days, 92121 setup 15101 two groups, 1 broken each (`critic/c95_sc_*.log`). On 90 new runs: 0.
9. **R92-N2 (uiUxPolish; R259 open): unchanged** (above).
10. **Kept:** the heroes' tags' jumps while zooming, the opened legend over the news on a phone on its side, R172, R192, ADR-1111.

## Run 94's cases re-run

| Run 94 case | Run 94 (`49b8eb0d`) | HEAD (`330f9149`) | Evidence |
|---|---|---|---|
| R94-B1 `diploInvariants 94003 random 1826` | 1 broken | **fixed**: 0, the rule able to fire, nothing let by beyond the AI's rule | `critic/c95_dip_94003r.log`, `c95_mf_*.log` |
| 94001, 94005, 94007, 94009, 94011 | 0 | 0 (all to 1826) | `critic/c95_dip_94*.log` |
| R94-N1 94031; R94-N3 94713 | 219k, 354 d; 377.5k | the same | `critic/c95_wait_94031.log`, `c95_gone_94713.log` |
| R94-N2 | open | sim unchanged, carried | |
| R94-N4 | 15 %, under a rank row | the same | `critic/c95_chartOver.log` |
| R92-N1 (three), R92-N2 | 1 each; paused, unsaid | the same | `critic/c95_sc_*.log`, `c95_ctx_*.log` |
| Checkers; `landingFuzz` | 1 of 10; 0 of 90 | 0 of 10; 0 of 90 (new seeds) | Verdict |
| 20-year hashes 7019, 32019 | `919bc3e3`, `9af7c658` | the same | `critic/c95_seed*_save.log` |
| `peaceWeek` 90441, 89406 | day 98, day 1175 | the same | `critic/c95_pw_*.log` |
| Bulk landing sets, R93-B1's cases, I2, R88-B1 | | sim unchanged (build identical), carried | `diff -rq` exit 0 |

## Design objections (none blocking, no score)

- Run 94's stand: R256's red lines (put to the user), the replay's long quiets and the British army at London, a march home of 600 days, run 90's on ADR-1145.

## Ideas from other games (not scored)

- **Civilization VI on phones** folds its bar to one row of icons with a long press for the rest: at 734 × 343 a bar of three rows leaves half the map.

## Strengths (verified)

- **R268 is a precise fix**: of 5,529 pairs the AI's own rule refuses, the checker's new exemption lets none by, and it still reports R217's fault with R217's rule taken out.
- **The frames hold**: 58.5 a second is the least of any sample at any zoom at 2560 × 1305, with Max answering a click in 12 ms at 373 ticks a second.
</content>
</invoke>
<invoke name="Bash">
<parameter name="command">cd /c/Git/Warism/critic; cat > scripts/c95_json.py <<'X'
# Critic run 95: CRITIC_REPORT.json from run 94's, the three fresh dimensions moved.
import json, datetime
j = json.load(open('CRITIC_REPORT.json')); c = open('c95_commit.txt').read().strip()
j['commit'] = c; j['mode'] = 'focused'; j['blocking'] = []
for d in ('diplomacyWarDepth', 'uiUxPolish', 'performance'): j['fresh'][d] = {'run': 95, 'commit': c}; j['scores'][d] = 8
j['timestamp'] = datetime.datetime.now().astimezone().isoformat(timespec='seconds')
open('CRITIC_REPORT.json', 'w', newline='\n').write(json.dumps(j, indent=1) + '\n')
X
python scripts/c95_json.py; head -4 CRITIC_REPORT.json; tail -6 CRITIC_REPORT.json; grep -c "^  war" c95_pt3n_95411.log; grep -c "^seed" c95_pt*_954*.log; head -3 c95_few3.log; head -2 c95_few2.log; grep "ahead in land" c95_warOpening.log | cut -c1-120; ls c95_laneE2.out; git -C .. status --short | grep -v "critic/\|evidence"