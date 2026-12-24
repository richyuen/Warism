# Progress log: `release-2026-12-18` to `release-2026-12-23` (archived, ADR-805, ADR-918)

## 2026-12-18 · R411: a hero ship sails in a sea battle fought by hand (ADR-1335)

Batch 79 filed (the user's of 18 December: the heroes in the diorama). R411: `seaRules.ts` reads the heroes that sail
beside `sea.json`. `dioramaHeroes1938.test.ts` (Hood against Bismarck from a 1938 world, the result back: sunk is
`HeroLost` and due back, hit is kept), red before on "a side has no ship the diorama can sail"; `dioramaSea` green.
Found: a land hero's wound is not carried into or out of a battle by hand.

## 2026-12-18 · R412a: the Maus is its own model in a battle by hand (ADR-1336)

`build_assets.py`: the heroes' frame, tracks, guns and clips, and the Maus. The page: a unit's `look`, a hero's model
fetched for its battle alone, its room 0.78. `dioramaHeroModels.test.ts`, `dioramaHero.spec.ts` green; the opening
and hand-over specs by hand, 24 passed. A picture sent.

## 2026-12-18 · R412b: the other six land heroes are their own models (ADR-1337)

O-I, T28, T-42, TOG II, Char 2C, P.100 built and named in `HERO_LOOK`; `dioramaHeroModels.test.ts` 9 passed,
`dioramaHero.spec.ts` 8 passed. A picture sent.

## 2026-12-18 · R413a: Bismarck is its own ship in a sea battle, with clips (ADR-1338)

`hero_ship` in the builder (the seven specified, Bismarck built), `ShipRule.model`, `SeaView`'s mixer (`Idle`, `Fire`
at a salvo, `Hit`, `Sink`), a hero in the page's own sea battle by its address. Unit 28 passed; `dioramaHeroSea.spec.ts`
2 passed (`Fire` seen, sunk in `Sink`), `dioramaHero.spec.ts` 8 passed.

## 2026-12-18 · R413b: the other six hero ships are their own models (ADR-1339)

Yamato, Iowa, Sovetsky Soyuz, Hood, Richelieu, Roma built and named in `HERO_SHIP_LOOK`; unit 31 passed,
`dioramaHeroSea.spec.ts` 8 passed. Pictures sent. Batch 79's items are all done.

## 2026-12-18 · Batch 79's follow-up: the heroes' clips tested by name (ADR-1340)

The hooks report the clip; the specs ask `March`/`Fire` on land and `Fire`/`Hit`/`Sink` at sea (16 passed).

## 2026-12-18 · R414: a land hero's health in a battle by hand (ADR-1341)

The wound in `GameBattle`, the hero ball's `health` worn a share at a time, the wound back in `battleResult`.
`dioramaHeroes1938.test.ts` 6 passed; the diorama's and the battle result's unit tests 183 passed.

## 2026-12-18 · R415: the labels' hold; `editorDrag1938` found (ADR-1342)

The worker derived labels back to back under load and the page's ack waited behind them: painted land up to 6 s
late. A hold of twice a derivation's time. `workerLabels.test.ts` 4 passed; the spec's test 16 of 16 at 8 workers
(5 of 16 red before). `godMove1938` and `touchMenu1938` are red at that load with and without it.

## 2026-12-18 · R416: a hero's health bar in the diorama (ADR-1343)

A gold bar over the hero's bar of order, always shown. `dioramaHero.spec.ts` 9 passed. Found: a hero against a hero
is over at the first shot, both out at 12 s (hard attack 3000 against one unit).

## 2026-12-18 · R417: `godMove1938` and `touchMenu1938` under load (ADR-1344)

`touchMenu1938`: the test's tap was held up to 490 ms across its round trips, a long press; one call now.
`godMove1938`: the worker stepped the ticks it owed in bursts of up to 750 ms and the page saw the running game
every 0.3 to 2.3 s; a fixed speed now ticks for 30 ms a pump and falls behind instead. The spec watches from the
page. `workerSlice.test.ts` 2 passed; the two specs and `editorDrag1938` 112 of 112 at 8 workers, 8 repeats.

## 2026-12-18 · R418: the slice lost hours at four days a second (ADR-1345)

The clock's specs with R417's slice: 5 red, `directorFights1938` 10 to 14 % short of its hours. The slice is
100 ms and nothing owed is dropped: 11,470 to 11,515 hours (11,507 to 11,527 with no slice). The load specs 112 of
112 still.

## 2026-12-18 · R419: a hero against a hero (ADR-1346)

A hero's fire at a hero takes 0.05 of its health an hour at the most, in the game and by hand (a volley: 0.15).
`dioramaHeroes1938.test.ts` 8 passed, the two new ones red before; the other hero tests 30 passed.

## 2026-12-19 · R420: `battleClouds1938` under load (ADR-1347)

Red 13 of 16 at 8 workers. Left from under the clouds, the diorama's frame went on loading on the game's thread
and the map came back when it had done. The frame goes at the press now; the spec's way back is one act in the
page (the frame gone 50 ms after the press, red before). 16 of 16 at 8 workers and at 4. `morphRatio1938` 64 of 64:
not found.

## 2026-12-19 · R421: the gate's lists of the diorama's tests; the unit step's reds (ADR-1348)

The whole unit suite at 8 workers, for the found entry: 1,983 s, one test at the 90 s limit (15 at 16 workers,
1,864 s). The crowd; left. It showed `gate.test.ts` red on `main`: two of the diorama's hero tests on no list. Both
listed, and a changed unit test now runs `gate.test.ts`. 46 passed with `gateReview.test.ts`.

## 2026-12-19 · R422: the giant pancake, in the sim (ADR-1349)

`godPancake` sets one down; `pancakeSystem` walks it by the hour to the most people within 400 km, stomping, then
the leap and the flop (60 km), and it sinks away; two rows of History. Nobody's, one at a time, saved while about.
`pancake1938.test.ts` 4 passed; the lists it joined (refusals, history's places, cues, i18n, undo, the save's
format) 114 passed.

## 2026-12-19 · R423: the giant pancake on the map (ADR-1350)

A ninth God tool sets it down; the map draws it from paths on the overlay: down from the sky, walking on its legs
between the hours, the leap, flat on what it crushed, gone. The spec found the map resting a frame short of the
drop's end; the last frame of each movement is drawn now. `godPancake1938.spec.ts` and the God tools' and the
phone's layout specs 20 passed on both renderers; `pancakeFx.test.ts` 2.

## 2026-12-19 · R424: the pancake in the toy world (ADR-1351)

The toy world took the command and never stepped it. Its system is in `TOY_SYSTEMS`; a fifth test. On the dev
page: the message each hour in a running game, Undo takes it away. `godPancake1938` 8 of 8 at 8 workers.

## 2026-12-19 · R425: the pancake one size at every zoom (ADR-1352)

