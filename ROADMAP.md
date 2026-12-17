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

## Batch 76 — critic run 100 (focused, on 98ca1c41): the release check

No blocking issue and every score at its bar (`uiUxPolish` 7, up from 6; `diplomacyWarDepth` 8, up from 7; the rest 8):
the release check (PROMPT.md "Releases"). Its non-blocking issues are fixed before the tag, with no critic run after
them (ADR-1139).

- [x] R381 **The game's battle summary prints a division's name over its figures on a phone held sideways** (R100-N1;
  uiUxPolish): "Squar8,601e infantry division" at 734 x 343 and three rows at 852 x 393 on the retreating rows. AT: at
  734 x 343 and 852 x 393 no row's name box overlaps its figures' box (a spec), red before.
  Done (ADR-1310): a row's figures go under its name, at the right, where the side's column has no room for both.
  `dioramaLink1938.spec.ts` at 734 x 343 and 852 x 393: no figure drawn over a name's text (a Range's rects; red
  before: "Square infantry division6,092 of 11,755 leftretreating").
- [x] R382 **One battle, three counts** (R100-N3; uiUxPolish, diplomacyWarDepth): the diorama's end card says "9,014 of
  15,705 men left", the game's summary card "8,601 of 15,263 left", lost 6,691 against 6,662, the panel "9,014 of
  20,580". AT: the summary card counts men as the end card does (R352) for a battle fought by hand, or names what it
  counts; a test, red before.
  Done (ADR-1310): the card counts men, each formation's men and men lost as the end card counts them, where the
  result gives every formation's; the side line says "men". `dioramaHandover.test.ts`: each side's men and men lost
  equal the result's (red before: no men); `dioramaLink1938.spec.ts`: each side's "lost N of M men" equals the end
  card's "of M men left" and its men lost.
- [x] R383 **"Fight this battle" in a running game races the hour** (R100-N4; diplomacyWarDepth): the press pauses an
  hour late; if the battle ended in it, "This battle is over" shows for under 1.7 s and the game runs on. AT: a press in
  a running game whose battle the next hour ends leaves the game paused and the words shown until the panel is next
  touched, or the press pauses before the hour is stepped (a spec).
  Done (ADR-1310): a press that finds no battle leaves the game paused, the words shown until the player resumes.
  `dioramaLink1938.spec.ts`: a press in a running game on a formation with no battle: paused, the words there after
  2.5 s, gone at the resume (red before: the game ran on).
- [x] R384 **Keys pressed while the diorama loads raise page errors** (R100-N7; stability): H, R, 1, 2, N before the
  page is ready, or while "New battle" builds the next, throw ("reading 'battle'", "'seed'", "'tags'"). AT: those keys
  pressed from the first moment raise no page error (a spec, red before).
  Done (ADR-1310): no key does anything before the page has a battle. `dioramaEarlyKeys.spec.ts`, both pages: keys
  pressed from the first moment, no page error, the page starts (red before on the land page: "reading 'battle'").
- [x] R385 **The dark cards are see-through** (R100-N2; uiUxPolish): the game's battle summary card and the first-play
  cue let the panel's figures read through. AT: both opaque enough that no text under them reads (computed
  background alpha at or above 0.95, a spec).
  Done (ADR-1310): both opaque. `dioramaLink1938.spec.ts` and `starts.spec.ts`: an opaque background (red before:
  "rgba(16, 20, 26, 0.95)").
- [x] R386 **The diorama opens on the player's line with the enemy out of view** (R100-N5; uiUxPolish; ADR-1302 "not
  done"): at every size. AT: `C_order` at 734 x 343 (97405) and on the desk shows both lines: the opening camera frames
  both sides' units (a unit test of the framing and a spec).
  Done, by a decision (ADR-1310): not taken. A home view that keeps both lines stood 73 to 104 units off against 22,
  the balls four to five times smaller, and R370's taps missed them; the enemy is seen as the battle opens and on
  the minimap. An opening that shows both deployments before it settles is left to the user.
- [x] R387 **The sea summary is titled "The battle"** (R100-N6; naval): the world names every sea battle's sea; Batch
  74 said it was taken with R352, which does not do it. AT: a sea battle fought by hand is titled by its sea where the
  world names one (a test).
  Done (ADR-1310): the worker names a sea battle off its nearest city and on its sea; the diorama's title and the
  game's card "Battle off <city>, <sea>". `dioramaSeaLink1938.spec.ts` checks both. Found with it: a sea meeting's
  notice lay over the card's close; the card now stands under the alerts where they are at the top.
- [x] R388 **The diorama drawer's buttons are 27 px high on a short view** (R100-N8; uiUxPolish): 15 of them at 734 x
  343 and 852 x 393, under the 28-px floor (ADR-1303). AT: no drawer button under 28 px at either size (a spec).
  Done (ADR-1310): 28 px at least on a short view. `dioramaHint.spec.ts`: no button of the open drawer or the strip
  under 28 px at 734 x 343 and 852 x 393, both pages (red before: 27 px, fifteen of them).
- [x] R389 **Upright, the opening frames the player's line wider than the view** (R100-N9; uiUxPolish): land 393 x 852
  balls from x -18 to 446, sea 393 x 659 ships from -88 to 448. AT: at both sizes every unit of the player's line
  inside the view at the opening (with R386's framing).
  Done (ADR-1310): the home view keeps every unit of the player's in view (at sea both fleets), no nearer than
  before. `dioramaHint.spec.ts` at 393 x 852, 393 x 659, 852 x 393, 734 x 343 and 1600 x 900, both pages: every such
  unit inside the view (red before at seven of ten); on a phone held sideways the land camera as near as it was (22).
- [x] R390 **`check:review` red: `heroCountersClose1938` waits for an ease back ADR-1261 removed** (the release check's
  run, PROMPT.md "Releases"): both cases red twice, 2 frames and none easing; red since 7ebaf6ad (a bisect from
  0741a928), whose ADR-1261 took the hero counters off the panel's side and removed the other specs of the lifts but
  not this one. AT: the spec judges ADR-1261's rule, green.
  Done (ADR-1311): closing a hero's panel on a phone, two seconds of frames: none with a counter easing, every hero
  counter of the start view drawn in each; the case at six frames a second goes with the ease it slowed.
- [x] R392 **The release's bench measured the laptop's integrated GPU** (the release check, `npm run bench -- G
  --gpu-only`): T0 42.7 fps against 60 and T2 13.9 against 30, `ANGLE (Intel, Intel(R) UHD Graphics)`; this machine
  is a laptop with an RTX 3070 Laptop GPU beside it, and Chromium draws on the GPU Windows gives it. AT: the bench
  draws on the discrete GPU where there is one, and its budgets PASS.
  Done (ADR-1312): `--force_high_performance_gpu` among the bench's GPU flags. On the RTX 3070 Laptop GPU: T0 148.9
  fps, T2 68.9 fps, PASS.
- Carried, no item: 30041's `slowClick` (the watch list, ADR-1308), the classic Maus at 60 m/px (R96-N4), the walk's
  small panel controls on phones; the editor's unbounded gold (run 99's objection, "Found" if the user wants it).

