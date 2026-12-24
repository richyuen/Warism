# Warism — Roadmap

What is still to do after `release-2026-11-03` (ADR-805, the user's decision). PLAN.md and
`docs/PLAN_DONE.md` are the frozen record of the build up to that release.

Rules:
- Work top-down. "continue" means the first unchecked item (PROMPT.md).
- Each item says what it is for, its acceptance test (`AT:` names a figure, its bar and the run that
  reads it, or the case that must hold; ADR-554), and the rules it adds to a checker, when it changes
  a sim rule (ADR-803, ADR-804).
- An item too big for one sitting is split into lettered parts (R3a, R3b), one level only.
- Tick it (`- [x]`) in the commit that finishes it, with one line under it: the evidence. That
  commit's subject starts with the item's id (`R225: …`), so `git log --grep '^R225:'` finds it; no
  follow-up commit names its hash (ADR-1155). Ticked items stay until the batch's release, then move to CHANGELOG.md.
- A flaw found in passing that this cycle did not cause is no item: it goes to "Found, for the user to pick" (ADR-1191).
- A batch ends with a critic run and a release tag (`release-<YYYY-MM-DD>`, PROMPT.md "Releases"; a
  second on one day takes a letter, `release-2026-11-03b`, ADR-820).

## Batch 79 — after `release-2026-12-18`: the heroes in the battle diorama (the user, 18 December)

The user: "Add sea heroes to the diorama after the release. For both land and sea, give these heroes their own
proper models and animations." Today a land hero fights as a tank ball of one on the ordinary tank's model
(ADR-1279) and a hero ship is left out of a sea battle fought by hand (`isShip` reads `data/units/sea.json` alone).

- [x] R437 **The pancake's stomps and its sinking are heard** (the user, 19 December: "Add sounds for the stomps
  and the pancake sinking"): AT: where a foot of the walking pancake comes down on men or people a stomp is heard, a
  heavier thud than a step's with a crunch, in place of that frame's footfall; as it begins to sink away its sinking
  is heard, once; each made in code, with the settings of R436's sounds.
  Done (ADR-1364): `ACT_NOTES.stomp`, `ACT_NOTES.sink` (`src/shared/sound.ts`); the pancake's message says whether
  the hour crushed (`src/worker/server.ts`). `sound.test.ts`, `godPancake1938.spec.ts`.
- [x] R436 **The snap and the pancake have sounds of their own** (the user, 19 December: "does pancake and snap
  have sound effects?"; told they had the news's cues alone: "Add the sounds"): AT: the Halve's fingers are heard to
  snap at the frame that draws the snap, once; the pancake is heard to set foot as it comes down and at each stride
  of its walk, to spring as its leap begins and to flop as it lies flat; each sound its own, made in code; with the
  settings' "Event sounds", none muted or from a hidden page; the news's cues at their rows as before.
  Done (ADR-1363): `ACT_NOTES` (`src/shared/sound.ts`), `Sound.act`, `MapView.onAct`. `sound.test.ts`,
  `godHalve1938.spec.ts`, `godPancake1938.spec.ts`.
- [x] R435 **The Halve's hand is a fist seen from its palm, its thumb short and at its side** (the user, 19
  December, of R434's hand: "I still don't get it - is the thumb the leftmost finger? why is the thumb so long?"):
  AT: the thumb is rooted behind the hand's edge at its side and is shorter than the middle finger by a third at the
  least; the first, ring and little fingers are folded onto the palm; the middle finger alone reaches over to the
  thumb's tip beside the hand, and at the snap lies down the palm while the thumb springs out.
  Done (ADR-1362): `hand` (`src/render/fx/halving.ts`). `halvingFx.test.ts`, `godHalve1938.spec.ts`; the picture in
  `docs/evidence/R435/`.
- [x] R434 **The Halve's snap reads as a snap, and the hand is a knight's gauntlet** (the user, 19 December: "I
  don't think the snap is readable as a snap. Let's make the snap so it looks more like a snap. Also let's make the
  glove more like a medieval gauntlet"): AT: the thumb and the middle finger come together as the hand comes up and
  are pressed tip to tip before the snap; at the snap the middle finger is down on the heel of the hand within a
  twentieth of a second, a burst and its sound's bows there; the hand is held whole as it snapped before it goes to
  dust; the hand is of riveted steel plate, a flared cuff, jointed fingers.
  Done (ADR-1361): `hand`, `digit`, `burst` (`src/render/fx/halving.ts`). `halvingFx.test.ts`,
  `godHalve1938.spec.ts`; the pictures in `docs/evidence/R434/`.
- [x] R433 **The pancake is as large as the ground it flattens, and never smaller than it was** (the user, 19
  December: "Can we make the pancake the size of its AOE when possible but stop making it smaller beyond its current
  size?"): AT: close in, where the flop's reach is wider on the screen than the figure's 44 px, the figure is as
  large as the reach (standing, as tall as the reach from north to south; lying, the reach's own oval); far out it
  is 44 px as before, at every zoom; no jump where the one passes the other.
  Done (ADR-1360): `pancakeRadii`, `drawPancake` takes the reach (`src/render/fx/pancake.ts`). `pancakeFx.test.ts`,
  `godPancake1938.spec.ts`; the pictures in `docs/evidence/R433/`.
- [x] R432 **The pancake's reach is a ring on the ground** (the user, 19 December: "The pancake now seems to get
  smaller as you zoom in - is the area of effect still the same?"; asked whether to draw it: "Draw the ring"): AT: a
  ring about the pancake at the ground its flop flattens, the sim's 60 km by the km of a cell at its row, growing with
  the zoom while the figure stays one size; dashed while it is on its feet, whole and filled once it lies there.
  Done (ADR-1359): `pancakeReachCells` (`src/worker/pancakeReach.ts`) in the pancake's message, `drawPancakeReach`
  (`src/render/fx/pancake.ts`). `pancake1938.test.ts`, `pancakeFx.test.ts`, `godPancake1938.spec.ts`; the picture in
  `docs/evidence/R432/`.
- [x] R431 **God Mode in the game's diorama battles, on land and at sea** (the user, 19 December: "Can we add god
  mode to main game diorama battles?"): AT: with the map's God Mode on, a battle of the game's fought in the diorama
  has the diorama's God Mode: troops set down for either side on land, ships at sea; with it off, none, by button or
  key; what is set down fights and is no formation's or fleet's: the result the game is given is of its own alone.
  Done (ADR-1358): `?godmode=1` in the battle's address (`src/app/hud.ts`), `godOffered` (`main.ts`, `seaMain.ts`),
  `addShip` and God's fleets (`seaBattle.ts`), `SeaView.add`, the sea's God panel. `dioramaSea.test.ts`,
  `dioramaHandover.test.ts`, `dioramaGod1938.spec.ts`; pictures in `docs/evidence/R431/`.
- [x] R430 **The sea of a battle is a toon sea** (the user, 19 December: "For sea battle, can the water look more
  realistic (like Wind Waker)?"): AT: the water in flat blues of a few tones, white lines of foam that drift and break,
  foam where each hull meets the water, a wake of two arms behind a ship under way; drawn by the shader alone, no
  picture read; no shader refused; the frame no longer than before.
  Done (ADR-1357): `waterMaterial`, `wakeMaterial`, `HULL_FOAM` (`src/app/diorama/seaView.ts`).
  `dioramaSeaWater.spec.ts`; the picture in `docs/evidence/R430/`.
- [x] R429 **God Mode's Halve: half of the world's people and forces gone at the snap of a hand** (the user, 19
  December: "add something like an Infinity Gauntlet to God Mode, where you can snap 50% of the people/armies out of
  existence"; "it should have some kind of art though when it happens, but nothing copyright infringing"): AT: one
  act halves every cell's people, every element of every formation and every nation's pool; about half of the lone
  ships go, and of those left about half at the next; no nation's casualties; one row tells it; Undo brings the
  world back; a picture of its own plays on the map; no nation ends of it in a month.
  Done (ADR-1356): `godHalve` (`src/sim/systems/halving.ts`), `WorldHalved` 90, the Halve tool with its own
  button, the gloved hand, flash, ring and dust (`src/render/fx/halving.ts`). `halving1938.test.ts`,
  `halvingFx.test.ts`, `godHalve1938.spec.ts`; pictures in `docs/evidence/R429/`.
- [x] R428 **The sweep's ten-year AI runs at their 900 s beside the others** (the found list; the user, 19
  December): AT: measured alone, at the default workers and at 8; the step green with room.
  Done (ADR-1355): `maxWorkers: 8`. 330 s alone; 834 to 982 s at 16 (one red); 479 to 656 s at 8, 29 of 29, the
  step 2,884 s for 2,763.
- [x] R427 **The screen of the played nation's end a second and more after the pause, on a loaded machine** (the
  found list's `nationEnded1938`; the user, 19 December): AT: its cause found; the spec green 6 of 6 at 8 workers; a
  unit test of what was the game's.
  Done (ADR-1354): the statistics go before the labels after a tick that stops the game; the spec's measure read a
  screen there before the pause as 20 s. 48 of 48, 0 to 177 ms. `workerStopStats1938.test.ts`.
- [x] R426 **The clouds part before the diorama has drawn, on a slow machine** (the found list; the user, 19
  December: "Let's also take up the found items"): AT: the diorama's word held back 5 s, the clouds part at it.
  Done (ADR-1353): `DRAWN_LATE` 15 s for a diorama that said it was ready. `battleClouds1938.spec.ts` 18 of 18 at
  8 workers. The list's `soundUi1938` entry struck: it was wrong.
- [x] R425 **The pancake is a different size at different zooms** (the user, 19 December): AT: as wide on the
  screen far out and close in.
  Done (ADR-1352): `PANCAKE_PX` 44. `pancakeFx.test.ts` 3 passed; `godPancake1938.spec.ts` at three zooms.
- [x] R424 **The pancake stood for ever in the toy world** (this batch's own, R422's): AT: set down in the toy
  world it walks, flops and is gone, and another can be set down.
  Done (ADR-1351): `pancakeSystem` in `TOY_SYSTEMS`. `pancake1938.test.ts` 5 passed.
- [x] R423 **The giant pancake on the map, and its God tool** (the user, 18 December, as R422): AT: a ninth tool;
  a click sets it down, seen coming down, walking, leaping, flat and gone; a second refused with why (a browser test).
  Done (ADR-1350): the Pancake tool, the worker's `pancake` message, `render/fx/pancake.ts` on the overlay.
  `godPancake1938.spec.ts` green on both renderers; pictures in `docs/evidence/R423/`.
- [x] R422 **God Mode's giant pancake, in the sim** (the user, 18 December: "a new feature to main map god mode
  that spawns a giant pancake, similar to our Cities project"): AT: a command sets one down; it walks to the most
  people near it, stomps, leaps, flops and is gone, its toll told; one at a time; saved; nothing of a bomb's.
  Done (ADR-1349): `godPancake`, `world.pancake`, `pancakeSystem`. `pancake1938.test.ts` 4 passed.
- [x] R421 **Two of the diorama's unit tests on none of the gate's lists; the release check's unit reds measured**
  (this batch's own, found by the run for the found list's entry): AT: `gate.test.ts` green; a new unit test runs it.
  Done (ADR-1348): both on the lists; a changed unit test adds `gate.test.ts` to the run. The unit suite at 8
  workers: 1,983 s and one test at the limit, against 1,864 s and 15 at 16 workers: the crowd, left as it is.
- [x] R420 **`battleClouds1938` red under load** (the found list; the user, 18 December: "Let's do the found"): AT:
  its cause found; the spec green 8 times of 8 at 8 workers; a test of what was the game's, red before.
  Done (ADR-1347): left from under the clouds the diorama's frame went on loading and held the page; it goes at the
  press. The spec's way back is one act in the page. 16 of 16 at 8 workers (3 of 16 before).
- [x] R419 **A hero against a hero is over at the first shot** (found at R416; the user, 18 December: "Let's do the
  found"): AT: by hand neither hero is out at the first shots and each is worn by steps; in the game both stand
  after their first hour.
  Done (ADR-1346): `HERO_DUEL_SHARE`, 0.05 of its health an hour, in `combat.ts` and the diorama's `fire`.
  `dioramaHeroes1938.test.ts` 8 passed.
- [x] R418 **R417's slice dropped hours at a fixed speed** (this cycle's own, found by the clock's specs after the
  commit): AT: `directorFights1938` steps its 11,000 hours with room; the three load specs green 8 of 8 still.
  Done (ADR-1345): a slice of 100 ms, nothing owed let go, the next turn at once. 11,470 to 11,515 hours; 112 of 112.
- [x] R417 **`godMove1938` and `touchMenu1938` red under load** (the found list; the user, 18 December: "let's look
  at those open items"): AT: each one's cause found; both green 8 times of 8 at 8 workers; a unit test of what was
  the game's.
  Done (ADR-1344): the touch spec's tap was the test's (held up to 490 ms); the set-down's was the worker stepping
  owed ticks in bursts, now a slice of 30 ms a pump. 112 of 112 with `editorDrag1938`; `workerSlice.test.ts`.
- [x] R416 **A hero's health is not shown in the diorama** (R414's not done; the user, 18 December: "let's look at
  the not done for hero health"): AT: a hero's ball has its health over it from the first, and it is what the
  battle has left it (a browser test).
  Done (ADR-1343): a gold bar over its bar of order. `dioramaHero.spec.ts` 9 passed.
- [x] R415 **`editorDrag1938` red under load** (found at R391 and at the release check; the user, 18 December: "Do
  both first"): AT: the cause found; the spec's brush test green 16 times of 16 at 8 workers; a unit test of the
  cause, red before.
  Done (ADR-1342): the worker derived labels one after the other under load and a snapshot's ack waited up to 6 s;
  it now holds them twice as long as they took. 16 of 16 (5 red before); `workerLabels.test.ts`.
- [x] R414 **A land hero goes into a battle by hand whole and comes out whole or gone** (found at R411; the user,
  18 December: "Do both first"): AT: from a 1938 world, a wounded Maus is handed over with its wound, its ball has
  that health, it is worn down in the battle a share at a time, and what it took is its wound in the world after;
  gone, it is lost and comes back.
  Done (ADR-1341): `wound` on a hero's element in `GameBattle` and in the result, `Element.health` in the diorama.
  `dioramaHeroes1938.test.ts` 6 passed. Not done: its health shown on its ball.
- [x] R413b **The other six hero ships**, each its own model and clips as the map draws it: Yamato, Iowa, Sovetsky
  Soyuz, Hood, Richelieu (both turrets forward, of four guns each), Roma. AT: as R413a's, a picture of each.
  Done (ADR-1339): six GLBs with the four clips each; `dioramaHeroSea.spec.ts` runs all seven (8 passed). A picture
  of each sent. Not checked: `Hit` in a browser test, a phone's frame time with a hero.
- [x] R413a **A hero ship is drawn as an ordinary battleship** (once R411 sails it): AT: a ship may name a model of its
  own and play clips (none has any today: the page sways it, lays its guns and sinks it); Bismarck is its own model
  (four twin turrets two and two, one broad capped funnel, the curved bow) with clips of its own: at rest (its
  rangefinder turning, its pennant flying), a salvo (the barrels run back), hit, and going down its own way; a
  picture sent to the user.
  Done (ADR-1338): `hero-bismarck.glb` with `Idle`, `Fire`, `Hit`, `Sink`; the page plays them (`SeaView.fired`,
  `struck`, its sinking). `dioramaHeroSea.spec.ts`: drawn as its own, fetched alone, `Fire` seen, sunk in `Sink`.
  Pictures afloat and going down. Not checked: `Hit` in a browser test.
- [x] R412b **The other six land heroes**, each its own model and clips as the map draws it: O-I (three small turrets
  about the main one), T28 (no turret, four tracks, the gun out of a cast bow), T-42 (three turrets in a row), TOG II
  (tracks round a slab side, a boxy turret forward), Char 2C (tracks round its whole side, a turret on the bow and
  one astern), P.100 (a casemate with a turret on it). AT: as R412a's, a picture of each.
  Done (ADR-1337): six GLBs, each with the six clips; the T28 has no turret and turns whole. Unit test 9 passed,
  `dioramaHero.spec.ts` 8 passed; a picture sent. Not checked: the clips in motion.
- [x] R412a **A land hero is drawn as an ordinary tank**: AT: a unit may name a model of its own, loaded only for a
  battle that has it; the Maus is its own model (the slab hull behind skirts, the huge turret set back, the long gun
  and the short one beside it, as the map draws it), with the nation's ball as its crew and clips of its own (Idle,
  March, Fire, Hit, Die, Cheer), its turret laid on its target; a picture sent to the user; the page's opening and
  hand-over specs green with heroes on.
  Done (ADR-1336): `hero-maus.glb` (253 kB, six clips, the turret's piece under `Turret`), `HERO_LOOK`,
  `loadModels(heroes)`. `dioramaHeroModels.test.ts`; `dioramaHero.spec.ts` (drawn as its own, fetched alone, marches
  and fires; none fetched without a hero); the opening and hand-over specs 24 passed. Not checked: the clips by eye.
- [x] R411 **A hero ship is left out of a sea battle fought by hand**: its fleet's battle is fought without it, and a
  fleet of the hero alone cannot be fought at all ("a side has no ship the diorama can sail"). AT: the seven hero
  ships are ships of the diorama's sea with the figures of `data/units/heroes.json`; a battle of the game's with one
  is handed over with it and nothing skipped, and a hero sunk by hand is lost in the game as one sunk by the game is
  (`HeroLost`, back after `HERO_RETURN_HOURS`), a hero hit keeps what it took (unit tests, red before). A land
  hero's hand-back checked the same way.
  Done (ADR-1335): the seven are ships of the sea's rules with their own figures. `dioramaHeroes1938.test.ts`: Hood
  against Bismarck in a 1938 world handed over whole and fought (red before: the throw); Bismarck sunk by hand is
  `HeroLost` and due back, Hood hit keeps it. The land's: its ball and name checked, not its hand-back in a world.

### The look of the game (the user, 20 December)

The user: "Are there any visual improvements we can make to the game?"; of six put to them: "These all sound good,
let's add to roadmap, but let's do a full visual survey too", then "Please add to the roadmap and work on them as
necessary". The survey (20 December, the dev page at 1024 × 768 and a phone's 375 × 812, seed 1938): the title; the
1938 map at 1.4, 5, 16, 45, 50 and 160 px a cell, at peace and three weeks in; the Terrain, Wars and Income modes;
a nation's panel and the ranking; the land and the sea diorama. What read well and is left: the title, the world
view, the fronts' glow, the panels, the land diorama's scene. The first six are those put to the user; the rest the
survey found.

- [x] R438 **Coasts are stair-stepped close in**: from about 12 px a cell the sea's edge is drawn in steps (the
  Netherlands and the Frisian islands at 16 and 45 px a cell), where the land borders beside it are smooth lines.
  Found on looking: the steps are not the cells' but the fine mask's pixels, an eighth of a cell (2.5 km), blended in
  straight lines between four of them. AT (as it can be held): the drawn coast a curve through the mask's steps, and
  every rule of the coast's picture kept: no place surely land by the mask drawn as sea nor surely water as land, no
  element with the drawn sea under its middle, T0 and T1 as they were with and without the ground.
  Done (ADR-1365): `maskSpline` and `sureClamp` (`src/render/map/mapShader.ts`). The coast's, the lake's, the city's
  and the ground's specs 14 passed; `tests/e2e/shore1938.spec.ts` holds the picture to the spline's field worked
  out from the mask's bits (70,362 pixels of the Dutch coast, all as the field says; at 337 of them the old blend
  says the other of land and water). Not done: a picture of before; a finer mask, which is what steps of 2.5 km
  would take to go altogether.
- [x] R439 **The main map's sea is one flat blue**: the diorama's sea has tones, foam and drift (R430) and the map's
  has none close in. AT: close in (16 px a cell and more) the sea has a lighter band along the coast, a foam line at
  the shore and a slow drift, from arithmetic alone; far out the sea as it is; the map's frame time on the bench
  within its budget (`npm run bench -- G`).
  Done in part (ADR-1366): a pale wash and a broken line of foam along the shore at T2 and T3, in the political mode
  (`SHORE_WASH`, `SHORE_FOAM` in `src/render/map/mapShader.ts`). The coast's, the lake's and the city's specs 9
  passed; `tests/e2e/shore1938.spec.ts` counts the foam (7,331 pixels of the Dutch coast at 150 m/px, none further
  than a mask pixel from land, none in the Terrain mode; pictures in `docs/evidence/R438/`). The bench's frame
  rates pass (T0 144 fps, T2 68); its view has no coast in it, so it says nothing of the shore's cost. Not done, and why: a wide band of shallows (water the
  mask says surely is the sea's colour by its depth, which the coast's spec holds, and the sea is already lighter
  over the shelves, PLAN 4.7f); a drift (the map is drawn when something changes, not every frame).
- [x] R440 **The ground close in is bare**: at 50 and 160 px a cell the land is a green wash with dark specks; no
  relief, no rivers, no roads, and a capital is a dozen specks of houses. In parts, each with a picture at 50 and
  160 px a cell before and after:
  - [x] R440a relief shading from the heights the map has. Found on looking: it is there (PLAN 2.8a, `hillshade1938`),
    and the Alps at 160 px a cell are lit slopes and rock; the survey's views were of plains, which have no relief
    to shade. Nothing built.
  - [x] R440b fields and a town's footprint by its people. Done in part (ADR-1367): from 50 px a cell the plains and
    the grassland of the political map are a patchwork of fields (`fieldAt` in `src/render/map/mapShader.ts`,
    `view.fields`), four crops in strips with a hedge's line between; `tests/e2e/fields1938.spec.ts` (the plain
    changed, by a cast's worth, as light as it was; the Alps, 800 m/px and the Terrain mode not at all); pictures
    before and after in `docs/evidence/R440/`. The ground's, relief's and coast's specs 17 passed. Not done: a
    town's footprint (its buildings already stand by its size, `scatter.ts`; a ground of its own under them needs
    the towns in the shader); fields finer than 2 km close in (at 30 m/px a field is 100 px and more).
  - [x] R440c roads between neighbouring towns, drawn, of no effect on the game. Done (ADR-1368):
    `src/render/fx/roads.ts` (`roadNet`, `drawRoads`), drawn by `MapView` with the ground's share under the names;
    7,625 roads between the 1938 world's 5,758 towns. `tests/unit/roads.test.ts` (5), `tests/e2e/roads1938.spec.ts`
    (16 roads in Berlin's view at 400 m/px, none at 1000, the world's hash as it was); pictures
    `docs/evidence/R440/roads-berlin-*.png`. Not done: a road round a bay (one that would cross water is left
    out); roads by a town's size (all one width); the bench's draw time with them.
- [x] R441 **Nation names run under counters and figures**: "GERMANY" through Berlin's counters at 5 and 16 px a
  cell, and through the pancake. AT: where a name's letters lie under a counter, a flag or a God figure, the name
  is faded there or moved, so that no counter's number has a letter behind it in the fixed views of the survey.
  Done (ADR-1369): a letter with half its box or more under a counter, a T1 marker, a capital's flag or the pancake
  is drawn at 0.18 of the name's opacity, less of it under by the share (`coverAlpha`, `NameCover` in
  `src/render/labels/nationLabels.ts`; `MapView.nationCovers`, `view.nameCovers`). `tests/unit/nameCovers.test.ts`
  (2), `tests/e2e/nameCovers1938.spec.ts` (17,715 and 13,976 pixels of names fainter at 5 and 16 px a cell, none
  stronger); pictures `docs/evidence/R441/`. Not done: a faint letter is still behind the number, not gone; the
  Halve's hand (it covers the whole view for three seconds); the formations' tags of T2.
- [x] R442 **Counters crowd at mid zoom**: at 5 px a cell western Europe is some forty counters, several over one
  another and over the capitals' names. AT: in that view no two counters overlap by more than a quarter of one, and
  no capital's name is under one; what is merged says how many (as the "+3" does).
  Found on measuring: it holds already (PLAN 1.45b's fold, `nameObstacles`). `tests/e2e/crowd1938.spec.ts`: 76
  counters in the view at the start and 74 three weeks in, no two touching, no city name's letters under one. What
  the survey saw as counters over one another were counters a frame into folding together after the game moved
  them (three pairs, gone when the fold is over), and a name's padding, not its letters, under a counter's edge.
  Nothing built; the spec stays as the measure. Not done: fewer counters in the view (76 is many; folding more
  would hide which armies stand where, and is the user's call).
- [x] R443 **God Mode's tools are ten alike buttons in a row**: AT: each tool has a small drawn mark of its own, and
  the row is in groups (the map's, the disasters, undo), on a desk and on a phone.
  Done (ADR-1370): `MARKS` and `TOOL_GROUPS` in `src/ui/GodToolbar.tsx`, `.god-group` and `.god-mark` in
  `src/app/style.css`. `tests/e2e/godMarks1938.spec.ts` (desk and phone: ten marks, no two alike, each in its
  button and its group, in the view); `godTools1938`, `godUndo1938`, `phoneTaps1938` 17 passed; pictures
  `docs/evidence/R443/`. Not done: the marks at 14 px are plain strokes, not pictures (the fist and the cloud
  are read with their names beside them).
- [x] R444 **The Terrain mode is squares**: at 5 px a cell its colours are the cells', blocky where every other mode
  is smooth. AT: the Terrain mode's colours blended between cells as the political colours are, a picture before
  and after.
  Done (ADR-1371): the Terrain mode's colour is the sixteen cells' about a place by the cubic B-spline the borders
  use (`src/render/map/mapShader.ts`); it was the four nearest blended in straight lines.
  `tests/e2e/terrainSmooth1938.spec.ts` (pixels on a crease 2.14 % of the view, the borders' lines; 3.11 % before);
  pictures before and after in `docs/evidence/R444/`. Not done: the ground's cast of T2 and T3 keeps the four
  cells' blend (it is under the ground's noise there, and its pictures are held by other specs).
- [x] R445 **Whose land it is fades unevenly close in**: at 40 px a cell Czechoslovakia is a blue wash and Germany
  (a grey nation) is hardly tinted, so the border line alone says whose the left side is. AT: at 40 px a cell every
  nation's land is told from its neighbour's by more than the line: a band of its colour inside its border, as wide
  on a grey nation as on a blue one.
  Found on looking, nothing built: the band is there and as wide on both sides (`BORDER_CAST`, `BORDER_BAND`,
  PLAN 2.14d; `groundColour1938` holds it). At 500 m/px East Prussia is grey-olive against Poland's pink and
  Lithuania's yellow, told from each well beyond the line (`docs/evidence/R445/GER-POL-500m.png`). What differs is
  the colour: Germany's grey on the ground's green is a quieter cast than a pink or a blue, which is what a grey
  nation looks like. Tried and taken out: the band a shade deeper where the fill is near the ground's colour (it
  did nothing at the thresholds tried, and a measure at a fixed distance from the cells' edge misled, the drawn
  border being up to a third of a cell from it). Looked at again at the border the item named
  (`docs/evidence/R445/GER-CZS-500m.png`, `-150m.png`): Czechoslovakia's band is plain; Germany's grey cast on
  green ground cannot be made out, and its side is told by not being blue. So the item's complaint stands for a
  grey nation, and "as wide on a grey nation" is not met to the eye. Not done: a band a grey nation shows (a
  change of Germany's colour, or a cast that is not its fill), which is the user's call.
- [x] R446 **Towns without a name are white dots**: at 16 px a cell Germany has some thirty dots and nine names.
  AT: a dot whose name is not drawn is smaller and fainter than one whose name is, and has its name on hover.
  Done (ADR-1372): `dotLook` and `UNNAMED_DOT` in `src/render/labels/cityLabels.ts` (0.7 of the radius, 0.55 of the
  opacity, by as much as the name is out; a capital's dot always whole). The name on hover was there (PLAN 7.4f13,
  `dotAt`, which keeps the dot's full reach). `tests/unit/dotLook.test.ts`, `tests/e2e/townDots1938.spec.ts` (24
  dots with their names and 46 without in Germany's view; one without named under the pointer); `mapTooltip1938`,
  `cityNames1938`, `labelFades1938` passed; picture `docs/evidence/R446/`. Not done: a touch screen has no hover
  (a tap on a town's dot is the province's, as before).
- [x] R447 **A phone's bottom bar is a quarter of the screen**: four rows of buttons, the ticker's two rows and the
  wars' row over it leave the map 55 % of 812 px. AT: on a phone the bar is one row (the clock, God Mode, the map's
  mode, "more"), the rest in a drawer; the map 70 % of the height or more.
  Measured first: at 375 × 812 the bar was four rows, 125 px, and the map had 63 % of the height between the top's
  plates and the news (the survey's 55 % was by eye); on its side the bar was one row and the date's.
  Done (ADR-1373), a phone upright alone (`UPRIGHT_QUERY`, 600 px wide or less): the bar is one row, 38 px:
  Cancel (a cross) when there is something to cancel, Pause, the speed ("×5"), God, Map, More. More's drawer, on
  the bar's top in the UI layer, holds Diplomacy, the director, Statistics, History, Relations, the Editor,
  Settings and the date; it moves nothing, stays open while its buttons are tapped, and More is lit while
  anything in it is on. The map has 74.0 % of the height at 375 × 812 and 75.0 % at 390 × 844, the ticker at two
  rows. `tests/e2e/phoneBarRow1938.spec.ts`; `tests/e2e/more.ts` (`openMore`) in the fourteen specs that reach
  those buttons at a phone's width, every assertion kept; pictures `docs/evidence/R447/`.
  Not done: with God Mode on the tools' rows stand on the bar as before (five rows upright), so the 70 % is with
  God Mode off; Diplomacy is a tap further on a phone upright (the user's to judge: it could take God's place in
  the row). On the replay the track's next event is a line under the bar's row (the bar 52 px; it was 78 with the
  date over the line) and the map has 69 % where the ticker's two rows each wrap, under the 70.
- [x] R448 **The two dioramas' bars differ, and the sea opens far off**: the land's controls fill two rows from the
  left, the sea's hang to the right in another order; the hint is bare white text on the scene; the sea's horizon
  is a white band a quarter of the picture high and its ships open small in the middle of it. AT: one order and
  alignment of the controls on both pages; the hint on a plate as the buttons are; the sea's fleets at its opening
  as wide on the screen as the land's line is (ADR-1310's rule), the horizon's haze a tenth of the height or less.
  Found on measuring: the sea's far, low view with the white band was the first frame of its opening sweep, held
  still in a browser pane that was not shown. In a browser that draws, the sweep is over in six seconds and the
  sea is seen from 31° up: no horizon in the view, the player's fleet 36 % of 1400 px (a land line 29 %). The
  bars' alignment was one rule already (orders left, controls right); the land's controls are many and fill it.
  Done (ADR-1374): the sea's controls in the land's order (God Mode, New battle, Land battle, and Main menu, which
  the sea's page lacked); the hint on a dark plate on both pages. `tests/e2e/dioramaBars.spec.ts` (the order, the
  plate, a press on it the field's; the sea's opening held); the diorama's other specs 76 passed; pictures
  `docs/evidence/R448/`. Not done: the first second of the sweep still shows the haze at the view's top.

### The sea from the title, its waves, and God Mode by a finger (the user, 20 December)

The user: "How do you do a sea battle from main menu?" (by a land battle's own link alone); told so and offered the
sea on the title: "Yes let's do it. Can we also add waves to the sea battles? And is God Mode available on diorama
yet (especially on mobile)?"

- [x] R449 **A sea battle from the main menu**: AT: the title's Battle form offers the open sea as its ground; with it
  the two sides alone are asked for, and "To battle" opens the sea battle of those two; back on land the other
  choices are there as they were.
  Done (ADR-1375): `SETUP_GROUNDS`, `setupAddress` (`src/shared/battleSetup.ts`), `BattleCard.tsx`.
  `dioramaSetup.test.ts`, `titleSeaBattle.spec.ts`; the picture in `docs/evidence/R449/`.
- [x] R450 **The sea battles have waves**: the water is a flat plane with a moving pattern, each ship rocking by a beat
  of its own. AT: the water rises and falls in rows of waves that run across the field, lit on one side, foam on their
  crests; every ship rides the water under it (its height and its lean are the wave's there), and its ring, wake and
  foam lie on the water, not under it; the battle itself is the same, step for step.
  Done (ADR-1376): `src/app/diorama/seaWaves.ts` (one height of the water, for the shader and the ships), the water
  a net fine over the field (`seaView.ts`), ring, halo, wake, hull foam and torpedoes lifted by their materials.
  `seaWaves.test.ts`; `dioramaSeaWater.spec.ts` (ships at heights 0.2 apart and more, a third leaning, half moved in
  half a second); the sea's other specs passed; 61 frames a second at 1280 × 800 and on a phone's size. Pictures in
  `docs/evidence/R450/`. Not done: the waves read best close in; from the opening's height they are dark strokes.
- [x] R451 **God Mode by a finger in the dioramas**: it is there (R431), in the ☰ drawer; but upright the drawer covers
  over half the field, hides the hint that says what to do, and at sea shuts at each ship set down, so that a change of
  side or kind opens it again. AT: on a phone, upright and on its side, turning God Mode on shuts the drawer and leaves
  its sides and kinds over the strip, the field between the cards and them more than half the height upright; each
  tap on the field sets one down, the choices staying; a button of its own turns it off.
  Done (ADR-1377): God Mode shuts the drawer; its panel stands over the folded strip with a ✕ (on a desk too), and
  its hint stays up (`hud.ts`, `main.ts`, `seaMain.ts`, `diorama.html`). `dioramaGodPhone.spec.ts`: the field 63 %
  of the height on land upright (it was 29 %, `docs/evidence/R451/before/`), 56 % at sea, 67 % on its side; two taps
  two set down; ✕, and a tap sets nothing. The dioramas' other phone and God Mode specs 82 passed.
- [x] R452 **The waves read from the opening's height** (the user: "Make the waves readable from the opening view
  too - if they need to be more realistic/less stylized, that's fine."): from there R450's waves were dark strokes in
  a net of white lines. AT: at the opening, on a desk and a phone, the sea shows rows of waves running to the
  horizon, lit on the sun's side; no shimmer far off; the ships ride as before; 60 frames a second.
  Done (ADR-1378): the water's light is a sea's, not tones in steps (`seaView.ts`): the rows' slope, from
  `waveLight` (`seaWaves.ts`), out to the horizon with short ripples on them, each wave left out where a pixel is too
  wide for it; the body darker away from the sun, green-blue at a thin crest, the sky in it as the water turns from
  the eye, the sun's glitter; the net of foam lines only close in, whitecaps narrow. `seaWaves.test.ts` 5;
  `dioramaSeaWater`, `dioramaSeaTouch`, `dioramaHeroSea`, `dioramaGodPhone` 16 passed; 61 frames a second at
  1280 × 800 and 390 × 844. Pictures in `docs/evidence/R452/`. Not done: on a phone the camera stands farther
  off and the scene's haze pales the rows (R453).
- [x] R453 **The haze on a phone's sea** (the user: "Fix the haze on the phone view too"): a phone's opening, upright,
  stands 130 units off where a desk's stands 79, and the haze, of one thickness however far the camera is, lay over
  its field half as thick again: the water grey, the rows faint. AT: a phone's opening sees the field as clear and
  as blue as a desk's; the far sea still hazes into the sky.
  Done (ADR-1379): the sea's haze thins as the camera stands farther than a desk's opening (`seaMain.ts`), as the
  land's does (`hazeAtField`). `dioramaSeaWater.spec.ts`: haze × distance on the phone no more than the desk's, its
  water's blue at least 0.85 of the desk's (0.75 before, failing); the sea's other specs 10 passed. Pictures in
  `docs/evidence/R453/`.

### The war-room table: one look for the map and the diorama (the user, 20–21 December)

The user, of the mockups (the Design canvas "Warism UI in the diorama style", private to them): "what if we change the
UI style to the diorama UI style", then "keep the current dimensions as much as possible", a khaki ground ("Agree with
khaki, but maybe we need a new style across both map and diorama"), the war-room table picked ("Mock it up"), the
tilted news liked ("anything else we can have tilted?"), and of all of it: "Yes all this seems good. Let's do it."
The idea: the map is a printed campaign map on a khaki felt table, the diorama that table seen close, its miniatures
fighting. Every box keeps today's size and place (the canvas's same-size boards); only its surface changes. A tilt is
for what lies on the table (notes, tokens, cards, stamps), never for what is pressed (rails, tabs, the clock); each
tilt fixed by the thing's id, so that a redraw does not move it.

- [x] R454 **The table's surfaces**: the game's panels are dark riveted plates with brass. AT: every panel of the game
  and the title is a cream card with a dark ink edge and a hard short shadow; the toolbar and the clock's controls are
  cream tabs on a dark rail, the active one gold; the ground behind the title is khaki felt; text on cards is 4.5:1 at
  the least; no box moves or grows (the specs that measure them pass unchanged); the pictures of every panel looked at
  on a desk and a phone.
  Done 2026-12-21 (ADR-1381): `style.css`'s frame block rewritten to ADR-1380's tokens, the clock and the toolbar the
  rail, the dark plates left over cards; `warRoomContrast1938.spec.ts` weighs every piece of text; the browser suite
  ran whole; pictures in `docs/evidence/R454/`.
- [x] R455 **The table's type**: one family for the game, the title and the dioramas, its condensed capitals for names,
  dates and headings (Barlow and Barlow Condensed, SIL Open Font License, `@fontsource/barlow` and
  `@fontsource/barlow-condensed` as Lato is now, bundled, no request to another host). AT: the fonts load from the
  build; the map's nation names are the condensed capitals (`src/render/labels/fonts.ts`), its numbers Barlow; no label
  of the game's own strings is cut at today's widths (a spec reads each panel's text for overflow); the dioramas use
  them too. Needs the user's leave to fetch the packages.
  Done 2026-12-21 (ADR-1382): the user's leave given; Barlow for the game and the dioramas, the condensed capitals for
  the map's names and the headings; `warRoomType1938.spec.ts`; pictures in `docs/evidence/R455/`.
- [x] R456 **The printed map**: the sea is navy. AT: the map's sea is a printed blue-grey with its relief kept, every
  coast an ink line a pixel wide at the least at any zoom, a nation's border a finer ink line, the world's sheet lies
  on the felt with a paper margin; the dioramas' sea at its far reach and under the clouds of the hand-over is the
  map's printed sea, so that the zoom changes no colour (the specs that read the sea's pixels re-pinned by an ADR);
  political, terrain and the other map modes each looked at; the hand-over to a diorama (R395) still matches its ball
  widths; frame times within today's budgets (`npm run bench -- G`).
  Done 2026-12-21 (ADR-1383): `printedSea1938.spec.ts`; pictures in `docs/evidence/R456/`.
- [x] R457 **Counters as tokens**: the army counters are dark labels. AT: each is a cream token with its nation's
  colour as a strip and its number in ink, tilted between −3° and 3° by its formation's id, the same tilt on every frame;
  a counter's place and its click are as today.
  Done 2026-12-21 (ADR-1384): `tokens1938.spec.ts`; pictures in `docs/evidence/R457/`.
- [x] R458 **Things on the table tilt**: AT: the nation panel is a dossier folder with a tab (its traits as stamps),
  each event of the news a note pinned to the table at its own small tilt, the newer over the older, the war cards
  and the map key tilted a degree or so; a card arrives tilted further and settles, and stands straight under the
  pointer; the rails, tabs and clock stay straight; reduced motion: no settling.
  Done 2026-12-21 (ADR-1385): `tableTilt1938.spec.ts`; pictures in `docs/evidence/R458/`.
- [x] R459 **The diorama on the table**: AT: land and sea, the field is a board in a wooden frame on the same felt,
  where now its edge fades to sky; its side cards, title card, hint and rails are the game's cards, tabs and notes;
  its minimap a paper sketch; the zoom from the map still hands over at matched ball widths, and the clouds still hide
  the change.
  Done 2026-12-21 (ADR-1386): `dioramaBoard.spec.ts`; pictures in `docs/evidence/R459/`.
- [x] R460 **A battle's end is a stamp**: AT: at a diorama battle's end, and at a war's end on the map, VICTORY,
  DEFEAT or the like is stamped at a tilt with a short thud (drawn and sounded from primitives); reduced motion: no
  slam, the stamp is there.
  Done 2026-12-21 (ADR-1387): `stamps1938.spec.ts`; pictures in `docs/evidence/R460/`.
- [x] R461 **A photograph in the dossier**: AT: the dossier holds its nation's countryball in a small photograph,
  clipped at a tilt, drawn from the game's own ball (no picture of a real person).
  Done 2026-12-21 (ADR-1388): `dossierPhoto1938.spec.ts`; pictures in `docs/evidence/R461/`.

## Batch 81: three found items (22 December 2026; the user: "Fix all three")

- [x] R462 **The replay from 1941 keeps its speed beside a neighbour**: `directorFights1938` two at a time steps 9,865 to
  10,516 of its 11,000 hours, on the code before R454 as after. AT: what an hour costs measured by part; the replay from
  1941 at four days a second green two at a time, desk and phone, with the bar as it is.
  Done 2026-12-22 (ADR-1389): 11,471 and 11,521 hours.
- [x] R463 **"1 formations"**: AT: the nation panel's Army row of a nation with one formation reads "1 formation".
  Done 2026-12-22: `nationPanel1938.spec.ts` (Luxembourg).
- [x] R464 **The markers' plates in the tokens' colours**: from 300 to 2,000 m/px a formation's strength is on a dark
  plate with light figures. AT: the plate, its bar, a stack's tag and a retreat's badge in the tokens' cream and ink;
  the number and the bar read on it; a marker's size, place and click as today; the morph into T2 without a jump.
  Done 2026-12-22 (ADR-1390): `markerCards1938.spec.ts`, `tokenColours.test.ts`; pictures in `docs/evidence/R464/`.
- [x] R465 **Norway's name on Norway** (the user, 22 December: "Norway looks drawn on the wrong place?"): "NORWAY" lies across
  Sweden. AT: Norway's letters on Norway or its shore and Sweden's on Sweden, desk and phone; no name with more than 0.15 of
  its line on another nation's land; the names that did not stray where they were.
  Done 2026-12-22 (ADR-1391): `nameOnLand1938.spec.ts`, `nationLabels.test.ts`; pictures in `docs/evidence/R465/`.
- [x] R466 **The tags over formations are cards** (the user, 22 December: "Yes"; found at R464): AT: under 300 m/px a tag is
  the tokens' cream, a fleet's sea-blue, with its strength, name and bar in ink and reading; the picked one told apart; its
  place, size and click as today.
  Done 2026-12-22 (ADR-1392): `tagCards1938.spec.ts`; pictures in `docs/evidence/R466/`.

## Batch 82: the war-room table polished (22 December 2026; the user: "Let's do a visual polish pass keeping the idea of the new design style (i.e., cream-colored war plans)")

Every surface was opened at 1280 × 800, 390 × 844 and 844 × 390 and measured: its text on its ground, a chart's by its fill, its
rules and edges, the colours of the old plates, its typeface, what is pressed without a gap. The look stays: every box
keeps its size and place unless an item says so.

- [x] R467 **What was left of the dark plates**: the charts' axes, dates and grid are pale on cream (1.06:1), the
  time-lapse's words ink on near-black, "Playing Germany" and the title's year gold on cream (1.6:1), a neutral's
  standing in its menu 1.65:1, the Build tab's kinds in a dark well, the director's caption a dark glass. AT: in every
  state of `tableLook1938.spec.ts` (a nation played, its menu on a neutral, an ally and an enemy, the charts with
  points, the time-lapse, the caption, the alerts, the editor's flag, the title's Advanced form; three screens) no
  element wears a colour of the old plates, no text is under 4.5:1 (3:1 large), no rule or line is unseen on its ground.
  Done 2026-12-22 (ADR-1393): `tableLook1938.spec.ts` (new; red in all fifteen before); pictures in `docs/evidence/R467/`.
- [x] R468 **The time-lapse's close under the map key** (found at R467): at 1280 px the key, with its line on a
  breakthrough, lies on the rail's right end and takes the click. AT: neither on the other from 1024 to 1600 px; the ×
  pressed.
  Done 2026-12-22 (ADR-1393): on a desk of 1400 px or less the key stands over the rail; `tableLook1938.spec.ts`.
- [x] R469 **Room between what is pressed**: the editor's tools, fields and choices, History's filters and exports and the title's
  scenarios touch (0 px); an alert's buttons stand where its words end, ragged from row to row; the map key lies on the
  editor's foot. AT: 3 px or more between any two controls of a panel or a form, desk, phone and phone on its side; the
  alerts' buttons in one column at the right; every panel within the screen as today, the key on none of the editor.
  Done 2026-12-22 (ADR-1394): `tableLook1938.spec.ts` (`near`, the column, the key); pictures in docs/evidence/R469/.
- [x] R470 **One face of type**: the tabs, the ×, the nations' chips and the folded ranking's and key's names are in the
  browser's Arial or a second face. AT: every word of every state above in Barlow or Barlow Condensed; no label cut.
  Done 2026-12-22 (ADR-1394), the war cards with R471: `tableLook1938.spec.ts` (`face`).
- [x] R471 **The war cards' words in ink**: Arial, thin, a quiet war's in brown on grey. AT: Barlow, the names in ink on
  both cards; a battle's card red-washed and a quiet war's grey, its swords dim, as PLAN 7.4f35 has them; the score in the
  colour of who is ahead; the cards as high as they were; the war row's specs green.
  Done 2026-12-22 (ADR-1395): `warBannerRows1938.spec.ts`, `toBattle1938.spec.ts`; pictures in docs/evidence/R471/.
- [x] R472 **The map's small lettering**: the tags over formations and the enemy pointers are in the system's face; a
  counter's first digit touches its ball. AT: both in Barlow, loaded before they are measured; 2 px or more between a
  counter's ball and its number, its box as today.
  Done 2026-12-22 (ADR-1396): `counterBall.test.ts`; pictures in docs/evidence/R472/.
- [x] R473 **A name in the ink of the land it is on, and neutral land unprinted**: a name's ink is chosen by the nation's
  own colour, so in the air mode white names lie on cream; neutral land is the old grey. AT: in every mode that prints other
  colours than the nations' own each name is 3:1 or more on the land as printed, and names on one colour are in one ink; on
  their own colours names as they were (ADR-1073); land of no side in the modes of sides is the map's paper.
  Done 2026-12-22 (ADR-1396): `nameInkModes.test.ts`, `nameInk1938.spec.ts`; pictures in docs/evidence/R473/.
- [x] R474 **The title's cards full**: two of the three starts are half empty at 1280, the battle's Forces are cut
  ("…and an ar"), the pictures reach 2 px out of their cards, a ball's hat is cut; a phone's low pictures show the tropics, Berlin
  cut off. AT: none of these, desk and phone; no card taller.
  Done 2026-12-22 (ADR-1398): `titleCards.spec.ts`; pictures in docs/evidence/R474/.
- [x] R475 **What the accepted mockup has and the game has not** (`docs/design/war-room/game-desk.png`, `game-phone.png`): the
  dossier's name is no larger than its rows, its × a bare sign, "Take control" as plain as any button, its tabs one control in
  parts, its sheet without the ink line; the desk's key has no "Map key"; the speed is a word in gold on the rail. AT: each
  as on the mockup, desk and phone; every nation's name on one line and clear of the ×; no panel taller and no control moved.
  Done 2026-12-22 (ADR-1398): `dossierHead1938.spec.ts`; pictures in docs/evidence/R475/.
- [x] R476 **The forms' own parts**: selects, boxes and sliders are the browser's: its arrow, its grey edges and tracks, its blue
  round what the keyboard is on and behind what is picked. AT: every one of the
  title, the panels, the editor and Settings drawn in ink, paper and gold, its state read by shape as well as colour,
  its focus seen; the same size.
  Done 2026-12-22 (ADR-1398): `tableLook1938.spec.ts` (`form`); pictures in docs/evidence/R476/.
- [x] R477 **A chart's dates on a short span**: five ticks within a month all read "January 1938". AT: ticks under a month apart
  give the day; the five stay, none on another.
  Done 2026-12-22 (ADR-1398): `charts1938.spec.ts`; under 440 px of width the five are three (R484).
- [x] R478 **The tilt's spec under load** (found at R467's runs): `tableTilt1938` lets the game run until the news has a "more",
  pauses it and then opens it; with eight workers the news had gone in between, and it waited out its four minutes. AT:
  the world stepped by hand to news that stays; green six times over at eight workers. Done 2026-12-22: 24 passed.
- [x] R479 **The folded ranking an empty card** (found at R469): folded to its name on a phone it keeps the open one's 15 rem, a
  white box over the map. AT: as wide as its name; the ranking opened as before. Done 2026-12-22: `tableLook1938.spec.ts`.
- [x] R480 **The replay's cue read before it goes** (found at R469's runs): `starts` reads the cue of "Watch history" after waits
  of up to 50 s, and the cue goes by itself after 30. AT: read first; the rest of the test as it was. Done 2026-12-22.
- [x] R481 **A swatch's edge cut on a phone** (found at R471): the closed war row clips each side at its box, and the ink edge
  about its swatch was cut off at the left. AT: whole on both phone sizes, the cards as wide. Done 2026-12-22:
  `warBannerRows1938.spec.ts`.
- [x] R482 **The atolls' test on the printed sea** (found at R472's runs; red on the commit before too): `coast1938` asks each
  atoll's land to be 40 from the sea's colour, a figure of the navy sea; Japan's cream is 33 from the printed one once the
  land's shades are in (43 before), plain to the eye with the ink of its coast. AT: at the far zoom twice as far from the sea's
  colour as the sea itself varies (12), with the ink of a coast about it, both red on open sea; the near zooms as they
  were. Done 2026-12-22: `coast1938.spec.ts`.
- [x] R483 **Settings alone on a phone's second row** (found at R475): on a phone on its side the bar breaks by the length of the
  map mode's name, so Settings stands alone under the row in one mode, and with the date in another. AT: the two on one row
  in every mode, their order kept, the bar no higher in one mode than in another.
  Done 2026-12-22: `dossierHead1938.spec.ts`.
- [x] R484 **The chart's words on a phone** (found at R477): the chart is one drawing of 520 units scaled to its panel, so its figures
  and dates are 6 px high on a phone and 5 on its side. AT: 10 px or more as shown on the three screens, no date on
  another, each its own; the chart as large as today.
  Done 2026-12-22 (ADR-1398): `charts1938.spec.ts`; pictures in docs/evidence/R484/.
- [x] R485 **A group's name on the row before it** (found at the last look): the Economy tab's "Expenses a month, on" stands against
  the row over it, where every other group has its room. AT: no group's name with less than 3 px over it, any panel or tab.
  Done 2026-12-22 (the rule of ADR-768's): `tableLook1938.spec.ts` (`near`).
- [x] R486 **A nation just taken let go again for a moment** (found at the whole suite's run: `contextLost1938`'s first, red 6 to 9 of
  24 at six browsers, 0 of 24 on `release-2026-12-18`): the page says who is played at once; statistics the worker had built before
  it heard came after, up to 0.8 s on a loaded machine, said no one, and what was selected since was dropped. The race is older
  than this cycle (a scratch spec that waits for it: red 1 of 12 on the release, 5 of 12 on f99c137e) and became common in it.
  AT: statistics from before the taking or the release change nothing, those after it have the last word; `contextLost1938`'s first
  green 24 of 24 at six browsers. Done 2026-12-22 (ADR-1397): `playerTaken1938.test.ts`, `contextLost1938.spec.ts`.
- [x] R487 **Settings' scroll bar and its corner** (found, as the five after it, at the last look over every surface): its bar is the
  dark plates' gold still, and the room kept for it puts its × 10 px further in than the other panels'. AT: the table's own bar
  (ADR-764); the × of History, Relations, Settings and the editor as far from their corners, on the three screens.
  Done 2026-12-22: `tableLook1938.spec.ts`.
- [x] R488 **A file's button in small print**: "Choose File" and its words are 0.85 of those beside them, 9 px on a phone. AT: as large as
  the words of their row, each on its row. Done 2026-12-22 (ADR-1398): `tableLook1938.spec.ts` (`form`).
- [x] R489 **The sea battle's date**: its card says "1938-06-01" where the land battle's says "15 Nov 1938". AT: the two alike.
  Done 2026-12-22: `dioramaSea.test.ts`.
- [x] R490 **Lists and fields in their row's words**: those of the editor, History, Relations, the ranking, the charts and the bomb's
  size on God Mode's bar are in the browser's 13.3 px whatever the interface's size, over the 10.9 px about them on a phone and
  under the 14.7 of a large one. AT: each in its row's size, its box that of Settings' and God Mode's.
  Done 2026-12-22 (ADR-1398): `tableLook1938.spec.ts` (`form`); pictures in docs/evidence/R490/.
- [x] R491 **The sea battle's "?" lit**: on a phone the land battle's is gold while its hint stands, the sea's never. AT: both.
  Done 2026-12-22: `dioramaHint.spec.ts`.
- [x] R492 **The fleet's notice on a phone**: its words have 105 px beside its three buttons and run to five lines, on its side to
  three at 844 × 390 and eight at 667 × 375. AT: two lines on every phone, the card no taller; upright the words over the buttons,
  as an alert with a stamp has them; on its side clear of the folded map key at its widest.
  Done 2026-12-22 (ADR-1398): `tableLook1938.spec.ts`; pictures in docs/evidence/R492/.

## Batch 83: two older flaws (22 December 2026; the user: "Fix the two older flaws")

The last two of "Found, for the user to pick", met in Batch 82, and one of a test's own (R495), met in their runs.

- [x] R493 **The Terrain mode's key names the grounds**: it says "Terrain types" and stops, where every other mode's lists its colours;
  since the first release. AT: each ground the map has, by name, beside the colour the map prints it in; a ground painted in the
  editor comes to it; no taller than Diplomacy's key, whole and clear of what stands beside it on a desk, a narrow desk and both
  ways of a phone.
  Done 2026-12-22 (ADR-1399): `terrainKey1938.spec.ts`, `grounds.test.ts`; pictures in docs/evidence/R493/.
- [x] R494 **The clock clear of what stands beside it**: the open editor covers the date's end and "Paused" (112 px of 136 at 1024) in a
  window under 1,304 px, and in a wider one on the replay, whose clock names its next event, or with a larger interface; since the
  clock came to the top's middle, `release-2026-11-17`. The same cause: the ranking on its end in a narrow window (12 px at 820; 106
  on the replay at 1366 and 130 %) and the name plate while a nation of a long name is played (30 px at 1024). AT: the three clear
  of the clock from 620 to 1920 px, at 100 and 130 %, in a game and on the replay; each at the top as before where there is room; the
  ranking, now lower, not on the map key in any mode (the seas' key lay on it before: 71 px at 1366 × 650).
  Done 2026-12-22 (ADR-1399): `clockRoom1938.spec.ts`; pictures in docs/evidence/R494/.
- [x] R495 **The panels' cover measured at rest** (found at R494's runs; nothing a player sees): `chromeCover1938` at 1280 × 800 now and
  then reads 8.1 to 8.4 % of a bar of 8, for it measures the war's cards while they come to lie (ADR-1385's turn: a turned card's
  box is larger); 7.80 at rest, on this build as on the one before. AT: the measure waits for the cards, the bar as it is.
  Done 2026-12-22 (ADR-1399): `chromeCover1938.spec.ts`, 7.80 in twelve of twelve.

## Batch 84: critic run 102 (focused, on 51bf97b4)

One blocking issue; every score at its bar (`performance` 7 from 8, `uiUxPolish` 7, the rest 8). The run is for the release the user
asked for on 23 December 2026 ("let's do a release"). Blocking first, then its non-blocking issues, then the critic again.

- [x] R496 **A phone's More button is not lit while something in its drawer is on** (R102-B1, blocking; uiUxPolish). ADR-1373 says it is;
  R447 set the class and no rule was ever written for it (`git log -S`: none was taken out, so no fix broke another). AT:
  `critic/scripts/c102_lit.mjs 393 659`: the three lit rows' `pixels` other than the control's; a spec that reads the look, red before.
  Done (ADR-1400): the gold of the bar's other switches; `phoneBarRow1938` reads the look (red before). `c102_lit.mjs`: the lit rows' `pixels` are
  others than the control's.
- [x] R497 **The map stands still for 0.2 s each time a capital moves** (R102-N4; performance): the roads of R440c are made again whole
  at every message of the cities. AT: a capital moved or restored makes no net again; a town added, moved or taken away does (a unit
  or browser test, red before); `c102_hitch.mjs 7019` at Max: no long run under `placeCities`.
  Done (ADR-1400): the net is kept while the towns and the coast are the same (`RoadNet`); `roads.test.ts`, and `roads1938` with a capital moved
  in the game (red before). `c102_hitch.mjs` on 7019's save at Max: no frame over 70 ms at 14,000 and 600 m/px (7 at each).
- [x] R498 **On a desk, 40 to 55 frames a second from 5,000 to 600 m/px, where `13ca12af` has 60** (R102-N5; performance). AT: the
  critic's case (`FRESH=1100.2311,267.4273 ZOOMS=5000,3000,600 LV=3 SECS=5 c102_hitch.mjs 99`, 2560 x 1305, the RTX): 58 or more at each.
  Done (ADR-1400): two causes, found by builds between the two: R457's turned counters (3,000 m/px) and R440c's roads (600). 60.1 at
  5,000, 3,000 and 600 (40 to 55 before). `counterPictures1938` (red before). 1,200 m/px is `13ca12af`'s own 45: on the Found list.
- [x] R499 **A lone hero's battle leaves an empty field** (R102-N2; uiUxPolish, tanks): the auto-battle drives the unit off and by 15 s
  none of the player's is in view. AT: `c102_heroFight.mjs 101421 393 852 touch GER 50` and at the desk: the player's in view, or a mark
  at the view's edge that says where; a spec, red before.
  Done (ADR-1400): the camera left to itself goes after the last of them (`CameraRig.follow`); `dioramaFollow` (red before upright). In the
  critic's battle at 393 x 852 the Maus is in view throughout, where it left it after some 13 s.
- [x] R500 **The end of a battle from the game names Rematch and New battle, which it has not** (R102-N3; uiUxPolish). AT: the hint names
  the buttons that are there, on land and at sea (a spec, red before).
  Done: the hint names Accept result and Retry; `dioramaLink1938` (red before). At sea the hint names no button of the end.
- Carried, no item: the small balls of a big battle's opening on an upright phone (the whole line in view is the user's rule, ADR-1310); a
  phone on its side keeps its two rows of bar (ADR-1373); 30041's `slowClick` (the watch list); the classic Maus at 60 m/px (R96-N4);
  the panels' small controls on phones; "god-tools not closed by its own button".

Design objections and ideas (ADR-843): put to the user, none taken unasked.
- A battle by hand destroys what the game would only bruise (the user's rule is that the hand beats the game); the settled view
  without the enemy (ADR-1310); the pancake and the Halve are one tap (Undo takes them back).
- Total War's mark for a unit out of view: with R499. Hearts of Iron's edge on a folded menu: with R496.

## Batch 85: critic run 103 (focused, on 7e61c2a1), before the release

No blocking issue and every score at its bar: the run is the release check (PROMPT.md, RELEASES 3). Its non-blocking issues, with no
critic run after them.

- [x] R501 **Small controls on phones** (uiUxPolish, seven runs): the war chip's swords 8 x 19 px, the editor's tools, Take control and
  Release control 19 high, History's and Settings' fields 19 to 21, the map mode's rows 20. AT: `c96_uiWalk.mjs 393 659 touch a` and
  `734 343 touch a`: nothing that is pressed under 24 px high in `small`; a spec, red before; nothing clipped or outside.
  Done (ADR-1401): 28 px, as the panels' x, 24 on its side (the swords 14 wide at 365 px or less: ADR-1401); the cards, the rows and the wars' names as they were; the map modes in two columns on a phone on
  its side. The nation's name, its stamps, the nation played, the air wings' and the Build tab's kinds too. `phoneSmall1938` (red before) opens
  each: nothing under 24 px at its two sizes.
- [x] R502 **A battle by hand can stand still for good and nothing says so** (R103-N2; uiUxPolish, tanks). AT: a battle in which no one
  marches and next to nothing is lost for some minutes of its clock says so and names Auto and End battle, and on a phone the fold shows
  them; a battle that goes on never says it (a spec and a unit test, red before).
  Done (ADR-1401): two minutes of the clock in which no ball and no 4 % of a side is lost, and on while that holds (`standstill.ts`): the hint says so, and a phone's strip
  has Auto and End battle. `dioramaStandstill` (unit and browser).
- [x] R503 **"Germany made peace with Luxembourg" under VICTORY, over "Luxembourg was annexed by Germany"** (R103-N4; diplomacyWarDepth).
  AT: the card of a war of the player's that ended in an annexation says who annexed whom (a test, red before); other peaces as they are.
  Done (ADR-1401): the alert is the annexation, stamped as the peace was, by the ticker's own rule; the loser's end is that one alert.
  `playerAlert.test.ts` (red before).
- [x] R504 **A stop of some 0.2 s now and then at Max, none of it the page's own code** (R103-N1; performance). AT: a browser's trace of
  `c102_hitch.mjs` on 7019's save at Max that names what holds the frame; mended if it is the game's, else the finding written here.
  Done (ADR-1401): the autosave, compressed in one go on the page's thread once a minute. In pieces of 64 KB: the longest frame of a save of
  7019's 20-year world 21 to 25 ms, where it was 147 to 182 (six saves, twice, each build). One stop of 138 ms left in 72 s of trace, in the
  GPU process as it drew a canvas: seen once, not looked into.
- Carried, no item: coasts in steps at 600 m/px and lakes on a phone (R103-N3): the mask's own 2.5 km (ADR-1365; a finer mask is the
  user's to pick, Found list); 52 to 54 frames a second under the wheel; and those carried from run 102 (Batch 84), but the small controls.

Design objections and ideas (ADR-843): run 102's three, put to the user again, none taken unasked. Company of Heroes' stalemate: with R502.
Civilization's annexation as one event: with R503.

## Batch 86: the release check's hours (23 December 2026; the user, asked whether to do the two after the release: "Yes, after the release")

After the release of batches 79 to 85, not before it. The check of 23 December took 5 h 10 min: units 35 min, the sweep tests 48, the browser
suite 78, the clock's 38, and the files with a red run again alone some 1 h 45.

- [ ] R505 **A red is run again alone, not its whole file** (`tools/gate/`). One red of `soundRender` had its 28 tests run again, 32 min. AT: a red
  test's second run is that test (and what its file needs before it), in units and in the browser; a lost worker, a test that did not run and
  an error outside the tests are red as now (ADR-1159, ADR-1160); a fixture for each; no test runs less often in its first run.
- [ ] R506 **Why the browser suite takes 78 min** (some 9 in November, 52 on 18 December). AT: measured, each share by itself: the tests added,
  the cores Windows gives (`cores.ts`, R328), what else the machine runs, the pages' own start; the largest mended if it is ours, else written
  here. No test dropped and none weakened.

## Found, for the user to pick (ADR-1191 (2))

Flaws found in passing that this cycle did not cause: one entry each, no box, with what a player sees, since which
release, and its cost as guessed. Not a batch: "continue" takes none and the critic does not wait on them. The list is
put to the user with the message after a critic run, and again at the stop after the tag; the loop does not wait for the
answer. An entry goes into a batch, with its box, only when the user says. Those parked since ADR-1170 went into
Batch 63 (ADR-1192); seven of 8 December 2026 into Batch 68 (ADR-1228); all ten of 9 December 2026 into
Batch 70 (ADR-1232); the two after it into Batch 71 (ADR-1240); the three after critic run 98 into Batch 74
(ADR-1299); the six after critic run 100 and the release into Batch 77 (ADR-1320); the two of the polish pass into
Batch 83 (ADR-1399).

- **Three browser tests red once beside the others at 8 workers, green alone** (found at R391, ADR-1327; nothing a
  player sees): `editorDrag1938` (the territory brush on a left-drag), `godMove1938` (Set down on a desk) and
  `touchMenu1938` (Diplomacy then a tap on Poland), in the one run of the suite without the clock's specs. One
  sighting each: not yet the clock's by the list's rule. Cost as guessed: an hour each to find what they wait on.
  `editorDrag1938` is found and fixed (R415, ADR-1342: the worker's labels). `godMove1938` (desk) and
  `touchMenu1938` fail at 8 workers and 6 repeats with that fix and without it (13 of 60): their own causes.
  Both found and fixed (R417, ADR-1344). `battleClouds1938` (a count of elements at 393 × 852, two sightings) is
  found and fixed (R420, ADR-1347). Left: `morphRatio1938`, red once at a ratio of 1.5 in the gate's run of the whole
  suite at R391 and never since: 64 of 64 at 8 workers alone and beside four heavy specs, 0 pixels differing each
  time. Its measure is two pictures drawn in one act of the page, which load cannot part; what was red is not known
  (the run's report is gone). Cost as guessed: nothing to do until it is seen again with its message.

- **The release check's once-reds of 18 December** (`check:review` on 25b6e34b, green; nothing a player sees). Unit:
  fifteen tests of ten files timed out together at 90 s beside the others and were green alone (`dioramaBattle`,
  `efficiency`, `peaceWhy`, `scenario1938`, `snapshot-perf`, `strategicAi`, `territory`, and the three
  `worldInvariants` files); `aiSweep1` and `aiSweep2` timed out at 900 s in the sweep step, green alone. Browser:
  `editorDrag1938` again (its second sighting), and in the clock's project `nationEnded1938` (the screen 5,981 ms
  after the pause against 1,000). Cost as guessed: an hour to see whether the unit step had the cores to itself.
  Measured (R421, ADR-1348): it had; it is the crowd of 16 workers on 8 cores (at 8 workers one test at the limit
  for 15, the suite two minutes longer), and the run again alone settles them. `nationEnded1938` is found and fixed
  (R427, ADR-1354), the sweep's two measured and given room (R428, ADR-1355). Nothing left of this entry.
- **Two sightings of 19 December, after R428** (nothing a player sees; neither looked into). (1) `directorFights1938`,
  the replay from 1941 on a desk and a phone, stepped 10,256 and 10,715 hours for the 11,000 asked in the one run of
  the clock's project two at a time after R427 (70 of 72); 11,507 and 11,510 run again alone straight after, 11,474
  and 11,475 in the same project's run that morning. No tick of a watched replay stops the run, so R427's order
  is not on its path; what held the machine then is not known. (2) `nationEnded1938` at 8 workers beside
  `battleClouds1938`, `morphRatio1938` and `godPancake1938` (a crowd the gate never makes of the clock's specs):
  3 of 20 red, none R427's measure (no tick in the 3 s after Watch on; the loaded game's test out of its 150 s).
  R427's 48 of 48 at 8 workers is the spec alone. Cost as guessed: nothing until seen again at the gate's two at a
  time.
  (1) seen again on 21 December, found and fixed (R462, ADR-1389): the worker's own work, on no path of a tick.
- **Fourteen unit files red in the gate's crowded run of R429, green alone** (19 December; nothing a player sees;
  not looked into). The gate's third run on R429 (green): `worldInvariants*` (six files), `peaceWhy`, `efficiency`,
  `strategicAi`, `dioramaBattle` (10 of 96), `territory`, `workerLabels`, `scenario1938`; fifteen timeouts and three
  measures of time over their bar; three files in the run before it. None imports what R429 changed. The machine was
  also running a browser pane. Cost as guessed: the gate's time (each red run again alone); a look at what the
  crowded run's workers were given if it is seen on a quiet machine.
  Seen again on 22 December with nothing beside the gate (its first run on R493, stopped before the reds ran alone): fifteen
  files, these but `workerLabels`, all seven of `worldInvariants*`, `farWait1938` and `frontParts1938`; 35 timeouts and two
  measures of time over their bar in 2,757 tests, the processor at 2.5 GHz (its base is 2.2) with every thread busy.

- **On a desk the map at 1,200 m/px draws at some 45 frames a second** (found at R498, critic run 102 before it; at
  `release-2026-12-18` too): 2560 x 1305 on the RTX, a new 1938 at speed 3; 60 at 3,000 and at 600. What a player sees:
  a little less smooth there. Critic run 103 read 60 there, come to it from farther
  out; opened at it, 44 and 45 on 23 December. Not looked into. Cost as guessed: an hour or two, by the way R498 went.
- **`battleAgain1938` red once at 6 workers beside 75 specs** (23 December, R496 to R500's runs; nothing a player sees): at 1600 x 900
  its second press came after the map had risen, which is what the test needs and not what it judges; 8 of 8 at 2 workers.
  Cost as guessed: half an hour, the press timed in the page.
- **Coasts drawn in small steps close in** (critic run 103, R103-N3; since the coasts were drawn from the fine mask, before this cycle):
  at 600 m/px on a desk some four pixels a step, beside borders that are curves. The line is as smooth as a mask of 2.5 km lets it be
  (R438, ADR-1365). Cost as guessed: a day, for a finer mask: the map's data, its download and what the sim stands on it.

## Released

- `release-2026-11-03b` (2026-11-03): R0a–R0i and Batch 1 (R1–R5, R7–R15), in CHANGELOG.md for
  players; the items with their evidence in `docs/history/ROADMAP-release-2026-11-03b.md`.
- `release-2026-11-10` (2026-11-10): Later (R6, R16–R44) and Batches 3–13 (R34–R58), and R61a of the release
  checks, in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-11-10.md`.
- `release-2026-11-11` (2026-11-11): Batches 14–16 (R59, R60, R61a's follow-ups, R62 the historical track, R63, R64), in
  CHANGELOG.md for players; the items with their evidence in `docs/history/ROADMAP-release-2026-11-11.md`.
- `release-2026-11-13` (2026-11-13): Batches 17–23 (R65–R79: armies on the replay's fronts, Cold War blocs, a start from any
  year, the replay to 1975, a faster tick, runs 63–67's findings, the gate on the GPU), in CHANGELOG.md for players; the
  items with their evidence in `docs/history/ROADMAP-release-2026-11-13.md`.
- `release-2026-11-15` (2026-11-15): Batches 24–31 (R80–R88: the replay to 1991, run 67's "not 9" items, the year's
  card, runs 68–72's findings, the release checks), in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-11-15.md`.
- `release-2026-11-17` (2026-11-17): Batches 32–42 (R89–R137: the map's look, a war's opening and its fronts, the review
  of the game's pictures, runs 73–75's findings), in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-11-17.md`.
- `release-2026-11-19` (2026-11-19): Batches 43–53 (R138–R199: the director, the borders' time-lapse, History's rows to their place,
  the sea lift, the phone's layouts and war row, runs 76–85's findings; the first release on one focused run,
  ADR-1138), in CHANGELOG.md for players; the items with their evidence in `docs/history/ROADMAP-release-2026-11-19.md`.
- `release-2026-11-20` (2026-11-20): Batches 54–59 (R200–R224: the narrow desk's legend and war row, the phones' bars, the long step's
  world, the peace line of few nations and its reasons in History, wars only where an army stands or a lift carries it,
  a massing's army that finds a way, runs 86–91's findings), in CHANGELOG.md for players; the items with their evidence
  in `docs/history/ROADMAP-release-2026-11-20.md`.
- `release-2026-11-30` (2026-11-30): Batches 60–63 (R225–R275: speed with no rule changed, the user's reports of 27 November on, the replay's
  closed borders, its manned Eastern Front and its fed armies, strangers fed in every world, runs 92–95's findings), in CHANGELOG.md
  for players; the items with their evidence in `docs/history/ROADMAP-release-2026-11-30.md`.
- `release-2026-12-09` (2026-12-09): Batches 64–69 (R276–R334: the gate's disk tests, fun and accessible (three
  starts, the front command, countryballs on the title, heroes as their vehicles), sound and music made in code, its
  second pass, the flaws found, run 96's findings), in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-12-09.md`.
- `release-2026-12-17` (2026-12-17): Batches 70–76 (R335–R392 but R391: the Found lists of 9 and 15 December, a phone's pinch and
  frames, heroes on their units, the battle diorama fought by hand on land and at sea and its redesign for phones, runs
  97–100's findings, the release checks), in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-12-17.md`.
- `release-2026-12-18` (2026-12-18): Batches 77 and 78 (R391, R393–R410: a phone's panel folded at the map's tap, the map and
  the battle handed over at one ball's width under clouds, the diorama by touch, the release check's reach and the
  clock's own project, run 101's findings), in CHANGELOG.md for players; the items with their evidence in
  `docs/history/ROADMAP-release-2026-12-18.md`.
