# Critic report, run 97 (focused): the battle diorama in the game, on `57359982`

## The run

- **Mode: focused** (ADR-1138: every run).
- **Commit judged:** `57359982e67d5cfcb1620296a56a7ac8162624ce` (`critic/c97_commit.txt`), HEAD at the start (09:36, 15 December 2026). `critic/c97_dist` is its build.
- **Last report:** run 96, focused, on `b433ef42`. No blocking issue then; every score 8 but `uiUxPolish` 7.
- **What changed since run 96:** 81 commits. The battle diorama (a Three.js page, ADR-1265 to 1295): a battle by itself from the title (ADR-1282), "Fight this battle" on a formation in a land
  battle with the diorama laid over the paused game and its result taken by the sim (`battleResult`, ADR-1281, 1283, 1286, 1288), the same for a fleet (`seaBattleResult`, ADR-1292 to 1294), a pause with a
  notice when a fleet of the player's meets the enemy (ADR-1295); the nation-ended screen (ADR-1263), the touch menu (ADR-1264), phone pacing at 30 frames a second (ADR-1243), R96-N1 and R96-N3 fixed.
  Under `src/sim`: `systems/gameBattle.ts`, `gameSeaBattle.ts` (new), `navalCombat.ts`, `retreat.ts`, `tick.ts`, `battleResult.ts`, `seaBattleResult.ts`.
- **This is another machine than run 96's:** an i7-10870H laptop (8 cores) with an RTX 3070 Laptop and Intel UHD graphics; `critic/` held nothing of run 96 but the report and scripts. Headless
  Chromium draws on the Intel chip unless told otherwise; every page probe of this run was forced onto the RTX (`critic/scripts/c97_gpu.mjs`, `critic/c97_gl.log`). Absolute figures are therefore not
  run 96's: wherever one differs, run 96's commit was built and measured beside HEAD on this machine (`critic/c97_dist_old`, worktree since removed).
