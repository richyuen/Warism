# Critic report, run 103 (focused): run 102's five on `7e61c2a1`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `7e61c2a1064f96c6bf2d138fe544eff54d9550bc` (`critic/c103_commit.txt`), HEAD at the start (11:16, 23 December 2026). `critic/c103_dist` is its build, on 5299; run 102's build (`critic/c102_dist`, `51bf97b4`) on 5298
  where a figure moved. Every page probe on the RTX (`critic/scripts/c102_gpu.mjs`).
- **Last report:** run 102, focused, on `51bf97b4`: one blocking issue (R102-B1, More not lit); every score at its bar, `uiUxPolish` and `performance` 7.
- **What changed since:** one commit of source (R496 to R500, ADR-1400), nine files: More's colour, the roads' net kept, the map's counters as pictures, a path a road, the diorama's camera after its last unit, the end's hint.
- **Scored afresh, and why:** touched, by the table: `src/render/` and `MapView.ts` (`mapVisuals`, `semanticZoom`); `style.css` (`uiUxPolish`, `statsHistory`, `godMode`, `editorScenarios`, `diplomacyWarDepth`); `src/app/diorama/` (`uiUxPolish`).
  `uiUxPolish` was also blocked. By the rotation (all tied at run 102, so in the DIMENSIONS order besides those above): `emergentDynamics`, `performance`. **Carried from run 102:** `stability`, `naval`, `tanks`, `aircraft`, `aiNukes`.
- **Bulk sets:** sim unchanged, carried (`git diff --stat 51bf97b4 HEAD -- src/sim data public/data src/worker` is empty).
- **Left out for time:** sounds; R357 and R380 (as run 102); the four and six other `clouds` and `strip` cases, `c101_runPress`; the walks at 852 x 393 and 393 x 852; the frames of the heroes' 20-year save (`c97_hseed7019_y20.bin` has
  no fight on this build, so the probe has no place to look). The page probes ran beside the long jobs, so their seconds are a loaded machine's; the tick, the frames against run 102's build, and the long watch ran without them.
  `c103_zoomJank` was first run beside a lone-hero fight and is thrown away; the figures below are its second run, on both builds, alone (`critic/c103_zoomJank_*q.log`).
  The long watch's first year ran beside the end of that fight (56.7, worst 233 ms), so its worst gap is given for the years after it.

## Verdict

**No blocking issue; every score at its bar. By CRITIC_PROMPT's rule this commit can be released.**

All five of run 102's findings are met, each seen in the page. `performance` goes back from 7 to 8: both of the cases run 102 named for it are met, against run 102's own build on the same machine in the same hour. The counters that are now
pictures are the same counters to the eye. Nothing new was found that is worse than small.

| Dimension | Run 102 | Run 103 | |
|---|---|---|---|
| mapVisuals | 8 | 8 | afresh (touched) |
| diplomacyWarDepth | 8 | 8 | afresh (touched by `style.css`); checkers 0 |
| emergentDynamics | 8 | 8 | afresh (rotation) |
| godMode | 8 | 8 | afresh (touched) |
| editorScenarios | 8 | 8 | afresh (touched) |
| statsHistory | 8 | 8 | afresh (touched) |
| uiUxPolish | 7 | 7 | afresh (blocked, touched); R102-B1, N2, N3 fixed; the phone's small controls stand |
| performance | 7 | **8** | afresh (rotation, touched); R102-N4 and N5 fixed |
| stability | 8 | 8 | carried (run 102); 0 page errors, the hashes the same |
| semanticZoom | 8 | 8 | afresh (touched) |
| naval | 8 | 8 | carried (run 102); fuzz 0 of 90 |
| tanks | 8 | 8 | carried (run 102) |
| aircraft | 8 | 8 | carried (run 102) |
| aiNukes | 8 | 8 | carried (run 102) |

## Scores

### Performance: **8** (afresh). Run 102: 7. Bar 7.

Alone on the machine, 2560 x 1305, both builds in turn (`critic/scripts/c103_perf.sh`):

