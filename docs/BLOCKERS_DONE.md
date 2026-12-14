# BLOCKERS: resolved

The resolved entries of BLOCKERS.md, moved here on 2026-11-02 (ADR-804) in the order they stood. Searched, not
read. New resolved entries are moved here when they are resolved.

### RESOLVED 2026-12-14 (ADR-1284: the perf test's world was one ocean and its first sync divided it into sea zones; the landing helper's shuffle left its order to the engine, and Node 26 orders otherwise than Node 24; both mended in the tests, green here) · Three unit files red alone on this PC at HEAD's source: the gate cannot pass a change of `package.json` here (2026-12-12, ADR-1265)
- **The bar:** `npm run check` green before a commit. A change of `package.json` runs the unit tests in full, and the
  unit stage fails on any test red in the run and again alone (`tools/gate/check.ts`; `knownRed.json` is read for
  the browser stage only).
- **What was read** (Windows 11, Node 26.13.0; the diorama's gate, 51 min: 9 files red in the full run, 6 of them
  green alone): red again alone, 5 tests of 3 files:
  - `nextVoyageDays1938.test.ts`, 3 of 4: "273 left for the next voyage: expected null not to be null"; "366 left
    for the next voyage: expected 0 to be greater than 0"; "the day-19 save holds a division left: expected 0 to be
    greater than 0";
  - `landingInvariants1938.test.ts`, 1 of 28 (seed 28037, Japan, 2 groups): "366 told the hour its landing sailed
    without it: expected -1 to be greater than 179";
  - `snapshot-perf.test.ts`: timed out at 90 s, its full sync 101.7 s (512 tiles), steady median 1.36 ms.