Design objections and ideas (every dimension at its bar; ADR-843): taken, or why not.
- A drawer the next order folds costs two taps per order button; a row of the three or four most used orders in the
  folded strip: not taken for this release (the strip holds ☰, "?", the pause and the hint's line at 734 px; a design
  of its own), to "Found" for the user.
- The battle's camera on the player's line: R389 taken (the player's line whole); both lines (R386) not, by ADR-1310.
- Total War's view of both deployments, Company of Heroes' framed first contact: to "Found" for the user (an opening
  that shows both lines before it settles on the player's, keeping the balls' size).
- Rule the Waves' sea fight named by its sea: taken, R387.

## Batch 75 — critic run 99 (focused, on 521f46e9): no blocking issue; `uiUxPolish` under its bar a third run (ADR-1300)

Run 98's three blocking issues are fixed (the critic checked R359's and R360's facts with scripts of its own). No
blocking issue. `naval` 8 (at its bar, up from 7), `diplomacyWarDepth` 7 (at its bar), `uiUxPolish` 6 (bar 7), every
other score 8. **The exit (ADR-829)**: `uiUxPolish` is under its bar in a third run running (97, 98, 99), and a run with
no blocking issue has a score under its bar, so the release check cannot start. ADR-1300 put the structural options to
the user, who chose the redesign of the diorama's short view (option 1): R349, R361 and R370 first (ADR-1301).

- [x] R370 **The diorama's hint stands on the player's front line and takes the taps meant for it** (R99-N1;
  uiUxPolish, naval; caused by R358, this cycle's): at 852 x 393 on the land page 13 of the player's 16 balls lie under
  the hint or within 16 px of it, and a tap on each puts the hint away and picks nothing (sea 11 of 12; 393 x 659 land 9
  of 13); the second tap works. The browser moves a tap near the hint onto it. AT: `critic/scripts/c99_hintTap.mjs 852
  393 land` (and sea, at each phone size) with no unit's tap taken by the hint; a case of `dioramaHint.spec.ts`, red
  before. A part of ADR-1300's redesign.
  Done (ADR-1302): the hint lets every tap through to the field (`pointer-events: none`), and on a phone it is a line
  in the folded strip, not over the field. `c99_hintTap.mjs` (critic probes copied to `.cache/probe` (their output kept out of `critic/`) on this build): taken by the hint 0 of 16
  (land 852 x 393), 0 of 32 (sea 852 x 393), 0 of 13 (land 393 x 659), 0 of 14 (land 393 x 852), 0 of 17 (sea 393 x
  852), 0 of 16 (land 734 x 343); run 99: 13 of 16, 11 of 12, 9 of 13. `dioramaHint.spec.ts` "a tap on a unit under
  the hint or next to it picks the unit" at four phone sizes on both pages.
- [x] R374 **On a phone held upright the standalone page's panels stand over the player's line** (found in R349's
  work, ADR-1301): at 393 x 852 with Auto-battle off, the player's sixteen balls lie under the orders and controls at
  the opening (the panels some 45 % of the view). Done with R349: the drawer is a phone's, upright too
  (`(max-height: 460px), (max-width: 560px)`). AT: `dioramaHint.spec.ts` at 393 x 852 and 393 x 659: the field above
  60 % of the view, and a tap on each of the player's units nearest the hint picks it.
- [x] R371 **The editor's hint on touch speaks of "the right button"** (R99-N2; editorScenarios): a phone has none,
  and the hint never says two fingers move the map (both gestures work). AT: on a touch page the editor's hint names
  a tap or one finger to paint and two fingers to move; a case of the editor's spec at 393 x 852.
  Done (ADR-1303): every editor and God Mode hint that says "click" or "the right button" has a finger's words
  (`<key>.touch`: tap, one finger to paint, two fingers to move the map), shown where any pointer is coarse
  (`useTouch`). `editorDrag1938.spec.ts` "on a phone held upright": the hint names one finger and two fingers, and
  neither a click nor the right button (red before: the words did not exist).
- [x] R372 **The editor's Undo and Redo are 55 x 19 px on a phone** (R99-N3; editorScenarios): the game's floor is 28
  px. AT: at 393 x 852 both 28 px or more high (a spec). And the lead, read not proven: a city tooltip over Berlin
  read "capital" after the capital moved to Frankfurt (`critic/shots/c99ed_2560x1305_C_unowned_15d.png`): traced, or
  shown to be a tooltip left open under a still mouse.
  Done (ADR-1303): on a phone Undo and Redo are 28 px high at least (the same spec: both 28 px or more at 393 x 852).
  The lead traced, and true: `relocateCapital` moved a nation's seat without moving `world.citiesVersion`, so the worker
  never sent the city list again and the page kept the old capital's gold dot and "capital" tooltip (a capture's
  return home did move it). It moves now; `capitals.test.ts` "a capital that moves is told to the page" (red without
  the change: "expected 0 to be greater than 0"). The seed-99 pin is unchanged (the sim's caches keyed on it give the
  same answers).
- [x] R373 **A quiet second decade on some seeds, and a United States at war at no snapshot in 25 years, hoarding its
  gold** (R99-N4, a lead; emergentDynamics): 0 wars at year 20 on 99601 and 98601; the USA's gold 838k to 873k at year
  25 on an income of 5.7k a month (`critic/c99_diag_*.log`). AT: traced in the strategic AI (what keeps the USA out of
  every war, what its gold is for), with a figure from `npm run diag` on the three seeds; a change of rule only by its
  own ADR.
  Done, traced, no rule changed: the USA is at war, between the snapshots. Over 25 years (`tools/diag/usaWars.ts`,
  every day's wars) it declared on Canada in years 7 and Mexico in 16 (99601, 214 days at war), on Canada in 5 and 13
  (99603, 415 days), on Canada in 8, Mexico in 17 and Guatemala in 19 (98601, 265 days); Canada and Mexico its puppets
  by year 20. Why so seldom: its aggression is 15, the pacifists' floor (`PACIFIST_BELOW`), so its daily draw to
  declare is `0.25 x 15 / 100` on its turn, and only on a neighbour. Its gold: in peace its army's upkeep is held
  under `peaceShare(15)`, about 14 % of its income, and no other order spends a treasury in peace (99601: 371k at year
  10, 873k at 25). The world's wars at a year's start: 0 in 3, 2 and 3 of the 25 years, 7, 9 and 9 at the most; no
  quiet decade. As SPEC's isolationist trait means; a sink for a peaceful treasury would be a design of its own.
- [x] R375 **`heroes1938.spec.ts` is red, 5 of 11, at HEAD and since 2026-12-12** (found at R366's gate, ADR-1301):
  the hero counters: Maus's never drawn at 20,000 m/px, a counter moving 17 px between frames (the bar 12), Yamato's
  reading "Yamato +1" at T0, counters cut by the screen's edge on a phone. Green at `4fe10d60` (12-09), red at
  `7ebaf6ad` (12-12) and at HEAD's code without R366. Unseen since: the gate runs only the specs that changed. AT: the
  commit that turned it red found, the cause fixed or the spec's bar decided in an ADR; the spec green.
  Done (ADR-1306): `7ebaf6ad` (ADR-1261, the user's "Keep heroes on their units", committed with no browser run) turned
  it red; its parent `671ec12e` is 11 of 11. The spec now checks ADR-1261's rule: a hero found on the counter that shows
  it, a fold's "+n", the box's middle from its place, a size against its own kind. 11 of 11, and 22 of 22 twice over
  at six workers.
- [x] R376 **Three more hero specs red since ADR-1261** (found at R366's second gate, ADR-1301): `heroNear1938` (4 of
  4: no hero stood clear of its place, a click under Yamato opened Yamato), `heroOrderLine1938` (2 of 2: no view read
  the line's pixels) and `heroLooks1938`'s R288c (desk and phone: a counter found by `d.hero`, markers under the
  Maus's vehicle). Red alike at `0eb094e9`. AT: each spec checks ADR-1261's rule and is green.
  Done (ADR-1307): `heroNear1938` checks every hero's marker on its place (within a stack's offset, 14 px; 0 px seen)
  and a full click round at a marker under it (`idsAt`: the hero, then what is under, then the hero); `heroOrderLine1938`
  reads both views (its skip of a marker on its place went) and the line starts at the box's middle; R288c finds a hero
  on the counter it is folded into and reads a fold at 3,000 m/px, no marker drawn over a hero's vehicle. Each green,
  and twice over at four workers. `MapView.heroLifts`, kept for them alone, goes.
- [x] R377 **R351 hid the played nation's own end alert on a desk** (found at R366's second gate):
  `newsForPlayer1938`'s R323 case could not press Show over the nation-ended screen. AT: on a desk the own end's alert
  keeps Show and offers no Resume; on a phone none lies over the screen.
  Done (ADR-1307): over the nation-ended screen an alert's Pause/Resume is hidden at every size, the alerts themselves on
  a phone (800 wide or 500 high and under). `nationEnded1938` 8 of 8 (desk: Show visible, no Resume; phone: hidden),
  `newsForPlayer1938` 5 of 5.
- [x] R378 **`phoneTaps1938`'s title case needs the replay's yearly starts** (found at R366's second gate): the year
  slider is drawn only with them (`npm run saves`, gitignored), so the four sizes timed out here. AT: the case checks
  the slider where the starts are built, the two buttons always.
  Done: as `directorFights1938` does, the slider is checked when `public/data/scenarios/1938h/start` exists, noted in
  the test's annotations otherwise; 12 of 12. The time-lapse's two plays, red at old code too, are this machine's
  (BLOCKERS, `knownRed.json`).
- [x] R379 **A second click under a hero can miss what is under it** (found at R376, read in `heroNear1938`): after the
  first click the camera eases toward the formation it opened (`followPicked`, PLAN 7.183), a few pixels off under a
  hero, so a second click at the same screen point may fall outside the round ADR-1261 (3) promises. AT: a spec clicks
  twice at one point with no camera reset and the second opens what is under the hero.
  Done, by a decision (ADR-1308): the round is the open formation's, not the point's. A click opens a formation and
  the camera centres it (PLAN 7.183), so "the same point" moves with any formation, a stack's too; a click where the
  hero is drawn after the follow opens the next under it (`heroNear1938`'s round, which puts the camera where it was
  before each click, is that click). No code changed.
- [x] R380 **In the ball look a click on a hero's vehicle outside its marker box opens the marker under it** (found at
  R376): `idsAt` reads the boxes, and the vehicle's picture is wider than the box. AT: a click on any drawn pixel of a
  hero's vehicle opens the hero first, or the rule decided in an ADR.
  Done (ADR-1308): a pictured hero's marker carries `hit`, its vehicle's drawn extent (`heroRect`, the rect its cover is
  reckoned by), and `idsAt` reads it. `counterHeroPinch.test.ts`, a new case red without it; `heroLooks1938`'s R288c
  checks the click area spans the vehicle's changed columns; `heroLooks1938`, `heroNear1938`, `heroes1938` 22 of 22.
- Run 99's other non-blocking issues are items already: R97-N1 is R349 (now 29 % in the game with the hint open, 22 %
  on the land page with it away; 852 x 393 46 %), R98-N1 is R361 (now also at 852 x 393, 99407: 556 px tall in 393),
  R98-N2 is R362 (57 hours under the plate), R98-N4 and R97-N5 are R364 and R353, R99-N3's panel over the bar is R368;
  R98-N3 was not reproduced (R363). R97-N2 to N4 (R350 to R352) and the sea summary's title (with R352) stand.
- The editor takes a gold of -5 billion or 10^15 without a word (run 99, a design objection; editorScenarios is at its
  bar): to "Found" if the user wants it; nothing breaks.

Design objections and ideas of the dimension under its bar (ADR-843): taken, or why not.
- A hint that a tap on the field puts away costs the first order near it; one that stands aside (a line in the bar,
  or a card with its own "Got it") costs none: taken with R370, held for ADR-1300.
- Total War's tutorial strip above the unit cards, never over the field; Company of Heroes' first-time cards on touch
  that pause the game: options for R370 and for ADR-1300's redesign.
- Rule the Waves' sea fight named by its sea or nearest coast: taken already (R352).
- Run 98's (retry without limit; a battle of days in two minutes; a whole front by hand in one hour): not taken, the
  user's decisions (ADR-1281, ADR-1283, ADR-1298).
- What `uiUxPolish`'s bar needs: R349 (`c99_fight.mjs 97405 734 343 touch JAP 25` `C.fieldShare` above 0.6, both lines
  in its `C_order` picture; `c99_hintCost.mjs 734 343 sea` `shareClosed` above 0.6), R361 (the summary inside at 734 x
  343, 97405, and 852 x 393, 99407) and R370: the one design question of ADR-1300.

## Batch 73 — critic run 98 (focused, on eb880c97): run 97's fixes re-run

Run 97's three blocking issues are fixed on the cases that found them. Run 98's three blocking issues: R346's touch
hint is never drawn on a phone, and two checker breaks carried from run 97 as non-blocking that CRITIC_PROMPT counts
as blocking (only `slowClick` is exempt). `naval` 7 (bar 8), `uiUxPolish` 6 (bar 7), `diplomacyWarDepth` 7 (at its
bar, but R98-B3 blocks); every other score 8. Blocking first, then the critic again (ADR-1138); Batch 72's open items
are done with these before that run.

- [x] R358 **The sea diorama's touch hint is hidden at every phone size** (R98-B1, blocking; uiUxPolish; R346's
  claim): `diorama.html`'s `@media (max-width: 980px) { #hud .hint { display: none } }` hides it at 393 x 852,
  393 x 659, 852 x 393 and 734 x 343. A short view shows the hint in some form (a line under the bar, a first-time
  card, a "?" that opens it), at least while nothing has been ordered; the land page the same. AT:
  `critic/scripts/c98_seaHint.mjs` gives the touch hint a box over 0 and on top at each phone size; a case of
  `dioramaSeaTouch.spec.ts` measuring the drawn hint, red before.
  Done 2026-12-15: under 980 px the hint stands over the field, above the bars, until the player's first order; a tap on
  it puts it away, "?" brings it back; the land page's hint speaks of taps on touch. `dioramaHint.spec.ts` red before on
  both pages at 393 x 852 and 734 x 343 (box 0 x 0; the land hint of clicks), green there and at 852 x 393 (at 734 x 343
  the first order's part is left out: R349's band is too thin to tap clear of the bars), the desk's hint unchanged; the
  critic's `c98_seaHint.mjs`: `display: block`, on top, at 393 x 852, 393 x 659, 852 x 393 and 734 x 343.
- [x] R359 **`farPort` broken on 97109** (R98-B2, blocking; naval; was R354's third case): "t542 farPort: 365 made
  landing 4 at Jiaxing, 25 days to its water; by Foochow 8" (`critic/c98_li/named_97109.log`). AT: the same setup
  gives 0 `farPort`, or the checker's reckoning is shown wrong and fixed; the case in `landingInvariants1938.test.ts`
  or the fuzz (EACH ITEM: a case the critic found goes into the checker).
  Done 2026-12-15: the checker's reckoning was wrong. t541's click made the landing at Jiaxing while Foochow, beside 365,
  was China's; Japan took Foochow in that hour (its controller 69 to 75) and the next hour the landing was Foochow's. The
  checker read the nearest port after the hour; it now reads it from before the hour the landing was made in. The case
  in `landingInvariants1938.test.ts` red before, green (29 of 29); the critic's setup, 120 days: 0 broken.
- [x] R360 **Random world 97003, day 0, a `lift` break** (R98-B3, blocking; diplomacyWarDepth; was R355): "NED declared
  on BRA over the sea, 0 men to lift for a room of 0" (`critic/c98_diploinv_97003r.log`); maybe the checker's first
  hour, then the fix is the checker's, traced. AT: `diploInvariants 97003 random` 0 broken.
  Done 2026-12-15: the checker's. The war is one the seed drew for the start (`randomDiplomacy`, ADR-785; the two land
  neighbours by Suriname), declared before the first hour and told in its events, which `lift` read as the AI's. `pile`
  and `lift` now leave out the wars the game began with. The case in `diploInvariantsOptions.test.ts` red before (the
  critic's line), green; the three diplomacy files 9 of 9; `diploInvariants 97003 random 1826`: 0 broken.
- [x] R361 **The battle summary card runs off the window at 734 x 343** (R98-N1; part of what `uiUxPolish`'s bar
  needs): 377 x 303 at y 46 in a 343-px window, its columns a word to a line, China's list cut. AT:
  `c98_fight.mjs 97405 734 343 touch JAP 25` `E.summary.inside: true`; a case of the link's spec at 734 x 343.
  Done (ADR-1302): the game's summary card is at most the window less 4 rem tall and its rows scroll; its columns no
  longer give a word a line. `c99_fight.mjs 97405 734 343` `E.summary` 367 x 289 at y 46, `inside: true` (run 99: 377 x
  303, false); `99407 852 393` 426 x 339, `inside: true` (run 99: 426 x 556, false). The diorama's own end card is
  inside the window on a phone too. `dioramaLink1938.spec.ts` (the summary inside at 734 x 343 and 852 x 393) and
  `dioramaHint.spec.ts` (the end card inside at four phone sizes, both pages).
- [x] R362 **The time-lapse plate can stand over a running world** (R98-N2): resumed while the plate loads, the world
  ran 126 hours in 4 s beneath it (`critic/c98_lapseRace.log`; R158's case by another door). AT: a spec: pause toggled
  in the same turn as `openTimeLapse`, the tick does not move while the plate is up.
  Done: `openTimeLapse` shows the plate only if the game is still paused once the record has come; a resume meanwhile
  wins, as it closes an open plate (R158). `timeLapse1938.spec.ts` "resumed while the time-lapse loads": running, no
  plate (red without the change: the plate up over a running world).
- [x] R363 **One monkey of twelve ended with the game "running" and the tick still for 25 s or more** (R98-N3; not
  reproduced; `critic/c98_mky_98803_first.json`, and a second still end under an open time-lapse). AT: traced (worker
  or view) with a test of the cause, or two more runs of 98803 at 2560 x 1305 with the tick moving, the trace in
  BLOCKERS.
  Done by the AT's second branch: two more runs of 98803 at 2560 x 1305 ended with the tick moving (3,210 to 3,333;
  10,053 to 10,240), 0 page errors; BLOCKERS has the runs. Not traced: not seen again in seven tries.
- [x] R364 **"Fight this battle" is offered where none opens, 18 of 13,923** (R98-N4): an engaged formation whose
  only enemy in reach is on the retreat (`critic/c98_offerTruth_98901.log`); R347 said the panel offers no fight it
  would not open. The worker's offer and `gameBattleOf` agree. AT: `c98_offerTruth.ts 98901 240 24` 0 that do not
  open; a case of `battleResult1938.test.ts`.
  Done (ADR-1304): the panel's offer asks `handedBattle`, the worker's own rule. `tools/diag/offerTruth.ts 98901 240
  24` (the critic's probe asking the real rule): 13,862 offered, 0 that do not open; the 18 with no battle are not
  offered. `battleResult1938.test.ts` "fought by hand, ... after a save and a load too": after a reload the worker's
  panel offers no formation a fight the worker would not hand over; red with the old offer.
- [x] R365 **A sea battle both sides break off returns its winner as retreating** (run 98, naval; 33 of 600 AI
  battles, `critic/c98_seaWin.log`): `stepSea`'s rule "Both break off: the field is nobody's", in no ADR. AT: decided
  in an ADR (kept and named on the summary, or the side with more left holds), the summary saying which.
  Done (ADR-1305): the side with more left holds; none of the winner's fleets is returned as breaking off, so the
  summary shows "Won" and no "retreating" on its side. `dioramaSea.test.ts` "both sides break off": four battles given
  up by both in one minute, the winner's fleets not breaking, the loser's with ships left breaking; red with the old
  rule.
- [x] R366 **"Fight this battle" only where the game is fighting** (run 98's objection, taken; ADR-1298, the user's
  decision): on 97405 the game's hour had 0 men lost either side, and by hand it was a rout. The panel's button and the
  worker's `gameBattle` only for a battle whose formations lost men in the hour just played (`battleLosses`, either
  side); the mark kept past the tick and through a save. AT: a case of `battleResult1938.test.ts`, red before: a battle
  of formations in contact with no loss in the hour is not handed over, and one with losses is, also after a save
  and load; the link's spec: no button on such a formation; `c98_offerTruth.ts` with the rule, every offer opens.
  Done (ADR-1304): `handedBattle` needs a loss in the hour just played; the hour's losses kept until the next combat and
  saved. `battleResult1938.test.ts`: with the losses every battle is handed over after a save and load; with its
  fighters' losses taken away, a battle in contact is not handed over and its result is refused (red without the
  rule); a result taken clears its fighters' marks, after a load too (red without it). The link's spec: the worker's
  panel is checked in the unit case (no formation offered that is not handed over); a paused world with a battle of no
  loss is not reachable in the browser on demand. `offerTruth.ts` with the rule: every offer opens; 43 live battles of
  13,923 not offered for an hour of no loss.
- Run 98's lead, read not proven: R347's hour lives in the worker (`server.ts` `fought`), not in the world; a save or
  a reload clears it, and the sim takes a second result at the same tick when nobody retreats. With R364: the AT
  includes a reload. Taken (ADR-1304): the mark is the world's, a result clears the hour's marks of its fighters.
- The sea summary's title "The battle" and a tap on the sea beyond the field that says nothing (run 98, naval): with
  R352 (the title), and R358 (the hint says where the field ends).
- At 734 x 343 the editor's panel and its import button lie over the bottom bar (run 98, the walk; as run 96): to
  "Found" (not this cycle's); the user's pick, R368.

Design objections and ideas of the dimensions under their bar (ADR-843): taken, or why not.
- Run 97's three (retry without limit; a battle of days in two minutes with its losses at once; the sea-meet pause
  on by default): not taken, as Batch 72 says; the user's decisions (ADR-1281, ADR-1283, ADR-1295).
- The whole front fought by hand in one paused hour, each battle at the diorama's bloodier rate (five in a row on
  97401): not taken, the user's decision (ADR-1298): no limit on battles fought by hand in an hour.
