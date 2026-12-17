# Progress log: `release-2026-12-09` to `release-2026-12-17` (archived, ADR-805, ADR-918)

## 2026-12-09 · Batch 70 filed: the Found list, all of it (ADR-1232)

- The user's pick at the stop after `release-2026-12-09`: every entry of "Found, for the user to pick". Batch 70,
  R335 to R343 (the two `heroes1938` entries are one item); the list is empty. What a played nation's end does to
  the play is proposed in ADR-1232, the user's decision; R336 only names it.

## 2026-12-09 · ADR-1232 decided: a played nation's end is a screen to choose (R336b)

- The user chose (b): a screen that says the nation has ended and offers to watch on or to pick a living nation.
  Filed as R336b after R336.

## 2026-12-09 · R335: a touch tap the map acted on presses nothing else (ADR-1233)

- The cause: the map acts on the lift, and the browser's click after it lands on the panel the tap opened. Dropped
  in a capture listener on the document when it lands off the map; a new press, 700 ms or 12 px end it.
- `ghostTap1938.spec.ts` (new): red on HEAD at 393 × 852 (the war chip's menu, y 387; the panel closed) and
  852 × 393 (the camera to the capital), green after (chromium; swiftshader runs no untagged spec).
- The tapping specs run by hand, 91 green: contextLost1938, corridorTooltip1938, heroes1938, landingMarkMore1938,
  music1938, phoneGpu1938, phoneLayout1938, relationsTap1938, starts, touchMenu1938, traitsTap1938.

## 2026-12-09 · R336: an ended played nation keeps its name in the top bar

- The bar named the played nation from the map's labels; an ended nation has none, so "#13". Now from the statistics'
  ended nations (`endedName`), as the tooltip. `newsForPlayer1938` R323 red on HEAD ("Playing #13"), green after,
  with the bar read every frame from the annexation (one text seen).
- Run by hand (chromium, swiftshader), 51 green: barNarrow1938, capitalLinks1938, forceWar1938, newsForPlayer1938,
  phoneLayout1938, player1938, playerActions1938, reviewBatch1938, ticker1938.

## 2026-12-09 · R336b: a played nation's end is a screen to choose (ADR-1232 addendum)

- The screen (`NationEnded.tsx`) follows the statistics' `playerEnd` (the end's row, `endRow`), shown while the played
  nation is ended and no choice was made for that world and nation; Watch on and a pick go as the title's starts.
- Timing swept: the page's pause alone came 6 hours late at ×3 and 6,018 at Max; the worker now stops the running
  game on the end's tick, as at a nuclear strike: 1 hour at both, the screen within 285 ms of the stop. A save of the
  end loaded at Max ran 11 hours on: the worker loads it paused. The screen steps aside under Settings (its Main
  menu was covered at two sizes).