- **The performance chain ran alone:** 09:55:11 to 10:31:47, the machine's load 15 % before it; the old commit's comparison followed, alone, to 10:40. Everything else started after it.
- **The sizes** (ADR-1141): 393 x 659, 393 x 852, 734 x 343, 852 x 393 (touch, pixel ratio 3) and 2560 x 1305.
- **Scored afresh (tested this run):** `uiUxPolish` (at its bar's edge last run, touched), `naval`, `diplomacyWarDepth`, `stability` (touched: `src/sim/systems`, `tick.ts`, `src/app`, `src/ui`),
  `performance` (the rotation).
- **Touched and due, but carried for time (their `fresh` stays run 96):** `mapVisuals`, `semanticZoom`, `emergentDynamics`, `godMode`, `editorScenarios`, `statsHistory`, `tanks`, `aircraft`, `aiNukes`.
  The diff touches `src/render`, `src/app` and `src/ui`, so by the letter each was due; what this run has on them is run 96's named cases and the every-run checkers only, and I do not stamp a fresh
  score on that.
- **Left out.** The run took 1 h 50 min against "about an hour" (a slower machine, lost saves rebuilt, 34 min of `landingFuzz`). Not run: all of run 96's lanes (God Mode, editor, statistics, air, nukes,
  tanks, look of every tier), the headless queue, **every bulk set (due: `systems/` and `tick.ts` changed; not run, not "carried"**; the mitigation is that the 1-, 5- and 20-year hashes of plain 1938
  are run 96's to the digit), the heroes arm of the frame-rate probe (the probe found no fight in its save), the second tick and old-save arms of the chain, the title battle at 393 x 659 with no AI
  (my probe's battle never ended; unknown whether a game defect), the sea battle by touch at 393 x 659, the diorama's God Mode, carriers and submarines in a sea battle of the game's.

## Verdict

**Three blocking issues, all in the new battle-by-hand feature.** A fourth candidate, the land diorama's panels over the field on a phone held sideways, is non-blocking (R97-N1): an order still lands.

1. **R97-B1: a sea battle cannot be ordered by touch.** On a phone the ships can be picked and nothing more: a tap on an enemy ship or on water drops the pick and orders nothing. The player can watch the
   auto-battle, Stop or Break off. ADR-1293/1294 call it fought by hand.
2. **R97-B2: an accepted battle can be fought again in the same hour, without limit, against the men who have just retreated.** After the accepted first round, three more at one tick destroyed what was
   left of a 6,422-man division, for 410 lost in all, while the game's own reckoning of that hour was "0 lost". Every battle the player has can be so emptied with the clock stopped.
3. **R97-B3: the fleet that wins a sea battle fought by hand is sent on the retreat.** Four of four, the desk among them: "Won ... Battle squadron 10 of 16 left retreating"; the result the world takes
   has `breaks: true` for the winner.

Outside the new feature the build is where run 96 left it: plain 1938 runs to the same hashes at 1, 5 and 20 years, the checkers are clean on 1938, the monkeys met no page error at any size, and
the frame rates and tick equal the old build's on the same machine. R96-N1 and R96-N3 are fixed.

| Dimension | Run 96 | Run 97 | |
|---|---|---|---|
| mapVisuals | 8 | 8 | carried (touched, not tested) |
| diplomacyWarDepth | 8 | **6** | afresh; blocked by R97-B2 |
| emergentDynamics | 8 | 8 | carried |
| godMode | 8 | 8 | carried |
| editorScenarios | 8 | 8 | carried |
| statsHistory | 8 | 8 | carried |
| uiUxPolish | 7 | **6** | afresh; blocked by R97-B1 |
| performance | 8 | 8 | afresh (rotation) |
| stability | 8 | 8 | afresh |
| semanticZoom | 8 | 8 | carried |
| naval | 8 | **6** | afresh; blocked by R97-B1, R97-B3 |
| tanks | 8 | 8 | carried |
| aircraft | 8 | 8 | carried |
| aiNukes | 8 | 8 | carried |

The three scores that fell have no pair on the old build: `b433ef42` has no diorama, no "Fight this battle" and no sea-meet notice, so the cases do not exist there. Each falls on a defect in
something the build now offers the player, seen on HEAD at a supported size.

## Scores

### UI/UX and polish: **6** (afresh; touched). Run 96: 7. Bar 7.

**Tested.** `c97_seaTouch.mjs` (the sea page by mouse and by finger), `c97_fight.mjs` (the panel's button, the pause, the overlay, an order, the end card, the summary, the same hour again, the resume;
2560 x 1305, 393 x 852, 393 x 659, 734 x 343), `c97_seaMeet.mjs` (the notice, Go to, the fight, the end; 2560 x 1305, 393 x 852, 852 x 393, 734 x 343), `c97_titleBattle.mjs` (2560 x 1305 twice,
852 x 393, 393 x 852), `c97_ended.mjs` (the nation-ended screen at five sizes, its four ways out), run 96's `c96_cueUnder` and `c96_corridor`.

**What holds.** On the desk the feature reads well: the button is first in the panel (272 x 35), a press pauses and holds the game (Space does nothing under it), the overlay is up in 0.1 to 0.9 s with
nothing outside the frame, nothing under the bar and nothing under 28 px, the field is 92 to 95 % of the view, a click on open ground is the order, the end card carries "Left to the game: Japan would
lose 106 of 19,492, China 1,024 of 6,422", the world's hash does not move until Accept, and the summary card is inside and on top (`critic/shots/c97fight_97401_2560x1305_JAP_*.png`). On a phone held
upright the land fight works too: a tap on open ground orders the picked ball (`c97_fight.97407_393_659_touch_CHI_20.log`, `critic/shots/c97fight_97407_393x659_CHI_C_order.png`). The nation-ended
screen pauses, sits inside and on top with 28-px buttons at every size, and Watch on, Play, Restart and Main menu each do what they say. R96-N1's cue is now above the panel (z 4 over 3, "Got it" hit)
and R96-N3's corridor answers a tap ("Nationalist Spain's breakthrough: 9 days left").

**What fails.**
- **R97-B1 (blocking).** Below, under Naval.
- **R97-N1 (not blocking: an order still lands).** The land diorama at 734 x 343, from the game: two side boxes and the title box across the top, the order row (nine buttons on two lines) and the speed row across the bottom;
  the field shows in a band about 50 px high between them, and behind the boxes' gaps (`critic/shots/c97fight_97405_734x343_JAP_C_order.png`; canvas on top at 38 % of sampled points, most of them
  slivers). At 852 x 393 from the title the two bottom rows grow to eleven controls and the field is the middle third (`critic/shots/c97tb_852x393_forest_armour_fight20s.png`, 47 %). An order by touch
  needs a tap on open ground, and one found by scanning for it did land at both sizes (`critic/c97_fight_734_again.log`: `own` true), so the fight can be fought; it cannot be watched. The
  share figures were sampled with the opening banner up and are a floor. Upright the field is the middle of the view and works.
- The sea-meet notice on a phone: "Fight this battle" 121 x 24, "Go to" 47 x 22, the cross 15 x 22 px, at all three phone sizes tried (`c97_seaMeet.97413_393_852_touch_4.log`). The game's own floor
  elsewhere is 28.
- The nation-ended screen at 734 x 343 and 852 x 393 has the played nation's alert ("Hungary was annexed by Germany / Show / Resume") drawn across its title or its reason line
  (`critic/shots/c97ended_97425_734x343_restart_screen.png`); the alert offers Resume to a nation that is gone.
- The end card gives one division three totals: "Japan: 4,530 of 7,840 men left", "Square infantry division: 6,791 of 15,878 men lost", "Left to the game: Japan would lose 173 of 15,436"
  (`critic/shots/c97fight_97405_734x343_JAP_D_end.png`). "over 1 days".
- A press of "Fight this battle" on a battle that ended in that hour does nothing and says nothing; the game runs on (`c97_fight.97409_2560_1305_desk_NSP_30.log`; `hud.ts` `fightInDiorama` returns
  false silently).
- The sea diorama says nothing of how to order on a phone (no hint at all there; the desk's reads "Pick ships and right-click").
- R96-N1's cue, now on top, covers the Actions tab it tells the player to open (`critic/shots/c96cue_852x393_BRA.png`).

**What the bar (7) needs:** R97-B1 gone (at each phone size a picked ship takes an order from a tap: `c97_seaTouch.mjs 393 852 touch` shows `aimed` at the tapped ship), and R97-N1: at 734 x 343 and
852 x 393 the panels folded or shrunk so that the two lines of balls are in sight at once between them (`critic/shots/c97fight_97405_734x343_JAP_C_order.png` taken again).

### Naval: **6** (afresh; touched). Run 96: 8. Bar 8.

**Tested.** The sea diorama alone and from the game (above); `c97_resultAbuse.ts 97705 1460 1 4 --seaOnly` (a sea result of each kind given to a running world every day for four years: 0 rules broken);
`landingFuzz --seeds 15 --first 97101`; the navy checkers of `worldInvariants` on 97051, 97053, 97055; run 96's named `slowClick` case.

- **R97-B1 (blocking): no order by touch at sea.** `c97_seaTouch.mjs`: at 2560 x 1305 "All" picks 32, a right-click on an enemy aims all 32 at it, a right-click on water sails them. At 393 x 852 and
  852 x 393 by touch: "All" picks 32; a tap on an enemy ship leaves 0 picked and the targets as the AI set them; a tap on water the same (`critic/c97_seaTouch.393_852_touch.log`, `.852_393_touch.log`,
  `critic/shots/c97seaTouch_393x852_touch_1_afterEnemy.png`). The same inside the game's overlay at 393 x 852, 852 x 393 and 734 x 343 (picked 16, then 0; `c97_seaMeet.97413`, `97415`, `97417`).
  Cause, read not changed: `src/app/diorama/seaMain.ts`, the release handler orders only for `button === 2`; there is no tap, long-press or `contextmenu` path (line 722 only cancels it). The land page
  has one (`main.ts`). **Seen fixed when:** `c97_seaTouch.mjs 393 852 touch` shows the picked ships aimed at the tapped enemy and under way after the tap on water.
- **R97-B3 (blocking): the winner of a sea battle fought from the game goes on the retreat.** Four of four: Japan wins with 10 or 11 of 16 afloat and the summary reads "Won ... Battle squadron 10 of 16 left retreating";
  the result carries `breaks: true` for both fleets (`c97_seaMeet.97411` desk, `97413`, `97415`, `97417`; `critic/shots/c97sea_97411_2560x1305_E_summary.png`). Likely cause: `seaBattle.ts` lines 425 to
  433 test "nothing that can hurt the enemy" before the battle is called over; once the last enemy is off the water `armed()` is false and the winning fleet is marked leaving in the battle's last
  minute. It is every sea battle won, at every size: the player beats a fleet and his own leaves the water. **Seen fixed when:** `c97_seaMeet.mjs 97411 2560 1305 desk 4` shows `breaks`
  false for fleet 1468 and a summary without "retreating" on the winner's line.
- The sea summary's title is "The battle": no place, no sea (land has "Battle of Yangquan").
- After a sea-meet pause was answered, no second pause came in the 40 to 60 hours watched (as the once-a-day rule says).
- `landingFuzz`: **3 of 90** broken (run 96: 0 of 90 on other seeds): `slowClick` 2 (97105, two setups; under ADR-914's five), `farPort` 1 (97109: "365 made landing 4 at Jiaxing, 25 days to its
  water; by Foochow 8"). No pair is to be had: the checker's shuffle was rewritten in this diff for Node 24's order (ADR-1284) and run 96's tool under this machine's Node 26 gives other orders (its
  three runs: 0 broken, on other clicks). New seeds; non-blocking.
- R96-N6's named setup (30041): 1 broken, as run 96.

**What the bar (8) needs:** R97-B1 and R97-B3 fixed.

### Diplomacy, war, alliances, puppets, revolts: **6** (afresh; touched). Run 96: 8. Bar 7.

**Tested.** `diploInvariants` on 97001 (1938), 97003 (random), 97005 (1938 with heroes), five years each; `c90_diploN` on 97601 and 97603 with two and three nations; `c97_resultAbuse.ts` (land results
of five kinds given to a running world: 97701 every 7 days for two years, 97703 with heroes); the fight from the game (above).

- **R97-B2 (blocking): the same hour, again and again.** `AGAIN=4 c97_fight.mjs 97401 2560 1305 desk JAP 20`: Japan's division 377 at Yangquan against China's 443 (6,422 men). Round 1 (tick 480) accepted: China
  3,635 left, retreating. The panel still offers "Fight this battle"; the overlay opens on the same enemy. Rounds 2, 3 and 4, **all at tick 481**: 3,635 to 1,500, to 599, to 0, "Light infantry division
  destroyed". Japan lost 410 in all. On each of those cards the game's own reckoning was "Left to the game: 0 of 19,135 lost ... 0 of 3,635 lost, over 1 days": left alone, nothing would have happened in
  that hour, because the sim holds a retreating formation out of every battle (`src/sim/systems/combat.ts:163`, "it does not fire and is not fired on") while `gameBattleOf`
  (`src/sim/systems/gameBattle.ts:117`) still hands it to the diorama. Round 5, the same tick, was the next battle along (Taiyuan). On a phone the same: after the first, two more rounds at tick 481, China's 11,222 down to 2,278
  (`c97_fight.97403_393_852_touch_JAP_20.log`). Headless, 97701: after a result with both sides halved or both retreating the same battle was taken again every time (60 of 60, 59 of 59), with up to 11
  formations wiped by the second (`critic/c97_abuse_97701.log`); only a total wipe was refused again. No rule checker breaks, which is the point: the world stays lawful while the player empties it
  with the clock stopped. **Seen fixed when:** after Accept the panel offers no fight for that battle in that hour (or the retreating are not in it), and `c97_fight` round 2 is refused.
- Rule checkers: 1938 seeds 0 broken; random 97003: **1** ("day 0: lift: NED declared on BRA over the sea, 0 men to lift for a room of 0"). The same line comes from `b433ef42` on this machine, so it
  is not this diff's; it may be the checker's first hour (no `before` yet). Non-blocking, new seed.
- R96-N2 (Attack against Hold) is the user's decision now (ADR-1231a): closed.

**What the bar (7) needs:** R97-B2 fixed.

### Performance: **8** (afresh; the rotation). Run 96: 8.

Alone, forced onto the RTX. Three cases were taken on run 96's commit on this machine too (the table); the other figures are HEAD's only and have no pair here.

| Case | HEAD | `b433ef42`, this machine | Run 96, its machine |
|---|---|---|---|
| Tick, seed 99, 5 years (hash 824a2886 both) | 3.158 ms | 3.163 ms | 1.866 ms |
| Frames at 2560 x 1305, 11 spots (`c85_pf_lookfps`): least mean / worst p95 / worst frame | 57.6 / 24.6 ms / 186 ms | 57.1 / 26.7 / 187 | 59.6 / 18.7 / 117-132 |
| Replay 1942 at Max, 1,200 m/px (14,400 elements) | 41.7, again 39.3 | 41.3 | 59+ |
| Replay 1942 at Max, 600 m/px; panning | 42.4, again 33.5; 35.4, 32.1 | 40.7; 37.2 | 59+ |

The slower figures are the machine's: the old build is as slow here, within the spread of two takes. Other figures, unpaired: `lookFps` tool, forced 57.4 to 60.2 frames a second at every tier and look; touch sizes 58.5 to 59.9; the individual
tier 10,854 figures at 60; the long watch (seed 96945 with heroes, 12 years) 56.7 to 60.0 a year, longest gaps 33 to 200 ms; Max speed on the desk 60 frames at 105 ticks a second, HUD answer paused
median 11 ms; on a phone 30.1 frames (ADR-1243, by design) at 116 ticks; sound costs nothing measurable (60 in each arm, heap 73 MB); replay 1944 53 at 1,200 m/px, 60 elsewhere. The title battle at
corps scale (72 balls, 1.38 M triangles) alone: 56 frames open, 54 fighting, ready in 2.9 s (`critic/c97_titleBattle_alone.log`); the diorama's figures taken while the checkers ran (22 to 50) are not
judged. Logs: `critic/c97_tick99.log`, `c97_tick99_old.log`, `c97_pf_lookfps_w.log`, `c97_pf_lookfps_w_old.log`, `c97_rf_r42max.log`, `_old.log`, `_again.log`, `c97_lookfps.log`, `c97_pf.status`.

**Not 9:** the replay of 1942 at Max at 600 to 1,200 m/px is 33 to 42 frames a second on a laptop RTX 3070 (old build the same); worst frames of 186 ms in the 11-spot probe.

### Stability: **8** (afresh; touched). Run 96: 8.

- 20-year hashes of plain 1938: 7019 `404cf8f2`, 32019 `389dee99`, run 96's. Seed 99: year 1 `8d1bdbdc` (the pin), year 5 `824a2886`.
- Monkeys, 8 runs, 150 to 240 s each at 2560 x 1305, 393 x 852, 393 x 659, 852 x 393, 734 x 343, in two replay years and a random world: **0 page errors**, none hung
  (`critic/c97_monkey.*.log`, `c97_mk_*.log`; 97813 left for the title by a button, as a player may).
- All 133 page logs of the run: nothing but 3 audio-context warnings, one of them the old build's (run 96: 101; R96-N5 all but gone).
- `worldInvariants` 97051, 97053 (heroes), 97055 (random), five years: 0 broken. `c97_resultAbuse.ts`: land and sea results of every kind, stale ones refused, 0 rules broken in 2 + 2 + 4 years.
- Leave the battle, Retry and Accept each leave the game paused with the hash as it should be; the result at another tick is refused.

### Carried from run 96 (touched, not tested this run)

`mapVisuals` 8, `semanticZoom` 8, `emergentDynamics` 8, `godMode` 8, `editorScenarios` 8, `statsHistory` 8, `tanks` 8, `aircraft` 8, `aiNukes` 8. Seen in passing: R96-N3 fixed (map), R96-N4 stands
(the classic Maus at 60 m/px is still a dark blob, `critic/shots/c96hero_96341_2560x1305_classic_templateheromaus_0060.png`), the air, nuke, economy and supply checkers 0 broken on three seeds.

## Blocking issues

1. **R97-B1 (naval, uiUxPolish): a sea battle cannot be ordered by touch.** Evidence and bar under Naval. Fix: a tap with ships picked is the order (enemy ship: aim; water: sail), as on the land page;
   say so in a hint on touch.
2. **R97-B2 (diplomacyWarDepth): an accepted battle is fought again in the same hour, without limit; a retreating formation is still handed to the diorama.** Evidence and bar under Diplomacy. Fix:
   `gameBattleOf` leaves out formations on the retreat (as `combat.ts` does) and offers no fight when a side is then empty; or one accepted result a battle an hour.
3. **R97-B3 (naval): the fleet that wins a sea battle fought by hand is returned as breaking off and retreats.** Evidence under Naval. Fix: call the battle over before the break-off test of that minute
   (`seaBattle.ts` 425 to 441), or leave the winner out of `breaks`.

## Non-blocking issues (prioritised)

1. **R97-N1 (uiUxPolish): the land diorama's panels cover the field at 734 x 343 and 852 x 393.** Under UI/UX. Fix: on a short view fold the order row and the speed row behind one button and put the
   two sides and the title on one line.
2. **R97-N2 (uiUxPolish): the sea-meet notice's buttons are 22 to 24 px high on a phone.**
3. **R97-N3 (uiUxPolish): the played nation's alert lies over the nation-ended screen at 734 x 343 and 852 x 393.**
4. **R97-N4 (uiUxPolish): one division, three totals on the end card; "over 1 days".**
5. **R97-N5 (uiUxPolish): "Fight this battle" on a battle just ended is silent.**
6. **R97-N6 (naval): `landingFuzz` 3 of 90 on new seeds** (`slowClick` 2, `farPort` 1); R96-N6's named setup still 1 broken.
7. **R97-N7 (diplomacyWarDepth): random 97003, day 0, a `lift` break**; on the old commit too.
8. **R96-N4 (semanticZoom): stands.**
9. Leads read in the source, not tested: the worker's `gameBattle` names units by the 1938 tables for any scenario; a carrier's squadrons lost in the sea diorama are not in the result the world takes.

## Run 96's cases re-run

| Case | Run 96 | Run 97 | |
|---|---|---|---|
| R96-N1 `c96_cueUnder` 852 x 393, 734 x 343, 393 x 852 | cue under the panel | cue on top (z 4 over 3), "Got it" hit; it covers the tab row | fixed |
| R96-N2 Attack against Hold | Attack loses ground | the user's decision (ADR-1231a) | closed |
| R96-N3 `c96_corridor 96323 393 852 touch` | tap opens the nation, no word | tap tells "breakthrough: 9 days left" | fixed |
| R96-N4 `c96_heroShots 96341` Maus, classic, 60 m/px | dark blob | dark blob | stands |
| R96-N5 audio context before a gesture | 101 warnings | 2 in HEAD's logs | all but fixed |
| R96-N6 `landingInvariants 30041 3517 120 30041 30,90 1` | 1 broken | 1 broken | stands |
| 20-year hashes 7019, 32019 | `404cf8f2`, `389dee99` | the same | plain 1938 unchanged |
| Checkers; `landingFuzz` | 0 of 10; 0 of 90 | 1 of 10 (random, day 0, old too); 3 of 90 | new seeds |
| Tick; frames; long watch | 1.866 ms; 59.6; 59.8-60 | 3.158 ms; 57.6; 56.7-60 | the machine: old build 3.163; 57.1; the long watch unpaired |
| Bulk sets | run | due, **not run** | left out |

## Design objections (none blocking, no score)

- **Retry without limit, the result held until accepted (ADR-1283).** Every battle becomes the best of as many tries as the player has patience for, and the card shows what the game would have done,
  so the player knows when to stop. A fight by hand that can only ever beat the sim is not a risk taken; it is a tax on the player's time for a better world. One try, or a retry that costs.
- **A battle of days is fought in two minutes with the world's clock stopped, and its losses are the whole battle's at once.** Japan lost 357 where the game reckoned 106 over a day, China 2,787 for
  1,024: by-hand battles are bloodier and instant, so a player who fights by hand moves faster than any AI nation can.
- **The sea-meet pause is on by default** in a game whose every other pause is the player's own; with a large navy at war it stops the world once a day.
- The diorama's look (cream comic panels, toy balls) and the game's (steel panels, a map) are two products; the overlay's black bar is the only seam between them.

## Ideas from other games (not scored)

- **Total War** closes the door R97-B2 leaves open: a beaten army that retreats cannot be attacked again that turn by the same army, and a second defeat in a turn destroys it by rule, in sight of the
  player, at a cost of movement.
- **Ultimate Admiral / Rule the Waves** end a sea fight on disengagement by the loser only; the winner holds the water and the report says who held it.
- **Company of Heroes on a phone** folds its command card behind one corner button and gives the field the screen; a held finger is the order.

## Strengths (verified)

- **The seam between the diorama and the world is sound.** In 8 years of worlds fed results of every kind, honest and abusive, on land and at sea, no rule checker broke and no stale result was taken
  (`critic/c97_abuse_*.log`); in the page the hash stood still until Accept at every size, and Leave returned the game untouched.
- **Nothing else moved.** Plain 1938 ends at run 96's hashes after 20 years on two seeds, and on one machine the old and new builds tick alike (3.158 against 3.163 ms) and draw alike within the spread of two takes.