- A battle offered and fought to a rout that the world's own reckoning would not have fought that day (97405): taken,
  the user's decision (ADR-1298), R366.
- Total War's queue of a turn's battles, each with auto-resolve beside it: not taken now (a new screen); it would
  answer R364 too. Put to the user with this run.
- Rule the Waves' sea fight named by its sea or nearest coast: taken, with R352 (the sea summary's title).
- What `naval`'s bar needs: R359, and `landingFuzz --seeds 15` on new seeds with no rule but `slowClick` broken
  (R354). What `uiUxPolish`'s bar needs: R358, R349 (with the sea page at 734 x 343, `canvasShare` above 0.6) and R361.

## Batch 72 — critic run 97 (focused, on 57359982): the battle fought by hand

Run 97's three blocking issues, its non-blocking ones and the two leads it read in the source, all in the battle
diorama's link to the game (ADR-1281 to ADR-1295). `uiUxPolish` 6 (bar 7), `naval` 6 (bar 8), `diplomacyWarDepth` 6
(bar 7); every other score 8. Blocking first, then the critic again (ADR-1138).

- [x] R346 **A sea battle cannot be ordered by touch** (R97-B1, blocking; naval, uiUxPolish): on a phone a tap with
  ships picked drops the pick and orders nothing; `seaMain.ts` orders only by the right button. A tap with ships
  picked is the order (an enemy ship: at it; water: there), as on the land page, and the hint says so on touch.
  AT: `critic/scripts/c97_seaTouch.mjs 393 852 touch` shows the picked ships aimed at the tapped enemy and under way
  after the tap on water; a case of `dioramaSeaLink1938.spec.ts` or a spec of the sea page by touch, red before.
  Done 2026-12-15 (ADR-1296): `dioramaSeaTouch.spec.ts` green at 393 x 852 and 852 x 393; the critic's probe at both:
  32 picked, 32 aimed at the tapped ship, 32 under way after the tap on water; the hint says "Tap ...".