- **Not the change:** the same three red in a worktree of `a4099577` (HEAD's source, no `.cache`, the same
  `node_modules`): the same 3, the same 1 of 28, a full sync of 113.5 s (97.8 s with the run held to the performance
  cores, `start /affinity FFFF`: not R328's cause). `nextVoyageDays1938` is red the same way at `d5e91fa8`, the commit
  that last changed it (10 November). The nightly run on `717daf43` (Ubuntu, Node 24; nothing of the sim changed
  since) was green, and the pin of seed 99 is green here (`baselineHash.test.ts`, 47 s).
- **The cause:** not traced (ADR-1191). The landing tests each need one seed's world to leave a division behind at a
  port; here those worlds do not. Something of the machine moves them and does not move seed 99's first year: Node's
  version is a guess. `snapshot-perf` was on the watch list (18 November: 45 s alone); alone it now takes over 90.
- **Left:** for the user: whether a commit may go past these three on this PC (the diorama's is held for that), and
  whether the cause becomes an item (ROADMAP's "Found, for the user to pick").

### R260 (5): Normandy's 173 of 200 samples, "as it is", reads 158 on the own seed (2026-11-30)
**RESOLVED** 2026-11-30: accepted as read (the user, ADR-1199).
- **The bar:** critic run 93's "Fixed when" (5): R92-B1's cases, Normandy's 173 of 200, Uranus's 27 of 28 and the
  checker's six seeds stay as they are. All else of R260's AT holds (ROADMAP).
- **What was read:** 173 with R260a, R260c and the rings of the draft; 158 once the German stages' rings take in the
  Crimea's southern tip (a Soviet cell at Yalta before). Sixteen seeds: mean 165, least 146; HEAD on six: 159, 147.
  With R266 and R265b (2026-11-30) the own seed reads 153, least of sixteen 148.
  With R254, R255, R250 and R249 (2026-11-30) it reads 188, over the bar; least of sixteen 148, mean 164.
  The replay's standing bar (67) holds.
- **The user's decision:** the bar as met by that course (188) is accepted, or the tip is left out and the replay proved again. R260's
  code is in meanwhile; its box is open; the loop takes R265 with R244b.

### R265: R263's "without a red line" and the tick of seed 3 (2026-11-30)
**RESOLVED** 2026-11-30: accepted as read (the user, ADR-1199).
- **The bar:** critic run 93's: R263's comparison with no red line against the commit before; the tick within 3 %.
- **What was read:** 18 red lines, 17 within the spread of the seeds (how ADR-1195 reads the bar), one beyond: the Axis's men in
  the East on 20 March 1945, -10 to -15 % on three seeds (`docs/evidence/R265/red-lines.txt`). The tick: own seed and
  seed 1 0 to -2 %, seed 3 +5 to +8 %, its course having more formations and more in the fight (the rule's own calls 0.8 %).
  Also read: the hand-placed test's stranger is a nation in no war (its march home crosses any ground but an enemy's,
  ADR-169), so it is asked not to fight, and not that it does not cross.
- **The user's decision:** accept the three readings, and the box is ticked; or name which is to be worked on. The code is
  in; R265's parent box is open; the loop takes R254, R255, R250, R249.

### RESOLVED 2026-11-26 (ADR-1156: the test waits for the section of its zoom; green on the GPU and on SwiftShader, off `tools/gate/knownRed.json`) · shipMarks1938's T3 test, again: red at 16.5 px against 17 in a gate and on HEAD (2026-11-18); on `tools/gate/knownRed.json`
- **The bar:** at 20 m/px on the fleets of seed 2251's first Italy-UK sea battle, a destroyer's median hull length over
  17 px (`shipMarks1938.spec.ts`, PLAN 7.35c; about 19 by the rule). Resolved once on 2026-11-03 (`docs/BLOCKERS_DONE.md`).
- **What was read:** red in R139's gate and again alone, 16.5 px (7 destroyers). By hand on the R139 code 7 of 7 green
  (17.5-18.5); on 8fe68e51 without R139, 1 of 2 red at 16.5, the same fleets at (1074.8, 329.3) and (1071.9, 330.5),
  per ship 15.5-17.5 in the red run and 15.5-20 in the green. The world is the same each run; the frames' timing moves
  the measure, as on 2026-11-02. No drawing of ships changed.
- **Left:** a measure that does not hang on one frame (the median over several draws, or ships at rest); the test is not
  changed here. It leaves the list when it passes in a review.

### RESOLVED 2026-11-17 (green 3 runs of 3 on both projects, off `tools/gate/knownRed.json`) · `seaRow1938`'s Speed x1 test red on this machine again, the code not its cause; on `tools/gate/knownRed.json` (2026-11-08, R53g)
- **The bar:** from the row of Germany's and Britain's sea battle (seed 5591, hour 45), at Speed x1 for 6 s, a frame
  with both sides' ships' tracers on the screen (`seaRow1938.spec.ts`, PLAN 7.22a). Resolved once (docs/BLOCKERS_DONE.md,
  2026-11-03: green alone in a review).
- **What was read:** red in R53g's gate and again alone; then alone 1 of 2 with R53g, and on HEAD `db7953f0`'s battle
  rule (R53g's sim change stashed) 1 of 3. Each run the same battle, 25–27 frames in 6 s (SwiftShader), 6 ticks, at most
  1 German tracer and 4 British at once; it passes when the one German tracer and a British one share a frame. The machine
  idle (load 5 %, no node or Chrome left over).
- **Left:** the test leaves the list when it passes here twice running. The test is not changed. Nothing waits on the user.

### RESOLVED 2026-11-17 (the file green 3 runs of 3 on both projects, France named) · `godUi1938` "Revive after a Kill": France's name not on the map after its revival (2026-10-18, PLAN 7.25d)
Red at `7302970` (before 7.25d's change, stashed) and after it: `expect.poll(... nationLabels ...
l.id === FRA ...).toEqual(['France'])` gets `[]` after 15 s (`tests/e2e/godUi1938.spec.ts:474`);
France revived on 8,659 cells (10,474 before the Kill). The other nine tests of the file green. Not
tried: when it was last green (the e2e suite runs in full at a phase review), whether the label is
placed and dropped or never placed. Left to the next phase review's run (`npm run check:review`).

### RESOLVED 2026-11-17 (ADR-1114 (b), the user's decision) · R132: the banners' row still by the second, or R121's largest war first
- **The bar:** `c75_bannerFlip.mjs 57901 150 head 60` and `… 58901 200 head 60`: the row changed 10 or fewer, the
  banner under a resting cursor 2 or fewer; `c75_bannerRank.mjs 57901 150` under 44 quiet banner-days of 440.
- **What moved** (branch `r132-hold`): 41 and 18 to 5 and 3 on 57901; 29 and 19 to 4 and 0 on 58901; bannerRank 0 to
  45. The rule that met all three (6 and 1; 4 and 2; 36) turned `reviewBatch1938`'s two R121 tests red.
- **Left:** the user's choice of ADR-1114's options. Nothing else waits on it.
- **RESOLVED 2026-11-17** (ADR-1114 (b), the user's decision: "Accept your recommendation"): the bar for the cursor at
  3 a minute and bannerRank under 50; the last rule on `main`. 57901 row 3, cursor 1; 58901 5, 0; bannerRank 46.

### RESOLVED 2026-11-16 (ADR-1087: the user's choice, no pips and the number on a wider plate) · R95: the markers of T1 drawn 1.25 times their size break the rules that stand on their size
- **The bar:** the number under a marker larger and readable at the far end of T1, the markers' bound on a pixel's
  change in a frame kept (48 of 255; ADR-71, ADR-72), `markerStacks`' rules with the new sizes.
- **What was tried** (one try, not kept): `MARKER_SCALE` 1.25 at the view's two uses of the marker's size (the
  stacks' frame and `drawMarkers`), as `COUNTER_SCALE` in R93. The whole browser suite: 459 of 468, nine red.
- **What moved:** the T1 to T2 change's largest jump 58.7 (bar 48); 7 pairs of two nations' markers more than a
  quarter on each other where 1 was the bar; the frames of the picked and the selected, two click tests, three
  counts of countryballs. The list is in ROADMAP R95.
- **Left:** the rules that hold the marker's size (`MARKER_SHRINK`, `NUDGE_MAX_PX`, `STACK_UNDER`, the frames, the
  clicks) set for the new size, each with its test; or the number alone on a wider plate. A larger marker folds more
  of a front into stacks. **Waits on the user:** which of the two, and whether more stacking at a front is wanted.

### RESOLVED 2026-11-11 (ADR-968: the user's decision, the two bars re-scoped and the set-down applied) · R66b/c: the fronts' armies wait on two replay bars that HEAD passes on seed 1938's luck alone (2026-11-11)
- **The change** (`docs/patches/R66c-set-down.patch`, off `9dff3d7f`; `git apply` it): an `occupy` sets the land
  formations of those who held its land down on their own nearest land behind the new line, and a `withdraw` (not a
  pocket) does the same, the pool only for one with no own land within reach over land (Dunkirk). Before, they were
  left behind the line, out of supply, and starved or were deleted. With unit cases in `trackLevers1938h`.
- **What it does** (`tools/diag/trackFronts.ts`, the large Eastern stages of 1942-45, the smaller side's men near
  summed): seed 1938 618k on HEAD → 3.85M; seeds 1 and 2 1.86M and 3.98M; both sides near at 10 of 15 (7 on HEAD).
  Three other rules tried with it (held foes as a partner's foes when a stage is due, a sector with no threat and only
  held foes left out, the land of the coming stages weighed) moved the census within its noise both ways on three
  seeds (ablation); dropped.
- **The bars it turns red:** `historyMatch1938h`'s control strays on 1941-12-01 under 0.5 % (0.17 % on HEAD; 0.55-0.68
  % with it) and `chinaFront1938h`'s China army a year after November 1938 at least half its start (HEAD 402k of
  771k, 4 % over; with it 379k of 767k, 1 % under).
- **Why it is not the change:** the run is the same as HEAD's to 1941-06-01 (strays 0.13 % in every variant); China's
  1938 set-downs alone move Russia's 1941-12-01 strays from 0.17 to 0.55 % (the Barbarossa fighting of June to
  December, three years on). On HEAD seeds 1-5 read 0.53, 0.85, 0.63, 0.61, 0.53 %: every one over the bar (with the
  change 0.78, 0.59, 0.65, 0.76, 0.57 %). China's army a year on is held by its monthly budget (the start 719-856k
  and the end 379-402k in every tree tried): the 120k the change saves from starving are disbanded at the month's start.
- **Waits on the user:** whether the 1941-12-01 strays bar is read over seeds (or raised to what seeds 1-5 show), and
  China's army bar given its budget; the change is applied and R66 goes on when they are. Not worked around by
  another rule (a tree picked for its luck).
- **Left in the patch:** the withdraw's gate asks a hold of `n` with anyone, not with who takes the ring; the
  set-down puts a stage's formations on one cell (`fallBackCell`'s nearest), to be spread.
### RESOLVED 2026-11-10 (R62l, ADR-949: the user's option b, the rule kept and the Paris bar re-scoped) · R62k/R62l: seed 4's Italian landing in Palestine; the rule that bars it slows the fall of France (2026-11-10)
- **The bar:** R62k's checker green on the scenario's own seed and 5 others (`tests/sweep/historyTrack1938h.test.ts`),
  with R62g1's "Paris taken by the fighting before 22 June 1940" (`historyMatch1938h`) kept.
- **What moved:** the checker is built and green on 5 of 6. Seed 4: Italy lands at Palestine's coast on 29 August
  1941 (`planLanding`, which weighs no objective), annexes it, holds it to 1948; Israel's birth is passed over.
  Landings only within an objective while steered fixes seed 4 but moves the Commonwealth's and the colonies' armies
  from futile landings on Germany's coast to France by Nice; the German front then stalls short of an empty Paris and
  it falls after 22 June on 3 of 6 seeds (own seed 23 June). Five variants tried (ADR-947); none meets both.
- **What is left (the user's decision):** (a) keep the rule and retune 1940 in the West until Paris falls by the bar
  on all seeds, maybe a longer piece of work in the operational AI's pull to an undefended objective; (b) keep the
  rule and re-scope R62g1's Paris bar (e.g. by the armistice on the own seed); (c) keep HEAD's landings and accept
  seed 4's deviation (the checker's seed 4 then left out). Until then seed 4 is marked failing in the test.

### RESOLVED 2026-11-10 (R62f2, ADR-929: a dated hold on the front) · R62f: 1938h's China front has no stalemate; Manchukuo falls in February 1939 (2026-11-10)
- **The bar** (R62f): every 1938-39 event on its date; owned as history had it on 1 October 1938, 1 April and 1 October
  1939 ≥ 95 % of land. Met: 100.00, 98.81, 98.79 % of all land, the land the maps moved 97.6-98.1 % right
  (`tests/sweep/historyMatch1938h.test.ts`, `tools/diag/historyMatch.ts`). Not met: the Nomonhan war and its peace
  (events 15, 21) are passed over, Manchukuo dead; China's conquest of Manchukuo and Mengjiang strays 1.19 % of land.
- **What was read** (`.cache/probe/` probes on the empty timeline and the R62f one): Japan's army falls from about 570k
  to about 100k men in 7 months, China's from 850k to 365k; nobody stands in Manchukuo and China walks in (day 421).
  Japan's manpower pool grows unused (959k to 1.16M); +300 % income left 25k gold unspent and the army as small: the
  pay is not what is short. Of the land formations under strength, many pass `refillable` (China 52-105, Japan 2-10 a
  week) and are not refilled; 9-36 a week are engaged (contact alone sets it, `combat.ts`). Every rule-made peace is off
  while the track runs (ADR-927), so a war ends with one army gone: Japanese arrivals (3-15 divisions every 2-3
  months), +0.15-0.5 attack and defence, Chinese defence +0.5-1 and arrivals all flipped the front from one collapse to
  the other (China's army 0k by month 6, the Communists dead by month 9-12), never a line held.
- **Left:** ROADMAP R62f2 (the cause, its own item): why under-strength formations are not refilled while the pool
  grows (the economic AI's refill step, `economic.ts` step 3a), and a dated hold on a front for the track (a lever
  read where the AI attacks, inert elsewhere), measured A/B from one save at 1 November 1938. Then R62f's run again.
  R62f re-scoped by the user (ADR-928): its data done, the Nomonhan events and the stray land R62f2's. 1938h stays
  hidden.

### RESOLVED 2026-11-08 (the user's choice: a, the measurement; ADR-890) · R53m: the probe's unit zooms look at an empty map; waits on the user (2026-11-08)
- `c54_pf_lookfps.mjs` counts the view's draws (`view.frames`), not the browser's frames. The browser gives 60 a
  second at every zoom (rAF gaps p95 18 ms), and a draw at 120 m/px takes 0.84 ms. The view skips a frame when nothing
  changed (`frameAt`): at Max the worker sends `tickMs` 0, so nothing interpolates between snapshots, which come 33 a
  second (gap p50 22 ms, p90 49 ms; about 200 ticks a second; `MAX_SLICE_MS` 12 and one snapshot in flight).
- The fight is picked once at load. By 120 and 30 m/px it has moved on: 0 formations and 0 elements on the screen in
  the critic's rows and in ours (`.cache/r53m/prof.mjs`, a screenshot: ground near Novorossiysk). Draws below 60
  there are an idle map not drawn again, as designed.
- With the fight picked again just before zooming (28 elements on the screen): 53.5 (balls) and 52.7 (classic) draws
  a second at 120 m/px, over the bar of 45.
- Options: (a) the bar re-picks the fight at each zoom and reads it there (53 now, no code); (b) interpolate at Max
  over the measured snapshot gap (60, smooth motion at Max; changes "Max has no tick length", PLAN 2.7h, an ADR;
  sprites' from-positions over a snapshot of ~6 ticks to check); (c) a shorter slice at Max (more snapshots, fewer
  ticks a second). Recommended: (a), with (b) as its own item if motion at Max is to be smoother.

### RESOLVED 2026-11-08 (the user's choices: b, the bar by area; a, the reach to the other side; ADR-889) · R53k: Denmark's frozen share on 20899 is Greenland's ice counted in cells; the rule that would move it reaches Britain too (2026-11-08) — waits on the user
- **The bar:** `c48_top.cjs` on 21099, 20899 and 24099 for 25 years: no top-5 holder within ±0.2 % of one share for
  20 years or more; 24099's first three not the same every year.
- **Read on HEAD `8aad3be5`** (`.cache/r53k/head-*.json`): 24099 passes (France third by year 8, the USA first by
  year 16); 21099 passes (Denmark out of the top 5 after year 11); 20899 fails: Denmark 5.0–5.5 % in 24 of 25 years.
  R53g made these new worlds.
- **Why** (`.cache/r53k/den.ts 20899`): Denmark is at war most years (with GER, SOV, ENG, CAN, USA …); its European
  land falls from 74 cells to 10 by year 18, but it keeps Greenland and Iceland (33,861 cells) all 25 years. No
  enemy lands there; a peace annexes only occupied land; and `overrun` (0.75), `SMALL_STATE_KM2` and `PUPPET_SHARE`
  all weigh Greenland, so Denmark never capitulates.
- **The measure:** the critic's share counts cells (`runner.ts` `controlled`). By area, the game's own ranking
  (ADR-52), Denmark is 1.74 % of the land, not in the top 5; 27,677 of its 34,154 cells are ice.
- **The reach of a homeland rule** (`.cache/r53k/scope.ts`, 1938, share of owned area off the capital's landmass):
  Denmark 98 %, United Kingdom 87 %, Netherlands 72 %, Dutch East Indies 69 %, Japan 46 %, Philippines 62 %.
- **Options for the user:** (a) a homeland rule: capitulation and the small-state annexation weigh the capital's
  landmass, and a capitulated nation's cut-off land goes to the winners in the peace (Denmark's Greenland, but also
  Britain's empire when Britain falls); a whole-game change, A/B on the sweep first. (b) The bar re-scoped to area,
  the game's own ranking (the critic's script unchanged; the ADR says why). (c) Greenland's ice cap unowned in the
  1938 data (the coast Danish).
- **Left:** R53k waits on the user's choice; R53l onward go on meanwhile.
- **The user chose (b), 2026-11-08.** By area at 4e448651 (with R53l; `.cache/r53k/top25.ts`, 25 years, longest run of a
  top-5 holder within a 0.4-point band): 21099 15 years (Canada) passes; 20899 Australia 20 years at 4.36 %, 24099
  Canada 20 years at 8.64–9.06 %: both fail by the bar's 20. On 24099 the first three change: passes. Before R53l
  (77982f47~1) the same two seeds: 8 years (Australia) and 14 (Canada), both pass. R53l made them still: Australia
  grew to 6.4 % fighting in Britain's wars near it (the Dutch East Indies, New Guinea); since R53l a puppet joins only
  within reach of the other leader's realm, and an enemy's ally's colony beside it is not in that realm.
- **Options for the user (2):** (a) reach measured to any nation of the other side, not only its leader's realm (a
  dominion joins where an enemy, the leader's or an ally's, is near it); then R53k and R53l's bars measured again.
  (b) Accept a far continent's stillness: the bar re-scoped to the nations that fought a war in the 20 years.
  (c) Leave R53l's rule and add a sea-borne reason to fight a far, weak holder (a larger AI change).
- **Resolved:** by area with ADR-889 the longest still share is 13, 12 and 5 years; R53k done.

### RESOLVED 2026-11-08 (ROADMAP R53o, ADR-888) · Germany's grey tanks on green ground: 13 of lightness from it at 10 m/px
- **Seen:** `tankSides1938` (seed 7781, Germany on Poland), whose first armoured division in contact with over 20 enemy
  figures in view is, since ADR-887 (France fights beside Poland), on the French border on day 3 (division 41): German
  tanks (92,92,93) on ground (91,111,89), lightness 13 apart, under the spec's 20 (GREY_LIGHT was set against the drab
  ground of Poland's front). From the French figures (56,81,141) they stand 61 apart.
- **Done meanwhile:** the spec looks on Poland's front, the critic's case (division 40 on day 4: 99 apart); the green
  ground is not judged anywhere now.
- **Resolved:** the tint judges the ground blended as drawn; 73 apart on the French border (ADR-888).

### RESOLVED 2026-11-08 (the user's decision: a, a front) · R53l: 20887's one war over 4 to 1 at day 365 is a front, not a pile
- **The bar:** on 20887, 21129 and 24129 at day 365, no war chip with one side over 4 times the other's nations.
- **Read with ADR-887** (`.cache/r53k/pile.ts`): 21129 and 24129 none. 20887: "Italy +1 ⚔ United Kingdom +10",
  Italy's declaration of day 132: Egypt, Sudan, Kenya (British East Africa), French West and Equatorial Africa,
  Tunisia and the Belgian Congo each border Italy's Libya or Ethiopia; France, the Republic and the Netherlands are
  the United Kingdom's pact allies. By the AI's own count Italy's army is twice the United Kingdom realm's (676,000
  men against 338,000), with Germany's side 1.1 M against 0.47 M weighed.
- **Options for the user:** (a) accept it as a front (the bar read as "no pile from beyond reach"); (b) the AI weighs
  a war by the nations that would join as well as their men (Italy would not declare); (c) the war chip counts a
  realm as one (the puppets beside their overlord: "Italy +1 ⚔ United Kingdom +4"), a change of what is shown.
- **Resolved (the user's decision, 2026-11-08): (a).** A front of bordering colonies and pact allies is not a pile; the
  bar reads "no pile from beyond reach". R53l done (ADR-887).

### RESOLVED 2026-11-03 (passed in the release review of 4c546398, 18 px against 17; off `knownRed.json`) · shipMarks1938's T3 test (the review before critic run 19): red twice in the review, green in 8 of 8 by hand; on `tools/gate/knownRed.json`
- **The bar:** at 20 m/px on the fleets of seed 2251's first Italy–UK sea battle, a destroyer's median hull length
  over 17 px (`shipMarks1938.spec.ts`, PLAN 7.35c; about 19 by the rule).
- **What was read** (2026-11-02): red in `npm run check:review` on `942da00a`, in chunk 8 and again alone, 16.5 px both
  times (7 destroyers). By hand on the same code: T3 alone 4 of 4 (17.5–18), the file as the review's retry runs it
  (`--workers=1`) 17.5, T3 beside six headless sims 18, the review's whole chunk 8 (20 files, parallel) 17.5. The world
  is the same each run (paused, stepped by hand); the per-ship lengths are not (15.5–20 px, the camera's spots seeing
  6 to 49 figures), so the measure moves with the frames' timing and sits 0.5–1 px over its bar. The T3 view was
  reached at every spot (logged). No drawing of ships changed since critic run 18 (`81beca1`): 7.184b2's wakes take a
  hero's size only. The test is not changed.
- **Left:** the test leaves the list when it passes in a review here. Nothing waits on the user.

### RESOLVED 2026-11-03 (red once in the release review of 4c546398, green alone as the review judges a pass; off `knownRed.json`) · seaRow1938's Speed x1 test (critic run 18's review): red on this machine, the code not its cause; on `tools/gate/knownRed.json`
- **The bar:** from the row of Germany's and Britain's sea battle (seed 5591, hour 45), at Speed x1 for 6 s, a frame
  with both sides' ships' tracers on the screen (`seaRow1938.spec.ts`, PLAN 7.22a).
- **What was read** (2026-10-28): red in `npm run check:review` on `7819d86e` and again alone, alone by hand on
  `0488d64a`, and alone at `cfedb50a`, the commit whose review was green the day before: 4 of 4. Each read: hour 45, 26–27
  frames in 6 s (SwiftShader, the renderer the config gives the page), 6 ticks; at most 1 German tracer and 3–4
  British at once, never both in one frame. The machine idle (no process over 10 %), the High performance plan, the
  same Playwright and Chromium (1243, of 2026-09-29). Thin before: PLAN 7.31 ("thin margins on this machine"), PLAN
  7.35c (missed in a parallel run, green alone).
- **Left:** the test leaves the list when it passes here. The test is not changed. Nothing waits on the user.

### RESOLVED 2026-11-02 (option a, the user's decision: the floor a tenth of the start's fleets; ADR-798) · PLAN 7.5: the review before critic run 25 red on `aiSweep1`: 24 of 197 fleets of the start stand after one year, floor 25 (ADR-633)
- **The red** (`npm run check:review` on 5d7b214b, twice, deterministic): seed 1 stood 54 after one year on the
  review of 82d428c1, 24 now; seeds 2 and 3 stand 70 and 71 (were 56 and 64).
- **Why** (`tools/diag/fleetYear.ts 1 365`, HEAD against ac449e8d): the same wars are declared to day 158. PLAN
  7.188 keeps Czechoslovakia out of the Soviet war on Romania (its pledge), and that war ends 5 days earlier (day 64
  for 69). Before, the United States' war on Romania (day 59) ended the same day as Romania's with the Soviet
  Union; now it goes on with Romania a Soviet puppet, the United States lands (its score 0 to 30 on days 95–130),
  and 27 of its 36 fleets at home sail on days 90–120 (Italy's 10 by day 90). `leaveBondedWars` is unchanged by
  the refactor; the rules work, the history moved. Not a machine red: not for `knownRed.json`.
- **Left:** ADR-798: (a) the floor a stated share, a tenth of the start's fleets (recommended); (b) keep 25 and a
  rule that a nation made a puppet leaves the wars its overlord is not in; (c) keep 25, a PLAN task to read the
  puppet's war first. Critic run 25 waits on it (PLAN 7.5 needs a green review).

### RESOLVED 2026-11-02 (option a, the user's decision: the crossing dropped, 7.186 and the heroes' AI closed not done; ADR-796) · PLAN 7.186: the crossing by sea moved nothing: 0.547 of the lives (HEAD 0.579), bar 2/3
- **Where:** Britain and the United States 13 of 42 (HEAD 20 of 55), bar 1/2. `docs/evidence/7.186/at-run.md`.
- **Left:** ADR-796: (a) drop it, close 7.186 and the heroes' AI not done (recommended); (b) read whether heroes go
  aboard first; (c) commit it, close not done.

### RESOLVED 2026-11-02 (option a, the user's decision: the rule kept, 7.185 closed not done, PLAN 7.186; ADR-795) · PLAN 7.185: the re-scoped AT missed: 110 of 172 hero lives at the top decile, bar 2/3
- **Where:** Britain 10 of 30 lives pass, the United States 2 of 11 (armies overseas, the hero ordered over land only);
  the other five 98 of 131 (0.75). `docs/evidence/7.185/at-run.md`.
- **Left:** ADR-795: (a) commit the rule, close not done, a task for the heroes overseas (recommended); (b) count only
  where the army fights on the hero's land, tick; (c) the lift within 7.185 now; (d) drop the rule.

### RESOLVED 2026-11-02 (option a, the user's decision: the bar to the top-decile regular, the rule kept, a rule for the refusals; ADR-794) · PLAN 7.185: the AT missed: land heroes 0.20 of their army's fighting days, bar 0.5
- **The bar:** 1471–1480 × 3: each land hero `ofArmy` ≥ 0.5 where its army's ceiling is ≥ 0.10. With `joinFights`
  (uncommitted): 0.201, 1 of 70.
- **Why** (`docs/evidence/7.185/at-run.md`): the best ordinary formation of a nation reaches 0.29–0.72, the top decile
  0.05–0.56; and a hero whose every target is refused stands (Japan's O-I on 1471: 698 refused).
- **Sea:** `with` 58 of 70; `ofFleet` 50 of 58 (86 %), below 7.184e's count of 57 of 64 (89 %), other seeds.
- **Left:** ADR-794: (a) the bar to the top-decile regular, keep the rule, a rule for the refusals (recommended);
  (b) keep 0.5 and work on the refusals; (c) keep the rule, close not done; (d) drop it, close not done.

### RESOLVED 2026-11-02 (option a, the user's decision: the sea rule kept, the land rule dropped, 7.184e closed not done, PLAN 7.185; ADR-793) · PLAN 7.184e: the AT missed: land heroes in 0.15 of their army's fighting days, bar 0.5
- **The bar:** 1461–1470 × 3, heroes on: each land hero in battle on ≥ 50 % of its army's fighting days; each sea hero
  with its largest fleet on ≥ 50 % of its days at war and in ≥ 50 % of that fleet's battle days.
- **What moved** (`docs/evidence/7.184e/at-run.md`; the rules uncommitted): land 0.158 → 0.148 (0 of 34 pass);
  sea with 0.603 → 0.721 (25 of 35), ofFleet 0.662 → 0.794 (28 of 32).
- **Left:** why a land hero on the march to the front's enemy cell is rarely in battle. ADR-793: (a) keep the sea rule,
  drop the land rule, a numbered task for the cause (recommended); (b) keep both; (c) drop both.

### RESOLVED 2026-11-02 (option a, the user's decision: the AT against the ceiling, ADR-792) · PLAN 7.184e: the AT's 30 % in battle is out of reach for a sea hero
- **The bar:** each AI hero of a nation at war in battle on ≥ 30 % of its days at war, 1461–1470 × 3 years.
- **What was read** (HEAD, no rule; `docs/evidence/7.184e/head-read.md`): shares land 0.000–0.207, sea 0.000–0.123;
  the ceiling (days any formation of its nation in its domain fights) sea 0.003–0.172 on all 35, land 0.261–0.903.
- **Left:** a bar the rule can be judged by. ADR-792: (a) against the ceiling (land ≥ 50 % of its army's fighting
  days; sea with the largest fleet ≥ 50 % of days and in ≥ 50 % of its battles; recommended); (b) 30 % for land
  only; (c) close not done.

### RESOLVED 2026-11-02 (option a, the user's decision: heroes on ≥ 0.97 × off, 7.184b3 ticked, ADR-790) · PLAN 7.184b3: bench G's T0 with heroes on at 309 fps, bar 311
- **The bar:** bench G with `heroes=on`: T0 over 311 fps and p95 under 6.9 ms.
- **What moved:** the hero counters drawn once and copied: on/off 0.95 → 0.977 (pairs on one build,
  `docs/evidence/7.184b/b3-bench.txt`); on 307.0, 308.7, 311.9 fps, p95 4.8 ms; off 314–318.
- **Left:** 2.3 % against heroes off; heroes off itself reads 316 here (the bar is 0.9 × 345 of an earlier day).
  ADR-790: (a) tick with the bar ≥ 0.97 × heroes off (recommended); (b) keep 311, a numbered task for the last 2 %;
  (c) close not done.

### RESOLVED 2026-10-29 (the user's decision: a budget of 6.5 ms, 7.158 closed not done, ADR-757) · PLAN 7.158: the plans of a shared front made cheaper; the AT missed after a pure speed-up (ADR-756, waits on the user)
- **The bar:** on 2539 y28's month-1 save, the operational AI ≤ 0.75 × HEAD's, paired; then pinned ≤ 5.5 ms on 1461 y29,
  2539 y28, 1307 y30, 1468 y25 and y26.
- **What moved** (`docs/evidence/7.158/at.md`, `d551fc60`, no rule moved): the plans' range scans by the buckets'
  columns, the allotment's count by formation, one threat order a shape, flat bucket arrays, inner-cell offsets in
  `walkGroup` and `findPath`. Paired 0.83–0.85 ×; pinned 1461 y29 6.05, 2539 y28 5.91, 1307 y30 5.77, 1468 y25 5.57,
  y26 5.60: the year's operational AI 0–7 % lower, within the reads' drift.
- **Left:** the reach walks (`pocketOf`, `walkGroup`) and the route searches, ~32 % of the operational AI; keeping the
  pocket marks past a passage is a rule change (`pocketOf`'s answers depend on the asks' order). Not filed as a task
  while ADR-756 waits: its option (a) now has no pure step left. 1461 y29 at 6.05 is over option (b)'s 6.0.

### RESOLVED 2026-10-29 (the user's decision: a budget of 6.5 ms, 7.157 ticked, ADR-757) · PLAN 7.157: R18-B1, late world-years over 5.5 ms; the AT missed after a pure speed-up (ADR-756, waits on the user)
- **The bar:** pinned, ≤ 5.5 ms mean tick on the five slowest years of 1461–1470 × 30 and on the critic's 6599 y17,
  2539 y28, 1307 y30.
- **What moved** (`docs/evidence/7.157/at.md`): `wideLinked`'s walk kept across hours (`14a1b285`, pure): 6599 y17
  5.76 → 5.51. 7 of 53 still over, worst 1461 y29 5.99, 2539 y28 5.93.
- **Left:** the plans' cost on a shared front of ~2,500 sectors (PLAN 7.158). Waits on the user: ADR-756 (a) keep 5.5,
  7.158 next (recommended); (b) budget 6.0; (c) cap the levy's cadres.

### RESOLVED 2026-10-28 (the user's decision: 7.155 closed not done, ADR-755) · PLAN 7.155: the lake ports' refusals gone, the AT missed on fleets standing on the Panama canal (ADR-752)
- **The bar:** on 1441–1450 × 20 against HEAD, refusals for no sea way at most 0.5 × HEAD's, transports at year 20 and
  landings not below HEAD's; a unit test red without; the gate green.
- **What moved** (`docs/evidence/7.155/`): the read found every refusal a sail to a lake port (`sailToArmy`); the rule
  takes only ports in the transports' waters. Year 1 refusals 74.3 → 0 a world, lower on 8 of 10 (to 0 on five);
  landings 1.02 ×; transports at year 20 0.99 × (missed by a hair, ten-seed spread). Refusals overall 1.43 ×: 1448
  201 → 37,650 and 1442 1,198 → 4,353, fleets standing on the Panama canal's cells (one on Suez's) with no sea zone
  under them, every order refused. Not the rule's path (`closeOn`, `awayOrder`, `sailHome`, `raid`); HEAD's 1448 has
  no such fleet: the worlds' course.
- **Left:** PLAN 7.156 (the fleet on a canal). The rule is kept (a defect fixed, red-without test, pin unchanged).
  Nothing waits on the user.

### RESOLVED 2026-10-28 (option a, the user's decision: no rule, 7.154 closed not done) · PLAN 7.154b: the sea battles' fall has no cause of the kind the task asks for (ADR-751, waits on the user)
- **The bar:** on 1431–1440 × 20 against HEAD, sea battles in years 2–20 at least 1.25 × HEAD's, ships sunk at sea by
  any means and transports at year 20 not below; a rule only with a cause the read names.
- **What moved** (`docs/evidence/7.154/read-b.md`): nothing was changed. On 1411–1416 × 20, HEAD against `7b883084`:
  battles late 0.88 ×, war-weeks of two navies 0.77 ×, battles per such week 1.15 ×; the year-1 fall in steps at four
  kept rules (ADR-736, 737, 739, 745) and one world's history. Back at `7b883084` would be 1.13 × HEAD: under the bar.
- **Left:** ADR-751: (a) close 7.154 not done, no rule (recommended); (b) a pooled-navy rule for the `strong` bucket,
  AT as filed; (c) re-scope to battles per war-week of two navies.

### RESOLVED 2026-10-28 (option a, the user's decision: no rule, 7.153 closed not done) · PLAN 7.153: HEAD at the AT's floor on both clauses, no cause found (ADR-749, waits on the user)
- **The bar:** on 1421–1430 × 30 years against HEAD, checkpoints at years 10 and 20 (7 days) with nobody in contact
  at most half HEAD's count and at least one fewer; no world with the same five largest in the same order over 12
  years.
- **What moved** (`docs/evidence/7.153/read.md`): nothing was changed. HEAD: empty checkpoints 1 of 20 (the critic's
  17 of 128 was before the levy); the ordered five at most 10 years in every world (met); 7.150's ten-day measure 1
  world of 10. The long quiet wars are fights to the death, as specified.
- **Left:** ADR-749: (a) close 7.153 not done, no rule (recommended); (b) seek a rule for 0 of 20; (c) re-scope to
  the ten-day measure on 1441–1450.

### RESOLVED 2026-10-28 (option a, the user's decision: the levy kept, 7.150 closed not done, the quiet worlds to PLAN 7.153) · PLAN 7.150's AT missed on its second clause: two late worlds of ten with nobody in contact on more than two of seven samples (ADR-745, waits on the user)
- **The bar:** on 1401–1410 × 30 years, engaged land formations a day in years 2–30 at least 0.2 × the same runs' year 1,
  year 1 not below 0.95 × HEAD's; from the year-20 saves, no world with a war on land showing nobody in contact on more
  than two of seven 10-day samples.
- **What moved** (`docs/evidence/7.150/at.md`; the levy, ADR-745, `02d1b1cd`): years 2–30 0.309 × year 1 (every seed
  over 0.2, the lowest 0.227; HEAD × 20 years 0.179), year 1 1.27 × HEAD's: met. Worlds over two empty samples 2 of 10
  (1406: 3, 1408: 5) against HEAD's 4 on the same seeds; empty samples 8 against 20: missed. Mean tick on 1408 × 30
  1.065 ×, its worst year 4.75 ms (HEAD 3.88).
- **Left:** 1408's late wars are the United States against nations with no men left to levy, and a war days old;
  1406's are armed on both sides and quiet for a month. The user's (ADR-745): (a) the levy kept, 7.150 closed not
  done, the quiet worlds left to PLAN 7.153, which counts them (recommended); (b) kept and ticked on its first clause;
  (c) reverted. Seeds 1401–1410 spent.

### RESOLVED 2026-10-27 (option a, the user's decision: no rule, 7.148 closed not done) · PLAN 7.148: the carriers' wings sink the enemy's fleets before they meet (ADR-742, waits on the user)
- **The bar:** on 1314–1323 × 20 years against `57a00adb`, sea battles and ships sunk in them in years 2–20 not below
  0.95 ×, carrier strike-hours at least 2 ×.
- **What moved** (`docs/evidence/7.148/read.md`): nothing was changed. In 60-day windows from 96 HEAD saves, the
  carriers' own missions cost 0.944 × the battles and 0.870 × the ships sunk in them, and sink +539 ships out of a
  battle against −615 in one (ships sunk at sea by any means 0.977 ×). Not detection: fleets seeing by their wings
  aloft give no battle back. The missing battles' fleets were struck by carrier wings first (67 % against 19 %).
- **Left:** ADR-742: (a) close 7.148 not done, the clauses read as ships sunk by any means (recommended), (b) a rule
  keeping carrier wings' own missions off the enemy's fleets, (c) revert the missions. Seeds 1314–1323 unspent.

### RESOLVED 2026-10-27 (option a, the user's decision: no rule, 7.147 closed not done) · PLAN 7.147: year 1's contact is back on HEAD, the task's cause gone (ADR-741, waits on the user)
- **The bar:** on 1304–1313 × 20 years against HEAD, engaged land formations a day in year 1 at least 1.1 × HEAD's.
- **What moved** (`docs/evidence/7.147/read.md`): nothing was changed. On HEAD year 1 reads 42.4 a day against 44.1
  before ADR-737 (0.96 ×, paired −1.8 ± 2.2) and 37.8 at ADR-737's commit; the falloff switched off on HEAD gives no
  more (40.4 against 44.2). The loss 7.147 was filed for is not on HEAD.
- **Left:** ADR-741: (a) close 7.147 not done (recommended), (b) seek a rule for 1.1 × HEAD's year 1, (c) tick it on
  7.144's year-1 clause. Seeds 1304–1313 unspent.

### RESOLVED 2026-10-27 (option a, the user's decision: kept, 7.146 closed not done, the worlds over a third to PLAN 7.143) · PLAN 7.146's AT missed: engaged late 1.127 × HEAD's on 1274–1283 (bar 1.15 ×), two worlds over a third against none (ADR-739, waits on the user)
- **The bar:** on 1274–1283 × 30 years against HEAD, engaged land formations a day per war with a front of 100 cells or
  more in years 2–30 at least 1.15 ×, year 1 not below 0.95 ×; the floors in every world; ADR-732's clauses not worse.
- **What moved** (`docs/evidence/7.146/at.md`; the rule, ADR-739, committed `e5e3d85a` and `87fee701`: an AI nation
  holding a land front where its side is outnumbered on land saves for no warship and has one order slot more): engaged
  late 0.964 → 1.086 (1.127 ×, paired +0.121 ± 0.097 se; the filter on 1294–1303 × 20 read 1.26 ×); year 1 1.008 ×; the
  floors and the runs of the five met; the United States over a third at year 30 in 1279 and 1280 (HEAD none).
- **What is left:** the user's (ADR-739): (a) kept, 7.146 closed not done, the worlds over a third to PLAN 7.143
  (recommended); (b) reverted; (c) part a alone, with a run on unseen seeds from 1334. The weak side's nations under 100 a
  month (three quarters of its nation-months) are reached by no order rule (`measure.md` §3).

### RESOLVED 2026-10-27 (option a, the user's decision: kept, 7.145 closed not done, PLAN 7.148 the sea battles) · PLAN 7.145's AT missed on the sea battles: battles 0.867 ×, ships sunk in them 0.923 × HEAD's on 1284–1293 (bar 0.95 ×; ADR-738, waits on the user)
- **The bar:** on 1284–1293 × 20 years against HEAD, carrier strike-hours (in a sea battle or on their own mission)
  in years 2–20 at least 2 ×; sea battles and ships sunk in years 2–20 not below 0.95 ×; a strike ashore in the page;
  a unit test, red without.
- **What moved** (`docs/evidence/7.145/at.md`): the rule (ADR-738, committed `60e008c6`; an AI's carrier wings out of
  a sea battle take a naval bomber's missions from the deck): strike-hours 1,444 → 152,144 (105 ×), page and test met;
  sea battles 0.867 ×, ships sunk in them 0.923 ×. Part 1 (`57a00adb`, the flights drawn at the battle's reach) kept.
- **What is left:** the user's (ADR-738): (a) kept, 7.145 closed not done, PLAN 7.148 the sea battles (recommended);
  (b) kept, the clauses read as ships sunk by any means (a new run on 1314–1323); (c) reverted.

### RESOLVED 2026-10-27 (option a, the user's decision: kept, 7.144 closed not done, PLAN 7.147 year 1) · PLAN 7.144's AT missed on year 1: land contact in year 1 0.86 × HEAD's on 1294–1303 (bar 0.95 ×; ADR-737, waits on the user)
- **The bar:** on 1294–1303 × 20 years against HEAD, land formations engaged a day in years 2–20 at least 1.25 ×,
  wings and sorties aloft in years 2–20 not below 0.9 ×, year 1 not below 0.95 ×.
- **What moved** (`docs/evidence/7.144/measure.md`, `at.md`): the larger air forces lowered contact through their
  strikes, piled on the few enemy formations in range. The rule (the k-th strike of a day on a land formation at
  1 / (1 + k), committed): engaged years 2–20 3.34 → 5.39 (1.61 ×, higher on all ten), wings 1.01 ×, aloft 1.31 ×;
  engaged in year 1 44.1 → 37.8 (0.86 ×), moved into year 2 (9.2 → 18.6). The air's damage to the land on the saves
  990 → 363 units a day. One test bound loosened (`nukeStrikeAgain1938`, ADR-737).
- **What is left:** the user's (ADR-737): (a) kept, 7.144 closed not done, PLAN 7.147 the year-1 shift
  (recommended); (b) kept, the year-1 clause read on years 1–2, 7.144 done; (c) reverted.

### RESOLVED 2026-10-27 (option a, the user's decision: 7.141 closed not done, PLAN 7.145 carriers strike ashore) · PLAN 7.141's AT missed: carrier strike-hours 1.20 × HEAD's in years 2–20 on 1233–1242 (bar 2 ×; ADR-735, waits on the user)
- **The bar:** on 1233–1242 × 20 years, hours with a carrier strike in the air in years 2–20 at least 2 × HEAD's;
  transports at year 20 and ships sunk in years 2–20 not below 0.95 × HEAD's.
- **What moved** (`docs/evidence/7.141/measure.md`): part 1 (ADR-734, a carrier group in training holds back no
  other warship, kept): strike-hours 847 → 1,014, ships sunk 1.031 ×, transports 0.955 ×. The carriers at war stand
  on station by enemy ports whose holders have no armed fleet at all (year 10: every such fleet-day read; year 20:
  445 of 568); a carrier's wings strike only ships in a sea battle.
- **What is left:** the user's (ADR-735): (a) carriers strike ashore, a numbered task (recommended); (b) closed not
  done, to the next critic report; (c) with either, a carrier weighs in fleet power.

### RESOLVED 2026-10-27 (ADR-740, the user's decision: "no nation over a third" struck; 7.140 done, 7.143 closed) · PLAN 7.140's AT (ADR-732's bar) missed on HEAD: one nation over a third at year 30 in 2 of 10 (waits on PLAN 7.143)
- **The bar** (ADR-732, the user's decision, 2026-10-27): on 10 unseen seeds × 30 years, the five largest by area in
  the same order at most 12 years in every world; the five strongest at most 12 years in 9 of 10; no nation over a
  third of the land at year 30.
- **What moved** (`docs/evidence/7.140/design.md`; HEAD, no rule): on 1253–1263 but 1259 the ordered five at most 6
  years and the strongest five at most 8, met; the United States over a third at year 30 on 1261 (39.4 %) and 1263
  (48.7 %), missed. ADR-730's read stands: the set of the five by area is held by Canada and Greenland, now by design.
- **What is left:** PLAN 7.143 (the late American runaway), then 7.140's AT again on unseen seeds. No user decision
  waits.

### RESOLVED 2026-10-27 (ADR-733 option a, the user's decision: 7.138 closed not done, PLAN 7.146 the late army of long-front wars) · PLAN 7.138's AT missed: a pursuit rule 0.974 × late on 1201–1211 (ADR-728)
- **The bar:** on 1201–1206, 1208–1211 × 30 years, engaged land formations a day in years 2–30 at least 1.15 × HEAD's,
  year 1 not below 0.95 ×, worlds with the same top five over 12 years not above HEAD's.
- **What moved** (`docs/evidence/7.138/measure.md`): nothing: late 4.042 → 3.937, year 1 0.998 ×, worlds over 12
  years 1 → 2. The rule (an attack and a standing formation march on a beatable enemy formation within 24–60 cells)
  seldom finds one it can reach: the enemies near an army late are across the sea or past a neutral's land.
- **What is left:** no longer the user's (2026-10-27: ADR-731 withdrawn on its read, 7.138 open as a defect by the
  user's rule). The late world has as many fronts of 100+ cells as year 1 and fights them at 6–13 % of its rate
  (`docs/evidence/7.140/design.md`); the next rule aims at fronts held and not fought.
- **2026-10-27, fronts held and not fought** (ADR-733, waits on the user; `docs/evidence/7.138/held.md`): per
  long-front war late the weaker side has ~4 formations near a ~1,700-cell front (year 1: 8–13 near ~280) and the
  stronger side's near ones mostly stand 60+ cells from any enemy; the near pairs split into standoffs, marches
  away and attacks elsewhere. The one untried lever, a standoff breaker, read 0.94 × on 8 late saves (filter bar
  1.5 ×): no AT run, seeds 1274 on kept. Options to the user: the late army's size (recommended), closed not done,
  the late front by design, a cut-off-army task, or the standoff breaker's AT on 1274–1283 anyway (the save filter
  was the loop's call, not the task's).

### RESOLVED 2026-10-26 (option a, the user's standing instruction: kept, 7.137 closed not done) · PLAN 7.137's AT missed: carriers 3.3 a world at year 20 on 1191–1200 (ADR-727)
- **The bar:** carriers afloat with a wing aboard at year 20 at least 6 a world; sea battles late not below HEAD's.
- **What moved** (`docs/evidence/7.137/at.md`): carriers 1.8 → 3.3; sea battles late 0.97 ×.
- **What is left:** more carriers late (two worlds of ten end with none), to the next critic report.

### RESOLVED 2026-10-26 (option a, the user's standing instruction: the ferry kept, 7.133 closed not done) · PLAN 7.133's AT missed: the sea ferry 1.08 × late on 1171–1180 (ADR-724)
- **The bar:** on 10 unseen seeds × 20 years, sorties aloft a world-hour in years 2–20 at least 1.5 × HEAD's, year 1
  not below 0.9 ×.
- **What moved** (`docs/evidence/7.133/at.md`): late 15.97 → 17.23 (1.08 ×), year 1 0.98 ×; late air battles 1.23 ×;
  wings late 0.74 ×, the ferried wings lost in the air faster than the rebuild replaces them.
- **What is left:** the air forces' size late (losses against a gold-held rebuild), to the next critic report.

### RESOLVED 2026-10-26 (option a, the user's decision: 7.130 closed not done, no rule, to the next critic report) · PLAN 7.130's AT missed: a far member's separate peace, the longest stasis 19 on 1151–1160 (HEAD 12; ADR-721)
- **The bar:** on 10 unseen seeds × 30 years the longest stasis at most 12 years, the mean not above HEAD's; the
  least land moved in the last five years not below 20 %; a unit test, red without.
- **What moved** (`docs/evidence/7.130/at.md`): from the critic's saves the rule broke the long spans (3 of 6 over 12
  → 0); from 1938 on 1151–1160 it read 19, mean 9.9 (HEAD 12, 8.3); land moved late 34.4 % (HEAD 27.8 %). The far
  members leave and are called into the next war of their alliance. Patch and test in the evidence, not committed.
- **What is left:** the user's (ADR-721): (a) closed not done, no rule (recommended); (b) ticked on HEAD's figures;
  (c) a numbered task: the call into a war skips a member that cannot reach the enemy.

### RESOLVED 2026-10-26 (option a, the user's decision: 7.135 closed not done, the fold kept, the fall to the next critic report) · PLAN 7.135: no other half to find; the fold is the whole of year 1's fall (ADR-718)
- **The bar:** on 1131–1140 × 30 years, year 1 at least 0.95 × `311988d`'s with the fold kept; years 2–30 not below
  HEAD's; under 500 men at year 20 at most 2 a world.
- **What moved** (`docs/evidence/7.135/measure.md`): nothing changed. Year 1 on the critic's 48 seeds: `311988d`
  45.03, HEAD with the fold off 46.23 (1.027 ×, se 0.64 a day), HEAD 40.01. The task's premise (no fold 0.939 × on
  1111–1120) was the 10-seed sample. The AT not run: no rule to run it on.
- **What is left:** the user's (ADR-718, with ADR-716): (a) closed not done, the fold kept, the fall stated to the
  next critic report (recommended); (b) the fold reverted; (c) 7.128's year-1 bar re-scoped to the fold's cost.

### RESOLVED 2026-10-26 (option a, the user's decision: no rule, 7.128b closed not done) · PLAN 7.128b: the late contact measured, no rule; the gap to `311988d` is the folded remnants' fights (ADR-717)
- **The bar:** on 1121–1130 × 30 years, years 2–30 at least 1.15 × HEAD's; checkpoints with nobody in contact not
  above `311988d`'s count.
- **What moved** (`docs/evidence/7.128b/measure.md`): nothing changed. Checkpoints with nobody in contact `311988d` 4,
  HEAD 1 (met); years 2–30 HEAD 4.37, bar 5.03 (`311988d`'s own level, years 2–20 5.04). From one folded world
  `311988d`'s rules and HEAD's fight the same (4.06 against 4.08 a day over 90 days, 16 saves); from worlds with
  remnants, the fold's first day takes 19 % of the contact, the remnants and the enemies engaged with them.
- **What is left:** the user's (ADR-717): (a) no rule, closed not done, to the next critic report (recommended);
  (b) as (a), and PLAN 7.136 for a contact rule against long thin fronts; (c) done on a re-scoped bar (the rules'
  own share).

### RESOLVED 2026-10-26 (option a, the user's decision: the fold kept, 7.128a closed not done) · PLAN 7.128a's AT missed: a 7-day wait before the fold moves year 1 nowhere (0.889 × `311988d`, bar 0.98; ADR-716)
- **The bar:** on 1111–1120 × 30 years, engaged land formations a day in year 1 at least 0.98 × `311988d`'s; under 500
  men at year 20 at most 2 a world; years 2–30 not below HEAD's; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.128a/at.md`, `wait.patch`, not committed): a remnant folded only after 7 days hollow
  and out of contact. Year 1 40.33 → 40.12 a day (HEAD 0.894 ×, the wait 0.889 ×); under 500 at year 20 0.4 → 2.7;
  years 2–30 0.966 × HEAD. Its unit cases red without. No fold at all reads 0.939 ×: on ordinary seeds the fold is
  about half of the fall, not the whole (the bisect was on the critic's 8 seeds that fell most).
- **What is left:** PLAN 7.135 (the other half: a bisect of year 1 on these seeds with the fold off, its own AT); the
  user's (ADR-716): (a) 7.128a closed not done, the fold kept, 7.135 (recommended); (b) the fold reverted; (c) 7.128's
  year-1 bar re-scoped to what 7.135 finds.
- **2026-10-26:** 7.135 found no other half (ADR-718): on the critic's 48 seeds no fold reads 1.027 × `311988d`.

### RESOLVED 2026-10-26 (option a, the user's decision: no rule, 7.127 closed not done) · PLAN 7.127's AT missed: Poland's first burst off Germany on under 50,000 men 4 → 1 of 20, and strikes turned toward cities (ADR-715)
- **The bar:** on 4001–4020 such bursts 0 of 20; Poland's strikes before its bomber is gone not fewer than 15;
  `nukePoland1938` green; the gate green.
- **What moved** (`docs/evidence/7.127/measure.md`, `change.patch`, not committed): THEATRE_FLOOR 0.25 → 0.5; such
  bursts 4 → 1 (4016, a strike in Poland's Soviet war, stays), strikes 15 (met); in 1101–1110 × 20 bursts 74 → 60 and
  bursts of over ten times more civilians than men 3 → 10.
- **What is left:** the user's (ADR-715): (a) no rule, closed not done (recommended); (b) the half floor committed,
  closed not done; (c) as (a), and PLAN 7.134 for ADR-651 b narrowed (men facing none of the striker's side).

### RESOLVED 2026-10-26 (option a with ADR-709's 5.5 ms budget, the user's decision: the change committed, 7.124 done) · PLAN 7.124's AT missed: three world-years of 250 at 5.02–5.43 ms, bar 5.0 (ADR-708)
- **The bar:** pinned, 1021's year 6 at most 5.0 ms, and the worst year of 10 unseen seeds × 25 years at most 5.0 ms;
  the pin kept; the gate green.
- **What moved** (`docs/evidence/7.124/measure.md`, `change.patch`): refused searches not made again (no rule moved);
  1021's year 6 9.33 → 4.85 (met); 1038 y25 5.43, y21 5.07, 1037 y17 5.02 alone (missed; HEAD's code the same there).
- **What is left:** the user's (ADR-708): (a) commit, closed not done (recommended); (b) as (a) and PLAN 7.128 for the
  plans' late cost; (c) no commit.

### RESOLVED 2026-10-26 (option a, the user's decision: no rule, 7.121 closed not done) · PLAN 7.121: the late air war's cause measured, no rule (ADR-707)
- **The bar:** on 10 unseen seeds × 20 years against HEAD, late air battles at least 1.3 ×, year 1 not below 0.9 ×;
  a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.121/measure.md`): nothing; 62 % of late wing-days at war have no chain of their
  side's airbases reaching the enemy (26 % in year 1); tasking of wings in reach as in year 1.
- **What is left:** the user's (ADR-707): (a) closed not done (recommended); (b) PLAN 7.127, wings cross the sea;
  (c) PLAN 7.127, the war choice weighs the air force's reach.

### RESOLVED 2026-10-26 (option a, the user's decision: no rule, 7.120 closed not done) · PLAN 7.120's AT missed: late sea battles 1.04 × HEAD's, bar 1.3 (ADR-706)
- **The bar:** on 10 unseen seeds × 20 years against HEAD, late battles at least 1.3 ×, year 1 not below 0.9 ×,
  sinking nothing at most 4 %; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.120/measure.md`, `rule.patch`; 1077–1086): a naval rival weighs 0.3 more in the
  war choice; late 9.51 → 9.89 (missed), year 1 ×1.56, sinking nothing 1.48 %, armed fleets late 42 → 23.5.
- **What is left:** the user's (ADR-706): (a) no rule, closed not done (recommended); (b) PLAN 7.126, the navies'
  rebuild late; (c) commit the rule for year 1.

### RESOLVED 2026-10-26 (option a, the user's decision: 7.119 done, PLAN 7.125 for a load's first ticks) · PLAN 7.119's AT: the page met, whole ticks over 200 ms just after a load (ADR-705)
- **The bar:** in the page 8167's year 19 at Max with at most 4 stalls over 500 ms; headless the longest single
  tick of that year at most 200 ms; the gate green.
- **What moved** (`docs/evidence/7.119/measure.md`): nothing changed; the page 40 → 0 stalls on HEAD's rules; the
  critic's headless measure 611 → 166 ms; whole ticks over 200 ms only the first after a load (231 ms) and, in a new
  process, the invasion AI's first run (426 ms).
- **What is left:** the user's (ADR-705): (a) done, PLAN 7.125 for a load's first ticks (recommended); (b) done, no
  task; (c) open until every tick is at most 200 ms.

### RESOLVED 2026-10-26 (option a, the user's decision: no rule, 7.118 closed not done) · PLAN 7.118's AT not met on HEAD: one world of 38 under 20 % (ADR-704)
- **The bar:** on 10 unseen seeds × 30 years against HEAD on the same seeds, the least land moved in a world's last
  five years at least 20 %, the mean not below HEAD's; founded at year 30 not above; a unit test, red without.
- **What moved** (`docs/evidence/7.118/measure.md`): nothing changed; the critic's 9203 13.1 → 73.6 % and 2081
  19.2 → 47.0 % on HEAD's rules; 26 fresh worlds least 24.9 %; the AT's seeds on HEAD least 18.4 % (1052).
- **What is left:** the user's (ADR-704): (a) closed not done, no rule (recommended); (b) done on the critic's
  figure; (c) PLAN 7.125, wars between the blocs.

### RESOLVED 2026-10-26 (option a, the user's decision: the rule committed, 7.117 closed not done, PLAN 7.124 kept) · PLAN 7.117's AT missed: one world-year of 250 at 9.31 ms a tick, bar 5.0 (ADR-703)
- **The bar:** pinned and alone, 8167's year 19 at most 5.0 ms a tick, and the worst year of 10 unseen seeds × 25
  years at most 5.0 ms; the gate green.
- **What moved** (`docs/evidence/7.117/measure.md`, `at.md`, `rule.patch`; 1021–1030): a refused march from afar waits
  40 days; 8167's year 19 4.09 ms (met); 1014's year 22 6.86 → 4.63; of 1021–1030 every year at most 4.79 but 1021's
  year 6, 9.31 (missed): the orders' refused searches (7,968 a year at 5.7 ms) in a war of the rule's history.
- **What is left:** the user's (ADR-703): (a) commit the rule, PLAN 7.124 for the orders' refused searches
  (recommended); (b) as (a), 7.117 done on the late years; (c) no rule, 7.124 for both.

### RESOLVED 2026-10-25 (option d, the user's decision: no rule, no task, 7.116 and 7.116b closed not done, PLAN 7.123 dropped) · PLAN 7.116b's AT missed: engaged a war late 0.111 → 0.113 of year 1's, bar 0.15 (ADR-702)
- **The bar:** on 10 unseen seeds × 20 years against HEAD read first on the same seeds, engaged land formations a war,
  years 2–20, at least 0.15 of year 1's; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.116b/measure.md`, `at.md`, `rule.patch`; 1001–1010): an attack marches on the enemy
  formation in reach in no battle; HEAD 0.111, the rule 0.113 (5 of 10 up); contact a world-year +5 %, the share of
  the army at war in contact +10 %, wars +11 %, formations destroyed +14 % a year, the army at war a war −13 %; year 1
  −7 %. The unit case red on HEAD, green with the rule.
- **What is left:** the user's (ADR-702): (a) no rule, PLAN 7.123 (why the rule raises wars and losses on fresh
  worlds); (b) commit the rule; (c) re-scope the bar to the share of the army at war in contact; (d) no rule, no task,
  to the next critic report (recommended).

### RESOLVED 2026-10-25 (option a, the user's decision: the rule committed, 7.116a closed not done, PLAN 7.122 dropped) · PLAN 7.116a's AT missed: hollow divisions 685 → 1, but engaged a war 0.874 × HEAD's, bar 0.95 (ADR-701)
- **The bar:** on 10 unseen seeds × 20 years against HEAD, land formations under 500 men at year 20 at most 0.5 ×
  HEAD's, engaged land formations a war (years 2–20) not below 0.95 × HEAD's; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.116a/at.md`, `rule.patch`; 991–1000): hollow 685 → 1 (met); engaged a war 0.644 →
  0.562 (missed); land formations −11 %, engaged −5 %, wars +8 % a world-year; the unit cases red without the hook.
- **What is left:** the user's (ADR-701): (a) commit the rule, close it (recommended); (b) no rule, PLAN 7.122 for a
  fold that keeps the counter; (c) close it, no rule.

### RESOLVED 2026-10-25 (option a, the user's decision: the rule committed, 7.114 closed not done, no task) · PLAN 7.114's AT missed by one burst: all bursts killing over ten times more civilians than men 32 → 25, bar 24 (ADR-697; waits on the user)
- **The bar:** on 10 unseen seeds × 30 years against HEAD, strikes back killing over ten times more civilians than men
  at most 0.25 × HEAD's, all bursts so at most 0.75 × HEAD's; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.114/at.md`, `rule.patch`; 981–990): strikes back so 8 → 0 (met); all bursts so
  32 → 25 (missed by one); the unit cases red on HEAD, green with the rule; the gate green, the pin unchanged.
- **What is left:** the 25 are first strikes. The user's (ADR-697): (a) commit the rule, close it (recommended); (b)
  as (a), and a task for first strikes; (c) close it, no rule.

### RESOLVED 2026-10-25 (option a, the user's decision: 7.112 closed not done, no rule, the probe kept, no task) · PLAN 7.112's AT missed: own walks 141,368 cells a tick, bar 3,567 (ADR-696; waits on the user)
- **The bar** (ADR-680 b): on year 21 of 4877 from `critic/c13_seed4877_y20.bin`, `pocketOf`'s cells walked a tick
  at most 0.5 × HEAD's (7,134); engaged land formations a war not below HEAD's (0.2647); the round trip's test green;
  a unit test, red without; the pin moved once; the gate green.
- **What moved** (`docs/evidence/7.112/measure.md`, `rule.patch`): each start's own walk, kept across ticks: 141,368
  cells a tick, engaged 0.2528, 86 s a year against 35. The keep is exact (the same hash with and without it).
- **What is left:** nothing of this rule; the user's (ADR-696): (a) close it, the probe kept (recommended); (b) a
  task for an answer shared by region; (c) the operational AI's cadence (ADR-680 c).

### RESOLVED 2026-10-24 (option a, the user's decision: 7.111 closed not done, the cuts kept, no task) · PLAN 7.111's AT missed: year 21 of 4877 at 4.24 and 4.22 ms a tick, bar 4.12 (ADR-695; waits on the user)
- **The bar** (ADR-694): year 21 from `critic/c13_seed4877_y20.bin`, `npm run sim -- --affinity 0xFFFF`, at most 4.12
  ms a tick, twice; the hash dba7fdae and the pin unchanged; the gate green.
- **What moved** (`docs/evidence/7.111/measure.md`): three exact cuts committed, HEAD 4.457 / 4.431 → 4.242 / 4.220;
  the hash and the pin unchanged; the gate green on each.
- **What is left:** `sectorShape`'s inner loop and sort (~0.08), the pockets (PLAN 7.112, a rule), the operational
  AI's cadence (~1.0, against R13-B1). The user's (ADR-695): (a) close it, the cuts kept (recommended); (b) as (a),
  and 7.112 read on the late tick too.

### RESOLVED 2026-10-24 (option b, the user's decision: the strike rule alone, coverage read as the mean of days 10–30, 7.115 closed not done) · PLAN 7.115's AT missed: land formations at war a war 56.77 (bar: not below the strike rule's 62.54), engaged 0.664 (bar 0.671) (ADR-693; waits on the user)
- **The bar:** with 7.110b's strike rule and the spread, `operationalAi` green; Poland's day-30 coverage at least 0.6;
  on 971–980 × 20, land formations of nations at war a war in years 2–20 not below 62.54 and engaged a war not below
  0.671; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.115/at.md`): the spread (a class's threatened sectors one each, the most threatened
  first, before a second) puts Poland at 0.870 on day 30, both nations over 0.6 on every day of 10–30; `operationalAi`
  green; its unit case red on HEAD, green with it; the gate green on the patch. The army at war 56.77 (HEAD 51.38,
  strike alone 62.54), engaged 0.664 (0.497, 0.671). Not committed (`rule.patch`); the pin unchanged.
- **What is left:** the spread takes part of what the strike rule kept off the main fight; HEAD's own coverage is under
  0.6 on days 16, 17 and 29; the retreat piles one battle's formations on one cell (`retreat.ts`, untouched); the patch
  loosens `nukeAlertStop1938`'s gap 24 → 48 hours. The user's (ADR-693): (a) neither rule, a task to measure the
  spread's cost; (b) the strike rule alone, coverage read as the mean of days 10–30 (recommended); (c) both rules.

### RESOLVED 2026-10-24 (option b, the user's decision: 7.110b closed not done, PLAN 7.115, the rule committed with it) · PLAN 7.110b's AT missed: land formations at war a war 51.38 → 62.54 (× 1.217, bar × 1.3) (ADR-692; waits on the user)
- **The bar:** on 971–980 × 20 against HEAD on them, land formations of nations at war a war in years 2–20 at least
  1.3 × HEAD's; engaged per war there not below HEAD's; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.110b/at.md`): the rule (`rule.patch`: a strike puts a quarter of its fire on a land
  formation out of contact, PLAN 7.110a's lever) × 1.217 the army (up on 8 of 10), × 1.35 engaged per war (met). Its
  unit case red on HEAD, green with it. Not committed; the pin unchanged.
- **What is left:** two history tests red with it: `operationalAi` (Poland's day-30 front coverage 0.519, bar 0.6,
  HEAD 0.607: the operational AI piles the formations the strikes no longer kill) and `wholeTanks` (division 41's
  first fight later and lighter). The user's (ADR-692): (a) commit, the two tests restated (`wholeTanks` from the first heavy fight: 6 tanks lost on
  HEAD, 1 with the rule), no task; (b) PLAN 7.115
  for the spread of a larger army, the rule committed with it (recommended); (c) no rule, no task.

### RESOLVED 2026-10-24 (option a, the user's decision: the rule committed, 7.109b closed not done, PLAN 7.114) · PLAN 7.109b's AT missed: bursts killing over ten times more civilians than men 36 → 34 (0.94 ×, bar 0.75 ×) (ADR-691; waits on the user)
- **The bar:** on 10 unseen seeds × 30 years, bursts killing over ten times more civilians than men at most 0.75 ×
  HEAD's on the same seeds; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.109b/at.md`; 961–970): the rule tried (`rule.patch`: a grievance remembers a
  strike on forces, and its answer weighs the places with an army in the blast first, a city only when none of them
  is over its floor and in reach) takes the strikes back among those bursts 17 → 14, all 36 → 34; bursts 278 → 277.
  Not committed; the pin unchanged. Its unit test is red on HEAD and green with it.