- `nationEnded1938.spec.ts` (new, 7) green; with it, by hand on chromium and swiftshader on the final code, 125 green:
  arrowsHeld1938h, barNarrow1938, burning1938, canvasOpaque1938, capitalLinks1938, fightSeen1938, flagsClear1938,
  forceWar1938, formationFight1938, frontOrders1938, heroes1938, longStep1938, newsForPlayer1938, phoneLayout1938,
  planesClose1938, player1938, playerActions1938, reviewBatch1938, soundRender, soundUi1938, ticker1938, toBattle1938,
  trackView1938h, settings1938. Shots in `docs/evidence/R336b/` (three alerts over it at the phone's two sizes too).
- Left as it is: at 852 × 393 three alerts cover the screen's title and line (its choices stay on top); an alert's ×
  uncovers it. One alert, the end's own, covers only its top edge.

## 2026-12-09 · R337: a hero tank's shot leaves its picture's gun (ADR-1234)

- The cause: the flash left the class figure's muzzle, short of the larger picture's gun (19 px for the Maus, 23 for
  the T28 at 15 m/px, classic) or at the ball (balls look). Each hero tank's main gun is now one record per look that
  its picture is drawn from; `originOf` asks the view where it ends as drawn.
- `heroLooks1938.spec.ts` R337 (classic, balls): seven tanks, zooms, facings, turret angles, the gun's end read from
  the pixels: at most 0.9 px at 15 m/px, 1.3 at 2.5 (bar 2); red on HEAD in all 106 cases. `heroArt.test.ts`: the placement functions.
- Run by hand (chromium, swiftshader), 21 green: flash1938, heroLooks1938, heroes1938, muzzles1938, tankBattle1938.
  Shots in `docs/evidence/R337/` (before and after, Maus and T28, both looks, 15 m/px).

## 2026-12-09 · R338: counters drawn by none let their heroes' lifts go (ADR-1235)

- The cause: a hero counter's "on its way" flag was cleared only in a frame that drew the counters; one on its way as
  they faded out at T1 kept the view drawing (120 frames in 2 s at rest). Now cleared in a frame that draws none.
- `heroCountersRest1938.spec.ts` (new): 16 of 16 green at 8 workers, 16 of 16 red on HEAD's `counters.ts`.
- Run by hand (chromium, swiftshader), 53 green: burstCounter1938, cityNames1938, counters1938, countryballs1938,
  declutter1938, flagsClear1938, handover1938, heroCountersRest1938, heroes1938, heroesClear1938, heroLooks1938,
  heroOrderLine1938 (its `rest` note brought up to date), lateFrame1938, navalCounter1938, quietCounters1938,
  seamItems1938, tiers1938, zoomDemo1938.
- Found: a time-lapse skips the counters' draw too (filed).

## 2026-12-09 · R339: the director's cuts go toward the fights (ADR-1236)

- The measure first (`directorFights1938.spec.ts`, new, 6): the share of the time with contact anywhere that a
  formation in contact is in the view under no panel. HEAD: 36 to 78 %. After, worst of three runs: 60 to 95 %.
- The levers, each measured: the view's fights per snapshot, a cut aimed toward the nearest, a row near a fight first,
  a cut to the largest fight with no caption when nothing waits, and on a desk a cut as tall as a place's view is wide.
  An aimed cut lands its row's place clear of the panels (else nearer it). The row flown to no longer goes stale on
  the way (it was passed over unseen); one not seen at the stand is dropped, not cut to again.
- Shots in `docs/evidence/R339/`: a cut on the desk (2,625 km across) and on the phone, seed 99.
- `director.test.ts`: five tests (aim, the fight to show, the order, the cuts and captions, a row stale on the way;
  the last two red with their mends taken out). `director1938.spec.ts`: each cut to a row has its caption (a cut
  to a fight has none).
- Run by hand on the final code (chromium, swiftshader; directorFights1938 three times), 90 green: director1938,
  directorFights1938, landingClickWait1938, landingMark1938, landingMarkMore1938, landingNeutral1938,
  landingVoyage1938, nationEnded1938, newsForPlayer1938, soundBattle1938, soundRender, starts, timeLapse1938.

## 2026-12-09 · R340: `maxGlide1938` reads where sprites were drawn at the view's own clock (ADR-1237)

- The cause: the test's hook read the clock 0.4 to 2.1 ms before the view took the snapshot as come; at Max a sprite
  goes up to 0.035 cells in that. Against the view's own instant the start was 0 in 12 of 12 probe runs.
- The test now reads the sprites before at the view's `maxArrival`, asks the new step to start there (progress 0),
  and samples until a snapshot can tell the two places apart; the bar is unchanged. `maxGlide1938` 40 of 40 green
  pinned at 8 workers (each 0.0000); red with `glideFrom` taken out. Seen once under the probe at 12 copies: "frames
  with the sprites partway" 0.45 (bar 0.5); not in the 80 runs since.

## 2026-12-09 · R341: `heroes1938` R14 taps the hero counters at rest (ADR-1238)

- The cause, caught by a probe at eight pages (3 and 7 red of 24): after a reset the hero counters were still
  easing back (87 px, 0.3 s at 60 frames), the T-42's not drawn on the way; the fixed 400 ms ended there. A frame
  record of one page in `docs/evidence/R341/frames-after-reset.txt`.
- The test now waits until each hero counter stands at its start place, at rest (a frame before the ease reads as
  at rest). R14 24 of 24 green at eight pages, desk and phone; `heroes1938` by hand on chromium and swiftshader,
  11 green.
- Found: closing a hero's panel on a phone blinks the other hero counters (filed).

## 2026-12-09 · R342: the reds of 1 December are green on HEAD

- `nukeAlertTwo1938`, `enemyClickPanel1938`, `cityNames1938` and `warBannerRows1938` on HEAD (4fe10d60), chromium
  and swiftshader, eight pages at once: 8 runs each (184 of 184 green), then 16 each (368 of 368). No red to trace or
  fix; the gate's pinning to the performance cores (R328) and the fixes since 1 December came between.

## 2026-12-09 · R343: a file a test reads plans its reader (ADR-1239)

- `tools/gate/check.ts` `READ_BY`: `docs/replayProof.json` plans `replayProof.test.ts` (a document alone now runs the
  unit stage for it) and the pin test's text plans `gate.test.ts`.
- `gate.test.ts`: a new case (red with the planning taken out, `READ_BY` kept), and R276's two notes brought up to
  date; 20 green.

## 2026-12-09 · Batch 71: the user's pick of the Found list (ADR-1240)

- Both entries: R344 (a time-lapse with a hero counter on its way) and R345 (the phone's hero counters blinking).

## 2026-12-09 · R344: a time-lapse lets the hero counters' lifts go (ADR-1241)

- The cause: a time-lapse returns before the units' draw, so a lift on its way was never eased again and the view drew
  every frame until it closed (120 in 2 s). Its frame now lets the counters' and markers' lifts go.
- `heroCountersRest1938.spec.ts`: a new case, red on HEAD 4 of 4; 48 of 48 green at eight pages with R338's.
- Run by hand (chromium, swiftshader), 27 green: counters1938, heroCountersRest1938, heroes1938, heroesClear1938,
  heroOrderLine1938, tiers1938, timeLapse1938.

## 2026-12-09 · R345: a hero counter set beside a panel is kept off others by where it goes (ADR-1242)

- The cause: a counter off its place was not drawn where its eased box crossed one drawn before it, so the counters
  easing back as a hero's panel closed went out and in (four out in 16 of 19 frames). The test is now made on where
  each is going.
- `heroCountersClose1938.spec.ts` (new, 2): every hero counter of the start view drawn in each frame of the ease, at
  the page's pace and at six frames a second; red on HEAD 4 of 4, 16 of 16 green at eight pages.
- Run by hand (chromium, swiftshader), 81 green: counters1938, countryballs1938, declutter1938, gameOptions1938,
  heroCountersClose1938, heroCountersRest1938, heroLooks1938, heroNear1938, heroOrderLine1938, heroStack1938,
  heroes1938, heroesClear1938, heroesRead1938, phoneLayout1938, quietCounters1938, tiers1938, title.

## 2026-12-11 · A phone's frames: the interface by the day, the game's motion some 30 a second, the 2D canvases at 2 px (ADR-1243)

- The user's pick of three fixes for a sluggish game on his iPhone (read from the code; the map's size looked at and
  left: the tick about the same at S, ADR-417).
- `App.tsx` reads `hud.day` and `hud.trackShown` in place of the hour; `FormationPanel` asks `noticeOld` itself.
- `MapView.frameAt(now, phonePace)`: on a touch screen the game's own motion drawn PHONE_FRAME_MS (30) apart, the
  camera at once; `overlayDpr` for the names' and units' 2D canvases (at most 2 on a touch screen).
- Tests: `phoneGpu1938.spec.ts` (names at 2; a running game drawn at most 2000 / 30 + 3 times in 2 s),
  `trackShown.test.ts` (`shownEvent`). Not run here: no packages installed and no browser in this container.

## 2026-12-11 · A pinch's frames: the names' sizes held, the counters' fold settled over the frames (ADR-1244)

- The user: a zoom is slow on his phone, a pan is not. Read from the code: the names' glyphs made anew at each ladder
  size, the counters folded up to five times a frame, and a snapshot asked for every 100 ms, all on a pinch alone.
- `CameraController.pinching`; `heldLadderPx` and the `held` map of `drawNationLabels`; `CounterLayer.settleSteps`;
  PINCH_SUB_MS in `MapView.maybeSubscribe`.
- Tests: `nationLabelLayout.test.ts` (a pinch of 23.7 to 40 px makes no glyph), `counters.test.ts` (the counters at
  rest after a pinch). Typecheck, lint, the related unit tests and the build run here; no browser and no phone.

## 2026-12-11 · A pinch's frames: the splits, merges and stacks wait for the fingers to lift (ADR-1245)

- The user: a pinch still stutters where the units merge and split. `CounterLayer.holdLevel`; `MarkerStacks.frame`'s
  `hold` and `heldStacks`; both set from `CameraController.pinching` in `MapView.frameAt`.
- Measured here on the 1938 start: a pinch's marker frames 3.4 → 0.7 ms, its counter frames 1.2 → 0.5 ms.
- Tests: `markerStacks.test.ts` (stacks held through a pinch), `counters.test.ts` (the level held, a level short at
  most, the counters of the zoom after the lift).

## 2026-12-11 · A pinch's frames: the handovers between counters, markers and sprites wait for the lift (ADR-1246)

- The user: a pinch still stutters, and new units appear while zooming in. `TierHandover.share` / `linear`'s `hold`,
  set from `CameraController.pinching` in `MapView.tierShares` for the T0 ↔ T1 handover and the T1 ↔ T2 morph;
  `CounterLayer.holdLevel` keeps the level whole on a pinch in; `drawArrows` follows the counters held inside T1.
- Tests: `handover.test.ts` (a held handover keeps its layer at any zoom and changes after the hold),
  `counters.test.ts` (a pinch in keeps the level, a pinch out a level short). Typecheck, lint, the related unit tests
  and the build run here; no browser and no phone.

## 2026-12-11 · A pinch's frames: the counters keep their folds until the lift (ADR-1247)

- The user: the counters still come apart during a smooth pinch in. `heldFolds`; `CounterLayer.fold` keeps the last
  frame's folds while `holdLevel`, and the frame after the lift folds as a step.
- Tests: `counters.test.ts` (`heldFolds`; the folds kept through a pinch in, and the counters of the zoom after the
  lift). Typecheck, lint, the related unit tests and the build run here; no browser and no phone.

## 2026-12-11 · A pinch's frames: no unit or nation name comes or goes under the fingers (ADR-1248)

- The user: units still show and hide during a pinch, and the names pop in and out. `heldFolds` places a counter new
  since (heir, a near counter shown, or shown) and no longer gives up; the level held in or out; the quiet counters'
  opacity held (`MapView.pinchQuiet`); the names of the pinch's first frame carried by the camera
  (`movedNationLabels`, `MapView.pinchNames`).
- Tests: `counters.test.ts` (`heldFolds` with new and orphaned counters; the level held out), `nationLabels.test.ts`
  (`movedNationLabels`). Typecheck, lint, the related unit tests and the build run here; no browser and no phone.

## 2026-12-12 · A pinch's frames: city dots and names, capitals' flags and formations' tags held (ADR-1249)

- The user: city dots and names still seem drawn in a pinch. Every layer gone through; the map's pass and the
  ground's scatter blend, the rest held: the city layer (`CityLabelLayer.hold`, `SwitchState.known`), the flags'
  layer and each flag's place, and the tags (`followTags`, `MapView.pinchTags`).
- Tests: `cities.test.ts`, `tags.test.ts`, `timing.test.ts`. Typecheck, lint, the related unit tests and the build
  run here; no browser and no phone.

## 2026-12-12 · A pinch in makes no larger letter of a nation's name (ADR-1250)

- The user: a pinch from far out in to T1 stutters a lot. The names carried with the camera (ADR-1248) grew some
  twenty times and their glyphs were made anew at each octave, filling and restarting the atlas each frame.
  `heldLadderPx` never raises a size in a pinch; `drawAsSprites` skips letters off the canvas.
- Tests: `nationLabelLayout.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser and
  no phone.

## 2026-12-12 · A finger on the map keeps the view's box while it holds the view (ADR-1251)

- The user: much better, but the first split second of a zoom or a pan often stutters. A new box went to the worker
  every 8 to 15 px of a phone's pan, and the snapshot it answered with was taken in under the fingers. A touch screen's
  box is the view and half of it more each way (`TOUCH_SUBSCRIPTION_PAD`), and a finger keeps it while it holds the
  view (`subscriptionHolds`, `CameraController.touching`).
- Tests: `subscription.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser and no
  phone.

## 2026-12-12 · The city layer skips cities off the view; a finger at T0 keeps its box; timings on screen (ADR-1252)

- The user: close in a pan and a zoom are fine, but at far zoom and zooming out to it they still lag. The city layer
  asked about all 5,757 cities each frame (some 3 ms here; now 0.2 to 2 ms); a finger at T0 now keeps its box while
  the zoom stays there, so a zoom out or a long pan at far zoom asks the worker for nothing. `?perf=1` shows the view's
  timings on screen, for a phone's numbers.
- Tests: `cities.test.ts`, `subscription.test.ts`, `perfMeter.test.ts`. Typecheck, lint, the related unit tests and the
  build run here; no browser and no phone.

## 2026-12-12 · The timings' sweep: a part of the frame left undrawn at a time (ADR-1253)

- The user's `?perf=1` on an iPhone at T0: frames 101 ms apart, the parts timed some 6 ms. The rest is the 2D
  canvases' and the GPU's work after the frame's code. `?perf=sweep` leaves out the map, the names, the units and the
  city canvas in turn while the map moves, and shows each step's gaps.
- Tests: `perfMeter.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser and no phone.

## 2026-12-12 · The sweep draws everything once more at its end (ADR-1254)

- The user's sweep on an iPhone: only the first step (all drawn, the first two seconds of panning after the page
  opened) was slow, 145 ms between frames; each step after it, whichever part it left out, came to 17 to 28 ms. A last
  step, `all again`, tells that start from the whole frame.
- Tests: `perfMeter.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser and no phone.

## 2026-12-12 · Nation-name glyphs: their own boxes, 4 sizes an octave, 8 made a frame (ADR-1255)

- The user's sweep: everything drawn pans at 16.8 ms a frame on an iPhone at T0 once warm; the lag left is in a zoom
  and after it. Each step of a zoom made some 45 glyphs of up to 64 px in one frame, and the atlas, which held about
  90, started again every few steps. Now a glyph has its own box, the ladder 4 sizes an octave (the one at or above),
  and a frame makes 8, a glyph of another size standing in for the rest. Over a zoom of 1,500 to 4,000 m/px and back:
  214 and 324 glyphs made, no restart (779 and 1,202, 3 and 6 restarts before).
- Tests: `nationLabelLayout.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser and no
  phone.

## 2026-12-12 · Counters on whole device pixels on a phone; slow frames listed with their cause (ADR-1256)

- The user: zooming on an iPhone is much better, a little stutter now and then. A counter's ball was a canvas for each
  quarter pixel it stood off the device pixel, up to 16 a flag, made anew as the map moved; at a device scale of 2 or
  more it is now copied onto the whole pixel, one a flag. `?perf=1` lists the last four frames slower than 60 ms with
  the glyphs and balls made, the snapshots and a pinch's lift before each.
- Tests: `ball2dCache.test.ts`, `perfMeter.test.ts`. Typecheck, lint, the related unit tests and the build run here; no
  browser and no phone.

## 2026-12-12 · Name glyphs made ahead in the frames the view does not draw (ADR-1257)

- The user's `?perf=1` on an iPhone: zooming pretty good, and each slow frame left followed 7 to 22 name glyphs made.
  The user chose to have them made ahead: a frame the view does not draw makes a glyph of the names last drawn at the
  sizes a step and two up and down the ladder, while the atlas is under 70 % full. In Node at a DPR of 2, frames of 7
  or more glyphs in a zoom with 2 s still between its levels: over Asia 12 to 0, at far zoom over Europe 48 to 21.
- Tests: `nationLabelLayout.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser and
  no phone.

## 2026-12-12 · A phone makes 3 new name glyphs a frame, and the slow frames show their main-thread ms (ADR-1258)

- The user's `?perf=1` on an iPhone: slow frames of 72 to 209 ms each followed 8 to 24 name glyphs made, while the
  frame's code drawing them took 2 ms at most. A touch screen now makes 3 a frame (8 before), and `?perf=1` notes the
  main-thread ms of the glyphs beside each slow frame.
- Tests: `nationLabelLayout.test.ts`, `perfMeter.test.ts`. Typecheck, lint, the related unit tests and the build run
  here; no browser and no phone.

## 2026-12-12 · The director's switch is brass while on, as God Mode (ADR-1259)

- The user asked to see the director as a toggle when it is on, yellow like God Mode. The camera in the bar now takes
  God Mode's brass plate while the director is on, so a Watch or Random chaos start shows it lit.
- Tests: none new (CSS alone). Typecheck, lint and the build run here; no browser.

## 2026-12-12 · The name atlas in pages, its glyphs got before any is drawn; heroes kept on their places in a pinch (ADR-1260)

- The user's `?perf=1` on an iPhone after ADR-1258: three slow frames of 72 to 79 ms, the glyphs' code 1 ms at most.
  The atlas is now 8 pages of 2048 by 256 px, each its own canvas, and a frame makes its glyphs before it draws any
  piece, so a page goes to the GPU once a frame (the atlas of 16 MB went once a glyph).
- The user saw heroes leave their places in a pinch and float back after it: their markers keep their lift through a
  pinch, their counters keep their groups, and a counter's offset grows with it.
- Tests: `nationLabelLayout.test.ts`, `heroLifts.test.ts`, `counterHeroPinch.test.ts`. Typecheck, lint, the related unit
  tests and the build run here; no browser and no phone.

## 2026-12-12 · Heroes on their own places, whatever is there (ADR-1261)

- The user's choice after asking why heroes move: a hero's marker (T1) and counter (T0) are drawn on the hero's place,
  over what is there. No stepping clear of other markers or heroes, beside panels or inside the screen's edge; a hero
  counter over its nation's is folded into it. A click opens what is drawn under it in turn (`idsAt`).
- Removed: `heroClear`, `heroBeside`, `HeroLifts`, `clearOf` and the panel reads behind it; their unit tests, and the
  specs `heroesClear1938`, `heroStack1938`, `heroCountersRest1938`.
- Gate green here (no browser, no phone).

## 2026-12-12 · An iPad draws as a phone with a trackpad attached (ADR-1262)

- The user's choice ("iPad performance is basically same as iPhone"): `drawsAsPhone()` is the touch query or `isIPad()`,
  so an iPad with a trackpad or a mouse keeps the phone's 2 px canvases, 30 frames a second, wider box under a finger
  and 3 glyphs a frame. Tests: `isIPad.test.ts`.
- Gate green here (no browser, no iPad).

## 2026-12-12 · The played nation's end screen offers Restart and Main menu (ADR-1263)

- The user asked for restart and main menu on the screen at the played nation's end. Restart starts the same game again
  from its start (scenario, seed, options, a replay's year or the scenario file), paused, as the nation that ended;
  Main menu writes the autosave and opens the title screen, as Settings' does.
- Tests: `gameUrl.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser.

## 2026-12-12 · A touch screen's tap on another nation opens its menu while one is played (ADR-1264)

- The user's request: on a phone or an iPad (a trackpad too), with a nation played, a tap on another nation's ground that
  gives no order opens its menu (war, peace, alliance), not its panel; "Country details" in it opens the panel. Not with
  God Mode on. Tests: `tapMenu.test.ts`.

## 2026-12-12 · A battle diorama in Three.js on its own page (ADR-1265)

- The user's request, on the branch `prototypes/threejs-diorama`: a playable battle as a cartoon scene. `/diorama.html`:
  two battle groups of ten countryballs (six rifles, two tanks, two guns) on a board of raised tiles, SPEC §5.2's
  figures, orders by click, an AI for the enemy. Its models are GLBs made by a Python script in Blender 5.3
  (`npm run diorama:assets`); pictures by `npm run diorama:shots` (the machine's Edge on the GPU).
- Forty seeds of AI against AI: west 18, east 22 (mirrored 23, 17); a battle of 97 to 230 hours, three balls out on the
  side that breaks, one on the other.
- The whole unit suite before the change, on this machine with Blender and a browser at work beside it: 11 tests of 9
  files red, timeouts and time budgets.

## 2026-12-12 · The diorama on open country (ADR-1266)

- The user, shown the board: no squares, free terrain, and a field that looks real though the balls are cartoons. The
  tiles are gone: one piece of country a map (`meadow`: a river, a bridge, two fords, a village; `ridge`: a ridge, a
  hamlet, two ponds), made in Blender as a GLB the page draws and a JSON of the same figures the battle is fought on;
  balls at points, marching by ways found over the ground; grass, flowers, trees, water, sky, haze in the page's
  shaders. `?map=` names the country, `?sun=` tries a light.
- Found by the pictures: rocks and crowns smeared into shards (a warp about the world's middle, not the piece's own);
  a screen of dots over every crown before a ball (now a round window); a flat light (the sun moved to the side, low).
- Found by 100 battles a map of AI against AI: the church on one bank alone won that side 18 of 20 on `ridge` (the mill
  now has a yard of the church's ground: 57 to 43 and 53 to 47); balls sent through an enemy on the bridge marched on
  the spot without firing; a gun deployed behind three stooks never left; a goal under a tree's trunk was never reached.
  A battle is 208 to 256 hours at the median (108 to 733), four balls out on the side that breaks.
- The gate: three unit files are red alone on this machine at HEAD's source (BLOCKERS), and the unit stage has no list
  of known reds, so `npm run check` cannot pass a change of `package.json` here. Run by hand: typecheck, lint,
  `dioramaBattle.test.ts` and `specRefs.test.ts`, the pin of seed 99, the build.

## 2026-12-12 · The diorama's drawing goes by the view (ADR-1267)

The first step of the rework the user asked for after ADR-1266 (a field
of Total War's scale, grenadiers, height, the defender's supply and reinforcements, drag-select and right-click orders,
a God Mode): what a frame costs no longer goes by the field's size.

- Grass and flowers are rings of a repeating pattern about where the camera looks (`nature.ts`, `landView.ts`), thinned
  by a level of detail; the trees stand in groves 24 across, each culled by the view and drawn in a plainer form (`Far`
  in its GLB) past 54 from the eye; the shadows' picture is fitted to what is looked at and snapped to its own grain;
  the see-through windows are the twelve balls nearest the eye; a ball too small on the page is drawn without its dark
  line; the ball, tuft and tree models are lighter (`tools/diorama/build_assets.py`, all models regenerated).
- The page picks its level of detail by its own frames (`?detail=0|1|2` fixes it).
- Measured with `npm run diorama:shots -- --frames 6` at 1280x800 on the Intel UHD, the firefight of seed 7 on meadow:
  34.5 ms a frame before (median), 14 ms at detail 1 (what the page settles on here), 27.6 ms at detail 2.
  The "21 ms" in ADR-1266 was wrong and is replaced with these.
- Also since the last entry: a view taller than wide has its home behind the player's line and its bars stacked
  (`cameraRig.ts`, `diorama.html`); `shots.ts` has `--frames`.
- Run by hand after it: `npx tsc -b`, eslint on the diorama's files, `dioramaBattle.test.ts` (14 passed). The scenes
  01, 02, 04 and 05 retaken and looked at (`.cache/diorama-shots/`); `docs/evidence/diorama/` is still of the build before.
- A `vitest related` run on the changed files was stopped: under its load `worldInvariantsEconomy` and
  `worldInvariantsAir` timed out; each passes alone (8 and 9 tests).

Still to do, in this order: the field at 60 by 40 with two bridges and fords (meadow) and a long ridge with passes
(ridge), some sixteen balls a side, a camera that roams; one `addElement` in `battle.ts` for deployment, reinforcements
and God Mode; attack-and-defend as a second kind of battle (the meeting battle and its tests kept); the game's
`anti_tank` drawn as grenadiers, rifles that keep off tanks; height in the fire; left-drag box select, right-click
orders, the God Mode switch; tests, the 100-battle statistics (to move into `tools/diorama`), every scene retaken;
ADR-1267. Restore points: `git stash list` (the 20x14 build of ADR-1266, and the tiled build of ADR-1265).

## 2026-12-12 · The diorama on `main`, with a gate of its own (ADR-1268)

The user's decisions: a standalone mode first; the ground generated in the page, not authored; on `main`; no gate of
the game for work on the diorama alone until the game opens it. `tools/gate/check.ts` sizes such a change to typecheck,
lint, the diorama's tests and the build (`gate.test.ts` holds it). The first commit carries `three`, the page's build
entry and the gate's rule, so it is not the diorama's alone: proved by hand with the user's leave (typecheck, lint,
`dioramaBattle`, `gate`, `specRefs` and the disk tests, the pin of seed 99, the build); the whole unit stage is red
here at HEAD in three files (BLOCKERS). Next: the ground generated in the page at 60 by 40, then the list above.

## 2026-12-12 · The diorama's ground is made in the page (ADR-1268)

`terrain.ts` makes a field of 60 by 40 and the land about it from a kind of country and a seed; Blender makes only
what stands on it (`house-*`, `church`, `mill`, `bridge`, `rock`, `stook`), and `land-*.glb` and `land-*.json` are gone.
The camera's home is behind the player's line. The AI has an approach march (`ai.ts`), enemies' footprints part in
full, a march is half as fast again. `dioramaBattle.test.ts` 14 passed (the river test finds its water; waits are
longer for the longer field). AI against AI, 30 battles on each of four fields: 14-16, 17-13, 14-16, 15-15, some 160 to
235 hours each. A frame on the Intel UHD at 1280 by 800: 20.8 ms in the firefight, 20.7 ms over the whole field.
Not yet: `shots.ts`'s scenes are still aimed for the old field (01 and 02 looked at); a roaming camera's keys; more
balls a side; the rest of the list above.

## 2026-12-13 · The diorama's battle: grenadiers, height, a town held, orders, God Mode (ADR-1269)

The rest of the user's list. `battle.ts`: `addElement` (the one way in), `preys`, `reachAt` and `heightFire`, a `Plan`
(a town's holder, what comes for it, a reserve), `holdTown`, `callReserve`, `inWorks`, a move-attack (`march`,
`engage`). `ai.ts`: rifles keep off armour, a holder stays in its works and calls its reserve, an attacker presses on to
the town. `main.ts`: box-select, right-click orders, keys for a roaming camera, God Mode, the battle's kind and the
country chosen on the bar; `minimap.ts`; `grenadier.glb`. `tools/diorama/stats.ts` counts who wins between the AIs.
`dioramaBattle.test.ts` 23 passed (9 new: the generated ground, grenadiers, height, supply and works, a town taken,
the reserve, the move-attack, God Mode's hand; two adapted to 16 a side, of the same strength). Looked at in the
browser at 1280 by 800: a box picks all 16, a right click sends them as a move-attack and at an enemy sets them on
it, God Mode sets down tanks and grenadiers, the reserve comes at hour 12; no error on the console. A frame on the
Intel UHD: 20.8 ms in the firefight. Pictures retaken (`docs/evidence/diorama/`, 01 to 11).
After a review: the attack test now asks for no shot at another while the enemy named is in a ball's reach (it had
counted them); `?battle=attack` looked at on both countries (29 and then 31 against 16 on the river, 22 on the
ridge, the town and its flag in the east); the AI's own reserve seen to come (hour 93) with its balls and pips; a
choice from a list gives the keys back; W, D, E and a press on the small map move the camera. The AI's fast balls
keep with their side on the approach. Pictures 03 and 05 to 09 looked at.
Left: the AI of a holder does not go out to hold a height near its town; the town is almost never taken between the
AIs; a ball's order is not shown on the bar.

## 2026-12-13 · The diorama: a real-time clock, weather, a pursuit, a town held to the end, a line drawn (ADR-1270)
The user's second list. The clock shows a day and a time to the second and runs in real time from the day and hour
named (`?date=`, `?hour=`); weather (clear, fog, rain, heat, snow) on the battle and in the picture; a town's holder
stands until it has no ball left or the town is lost, which ends the battle; the player may run a beaten enemy down
before it is off the field; a right drag with balls picked draws the line they form; the page opens on auto-battle;
the grenadier has a red beret and a launcher. Diorama's files alone: its own gate.
`dioramaBattle.test.ts` 32 passed (9 new; the test of a town that fell and could be retaken is now of a town whose
loss ends the battle: that rule is gone). Between the AIs, 12 battles a kind in clear weather: meeting 6 to 6 on both
countries; a town held 5 to 7 on the river (34 come for it) and 6 to 6 on the ridge (25), the town itself lost in 11
of the 24; none unended (in fog and snow too, 6 a kind; rain and heat were fought on the river alone, before the
rules below). Two ends more for a battle between AIs, found in fog (rifles left on either
bank, out of reach, for ever): an idle AI closes again after 24 hours with no shot, an AI's attack is given up after
120, and any battle between AIs ends at hour 900.
Looked at in the browser at 1280 by 800 (the page's hook and pointer events the page made itself: the pane's own
mouse has no right drag): the page opens on auto-battle; 12 seconds stepped are 12 seconds on the clock from the hour
named; the weather chosen on the bar is a new battle in it; a right drag with 16 picked shows 16 rings and sends 16;
a battle won stands still for the choice, "Run them down" by auto and by hand (a right click and a drawn line in the
pursuit: 540 men and a ball more), "Call off" on the bar. A frame on the Intel UHD: 20.8 ms in clear, rain and snow.
Not looked at: a live right drag by a real mouse; a touch screen; the clock running unstepped (the pane was hidden).
Pictures: 12 to 17 new (the four weathers, the line, the pursuit), 01 to 11 retaken.
Left: one battle the limit ends and nothing explains (snow, the river, seed 3, held by the east: 23 attackers firing
at 4 rifles to hour 1200 without finishing them); why fog and snow so favour a holder behind a river was guessed, not
looked into; "Let them go" and "Call off" were clicked and the end's card read at a phone's width after the commit of
the rest. The light does not follow the hour of the day (a battle at night is lit as at noon); the AI's holder still does
not go out to a height; a ball's order is not shown on the bar; rain and heat are told by light and streaks alone (no
wet ground, no shimmer).

## 2026-12-13 · The diorama: the six that were offered, rounder eyes, painted props (ADR-1271)
The user took all six offers and asked for rounder eyes and more detail on trees and houses. The snow battle that
never ended is explained: four of the attack were left behind for good by the AI's approach (a stride measured from
the side's middle, which had arrived), mended; a holder's AI sends guns up to a height in its prepared ground; a
line drawn sets the way its balls face (no flank fire); a battle begun at night is dark and no one fires past 4;
the bar says what the picked are about; "Grenadiers" are the game's "Anti-tank guns" (renamed, the look kept);
"End battle" gives a battle up and `resultOf` says what it came to; an eye is a sphere of 28 sides, not 12; roofs,
stone, plaster, timber, bark and crowns are painted by the shader and the cottage and church have more to them.
Diorama's files alone: its own gate.
`dioramaBattle.test.ts` 37 passed (5 new; the test of one left behind fails on the AI before). Between the AIs,
clear, 12 a kind: meeting 6 to 6 on both; a town held 7 to 5 on the river, 6 to 6 on the ridge; none unended, none
ended by the limit (`stats.ts` counts those apart now). The height first cost the ridge's holder 9 of 12: its party
may no longer go out before the town. Fog and snow, 6 a kind on the river, before the height: none ended by the
limit, the holder 6 to 0 and 5 to 1 as before. A frame: 34.7 ms, the same as the commit before it measured then
(the machine slower than this morning's 20.8) and the same with nothing painted.
Looked at in the browser at 1280 by 800, by the page's hook: a battle at 23:00 is dark and says "Clear · Night"; a
line drawn south to north leaves all 16 facing west; the bar says "16 balls · marching", then "standing"; "End
battle" clicked: "Falling back!", then the card with a line for each side, and the hook's result. Pictures 18 to 20
new (night, the village, the result), 01 to 17 retaken; 05, 09, 18, 19 and 20 looked at: the eyes round, tiles and
timber and shutters on the houses, stone on the bridge, the bar's seven buttons in two rows at a phone's width.
After the first commit of it: the eye's line made an even ring (it was a crescent), a line's facing kept through a
move-attack's halts (it was lost at the first), `stats.ts` counts attacks given up with no shot fired (none in fog or
snow: the holder's 6 to 0 and 5 to 1 there are fought out), the result's card read at a phone's width. A stash of an
earlier session was popped by mistake while measuring and the tree put back as committed; both stashes are as they were.
Not looked at: the holder's party on its height in the page; dawn and dusk; the dapple on crowns from the home
view (it is faint there); night, rain and heat in numbers; a real mouse.
Left: fog and snow so favour a holder behind a river and no one has looked why; flank fire (facing changes no
fire); the game's link itself (the page takes a day and an hour and gives a result; nothing calls it).

**The diorama's field by where the battle is (ADR-1272).** A spec (`spec.ts`: the game's terrain id, a river) names
the kind of country; three new kinds beside the river's valley and the ridge: a forest, a mountain pass, a city
(`?terrain=forest|mountains|urban`, or `?map=forest|pass|city`). The two old fields are unchanged to the bit (checked
by a fingerprint of four seeds each). An attack sized for each new kind: held 7 to 5 (forest), 6 to 6 (pass), 4 to 8 (city),
12 battles a kind, none ended by the limit in clear weather; one ball more or fewer turns each over. In fog and snow
(6 a kind, not tuned) a holder keeps forest and pass 5 to 1 or 4 to 2, two pass battles ended by the limit. The pass's crags are cliff, where no one goes: without
it both AIs fought on the wall's top, and in snow sat on its two slopes unseen and the gate's snow test failed. Two town houses from Blender. 59 tests. Pictures 21 to 23
looked at (22 in the page). Frame 16 ms the median on forest, city and valley alike.
Not looked at: night on the new fields; a battle played by hand on any of the three; the pass's frame time.
Left: desert, tundra, ice, marsh, a coast, no town, the town's size, who attacks from where; planes with anti-air
(the user's note) when the game's forces come; the city's draw calls (2,500); fog and snow's lean to a holder.

**The diorama: guns laid by what their side sees, auto-battle by the ball (ADR-1273).** Fog and snow favoured a
town's holder because only its guns could bear: sight capped every range, and the attack's guns stayed back. A gun now
reaches its whole range at what any of its side sees. A town held, 12 a kind, fog and snow: valley 6-6 and 5-7 (it was
6-0 and 5-1 of six), ridge 5-7 and 4-8, forest 7-5 and 8-4, pass 4-8 and 3-9, city 7-5 and 9-3; clear untouched.
The AI orders each of the player's balls until the player orders it (`own`); "Auto" (U) hands the picked back.
62 tests. In the page: three tanks ordered under auto-battle stayed put while the rest went on, and rejoined when
handed back by the button.
After its first commit: the AI's half of a side no longer waits for the half the player holds (it measured its side's
middle over all of it, and stopped 11 short of where it formed up, for good); ticking Auto-battle again hands every
ball back; the reach ring of a gun and the weather's notes say the new rule; the bar with its new button looked at
at a phone's width (three rows). Pictures 12, 15 and 18 retaken.
Not looked at: night's figures; meetings in fog and snow since the rule.
Left: a mark on a ball that is in the player's hand; the AI that sits on strong ground out of sight.

## 2026-12-13 · The diorama: desert, tundra and marsh; a place's town, climate and stance (ADR-1274)

Three more kinds of country, each the game's terrain of that name: a desert (sand, dunes, a pool with palms, no
wood), a tundra (a heath under lying snow, firs, bog) and a marsh (a quarter bog, the roads the dry way). Desert and
tundra are ground of their own with the game's costs. A country has a climate: its colours, its lying snow, the
weather it can have. The spec takes a town (village or city), a climate and a stance; the page says when it fights
on a stand-in (ice, a city off urban ground). A town held, 12 a kind, clear: desert 6-6, tundra 6-6, marsh 7-5, each
with an attack sized for it; their weathers between 4-8 and 9-3. The first five kinds' ground is what it was
(fingerprints). 82 tests. Pictures 24 to 26. In the page: each loads by `?terrain=`, the valley is green again after
the tundra.
Not looked at: night on the new kinds; a phone's width with the longer list of maps.
Left: the coast (a landing, a set piece of its own); a place with nothing built; ice; the carry-overs of ADR-1273.

## 2026-12-13 · The diorama: a landing on a coast (ADR-1275)

The coast: a set piece, named and never picked by a seed. The sea along one edge, a beach, five barges; the side
that comes on the town comes from the sea, fires as half its org at first (the game's figure) and as all of it after
72 hours. Turned half about when the player holds the town. The spec's `landing`. 12 landings: 6-6 clear, 6-6 fog,
with 14 rifles, 3 anti-tank, 7 tanks, 4 guns. The eight fair kinds are what they were to the bit. Picture 27.
Put right from ADR-1274: a place's climate is its terrain's where none is named, on a stand-in too.
After its first commit: the coast from the bar is a landing (it was a meeting by the sea); a beaten landing leaves
by its boats (it stood on the beach for good); a place's climate no longer stays when the bar names another kind;
the page says a landing fires at half strength; snow on the coast 3-9 for the landing, not mended. 87 tests.
Not looked at: rain, snow and night on the coast; a phone's width with nine kinds in the list.
Left: boats that move, waves, ships' fire, works on the beach; a beaten landing's way off; ice; a place with
nothing built; a mark on a ball in the player's hand; planes with anti-air.

## 2026-12-13 · The diorama: the game's forces, and no side that moves first (ADR-1276)

A battle can be given each side's formations as the game holds them (template, org, supply, strength by unit):
`?forces=infantry_div*2:panzer_div+infantry_div@0.8/0.9`, `stats.ts --forces`. A ball stands for as many elements
as keeps the larger side within 40 balls; the result says what each formation has left and whether it falls back.
Found on the way: of two forces the same the side made first won nearly every battle (ridge 10-2), because its
balls moved first every step; the order turns about now (five fields, 41-31 of 72). The nine kinds' town battles
measured again: between 5-7 and 8-4, none retuned. 93 tests.
Not looked at: forces in weather; frame time at 40 balls a side.
Next: the anti-air ball; strikes from the air.

## 2026-12-13 · The diorama: anti-aircraft guns, and strikes from the air (ADR-1277)

The game's anti-aircraft gun is a ball of its own. A side may have wings (`?air=close_support_group:`,
`stats.ts --air`): they come over of themselves every eighth hour by day in clear air, the ground fires at them
by the game's rule, they bomb by the game's rule, a wing a quarter down turns home; the result says what each
came back with. The diorama's own rule: fire from the ground spoils the aim (by the game's figures alone the guns
changed nothing one could see). One close-support group over even forces: 10,900 men in 12 battles, 3,400 with
four anti-aircraft elements under it, and every wing driven off. 96 tests; pictures 28, 29.
No strike falls once a battle is over; a pass is one an eighth hour at any step (tested). The page's own work a
frame: 12 ms for the groups, 16 ms for 54 balls, the same with aircraft over.
Not looked at: wings in a landing; the AI takes its anti-aircraft guns forward and loses them.
Next: fighters and cover; reinforcements on the march; the game's call itself.

## 2026-12-13 · The diorama: the AI's anti-aircraft guns, fighters, formations that come up (ADR-1278)

Three things before the game's link. The AI keeps its anti-aircraft guns behind its side's middle while the enemy
has aircraft (they lived: 0 to 17 in 100 lost, where most were lost whole). Wings meet wings before either bombs,
by the game's rule; a fighter group flies cover and drives unescorted close support home after one pass; the
side that holds the air bombs better. A formation may come up after the battle opens (`infantry_div>24`), is
counted in the scale from the start, and is in the result as not arrived if the battle ends first.
Not looked at: these three together in weather; the page's picture of a meeting in the air.
Next: the game hands the diorama a battle.

## 2026-12-13 · The game hands the diorama a battle, one way (ADR-1279)

`gameBattleOf` reads a battle of a world as data (read-only, in the sim; the pin does not move); the diorama
opens it from `?game=`; `npx tsx tools/diorama/fromSave.ts --seed 99 --hours 4320` lists a world's battles with
their addresses. 13 real battles fought to an end; they are small and one-sided. Land heroes are tank balls.
A late formation too small for a ball is told by its hour (a fault of ADR-1278's result, found in review).
Not looked at: a random or toy world; founded nations' tags (no flag: the page falls back to France or Germany).
Next: the button in the game (worker request, formation panel); then, with the user's say, the result's way back.

## 2026-12-13 · "Fight it": the game opens the diorama on the player's battle (ADR-1280)

A formation of the player's in a land fight has "Fight it" in its panel: the game pauses and the diorama opens
on that battle in its own tab (worker request `gameBattle`, the player's side first). Nothing comes back yet.
From review of the hand-over: a battle given by night opens at first light; the data rides after the `#`; a wing
on patrol flies cover and does not bomb; both sides standing, the cell's controller holds.
Open for the user: ADR-1268's light gate for the diorama's own files, now that the game links to it; the way back.
The gate: red at the unit stage on this PC by the two files of BLOCKERS' open entry of 12 December
(`nextVoyageDays1938`, 3 tests; `landingInvariants1938`, 1), the same messages; every other related test green
(the others red in the run green alone). Committed past them on the user's word ("Yes, commit past them"). The
browser stage did not run: the spec was run by hand with the installed Edge, 1 passed.

## 2026-12-14 · A battle fought by hand comes back to the game; a battle by itself from the menu (ADR-1281, ADR-1282)

"Fight this battle", yellow, atop the panel of the player's formation in a land fight: the diorama opens over the
game's page, the game held paused; its result, once final, is one command (`battleResult`) the sim applies by its
own paths and refuses at another tick or of another battle. The title screen has a "Battle" card that sets up a
battle of the diorama's. Open for the user: ADR-1268's light gate; the two unit files red on this PC.
Retry (ADR-1283): a battle of the game's may be fought again without limit, by a press and never a key; its result
waits for "Accept result".
The gate: red at the unit stage on this PC by the three files of BLOCKERS' open entry of 12 December
(`nextVoyageDays1938`, `landingInvariants1938`, `snapshot-perf`, the last timing out at 90 s alone too); one more
red was this change's own and is mended (`dioramaBattle`: a wing's result now names its unit). Committed past the
three on the user's word ("Yes, commit past all three and push"). The gate's build and browser stages did not
run: the pin of seed 99 run by hand (unchanged), the browser spec by hand with the installed Edge (1 passed).

## 2026-12-14 · The diorama's map stands under the top bar

The user: "The minimap covers the left side troops when there are many." The map was at a fixed 118 px; a side of
many balls has three rows of them and its panel is taller. It now stands 12 px under the top bar's own height
(`--top`, kept by a ResizeObserver in `hud.ts`). Read in the page with six divisions a side: the panel ends at
113 px, the map begins at 138.

## 2026-12-14 · The deploy of ADR-1281 failed: the result command stood on the scenario's tables

The Pages build of `346d3bde` failed in `npm run saves`: "Cannot read properties of undefined (reading 'land')"
in `scenario1938.ts`. `tick.ts` read `battleResult.ts`, which read the 1938 unit ids, whose module stands on
`tick.ts`'s own: a circle, and the scenario's tables were made before what they need. The gate did not see it (it
stopped at the unit stage, and no test bundles the saves' tool). Mended: the battle's reader is given its names
(`BattleNames`), the battle carries each unit's index, and the command goes back by index; nothing under
`tick.ts` reads the scenario. `npm run saves` to 1939 by hand: done.
The gate: red on the same three files of this PC and nothing else (`nextVoyageDays1938` 3, `landingInvariants1938`
seed 28037, `snapshot-perf`), as for `346d3bde`, which the user had committed past; this mends that commit's
deploy. By hand: typecheck, lint, the result, hand-over and setup tests (12), the browser spec with Edge (1 passed).

## 2026-12-14 · The gate's three red files are mended; the battle's place, a founded nation's flag, a retry's dice

The user: "Let's fix the gate - this is a slower machine than originally used for development. Let's finish the
polish". ADR-1284: neither cause was the machine's speed alone. `snapshot-perf`'s blank world was one ocean, and
its first sync spent 80 to 200 s dividing it into sea zones (its world is now land; the 2 ms stands). The landing
tests' helper shuffled with a comparator of chance, and Node 26 orders that otherwise than Node 24 (the shuffle
is now written out, the order Node 24 gave). BLOCKERS' entry of 12 December is resolved and moved. ADR-1285: a
battle of the game's is called by the city nearest it, a founded or renamed nation has its name and a founded one
its flag, and a retry has its own dice on the same ground.

The gate in full (every unit test, 37 min): one red, `gate.test.ts` "its tests are every unit test named for
it": the light gate's list named `dioramaBattle` alone, and the three diorama tests added since ADR-1278 never ran
in it. All four are on the list now. Playwright's Chromium is installed on this PC (the user: "Yes, install it").
The gate again: green through every stage (unit in full, the pin, build, the browser spec on Playwright's Chromium).

## 2026-12-14 · The map zooms into a battle fought by hand; drawn flags go with it; its cost is told in the game

The user: "Let's work on all those items. I wonder if we can do some kind of zoom from the world map into the
diorama map". ADR-1286: the map dives to the battle's cell while the diorama loads unseen, the overlay fades in
out of the map's picture, and the diorama's camera comes down from high over the field; the reverse on leaving.
ADR-1287: a flag drawn in the game, and an identity's, fly in the diorama; back in the game a card tells what
each side and each formation lost. Left of the list, each to its own change: the game's own outcome beside the
hand's, sound, the field from the map's cell, sea and landing battles.

## 2026-12-14 · The same battle left to the game, beside the one fought by hand

ADR-1288: while the player fights, the worker plays the battle on in a copy of the world until the formation is
out of it (30 days at the most), and the diorama's end card and the game's summary say what that would have cost
each side. About 4 s of the worker for a week's battle. The world's hash is the same after it (unit test and
browser spec).

The browser spec read the game's hour from the map's last snapshot, which under a loaded suite was hours behind the
world (red once in the gate, 505 for 510): it now takes the hour of the battle handed over, the world's own, and
holds the map to it after the result. Gate green.

## 2026-12-14 · The battle is heard

ADR-1289: the diorama's sounds, every one made in the page (shots, bursts, a ball knocked out, the wings, a bugle,
a bell, the end's notes, wind and rain), placed by where they are on the screen, paced, as loud as the game's
settings. A noise longer than its buffer was refused by the browser (found rendering each kind offline; the unit
test's context now refuses it too). Not listened to by anyone yet.

## 2026-12-14 · A battle's field is its place's

ADR-1290: the game's battle carries its cell, the nine terrains about it and the way the fight runs; the diorama
makes the same field for the same place, the sea along the edge where the map has it (any kind of country, any of
four edges), and more woods and hills where the country about it has them. The game has no rivers, so none is
made from the map.

## 2026-12-14 · A battle fought from a beach

ADR-1291: the game's battle says which side fights from a beach (fed over one, not holding, the sea beside it);
the diorama puts the sea and its barges at that side's back and has it come on. Its org is the game's own. No new
state. Measured on seed 99's first 1,500 days: 134 of 6,838 battle-days. The sea battle is next.

## 2026-12-14 · A sea battle as data, and its result back

ADR-1292: the world gives a sea battle a fleet is in as data (fleets by side, each ship, carriers' squadrons) and
takes a result back by the command `seaBattleResult` (ships sunk, ships holed, fleets that break off; the record
closed). No new state; nothing of the game calls it yet. The diorama's sea is next, then the game's button.

## 2026-12-14 · The diorama's sea

ADR-1293: `/diorama.html?sea=1` is a sea battle fought ship by ship, by the game's own figures: guns and armour,
torpedoes and the destroyers' screen, depth charges, carriers' strikes, fleets that break off. Seven ship models
with ball crews. It takes a battle of the game's in its address and gives a result the world's command takes;
the game's button to open it is next.

## 2026-12-14 · A fleet's fight from the game

ADR-1294: a fleet of the player's in a sea battle has "Fight this battle"; the diorama's sea opens over the game
on that battle, and its result (ships sunk and holed, fleets that break off) goes back by `seaBattleResult`, told
on the summary card. The user's seven items for the diorama are all in: the zoom, the flags, the summary, the
comparison with the game, the sound, the place's own field, the landing and the sea battle.

## 2026-12-15 · A pause when your fleet meets the enemy

ADR-1295: the running game pauses on the hour a fleet of the player's comes into a sea battle (once a day at
most; a setting, on by default), with a notice that has "Fight this battle". Measured first: a sea battle's
median is two hours of the game, so the panel's button alone could not be reached in a running game.

## 2026-12-15 · Critic run 97 (focused, on 57359982)

Three blocking issues, all in the battle fought by hand: no order by touch in a sea battle (R346), an accepted
battle fought again in the same hour against the retreating (R347), the winner of a sea battle sent on the retreat
(R348). `uiUxPolish` 6, `naval` 6, `diplomacyWarDepth` 6; `performance` and `stability` 8 afresh; the nine others
8, carried (touched, not tested this run, as the report says). Plain 1938 at run 96's hashes after 20 years. Its
seven non-blocking issues and two leads are R349 to R357 of Batch 72; the objections and ideas of the three
dimensions under their bar are filed there, taken or not. The critic's naval probes were not replayed before the
run (ADR-833's rule; some 7,100 scripts).

## 2026-12-15 · R346, R347, R348: run 97's three blocking issues (ADR-1296)

A sea battle is ordered by a finger (a tap with ships picked is their order). A battle fought by hand is fought
once in an hour and never against formations on the retreat; the panel's button goes with it. The fleet that wins
a sea battle holds the water. Each with a test red before; the critic's three probes rerun on the new build show
each fixed. Next: the critic again (blocking fixed first, ADR-1138), then R349 on.

## 2026-12-15 · The critic's old probes retired, its scripts pruned, Opus as its fallback (ADR-1297)

The user's decision. ADR-833's replay of the critic's probes before each run is withdrawn; `critic/scripts` keeps the
166 files the next run can reach (6,988 removed, in git's history); the critic is spawned again on Opus if the
session's model runs out mid-run. Next: critic run 98 on R346 to R348.

## 2026-12-15 · Critic run 98 (focused, on eb880c97)

Run 97's three blocking issues are fixed on the cases that found them (R346, R347, R348). Three blocking issues:
R346's touch hint is hidden on every phone (R358), and two checker breaks carried from run 97 as non-blocking that the
critic's rules count as blocking, `farPort` on 97109 (R359) and `lift` on random 97003 (R360). `naval` 7 and
`diplomacyWarDepth` 7, up from 6; `uiUxPolish` 6; `stability`, `godMode`, `mapVisuals` and `semanticZoom` 8 afresh;
the rest 8, carried. Plain 1938 at run 97's hashes after 20 years. Its four new non-blocking issues and one rule to
decide are R361 to R365 of Batch 73; the objections and ideas are filed there. No exit (ADR-829): `uiUxPolish` and
`diplomacyWarDepth` are under their bar or blocked in two runs running, not three, and R358 is R346's own claim
unfinished, not a fix that broke another. The critic ran on Opus 5.5, the session's model.

## 2026-12-15 · "Fight this battle" only where the game is fighting (ADR-1298)

The user's decision on run 98's two objections: a battle is offered by hand only where the game's hour took men from
it (R366, in Batch 73); fighting a whole front by hand in one paused hour stays allowed.

## 2026-12-15 · The Found list queued as Batch 74 (ADR-1299)

The user's pick: all three Found entries are R367 to R369, in a batch below Batches 73 and 72, so they are taken only
after the blocking work and the rest of those batches. Next: R358.

## 2026-12-15 · R358: the diorama's hint on a phone (critic run 98, R98-B1)

On a short view the hint now stands over the field until the player's first order (a tap on it puts it away, "?"
brings it back), on the sea page and the land page; the land page's hint speaks of taps on touch. Specs by hand:
`dioramaHint.spec.ts` (new; red before at 393 x 852 and 734 x 343 on both pages; 852 x 393 too; the first gate run was
red at 734 x 343, where a tap on the thin field lands on the hint, so there the spec puts it away by a tap on it),
`dioramaSeaTouch.spec.ts`,
`dioramaLink1938.spec.ts`, `dioramaSeaLink1938.spec.ts`, green; the critic's `c98_seaHint.mjs` shows the hint drawn and
on top at the four phone sizes. Pictures looked at, at 393 x 852 and 734 x 343: at 734 x 343 the field is the thin band
R349 is for. Next: R359.

## 2026-12-15 · R359: `farPort` judges a landing by the ports of its hour (critic run 98, R98-B2)

Not the sim's: on 97109 the landing was made at Jiaxing in the hour Japan took Foochow beside division 365, and the
sim moved it to Foochow the next hour. The landing checker took the nearest port after the hour; it now takes it from
before. `landingInvariants1938.test.ts` (a new case, red before; 29 of 29 green) and `tools/diag/landingInvariants.ts
97109 3517 120 97109 30,90 1`: 0 broken. No sim input changed. Next: R360.

## 2026-12-15 · R360: the start's wars are no declaration of the AI's (critic run 98, R98-B3)

Not the sim's: 97003's war of the Netherlands on Brazil is one random diplomacy draws for the start, told in the first
hour's events; the diplomacy checker's `lift` (and `pile`) read it as the AI's. Both now leave the start's wars out.
`diploInvariantsOptions.test.ts` (a new case, red before), the three diplomacy files 9 of 9, and
`diploInvariants 97003 random 1826`: 0 broken. No sim input changed. Run 98's three blocking issues are done: next, the
critic again (ADR-1138).

## 2026-12-15 · Critic run 99 (focused, on 521f46e9): no blocking issue; the exit (ADR-1300)

Run 98's three blocking issues fixed (R358 to R360; the critic showed the facts under R359's and R360's checker
fixes with scripts of its own). No blocking issue. `naval` 8 (up from 7), `diplomacyWarDepth` 7, `emergentDynamics`
and `editorScenarios` 8 afresh, `uiUxPolish` 6 (bar 7); the rest 8, carried. Plain 1938 at run 98's hashes after 20
years; checkers on seven new seeds and `landingFuzz` (0 of 90) break nothing; the monkeys met no page error. New:
R370 (the phone hint takes the first tap on the front line, caused by R358), R371 to R373, in Batch 75. **The exit
(ADR-829):** `uiUxPolish` under its bar in a third run running, and no blocking issue with a score under its bar.
ADR-1300 puts the options to the user (a redesign of the diorama's short view, taking it out of that view for this
release, or the bar); the loop stops until the user decides. The critic ran on Opus 5.5, the session's model.

## 2026-12-15 · The user's decision: the redesign, every item, then the release (ADR-1300, ADR-1301)

ADR-1300's option 1: the diorama's short view redesigned (R349, R361, R370 first). Then every open item, found issues
filed and fixed as they come up until the tag (ADR-1301), then the release. Next: R349.

## 2026-12-16 · R349, R361, R370, R374: the diorama on a phone redesigned (ADR-1300's option 1, ADR-1302)

A phone's bottom bar is one strip (☰, "?", the pause, the hint's line); ☰ opens the orders and controls as a drawer
over the field and the next order folds it; a short view's top bar is one line; the hint lets taps through; the
game's summary and the diorama's end card stay inside the window. The critic's own probes on this build: the field
0.88 to 0.89 of the view at 734 x 343 and 852 x 393, in the game and on both pages (run 99: 0.21 to 0.35); the
summary inside at both sizes (run 99: 556 px in 393); no tap taken by the hint at six sizes and pages (run 99: 13 of
16). Found and fixed with it: upright, the standalone page's panels stood over the player's line (R374).
`dioramaHint.spec.ts` rewritten for the new layout (33 cases), `dioramaSeaTouch.spec.ts` opens the drawer,
`dioramaLink1938.spec.ts` measures the summary sideways. Next: R350.

## 2026-12-16 · R371, R372: the editor on a phone (ADR-1303)

The editor's and God Mode's hints speak of a finger on a touch screen (tap; one finger paints, two move the map).
Undo and Redo are 28 px high on a phone. The critic's lead of a Berlin tooltip saying "capital" after the seat moved
was true: a relocated capital did not move `world.citiesVersion`, so the page never heard; it does now (a unit test,
red without it; the seed-99 pin unchanged). Next: R373.

## 2026-12-16 · R362: no time-lapse plate over a running world

A resume while the time-lapse's record loads wins: the plate does not come up (it came up over a world running 126
hours in 4 s). A spec, red without the change. Next: R363.

## 2026-12-16 · R373, R363, R364, R366: the USA traced; the monkey's still tick not seen again; "Fight this battle" once, where the game fought (ADR-1304)

R373: the USA is at war between the snapshots (Canada, Mexico, Guatemala; 214 to 415 days in 25 years); aggression 15
and `peaceShare` keep its gold, as the isolationist trait means; no rule changed (`tools/diag/usaWars.ts`). R363: two
more monkeys of 98803 at 2560 x 1305 ended ticking, 0 page errors; BLOCKERS keeps the lead. R364, R366: one rule hands a
land battle to the diorama, `handedBattle` (a battle, someone fighting on each side, a loss in the hour just played);
the hour's losses kept and saved; a result clears its fighters' marks. Pin `537c93ac` for the saved section alone.
`tools/diag/offerTruth.ts`: 0 offers that do not open, 43 of 13,923 hidden for an hour of no loss.
R365: a sea battle both break off is won by the side with more left, which holds the water (ADR-1305).
R375 (found at this gate): `heroes1938` red 5 of 11 since ADR-1261 (`7ebaf6ad`, run with no browser); the spec now
checks that rule (ADR-1306). R350: the sea-meet notice's buttons 28 px on a phone. R351: no alert over the
nation-ended screen. R352: the end card counts the formations' men on every line, and "1 day". R353: a press that
finds the battle over says so.
R376 to R378 (found at the second gate, where every sim-stepping spec ran): three more hero specs judged by ADR-1261
(ADR-1307), `heroLifts` gone; R351 narrowed so the own end's alert keeps Show on a desk, with no Resume anywhere;
`phoneTaps1938` checks the year slider only where the yearly starts are built. The time-lapse's 55 fps floor reads
47.6 to 53.6 here since this morning at old code too: BLOCKERS and `knownRed.json`.
R354: 97105's two `slowClick` breaks were the bound's (a busy group reckoned from where it was, carrying another
landing); `bestWayHours` counts its landing first; `landingFuzz` 0 of 90 on 97101 and 98101 (ADR-1308). R379 closed
by a decision (the round is the open formation's). R380: a hero's vehicle answers a click where it is drawn.
R356: a battle is named by the 1938 tables only where they are the world's, else not offered. R357: the sea diorama
loses no aircraft, as the game's sea battle does not; a carrier sunk takes its squadrons in the world (ADR-1309).
Batch 74: R367, the first cue at a phone's foot with the nation's panel open, clear of the Actions tab it names; R368,
the editor's panel ends above the bottom bar on a phone; R369, resolved on 12-14 (ADR-1284), green alone here.

## 2026-12-16 · Critic run 100 (focused, on 98ca1c41): no blocking issue, every score at its bar: the release check

No blocking issue. `uiUxPolish` 7 (up from 6: the field 78 to 89 % of a phone's view, the hint takes no tap, the cards
inside the window), `diplomacyWarDepth` 8 (up from 7: 0 dead offers of "Fight this battle" in 26,204 on two seeds),
every other score 8, all scored afresh. Plain 1938's play unchanged for 20 years on 7019 and 32019 (the state hash moved
by the saved `world.battleLosses` alone); checkers on six new seeds 0; `landingFuzz` 0 of 90; R354's 97105 fixed.
Nine non-blocking issues, R381 to R389 in Batch 76, fixed before the tag with no critic run after them (ADR-1139);
one design objection to "Found". The critic ran on Opus 5.5.

## 2026-12-16 · R381 to R389: critic run 100's non-blocking issues (Batch 76, ADR-1310)

The game's battle summary counts men as the diorama's end card does, its rows wrap instead of overprinting, and it and
the first cue are opaque; a "Fight this battle" press that finds its battle gone leaves the game paused and says so;
the diorama's keys do nothing before its battle; a sea battle is named off its nearest city and on its sea, and the
summary stands under the alerts; the drawer's buttons are 28 px; the opening keeps the player's whole line in view.
R386 (both lines at the opening) not taken: the balls would be four to five times smaller and untappable; to "Found".
Each red before and green after; `npm run check` green. Next: the release checks (yearly saves, `check:review`, bench).

## 2026-12-16 · R390: `check:review` red on a spec of a step ADR-1261 removed (ADR-1311)

The release's `check:review`: every stage green but `heroCountersClose1938` (both cases red twice; the time-lapse red
in the suite was green alone). A bisect in a scratch worktree, 0741a928 to 901e6e3c: red from 7ebaf6ad (ADR-1261), so
before this batch. The spec now judges ADR-1261's rule (no counter easing after the panel closes, every hero counter
drawn), green; `check:review` runs again on the new tree.