| Case | Run 102's build | HEAD |
|---|---|---|
| `c102_hitch` at Max on 7019's 20-year save: frames over 70 ms at 14,000 / 3,000 / 600 / 120 / 30 m/px | 8 / 5 / 5 / 5 / 5 | **0 / 2 / 0 / 1 / 0** |
| the same, frames a second | 52.5 / 51.4 / 57.9 / 57.9 / 58.1 | 59.7 / 59.1 / 60.1 / 59.7 / 60.1 |
| new 1938, speed 3, frames a second at 8,000 / 5,000 / 3,000 / 1,200 / 600 (`FRESH=...`) | 60.4 / 54.6 / 56.2 / 60.4 / 60.4 | 60.4 / 60.4 / 60.4 / 60.2 / 60.4 |
| a new game as Germany, the start's own camera, standing / panning (`c102_startFps`) | 49.3 / 43.2 | 60.0 / 52.9 |
| the wheel turned for 10 s, speed 3 / Max (`c103_zoomJank`, new) | 51.3 / 49.6 | 53.6 / 51.5 |
| a drag for 10 s, speed 3 / Max | 53.0 / 43.8 | 54.6 / 57.1 |
| standing at 5,000 m/px, speed 3 / Max | 55.4 / 42.9 | 59.9 / 58.3 |
| the long watch, 102945 with heroes, 12 years: frames a second by year; worst gap | 44.0 to 58.8; 250 ms (run 102's log) | **55.6 to 59.8; 167 ms** (years 2 to 12), 0 page errors |

(`critic/c103_hitch_*.log`, `c103_startFps_*.log`, `c103_zoomJank_*q.log`, `c103_lw_102945.log`.) The whole world standing and panning is 60 on both, a phone's view pans at 60 (`c103_startFps_phone.log`).
- **R102-N4 (the 0.2 s stop when a capital moves): fixed.** No long run of the page's own code at any zoom (`top` empty in `critic/c102_hitch_h103_103_99.json`).
- **R102-N5 (40 to 55 frames a second from 5,000 to 600 m/px): fixed** in the case that named it; run 102's build was itself a little faster today (54.6 and 56.2 at 5,000 and 3,000) than the day it was measured.
- **The pictures cost nothing I could find:** the attack was a strength that changes every tick at Max and the wheel, where each counter is a new picture: 1,467 pictures made in 10 s standing, and still 58 frames a second to the old build's 43.
- **The tick of seed 99:** 3.30 ms (3.20), with heroes 3.44 (3.32), the same hashes (`824a2886`, `40db940a`): the same code, a slower hour of the machine.
- **R103-N1, what is left:** at Max a stop of about 0.2 s still comes now and then (223 and 209 ms in two of the five zooms above, 208 and 212 in 2 of 11 cells of `c85_pf_lookfps`). The profile shows none of the page's code in it; I did not find the cause.
  One stop of 0.9 s in the first drag after the world is opened (run 102's build 0.8, so not new; seen once a build, and not in the first, busier run: 0.1 and 0.2).
  At 3,000 m/px over the busiest front at Max, 47 to 58 frames a second (`critic/c103_pf_lookfps_w.log`; run 102's build 27 to 45). Germany's start, panning, 52.9.

8, not 9: those, and 52 to 54 under the wheel. **What 9 needs:** `c103_zoomJank.mjs` 58 or more in all six rows and no gap over 0.2 s; `c102_hitch` at Max with no frame over 70 ms at all five zooms.

### UI/UX and polish: **7** (afresh). Run 102: 7. Bar 7.

- **R102-B1 (More is not lit): fixed.** `c103_lit.mjs` at 393 x 659 and 393 x 852: with Diplomacy, the director or the Editor on, the shut button is gold (`c3c1f888`, the control `9174f075`), and with everything off again it is the control's to the pixel:
  it does not stay lit (`critic/c103_lit_393x659.json`, `critic/shots/c103lit_393x659_diplomacy-btn.png`).
- **R102-N2 (a lone hero's battle leaves an empty field): fixed.** Run 102's battle, 101421: the Maus is in view from half a second after the takeover to the last sample at 393 x 852, 393 x 659, 734 x 343 and the desk
  (`critic/c103_hfight_101421_*.json`, `opening`; run 102: 0 of 1 by 15 s). On the diorama's own page (`c103_follow.mjs`, new), a Maus against a division at all five sizes, sampled each half second to the end: **0 samples with it out of view or under a card**, the camera
  turning back once at most. Four battles of 9 to 17 balls on phones: the player's never all out of view, the camera never hunting. Three sea battles of 32 ships: never empty, as ADR-1400 says.
- **R102-N3 (the hint names buttons that are not there): fixed.** "The battle is over: Accept result puts it in the game, Retry fights it again", over a card with those two (`critic/shots/c103fight_101401_2560x1305_GER_D_end.png`).
- **The walks** (`c96_uiWalk` at 393 x 659, 734 x 343, 2560 x 1305): 19 screens each, nothing clipped, nothing outside, 0 errors.
- **Battles by hand** at five sizes, one with God Mode: the end card, the summary and the panel agree on the men, the hash holds while one fights, no control under 28 px.
- **What stands** (seventh run): on a phone a war chip's swords 8 x 19 px, the editor's tools 19 high, History's and Settings' selects 21, Take control and Release control 19, RANKING and POLITICAL 14 and 16 (the label's own box; their cards are larger).
  A phone on its side has two rows of bar, the second for the date and Settings (`critic/shots/c96ui_a_734x343_11_editor-btn.png`).
- **R103-N2: a battle by hand can stand still for good, and nothing says so.** 101421, the Maus ordered to a spot and left there: in the three sizes of four where the spot was behind it the battle was not over after 6,000 steps (100 minutes of its clock).
  A closer look (`critic/scripts/c103_stuckHero.mjs`, `critic/c103_stuck_101421_2560x1305_GER.json`): the Maus holds no target, the enemy's gun shells it from 4.3 off, 99 % of its health to 86 % in 25 minutes, and nobody else moves.
  **Nobody is held:** from that state, by a finger, Auto (393 x 659) wins in 31 s, End battle (393 x 659, 734 x 343) gives the end card at once, Leave (393 x 659) goes back with the hash unchanged; the game runs on after each, 0 errors
  (`critic/c103_stuck_{auto,end,leave}_*.json`). On a phone Auto and End battle are behind the fold. It is the player's own order, so small; the battle's rules (`battle.ts`, `ai.ts`) are run 102's, so `tanks` is not moved.
- An open More drawer covers the foot of a panel (History's lowest tenth), as before.

7, not 8: the small controls. **What 8 needs:** `c96_uiWalk.mjs 734 343 touch a` and `393 659 touch a`: nothing that is pressed under 24 px in `small`.

### Map visuals: **8** (afresh). Run 102: 8. Semantic zoom: **8** (afresh). Run 102: 8.

- **The look did not move with R498.** The same world at the same camera on both builds, seven zooms, the desk and 393 x 852 (`critic/scripts/c103_parity.mjs`, new): at 1,200 m/px and closer 0 to 0.02 % of the pixels differ (the roads: none;
  no dark knots where they meet); at 14,000 to 3,000, 0.1 to 0.8 %, all of it a counter set to a whole pixel (`critic/shots/c103par_103101_2560x1305_3000_pair.png`, `..._103103_393x852_3000_pair.png`): no corner cut, no blur, "+1" and shadow whole.
- `c96_zoomTiers` 103301 (desk), 103303 (393 x 852), 103305 (734 x 343): 0 errors, both looks at each of seven tiers; the fields, the roads, the front and the balls of three armies read at once (`critic/shots/c96zt_103301_2560x1305_balls_120.png`, `..._10.png`).
- Against 9: counters still lie over one another and over names in Europe at the world's zoom (GERMANY, BRITAIN's south); at 600 m/px coasts are drawn in steps of a few pixels beside borders that are curves
  (`critic/shots/c103par_103101_2560x1305_600_103.png`, the Baltic), and so are lakes at 3,000 on a phone (`critic/shots/c96zt_103303_393x852_balls_3000.png`): **R103-N3**, on both builds.

### Diplomacy, war, alliances, puppets, revolts: **8** (afresh). Run 102: 8. Bar 7.
- **Rule checkers, new seeds, five years:** `diploInvariants` 103001, 103003 (random), 103005 (heroes): **0, 0, 0**; `worldInvariants` 103051, 103053 (heroes), 103055 (random): **0, 0, 0**.
- `offerTruth` 103901: 10,428 battles offered, all open. `c98_resultAbuse` 103701, two years: 0 broken.
- Germany played on 103701 at 393 x 659: Luxembourg annexed on 8 January 1938, stamped VICTORY; peace with Denmark stamped PEACE (`critic/shots/c102stamp_393x659_1.png`). The card says "Germany made peace with Luxembourg" over a row that says
  "Luxembourg was annexed by Germany": **R103-N4**, two words for one event.
- 8, not 9: no new rule; puppets still end in odd hands (below).

### Emergent dynamics: **8** (afresh, the rotation). Run 102: 8. Bar 7.
- **Plain 1938 is run 102's to the hash** (7019, 32019).
- **103601** (`npm run diag -- --seed 103601 --at 5,12,20,25`): 6, 3, 3 and 4 wars, 90 nations, then 73, 72 and 75. The map turns over: at year 12 Germany and Italy are Britain's puppets and Japan China's; at year 25 China is the United
  States', Britain holds 20M km² and fights France, Germany is still a puppet with 2.2M men and 6.6M km², the Soviet Union is down to 56k men, Argentina fights Brazil. A world worth watching in its third decade.
- 8, not 9: some of it is hard to believe or idle: Germany Britain's puppet at years 12, 20 and 25 with an army larger than Britain's at the last two; the United States with 479,000 gold and no war at year 25; Australia with 27,000 and none.

### God Mode: **8** (afresh). Run 102: 8.
- `c103_god` 103501 (393 x 659), 103503 (734 x 343), 103505 (desk): the pancake falls, walks and flattens, Halve takes 10,381,616 men to 5,194,749; Undo gives the hash back for both; 0 errors. A second pancake is refused in words
  (at 734 x 343 too, by `c103_pkTwice.mjs`, new, six taps of six: the first probe's tap there was its own miss).
- In the dioramas (`c103_dioGod`) four taps set down four and the cross stops it; from the game eight light tanks were set down (103405) and no formation gained a man. `c96_setDown`, `c96_feat`, `c96_touchMenu`, `c95_godToggle`: 0 errors, every tool 28 px high.
- 8, not 9: on a phone on its side the tools leave half the height to the map (0.53 of the view, 0.46 with a tool picked, 0.34 with Halve's).

### Editor and scenarios: **8** (afresh). Run 102: 8.
- `c99_editor` 103901 (desk), 103903 (393 x 852), 103905 (734 x 343): 0 errors, one tap paints, Undo takes it back, a scenario exported and read in again plays. `c99_editorPan`: one finger paints, two move the map.
- 8, not 9: its tools are 19 px high on a phone.

### Statistics and history: **8** (afresh). Run 102: 8.
- `c94_statsPhone` at 734 x 343 and 393 x 659, `c94_chartOver` at both phone shapes (0 % covered; the desk's probe gives `null`, not judged), the replay's God panel scrolled to its end, `c99_lapseRace` holds. The 1944 replay's monkey:
  2,042 hours, 0 errors, still moving at the end. The chart of 1944 reads whole on a phone (`critic/shots/c94sp_734x343_chart_men.png`).
- 8, not 9: History's filters are 21 px high on a phone.

### Carried (run 102, `51bf97b4`)
`stability` 8, `naval` 8, `tanks` 8, `aircraft` 8, `aiNukes` 8: the sim is unchanged. Met in passing: seven monkeys with 0 page errors; `landingFuzz` 0 of 90; 101401's armour at the desk one count throughout (4,297 of 5,416); sea battles 97411 and 97413 won, accepted and counted right.

## Every-run jobs

- **20-year hashes of plain 1938:** 7019 **`6e63645c`**, 32019 **`ac7f8c66`**: run 102's.
- **Rule checkers:** `diploInvariants` 0, 0, 0; `worldInvariants` 0, 0, 0. **`landingFuzz --seeds 15 --first 103101`: 0 of 90** (`slowClick` 0 of 90).
- **Monkeys:** 103803 (desk), 103811, 103813, 103815, 103817 (the four phone sizes), 103825 (a random world), 101821 (the 1944 replay): 0 page errors, none hung.

## Blocking issues

None.

## Non-blocking issues (prioritised)

1. **Small controls on phones (uiUxPolish):** the war chip's swords 8 x 19 px, the editor's tools and Take control 19 high, selects 20 or 21. `critic/c96_ui_a_393x659.json`, `critic/c96_ui_a_734x343.json`. Fix: 28 px, as the panels' x and the God tools have.
2. **R103-N1 (performance): a stop of 0.2 s now and then at Max**, none of it the page's own code; one of 0.9 s in a first drag (both builds); 52 to 54 frames a second under the wheel. `critic/c103_hitch_max_103.log`, `critic/c103_zoomJank_103q.log`. Fix: a browser trace (GC, textures sent) of the case.
3. **R103-N2 (uiUxPolish, tanks): a battle by hand at a standstill says nothing.** `critic/c103_stuck_101421_2560x1305_GER.json`. Fix: after some minutes with no loss worth the name, the hint names Auto and End battle, and on a phone the fold shows them.
4. **R103-N3 (mapVisuals): coasts in steps at 600 m/px on a desk, lakes at 3,000 on a phone**, beside borders that are curves. `critic/shots/c103par_103101_2560x1305_600_103.png`.
5. **R103-N4 (diplomacyWarDepth): "made peace with" a nation it annexed**, under VICTORY. `critic/shots/c102stamp_393x659_1.png`. Fix: "annexed".
6. A phone on its side has two rows of bar; the small balls of a big battle's opening on an upright phone (101403: 60.5 off, all 32 and 36 in view); 30041's `slowClick`; the classic Maus at 60 m/px (R96-N4); "god-tools not closed by its own button".

## Run 102's cases re-run

| Case | Run 102 (`51bf97b4`) | Run 103 (`7e61c2a1`) | |
|---|---|---|---|
| R102-B1 `lit 393 659` | the lit button is the control's | gold, another hash; off again the control's | fixed |
| R102-N2 `heroFight 101421` | 0 of 1 in view by 15 s | in view to the last sample, four sizes | fixed |
| R102-N3 the end's hint | Rematch, New battle | Accept result, Retry | fixed |
| R102-N4 `hitch` 7019 at Max | 3 to 8 stops of 0.2 s a zoom | 0, 2, 0, 1, 0 in five zooms; none by `placeCities` | fixed |
| R102-N5 `hitch FRESH` 5,000, 3,000, 600 | 49 to 55, 40 to 45, 47 to 49 (today 54.6, 56.2, 60.4) | 60.4, 60.4, 60.4 | fixed |
| Long watch 102945 | 44.0 to 58.8 | 55.6 to 59.8 | better |
| Opening 101403 at 393 x 659 | 36 of 36 in view, 60.4 off | 36 of 36, 60.5 off | holds |
| Takeover 97405 at 734 x 343 | 30 of 30 of the enemy | 30 of 30 | holds |
| Armour 101401 at the desk | one count | one count | holds |
| `clouds` 101511 again, 101507 escape, 101509 rotate | the map where it was | the same | holds |
| `overPress` 97409 | paused, the words stay | the same | holds |
| `earlyTap`, `hintTap`, `lapseRace`, `ended 97425` | clean | clean | holds |
| Sea 97411, 97413 | the game pauses, the count right | the same | holds |
| Walks: small controls | on phones | on phones | stands |
| `landingInvariants 30041 ...` | 1 (`slowClick`, t729's click of 366, 13.0 days) | the same line | stands |
| Bulk sets | 377 of 717, 30041 alone | sim unchanged, carried | |
| 20-year hashes | `6e63645c`, `ac7f8c66` | the same | identical |

Two of the lone-hero runs, on the loaded machine, were pressed after the hour in which the battle ended; the page paused and said so ("This battle is over: it ended before it could be fought by hand"). Run again, they opened.

## Design objections (none blocking, no score)

- **By hand a battle destroys what the game would bruise:** the Maus (6 men) destroyed 804 of 804 where the game would take 60; 97405's Japanese lost 6,890 where the game would lose 207. The card says both.
- **The settled view without the enemy** (ADR-1310): in 97405 and 101401 none of the enemy is in view once the camera stands.
- **The pancake and Halve are one tap**; Undo is what saves it.

## Ideas from other games (not scored)

- **Company of Heroes** calls a stalemate and offers to break off: R103-N2's cure.
- **Civilization** words an annexation as one event, with its own card: R103-N4's.

## Strengths (verified)

- **The mending did not cost the look:** the counters became pictures, on a 20-year world at Max, alone, the stops over 70 ms went from 28 to 3 in five zooms, and a comparison of the two builds pixel by pixel finds nothing but counters set to whole pixels.
- **The follow camera is quiet:** in nine land battles at five sizes it left the player's units out of view in no sample and turned back once at most.