- **What is left:** 19 of HEAD's 36 are first strikes, out of the answer's reach. Of the answers, the places of
  forces are worth the warhead but out of the answerer's range while a city is in it (964: 65 days at ~0.68, none in
  reach; 86,000 civilians, no men), and a city with a hundredth of the theatre's men counts as forces (968: 96,000
  civilians, no men). The user's (ADR-691): (a) commit the rule, 7.109b closed not done, PLAN 7.114 for the answer
  weighed by its own toll (recommended); (b) 7.109b closed not done, no rule, 7.114 on HEAD; (c) commit the rule,
  close 7.109b not done, no task.

### RESOLVED 2026-10-24 (the user's decisions: the rebuild to the start's wings, ADR-689; 7.113a done on paired reads) · PLAN 7.113a's AT missed twice: engaged per war 0.598 → 0.395 (0.1) and 0.369 (0.035) with wings 2.3–2.4 × (ADR-687, ADR-688, 2026-10-24)
- **The bar:** on 951–960 × 20 against HEAD, wings of living nations in years 2–20 at least 1.25 × HEAD's; engaged
  per war there not below HEAD's; a unit test, red without.
- **What moved** (`docs/evidence/7.113/at.md`): the user's rule (ADR-686: the air force under 0.1 of income, wings
  side by side) took wings 90.8 → 218.3 (met) and air battles 171.0 → 292.7, and engaged per war 0.598 → 0.395
  (missed, lower on 9 of 10). Not committed (`income.patch`); the pin unchanged.
