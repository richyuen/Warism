# Critic report, run 102 (focused): the war room's table, God Mode's pancake and halving, heroes in the diorama, on `51bf97b4`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `51bf97b4b4ad9827705762bcdf04272dbc1c7ee0` (`critic/c102_commit.txt`), HEAD at the start (06:06, 23 December 2026). `critic/c102_dist` is its build, served on 5299;
  run 101's build (`critic/c101_dist`, `13ca12af`) served on 5298 where a figure had to be compared. Every page probe forced onto the RTX (`critic/scripts/c102_gpu.mjs`).
- **Last report:** run 101, focused, on `13ca12af`. No blocking issue; every score at its bar (`uiUxPolish` 7).
- **What changed since run 101:** about 100 commits (R405 to R495; ADR-1328 to ADR-1399). Heroes in battles by hand as models of their own with their health; God Mode's giant pancake
  and Halve, and God Mode in the game's dioramas; the title's sea battle, a sea with waves; a hero's share of a duel (ADR-1346); the war room (cream cards, a printed map, tokens, a dossier,
  stamps, one typeface); a phone's bar in one row with More; coasts, fields, roads, names. `src/sim` changed in 13 files (+360 lines), `gameBattle.ts` and `combat.ts` among them.
- **Scored afresh, and why:** every dimension. Touched, by the table: `src/sim/` (`diplomacyWarDepth`, `emergentDynamics`, `stability`, `naval`, `tanks`, `aircraft`, `aiNukes`); `src/render/`,
  `src/app/MapView.ts` (`mapVisuals`, `semanticZoom`); `style.css`, `src/ui/` (`uiUxPolish`, `statsHistory`, `godMode`, `editorScenarios`). `performance` by the rotation.
