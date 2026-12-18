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

## Batch 78 — critic run 101 (focused, on 13ca12af)

No blocking issue and every score at its bar (`uiUxPolish` 7, the rest 8; none moved). Its non-blocking issues:

- [x] R409 **The takeover at 734 x 343 shows 7 of 30 of the enemy** (run 101's fifth; uiUxPolish; R404 names 852 x
  393, which has 21 of 24). AT: `battleOpening1938` at 734 x 343 with R404's bar, red before.
  Done (ADR-1333), in part: it was the battle, not the size. R404's battle at 734 x 343 has 27 of 35 (R404's bar,
  green before too). The critic's, one division among five: 28 of 30 of the enemy's at the takeover (red before: 15),
  and none of the player's until it settles (18 of 18): a view 343 px high shows a strip a dozen units deep from the
  matched height, and no place has both lines. The takeover now tries 81 places and takes the enemy's line where both
  cannot be seen.
- [x] R408 **Escape under the clouds closes the panel behind them, and the battle still comes** (R101-N4;
  uiUxPolish). AT: under the clouds Escape leaves the battle as the button does, or does nothing; no key reaches the
  map (a spec, red before).
  Done (ADR-1332): while a battle has the page the hud's first listener stops every key; under the clouds Escape is
  "Leave the battle". `battleKeys1938.spec.ts`: nine keys change nothing (red before: the camera and the map mode
  moved), Escape leaves with the panel open and the map back.
- [x] R407 **In a running game the button says "Preparing the battle…" a third of a second after the press**
  (R101-N3; uiUxPolish): 36 to 401 ms alone, under 150 ms in a paused game. AT: the words within 150 ms of the press
  in a running game, before the worker answers (a spec).
  Done (ADR-1331): the words are the press's (`hud.fightAsked`), not the worker's answer's. `battleAsked1938.spec.ts`
  holds the worker's answer and reads the button (red before); it judges the order, not 150 ms.
- [x] R410 **The game's panels close by a button 22 x 22 on a phone, and the war row's sides are 16 px high** (run
  101's "what 8 needs", carried for five runs; the user, 18 December: "add it"; uiUxPolish): the ×, of the nation's,
  the formation's, the settings', the history's, the editor's and the relations' panels, and the war banner's sides
  and "+N". AT: on a touch view at 734 x 343 and 393 x 659 every panel's close button and every tappable part of the
  war row takes a tap over at least 28 x 28 px (a spec, red before); `critic/scripts/c96_uiWalk.mjs` lists no close
  button in `small`. The walk's other small controls (tabs, selects, the ticker's rows) are listed in the Done line,
  not taken here.
  Done (ADR-1330): on a phone every panel's × is 28 x 28 and a war banner's sides 28 high (the banner 36), the
  ticker 12 px higher for it. `phoneControls1938.spec.ts` at both sizes (red before: 21.8 x 21.8 and 16.4 high). Not
  taken, still under 24 px one way: the ticker's rows, the panels' tabs, Take and Release control, the ranking's and
  legend's toggles, the selects, the editor's tools, the relations' zoom, the player's label.
- [x] R406 **"Fight this battle" pressed again while the map rises leaves the map elsewhere** (R101-N2; uiUxPolish,
  mapVisuals): at 852 x 393 the camera ends at scale 6.27 where it was at 11.12; `MapView.dive` takes "before" from a
  camera in flight. AT: pressed, left under the clouds, pressed 300 ms later, left: the map's camera as before the first
  press, at 852 x 393 and at a desk (a spec, red before).
  Done (ADR-1329): a dive begun while the rise flies takes the rise's end as "where it was".
  `battleAgain1938.spec.ts` at 852 x 393 and 1600 x 900: back to the digit (red before: 645 and 674 cells off).