- **What is left:** the share's size: at 0.1 of income the air force costs ~6 × the 1938 world's share, from the
  army's money. The user's (ADR-687): (a) 0.035 and the AT again (chosen): wings 210.0, engaged per war 0.369, the
  land war better in years 2–3 and worse from year 4 as the air forces grow past 1938's. ADR-688: (a) a ceiling at
  the 1938 share of income, 0.016 (recommended); (b) the income share at war only; (c) commit 0.035; (d) close.

### RESOLVED 2026-10-24 (option b, the user's decision: 7.108b closed not done; PLAN 7.113) · PLAN 7.108b's AT missed: late air battles 176.2 → 174.5 a world-year (0.99 ×, bar 1.25 ×) (ADR-685, 2026-10-24)
- **The bar:** on 10 unseen seeds × 20 years against HEAD on them, air battles a world-year after year 1 at least
  1.25 × HEAD's; a unit test, red without; the gate green.
- **What moved** (`docs/evidence/7.108b/read.md`, `at.md`; 931–940): late, most idle fighters at war whose enemy
  has air sit with a base of their side in reach of the enemy across the sea and no chain of ferry flights to
  it (872 of 872 reads). The rule tried (`rule.patch`: such a fighter crosses to that base) lifts battles × 3.7
  over 90 days from run 13's saves, but from 1938 the late battles were 174.5 against HEAD's 176.2: the wings
  late fall 87.9 → 68.9 a world (+15 % battles in years 2–7, −16 % and −27 % after). Not committed; the pin
  unchanged (c848f884).
- **What is left:** the air force at war late: HEAD's wings 168.6 a world in year 1, 87.9 after; the crossers
  are spent within 90 days of crossing and not replaced (in their fights or with borrowed bases that fall: not
  read). The user's (ADR-685): (a) 7.108b closed not done, no rule; (b) closed not done and a numbered task for
  the air force at war late, the crossing re-measured on it (recommended); (c) the crossing committed as it stands.

### RESOLVED 2026-10-24 (option a, the user's decision: bar 1 re-scoped; read on ADR-682's code 2.75 → 6.34 and 3.45 late, bar 2.20; PLAN 7.107 done) · PLAN 7.107's AT: battles sinking nothing met (7.28 → 2.56 %), late sea battles missed (0.95 × HEAD, bar 1.3 ×) (ADR-683, 2026-10-24)
- **The bar:** on 10 unseen seeds × 20 years against HEAD on them, sea battles a world-year after year 1 at least
  1.3 × HEAD's, and battles sinking nothing at most 4 %; a unit test, red without.
- **What moved** (`docs/evidence/7.107/measure.md`, 921–930): every battle that sank nothing was a transport group
  hit in its first hour that broke off with its damage carried as a wound. ADR-682's rule (a fleet that breaks off
  leaves no wound carried: each holed ship lost or healed on a seeded roll) takes them to 2.56 % (met). Late sea
  battles 10.37 → 9.83 a world-year (0.95 ×): 6 % more ships sunk, 6 % fewer armed fleets late.
- **What is left:** the late fall is the navies' count, not their meeting. A fleet at war with a navy fights 2.9
  battles a fleet-year in year 1, 2.4 at year 11, 3.1 at year 21 (924's stranded fleets aside); such fleets are 14.0
  a world in year 1 and 2.8–4.6 late (the armed fleets halve, and the share of them at war with a navy halves).
  The user's (ADR-683): (a) bar 1 re-scoped to battles per armed fleet-year at war with a navy (recommended);
  (b) a numbered task for the navies' rebuild (reopens ADR-667 a); (c) a numbered task for the war choice of
  naval powers. The rule committed; the pin moved f9d18365 → c848f884.

### RESOLVED 2026-10-24 (option b, the user's decision: 7.105 closed not done, cut 1 kept; PLAN 7.111 and 7.112) · PLAN 7.105's AT missed: year 21 of 4877 at 4.22–4.26 ms a tick, bar 3.0 (ADR-680, 2026-10-24)
- **The bar:** year 21 of 4877 from critic run 13's year-20 save at most 3.0 ms a tick headless pinned on
  0xFFFF, twice; engaged per war not below HEAD's.
- **What moved** (`docs/evidence/7.105/measure.md`): HEAD 4.50; `joinWide`'s cells sorted by digits
  (`8dd20446`, the same answers, the pin unchanged) −0.17 paired; the AT read 4.224 and 4.256.
- **What is left:** the reach tests (`pocketOf` 0.48 ms, `joinWide` 0.44) of a world 4.3 × as churned as
  896ff77's. Sized: the exact remainder ~0.3 (to ~3.9, PLAN 7.111), the pockets as a rule ~0.2–0.3 (to
  ~3.6, PLAN 7.112), the operational AI's turn every other day ~1.0 (against R13-B1). The user's
  (ADR-680): (a) 7.111 alone; (b) 7.111 and 7.112 (recommended); (c) both and the cadence. No rule;
  the pin unchanged (f9d18365).

### RESOLVED 2026-10-24 (option a, the user's decision: 7.104 closed not done; PLAN 7.110) · PLAN 7.104's AT missed: engaged per war late 0.112 of year 1 on HEAD, 0.104 with two rules, bar 0.15 (ADR-679, 2026-10-24)
- **The bar:** on 10 unseen seeds × 20 years against HEAD, engaged land formations a war in years 2–20 at
  least 0.15 of year 1's; formations under 500 men at year 20 not above HEAD's; a unit test, red without.
- **What moved** (`docs/evidence/7.104/measure.md`, 901–910): HEAD 0.112 (567 under 500 men); with both
  rules of `rule.patch` (a threatened sector faces the nearest enemy formation; one short of
  OFFENSIVE_RATIO × its threat draws from 60–180 cells) 0.104 (489). On run 13's year-20 saves the rules
  lift contact ×1.32 over 180 days; from the AT's year-10 checkpoints ×0.83.
- **What is left:** the army at war a war is a third of year 1's by year 20, and its share within 12
  cells of an enemy a third or less. The user's (ADR-679): (a) PLAN 7.110, the army at war's size
  (recommended); (b) PLAN 7.87 reopened instead; (c) neither, to the next critic report. The code
  restored; the pin unchanged (f9d18365).

### RESOLVED 2026-10-24 (critic run 13 ran on `0c80db1e` after `npm run check:review` green) · Critic run 13 waits on PLAN 7.102 and 7.103: two tests off the known-red list

- **What:** `npm run check:review` on `9ffb0274` listed `formationFight1938` and `tankBattle1938` as known red
  (`tools/gate/knownRed.json`: a software GPU in a cloud container). Here they fail on what they claim
  (a block 21.4 km from its foe, bar 20; a flash 0.278 of a figure from its tank, bar 0.3), and both were
  green here at `896ff779` (critic run 12's review). The list's own rule: a test leaves it when it passes
  here. Taken off; PLAN 7.102 and 7.103 hold them.
- **Tried:** formationFight's furthest block probed (Polish division 310, engaged with a move order held,
  as 160–190 others are on days 21–22: not a stuck march). tankBattle's measure read (to the nearest
  figure of the shooter's element, not the firing figure). Neither cause found yet.
- **2026-10-24:** 7.102 done (ADR-677: a file to the side over the sea; `formationFight1938` green alone).
- **2026-10-24:** 7.103 done (ADR-678: the flash measured from the tank that fired it; `tankBattle1938`
  green alone, 3.0 min).
- **Left:** `npm run check:review` again (the code key moved: from the start, alone on
  the machine), then the critic. Not verified: `zoomDemo1938`'s red here (a strength over 64 at its
  line 315) is a claim's too, not the GPU's; it was red here at `896ff779` as well.
- **2026-10-31:** confirmed and fixed by PLAN 7.161 (ADR-772): the red was the battle's history (0.726 of
  its men on day 30, bar < 0.5); the test now searches for its day, and leaves `knownRed.json`.

### RESOLVED 2026-10-23 (option a, the user's decision: 7.101 closed not done, no rule) · PLAN 7.101: the scramble and the narrowed sweep, sweeps that fought 1.6–1.8 % against half (ADR-674)
- **The bar:** on 10 unseen seeds × 20 years late air battles at least a tenth of year 1's, at least half
  of the sweep sorties meeting a defender, engaged per war not under HEAD's.
- **What moved** (`docs/evidence/7.101/read.md`, 871–872): sweeps that fought 1.2/0.9 % → 1.6/1.8 %; late
  air battles pooled 0.074 → 0.098 with both rules (the scramble alone 0.074).
- **What is left:** the swept bases are empty (10 %, 76 %) or hold bombers (39 %, 19 %) when the sweep is
  over them; the user's (ADR-674): (a) close, no rule; (b) the first and third clauses on 891–900 with a
  HEAD control, commit if they hold (recommended); (c) a task for the sweep picked at launch. The code
  restored; the pin unchanged (7c2e4700).

### RESOLVED 2026-10-23 (option b, the user's decision: the HEAD control run; the stasis worse, the rule then committed by the user's override; 7.100 closed not done) · PLAN 7.100: the cadre division at war, battle share 1.85 % against 1.96 %, two stases over 15 years (ADR-673)
- **The bar:** on 10 unseen seeds × 30 years the front battle's share in years 10–30 at least 1.96 % pooled,
  no stasis over 15 years.
- **What moved** (`docs/evidence/7.100/at.md`, 861–870): with the rule (`rule.patch`) 1.85 % pooled; stasis
  864 22 years, 868 17 (Denmark at war, untouched). Same seeds from year 10: front battles ×1.3 and ×2.0.
- **What is left:** the user's (ADR-673): (a) commit the rule; (b) a HEAD control on 861–870 first, then
  commit or drop (recommended); (c) drop it. 7.100 closed not done in each. The code restored; the pin
  unchanged (7c2e4700).

### RESOLVED 2026-10-23 (option b, the user's decision: 7.99 closed not done, PLAN 7.101 for a defence that rises) · PLAN 7.99: the sweeps at the enemy's air meet nothing, battles late 0.074 → 0.082 on two seeds (ADR-672)
- **The bar:** on 10 unseen seeds × 20 years air battles a year in years 2–20 at least a tenth of year 1's.
- **What moved** (`docs/evidence/7.99/read.md`): the rule tried on 871–872 × 20 years against HEAD, 0.074 →
  0.082 pooled, sorties aloft late +40–55 %; of 120,472 sweep sorties in years 2–10, 1.0 % near any air
  battle. 82–90 % of idle wings at war have nothing of the enemy in range at all.
- **What is left:** the user's (ADR-672): (a) 7.99 closed not done; (b) closed not done, a numbered task
  for a defence that rises against a raid, the sweep kept to manned bases and fleets (recommended); (c) the
  rule as tried committed. No rule committed; the full AT not run on a rule that flies for the count.

### RESOLVED 2026-10-23 (option a, the user's decision: 7.79 closed not done, PLAN 7.97 for the American piles) · PLAN 7.79: the land war after year 1 on fresh worlds, engaged per war 0.074 of year 1's, 32 piles held 30 days (2026-10-23, ADR-661 proposed; the user's decision)
- **The bar:** on 10 unseen seeds × 20 years engaged land formations a war in years 2–20 at least a tenth
  of year 1's, and no pile of 30 or more of a nation at war on one cell for 30 days.
- **What moved** (`docs/evidence/7.79/at.md`, seeds 821–830, `landAt.ts`): against the tree before 7.79's
  first rule on the same seeds, late engaged per war 0.295 → 0.477, the ratio 0.055 → 0.074 (bar 0.1);
  piles held 30 days 29 → 32, 18 of them American (one cell on 5 seeds, up to 548 days).
- **What is left:** the user's (ADR-661): (a) 7.79 closed not done, PLAN 7.97 for the American piles
  (recommended, as ADR-653 a set for piles built from 1938); (b) 7.79 closed not done, judged by the next
  critic report; (c) the bar re-scoped to the
  rise, 7.79 ticked.

### RESOLVED 2026-10-23 (option a, the user's decision: the flat 60 days, R7-B1's test restated; 7.96c and 7.96 done) · PLAN 7.96c: the volleys bar met only by holding R7-B1's fight-for-life France two months (2026-10-23, ADR-660 proposed; the user's decision)
- **The bar:** 7.96's (ADR-658 b): volleys (bursts by a striker within 30 days of its own last) and the
  civilian share not above `dd3b730`'s on 811–820 × 30 years (29 %, 32 %).
