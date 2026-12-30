# PROGRESS (append-only)

> The log before the last release tag is in `docs/history/`: `PROGRESS-<YYYY-MM>.md` (October) and
> `PROGRESS-<release tag>.md` from November on (ADR-805, ADR-918). Search them; they are not read. The last
> entry before this file: `release-2026-12-23`.

## 2026-12-24 · R505: a red test is run again, not its whole file (ADR-1402)
- R505 (ADR-1402): the gate's second run of a red test is that test by itself in the browser (Playwright's `--test-list`),
  and with the tests before it in its file for the units and the sweep; a file red as a whole in full, as before. Where the
  picked test turns out not to have run, the whole file is. By hand: `gateReview.test.ts` and `gate.test.ts`; the list of
  all 977 browser tests given back to Playwright by name finds 977.

## 2026-12-24 · R506: why the browser suite takes over an hour; six pages at once and no film (ADR-1403)
- R506 (ADR-1403): the laptop the repo moved to on 12 December is most of it (34 s of a worker a test for the desktop's 12), the 169 tests
  added since 18 December the rest. Six workers for eight on 16 threads and no film in the trace: 5 % off a sample run old, new, new, old;
  the whole suite not shown quicker (1.1 h before and after).
- The gate whole, as the config changed: 207 unit tests, 905 browser tests green at the first run, the clock's 69 of 72, the other three
  (`soundBattle1938` one, `soundRender` two) green alone in 7.6 min, each run again by itself (R505's first use).

## 2026-12-24 · Batch 87 filed (the user); R507: the sound tests' samples handed over packed
- The user, asked about reducing or consolidating the tests: "Yes, make all three, drop seeds too, and let's see what we can do about opening
  the game faster". R507 to R510.
- R507: `soundRender.spec.ts` has its samples from the page as base64 of 32-bit samples, not as numbers in text (`rendered`; its 60 calls
  rewritten by a script over the syntax tree). By hand: the file on the clock's project, 29 passed in 7.2 min (31.4 min of tests before);
  its 191 printed measures compared with the gate's log of 24 December: the same to the last digit.

## 2026-12-24 · R508: the historical track's five other seeds run on GitHub alone (ADR-1404)
- R508 (ADR-1404, the user's decision): `vitest.sweep.config.ts` leaves them out, `vitest.seeds.config.ts` has them, `nightly.yml` runs
  each sweep test in one of five parts. By hand: `gate.test.ts` (a new test, and red on three breaks made for it); the release's
  command on the nightly of 24 December (b5bad90e): five green files, no warning.

## 2026-12-24 · R509: one run a world for the world-rule tests, the unit tests at half the threads (ADR-1405)
- R509 (ADR-1405, the user's choice): the seven `worldInvariants*` files are four, each world run once with every rule set on it (15 runs, 3,050 days,
  for 49 and 9,170); `vitest.config.ts` asks for a worker to two threads, but on GitHub. By hand: every world, length and rule set the 49
  asked for, written down by a hook as they ran, is in the 15; two breaks made in the sim (a strike's warhead not spent, a desertion left
  out) are both told.
- The gate whole, twice. The first was red at its last step, `snapshot-perf` at 2.09 ms for 2: a build and browser tests of mine ran beside
  it. The second, the machine left alone: 2,335 s and three files red (`dioramaBattle` out of its 90 s, `scenario1938` and `territory` over
  their time), the same three as in the first, green alone in a minute; the pin where it was.
- The advisor did not answer for R508 nor R509 (asked three times, timed out each time); the two went without it.

## 2026-12-25 · R510: the game opens in a third of the time (ADR-1406)
- R510 (ADR-1406, the user's "let's see what we can do about opening the game faster"). The world is asked for before the page makes its
  view; WebGL programs compile while the page goes on (`LateProgram`); the first picture, names and figures go out before the map's
  caches are made; the title fetches a game's files ahead (3.4 MB, not for who saves data); the provinces' raster is shipped (`npm run data -- --provinces`); the map
  is built with less work to the same bytes (`mapBuildPlain.test.ts` keeps the plain ways).
- By hand: before and after in turns, 7 pages alone and 18 at six at once, a new browser's first page, a continued game, a network simulated; each part of the
  map's build by its hash; the build under `/Warism/` as GitHub Pages serves it; the dev server; the edited terrain after Continue in both builds. Breaks made on
  purpose, each told: the hold left out, a running start's clock not waiting, two steps of the lanes' search changed over. Browser specs by name: openGame (new),
  worldBuilding1938, autosave1938, starts, title, contextLost1938, scenarioEditor1938, randomWorld, sound1938.
- Budgets: the tick 4.43 → 4.48 ms over 1938's first year (same hash), bench G 135 → 139 fps at T0 and 61 → 59 at T2: no change.
- A read-only review by an agent told six flaws, all mended before the gate: the terrain and the kept game (ROADMAP), a running game behind "Building the
  world…", an old list of files in a browser's cache, equal ways taken in another order, a lost context's error. The first mend of the running game
  kept the worker from its first turn (`openGame` red): as the advisor had it, speed and pause go out at once and the run alone waits.
- A departure from ADR-1191: the terrain and the kept game are flaws older than this cycle, so the user's to pick from ROADMAP's list. They are mended
  here all the same, as they stand in what the item wrote anew (which layers go out with the first picture; what a save does while a world waits to be
  replaced), and the user is told of both.
- The gate's first run was red (3,399 of 3,401 units), on two of the repo's own rules: a loop whose stack's size a closure wrote (`labelComponents`, ADR-1143; written anew, the same
  bytes at the same speed) and `serverOpening1938.test.ts` on no list of the tests that read the disk (R276; named).
- `npm run check:review` on the tree so mended, 2 h 6 min, green: units 28.7 min (`snapshot-perf` once at 2.22 ms for 2, green alone), the sweep step 28.0 (48 on
  23 December, 38 by R508's model), 908 browser tests in 47.2, the clock's 73 in 20.7 (40 on 24 December, before R507), no browser test run again.
- `npm run check` on the final tree: green in 29 min, the 3,401 units at their first run (27.0 min), the pin where it was, the two browser specs changed. The
  advisor, asked again before it, found a line of SPEC.md that `specRefs.test.ts` would have refused; mended first.

## 2026-12-25 · R508's first night in its new parts; R510 on the live site
- The nightly of 25 December (run 51769983572, on ab530c43), the first with R508's parts: its sixteen jobs green in 51 min (61 the night before). The
  release's command shows `historyTrack1938hSeed1` to `Seed5`, the five green (31 min each for the first three, 18 for the last two), and no
  `WARNING historyTrack`.
- One of its 3,402 unit tests was red in the crowd and green alone: `snapshot-perf`, 2.23 ms for 2, then 1.36 (1.63 to 1.87 in the crowd the four nights
  before). As it was R510's first night, the versions before and after R510 were timed alone in turns, eight runs each: 1.49 ms and 1.44, and
  the test's first full picture 952 and 628. Not R510's; on the watch list with the two reds of the days before.
- R510 on the live site, the version before it and then it, a quarter of an hour apart, a new browser each time, medians of three: straight to a game 6.6 → 1.8 s
  (the first try of each 23.6 and 4.7), by way of the title (6 s on it) 6.4 → 1.3, a game continued 3.4 → 1.3 (saved and continued at the same
  hour, the same world), the same address again in the same browser 3.1 → 2.2 (1.0 where the first page had been left alone for 6 s). No
  error on the page, and the seven files the title fetches ahead are all found.
- Two looks more at that night, asked for by the advisor. Its five parts ran the 23 files of `tests/sweep/`, each once (14, 3, 1, 3 and 2). And a warning would have
  been seen: `warnTrack` given a made-up broken line, under `vitest.seeds.config.ts` and with GitHub's environment, prints it where the
  release's command finds it.

## 2026-12-25 · R511: a kept game goes on in half the time (ADR-1407)
- R511 (ADR-1407, the user's "Speed up Continue"). A saved world to come is loaded into the map alone (`mapWorld1938`, `Sim.blank`) and no more over a new world; no
  copy, no hash nobody reads; the grid, its graph (`Nav`) and the sea's zones wait until something asks. The page's copy of the map's layers takes the cities
  sent after them (`simClient`), as a continued game's map now comes without any.
- By hand: Continue before and after in turns (two rounds of a new browser each: day 2, day 32, the replay from 1950, nothing kept), the message times of both builds, the same
  world each time by its hash; kept games loaded both ways and played a day on (`7019` a year in, `99` half a year, `1938` two, `11` three, the replay's 1941, 1946, 1962).
  Breaks made on purpose, each told by a test: the islets left off, no track bound, the port reach left out, the world let go of before the load had succeeded, `begin`
  without the new world, no figures after the lanes, the cities not sent again, no holders after the zones, blank still after a load.
- The advisor was asked twice before the gate and timed out both times. A read-only review by an agent stood in for it, beside the gate's first run, and found one flaw; that run was
  stopped (222 unit files in, none red), the flaw mended with a test that was red first, and the gate begun again. In a world of two or three realms at peace, or where something asked for the seas between two messages, nobody was told who has a port while the game stood paused
  (the figures went again only where the seas were not made; they do now whenever the last ones lacked it). It also found that a random world held for a saved game still sent its
  own cities with the map (as before this item, and unseen): none does now.
- Browser specs by name, 171 tests: openGame (the continued game's hash, cities and shipyards new in it), autosave1938, starts, title, contextLost1938, scenarioEditor1938, scenarioFile1938,
  randomWorld, worldBuilding1938, buildFleet1938, replayYear1938h, loadedWorld1938, loadedEffects1938, seaControl1938, airControl1938, worker, player1938, seaLegend1938,
  landingsBarPanel1938, roads1938; airDemo1938, airMapRead1938, airOrders1938, burstCounter1938, clockRoom1938, formationPanel1938, godUndoPicture1938, navalDemo1938,
  newsForPlayer1938, nuclearPower1938, tableLook1938, titleBalls, warBannerRows1938, workerNodeGrowth1938; sound1938, nationEnded1938, flash1938.
- Budgets: the tick over 1938's first year, two runs each in turns, 4.39 ms before and 4.40 now, the same hash.
- What is left of a Continue's 0.7 s is mostly the page's own: its cities and roads 0.11 s, the land's picture 0.10, the first drawing 0.09, the first snapshot 0.06. Not this item's.
- `npm run check` on the final tree: green in 34 min 40 s, the 3,417 units at their first run, the pin where it was, openGame's three browser tests.

## 2026-12-25 · R511 on the live site
- The version before it and then it (deployed 12:18, a quarter of an hour apart), a new browser each round, medians: a game continued 1.38 → 0.73 s (six each; 0.68 to 0.85), the
  replay from 1950 1.48 → 0.88 (two each), a new game by way of the title 1.51 → 1.52. With who has a port, the last thing to come, 1.38 → 1.41. Every continued game the one saved, by its
  hash; no error on the page, no file missing. A month-old game continued there was looked at: borders, cities, armies, wars and news in their place.

## 2026-12-27 · Batch 89 filed: the user's picks (R512 to R517)
- The user, given what could come next: "Let's add All of these except release to roadmap." Six items: the site's http address, a puppet stronger than its master, the map at 1,200 m/px,
  the coasts close in, and two tests that were red at times. The Found list's three of 23 December are among them and off it. No code changed.

## 2026-12-27 · R518: a scenario carries its own data (Batch 90, Europe in 1848)
- The user, asked whether to start in 1848 or in 1805: "Let's start in 1848 with the revolutions." Batch 90 filed for it, before Batch 89: R518 to R525.
- Some twenty places of the sim and its worker read 1938's units, upkeep, build list, nation table and towns by name, whatever the scenario. `contentOf(scenario)` (`src/sim/content.ts`) gives
  them now, `rules.ts` builds a scenario's rules from its files, and the sim takes its systems' purse and build list from it (ADR-1408). No `_1938` is left in `src/worker/` nor in the systems of `sim.ts`.
- `scenarioContent.test.ts` (new, 9 tests): each scenario's rules, templates, build list and names are its own; the random and the toy world are told by 1938's units and no nation of its table.
- Not a rule changed: seed 99's pin and the replay's tests where they were. `new Sim` in Node, five runs each in turns: 438 ms against 455 before (medians).
- `npm run check`: red at its first run (the new test reads the disk and was on no list: `DISK_TESTS`), green at the second in 29 min, the pin with it. By hand the browser specs of each kind of
  world, 47 of 47: openGame (Continue), scenario1938h, replayYear1938h, randomWorld, smoke, worker, starts, title, player1938, snapshots.

## 2026-12-27 · R519: the map of 1 January 1848 (Batch 90)
- Europe with the borders of its day, on the map there is: 55 states (the small German ones each its own; eight Thuringian ones as one) and 22 peoples without a state, who have their land as core and not as
  holders (Hungary, Lombardy, Venice, Poland, Ireland, Sicily, Schleswig-Holstein). `/?scenario=1848` opens it; it is on no list yet. No armies in this part: they come with R520.
- A border of the time is always a border of provinces: `provinces.json` makes 107 new ones out of parts of the modern (`src/sim/data/redraw.ts`, 0.13 s at the size it opens at; 3.4 s as first written) and gives 334 their names of the
  time (ADR-1409). 1938's world and this one are made by one builder now (`src/sim/earthWorld.ts`).
- The table the test holds it to: each state within a tenth of its area of 1848, a quarter under 5,000 km² (`tests/fixtures/states1848.json`). Hand-drawn: no data set of historical borders has a licence this repository can take.
- Six years on three seeds with nothing else done: the first war between May and July 1851. With 1938's sort of ambitions it was 10 January 1848.
- The build's scripts: 3,941,820 bytes in 56 files, 1,165 kB packed (3,743,208 before: a second scenario's towns, provinces and names).
- `npm run check`: 3,455 unit tests, the pin of seed 99 and the build green at the first run; its one new browser spec red (it looked for the date in a way that found it twice on the page), mended, and all of it green at the second.

## 2026-12-27 · R520: the armies, fleets, towns and money of 1848 (Batch 90)
- Twelve kinds of formation of the time (the line, conscripts, light infantry, militia, horse, mountain bands, insurgents; squadrons of the line, of frigates, of steamers, troopships): 413 formations in 286 groups with 2.41 million
  men, 76 squadrons in 57 fleets. Each army within 15 % of its strength in Europe; no tech, aircraft, tank, submarine or bomb is in the scenario's rules (ADR-1410).
- Ten years on five seeds with every state left alone: nobody bankrupt, no war, 55 states alive. Divisions of the line 127 → 174, brigades 59 → 60, ships of the line 32 → 47, frigates 23 → 62, steamers 14 → 23 squadrons; nothing else built.
- By themselves in those years Egypt leaves its overlord in 1857.2, Wallachia 1857.8, Moldavia 1858.2, Serbia 1858.8 and Luxembourg 1859.8; Norway and Tunis have not by 1860.
- Left to their own wars for five years on nine seeds: the first in May 1851 at the soonest (France on Spain, Russia on Prussia), Britain with 23.2 % of the world's income at the most (a quarter makes a coalition).
- Gold is hoarded in peace, as in 1938: Britain 89,000, France 112,000, Austria 75,000, Russia 55,000 and Prussia 41,000 after five years. For R523 to look at.
- `npm run check`: green at its first run in 35 min, the pin of seed 99 where it was.

## 2026-12-27 · R521: the revolutions (Batch 90)
- 23 risings (`data/scenarios/1848/risings.json`, `src/sim/risings.ts`, ADR-1411): peoples who come back on their land, governments that fall to a year of disorder or a republic, vassals who break away; who comes to help them and for how
  long. The seed draws which come, when, and how many answer the call; what comes of them is fought out. Nothing of it is saved: it is a function of the file and the seed.
- Ten seeds at S to 1860, every rule of theirs checked on every day (`tools/diag/risings.ts`): 0 broken. First rising 12 to 14 January 1848; 12, 14, 10, 17, 14, 16, 16, 15, 15 and 15 of them by 1850. In May 1850 Hungary free on seeds
  1, 2, 3, 4, 10, gone on 6, 7, 8, 9, not risen on 5; Lombardy free on 3, Sardinia's on 10, cut down on 1, gone on 2, 4, 6, 7, 8, not risen on 5 and 9. Austria's land in 1860: 29, 23, 26, 28, 61, 173, 104, 105, 58, 20 % of what it had.
- What playing it found and mended before it was called done: helpers who annexed half of Germany for sending a brigade, a ruler who signed on the day the helpers went home, Vienna rising twice in three days, an army thrown at one front while the
  rest of the empire went, a player of Austria told that it had declared war on Lombardy.
- At L a tick costs 1.28 ms on average over 500 days (median 0.45, p99 6.50); the hour a people rises 0.1 to 0.2 s.
- `npm run check`: red at its first run (`sound.test.ts`: the new headline was missing from its table of alerts and cues), green at the second in 55 min beside other runs: 3,474 unit tests, five over their time in the crowd and green run
  again alone; the pin of seed 99 where it was. By hand the 59 browser tests of 1938's ticker, alerts, history, director and sounds: green.
- Found, not of this item: a revolt at home is alerted to its leader as a declaration of war (ROADMAP "Found").

## 2026-12-27 · R522: Europe alone on the screen (Batch 90)
- 1848's page keeps to Europe: the camera stops at the edge of the part of the map the scenario names (26° west to 62° east, 28° to 72.5° north and a strip south of it for the bar at the foot), which fills the view at the least zoom. It
  opens on the middle of it (ADR-1412). 3.3 % of the land with a holder is beyond, no town and no formation.
- No map view, measure, tool, setting, trait or text of aircraft, tanks, submarines or the bomb: one line of the scenario's file (`without`), asked in one place (`src/shared/arms.ts`), held to the scenario's units by a test. The text of a
  panel that spoke of them has words without them. Research is not shown where there are no techs.
- `tests/e2e/europe1848.spec.ts`: the four edges at the least and the greatest zoom at 1400 × 800, 390 × 844 and 844 × 390, by mouse and by touch; and every panel, menu, key and tool read for words of what is not there (with the line taken out it
  finds them in each). 1938's page by hand, 219 older browser tests: green, one of them (`crowd1938`) red in the crowd and green alone.
- `npm run check`: three runs. The first red on `snapshot-perf` alone (2.92 ms against 2) while I ran browser tests beside it; three times green by itself. The second red on this item's own spec: it opened Austria's panel by a click on
  the map, where a garrison now stands and its panel came instead. The click is gone (`play=HAB` has that panel open from the start) and every check of it kept; `dioramaBattle` over its time in that crowd, green alone. The third green in 38 min: 585
  unit files, the pin of seed 99 where it was, 22 browser tests.

## 2026-12-28 · R523: decades of 1848 (Batch 90)
- Played at L, the size it opens at, the revolutions ended otherwise than at S, where R521 had tuned them: Sicily was crushed in five to nine weeks on ten seeds of ten (its shore touches Calabria's at S, and at L a train
  ferry's crossing stood at Messina), and Hungary was free on seven of nine, having sued the week the Russians came. Now a canal and a crossing have a first day, a ruler takes no suit in its first two years
  before the risen are crushed, and Palermo, Milan and Venice raise more (ADR-1413). Of ten seeds Hungary is free on four and beaten on five, Sicily holds a part of its island on three, Lombardy ends in three ways.
- The checker of war and peace, thirty years on each of ten seeds, had two lines. Prussia was at war with the Baden republic with no road there and no ships: now who comes first against a fallen government needs a way. The other was the
  checker's own: Austria annexed Venetia in the hour in which Sardinia, its overlord, declared a war by Venetia's land; it now knows who was tied to whom as the hour opened. By eye: a beaten Wallachia kept a quarter of its land, its
  neighbours had the rest; now a vassal goes back whole. With those: none broken on ten seeds of 30 years at M, nor of the other systems' rules (`tools/diag/worldInvariants.ts`, the same ten), nor of the risings' on ten seeds at L to the spring of 1850.
- The Ottoman Empire starts no war (aggression 10, not 15): each value on ten seeds for six years, it and its vassals keep the borders they had on ten of ten instead of five. Sardinia at 26 instead of 40, tried the same way, changed nothing past chance and is 40 again.
- Ten seeds of 30 years at L (`docs/sweeps/2026-12-28-sweep-1848.md`), 29 saves loaded on the way and none apart, beside six seeds of 1938 with the same code: 13.1 wars a decade among 55 states (77.2 among 80), 20 in the first
  ten years, 8.5 and 10.9 in the next two; a war in 50 to 70 % of the years (97 to 100); 41 to 59 states alive (57 to 100); the largest land, Russia's, 44 to 52 % at the most (18 to 28); land that changed hands 11 to 49 % of all in 30 years (85 to 207).
- Quieter than 1938 for good after 1850: a war going on in one day of five, and a power beaten in weeks loses half its land. That is 1938's peace on 1848's small armies; the period's own rules are not asked for yet.
- A tick at L on the quiet laptop: 0.73 ms over five years of seed 99 (budget 1.5), 1.41 in the first (2.4). A production build: Europe at the least zoom 346 frames a second (60), Lombardy at war at 200 m a pixel 436 (30); it opens in 2.9 s
  (1938 at M in 1.2 to 2.2).
- `npm run check`: green at its first run in 28 min: 586 unit files (3,495 tests), the pin of seed 99 where it was, the build; no browser spec changed.

## 2026-12-28 · R524: 1848 looks like 1848 (Batch 90)
- Looked at at every zoom, on a desk and on a phone, the armies of 1848 wore steel helmets, their horse rode half-tracks, their fleets were grey steel, and a people that rose was called after a province of this century. Now the line wears shakos,
  militia and insurgents felt hats, mountaineers fur; the cavalry rides, guns stand on two high wheels, ships go under sail or by paddle; each shot leaves a white cloud. The map, the markers, the pictures of the Build list and the
  classic look all draw it (ADR-1414). 118 provinces and eight towns have the names of their time.
- One file of plain shapes (`dress.ts`) makes both the shader's code and the canvas's strokes, so that the two cannot come apart; `dress.test.ts` holds them to it.
- `docs/evidence/R524/`: a war in Lombardy in April 1848 at eight zooms on a desk and on an upright phone, close-ups, the classic look, the sea, the Build list.
- 1938 is drawn as it was: bench G on the quiet laptop 63 frames a second with 10,752 units in view (67 on 21 December, budget 30), the GPU's part 2.71 ms (2.70), the whole world 145 (155, budget 60).
- By hand on a production build: the 64 older browser tests of how 1938's men, tanks, guns, ships, markers and counters are drawn, green.
- What only a rising puts in the field (the insurgents) no state can order any longer, its AI neither, so 1848 plays on otherwise than at R523: a year of seed 99 ends with 554 formations where it had 566.
  The three checkers again, on ten seeds each and as long as there: none broken.
- `npm run check`: green at its first run in 28 min: 587 unit files, the pin of seed 99 where it was, the build, the six browser tests of `europe1848.spec.ts`.

## 2026-12-28 · R525: 1848 on the title (Batch 90)
- Europe in 1848 is a listed scenario with a picture of its own, and has a card on the title as wide as the three starts above it: Watch (a new seed, the Director on) and Play, with six nations suggested and every other state of the day in a list
  (ADR-1415). The Advanced form has it with the others, without the looping option.
- How hard each nation is, measured as 1938's were (ADR-1211): ten seeds, six years, everyone left to their AI, at the size it opens at. France and Russia easy, Prussia medium, Sardinia hard by those figures; Denmark, whole on all ten, medium for
  the war it opens on, and Austria, whole on six, hard for its risings.
- The title's older tests by hand. On the dev server 65 green and ten red: eight of the title's balls (the test counted six on the page; it now holds the twelve of the two cards apart from each other), and two written for a production
  build only. On a production build the 27 tests of those three files green, and 50 of what opens from the title.
- Pictures in `docs/evidence/R525/`.
- The build's scripts after the whole batch: 4,013,948 bytes in 56 files, 1,188 kB packed (3,743,208 before it).
- Opening 1848 from an empty cache takes 1.6 MB to the first picture (1938 1.2) and 9.7 in all (3.4): its heights, 8.1 MB at the larger size, come after the map is on the screen.
- `npm run check`: green at its first run in 32 min: 587 unit files, the pin of seed 99 where it was, the build, 68 browser tests of the title and its starts.

## 2026-12-28 · R523's thirty years again, on the final rules (Batch 90)
- R523's report was made before R524 took the insurgents from what a state can order, and three seeds of five play otherwise since. The same ten seeds of 30 years at L on `2268e260` (`docs/sweeps/2026-12-28-sweep-1848-final.md`): 13.3 wars a
  decade (13.1), 19.7 in the first ten years, 8.4 and 11.7 in the next two; a war in 50 to 73 % of the years (50 to 70); 41 to 60 states alive (41 to 59); the largest land 44 to 53 % at the most (44 to 52), the largest income 23 to
  40 % (the same); land that changed hands 11 to 49 % of all (the same); 29 saves loaded on the way, none apart.
- Two of the ten end as nobody would believe, both read war by war. On seed 7 Greece, let go by Britain in March 1876, declares war on the Ottoman Empire in June, Russia joins it and takes Constantinople, and the peace of
  February 1877 makes the Ottoman Empire a vassal of Greece. On seed 10 France, after four years of wars around Prussia, takes the Russian capital in March 1877 and Russia is its vassal the day after. No rule is broken: as in 1938 a peace
  goes whole to the leader of the side that wins, whoever took the capital, and a beaten power loses its freedom however large it is. It is for the period's own peace, which is not asked for yet.
- The page live: the title's card with its picture, its Watch at Palermo's rising within fifteen seconds, no request refused and no error. From an empty cache the deployed 1848 was drawn after 6.8 s (R523's page) and 9.6 s (R524's); 2.9 s on the laptop's own build.

## 2026-12-28 · R526: a peace for a province or money (Batch 91)
- The first of the user's three ("All three"). The wars of 1848 ended as 1938's do: the beaten gave up all the winner stood on, or its freedom; Greece held the Ottoman Empire, France held Russia. Now 1848 has rules of war of its own
  (`warfare.json`, ADR-1416): a peace gives whole provinces, first those the winner wants, up to a fifth of a state's land in five years, and money by the month; only a small state is ended or bound; one side asks and the other grants.
  A state goes to war for land it wants, and on a state that is in another's war for that alone; the states a power guarantees come with it or let it through.
- Ten seeds of ten years at L (`tools/diag/warList.ts`, new), before and after, the risings' wars apart: 11.4 wars a decade and 4.2; begun on a state in a war already 54 % and none; the beaten ended or bound 68 of 106 and 10 of 42, none of
  the ten over 40,000 km²; the men the beaten had lost 69 % and 33 % (middle); the most land a larger state gave up in five years 20 %. A war is 18 days long (77 before): short, and R527 and R528 are for that.
- Three rules came of reading the wars one by one: a war for money alone is nobody's (they had been half of all), a peace is granted and not only asked for (wars of a week), and nobody declares over the sea alone with the weaker fleet (Prussia on Denmark, a
  year without a shot). Armies crossing friends' land in every war was tried and left: it moved the risings.
- The rules beside the older ones they stand by, which all hold in 1938 as they did (their tests in the gate, the pin of seed 99 where it was): ADR-51, 57, 432, 433, 521, 639 and 644 on who makes peace and when, 1042 on wars of one realm on many, 887 and 889 on the
  allies who are called, 1411 and 1413 on the risings, whose wars are 1938's still.
- Checkers, none broken: war and peace with the new rules (`peaceInvariants.ts`: `cap`, `end`, `given`, `dues`, `respite`, `sea`, `odds`), ten seeds of 30 years at L; the other systems' rules, the same ten at M; the risings', ten seeds at L to the
  spring of 1850. `peace1848.test.ts` (22 tests) has each rule, and the checker red with each left out.
- The news says what a peace asked ("Prussia made peace with Denmark, which gives up Schleswig-Holstein and pays for 3 years"), the Actions tab what one of today would. Pictures of a desk and a phone in `docs/evidence/R526/`.
- A tick at L on the quiet laptop: 0.745 ms over five years of seed 99 (0.73 before, budget 1.5), 1.48 in the first (2.4).
- `npm run check`: red at its first run at one test, the time a snapshot takes (2.54 ms against 2: ten games of mine ran beside it), green at the second in 29 min: 588 unit files, the pin of seed 99 where it was, the build.

## 2026-12-28 · R527: an army that has lost a battle (Batch 91)
- On R526's rules 27 of 42 wars between states had no battle: 1938's front AI spread each army along its border, and a war was over in 18 days by who had walked in where nobody stood. In 1848 the AI now has armies that look for each other, a battle
  has two sides, an end, a winner and a name, and the beaten side goes back together some 100 km, out of the field for some two weeks, with 86 % of its men (ADR-1417).
- Ten seeds of ten years at L (`tools/diag/warList.ts`), before and after, the risings' wars apart: 42 wars and 26; a war 18 days long and 28 (middle; the longest 66); the men the beaten had lost 33 % and 8 (upper quarter 54 and 10); battles a
  war 0.64 and 1.74, wars without one 27 and 1; all 13 with 30,000 men on each side had one. A battle: 21 hours, 102,000 men (the largest 723,000), the winner lost 1 % and the beaten 14.
- The risings read again on ten seeds, to the spring of 1850 and to that of 1860: R521's bars hold. Hungary is gone on six seeds, cut down on three, not risen on one; Lombardy gone on seven, free on one; Austria is alive in 1860 on all ten and whole on seven.
- What was mended came of following single campaigns day by day: reserves that stood by a battle and were counted in it for ever, an army that marched on its strongest formation (440,000 men after one fresh division), a nation out of the war that fought on in its battle,
  friends who had their orders in different hours and were beaten one after the other, yesterday's march that went on alone, and the army of a beaten rising that went over to its ruler (Venice's 52,000 marched on Milan for Austria the day after).
- Beside the older rules, all as they were in 1938 with their tests in the gate and the pin of seed 99 where it was: the retreat (SPEC §5.2: `retreat`, `org`), the Major Battles (ADR-881, 883, 1117: `majorBattles`, `battleResult1938`), the front AI and the orders to a front (ADR-1090, 1213: `operationalAi`,
  `invadedFront1938`, `frontOrders`), the peaces of 1848 and its risings (ADR-1416, 1411, 1413: `peace1848`, `risings1848`).
- Checkers, none broken: the battles' own (`tests/helpers/battleInvariants.ts`, hung in the two others), with war and peace on seeds 11 to 15 for ten years each at L, and with the risings on seeds 1 to 10 to the spring of 1850 and to that of 1860; and those of
  the other systems (`worldInvariants.ts`) on seeds 21 to 25 at M, a year each and ten.
- The news has a battle in one row ("Austrian Empire beat Sardinia at …", with what it cost both), the ticker from 5,000 men lost on, and an alert for the two. Pictures of a desk and a phone in `docs/evidence/R527/`.
- A tick at L on the quiet laptop: 0.90 ms over five years of seed 99 (0.745 before, budget 1.5), 1.31 in the first (1.48; budget 2.4).
- 2.6 wars a decade is under the 3 to 9 that R530 asks for: how often a state declares is set there, after the sieges and the unions.
- `npm run check`: red at its first run at three tests, all mine: the count of the systems, and a battle's end that had an alert and a row on the ticker with no sound of its own (it has the capital's now, and only a battle that is told has one).
  Green at the second in 29 min: the unit suite, the pin of seed 99 where it was, the build. In both runs the time a snapshot takes was over its 2 ms beside the others and within it when run again alone.

## 2026-12-28 · R528: fortress towns and sieges (Batch 91)
- In 1848 a fortress is no town like another any more: 114 of them, from a list with a source for each, are passed by or besieged. An army sits down before one, its guns and hunger run the place's days out, and it falls after weeks, or somebody comes to its relief (ADR-1418). A star on the map, a ring
  that fills until it falls, its tooltip in words ("Lombardy has besieged it for 16 days, with 9,900 men against 2,000. It falls in about 29 days at this pace."), and the news of its beginning, its fall and its relief. On a phone, which has no hover, a tap on the mark shows the tooltip. A port that ships still feed says so, where it said "4,000 men against 4,000. Too few are before it" (Messina, the first siege of seed 1).
- Ten seeds of ten years at L (`tools/diag/warList.ts`), before and after, the risings' wars apart: 26 wars and 34; a war 28 days long and 51 (middle; the longest 66 and 167); the men the beaten had lost 8 % and 8; battles a war 1.74 and 2.15. Of 283 sieges 109 ended in a fall, the middle one after 46
  days (quarters 35 and 84, the shortest 11), 141 were raised, 33 ended with a peace.
- The risings read again on ten seeds, to the spring of 1850 and to that of 1860: R521's bars hold. Hungary is gone on seven, left a part on one, free on one, not risen on one; Lombardy gone on eight, three of them by a later war, not risen on two; Austria is alive in 1860 on all ten, with 97 % of its land or more on eight.
- What was mended came of armies that stood still for months, looked at one by one: a fortress that fell left the land behind it on no front (the front's list had not been told, and a game loaded from a save would have gone another way); a way whose only road leads through a fortress; Sardinia's four
  divisions before Parma, called back each day by the forty at home; a cell of the enemy's between two of others', which no front turned (older than sieges). And Austria annexed Venetia, with 61,000 men in Venice, on the fourteenth day without a battle: a small state whose capital is wanted now fights until it is taken.
- 39 towns stood on the wrong bank of a border river since R519 (Mainz in Nassau, Vidin in Wallachia): the list of towns says whose land they stand on.
- Beside the older rules, all as they were in 1938 with their tests in the gate and the pin of seed 99 where it was: marches and their ways (`movement`, `routes`), the front (`territory`), supply, landings (`amphibious1938`), the retreat; and those of 1848 (ADR-1411, 1416, 1417: `risings1848`, `peace1848`,
  `battles1848`), amended where ADR-1418 says so.
- Checkers, none broken: the sieges' own (`tests/helpers/siegeInvariants.ts`, hung in the two others), with the risings on seeds 1 to 10 to the spring of 1850 and to that of 1860, with war and peace on seeds 11 to 15 for ten years each at L; and those of the other systems (`worldInvariants.ts`) on seeds 21 to
  25 at M for ten years. Its first run to 1860 had three lines on two seeds, looked at one by one. Two were French marches on the coast road under Königsberg: the game does set a unit in a corner of the works there for some hours, where the step's way over land leads round the water. The march
  was left as it is, and the checker lets pass who stands on such a way and nobody else. The third was a brigade of Baden's on its own bank opposite Strasbourg, whose cell the French won from under it: beaten, it was gone in four days. Both are in ADR-1418 and SPEC, and in a test on both sides.
- A tick at L on the quiet laptop: 1.11 ms over five years of seed 99 (0.90 before, budget 1.5), 1.52 in the first (1.31; budget 2.4), 1.82 in the second. Pictures of a desk and a phone in `docs/evidence/R528/`.
- `npm run check`: green at its first run, in 30 min: 590 unit files, the pin of seed 99 where it was, the build, and the browser spec of 1848 (a siege on a desk and on a phone among its eight).

## 2026-12-28 · R529: the states of one people unite (Batch 91)
- In 1848 Italy may gather round Sardinia, Germany round Prussia, and Moldavia and Wallachia may come together, and nothing says when, or whether (ADR-1419). Austria keeps the Italians and the Germans apart; once it has lost a war to the one that leads them and given something up, the small states
  join by and by, and one too large to is there to be conquered. From a share of the people's land on the lead has the new name and flag. France may stand by Sardinia, for Savoy and Nice, and Sardinia by Prussia. A war on a small state is a war with the power that guards it.
- In the panel of each of these states: how far it has come, who keeps them apart, who will come and who is too large to, who stands by it; and "guarded by Austrian Empire" in the standing of a small one. Pictures of a desk and a phone in `docs/evidence/R529/`.
- Ten seeds of thirty years at L (`tools/diag/warList.ts`; the bar in brackets): Italy on seven, 1858 to 1874 (2 to 8), Germany on three, 1857, 1875 and 1876 (2 to 8), Romania on eight; none before its lead had won a war. Wars between states 3.4 a decade (2.5 on R528's rules), 31 days in the middle.
- What was mended came of the trials. Modena, attacked, led its side, and Austria gave up Lombardy with it on the sixth day; a truce with Austria left Parma and Modena to be taken. Sardinia went to war with tiny states that would have joined it. Naples joined within weeks: a state comes the later the
  nearer it is to half of the lead's land, and one so large not at all. Then the two principalities never came together, for Moldavia has 52 % of Wallachia's: that share is a figure of each union. And a pledge a rising's war had broken off came back to a power that was beaten in the meantime.
- The risings on the same ten seeds, read again since pledges, friends and who leads a side touch them too, end as they did on R528's rules: Hungary put down on seven, left a part of its land on one, free on one, not risen on one; Lombardy put down on six, living on three, not risen on one; Sicily put down on
  nine. In the spring of 1850 Austria is whole on four; on the other six it holds a little over half, its war with Hungary not over.
- Beside the older rules, all as they were in 1938 with their tests in the gate and the pin of seed 99 where it was: who leads a side and whom a war calls (PLAN 3.8e, ADR-887, 889, 1042: `callSides`, `whyNotWar`), annexations and puppets (`puppets`), the bonds (`alliances`), the standing on the page
  (`standing`); and those of 1848 (ADR-1411, 1413, 1416 to 1418: `risings1848`, `peace1848`, `battles1848`, `sieges1848`), amended where ADR-1419 says so.
- Checkers: the unions' own (`tests/helpers/unionInvariants.ts`, hung in the two others), with war and peace, battles and sieges on seeds 1 to 10 for thirty years each at L, and with the risings on the same seeds to the spring of 1850: none of the unions' broken; those of the other systems (`worldInvariants.ts`) on seeds 26
  to 30 at M for ten years, none broken. One line of the battles', the same in both runs, seed 4 in December 1849: men of Venice's, beaten beside Hungary's in one field, stood there, for the two are in wars of their own with Austria. It is R527's and not of the unions; mended with R530, where
  all of it is run again.
- A tick at L on the quiet laptop: 1.04 ms over five years of seed 99 (1.11 before, budget 1.5), 1.50 and 1.58 in the first (1.52; budget 2.4), 1.80 in the second (1.82).
- `npm run check`: green at its first run, in 33 min: 591 unit files in 30 of them, the pin of seed 99 where it was, the build, and the browser spec of 1848 (a union on a desk and on a phone among its ten).

## 2026-12-28 · R530: thirty years on these rules (Batch 91)
- A state of 1848 goes to war for a cause alone now, land it wants or the union of its people, and not each cause is every game's in the same year: the seed draws the year in which Prussia looks to the duchies or the Tsar to the mouths of the Danube, and how many years a beaten state waits before it goes for what it lost (ADR-1420).
- The vassals of the time do not go free by themselves on the same day in every game: they are let go as their overlord is beaten. A small state is annexed only by one that wants most of its land, and one that was the winner's vassal in 1848 is that again.
- Found by the finer map of Batch 92: at L the rounding of each cell's people left Russia 38 of its 68 million, Norway 0.3 of 1.4. All of them are there now, and their recruits with them (ADR-1421).
- Ten seeds of thirty years at L (`tools/diag/warList.ts`; the bar in brackets): 96 wars between states, 3.2 a decade (3 to 9; 13 before this batch), 4 to 14 a seed; 46 days in the middle; no small state with an empire as its vassal, no power ended or bound. The one large state that a peace ended is Naples, by Sardinia, on five. Italy has
  its name on five seeds, Germany on four, Romania on seven. Sieges 325: 124 fell, in 46 days in the middle, 161 were raised, 40 ended with a peace.
- The risings on the same ten seeds: R521's bars hold, to the spring of 1850 and to that of 1860. By 1860 Hungary is put down on eight, free on one and not risen on one; Lombardy is gone on eight (two of them by a later war of Sardinia's) and did not rise on two; Sicily is gone on ten. Austria is alive on all ten, with 93 % of its land or more on nine and 54 % where Hungary is free. The risings' checker knew no name but a rising's: it called Italy's and Germany's, which R529 gives, a breach on four seeds, and knows a union's for its lead now.
- The three causes that come on every seed (Prussia for the duchies, Russia for Circassia and for the Imamate) begin in years from 1848 to 1863, 1860 to 1872 and 1855 to 1867. The rest of what R526 to R529 left to look at is in ADR-1420, with what was tried and left as it is.
- Checkers, none broken: war and peace, unions, battles and sieges on seeds 1 to 10 for thirty years each at L, with two rules more (a vassal's autonomy grows no faster than the file says; a small state is ended by who may); the other systems (`worldInvariants.ts`) on seeds 31 to 35 for ten years at M; the risings' on the ten seeds to 1860. The sweep's report is `docs/sweeps/2026-12-28-sweep-1848-b91.md` (beside Batch 90's: of the ten largest realms none falls under 78 % of its land (the Ottomans), where one was gone on every seed (Persia on five); a war in 23 to 43 % of the years, 50 to 70 before; wars declared 4.0 to 7.3 a decade with the risings' among them, 10 to 18 before).
- Beside the older rules, all as they were in 1938 with their tests in the gate and the pin of seed 99 where it was: puppets and what makes them free or part of their overlord (PLAN 1.18, ADR-31, 184, 807, 810, 834, 1061: `puppets`, `puppetFirstMonth1938`), a cell's output (ADR-22: `earthWorld`), whom a peace makes a puppet; and those of 1848
  (ADR-1409, 1411, 1413, 1415 to 1419), amended where ADR-1420 says so.
- A tick at L on the quiet laptop: 1.14 ms over five years of seed 99 (1.04 before, budget 1.5), 1.54 in the first (budget 2.4), 1.90 in the second (1.80).
- Games saved on R529's rules go on: three (seeds 3, 4 and 9 at M, each with land lost at a peace and a war in hand) load to the same hash and play three years with no rule of the peace broken. The browser specs of 1848 (`europe1848`, `scenario1848`) on the final rules: 11 green.
- `npm run check`: green, in 30 min: 591 unit files, the pin of seed 99 where it was, the build (no browser spec changed; 1848's two were run by hand, as above).

## 2026-12-28 · R531, R532: Europe has a map of its own (Batch 92)
- 1848 is played on a map of Europe alone: 26° W to 66.4° E, 72.5° to 20.3° N, its cells half as wide as those of the globe's finest map (3.3 km at 48° N, 2,104 by 1,568 of them; 3.3 million where the globe's had 8.4). It is a window on the same projection, cut from the files the game has, with no download (ADR-1422): a province, a town or a coast is where it was, and a
  finer cell is a quarter of the one it was.
- Beside the globe at L: every state of 5,000 km² or more has its land within 1.6 % of what it had there; of the smaller ones eight are more than 3 % off, by their finer cells, seven of them nearer to the table of their time than before (Bremen 379 km², Hamburg 457, Frankfurt 117, Lübeck 236). At S, M and L the two maps are the same cell for cell. As many armies (413), fleets (76),
  towns (1,148) and fortresses (116) on both.
- Opened from an empty cache in 1.9 s (1.6 to 2.3), the older map in 3.9 (3.4 to 4.6), five tries each on the laptop. The map's files to download: 2,951,382 bytes, 9,269,121 before.
- A game of 1848 kept on the globe goes on there, from the title, from an open tab and from a file; a new one always begins on the new map, at any of its four sizes.
- Ceuta and Melilla are Spain's, with their works (left out at R528, for want of a cell). A town of 1848 with a port given by hand has the one port now (ten had two); ADR-1422.
- Ten seeds of thirty years on it (`warList.ts --seeds … --years 30`): 98 wars, 3.3 a decade (3.2 on the globe); 60 days in the middle (46), the longest 293 (581); the beaten's men lost 10 % (10); 2.8 battles a war (2.4), the loser of one 13 % of its men (13); ends: land 57, gone 27, white 7, money 5, vassal 2 (54, 32, 4, 6, 0); 3 % of a land taken in the middle and 17 at the most (5; 17).
  Five states of 40,000 km² and more ended, all Naples by Sardinia (five); no power ended or bound. 312 sieges, 115 fallen (325, 124). Italy bears its name on six seeds, Germany on two, Romania on six (5, 4, 7). Nothing was tuned.
- A fault of finer cells, found by those runs and mended: 22 wars of a year and more in the first ten seeds, Russia's on the Imamate standing still for its five years on seven. An army asked only the four blocks at the corners of its reach whether a front was near, and at XL there are blocks between them (`territory.ts`; a test at every size, red at XL before). The massing's distances, a pocket at a
  peace and a ship hero's way to a blockade were still in cells of M, and go by the map's scale now.
- Beside the older rules: 1938's world to the byte of its pin (ADR-416, ADR-417: the reaches scaled here are what they were at M; `mapSizes.test.ts` with three more); ADR-419 stands for the globe (no XL there); ADR-1412's part of a map is the whole of this one, its paper margin round it; the front's index (PLAN 7.1h) finds what it found at S, M and L.
- Checkers on the new map: war and peace on ten seeds of ten years, the risings on ten seeds of 2.3 years, the world's (economy, fleets, supply and the rest) on three seeds of two years at XL and two of five at M: none broken.
- The tick at XL, seed 99, on the performance cores: 0.99 ms over five years (budget 1.5; 1.14 on the globe at L), 1.53 in the first (2.4; 1.54), 1.93 in the second, that of the wars.
- Found and left for the user to pick (ROADMAP): 1938 has two ports for eight of its towns.
- `npm run check`: green, in 34 min: 592 unit files, the pin of seed 99 where it was, the build, the six browser specs that changed (63 tests). Its first run was red, 33 tests of 13 unit files, by three faults of mine: the page's worker asked the message that starts a game for the size of the map's cells, and a test that hands it a world sends none; the nuclear effect's test had a stand-in map without its kilometres a cell; the new map's test was on no list of those that read the disk. Mended (`Sim.geometry`, the map the world is on), 1848's state on seed 99 after five years the same before and after. By hand besides: 31 browser specs, 116 tests. The advisor saw a summary of the batch, not its changes; those were read through once more, all of them.

## 2026-12-28 · R533: the finer map looks it (Batch 92)
- Every zoom on a desk (1440 × 900) and a phone (390 × 844), eleven places, beside the map of before (pairs in `docs/evidence/R533/`). What was wrong, and is mended on every map, 1938's too (ADR-1423):
  - The ground was drawn cell by cell: on the finer map woods were stacks of squares, on the older one smudges. It goes by the kinds of the nine cells about a place now, the place moved a little by the ground's own noise, and a wood has the outline of a wood.
  - Islets, capes and shoals were navy blue: land drawn in a cell that counts as sea took the sea's colour. It takes its neighbours'. Thin dark dashes inside the coasts are gone, and the shore frays by the width of its own pixels, no more a fjord to every pixel of the finer map.
  - Towns' names: none on another capital's dot (Kassel's stood at Arolsen's), nor beyond one from its own.
- What only the finer cells had spoiled: most roads were gone (they reached twelve cells, 40 km there; 160 km now, as before); from afar the states had no border lines and the small ones their flags only at half the distance (rules told in px a cell: `zoomOf`); a front's line was drawn half as long.
- A test each: the ground's shares and its bent outline (the shader's sum and the page's own, `ground.test.ts`), borders and flags from as far at every size, the front's line as many metres long, `camera.test.ts`, `mapSizes.test.ts`, `cities.test.ts`, `tint.test.ts`. `coastPicture1938` finds no land drawn as sea (118 places with the drawn coast moved by 2.5 pixels of its mask on purpose).
- Frames at 1920 × 1080 on the laptop's GPU, the new map beside the older: the whole of Europe 189 fps (215), its middle 57 (53), Germany 96 (86), Verona 236 (213), Mainz 173 (114). 1938's bench (`npm run bench -- G`), the new ground beside the older: 125 fps with the whole world (138; budget 60), 55 with 10,752 sprites (59; budget 30); both PASS.
- `npm run check`: the run of R531 and R532, above.

## 2026-12-28 · R534, R535: Europe on 8 September 1805 (Batch 93)
- A third start, on the map of Europe: the day Austria marched into Bavaria, 64 states, the Empire's small ones among them, and 23 peoples without a state; the corps of the Grande Armée on their roads from the Channel, Mack on the Inn, the Archduke Charles on the Adige, Kutuzov by Radzivilov, Villeneuve at Cádiz (ADR-1424). It opens at `/?scenario=1805`; its card on the title is R537.
- Beside the table of its time (`tests/fixtures/states1805.json`, each figure with where it is from): 54 states of 54 within 10 % of their area, or 25 % under 5,000 km²; the armies within 15 %: France 365,000 men (350,000), Russia 282,000 (280,000), Austria 252,000 (235,000), Prussia 250,000 (240,000), Spain 139,000 (137,000), Bavaria 31,000 (30,000). The rows marked `about` are our own estimates.
- Found late, by one town that stood 12 km off: 95 of its towns were set down on a neighbour's land at some size. At the size it is played at Mainz was Nassau's, Cattaro Montenegro's and Melilla Morocco's, with their fortresses. Each says whose it is now, and a test looks at 598 of them at every size; 1848's had 47 such at S alone, mended too (its world at XL is the same to the hash). Kehl is no fortress in 1805: its works were razed by the peace of 1801.
- How its wars go (ADR-1425), ten seeds of ten years (`warList.ts --world 1805`): 97 wars, 71 days in the middle, 4.6 battles each, the beaten's men lost 17 %; 7 % of a land taken in the middle and 41 at the most (Sweden's, by Finland); 126 sieges, 47 fell. The Third Coalition is beaten on seven seeds, Austria gets money of France on two, one ends as it began. Britain's war goes on for all ten years on nine seeds. France fights Prussia and Austria again on all ten,
  Russia takes Finland on all ten and beats the Porte on eight, the Serbs are put down on eight. Nobody beats France for good: R536.
- The tick: 1.12 ms over five years at XL (budget 1.5), 1.61 in the first (2.4). It was 1.47 before the generals' searches for ways were made cheaper (ADR-1426), which took 1848 from 0.99 to 0.86 ms too; no order changed by it: the same worlds to the hash, and 800 small lands searched both ways.
- A flaw of Batch 92's mended on the way: the reach of a war (500 km) went off the west edge of the map of Europe and came in at the east.
- The rules it stands on: ADR-1416 to ADR-1418 (its wars, battles and sieges; `peace1848`, `battles1848`, `sieges1848` green before and after, 1848's world the same after five years), ADR-1419 (no unions here), ADR-1409 (the way a start is written), SPEC §3.5, §5.4 and §7.3 (1938's pin has not moved).
- Checkers with 1805's own figures and three rules more (truces, the length of a war, what is shipped), each shown red on a world that breaks it: war and peace, battles, sieges and shipping on ten seeds of ten years, the other systems on two seeds of a year; 1848 on two years and 1938 on one again: none broken.
- `npm run check`: green in 36 min: typecheck, lint, the whole unit suite (598 files, 3,735 tests passed, 1 skipped), the pin of seed 99 where it was, build. No spec changed; the two of 1848 (`europe1848`, `scenario1848`) run by hand: 11 passed.

## 2026-12-29 · R536: what hung by a thread, 1806 to 1813 (Batch 93)
- Napoleon's wars after 1805 come or do not come by the seed, as the revolutions of 1848 do: Prussia in 1806, Spain in 1808, Austria and the Tyrol in 1809, the march on Russia in 1812, and Prussia, Austria, Bavaria and Holland in 1813 (ADR-1427). Each has its headline, on the ticker and as an alert to who it is against. A nation whose player has taken its diplomacy from the AI goes to no war by the draw: that is the player's to choose.
- Ten seeds of ten years at XL (`warList.ts --world 1805`), no two with the same wars: Prussia's of 1806 on seven, beaten in 21 to 40 days on each; Spain's on eight; Austria's of 1809 on four, beaten in 75 to 203 days; Russia's on seven, in which France's side lost 52 to 92 % of its men, Russia ahead at the end on four and France on three; of 1813 Prussia's on five, Austria's and Bavaria's on two, Holland's on four. In September 1815 France with its vassals is the first power west of Russia
  on seven seeds (761 to 887 thousand km²; 788 at the start) and Austria on three (France 708 to 716 thousand). Without the draw France was first on all ten (R535).
- What it took beside the draw, each tried by itself on the same ten seeds (ADR-1428, ADR-1429): a people in arms that holds out while a fortress of its own stands, and fights on its own land; Cádiz and Gibraltar, which fall to hunger alone and not to guns while ships reach them (their tooltip says so); at war a tenth of a formation's men again each month at home, for no gold; for Britain, which called nobody up by law, a third of another's recruits; a toll of 0.7 % a day on an enemy's army in
  Russia; wars of years that end with a side beaten or broke; vassals that go free with their lord's capital; what the Congress of Vienna took from France as spoils from 1813 on. The rates are our own estimates, and DATA_SOURCES says so.
- In both starts of Europe a siege is by land now: men before Gibraltar no longer count as before Ceuta across the strait (ADR-1418 amended; 1848's world of seed 99 after five years is the same to the hash).
- The rules it stands on: ADR-1411 (the draw and the three older kinds of rising: `risings1848` green before and after), ADR-1416 to ADR-1420 (peaces, battles, sieges and vassals of 1848: none of the new fields is in its files), ADR-1425 (1805's figures; its truces, spoils and wars of years), SPEC §3.5 and §7.2 (1938's pin has not moved).
- Checkers: three rules more, each shown red on a world that breaks it (a vassal left or let go against the rule, a war of years ended by one that was only tired, a people in arms bound while it holds out). War and peace, battles, sieges and shipping on ten seeds of ten years of 1805: none broken; the first run had three on seed 8, by a fault of the checker's (it took Paris, which Holland's army stood in, for taken in Bavaria's war). The other systems on a seed of
  eight and a half years at M and one of a year at XL: none.
- The draw's own checker on twelve seeds of ten years at S had one line on three of them. Two were the checker's: a British landing on Elba, one cell of the smallest map and all of it Porto Ferrajo's works, has nowhere else to come ashore (the rule of R528 says so; `nowhereElse` in `siegeInvariants.ts`, tested both ways). One was the rule's: Britain, at war with the Prussia that had marched on Russia with Napoleon,
  was so still when Prussia turned on him. Two who fight one enemy lay down their own war in that hour now (`layDown`). The three seeds and three new ones: none broken; none of the ten seeds at XL had such a war, and two run again are the same line for line.
- 1848 under the shared rules: war and peace on three seeds of three years, the risings on five of 2.3, the other systems on one of three: none broken.
- The tick: with these wars five years of 1805 took 1.98 ms a tick, over the budget of 1.5. It is 1.44 now, 1.56 in the first year (budget 2.4), and 1848's 0.68 where it was 0.88, with no answer changed (ADR-1430): the same worlds to the hash at the end of each of five years in both, on 1805's ten seeds after ten years, and at 1938's pin. What is kept or passed over is asked beside the plain way on worlds that change at random (`sameAnswers1805`, `behindWorks`), and each guard was taken out once to see the test go red. One hole in the kept beaches no hash had shown; reading did, and it is a case of the test.
- Pictures: `docs/evidence/R536/` (Madrid's rising as France's player is told of it; Gibraltar's siege on a desk and a phone).
- `npm run check`: green in 33 min: typecheck, lint, the whole unit suite (598 files, 3,781 tests passed, 1 skipped), the pin of seed 99 where it was, build, and the spec that changed (`europe1848`, 11 passed). The advisor was asked before the commit and timed out, twice; the change was read through once more in its place.

## 2026-12-29 · R538: who came to help has a truce with somebody who lives (Batch 93)
- The risings' checker had two lines on seed 4 of 1848, on the day Denmark took Holstein back whole (8 August 1848). One was the rule's, since R521: Sweden had come for Denmark and Prussia for Holstein, and the only truce Sweden came home with was with Holstein, which was no more. At such a peace each who came to help has a truce with every other it fought who lives now (`makePeace`, ADR-1431).
- The other was the checker's own: Posen fell to Prussia in that very hour, and its land was read as won in Holstein's war. It asks first whether the two fought each other in another war (`fought`).
- `risings1848`: 27 tests, two of them new, each red with the rule or its guard taken out. The five seeds of 1848 again: none broken. The rule it stands on is ADR-1411; no world of 1805's ten seeds, nor 1848's of seed 99, has such a peace, and all are the same to the hash.

## 2026-12-29 · R537: 1805 on the title, and its bicornes (Batch 93)
- The title has two cards of Europe side by side, 1805 and 1848, each with its map on its first day, Watch, and Play with six nations suggested or any other state of its day; below 700 px one stands under the other. 1805 is in the Advanced form too, and no more hidden. Which nation is chosen at first: France (ADR-1432, ADR-1415 amended).
- How hard each of the six is, by what its AI alone keeps in ten seeds at XL. After six years: France 101 to 116 % of its land, Russia 100 to 107, Britain 100, Austria 92 to 103, Prussia 86 to 100. Spain owns all of its own on each and holds 3 to 29 % of it on seven, where French troops stand in the rest. After ten: Prussia 65 to 107, France 95 to 122.
- The line of 1805 in bicornes: the ball's dress with a cockade and a plume, and a figure of its own in the classic look. A look is a unit type's, so every nation's line wears one: truer of France in 1805 than of Britain or Russia, and ADR-1432 says so.
- The rules it stands on: ADR-1211, ADR-1406, ADR-1415, ADR-1422 (three starts, what is fetched ahead, 1848's card: `starts`, `titleCards`, `titleBalls`, `openGame` green), ADR-1414 (looks and dresses: `unitLooks`, `dress`); no rule of the sim is touched: the look is no input of it.
- Found before the gate, on a read of the change: the new dress had the last class's number and the second place among the dresses, whose sizes and bobs the shader reads by class, so felt hats, horses, guns and ships had each their neighbour's (a horse in a square of 1.34 where it needs 1.7). It has the number of its place now, as `ballShader` asks of every dress; `dress` asks each one's size and bob by its class too.
- A formation's panel said "Fuel on the march: None" in the starts of Europe: the row is of 1938's alone (`ofItsTime`), and `europe1848` reads every panel for the word.
- Looked at: the title at 1440, 1024, 768, 844 and 390 px wide; France's line at Göttingen as balls and in the classic look; horse, militia, guns and ships of both starts, whole. Pictures: `docs/evidence/R537/`.
- `npm run check`, with R539's: green in 32 min: typecheck, lint, the whole unit suite (599 files, 3,798 tests passed, 1 skipped), the pin of seed 99 where it was, build, and the six browser specs that changed (87 tests, one of them red at first and green alone: R540). By hand, for no import tells the gate of them: 23 others that open the title, play a nation, go to war, order a front or read a formation's panel (`tableLook1938`, `randomWorld`, `phoneTaps1938`, `music1938`, `player1938`, `frontOrders1938`, `forceWar1938` among them). Two runs of the gate before it were stopped, for `title`'s count of the starts and for the wars made by hand (R539). The advisor, asked before the commit, timed out on this item.

## 2026-12-29 · R539: who takes a nation takes nothing else (Batch 93)
- Found by going from the title's card into 1805 as France and giving no order: on 23 October 1805 Paris was Britain's. With nobody playing the same seed keeps it, and every measure of 1805 and 1848 so far had nobody playing. Two worlds side by side, hour by hour, differed from the first hour: two Austrian divisions marched that were a garrison.
- Taking a nation emptied the list of the player's orders, and a garrison's order to keep to its place stands in it (`PlayerOrderKind.kept`, R521): 227 of 1805's 373 land formations and 203 of 1848's 413 were free at once, of every nation. Only the player's own orders end now (`setPlayer`, ADR-1433).
- `takenAlike.test.ts`: in 1805 and in 1848 a nation taken and given no order goes as with nobody playing for forty days, to each formation's place, each cell's holder and the gold; the player's orders end with the nation left and no garrison's. Both red before; and the panel's line, written after. At XL the same was asked by hand every ten days: France in 1805 and Austria in 1848 for 900 days, Prussia in 1805 for 500, no figure of a formation, a nation or a cell another. The same game again on the page: Paris is France's in October and in December 1805.
- The gate was at work on that when a reading of the front orders (R282) showed the other side of it: they pass over whoever is held, and with every garrison at its post Prussia, played in 1805, at war with France by its player's word and told to attack, had 0 of 39 formations march in sixty days; France of 1848 had 9 of 53 against it. So a war made by hand calls them up (`War.byHand`, `callGarrisons`), and an order to a front those beside it. Of a nation that has other wars only those beside the new front come: the first way, all of them, left France's coast bare, and on one seed of three at L 11,000 Swedes landed in Normandy and took Paris.
- Fifteen wars made by hand at XL, 150 to 200 days each: Prussia on France in September 1805 on ten seeds has 34 to 39 of its 39 formations march within sixty days and 52 of France's 64, over Munich, Brunswick and Stuttgart; Paris and Berlin fall on none. In 1848 Prussia on France 23 of 23 and 41 of 53. The checker of war and peace has the rule (`kept`) and can make such a war in its run (`--war PRE:FRA:10`): 29 worlds clean; with the fronts asked once and not each day it broke on four of eight, two of which are in `takenAlike`. Seven tests more there, each red with its rule out. No world without such a war or order is another: 1938's pin, 1805's and 1848's five years of seed 99 as they were.
- The panel of a garrison of the player's says until when its AI leaves it and that they can send it: seen on a desk and a phone, and held by `europe1848`. On the page, by its own button: Prussia declares war on France on 18 September 1805 and has 210,750 men before Bavaria five weeks later. Pictures: `docs/evidence/R539/`.
- The rules it stands on: ADR-759 (a nation taken keeps its AI: `playerAssist`, `playerTaken1938`), ADR-1213 (front orders: `frontOrders`), ADR-785 (a new game's drawn diplomacy: `gameOptions`), ADR-1411 (garrisons: `risings1848`, `drawn1805`); the replay's arrivals as they were (`trackIntervention1938h`).
- The advisor, asked before the commit, held the fix sound, and sent R537 back to the browser specs that open the title and had not changed: `title` counted three starts in the form's list, and there are four; it asks 1805's row as it does 1848's now. The rules of the war made by hand came after it; asked again on those, it timed out. By hand at XL (seed 5): Britain, played, sends its garrisons of Portsmouth and Cork over the Channel by order; they go aboard, land by Brest and Cherbourg within ten to thirty days and fight on, France sends men of its field army back, and Paris stands for the sixty days watched. The daily question costs 2.3 ms a day of the game at XL, and nothing where no such war or order is. `npm run check`: with R537's.

## 2026-12-29 · R540: a test's own figures, laid over the last of the worker's (Batch 93)
- An opening with a nation taken sends the statistics three times: the world's, again with who has a port once the map's caches are made (R511), and again with the nation taken. `europe1848`'s test of a union's panel wrote its made-up figures over them once, as soon as the panel was right; on a busy machine a later message took them away, at whichever of its four lines it came.
- Eight games at once: 5 of 16 red before; 5 of 32 with a wait for the ports alone; with the wait for the nation taken too, none of 48 for that. One of the 48 was red for another reason, the map still on its way after ten seconds with eight games drawn at once. The gate runs six on this machine, near enough to it: the wait for the map to come to rest, which no test judges, has forty seconds now, and 60 of 60 are green at eight.
- Asked after the push, the advisor found nothing that blocks, and three things to look at: that wait; the month of R539's wars made by hand, September and not October as its two records had it; and the garrison's line on a phone, which stands whole.
- `npm run check`: green: typecheck, lint, the 206 unit tests it reaches, build, the spec's 12.

## 2026-12-29 · The live site, on `cb7736549` (R537, R539; Batch 93)
- Deployed at 06:59, 13 minutes after the push. As a new visitor, in a browser with nothing kept, every answer listed: from the title by 1805's card into the game as France, by 1848's as Austria, 1805 as Prussia, 1938, and the title on a phone: none failed, no error on a page.
- 1805's card fetches Europe's map ahead when the pointer comes to it, and the map is up 2.8 s after Play (1848's 2.0). As France with no order given Paris is France's on 28 October 1805. As Prussia, war declared on France by the panel's button on 18 September: of 227 garrisons 180 still keep their places a month later, the others called up.

## 2026-12-29 · R541: Europe's heights and ground out of their sources (Batch 94)
- The user allowed the nine files of `sources.json` (696 MB) to be downloaded; each is what its sum says. They are in `.cache/data/`, which git does not see. `npm run data -- --check` over all of them: no change, the globe's files to the byte and Europe's the same built twice.
- XL's heights and kinds of ground come out of ETOPO 2022 and Natural Earth I themselves (`tools/data/finest.ts`, ADR-1434), no more through a curve and a noise from L's. A cell has four or five of the sources' pixels, so each counts by the part of it that lies in the cell; its ground is told from the land two cells wide about it, and in a valley its hills and mountains from its own relief.
- The files beside the ones before: no cell of land became water or the other way; hills 7.94 % of the land (8.24), mountains 1.49 (1.51), forest 13.72 (13.77), plains 19.54 (19.45), grassland 16.54 (16.41), desert 37.66 (37.51). 0.72 % of the cells stand alone among their neighbours (0.05; the globe's L 1.64). Mont Blanc 3,795 m (2,814), Elbrus 4,675 (3,898), Innsbruck 665 (969), Bolzano 485 (705). 2.78 MB to open a game (2.95).
- Does it change the wars? Forty seeds of thirty years of 1848 and ten of ten years of 1805, on either ground with the same rules: no figure by more than the seeds differ among themselves (ADR-1434 has them side by side). Either ground had three wars of over a year, five of the six Sardinia's on Naples over the sea and one Sardinia's on Austria. Read day by day they showed two flaws of Batch 91's rules: R542 and R543, next.
- The rules it stands on: ADR-1422 (its (2) amended; the rest of `europeMap` green unchanged), ADR-418 (L's ground: `groundOf`, taken out of `buildTerrain` as it was), ADR-1423 (how the ground is drawn), ADR-1432 (how hard each of 1805's six is: what each keeps in ten seeds is what it was). 1938's pin has not moved.
- A game saved in the version before goes on in this one over the ground it was begun on, to the same hash as there.
- Found by opening the version before and then this one in one browser: "size or sha256 mismatch", and no game, for the ten minutes that the site lets a browser keep a file. A window's files have their sum in their names now, and a file that is not the manifest's is asked for once more past the browser's store. Then no error, from the title into both starts.
- Seed 99 over five years on the performance cores: 1805 1.30 ms a tick (budget 1.5), 1.46 in the first year (2.4); 1848 0.54 and 1.16. Frames at 1920×1080, the middle of three readings, the ground of before and this one in turn: the whole of Europe 171 and 177 a second, its middle 54 and 55, Germany 85 and 91, Verona 226 and 219, Mainz 78 and 85.
- Looked at beside the pictures of before: the Tyrol, the Alps, all of Europe, Norway, Germany, the Adige at 120 km, the view of the ground, 45 km close by, and a phone. Pairs in `docs/evidence/R541/`.
- `npm run check`: green in 32 min: typecheck, lint, the whole unit suite (600 files, 3,808 tests passed, 1 skipped), the pin of seed 99 where it was, build. By hand, for the gate has no spec to run for files of the map: nine that open a map of Europe, the title or a world still being built (`openGame`, `europe1848`, `scenario1848`, `starts`, `title`, `titleCards`, `titleBalls`, `worldBuilding1938`, `terrain`), 94 tests, none red. The advisor, asked before the commit, found nothing wrong in it; it asked whether a clone without the raw files passes (no test reads them) and whether the map comes out the same after the last edit of its tools (`npm run data -- --windows --check`: it does), and sent the long wars over the sea into this batch: only 1848 shows them (R544).

## 2026-12-29 · The live site, on `791d81c2d` (R541; Batch 94)
- Deployed at 12:31, 17 minutes after the push. As a new visitor, in a browser with nothing kept: 1848 is up after 6.8 s and 1805 after 2.9, their map's files the same as here byte for byte, no error on a page.

## 2026-12-29 · R542 to R549: eight flaws in how the wars of 1848 and 1805 go (Batch 94)
- Found by reading the wars of over 180 days in R541's forty games day by day, each from a save, and the last two by the checkers and the quiet days of the games after. Eight causes, each with its decision (ADR-1435 to ADR-1442) and a rule in a checker that sees it; one commit, for they were measured and gated as one tree.
- R542: an enemy nobody can march to was a place to go to, and kept others from being one. R543: a fortress was besieged from over a strait. R544: a war in which nothing happens ends after 90 days, with a line about it in the Actions tab. R545: of two friends each waited for the other. R546: land lost of a province whose middle was not lost was nobody's errand. R547: the enemy's strongest army drew every man past a weaker one at their back. R548: a beaten state without a soldier was not worn enough to ask for peace. R549: an army that came to a besieged fortress and stood outside it was taken for a part of its garrison.
- The wars before and with them, forty games of thirty years of 1848 and ten of ten years of 1805: ADR-1440 has them side by side. In 1848 how many there are, how long they last, what they end in and who is united by them is as it was within what the seeds differ by. In 1805 there are as many and they end as they did, sooner: 57 days in the middle where it was 82, without Austria's on Salzburg 71 and 86. That the run of 1848 before R548 and R549 had half as many of over 180 days was chance (6, and 13 again with them, as before). What is gone is what was wrong: no war goes on past a season in which nobody does anything (five of forty games' had 94 to 146 such days on end), an army by one that it could beat goes for it (nine spells of ten days and more in sixteen games before, the longest 31 days, and two now, the longest 17), nobody besieges a fortress from over a strait, and Austria's war on Salzburg takes two weeks at the most and not up to six months.
- What the measure of R544 showed only when its reason was written down and tried on a save: a state that has lost its troopships does order new ones, they take 120 days, and the wars that had been quiet for 90 all went on after that. The rule ends those now (ADR-1437 says so, and what else was thought of). For a player it would have been a trap, a landing ordered and the war over before the ships are built: a player's troopships in the yards hold their war open (`fitsOut`), and the line in the panel says it.
- Tests, each red with its rule out: R542 three (`battles1848`), R543 two and R544 five (`sieges1848`, `peace1848`, `battles1848`, one of them the worker's: who is told, and from when), R545 one, R546 two, R547 one, R548 two (one of them the checker's) and R549 one, of three cases; the checkers' own words, red and silent where they should be.
- Two tests of before had to be looked at. `risings1848` was red on one seed: the checker of sieges took a fortress that fell in the hour of the peace that gave it back for one whose works did not follow; a test holds that apart now. `drawn1805`'s test that France has its army free to march on a Spain in arms, where a ruler keeps most of his at home for a rising (R536), had all sixty-four divisions of France's march, and with the better march those a ruler spares were as many as there was use for: it gives France twenty-eight now, by the same measure, and is red with either half of the rule out.
- Looked at in the game: Sweden, played, declares war on Persia, which cannot be reached from there. On day 40 the panel says for how long nothing has happened and when the war ends; on day 90 it is over, everything as before. On Greece instead its three guardians come. `docs/evidence/R544/`.
- The checker of sieges was wrong twice itself. `shore` (seed 55 at S, seed 14): Hungary's last men stood before Arad in their own Temesvár, which fell in the hour in which they had been counted there. The rule asks now who stood there before the hour too, and is red as before over the siege of Messina on the old rules (400 times). `told` (seed 10 of 1805): Pamplona was France's and the Dutch before it, until the peace with Spain gave it back between two counts; a siege whose fortress is another's by now is no longer one to be told of. Each has its test, red with the rule as it was and with none.
- The checkers over whole games: peaces, battles and sieges in all fifty of the measure's (forty of thirty years, ten of ten), with two lines that stand (Montenegro declares war on the Ottomans in the hour in which Russia makes its peace with them, seeds 10 and 20 of 1848: ROADMAP R550) and the two false alarms above; `risings.ts` at XL seeds 41 to 44 of 1848 for three years and 11 to 14 of 1805 for five, at S seeds 47 to 58 and 15 to 17, 0 broken; `diploInvariants.ts` seeds 47, 48 and 15, 16 for 180 days, 0 broken; `worldInvariants.ts` seeds 47 and 15 for a year, 0 broken.
- Seed 99 over five years on the performance cores: 1805 1.46 ms a tick (first year 1.33), hash `1b4c5564`; 1848 0.73 ms (1.25), hash `948d0d11`. Before 1.30 (1.46) and 0.54 (1.16). The budget is 1.5 (2.4), and 1805 is near it: its fourth and fifth year have wars all over the map there. From four saved days of that game the rules before take as long as these (2.0, 2.2, 4.5, 1.4 ms | 2.1, 1.9, 4.7, 1.4).
- The rules these stand on: ADR-1417 (the generals; its (1), (3) and (4) amended, `battles1848` green unchanged but for what is added), ADR-1418 and ADR-1429 (fortresses: `sieges1848`, `drawn1805`), ADR-1416 (small peaces: `peace1848`), ADR-1428 (Britain's war of years, which a quiet season does not end: `wars1805`), ADR-1411 (garrisons keep their places until 1850: as they were). 1938 has none of these rules and its pin has not moved.
- The reviewer, asked before the commit, had eight points. Answered by looking: the tree the fifty games were played on is this one but for two lines of a comment and the two mended rules of the sieges' checker; since when nothing has happened in a war is in a save (`peace1848` holds it); R545's flaw is seen by the checker's `stands`. Put right in these texts: 1805's wars are shorter, not as they were; two armies of sixteen games still stand by one they could beat; the small state that counts on a friend who makes peace is a flaw of this cycle's and so an item (R550), not one for the user's list.
- `npm run check` green in 29 minutes: 600 files, 3,829 tests, the build, the pinned world of seed 99 unmoved. By hand, on the GPU, the browser tests of the two old worlds (`europe1848`, `starts`, `scenario1848`): 30 of 30.

## 2026-12-29 · The live site, on `982f61f45` (R542 to R549; Batch 94)
- Deployed at 18:21, 16 minutes after the push. As a new visitor: 1848 is up after 5.3 s and 1805 after 3.8, eight games of the headless runner beside them; thirty days on no error in either. Sweden's war on Persia says in the Actions tab on days 40 and 89 for how long nothing has happened in it, and is over on day 91.

## 2026-12-29 · R550: who is about to make peace is not counted on (Batch 94; ADR-1443)
- Twice in the forty games of R549's measure Montenegro went to war with the Ottomans in the hour in which Russia, on whom it counted, made its peace with them. A probe over those games (`oddsOf`'s friends at each declaration, their war's lead and wear that day, and when it ended) says it is no matter of the hour: of 38 wars begun beside another's the other was over within a month in 16. Most who came so late were beaten alone.
- A friend's war counts now only where it goes on for sixty days more as it has gone so far (`nearsPeace`). Of the 16 it foresees 14, and is wrong of one of the 38; looking 30 days ahead 5, 45 days 9.
- Forty games of 1848 of thirty years, before | with it: 38 | 17 wars begun beside another's, 16 | 2 of them in that one's last month; 352 | 334 wars between states, 49 | 38 lost by who began them, 31 | 21 ended by who could pay no more. 27 of the forty are the same to the day, and the three unions are named in the same ones (Romania 26, Italy 26, Germany 11). Of ten games of 1805 of ten years nine are the same to the day; in the other (seed 8) Prussia no longer joins Austria's first war fifteen days before its end, and all after it differs: France is the first power west of Russia at the end of eight of the ten games, nine before.
- Tests: one of the rule (`peace1848`: the lead, the wear, a side that has all it wants, the first fortnight, a war to its day, one to the death, one that stands still), one of Britain's war of years, which is counted on however quiet it is (`wars1805`), one of the checker's; red with each of ten pieces out.
- The rules it stands on: ADR-1416 (whom a state goes to war with, and at what odds: `peace1848`, `unions1848` green unchanged), ADR-1437 (a war in which nothing happens). 1938 has none of these: its pin has not moved.
- The checkers: none has a line over the forty games of 1848 and ten of 1805. By hand `risings.ts` at XL, seeds 41 to 44 of 1848 over three years and 11 to 14 of 1805 over five; `diploInvariants` 47, 48, 15 and 16 over 180 days, `worldInvariants` 47 and 15 over 365: clean, after one false alarm. On the day Ciudad Rodrigo fell to France (seed 12 of 1805) the checker of sieges had a Spanish army march into it: a beaten one, in the last hour of its retreat, which may lead back over ground that the enemy has just taken. The checker asked whether it was still on the retreat after its step; it asks now whether it was as it took it, which also sees one that steps in and only then breaks. A test in `sieges1848`, red with the checker as it was. The fifty games were watched by the checker as it was; eight of them (seeds 2, 10, 20 and 28 of 1848; 1, 3, 5 and 8 of 1805), played once more on the tree that is committed, are the same in every figure and have no line of the new one's either.
- Ticks: seed 99 over five years on the performance cores: 1805 1.47 ms a tick (first year 1.35), 1848 0.72 (1.26); before 1.46 and 0.73. Both end on the same hash as before (`1b4c5564`, `948d0d11`): no declaration of those five years is another one.
- The reviewer, asked before the commit, asked whether Britain's war of years could count as over for being quiet: it cannot (`quietDays`), and a test says so now. Looking for it showed that a war to the death ends of quiet as any other, which the rule now knows (the longest quiet in the 80 such wars of the forty games is three days: none of them changes). And the headers of ADR-1435 to ADR-1442 said that the user had accepted them with "Yes do it", which was their word to R541's files: these are the work's own decisions, and say so now.
- `npm run check` green in 29 minutes: 600 files, 3,832 tests (1 skipped), the build, the pinned world of seed 99 unmoved.

## 2026-12-29 · The live site, on `d0b4914eb` (R550; Batch 94)
- Deployed at 20:08, 17 minutes after the push. As a new visitor: 1848 is up after 5.3 s and 1805 after 1.5, on the code and the map's files that were built here; thirty days on no error in either. The browser tests of the two old worlds on the committed tree (`europe1848`, `starts`, `scenario1848`): 30 of 30.

## 2026-12-30 · Batch 95 filed (the user); R551: the home page has a card for each world, the newest first (ADR-1444)
- The user, asked what else to improve in 1805 and 1848 and how the home page's cards should stand: "Let's do in reverse chronological for home page on roadmap. Let's add all the improvements to roadmap. And then we will loop continue". R551 to R560.
- Built: *World in 1938*, *Europe in 1848*, *Europe in 1805* side by side, each with its map, two lines on it, six nations, any other one, Watch and Play; under them *Random world* and *Single battle*. 1938's two cards are one: over *Watch history* the year it begins from, whose map the card shows
  once it is chosen. The names and the order from one list (`WORLDS`), for the form under "Advanced" too; a kept game, the pause menu and the replay say "World in 1938" for "World history". The words on worlds and nations are cut to two lines, the battle's forces are named once for both sides
  ("Forces on each side: two infantry, one armoured division"), and the random world says "Different every time" in the form's list where it gave a date.
- The page's height before | after: 1,506 | 1,065 px at 1440 × 900, 1,579 | 1,073 at 1024 × 768, 1,950 | 1,466 on a phone on its side, 3,009 | 2,477 on a phone. The six buttons of the three worlds are on the first screen from 1,000 px of width on, with a saved game's card over them too;
  *Roll a world*, which was, is not on a laptop's.
- By hand: every address of the live site's page and of this one side by side (31: the eight buttons, 1938, 1940 and 1960, each suggested nation, two from the lists): the same but for the seeds. 99 widths from 320 to 1,920 px with the interface at 85, 100 and 130 %: nothing cut, past its card or over
  another, but for names on phones under 410 px at 130 %. Six windows resized and opened at that size compared to the pixel: on the dev server's page they were not the same (a map's height and the random world's columns a size behind: Chromium, one container query inside another), so that
  no part of a card asks for the page's room any more. The build's own form of the same rules did not show it, so the test that holds it is of what is asked, not one that was seen red.
- Tests: the names and the order for the cards and the form, each button's address, the three worlds whole at 1440 × 900 and 1280 × 720, a map that follows the year and goes back for a nation, 18 windows in which nothing is cut, on two lines or over another, a resized one, every suggested nation alive on
  its first day and with its word. Changed: the first screen's test asks for the six buttons of the worlds from 1,000 px (it asked for those of the three starts from 861), and the names in six specs.
- By hand on the final build every spec that opens the title, the gate's seven and eleven that did not change: `tableLook1938` was red (the lists on the cards set their own size of letter where their row should, R488's rule) and is mended. Its "a nation played" at 844 × 390 went red once beside the others and is green alone three times of three: on the list
  "Found, for the user to pick".
- The reviewer, asked twice before the commit, did not answer either time (timed out): this item went in without its word.
- `npm run check` green in 27 minutes: 600 files, 3,833 tests (1 skipped), the build, the pinned world of seed 99 unmoved, 85 browser tests.

## 2026-12-30 · The live site, on `ccefb752c` (R551; Batch 95)
- Deployed at 06:08, 13 minutes after the push. The page as built: 1,065 px high at 1440 × 900 and 1280 × 720, 1,466 at 844 × 390, 2,477 at 390 × 844, nothing wider than the window; *World in 1938*, *Europe in 1848*, *Europe in 1805* in that order. All 31 addresses open their world. The desk's picture and the phone's looked at: right.

## 2026-12-30 · R552: 1805's tick with room to spare, and no answer changed (Batch 95; ADR-1445)
- Where the time went, by a profile of the fourth year (2.36 ms a tick): the searches for ways a quarter, the generals, the front and the supply behind them; whether two nations are at war was asked so often that it was a share of all of them. Taken in turn, each step measured alone on that year: the search 2.36 to 2.27, the table of who fights whom and the front as bits to 2.04, one `Field` for all who plan in an hour to 1.85,
  the small savings (the month's sums made once, the fortresses' version, the supply's lords, a table's walk) to 1.80.
- By the item's own tool (`npm run sim`, seed 99, five years, performance cores): 1805 1.137 ms (1.12, 0.70, 0.53, 1.77, 1.56), 1.47 before (with the mend below 1.141 to 1.160 in four runs); 1848 0.601, 0.72 before. In turns with the old code: 1938's first year 3.76, 3.47, 3.42 | 3.37, 3.36, 3.26.
- The same worlds: 1805 seed 99 at the end of each of five years (`8d76cdf1`, `af4600ae`, `29a7b1ef`, `840bdda6`, `1b4c5564`), seeds 7 and 1234 for three years, 4 for 20 months, 21 for 12; 1848 seed 99 five years (`3e8b2b53`, `13748fcd`, `699283b5`, `9b52467e`, `948d0d11`), 7 and 31; 1938 seed 99 (the pin), 5 for two years, 12 without looping; the replay for two years; random worlds of 40, 60 and 90
  nations for a year, one without looping; the toy world for ten years. And 280 saved worlds thrown about at random (wars, land, places, order, retreats, a player's orders to its fronts), the old code and the new on each: planner, front and 30 hours alike.
- Tests: `sameAnswers1805` (how far a front is, and whether within a reach; a way over the cells by a plain list, with corridor, holders, closed borders, closed works and the seam; what a plan has of another's, each time beside the same made anew, and all plans beside those made alone; the month's sums with nothing changed and with each of eight things that may), `territory` (the front's bits, the pressing cell by cell on maps of odd sides,
  what any two nations are to each other by the list of the wars). Twelve breaks made on purpose: at first three of the planner's were not seen, since orders notice little, so the planner now tells the test what it reuses; all twelve are seen. One slip was found: `Wars.fights` said yes of what is no nation's id.
- `territory.test`'s check of the blocks' counts is one of their bits now, cell for cell: it was the count of each block's cells.
- Found: an army that masses on a border while its nation is in a war of years is halted by its own generals each day (France on Austria, 1809). Of this cycle's rules, so R561, put before R553.
- The reviewer asked before each commit did not answer, twice. In its place a second reader held the change against the old code, line by line, and found one real difference that no run had met: an order over the sea may put a formation aboard in the same hour (a corps before a fortress that stands in the sea; a player's army told to fall back, its line across the water), and the plans after it still had it on the cell it had left. Read anew now.
  Eight worlds made for the two cases (a British division at Cork, the French in the rest of Ireland, at two sizes; a Russian corps before a Swedish Cronstadt for twenty days): the old code and the new alike in all, and in none without the mend. The first is a test now, and what every plan goes by is held against the world itself, formation by formation. Every year's end above and 280 more worlds thrown about, on the mended code: alike.
- `npm run check` green in 28 minutes: 600 files, 3,839 tests (1 skipped), the build, the pinned world of seed 99 unmoved. No browser spec changed, so by hand on the same code the 52 tests of the old worlds, the starts, the fronts and their orders, the kept game and the wars forced and to the death: green.
