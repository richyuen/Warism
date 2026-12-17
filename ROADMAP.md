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

## Batch 77 — after `release-2026-12-17`: what its release check left, and the user's two of 17 December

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

- [ ] R391 **`maxGlide1938` judges a glide on 40 frames** (the release's `check:review`, ADR-1313): 19 of 40 frames
  partway against a bar of more than half on a loaded run, 23 to 29 alone; green only alone at `release-2026-12-09`
  too. AT: the same bar over a sample big enough that the spec is green in five runs of the browser suite at 8
  workers, and red with the glide taken out (red before kept).

## Found, for the user to pick (ADR-1191 (2))

Flaws found in passing that this cycle did not cause: one entry each, no box, with what a player sees, since which
release, and its cost as guessed. Not a batch: "continue" takes none and the critic does not wait on them. The list is
put to the user with the message after a critic run, and again at the stop after the tag; the loop does not wait for the
answer. An entry goes into a batch, with its box, only when the user says. Those parked since ADR-1170 went into
Batch 63 (ADR-1192); seven of 8 December 2026 into Batch 68 (ADR-1228); all ten of 9 December 2026 into
Batch 70 (ADR-1232); the two after it into Batch 71 (ADR-1240); the three after critic run 98 into Batch 74
(ADR-1299).

- **The diorama's common orders behind the drawer on a phone** (critic run 100, a design objection): every order
  button costs two taps (☰, then the order), and the next order folds the drawer again. Since this cycle's redesign
  (ADR-1302). A row of the three or four most used orders in the folded strip; about half a day with its specs.
- **The diorama opens with the enemy's line out of view** (critic run 100, R100-N5; R386 not taken, ADR-1310): a
  home view that keeps both lines makes the balls four to five times smaller. Since the diorama's first release. An
  opening that holds on both deployments for a few seconds, then settles behind the player's line (Total War); about
  half a day with its specs.
- **`check:review` and the release rerun what a change cannot reach** (the user's questions at `release-2026-12-17`,
  ADR-1313): a changed spec reran every stage (some three hours: typecheck, lint, build, unit, sweep, browser), and a
  release whose built game is the last one's would still take a critic run, `check:review` and the bench. A key per
  step of the files it reads (the browser suite's results per spec), and a release whose build matches the last
  tag's that skips them; changes rules of the user's (ADR-1039, ADR-1138, ADR-1139). About a day.
- **The gate's browser suite draws on the laptop's integrated GPU** (found at R392, ADR-1312): on this machine Chromium
  takes the Intel UHD beside the RTX 3070, so the suite's frame-rate specs measure it (41 first-time reds at 8 workers
  in the release's run, green alone). `--force_high_performance_gpu` in `tools/gate/render.ts`, as the bench has; it
  moves what the timing specs read, so a run of the suite to see what turns. A few hours.
- **`warBannerRows1938`'s phone row case red alone** (found at R393, 17 December): "two wars of one nation read apart"
  wants Nationalist Spain's two wars on the row at 393 x 852 and finds one (`Nationalist… Italy & 2 | Japan & 2 China
  & 1`), red alone twice, on the code before R393 too; green in both runs of the release's `check:review`. A player
  sees nothing wrong unless a nation's second war is missing from the phone's row; the case's world (which wars stand
  at its hour) to be looked at. An hour or two.
- **A battle fought by hand can come back one man off** (found at R394's gate, 17 December): `dioramaLink1938` once read
  6,381 men left where the diorama's result said 6,382 (its strength before less the men lost), green alone and in
  the runs before; the battle is fought live, so its losses differ run to run. A rounding between the diorama's men lost
  and what the sim takes from the elements; a player would see the summary and the panel a man apart. An hour or two.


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
