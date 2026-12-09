# Progress log: `release-2026-11-30` to `release-2026-12-09` (archived, ADR-805, ADR-918)

## 2026-12-01 — R277: the war indicator (Batch 65, ADR-1210)

- The user: a click on a nation in the war indicator should go to a front, and only the first nation answers. Both so: the
  banner was one button, for the attackers' leader, and `warBattle` is null in an hour with no contact.
- `warPlace` (`src/sim/systems/warBattle.ts`, reads only), `Hud.toWar`, the banner a group of three buttons.
- Found on the way: as a button the banner was drawn in Arial, and the row's fitting is measured for it; as a `div` it took
  the page's Lato and "the longest names give way first" was red at 375 px. Kept in Arial.
- By hand: toBattle1938, warBannerRows1938, warToDeath1938, director1938, reviewBatch1938, phoneLayout1938, barNarrow1938,
  settings1938, phoneTaps1938: green. `toBattle1938`'s clicks on the banner are on its swords now (its middle may be a name).

## 2026-12-01 — R278 to R281: three starts, captions, headlines, alerts (ADR-1211, ADR-1212)

- The title's three starts, the Director's caption, the ticker and History without tallies, and the played nation's alerts. No sim rule changed; no pin moved.
- Found by the specs: at 390 px the caption lay on the folded legend (now below it), and the alert's × was 22 px (28). The landings' bar stood where
  the caption does: it goes below it, and gives way to an alert as to a nuclear one.
- Specs changed as the feature changed: the form's open Advanced first; History's counts tick Reports; a carrier's row is looked for with the news
  opened; "N more" counts the carriers' rows folded.
- The gate's first run: `airHistory1938` wanted the air rows in the ticker; it now reads them with the headlines out of the log.

## 2026-12-01 — R282: the front command (ADR-1213)

- `World.frontOrders`, `frontOrders.ts`, the plan's sectors by the order, the Actions tab's Fronts.
- Judging Hold by the targets an hour on counted 13 marches a month onto enemy land: 12 bound for an own cell lost that same hour, one
  a retreat's old target. Judged by the holder as the order found it: 0, where Japan's AI alone orders some.