- [x] R347 **An accepted battle is fought again in the same hour, without limit, against the men who just retreated**
  (R97-B2, blocking; diplomacyWarDepth): after the accepted first round three more at one tick destroyed the rest of
  a 6,422-man division; the sim holds a retreating formation out of every battle (`combat.ts`), `gameBattleOf` still
  hands it over. `gameBattleOf` leaves out formations on the retreat and is no battle when a side is then empty.
  AT: a case of `battleResult1938.test.ts`, red before: after a result that sends a side on the retreat, the battle
  read again has none of the retreating, and is null where that empties a side; `c97_fight.mjs` round 2 is refused.
  Done 2026-12-15 (ADR-1296): the case red before ("279 on the retreat" still handed over), green; and the worker hands
  over no formation of a result in its hour, the panel's button gone (`dioramaLink1938.spec.ts`). The critic's probe
  with AGAIN=4: Yangquan not offered again; its later rounds are other battles (Taiyuan, Xiangtai, Handan), each once.
- [x] R348 **The fleet that wins a sea battle fought by hand is returned as breaking off** (R97-B3, blocking; naval):
  4 of 4; once the last enemy is off the water the winner has "nothing that can hurt the enemy" and is marked
  leaving in the battle's last minute. The battle is called over before that minute's break-off test. AT: a case of
  `dioramaSea.test.ts`, red before: in six battles fought to an end no fleet breaks off from a sea the enemy has left
  (a winner's fleet still goes by the game's two rules while the enemy is there: under half its ships, or hit with no
  weapon against what is left; ADR-1296); the summary in `dioramaSeaLink1938.spec.ts` has no winner's fleet
  retreating that has half its ships.
  Done 2026-12-15 (ADR-1296): the case red before (seed 1, minute 118), green; the critic's `c97_seaMeet 97411`:
  `breaks` false for Japan's fleet, "Battle squadron 8 of 16 left" with no "retreating".