- **What moved** (`docs/evidence/7.96/c.md`, `c.patch`): a flat 60-day wait gives 5 % and 16 %, and turns
  `nukeStrikeAgain1938` (R7-B1) red; keeping the week for nations in extreme desperation gives 30 % and
  14 %, the test green. HEAD 31 %, 13 %.
- **What is left:** the user's (ADR-660): (a) the flat 60 days, R7-B1's test restated (recommended); (b)
  the week kept for the desperate, the bar missed by a point; (c) neither.

### RESOLVED 2026-10-23 (option b, the user's decision: 7.96's bar on volleys and the civilian share; PLAN 7.96c) · PLAN 7.96b: the taboo after a burst cuts bursts a fifth, the bar is a tenth; 7.96's bar is the user's (2026-10-23, ADR-658 proposed; the user's decision)
- **The bar:** 7.96's: on 10 unseen seeds × 30 years bursts a world and civilian bursts not above
  `dd3b730`'s (read on 811–819: 89 and 28; 820 not run).
- **What moved** (`docs/evidence/7.96/b.md`, four of 7.86's seeds × 30 years): TABOO_AFTER 0.6 bursts 122 →
  97, 0.7 101 (`dd3b730` 12); volleys within 30 days 42 → 27 and 31, not in order. Not run on the unseen
  seeds: 10 × short.
- **What is left:** the user's (ADR-658): (a) accept the volume; (b) re-scope the bar to volleys and
  civilian share, then PLAN 7.96c (recommended); (c) a restraint on desperation's strike.

### RESOLVED 2026-10-23 (option b, the user's decision: PLAN 7.96, the input that doubled the rate, then a rule on it; 7.86 closed into it) · PLAN 7.86: the AI's bursts ×2.5 follow the busier war; the nuclear rules since `dd3b730` are not the cause (2026-10-23, ADR-657 proposed; the user's decision)
- **The bar:** on 10 unseen seeds × 30 years, bursts a world and civilian bursts (over 10 × men) not above
  `dd3b730`'s on the same seeds, or the user's ADR accepting the measured volume.
- **What moved** (`docs/evidence/7.86/measure.md`, 12 of the critic's seeds × 30 years, three trees): the
  cause read. Bursts 85 → 190 → 213: warheads ×0.98, holder-days at war ×1.16, the nuclear rules since
  `dd3b730` ×1.12 (noise on 12 seeds), and ×1.93 the same old rule firing more often a holder-day at war
  in HEAD's world. Civilian bursts' share 31 % → 16 %, their count 26 → 34.
- **What is left:** the user's (ADR-657). (a) accept the volume; (b) PLAN 7.96, read which input of the
  decision moved, then a rule on it (recommended); (c) a world taboo rising with each burst.

### RESOLVED 2026-10-23 (ADR-651 a, the user's decision: the assertion widened, 7.91 committed from its patch; 7.90g next) · PLAN 7.91 (and 7.90g after it): held on `nukePoland1938` seed 5591, whose "on Germany" is the user's to keep or drop (2026-10-22, ADR-651 proposed; the user's decision)
- **The bar:** with 7.91's patch, `nukePoland1938` green on its three seeds with the first burst on
  Germany (PLAN 7.92's AT, first branch), so that 7.91 and then 7.90g can be committed.
- **What moved:** nothing; no rule written (PLAN 7.92, `docs/evidence/7.92/measure.md`). The Italian army
  Poland strikes with the patch faces France, Poland's ally in this same war, in a theatre of about
  half the enemy side: a fair target by the rules as written. HEAD's burst on Germany is a German city
  by its output (334,000 dead), decided on a day the city led the Italians by 0.006.
- **Decided** (2026-10-23, the user: ADR-651 a): the assertion widened, then 7.91 and 7.90g land from their
  patches; this entry is resolved by that commit.
- **What was left:** the user's (ADR-651). (a) replace the test's "on Germany" by "on Germany, or on a place of
  at least 50,000 enemy men", then 7.91 and 7.90g land from their patches; (b) a rule weighing the striker's own
  front first; (c) open. Meanwhile the loop takes PLAN 7.90h.

### RESOLVED 2026-10-23 (option b, the user's decision: PLAN 7.95, a warship's saving in a land war; 7.84's battles bar waits on it) · PLAN 7.84d: the navies not rebuilt after year 2 for ADR-615's war reserve; the fleets bar out of reach without the user (2026-10-23, ADR-656 proposed; the user's decision)
- **The bar:** on 7.84c's 10 seeds × 20 years (`seaYears.ts`), armed fleets in years 10–20 at least 0.9 of
  `dd3b730`'s (73.7; HEAD 51.3) and late sea battles not below its 13.43.
- **What moved** (`docs/evidence/7.84/d.md`, read on 3613 and 4219 × 10 years): the cause read. HEAD's
  depleted navies are stopped by gold, the treasury at 0.44–0.45 of the warship's line against 0.71–0.76,
  because the army's orders at war spend toward zero (ADR-615, `WAR_RESERVE_MONTHS` 0). With the reserve
  back at 3, fleets in years 2–10 are 26.7 → 40.8 and 45.9 → 52.1 (`dd3b730` 54.4, 62.5) and battles 7.9 →
  16.0 and 14.8 → 16.0 (12.8, 12.7). The fleet step keeping the war's reserve changes nothing.
- **What is left:** the user's (ADR-656). (a) accept, drop 7.84's battles bar; (b) PLAN 7.95, a warship's
  saving in a land war for a nation with no armed fleet and an army near its peacetime share
  (recommended, unmeasured); (c) undo ADR-615. The other half of the fleets' gap is losses in the busier
  world (7.79, 7.82).

### RESOLVED 2026-10-23 (option a, the user's decision: the budget's bar is the rules' cost on one world, +0.145 ms against +0.2, met; SPEC §8 says so; PLAN 7.94 taken) · PLAN 7.83: the tick 1.94–1.97 ms against 1.5; the busier world holds most of it (2026-10-23, ADR-654 proposed; the user's decision)
- **The bar:** `npm run sim -- --scenario 1938 --seed 99 --years 5 --affinity 0xFFFF`, mean tick ≤ 1.5 ms
  and year 1 ≤ 2.4 ms, twice; no outcome changed only to save time.
- **What moved** (7.83b–d, `docs/evidence/7.83/at.md`): the invasion AI −33 %, supply −7 %, capitals
  −63 %, all with hash f278491d. From 1938, paired against the code before them: 1.993 → 1.849 ms (−7 %).
  On one world, the new rules' extra cost went from +0.41 to +0.15 ms.
- **What is left:** read alone, 1.970 / 1.938 ms (year 1 2.57 / 2.53, which is machine drift: 2.36 / 2.39
  paired). `dd3b730`'s own rules cost 1.82 ms on HEAD's year-4 world. The busier world (the land war,
  1.5–2.7 × the cells flipped) holds about 0.6 ms, and the operational AI is its largest system (0.60
  ms). The user's decision (ADR-654): (a) a bar on the rules' cost on one world, plus PLAN 7.94
  (recommended); (b) a budget of 2.0 / 2.6 ms; (c) keep 1.5 and optimise the busier world's systems.

### RESOLVED 2026-10-23 (option a, the user's decision: 7.90's piles bar closed as missed; the piles judged from 1938 by 7.79's AT; 7.90 open only for 7.90g) · PLAN 7.90: the ferry carries the Baltimore pile off, but not within 30 days, and the 60 by Chicago do not move; piles 2 → 2 (2026-10-23, ADR-653 proposed; the user's decision)
- **The bar:** piles of 30 or more of a nation at war on one cell 30 days running on 1129 year 10, 6421
  year 20 and 7019 year 10 (`piles.ts --days 30`) 2 → 0.
- **What moved** (7.90b–h, `docs/evidence/7.90/at.md`): every group tried a turn, the way back, two
  divisions a trip, transports bought for the far army, the sail past cut-off remnants. The Baltimore
  pile 53 → 31 by day 30 (7.89: 41) and 7 by day 85; 6421 and 7019 none. With 7.90g's held patch the same.
- **What is left:** the 60 by Chicago (121 cells from a sea port, never the nearest to a group), and the
  Baltimore pile's one division over the bar on day 30. Both piles predate the rules that move them; no
  rule meets the bar from the save in 30 days. The user's (ADR-653): (a) judge piles from 1938 by 7.79's
  AT, (b) a staging march (PLAN 7.93), (c) more lift (PLAN 7.93). 7.90g still waits on ADR-651.

### RESOLVED 2026-10-22 (PLAN 7.89 took the lock off the ferry, ADR-643; what is left is PLAN 7.90) · PLAN 7.88b: every group carries now, but one formation aboard holds the nation's turn; piles 3 → 2 (2026-10-22, ADR-642)
- **The bar:** piles of 30 or more of a nation at war on one cell 30 days running on 1129 year 10, 6421
  year 20 and 7019 year 10 (`piles.ts --days 30`) 3 → 0; a unit test red without; the ADR; the pin.
- **What moved** (`docs/evidence/7.88/b.md`): the rule is in (the user's ADR-637 a): the first ferry
  turn's groups that gave an order 1 → 6 on 1129, 1 → 26 on 6421; 6421's pile of 75 cleared (it boarded at
  Norfolk after 23 days). Piles 3 → 2: 1129's 60 (by Chicago) and 49 stay.
- **What is left:** PLAN 7.89. The invasion AI skips a nation's whole turn while one of its formations is
  aboard (PLAN 4.6b): on 1129, 2 divisions aboard for 22 days skipped the USA's next three turns. No
  decision of the user's waits on it; the loop takes it next.

### RESOLVED 2026-10-22 (the user's decision: the bar is capital moves per capture at most 1.25, met at 1.20; 7.81b and 7.81 done) · PLAN 7.81b: the capital moves follow the captures, the reserve cut's war; three captures in 30 days are overruns (2026-10-22, ADR-640, ADR-641; waits on ADR-639, the user's decision)
- **The bar:** on 10 unseen seeds × 30 years capital moves a world not above `dd3b730`'s on the same seeds,
  and no capital captured three times in 30 days.
- **What moved** (`docs/evidence/7.81/b.md`): field capitals go far from the enemy (ADR-640) and lost
  capitals to the safest city (ADR-641). On 791–800: moves per capture 1.80 → 1.20, field moves 200.3 →
  117.6 a world, three captures in 30 days 112 → 82. Moves a world 392.8 → 450.6: captures are 218.8 →
  374.8, 1.71 × `dd3b730`'s.
- **What is left:** the volume of captures is the war the reserve cut brought (7.80a, ADR-639: the user's
  a, b or c). Three captures in 30 days are nations overrun with no safer city on their main land; none
  is a bar for a placement rule. Read again once ADR-639 is decided.

### RESOLVED 2026-10-22 (option a, the user's decision: PLAN 7.80b next; what it leaves over the bar is the cut's price) · PLAN 7.80: the late map's shreds are the reserve cut's war, a user's rule (2026-10-22, ADR-639 proposed; the user's decision)
- **The bar:** on 10 unseen seeds, pieces of 2–400 cells at year 20 not above `dd3b730`'s on the same
  seeds; founded statelets at year 20 not above `dd3b730`'s.
- **What moved:** nothing; no rule written (PLAN 7.80a, `docs/evidence/7.80/a.md`). Bisected at year 10:
  the step is `d15131c4`, PLAN 7.65's reserve cut (ADR-615, from the user's ADR-592 a), 755 → 865 on 8 of
  8 seeds. More land changes hands (1.51 × by year 20) and pieces per flip fell; 358 of run 12's 1,174
  small pieces at year 20 are enclaves at peace (229 on `dd3b730`).
- **What is left:** the user's (ADR-639). (a) PLAN 7.80b, the settlement's pockets go with the land round
  them (ceiling on run 12's saves 816 against 837); (b) accept the count as the cut's price; (c) undo the
  cut. Meanwhile the loop takes PLAN 7.81.

### RESOLVED 2026-10-22 (option a, the user's decision: PLAN 7.88b, every idle group carries) · PLAN 7.79c: the stranded army is the ferry's now, but its one transport group a turn cannot act; piles 3 → 3 (2026-10-22, ADR-636; ADR-637 proposed, the user's decision)
- **The bar:** piles of 30 or more of a nation at war on one cell 30 days running on 1129 year 10, 6421
  year 20 and 7019 year 10 (`piles.ts --days 30`) 3 → 0; a unit test red without; the ADR; the pin.
- **What moved:** the rule is in (ADR-636): free for the USA's ferry 20 → 157 and 16 → 210; a unit test
  red without; pin e6c74731 → e66bef2e. The piles 3 → 3 (`docs/evidence/7.79/c.md`).
- **What is left:** PLAN 7.88. (a) the turn's group (most room, lowest id) is one that cannot act, at
  Nuuk and at Port-of-Spain/Roseau, while 11 and 33 stand idle: the loop's next. (b) one group a turn
  carries two of 1129's 60 divisions: the user's (ADR-637: a, every idle group carries; b, one a turn;
  c, open).
- **2026-10-22, PLAN 7.88a done** (ADR-638): (a) fixed, the USA's ferry turns that give an order 0 of 4 →
  3 of 3 on both saves; the piles 3 → 3 still (`docs/evidence/7.88/a.md`). (b) waits on ADR-637.

### RESOLVED 2026-10-22 (option b, the user's decision: no rule; PLAN 7.87 dropped) · PLAN 7.79d: the far army is 80–170 days of march from the threatened sectors beyond the range; the 30-day bar out of reach (2026-10-22, ADR-635 proposed; the user's decision)
- **The bar:** on run 12's saves 1129, 2081 and 6421 year 20, the threatened sectors with a formation of
  the planner within the range after 30 days (`frontSpread.ts`, `inRangeThreatenedAPlan`) at least twice
  HEAD's (1.27, 1.62, 5.58); a unit test red without; the pin's entry.
- **What moved:** nothing; no rule written (`docs/evidence/7.79/d/measure.md`). The far formations that
  reach a threatened sector on their landmass (0.96, 0.15, 0.17 a far plan) stand 206–353 cells from the
  nearest, none within 110 (the range and a month's march at 1.4–2.1 cells a day). No share of the far
  army can raise the figure in 30 days.
- **What is left:** the user's (ADR-635). (a) PLAN 7.87, the rule judged over 180 days; (b) no rule, 7.87
  dropped, 7.79's AT judges after 7.79c; (c) open. Meanwhile the loop takes PLAN 7.79c (83–98 % of the
  far formations reach no threatened sector on their landmass: the ferry's).

### RESOLVED 2026-10-22 (option b, the user's decision: 7.74 closed not done; PLAN 7.78 dropped; industry stays a first-strike target) · PLAN 7.74: Poland's first strike is an empty Berlin by its output, not an army; the AT red on HEAD (2026-10-22, ADR-632 proposed; the user's decision)
- **The bar:** on `nukeCase.ts 9437 POL GER 10 65 bomber`, a first decision within 60 days within a
  blast's radius of a land formation of the other side of Poland's war; red with THEATRE_FLOOR
  reverted; no rule change.
- **What moved:** nothing (no rule change). The test (`docs/evidence/7.74/nukeOverrunAim1938.test.ts.txt`)
  is red on HEAD: the first decision, day 35, is Berlin by its output alone (output share 0.050, men
  share 0.0004, capital 0, u 0.028, 334,000 people), the nearest army 91 km off. The same with
  THEATRE_FLOOR 0 (the floor binds nothing here). PLAN 7.62's and 7.76's "a Soviet army" was the
  previous day's out-of-reach best place, printed by `pol.py`: 7.62's own bar was missed.
- **What is left:** the user's (ADR-632). (a, recommended) PLAN 7.78, a place's output on a first
  strike only with an army in the blast, its AT 7.74's test; 7.74 closed not done into it. (b) An
  empty city's industry stays a first-strike target; 7.74 closed not done. (c) Open. Meanwhile the
  loop has no task before PLAN 7.5.

### RESOLVED 2026-10-22 (option b, the user's decision: 7.51b and 7.51 closed not done; PLAN 7.77 dropped; the aircraft score waits for the next critic run) · PLAN 7.51b: the late air war measured; air battles in years 2–20 at 0.065 of year 1's, bar a tenth; the cause the late land war (2026-10-22; the user's decision)
- **The bar:** on PLAN 7.49's unseen seeds 7401–7410 × 20 years, air battles a year in years 2–20
  at least a tenth of year 1's, or this entry with the measured cause, the user's to accept.
- **What moved** (`docs/evidence/7.51/b.md`, `tools/diag/airLate.ts`, on `309f0d4e`): year 1
  31,097 air battles on the ten seeds, years 2–20 200.7 a seed a year: 0.065 (by seed 0.043–0.146;
  7405 and 7410 at a tenth). Run 11 read 0.038 on its 14 seeds. Sorties aloft 40–58 in year 1,
  10–14 after.
- **The cause, measured:** the air war follows the land war (ADR-377: a nation at war flies at
  the enemy's land forces in range). Over the 190 seed-years, air battles against land formations
  engaged r 0.45, against wars running 0.06; by quartile of engaged, 112 / 136 / 187 / 317 air
  battles a year. Engaged per war late is 0.057 of year 1's, the air 0.065 of its own. PLAN 7.26
  found the air AI tasks as much of what is in range late as early (ADR-519) and a patrol over home
  meets nothing (ADR-520).
- **What is left:** the user's. (a, recommended) 7.51b closed not done on this cause, and the
  late land war taken up again as PLAN 7.77 (its bar a tenth of year 1's, 7.49's was a quarter);
  (b) 7.51b closed not done, no land-war task: the aircraft score waits for the next critic run;
  (c) an air rule not tied to the land war (an air war over enemy airbases or fleets with no
  front: measured as meeting little in ADR-520), its own task. Meanwhile the loop takes PLAN 7.74.

### RESOLVED 2026-10-22 (option b, the user's decision: the rule in, the France test amended to what it makes; 7.62 ticked on its own case, its 30-year bars missed; PLAN 7.74 re-homes 7.18j's aim) · PLAN 7.62: the empty-capital rule silences the critic's France of R8-B1; `nukeOverrun1938.test.ts` red with it, so the rule waits in a patch (2026-10-22, ADR-629 proposed; the user's decision)
- **The bar:** the critic's Poland (`nukeCase.ts 9437 POL GER 10 65 bomber`) strikes no capital with
  men share under 0.01 in 60 days and still strikes within 60 days (R8-B1); seeds 781–790 × 30
  years: civilian bursts (over 10 × men) at most 13, strikes back unchanged; a unit test, red without;
  and the gate green.
- **What moved** (`docs/evidence/7.62/README.md`; the rule in `docs/evidence/7.62/rule.patch`):
  Poland's Berlin (day 28, men 0) is gone, its first strike day 35 at a Soviet army: met. But the
  critic's France of R8-B1 (seed 7127, PLAN 7.18's test "France struck") never strikes in 100 days:
  its only strike before was Berlin, capital 0.3, men 0, 334,000 people (days 59–60); with the rule
  its best place in reach is an enemy army at utility 0.005–0.019 against the floor 0.025. The test is
  red in the gate and again alone, and is not weakened, so the rule is not on `main`. On the 30-year
  seeds: empty-capital first strikes 6 → 0, each replaced by a strike on an army (1,238,135 dead, 135
  men → 158,709, 89,709 men), but civilian bursts 20 → 21 (bar 13) and strikes back 21 → 23 (bar
  unchanged): the worlds part at the first changed decision; on HEAD only 5 of the 20 civilian
  bursts were the rule's kind.
- **The conflict:** run 8's R8-B1 (the editor-armed France and Poland never strike) and run 11's
  objection (an empty Berlin struck for its civilians) meet on one case. A variant that lets France
  strike an empty Berlin lets Poland do the same (its Berlin was in extreme desperation too, 1.03).
- **What is left:** the user's. (a) no rule (ADR-611 d): the France test stands; (b) the rule in
  (`git apply docs/evidence/7.62/rule.patch`) and the France test's claim amended to what the rule
  makes (no strike in 100 days, its best place an army under the floor), the test change the user's;
  (c) kept open. Meanwhile the loop takes the next task.

### RESOLVED 2026-10-22 (option a, the user's decision: 7.70b ticked; 7.73 won the fight back) · PLAN 7.70b: the new front is in; by a side with a front of its own 12.6 % → 23.0 % of the open wars, engaged per war-day 0.238 → 0.219, bar not below HEAD's (2026-10-21, ADR-623; the user's decision)
- **The bar** (the whole's, PLAN 7.70, read for 7.70b): on the critic's 48 saves, 180 days
  (`newFronts.ts`, new), the wars with a landing more than DEPLOY_RANGE_CELLS from every front cell
  of the lander's own that holds 30 days on, in at least a fifth of the open wars (a side with
  transports of a division's room and an enemy coast it reaches by sea); engaged per war not below
  HEAD's; no invasion AI call over 50 ms; no nation in debt for it; the unit test, red without.
- **What moved** (`docs/evidence/7.70/b.md`): as the AT is written, 88/310 (28.4 %, HEAD) →
  101/304 (33.2 %), over a fifth before and after, as a lander with no front at all counts; by a
  side with a front of its own (a Normandy proper) 39/310 (12.6 %) → 70/304 (23.0 %): met. Japan
  39, Germany 19, Britain 15, the Netherlands 13, the United States 12 of the 131 such landings
  that held. No lander in debt; longest call 10.3 ms. `normandy1938.test.ts` holds, red without.
  Engaged land formations per war-day 0.238 → 0.219 (−8 %, lower in all four batches): missed.
- **Why it misses** (likely, not measured): the target's worth is divided by the enemy's
  formations near, as the task asks, so the armies land where nobody fights; the group holds the
  turn while its rest marches to the port, so the ferry, whose landings reach the fights, gets
  fewer turns (landings 638 → 555); `frontHeld` holds at none against none. Filed as PLAN 7.73.
- **What is left:** the user's. (a, recommended) 7.70b ticked on its rule's own case and the
  fronted reading, 7.73 to win the fight back; (b) closed not done, the rule kept, 7.73 next;
  (c) kept open. ADR-623 proposed. Meanwhile the loop takes PLAN 7.70c (the follow-through).
- **Also found:** every landing and ferry trip carries one formation (the first's order sets the
  transports sailing; `tryLanding` takes standing transports alone): PLAN 7.72.
- **2026-10-22, PLAN 7.73 done** (7.72, 7.73a–c; ADR-625–628): on the same read, engaged per
  war-day 0.2400 against this bar's 0.2383 (HEAD before 7.70b), fronted 75/308 (24.4 %), no
  lander in debt, longest call 12.6 ms. The fight lost is won back; the decision stays the user's.

### RESOLVED 2026-10-22 (option a, the user's decision: 7.70a ticked, the tick cost logged; the scope: option b, the user's decision the same day, done as PLAN 7.75, ADR-630) · PLAN 7.70a: supply over the beach is in; seed 99's first-year tick 2.35 → 2.44–2.48 ms, budget 2.4 (2026-10-21, ADR-622; the user's decision)
- **The bar:** a division ashore on an enemy coast with no port keeps supply at least 0.5 for 30
  days and loses it under an enemy-held zone (a unit test, red without); seed 99's year: no tick
  over budget (the profile); SPEC §6.2 amended; the ADR; the pin's entry.
- **What moved:** all but the budget. `beachSupply1938.test.ts` holds (at least 0.5 for 30 days,
  0.75 after a day; dry under the enemy's zones), red without. SPEC §4 and §6.2, ADR-622, pin
  32761b44 → cd6ce5eb. The tick: supply 0.161 → 0.28 ms; the tick mean alone 2.35 (HEAD, 98 % of
  the budget) → 2.44–2.48; side by side, both core orders, +0.07 to +0.18.
- **Why it misses:** the beach sources are found at each refresh hour by a scan of the 27,619
  coast cells (0.32 ms, reads scattered over the grid) and searches of the sea (0.17 ms), and the
  hourly pass checks each fed formation's land (+0.037 ms); the rest is the world going otherwise
  (37,245 → 38,821 cells flipped). The searches and banks were made cheaper on the way (the hash
  held); what is left is near the floor of reading those cells.
- **What is left:** the user's. (a, recommended) 7.70a ticked on its rule's own case, the tick
  cost logged (PROMPT: a tick over budget is fixed before the next task that needs a full sweep);
  (b) closed not done, the rule kept; (c) kept open. Meanwhile the loop takes PLAN 7.70b.
- **Scope, for 7.70b (the user's):** per 7.70a's "a landmass where it has no source of its own",
  a beach on a land where the bloc holds a city is not fed: Britain's bloc (India) or the Soviet
  Union landing in France or Norway, Germany in Norway; so most great-power landings of 7.70b, on
  Eurasia, would starve. (a) keep it per land, 7.70b aims at lands with no city of the lander
  (islands, the Americas for Europe's powers); (b) widen it: a held coast cell that the city
  network does not reach is a source (feeds coastal pockets too, a Courland; a rule change, a new
  pin, its own task before 7.70b).

### RESOLVED 2026-10-21 (option a, the user's decision: 7.69 ticked; 7.71 dropped) · PLAN 7.69: the AI's landing on an enemy capital on a coast is in; such capitals landed on in 180 days 8 → 26 of 99, bar at least half (2026-10-21, ADR-621; the user's decision)
- **The bar:** of the enemy capitals on a coast of a land with no port of their nation, in the wars
  of the critic's 48 saves whose other side has transports and no land front with them, a landing
  on that capital's land within 180 days for at least half (`capitalLandings.ts`); no invasion AI
  call over 50 ms.
- **What moved** (`docs/evidence/7.69.md`): 8 of 99 (HEAD, none off the continents) → 26 of 99 (18
  off them; the Netherlands' islet, land 529, 2 of 6; the Raj's, 531, 0 of 13). Longest call 5.0 ms.
  The unit test (Britain lands on the Netherlands' portless islet capital; red without) holds. The
  pin unchanged.
- **Why it misses:** the task's rule is "nearest first": for 121 of the 153 attackers of the cases
  left, an enemy port is nearer by sea than the capital (19 more had the capital as their target
  and landed nowhere in 180 days; 9 had no transports at a port of their own).
- **What is left:** the user's. (a, recommended) 7.69 ticked on its rule's own case and PLAN 7.71
  (filed: a coastal capital with no port of its nation taken before nearer ports) taken next;
  (b) closed not done, the rule kept, 7.71 next; (c) kept open. Meanwhile the loop takes PLAN 7.71.

### RESOLVED 2026-10-21 (option a, the user's decision: the tick stands) · PLAN 7.68: a lost capital moves to the land its nation holds most of is in, ticked on the reading of ADR-620 (a); moves on that land 134 of 138, bar all of them (2026-10-21, ADR-620; the user's decision)
- **The bar:** every `CapitalMoved` to a city in 180 days of the critic's 48 saves lands on the
  landmass where its nation holds the most cells (`capitalMoves.ts`): all of them.
- **What moved** (`docs/evidence/7.68.md`): 128 of 136 (HEAD) → 134 of 138; of the moves whose
  nation held a city on that land, 128 of 133 → 134 of 134. The unit test (Japan's capital to
  Honshu, not Korea; red without) holds.
- **Why it misses:** the four left have no city of their nation on the most-held land (Cuba twice,
  6 cells against 18 and 21; Nationalist Spain, 14 against 60; Greece, Crete's 32 against the
  mainland's 38); the task's rule takes a city, so they go to a city elsewhere.
- **What is left:** the user's. (a, recommended) the tick stands, the AT read as "every move whose
  nation has a city on that land"; (b) a field capital on the most-held land instead of a city
  elsewhere (a rule change, a re-read, a new pin); (c) unticked, reopened. Meanwhile the loop takes
  PLAN 7.69.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.67 ticked) · PLAN 7.67: new divisions of a nation fronted through an ally alone raised toward that front is in; such island formations after 180 days 493 → 466, bar under 369.75 (2026-10-21, ADR-619; the user's decision)
- **The bar:** the island formations of nations with no front cell of their own after 180 days of
  the critic's 48 saves together (`islandArmies.ts`, `noOwnFront`) under 0.75 × HEAD's (493); no
  formation raised on land 529 in 180 days of 1129 year 20; no production call over 50 ms.
- **What moved** (`docs/evidence/7.67.md`): 493 → 466 (−5.5 %), 8 saves fewer and 5 more, the
  runs' divergence the most of it. None raised on land 529, but none on HEAD either (the
  Netherlands holds a front cell of its own on 141 of the 180 days; few formations are raised so
  late). Production's longest call 7.8 ms. The unit test (a division raised on the allies' front's
  land, else at a port, not on the capital's portless islet; red without) holds.
- **Why it misses:** the figure is of the armies standing on day 1, which only the ferry moves, a
  group's room at a time; the rule moves only the formations raised in the 180 days.
- **What is left:** the user's. (a, recommended) 7.67 ticked on its rule's own case; (b) closed
  not done, the rule kept; (c) kept open until 7.68 (the capital's place) is read with it.
  Meanwhile the loop takes PLAN 7.68.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.66 ticked) · PLAN 7.66: transports bought for a nation fronted through an ally alone is in; such island formations after 180 days 482 → 493, bar under 361.5 (2026-10-21, ADR-618; the user's decision)
- **The bar:** the island formations of nations with no front cell of their own after 180 days of
  the critic's 48 saves together (`islandArmies.ts`, `noOwnFront`) under 0.75 × HEAD's (482).
- **What moved** (`docs/evidence/7.66.md`): 482 → 493, noise. The rule works on its own case (the
  unit test: a group queued, red without), and on the saves 10 of 119 watched nations have a
  transport group more by day 180 (215 → 225); none in debt. But a group takes a month or more to
  come, and the runs' divergence (Britain with or without a front cell of its own on a day: 6151
  year 10 63 → 0, 7019 year 20 0 → 133) outweighs what it carries.
- **Why it misses:** the named cases (the Netherlands and the British Raj on 8693 year 20) stand on
  landmasses where their nation holds no port: the want sees their allies' front now, but no port
  of theirs to board at, so neither the want nor the ferry takes them. PLAN 7.67, filed.
- **What is left:** the user's. (a, recommended) 7.66 ticked on its rule's own case (the want reads
  the ally's front as the ferry does; the groups come); (b) closed not done, the rule kept; (c) kept
  open until 7.67 is read with it. Meanwhile the loop takes PLAN 7.67.
- **Decided** (2026-10-21, the user): option a: PLAN 7.66 ticked on the rule's own case.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.64 ticked) · PLAN 7.64: the ferry for a nation fronted through an ally alone is in; such island formations after 60 days 850 → 696, bar under 425 (2026-10-21, ADR-617; the user's decision)
- **The bar:** the island formations of nations with no front cell of their own after 60 days of
  the critic's 48 saves together (`islandArmies.ts`, `noOwnFront`) under half of HEAD's (850).
- **What moved** (`docs/evidence/7.64.md`): 850 → 696 (−18 %). The rule has two halves, each needed:
  the allies' front cells for the ferry, and a landing that ships nobody leaves the turn (it took
  970 of the 1,521 days of the watched such nations). The ferry ships them now, a group's room at a
  time: the Netherlands by 1–3 formations in each of nine saves, Australia 8 → 5, Britain on 2347
  8 → 4, the United States 212 → 211. Engaged (`warSides.ts`) 0.588 → 0.604 worldwide, 0.133 →
  0.137 per war. The unit test, the ADR, the pin and the 50 ms bound (5.8 ms) are met.
- **Why it misses:** the transports. Such a nation has as a rule one group of 24,000 men, a voyage of
  weeks between its island and its allies' front; some have none, and the want that buys them
  (ADR-614) reads the nation's own front, so it buys none for the ferry: PLAN 7.66, filed.
- **What is left:** the user's. (a, recommended) 7.64 ticked on its rule's own case: such a nation
  is ferried now (its transports sail for its army and take it to its allies' front), the rest of
  the bar is 7.66's transports; (b) closed not done, the rule kept; (c) kept open until 7.66 is read
  with it. Meanwhile the loop takes PLAN 7.66.
- **Decided** (2026-10-21, the user): option a: PLAN 7.64 ticked on the rule's own case.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.63 ticked) · PLAN 7.63: the ferry's port nearest the front is in; within 60 cells on day 60 at 69 %, bar 80 % (2026-10-21, ADR-616; the user's decision)
- **The bar:** of the formations ferried and landed in 60 days of the critic's 48 saves
  (`ferryLanded.ts`), within 60 cells of their front on day 60 at least 80 %.
- **What moved** (`docs/evidence/7.63.md`): 66 of 133 (50 %, HEAD) → 70 of 102 (69 %). Landed
  beyond 60 cells 41 → 7. Fewer land in the 60 days (133 → 102): a port by the front is a longer
  voyage. On the critic's case (7019 year 10, read 180 days) Britain lands at Jinxi in China, 64–93
  cells from its front, on days 74 and 119, where it landed at Wilhelmshaven and Constanța
  (524–626) before. Engaged (`warSides.ts`) flat at 0.588 worldwide, 0.133 per war. The unit test,
  the ADR, the pin and the 50 ms bound (5.6 ms) are met.
- **What is out of the port's reach:** of the 102, 10 are the landing AI's beachheads on a land with
  no front (the read counts every formation that boards and lands), 8 landed by a front gone from
  their land by day 60, 7 died. Of the 77 alive by a front of their nation on day 60, 70 are within
  60 cells (91 %).
- **What is left:** the user's. (a, recommended) 7.63 ticked on its rule's own case: the bar read on
  the ferry's own landings, alive by a front on day 60, 91 %; the far landings 41 → 7; (b) closed
  not done, the rule kept; (c) kept open for a second rule on the seven left (a port whose land's
  front is beyond 60 cells of every port of the nation's: Japan's in Korea, the Netherlands at
  Mombasa; the remedy, a landing at a coast with no port, is a design choice). Meanwhile the loop
  takes PLAN 7.64.
- **Decided** (2026-10-21, the user): option a: PLAN 7.63 ticked on the rule's own case.

### RESOLVED 2026-10-21 (option a each, the user's decision: 7.49d3 ticked, 7.49 closed not done) · PLAN 7.49d3 and 7.49 at its budget: transports bought, both bars of d3 missed; 7.49's AT missed at 20 commits (2026-10-21, ADR-614; the user's decision)
- **The bars:** 7.49d3: the island share of the 48 saves together after 60 days under 20 % (7.49d's,
  with d1–d3 in); the island formations of nations with no transports after 180 days under half of
  HEAD's (397: under 199); no nation in debt for it in a year. 7.49: engaged land formations per war
  in years 2–20 at least a quarter of year 1's on 10 unseen seeds × 20 years.
- **What moved** (`docs/evidence/7.49/d3.md`): the island share at day 60 23.3 → 23.3 % (a group
  ordered on day 1 trains 90 days; nothing it carries lands by day 60), at day 180 21.5 → 19.6 %, at
  day 365 13.9 %; no transports after 180 days 397 → 268 (−32 %); in debt 0 (met). 7.49's AT on seeds
  7401–7410: years 2–20 at 0.052 of year 1's per war (0.30 against 5.79); engaged per war on the 48
  saves 0.134 → 0.137 across d1–d3: the parts fixed what each named, and the land war after year 1
  did not move. 7.49 is at 20 commits (ADR-554): closed by step 8.
- **What is left:** the user's. For 7.49d3: (a, recommended) ticked on its rule's own case (no
  transports −32 %, no debt; the 20 % bar read at day 180, where a 90-day group can have sailed,
  19.6 %: met); (b) closed not done, the rule kept; (c) kept open for a ceiling-free second try at
  the no-transports bar. For 7.49: (a, recommended) closed not done, ticked as 7.40 was, its open
  parts with it (7.49d2's entry below decided with it; 7.49e1 already moved to PLAN 7.65); emergent
  6 judged by the next critic report, 7.63, 7.64 and 7.65 still filed; (b) kept open with a new
  budget for a cause not yet named (what holds two armies on one front apart after year 1: no part
  traced it). Meanwhile the loop takes PLAN 7.65.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.49d2 ticked) · PLAN 7.49d2: the ferry to an ally's port is in; the AT's figure 939 → 934, bar under 470 (2026-10-21, ADR-613; the user's decision)
- **The bar:** the island formations of nations with no own port on their front's land, after 60
  days of the 48 saves together (`islandArmies.ts`'s `noOwnPort`), under half of 7.49d1's same
  read (939: under 470).
- **What moved** (`docs/evidence/7.49/d2.md`): 939 → 934. The rule works on its case (the unit
  test; red without), but its case is 10 of the 1,059 on day 1 (`ferryAlly.ts`): 793 are of nations
  whose land front is an ally's alone, with no front cell of their own, which no ferry takes (the
  ferry and the landing read a nation's own front cells); 187 have no ally's port on that land
  (the Soviet Union's 158 on 5309 year 20, the task's named case: front cells of its own,
  transports at its port, no port of its or an ally's on that land; neither d2 nor 7.64 reaches
  them, and no task is filed for them: the remedy, a landing at a coast with no port or at an
  enemy's port in the same war, is a design choice); 69 no transports at a port.
- **What is left:** the nations fronted through an ally alone, filed as PLAN 7.64 with its own AT.
  The user's: (a, recommended) 7.49d2 ticked on the rule's own case, as 7.49c, 7.49f and 7.54 were;
  (b) 7.49d2 closed not done, the rule kept; (c) kept open until 7.64 lands and the figure is read
  again. Meanwhile the loop takes 7.49d3.

### RESOLVED 2026-10-21 (ADR-611 b, the user's decision: the rule filed as PLAN 7.62) · PLAN 7.52c: cities with no soldiers struck, the rule waits on the user (2026-10-21, ADR-611 proposed; the user's decision)
- **The bar:** an ADR proposed with the options and the measured figures; no rule before the
  user's word (met; 7.52 ticked).
- **What was measured** (`docs/evidence/7.52/c.md`): Poland's Berlin passes at 0.074 against 0.025;
  the dead weigh 0.007 of it; the capital's 0.3 is most of the place's value. Of 7.52b's 15 civilian
  bursts, 13 are on a capital.
- **What is left:** the user's choice in ADR-611: (a) DEAD_COST raised (reopens ADR-572); (b,
  recommended) a capital counts on a first strike only with an army in it (8 removed, all civilian);
  (c) a capital on a strike back only (13 removed, 11 civilian); (d) no rule. Meanwhile the loop
  takes the next task (7.5, the critic, when due).

### RESOLVED 2026-10-21 (ADR-605, option a, the user's decision: 7.60 ticked) · PLAN 7.60: whole fleets 70 % → 12 %, one strike still over half; the rule is in (2026-10-21, ADR-605; the user's decision)
- **The bar:** on 8693's war (`carrierSink.ts 8693 JAP USA 20`) no carrier strike sinks more than
  half of a fleet that had lost none (8 on HEAD); the carriers' sinkings there within 25 % of 64; on
  4 seeds × 1 year the ships sunk with their whole fleet in one strike under a quarter.
- **What moved** (`docs/evidence/7.60/a.md`): each squadron strikes one ship, picked by hit points
  (ADR-605). Over half of an untouched fleet 8 → 1; sunk 64 → 66 (met); whole-fleet ships 594 of 853
  (70 %) → 126 of 1,083 (12 %, met).
- **What is left:** one strike (hour 449): a lone flotilla of 8 under six squadrons' 6.4 ships of
  fire loses 5. Any rule that keeps the fire sinks 5 or more; under the bar only by less fire, which
  is tuning (not done). The user's: (a, recommended) 7.60 ticked, the first bar read as met in kind
  (8 → 1, a strike of more fire than half the fleet); (b) 7.60 closed not done, the rule kept; (c)
  keep open for a cut of the carriers' fire (`NAVAL_STRIKE_FIRE` or the wings' size), a balance
  change. Meanwhile the loop takes 7.61.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.56 ticked) · PLAN 7.56: 1129 boards, 8693 cannot; the rules are in (2026-10-21, ADR-596, ADR-597; the user's decision)
- **The bar:** on the 48 saves, the two cases (8693 year 10 Germany, 1129 year 20 Britain) board a
  formation within 60 days of their save.
- **What moved** (`docs/evidence/7.56/a.md`, `b.md`): 1129 boards (0 → 1): the operational AI no
  longer takes back a formation on its march to the transports' port (7.56a), and the landing's
  target is a port in the transports' waters, not Baku on the Caspian (7.56b). 7.54's count 7 → 6.
- **What is left:** 8693. The measure: `sailToArmy`'s pick is quick (6.4 days' sail, 5 days' march to
  Antalya), but by day 10, when the transports stand there, 183 of Germany's 190 formations on that
  land are on the operational AI's marches; the 7 free stand 58–109 days of desert from every German
  port. 7.56's "DRY_SPEED" was wrong: the slow ones are on foot. No rule of the landing's routing
  reaches it. The user's: (a, recommended) 7.56 ticked on its rules' own case (1129: 0 → 1), 8693
  read as an army that is the fronts'; (b) 7.56 closed not done, the rules kept; (c) a rule that lets
  the landing take formations from the operational AI's marches, a design change (an ADR proposed
  when taken up). Meanwhile the loop takes 7.55.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.54 ticked) · PLAN 7.54: the send and the transports' port fixed, the AT's count 9 → 7; the rules are in (2026-10-21, ADR-594, ADR-595; the user's decision)
- **The bar:** on the 48 saves, the four cases of 7.49f §3 (4513, 7247, 8693 year 10 Germany; 1129
  year 20 Britain) board a formation within 60 days; the nations on `send` 30+ of 60 days with none
  boarded (`islandArmies.ts`) 9 → 5 or fewer; no invasion AI call over 50 ms.
- **What moved** (`docs/evidence/7.54/a.md`, `b.md`): 9 → 7; the cases 2 of 4 board (4513, 7247; the
  transports had stood in a German exclave). Longest call 34.5 ms on 1129 alone (36.6 before).
- **What is left:** 8693 and 1129: the transports reach a port by the army in 10 and 30 days, but the
  army's marches there cross desert (65–240 days): PLAN 7.56. The count's others are 7.55's (two),
  7.49f's untraced two and 8167 Lithuania. The user's: (a, recommended) 7.54 ticked on its rules'
  own cases (the refusals and the exclave: 4 nations held so → 0), the rest filed as 7.55 and 7.56;
  (b) 7.54 closed not done, the rules kept; (c) 7.54 kept open until 7.56 lands and the count is
  read again. Meanwhile the loop takes 7.55.
- **Read again after 7.56 (2026-10-21):** the count 7 → 6, bar 5 (1129 boards; 8693 is 7.56's entry).
- **Read again after 7.55 (2026-10-21, ADR-598):** 6 → 6 in 60 days: 5683 Japan and 7247 Germany now order a
  transport group, which trains 90 days.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.49f ticked) · PLAN 7.49f: the rule's own case fixed, the AT's count 10 → 9; the rule is in (2026-10-21, ADR-593; the user's decision)
- **The bar:** on the 48 saves, the nations on `send` 30 days or more of 60 with none boarded
  (`islandArmies.ts`) 10 → 0.
- **What moved** (`docs/evidence/7.49/f.md`): 10 → 9; boarded 6 / 0 → 6 / 1. The critic's named case
  (2081 year 20, Germany at Glasgow) boards. 7.49d §4 had put all ten on the far water; only that
  one plans from such a port. Island share and engaged per war flat.
- **What is left:** the nine: the march to the port refused and the send ended at the first refusal
  (4 nations: PLAN 7.54), the transports' room under a division's (3: PLAN 7.55), two untraced
  (8011 Germany, 6421 Australia, fronted elsewhere). The user's: (a, recommended) 7.49f ticked on
  the rule's own count (1 → 0), the AT read as mis-measured; (b) 7.49f closed not done, the rule
  kept; (c) 7.49f kept open until 7.54 and 7.55 land and the count is read again. Meanwhile the
  loop takes 7.54.
- **Read again after 7.54 and 7.56 (2026-10-21):** the count 10 → 9 → 7 → 6, bar 0; 7.55 still open.
- **Read again after 7.55 (2026-10-21, ADR-598):** 6 in 60 days; its three cases order transports (90 days' training).

### RESOLVED 2026-10-21 (ADR-592 a, the user's decision: the cut as PLAN 7.49e1, bar 1.05 ×) · PLAN 7.49e: the defenders' purse cannot raise the band's army to the bar; no rule (2026-10-21, ADR-592 proposed, the user's decision)
- **The bar:** the land formations of nations at war of income 150–500 after 180 days of each of
  the 48 saves at least 1.5 × HEAD's same run (564 / 564 → 846).
- **What moved** (`docs/evidence/7.49/e.md`, measured, no rule): the reserve cut at war under the
  peacetime share, none kept, 616 / 603; one month, 596 / 590; no reserve and no slot limit, 632 /
  615. Gold still stops 284 / 218 band-months, one order in training at a time allows two divisions
  in 180 days (252 against the gap of 282), and the warship's saving 70 / 46 months.
- **What is left:** the user's (ADR-592): (a, recommended) the cut landed, bar 1.05 × of the 48
  saves together; (b) the cut and the cadre division ordered at war, bar kept, as a numbered task;
  (c) 7.49e closed not done. Meanwhile the loop takes 7.49f.

### RESOLVED 2026-10-21 (ADR-591 a, the user's decision: the ferry as PLAN 7.49d1, bar under 20 %) · PLAN 7.49d: the transports cannot carry the home armies to the bar; no rule (2026-10-21, ADR-591 proposed, the user's decision)
- **The bar:** the island share (land formations of nations at war on a landmass with no front of
  their nation) on the 48 saves after 60 days under 10 %.
- **What moved:** nothing (measured, no rule; `docs/evidence/7.49/d.md`). HEAD 21.8 % / 29.6 % at
  years 10 / 20. 62–66 % of the island formations are of nations with a front in each war on another
  landmass, which no rule ships (`planLanding` only lands in a war with no front). A perfect ferry
  to their own front ports would leave 13.2 % / 21.1 % (weekly loading), 10.7 % / 17.6 % (daily):
  one or two transport groups a nation against 8.5 × their room in island men.
- **What is left:** the user's (ADR-591): (a, recommended) the ferry, bar reset to under 20 % of the
  48 saves together; (b) the ferry and transports bought for a home army, bar kept; (c) 7.49d closed
  not done; (d) a muster-style redeploy. A second cause found, a defect (formations sent to a
  port's land cell, loaded only near its water): PLAN 7.49f. Meanwhile the loop takes 7.49e.

### RESOLVED 2026-10-21 (option a, the user's decision: 7.49c ticked) · PLAN 7.49c: the bar met, Britain's guard missed on drift; the rule is in (2026-10-21, ADR-590; the user's decision)
- **The bar:** on the 48 saves, nations at war with 3 formations or fewer stopped at the month start by
  the warship's saving with no order, 0 (10 and 11 before): **met** (0 / 0, all 48 order a division).
  The guard: Britain's `spentArmy` months on 7019 and 3613 "as 7.47's (4 / 12), no higher".
- **What moved** (`docs/evidence/7.49/c.md`): Britain's months HEAD 20 / 8 → 35 / 16. The rule's own kind
  for Britain (`armed/navalFoe`) 0 → 1 / 0 → 0; the rise is in land wars (19 → 29, 6 → 11) and peace
  (1 → 5, 2 → 5), where the rule reads the same before and after. 7.47's 4 / 12 were read on other code;
  HEAD stood at 20 on 7019 before this rule.
- **What is left:** the user's: (a, recommended) 7.49c ticked on its bar, the guard read as the world's
  drift; (b) 7.49c closed not done, the rule kept; (c) the guard kept and 7.49c left open until the next
  critic report. Meanwhile the loop takes 7.49d.

### RESOLVED 2026-10-21 (ADR-587 a, the user's decision: 7.53 closed not done, 7.53b kept, rivalry not landed) · PLAN 7.53c: rivalry moves no armed war; the bar missed (2026-10-21, ADR-587 proposed, the user's decision)
- **The bar:** armed wars a world in years 2–20 on the 4 tuning seeds at least twice 7.53a's (0.57 →
  1.14); 7.53's own, 1.5 on 10 unseen seeds.
- **What moved** (`docs/evidence/7.53/c.md`): with rivalry in its three forms 0.54–0.64; great pairs at
  war 1.16 → 1.68 without a floor on what is great, 1.93 with and without the motive when there is one.
- **What is left:** the armies of the weaker side are not at the front (PLAN 7.49b–e), and from year 10
  the world has 2 powers of a quarter of the strongest's strength. Not landed; the user's (ADR-587).

### RESOLVED 2026-10-21 (ADR-578, option a, the user's decision: the floor stands, 7.46b3 closed not done) · PLAN 7.46b3: Japan's gold months need a saving in a land war, which ADR-557 rules out; no rule (2026-10-20, ADR-578 proposed, the user's decision)
- **The bar:** Japan's `gold` months on 4 seeds × 10 years with the chase halved, 76 / 48 / 65 / 88
  → 38 / 24 / 32 / 44 (seeds 1307, 3613, 8693, 7019).
- **What moved:** nothing this task (traced, no rule). With ADR-574 and ADR-575 they stand at
  52 / 82 / 62 / 66 (`docs/evidence/7.46/b3.md`).
- **Why:** of the 262 months, 76 are a navy rebuilt to a ship or two at war with a naval enemy
  (PLAN 7.47's case), 144 are a war with no naval enemy while Japan's army stands under its
  peacetime share (ADR-557 keeps that army first), 40 a lost navy's climb while the saving holds.
  Every navalFoe month taken away leaves 11 / 63 / 38 / 34: 3613 and 8693 still over.
- **What is left:** the user's (ADR-578): the floor kept and the task closed with the reason, or
  the saving in every war. PLAN 7.47 takes the navalFoe months either way.
- **Read with PLAN 7.47 (2026-10-20, ADR-579):** 37 / 45 / 27 / 44 against 38 / 24 / 32 / 44: under
  on 1307 and 8693, at the bar on 7019, over on 3613 (24 of its 45 a land war's).

### RESOLVED 2026-10-21 (ADR-584, the user's decision: 7.46b2 closed not done at its bar, 7.46 done) · PLAN 7.46b2: Britain's army months at war fall by more than half but miss the bar; the rule is in (2026-10-20, ADR-575)
- **The bar:** Britain's `spentArmy` months on seeds 7019 and 3613 under 12 each, on 4 seeds × 10
  years with the chase (`docs/evidence/7.39/b-chase.diff`) and ADR-574.
- **What moved** (`docs/evidence/7.46/b2.md`): 75 / 97 → 33 / 29. The rule's case, a navy lost at
  war with an enemy that has an armed fleet, 0 months on both seeds.
- **What is left:** a navy rebuilt to a ship or two is no longer "without a navy" and the saving
  ends (23 and 22 months: PLAN 7.47); a lost navy in a war with no naval enemy (10 and 7: the
  task's text leaves it out, no task). The world's armed power read fell (41–48 % of HEAD's at
  years 3–5, b1 52–60 %): it builds more and the chase sinks it again.
- **Next:** PLAN 7.46b3, then 7.46c; 7.47 when taken.
- **PLAN 7.47 done (2026-10-20, ADR-579, `docs/evidence/7.47.md`):** the rebuilt navy's months at
  war with a naval enemy 9 / 11 → 0 / 0. Britain's `spentArmy` months of every kind now 4 / 12 on
  7019 / 3613 (bar under 12: met on 7019, at it on 3613); left a war with no naval enemy (3, 5)
  and peace (1, 7). The entry stays open for 7.46c's read.
- **Read at PLAN 7.46c (2026-10-20, ADR-580):** the chase to be adopted on 7.39b's bars; Britain's
  months are 7.47's read above (the code is that run's). The entry stays open: 3613's 12 is at the
  bar, not under it; what is left is a war with no naval enemy and peace, which the task leaves out.

### RESOLVED 2026-10-20 (the chase landed, ADR-580; 7.39b and 7.46c ticked) · PLAN 7.39b: the chase of a far enemy navy halves the far station but sinks the navies; blocked until PLAN 7.46 (2026-10-20; ADR-573 option a, the user's decision, 2026-10-20)
- **The bar:** on the critic's 14 seeds × 30 years, the late fleet-weeks on station with the enemy
  fleet beyond reach halved (886 → under 443 a world-year), and sea battles a world-year in years
  2–30 at least 6.6.
- **What moved** (`docs/evidence/7.39/measure-b.md`, the chase `b-chase.diff`, 4 seeds × 10 years):
  the far station 1,332 → 12.9 fleet-weeks a world-year; sea battles years 2–10 6.4 → 7.3, year 1
  37.3 → 50.8; the world's armed power 259k → 128k from year 2 and still 139k against 177k at
  year 10. The chasers mostly win (122 against 46), and the navies sunk are not built again.
  The AT's run (14 seeds × 30 years, `b/full/`): the far station 886 → 14.5 (met); sea battles
  years 2–30 4.3 → 5.0 a world-year (bar 6.6, missed); year 1 35.7 → 55.0; the world's armed power
  55 % of HEAD's at year 2, 75 % at year 10, 92 % at year 30.
- **What is left:** the cause found, a navy sunk in a decisive war at sea and not rebuilt, is PLAN
  7.46. The chase is re-tried on 7.46's run.
- **Decided** (2026-10-20, the user): ADR-573 a. HEAD stands; 7.46 first, the chase re-tried on its
  run (7.46c).
- **Read at PLAN 7.46c** (2026-10-20, `docs/evidence/7.46/c.md`): re-tried with ADR-574, 575 and
  579 on the 14 seeds × 30 years: far station 53.3, late sea battles 14.7 a world-year (both bars
  met); to be adopted (ADR-580). HEAD without the chase has 12.6; the world's navy with it 47–54 %
  of HEAD's at years 2–5, 75 % at year 30. Not landed: with it the critic's overrun France
  (`nukeOverrun1938.test.ts`) does not strike, PLAN 7.48. Resolved when the chase lands after it
  (`docs/evidence/7.46/c-adopt.diff`).
- **Resolved** (2026-10-20): PLAN 7.48 (ADR-581) made the overrun France strike with the chase; the
  chase landed on `bf4b2bb`, the pin fdd3a67c.

### RESOLVED 2026-10-20 (PLAN 7.44, ADR-571; PLAN 7.45a, ADR-572; read at PLAN 7.45b; 7.38 ticked) · PLAN 7.38's bar on the dead missed at the first read: 4 bursts under 0.1 killing a million on 4 of 24 seeds (2026-10-20, PLAN 7.38e)
- **The bar:** on the critic's 14 seeds and 10 unseen ones × 30 years, no burst with a utility
  under 0.1 that kills a million; no city struck twice in one war; no hydrogen bomb where a fission
  one covers the place's value.
- **What moved** (`docs/evidence/7.38/measure-e.md`): the critic's named places are not struck on
  HEAD; restrikes in a war 0 on the critic's seeds, 5 on the unseen (each with more men than the
  burst before found, ADR-569's new value); hydrogen where fission covers 0 and 0. Under 0.1 with a
  million dead: 2 and 2.
- **What is left, two causes, each a numbered task:** the yield chosen by value alone (seeds 2081,
  9437: a fission strike at the place of higher utility; PLAN 7.44); the dead's cost at doctrine 1.4
  in extreme desperation (seeds 756, 758, Germany; PLAN 7.45, whose run is 7.38's second read).
- **PLAN 7.44 done (2026-10-20, ADR-571):** the yield chosen by the strike's utility; from the
  checkpoints, 2081's and 9437's strikes are fission bursts of 201,183 and 183,183 dead (0.270,
  0.300). Left: PLAN 7.45, then 7.38's second read.
- **PLAN 7.45a done (2026-10-20, ADR-572):** the dead's cost × max(1, 2 − doctrine); from the
  checkpoints, 758's day 9178 not struck, 756's day 8216 already a fission burst on HEAD (7.44's).
  Both causes now have rules. Left: PLAN 7.45b, 7.38's second read (the second re-measure). Likely
  miss: 758's day 9493 shape, 2.0 M dead at 0.072 in extreme desperation under MAD.
- **For the user to read, not counted as misses:** seed 9437's Soviet capital struck in three wars
  (2.58 M, 1.70 M, 0.77 M dead), ADR-566's open question; seed 758's day 10063, a place of 551,000
  people struck 8 days after a burst 3 cells away (455,938 dead) for 8,452 more men: massed men to
  ADR-569, a city struck twice to a reader of the bar's word.
- **RESOLVED (2026-10-20, PLAN 7.45b, the second read; `docs/evidence/7.45/b-read.md`):** HEAD
  `7f87eb8`, the critic's 14 seeds and unseen 761–770 × 30 years: under 0.1 with a million dead 0
  and 0, restruck in a war 0 and 0, hydrogen where fission covers 0 and 0. No burst of a million
  dead on any of the 24 (the first read: 20). 758's day 9493 shape was not met (758 is a tuning seed
  now). Seed 9437's Soviet capital is struck twice in two wars, for 183,183 and 178,111 dead (was
  three, 2.58 M to 0.77 M). Cross-war restrikes on 5861, 761 and 767 are listed for ADR-566, which
  still waits on the user.

### RESOLVED 2026-10-20 (ADR-570, option a, the user's decision: the cases stand under ADR-528's bar) · PLAN 7.37h: seed 9901's three Soviet strikes on a lone division, unchanged by 7.38's rules (2026-10-20)
- **The bar:** PLAN 7.37's, per case: the decision changed by a rule with an ADR, or the measured
  cause here, the user's to accept.
- **Measured** (`docs/evidence/7.37/h-9901-lone-division.md`): on the critic's code with ADR-528,
  three fission bursts on 10,655 to 10,751 men, 0 people killed, desperation 0.99 to 1.18, utilities
  0.025 to 0.055. 7.38b does not apply (fission only), 7.38c's cost is 0 (no people), 7.38d does not
  reach them (427 to 1,696 km from the war's earlier bursts, against 92 km). The value is ADR-528's
  0.43 for a lone division, near NUKE_FLOOR at desperation about 1.
- **Options:** ADR-570 a (the cases stand, recommended), b (fewer than two divisions not weighed
  outside extreme desperation), c (a warhead's cost growing as the stockpile shrinks).

### RESOLVED 2026-10-20 (ADR-563, option a, the user's decision: restraint, then means lost) · PLAN 7.37's Czechoslovakia: it dies holding its 10 warheads (2026-10-20, PLAN 7.37b1)
- **The bar:** PLAN 7.37's, per case: the decision changed by a rule with an ADR, or the measured
  cause here, the user's to accept.
- **Measured** (seed 5309, `docs/evidence/7.37/`): its strike under NUKE_FLOOR while its bomber
  lived (utility −0.11 to −0.07, desperation 0.51 to 0.70, not extreme); the bomber lost with
  Prague's airbase, its only one, on day 10.8 (`fallBack` found no base); over the floor from day
  19 with no means. Its desperation falls 0.70 → 0.21 the day its capital moves.
- **Options:** ADR-563 a (restraint then means lost, recommended), b ("use it or lose it"), c (a
  fallen capital in the desperation). PLAN 7.37b2 and b3 (the means said) go on meanwhile.

### RESOLVED 2026-10-20 (ADR-559, option a, the user's decision: one sortie drawn where a wing is tasked, 0.9 of a live day; 7.36 ticked) · PLAN 7.36's first half: "one sortie drawn for each wing tasked" missed (2026-10-20, PLAN 7.36a)
- **The bar:** at 25 and 10 m/px over a front in contact, a sortie drawn for each wing tasked on
  the part of the front in view, at the critic's probes (seed 7019; 4483 is the same world).
- **What moved** (ADR-558, the relay): at the critic's four close views 0, 0, 0, 0 → 1, 1, 2, 1
  drawn, with 3, 3, 5, 4 wings tasked there; a live day at 25 m/px 0.52 → 0.94 of the moments
  with a wing tasked in view (`docs/evidence/7.36/`, `a-patrol-25m.png`).
- **What is left:** a wing on its base for its turnaround, or a strike past its target, is not
  over the view; "each" holds only with a fiction. ADR-559: a. re-scope to one drawn where a
  wing is tasked and 0.9 of a live day (recommended); b. keep it. PLAN 7.36b goes on meanwhile.

### RESOLVED 2026-10-19 (ADR-525, option a, the user's decision: the bar re-scoped to 0.75; 7.30 ticked) · PLAN 7.30's AT (late operational AI at half of 7.27d's) waits on the user's decision (2026-10-19, PLAN 7.30d, ADR-525)
Seed 732 × 50 years, pinned, after 7.30b and 7.30c2: years 26–50 0.753 ms a tick (0.785 by load)
against the bar 0.536; every year's hash equal to 7.27d's (`docs/evidence/7.30/measure-d.md`).
What is left is spread over every year; the one named broad part, `pocketOf`, can be kept across
ticks only as a new rule. Options in ADR-525: (a) re-scope the bar to 0.75 of 7.27d's after PLAN
7.30e (recommended), or (b) a `pocketOf` rule with the pin moved. PLAN 7.30e (exact) goes on
meanwhile; 7.30 is not ticked until the user decides.
7.30e (2026-10-19, `docs/evidence/7.30/measure-e.md`) found nothing exact left to keep: the band
stays at 0.753; under option (a) 7.30 is done as it stands.

### RESOLVED 2026-10-15 (PLAN 7.1k, ADR-403) · `zoomDemo1938` is red for the sim, not for the GPU (2026-10-15, PLAN 7.1e)
`tools/gate/knownRed.json` has it for wall time on a software GPU. On this machine it fails on its
node side, before the page: `expect(max battalion strength / size).toBeLessThan(0.5)` gets 0.672
(`tests/e2e/zoomDemo1938.spec.ts:303`). The same figure on `4e36f27` (before 7.1e's code) and
after it, so not 7.1e's. The battle the spec picks does not bleed its battalions under half in
the hours it watches; why is not found (red since before this task). Left to PLAN 7.1k (find the
battle again or fix the test; not by moving the threshold). The gate of `e640c98`, which had to
edit the spec (its reads of `out.fires`), stopped on it; the rest of the gate was green.
**Resolved:** the battle is found again, in seed 1941's game (a Nationalist Spanish division,
battalions at 0.31 to 0.43 of their men, 54 shots an hour); in seed 1944's the division chosen
also fires no shot in the four hours. The spec passes here (2.7 min); its expectations are
unchanged. It stays on `knownRed.json` for a software GPU's wall time, as its siblings.

### RESOLVED 2026-10-16 (PLAN 7.3f, ADR-439) · PLAN 6.8 sweep: nations alive over 250 in 2 of 10 seeds (2026-10-14)
The sweep with nukes on (`docs/sweeps/2026-10-14-sweep-nukes.md`, seeds 1–10 × 50 years): seeds
6 and 7 had 255 and 253 nations alive in some year; the limit is 250. The other four limits hold
on every seed, riser and faller on 10 of 10. The world breaking up into revolts and releases is
the critic's R4-B3 and R5-B3, deferred to Phase 7 (PLAN 1.42); no constant was tuned in answer
(PROMPT: a failing limit waits for Phase 7 unless a defect of the phase's feature is its cause,
and nuclear weapons are not: fallout's most was 0.65 % of the land).
2026-10-16: the sweeps since keep the limit (seeds 1–10 at L: 141–199 at most; seeds 401–410:
170–231); seeds 6 and 7 at M are not run again. Open under PLAN 7.3, with the break-up.
2026-10-16 (PLAN 7.3f run 1, seeds 501–510 × 50 years at M, after 7.3b–e): at most 95 to 124
alive, half the limit. The limit is not the question any more; the break-up criterion of 7.3a
(the count rising late in a run) is, in 4 of 10 seeds: PLAN 7.3g.
**Resolved:** after ADR-439 (PLAN 7.3g), PLAN 7.3f's run 2 on unseen seeds 601–610 × 50 years
(`docs/sweeps/2026-10-16-sweep-b1-601.md`) is ALL GREEN: at most 67 to 101 alive, the break-up
criterion held on 10 of 10 (× 0.80–1.00). PLAN 7.3 ticked.

### RESOLVED 2026-10-16 (PLAN 1.42i) · PLAN 1.42 / critic B1: the leader-share and top-ten criteria do not hold on every unseen seed (2026-10-03)
Three attempts, each judged by one sweep of 10 unseen seeds × 50 years. The thresholds
(≥ 2 newcomers in the top ten by land, leader-share range ≥ 3 points) were never moved.

| Attempt | Changes | Seeds | Result | Failures |
|---|---|---|---|---|
| 1 | ADR-47 (wars resolve, armies recover, overextension) | 101–110 | 9 of 10, `docs/sweeps/2026-10-03-sweep-b1.md` | 109: range 2.7 |
| 2 | ADR-50 (partners' fronts) + PLAN 1.42c (build queue) | 201–210 | 7 of 10, `docs/sweeps/2026-10-03-sweep-b1c.md` | 204: 1 newcomer; 208: 1 newcomer, range 2.4; 209: range 2.6 |
| 3 | ADR-51 (the winner keeps what it occupies) | 301–310 | 8 of 10, `docs/sweeps/2026-10-03-sweep-b1d.md` | 304: range 2.6; 306: range 1.6 |

- **The pattern:** the Soviet Union is the largest nation in every year of every run (27% at
  the start). The range criterion passes when revolts and lost wars carve it down (to 12–24%)
  and fails when they do not (304 and 306 end at 25.2% and 27.5%). Nothing in the sim makes
  that happen on every seed, and no other nation ever grows towards it. The newcomer criterion
  passed on all ten seeds in attempt 3, with five other criteria.
- **Checks on seen seeds do not predict the sweep:** attempt 2 passed 4 of 4 seen seeds and
  attempt 3 passed 10 of 10 (seeds 101–110) before failing on unseen ones. One seed's 50-year
  range moves by several points between versions of the code.
- **Not tried:**
  1. Measure how fast a front advances against an almost undefended giant (seed 109, year 25:
     78k Soviet men, 170,000 cells, wars at score 0). The checkpoint `.cache/ck/s109-y25.bin`
     was written before ADR-50; rewrite it first.
  2. Rivals that grow: the United States holds 7–9% with aggression 15 and 876k gold unspent
     at year 25; no great power other than the Soviet Union is ever near the top share.
  3. Where Soviet formations die (13 lost in 30 months on seed 109, several out of supply on
     land that flipped back under them).
- **Found afterwards (2026-10-03, the user's question "is the Soviet Union just too big at the
  start?"):** the criteria count cells of a Miller map. The Soviet Union is 26.8% of the owned
  cells and 15.9% of the owned area; Denmark is in the top ten by cells because of Greenland.
  PLAN 1.42d changes the measure to area (ADR-52), with the thresholds as they are. **Retry
  1.42 after 1.42d, judged by area.** This does not explain everything: the leader still only
  shrinks and no rival grows (the items under "Not tried" stand).
- **Criteria rewritten (2026-10-03, ADR-54, the user's decision):** the every-seed rule on
  top-ten churn and leader-share range is replaced by a riser and a faller, each needed in 8
  of 10 seeds. Under an 80% quorum the old two criteria would have passed all three failed
  sweeps, so the quorum alone would have been a relaxation: the measures were replaced by
  ones that need larger changes (a realm × 1.5 up, a top-ten realm a third down; a realm is
  a nation with its puppets). No 50-year run has been judged by them.
  The mechanism is still missing: the leader only shrinks and no rival grows.
- **Seen seeds:** 1–10, 99, 101–110, 201–210, 301–310. The next sweep starts at 401. Do not
  re-run seen seeds under the new measure to claim a pass.
- **Kept anyway:** ADR-47, ADR-50, PLAN 1.42c and ADR-51 each remove a defect found in the
  diagnosis; none of them is a tuning constant chosen to pass a seed.
- **Deferred to Phase 7 (2026-10-03, ADR-58, the user's decision):** balance sweeps are
  suspended until phases 2–6 are complete, and PLAN 1.42 has moved to Phase 7. Not retried
  before then. The critic will go on listing B1 as blocking: PROMPT step 2b says to log it
  and take the next issue. State when parked: 1.42d, 1.42e and 1.42f are done; the last five
  quick sweeps (20 years, seen seeds) show a riser in 6–8 of 10 seeds and a faller in 10 of
  10; no 50-year run has been judged by the criteria of ADR-54.
**Resolved:** attempt 4, after ADR-421 and ADR-422 (the AI's refused orders and long ways):
seeds 401–410 × 50 years ALL GREEN under ADR-54's criteria, the first 50-year run judged by
them: limits 10 of 10, riser 9 of 10, faller 10 of 10 (`docs/sweeps/2026-10-16-sweep-b1-401.md`).
The Soviet Union is no longer the leader that only shrinks: its realm is at 0 km² by year 20 in
five seeds of the quick sweep before it. The critic's own asks (top five unchanged for 20
years, living nations rising for 20 years) are not judged by the sweep; they and the findings
PLAN 1.42 did not decide are under PLAN 7.3.

### RESOLVED 2026-10-05 (`62eb6bc`; marked at the Phase 3 review, PLAN 3.7c) · PLAN 2.12a is in the working tree and not committed: the gate was stopped for want of memory (2026-10-05, 05:29)

- **RESOLVED:** PLAN 2.12a was committed the same day (`62eb6bc`), 2.12b after it (`715eaf3`). The entry is kept for what it says of the machine at its commit limit.

- **What happened:** the full gate for PLAN 2.12a was started at 05:29:06 with the CPU sampler
  beside it. In the unit stage, 41.7 s in, test workers died as they started ("Worker exited
  unexpectedly with exit code 3221225794 during starting state", 31 files and 209 tests done),
  and the gate said "FAILED at test". The harness then stopped both jobs: the system was
  critically low on memory. It says not to start them again unasked. Nothing was started
  again.
- **The machine a minute later:** 12.7 GB of 31.8 GB free; 23.1 GB committed of a limit of
  42.3 GB, with nothing of the gate left running. All processes together hold 8.5 GB of
  private memory and the kernel's pools 2.5 GB: some 12 GB of the commit is with nothing this
  account can see. The unit stage starts 24 workers; it has fitted in every gate until now.
- **Not this task's tests, as far as measured:** the new twin test's two games take 452 MB at
  their peak with the moving tables and 425 MB without (one 1938 game is some 80 MB).
- **State of the work:** the fix, its tests and its documents are in the working tree, with
  PLAN 2.12a ticked and a PROGRESS entry that gives test counts (647 unit, 117 e2e) no gate
  has confirmed yet. Run by hand before the gate and green: typecheck, lint of the changed
  files, the three unit tests, the e2e, the pin; the three ten-year games ran with the new
  check only on the code of before (seed 1 failing, as it should). **Not run on the fix: the
  sweep stage and the e2e suite as a whole.**
- **To go on:** `npm run check` (the full gate), then the commit of PLAN 2.12a with explicit
  paths. Then PLAN 2.12b: its change and its test are set aside in `.cache/p212/`
  (`p212b-commands.patch`, to `git apply`; `commandKinds.test.ts`, to `tests/unit/`).
- **A lead for the slow half hours below:** a machine at its commit limit pages and
  compresses, and is slow in every stage alike. The sampler has not recorded memory; it
  should.

### RESOLVED 2026-10-23 (option a, the user's decision: the rule dropped, 7.98 closed not done, no task) · PLAN 7.98's AT missed: American piles 12 → 19, engaged 0.480 → 0.471 (ADR-663)

- **Bar:** on 821–830 × 20 years American piles of 30+ held 30 days at most 4, engaged per war not below
  0.480 (`docs/evidence/7.98/at.md`).
- **What moved:** the rule (`docs/evidence/7.98/patch`: the ferry's want orders another transport group
  while one trains, while the island army outnumbers the room afloat and in training) thinned the home
  piles and made new ones abroad where the army went ashore (France, India, Africa, East Asia, Spain):
  12 → 19, engaged 0.471.
- **Left:** ADR-663: (a) drop the rule, 7.98 closed not done, the piles to the next critic report
  (recommended); (b) drop it and file PLAN 7.99 to read what holds a landed army at its beachhead; (c)
  commit it anyway. The code is restored; the pin unchanged (b9bff4bd).

### RESOLVED 2026-10-23 (option b, the user's decision: PLAN 7.82c and 7.82d, then the AT on 851–860) · PLAN 7.82's AT missed: stasis over 15 years on 3 of 10 unseen seeds (ADR-665)

- **Bar:** on 10 unseen seeds × 30 years no stasis over 15 years; the battle share in years 10–30 at least
  1.96 % (`docs/evidence/7.82/at.md`).
- **What moved:** on 841–850 3 of 10 over 15 (843 19, 844 17, 845 19), battle share 1.82 %. 843: Denmark
  at war, untouched, growing; 844 and 845: Denmark, Canada, the USA at peace for most of the span.
- **Left:** ADR-665: (a) 7.82 closed not done; (b) 7.82c (the at-war remnant, `b.patch`, from an 843
  save) and 7.82d (the holders at peace: the war choice), then the AT on 851–860 (recommended); (c) 7.82c
  only. No rule; the pin unchanged (b9bff4bd).

### RESOLVED 2026-10-23 (option a, the user's decision: 7.94 closed not done) · PLAN 7.94: the operational AI's half is not in caches (ADR-666)

- **Bar:** operationalAi's mean a tick on a year from HEAD's year-4 save of seed 99 at most 0.40 ms, no
  outcome changed (`docs/evidence/7.94/measure.md`).
- **What moved:** nothing; measured 0.794 and 0.770 ms. Caches could spare 2 of 15 `joinWide` walks and
  42 repeated 'long' orders (about 3 %); the rest is first-time searches in a tuned search.
- **Left:** ADR-666: (a) closed not done (recommended); (b) a rule of fewer searches, the pin moves;
  (c) the 3 % cache, closed not done. The pin unchanged (b9bff4bd).

### RESOLVED 2026-10-23 (option a, the user's decision: 7.95 closed not done, 7.84 done on its first bar) · PLAN 7.95: the share that would save is ADR-615's army (ADR-667)

- **Bar:** fleets in years 10–20 at least 0.9 of `dd3b730`'s and late sea battles not below its, on 10
  unseen seeds × 20 years, with S read first (`docs/evidence/7.95/share.md`).
- **What moved:** nothing yet; the read: the order-months a saving would stop are 82–93 % armies under half
  their peacetime share. S ≥ 0.5 changes 16 and 7 months in ten years.
- **Left:** ADR-667: (a) the smaller navies accepted, 7.95 closed not done, 7.84 on its first bar
  (recommended); (b) S = 0.25; (c) S = 0.5. The pin unchanged (b9bff4bd).

### RESOLVED 2026-10-23 (option b, the user's decision: 7.85 closed not done, PLAN 7.99 for an air war beyond the land war) · PLAN 7.85: the late air war at 0.066 of year 1's, still the land war's (ADR-668)

- **Bar:** on 10 unseen seeds × 20 years air battles in years 2–20 at least a tenth of year 1's, or the
  cause and 7.51b's (c) to the user (`docs/evidence/7.85/at.md`).
- **What moved:** 0.065 (7.51b) → 0.066 on 871–880; the land war's late ratio 0.057 → 0.071.
- **Left:** ADR-668: (a) closed not done; (b) an air rule not tied to the land war, its own task
  (recommended). The pin unchanged (b9bff4bd).

### RESOLVED 2026-10-23 (option a, the user's decision: 7.82c closed not done, no rule) · PLAN 7.82c's AT missed: the landing rule adds orders, not landings (ADR-669)

- **Bar:** from HEAD's save of 843 at year 10, 10 years: with the rule Denmark loses at least 10,000 cells
  and is landed on at least 10 times, without under 2,000; engaged per war on 821–830 × 20 years not
  below 0.480 (`docs/evidence/7.82/c/at.md`).
- **What moved:** Denmark −2.3k cells with the rule, +4.0k without; landed on 20 times with, 22 without;
  orders aimed at it 19 → 65, 82–95 % of the plans on it ending with no transports. Engaged per war
  0.480 → 0.421.
- **Left:** ADR-669: (a) no rule, 7.82c closed not done, 7.82d next (recommended); (b) as (a) and PLAN
  7.100 for the lift to a remnant overseas; (c) the rule committed anyway. The pin unchanged (b9bff4bd).

### RESOLVED 2026-10-23 (option b, the user's decision: 7.82 closed not done, PLAN 7.100 for the walk-in and revolt churn) · PLAN 7.82's AT on 851–860: the stasis met, the front battle's share 1.67 % (ADR-671)

- **Bar:** on 10 unseen seeds × 30 years no stasis over 15 years; the battle share in years 10–30 at
  least 1.96 % (`docs/evidence/7.82/at.md`, last section).
- **What moved:** stasis over 15 years on 0 of 10 (841–850: 3 of 10); the share 1.67 % pooled (841–850,
  before 7.82d: 1.82 %); walk-ins 57 %, revolts 30 % of the changes. 856 at 15 years with Denmark at
  war, untouched.
- **Left:** ADR-671: (a) 7.82 ticked on the stasis, the share to the next critic report; (b) closed not
  done, a numbered task for the walk-in and revolt churn, the bar kept (recommended); (c) as (b), the bar
  HEAD's on the same seeds. The pin unchanged (7c2e4700).

### 2026-10-22 — PLAN 7.90g waits on PLAN 7.91 (a deploy test on a new history) (moved 2026-11-02: PLAN 7.90, 7.91 and 7.92 are done)

- **What:** 7.90g's rule (a formation ordered on a named transport group goes on it or is refused,
  ADR-649) meets its AT (`docs/evidence/7.90/g.md`), but with it `deploy.test.ts`'s day-60 share of
  formations in one view with their enemy is 0.887 against 0.9 (HEAD 0.986). Every failing pair is a
  Chinese block stacked against a Japanese formation: a deploy layout case, one of which HEAD has too.
- **Tried:** read the pairs (`tools/diag/deployView.ts`); `deployOf` is not a bounded change for the
  ferry's commit. The test is not narrowed.
- **Left:** PLAN 7.91 mends the deploy case; then `git apply docs/evidence/7.90/g.patch` and commit
  7.90g. No user decision waits.
- **2026-10-22:** 7.91's rule mends it (g.patch + rule: 72 of 75, 0.96) but is held itself, on PLAN 7.92
  (entry below). The order is now 7.92, 7.91, 7.90g; g.patch's DECISIONS and pin hunks will not apply
  after 7.91 (apply its `src/` and `tests/unit/` parts, the rest by hand, its pin read again).

### 2026-10-22 — PLAN 7.91 waits on PLAN 7.92 (a nuclear test on a new history) (moved 2026-11-02: PLAN 7.90, 7.91 and 7.92 are done)

- **What:** 7.91's rule (a stack counts its lines and files with those from its own side, ADR-650)
  meets its AT (`docs/evidence/7.91/case.md`): `deploy.test.ts` green on HEAD (96 of 99) and with
  7.90g's patch (72 of 75), its unit test red without. The whole unit suite with it: 1870 of 1871.
  `nukePoland1938.test.ts` seed 5591 red: Poland's first burst falls on an Italian army on the Alps
  front (64,445 men, u 0.027, day 21) where HEAD's fell on a German city (9,924 men, 334,000 people,
  u 0.081, day 23). On HEAD too the Italian army is Poland's best place on days 12–21: a weighing
  cause (a place's theatre is the enemy's men within 1,000 km of it, and here takes in the German
  army in Poland, so ADR-492's floor never binds), not the deploy's.
- **Tried:** read both rules' decisions (`tools/diag/nukePoland5591.ts`, `nukeCase.ts`). No deploy
  variant tried to move the seed: that would take the luck, not the cause. The test is not narrowed.
- **Left:** PLAN 7.92; then `git apply docs/evidence/7.91/patch`, its pin read again, and 7.91
  committed. No user decision waits on 7.91 itself; 7.92's may (its AT).

### RESOLVED 2026-10-23 (option a, the user's decision: the rule committed, 7.97 closed not done, PLAN 7.98 for the lift) · PLAN 7.97's AT missed: American piles 18 → 12, bar 4 (ADR-662)

- **Bar:** on 821–830 × 20 years American piles of 30+ held 30 days at most 4, engaged per war not below
  0.477 (`docs/evidence/7.97/at.md`).
- **What moved:** the cause read was the transports away from the army (822: the landing's group at
  Pearl Harbor, 32–36 divisions at Washington; 825: 14 groups refusing at Tallinn, Bizerte, Djibouti).
  The rule (`docs/evidence/7.97/patch`: a group with no order sails for the land and cell of most of the
  free army) moved the piles 18 → 12 and engaged per war 0.477 → 0.480.
- **Left:** the lift's size (827: 69 at Nome, a port, two groups, both acting; `wantsFerry` keeps one
  transport group in training at a time). ADR-662: (a) commit the rule + PLAN 7.98 for the lift
  (recommended), (b) commit the rule, no task, (c) drop it. The code is restored; the pin unchanged.

### 2026-11-16 — a tag or an enemy's pointer under the top clock or the war banners takes no hover or click (found in R98c's scans)
- **Seen:** `battleTags1938` on seed 39915 with R98c: the short tag of formation 4 is drawn at x 592, y 2 (50 x 16
  px), `elementFromPoint` there is `DIV.topclock` (ADR-1086), and the hover does not reach the map; on another seed
  formation 42's tag at 1065, 835 lies under `DIV.war-banners`. `enemyPointer1938`: a pointer drawn at y 10 on the top
  edge is not clicked through at x 676 to 904 and is at 500, 1172 and 1273 (that it is the clock is read from that
  range, not from `elementFromPoint`).
- **Older than R98c:** only `operational.ts` differs between the two builds compared; the old scenes did not put a tag
  there. The two specs were re-aimed at scenes that do not (seed 2; the search from day 19).
- **Not done:** the tags and pointers kept clear of the chrome, or the chrome letting the pointer through there. An
  item for the next batch.
- **Resolved (2026-11-16, ROADMAP R100):** two causes, each read with `elementFromPoint`. The top clock (ADR-1086) was
  not among the boxes the tags and the pointers keep clear of (`tagObstacles`, `game.tsx`): it is. The banners' row
  took the pointer over its own box, between the banners and beside a short last row, where the tags may stand: the
  row takes none now, its banners do. `tests/e2e/tagsOnMap1938.spec.ts`: red before on seeds 39915, 1 and 11 (11, 16
  and 11 points of tags and pointers under a box), none after.

### R143: the time-lapse record over its 5 % bar (2026-11-18)
- **The bar** (ROADMAP R143): the record of the cells that changed owner each month under 5 % of a 50-year save.
- **What moved:** ten encodings on 50 years of seeds 99 and 7 (ADR-1123's table): 9.1-9.8 % plainly, 5.0 and 5.6 % at
  best and decodable (runs merged by old owner; start, end and old owner from the run above). Fewer frames do not help.
- **Left:** ADR-1123 (proposed, the user's decision): the bar at 6 %, against the raw save, or a lossy record.
- **Resolved** 2026-11-18: the user allowed 7 % (ADR-1123).