- By hand, the whole browser suite: 574 of 585. Of the eleven, `airRead1938` pinned the old ticker (changed), `tagsOnMap1938` (three) had a tag under "N more"
  (the ticker whole is now an obstacle of the map's tags), `formationClickPanel1938` and `trackView1938h` were green alone, and five are red alone on the
  release's code too (ROADMAP "Found"). The title's specs open Advanced each for itself: a shared helper would make the gate run the suite with those five.

## 2026-12-01 — R281: the peace of one called into a war (found by a review after ccf71db1)

- A peace is logged under its two leaders; the one called in had no alert. `calledInto` in `alertRows`; the unit test has a capital taken and a peace.
- Hold for a defender, not in the test (its AI alone orders no such march, so there is nothing to compare): China against Japan, seed 99, a month: 0.
- Not a paired timing: Japan played, the tick 2.0 to 3.2 ms over five runs of ten days, the order's part lost in the war's growth; `playerFronts` 0.13 ms a second.

## 2026-12-01 — R283: "Playing …" and a nation panel's name go to its capital

- The user's request. Both are `Hud.onGoToNation`, as a chip's "Go to" is: the panel open and the capital clear of it. The Director hands the camera back.

## 2026-12-01 — R284: the nation panel's five tabs

- The user's report: a played nation's panel in God Mode has five tabs, and the row of equal shares ran out of the panel. The tabs share by their
  words and wrap where five do not fit.

## 2026-12-01 — R285: the front orders in the enemy's menu

- The user's request. The menu of an enemy with a land front of the played nation's has R282's four orders under "Your front with it",
  read from the same `fronts` the Actions tab has; an order closes the menu, as its other commands do. On a phone the buttons were 19 px: 28 px.

## 2026-12-04 — R286: a breakthrough corridor said on the map

- The user's question about the dashed strips: the map drew them and said nothing of them. The tooltip names a corridor under the cursor
  and its days left; the legend has a line for them while one is in force. The snapshot's rows are read again a day, so a still mouse
  sees the count go down.

## 2026-12-04 — R287: countryballs on the title (ADR-1214)

- The user's pick. Beside the title's name six powers of 1938 as the map draws their balls (`titleBalls.ts`: `drawBall2d`, the flag of the
  tag from the scenario's table), and a ball on each of the six nations to play; under 760 px two, under "Advanced". The nations' buttons
  are two to a row on a desk (35 px more of the card at 1280 × 720).
- Specs by hand: `titleBalls.spec.ts` (9: seven sizes, no image fetched, Advanced), red on HEAD (9 of 9); `starts`, `title`, `i18n`,
  `randomWorld`, `phoneTaps1938` green (44; one page load refused once, green alone). No sim input and no map drawing changed.
- After the first commit: a desk of 1280 × 720 with a saved game's card (the taller Play card under it) keeps the three buttons on the first
  screen, a case of the spec; `editorForces1938`, `replayYear1938h`, `scenario1938h`, `scenarioUpgrade1938`, `trackView1938h` run by hand.

## 2026-12-04 — R288a: a hero's vehicle in the balls look (ADR-1215)

- The user's request: a hero looks like the vehicle it is named for, "even in countryball mode", still larger than a division's. The two
  answers: the nation's ball crews the vehicle; at every zoom. Filed as R288 in three parts; this is the balls look at T2 and T3.
- `heroArt.ts`: 14 pictures from the side, our own drawings in code. `heroLayer.ts`: a quad a hero in two passes about the balls. The
  ball program gives a hero's ball no prop and draws no barrel for it (`BallClass.crew`); its tag stands clear of the picture.
- Specs by hand: `heroLooks1938.spec.ts` (new; fails on HEAD, which has no picture), `heroes1938`, `heroesClear1938`, `heroesRead1938`,
  `heroStack1938` green; unit `heroArt.test.ts`, `ballShader.test.ts`. No sim input changed.
- `npm run bench -- G`: T0 172.2 fps (budget 60), T2 81.1 fps with 10,752 sprites (budget 30), both PASS; the layer is 14 quads a frame at most.

## 2026-12-04 — R288b: a hero's vehicle in the classic look (ADR-1215)

- 14 pictures from above in `heroArt.ts` (hull, and a main turret of its own for the six turreted tanks), tinted as the sprites are;
  `heroLayer.ts` `drawTop`: a hull quad turned to the facing and a turret quad about its ring on `turretAims`. The sprite program leaves
  a hero's sprite and turret out (`uHeroPass`); the tag stands clear of the turned picture.
- The first pictures of Yamato and Sovetsky Soyuz were 14.6 % apart by the spec's measure (bar 25 %): Soyuz redrawn (square stern, six
  secondary turrets, a longer block), the bar kept.
- Specs by hand, 46 green: `heroLooks1938` (R288b fails on HEAD: no picture), `heroes1938`, `heroStack1938`, `heroesClear1938`,
  `heroesRead1938`, `burning1938`, `figuresFadeOut1938`, `hullsSea1938`, `muzzles1938`, `shipMarks1938`, `smallMark1938`,
  `spriteColours1938`, `tankSides1938`, `turrets1938`, `vehicleFit1938`, `countryballs1938`. No sim input changed.
- Found in passing: a hero tank's shot starts short of its drawn muzzle (ROADMAP "Found").
- `npm run bench -- G`: T0 404.0 fps (budget 60), T2 155.1 fps with 10,752 sprites (budget 30), draw cpu p50 5.40 ms (bar 6), both PASS.

## 2026-12-04 — R288c: a hero's vehicle on its counter and its marker (ADR-1215)

- `heroArt.ts`: `heroSideBounds`, `paintHeroIcon`. `counters.ts`: the picture between the flag and the name (`heroIconSpan` in the
  three places a hero counter's width is taken). `markers.ts`: the picture in the box (Classic) or about it with its crew (balls);
  the morph's box picture keyed by the hero's kind.
- `heroLooks1938.spec.ts` "R288c" on a desk and a phone (red on HEAD: no picture, the counter no wider); figures in
  `docs/evidence/R288/c-desk-sizes.txt`, `c-phone-sizes.txt`.
- After the advisor's review: the counter's picture fits the room R42c leaves (on a phone it had made Maus's counter 25 % and would
  have made "P.100 Ercole" a third of the screen); the balls marker clears the others by its vehicle's width, and `heroClear` steps
  on while it covers one (Yamato lay on a battle squadron at Tokyo); the test reads the picture's own place in the counter.
  `heroLifts.test.ts` caught a first draft that chose the side anew: the side is chosen as before.
- By hand: every spec with heroes on (`heroes1938`, `heroStack1938`, `heroesClear1938`, `heroesRead1938`, `countryballs1938`,
  `heroLooks1938`, `gameOptions1938`, `title`: 59 green); the units' tests of counters and markers (112). `heroes1938`'s R14 (desk) was red once in three runs of that batch ("heroes reached of 10 on
  counters") and green 12 of 12 run alone eight at a time: not reproduced.
- `npm run bench -- G`: T0 172.2 fps, T2 85.3 fps (budgets 60 and 30), both PASS; with `--heroes` 167.6 and 81.2. The T2 line's draw cpu
  p50 read 9.3 ms (9.7 with heroes) against SPEC's 6 in these runs, and 5.40 in R288b's run an hour before at 155 fps: it goes with
  the machine's slower mode (R288a's run was 81.1 fps too), the same with and without heroes, and the bench has no hero unless
  asked. Not measured on the commit before R288. The bench does not draw T1: the marker's picture there is painted each frame.
- R288 is done: the three parts.

## 2026-12-04 — R289: God Mode sets the selected troops down across the sea (ADR-1216)

- The user's request; one question asked before the work (at once, or a sailing with no transports): at once.
- `src/sim/godMove.ts` (`godMove`), the command `godMove` and the refusal `ForeignLand` (34); the bar's Set down (`GodToolbar.tsx`,
  `Hud.pick` with the map's selection), its hint with none selected, Escape's order, no sea hover while armed, the phone's panel
  closed while it is on; the worker forgets the order of a formation set down.
- `godMove1938.test.ts` (6), `trackIntervention1938h.test.ts` (5), `godMove1938.spec.ts` (3); the God tools' row with eight in
  `godTools1938.spec.ts` and `phoneLayout1938.spec.ts`. `docs/evidence/R289/`.
- Found on the way: with the army's assist on, the played nation's AI marches a set-down division on in the same hour (ADR-1216: left so).

## 2026-12-04 — R290: a hero's order line starts at its marker (ADR-1217)

- The user's report ("When I select Maus, and try to move it, the arrow is in the wrong place"), one reading: by Berlin the Maus's
  marker stands clear of the divisions it would cover (R34g) and its dashed line began at its formation's place under them.
- `markers.ts`: a hero's order line is drawn at its marker's turn, from where the marker stands (`strokeOrderLine`, the line's stroke
  out of `drawOrderArrows`); `PlacedMarker.orderFrom`; `HeroLifts.of`. `MapView.ts`: a hero's march arrow at T1 from there too
  (`marchesShown`'s `lift`); which land a march stays on (R241) is asked before the start is moved, and every other march, and T2
  and T3, are as they were (after the advisor's review: a first draft asked it from the formation's place for all of them).
- `heroOrderLine1938.spec.ts` (2: Classic and balls; the Maus 70 to 166 px under its place in Classic and 106 to 341 in the balls
  look, Bismarck 9 to 31 px over it; where the line starts in each of 12 frames a view and at rest, and 9 to 16 px of the line's
  own colour within 30 px of the Maus's marker that are not there with it not selected; red on HEAD by where the line and the arrow
  start, the pixels not run there), 8 of 8 at eight pages (2.3 min each so, 16 s alone); `heroLifts.test.ts` (`of`).
  `docs/evidence/R290/`.
- By hand: `heroStack1938`, `heroesClear1938`, `heroLooks1938`, `orderLines1938`, `fleetOrder1938`, `markers1938`, `heroes1938`,
  `heroesRead1938`, `markerStacks1938`: 34 green, and on the final code `arrowReach1938h`, `arrowsHeld1938h`, `orderLines1938`,
  `heroStack1938`, `heroesClear1938`, `fleetOrder1938`, `markers1938`: 11 green. `heroes1938`'s R14 (phone) was red once in the
  first batch ("heroes reached of 10 on counters", hero 1473 not reached; R288c's note). Eight pages at a time, on a phone: 0 of 8
  and 3 of 24 on HEAD, 1 of 1, 1 of 4, 2 of 8 and 2 of 8 with this: 3 of 32 against 6 of 21, which does not tell the two apart. By
  the code it is not this: R14 never steps (tick 0, paused: no formation on the march, so no line and no arrow) and stays at the
  world's zoom (no markers drawn, the lifts cleared). On ROADMAP's list.
- Found on the way (ROADMAP's list): `Counters.animating` stays true when a hero's counter is on its way as the counters go
  (the spec's first draft waited on `settle` and timed out 3 of 6 at eight pages; it waits on the markers).
- `npm run bench -- G`: T0 172.9 fps, T2 82.7 fps (budgets 60 and 30; R288c's run 172.2 and 85.3, R288a's 81.1 at T2). The bench
  draws no T1: a frame of the Maus's view, selected and on its way (300 draws, a page alone, three runs): p50 5.2 ms at 700 m/px
  and 4.6 at 1,500 on HEAD, 5.1 to 5.3 and 4.5 to 4.6 with this.
- R291 filed (this cycle's, R288c): in the balls look the Maus's marker stands up to 341 px from its place (1,500 m/px: south of
  Prague, 500 km from Berlin), since `heroClear` steps on up to four times by its vehicle's width.

## 2026-12-04 — R291: a hero's marker stands near its place (ADR-1218)

- R288c's, found at R290: the Maus's marker up to 341 px from its place in the ball look. `markers.ts`: `HERO_REACH` (2 heights,
  136 px) bounds `heroClear`'s steps, the other side taken when its own has no clear place in reach; `heroBeside`, `heroCover`; the
  offset across eased as the one down (`HeroLifts.across`, `besideOf`); the thin line to the box's nearest point. `MapView.ts`: the
  march arrow's start across too.
- `heroNear1938.spec.ts` (4, red on HEAD): all 14 heroes, both looks, seed 3739 at hour 2 (400 to 1,900 m/px) and seed 56951 at
  day 30 (500 to 1,758): 280 views, at most 135 px from the place, 16 beside it; 5 with a marker under the hero's by its picture's
  width (`PlacedMarker.covers`; T-42 about Moscow in 3, the Maus at 400 m/px, O-I), each with a point outside the hero's box that
  opens it with a click (6 clicks), none hidden whole. A first draft with 1.5 and 1.75 heights broke two cases of R131's unit
  test (its side kept past two markers, 103 and 129 px): the bar is 2. Up and down alone, three heroes: 5 of 36 views with a
  marker under it, one hidden whole.
- After the advisor's review: every hero and the month-old world (three heroes at hour 2 before); the cover read by the picture's
  width; `heroBeside` 6 px clear of a box (a stack's tag) and inside the view; R290's case check kept by look.
- `heroLifts.test.ts`: 9 (the reach, `heroBeside`, 2,000 random sets in two widths, the lifts across; R131's five as they were).
- `heroOrderLine1938.spec.ts` (R290's): its pixel reading counted the views with the marker 60 px over or under its place, and its
  case check one view under it in each look; the Maus now stands beside its place at 700 m/px and over it in the ball look. Both
  read the distance in any direction now; what it asserts of the line and the arrow is as it was. 12 of 12 with `heroNear1938`
  at eight pages.
- By hand: `heroStack1938`, `heroesClear1938`, `heroLooks1938`, `heroes1938`, `heroesRead1938`, `markers1938`, `markerStacks1938`,
  `orderLines1938`, `countryballs1938`, with the two specs above: 46 green on the final code (R14 on a phone green this time).
- No bench run: the bench draws no T1; the change is two more rectangle sums a hero a frame, a third where it covers one.

## 2026-12-05 — R292a: the news cues through one mix, richer, varied, held (ADR-1219, the user's decision)

- The user's request ("Let's improve the sound effects"), all four parts chosen: Batch 66, R292a to R292c.
- `shared/sound.ts`: `Note` gains noise (`wave: 'noise'`, filtered at `hz`), an oscillator's lowpass and a rise of its own; the
  eight cues rebuilt (a blast and rumble, a bugle with a snare, a tolled bell, a bass drum and horn, bells of two partials, knocks on
  wood, an engine's drone); `CUE_WET`, `cueSounds` (the cooldown), `variationOf`. `app/sound.ts`: `makeBus` (master gain, compressor,
  a convolver of hashed decaying noise), `playNotes`, `renderOffline`; the volume and the mute set the master gain.
- `soundRender.spec.ts` (new): each cue rendered offline at full volume: peaks 0.20 (air) to 0.62 (death), RMS 0.024 (town) to 0.075
  (death), silent 0.66 to 1.66 s after its start. `SOUND_WAVS=<dir>` writes the WAVs (sent to the user).
- `sound.test.ts` (10): the fake context makes the new nodes; the war's notes by source and filter; the volume read at the master
  (its notes' gains unchanged by it); the cooldown (a run of capitals held, a war at once); the variation.
- By hand: `sound1938`, `soundRender` green.

## 2026-12-05 — R292b: the interface answers (ADR-1219)

- `shared/sound.ts`: `UI_SOUNDS`, `UI_NOTES` (a refusal's two low buzzes, an order's radio blips, a select's tick up, a click),
  `uiSounds` (80 ms, the louder through). `app/sound.ts`: the `ui` channel, `Sound.ui`, `uiOn`, `uiAsked`, `uiSounded`,
  `renderUi`. `game.tsx`: one capture listener on clicks of controls; `SimClient.onCommands` (new) for an order sent;
  `onRefused` and an order's news `refused`; the selected formation, nation and played selection. Settings: "Interface sounds".
- `soundUi1938.spec.ts` (new, 1): six presses of the bar six clicks, all reaching the context; a formation selected; an order
  sent; Breakthrough for Germany at peace refused; the news's `asked` and `sounded` untouched; off in the settings, on again.
- `soundRender.spec.ts` (2): the four rendered: refused 0.214 peak / 0.035 RMS, order 0.155 / 0.023, select 0.044 / 0.009,
  click 0.081 / 0.011 (the click's first draft 0.003 RMS, too quiet: raised). Loudness read from the notes' start, 10 ms in.
- `sound.test.ts` (11). By hand: `settings1938`, `sound1938` green; `reviewBatch1938`'s banner test red on HEAD as well:
  filed in ROADMAP's list.

## 2026-12-05 — R292c: the battles in view are heard (ADR-1219)

- `shared/sound.ts`: `BATTLE_SOUNDS`, `BATTLE_NOTES` (rifles' crackle, a tank gun's crack, artillery's boom, a ship's gun and
  its roll, a torpedo's thud and spray, a dogfight's engine and guns, three bombs' crumps, flak's two cracks), `battleGain`,
  `rumbleOf`, `pickVoices`. `app/sound.ts`: the `battle` channel, `Sound.battle` (8 a snapshot, 24 a second, panned, at the
  zoom's gain), the rumble (looped noise under 110 Hz, set by each snapshot, falling to silence 1.5 s after the last),
  `battleOn`, `battleVoices`, `rumbleLevel`, `renderBattle`. `MapView.onBattle` / `battleHeard`: the snapshot's new shots and air
  marks on the screen and its formations in view in contact. Settings: "Battle sounds".
- `soundBattle1938.spec.ts` (new, 1): seed 1938 at day 14, fire1938's busiest square, 120 m/px, a day a second: 24, 24, 24, 15,
  15, 20 voices a wall second, the rumble 0.60; at 5,000 m/px nothing new and the rumble 0; paused the same; turned off nothing.
- `soundRender.spec.ts` (3): the eight battle voices: peaks 0.127 (rifles) to 0.327 (torpedo), RMS 0.009 to 0.060.
- `sound.test.ts` (13): the gain by zoom, the rumble, the pick of voices, the caps of a snapshot and a second, panners, silence
  paused, muted, off, far and before the press; none of it the news's.
- `npm run bench -- G`: T0 168.1 fps, T2 81.7 fps, PASS (budgets 60 and 30; R291's run 172.9 and 82.7). The bench presses nothing: the
  view computes `battleHeard` each snapshot, the sound stays locked.
- By hand: `fire1938`, `settings1938`, `sound1938`, `soundUi1938`, `soundBattle1938`, `soundRender` green (MapView changed).

## 2026-12-05 — R293: flags and swatches drawn as a breakthrough corridor's line (R286's)

- R292d's whole gate was red on three war-row tests, red at 6eed7b42 too. In a worktree: all three green at a1cb0617 (R285)
  and before; from 0c1760f4 (R286) two red, the third red at some later commits and not others (the script counted, it did not
  name them). R286 had put its `.legend-swatch.legend-corridor` rule at the end of the list of `.panel-swatch`,
  `.panel-flag`, `.rank-flag`, `.chip-swatch` (whose rule was `.legend-swatch`'s round corners and shadow): those took a yellow
  dashed border and square corners, 3 px wider, and the war row's names on a phone were cut before they had to be.
- `style.css`: the list given back its `.legend-swatch`; the corridor's swatch its own rule after it.
- `corridorTooltip1938.spec.ts`: the corridor's swatch dashed, a nation's flag in its panel solid and round (red on HEAD:
  dashed, 0 px). By hand: `reviewBatch1938` "row of banners" 8 × at 8 workers, `warBannerRows1938` 64 of 64 (4 ×),
  `corridorTooltip1938` green; the 72 specs that name a flag, a panel, a swatch or the ranking, 264 of 264 (4.7 min).
- Not this item's: `heroes1938` R14 (phone) was red twice in R292d's gate (hero 1473 not reached by taps); 1 of 4 red at
  6eed7b42, 8 of 8 green here. Filed with R292d.
- No ADR: it mends R286's look as R286 meant it (ADR-914).

## 2026-12-05 — R292d: what R292a to R292c's checks did not hear (ADR-1219)

- The advisor's review after R292c's push (it should have come before each commit, as PROMPT asks): single voices were rendered,
  never the mix; the rumble was a variable; the nuke was quieter than the death and the capital; the room was not measured.
- The room: wet against dry, the echo was 0.00015 RMS after the peace's bells: the convolver's normalising. The impulse is of unit
  energy now, `normalize` off: the room is 52 % (peace), 64 % (nuke), 43 % (death) of the dry cue's loudness, over 0.55 to 0.68 s
  later. The interface's share 0.08 to 0.03 (its tail had grown to 0.74 s).
- The nuke: a band of noise (420 to 120 Hz) and a sawtooth under 400 Hz; the death's bell down by a third, the capital's drums to
  0.55: RMS nuke 0.072, return 0.060, peace 0.055, death 0.051, capital 0.049.
- `Sound.battleLog`, `renderBattleMix` (the battles as heard, offline, with a cue on them), `renderRumble`, `renderCueDry`;
  `scheduleBattle` takes its time; `makeRumble`. `airSoundOf` (render/fx/air): a strike's hits at T3 silent.
- `soundBattle1938`: 122 snapshots of the fire at 120 m/px rendered with a nuke a second in: peak 0.684, RMS 0.082; at 1,000 m/px
  running no voice, the rumble 0.34; `battleHeard` and `battle` 0.10 ms a snapshot at p50, 1.7 ms max. `soundMeasure.ts` (new):
  the render's measure and the WAV, shared by the two specs.
- `soundUi1938` (3): the settings' sound rows at 1400 × 800 and 390 × 844 (`docs/evidence/R292/`, looked at). `sound.test.ts` (14).
- By hand: `soundUi1938` and `soundBattle1938` 8 × at 8 workers 32 of 32; `title`, `scenario1938h`, `settings1938`, `sound1938`
  18 of 18; `soundRender` 6 of 6.
- The R292b AT said "every button of the HUD's bar": the spec presses three of the eleven twice each; reworded in ROADMAP.
- The gate (a whole run: `soundMeasure.ts` is new beside the specs) was red on three war-row tests: R286's, mended first as R293
  (the user's call). `heroes1938` R14 (phone) red twice in it as well, 1 of 4 red at 6eed7b42: filed in ROADMAP's list.
- `npm run check` (the whole suite): green; 624 of 626 in the run, `heroes1938` R14 (phone) (filed) and `scenarioEditor1938` red
  there and green alone.

## 2026-12-05 — R294: close battles louder and sharper, a tank gun's shell heard landing (ADR-1219)

- The user's ask: louder close battles, more percussive, a tank shell's sound. Tanks and anti-tank guns fire `Weapon.cannon`
  (`weaponOf`); its notes were a thump and a tone, no hit.
- `BATTLE_NOTES`: each gun opens with a crack (noise high-passed, 0.5 ms rise). Tank gun: crack, a blast swept 2,200 to 250 Hz,
  a sine 120 to 42 Hz; at 0.19 s the hit: a triangle's ring 1,180 to 1,050 Hz, a crack, a crump 1,400 to 160 Hz. Artillery: a far
  boom, at 0.42 s a crack, a crump and a low sine. Ships' guns: crack, boom, at 0.56 s a burst and a splash. Rifles five cracks;
  bombs, flak and dogfights a crack each.
- `battleGain` 0.35 at 450 m/px to `BATTLE_CLOSE_GAIN` 2.4 at 15 (was 1); the rumble at T2 capped at 1 as before.
- `app/sound.ts`: the compressor's attack 4 to 10 ms (a crack passes before it acts), then a limiter (−2 dB, 20:1, 1 ms) and a
  `WaveShaper` soft clip (`softClip`: straight under 0.6, a tanh to 0.99 above; its curve spans −1..1, so a gain of 0.5 before it).
  Without them the fight peaked 1.59 (compressor alone), 1.065 (with the limiter).
- `soundRender`: a close tank fight of three seconds at 50 m/px: RMS 0.116 on HEAD, 0.192 now (+4.4 dB), peak 0.937; one voice's
  bar is now under the nuke's RMS and peak under 0.99 (was peak under 0.6: a crack peaks by design): tank gun 0.713 peak, 0.043
  RMS; artillery 0.889, 0.066. Cues: nuke 0.092 RMS, return 0.069, peace 0.064.
- The soft clip's peak is under 0.99 by its making, so a peak bar cannot fail: the fight has 0.64 % of its samples over the knee
  (the bar 2 %).
- The advisor's review: a cue of the news under a close fight. Projected on the cue alone, the war was 31 % of its level in the
  fight's mix (death 78 %, nuke 83 %): the compressor took it with the fight. `duckBattle`: the battles' channel (fire and
  rumble) to `BATTLE_DUCK` 0.25 over a cue's notes, back in 0.25 s after: war 65 %, death 95 %, nuke 100 % (0.4: 53 %).
- The compressor's slower attack moved the cues and the interface too: nuke RMS 0.072 to 0.092, return 0.060 to 0.069;
  refused 0.035 to 0.042, order 0.023 to 0.030, select 0.009 to 0.008, click 0.011 to 0.008 (all still over their floors).
- The hits fall at `LOOKS[...].flight` of `render/fx/fire` (190, 420, 560 ms, fixed by weapon): heard as the tracer lands.
- `sound.test.ts` (16): the soft clip straight under its knee, rising, under 0.99 at ±2; each hit at its tracer's flight.
- `soundRender`: a voice's bar was peak under 0.6, now its RMS under the nuke's and peak under 0.99 (a crack peaks by design).
- By hand: `soundRender`, `soundBattle1938` (the mix with a nuke under 0.99), `soundUi1938`, `sound1938` green, 12 of 12.

## 2026-12-05 — R295: a tank gun told from rifles by its bass (ADR-1219)

- The user, on R294's sounds: tanks and infantry sound alike. Measured (`bassShare`, energy under 250 Hz through two one-pole
  lowpasses): rifles 0 %, tank gun 36 %, artillery 70 %, ships' guns 69 %. The tank's low part was 0.2 s at 120 to 42 Hz, and
  its crack (2.5 kHz high-passed, full gain) was a rifle's.
- `BATTLE_NOTES.cannon`: crack at 1.5 kHz and 0.55; blast 1,600 to 110 Hz over 0.3 s; a punch 190 to 70 Hz; a boom 95 to 38 Hz
  over 0.5 s; a sawtooth 72 to 40 Hz under a 260 Hz lowpass (harmonics a small speaker plays); under the hit a thud 85 to 36 Hz.
- The first draft (its body at 1.0 to 1.3) made one tank gun louder than the nuke (RMS 0.115), the war 49 % over the fight and
  2.4 % of the fight over the knee: the body scaled to 0.51 of it. Now tank gun 74 % bass, RMS 0.068; the fight 0.237 RMS, 1.47 %
  over the knee; war 63 %, death 92 %, nuke 98 % over it.
- `soundRender` (8): the bass shares, tank over half, rifles under a tenth. By hand: `soundBattle1938` (nuke mix peak 0.903),
  `soundUi1938`, `sound1938`, `sound.test.ts` green.

## 2026-12-05 — R296: tanks and rifles apart by size and space too (ADR-1219)

- The user, after R295: "Needs more". The bass shares were 74 % and 0 % already; what was alike was size and place: a rifle burst
  RMS 0.031 (half a tank gun's), both ringing about as long, both 0.3 into the room.
- Rifles (`smallArms`): six snaps, high-passed at 3.9 to 4.2 kHz, and pops at 2.3 to 2.5 kHz (Q 1.2), all two fifths quieter:
  RMS 0.018. Tank gun: the boom 0.85 s; a roll of three swells of low noise (320, 260, 220 Hz falling, at 0.06, 0.36, 0.64 s).
  Lowpassed white noise keeps about 1 % of its energy under 300 Hz: the swells at gains 2, 1.4 and 1 (at 0.45 they were not
  heard: the ring stayed 0.66 s). `BATTLE_WET` a share a sound: rifles 0.1, tank gun 0.5, artillery and ships 0.45, bombs 0.4.
- The roll cost the mix: at the close gain 2.4 the war was 58 % over the fight and 2.26 % of it over the knee; 2.0: 62 %, 2.02 %;
  1.8 with the swells: 2.04 %; 1.6: war 65 %, death 93 %, nuke 99 %, 1.82 %, the fight RMS 0.254 (0.116 before R294).
- `sound.test.ts`: the close gain's bar was "2 or more" (R294's value); it meant louder than before (1): now "over 1", the
  fight's loudness bar in `soundRender` the measure. The third swell first ended at 1.3 s, past a voice's 1.2 s bound: moved in.
- `soundRender`: a tank gun three times a rifle burst's RMS (3.8) and ringing 0.5 s longer (0.92 against 0.36; `ringSeconds`).
  By hand: `soundBattle1938` (nuke mix peak 0.900), `soundUi1938`, `sound1938` green.

## 2026-12-06 — Music: the user's choice, R297 filed (ADR-1220)

- The user asked what the options for music were. Five sketches made in Web Audio on a page outside the repo (no file): a
  peacetime pad, a crisis drone, a war ostinato, a march tune, and the first three mixed by a tension lever. Each played in the
  browser pane with no error (peaks 0.09 to 0.38 through a compressor); the user listened.
- The user's verdict: the peace, crisis and war pieces kept, the march not. ADR-1220 records it and how the music is to play;
  R297 added to Batch 66 (sound), its AT measured offline as R292a's. No code changed.

## 2026-12-06 — R297: music made in code, following the world's tension (ADR-1220)

- `src/shared/music.ts`: the three layers' phrases as notes (peace 8 s, crisis 12 s, war 10 s; bells and clusters from a hash of
  the phrase's number), `layerLevels`, `tensionOf`, `easeTension`. `src/app/music.ts`: each layer through a fader into the
  music's channel, own room and duck; notes given to the context 0.4 s ahead from phrases made 0.8 s ahead, on a 200 ms timer
  that runs only while the music is on. `Sound.onStats` eases the tension by the ticks since the last statistics.
- Settings: "Music" (off by default, `warsim.music`) and "Music volume" (`warsim.musicVolume`, 25 to 100 %).
- Measured through the whole graph offline (`soundRender`): each layer alone 30 s, peak 0.115 to 0.273, RMS 0.029 to 0.035
  (at the settings' first volumes, the sound's 50 % and the music's full, 0.015 to 0.017: the music's volume full at first, as
  at 50 % of both it fell to about 0.008, under the AT's floor);
  the mix at tension 0, ½ and 1 RMS 0.029, 0.031, 0.035. A cue over the music: war 88 %, peace 97 % of its level alone. The
  two renders put the cue a few samples apart (4 for the war's) and the peace's pure tones turn over at half a period, so the
  projection is read at the best lag within 5 ms (at no lag the peace read −10 %; the music's own dip under the duck, taken
  out of the baseline first, was not the cause).
- The tension over runs (`tools/diag/musicTension.ts`): by wars fought within ten days the replay was 0.01 in 1938, 0.27 in
  1942 and 0.08 in 1943 (its wars seldom meet in battle); by every war, 0.10, 0.27 in 1939, 1.00 in 1942 to 1944, 0.66 in
  1945, 0.04 in 1946, 0.6 in Korea's years, 0.48 in the 1980s. Random seeds 7 and 11 (60 nations, 20 years): a year's mean
  0.11 to 1.00 and 0.14 to 0.97, most years crisis or war (by wars fought they were 0.05 to 0.90: the count of every war leans
  them toward war, seed 7's peace silent until 1947).
  The 1938 world free (the default game), seeds 99 and 7, 20 years: a year's mean 0.13 to 0.83 and 0.34 to 0.99, mostly the
  crisis with spells of war (1952, 1951) and of peace (1955); the land in a war fought within ten days 0.01 to 0.47. Drawn in `docs/evidence/R297/`.
- `npm run bench -- G --music` (334 notes over the stages): T0 391.1 fps, T2 152.2; the same code without: 393.2, 155.4.
- By hand: `music1938` (3), `soundRender` (the two of R297 and the eight before), and the 16 specs that open the settings
  panel, 86 of 86, both projects; `music.test.ts` (6), `sound.test.ts` (16).

## 2026-12-06 — R298: the music follows the nation played; on by default (ADR-1221)

- With a nation played, the tension is its own (`playerTension`): at peace half the world's, at war unfought 0.5 (or half
  the world's), at war and fought 0.75 to 1 by its men on its fronts; watching, the world's. `Sound.onStats` takes the
  statistics' player and fronts; a change of the nation played takes the new one's at once. No sim, worker or protocol change.
- The user, while it was built: the music on by default (`warsim.music` on unless '0'); the bench keeps it off unless `--music`.
- The tension played over 20 years (`tools/diag/musicTension.ts`, a sixth argument the nation): 1938 seed 99 as Germany a
  year's mean 0.06 to 0.66 (crisis and war in its wars of 1938 to 1942 and 1952), as Sweden 0.06 to 0.43 but for its war of
  1940 (0.63), the world's 0.13 to 0.81 beside both; random seed 7's first nation 0.75 to 0.93 in 1939 to 1945, 0.09 to 0.64
  after. Drawn in `docs/evidence/R298/`. Sweden's crisis and war come only in its own wars (1940, 1947 to 1948, 1952).
- The fronts' men are summed, a formation near two fronts counted at each: Germany's fought days of 1938 to 1941 have a
  share of 0.05 to 1.42 (tenth to ninetieth centile, median 0.59), at 1 or more on 23 % (most 2.87). Kept (capped at 1; no
  protocol change), written in ADR-1221 and SPEC.
- By hand also: the 14 specs that open the settings panel (73 of 73, both projects) and the perf spec, with the music on by default.
- By hand: `music1938` (4), the sound specs and the settings specs, 18 of 18 on both projects; `music.test.ts` (8),
  `sound.test.ts` (16).
- The user: "Does it start on click from the main menu?" It did not. Now the game tries its audio as it opens
  (`Sound.tryEarly`): in Chromium the title screen's press lets it sound (86 notes scheduled before any press in the game,
  seen in the browser pane); held, the audio is dropped so the first press in the game makes it as before (kept with the
  audio held, `soundUi1938` lost the first press's click: 5 of 6). `music1938` gains the title-screen case (red without it).
- The user: on a phone the cues heard and no music. Measured above 300 Hz (a phone speaker's floor), the music was 0.0045
  to 0.009 RMS, the quietest cue 0.022. On a touch screen the music's low part now also sounds by its harmonics (a shaper,
  high-passed at 300 Hz): 0.020 to 0.026 there, the news over it unchanged (88 to 97 %); a desk's music is the same.
  `soundRender` gains the phone's measure and the news over a phone's music; `music1938` a phone known and played after a
  tap, a desk not a phone. Not tried on a real phone here.

## 2026-12-06 — R299: the Diplomacy toggle on an iPad too (ADR-1222)

- The user: an iPad has no right click and no long press to a nation's menu, as an iPhone. The toggle was shown at a phone's
  size alone; now on any touch screen with no mouse too (`TOUCH_QUERY`). `touchMenu1938` gains an iPad upright and on its
  side (the toggle, then Poland's menu by a tap) and a desk with a mouse (none); 5 of 5 on both projects, and the specs
  that emulate touch, 62 of 62.
- The user: an iPad with a trackpad has no right click either. Its primary pointer is then fine, so the toggle went. Now
  `(any-pointer: coarse)` or `isIPad` (iPadOS Safari names itself a Mac; its touch points tell it). `isIPad.test.ts` (4),
  `touchMenu1938` 7 of 7 on both projects, the touch specs 62 of 62. Not tried on a real iPad.

## 2026-12-06 — R300: the menu's countryballs move

- The user: "Can we make the Countryballs animated on the menu screen?" Each head ball moves by what it wears (a helmet hops
  with a squash, a hull rocks, treads rumble), in CSS with its own time; the chosen nation's ball hops on its button;
  none with reduced motion. `titleBalls.spec.ts` 15 of 15 (five new). Seen in the browser pane, a helmet's crown inside the
  row at the top of its hop.

## 2026-12-06 — R301: a battle beside the title's name (ADR-1223)

- The user: one ball of a kind on each side, fighting, random or cycled per load. Cycled: riflemen France and Germany,
  tanks Germany and the Soviet Union, ships Japan and the United States; they fire in turn, the one hit flinches and flashes.
  Seen in the browser pane frozen mid-shot and at the bursts; the bursts first landed at the field's edge, short of the
  ball, so a shot now reaches on to the ball (`--reach`) and the field is drawn above the fighters. The reduced-motion rule
  first lost to the arms' own rules (the tanks crept on): made as specific. `titleBalls.spec.ts` 22 of 22.

## 2026-12-06 — R302: the fighters' eyes angry

- The user: "Shouldn't they have angry eyes when fighting?" Always angry in the battle (they are always fighting), drawn as
  the map's shader draws an engaged ball's. Seen in the browser pane at 240 px: the brows fall toward each other; the
  buttons' balls calm. A first test (white above the brow is gone) failed on France, whose white stripe is behind the
  eyes: the test reads the brow's dark line instead.

## 2026-12-06 — R303: the fighters squint when hit

- The user, asked: yes. A squinting image (eyes 0.35 high, the brow kept) over each fighter, shown through its hits.
  The slit is mostly outline at 64 px, so the test reads the lowered brow's dark line, not white inside the slit.

## 2026-12-06 — R304: the replay's Second World War heard as the war

- The user: the replay's war sounds mostly like the crisis. Played, it was: a nation at war with no battle in ten days sat
  at 0.5, and the replay's wars seldom meet in battle (Germany, Britain, the Soviet Union 0.5 to 0.67 a year in 1940 to
  1945). Watching, the war led every day of 1942 to 1944 already. At war it is now 0.5 + half the world's: played as Germany
  or Britain the war leads every day of 1940 to 1944. `musicTension.ts` gains the days each year the war leads.

## 2026-12-06 — R305: the music louder

- The user: too quiet, even on a PC. At the first volumes (the sound's 50 %) each layer was 0.015 to 0.017 RMS. Twice the
  gain: 0.029 to 0.035, peaks at most 0.53 at full, the news over it as before. `soundRender.spec.ts` 11 of 11, its floor
  at the first volumes raised to 0.025.

## 2026-12-06 — R306: the war heard on small speakers

- The user: yes, brighten it. Louder octave strings alone moved the war above 300 Hz from 0.0089 to 0.0125 (short notes);
  held high strings on each bar's chord brought it to 0.0158, near the peace's 0.0183. `soundRender.spec.ts` 11 of 11.

## 2026-12-06 — R307: main, sound and music volumes (ADR-1224)

- The user: the cues drown the music, and there is no way to hear it alone. Three volumes with 0 %, "Event sounds" a
  switch, no mute or music switch. The sounds go through a channel of their own, the music to the master by its own. A
  volume never kept first read as 0 (0 is a volume now): every music test red until the loader took the default.

## 2026-12-06 — R308: Settings' Main menu in place of New game (ADR-1224)

- The user: remove New game in the settings, Main menu in its place, the other Main menu gone. The panel's new-game part
  went whole (its seed and options made nothing else); the tests of the options moved to the title screen's form, which
  is the same component. App no longer takes the game's options.

## 2026-12-06 — R309: the music page in the repo

- The user: update the music sketch page, and keep it in the repo. It was R297's sketches, copied notes and a march
  since dropped; now `tools/musicPage/` bundles the game's own music code into one page, so a change of the music is
  heard there by rebuilding it. Docs: `docs/TOOLS.md`.

## 2026-12-07 — Batch 67 filed: the sound's second pass (ADR-1225)

- The user asked for a review of the music and the sound effects. It was measured, not heard: every sound through the
  game's own graph, nine minutes of the running game at three speeds, the code. Thirteen points
  (`docs/evidence/R310/review.md`), four samples. Asked which to take, the user took all twelve that are work: the
  war silent at the watched zoom, the low cues and the music lost on small speakers, the news at speed, the war's
  20 s loop, shots all alike, the main volume changing the mix, the blast for news with no blast, a sound for the
  played nation, the heartbeat against the timpani, the music slow to answer, cues from a hidden tab, pause, speed and
  the title silent. The bars are read again at HEAD in `soundRender`'s measure: above 300 Hz the death 0.0067 RMS of
  0.0601, the nuke 0.0269 of 0.0924 (the fourth there). The news's rule was tried on the review's logs before it was
  filed: the soft cues' part alone left seed 99's war ducked 62 to 85 % of the time (its cues are wars and capitals),
  so the loud ones are thinned too, three at once and one in 5 s.

## 2026-12-07 — R310a: the low cues heard on small speakers (ADR-1225)

- Four cues were nearly all under 300 Hz, where a phone's or a laptop's speaker plays little: the death's bell kept 11 %
  of its loudness there, the capital's drum 24 %, the nuke 29 %, the air's drone 41 %. Each has a middle layer now: the
  bell its strike note's partials (4, 6 and 8 times the hum, a little sharp, so the note is heard where the hum is not
  played) and a clapper's tick; the drum a slap and two of a skin's modes, its horn held with an octave over it; the
  blast a crack and a roar held a third of a second and falling to the cue's end; the engine its harmonics to 1.6 kHz and
  more wind. All four at 56 % or more above 300 Hz, the nuke the loudest there too (1.24 times the peace's bell).
- Tuned in a scratch page that plays candidate notes through the game's own graph and reads them with the spec's measure.
  Found there: noise through a wide band-pass is hiss (as much over 3 kHz as under 1 kHz), so the roar is low-passed
  noise; a struck horn left the capital at 43 %, a held one carries it; the room answers each pitch its own way, so a
  cue's share moves with a play's detune (the death 53 to 60 %): the test reads both ends.
- The "heard over" tests on the changed cues (the advisor's ask; R297's read the war's and the peace's only). Over the
  close fight all eight pass, 64 % the least. Over the music, read R297's way, the death gave 52 % and the nuke 59 % (33
  and 86 at HEAD), and the same figures with no music in the render at all. The cause is not the cues: Chromium plays an
  oscillator at 440 Hz until the render block after the `setValueAtTime` that gives it its pitch (a bare context shows
  it), so a note's phase turns with where it starts, and a cue 10 ms into a render is not the samples of the cue at 6 s.
  The item's own test places its reference where the cue stands in the mix: 100 %, all four, and all eight at HEAD.
  The tick and the bells' swing with a play's detune are on ROADMAP's list, not mended here (ADR-1191).
- For later ATs: a new context's compressors take half a second to settle. A quiet tone 10 ms into a render reads 3.3 dB
  under the same tone at 1 s or later, and every solo figure of `soundRender` is read 10 ms in: figures compare with one
  another, not with a sound in a running game.
- Specs by hand: `soundRender.spec.ts` (13 of 13), `sound1938.spec.ts`; `tests/unit/sound.test.ts` (17 of 17).

## 2026-12-07 — R311: the news at speed (ADR-1225 (2), (3) and its addendum)

- At four days a second the replay sounded a cue every 2.4 s and a free game at war one every 1.8 s, and the music was
  down under them 50 to 74 % of the time; at Max 67 to 95 %. Now (`paceCue`, on the clock's seconds): of the soft cues,
  a town's knock and the air's drone, at most one sounds in 6 s, and the music stays up under them; of the loud ones
  three with no wait, then one in 5 s (a bucket), the nuke outside it. A tally's kind in a message's news asks for no
  cue (the month's air figures sounded every month of a war though R280 keeps their row off a ticker with headlines);
  its row new on the ticker still does. The review's six logged windows through the rule: the music down 28 and 33 % of
  the time at ×7, 11 and 31 % at Max; at the default speed every loud cue as before.
- Built narrower than ADR-1225 (2) recorded: the battles still dip under a soft cue. The question the user answered
  said "Soft cues stop ducking it", the music; with no dip the air's drone read 48 % of its level over a close tank
  fight, under the 60 % R310a's test asks of every cue. The addendum says so.
- The bucket is by arrival: in seed 99 at Max 20 of 66 loud cues sound, 8 of 34 wars, 8 of 18 capitals, 4 of 8 peaces,
  none of 6 deaths. Tried on the logs and not built: a kind not heard for 15 s goes first (3 of the 6 deaths, the music
  down 34 %). The bucket was not in the user's question; it is theirs to change, and this figure goes to them.
- The browser spec waits, after each window's pause, until neither the tick nor the statistics have moved for 1.2 s: the
  step under way when the pause comes arrives after it, and its news with the statistics up to a second later (the
  first draft counted a war of the Max window in the paused one).
- Specs by hand: `soundNews1938.spec.ts` (2 of 2), `soundRender.spec.ts` (13 of 13), `sound1938`, `soundBattle1938`,
  `soundUi1938`, `music1938` (29 in all); `tests/unit/sound.test.ts` (21), `music.test.ts` (8), and the four other unit
  files that ask a kind's cue. Samples to the user: 45 s of each world's news at ×7 over the music, before and after.

## 2026-12-07 — R312: a front heard from afar (ADR-1225 (1) and its addendum)

- Watched, the war made no sound: the guns are heard under 450 m/px and a cut of the director is 780 to 3,850 m/px. Now,
  where no shot is heard, the formations in view in contact are distant guns (`FAR_NOTES`: a dull thump with a soft start
  and its roll, a battery's two, a crackle of rifles; no crack, low-passed at 1.5 kHz, in the band a small speaker
  plays), each panned to one of those formations, up to 1.4 a second of the clock by the square root of those in contact
  over 30. By how many km the view is across (`BattleHeard.kmAcross`), not by m/px: full up to 3,000 km, none at 6,000, so
  a phone's cut sounds as a desk's. The rumble's rule is as it was.
- How it is scheduled: each due a wait after the last gun (0.4 to 1.6 of the mean), on the snapshots' own clock, given to
  the context up to 1.25 s ahead (a snapshot comes once a second at the slowest speed). So a silence ends with a gun at
  once, more formations in contact are answered at once, and a view dragged in and out brings no gun each time. All of
  it behind one gate, with the echo's send after it: the snapshot that finds the game paused, the page hidden or the
  view down at the guns shuts it in 30 ms (a pause sends one at once; at the slowest speed the next is up to a second
  away), turning the sounds off shuts it at once, and what was given ahead is not heard. With no snapshot it falls by
  itself after 1.5 s, as the rumble does.
- Read before the rate was fixed (the advisor's point): Watch mode on HEAD at four days a second. A cut with a fight in
  view has mostly 3 to 29 formations in contact, for 1.5 to 7 s, the count jumping between snapshots; in proportion that
  is one gun or none a cut, by the root a few. Recorded as mine in ADR-1225's addendum.
- The same reading found the limit: most of a watched game's time no formation in view is in contact (the replay 78 to
  95 % of the time at a cut, seed 99 43 to 67 %). The far front is silent then, as it should be; how much of a watched
  game shows a fight is the director's and the replay's matter, on the "Found" list.
- The level sits where the item's bars put it: with the rumble counted at a desk's cut the guns have half of the 0.02.
  The user's samples carry it alone and under the crisis's and the war's music; `FAR_GAIN` is one number.
- An offline render of everything at once made the layer look dear (15 % of real time): every node of the minute exists
  from the start there. Scheduled as the game schedules it, 4.9 % at full, of which 2 is the room's echo kept fed (the
  rumble alone 1.1 %, the music 7.7 %, a close tank fight 35 %).
- Specs by hand: `soundRender.spec.ts` (14 of 14), `soundBattle1938.spec.ts` (2 of 2), `music1938`, `sound1938`,
  `soundNews1938`, `soundUi1938` (31 in all); `tests/unit/sound.test.ts` (25). The far-front render eight times at
  once (`--repeat-each=8`): the same figures each time, the desk's 0.0190 against the bar's 0.02.
- The advisor's review before the commit: the gate is of its audio context, and `unlock` lets a failed context go, so
  the gate is made anew on the next (a gun of one context joined to a gate of another would throw in the view's
  snapshot handler); "hidden" is shut by the next snapshot, not by the page's own event (R320 is the hidden page's
  item); the samples rendered again from the final tree, alike to the last digit.
- `npm run bench -- G`: T0 169.5 fps, T2 81.7 (budgets 60 and 30), PASS; a tree equal to HEAD in the same hour 167.1 and
  82.0 (the machine's slower mode, as at R288c and R292: the record of 1 December has 404 and 158). The bench presses
  nothing, so no sound runs in it.

## 2026-12-07 — R313: the heartbeat and the timpani in step (ADR-1225 (8) and its addendum)

- The crisis's heartbeat came every 1.2 s in a phrase of 12 s, the war's timpani every 1.25 s in one of 10 s: where both
  sound (tension 0.55 to 0.84) they drifted through each other every 30 s. One beat now (`MUSIC_BEAT`, 1.25 s, four of
  the war's eighths): the crisis's phrase is ten of them, its drones, tones and swell by 12.5 over 12 in place and
  length, a heartbeat's two thumps as far apart as before. The scheduler is untouched: the layers begin together
  whenever the music starts, and each phrase is whole beats.
- `tests/unit/music.test.ts` (10; 2 new): the notes (200 heartbeats and 200 timpani strokes of 250 s are the beats 0 to
  199, exactly) and the game's scheduler on a counted context (a step every 200 ms: both from one moment and on one
  beat, again after the music was off and after a mute). Both red with the heartbeat back at 1.2 s.
- By hand: `soundRender.spec.ts`, `music1938.spec.ts` and `soundNews1938.spec.ts` (every spec that turns the music on),
  25 of 25. The crisis alone 0.0573 RMS for 0.0591 (4 % fewer
  heartbeats), the mix at tension ½ 0.0595 for 0.0614; every bar holds.
- What the ear gets beside the end of the drift: every beat carries both strokes. Rendered 64 s at tension 0.6 and 0.7,
  the loudness is the same (0.0495 RMS at 0.7), the peak 0.45 to 0.49 in every 10 s where it was 0.27 to 0.44 as the
  two met and parted. The user's sample: 32 s before and 32 s after at tension 0.7.

## 2026-12-08 — R314: the war's music varies (ADR-1225's addendum)

- The war's phrase *k* + 2 was phrase *k* note for note: one loop of 20 s. Now every phrase is made from the hash of
  its number (`warPlan`): each two phrases four chords of D minor ending on the dominant, one of four progressions
  begun at home and one of four begun away by turns, so no pair is the pair before by the rule; one of four figures
  for the strings' bar; a section a phrase (the strings alone, with the timpani, in full with the brass and the snare;
  never the strings alone twice); one of four figures for the timpani's beats. From tension 0.75 to 1 (`warWeight`) a
  phrase is fuller, the lighter one and more notes.
- Two things the item's words did not say, both in the ADR's addendum. A held D under the strings alone: the timpani
  were six sevenths of the war's loudness, and a phrase without them was a quarter as loud as its neighbours. And the
  weight's top is bounded by R298's bar (a phone's music twice a desk's above 300 Hz): the first build, an octave above
  in every section, passed that test at 0.016 only where it reads and failed on 16 of 95 stretches of two phrases
  elsewhere. Rebuilt so that the weight brings the brass and the snare to the phrases with the timpani and no octave
  above there: 2.09 or more on every phrase of 96 at weights 0 and 1, and the new render test holds each section's
  first phrase to it. Three fifths of them at the full weight, not all: the advisor's note that at tension 1, where
  the loop was heard, every phrase with the timpani in full left two sections; now 19.0, 16.6 and 64.4 %.
- `tests/unit/music.test.ts` (17; 7 new, R313's two restated to "every stroke that sounds is on a beat", the
  heartbeat's half as it was). On HEAD's notes phrase 2 is phrase 0: the new first test is red there by what it asks.
- `tests/e2e/soundRender.spec.ts`: a new test (each section alone at weights 0, ½ and 1 on a desk, at the first
  volumes and on a phone; four windows of 30 s at weights 0 and 1), and R310a's low cues also over the strings alone
  (99 to 101 %). By hand with `music1938` and `soundNews1938`: 26 of 26. The war alone is 0.0657 RMS for the loop's
  0.0717 (fewer timpani strokes), the mix at tension 1 0.0707, the three mixes within 1.20 (bar 2).
- `npm run bench -- G --music`, the fullest phrases pinned (`Sound.musicFullness`, 132 notes a phrase at most): T0
  404.0 fps, T2 155.3 (budgets 60 and 30), PASS. Its record files were put back: the kept record is the release's.
- The music page (`tools/musicPage`): the War record's fullness follows the tension lever (pressed and moved by hand:
  60 % at a tension of 90 %, no error).
- The advisor before the commit: nothing in the notes; the main sample at the weight the loop was heard at (tension
  1), the strings-alone sample cut to its own phrase, the played nation's weight stated with R304's floor.
- The user's samples (sent): the loop and then 90 s of the new phrases at tension 1; three phrases at tension 0.75
  and the same at 1; a phrase of the strings alone on a desk and as a phone gives it; tension 0.7 before and after.

## 2026-12-08 — R315: no two shots alike (ADR-1225's addendum)

- A play of a battle sound was its written notes, a little detuned and quieter, its noise cut from one place: one
  sound, play after play (two bursts of rifles 1.00 alike sample for sample). Now a play is the *n*th of its sound
  (`battlePlay`; a count a sound, where one count served all eight): one of the sound's shapes (six of rifles, four
  of each other), dealt as from a bag so that no two running are one shape (`battleShape`); its own gaps, pitches and
  levels; a detune by the sound (±200 cents of rifles and flak, 30 of the guns); its own place in the noise.
- Built by measure, in a scratch harness of the game's own graph, before any test was written: each sound's plays
  against its bars, then the close tank fight. Three things the item's words did not say came out of that, all in the
  ADR's addendum. Rifles' bursts are 0.24 s at most to the last crack (written 0.32): R296's half second of ring
  between any two plays read 0.46 to 0.48 with bursts as long as written. A tank gun's and a shell's low thumps are
  drawn a little under written: the fight's share over the clip's knee was 2.14 % at one place in the plays, and tried
  note by note it was the low sines that took it there, not the roll's swells (the advisor's guess, tried first) nor
  the cracks. And a play is read with the compressor open: a flak burst read a fifth of the next one, and the cause
  was the measure (a new context's compressor), not the play.
- The fight's figure over the knee is not one number: 1.75 to 1.95 % on main by where its count of plays stood, 1.82
  where the test reads. So the new tests read the fight at eight places (1.42 to 1.85 %; 1.54 at the test's).
- A reading that looked like a fault and was not: against a cue rendered alone after 0.3 s the news over the fight
  read 30 to 45 % of its level (the air's, the war's), where R294's test reads 65 % and up. Cold against warm the cue
  alone is not the same samples (the war's 0.81 alike, the air's 0.44, best 43 samples apart): the 440 Hz entry of
  ROADMAP's list, met again. Against the cue alone placed where it is in the mix, R310a's way, every cue is 83 to
  99 %, and was 84 to 99 % on main. The new test of the news over the fight reads so; R294's own is as it was.
- `tests/unit/sound.test.ts` (28; 3 new). Each new one was run against a mutation of what it asks and went red: one
  count for every sound, the play's place in the noise not given, its pitch not given, the rule between bags off, a
  shell's hit 20 ms before its tracer in one shape, a burst of rifles over `RIFLES_SECONDS` in one.
- `tests/e2e/soundRender.spec.ts` (19; 4 new): 16 plays of every sound against R292c's, R295's and R296's bars; two
  plays running of rifles and of flak (0.45 and 0.52 in the median, 1.00 for main's play by the same measure); the
  fight at seven other places in the plays; the news over it at three. By hand with `soundBattle1938` and
  `sound1938`: 22 of 22.
- Found, for the user (ROADMAP's list): the render tests read a sound alone through a compressor not yet open, so the
  written sounds' figures are up to 44 % low and R296's ring reads 0.56 where it is exactly 0.50.
- The advisor before the commit: nothing blocking; three claims said more than the tests show. "Between any two
  plays": read then with each play's own level in, and thinner than main's at the worst pair (2.99 times at the worst
  of 96 plays of each for main's 3.25, the mean 4.4 for 4.0): recorded as it is, in the ADR and the item's line, and
  not tuned. "Wherever a game's plays stand": eight places are tested, twenty were measured; the tests' titles say
  so now. And the written sounds are no longer what is played: SPEC and the ADR say which tests read them.
- The user's samples (sent before the commit): eight bursts of rifles and eight of flak, six sticks of bombs and six
  dogfights, six tank guns and six shells, and the close tank fight, each before and after.

## 2026-12-08 — `cityNames1938`: the T0 watch covers names that go and come (ADR-1227)

- R316's gate ran the whole browser suite (a helper changed) and was red on `cityNames1938`'s T0 case, "0 fades begun",
  in the run and again alone; HEAD without R316 the same. The case's own flake: its watch (120 frames, 100 ticks at the
  least) held one brief passing of a counter by Barcelona's name, seen or not by the frames drawn (red 1 run in 4 at two
  commits of 6 December, 1 in 8 at HEAD), and in a loaded suite it ended before it.
- The T0 case watches 600 ticks at the least (`WATCH_T0`): five names go and come by then. Its assertions are unchanged.
  By hand, `tests/e2e/cityNames1938.spec.ts`: the case alone 16 of 16 (12 to 20 fades begun, no jump), eight at once on
  the performance cores 16 of 16 (12 to 22); the file 3 of 3.
- Found, for the user (ROADMAP's list): Windows ran this session's processes on the eight efficiency cores alone that
  day, and the browser suite with them (27.6 min for 9, seven red in the run, six green alone); pinned to the
  performance cores eight pages at once are as fast as they were. The gates from here are started pinned (`start
  /affinity FFFF`).

## 2026-12-08 — R316: one balance at every main volume (ADR-1225's addendum, ADR-1226)

- The main volume stood before the compressor, which holds a close fight and lets the music and the news through, so
  the volume changed the mix: read on main through the game's own renders, each given a main volume, a close tank
  fight was 15.2 dB over the war's music at 25 %, 14.0 at the default, 12.3 at 75 % and 10.7 at 100 %. Now the
  compressor is driven as at the default at every volume and the volume is a gain after it (`volumeGain`): the fight
  is 14.04, 14.04, 14.03 and 13.91 dB over the music at the four steps, and the default renders as main's to the fifth
  figure.
- In the advisor's order: the renders given a volume first, main read at the four steps, then the graph. The first
  build had the volume after the limiter too (the advisor's first word: the clip then bounds every step). Measured, it
  did not: at the default's drive a gain after the limiter leaves a close fight's cracks to the clip alone, and "the
  fight as loud as the old 100 %" (+2.69 dB) read 1.91 to 2.47 % over the clip's knee at the eight places R315's
  tests read (bar 2) and a peak of 1.002. Both places were then read at nine gains from −6 to +3.5 dB and at
  twenty-four places in the plays at +2 and +2.5: between the compressor and the limiter the peaks stay 0.89 to 0.91
  and the balance moves 0.13 dB at +2 dB; after both, 0.94 to 0.98 and 1.01 at +2.5. The advisor, shown the tables:
  take the place between the two, read the low side before settling it (14.04 dB at −6 dB in both places), and take
  +2 dB as the top, the question's own figure, with margin (1.62 % at the worst of twenty-four).
- The steps are −6, 0, +1 and +2 dB. The question said "steps even in dB"; with the default kept the room above it is
  2 dB, so even steps are 1 dB and 25 % would be nearly the default. Put to the user as ADR-1226, proposed, with a
  table and two samples (the four steps under the old volume, the built one and the even one; twelve seconds at 100 %
  before and after). The user: "Keep as built".
- `tests/unit/sound.test.ts` (29; 1 new, the law's; R292a's and R307's tests restated on the volume's gain, with the
  drive unmoved at every volume and when muted). Six mutations, each red: the volume not by the law, a mute not
  silent, the drive by the volume, the default's gain not 1, a step lower than the one before, no way down to silence.
- `tests/e2e/soundRender.spec.ts` (21; 2 new): the music and the close fight at the four steps, the fight at three
  places in the plays at each; at the default the music, the fight and every cue alone and over the fight against
  main's figures; the loudest cue and the one that keeps the least over the fight at the other steps. Red on the
  volume after the limiter (the fight's peak 0.95 at 100 %, bar 0.92) and on main's graph. By hand with `music1938`,
  `soundNews1938`, `soundBattle1938`, `sound1938` and `soundUi1938`: 38 of 38.
- Four older tests of a sound's own level failed at the new 100 %, which is 4 dB quieter for all the compressor does
  not hold: R312's far front, R292b's interface sounds, R298's and R306's music above 300 Hz, R314's sections. No bar
  was lowered where it stood: each is read at the default, where the game is what it was, with the bar at half, and
  the readings there are half the old 100 %'s to the figures read (the ADR's addendum lists each). The tests left as
  they are read the new 100 %: their floors are 4 dB nearer and hold, and two kinds of bar are easier by as much (the
  rumble's peak, a sound's end against −60 dB of full scale), listed there too.
- The advisor before the commit: nothing in the code. `soundBattle1938` reads the far front of a running game at 100 %
  under the ceiling `soundRender`'s sibling had (a peak of 0.3): it passed, 4 dB easier; read at the default with its
  bars at half as well, and its battle with a nuke listed among the floors. The roadmap's line said every restated
  test was red under a mutation: the unit tests and the two new render tests were; the five moved to the default were
  not run so, and the line says it. And the bar that pins the volume's place (the fight's peak under 0.92) was added
  after the addendum: named there now.
- The music page (`tools/musicPage`): its main volume lever is the same gain.
- Found, for the user (ROADMAP's list): the soft clip does not hold a peak under 0.99 when more is put into it (1.012
  read at +2.5 dB after the limiter); nothing the game plays reaches it.
- The user's samples (sent before the commit): `R316-main-volume-steps-today-as-built-even.mp3` and
  `R316-main-volume-100-today-then-as-built.mp3`.
- The gate, twice. The first was red on `cityNames1938`'s T0 case: that test's own flake, on a machine that kept
  the suite on its efficiency cores that day (the entry before this one, ADR-1227; 665 of 672 in 27.6 min). The
  second, started pinned to the performance cores, is green: the browser suite 671 of 672 in 17.2 min.
  `maxGlide1938` (R53p) was red in the run (a sprite's start 0.031 cells from where it was drawn, bar 0.02) and
  green alone (0.013); R316's rows in its log are the figures above.

## 2026-12-08 — R317: an alarm for nuclear news with no blast (ADR-1225's addendum)

- A bomber stopped short and a new nuclear power played the nuke's blast, the loudest cue there is (R133, PLAN 7.37i).
  Now a ninth cue, the alarm, second of `CUES`: an air-raid siren winding up. The blast is a strike's alone, and of a
  strike and a new power in one message the blast is heard.
- Settled before the notes (the advisor): when it sounds. The two events were outside the loud cues' bucket with the
  nuke and always sounded; the alarm stays outside it (`NUCLEAR_CUES`), so the bucket is as it was for the two. The
  tests that told the nuke from the loud cues (`sound.test.ts`, `soundNews1938`) count by that set. One case of when
  a cue sounds does change, by the cooldown: a strike within 1.2 s of a bomber stopped was held behind that event's
  blast and now sounds at once over the alarm (the advisor before the commit; the ADR's addendum says so).
- The notes were shaped in a scratch harness that renders candidate notes as `renderCue` and `renderBattleMix` do, read
  by every cue's bars before the source was touched (it gives the nuke's, the war's and the air's rows of the gate's
  log to the last figure). First drafts at a level held from the start: 0.076 RMS and 0.068 above 300 Hz, over the
  nuke's 0.0516 there. Taken: two voices 6 to 5 apart, an octave's glide each, swelling for 0.6 s, the filter three
  to four times the pitch; the level set from the nuke's bar above 300 Hz (1.32) and, with an ear's weighting, to the
  war's call over its notes.
- `tests/unit/sound.test.ts` (30; 1 new): the kinds, the order, one cue a message, the pace. Seven mutations, each red.
  `tests/unit/nuclearPower1938.test.ts`: the alarm (PLAN 7.37i's test of the cue; the rule is the user's pick).
- `tests/e2e/soundRender.spec.ts` (22; 1 new): the loops over `CUES` have the alarm by its place in the list; its own
  test reads the rise, the swell, its loudest moment against the blast's and the nuke over it above 300 Hz at every
  pair of the detune's ends. Four mutations of its notes, each red. The first measure of the rise (where the loudness
  lies between 150 and 1,200 Hz) passed a siren with no rise at all but by a hair, the filter's opening moving it 2.9
  semitones: replaced by the period of the two voices together (0.0 semitones with no rise, 5.7 with it).
- R316's test of the default goes over `CUES` against main's figures: the alarm has none and is read there by R294's
  bar; a guard holds the count of those that were at eight.
- By hand, started pinned to the performance cores: `soundRender` 22 of 22, `sound1938`, `soundNews1938`,
  `soundBattle1938`, `nukeInterceptTold1938`, `music1938`, `soundUi1938` and `maxLoop1938` 19 of 19. In one run of
  `soundRender` a test timed out opening its page: the page's `atlas` script failed to load, `net::ERR_NO_BUFFER_SPACE`
  in the trace's network log, eight pages at work at once; green alone and in the whole file's run after. The
  machine's, seen once: noted here only.
- The user's samples (sent before the commit): `R317-a-new-nuclear-power-today-then-the-alarm-twice.mp3`,
  `R317-air-war-alarm-then-the-blast.mp3` and the same as a phone plays it, and
  `R317-in-the-game-the-alarm-then-a-strike-over-the-wars-music.mp3`.
- The gate, started pinned: green. Unit 105 of 105 in 9 files, the pin of seed 99 as it was, the two changed specs
  (`soundRender`, `soundNews1938`) 24 of 24 in 4.7 min.

## 2026-12-08 — R318: a call for the played nation's news (ADR-1225's addendum)

- An alert of the nation played (R281) sounded as any nation's news. Now a call before its cue: a field telephone's
  ring cut short (`CALL_NOTES`: nine strokes 28 ms apart on two gongs a minor third apart, 0.29 s), as short and as
  quiet as an interface sound and under the war's cue; then the alert's own cue when the call's notes are over.
- Settled before the notes (the advisor): which cue follows and how often the call may come, both read over eight
  years of two 1938 worlds (seeds 99 and 7; `alertCadence` and `alertRules`, scratch), each of the twelve nations
  told the most taken as the one played. The cue is the alert's own before another nation's louder news; the call
  has a pace of its own, three with no wait and then one in 5 s (every alert keeps its call at a day a second, 69
  to 70 % at Max). The mark of what was told is the alerts' own, and `cueOfTicker` is as it was.
- Found by a third probe before the commit (`alertDeath`, scratch): the first build put the bell of a nation's end
  aside for the alert's cue with the rest. Of the 25 messages at a day a second where the bell is the message's cue
  beside an alert, 21 are the end of the other nation of the alert and 2 the played nation's own, which is no alert:
  its end would have been the call and the peace's bells. `OVER_ALERT` (the blast, the alarm, the bell) is what the
  alert's cue is not put before; its unit cases and seven mutations are of that rule. What stays open (the bell
  behind another nation's war in one message) and the end as an alert of its own are on ROADMAP's Found list.
- The sound was shaped in the scratch harness (R317's, with the interface sounds' bars and an ear's weighting).
  First drafts were over 0.60 to 0.76 s in (the bar 0.6). A draft with the gongs held under the strokes read uneven
  strokes, which led to the measured cause of the Found list's 440 Hz entry: an oscillator's phase is by where its
  start falls in a render block, and two notes of one pitch a whole number of cycles apart add to 0.37 to 1.96 of
  one. The call's strokes each ring alone.
- `tests/unit/sound.test.ts` (32; 2 new) and `tests/unit/music.test.ts` (18; 1 new; its context now keeps when a
  gain was sent where). 34 mutations, each red, run again on the last code; one more is no mutation (the pace's
  first `left`, which the first call's refill covers).
- `tests/e2e/soundRender.spec.ts` (23; 1 new) and `tests/e2e/newsForPlayer1938.spec.ts` (4; the third extended).
  Nine mutations, each red: eight of the call's notes, one of `game.tsx` (the alerts not given to the sound).
- By hand, started pinned to the performance cores, on the last code: the two with `sound1938`, `soundNews1938`,
  `soundBattle1938`, `soundUi1938`, `music1938`, `nukeInterceptTold1938`, `maxLoop1938`, `nukeAlert1938`,
  `nukeAlertPhone1938` and `nukeAlertTwo1938`, 51 of 51 in 5.3 min.
- The user's samples (sent before the commit), at the default volume: `R318-a-war-declared-on-you-today-then-as-built`,
  `R318-beside-its-neighbours-an-order-a-selection-the-peace-bells-then-the-call-twice`,
  `R318-the-call-before-a-war-a-capital-a-peace-an-army-massing-and-alone` and the same as a phone plays it,
  `R318-in-the-game-over-the-wars-music-anothers-war-then-a-war-on-you-then-your-peace`,
  `R318-over-a-close-tank-fight-a-war-on-you` and, after the bell's rule,
  `R318-a-nation-ends-at-your-peace-the-bell-today-then-the-call-and-the-bell` (`.mp3` each).
- The gate, started pinned: green. Unit 108 of 108 in 9 files, the pin of seed 99 as it was, the two changed specs
  (`soundRender`, `newsForPlayer1938`) 27 of 27 in 4.3 min.

## 2026-12-08 — R319: the music answers the nation played in seconds (ADR-1225's addendum)

- With a nation played the tension eased over a month of the game: war coming to it led the music after 36 to 90
  days, 14 to 36 minutes at an hour a second. Now it eases over seconds of the clock (`easePlayed`,
  `TENSION_SECONDS` 6), the same at every speed and paused: to 0.875 the crisis leads after 2.1 s and the war after
  9.9 s. Watching is as it was.
- Settled before the code (the advisor's seven points): a message says what the tension eases toward and the clock
  moves it, so no message makes a jump, the one at which the played nation ends neither; the music's 0.2 s timer
  tells the music, since paused no message comes; R298's unit case in seconds; `music1938` run as it was first
  (green: R298's browser case has no ease in it, and there is no case of R304 there).
- Said in the addendum as the user's to change: at 256 h a second and at Max a month of the game is under 3 s of
  the clock, so there the played nation's music now answers later than it did. The item's bars ask it.
- Said there too (the advisor, before the commit): the fall is as quick as the rise, and a war's fighting that
  comes and goes by more than ten days now takes the music with it (the crisis back after 4.0 s, by the rules).
  Not read in a running game.
- `tests/unit/music.test.ts` (19; 1 new, R298's ease rewritten). Nine mutations, each red; with the constant's own
  assertion out, 3, 4, 9 and 12 s are each red by the item's bars, which hold it between 4.9 and 7.3 s.
- `tests/e2e/music1938.spec.ts` (10; 1 new: the war heard with the game paused). Two mutations, each red (the timer
  telling nothing; the old rule). Their first run was void and they were run again: the copy and the write of
  one mutant to `sound.ts` were refused (permission denied; the cause not found), and the other mutant did not
  pass `tsc`, so the suite's server did not start.
- By hand, started pinned to the performance cores, on the last code: `music1938` with `contextLost1938`,
  `soundRender`, `newsForPlayer1938`, `sound1938`, `soundNews1938`, `soundBattle1938`, `soundUi1938`,
  `nukeInterceptTold1938`, `maxLoop1938`, `nukeAlert1938`, `nukeAlertPhone1938` and `nukeAlertTwo1938`, 60 of 60
  in 5.3 min.
- Read in a render of the game's graph (scratch: the music with its tension told over time as the game tells it,
  the faders' gains read every 0.2 s): the crisis leads 3.4 s after the war came and the war 11.4 s. By the month:
  11.2 and 50.2 s at a day a second, 1.6 and 5.4 s at 256 h a second, 1.0 and 2.6 s at 600 h a second.
- The user's samples (sent before the commit), at the default volume:
  `R319-1-war-comes-to-your-nation-before-at-a-day-a-second`,
  `R319-2-war-comes-to-your-nation-now-at-every-speed-and-paused`,
  `R319-3-war-comes-to-your-nation-before-at-256-hours-a-second`, `R319-4-a-war-of-two-seconds-at-max-before` and
  `R319-5-a-war-of-two-seconds-at-max-now` (`.mp3` each). Their caption's seconds were the tension's; the layers
  lead about a second later, before as now.
- The gate, started pinned: green. Unit 63 of 63 in 3 files, the pin of seed 99 as it was, the changed spec
  (`music1938`) 10 of 10 in 30 s.

## 2026-12-08 — R320: no news from a hidden tab (ADR-1225's addendum)

- The music and the battles stopped on a hidden page and the news's cues went on. Now a hidden page is as one
  with its sounds off (`Sound.hidden`): no cue, no call and no interface sound is asked for, no pace drawn on, and
  what came counts as heard and as told, so the page shown again sounds the next new row and not what it missed.
- Settled before the code (the advisor): the line is where the sounds-off line is, in `onTicker` after the marks
  and before either pace, in `tell` (a cue asked for outright too) and in `ui`; nothing is done when the page is
  shown; each of the three lines red on its own in the unit case (the pace not drawn on is what tells `onTicker`'s
  from `tell`'s).
- `tests/unit/sound.test.ts` (33; 1 new). Eight mutations, each red.
- `tests/e2e/sound1938.spec.ts` (3; 2 new, the replay and 1938 seed 99). A test's page is never hidden: the flag
  is forced as the browser gives it, and the game reading it is seen by its music, whose notes stop. Run alone:
  the replay hidden 614 days (20 s at a day a second, 20 s at Max) with 145 rows of news, seed 99 301 days with
  291; nothing asked for; shown, a cue after 1 s at Max. Five mutations, each red in both worlds; with the news
  as before, 10 and 6 cues of the news in those seconds.
- A real background tab, which the review left untried: tried once in the app's browser pane on the dev build.
  With another tab in front, and with the pane itself reported hidden, the game's `document.hidden` stayed false
  and its `visibilityState` visible: the pane hides no page, so the line was never met there. Still untried in a
  browser's own window.
- By hand, started pinned, on the last code: `sound1938` with `soundRender`, `newsForPlayer1938`, `soundNews1938`,
  `soundBattle1938`, `soundUi1938`, `music1938`, `contextLost1938`, `nukeInterceptTold1938`, `maxLoop1938`,
  `nukeAlert1938`, `nukeAlertPhone1938` and `nukeAlertTwo1938`, 62 of 62 in 5.8 min (with the others at once the
  hidden stretch was 361 and 147 days, 61 and 202 rows).
- No sample for the user: no sound is changed.
- The gate, started pinned: green. Unit 64 of 64 in 3 files, no sim input changed (the pin not run), the changed
  spec (`sound1938`) 3 of 3 in 56 s.

## 2026-12-08 — R321a: pause and the speed heard (ADR-1225's addendum)

- Pause and the speed changed with no sound of their own: the bar's buttons clicked as any control, the keys were
  silent. Now the game paused is two soft notes falling a fourth, the game going on the same two rising, and a
  change of the speed one tick at its level's pitch, two octaves from the slowest to Max. By key as by button.
- Settled before the code (the advisor): hooked where the clock is changed (`Hud.togglePause`, and
  `Hud.setSpeedLevel` when the level is another), not on the signals, which the game sets as it opens; one sound a
  press (the four buttons marked `data-own-sound`, the click's listener passes them by); the pitch a parameter of
  `Sound.ui` and `renderUi`, on record as `uiPitch`.
- The sounds were written twice. First the pair on a fifth (E5 and A4, 0.1 s apart) and the tick up a major scale
  from C5 (0.06 s a tick). Read beside the older four, that go was the order's own figure an octave down (A to E,
  rising, nearly as fast), and the scale had two steps of a semitone and three notes in one of the music's keys
  only. Now the pair is D5 and A4 (the home and the fifth of D major and D minor), 0.13 s apart, and the tick climbs
  A, D, E and G from A4, 0.09 s a tick.
- Measures (scratch; the game's graph at the default volume, warm; A-weighted over the loudest 0.37 s): the pause
  −38.5 dB, the go −37.7 dB; the tick −41.5 dB at the slowest, −38.1 dB at the default speed, −36.7 dB at Max; beside
  the click −39.2, the select −41.0, the refusal −38.3 and the order −34.3 dB. Through a phone's speaker each within
  0.7 dB. Against the war's music at full tension (the sound alone against the music alone, the median of eight
  places): the pause −2.2 dB, the go −1.2 dB, the tick −5.2, −1.9 and −0.5 dB at the slowest, the default and Max;
  the older four −4.9 dB (the select) to +2.1 dB (the order).
- `tests/unit/sound.test.ts` (34; 1 new). Fourteen mutations, each red in the new case alone (the pause rising and
  the go falling; the pitch not played; every level one pitch; the pitch not recorded; a plain sound keeping the
  last pitch; the tick after the click, the pause after the select and before the refusal among the seven; eight
  steps for nine levels; a step of a semitone; Max lower than the level before; a level out of range; the go a
  chord; the pause falling a semitone).
- `tests/e2e/soundUi1938.spec.ts` (4; 1 new). Fourteen mutations, each red (the pause and the go swapped; a click
  beside each; the pause not wired, in the game and in the hud; the tick at one pitch; the tick not wired; a tick
  at the end of the range; the level before told; each of the four buttons clicking too; the opening telling the
  clock; the time-lapse pausing by the signal).
- `tests/e2e/soundRender.spec.ts` (24; 1 new): the tick at each of the nine levels within every interface
  sound's bars (cold, as the spec reads them: peaks 0.019 to 0.020, 0.0039 to 0.0040 RMS, ends 0.21 to 0.29 s) and
  loudest at its own pitch by 16.5 to 27.8 dB over any other level's; red with the render at one pitch (−27.3 dB).
  The pause and the go in the loop over `UI_SOUNDS`: peaks 0.102, 0.0122 and 0.0123 RMS, ends 0.45 and 0.36 s.
- Probes, not kept (Chromium). Space with a bar's button in focus pauses once and presses nothing, one sound; the
  browser case presses its keys after a button. The first key on a page opened by its address: Space alone made
  the audio in that press and its go was played (`uiSounded` 1), and the `.` after it. A key held (the repeats sent
  33 ms apart, come 37 to 51 ms apart; a keyboard's own repeat not tried): of the eight ticks of `.` from the
  slowest to Max four were asked for, the last the level's before Max (with the repeats about 32 ms apart four, the
  last Max's); Space held toggled the pause 31 times in 1.8 s and asked for 17 sounds, 16 of them the pause.
- Who pauses, read over `src` (the advisor): once the game has opened every pause and resume goes by
  `togglePause` and every change of the speed by `setSpeedLevel`; the opening sets the state (`?paused`, the stored
  pause and speed, a game booted again after a lost WebGL context).
- The loudness figures above are of the source's own notes (the harness built again on the last code, 3 % in the
  room as `UI_WET`); the candidates' read the same.
- By hand, started pinned, on the last code: `soundUi1938` and `soundRender` with `sound1938`, `newsForPlayer1938`,
  `soundNews1938`, `soundBattle1938`, `music1938`, `contextLost1938`, `nukeInterceptTold1938`, `maxLoop1938`,
  `nukeAlert1938`, `nukeAlertPhone1938`, `nukeAlertTwo1938`, and the specs that press the pause or the speed's
  controls (`speed.spec`, `timeLapse1938`, `settings1938`, `ticker1938`, `chromeCover1938`, `godMove1938`,
  `phoneLayout1938`, `worldBuilding1938`): 107 of 107 in 6.0 min. The opening's assertion went in after that run:
  `soundUi1938` again alone, 4 of 4, with typecheck, ESLint and the unit tests related to the six sources and
  `specRefs.test.ts`, 126 of 126 in 12 files.
- Samples for the user, sent before the commit (`.cache/soundReview/`): `R321a-1-the-pause-then-the-go-twice`,
  `R321a-2-the-speed-up-the-nine-levels-and-down-again`, `R321a-3-beside-their-neighbours-…`,
  `R321a-4-in-the-game-over-the-wars-music-…`, `R321a-5-the-pause-the-go-and-the-speed-as-a-phone-plays-them`.
- Found in passing, on ROADMAP's list: a held Space pauses and resumes at the key's repeat rate (since PLAN 1.8),
  and is now heard doing it.
- The gate, started pinned: green. Unit 126 of 126 in 12 files, the pin of seed 99 as it was, the two changed specs
  (`soundRender`, `soundUi1938`) 27 of 28 in 4.3 min and the 28th green with its file alone (24 of 24 in 13.7 min):
  the new render case was red in the run before any of its assertions, its page's game not up within the 60 s of
  the spec's `open`. Run again as the gate ran them: 28 of 28 in 4.2 min, that case in 5 s. Not repeated; the cause
  was not found.

## 2026-12-08 · the user's answers on Batch 67's samples; Batch 68 filed (ADR-1228)

- The user: "OK, R310b is too buzzy after. R321a speed tick is fine. R321a pause on strike sound is fine. R319 is fine.
  R311 is fine. R320 works. Fix the flaws found."
- R310b closed, not built (ticked with that line; R298's and R314's bars stay at twice). R321a's tick and its pause
  over a strike, R319's seconds and R311's cap on the loud cues stand as built. R320: the user's own check in a real
  background tab.
- Batch 68, R322 to R328: the seven entries of the Found list that were put to the user, moved from the list into the
  batch as they stood with an AT each. The list keeps six (the reading taken is in the ADR; asked with the report).
- Documents only: no gate stage to run but `specRefs.test.ts`.

## 2026-12-08 · R322: a held Space is one press

- `src/app/hud.ts`, `installKeys`: a repeat of Space returns after `preventDefault` (the page still does not scroll);
  both branches, the game's pause and the time-lapse's play. `,` and `.` held repeat as they did (R321a's probe: a
  held `.` runs to Max, half its ticks heard).
- Tests: `speed.spec.ts` a new case (held through 8 and 7 repeats sent 33 ms apart, one change each; a press after
  letting go is a press; `,` and `.` through two repeats, three levels); `timeLapse1938` and `soundUi1938` a held
  Space each (the latter's count of sounds 6 where it was 4: the two the new lines make).
- With the line out: `speed.spec.ts`'s case and `soundUi1938`'s red, and `timeLapse1938`'s once its repeats were
  seven (written first with eight, an odd number of presses, which read the same with and without the fix).
- By hand, started pinned: the three specs (the ones found pressing `Space`, `Period` or `Comma` by
  `keyboard.press` or `keyboard.down`): 10 of 10 in 50 s. The fix changes a repeat alone, so a spec that presses
  a key once cannot move by it.
- The speed's keys left repeating is the builder's choice (ADR-1228's addendum); the list had left it open.
- A keyboard's own repeat was not tried: the repeats are Playwright's (`keyboard.down` again with the key down).
- The gate, started pinned: green. The related unit tests and `specRefs.test.ts`, the build, the three changed specs
  10 of 10 in 52 s. (Its first run stopped at lint: a value assigned and not read in `soundUi1938`'s new lines.)

## 2026-12-08 · R323: the played nation's own end is an alert

- `src/shared/history.ts`: `END_KINDS` (NationEliminated, NationCollapsed, NationAnnexed), in `ALERT_KINDS`.
  `src/worker/historyRows.ts`, `alertRows`: of those kinds the row whose `a` is the played nation; a NationEliminated
  that follows the same nation's annexation or collapse in the same hour is passed over (`endedHow`).
  `src/shared/sound.ts`: a comment (the bell was already the cue of these kinds, and over an alert's own).
- Probed first (a scratch unit test, not kept): an annexation and a collapse each log two rows of the end, an
  elimination one; the row's place is the capital the nation had; the played nation stays the setting's after its end.
- Tests: `playerAlert.test.ts` 4 of 4 (1 new), red under four mutations (the kinds out of `ALERT_KINDS`; the annexer
  told; "destroyed" told too; the look back matching another nation). `newsForPlayer1938` 5 of 5 (1 new), red with
  the look back matching another nation (two alerts). A mutation that left `endedHow` unused did not build: no run.
- By hand, started pinned: the specs that read the alerts or the news's sound (`newsForPlayer1938`,
  `frontOrders1938`, `music1938`, `sound1938`, `soundNews1938`, `soundUi1938`): 27 of 27 in 2.5 min.
- Looked at (`own-end.png` of the new case): the alert at the top with Show, Resume and ×, the ticker's one row,
  and the bar's label "Playing #13" where the case reads "Playing Hungary" before the end: on ROADMAP's list.
- The advisor's points, done: each end's place compared with the capital before it (equal for an annexation and
  a destruction, 37 cells off for a collapse, always the columns' own after the end); Brazil's end asserted before
  "no alert" is read; a peace's alert and the end's in one message ask for the bell (`callOfAlerts`, `cueOfNews`);
  the browser mutant's red read (two alerts where one is asked, the case's line 151).
- No sim rule changed: the alerts are read from the log by the worker.
- The gate's first run was red at the unit tests: `sound.test.ts`'s R318 case lists every kind of `ALERT_KINDS`
  with its cue, and the three new kinds were not on it. Added there with the bell (the case's own rule, extended).
- The gate, started pinned: green. Unit 2416 of 2416 in 478 files (the history module's importers), the pin of
  seed 99 as it was, the build, `newsForPlayer1938` 5 of 5.

## 2026-12-08 · R324: no tick at 440 Hz on a struck tone

- `src/app/sound.ts`, `playNotes`: `o.frequency.value = n.hz * pitch` before the `setValueAtTime` (kept: a glide's
  anchor). `renderBare` (and `Sound.renderBare`): notes into a bare offline context, for the test.
  `src/shared/sound.ts`: the tank gun's last swell (0.68 s, 0.515 s, gain 1.3; 0.64, 0.55 and 1), and a play's
  last swell that gain times its own draw.
- `soundRender`'s new case: a 1760 Hz and a 110 Hz sine with a 1 ms rise at frames 0, 17, 64, 100 and 127 of a
  block against the tone as written: 0.82 and 0.44 % off at every place (with the line out 19, 186, 63, 73 and 6 %
  for 1760 Hz); the five the same samples; five filtered notes the same samples at five places with and without a
  filter's pitch set outright (so not set); each of the nine cues placed 61 frames on 100.0 % of itself.
- The whole spec before and after (24 and 25 cases, every printed figure compared): 5 bars missed after the fix.
  - R296's ring twice (the written gun 0.86 s against rifles' 0.36; the plays' shortest 0.78 against rifles' longest
    0.28): the last swell tried longer (no change), later (ended after 1.2 s: `sound.test.ts`'s bar on a play's
    notes), louder (0.88 s at 1.4), then later, shorter and louder: 0.90 s cold, 0.88 warm, 0.58 s between plays.
  - R294's air over the fight (17 %): probed at six places before and after the fix (a scratch spec, not kept):
    chance at each build for the two cues that lower nothing. Read at six, the mean.
  - R316's two records (the fight 0.82 dB over, the music at a half 0.28): read again, put to the user.
- Mutations: the oscillator's line out, the new case red: the tones (above) and the cues placed 61 frames on (13 to
  189 % of themselves). The two filter lines out: green, and out they stayed (with them the suite's loudness
  figures the same to the last digit and the fight's peaks 0.003 apart; the same case run twice on one tree
  repeats to the digit). The two soft cues at half their level in the mix: R294's case red by the air's mean
  (38 %; the town's 61 %).
- The advisor's points before the commit, done: the two builds' figures compared; the mean shown to fail; the
  placed-cue clause shown red; two comments that spoke of the fault as present; the warm figure beside the cold.
- By hand, started pinned, on the last code: `soundRender` (25), `sound1938`, `soundNews1938`, `soundBattle1938`,
  `soundUi1938`, `music1938`, `contextLost1938`, `newsForPlayer1938`: 59 of 59 in 5.6 min. `sound.test.ts` and
  `music.test.ts` 53 of 53.
- Samples for the user, sent before the commit (`.cache/soundReview/R324-1` to `-5`, before and after, at the
  default volume with the context warm): the bells, the interface's sounds, a tank gun, a close fight, the music.
- A slip of mine: `git checkout` of the spec after a mutation run threw away the new case; written again from its
  script. A changed file is restored from its copy, not from git.
- The gate, started pinned: green. The unit tests related to the two sources and `specRefs.test.ts`, the pin of
  seed 99 as it was, the build, `soundRender` 25 of 25 in 4.3 min.

## 2026-12-08 · R325: the render tests read a written sound warm

- `src/app/sound.ts`: `warm = true` the default of `renderOffline`, `renderCue`, `renderCall`, `renderBattle`;
  `renderUi` and `renderCueDry` take `warm` (default true) where they passed `false`.
- `soundRender`: the new case (the nuke's and the town's cue, each with no room too, flak and a tank gun as written,
  an order, the call: the plain render as the warm one within a hundredth, not as the cold one, its first 60 ms over
  1.5 times the cold one's: 2.20, 2.32, 3.78, 3.73, 4.90, 2.82, 1.71, 2.28). Two renders of one sound are not the
  same samples, so loudness is compared. Mutations: each of the five methods' rule back to cold, red at its own row.
- R318's call: its bars on the warm figures as well (rms 0.0166, all of it above 300 Hz, peak 0.060, tail 0.43 s).
- The whole spec, 26 of 26 on both projects, every printed figure compared with R324's gate run: no bar missed.
- Comments that spoke of cold readings as the rule, corrected (R318's, R315's). SPEC, both `sound.ts` and the spec
  searched for the cold figures that moved: none stated as a present level.
- The advisor's points before the commit, done: the range over the fight quoted true (95 %, not 97), the town's and
  the war's warm rows read, callers in `tools/` searched, stale figures searched.
- The gate, started pinned: green (the related unit tests 65 of 65, the build, `soundRender` 26 of 26 in 4.4 min).

## 2026-12-08 · R326: a bell has one pitch

- Measured first (a scratch spec, not kept): every cue at 13 pitches over the 30 cents, whole and above 300 Hz, on
  the tree after R325; then the death, the peace and the capital with no room (`renderBare`): level within 0.3 dB.
- `src/shared/sound.ts`: `CUE_DETUNE`, `cuePitch`. `src/app/sound.ts`: a played cue's pitch through `cuePitch`.
- `sound.test.ts`: the table of ranges; `cuePitch` on 400 variations; six plays of each bell through the sound: the
  written pitches each time, the plays' gains not all alike. The chord's case moved from the peace to the return.
- `soundRender`'s new case, figures: the nuke -0.2 to 0.1 dB (above 300 Hz 0.0550 to 0.0560), the alarm 0.0384 to
  0.0394, the war -0.1 to 0.7 dB, the capital -1.2 to 0.0 dB above 300 Hz, the return -0.6 to 0.2, the town and the
  air within 0.3; the death and the peace one pitch each (0.0382, 0.0432 above 300 Hz).
- Mutations: the peace's range back to 30 (render case red at the first reading past 1.5 dB, 1.64; the nuke's clause
  red with that line soft; unit red), the death's (1.67 dB; unit red), the
  play taking the bare variation (unit red at the death's first play).
- By hand, started pinned: the eight sound specs, 61 of 61 in 6.1 min. Sample sent before the commit
  (`.cache/soundReview/R326-…-before` and `-after`: six plays at the default, the same levels both times).
- The gate, started pinned: green (the related unit tests 115 of 115, the pin of seed 99 as it was, the build,
  `soundRender` 27 of 27 in 4.4 min).

## 2026-12-08 · R327: a bound after the soft clip

- The cause probed first (a scratch spec, not kept; `drive` added for it): the close fight at 100 % from plays 0, 400
  and 1300 at 1, 1.33, 1.41, 2 and 4 times into the clip, oversampled twice and not at all. Twice: 0.8899/0.8892/
  0.8925, then up to 1.006, 1.026, 1.100 and 1.263 (2, 12, 459 and 8,524 samples over 0.99). Not at all: 0.8882/
  0.8846/0.8858, then 0.968, 0.975, 0.9892 and 0.9894.
- `src/app/sound.ts`: `CLIP_TOP`; in `makeBus` a gain of 1 / `CLIP_TOP` and a shaper with the curve [-top, 0, top]
  after the clip; `drive` (default 1) on `makeBus` and `renderBattleMix`.
- `sound.test.ts`: the count of the bus's own gains 9 for 8 (the bound's input): the graph changed, no bar. A new
  case (the advisor's point: nothing in the tree held the bound to passing a sample whole): `CLIP_TOP` is the
  curve's last point, the shapers are '2x' then 'none', the bound's curve [-top, 0, top], one of the bus's gains
  times its end 1. Red with the gain at 1.01 over the top, and with the clip not oversampled. The render suite
  was not run under that mutant.
- Words searched (`soft clip`, `never past`, `never clips` in `src`, `tools`, SPEC): the graph's comment at the top
  of `src/app/sound.ts` names the bound.
- `soundRender`'s new case, and R294's comment. Mutations: the bound out (red, 1.1003 driven); the bound at 0.8 (red:
  the driven peak 0.8 is not at the top); the clip's input a quarter up (red: as played 0.968, over 0.95 of the top).
- With and without the bound, R294's fight as WAVs (`SOUND_WAVS`): 746 of 520,382 samples one step apart, no more.
- By hand, started pinned: the eight sound specs, 62 of 62 in 5.9 min; their 185 printed figures of `soundRender`
  compared with R326's gate run: none moved.
- The gate, started pinned: green (the related unit tests 66 of 66, the build, `soundRender` 28 of 28 in 4.5 min).

## 2026-12-08 · R328: the gate pins its browser runs to the performance cores

- Read first: `tools/headless/affinity.ts` (a sim's pin: its own process by PowerShell, and its priority), what Node
  reports (24 of one model), what Windows reports (a core's efficiency class: 8 of class 1, 8 of class 0).
- `tools/gate/cores.ts` (new): `parseCores`, `performanceMask`, `readCores`, `onPerformanceCores` over a `Pinning`
  (the machine's, or a test's). `tools/gate/review.ts`: the Playwright run inside it. `tests/unit/gateCores.test.ts`.
- Tried by hand: the mask inside a stage 0xffff, before and after 0xffffff, the question 0.5 s.
- The whole browser suite through `e2eRedTwice(e2eRuns([]))` from the session's shell, one at a time, the load by
  core sampled each minute:
  - pinned by the gate: 683 passed, 2 failed in 17.9 min (`maxGlide1938`, red again alone; `relationsTap1938`'s
    empty graph, green alone); 19.6 min with the reruns and the perf specs.
  - `GATE_PIN=off`: the efficiency cores 120 to 124 % busy, the performance cores 8 to 17 %: 673 passed, 12 failed
    in 36.9 min; the reruns alone were stopped by hand in the seventh file (each on the efficiency cores).
  - `GATE_PIN=off` under `start /affinity FFFF`: the performance cores 67 to 146 %, the others 8 to 25 %: 685 passed
    in 18.0 min, none red.
- `maxGlide1938` alone at one worker, first runs: pinned by the gate red 4 of 4, then six in turn with the hand's
  arm 3 of 6 (7 of 10); pinned by hand 1 of 3, then 2 of 6 (3 of 9); not pinned green twice (13.4 s). The two
  arms are not told apart by these counts (the advisor's point; in turn they are alike). On the Found list.
- The eight sound specs under `start /high` with no mask: the efficiency cores 122 to 124 %, 10.0 min, 1 failed.
- After those runs, the probe (pinning always would take a third of the processors on a day Windows schedules the
  session as it should): `probeShare`, `pinMask`, `askMachine`; three readings each way: 0.002, 0.000, 0.000 from
  the session's shell; 1.000 thrice under `start /affinity FFFF`; 0.000 thrice under `FF0000`; 0.7 to 1.0 s.
  One browser run through the gate's path after it: pinned, as before.
- Mutations of `cores.ts`, each red in `gateCores.test.ts`: the mask not put back (2 cases), the probe ignored (1),
  the lowest class taken (2), a set where there is no mask (1), the mask never set (3).
- `gateReview.test.ts`, `gate.test.ts`, `gateCores.test.ts`: 43 of 43.
- A script's escapes were mangled twice more (a regex and a test's title, through a heredoc): repaired by hand,
  the files read back.
- The gate, from the session's shell and not pinned by hand: green (the related unit tests 55 of 55 in 4 files, no
  spec changed); `gateReview.test.ts`'s browser fixture ran its four runs on the pinned path (the gate's line each).

## 2026-12-08 · Batch 68 reported; the fight's level kept (the user's answer)

- R322 to R328 done and pushed. The report's question, R324's re-read of R316's levels: "Keep it". Recorded as an
  addendum of ADR-1228; nothing in the code changes.
- Open after the batch: R321b (not asked for), the Found list's entries, the other points of the report.

## 2026-12-08 · R321b: music on the title screen

- "Continue": the next open item by the batches' order (ADR-1228: Batch 68 before R321b, that before Batch 64's R276).
- `src/app/titleMusic.ts` (new), `src/app/main.tsx` (the title's six ways to a game through `open`: `leave`, then
  the page), `src/app/testApi.ts` (`__title`), `src/app/settings.ts` (`loadVolume`, `loadMusicVolume`).
- `music1938`, five new cases (the key's and the cached page's after the advisor's points). Mutations, each red at its
  own case: the key's listener deaf; the cached page's return not undoing the leaving; `leave` not called (the start's
  case: the music on in the click); the audio asked on pointer-down (notes while the button is held); no early try
  (Main menu's case); the music on whatever its volume (39 notes at 0); not muted at a main volume of 0 (39 notes);
  the music never on (the press's case and Main menu's). Eight.
- First built on `new Settings(null, sound)`: `starts.spec.ts` red twice at phone sizes (the Advanced button 27.19 px
  for 28): the settings size the interface. Only the volumes are loaded now; the thirteen specs 97 of 97.
- By hand, started pinned: `title`, `starts`, `titleBalls`, `music1938`, `editorForces1938`, `gameOptions1938`,
  `heroesRead1938`, `phoneTaps1938`, `randomWorld`, `replayYear1938h`, `scenario1938h`, `scenarioUpgrade1938`,
  `trackView1938h`: 97 of 97 in 1.4 min; after the last change `music1938`, `sound1938`, `soundNews1938`,
  `soundUi1938`, `soundBattle1938`, `title`, `starts`, `titleBalls`: 68 of 68. The dev page in the app's browser:
  sounding as it opened, peace 1.
- The gate, started pinned: green (the related unit tests 53 of 53 in 4 files, the build, `music1938` 15 of 15).
- Batch 67 has no open item left; Batch 64's R276 is open, so no critic run yet (PROMPT.md "Releases").

## 2026-12-08 · R276: the gate runs the tests that read the disk

- `tools/gate/check.ts`: `DISK_TESTS` (seven), joined in `planUnit` wherever anything but a document changed.
  `tests/unit/gate.test.ts`: two new cases, and the plans' expectations with the seven in them (19 of 19;
  `gateReview.test.ts` 20 of 20).
- Red before: with HEAD's `planUnit` and the list only declared, both new cases red (and three old ones, whose
  expectations now hold the seven).
- The gate itself, started pinned, on a loop whose bound a closure writes appended to `src/worker/advancing.ts`
  (typecheck and lint pass it): HEAD's gate `gate: green`, exit 0, the related run 66 files; the new gate
  `gate: FAILED at test`, exit 1, `loopBounds` red in the related run and again alone (74 files: the gate's own
  changed files relate more, so the two runs' times do not give the cost). The source restored from its copy.
- Cost, one `vitest run` each, twice: `specRefs` alone 2.27 and 2.26 s; with the seven 4.56 and 4.63 s.
- Measured first: `vitest related` on `dmath-golden.json` and on `saveFormat.json` finds no test; on
  `stateRequired.json` 67 files (it is imported). Alone: `loopBounds` 2.1 s, `lint-rules` 2.2, `dmath` 1.3,
  `capitalLand` 3.8, `saveFormat` 3.3, `landingLegacySave1938` 4.0, `data-schemas` 1.6.
- A probe of mine ran `vitest related` on `dmath.ts` for real (most of the suite) and was stopped; nothing kept.
- No batch has an open item now: the critic run is next (PROMPT.md "Releases").

## 2026-12-09 · critic run 96 (focused, on b433ef42): the release check (ADR-1230)

- Every dimension afresh: 8 each but `uiUxPolish` 7 (at its bar); `emergentDynamics` 8 (7 in run 95). No blocking issue.
  Run 95's cases met on their seeds; checkers 0 broken of 19, `landingFuzz` 0 of 90, eight monkeys 0 page errors.
- New, not blocking: R96-N1 to R96-N6, Batch 69 (R329 to R334). Run on Opus after the first attempt hit the Fable limit.
  **Next: R329.**

## 2026-12-09 · R329 (R96-N1): Play's first cue above the nation panel

- `src/app/style.css`: `#ui > .first-cue` at level 4 (3, the panel's, before). `tests/e2e/starts.spec.ts`: Play's cue
  at four touch sizes, every line and Got it on top at three points, closed by a tap; red before at 852 × 393 and
  734 × 343, green after at all four. A first draft of the spec read the cue through `elementFromPoint`, which skips
  an element that lets the pointer pass (the cue does): it read red after the fix too, and now lets the cue take the
  pointer for the reading alone.
- By hand, started pinned: `starts`, `reviewBatch1938`, `peaceLine`, `phoneTaps1938`: 40 of 40.
- Shots before (the critic's) and after in `docs/evidence/R329/`. In the dev pane the Play link went back to the title
  once; the cause was not looked for (the build opened the same link in every spec run).

## 2026-12-09 · R330 (R96-N2): Attack against Hold, measured; to the user (ADR-1231)

- `tools/diag/frontStances.ts` (new, `docs/TOOLS.md`): one world per order; the front's land alone, the nation's, the
  marches onto the enemy's cells, the men at the front and marching to it, the army and its share within the plan's
  range, the line's cover, the cells taken with no formation in them, an ally's share.
- Met for Germany on Poland (3 of 3 seeds); unmet for Japan on China and the Soviet Union on Finland (the critic's
  second pair is Finland: its JSON; its report says Poland). The critic's figures reproduced for all three pairs.
- Japan's whole army is the Chinese front's under Auto already (44 of 44 formations, `OP_PROBE.sectors`): Attack
  has no more to bring. Why the Soviet case does not differ by order was not traced.
- No rule changed. R330 open, waiting on ADR-1231 (proposed, the user's decision).

## 2026-12-09 · R331 (R96-N3): a corridor tapped on a phone says whose and how long

- `src/app/game.tsx`: a touch tap that gives no order and picks no counter, on a breakthrough corridor, calls
  `view.hoverAt` there: the tooltip's "Germany's breakthrough: 10 days left" beside the nation the tap opens, over
  its panel (the tooltip stands above it). A tap on a counter opens the counter's panel, as before.
- `src/app/MapView.ts`: a finger down off the map (a panel's ×, the bar) takes a tap's tooltip away; before, it stood
  over what the next tap opened until a finger touched the map again (R34k3's sea hint too).
- Spec: `corridorTooltip1938` "a corridor tapped on a phone" (393 × 852, touch): one tap among the panel's rows, one
  below the panel; the line on the screen, nothing over it, a second later too; none after a tap off it, nor after
  the panel's ×. Red on HEAD at the line; without the MapView change red at the ×; eight at once green.
- By hand: `corridorTooltip1938`, `phoneTaps1938`, `mapTooltip1938`, `timeLapse1938`, `landingMarkMore1938`
  (chromium and swiftshader): green.
- Found: a tap that opens a panel also clicks what the panel puts under the finger (ROADMAP's found list).

## 2026-12-09 · R332 (R96-N4): the classic Maus at 60 m/px reads as a tank

- `src/render/units/heroTint.ts` (new): `heroTopTint`, a tint's brightest channel lifted toward white to 0.5;
  `MapView.heroTops` draws the pictures from above in it. Only Germany's tanks are touched (46 grey to 128).
- A floor in luma was tried first: at 0.33 the Maus stayed dark (`after` shot of the first try not kept), and at the
  0.5 it needed it lifted every hero tank's tint; brightness leaves the hued tints alone.
- Spec: `heroLooks1938` "R332" (Maus and T28 off their cities, 60 m/px): the hull's colour by the rule, the T28's its
  own, the hull 90 or more from its outline; red on HEAD (the hull 41 grey). R288b now derives the hull's colour from
  the nation's own tint through the rule. Shots in `docs/evidence/R332/`.
- By hand: `heroLooks1938` (chromium; its tests are not `@swiftshader`): 5 passed; "R332" eight times at four
  workers green (after a wait for the moved hero in the view before the camera goes to it: without it 1 of 4 timed
  out). `docs/evidence/R288/b-classic-t*-maus.png`, rewritten by the run, are not committed: that folder's shots are
  stale against HEAD since before this item and are left to the user's tree.

## 2026-12-09 · R333 (R96-N5): no audio before a press on a direct link

- `src/app/sound.ts`: `markPress` and `pressCarried`; `tryEarly` makes the audio only on a page a press opened.
  `game.tsx` and `titleMusic.ts` mark every press in the capture phase.
- Measured on HEAD first (a probe spec, not kept): of six cases the context ran at once after the title's start and
  after Main menu, and was suspended with a warning on a direct link to either page, a reload after a press and a
  typed link after a press; `navigator.userActivation.hasBeenActive` was true in all six.
- Spec: `music1938` "R333", red on HEAD (six warnings), red without the referrer clause (the typed link after a press)
  and without the navigation-type clause (the reload of a game the title opened). By hand: `music1938`,
  `sound1938`, `soundNews1938`, `soundRender` (chromium and swiftshader): 49 passed. No sound changed: no listening
  sample.

## 2026-12-09 · R334 (R96-N6): `slowClick` on 30041/3517, the cause recorded, on the watch list

- Reproduced on HEAD (1 broken, the critic's line), and the same line on runs 93 and 94's logs.
- Traced (a probe, not kept): t729's click of 364 (at Tokyo, 6.6 days), 365 (7.7) and 366 (at 1808.8, 389.5, its
  own port Hamamatsu, 5.9) made one landing at Tokyo for 364 and 366. At t763 364 and 365 were ordered elsewhere;
  the landing kept Tokyo, and 366 marched there 250 hours over hills and mountains against the estimate's 171 by
  distance; ready t979, ashore t1099, due t871.
- With orders only in the first 31 days (no t763 click) the setup is 0 broken. No rule re-picks a gathering landing's
  port: the AT's second branch, the setup on `docs/BLOCKERS_WATCH.md` with why and what would bring it back.

## 2026-12-09 · R330 (R96-N2): Attack stays, the user's decision (ADR-1231 (a))

- The user chose (a): Attack is the player's gamble, and where the whole army is already at that front it can gain
  less than Hold. No rule changed; the measures are ADR-1231's. Batch 69 is done; the release steps follow.

## 2026-12-09 · release-2026-12-09: the release checks after Batch 69

- Critic run 96 (on b433ef42) was the release check (ADR-1230); its non-blocking items R329 to R334 done
  before the release with no critic run after them (ADR-1139); R330 closed by the user's decision (ADR-1231 (a)).
- `npm run check:review` green on 5b4c7e41: unit 3076 of 3077 (`snapshot-perf` green alone, on the watch list);
  browser 695 of 697 (`maxGlide1938` and `peaceLine` green alone); 0 known red, 0 not known; no WARNING historyTrack.
- `npm run bench -- G --gpu-only` PASS: T0 398.9 fps (budget 60), T2 153.4 fps (budget 30). No sweep (ADR-1072).
- Batches 64 to 69, ADR-1210 to ADR-1231 and this log since `release-2026-11-30` archived to `docs/history/`
  (ADR-918); `docs/replayProof.json` made again (ADR-1193).