- [x] R349 **The land diorama's panels cover the field on a phone held sideways** (R97-N1; what `uiUxPolish`'s bar
  needs): at 734 x 343 and 852 x 393 the field is a band 50 px high. On a short view the order row and the speed
  row fold behind one button and the two sides and the title are one line. AT: both lines of balls in sight between
  the panels at both sizes (`critic/shots/c97fight_97405_734x343_JAP_C_order.png` taken again), a spec measuring the
  canvas's clear band.
  Done (ADR-1300's redesign, ADR-1302): on a view under 460 px tall the top bar is one line; on every phone the orders
  and controls fold behind one button (☰), a drawer over the field that the next order closes, and the field stays
  fitted to the folded strip. Field share (critic probes copied to `.cache/probe` (their output kept out of `critic/`) on this build): `c99_hintCost.mjs` 734 x 343 land 0.89, sea
  0.89, 852 x 393 land 0.89, sea 0.89, the hint open or away (run 99: land 0.21 / 0.22, sea 0.28 / 0.35); in the game
  `c99_fight.mjs 97405 734 343 touch JAP 25` `C.fieldShare` 0.88 (run 99: 0.29), the order taken (`own: true`), and
  `99407 852 393 touch CHI 20` 0.89. Both lines are in sight on the standalone page at 734 x 343; in the game the
  camera opens on the player's line at every size, the desk's too (`critic/shots/c99fight_97401_2560x1305_JAP_C_open.png`),
  which this item leaves as it is. `dioramaHint.spec.ts`: the field above 60 % of the view at four phone sizes on both
  pages, the drawer opened by ☰ and folded by an order, the field's fit unchanged by the open drawer.
- [x] R350 **The sea-meet notice's buttons are 22 to 24 px high on a phone** (R97-N2): the game's floor is 28. AT: a
  spec at 393 x 852: each of the notice's three buttons 28 px or more high.
  Done: on a phone the notice's two buttons are 28 px high at least and its × 28 x 28 (`style.css`).
  `dioramaSeaLink1938.spec.ts` checks the three at 393 x 852 on the notice the game raised.
- [x] R351 **The played nation's alert lies over the nation-ended screen** at 734 x 343 and 852 x 393, and offers
  Resume to a nation that is gone (R97-N3; since ADR-1263). AT: `nationEnded1938.spec.ts` at those sizes: no alert
  over the screen's title or reason.
  Done: the nation-ended screen hides the player's alerts, as the panels do, so no Resume is offered to a nation that
  is gone. `nationEnded1938.spec.ts` at 1400 x 800, 393 x 852, 852 x 393 and 734 x 343 (new): with three alerts the
  alerts are hidden and the title and reason are on top; 8 of 8.
- [x] R352 **One division, three totals on the diorama's end card; "over 1 days"** (R97-N4). AT: the card's lines
  count the same men (the formations that fought), and a single day reads "1 day"; a case of `dioramaHandover` or
  the link's spec.
  Done: on a battle of the game's the side line counts its formations' men; the game's reckoning counts men too
  (`leftToGame`'s `menBefore` and `men`: each element's strength by its unit's men). One day reads "1 day", on the card
  and on the game's summary. `battleResult1938.test.ts`: the game's men of each formation are the diorama's, and
  "1 day". `dioramaLink1938.spec.ts`: each side's "of N men" equals the game's line, and the division lines add up to
  the player's side.
- [x] R353 **"Fight this battle" on a battle that ended in that hour is silent** (R97-N5): the press does nothing and
  the game runs on. It says the battle is over. AT: a case of the link's spec.
  Done: a press that finds no battle leaves "This battle is over" where the button was, for that hour. Since R366 the
  button is offered only for a battle the worker hands over, so this is the press that races the hour.
  `dioramaLink1938.spec.ts`: after the battle's result, a press shows the words and no button.
- [x] R354 **`landingFuzz` 3 of 90 on new seeds** (R97-N6; `slowClick` 2 on 97105, `farPort` 1 on 97109; R96-N6's named
  setup 30041 still 1 broken). AT: `landingFuzz --seeds 15 --first 97101` 0 broken, or each traced to the checker.
  Run 98: 0 of 90 on 98101 on; 97105's two `slowClick` and 30041's stand; 97109's `farPort` is R359 (blocking).
  Done (ADR-1308): at `5353a885` 2 of 90 (97105's two `slowClick`; 97109's `farPort` gone with R359). Traced to the
  bound: at t118 no group was idle, so `bestWayHours` took the busy group 1144 as if it came straight to the port,
  though it was carrying 365 to its landing: 5.6 days, against 7.2 from where 1144 landed 365 (t159). 366 was ashore
  after 14.0 days, within that week. A group carrying a sailing landing's divisions now comes from that landing's
  water. Both 97105 runs 0 broken (366 still ashore after 14.0 days: no play changed); `landingFuzz --seeds 15 --first
  97101` and `--first 98101` 0 of 90 each; `landingInvariants1938` and `slowClick1938` 32 of 32; the pin unmoved.
  30041's one, a port kept by a landing whose lead left, stands on the watch list.
- R355 (random 97003's `lift` break, R97-N7): blocking in run 98, moved to R360.
- [x] R356 **The worker names a battle's units by the 1938 tables for any scenario** (run 97's lead, read not tested;
  `server.ts` `gameBattle`, `gameSeaBattle`). AT: a battle read in the random world names its own units, or the
  button is not offered where the tables are not the world's.
  Done (ADR-1309): read, every world with rules has the 1938 tables (the random world copies `RULES_1938`, the
  replay's only names more nations; rules are not saved, each scenario sets its own), so the names were right. Now
  by rule: `battleTables` gives the 1938 ids only where they are the world's own tables, else none, and then no
  battle is read (land or sea) and the panel offers none. `battleResult1938.test.ts`: the random world's tables are
  1938's, the toy world's none; with tables of its own a 4320-hour world offers no fight (red without the guard).
- [x] R357 **A carrier's squadrons lost in the sea diorama are not in the result the world takes** (run 97's lead,
  read not tested; ADR-1292's `SeaResult` has ships only). AT: decided in an ADR: aircraft lost come back as the
  land result's wings do, or the diorama's sea loses none.
  Done, by a decision (ADR-1309): the diorama's sea loses no aircraft, as the game's own sea battle loses none (no
  fire at aircraft in either); a carrier the result sinks takes its squadrons with it in the world (the air system's
  rule, PLAN 5.8j), as after the game's own. `dioramaSea.test.ts`: a carrier's squadrons strike through a battle and
  are as they came; the result is of ships alone.
- The sea summary's title is "The battle", no place (run 97, naval): with R352.
- The sea diorama has no hint of how to order on a phone (run 97, uiUxPolish): with R346.
- R96-N1's cue, on top since its fix, covers the Actions tab it points to (run 97, uiUxPolish): to "Found" (not
  this cycle's).

Design objections and ideas of the three dimensions under their bar (ADR-843): taken, or why not.
- Retry without limit, the result held until accepted (ADR-1283): not taken; the user's decision ("fighting by hand
  always beats auto-resolve"). Put to the user with this run.
- A battle of days fought in two minutes with the clock stopped, its losses the whole battle's at once: not taken;
  the user confirmed that no game time passes and losses are not capped (ADR-1281). Put to the user with this run.
- The sea-meet pause is on by default (ADR-1295): not taken; the user asked for the pause, and it has a setting.
  Put to the user with this run.
- The diorama's look and the game's are two products: not taken; the diorama's look is the user's brief.
- Total War's rule (a beaten army that retreats is not attacked again that turn): taken, R347.
- A sea fight ends on the loser's disengagement only, the winner holds the water: taken, R348.
- A phone's command card folded behind one button: taken, R349.

## Batch 74 — the Found list: the user's pick of 15 December 2026 (ADR-1299), all of it, after Batches 73 and 72

The three entries of "Found, for the user to pick" after critic run 98, the user's choice: "We can queue the found
items, but don't work on them as part of blocking issue iteration". Placed below Batches 73 and 72, so the work
reaches them only when those are done: none is taken while a run's blocking issues are open, and no critic run waits
on them.

- [x] R367 **R96-N1's cue covers the Actions tab it tells the player to open** (seen at critic run 97; since R329's fix
  put the cue on top): `critic/shots/c96cue_852x393_BRA.png`; on a phone the player cannot press what the cue names
  until it is closed. AT: at 852 x 393 and 393 x 852 the cue and the Actions tab do not overlap (a spec measuring both
  boxes, red before), and the tab takes a tap with the cue up.
  Done: on a phone (800 wide or 500 high and under) with the nation's panel open, the cue stands at the foot of the
  view over the bottom bar and the banners; on a short view it is given a width (from the middle, its own stopped at
  half the view's: 367 px at 734, four lines). `starts.spec.ts`'s R329 case at 852 x 393, 734 x 343, 393 x 852 and
  393 x 659: the cue's box and the Actions tab's apart, a tap opens Actions with the cue up; red before at all four
  (the tab 20 px under the cue's top), 4 of 4 after.
- [x] R368 **At 734 x 343 the editor's panel and its import button lie over the bottom bar's Map, Statistics, History
  and Relations** (seen at critic runs 96 and 98, the walk; `critic/c98_c96_uiWalk.734_343_touch_a.log`,
  "editor-btn"). AT: at 734 x 343 and 852 x 393 with the editor open, each of the four buttons is on top at its middle
  and takes a tap (a spec, red before).
  Done: on a phone the editor's panel ends above the bottom bar (`--bar-top`, the bar's own top), not 5 rem from the
  foot. `phoneTaps1938.spec.ts`, new, at 734 x 343 and 852 x 393 touch: each of the four on top at its middle and a
  tap reaches it; red before at 734 x 343 (the scenario's name, its export and the panel over them), 2 of 2 after;
  `starts`, `editor1938`, `phoneTaps1938` 27 of 27.
- [x] R369 **Three unit files are red alone on the development PC at HEAD's source** (seen at ADR-1265's gate, 12
  December 2026; `nextVoyageDays1938` red there at its own commit of 10 November): `nextVoyageDays1938` (3 of 4),
  `landingInvariants1938` (seed 28037, 1 of 28), `snapshot-perf` (over its 90 s); the nightly run is green. BLOCKERS has
  what was read. AT: what of the machine moves those seeds' worlds traced and fixed so the three are green alone on
  that PC, or the cause shown to be the machine's and each on `tools/gate/knownRed.json` with its BLOCKERS entry; the
  timing test's budget set from a measure.
  Done: resolved on 12-14 (ADR-1284, `docs/BLOCKERS_DONE.md`: the perf test's world one ocean until its first sync,
  the landing helper's shuffle ordered by the engine, Node 26's otherwise; both mended in the tests). Alone here on
  2026-12-16: `nextVoyageDays1938` 4 of 4, `snapshot-perf` 1 of 1, `landingInvariants1938` with `slowClick1938` 32 of 32.

## Batch 71 — the Found list: the user's pick of 9 December 2026, after Batch 70 (ADR-1240), all of it

Both entries of "Found, for the user to pick" after Batch 70, the user's choice.

- [x] R344 **A time-lapse begun while a hero's counter is on its way may draw on for ever** (seen at R338; since R143b):
  a time-lapse skips the counters' draw, so a lift easing at its start keeps `Counters.animating` true until it ends,
  as R338's fade did. AT: a hero's counter set on its way, then a time-lapse opened: no frame drawn 2 to 4 s after, as
  R338's spec measures (a case of `heroCountersRest1938.spec.ts`, red before); the counters take their places when it
  closes.
  Done 2026-12-09 (ADR-1241): a time-lapse's frame lets the lifts go. Red on HEAD (121 frames in 2 s), 48 of 48 green
  at eight pages with R338's cases.
- [x] R345 **On a phone, closing a hero's panel blinks the other hero counters** (seen at R341; since R152): the
  counters ease back 87 px over 0.3 s, and on the way the T-42's is not drawn for 250 ms and the Hood's goes out twice
  (seed 5521's start). AT: on R341's frame record (390 × 844, seed 5521, the Sovetsky Soyuz tapped, its panel closed),
  every hero counter drawn at the start view is drawn in every frame of the ease back, at 60 frames a second and at a
  tenth of that (a spec, red before); `heroes1938` and `heroCountersRest1938` green.
  Done 2026-12-09 (ADR-1242): a counter beside a panel is kept off others by where it goes, not by where it is on its
  way. `heroCountersClose1938.spec.ts` red on HEAD 4 of 4, 16 of 16 green at eight pages.

## Batch 70 — the Found list: the user's pick of 9 December 2026 (ADR-1232), all of it

Every entry of "Found, for the user to pick" at `release-2026-12-09`, the user's choice ("all of them"). What a player
sees first, then the director, then the tests and the gate.

- [x] R335 **A tap that opens a panel also taps what the panel puts under the finger** (seen at R331; since the phone's
  panels): at 393 × 852 a tap on the map at y 420 opened Germany's panel, and the same tap's click landed on its "At war
  with" chip, opening France's menu. AT: at 393 × 852 and 852 × 393, with touch, a tap at each of five heights of the
  map that opens a nation's panel opens no menu and changes nothing in the panel (a spec, red before at y 420); a
  second tap on the chip still opens its menu.
  - Done (ADR-1233): the click after a touch tap the map acted on is dropped where it lands off the map.
    `ghostTap1938.spec.ts`: four heights at each size (upright: Take control, the tab, a trait chip, a war chip;
    sideways: the name, Take control, the tab, a trait chip), no menu, the same nation, tab and view; a chip
    tapped at once after a tap opens its menu. Red on HEAD at both sizes, the war chip's menu alone too (y 387).
    Not five heights: the panel puts four buttons over the map at each. Seen with Playwright's touch only.
- [x] R336 **A played nation that has ended is "Playing #13" in the top bar** (seen at R323; since PLAN 7.176a): Hungary
  played and annexed, the bar reads "Playing #13 · 0 selected". AT: the bar names an ended played nation by its name
  (a spec on the annexed played nation, red before). What its end does to the play (a screen, the watching view) is
  not this item: R336b.
  - Done: the bar takes an ended nation's name from the statistics' ended nations, as the map's tooltip does
    (`App.tsx`, `endedName`). `newsForPlayer1938` R323's case: "Playing Hungary · 0 selected" after the annexation
    (HEAD: "Playing #13"), and read every frame from the annexation on, no other text (HEAD red).
- [x] R336b **A played nation's end is a screen to choose** (ADR-1232 (b), the user's decision): when the played
  nation ends, the game pauses and a screen says so (how it ended, by whom) and offers to watch on or to pick a nation
  among those alive. AT: on the annexed played nation (R336's case) the screen within a second of the end, the game
  paused; Watch on runs the director with no nation played; a nation picked is played, in view, paused; on a desk and
  at 393 × 852 every button on screen and 28 px or more on a phone; a loaded game of an ended nation shows it again.
  - Done (ADR-1232 addendum): `NationEnded.tsx`, the worker's stop at the end and at a load, `playerEnd`.
    `nationEnded1938.spec.ts` (7): at 1400 × 800, 393 × 852 and 852 × 393 the game stopped 1 hour after the end (at
    ×3 and at Max; the page's pause alone, 6,018 hours at Max), the screen 268 to 285 ms after the worker's pause
    reached the page (at Max in the same frame), "Hungary was annexed by Germany", every choice on top, with three
    alerts too, 28 px or more on a phone; Settings' Main menu on top while open, the screen back after; Watch on: no
    nation, the director on, the clock running, the screen not back; a collapse: "Hungary collapsed"; Poland picked:
    played, its panel, the camera on Warsaw, paused, the bar never Hungary again; a save of the end loaded at Max:
    the screen, paused within an hour of the save. Shots `docs/evidence/R336b/`. At 852 × 393 three alerts cover
    its title and line (its choices on top; an alert's × uncovers them).
- [x] R337 **A hero tank's shot starts short of its drawn muzzle at T3** (seen at R288b; since ADR-789): `originOf`
  (`src/render/fx/fire.ts`) takes a division's muzzle, so the flash stands on the hero's larger hull. AT: in both looks
  a hero tank's flash within 2 px of its drawn muzzle at T3 (a case in `muzzles1938.spec.ts`, red before).
  Done (ADR-1234): each hero tank's main gun is one record its picture is drawn from, in each look, and the flash
  leaves its end. The case is in `heroLooks1938.spec.ts` (its helpers): the seven tanks at 15 and 6 m/px in both
  looks and at 2.5 in the classic one, two facings, two turret angles: at most 0.9 px at 15 m/px; red on HEAD.
- [x] R338 **With heroes on, the view can draw on for ever after a zoom in from the world's counters** (seen at R290;
  since R152): a hero's counter easing when the counters go leaves `Counters.animating` true. AT: after a zoom from T0
  to T1 with a hero's counter easing, the page stops drawing within 2 s at rest (a frame count, red before), on 8
  runs of 8.
  Done (ADR-1235): a frame that draws no counters lets their heroes' lifts go, as the markers'. In
  `heroCountersRest1938.spec.ts` (new) frames at rest 0 in both looks, 16 of 16; 120 a 2 s on HEAD, 16 of 16.
- [x] R339 **Watched, a cut of the director seldom has a fight in view** (measured at R312; since R142): in Watch mode
  at four days a second, no formation in view was in contact for 78 to 95 % of a cut's time in the replay, 43 to 67 %
  on seed 99. AT: on R312's measure (two minutes, 1400 px wide and a phone; the replay from 1938 and from 1941, and
  seed 99), a cut has a formation in contact in view for 50 % of its time or more where the world has contact anywhere
  at that hour, and the news cuts keep their captions (R279); the bar and the measure in an ADR before the code.
  Done 2026-12-09 (ADR-1236): the cuts aim toward the fights, a row near one first, a fight with no caption when
  nothing waits, a taller cut on a desk; worst of three 60 to 95 % (HEAD 36 to 78 %).
- [x] R340 **`maxGlide1938` red one run in three or more on the performance cores** (seen at R328): "a sprite starts
  where it was drawn" reads 0.034 for a bar of 0.02. AT: its cause found; 20 runs of 20 green pinned to the
  performance cores, the bar unchanged.
  Done 2026-12-09 (ADR-1237): the test read its clock before the view's; it now reads at the view's arrival. 40 of 40
  green at 8 workers, each 0.0000.
- [x] R341 **`heroes1938` "R14 (phone)" red about one run in eight under load** (seen at R290 and R292d): hero 1473 not
  reached by taps on its counter. AT: its cause found (the trace kept); 24 runs of 24 green at eight pages at once.
  Done 2026-12-09 (ADR-1238): with the panel closed the hero counters were still easing back, the T-42's not drawn;
  the test now taps them at rest at their places. 24 of 24 green at eight pages, desk and phone. The frames kept in
  `docs/evidence/R341/frames-after-reset.txt`.
- [x] R342 **Five browser tests red, or red at times, on `release-2026-11-30`'s code** (run 1 December 2026):
  `nukeAlertTwo1938`, `enemyClickPanel1938` seed 6827, `cityNames1938`, `warBannerRows1938` "a phone's row". AT: each
  run 8 at once (`--repeat-each=8 --workers=8`) on HEAD; one red has its cause found and fixed, then 16 of 16 green.
  Done 2026-12-09: none red on HEAD (4fe10d60), so no cause to find: 8 at once, then 16 at once, on chromium and
  swiftshader, 552 of 552 green. The part of the AT that fixes a red had nothing to act on.
- [x] R343 **Two more files a test reads that no gate runs it for** (seen at R276): `replayProof.test.ts` reads
  `docs/replayProof.json`, a document; `gate.test.ts` reads `tests/sweep/baselineHash.test.ts`, which `vitest
  related` does not follow. AT: a change of either file alone plans its test in `npm run check` (cases in
  `gate.test.ts`, red before).
  Done 2026-12-09 (ADR-1239): `READ_BY` in `tools/gate/check.ts`; each file alone plans its reader. The case in
  `gate.test.ts` is red with the planning taken out.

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