- **Bulk sets: due** (the diff touches `src/sim/systems/` and `tick.ts`, so ADR-959 carries nothing). **377 of the 717 ran** (251 of 396 landing setups, 77 of 153 stuck-return runs, 49 of 168 next-voyage runs), stopped at 08:05 for time; only the known setup 30041 broke a rule (`slowClick`, seen in two of the sets).
- **Left out for time:** the other 340 bulk runs; R357 (a sea diorama whose carriers lose no aircraft) and R380 (a click on a hero's drawn vehicle), as in run 101; sounds (R436, R437) were not
  listened to; run 101's `c101_ballPx`, `c101_seaTap` and the clouds' `leave`, `twice` and `running` cases were not run again (`again`, `escape` and `rotate` were; the taps on ships were met in the three sea battles); the armour fight and the hero fight by hand ran at the desk and one phone size only. The page probes ran beside the long jobs, so their seconds are a loaded machine's, but for the
  tick (alone at the start) and the frames, the sea's frames, `c102_quiet.sh` and the long watch (alone at the end).

## Verdict

**One blocking issue, small: R102-B1, the phone's More button is said to be lit while something in it is on, and nothing draws it.** Every score is at its bar. By CRITIC_PROMPT's rule (a run with no blocking issue) this
run is not releasable; one rule of CSS and a spec that reads the look answer it.

Run 101's list is met or decided, the war room is a clear gain in how the game looks, and the new God tools and heroes are honest in the world's books. **One score fell: `performance` 8 to 7.** The roads of R440c
are worked out again on the page's own thread every time a capital moves, a stop of about 0.2 s (0.8 s with the processor slowed four times), and on a desk the map between 5,000 and 600 m/px draws at 40 to 55 frames a second where run 101's build
has 60, from the first day of 1938, both builds side by side. SPEC's judged budget, 60 with the whole world in view, holds. Neither would make a player leave; both are new since run 101.

| Dimension | Run 101 | Run 102 | |
|---|---|---|---|
| mapVisuals | 8 | 8 | afresh (touched); the printed map, tokens, fields and roads |
| diplomacyWarDepth | 8 | 8 | afresh (touched); checkers 0; offers and results true |
| emergentDynamics | 8 | 8 | afresh (touched); plain 1938 identical to the hash |
| godMode | 8 | 8 | afresh (touched); pancake and Halve undone to the hash |
| editorScenarios | 8 | 8 | afresh (touched) |
| statsHistory | 8 | 8 | afresh (touched) |
| uiUxPolish | 7 | 7 | afresh (touched); run 101's four fixed or decided; one blocking (R102-B1) |
| performance | 8 | 7 | afresh (the rotation) |
| stability | 8 | 8 | afresh (touched); 0 page errors in seven monkeys |
| semanticZoom | 8 | 8 | afresh (touched) |
| naval | 8 | 8 | afresh (touched); fuzz 0 of 90 |
| tanks | 8 | 8 | afresh (touched); armour and a Maus fought by hand |
| aircraft | 8 | 8 | afresh (touched) |
| aiNukes | 8 | 8 | afresh (touched) |

## Scores

### UI/UX and polish: **7** (afresh). Run 101: 7. Bar 7.

**Run 101's "what 8 needs", case by case:**
- **The enemy under the cards at 393 x 659 (R101-N1): the covering is fixed.** 101403: 36 of 36 of the enemy in view when the camera stands (run 101: 9 of 36 uncovered)
  (`critic/c102_fight_101403_393x659_JAP.json`, `opening.last`); alone, by `c101_open.mjs`: 36 of 36 with the canvas on top when the camera stands and two seconds on (run 101: 9 and 4 of 36) (`critic/c101_open_101403_393x659.json`; run 101's in `critic/c102_keep/`). **The size stands:** it stands 66.6 off (60.4), and 101405 at 393 x 852 76.4 (76.5): as far off as run 101, which measured a ball at 9 CSS px there. Taps pick 21 of 24, 23 of 24 and 23 of 24 at 393 x 659, 393 x 852 and 852 x 393.
- **Pressed again while the map rises (R101-N2): fixed.** `c101_clouds.mjs 101511 852 393 ... again` and `101513 2560 1305 ... again`: `sameCam: true` both
  (`critic/c101_clouds_again_101511_852x393.json`, `..._101513_2560x1305.json`; run 101: scale 6.27 for 11.12, 25.59 for 33.40).
- **No close button under 28 px (the third ask): met**: none in `small` of the walks at the four phone sizes (run 101: the panels' x 22 x 22).
- **Escape under the clouds (R101-N4): fixed**: 101507: it leaves the battle, the panel stays, the map is where it was.
- **The words at the press (R101-N3):** fixed: alone, 7 to 20 ms at 393 x 852 (102535) and 6 to 15 ms on the desk (102537), six presses each, all opened (run 101: 36 to 401) (`critic/c101_runPress_102535_*.json`, `..._102537_*.json`).
- **The takeover at 734 x 343:** 30 of 30 of the enemy at the first frame (run 101: 7 of 30) (`critic/c102_fight_97405_734x343_JAP.json`).

**The batch:**
- **The war room** (looked at, title, map, dossier, statistics, history, relations, editor and dioramas, five sizes; `critic/shots/c96ui_a_*`): one paper, one type, one gold for what is chosen; the
  brass and dark plates are gone; cards no longer show the map through them. The dossier, its photograph and stamps read at every size. This is the largest gain of the batch.
- **Stamps** (393 x 659, seed 102701): VICTORY over Luxembourg, PEACE with Denmark, each inside its card and right; FALLEN on the played nation's end (`critic/shots/c99ended_97425_734x343_restart_screen.png`).
- **A phone upright** has one row of bar and More's drawer (R447): the map's share at 393 x 659 is 0.79 at the start, 0.73 at day 180, and 0.20 with the dossier open. No drawer button under 28 px.
- **The strip, Select, Line and turning by a finger** hold at 734 x 343 and 393 x 659, land and sea, 0 errors.
- **Heroes by hand:** the end card, the summary and the panel give one count in every fight, and the hash holds on leaving; the God tools in the game's battles set units down and no formation gains men.

**New (each at a supported size; R102-B1 is blocking, the rest not):**
- **R102-B1: "More is lit while anything in it is on" (ADR-1373, R447) is not drawn.** The button gets the class `active` and `data-lit="1"` (`src/ui/BottomBar.tsx:404`), and no rule styles
  `.bar-more.active`. At 393 x 659 with Diplomacy, the director or the Editor on: the computed background, colour, border and shadow are those of the unlit button (`critic/c102_lit_393x659.json`,
  `critic/shots/c102lit_393x659_nothing.png` and `..._diplomacy-btn.png`; the only difference between the two pictures is the 4 % of a hover the tap leaves: the control, More opened and shut with nothing on, is the lit button to the pixel, `pixels` `9174f075` in all four rows). The builder's spec
  (`tests/e2e/phoneBarRow1938.spec.ts:78`) asks for the attribute and the class, not for a look. With Diplomacy on, only the gold cross tells it. The design says it in ADR-1373 and in R447's own text, and no player at any phone size can see it:
  a claimed feature that is not there, so blocking by the brief's rule, which has no clause for size. The mending is one rule of CSS.
- **R102-N2: a lone hero's battle leaves an empty field.** `KIND=hero c102_heroFight.mjs 101421 2560 1305 desk GER 50` and `... 393 852 touch GER 50` (the Maus at Prague against three balls): the enemy
  in view at the takeover and gone within a second; the Maus in view when the camera stands (3.6 s, 22 off) and at 5 s, as ADR-1310 promises; the auto-battle then drives it off, and by 15 s 0 of 1 and 0 of 3 are
  in view at both sizes. On the phone nothing on the screen says where they went (`critic/shots/c102hfight_101421_393x852_GER_C_open.png`; the desk has its small map).
- **R102-N3: the end of a battle from the game names buttons it has not.** The hint reads "The battle is over: Rematch for the same ground, New battle for another" over a card with Retry and Accept result
  (`src/app/diorama/strings.ts:134`, used without `ofGame` at `main.ts:1463`; `critic/shots/c102hfight_101421_2560x1305_GER_D_end.png`).
- **The landscape phone keeps two rows of bar** (R447 is upright only): 66 of 343 px, the second for Settings and the date; with the God tools open the map has 0.46 of the view and 0.34 with the dossier.
- Carried: small controls on phones (war swords 8 x 19 px, history's selects 21, inputs 19, the editor's tools 19, take control 19); "god-tools not closed by its own button".

7, not 8: the look is an 8 and run 101's asks are met. What holds it: the phone's small controls, unchanged for six runs, two landscape rows, and a field that empties while you watch (R102-N2).

**What 8 needs:** `c96_uiWalk.mjs 734 343 touch a` and `393 659 touch a`: nothing that is pressed under 24 px in `small`; `c102_heroFight.mjs 101421 393 852 touch GER 50`: `opening.last` with one of one of
mine in view, or a mark at the view's edge; `c102_lit.mjs 393 659`: `pixels` of the lit rows other than the `control` row's.

### Diplomacy, war, alliances, puppets, revolts: **8** (afresh). Run 101: 8. Bar 7.
- **Rule checkers, new seeds, five years:** `diploInvariants` 102001, 102003 (random), 102005 (heroes): **0, 0, 0**; `worldInvariants` 102051, 102053 (heroes), 102055 (random): **0, 0, 0**.
- **Offers are true:** `offerTruth.ts 102901 240 24`: 13,522 shown, 13,483 offered and **all open**; 11 with no battle and 28 with no loss in the hour are not offered (`critic/c102_offerTruth_102901.log`).
- **Results cannot be abused:** `c98_resultAbuse.ts 102701 730 7 4`: 0 rules broken, each second result refused.
- **God tools against the war rules** (`critic/scripts/c102_godAbuse.ts`, new: pancakes on land, sea, the poles and past the map, halvings three deep, saves between; 150 days): seeds 102701 (heroes) and 102703:
  **0 broken**; a second pancake is refused, three halvings leave 0.125 of the men.
- 8, not 9: no new rule in the diplomacy itself; puppets still end in odd hands (102601: the Soviet Union Nationalist Spain's puppet by year 25, France Egypt's by year 20).

### Naval: **8** (afresh). Run 101: 8. Bar 8.
- **`landingFuzz --seeds 15 --first 102101`: 0 of 90 broken** (`slowClick` 0 of 90). New seeds, not compared.
- **Bulk sets:** 377 of the 717 on this sim: landing setups 250 of 251 clean, stuck returns 77 of 77 (0 spells), next voyages 48 of 49; the two that are not are the one setup 30041 (`critic/c102_li`, `c102_sr`, `c102_nv`). Run 100 had 101.
- **30041** (`landingInvariants 30041 3517 120 30041 30,90 1`): 1 broken, "t1040 slowClick: t729's click of 366 not ashore after 13.0 days, its best way 5.9", as run 101; the next-voyage set's one break is this run by another script
  (`critic/scripts/c102_brk.ts` prints the same line). Non-blocking (ADR-914).
- **Sea battles by hand:** 97413 (393 x 852), 97417 (734 x 343), 97411 (desk): the game pauses in about 0.35 s, 16 of 16 ships aimed at the enemy, "Battle off Mito, North Pacific Ocean", the hash held, 0 errors.
- **The waves (R450, R452)** read from the opening's height at the desk, and Hood and Bismarck sail as their own ships with 25,000 of health each (`critic/shots/c102heroSea_2560x1305_b.png`, `critic/scripts/c102_heroSea.mjs`).
- **The world's sea war**, 102617, six years: 69 sea battles, 72 sinkings from carriers' wings; it reaches the Mexican Pacific and the Golfe du Lion.
- 8, not 9: 30041's line; no new sea rule.

### Tanks: **8** (afresh). Run 101: 8. Bar 8.
- **Armour by hand, run 101's case** (`KIND=armour c102_fight.mjs 101401 2560 1305 desk GER 40`): 22 balls against 8 in snow at Vaduz, all 30 in view at the takeover; end card, summary and panel 4,997 of 5,391
  men; "Left to the game: 98 of 5,391" (`critic/shots/c102fight_101401_2560x1305_GER_C_open.png`). Light tanks read as tanks beside guns and riflemen.
- **A Maus by hand** (101421, desk and 393 x 852): its own model, its health on its bar, back in the game with what it had left; 0 errors. The Maus's three foes, 804 men, were destroyed in 24 s.
- The five years with heroes end at another hash (`40db940a`, run 101 `20ce6ca5`), as ADR-1346 says it should; plain 1938 did not move.
- 8, not 9: R102-N2; the classic Maus at 60 m/px is some 20 px wide under its label (R96-N4), its gun to be seen.

### Aircraft: **8** (afresh). Run 101: 8. Bar 8.
- **102615, ten years** (`tools/diag/airWar.ts`): 46 to 774 air battles a year in years 6 to 10, 130 to 170 wings, 21 to 45 aloft a day, 13 to 28 on strikes. Fewer than run 101's seed (776 to 1,484): new seeds, not
  compared; plain 1938 is the same sim to the hash.
- In the diorama the wings stand on the end card and announce their strikes; 72 ships sunk by carriers' wings in 102617.
- 8, not 9: no carrier strike watched on the page; R357 not probed.

### AI nukes: **8** (afresh). Run 101: 8. Bar 8.
- **102613, 15 years** (`nukeIntercepts.ts`): 2 AI launches, both missiles in September 1952, France and the Soviet Union at each other: both burst.
- **102611, 15 years** (`nukeVolume.ts`): 58 warheads, 4,107 holder-days at war, 6 uses decided, **0 bursts**, none on a target of ten times the civilians. Run 100's seed was as quiet; run 101's had 6.
- So on two new seeds the bomb fell on one, late, and in kind. 8, not 9: counted headless.

### Map visuals: **8** (afresh). Run 101: 8. Semantic zoom: **8** (afresh). Run 101: 8.
- `c96_zoomTiers` 102301 (desk), 102303 (393 x 852), 102305 (734 x 343): 0 page errors, both looks at every tier. The printed sea, cream tokens and the hatched occupied land read at a glance; close in there are now
  fields, roads between towns and relief where run 101 had a green wash (`critic/shots/c96zt_102301_2560x1305_*`); a coast close in is a curve, not steps (`critic/shots/c102hfight_101421_2560x1305_GER_G_on.png`).
- Names stand in the ink of their land and step back under counters.
- Against 9: at a phone's whole-world view the counters lie over one another; in snow and fog the diorama is pale, balls at the wood's edge half lost; a counter still covers letters of GERMANY and CZECHOSLOVAKIA on a phone.

### Emergent dynamics: **8** (afresh). Run 101: 8.
- **Plain 1938 is run 101's to the hash** (7019, 32019).
- **102601** (`npm run diag -- --seed 102601 --at 5,12,20,25`): 3, 5, 5 and 6 wars at the four dates, 92 nations down to 73 and 75. Germany and the Soviet Union fight, then Germany and the United States: at year
  25 the United States holds 26.5M km² and is still at war. Run 101's lead, a quiet third decade and an idle United States, does not show on this seed.
- 8, not 9: a great power's fate is still odd in places (the Soviet Union with 11M km² a puppet of Nationalist Spain; Australia with 26k gold and no war in 25 years).

### God Mode: **8** (afresh). Run 101: 8.
- **The pancake and Halve on the map, five sizes** (`critic/scripts/c102_god.mjs`): the pancake falls, walks, flattens ("1,900,000 civilians and 84,701 soldiers"), a second is refused in words, Undo gives the hash
  back; Halve takes 10,381,616 men to 5,194,749, is in the news, and Undo gives the hash back. 0 errors.
- **In the dioramas** (`c102_dioGod.mjs`, land and sea, five sizes): four taps set down four; the cross stops it; from the game (102403, 102405, 102407) eight light tanks set down a battle, and no formation of the game gains a man by them.
- `c95_godToggle`: every tool 28 px or more, each with a mark. `c96_setDown`, `c96_feat`, `c96_touchMenu`: 0 errors, the sea refused in words.
- 8, not 9: on a landscape phone the tools leave 0.46 of the view to the map; "god-tools not closed by its own button".

### Editor and scenarios: **8** (afresh). Run 101: 8.
- `c99_editor` 102901 (desk), 102903 (393 x 852), 102905 (734 x 343): 0 errors, one tap paints, Undo takes it back. `c99_editorPan`: one finger paints, two move.
- 8, not 9: the tools' buttons are 19 px high on a phone and the panel takes most of it.

### Statistics and history: **8** (afresh). Run 101: 8.
- `c94_statsPhone` at both phone shapes, the ranking then the charts, 0 errors; `c94_chartOver` covered 0 % on phones (the desk's probe returns `null`, as run 101: not judged); the replay's God panel scrolls to its end.
- Axes, dates and grid are ink on paper now. The 1944 replay's monkey ran at its end (348 ticks and 302 frames in 5 s): R101-N5 not seen. `c99_lapseRace` holds.

### Stability: **8** (afresh). Run 101: 8.
- **Seven monkeys** (102803 desk, 102811, 102813, 102815, 102817 at the four phone sizes, 102825 a random world, 101821 the 1944 replay): **0 page errors**, none hung.
- `c100_earlyTap`: 84 acts, 0 errors. Every probe of this run: 0 page errors.
- **Determinism:** the 20-year hashes are run 101's, every year's line equal.

### Performance: **7** (afresh, the rotation). Run 101: 8.
Alone on the machine; run 101's build beside HEAD on the same save, because the figures moved (ADR-917).
- **The tick of seed 99**, five years: mean **3.20 ms** (run 101: 3.06), year 5 p95 7.1; heroes 3.32 (2.88, another war by ADR-1346). Seed 99 ends at `824a2886` as before.
- **R102-N4: a stop of 0.2 s each time a capital moves.** `critic/scripts/c102_hitch.mjs` (new: 7019's 20-year save, 2560 x 1305, RTX, 25 s a zoom, a CPU profile beside it). Frames over 70 ms:

  | | HEAD | run 101's build |
  |---|---|---|
  | Max speed, 600 / 120 / 30 m/px | 7 / 6 / 3 (193 to 238 ms; one of 71) | 0 / 1 / 0 (198 ms) |
  | Max speed, 14,000 m/px | 7 (197 to 261 ms), 46.2 fps | 0, 59.7 fps |
  | Speed level 3, 600 / 120 / 30 m/px | 1 / 2 / 1 (163 to 179 ms) | not run |
  | Level 3, processor slowed four times, 393 x 852 viewport | one of 814 to 923 ms at each zoom | not run |

  The profile puts 160 to 200 ms of each in one function under `placeCities` (`src/app/MapView.ts:275`): `roadNet` (R440c), the net of 5,758 towns, made again whole at every `sim.onCities`, which the worker sends
  whenever `world.citiesVersion` moves: a capital moved or restored is enough. ADR-1368 has "157 ms to make the net, **once**". (`critic/c102_hitch_h102_99.json`, `top`.)
- **R102-N5: the desk's map between 5,000 and 600 m/px is slower, from the first day.** 2560 x 1305, speed level 3, frames a second:

  | | HEAD | run 101's build |
  |---|---|---|
  | New 1938 (seed 99), over Berlin, 14,000 m/px | 60.4 | 60.4 |
  | 8,000 (two sweeps) | 57.6, 59.6 | 60.4, 60.2 |
  | 5,000 | 49.0, 55.0 | 60.4, 60.2 |
  | 3,000 (two sweeps, and two of 25 s) | 43.4, 45.4, 41.2, 39.9 | 60.4, 60.2, 60.0, 60.0 |
  | 1,200 | 44.4, 46.8 | 43.4, 46.4 |
  | 600 | 47.2, 49.0 | 60.2, 60.4 |
  | A new game as Germany, the start's own camera, standing / panning | 50.1 / 47.2 | 60.0 / 58.4 |
  | 7019's 20-year save, 3,000 m/px (five pairs) | 41.2 to 44.2 | 58.8 to 59.8 |
  | 393 x 852 (ratio 3), Germany's start and the world, panning | 60.0, 60.0 | 60.0, 59.9 |

  (`critic/c102_hitch_sweep*.json`, `..._fresh*.json`, `..._w*.json`; `critic/scripts/c102_startFps.mjs`, new.) The page's own thread is not busier (8.8 s of 25 against 9.8 at 3,000), so the time goes in the drawing or
  the compositing; I did not find which. At 1,200 both builds fall alike, new worlds only. **SPEC 8.6's judged budget holds:** the whole world, panning, 60.0 on both builds at 2560 x 1305 (budget 60; the builder's
  own bench has T0's GPU at 1.79 ms against the 1.0 it reports beside it, `docs/bench/G-game.json`).
- **The page's frames at Max** (`c85_pf_lookfps`, two runs a build, `critic/c102_ab_*.log`, summed by `critic/scripts/c102_absum.py`): HEAD 55.2 to 60.1 from 1,200 to 30 m/px and panning, a worst frame of 189 ms or more
  in 17 of 18 cells; run 101's build 58.6 to 60.2, in 3 of 18. The p95 is the same (18 to 21 ms).
- **The long watch**, 102945 with heroes, 12 years: 44.0 to 58.8 frames a second by year, worst gap 250 ms, **0 over 500 ms, 0 page errors** (run 101 on its own seed: 59.1 to 60.0, 183 ms). Run 101's build on this seed:
  59.5 and 59.1 in years 1 and 2, where HEAD has 54.2 and 55.8 (`critic/c102_lw_102945_alone.log`, `critic/c85_lw_c102w101_102945.json`).
- **The dioramas alone:** the sea 59.4 frames a second on the desk and 60.2 at 393 x 659 (run 101's build 60.2, 60.1): the waves cost nothing one sees.

7: the whole world draws at 60, a phone's view at 60, the tactical zooms at 60, nothing hangs and no gap reaches half a second; 40 to 55 in the regional zooms on a large desk is smooth to play and plainly less than it was.
Not 8: the two regressions above, new since run 101.

**What 8 needs:** `c102_hitch.mjs 7019 critic/c97_seed7019_y20.bin` with `LV=99`: no long run under `placeCities` in `top` once the world has loaded; and
`FRESH=1100.2311,267.4273 ZOOMS=5000,3000,600 LV=3 SECS=5 c102_hitch.mjs 99 ...` at 2560 x 1305: 58 or more frames a second at each, as run 101's build has.

## Every-run jobs

- **20-year hashes of plain 1938:** 7019 **`6e63645c`**, 32019 **`ac7f8c66`**: run 101's.
- **Rule checkers:** `diploInvariants` 0, 0, 0; `worldInvariants` 0, 0, 0. **`landingFuzz --seeds 15 --first 102101`: 0 of 90.** `resultAbuse` 0, `offerTruth` 0, `godAbuse` 0, 0.
- **Monkeys:** 0 page errors in seven.

## Blocking issues

1. **R102-B1 (uiUxPolish): More is not lit while something in it is on.** Claimed by ADR-1373 and ROADMAP R447. At 393 x 659 with Diplomacy, the director or the Editor on, the shut More button is the unlit one to the pixel (the control
   and the three lit rows of `critic/c102_lit_393x659.json` have one hash); the class `active` is set and no CSS rule reads it. Fix: `.bar-more.active` beside `.bar-god.active` in `src/app/style.css`, and a spec that compares the
   look, not the class.

No other issue meets the brief's rule: every checker 0 broken (30041 apart, ADR-914). R102-N4 contradicts a cost ADR-1368 gives ("once"), not a feature, and is a fifth of a second now and then; R102-N5 leaves SPEC 8.6's judged budget met.

## Non-blocking issues (prioritised)

1. **R102-N4 (performance): the roads are made again whole each time a capital moves**, 0.16 to 0.26 s on the page's thread, 0.8 to 0.9 s with the processor slowed four times. `critic/c102_hitch_h102_99.json`, `..._h102cpu4_3.json`. Fix: make the
   net again only when a town's place changes (a new or moved town, the coast), not when a capital does; or in the worker.
2. **R102-N5 (performance): on a desk, 40 to 55 frames a second from 5,000 to 600 m/px where run 101's build has 60**, on a new world and a late one. `critic/c102_hitch_sweepb102_3.json`, `critic/c102_hitch_sweepb101_3.json`,
   `critic/c102_hitch_fresh102_3.json`. Fix: find it by leaving out one of the new parts at a time at 3,000 m/px (the coast's curve and foam, the tokens and their tilt, the names under counters).
3. **R102-N2 (uiUxPolish, tanks): a lone hero's battle leaves an empty field.** `critic/c102_hfight_101421_2560x1305_GER.json` (`opening.last`, 15 s on) and `..._393x852_GER.json` (`opening.series`: the first 5 s of a second run). Fix: while the pick is empty and the auto-battle leads, keep the player's units in view, or mark
   them at the view's edge.
4. **R102-N3 (uiUxPolish): the end hint of a battle from the game names Rematch and New battle.** `src/app/diorama/strings.ts:134`. Fix: words of its own when `ofGame`.
5. **Small balls at a big battle's opening on an upright phone** (what is left of R101-N1: the camera as far off as then, where a ball measured 9 CSS px): `critic/c101_open_101403_393x659.json`, `critic/c101_open_101405_393x852.json`.
6. **A landscape phone's bar has two rows**, the second for Settings and the date (66 of 343 px); an open More drawer covers the foot of a panel.
7. R96-N6's `slowClick` setup 30041; R96-N4 (the classic Maus, 20 px); the walk's small controls on phones; "god-tools not closed by its own button".

## Run 101's cases re-run

| Case | Run 101 (`13ca12af`) | Run 102 (`51bf97b4`) | |
|---|---|---|---|
| R101-N1 enemy under the cards, 101403 at 393 x 659 | 9 of 36 uncovered | 36 of 36 in view (36 of 36 uncovered) | fixed |
| R101-N1 101405 at 393 x 852 | 28 balls, 76.5 off | 28 balls, 76.4 off; the enemy 3 of 3 uncovered (2 of 3) | |
| R101-N2 `clouds ... again` 101511, 101513 | the map elsewhere | `sameCam: true` | fixed |
| R101-N3 `runPress` | 36 to 401 ms | 6 to 20 ms, 12 of 12 opened | fixed |
| R101-N4 `clouds escape 101507` | the panel closed, the battle came | the battle left, the panel kept | fixed |
| Takeover at 734 x 343, 97405 | 7 of 30 of the enemy | 30 of 30 | fixed |
| R101-N5 the 1944 replay monkey 101821 | still at its end once | 348 ticks, 302 frames in 5 s | not seen |
| `overPress 97409` | paused, the words stay | the same | holds |
| Sea by finger, 97413, 97417, 97411 | 16 of 16 | 16 of 16 | holds |
| Armour by hand, 101401 | one count, 5,120 men | one count, 4,997 | holds |
| `earlyTap`, `hintTap`, `lapseRace`, `ended 97425`, `rotate 101509` | clean | clean | holds |
| Walks: the panels' x | 22 x 22 | none under 28 | fixed |
| Walks: other small controls | on phones | on phones | stands |
| R96-N4 classic Maus, `heroShots 96341` | a grey shape, 20 px | 20 px, its gun to be seen; the two pictures not laid side by side | stands |
| `landingInvariants 30041 ...` | 1 (`slowClick`) | 1 | stands |
| `landingFuzz --seeds 15` | 0 of 90 | 0 of 90 | new seeds |
| Bulk sets | carried | 377 of 717, 30041 alone | |
| 20-year hashes | `6e63645c`, `ac7f8c66` | the same | identical |
| Monkeys | 0 errors | 0 errors | holds |
| Performance | 3.06 ms; 58.3 to 60.1 fps | 3.20 ms; 60 at the world, 40 to 55 from 5,000 to 600 m/px, a 0.2 s stop at each capital moved | |

## Design objections (none blocking, no score)

- **By hand a battle destroys what the game would bruise:** the Maus (6 men) destroyed 804 of 804 in 24 s where the game would leave 60; 101401's Swiss lost 6,791 of 6,791 against 1,579. The card says both.
- **The settled view without the enemy** (ADR-1310) is a decision; in 97405, 97401 and 101401 0 to 6 of the enemy are in view once the camera stands.
- **The pancake and Halve are one tap** for the largest harm in the game; Undo is what saves it.

## Ideas from other games (not scored)

- **Total War** marks a unit off the screen with its card, and a tap flies there: R102-N2's cure.
- **Hearts of Iron** puts a coloured edge on a folded menu that holds something on: R102-B1's.

## Strengths (verified)

- **The new God tools are honest:** the pancake and Halve at five sizes each give the hash back on Undo, and 150 days of abuse on each of two seeds broke no rule.
- **The sim did not move where it was not meant to:** 100 commits, 360 lines of sim, and 20 years of two plain 1938 seeds end at the same hashes, year by year.
