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

## Found, for the user to pick (ADR-1191 (2))

Flaws found in passing that this cycle did not cause: one entry each, no box, with what a player sees, since which
release, and its cost as guessed. Not a batch: "continue" takes none and the critic does not wait on them. The list is
put to the user with the message after a critic run, and again at the stop after the tag; the loop does not wait for the
answer. An entry goes into a batch, with its box, only when the user says. Those parked since ADR-1170 went into
Batch 63 (ADR-1192); seven of 8 December 2026 into Batch 68 (ADR-1228).

- **A tap that opens a panel also taps what the panel puts under the finger** (seen at R331, 9 December 2026; since
  the phone's panels, in every release): at 393 × 852 a tap on the map at y 420 opened Germany's panel, and the same
  tap's click landed on its "At war with" chip there, opening France's menu. A player sees a menu they did not ask
  for. Seen with Playwright's touch tap, on HEAD before R331 too; not yet on a phone. Cost as guessed: an hour (the
  panel takes no click for a moment after it opens, or opens on the click).
- **Two more files a test reads that no gate runs it for** (seen at R276, 8 December 2026; the gate's, a player
  sees nothing): `docs/replayProof.json` is a document, so a change of it runs no test, and `replayProof.test.ts`
  reads it; `gate.test.ts` reads the text of `tests/sweep/baselineHash.test.ts`, which `vitest related` does not
  follow: a change of the pin alone does not run `gate.test.ts`. A full run has both.
- **`maxGlide1938` is red one run in three or more on the performance cores** (seen at R328, 8 December 2026; a
  test's flake, a player sees nothing): "a sprite starts where it was drawn" reads 0.034 for a bar of 0.02, alone
  at one worker, pinned by the gate or by hand (first runs red 7 of 10 and 3 of 9; six each in turn, 3 and 2);
  twice green not pinned, on the efficiency cores, in 13.4 s for 9.4. Red twice in one whole-suite run of three
  that evening, the gate's own; green in the hand-pinned one. Whether the gate's pinning makes it redder than a
  hand's these counts do not tell. The cause was not looked for: the faster page may draw a frame between the
  snapshot and the reading. Cost as guessed: an hour or two.
- **A played nation that has ended is "Playing #13" in the top bar** (seen at R323, 8 December 2026; since the label,
  PLAN 7.176a, in every release since): Hungary played and annexed, the bar's "Playing Hungary · 0 selected" turns to
  "Playing #13 · 0 selected", the nation's number for its name, and the game plays on with nothing said but the
  alert (R323) and the ticker's row. Cost as guessed: small for the name (the dead nations' names are in the
  statistics message); what a played nation's end should do to the play (a screen, the watching view) is the user's.
- **Watched, a cut of the director seldom has a fight in view** (measured at R312, 7 December 2026; since
  `release-2026-11-19`, R142's director): in Watch mode at four days a second, two minutes each in a window 1400 px wide
  and on a phone, the view was a cut (up to 3,000 km across) 73 to 95 % of the time, and of that time no formation in
  view was in contact for 78 and 82 % in the replay from 1941, 94 and 95 % in the replay from 1938, 43 and 67 % in seed
  99. A cut goes to the news (a war declared, a capital, a town), which is often not where armies meet, and the replay's
  armies seldom meet at all (R304). A player watching sees and hears the fighting a small part of the time: R312's far
  front sounds 3 guns in 45 s of the replay's first half of 1941 against 38 in seed 99. Cost as guessed: a director that
  leans to a place with formations in contact, or holds a cut on one, a day or two with its tests (R142, R279); the
  replay's armies meeting in battle is far larger.
- **`heroes1938` "R14 (phone)" is flaky** (seen at R292d, 5 December 2026): red twice in that whole gate, one hero of ten (1473)
  not reached by taps on its counter; 1 of 4 red at 6eed7b42, before Batch 66, and 8 of 8 green at R293. A player sees nothing,
  or a hero's counter a tap misses at the start view on a phone; the test's taps or a layout race. Cost: an hour to read its trace.

- **With heroes on, the view can draw on for ever after a zoom in from the world's counters** (seen at R290, 4 December 2026; since
  `release-2026-11-19`, R152): a hero's counter still easing to its place when the counters go (the change to T1) leaves
  `Counters.animating` true, as its `heroX` and `heroY` are only asked while the counters are drawn (`counters.ts`, `if (alpha > 0.01)`).
  A player sees nothing; the page redraws every frame at rest, and a test's `settle` never returns (R290's spec waits on the markers
  instead; 3 of 6 runs under eight pages). Cost as guessed: small (clear the two when the counters are not drawn, as the markers' lifts are).
- **`heroes1938`'s R14 on a phone is red about one run in eight under load** (measured at R290, 4 December 2026, on the commit before
  it: 3 of 24 eight pages at a time, "heroes reached of 10 on counters", hero 1473 never opened; noted at R288c as once in three
  batches). Not shown to be the game: the test taps 400 ms after it sets the camera. Cost as guessed: small to trace (a trace is kept).
- **A hero tank's shot starts short of its drawn muzzle at T3** (seen at R288b, 4 December 2026; since heroes were first drawn twice
  their kind's size, ADR-789): `originOf` (`src/render/fx/fire.ts`) takes the muzzle of the hero's class frame at a division's size, so the
  flash stands on the hull of the larger picture, a few pixels behind its gun, in both looks. Cost as guessed: small (the hero's own
  muzzle distance by kind, `heroArt.ts`, and a case in `muzzles1938.spec.ts`).
- **Five browser tests red, or red at times, on `release-2026-11-30`'s own code** (4487a89f, run 1 December 2026; the release check had them
  green, and `warBannerRows1938` was green earlier that day and 2 of 3 alone: so far the machine's timing or the tests' waits, not shown to be the game):
  `nukeAlertTwo1938` (both: one banner or none where two strikes fell), `enemyClickPanel1938` seed 6827 (one click of 12 opens no panel),
  `cityNames1938` (no name fades in the running watch), `warBannerRows1938` "a phone's row" (393 px: one of Nationalist Spain's two wars on the row).
  Not looked into further. Cost: an hour or two.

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