The user saw it change size with the zoom (the ground's 60 km, 26 px at the least). It is 44 px its half at every
zoom now, as a unit's ball. Unit and browser tests of it.

## 2026-12-19 · R426: the clouds wait for a slow diorama (ADR-1353)

A diorama that said it was ready is waited for 15 s to say it has drawn; the 2 s is for one that never answered. A
third test in `battleClouds1938` (red before). The found list's `soundUi1938` entry was wrong and is struck.

## 2026-12-19 · R427: the end's screen behind the labels (ADR-1354)

`nationEnded1938` red at 8 workers most times. The worker derived an annexation's labels (1 to 2.7 s under load)
before the statistics the screen comes with: the statistics go first after a tick that stops the game. The spec's
"20 s" was its own (a screen there before the pause). 48 of 48 after; a unit test red before.

## 2026-12-19 · R428: the sweep eight at a time (ADR-1355)

The AI runs take 330 s alone and 834 to 982 s beside 22 other files at 16 workers (limit 900). At 8 workers 479 to
656 s, all green, the step two minutes longer. `maxWorkers: 8` in the sweep's config.

## 2026-12-19 · After R428: what was run, and two sightings on the found list

The overlay's other specs and those of a strike's or a sea battle's stop (14 files, chromium and swiftshader): 29
passed. The clock's project two at a time: 70 of 72, `directorFights1938`'s replay from 1941 short of its hours
twice, green alone straight after: on the found list with `nationEnded1938`'s reds in a crowd of 8.
`morphRatio1938` 4 of 4 again beside three heavy specs: not reproduced.

## 2026-12-19 · R429: God Mode's Halve (ADR-1356)

`godHalve` halves every cell's people, every element of every formation and every nation's pool at once; the odd one
by a bit of its place, the hour and the world's people. The Halve tool has its own button; a gloved hand comes up,
snaps, and goes to dust as the command goes. `halving1938.test.ts` 4 passed (the first run red: two acts in one hour
spared the same lone ships, the people's count added to the mix), `halvingFx.test.ts` 2, `godHalve1938.spec.ts` 1
(1,129 million civilians and 5.18 million of the forces gone on 1 January 1938; Undo restores). On the dev page, seed
99, close in at 400 px a cell: halved, 48 hours stepped, no error in the console, the forces at 0.504 of before.
Not done: dust off each unit; a sound of its own; the hand in a replay.

## 2026-12-19 · R430: the sea of a battle is a toon sea (ADR-1357)

The water's shader is new: flat blues in tones, drifting lines of foam from a moving cell pattern, shown in short
strokes; a wake of two arms; foam at each hull. Seen on the dev page at `/diorama.html?sea=1`, far and near; four
passes (a reserved word in the shader; the lines not shown at the camera's distance, some hundreds of units; a net of
straight edges, then bent and broken into strokes). `dioramaSeaWater.spec.ts` and `dioramaSeaTouch.spec.ts` 3 passed.
The frame 34.7 ms with the old water and the new on the dev page. `tools/diorama/shots.ts --frames` does not time a
sea battle (it waits for the land's hook).
Not done: the sea by night looked at; SwiftShader's frame time; waves that lift the ships.

## 2026-12-19 · R431: God Mode in the game's diorama battles (ADR-1358)

The game's "Fight this battle" says in the address whether the map's God Mode is on; the diorama then offers its own:
troops on land (as it had on its own page), ships at sea (new: `addShip`, a fleet of God's by side, left out of the
result). `resultOf`'s side-wide loss no longer counts what was set down. Unit: `dioramaSea.test.ts` and
`dioramaHandover.test.ts`, the two new tests green. Browser: `dioramaGod1938.spec.ts` 3 of 3 (the land test first red
on a unit the panel does not offer, the test's own).
Not done: a browser test of a handed-over sea battle with God Mode; carriers and transports set down; a kill or a
heal in the battle; undo.

## 2026-12-19 · R432: the pancake's reach is a ring on the ground (ADR-1359)

`drawPancakeReach` draws the flop's 60 km as an ellipse under the figure, from two numbers the worker adds to the
pancake's message (the render layer may not read the sim's row scales: the lint said so of the first draft).
`pancakeFx.test.ts` and `pancake1938.test.ts` 10 passed; `godPancake1938.spec.ts` 1 passed (first red on the test's own
bound: a cell at Berlin's row is 14.5 km down, the reach 4.1 cells, not "a little over 3").
Not done: the stomp's 20 km drawn; the ring following the figure's row between two hours of its walk (it has the row
the sim last told).

## 2026-12-19 · R433: the pancake is as large as its reach, 44 px at the least (ADR-1360)

`pancakeRadii` gives the figure's radii from the reach and the zoom; `drawPancake` takes the reach and, lying,
stretches the disc across to the reach's oval. `pancakeFx.test.ts` 4 passed; `godPancake1938.spec.ts` 1 passed.
Not done: a size that follows the figure's row between two hours of its walk (as the ring); a limit to its size very
close in, where it is larger than the window.

## 2026-12-19 · R434: the Halve's snap reads as a snap, and the hand is a knight's gauntlet (ADR-1361)

`src/render/fx/halving.ts` redrawn: `digit` (a finger of lames), the gauntlet's cuff and plates, the pinch held high
over the hand, the whip to the heel of the hand, `burst` and the bows of sound, a hold before the dust. Looked at as
a strip of frames on the dev page (the first pinch sat on the palm and hid the thumb's tip: raised).
`halvingFx.test.ts` 2 passed; `godHalve1938.spec.ts` 1 passed.
Not done: a sound for it; the word of the sound written out.

## 2026-12-19 · R435: the Halve's hand is a fist seen from its palm, its thumb short and at its side (ADR-1362)

`hand` redrawn after the user could not tell the thumb: the thumb behind the hand's edge, three fingers folded on
the palm, the middle finger to the thumb's tip and then down the palm. Looked at as frames on the dev page, three
drafts. `halvingFx.test.ts` 2 passed; `godHalve1938.spec.ts` 1 passed.
Not done: a test that measures the thumb against the finger (the picture says only what it counted).

## 2026-12-19 · R436: the snap and the pancake have sounds of their own (ADR-1363)

`ACT_NOTES` (snap, flop, leap, step), `Sound.act`, and `MapView` asking for each at the frame that draws it
(`drawHalvingFx`, `pancakeSounds`). `sound.test.ts` 36 passed; `godHalve1938.spec.ts` and `godPancake1938.spec.ts`
2 passed.
Not done: listened to (no run here plays sound to an ear: the notes are written to what a snap, a footfall and a
slap are made of, and their levels are not measured against the cues'); a stomp's own sound where the walk crushes;
a sound of the pancake sinking other than its row's knock.

## 2026-12-20 · R437: the pancake's stomps and its sinking are heard (ADR-1364)

`ACT_NOTES.stomp` and `.sink`; the worker's pancake message has an eighth number, whether the hour crushed;
`pancakeSounds` asks for the stomp and the sink. `sound.test.ts` and `pancake1938.test.ts` 42 passed;
`godPancake1938.spec.ts` 1 passed (first red: sixty-two hours stepped at once drew no frame of the sinking's
beginning; the test now steps two at a time).
Not done: listened to, as R436's.

## 2026-12-20 · The look of the game: a survey, eleven items; R438: the coast a curve (ADR-1365)

The survey's views and what it found are in ROADMAP's "The look of the game". R438: the coast's field in the map's
shader is the cubic B-spline of sixteen mask pixels held to the old blend's sure land and sure water. Two drafts
before it: the quadratic spline (the steps stayed), the cubic with the quadratic for small things (set aside for
the hold, which keeps `SURE_LAND`'s rule outright). `coast1938`, `coastElements1938`, `coastPicture1938`, `lakeT1`,
`cityLand1938`, `groundThings1938` on chromium and swiftshader: 14 passed.
Not done: a measure of the smoothness; the map's frame time with sixteen reads at a coast (the bench).

## 2026-12-20 · R439: the map's shore has a wash and a line of foam (ADR-1366)

Ten lines of the map's shader in the ground's pass. Seen on the dev page (the Dutch coast at 60 px a cell). The
coast's, lake's and city's specs 9 passed on chromium; `npm run bench -- G`: T0 144.4 fps (budget 60), T2 67.8
(budget 30), both PASS.
Not done: the wide shallows and the drift (ROADMAP R439 says why).

## 2026-12-20 · R438, R439: a spec of the coast's curve and the shore's foam; four reads where the four agree

Neither item had a test that went red without it. `tests/e2e/shore1938.spec.ts`: without the ground at 700 m/px the
picture's water is the spline's field under a half at every pixel judged (70,362; 337 where the four pixels' blend
says otherwise); at 150 m/px 7,331 pixels of foam, all within a mask pixel of land, none in the Terrain mode.
Pictures: `docs/evidence/R438/a-shore-150m.png`, `b-shore-400m.png`. `maskSpline` reads the four pixels round a
place first and is done where they agree.
A correction of the entry above: "both PASS" was the bench's frame rates. Its SPEC lines were over before and are
after (the GPU's frame at T2 2.597 ms on 17 December, 2.602 now, the budget 2; the draw's CPU 11.1 and 11.2 ms, the
budget 6), and the bench's T2 view is inland China: it does not measure a coast. Forty draws of the Aegean at 45 px
a cell on the dev page took the same time with sixteen reads and with four (20.1 ms a draw, the overlay's included).
`seaDepth1938` and the coast's specs 10 passed; `provinces.perf` passed (it does not judge the shader).
Not done: a GPU time of a view full of coast.

## 2026-12-20 · R440a, R440b: the relief was there; the plains close in are fields (ADR-1367)

R440a: the hillshade of PLAN 2.8a is in the picture (the Alps at 160 px a cell); nothing built. R440b: `fieldAt`,
`farmOf` and the fields' cast in the map's shader, `MapRenderer.fields` / `view.fields`. A first draft of blocks an
eighth of a cell with two to four strips was a basket weave at 125 m/px and 7 % darker; blocks of a third, one to
three strips, a fainter hedge. `fields1938`: the Hungarian plain at 125 and 30 m/px 99.6 % changed, by 28 of 765 on
the mean, its light 0.97 and 0.98 of what it was; the Alps 0.0 %. `ground1938`, `groundColour1938`, `hillshade1938`,
`occupiedGround1938`, `groundThings1938`, `coastPicture1938`, `legendOccupied1938`: 17 passed.
Not done: a town's footprint; finer fields close in; the bench (its T2 view is a Chinese plateau, not plains).

## 2026-12-20 · R440c: roads between neighbouring towns, the picture's alone (ADR-1368)

`src/render/fx/roads.ts`, wired in `MapView.placeCities` and `drawCityLayer`. Three nets looked at near Berlin: the
relative neighbourhood graph within 5 cells (2,049 roads, Berlin one), within 8 (4,080), the Gabriel graph within
12 (7,625, Berlin to Stettin, Magdeburg, Cottbus and south). `roads.test.ts` 5 passed; `roads1938.spec.ts` passed.
Not done: the bench's draw time with roads; a look at them on a phone and in the other modes.

## 2026-12-20 · R441: a nation's name is faint under counters, flags and the pancake (ADR-1369)

`coverAlpha` and the `covers` of `drawNationLabels` (both paths: text and glyph bitmaps), `MapView.nationCovers`.
`nameCovers.test.ts` 2 and `nationLabelLayout.test.ts` 29 passed; `nameCovers1938.spec.ts` passed; `labels1938`,
`fades1938`, `cityNames1938`, `flags1938` passed; `labelFades1938` red once (a letter went faint in one frame under
a flag fading in), green with the cover's opacity counted.
Not done: the Halve's hand and the T2 tags as covers; a frame's time with some hundred counters in view.

## 2026-12-20 · R442: the counters at mid zoom, measured: no two overlap, no city name under one

No code of the game changed. `tests/e2e/crowd1938.spec.ts` (chromium and swiftshader passed): western Europe at
5 px a cell, at the start and after 504 hours. A first run read three pairs over one another by up to 72 %: each
had one counter at 0.96 of its own opacity, a frame into its fold; the spec waits until no counter is on its way.
Not done: a judgement of whether 76 counters are too many.

## 2026-12-20 · R443: God Mode's tools have a mark each and stand in groups (ADR-1370)

`GodToolbar.tsx`, `style.css`, two strings in `en.json`. `godMarks1938.spec.ts` (desk, phone) passed; `godTools1938`,
`godUndo1938`, `phoneTaps1938` passed. Looked at on both: `docs/evidence/R443/god-tools-desk.png`, `-phone.png`.
Not done: the bar on a phone is a row taller for the groups (R447 is the bar's item).

## 2026-12-20 · R444: the Terrain mode is the spline of sixteen cells, no squares (ADR-1371)

One block of the map's shader. `terrainSmooth1938.spec.ts` passed; `terrain.spec`, `mapModes1938`, `coast1938`,
`fields1938` passed on chromium and swiftshader. Seen: `docs/evidence/R444/terrain-5px.png` against `before-`.
Not done: a measure that tells the creases from the borders' lines (the spec's bound is between the two counts).

## 2026-12-20 · R445: whose land it is close in, looked at: told on both sides; nothing built

A picture of the German-Polish-Lithuanian corner at 500 m/px (`docs/evidence/R445/`). A draft of a deeper band for
fills near the ground's colour and a spec of the band's strength either side of a border were written and removed:
the spec read Germany's band at 8 and Poland's at 54 of RGB from their land inside, which was the drawn border
lying off the cells' edge, not the bands; in the picture both are there.
Not done: a measure of the band along the drawn border itself.

## 2026-12-20 · R446: a town's dot without its name is smaller and fainter (ADR-1372)

`dotLook` in `cityLabels.ts`, used where the dot is drawn; `drawnR` and `drawnAlpha` on what the layer placed.
`dotLook.test.ts` and `cities.test.ts` 27 passed; `townDots1938`, `mapTooltip1938`, `cityNames1938`,
`labelFades1938` 7 passed. The other specs that read the names' canvas (closeZoom, flags, flash, taking, nukeRuins,
godUndoPicture, canvasOpaque, labels, fades, t0map, political, cityLand, crowd, orderLines, seamNames) 24 passed on
chromium and swiftshader. Far out, where few towns are named, the unnamed dots are faint and the capitals whole.
Not done: nothing for touch.

## 2026-12-20 · R447: a phone upright has a bar of one row and a More drawer (ADR-1373)

`BottomBar.tsx` (`MoreDrawer`), `usePhone.ts` (`useUpright`), `.bar-drawer` in `style.css`, five strings.
`phoneBarRow1938.spec.ts` passed (the bar 38 px; the map 74.0 % and 75.0 % of the height; it was 125 px and 63 %).
The 37 specs that use the bar at a phone's size were run on chromium: 21 tests of 14 files failed for a button now
in the drawer; each opens More first (`tests/e2e/more.ts`) and passes, no assertion dropped. `touchMenu1938` reads
More's light for "the toggle is off" where opening More would shut the nation's menu, and takes the map's button
for "the page's chrome"; `chromeCover1938`'s phone test looks for the date and five tabs in the drawer upright.
The gate's whole browser suite then found three more: `phoneControls1938` and `directorFights1938` (phone) open More
first; `armourT21938`, red since R440b and not run by its gate, counted the fields as unlike the ground (infantry
23.6 px² an element, 11.1 without them): it measures with the fields off.
Not done: God Mode's tools on a phone; a before picture (the old bar is in `docs/evidence/R443/god-tools-phone.png`).

## 2026-12-20 · R448: the dioramas' controls in one order, the hint on a plate (ADR-1374)

`seaMain.ts` (the controls' order, a Main menu link), `seaStrings.ts`, `diorama.html` (the hint's plate).
`dioramaBars.spec.ts` 3 passed; `dioramaHint`, `dioramaQuick`, `dioramaTouch`, `dioramaGod1938`,
`dioramaSeaLink1938` 76 passed. The sea's opening and its haze were the survey's mistake: a frame of the sweep
held in a pane that did not draw (`docs/evidence/R448/before-sea-1s.png` against `-6s.png`).
Not done: the diorama on a phone was not looked at again for the plate beyond what `dioramaHint` holds.

## 2026-12-20 · R445 to R448, looked at again: the replay's bar, the armour spec, the Czech border, the phones' hint

- R447: on the replay upright the date is in More and the track's next event is a line under the bar's row
  (`BottomBar.tsx`, `style.css`): the bar 52 px, was 78; a test of it in `phoneBarRow1938`. The map 69 % there
  with a ticker of two wrapped rows.
- `armourT21938` (R440b's): it no longer turns the fields off. What an element covers is what differs from the
  same frame drawn with nothing standing on the ground: 25.7 px² an element against 11.8, the fields on.
- R445: the German-Czech border at 500 and 150 m/px, pictures added: Germany's band is not seen; ROADMAP says so.
- R448: an empty hint has no plate on a phone either (`!important` over `.hint.open`); pictures of both pages on a
  phone upright and on its side. Every spec that opens the diorama, `trackView1938h`, and the phone bar's: 160
  passed on chromium and swiftshader.
Not done: R445 is ticked with its complaint standing for a grey nation; it is in the list for the user.

## 2026-12-20 · R449: a sea battle from the main menu (ADR-1375)

`SETUP_GROUNDS` and the sea's address (`battleSetup.ts`), the form (`BattleCard.tsx`), two strings.
`dioramaSetup.test.ts` 4 passed; `titleSeaBattle.spec.ts` passed (Japan against the United States picked, and
sailing). The form's picture looked at.
Not done: the fleets cannot be chosen; "New battle" in the battle draws others.

## 2026-12-20 · R450: the sea battles have waves (ADR-1376)

`seaWaves.ts` (new), `seaView.ts` (the net, the tones and crests, the ships' lie, the materials on the water),
`seaMain.ts` (the marks, a ship's lie in the page's state). `seaWaves.test.ts` 4 and `dioramaSea.test.ts` passed;
`dioramaSeaWater`, `dioramaSeaTouch`, `dioramaHeroSea`, `dioramaSeaLink1938`, `dioramaBars`, `dioramaGod1938` 19
passed. 61 frames a second at 1280 × 800 and 390 × 844 (the screen's rate). Pictures looked at from the opening's
height, close in, and on a phone.
Not done: from the opening's height the waves are dark strokes more than rows.

## 2026-12-20 · R451: God Mode by a finger in the dioramas (ADR-1377)

The user asked whether God Mode was in the diorama, "especially on mobile": it was (R431), in the ☰ drawer. A test
of it by a finger at 390 × 844 found a tap on the field landing on the drawer, which covered all but 29 % of the
land's height. Now: `hud.ts`, `main.ts`, `seaMain.ts`, `strings.ts`, `seaStrings.ts`, `diorama.html`.
`dioramaGodPhone.spec.ts` (new, land and sea, upright and on its side) passed; `dioramaHint`, `dioramaQuick`,
`dioramaTouch`, `dioramaBars`, `dioramaGod1938`, `dioramaSeaTouch`, `dioramaEarlyKeys` 82 passed. Pictures looked at.
Not done: the land's panel is two rows upright; the Select button stays over the field beside it.

## 2026-12-20 · R452: the waves read from the opening's height (ADR-1378)

`seaWaves.ts` (`RIPPLES`, `waveLight` for the shader), `seaView.ts` (the water's light: the rows' slope to the
horizon, the sky by Schlick, the sun's glitter, the foam net close in only, narrower whitecaps). `seaWaves.test.ts`
5 and `dioramaSea.test.ts` passed; `dioramaSeaWater`, `dioramaSeaTouch`, `dioramaHeroSea`, `dioramaGodPhone` 16
passed. 61 frames a second at 1280 × 800 and 390 × 844. Pictures from the opening and close in, desk and phone,
looked at.
Not done: on a phone the camera stands farther off and the scene's haze pales the rows.

## 2026-12-20 · R453: the haze on a phone's sea (ADR-1379)

`seaMain.ts`: the haze thins as the camera stands farther than a desk's opening; its density in the page's state.
`dioramaSeaWater.spec.ts` gains a test (it failed with the haze as it was: the phone's blue 0.39 to the desk's
0.51); `dioramaSeaWater`, `dioramaSeaTouch`, `dioramaGodPhone`, `dioramaSeaLink1938` 10 passed. The phone's
picture looked at.
Not done: nothing known.

## 2026-12-21 · R454: the table's surfaces (ADR-1381)

`style.css`: ADR-762's plate block replaced by the war-room table's (ADR-1380): cream cards with a 2 px ink edge drawn
inside the old 5 px frame, cream tabs, gold for what is chosen, the clock and the toolbar a dark rail, khaki felt on the
title, the title's nation picks as tabs. `--ui-accent` split: gold a fill, `--ui-accent-ink` for text. The plates left
over on their own dark ground (first cue, a nation's end, the battle's summary, landings, the player's alert, the news's
toggle, the world being built) are cards; the relations graph a paper sheet (`RelationsPanel.tsx`: its leader lines and
truces darker); the ranking's names ink on a paper halo; a battle's banner on red-washed paper, a quiet war's on grey.
`warRoomContrast1938.spec.ts` (new): every visible text on the title, the map and each panel at 1280 × 800 and 390 ×
844, 4.5:1 (3:1 large); on the old theme it found the title's and the bars' text at 1.1 to 3.3:1. The whole browser
suite on chromium and swiftshader: 787 passed, 8 failed; of those `corridorTooltip1938` (a swatch's corner, put back),
`starts` (the first cue a pixel taller, its border width put back) and `toBattle1938` (a battle's banner red, kept by
tinting the paper) were the reskin's and are fixed; `toBattle1938`'s lit swords and `warBannerRows1938`'s opaque
ranking re-pinned to the new colours (ADR-1381); `dioramaHint`, `landingWait1938` and `morphRatio1938` passed run again
alone. The 8 and the contrast spec then 80 passed. Pictures of the title and every panel, desk and phone, looked at.
Not done: the map's own counters and labels (R456, R457), the type (R455).

## 2026-12-21 · R455: the table's type (ADR-1382)

`@fontsource/barlow` and `@fontsource/barlow-condensed` in (the user's leave), `@fontsource/lato` out. `fonts.ts`:
Barlow for the cities and the numbers, Barlow Condensed's ExtraBold for the nations' names (`NAME_FONT`, `MapView.ts`);
`main.tsx` imports the faces; `style.css`: the body Barlow at 500, the headings, dates and the title in the condensed
face, the small headings in spaced capitals; the dioramas Barlow (`diorama/fonts.css`, linked from `diorama.html`; the
floating numbers of `fx.ts` condensed). `RelationsPanel.tsx` measures its labels at the body's weight (at the canvas's
400 two labels of seed 39939 overlapped). `warRoomType1938.spec.ts` (new): fonts from the page's own host alone, the
faces loaded, no label cut on the title, the map, any tab or panel, desk and phone; a copy that squeezed the title's
subtitle found 4 cut. The whole browser suite on chromium and swiftshader: 786 passed, 11 failed, all load timeouts and
one frame-timed fade but `relationsNamed1938` (the measure above, fixed); run again at 3 workers, 47 passed. Pictures of
the title, the map, a nation and both dioramas, desk and phone, looked at.
Not done: the printed map (R456), the counters as tokens (R457).

## 2026-12-21 · R456: the printed map (ADR-1383)

`printedSea.ts` (new): the printed sea `#b2c7c5`, the open sea's shade, the ink. `mapShader.ts`: the sea's relief set
about the light colour (`ground.ts`), the coasts an ink line a pixel deep at the least (at the far zooms read from the
four pixels about each one: the screen's derivative missed one coast in three), the borders a finer ink line, the
shore's wash and foam for a light sea, the modes' faded land the paper (`FADED_LAND`). `tint.ts`: a ship of the sea's
hue darker, not lighter. `MapView`/`style.css`: the sheet's felt and paper margin over the map's edges; the page, the
previews' ground and the benches the new colours. The dioramas: the water the map's open sea by the camera's
`mapShare` while it is the map's and the clouds part, the sea's haze with it (`nature.ts`, `seaView.ts`,
`cameraRig.ts`). `preview.ts` and the three previews made again. `printedSea1938.spec.ts` (new): coasts at the world's
zoom inked, 4,405 of 4,512 at 1 device px to a CSS px and 18,049 of 18,091 at 3 (3,227 and 14,880 before the four
pixels were read); the open Pacific 174, 194, 192; the hand-over's map sea 171, 191, 189 and the diorama's 174, 194,
192, printed by 1.00 as it opens. Re-pinned with the ADR: `coast1938`, `coastPicture1938`, `seaControl1938`,
`fallout1938`, `airControl1938`, `shore1938`, `title`, `seaDepth1938` (the bank's step in L*, measured 10 and 13
against bars of 4.7 and 6.8), `seaShade`, `tint`, `scenarioPreview`. `npm run bench -- G`: T0 155.0 fps (budget 60), T2
66.7 (30). The whole browser suite on chromium and swiftshader: 790 passed, 10 failed: the 7 pins above and the
hand-over held too short under load (fixed: the printed sea while the clouds part), `battleOpening1938`, `godUi1938`
and `music1938` load timeouts; the 10 run again, 47 passed. Pictures of the world, Europe, a coast at 150 m/px and
the sea-control, terrain and air modes, desk and phone, looked at.
Not done: the land diorama's haze is its own (its water is printed by the same share); the counters as tokens (R457).

## 2026-12-21 · R457: counters as tokens (ADR-1384)

`counters.ts`: a counter is a card (`TOKEN`), an army's cream, a navy's pale sea-blue, with an ink edge, ink figures
and a hard shadow; its nation's colour a band under the flag, in the ball look a strip along the foot; turned about
its middle by `counterTilt(key)`, −3° to 3°. Its place, its click box and its fold are as they were; a hero's card is
not turned. `tokens1938.spec.ts` (new): 57 tokens in each look, each a light card with ink figures, the same pixels a
frame later; `counters.test.ts`: the turn's range and spread. The whole browser suite: 797 passed, 5 failed.
`navalCounter1938` was this item's (a navy's card 21 more blue than red, the bar 25): the card made bluer
(`#cfe2ee`), the bar as it was. `enemyClickPanel1938`, `followPicked1938` and `godUi1938` green when run again.
`dioramaTouch` red again: its camera was measured from before its lean to the fight had run out (0.70 on land upright);
it waits for that now, its bar as it was. Pictures of Europe and East Asia, both looks, desk and phone, looked at.
Not done: the markers of T1 keep their dark plates (a found item).

## 2026-12-21 · R458: things on the table tilt (ADR-1385)

`shared/tilt.ts` (new): a thing's tilt from its key, the counters' too. The nation panel is a folder with a tab
("Dossier · Italy") and its traits stamps; the news's rows are pinned notes, each at a tilt of its own to 1.2°; the war
cards to 0.8°, the map key 1°, the panel 0.4°. One that comes is laid down turned further and settles; under the mouse
or with the keyboard in it, it stands straight; reduced motion has none of the settling, and a phone's panel and folded
key lie straight. Also this cycle's own faults: pale text on the cream tooltip and nation menu, and the Diplomacy button
when open (R454). `tableTilt1938.spec.ts` (new), a test more in `warRoomContrast1938.spec.ts`.
The whole browser suite, first run: 789 passed, 18 failed. Real, and fixed: the war row dropped a war, a turned card
counting past its box in `scrollWidth` (the row is measured with its cards flat, `war-flat`); the panel's right side lay
2 px over the History panel (it turns the other way); a town's dot shrank in one frame when its name changed sides
(R446's fault, `cityLabels.ts`, with a unit test). `landingsBarPanel1938` pressed a panel still settling: it waits for
rest. Two specs count the war row's rows by layout, three widths are measured flat; no bar moved. Second run: 802
passed, 5 failed (`battleOpening1938`, `flagGone1938`, `morphRatio1938` twice, `music1938`), under load: their four
files run again alone, 24 passed. Pictures of the map with a nation open and with the news, desk and phone, looked at.
Not done: the diorama's page (R459).

## 2026-12-21 · R459: the diorama on the table (ADR-1386)

`board.ts` (new): the picture clipped to a board in a wooden frame between the cards and the rails, on felt, the canvas
still the window's size; no frame while the camera is the map's or the battle is left. `diorama.html`: the cards cream
with the condensed capitals, the sides' tilted 0.8°, dark rails with cream tabs, the hint a pinned yellow note; land and
sea share it. `minimap.ts`: a sketch on paper. `dioramaBoard.spec.ts` (new: both pages at 1280, 390 and 844 wide, the
bars moved, a drawer, the sketch), `dioramaBoard.test.ts` (new).
Every spec that opens a diorama, 137 tests: 133 passed, 4 failed, all `dioramaHint.spec.ts` on a phone held sideways,
where the felt and not the field lies under the hint: the spec takes the felt too, and is green. The hand-over: the
map's ball and the diorama's 6.6 and 6.6 px, 10.6 and 10.6, at sea 21.2 and 21.2; the sea's colour as it takes over 171,
191, 189 on the map and 174, 194, 192. Pictures of both pages at the three sizes and from a low camera, looked at.
Not done: a camera leant low sees sky inside the frame, as it did in the window; the end card's stamp (R460).

## 2026-12-21 · R460: a battle's end and a war's end are stamped (ADR-1387)

`diorama.html`, `diorama/stamp.ts`: the end card's word a rubber stamp brought down with a thud, land and sea.
`ui/Stamp.tsx`: the same on the played nation's alert of its war's end (VICTORY, DEFEAT, PEACE, WAR OVER) and FALLEN on
the card of its nation's end. `shared/warStamp.ts`, `World.peaces`, `alertRows`: the outcome by the peace the sim signed;
read from the page's last statistics at first, it called Germany's victory over Luxembourg a peace, and
`stamps1938.spec.ts` found it. `sound.ts`: the thud. `stamps1938.spec.ts` (new: a war won, lost, a nation fallen, reduced
motion, both dioramas), `warStamp.test.ts` (new). The specs that share these cards: 66 passed, 1 failed,
`battleAgain1938` at 852 × 393, which has under a second to see the map rise; run again alone three times over, 6 passed.
Pictures of each, desk and phone, looked at.
Not done: a war of others has no stamp (no alert tells it); the photograph in the dossier (R461).

## 2026-12-22 · R461: a photograph in the dossier (ADR-1388)

`FlagStore.photoOf`: the nation's countryball by the map's own drawing. `NationPanel`, `style.css`: a small print of it
with a white border and a paper clip, at a tilt, beside the traits and the land. `dossierPhoto1938.spec.ts` (new: four
nations at three sizes, over none of the panel's words). Pictures of four looked at.
The whole browser suite, for R460 and R461: 819 passed, 7 failed; those seven files run again at 3 workers, 28 passed. The
clock's project: 66 passed, 6 failed. Of the six, `soundRender` was green in its file's second run. `directorFights1938`
(four) and `trackView1938h` ("at Max") were red again in it: the code before R454 was run by turns with this tree. One
at a time, seed 99 on a desk and "at Max" are green here (11,494 and 11,518 hours). Two at a time, seed 99 and "at Max"
are green on both, and the replay from 1941 is short of its hours on both alike, desk and phone: not this cycle's, and
in ROADMAP's found list with its numbers. Batch R454 to R461, the war-room table, is done.
Not done: `directorFights1938`'s replay from 1941 stays red two at a time; "1 formations" (found list).

## 2026-12-22 · R462: the replay from 1941 keeps its speed beside a neighbour (ADR-1389)

The user: "Fix all three" (the found list's three after R461). `airSuperiority.ts` (`airHolders`), `deriveLabels.ts`: the
worker's air map and its nation names written without a map lookup or an array a cell; the same to the bit on eleven
yearly starts, a third of the time. `directorFights1938`'s replay from 1941 two at a time: green (11,471 and 11,521
hours); the old code run after it, red (10,321 and 10,362).
Not done: snapshots are now the largest cost beside the sim (1.0 to 1.3 ms an hour), not looked into.

## 2026-12-22 · R463 and R464: "1 formation", and the markers' cards (ADR-1390)

R463: `panel.armyOf.one` in `en.json`, chosen in `NationPanel.tsx`. R464: `tokenColours.ts` (new, `TOKEN` moved from
`counters.ts`), `markers.ts`: the plate, the stack's tag and the retreat's badge as cards, a fleet's sea-blue. The two go
in one commit, on one gate. `markerCards1938.spec.ts` (new: desk and phone, both looks, and a front with a retreat; every
card no other marker touches is read from the canvas), `tokenColours.test.ts` (new). The first run of it found the
retreat's « too thin on cream: drawn as strokes. Pictures looked at. The seventeen specs that read the markers: 56 passed.
Not done: no formation under half strength was in view, so the bar's amber and red are judged by their contrast alone;
the tags at T2 and T3 stay dark (found list).

## 2026-12-22 · R465: Norway's name on Norway (ADR-1391)

The user sent a picture of "NORWAY" across Sweden. Since R92b (ADR-1082), not R462: that one's names are the same to the
bit. `deriveLabels.ts`: a line that strays is cut to its own land (`kept`), and the name given the room there is
(`roomed`). Measured on six yearly starts against the code before: only the names that strayed move. The first try had
the right line and letters so tall that two stood on Sweden on a phone; hence the room. `nameOnLand1938.spec.ts` (new),
three tests in `nationLabels.test.ts`. The seven specs that read the names: green. Pictures looked at.
Not done: Iran after its partition and the names of 1991 are judged by the measure, not by pictures.

## 2026-12-22 · R466: the tags over formations are cards (ADR-1392)

`tags.ts` (`drawTags`), `MapView.ts` (a tag knows a fleet's). `tagCards1938.spec.ts` (new: a harbour and a front at 220
and 60 m/px, desk and phone, both looks). The eighteen specs that read the tags: 53 passed. Pictures looked at.
Not done: none.

## 2026-12-22 · R467 and R468: what was left of the dark plates (ADR-1393)

The user: "Let's do a visual polish pass keeping the idea of the new design style (i.e., cream-colored war plans)". Batch 82
from a survey of every surface at three sizes, looked at and measured. `style.css`: the charts, the time-lapse, the
director's caption, a nation's menu, the Build tab's kinds, the gold words on cream, a file's button, "Fight this battle",
some rules and edges, each at its own rule. `StatsRanking.tsx`: a bar's empty part is the card. The two go in one commit, on
one gate: the time-lapse's covered × was found by the spec's own click. `tableLook1938.spec.ts` (new, red in all fifteen
of its states' tests on the code before).
Specs by hand, those that open what the change touches. 24 at 8 workers, 115 passed: tableLook, warRoomContrast,
warRoomType, charts, nukeStats, timeLapse, newsForPlayer, bondsMenu, forceWar, frontMenu, ghostTap, nationPanel, touchMenu,
playerActions, buildTab, buildArmour, buildFleet, airOrders, reviewBatch, landingsBar, landingsBarPanel, replayYear1938h,
chromeCover, godPanelMore. 36 more, 190 passed and 2 timed out: tableLook again, toBattle, warBannerRows, ranking,
rankingFlags, rankingNames, rankingRows, tableTilt, stamps, nukeAlert, phoneTaps, phoneLayout, phoneBarRow, peaceLine, tags,
soundUi, historyPlace, heroes, godUi, godMarks, editorForces, title, starts, scenarioUpgrade, scenario1938h, relationsTap,
randomWorld, battleAsked, battleHandover, battleKeys, battleOpening, battleOpeningCards, dioramaGod, dioramaLink,
dioramaSeaLink, diveTo. The two, `godUi1938`'s "Revive after a Kill" (two years of ticks in 300 s) and `tableTilt1938`'s first
(the news's "more" gone between its two clicks: R478), are green by themselves. The clock's: battleClouds, director,
nationEnded and settings, 16 passed.
Not done: the title's navy picture of 1940 is this checkout's stale file (`npm run saves` makes it anew); the
deployed one is right.

## 2026-12-22 · R469, R470, R478, R479, R480: room between what is pressed, one face of type (ADR-1394)

`style.css`: the rows of History and the editor laid as God Mode's, the alerts' buttons in one column, the map key at the top
left while the editor is open, Barlow for what had the browser's Arial, the folded ranking as wide as its name.
`tableLook1938.spec.ts` asks two things more of every state: `near` (two controls of a card under 3 px apart; 12 of its 16
tests red before) and `face` (a word in another face; 15 red before), and has the column, the folded ranking and the key.
`tableTilt1938` steps the world by hand to its news (R478); `starts` reads the replay's cue before it goes (R480).
By hand, in four runs. The first, 60 files at 8 workers, 279 passed and 5 failed: the rule was too wide. It took 8 px from
Relations' graph on a phone on its side (three tests of `relationsTap1938`) and left History there no event to press
(`historyPlace1938`); a panel's own rule for a row is over it now, and History's two lists share a row. The fifth is R480.
The second, 14 files on that build: 70 passed. The third, 27 files with the key beside the editor: 137 passed, 1 failed
(`editor1938`: it stood where the test paints); hence the top left. The last, on the code committed, the 11 files that open
the editor: 47 passed. The tilt's six times over: 24 passed. The clock's settings, nukeAlertTwo and nationEnded: 13 passed.
Pictures looked at.
Not done: none.

## 2026-12-22 · R471, R481: the war cards in ink (ADR-1395)

`style.css`, `WarBanners.tsx`: Barlow for the cards' Arial, the names in Bold and in ink on a quiet war's card too, lighter
grounds, the score in the attackers' red or the defenders' blue. A line of 16 px keeps the cards' heights: 31 px on a desk and
36 on a phone, closed, before and after; a card is 3 to 7 px narrower, and in one of the two worlds looked at a row of 390 px
keeps a "& 2" it had dropped. The row is laid again when a face comes in after it. A phone's swatches have their left edge (R481).
`warBannerRows1938` has three checks more (scores by sign with a war won, lost and even; a spoiled width laid again; the
swatches' edges), `toBattle1938` the ink on both cards, `tableLook1938` no longer leaves the cards out of its face check.
By hand: the 21 files that touch the row, 135 passed (a line of 15 px then); with the line of 16 px and the new checks the
10 that measure it, 74 passed. The gate then found one more: a name's height was read off its turned card (ADR-1385), mostly while
the card was being laid down, a px under the bar before and a px over it with this line; it is read as laid out now, the bar
as it was, and with the two new checks beside it green six times over at 8 workers. The clock's director and settings, 5 passed. Pictures of won, lost, even and quiet wars looked
at, desk and both phone sizes.
Not done: none.

## 2026-12-22 · R472, R473, R482: the map's lettering, names in the ink of their land, neutral land unprinted (ADR-1396)

`mapModes.ts`: land of no side is the map's paper; `ownColours` and `landColor` say what a mode prints a nation's land in.
`nationLabels.ts`, `MapView.ts`: where that is not the nation's own colour its name is lettered for the land (`landInk`), in one of
two inks. `tags.ts`, `enemyPointers.ts`, `fonts.ts`: Barlow. `counters.ts`: the number 3 px clear of the ball.
`counterBall.test.ts` and `nameInkModes.test.ts` are new. `nameInk1938.spec.ts` reads every mode's names off the page at 1280 and 390:
three times over, each figure the same; with the ink's line taken out it is red (Syria's name 1.01 against its land in Alliances,
two inks on one colour). `tokens1938` measures a token right of its ball and over the strip at its foot, not its right half,
which a number moved 3 px fills more.
By hand: 40 files on names, tags, counters and map modes, 74 tests: 70 passed and 4 failed. Two were the new spec reading the wrong
canvas, one is `tokens1938` above, one `coast1938`'s atolls, red on the commit before as well (R482): it asks for the ink of a
coast now, none on open sea and 135 px or more about each atoll. The 40 again on the final code: 74 passed.
Frame times: as they were. The two builds alternated on the fast cores, before and after: the Income map far out with the game
running, 111 and 114 fps, 112 and 117; bench G (the political map) far out 102 to 120, 105 to 107, close in 51 to 64, 55 to 59.
No letter is drawn anew in a minute of the Income map on a phone's size.
Pictures of all eleven modes, tags, counters and pointers looked at, on a desk, a phone and a phone on its side.
The gate took 87 minutes: 14 unit files, 39 tests, were red beside the others, each by its time limit or a time it measures
(a dev server, a browser and two servers of mine left open had the memory down to 0.3 GB), and green run alone.
Not done: none.

## 2026-12-22 · R486: a nation just taken stays taken (ADR-1397)

The whole browser suite, run for the polish pass's last batch, had `contextLost1938`'s first red: "Playing Germany · 0 selected". Alone
it is green. It is not the lost picture's doing: the page let a nation just taken go when statistics from before the taking came
late. `nationStats.heard` (`server.ts`), `SimClient.sent` and `player.ts` mend it; ADR-1397 has the runs by commit and why a count.
`playerTaken1938.test.ts` is new: the page's client and the worker's server with the post between them held back.
A scratch spec that waits for such a message: green 18 of 18, 13 of them with one. `contextLost1938`'s first: 24 of 24 at
six browsers, on the code as committed.
By hand, on the tree with the next entry's batch in it: the 46 specs that take or release a nation, all green, 188 tests at seven
browsers in 11.8 minutes (four of them `dossierHead1938`'s, which comes with that batch), and `invasion1938` and `trackView1938h`,
6 tests, with the clock's project.
The gate took 53 minutes: 10 unit files, 15 of 2,438 tests, were red beside the others, each by its time limit or a time it
measures, and green run alone.
No tick or frame time changes: one number more in a message sent once a second. Not done: none.

## 2026-12-22 · R474 to R477, R483 to R485, R487 to R492: the title's cards, the dossier's head, the forms' own parts, the chart at its size, the last look's six (ADR-1398)

`style.css`, `NationPanel.tsx`: the name heads its dossier in four sizes by its length (`data-long`); the × and each tab are tabs
of paper; "Take control" and the speed are gold; a group's name inside a block stands off the rows before it (R485).
`MapLegend.tsx`: "Map key · Political" on a desk. `BottomBar.tsx`: the date and Settings in one part of the bar on a phone on its side.
`StatsChart.tsx`: drawn at the width it is shown and laid out by its words, which grow with the interface's size; the day in its dates
where they are under a month apart. Lists, boxes, sliders and swatches are drawn by the sheet. The keyboard's line was ink on
the rails too, 1.10 against the wood: it is paper there now. The title: the side starts' maps whole, a phone's low ones cut about
Berlin and Tokyo (72 px high, they showed 31° north to 2° south on its side), the battle's forces in two columns.
`titleCards.spec.ts` and `dossierHead1938.spec.ts` are new (every living nation's name and the five longest that come later, on one
line and clear of the ×; the date and Settings on one row in eleven map modes at three sizes). `charts1938` measures the chart's words
on three screens and at 130 % on two. `tableLook1938` asks `form` of every state, has the tabs and the groups' names in `near`,
and walks the keyboard over 100 controls and more: red with 1.10 with the old rule put back.
By hand. The whole browser suite, 881 tests at 8 workers in 65 minutes, on the build before the last four changes to `src/`: 870
passed, 11 red. Seven were the new tests' own (a year of ticks in 120 s, now five months; no time limit of their own). One was
this batch's: a phone's × stood a px under the other buttons of a news card (`stamps1938`); it is lower on the dossier alone now.
Two ran out of time while the memory was down to 0.8 GB, `countryballs1938`'s march and `music1938`'s settings from before R307:
both green again beside others. `contextLost1938`'s first was a race of the game's own, mended before this (R486).
The four changes after it: that ×, the title's low pictures, the Economy tab's group, the chart laid out by its words. On
them the new and changed specs, those of the eleven, and nationPanel, research, title and starts: 92 tests, 90 passed. The two
were `contextLost1938` again and the chart at 130 %, whose dates would have met: three of them now, and `charts1938` 5 passed.
Then nukeAlert, nukeStats, phoneTaps, phoneLayout, playerAlert, seaMeet, tableTilt and tableLook1938, 52 passed.
The clock's 72 in 34 minutes, 71 passed: `directorFights1938`'s replay from 1941 stepped 10,895 hours of the 11,000 asked; by itself
both of 1941 passed, 11,469 and 11,476 (seen on 19 December too, ROADMAP, "Found"). The groups' check is red with R485 taken out.
Each control's box on nine surfaces and three screens, this build beside the one before: ADR-1398 says what moved. Pictures looked at.

The last look, 165 pictures of every surface, map mode and zoom at the three sizes, found six more (R487 to R492). `style.css`:
Settings' own gold scroll bar and the room it kept are gone; the words of lists, fields and file buttons are their row's size, every
list in Settings' box, the bomb's on God Mode's bar a finger's 28 px on a phone (20 till now: R273's rule named it wrongly); the
fleet's notice has its buttons under its words on an upright phone, and on one on its side the alerts have what the folded map key
leaves them. `strings.ts` (`dayOf`), `seaStrings.ts`: the sea battle's date as the land's; `seaMain.ts`: its "?" lit while the
hint stands.
`tableLook1938` asks each list, field and file's button for its row's size (it found the charts' list, which nobody had seen), the
scroll bars for the plates' gold, four panels' × for one distance from the corner, the bomb's list for its tools' height and the
fleet's notice for two lines, clear of the key on three phones on their sides; `dioramaHint` asks for the "?" on both battle
pages: each red with its mend taken out. `dioramaSea.test.ts` asks for the two dates.
By hand. `tableLook1938`, `dioramaHint`, `dioramaSeaLink1938` and the editor's and the maps' seven: 76 passed. 43 specs of the
panels, the phone, the title and the battle pages: 234 tests, 231 passed. The three were `relationsTap1938`'s: under a list a px higher
the graph had 149 px of its 150 (R185) at 667 × 375. That list has less room there now. Then the 21 specs with a list, an alert or
a phone's bar in them, 91 tests, 90 passed, and the clock's settings, nationEnded, nukeAlertTwo and seaRow, 16 passed.
The one red was `nukeDemo1938`, and R486's doing, on `main` since f6c83418: the test kept the commands it records as the client's
`sent`, which R486 made the client's own count. The game was right. The test's list has a name of its own; no other spec writes
on the client. Last, on the code as committed, `tableLook1938` and the specs of God Mode, the alerts, the phone's bar and panels
and the table's type and contrast: 114 passed.
The gate took 8 minutes: 478 unit tests, and the 91 of the six specs changed or new, none red.
Not done: the Terrain mode's key lists no colour, and the open editor covers the clock's date in a narrow window (both older than the
pass; ROADMAP, "Found, for the user to pick").

## 2026-12-22 · R493 to R495: the Terrain key names its colours, the clock clear of what stands beside it (ADR-1399)

The user: "Fix the two older flaws", the two the polish pass left on the list. Batch 83.
R493: `groundsOf` (`src/ui/grounds.ts`), `Hud.grounds`, `MapLegend.tsx`, two columns in `style.css`: nine grounds of the ten on
1938's map, Urban as soon as one is painted. R494: `--clock-w` (`BottomBar.tsx`) and `--room` (`style.css`): the editor and the
ranking under the clock's line where the room beside it does not hold them, the name plate ending before it. The ranking and the
plate were not in the entry: found by measuring all that stands at the top at 60 sizes in a game and on the replay, the same cause.
Lower, the ranking came down on the map key in a low window (36 px at 1366 × 768 and 130 % on the replay): the review's catch. It
ends above the key now (`--key-h`, `MapLegend.tsx`), which the seas' key had reached before (71 px at 1366 × 650).
R495: `chromeCover1938` at 1280 × 800, red in the runs below at 8.10 % of 8, met the war's cards still coming to lie; the measure
waits for them, and the build before reads the same (8.42 at its first look, 7.80 from the third).
`terrainKey1938.spec.ts` (7: the colours read off the map's own pixels, five cells a ground) and `clockRoom1938.spec.ts` (2: nine
widths by two interface sizes, and the ranking over four keys in five low windows) are new; `tableLook1938` looks at the editor beside
the Terrain key too. Eleven mends taken out one or two at a time, each red for its own reason.
By hand, every spec that opens the editor, the key, the ranking or the plate: 54 files, 272 tests, 271 passed, the one
R495's; the clock's `settings1938`, `trackView1938h` and `nationEnded1938`, 16 passed. After the ranking's foot, the 38 that
read the ranking or the key again: 200 passed, and the clock's three: 16.
Pictures looked at, before and after, at the sizes in docs/evidence/R493/ and R494/. What lies on what compared in the two builds, 429
states in each world: nothing deeper than before. No box of ten surfaces at four sizes moved but the open editor's, at 1280 × 800.
The gate twice. The first, with `groundsOf` still in `shared/terrain.ts`, which the simulation reads, ran 2,757 unit tests, 46 red:
nine of mine (the stand-ins for the sim in `hudRefusal` and `hudDeadSelection` had no `onTerrain`), the others limits of time, the
laptop at 2.5 GHz with every thread busy; stopped there. The function is the page's now, the simulation's files are as they
were, and the second was green in 5 minutes: 196 unit tests, the 35 of the four specs changed or new.
Not done: none.

## 2026-12-23 · Critic run 102 (focused, on 51bf97b4): one blocking issue, every score at its bar

`performance` 7 (from 8), `uiUxPolish` 7, every other score 8, all scored afresh. Blocking: R102-B1, a phone's More button is not lit
(R447's class with no rule; never drawn, so no regression of another item and no exit by ADR-829). Four more filed with it as R496 to
R500 (Batch 84). The 20-year hashes are run 101's; checkers on six new seeds 0; `landingFuzz` 0 of 90; 377 of the 717 bulk runs, the
rest not run for time. The critic ran as the `critic` subagent on the session's model (Opus 5.6).

## 2026-12-23 · R496 to R500: critic run 102's five, the blocking one first (ADR-1400)

More (R496) lit in gold; the roads' net (R497) kept while the towns stay; counters as pictures and a path a road (R498); the diorama's
camera after the player's last unit (R499); the end's hint by the buttons there are (R500).
R498's causes by builds of eight commits between `13ca12af` and HEAD, read at 2560 x 1305 on the RTX: 3,000 m/px 60 at 47760e1e and 43 to 47
at 08439328 (R457, the turned counters); 600 m/px 60 at 19a0e1dd and 48 to 50 at 2a9842e6 (R440c, the roads), 60 with them off.
The critic's own command now: 60.4 at 5,000, 3,000 and 600 m/px, twice. `c102_hitch` on 7019's save at Max: no frame over 70 ms, where 7 were.
Each mend taken out, its test red: `phoneBarRow1938`, `roads1938`, `counterPictures1938` (new), `dioramaLink1938`, `dioramaFollow` (new;
upright: at the desk the unit stays in the page either way, under the title before and in the middle now).
The review caught two: a pick swung the camera home off the unit it had gone after (it holds now), and a counter painted before its
typeface came kept the fallback's letters (painted again now). Both have tests.
A page lost in the critic's hero probe on the new build was the time limit set on the run: the camera now keeps the Maus where the
probe can order it away, and that battle, which never ends, takes 190 s. The same order on both builds with no limit, twice each: 6,000
steps, no page lost, the same memory.
By hand, 75 specs of the counters, the heroes, the battles, the phone and the roads: 320 tests, 319 passed; the one, `battleAgain1938`, a
press late on the loaded machine, 8 of 8 alone (Found list). The gate green.
Not done: none.

## 2026-12-23 · Critic run 103 (focused, on 7e61c2a1): no blocking issue, every score at its bar

`uiUxPolish` 7, every other score 8 (`performance` 8 from 7); `stability`, `naval`, `tanks`, `aircraft` and `aiNukes` carried from run 102.
Run 102's five are met. The run is the release check. Four of its non-blocking issues filed as R501 to R504 (Batch 85), done before the
release with no critic run after them; the coasts' steps are the mask's (Found list). The 20-year hashes are run 102's; checkers 0;
`landingFuzz` 0 of 90. The critic ran as the `critic` subagent on the session's model (Opus 5.6), 1.5 h.

## 2026-12-23 · R501 to R504: critic run 103's non-blocking issues, before the release (ADR-1401)

Phones' controls 28 px (R501), a battle by hand that stands still says so (R502), an annexation is one alert (R503), the autosave compressed in
pieces (R504: the 0.2 s stop at Max, named by a browser's trace, "CompressionStream Deflate" on the page's thread for 173 ms).
The critic's walks at 393 x 659 and 734 x 343: no error, nothing clipped or outside.
The review before the commit found: the standstill's notice went and came again as a slow loss added up past 4 % (the critic's own battle), two
tests that could not fail, and small buttons I had taken for words (the nation's name, its stamps, the nation played). Mended, with tests.
`phoneSmall1938` and the alert's test red with the mends taken out; the saves timed on both builds.
The first release check was red: the bigger buttons took what other items keep for the panel under God Mode, the relations graph, the first
cue, the caption, the landings' bar and the Actions tab on a phone (12 tests in 8 specs; the charts' one tried on the old sheet: green), and the gate's list lacked
the new diorama test. On its side a phone's are 24 px, the rows as high as they were; no test was changed for it.

## 2026-12-23 · release-2026-12-23: the war-room table (Batches 79 to 85)

- Critic run 103 (on 7e61c2a1) was the release check: no blocking issue, every score at its bar (`uiUxPolish` 7, the rest 8). Its
  non-blocking R501 to R504 done with no critic run after them (ADR-1139); the coasts' steps are on the Found list.
- `npm run check:review` on c150e5dc's tree: green (0 known red, 0 not known), the second run; the first (5 h 10 min) had 13 real reds
  (see R501 to R504). Unit 3363 of 3412 at first: 48 tests of 19 files, timeouts and three measures of time in the crowd, each file green
  alone. Sweep 29 of 29. Browser 903 of 905 (`battleAgain1938`, `godUndoPicture1938`, green alone; 1.1 h), the clock's 69 of 72
  (`directorFights1938` three, green alone; 35.5 min). No WARNING historyTrack.
- `npm run bench -- G --gpu-only` PASS: T0 118.2 fps (budget 60), T2 51.5 (budget 30); on 18 December 144.9 and 67.3. No sweep (ADR-1072).
- Batches 79 to 85, ADR-1335 to ADR-1401 and this log since `release-2026-12-18` archived to `docs/history/` (ADR-918);
  `docs/replayProof.json` made again (ADR-1193). Batch 86 (the check's hours, the user's) is next.
- Not tested: Safari or a real phone.