## 2026-12-17 · R392: the bench on the high-performance GPU (ADR-1312)

The release's bench failed on the laptop's integrated GPU (T0 42.7 fps, T2 13.9). With `--force_high_performance_gpu`
it draws on the RTX 3070 Laptop GPU: T0 148.9 fps, T2 68.9 fps, budgets PASS (`docs/bench/G-game.json`). `npm run check`
green.

## 2026-12-17 · release-2026-12-17: the release checks after Batch 76

- Critic run 100 (on 98ca1c41) was the release check (ADR-1310's context); its non-blocking items R381 to R389 done
  before the release with no critic run after them (ADR-1139).
- `npm run check:review` on 2b1b1df9: red on `heroCountersClose1938` alone (R390, ADR-1311). Again on fba536e5: unit
  3282 of 3296 at first, every red green alone; sweep 26 of 29, the three green alone; browser 724 of 765, every red
  green alone but `maxGlide1938` (19 of 40 frames partway against 20; green in the first run and four times alone after
  it; R391, open). No WARNING historyTrack in either. The tag on the two runs, the user's decision (ADR-1313).
- `npm run bench -- G --gpu-only` PASS on the RTX 3070 Laptop GPU: T0 148.9 fps (budget 60), T2 68.9 fps (budget 30),
  after R392 (ADR-1312: it had drawn on the integrated GPU). No sweep (ADR-1072).
- Batches 70 to 76, ADR-1232 to ADR-1313 and this log since `release-2026-12-09` archived to `docs/history/`
  (ADR-918); `docs/replayProof.json` made again (ADR-1193).