- [x] R405 **A big battle from the game opens small on a phone, the enemy under the cards at 393 x 659** (R101-N1;
  uiUxPolish): with 28 to 36 balls a side the opening stands 30.6 to 76.5 units off against the page's own 22, a ball 9
  to 10 CSS px wide; at 393 x 659 9 of 36 of the enemy's balls are uncovered when the camera stands (35 of 36 by
  `battleOpening1938`'s band, which does not count the cards). AT: `critic/scripts/c101_open.mjs 101403 393 659 touch
  JAP 20`: most of the enemy's balls with the canvas on top at `O.stands` (a floor under the ball's width at the
  opening, or the side cards folded on a short upright view); a spec that counts a ball under a card as not seen,
  red before.
  Done (ADR-1328): upright, the home view looks ahead of the player's line and from lower down where that shows
  the enemy's, the field is fitted again once the cards have their pips, and the cards are folded at 560 px or less
  (they end 128 px down, from 182). `battleOpeningCards1938.spec.ts`: 35 of 35 of the enemy's clear of the cards at
  393 x 659 and 393 x 852 (red before: 6 and 0). No floor under the ball's width: the camera stands a tenth farther off
  at 393 x 659 (63.8 from 57.2), a ball about 8 px; the whole line in view is the user's rule (ADR-1310).
- Carried, no item: the 1944 replay's monkey stood still at its end once on a loaded machine and ran alone (R101-N5,
  R98-N3's symptom: watched); 30041's `slowClick` (the watch list); the classic Maus at 60 m/px (R96-N4); the walk's
  small panel controls on phones (the panels' × 22 x 22, the war row 16 px: what holds `uiUxPolish` at 7 with R405
  and R406).

Design objections and ideas (ADR-843): put to the user, none taken unasked.
- "The player's line whole" as the opening's rule (ADR-1310) stands a big army far off on a phone: R405's matter; the
  rule is the user's.
- A battle fought by hand can destroy what the game would only bruise (a mountain division lost 7,331 of 7,331 by
  hand against 2,119 left to the game): the card says both; the user's rule is that the hand beats the game.
- Clouds for 6 to 8 s on a loaded machine: a long look for a first battle.
- Total War's unit cards (a tap on a card picks the unit however small it is drawn), Company of Heroes' touch target
  that grows as the view goes out: with R405.

## Batch 77 — after `release-2026-12-17`: what its release check left, and the user's two of 17 December

- [x] R391 **`maxGlide1938` judges a glide on 40 frames** (the release's `check:review`, ADR-1313): 19 of 40 frames
  partway against a bar of more than half on a loaded run, 23 to 29 alone; green only alone at `release-2026-12-09`
  too. AT: the same bar over a sample big enough that the spec is green in five runs of the browser suite at 8
  workers, and red with the glide taken out (red before kept).
  Done (ADR-1327), and the Found entry of R401 with it: the sample is 240 frames (155 to 168 partway alone), and it
  was not the trouble. Beside eight pages the spec's sim had 6 snapshots where it has 130 alone: 105, 156 of 288 and
  40 of 240 frames partway under load, whatever the sample. The sixteen specs that judge the clock are a project of
  their own (`clock`), run by the gate after the others at 2 workers: 71 tests, all green, 32 min (8 red at 4
  workers); the other 736 at 8 workers 3 red in 52 min, each green alone, where the suite had some 35 red in 72.
  `maxGlide1938` green five times at 2 workers beside `directorFights1938`, and red with a step at Max given no
  length (0 of 240). The AT's five runs of the whole suite were not made: five runs of its project's conditions.
- [x] R404 **The diorama opens with the enemy's line out of view** (critic run 100, R100-N5; R386 not taken, ADR-1310;
  taken by the user, ADR-1320). AT: to be set with ADR-1310 and ADR-1316 read: a battle from the game keeps R395's
  handover (the diorama goes no farther off than the map left it).
  AT as set: a battle from the map takes over with both armies in view where the takeover is far enough off for both
  (whole at 1600 x 900, over six in ten of each at 852 x 393), settles with the player's line whole, and is at no
  frame farther off than where it took over; `battleHandover1938` as it was.
  Done (ADR-1326): the page of its own already opened on the whole field (16 of 16 of each side for 1.5 to 3 s,
  measured). From the map the camera took over looking down on the player's line: 31 of the enemy's 35 at a desk's
  first frame and none half a second on, 9 of 35 on a phone held sideways. It now takes over above the middle of
  the two armies where more units are in view from there, 0.7 s longer on the way, looking at its home by two thirds
  of it: 35 of 35 and 34 of 34 at the desk, 30 and 27 sideways. Upright nothing changed: the home view there has
  both. `battleOpening1938.spec.ts` (red before at the desk and sideways). Not done: the home view itself still has
  no enemy in it at a desk or sideways (ADR-1310's reason stands), and a phone held sideways has no room for both
  whole at the map's size.
- [x] R403 **`warBannerRows1938`'s phone row case red alone** (found at R393; taken by the user, ADR-1320): "two wars of
  one nation read apart" finds one war of Nationalist Spain's on the row at 393 x 852. AT: which wars stand at the
  case's hour found; the case green alone five times and in the suite, its assertion not weakened.
  Done (ADR-1325): the sim had Spain's two wars and no other (the case's own check of it passed); the row, drawn from
  the HUD's figures, had them 1.3 s after the step with the game paused, and the case read it at 0.4 s: Japan's war
  still on it and one of Spain's. The case waits for the row to have Spain's two; every assertion as it was. Green
  alone five times, and at 8 workers beside `nationEnded1938` and `directorFights1938`; the whole suite's run is
  R391's.
- [x] R402 **`check:review` and the release rerun what a change cannot reach** (the user's questions at
  `release-2026-12-17`, ADR-1313; taken by the user, ADR-1320): a changed spec reran every stage, some three hours.
  AT: a stage of `check:review` whose inputs are those of its last green run is not run again and says so; a change
  of one spec reruns the browser stage for that spec alone; a change of a source file reruns all that read it; a red
  result is never kept (unit tests of the keys).
  Done (ADR-1324): each step of `check:review` has the key of what it reads (`stepKeys`), each browser spec its own;
  a step or a spec green at its key is not run again and the run says so; a red result is written and never taken.
  One changed spec: typecheck, lint, build, the two unit tests that read the specs (`test:specs`) and that spec.
  `gateReview.test.ts`: the keys by what moves them in a repository of its own, what is taken, the readers of the
  specs. The release's critic run and bench are as they were: put to the user.
- [x] R401 **The gate's browser suite draws on the laptop's integrated GPU** (found at R392, ADR-1312; taken by the user,
  ADR-1320): Chromium takes the Intel UHD beside the RTX 3070, so the suite's frame-rate specs measure it. AT: the
  suite's Chromium on the discrete GPU (its renderer string read in a spec); one run of the whole suite at 8 workers,
  what turned named.
  Done (ADR-1323): `--force_high_performance_gpu` among the suite's switches; `gateGpu.spec.ts` reads the renderer (the
  RTX 3070 here, the Intel UHD without the switch). The whole suite at 8 workers, 804 tests, 1.2 h each run: 38 and 33
  red on the discrete GPU, 36 on the integrated one (`E2E_GPU=windows`). Turned: the reds of drawing (`camera`,
  `countryballs1938`, `fightCamera1938`, `formationClickPanel1938`, `godMove1938`, `labelFades1938`,
  `morphRatio1938`, `timeLapse1938`) are in neither run on the discrete GPU. Not turned: 26 tests red on both, none
  of them the GPU's (the Found list).
- [x] R400 **A battle fought by hand can come back one man off** (found at R394's gate; taken by the user, ADR-1320):
  `dioramaLink1938` once read 6,381 men left where the diorama's result said 6,382. AT: over many results, the men
  the game takes from a formation's elements are the men the diorama's summary says were lost, to the man (a unit
  test, red before); the sea's hand-back looked at for the same.
  Done (ADR-1322): the diorama rounded the men lost by themselves; the game rounds a formation's men before and after,
  and a unit's men are not whole. The summary's loss is now the men before less the men after.
  `dioramaResultMen.test.ts`: 4,000 results, red before (case 10: 2,108 said, 2,107 taken). At sea ships are counted,
  whole. No sim rule touched: seed 99's pin stands.
- [x] R399 **On a phone every order of the diorama's costs two taps** (critic run 100's design objection; the user, of the
  Found list on 17 December: "let's do those two", ADR-1320): ☰, then the order, and the next order folds the drawer
  again. AT: at 393 x 852, 852 x 393 and 734 x 343 the folded strip has All and Hold on land (and the reinforcements,
  where the player has some), All and Stop at sea; one tap each does it, the drawer shut before and after; every button
  of the strip whole, apart and 28 px high; the hint 240 px wide at least; the field more than 0.6 of the view; none of
  it at 820 x 1180 or at a desk (a spec).
  Done (ADR-1321): so. `dioramaQuick.spec.ts` (13 tests); `dioramaHint.spec.ts` and `dioramaTouch.spec.ts` green with it
  at 8 workers (72 tests), once the hint spec waited for the opening flight to end and not for 7 s (red under that
  load: the camera still flying when it tapped).

- [x] R398 **A finger cannot do in the diorama what a mouse can** (the user: "Do touch controls work for diorama?"; of a long
  press: "Long press doesn't work on Safari"; then "Yes, build all four and push"). Tried with touch events: a tap that
  slid 6 px on land or 5 at sea picked nothing, two fingers round each other did not turn the view, several units
  could not be picked freely, no line could be drawn. AT: at 393 x 852, 852 x 393 and 820 x 1180, on land and at sea: a
  tap 9 px off picks and does not slide the view; two fingers round by 60 degrees turn it by 40 to 60, a pinch that rolls
  by 6 does not; Select picks by a box and by taps and orders nothing; on land Line sends the picked to a line drawn, once;
  neither button at a desk (a spec).
  Done (ADR-1319): so. `dioramaTouch.spec.ts`, `dioramaTouch.test.ts`. Touch events in Chromium; not tried on an iPhone.
- [x] R397 **The clouds between the map and a battle look like a curtain** (the user: "Can we make them like a cloud effect
  like flying slowly through real clouds?"). AT: no bank slides in from a side; clouds with clear air between come
  towards the eye and pass it, on the way in, while the battle loads and on the way out; the ground is seen through
  their gaps as they clear; 60 frames a second between the loading's stalls (a spec, phone and desk; a recording).
  Done (ADR-1318): five sheets of cloud before a haze. `battleClouds1938.spec.ts`.
- [x] R396 **The map freezes for 1 to 4 s after "Fight this battle", and nothing says why** (the user: "what happens during
  the 1-4 seconds? Should we add some kind of indicator/transition?", and of clouds over it: "maybe that would hide the
  sprite/3d model transition too?"). AT: the button says the battle is on its way at once; the map flies first; clouds
  close over it with a note and a way back, and only then the diorama loads; it is shown under closed clouds, which part
  once it has drawn the view it took over from the map; left, the clouds close and part again (a spec, phone and desk).
  Done (ADR-1317): so; the map's balls are never seen turning into the diorama's. The page is still held while it
  loads (up to 1.7 s at a time on the laptop's integrated graphics, for a first battle), under the clouds.
  `battleClouds1938.spec.ts`.
- [x] R395 **The map zooms far into the balls, then the diorama opens high up and zooms in again** (the user: "it zooms
  in really close to the countryball sprites on the main map so they're really big, and then it switches to diorama and
  goes back to a large height again and zooms in"; and "what happens when the map camera is already zoomed in all the
  way?"). AT: from the whole world, from a zoom between and from the closest, at 393 x 852 and 1600 x 900: when the
  diorama takes over, a ball's width in the two views within 15%, the enemy on the same side, the map's elements drawn;
  after it the diorama goes no farther off; left, the map is where it was (a spec); the sizes at sea too.
  Done (ADR-1316): the map stops where its ball is as wide as the diorama's, following the player's zoom.
  `battleHandover1938.spec.ts`, the map's ball and the diorama's: phone 6.6 and 6.6 px from the world, 8.1 and 8.1 from
  between, 9.4 and 9.2 from the closest (458 px); desk 10.6 and 10.6, 20.3 and 20.3, 32.4 and 32.4; at sea 21.4 and
  21.4. Before: some 458 px on the map and 2 to 4 px in the diorama, whatever the zoom.
- [x] R394 **"Fight this battle" brings the map down beside the formation, not onto it** (the user: "it seems to move
  the camera to the northeast of the formation before zooming in"): the dive went to the battle's cell, the middle of
  one side's men, 0.1 to 1.5 cells from the formation pressed (seed 5381, day 21, twelve battles, no constant way),
  and the closest view of a phone is 0.02 cells wide. AT: when the diorama shows, the formation's block inside the
  view at 393 x 852 and 1600 x 900 (a spec), red before.
  Done (ADR-1315): the dive goes to the pressed formation's block (`Hud.diveAt`); the battle's cell stays the
  battle's place. `diveTo1938.spec.ts`: formation 392, 1.3 cells from its battle's cell, at the view's middle at both
  sizes (red before: 13,390 px left of the view and 20,665 above); `dioramaLink1938`'s camera checked on the block.
- [x] R393 **On a phone a nation's or a formation's panel takes the screen at the first tap** (the user: "Maybe a small
  panel at first with just the name + a small fight this battle icon button for formations until you tap the name and
  it expands to a full panel"). AT: on a phone, upright and on its side, a tap on the map opens the panel folded to a
  row (its name; a formation's sword where it may be fought by hand); a tap on the name unfolds it; opened from the
  page, and at a desk, whole (a spec), red before.
  Done (ADR-1314): the panel opened by the map's tap is folded on a phone (`Hud.panelCompact`), 50 px high;
  `panelCompact1938.spec.ts` at 390 x 844 and 852 x 393 (red before: no fold) and at 1400 x 800.


## Found, for the user to pick (ADR-1191 (2))

Flaws found in passing that this cycle did not cause: one entry each, no box, with what a player sees, since which
release, and its cost as guessed. Not a batch: "continue" takes none and the critic does not wait on them. The list is
put to the user with the message after a critic run, and again at the stop after the tag; the loop does not wait for the
answer. An entry goes into a batch, with its box, only when the user says. Those parked since ADR-1170 went into
Batch 63 (ADR-1192); seven of 8 December 2026 into Batch 68 (ADR-1228); all ten of 9 December 2026 into
Batch 70 (ADR-1232); the two after it into Batch 71 (ADR-1240); the three after critic run 98 into Batch 74
(ADR-1299); the six after critic run 100 and the release into Batch 77 (ADR-1320).

- **Three browser tests red once beside the others at 8 workers, green alone** (found at R391, ADR-1327; nothing a
  player sees): `editorDrag1938` (the territory brush on a left-drag), `godMove1938` (Set down on a desk) and
  `touchMenu1938` (Diplomacy then a tap on Poland), in the one run of the suite without the clock's specs. One
  sighting each: not yet the clock's by the list's rule. Cost as guessed: an hour each to find what they wait on.
  The gate's own run of the whole suite at R391 had two others red once and green alone: `morphRatio1938` at a
  ratio of 1.5 (at 8 workers) and `battleClouds1938` at 393 × 852 (a count of elements; in the clock's project at 2
  workers, and once at 4 workers at R404: its second sighting).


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
