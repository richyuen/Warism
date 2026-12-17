# Decisions: `release-2026-12-09` to `release-2026-12-17` (archived, ADR-805, ADR-918), in the order they had

## ADR-1313 · 2026-12-17 · accepted (the user's decision) · release-2026-12-17 on two `check:review` runs

- **Context:** `check:review` ran twice on the batch's code. The first (on 2b1b1df9) was red on `heroCountersClose1938`
  alone, a spec of a step ADR-1261 removed (R390). The second (on fba536e5, R390's spec changed) was red on
  `maxGlide1938` alone: 19 of 40 frames partway against a bar of more than half, where the first run passed it and four
  runs alone just after it passed (23 to 29 of 40); it was green only alone at `release-2026-12-09` too. The game's
  build is the same in both runs. Offered a third run of about three hours or the release on the two, the user chose:
  "Release now".
- **Decision:** the tag stands on the two runs: every stage of each green but the one spec, each of those green in the
  other run or alone. `maxGlide1938`'s sample is R391, open after the tag: more frames for the same bar, so one slow
  stretch on a loaded machine does not sink it.
- **Consequences:** the user's questions on the way (why a changed test reruns all of `check:review`, what a rerun
  proves of a changed test, what a suite's load says of the game) are on the Found list as one entry: a release, and a
  `check:review`, that rerun only what a change can reach.

----

## ADR-1312 · 2026-12-17 · accepted · The bench draws on the high-performance GPU (R392)

- **Context:** the release's `npm run bench -- G --gpu-only` failed, T0 42.7 fps and T2 13.9, drawn on `Intel(R) UHD
  Graphics`: this machine is a laptop whose RTX 3070 Laptop GPU stands beside the integrated one, and Chromium draws on
  the GPU Windows gives it. The last release was benched on a desktop's RTX 4070 Ti (T0 398.9 fps).
- **Decision:** `--force_high_performance_gpu` among the bench's GPU flags (`tools/bench/run.ts`): on a machine of two
  GPUs the bench judges the discrete one, as it did where there was one GPU. On the RTX 3070 Laptop GPU: T0 148.9 fps
  (budget 60), T2 68.9 fps (budget 30), PASS.
- **Consequences:** the gate's browser suite (`tools/gate/render.ts`) still draws on the GPU Windows gives it, the
  integrated one here: its frame-rate specs are measured there. Whether it too asks for the discrete GPU is on the Found
  list, for the user: it moves what its timing specs read.

----

## ADR-1311 · 2026-12-16 · accepted · R345's spec judged by ADR-1261 (R390)

- **Context:** the release's `check:review` was red on `heroCountersClose1938` alone, both cases twice: 2 frames, none
  easing. A bisect from R345's 0741a928 puts it at 7ebaf6ad: ADR-1261 drew a hero's counter on its place, the page's
  panels not read for it, and removed the specs of the steps it removed (ADR-1307 the rest), but not this one, whose
  `eased > 1` waits for the counters to come back from the panel's side.
- **Decision:** the spec checks ADR-1261's rule over the two seconds after the panel closes: no frame with a counter
  easing, every hero counter of the start view drawn in each frame and at the end. The case at six frames a second
  stretched the ease to see its frames and goes with it.
- **Consequences:** R345's gap (a counter not drawn where it crossed another on the way back) cannot recur while no
  counter moves; were a step beside a panel to come back, the spec's zero easing frames would fail first.

----

## ADR-1310 · 2026-12-16 · accepted · The release check's items: one count of a battle, a press that stays paused, the player's line whole at the opening and not both lines, a sea battle named by its sea (R381 to R389)
- **Decision:**
  - **One count (R382):** the game's summary card of a battle fought by hand counts men, each formation's men and men
    lost as the diorama's end card counts them (the result's `men` and `lost`), where the result gives every
    formation's; its side line says "men". Without them it is the elements' strengths as before; a sea battle's is
    ships. The game's line beside it is in men where the game counted them (R352).
  - **The card's rows (R381):** a row's name, then its figures; where a side's column has no room for both on one
    line the figures go under the name, at the right. The card and the first cue are opaque (R385).
  - **A press that races the hour (R383):** "Fight this battle" pauses the game; where the battle ended in the hour
    it raced, the game stays paused and the panel says "This battle is over" until the player resumes.
  - **Keys before the battle (R384):** the diorama's keys do nothing before its page has a battle.
  - **The opening (R389):** the diorama opens behind the player's line as before, 22 units off at the nearest, and
    farther where that keeps every unit of the player's in view between the page's bars (with room for the camera's
    sway): upright, where the line was wider than the view; on the desk a little (24). On a phone held sideways it
    is as near as it was. The sea's opening the same, by both fleets' ships, its old distance the nearest.
  - **Both lines at the opening (R386): not taken.** Framed to keep every unit of both sides in view, the home view
    stood 73 to 104 units off against 22, the balls four to five times smaller: too small to tap on a phone (a tap
    picks a ball only where it lands on it; R370's taps missed) and small on the desk. The enemy is seen as the
    battle opens (the game's descent from above, the page's opening sweep) and on the minimap. A frame of both
    lines that keeps the balls' size (an opening that shows both deployments before it settles) is left to the user.
  - **The card and the alerts (found at R387):** where the alerts stand at the top (wider than 600 px), the battle's
    summary card stands under them (`--alert-bottom`); a sea meeting's notice after the battle lay over its close.
  - **A sea battle's name (R387):** the worker names it off the city nearest it and on its sea, by the world's name
    for that sea ("Battle off <city>, Gulf of Thailand"), on the diorama's page and on the game's card alike.
  - **The drawer's buttons (R388):** 28 px high at least on a short view, the game's floor (ADR-1303).
- **Why:** critic run 100, the release check: its non-blocking issues, fixed before the tag with no critic run after
  them (ADR-1139). The summary card summed elements "each in its own measure" beside an end card in men; a player
  read three totals of one division. A camera that shows only one's own army asks the player to fight an enemy
  they cannot see (the critic's objection; ADR-1302 had left it open).
- **Consequences:** R100-N5 stands, as a decision; the critic's "8 needs" for `uiUxPolish` named both lines in
  `C_order`. A late formation (one on the march to the battle) is not in the card, as the world keeps none of its
  losses (`resultCommand`), while the end card counts it. Tests: `dioramaHandover.test.ts` (the card's men against
  the result's), `dioramaLink1938.spec.ts` (the rows, men against the end card, opacity, the press in a running
  game), `dioramaEarlyKeys.spec.ts`, `dioramaHint.spec.ts` (the player's line whole at the opening at five sizes on both
  pages, as near as before on a phone held sideways; the drawer's buttons), `dioramaSeaLink1938.spec.ts` (the sea battle's name), `starts.spec.ts` (the cue opaque).

----

## ADR-1309 · 2026-12-16 · accepted · A battle is handed over only where the 1938 tables are the world's; the sea diorama loses no aircraft (R356, R357)
- **Decision:**
  - **The tables (R356):** the worker names a handed battle's templates and units by the 1938 tables only where
    they are the world's own rules' (`battleTables`); elsewhere no land or sea battle is read and the panel offers
    none.
  - **Aircraft at sea (R357):** the diorama's sea battle loses no aircraft, as the game's sea battle loses none; the
    result stays ships alone (ADR-1292), and a carrier it sinks takes its squadrons with it by the air system's
    rule (PLAN 5.8j).
- **Why:** run 97's two leads, read and not tested. Every world with rules is 1938's today, so the names held by
  chance, not by rule. No fire at aircraft exists in the game's sea battle, so a loss in the diorama's would be a
  rule of its own (the other choice, returning losses as the land's wings do, needs that rule first).
- **Consequences:** the two cases in `battleResult1938.test.ts` and one in `dioramaSea.test.ts`.

----

## ADR-1308 · 2026-12-16 · accepted · A carrying group's way counts its landing first; a hero's vehicle answers clicks where drawn; the click round is the open formation's (R354, R379, R380)
- **Decision:**
  - **`bestWayHours` (R354):** with no idle group, a busy group carrying a sailing landing's divisions comes to the
    port from that landing's water, after the rest of its voyage, not from where it is. The bound of a click
    (`Landing.due`) and of the checker's `slowClick` both read it (one rule, ADR of R56a).
  - **A hero's vehicle (R380):** in the ball look a hero's marker carries the vehicle's drawn extent (`hit`), and a
    click reads it in place of the box: a click on the vehicle opens the hero first, then what is under it.
  - **The click round (R379):** kept as it is, the open formation's; the camera's follow of what a click opens moves
    the point (PLAN 7.183).
- **Why:** 97105's two `slowClick` breaks were the bound's: 5.6 days from a group still carrying 365, 7.2 from its
  landing, and 366 ashore in 14.0, within the week. The vehicle drawn up to twice its box's width answered a click
  only on the box (found at R376).
- **Consequences:** `landingFuzz` 0 of 90 on 97101 and on 98101; no play changed (the pin, 366's 14.0 days). 30041's
  break, a different mechanism, stays on the watch list.

----

## ADR-1307 · 2026-12-16 · accepted · The other hero specs judged by ADR-1261; the nation-ended screen hides an alert's Resume, and the alerts on a phone (R376, R377)
- **Decision:**
  - **The hero specs:** `heroNear1938`, `heroOrderLine1938` and `heroLooks1938`'s R288c check ADR-1261's rule as
    `heroes1938` does (ADR-1306). A hero's marker on its place within a stack's offset; a marker under it reached by
    the click round; its order line from the box's middle; a hero found on the counter it is folded into. The counts
    of a hero standing clear, above or beside its place go with the steps ADR-1261 removed. `MapView.heroLifts` goes.
  - **The alerts over the nation-ended screen:** no alert offers Pause or Resume there; on a phone (800 px wide or
    500 high and under) no alert is shown; on a desk the own end's alert keeps Show, to where its capital was (R323).
- **Why:** the second gate of R366 ran every spec that steps the sim (the pin moved) and found the three red since
  `7ebaf6ad`, as `heroes1938` was, and R351's rule (alerts hidden at every size) breaking R323's Show on a desk. R351's
  complaint was a Resume offered to a nation that is gone, and alerts over the screen's title on a phone; neither holds
  on a desk without the button.
- **Consequences:** the four specs green; `nationEnded1938` checks Show on a desk and no Resume at every size.

----

## ADR-1306 · 2026-12-16 · accepted · `heroes1938.spec.ts` judged by ADR-1261's heroes on their places (R375)
- **Decision:** the spec's checks follow the rule the user chose on 12-12 (ADR-1261, "Keep heroes on their units").
  - **Finding a hero:** a hero is found on the counter that shows it, its own or the one of its nation it is folded
    into (`heroes`).
  - **Its name:** a counter reads its hero's name, with "+n" where others stand under it. A hero folded under another
    reads as that one's "+n".
  - **The leap check (R152):** it measures the box's middle from its place, since the left edge moves as a "+1" joins.
  - **Its size (R42c):** it is compared with the counters of its own kind, as Maus stands under "Bismarck +1", a naval
    counter. Under 2× is allowed only where the quarter-screen cap holds it. It is read after a frame drawn at the new
    zoom.
  - **The screen's edge (R14):** "no counter cut by the screen's edge" goes, with the clamp ADR-1261 removed.
- **Why:** ADR-1261 was committed with no browser run (its own words), and the gate runs only the specs that change.
  So `heroes1938` was red, 5 of 11, from `7ebaf6ad` to now (green at its parent `671ec12e`). The checks tested the
  steps, clamps and lone counters the user chose to remove.
- **Consequences:** `heroes1938` is 11 of 11, and 22 of 22 twice over at six workers. Its evidence pictures are
  redrawn.

----

## ADR-1305 · 2026-12-16 · accepted · A sea battle both sides break off is won by the side with more left, which holds the water (R365)
- **Decision:** when every fleet of both sides has broken off, the side with the larger share of its ships left wins
  (as before) and holds the water: none of the winner's fleets goes back to the game as breaking off. A winner's fleet
  that had turned for its edge before the enemy broke off or went down holds too. Every loser's fleet with a ship
  left breaks off. The summary says which: the winner's "Won", its fleets with no "retreating".
- **Why:** run 98 (naval): 33 of 600 AI battles ended with both breaking off and returned the winner's fleets as
  retreating; the rule "the field is nobody's" was in no ADR, and a won battle whose winner retreats tells the player
  nothing. The other choice (keep it, named on the summary) leaves both sides' fleets running from a battle one won.
- **Consequences:** `seaResultOf`'s `breaks` is the side alone. `dioramaSea.test.ts`, a new case on four battles, red
  with the old rule. The world's sea battles (`stepSea` of the sim) are not changed.

----

## ADR-1304 · 2026-12-16 · accepted · "Fight this battle" only for a battle the game's last hour fought, and once (R364, R366)
- **Decision:** a land battle is handed to the diorama (the panel's button, the worker's `gameBattle` and
  `gameBattleLeft`, and the result taken back) only by one rule, `handedBattle`. The rule: `gameBattleOf` has a battle;
  someone is in the fight on each side; and one of its fighters lost men in the hour just played (`foughtInHour`). The
  hour's losses (`world.battleLosses`) are now kept from one hour's combat to the next, not emptied by `orgLossSystem`,
  and saved with the world (`world.battleLosses`, a section only while there are some). A result taken removes its
  fighters' marks, so the same battle is not handed over again that hour, after a save and a load too. Fleets keep the
  old offer. A formation shelled from the sea counts as fought too (`bombardmentSystem` writes the same losses).
- **Why:** the user's decision, ADR-1298: fight by hand only where the game is fighting (97405: 0 men lost in the
  hour, a rout by hand). R364: the panel offered 18 of 13,923 fights that opened none (an enemy on the retreat is in
  no battle), so the panel now asks the worker's own rule. Run 98's lead: R347's once-an-hour lived in the worker,
  and a reload cleared it; it is now in the world.
- **Consequences:** `tools/diag/offerTruth.ts 98901 240 24`: 13,923 shown, 13,862 offered, all opening; 18 with no
  battle and 43 (0.3 %) live battles hidden because the hour took no men in them; those come back once an hour takes
  men. The seed-99 pin moves `8d1bdbdc` → `537c93ac` for the saved section alone: the same world with it emptied
  hashes `8d1bdbdc`, so no outcome moved. Tests: `battleResult1938.test.ts`, three new cases, red without each part.

----

## ADR-1303 · 2026-12-16 · accepted · A finger's words for the editor and God Mode; a moved capital is a change of the cities (R371, R372)

- **Touch words** (R371): a message may have a `<key>.touch` sibling in `en.json`; `touchKey(key, touch)` picks it
  where any pointer is coarse (`useTouch`, the cues' rule is a phone's size, but these are about the pointer). Given to
  the editor's and God Mode's hints: "tap" for "click", "one finger" to paint, "two fingers move the map" for "the right
  button".
- **Undo and Redo on a phone** (R372): 28 px high at least, the game's floor for a finger; the rest of the editor's
  buttons keep their size (the panel already covers 36 to 43 % of a phone's view).
- **A moved capital moves `world.citiesVersion`** (R372's lead): the worker resends the cities on that version, and
  `relocateCapital` did not move it. The sim's own caches keyed on it (the air AI's targets, the nuclear AI's industry
  cells, sea supply's ports) are read again one more time when a capital moves; their answers are the same (the
  seed-99 pin does not move).

----

## ADR-1302 · 2026-12-16 · accepted · The diorama on a phone: a folded strip, a drawer, a hint that lets taps through (R349, R361, R370, R374)

ADR-1300's option 1, as built.
- **A phone** (`(max-height: 460px), (max-width: 560px)`, both pages): the bottom bar is one strip: ☰, "?", the pause
  and the hint's line beside them. ☰ opens the drawer (the orders, the God panel, the controls) over the field; the
  next order (an order button, a tap that orders units) folds it. The field is fitted to the folded strip and stays so
  while the drawer is open: a resize then keeps the last fit. On a desk nothing changes.
- **A short view** (under 460 px tall): the top bar is one line: flags and bars small, the title one line, the pips,
  the supply notes and the weather word left out (the bar says the strength; the pips are on a desk and upright).
- **The hint lets every tap through** (`pointer-events: none`): a browser moved a tap near a hint that took taps onto
  it (R370). It is put away by the first order or by "?", no more by a tap on it.
- **The cards inside the window**: the game's summary is at most the window less 4 rem tall and its rows scroll; the
  diorama's end card on a phone at most the window less 16 px either way, smaller, and scrolls.
- **Not done:** the game's camera still opens on the player's line at every size (the enemy beyond the view at the
  opening, the desk's as much as a phone's); a framing of both lines is a question of its own, not of the phone's.

----

## ADR-1301 · 2026-12-15 · accepted · To the release: every roadmap item, found issues fixed as they come up

The user's decision, 2026-12-15: "Do the redesign, then all roadmap items (including any found issues as they come up),
then release."
- **The order.** ADR-1300's redesign first (R349, R361, R370), then the critic (the run that may be the release check,
  PROMPT.md "Releases" step 3), then every open item of every batch top-down, then the release (step 3's checks, step
  4's changelog and tag).
- **Found issues, this cycle.** Until the release tag, a flaw found in passing is not parked on "Found, for the user to
  pick" (ADR-1191 (2)): it is filed in the batch at hand, with its box and its AT, and fixed with the rest. After the
  tag ADR-1191 holds again.
- **Batch 74** (ADR-1299) is no longer held back: its items are taken in their turn.

----

## ADR-1300 · 2026-12-15 · accepted (option 1, the user's decision) · `uiUxPolish` under its bar three runs running: the diorama on a short phone view

The user's choice, 2026-12-15: "Do the redesign". R349, R361 and R370 are its parts, done first (ADR-1301).

- **Why this is asked (ADR-829's exit).** Critic runs 97, 98 and 99 scored `uiUxPolish` 6 against its bar of 7, and run
  99 has no blocking issue with that score under its bar, so the release check (PROMPT.md "Releases" step 3) cannot
  start. The loop stops here and takes no `uiUxPolish` item until the user decides.
- **What holds it.** All in the battle diorama on a phone, mostly held sideways (734 x 343, 852 x 393):
  - R349 (R97-N1): the bars cover the field. In the game at 734 x 343 the field is 29 % of the view with the hint open
    (38 % in run 98, before the hint); on the standalone page 22 % (land) and 35 % (sea) with it put away; every unit
    of the player's lies under a panel at the opening.
  - R361 (R98-N1): the summary card runs off the window at 734 x 343 and 852 x 393 (556 px tall in 393).
  - R370 (R99-N1, caused by R358): the hint over the field stands on the player's front line and takes the first tap
    on 13 of 16 balls at 852 x 393.
  The critic's bar: the field above 60 % of the view at 734 x 343 on both pages, the summary inside the window at both
  sizes, and no unit's tap taken by the hint.
- **The options.**
  1. **A redesign of the diorama's short view** (recommended). One layout for a view under some 420 px tall: the
     top bar one line (the two sides and the title), the order and speed rows folded behind one button that opens
     them as a drawer over the field and closes on the next order, the hint as a line in that drawer or a card with
     its own "Got it" (not over the field), the summary card a scrolling sheet inside the window. R349, R361 and R370
     become its three parts, each with the critic's figure as its AT. Cost guessed: a day or two, with specs at the
     three phone sizes.
  2. **Take the diorama out of the short view for this release.** Under that height the game does not offer "Fight
     this battle" (the battle is left to the game, as auto-resolve) and the standalone page asks to turn the phone
     upright, so `uiUxPolish` is judged without it. Cost: hours; the feature is lost on a phone held sideways.
  3. **The bar.** `uiUxPolish`'s bar to 6 for this release, or the critic told to judge the diorama's phone layout
     outside it; the three items stay on the list for the next release. Cost: none now; the release ships with the
     faults the critic measured.
- **Not asked:** the other dimensions are at their bars (`naval` 8, `diplomacyWarDepth` 7, the rest 8); run 99's other
  non-blocking items (R350 to R357, R362 to R366, R371 to R373, Batch 74) are fixed before the release as step 3 says,
  whichever option is taken.

----

## ADR-1299 · 2026-12-15 · accepted · The Found list after critic run 98 queued as Batch 74, after the blocking work

The user's decision, 2026-12-15: "We can queue the found items, but don't work on them as part of blocking issue
iteration". All three entries of "Found, for the user to pick" (ADR-1191 (2)) become Batch 74, R367 to R369: the cue
over the Actions tab, the editor's panel over the bottom bar at 734 x 343, and the three unit files red alone on the
development PC. The batch is placed below Batches 73 and 72 in ROADMAP.md, so "continue" reaches it only when those
are done; no item of it is taken while a critic run's blocking issues are open (ADR-1138's blocking-first loop goes
on as it was: R358 to R360, then the critic), and no critic run waits on it, as on the Found list before.

----

## ADR-1298 · 2026-12-15 · accepted · "Fight this battle" only where the game is fighting; the whole front by hand stays open

The user's decision, 2026-12-15, on critic run 98's two objections to the battle fought by hand:

- **Taken: a battle is offered by hand only where the game is fighting it.** On 97405 the game's own reckoning of the
  hour was 0 men lost on either side, yet the panel offered the fight, and by hand Japan lost 6,458 men and China's
  division was routed: a quiet contact made a decisive battle by the choice to fight it. From now on "Fight this
  battle" (and the worker's `gameBattle`) is given only for a battle whose formations lost men in the hour just played,
  as the game counts it (`world.battleLosses` of `combatSystem` and the bombardment, either side). The game keeps those
  losses only through the hour (`orgLossSystem` clears them), so the mark that a battle took losses must outlive the
  tick and a save, or the button goes after every load until an hour is played. The sea is not changed: the
  objection was a land battle's. ROADMAP R366.
- **Not taken: the whole front fought by hand in one paused hour.** "fighting all battles at once seems fine to me if
  player really wants to do it by hand. I don't like to limit the player if they want to play a battle, just to
  pause and unpause to get to next hour." No limit on how many battles are fought by hand in an hour; R347's rule
  (each formation once in its hour, never the retreating) stays, as the game's own.

----

## ADR-1297 · 2026-12-15 · accepted · The critic's old probes are not replayed; `critic/scripts` pruned; the critic falls back to Opus

The user's decision, 2026-12-15: "let's get rid of that standing rule for older naval probes and clean them up if
possible. Also let's switch to Opus if critic runs out of Fable credit".

- **The replay rule goes.** ADR-833's clause that before each critic run "the critic's own probes
  (`critic/scripts`) are replayed on the code and what they find is fixed first" is withdrawn (PROMPT.md, "Releases"
  step 2). Naval keeps the rest of ADR-833 (its issues are items until it is at its bar; no ADR-829 exit). Each run
  still re-runs the last report's named cases itself (CRITIC_PROMPT.md).
- **`critic/scripts` pruned.** 6,988 of 7,154 files (some 20 MB) taken out of the tree, kept in git's history. Left: 166,
  3.9 MB — run 96's and run 97's scripts, every script the last report, a job list (`c96_jobsAll.txt`,
  `c97_jobsAll.txt`) or a file outside `critic/` names, and every file those import or name, closed over until none is
  missing. `tools/diag/replayCritic.ts` still finds the last job list. PROMPT.md's hard rule allows this pruning
  from now on: what neither the last report nor its scripts, nor a file outside `critic/`, names.
- **Opus when the session's model runs out.** The critic runs on the session's model (`model: inherit`); when that
  model's usage runs out before its report is written, it is spawned again with `model: "opus"`, the run starting
  over, and the PROGRESS line names the model.
- **Recorded late.** PROMPT.md's change went out in R347's commit (`7b428305`) by a slip of staging; this ADR is its
  record.

----

## ADR-1296 · 2026-12-15 · accepted · A battle fought by hand: once in an hour, never against the retreating; the winner at sea holds the water; orders by a finger

- **Context.** Critic run 97's three blocking issues (R97-B1 to B3; ROADMAP R346 to R348), all in the battle
  fought by hand from the game (ADR-1281 to ADR-1295).
- **Decision.**
  - **R347, on land.** `gameBattleOf` gives no battle to a formation on the retreat and leaves the retreating out
    of the two sides, as `combat.ts` holds them out of every battle; a side then empty is no battle. And the worker
    keeps who a result fought by hand named (`fought`, of the hour it was given in; nothing in the world, no save):
    in that hour none of them is handed over again, on land or at sea, and the formation's detail says so
    (`byHand`), so the panel offers no "Fight this battle" that would open nothing. Other battles of the same hour
    are each fought once. This is the game's own rule made the diorama's (Total War's, in the critic's words); the
    unlimited Retry before a result is accepted stays (ADR-1283, the user's).
  - **R348, at sea.** A fleet breaks off only while both sides have a ship afloat: with the last enemy gone the
    battle is over in that minute and the side left holds the water. Before, the winner had "nothing that can hurt
    the enemy" once nothing was left to hurt, and was sent home in the battle's last minute, every battle won. The
    game's two rules stand for a winner's fleet as for any (PLAN 7.31): under half the ships it came with, or hit
    with no weapon against what is left (a submarine flotilla facing submarines alone) while the enemy is there.
    The critic's other fix (the winner never in `breaks`) was not taken: it would keep on the water a fleet the
    game's own battle sends home.
  - **R346, by a finger.** On the sea page a tap on a ship of one's own picks it (the one picked, tapped again, is
    let go); with ships picked, a tap elsewhere is their order, at the enemy ship under it or to the water there,
    and the pick is kept. Two fingers zoom. The hint says so on a screen used by touch.
  - A press of "Fight this battle" that opens nothing no longer takes the last battle's summary card away.
- **A test moved.** `battleResult1938`'s first case (a side gives up at once) now uses the hour's second battle and
  the fought-to-the-end case keeps the first: before, the second case fought the first's battle again, against the
  side that had just fallen back, which is the flaw itself.
- **Seen.** Red before, green after: `battleResult1938` (a retreating formation is in no battle, its own or
  another's), `dioramaSea` (no fleet breaks off from a sea the enemy has left, six battles), the new
  `dioramaSeaTouch.spec.ts` (393 x 852 and 852 x 393), `dioramaLink1938` (the hour's battle handed over no more,
  the button gone, the summary kept), `dioramaSeaLink1938` (the winner's fleets not retreating). The critic's own
  probes on the new build: `c97_seaTouch` at both phone sizes (32 picked, 32 aimed at the tapped ship, 32 under
  way after the tap on water), `c97_seaMeet 97411` (`breaks` false for Japan's fleet, no "retreating" on its
  line), `AGAIN=4 c97_fight 97401` (Yangquan not offered again; the later rounds are Taiyuan, Xiangtai, Handan,
  each once).
- **Not a sim input.** `gameBattleOf` is read by the worker for the diorama only; seed 99's pin does not move.

----

## ADR-1295 · 2026-12-15 · accepted · The game pauses when a fleet of the player's meets the enemy

- **Context.** ADR-1294's own limit: the button to fight a sea battle by hand is there only while the battle is,
  and the user took up the mending of it ("Yes, start it", of "a pause or a notice when one of your fleets meets
  the enemy").
- **Measured.** Seed 99, four years, no player: 99 sea battles, their length a median of 2 hours, nine in ten
  under 7, the longest 15. At ×5 that is under a second of the page; a notice alone could not be pressed. A fleet
  of Britain's came newly into a battle in 30 hours of the four years, Italy's in 28, France's in 16, Germany's
  in 10; with one pause a day at most: 19, 15, 10 and 8.
- **Decision.** No new state, nothing in the sim.
  - The worker's running loop (`advance` with `atStrike`, as the nuclear strike's pause, PLAN 7.109a) notes the
    player's fleets in a sea battle before each tick, and after it pauses the game if one is in a battle it was
    not in, and no such pause was made in the 24 hours past (`SEA_PAUSE_EVERY`: two fleets that part and touch
    again, or a beaten fleet at its own port, are found anew). An asked-for step (`sim.step`, the saves, the
    replay) is not the running loop and is never cut short.
  - The statistics carry the meeting while the world is at its tick; the page follows the pause and shows a
    notice in the alerts' stack: "A fleet of yours has met …'s at sea", with "Fight this battle" (the diorama's
    sea on that battle, `fightInDiorama(fleet, sea)`, which no longer needs the panel's figures first), "Go to"
    (the fleet's panel and the map there) and a close. Resumed, the notice goes.
  - A setting, "Pause when a fleet of yours meets the enemy", on by default (kept in the browser as the nuclear
    strike's is). With no nation played nothing pauses.
- **Not done.** No such pause for a land battle: those last days and the panel's button is there throughout.
- **Tested.** `tests/e2e/dioramaSeaLink1938.spec.ts`: Japan played, the two squadrons set down, the game run at
  Max: it pauses itself within three hours, at the meeting's tick, the notice names China, "Go to" opens the
  panel with its button, "Fight this battle" opens the overlay and the notice goes; after the result the game
  runs twenty hours on without pausing again. Every other browser test that plays a nation was run by hand on
  both projects with the pause on by default.

## ADR-1294 · 2026-12-14 · accepted · A fleet's fight is fought by hand from the game

- **Context.** The last of the user's list: "naval and landing battles from the game". ADR-1292 gave the world's
  read and command, ADR-1293 the diorama's sea; this joins them to the game's page, as ADR-1281 joined the land's.
- **Decision.** The land's path, with the sea's data.
  - "Fight this battle" at the top of a formation's panel is offered to a fleet of the player's in a fight at sea
    too (it was withheld: "or a fight at sea"). The press pauses the game, asks the worker for the fleet's battle
    (`gameSeaBattle`: the player's side first, each side with the game's name and flag of it), and opens the
    overlay on `diorama.html#sea=…`; the map dives to the battle meanwhile (ADR-1286).
  - The overlay takes a sea result by its shape (`sea: true`, fleets); the game's page makes the command
    (`seaResultCommand`) and tells what it cost on the land's summary card: a fleet a row, its ships before and
    left, one that breaks off "retreating". A result of the other kind than the battle handed over is dropped.
  - Left before its end, nothing comes back and the game fights the battle on, as on land.
- **Not done.** The same battle left to the game is not reckoned for the sea (ADR-1288 is the land's): the card
  and the end card say only what the battle fought cost. A sea battle is short in the game's time: at ×5 some 15
  hours go by about one press (measured in the browser), so the button is there for a few seconds of a running
  game, and a battle that ends before the press is answered leaves it nothing to open (the game is left as it
  was). The player who means to fight one pauses on the battle's news row. A pause or a notice of the game's own
  when a fleet of the player's meets the enemy would mend that, and is not made.
- **Tested.** `tests/e2e/dioramaSeaLink1938.spec.ts`: a Japanese and a Chinese battle squadron set down 20 km
  apart; the fleet's panel has the button; the overlay opens on that battle, the player's side first and named;
  the world's hash holds while it is fought; fought to its end and taken, the summary's ships are the result's,
  the battle is over in the world and the hash has moved; the game steps on; the page's clock runs of itself once shown. The spec presses with the game paused (the land's
  presses with it running). The land's spec passes with the
  overlay carrying either kind. Looked at in the game's page: Japan's battle squadron and carrier group against
  China's squadron.

## ADR-1293 · 2026-12-14 · accepted · The diorama's sea: a sea battle fought ship by ship

- **Context.** The user's list: "naval and landing battles from the game". ADR-1292 gave the world's half; this is
  the page's, on its own first (`/diorama.html?sea=1`), as the land's was before its link. The game's button is next.
- **Decision.** A second battle on the same page, chosen by the address (`boot.ts`: `?sea=1` or `#sea=` a
  `GameSeaBattle`; anything else is the land, untouched). It shares the page's frame, camera, effects, flags and
  sound; the battle, its AI, its picture and its bars are its own files (`sea*.ts`).
  - **A ship is a ship.** Each element of the game's fleet is one ship on the water with the hit points of its
    data, less what it had taken. Seven models made by the Blender script as the balls are (destroyer, light and
    heavy cruiser, battleship, carrier, submarine, transport): a hull, gun houses that turn to their target, and a
    countryball crew in its nation's flag on the bridge.
  - **The game's rules, restated and tested against the game's.** A gun does its hard attack, half on armour its
    piercing does not beat, twice over (`SEA_FIRE_SCALE`), within its range; torpedoes within theirs, less the
    screen the target's destroyers give its heavy ships (`SCREEN`); depth charges alone reach a submarine; a
    carrier's squadrons strike once in `CARRIER_CYCLE` hours for the game's damage; a fleet under half the ships it
    came with breaks off. The sim's constants are imported by the test and compared by name; every ship of
    `data/units/sea.json` is checked figure by figure against the page's rules.
  - **The diorama's own.** A unit of the scene is a kilometre and a step a minute; the guns do an hour of the
    game's work in `FIRE_HOUR` = 20 minutes (first 10: half the ships were gone in forty seconds of the page); a
    salvo hits or misses whole (`HIT`), with as much more when it hits, so the mean is the game's; a torpedo is a
    thing in the water that runs to its ship; the lines open as far apart as the game has them, within 14 to 38 km.
  - **By hand.** Pick ships (a click, a box, a class's button), right-click the sea to sail there or an enemy
    ship to go at it; the AI orders every ship the player has not, as on land. Break off gives the battle up.
  - **The result** is `SeaResult` of ADR-1292: by element, sunk or afloat and what it has taken; a ship of a fleet
    that got away is whole or lost, as the game's `applyWholeLoss` has it.
- **Not done.** No weather or night at sea beyond the light; no land in sight; no aircraft from the land; ships
  do not collide, they are kept apart. `npm run diorama:shots` takes no picture of the sea yet.
- **Tested.** `tests/unit/dioramaSea.test.ts` (on the light gate's list): the rules against the game's, the
  opening, the same battle from the same seed, the gun's damage against the game's formula within a quarter, the
  submarine, the torpedo and its screen, the carrier's cycle and damage, breaking off and giving up, orders by
  hand, six battles fought to an end with a result the command's check passes, the address there and back.
  `fromSave.ts` lists a world's sea battles with their addresses. Looked at in the browser: three sample battles.

## ADR-1292 · 2026-12-14 · accepted · A sea battle of the world as data, and its result back

- **Context.** The user's list: "naval and landing battles from the game". The landing is ADR-1291; this is the
  world's half of the sea battle, as ADR-1279 and ADR-1281 were of the land's. Nothing of the game calls it yet:
  the diorama's sea and the game's button follow, each a commit of its own.
- **What the game has.** A record of each sea battle (`World.seaBattles`: its fleets, the ships each came with,
  the range, the ships lost by side). A ship is an element of strength 1, and `wound` the part of it shot away.
- **Decision.** No new state.
  - `gameSeaBattleOf(world, fleet, names)` (`src/sim/systems/gameSeaBattle.ts`) reads the record a fleet is in:
    the fleets by side (the asker's first), each ship by its element's id with its wound, the ships the fleet came
    with, how far it is from the nearest enemy, what its nation's and its own orders make of its fire and of the
    fire on it, the squadrons on its carriers. Reads only: the state's hash is the same after (tested).
  - The command `seaBattleResult` (`src/sim/seaBattleResult.ts`): by fleet, the ships of each element afloat and
    what the last has taken, and whether the fleet breaks off. Refused at another tick, of a fleet in no battle,
    naming a fleet not in that battle or an element not that fleet's. Ships only go down, a wound only up. The
    ships lost are counted to the record; a fleet that breaks off is sent off as the game sends one
    (`fleetBreaksOff`, the game's own `breakOff`: `BREAK_HOURS` of retreat, in which `findSeaBattles` leaves it
    alone), but not one at its own port; the battle's row is told and its record closed (`closeSeaBattle`).
  - No hour of the game passes, as on land (the user confirmed that rule for the land's battle).
- **Not done.** No comparison with the battle left to the game (ADR-1288's is the land's). Aircraft from the land
  that join a sea battle are not handed over, only a carrier's own.
- **Tested.** `tests/unit/seaBattleResult1938.test.ts`: fleets set down in the open Atlantic as the game's own sea
  tests set them. The read changes nothing and is the same battle from either side; the four refusals change
  nothing; a result that gives more than is there leaves what is there; carried out, the sunk are gone, the holed
  holed, the beaten fleet on its way off, the record closed, the same result again refused, and in the six hours
  after no battle with that fleet begins again; a fleet with no ship left is gone.

## ADR-1291 · 2026-12-14 · accepted · A side that fights from a beach has the sea at its back

- **Context.** The user's list: "naval and landing battles from the game". This is the landing; the sea battle is
  the next. The diorama fights a landing on its own page (`coast`, ADR-1275); a battle handed over never was one,
  because the game keeps no mark of a landing once the formation is ashore (`land()` cuts its org and is done).
- **What the game has.** How each formation is fed: by a network of the land, or over a beach
  (`World.supplyBeach`, ADR-630). A formation that came by sea and has not joined its nation's land is fed over
  the beach, for as long as that is so.
- **Decision.** No new state.
  - `GameBattle.landing`: the side that does not hold the ground, most of whose men (by strength) are fed over a
    beach and by no network within the supply's reach (`fromBeach`, as `supplySystem` asks it), where the other
    side's are not, and a cell of the nine about the place is sea and not beyond the enemy.
  - The last condition was added after measuring: without it the mark was on 930 of 6,838 battle-days of seed
    99's first 1,500 days, most of them Germany's months inland in Britain, a front and no landing. With it, 134
    (55 places), every one by the water.
  - On the field: the sea is at that side's back whatever the cells about say (`Ground.shore` west or east), its
    barges lie on the beach (`Ground.barges`), and where neither side holds, it comes on and the other holds.
    The field is the place's own kind of country, not the `coast` set piece.
  - Its org is the game's: the landing cut it to a half there already (`LANDING_ORG`), and has since recovered
    or not. The diorama's own cut for a landing (`battle.landing`) is not applied to a battle handed over.
- **Not done.** The hour of the landing itself (a formation aboard is not on land, and in no battle until it is
  ashore). A garrison fed over a beach that holds its ground is not landing (Gibraltar's).
- **Checks.** `dioramaHandover.test.ts`: on seed 99 at hour 6,648 (Britain ashore in northern Spain) the mark is
  on some battles and not all, each with the conditions above, the world's hash as it was; either side's landing
  puts the sea and five barges at its back, makes it the attacker, leaves its org as handed, and is fought to an
  end with nobody in the water. Seen in the page: the battle by Burgos, the sea behind Britain's line.

## ADR-1290 · 2026-12-14 · accepted · A battle of the game's is fought on its place's own ground

- **Context.** A battle handed over was fought on a field of its terrain's kind drawn by the battle's seed, which
  is the hour's: the same place was another field an hour later, and Gibraltar had no sea. The user's list: "the
  field from the map's cell".
- **What the game has.** A cell's terrain, and its neighbours'. It has no rivers (SPEC §5, "Not modelled"; none in
  its data), so none is made from the map: a river is still the diorama's own, on its valley kind.
- **Decision.**
  - The battle carries its place (`GameBattle.ground`, `around`, `facing`): a number of its cell, the terrain of
    the nine cells about it, and the way from side 0's men to side 1's on the map.
  - The field's seed is the cell's: the same place is the same field at every hour and every retry. The battle's
    dice, day and weather stay the battle's.
  - The sea: the map is turned until side 0's men are west of side 1's, as the field has them; each of the eight
    cells about the place lies to an edge of the field, and an edge with two or more of its cells sea (open water
    or a strait) is a shore. One shore at most: the edge with the most sea, a flank before a side's back where two
    have as much. `makeCountry` takes it for any kind: the land falls to a beach and under the water along that
    edge, what stood there is gone, and nobody's barges lie on it. It is not a landing: `coast`, the set piece,
    is still the landing's alone.
  - The country about it: each forest cell about the place is a wood more on the field (6 at the most, where the
    kind draws woods), each two hill or mountain cells a hill more (3 at the most).
- **Not done.** Rivers (the game has none). The map's heights (the game's page has them, the sim does not). Two
  shores (a spit, an island): one is made. A shore's field is not fair, and is not among those a fair fight is
  measured on; no battle of the standalone page has one.
- **Checks.** `dioramaHandover.test.ts`: every battle of seed 99's day 180 has its cell, its nine terrains and its
  way; the shore for each way the fight runs; a shore on every kind and edge is sea, then beach, then the kind's
  own country; a battle on each edge's shore is fought to an end with nobody in the water. Seen in the page: the
  battle at Gibraltar's cell has the sea along its northern flank.

## ADR-1289 · 2026-12-14 · accepted · The battle is heard: every sound made in the page

- **Context.** The diorama was silent. The user's list: "sound". The game's own sound (`src/app/sound.ts`) is of
  the map's news and far battles, and is the game's page's.
- **Decision.**
  - `src/app/diorama/sound.ts` makes every sound with the Web Audio API, of oscillators and of noise made once in
    the page: no audio file is loaded, none of anyone else's is used. A rifle, a heavier gun, a field gun, a
    shell's burst, a shot off armour, a ball knocked out, the wings overhead, a bugle for the reserve, a fall for
    a side that breaks, a bell for the town, a few notes for the end (won or lost by side 0, the player's), a
    tick for an order given. A bed of wind by the weather, and of rain in the rain.
  - Each is heard from where it is in the picture: to the left or the right by its place on the screen, fainter
    far from the camera (never under 0.3 of its full).
  - Paced: a kind no closer than its gap (a rifle 45 ms), no more than 18 voices begun in a second, whatever the
    clock's speed; what tells something (a ball out, the wings, the bugle, the bell, the end) is heard regardless.
  - The context is made at the first press or key, as a browser requires; a battle of the game's tries when it is
    shown, the press that opened it being the game's page's. What is asked for before is not heard and not kept.
  - As loud as the game's settings say (its main volume and its sounds' volume, read where the game keeps them;
    its battles' sounds switched off is silence), and a "Sound" tick in the diorama's controls, kept by the browser.
    A page put away (a tab behind another) sounds nothing, the bed neither.
- **Not done.** The game's music goes on under a battle fought from it and is not changed. No voices, no engines
  of the tanks, no steps. The balance is by the levels measured in an offline render at the default volume (peaks:
  a rifle 0.11, a heavier gun 0.17, a field gun 0.36, a burst 0.29, the end's notes 0.19, an order 0.07 of full
  scale), not by ear: nobody has listened to it yet.
- **Checks.** `tests/unit/dioramaSound.test.ts` (on the light gate's list): nothing before a press, every kind
  after it and each voice stopped, silence when off, hidden, at volume 0 and while the context sleeps, the pace,
  the place heard from, a bed for each weather. `dioramaLink1938.spec.ts`: in the game's overlay the context runs
  after the press that opened the battle, and shots were made of the fight.

## ADR-1288 · 2026-12-14 · accepted · The same battle left to the game is reckoned beside the one fought by hand

- **Context.** The standing rule is that fighting by hand beats leaving a battle to the game, and nothing showed
  it: the end card told what the hand's battle cost and nothing of what the game's would have.
- **Decision.**
  - As the overlay opens, the page asks the worker for the same battle left to the game (`gameBattleLeft`). The
    worker makes a second sim from what its own was made from, loads the world's save into it, and plays that
    copy on, an hour at a time, until the formation asked of is in no battle (gone, beaten off, or its enemies
    are) or 720 hours have passed (`leftToGame`, `LEFT_CAP`, in `src/sim/systems/gameBattle.ts`). It answers with
    the hours played, whether the battle ended, and what each formation that was in the battle has left: the sum
    of its elements' strengths, the summary's own measure. The world itself is not touched.
  - The copy is the world as it is: the player's formations keep the orders they have and are given no more, and
    everything else in the world goes on around the battle. It is one telling of what would have been, not a bound.
  - The diorama's end card says it in a line ("Left to the game: Japan would lose … of …, China … of …, over … days"); the game's summary card says it under each side. Reckoned after the result was
    accepted, it is added to the summary then. Not reckoned in time, or the worker refusing, nothing is said.
- **What it costs.** On seed 5381's day 21 (formation 386): the save 0.16 s, the second sim 1.3 s, the load
  1.2 s, 167 hours played 1.6 s; a battle that lasts the 720 hours about 7 s more. The worker answers nothing else
  meanwhile; the game is held paused under the overlay throughout, and a player who leaves the battle at once
  waits that long for the game to run again.
- **Read.** `dioramaHandover.test.ts`: on a copy the world's hash is as it was, every formation of the battle is
  told, none has more than it had, someone lost, and the same world gives the same answer. `dioramaLink1938.spec.ts`:
  after the reckoning the battle read again is the battle handed over and the world's hash holds until the result
  is accepted; the end card and the summary both say "Left to the game". The spec's reading of the panel's
  strength now waits for the reckoning: read at once, it was the panel's figure of some ticks before the pause,
  the worker being busy (the first run's red: 12,219 against 10,689).

## ADR-1287 · 2026-12-14 · accepted · A flag drawn in the game goes to the diorama, and what a battle fought by hand cost is told in the game

- **Context.** ADR-1285 left a flag drawn in the game's editor behind: the diorama flew the scenario's flag of that
  tag. And a battle accepted closed the overlay with nothing said in the game of what it had cost: the player
  read it off the formation's panel. The user: "Let's work on all those items".
- **Decision.**
  - The worker adds to each side of the battle it hands over the pixels of a flag drawn for its nation (`pixels`:
    36 by 24, in runs, as the page is sent them), and the tag whose flag it flies by an identity taken on the
    historical track (`flies`). The diorama flies the drawn flag in place of any other, each pixel a block of its
    384 by 256; an identity's flag where it has one of that tag. Runs that are not a whole flag's are none.
  - The result accepted, the game shows a card over the map, under the clock, until it is closed or another battle
    is fought (`BattleSummaryCard`, `summaryOf` in `src/shared/gameBattle.ts`): the place, won or lost, and for
    each side what it lost of what it had, with each formation that fought: what it has left, "destroyed", or
    "retreating". The figures are the sums of the elements' strengths the result carried, the same the command
    takes to the sim. A row of the player's side opens that formation's panel.
- **Read.** `dioramaHandover.test.ts` (the pixels and the identity through the address; the summary of a result);
  `dioramaLink1938.spec.ts` (the card after the result, a row for each of the player's formations, closed by its
  button).

## ADR-1286 · 2026-12-14 · accepted (the user's choice) · A battle fought by hand is come to from the map: the map goes down to it, the diorama comes down onto its field

- **Context.** The overlay appeared at once over the map, its frame blank until the diorama had loaded. The user:
  "I wonder if we can do some kind of zoom from the world map into the diorama map".
- **Decision.**
  - On "Fight this battle" the map's camera flies to the battle's cell, as close as the view goes
    (`MapView.dive`; done when it is there, or after 2.5 s). The overlay is in the page from the press, unseen
    and not to be clicked, so the diorama loads meanwhile.
  - The diorama says when it is ready (a message `ready` to the page around it). The overlay is shown when the
    map is there and the diorama is ready, or 6 s after the press whatever was said: it fades in over 0.55 s and
    comes from 1.12 of its size to its own, out of the map's picture. The game's page then tells the frame `show`
    (taken only from the page around it, of this origin).
  - In a battle of the game's the diorama's camera opens high over the field, looking almost straight down (82°,
    2.4 times the distance the field fits from), and waits there; the battle's clock waits too. On `show` it comes
    down to its home view and the battle begins. A battle by itself opens as before.
  - Leaving (the result accepted, or the battle left): the overlay fades out over 0.6 s while the map flies back
    to where it was before the dive.
  - With the system's "reduce motion" the overlay neither grows nor fades.
- **Read.** `dioramaLink1938.spec.ts`: the overlay is shown, the map's camera is at the battle's cell and closer
  than it was, and back at its zoom after the battle. Frames of the page 0.15 to 5.5 s after the press, by eye:
  the field from overhead through the snow, the camera coming down behind the player's line.

## ADR-1285 · 2026-12-14 · accepted · A battle of the game's is called by its place, a nation there has its own name and flag, and a retry has its own dice

- **Context.** Three things left from the link (ADR-1279 to ADR-1283). The diorama called a battle by the capital
  of the side that held the ground ("Battle of Berlin" in the Ukraine). A nation founded in the game has no tag of
  the scenario's: every one was the tag '' and fought under the stand-in flag and no name. A battle fought again
  with the AI on both sides was the same battle to the shot, the seed being the same.
- **Decision.**
  - The worker adds to the battle it hands over (`gameBattle`): `place`, the name of the city nearest it as the
    game has it; and to each side `name`, its nation as the game names it now (a key of the game's text, or `=`
    and a name given there), and `flag` for a nation without a tag of the scenario's (`foundedFlag`, the one the
    game flies for it). Such a nation's tag is `N` and its number. The sim's reader of the battle is unchanged:
    names are the page's side of it.
  - The diorama calls the battle, and the town taken or held, by `place`; without one, by the capital as before.
    It flies a flag brought with the battle for a tag it has none for, and names a nation as the battle names it.
  - This replaces ADR-1283's "the same battle again": a battle of the game's fought again has its own dice: the battle's seed is the game's plus the count of
    retries × 7919. The ground, the weather, the hour and the forces are the first try's. A rematch of a battle by
    itself is the same battle, as before.
- **Not done.** A flag the player drew in the game's editor is not brought: the page keeps it as pixels, and the
  diorama fights under the scenario's flag of that tag. `tools/diorama/fromSave.ts` names no place.
- **Read.** `dioramaHandover.test.ts` (the place, the name and the flag come through the address); in the page, a
  battle against "Free State of Minsk" (`N212`): "Battle of Smolensk", its name on the bar, its flag on the bar
  and the balls, no error.

## ADR-1284 · 2026-12-14 · accepted · The three files red on this PC: a test's world that was one ocean, and a shuffle that left its order to the engine

- **Context.** BLOCKERS' entry of 12 December: `snapshot-perf`, `nextVoyageDays1938` (3 tests) and
  `landingInvariants1938` (seed 28037) red alone on this PC and green on the nightly's machine. The gate stopped
  at its unit stage on them, so its build never ran here, and a build broken by a circle of imports went to the
  deploy (`346d3bde`). The user: "Let's fix the gate - this is a slower machine than originally used".
- **The causes, both in the tests.**
  - `snapshot-perf`: its world is 2048 × 1024 cells with no terrain set, so all of it sea. The first sync sends the
    sea zones, and dividing one ocean of two million cells into zones took 45 s on the first machine and 80 to 200
    here, past the test's 90 s. A profile: 53 s in `partition`, 26 in `neighbours4`, 13 in `spreadSeeds`; nothing
    of the snapshot. The steady snapshot it measures was within its 2 ms when the machine was not hot from that.
  - The landing tests: `tests/helpers/landingInvariants.ts` picked each order's divisions with
    `[...live].sort(() => r() - 0.5)`. A comparator that answers by chance leaves the order to the engine's own
    steps. Node 26 (V8 14.6, this PC) takes other steps than Node 24 (the nightly's): the same count of draws,
    another order in 7,478 of 10,000 trials of 2 to 6 items against the algorithm as it long was, written out. Every
    seed's run of orders was another run here, and the tests that need one world to leave a division at its port
    did not find it. The sim is the same on both: the pin of seed 99 never moved.
- **Decision.**
  - `snapshot-perf`'s world is land throughout (`Terrain.Plains`). Its measure and its 2 ms are untouched; the
    full sync it reports is 1.0 s here.
  - The helper's shuffle is written out (`shuffled`: a run counted and turned, then binary insertion; what Node
    24 did with a list of under 64 items, and the lists here are of a few), so a seed's orders are the same under any engine. `godMove1938.test.ts`, which shuffled the same way,
    uses it too. No seed, bound or expectation of a test changed.
- **Read.** `nextVoyageDays1938` 4 of 4, `landingInvariants1938` seed 28037 green, `snapshot-perf` green three
  times of three (steady median 1.5 ms, p95 2.4), `godMove1938` green. That the written-out order is Node 24's is
  read from those tests: their seeds were picked under it, and they find their divisions again.
- **Consequences.** BLOCKERS' entry is resolved: the three are green alone, and the unit stage no longer stops on
  them. The browser stage still wants Playwright's Chromium, which this PC does
  not have: a changed browser spec is run by hand with the installed Edge until it is installed.

## ADR-1283 · 2026-12-14 · accepted (the user's choice) · A battle of the game's may be fought again, without limit; its result waits to be accepted

- **Context.** ADR-1281 sent the result the moment the battle was final and offered no second try, so that a
  battle could not be fought until won. The user: "Yes, unlimited retry"; and of a key for it, "could be
  dangerous. Is there a way to do it via click/menu?".
- **Decision.** This replaces ADR-1281's "sent once, when final" and its "no rematch".
  - The result is held in the diorama until the player presses "Accept result" on the end card: then it goes to
    the game and the overlay closes, in one step. Until then nothing of the battle is in the game.
  - "Retry" on the end card fights the same battle again from its start (the same forces, ground, weather and
    seed), as often as the player likes. In the fight, "Retry" on the bar asks first ("Start this battle
    again?": Retry, Keep fighting).
  - By a press only: R, N and G do nothing in a battle of the game's.
  - "Leave the battle" is as it was: no result, the game decides.
- **Measured.** The browser spec: over, the game's figures are as before and the overlay says nothing is done; R
  changes nothing; "Retry" on the end card starts the battle again; the bar's asks and then starts it; accepted,
  the overlay is gone and the panel's men are the diorama's.
- **Not done.** The same seed: a retry by the AIs alone is the same battle again; it differs by what the player
  orders.

## ADR-1282 · 2026-12-14 · accepted (the user's choice) · A battle by itself from the main menu, with what to set up

- **Context.** The user: "add a way to get to standalone battles from the main menu with setup options". The
  diorama took everything by its address already; the menu had no way to it.
- **Decision.** A card "Battle" on the title screen, under the starts: the two nations, the ground (the
  diorama's nine kinds of country), the kind of battle, the weather (or as the day brings), the forces (the
  diorama's own group, or four line-ups of the game's divisions, the same for both sides) and the aircraft (none,
  the player's, the enemy's, both: a close support group and a fighter group). "To battle" is a link to
  `diorama.html` with those in its address; the diorama's bar has "Main menu" back. What the menu offers is in
  `src/shared/battleSetup.ts`, since `src/ui` does not import the app's diorama; a unit test holds each offer to
  what the diorama takes (`dioramaSetup.test.ts`: flags, fields, kinds, weathers, lines that field).
- **Not done.** Forces of the player's own making, a date, a seed, a climate: the address takes them, the card
  does not offer them. The two sides' forces are the same.

## ADR-1281 · 2026-12-14 · accepted (the user's choice) · A battle fought by hand comes back: the diorama over the game's page, its result one command

- **Context.** ADR-1280's button opened the diorama in a tab and nothing came back; the game could be set
  running under it. The user: a more prominent button ("a yellow button at the top of the formation panel"),
  "the overlay and have the result come back".
- **Decision.**
  - *The button.* "Fight this battle", yellow, the first thing in the panel of a land formation of the player's
    that is in a fight.
  - *The overlay.* The diorama's page in a frame over the whole of the game's page (`BattleOverlay`): its own
    page still, so three.js and its globals stay out of the game's bundle. The game is paused before the battle
    is read and held paused while the overlay is up (`togglePause` does nothing then). The frame says its result
    by a message to the page around it, of its own origin; the game's page takes it only from that frame and
    that origin. In a frame and given a battle the diorama is the game's: no nation, ground, kind or weather
    to pick, no God Mode, no new battle; auto-battle stays, and it may be fought again (ADR-1283).
  - *The result* (`battleResult`, a command; `src/sim/battleResult.ts`): by formation, what it has left by
    unit, its org, whether it falls back; by wing, its aircraft left. Applied by the game's own paths: the
    loss off the elements by their share, the formation settled (an element at none gone, a formation with none
    left destroyed, its men its nation's casualties), org no higher than it was, the beaten ordered from the
    enemy as the hour's retreat orders them (`breakOff`, taken out of `retreatSystem` unchanged). No new state.
  - *The page is not trusted.* The result is of the battle at one tick: refused at another, of a formation in
    no battle, or naming a formation or wing not in that battle as the world has it then. Strength only goes
    down. A unit the diorama had no ball for is untouched.
  - *Sent once, when final* (the beaten off the field or let go) and accepted (ADR-1283). "Leave the battle"
    before that: no result, and the game decides the battle itself, as it would have.
  - *No hour of the game passes.* A battle of the diorama's hundreds of hours is over in the game's one. So
    the formations on the march to it are not handed to a battle of the game's (they are not there in that
    hour); `fromSave.ts` still lists them.
  - *Not capped.* A side destroyed in the diorama is destroyed in the game.
- **Found on the way.** The game could step between the battle being read and the pause: the result was refused
  as of another tick (the browser spec's first run). The pause now comes first. The diorama's own address
  changes dropped the battle after the `#`.
- **Measured.** `battleResult1938.test.ts` (seed 99 at 6 months): given up at once, every strength as it went;
  the three refusals and a result naming more than is there leave the state's hash as it was; a battle fought to
  its end leaves each formation what the diorama gave, the beaten on the retreat or gone, casualties counted, and
  the world steps on 48 hours. The browser spec (`dioramaLink1938.spec.ts`, seed 5381 day 21, formation 386):
  the press pauses a running game and holds it; the frame has no picker; fought by its AIs to the end, the
  panel's men are the diorama's; the tick is the same; back in the game it runs again. Run with the installed
  Edge: 1 passed.
- **Not done.** The historical track is not ended by it (a player's order is not either). The battle's name is
  the defender's capital's, not the place's. Org comes back no higher, and the diorama's org is a side's, spread
  by formation. A wing's losses come back; where it flies next is the game's. A result is not undone by God
  Mode's undo.

## ADR-1280 · 2026-12-13 · accepted (the user's choice) · "Fight it": the game opens the diorama on a battle of the player's; and what review found in the hand-over

- **Context.** ADR-1279 left the button. The proposal the user took ("then the link") named it: a link in the
  game that opens the diorama on a battle. It is the first thing in the released game that leads to the
  diorama, which until now the game did not link (ADR-1268).
- **Decision.**
  - *The button.* A land formation of the player's own nation in a fight has "Fight it" beside "To its fight"
    in its panel. The press pauses the game and opens `diorama.html#game=...` in a tab of its own, beside the
    game's page wherever that is served. Nothing comes back: the game goes on from where it was when the player
    returns to it. Another nation's formation has no button, and an observer has none: the player fights its
    own side. The worker's request (`gameBattle`) puts the player's side first whichever formation was asked of
    (`turned`). Its title says it is a prototype and that the result does not come back.
  - *Found in review of ADR-1279, and changed:*
    - A battle is by day or by night throughout, and the game's hour may be the middle of the night: one handed
      over in the dark opens at first light (05:00). Before, such a battle would have been dark to its end, with
      no wing flying.
    - The data goes after the `#`, which no server is sent (a battle is 2 to 3 kilobytes); the query is still
      read. Data that cannot be planned is no battle, and the page opens as if none were given.
    - In the game only a wing on a strike bombs; one on patrol meets the enemy's wings and no more. A wing's
      mission is carried, and a patrol flies cover whatever its aircraft (`WingSpec.cover`). Of the 52 wings
      at the 13 battles measured, 17 were fighters and 17 naval bombers, mostly on patrol; before, each of
      those bombers bombed.
    - Both sides standing: the ground is the side's whose nation controls the cell (9 of the 13 had come out as
      "the two met").
- **Measured.** The end card of a battle handed over, in the page: the formation's and the wing's names from the
  game's templates, a battle given at 02:00 opened at 05:00 by day. The browser spec
  (`dioramaLink1938.spec.ts`: seed 5381, day 21, formation 386): no button until the player is its nation; the
  press pauses a running game; the other tab is the diorama with that battle's seed and balls on both sides.
- **Not done.** The way back. The game's page does not know the diorama's tab or wait for it. A nation the
  scenario gives no tag (one founded in play) fights under a stand-in flag, unsaid. A defender held to the last
  man in the diorama (2,751 of 2,751 in one of the 13) where the game's would have fallen back: for the way
  back to settle.

## ADR-1279 · 2026-12-13 · accepted (the user's choice) · The game hands the diorama a battle: read from the world, carried as data, one way

- **Context.** The diorama takes a place, forces, wings and arrivals (ADR-1272 to ADR-1278); the game's side of
  it was missing. I proposed it one way first: the game describes a battle, the diorama fights it, nothing comes
  back. The user: the smaller things first, "then the link". The result's way back changes the sim and is the
  user's to decide; it is not here.
- **Decision.**
  - *The battle as data* (`src/shared/gameBattle.ts`, `GameBattle`): the place (cell, latitude, terrain, town,
    climate), the day and the hour there, who holds, each side's formations as the game holds them (id, template,
    nation, org, supply, live strength by unit, hours until it comes if on the march), its wings, a seed. Plain
    JSON.
  - *Read from the world* (`src/sim/systems/gameBattle.ts`, `gameBattleOf(world, formation, tagOf)`): the first
    code the diorama has in the sim, because `src/app` may not import the sim (SPEC §2.1) and the diorama's files
    are the app's. It reads only (the state's hash is the same after it, tested), no system calls it, and the
    pin of seed 99 does not move. The game keeps no battle: as `warBattle.ts` does, the battle of a formation is
    the formations of its war's two sides joined to it by contacts. Side 0 is the asker's.
  - *What the game does not hold, decided here:*
    - Who holds: a formation in a fight keeps its march, so a side most of whose men stand while most of the
      other's march holds the ground; else the two met.
    - The place: the middle of the holder's men (of all, where they met); its largest formation's cell where
      that is sea or the battle lies across the map's seam.
    - The town: a city on urban ground or with a city of size 3 or more within contact; else a village.
    - The climate: the terrain's; cold beyond 58 degrees.
    - The hour: the game's clock is one for the world; the hour there is by the longitude.
    - The wings: those of the two sides whose strike or patrol is aimed within 2 cells.
    - On the march: a land formation of either side, not in contact, whose march ends within contact of the
      place and would be there in 72 hours at its pace over the straight way (`marchHoursLeft` is without end
      for exactly these: they wait for the front).
  - *What the diorama makes of it* (`handover.ts`, `planOf`): side 0 fights from the west; a side of several
    nations under the flag of the one with most men; the stance from who holds; what it has no ball for is left
    out and the page says so. The heroes that fight on land are tank balls of one (`unitRule` reads
    `data/units/heroes.json` for them). The page takes it as `?game=`; `tools/diorama/fromSave.ts` lists a
    world's battles with the address of each.
- **Measured.** Three worlds from the checkpoints (seed 99 at 6 months, 1938 at 2 years, 11 at 3 years): 4, 3 and
  9 land battles; 13 fought AI against AI, all to an end, the larger side the winner in each, in 67 to 752 hours.
  They are small and one-sided beside the diorama's own: 2 to 37 balls a side, a ball for 1 to 5 elements; the
  largest, 70,000 on a town held by 5,000, took 752 hours and 14,600 men. Up to 13 wings were aimed at one; their
  bombs took 0 to 1,240 men a battle. In the page: Japan on China at a city, 30 June 1938 08:00, 6 balls on 20.
  5 tests (`dioramaHandover.test.ts`, on a world at war).
- **Not done.** Nothing goes back. No button in the game yet (the worker's request and the formation panel's:
  next). A landing (the game keeps no mark of one once ashore). Weather and night are the diorama's, by the day
  and the seed. Rivers. A battle of two wars at once is two battles here. The 1938 ids of templates and units are
  used for any scenario, as the worker's are.

## ADR-1278 · 2026-12-13 · accepted (the user's choice) · The diorama: the AI's anti-aircraft guns, wings against wings, formations that come up

- **Context.** Before the game hands the diorama a battle, the user: "Let's do all the smaller things first then
  the link since it might affect the link." The three: the AI lost its anti-aircraft guns; nothing met a strike in
  the air; a formation on the march to a battle could not be fought.
- **Decision.**
  - *The AI's anti-aircraft guns.* While the enemy has a wing that still comes (and the weather lets it), a
    ball with the game's `aa` of 10 or more stands 2.5 behind its side's middle, out of the enemy's reach, in
    cover: its fire reaches what flies over its side's thickest from there. With no such wing it fights as
    before (a battle with no air is the same to the last digit). It is not made a gun: that is how a ball fires.
    The AI does not spread its balls out under a strike: a strike's fire is shared among those under it, so
    spreading saves nothing.
  - *Wings against wings.* When both sides' wings come over in an hour they meet before either bombs, by the
    game's rule (`airCombat.ts`): each aircraft its `aa` x `AIR_FIRE`, spread over the enemy's wings by their
    aircraft, over the target's defence and hit points; both sides' losses are of the aircraft that came, so
    neither fires first. The diorama's own figure: they fight for `AIR_FIGHT_HOURS` (4) each time. A fighter
    wing flies cover and does not bomb (in the game a wing has a mission; here its kind is its mission); it
    comes every eighth hour as the others do. A side's bombs are x (1 + `AIR_STRIKE` x (2s - 1)), s its share
    of the air power (aircraft x `aa`) that came: the game's factor, on this meeting's power and not a day's; a strike no one meets is x 1, where the game's, holding all the air,
    is x 1.25.
    `AIR_FIRE` and `AIR_STRIKE` are tested equal to the game's.
  - *A wing turns home once it is a quarter down in all*, by flak or in the air, and comes no more. ADR-1277
    called that the game's rule: the game's figure, but there a sortie turns home that loses a quarter in one
    hour's fight, and flies again. Here a wing has one count for the battle.
  - *Formations on the march.* A formation may have `arrives`, the hours until it comes (`infantry_div>24`).
    Its balls count for the scale from the start, so a ball means the same all battle and a side is never over
    40. At its hour it comes in at its side's edge and marches to its side's town or forming-up place, as a
    reserve does; a lander's comes in over its beach, at the org the landing has by then. Its men are its
    side's from then; it does not restore its side's org; it fires by its own org as it came. A battle that
    ends before its hour ends without it: it is in the result with `arrived` false, nothing lost, its org as
    it was, and `retreats` as its side's. A side with no ball left has lost, whatever is on the march.
- **Measured.** Two infantry divisions a side on the ridge, a town held, 6 battles each way unless said.
  The guns: in six meetings under two close-support groups their balls lost 0 to 17 in 100, where most were
  lost whole; the holder with four anti-aircraft elements under one group, 12 battles: 2,900 men to the bombs (3,400 before), 11 of 12 wings driven
  off, the town held 6 of 6. Close support on both sides: the wings wear each other down (38 aircraft each in 96
  fights) and all turn home; holder 5-1. The holder with a fighter group against close support: the strike wing
  driven home after one pass in every battle (58 men to the bombs in all, 54 aircraft lost to 4); holder 6-0.
  The attacker with an escort of fighters as well: the bombs fall again (3,200 men); attacker 4-2. One division
  with a second coming at hour 48 against two: lost 6 of 6; with two coming: won 6 of 6. 9 tests more, in a file
  of their own (`dioramaAir.test.ts`, 40 seconds).
- **Not done.** A fighter does not strafe, an escort is not fired on by the ground. Air superiority over days,
  and wings that fly when the other side's do not. A late formation's road: it comes at its own side's edge
  whichever way it marched. The AI does not wait for what is coming. Supply is its side's from the start, the
  late formations' counted.

## ADR-1277 · 2026-12-13 · accepted (the user's choice) · The diorama: anti-aircraft guns, and strikes from the air no one steers

- **Context.** The second and third parts of "Yes, start forces" (ADR-1276). The user, of the types to come: "if we
  have anti-air, I guess we also need to incorporate planes of sort, though probably not directly controllable."
- **Decision.**
  - *The anti-aircraft gun is a ball of its own* (`flak`: the field gun's carriage, two thin barrels laid high;
    `build_assets.py`), the game's `anti_air` with all its figures; every unit carries the game's `aa` (a rifle
    element 0.5, the gun 30). It forms up with the guns, has its key (5) and its place in God Mode. The game has
    no template with one, so a unit by itself may be named as a formation of one element (`anti_air*4`).
  - *Wings are the game's air formations* (`parseWings`, `?air=west:east`, `stats.ts --air`; either side's may be
    empty). They are not on the field and no one orders them, the player or the AI: every eighth hour from the
    eighth (`STRIKE_EVERY`, the diorama's own figure for the game's turnaround and the way out and back) a side's
    wings come over, where the ground can be seen (not in a battle fought by night, which is the whole battle's; not in fog or snow). They
    aim where the enemy's balls are thickest, those in contact counting double.
  - *The ground fires first, by the game's rule:* each enemy ball within `AA_REACH` (6) of the aim, its aa x
    strength / size x `AA_FIRE`, shared among the wings by their aircraft, over the aircraft's defence and hit
    points. A wing down a quarter of its aircraft (`BREAK_OFF`, the game's) turns home after that pass and comes
    no more.
  - *Then the bombs, by the game's rule:* each aircraft `STRIKE_FIRE` x its attack on the target / the target's
    hit points, shared among the balls within `STRIKE_RADIUS` (2.5), a quarter on one out of contact
    (`DISPERSED_STRIKE`), 1 / (1 + k) on one struck k times in the day (each 24 hours of the battle, not the clock's). The four game figures are tested
    equal to `airCombat.ts`'s.
  - *The diorama's own, and said to be:* bombs aimed under fire fall wide, 1 / (1 + the ground's fire /
    `FLAK_BLUNT` (12)): two anti-aircraft elements halve a strike. By the game's figures alone the guns took two
    or three aircraft of thirty in a battle and changed nothing on the ground (two divisions' losses some 5,400 a
    division either way); a gun the player fields has to do something he can see.
  - *The result carries the wings:* aircraft left and lost, the passes flown, whether it was driven off
    (`BattleResult.wings`); the end card lists the player's. The page draws a pass (aircraft over the aim from
    their own side, flak about them where any fell, the bombs' bursts) and says whose it was.
- **Measured.** A battle with no wings is the same to the last digit as before (five fingerprints). Two infantry
  divisions a side on the ridge, 12 battles (6 meeting, 6 with a town held), one close-support group over the
  attacker: 10,900 men to the bombs, 26 aircraft lost, no wing driven off; the attacker won all 12. The holder
  with four anti-aircraft elements: 3,400 men to the bombs, 92 aircraft lost, all 12 wings driven off, and the
  town held in 6 of 6 (the meetings still the attacker's). 96 tests. Pictures 28 and 29.
  Frames, 10 s on the ridge on a day the machine ran slow (a group battle's median frame 27.9 ms, where 16 was
  measured before): the page's own work a frame 12.2 ms for the groups, 16.0 ms for three divisions and a panzer
  division against three and the guns (54 balls), 16.0 ms the same with two groups of aircraft a side.
- **Not done.** Fighters: no air against air, no superiority, no wing that covers. Naval and strategic bombers
  strike as the others do. Rain does not ground a wing. The aircraft are one olive model with no nation's mark.
  The AI takes its anti-aircraft guns forward with the rifles (they are not guns to it), where they are often
  lost; it does not hide from the air. No strike falls once a battle is over, in a pursuit or after. A group over even forces decides the battle: that
  is the game's fire at the diorama's cadence, and is not tuned.

## ADR-1276 · 2026-12-13 · accepted (the user's choice) · The diorama: the game's forces, a result by formation, and no side that moves first

- **Context.** With a field for every terrain but ice, I proposed going from where a battle is fought to who fights
  it: "have the battle spec take each side's actual formations from the strategic game and turn them into balls",
  with anti-air and planes, and a result the game could apply. The user: "Yes, start forces". This is the first of
  three parts; the anti-air ball and the strikes from the air follow, each its own change.
- **Decision.**
  - *Forces are the game's formations* (`forces.ts`), in its own shape (`FORMATION_SCHEMA`, `ELEMENT_SCHEMA`): an
    id, a template, an org and a supply (0 to 1), and by unit its live men, guns or vehicles. `formationOf` makes one
    of a land template of `data/templates/land.json`; `parseForces` reads a line of them (`infantry_div*2+
    panzer_div@0.8/0.9%0.75`: how many, org/supply, share of strength), which the page takes as `?forces=west:east`
    and `stats.ts` as `--forces`. Every land unit of the game fields: its class gives its arm and so its ball (a
    cavalry or motorised element is a rifle ball with its own figures, a medium tank a tank ball).
  - *A ball stands for `scale` elements*, the same for both sides: the least whole number that keeps the larger
    side within `MAX_BALLS` (40). Balls are whole; what the rounding owes a side goes to the largest remainders, a
    unit with no ball yet first (a division's one anti-tank element is not rounded away). The page says the scale
    as the battle opens.
  - *With forces a battle is theirs:* the group, the attack's size by the kind of country and the reserve are not
    used (reinforcements on the march are not fought yet, as the design of ADR-1268 left them). A ball fires by
    its formation's org as it came (`lead`), beside its side's; a side's supply is its formations', by their men.
    With no forces a battle is fielded as before.
  - *The result is by formation* (`resultOf`: `formations`, `scale`, `final`): what each has left by unit, its men
    and those lost, its org (its own as it came × its side's at the end), whether it falls back (its side lost).
    A formation's unit loses the share its balls of that unit lost; one with no ball of a unit, the share its
    balls lost over all. `final` is false while the beaten are still on the field or a pursuit is on: the losses
    may grow until then. The page's end card lists the player's formations.
  - *No side moves first.* Two forces the same met on the ridge: the west won 10 of 12, on the desert 6 of 8. The
    balls moved, and were pushed apart, in the order they were made, the west's first, every step; whichever side
    was made first won (made the other way about: 2-6). Unseen before because the groups were small and mixed.
    The order now turns about each step (`steps`), for the moves and for the parting. With that, two enemies a
    third had pressed together could be left a hair into each other (0.13 of their footprints, the tests allow
    0.12), so the parting ends by parting any enemies still pressed.
- **Measured.** Two forces the same (two infantry divisions each), after: ridge 7-5, valley 9-3, forest 9-7,
  desert 8-8, tundra 8-8: 41-31 of 72 for the west, where the two fields measured before were 16-4. Three divisions
  and a panzer division against one: the west in all, in under 90 hours, losing some 300 men a division. The
  groups' town battles again, 12 a kind, holder to attacker (the engine changed for every battle): valley 7-5,
  ridge 7-5, forest 8-4, pass 8-4 (one by the limit), city 5-7, desert 6-6, tundra 6-6, marsh 7-5, coast 7-5.
  None retuned. 93 tests; the file takes some 13 minutes.
- **Not done.** Anti-air and planes (next). Forces' weather figures; frame time at 40 balls a side. The valley's
  9-3 is the most one-sided of the five and is not explained. The game does not call this yet.

## ADR-1275 · 2026-12-13 · accepted · The diorama: a landing on a coast, a set piece; what ADR-1274 left wrong

- **Context.** The coast was the last of the terrain pass the user said yes to (ADR-1274), and is not like the rest:
  every kind so far is the same for both sides (half the country is made and turned about), and the tests hold
  each to that. In the game (`src/sim/systems/amphibious.ts`, SPEC §5 "Landings") a landing comes ashore on a cell by
  the water at half its org (`LANDING_ORG` 0.5), recovers it as any formation, and marches on.
- **Decision.**
  - *The coast is a set piece* (`SET_PIECES`): a kind by name (`?map=coast`, the bar's list, `ALL_MAPS`), not among
    the fair kinds (`MAP_KINDS`, `MAP_NAMES`): a seed never picks it, and the tests that every kind mirrors and
    that each side wins a meeting do not run on it. It has its own.
  - *Its country* is made as the others are, and then the sea is let in along the western edge: the land falls to a
    flat beach (open sand, the game's plains) and under the water; nothing is painted, grown or built past the
    beach; five barges (a new model) lie at the shore. `turned`, it is the same country half about, its sea in the
    east: the sea is at the back of the side that lands, which is the one that comes on the town (`landingOf`), so
    the page turns it when the player holds the town. The fair kinds take no notice of `turned`.
  - *A landing fires as half its org at first:* `ashore` multiplies the landing side's org in its fire by
    `LANDING_ORG` (0.5, tested equal to the game's), rising to the whole over `LANDING_HOURS` (72; the diorama's
    own figure: its org does not otherwise recover). The page says so as the battle opens. A coast has no
    meeting: on the bar or by `?map=coast` the page makes it the player's landing.
  - *A beaten landing leaves by its boats.* A beaten side leaves by its own edge, and a landing's is under the sea:
    its balls stood on the beach for good, the battle over. One with no way to its edge now goes to the nearest
    place to it that it can reach, and is gone from there (`boats`). The fair kinds' beaten always have a way.
  - *The spec* gains `landing`: the coast whatever the terrain (the own field of plains and grassland with a
    village and no river; a stand-in for the rest), and a stance of attack where none is named. `?landing=1` with `?terrain=`.
  - *Put right from ADR-1274.* A place's climate, none named, is now its terrain's as the spec's own words said
    (dry for desert, cold for tundra and ice) whatever field stands in: a city on tundra lies under snow. And not
    said there: a bare seed's kind (`mapOfSeed`, each fair kind in turn) moved when three kinds were added, as it
    did for ADR-1272; every picture's scene names its kind, so none changed. The coast does not move it again.
- **Measured.** The eight kinds' fingerprints (seeds 1 to 3) are the same to the bit with this change and without.
  Landings, 12, holder to landing: 4-8 with 15 rifles, 3 anti-tank, 7 tanks, 4 guns; **6-6 with 14/3/7/4** (kept);
  7-5 with 14/3/6/4. In fog 6-6; in snow 3-9, the landing's (not mended). None ended by the limit, none given up
  unfought. Six landings in the tests, three from each sea: all ended, no one in the water, the beaten all gone. A median frame of 16 ms, 95 in
  100 within 24, 1,570 draw calls. In the page: the sea behind the player landing, and behind the AI when the
  player holds; a landing fought to its end and its card; the valley green again after the tundra. A climate's
  weather is tested as a rule (`inClimate`); the two dates looked at in the page were clear in any climate.
  The coast's seed is its own figure (`SET_SEED`), which more fair kinds will not move.
- **Not done.** The landing's own acts: boats that come in, a first wave and a second, fire from ships, the
  holder's works on the beach. The coast's ground by its terrain (a desert shore, a cliff). Rain, snow and night on the coast are not measured.

## ADR-1274 · 2026-12-13 · accepted · The diorama: dry, cold and wet country, and a place's town, climate and stance

- **Context.** ADR-1272 left desert, tundra, ice and marsh fought on stand-ins, and the spec with a terrain and a river
  alone. The user, to "the second terrain pass (desert, marsh, tundra, coast, plus town size and attack direction in
  the spec)": "Yes continue".
- **Decision.**
  - *Desert and tundra are ground of their own.* `TERRAIN_IDS` gains `desert` and `tundra` (codes 10 and 11, after
    `solid`: no code moves), read from `data/terrain.json` like the rest: the game's cost to cross them and its cover.
  - *Three kinds of country,* appended to `MAP_KINDS` (the first five's seeds do not move; their fingerprints of seeds
    1 to 3 are what they were). *Desert:* sand and dunes, rocks, no wood on the field or about it, a pool with palms
    (a new model) by it and by the houses. *Tundra:* a low ridge, firs and birches, bog in the hollows. *Marsh:* a
    quarter of the field bog, pools, the two roads the dry way. A `Shape` now also says its open ground, its marshes
    and ponds, whether forest frames it.
  - *A climate is a country's,* `temperate`, `dry` or `cold`: the ground's colours (one set of uniforms, shared by
    every material of the land, set when a country is made) and, in the cold, snow lying whatever the weather (the
    weather's snow or the climate's, whichever is more). Lying snow slows no one: the tundra's cost is its terrain's.
    A season's weather is put through the climate: no snow, fog or rain in the dry, no heat or rain in the cold.
  - *The spec* gains `town` (village, city, none), `climate` and `stance` (attack, defend, meeting), and a field says
    the climate and the battle the page is to set. A city on any ground is the city kind, and owns up to not being
    that ground's own (`exact: false`); a village on urban ground is the ridge, likewise; no town is not made, and
    says so. Stance is the page's `?battle=`: the field is not turned. Ice is fought on the tundra, not exact.
  - *The page says when it fights on a stand-in* (a banner, once). `?climate=` dresses any kind.
  - *The tests' required ground is by kind.* The first five keep their list word for word; a desert must have
    desert, hills, town and walls (it has no wood and no grass, by design), a tundra tundra in grassland's place, a
    marsh marsh in the hills' place. Nothing is asked less of the first five.
- **Measured.** A town held, 12 battles, holder to attacker, clear: desert 6-6 (15 rifles, 3 anti-tank, 7 tanks, 4
  guns), tundra 6-6 (14/3/7/4), marsh 7-5 (14/3/7/4; 15/3/6/4 gave 5-7). At the first five's size of 13/3/6/3 the holder
  won 12-0, 11-1 and 12-0: open ground gives an attack no cover. In their weathers: desert in heat 4-8, tundra in fog
  7-5 and snow 6-6, marsh in fog 9-3 and snow 7-5. None ended by the limit, none given up unfought. Meetings, west to
  east: desert 4-8, tundra 7-5, marsh 3-9 (a field that mirrors: the lean is the draws'). Frames: a median of 16 ms
  on each, 95 in 100 within 24, about 1,300 draw calls.
- **Not done.** The coast: a landing is not a field that mirrors, so it is a set piece outside the fair kinds, for
  its own change. Town size beyond village and city; a place with nothing built; ice's own field; a city's
  surroundings by its terrain; the field turned by where the attack comes from.

## ADR-1273 · 2026-12-13 · accepted (the user's choice) · The diorama: guns laid by what their side sees, and auto-battle by the ball

- **Context.** After ADR-1272 I asked whether to go on to more terrains or mend fog and snow's lean to a town's
  holder first. The user: "Let's fix the fog and snow first. Also, let's change default to auto-battle for each unit
  until player overrides that unit's orders."
- **Decision.**
  - *Why fog and snow favoured the holder.* On the river's valley, six town battles a weather, counting the men each
    arm hit: in clear weather the attack's guns hit 5,114 and the holder's 5,198; in fog 621 and 3,641. Short sight
    capped every weapon at 3 (fog) or 4.5 (snow), and only a gun carries farther than that: the holder's guns stand
    in the town and the attack walks into them, the attack's had to come up almost into contact to bear, and the AI
    keeps them back. The holder kept the town 6 of 6 in fog and 5 of 6 in snow, 3 of 6 in clear.
  - *A gun is laid by what its side sees* (`spotted`, `reachAt`): it reaches its whole range at an enemy that any
    of its side still on the field is within sight of, and no farther than sight at one that none is. No other arm
    is changed (none carries past sight). The AI weighs a gun's places by the same rule. Night is short sight by the
    same figure, so it is changed with them. Clear weather is untouched: everything is seen. The same six: fog 3 of
    6, snow 4 of 6, clear 3 of 6, the attack's guns hitting 5,380 in fog.
  - *Measured on all five* (a town held, 12 battles a kind, holder to attacker): the river's valley 6 to 6 in fog
    and 5 to 7 in snow (it was 6 to 0 and 5 to 1 of six); the ridge 5 to 7 and 4 to 8; forest 7 to 5 and 8 to 4;
    pass 4 to 8 and 3 to 9; city 7 to 5 and 9 to 3. One battle ended by the limit (the valley, fog), none given up
    unfought. Not tuned further: the attack's sizes are those of clear weather, and 12 battles do not tell 4 to 8
    from 6 to 6.
  - *Auto-battle by the ball.* A ball has `own`: the player has ordered it. The AI of its side gives it no order,
    does not end its move-attack, and leaves it out of a pursuit; the rest it orders as before. Any order of the
    player's (a march, a line, an attack, hold) takes the balls it is given to; "Auto" on the bar (U) hands the
    picked ones back, and ticking Auto-battle again hands back all. The AI's middle of its side, by which it paces
    its approach, is of the balls it orders: with half a side held by the player it had stopped 11 from where it
    formed up and waited there for good. So with Auto-battle ticked, as it is at the start, the player may pick and order under it,
    which the page did not allow before; unticked, the AI orders none, as before. The bar says how many of the
    picked are on the player's orders.
  - *What followed from it.* An attack is given up after `STALL_HOURS` without a shot, and a side is spent at the
    day's limit, only where the AI has the whole side (`aiAlone`): a player holding even one ball is not ended by
    the AI's rule. The end's card says Victory or Defeat once the player has given any order in the battle, and
    names the holder of the field when it gave none. The AI still calls up a holder's reserve while it has any ball
    to order.
- **Tests changed with the rule.** Two lines said no one reaches past sight at anything; they now say it of the
  enemy as the sides form up (no one sees it yet), and of a gun at night at what none of its side sees.
- **Not done.** Night is not measured. A ball in the player's hand looks like any other on the field (the bar
  tells them apart, nothing on the ball). Reinforcements come as the AI's. The lean's other half, an AI that sits on
  strong ground out of sight (ADR-1272), is as it was.
- **Evidence.** `dioramaBattle.test.ts`, three new (a gun's reach with and without a spotter, and no other arm past
  sight; a ball ordered is left alone, its march kept, and taken up again when handed back; an attack held by the
  player is not given up, the AI's own is). In the page, auto-battle on: tanks picked and marched north, "3 balls ·
  marching · your orders", they stayed there twenty seconds while the other thirteen went on to the river; "Auto"
  clicked, "3 balls · standing", and they rejoined.

## ADR-1272 · 2026-12-13 · accepted (the user's choice) · The diorama's field by where the battle is: a spec of the game's terrain, and a forest, a mountain pass and a city

- **Context.** Asked what next, the user named "building out map variety depending on where the battle might take
  place on the strategic map". I proposed one input that says where a battle is, the field made from it, and three
  terrains first (forest, mountain pass, city); the user: "Yes", and of the unit types to come, "if we have anti-air,
  I guess we also need to incorporate planes of sort, though probably not directly controllable" (noted for the step
  that brings the game's forces; nothing of it is made here).
- **Decision.**
  - *A spec* (`spec.ts`): the province's terrain, by the game's own twelve ids, and whether a river is in the way;
    `fieldOf` gives the kind of country and whether it is that terrain's own. Plains, grassland and hills: the ridge
    (the river's valley with a river, for the two open ones); forest, mountains and urban: the three new kinds.
    Desert, tundra, ice and marsh have none of their own yet and are fought on a stand-in, which `exact: false`
    says; so is a river over any terrain but the open two. The page takes it as `?terrain=forest&river=1`; `?map`
    still names a kind outright, and a seed with neither takes the five in turn.
  - *The game models no river crossing* (SPEC §5, "Not modelled"), so `river` is the diorama's own input until it
    does. Not in the spec yet, though I listed them to the user: a coast, the town's size or its absence, climate,
    which side attacks from where. Every kind still has a town, and the west is still the player.
  - *`terrain.ts` by features, not river-or-ridge.* A kind is a `Shape` (river, crest and its passes, forest, city,
    counts of hills, woods and rocks, pines, the height above which ground is mountains, crags). The river's valley
    and the ridge are as they were to the bit: a fingerprint of the ground, kinds, paint, trees, solids and props of
    four seeds each was taken before and matched after each change (a scratch check, not a test: it would pin
    floating-point sums across machines).
  - *Forest.* Woodland over the whole field but for clearings (one on each hill's top, six by the draws), where the
    sides form up, the two roads and the village. Over half its cells are the game's forest.
  - *Mountain pass.* The ridge's crest raised to 5.4 with crags on it and its two passes cut lower and narrower;
    ground above 1.9 is the game's mountains whatever its slope, and bare; ground above 3 is cliff, where no one
    goes. The cliff is the diorama's own: the game's data lets every arm on its mountains (tracks at five times the
    cost), and with that alone both AIs climbed the wall and fought on its top, tanks and guns at a height of 6,
    and in snow (seed 6) stood on its two slopes out of each other's sight and fired no shot: the gate's test of a
    snow battle fought to an end failed on it. With the cliff the way to the other side is a pass, the fight is at
    the passes, and that battle ends at hour 474. The cliff mends the one stall that was found; what made it is
    still in the AI: two sides on strong ground out of each other's sight, and neither closes.
  - *City.* Houses on a lattice across the field's middle, 4 by 12 on each side of an avenue, the two roads through
    it and a yard for one in eight; the church's square west of the avenue is the town, the mill's the other half's.
    It is central, not twinned, so a town held is held in the field's middle: the holder's prepared ground and the
    attack's march are both shorter than on the other four. Two new models from Blender, a cottage's ground with two
    storeys and three (`town-red`, `town-slate`), a cottage among them. Its streets are earth, not paved, and it is
    sparse for a city.
  - *An attack sized for each* (`ATTACK_GROUPS`), by the two AIs, 12 battles a kind, clear: forest 12 rifles, 3
    anti-tank, 6 tanks, 3 guns: held 7 to 5 (with 13 rifles 4 to 8; with 5 tanks 11 to 1: it is that sharp). Pass 17,
    3, 8, 5: held 6 to 6, the town taken in 6 (with the cliff 14, 3, 6, 3 was held 12 to 0, and 20, 4, 9, 6 only 2
    to 10 with one battle ended by the limit). City 13, 3, 6, 3: 4 to 8, the town taken in 7 (with 12 rifles 10 to
    2). Meetings 7 to 5 on forest and pass, 5 to 7 in the city. None of the sizes kept ended by the limit or was
    given up unfought, in clear weather. Each size was chosen and is reported on the same 12 battles, and one ball
    more or fewer turns the count over: these are not settled figures.
  - *Snow and fog on the three, measured and not tuned* (6 battles a kind, the sizes above). A town held: forest 5
    to 1 in both; pass 5 to 1 in fog and 4 to 2 in snow, one battle of each ended by the day's limit; city 3 to 3
    in fog, 4 to 2 in snow. Meetings: 3 to 3 on forest in both and on the pass in fog, 2 to 4 on the pass in snow
    and in the city in both. No attack given up unfought. So short sight leans to a holder here as behind the river
    (ADR-1271), less in the city, where the fight is at arm's length anyway.
  - *The city's crops* were first set where the west forms up (stooks stand in a line's way); they are short of it
    now, by the city's edge. The figures above are after that.
- **Not done.** Fog and snow are measured on the new fields and not balanced, night is not measured, and the
  holder's 6 to 0 behind a river (ADR-1271) is as it was: I told the user it was worth doing alongside and did not.
  The page does not say when a terrain is fought on a stand-in. No battle on the three was played by hand. Desert, tundra, ice, marsh, a
  coast. The city's houses are 2,500 draw calls where the other fields have 1,300 to 1,500.
- **Evidence.** `dioramaBattle.test.ts`: the tests of every kind now run on five, and four new (the spec; a forest
  mostly forest with a tank's way through; a pass a wall no one stands on, a tank's crossing in a pass on low ground; a city's
  streets passed by a tank and a gun, its middle the town). Frame, the same hour: forest 16.2 ms the median (1.58 M
  triangles), city 16.0, the river's valley 16.0 (the pass not measured since its crags). In the page: the three by
  `?terrain=`, their names on the bar (at a phone's width too); on the pass at hour 113 each side had forced a
  different pass and no one stood on the wall; a city held (`battle=defend`): its holder in the streets about the
  church, the fight there by hour 45. Pictures 21 to 23.

## ADR-1271 · 2026-12-13 · accepted (the user's list) · The diorama: the AI's stragglers, a height held, facing, night, orders shown, a battle given up and its result, rounder eyes, painted props

- **Context.** After ADR-1270 I offered six things and the user took them all: "Yes, do 1 through 6. I like the
  animations - I feel like the eyes have too much aliasing, i.e., not as round as the outer outline. Maybe we can add
  a little more detail to the prop textures, like trees and houses." The six: why one snow battle never finished;
  the light by the hour, and a night; a ball's order on the bar, and facing from a drawn line (flank fire "later":
  not made here); grenadiers renamed or redrawn to match the game's "Anti-tank guns"; the holder's AI on a height
  near its town; an "End battle" and a result for the game the page will be linked to.
- **Decision.**
  - *The battle that never finished (ADR-1270's "not understood") was the AI's fault, not snow's.* Late in it 22 of
    the attacker's 26 fired at no one. Four of them (three rifles gone round by a wood, a gun) were more than
    `APPROACH` from any enemy, so they were "on the approach": they march with their side, by a stride measured from
    the side's *middle* to the enemy's. The middle had arrived, the stride was nothing, and they stood for the
    rest of the battle. Now one so left behind, its side's middle up, is sent to the enemy by the whole way. That
    alone ends the battle (hour 270, the attack broken). Of the other eighteen the printout showed a rifle with a
    better place in its reach that it did not take, and tanks whose best place was taken by one of their own: not
    looked into further. `stats.ts` now counts apart the battles the day's limit ended and the attacks given up with
    no shot fired, so that "none unended" cannot hide this again: none of either, in clear weather, and in fog and
    snow for a town (6 a kind, the river). There the holder wins 6 to 0 and 5 to 1 by the attack's breaking, fought
    out: short sight favours prepared ground that much.
  - *A height held.* In the first two hours a town's holder under the AI sends its guns, its anti-tank and one
    rifle in three to the best height within its prepared ground (`WORKS_REACH`) that is 0.35 or more above where
    they stand; the rest wait in the town as before. No one leaves the prepared ground, so no one gives up its
    cover, and no one goes more than 1.5 out before the town toward the enemy: without that the ridge's holder, its
    guns the first thing the attack met, won 3 of 12 where it had won 6.
  - *Facing.* The balls of a line drawn face the way the line faces when they come to it (`Element.face`), and
    turn where they stand if they are on it already; a plain march has none, and a move-attack keeps its facing
    through its halts to fire. It changes no fire: flank fire is not made.
  - *Night.* A battle begun from 21:00 to 04:59 is by night: no one fires farther than 4 (`NIGHT_SIGHT`; the
    weather's limit where that is less), and it is lit by a blue moon under a dark sky; one begun from 05:00 to 06:59
    or 19:00 to 20:59 has a low red sun and no rule. By the hour it begins at: a battle is minutes long. The seed
    still draws an hour of daylight, so night comes only when the hour is named (`?hour=`), as the game will.
  - *Orders shown.* The bar says what the picked are about: "16 balls · move-attack", or by count where they differ
    (attacking, move-attack, marching, firing, standing).
  - *The game's name.* The ball in the red beret is "Anti-tank guns", the game's own name for the unit; "Grenadiers"
    is gone from the page. Its look is kept (the user asked for it in ADR-1270): the launcher is its gun. Renamed,
    not redrawn: a towed gun would be the artillery's picture twice.
  - *A battle given up, and its result.* "End battle" on the bar (`concede`): the player's side falls back at the
    hour's turn as one that broke, and a town it held is lost. `resultOf` says what a battle came to (winner,
    reason, hours, the town, by side its men and by unit the balls fielded, knocked out, off the field, left; the
    pursuit); the card shows a line of it for each side, and the page's hook gives it whole. This is what a game
    that pauses and asks for a battle will read; the link itself is not made.
  - *Eyes.* It was the model, not the screen: an eye was a sphere of 12 sides and its line followed it. 28 now.
    And its line was a shell about it sunk in the ball, seen as a crescent on one side and nothing on the other: now
    a dark eye a little larger under the white one, an even ring from any side. Looked at twice the size of the
    user's picture, before and after.
  - *Props.* No picture is loaded and no triangle added for it: the shader paints tiles on a roof (courses by
    height, each piece set over the joints of the row below, each its own shade), masonry on stone, weathering on
    plaster, boards on timber, furrows on bark, lichen on rock, and clumps of leaf on a crown; each fades where its
    marks would be finer than the screen's dots. And in the models: a cottage has a timber frame, a ridge, a chimney
    pot, a door in stone with a step and a knob, windows with frame, sill, panes and shutters; the church a clock,
    louvres, buttresses, glass and a cross.
- **Why.** The user's list. The straggler is fixed where it was wrong rather than left to the limit, which would
  have scored a won attack as given up. Facing without flank fire because the user took the offer as made, and
  flank fire is a rule the AI would have to play and the groups be sized for again.
- **Consequences.** `dioramaBattle.test.ts`: 37 passed, 5 new (one left behind is sent on, which the AI before
  fails; a line's facing, through a move-attack's halt too; night; a battle given up and its result; the holder's
  height). Between the AIs in clear
  weather, 12 battles a kind, on the rules as they are: meeting 6 to 6 on the river and on the ridge; a town held,
  its holder 7 and the attacker 5 on the river (the town lost in 5), 6 and 6 on the ridge (lost in 4); none
  unended, none ended by the limit. The groups stay at 34 and 25. In fog and snow (6 a kind, the river, with the
  straggler mended but before the height and the night): none ended by the limit; the holder still won 6 to 0 and
  5 to 1, and why is still not looked into. Night was not fought in numbers: one battle by night to its end, in the
  tests. A frame on the Intel UHD at 1280 by 800, detail 1: 34.7 ms, and 34.7 ms for the commit before it measured
  in the same quarter of an hour (the machine was slower than at ADR-1270's 20.8), and 34.7 ms with nothing painted
  (`?paint=0`): what was added costs nothing the measure shows. Triangles 907 to 1,002 thousand, draw calls 1,181
  to 1,298 (the eyes, the houses' parts and their materials).

## ADR-1270 · 2026-12-13 · accepted (the user's list) · The diorama: a clock in real time, weather, a pursuit, a stand to the end, a line drawn, auto-battle first

- **Context.** After ADR-1269 the user: "Let's change the clock so it's real time (when linked to the game it should
  start on the day and hour). Let's add weather effects (fog/rain/heat/snow) that will debuff some of the troops.
  Let's add an option to victory like in Total War where you can try to run down the retreating army before they
  leave the map (only for player side). Let's make auto-battle default. If defending a town, the defender should be
  forced to fight to the death/lose the town"; "is it possible to make grenadiers look different than infantry? When
  troops are selected, right-drag should show final formation and adjust that instead of panning camera".
- **Decision.** All in the diorama's own files.
  - *The clock* shows a day and a time of day to the second and runs in real time: at 1× a second of the page is a
    second of the battle's day (2× and 4× run it faster). It begins on the day and hour the address names
    (`?date=1940-05-10&hour=6`, what the game would hand it: ADR-1268's link), else on a day of 1938 to 1945 and an
    hour of the daylight by the seed. The rules still count SPEC §5.2's hours (`battle.ts` is untouched by it): one
    is `1 / HOURS_PER_SECOND` (two thirds of a second) on the clock, one constant in `main.ts`, and every time the
    page tells (the end's, the reserve's) is the clock's. A battle of two hundred of the rules' hours is some two
    minutes of an afternoon. The light does not follow the hour yet.
  - *Weather* (the diorama's own: the game has a stream for it and no rule): clear, fog, rain, heat, snow, on
    `Battle.weather` (`rules.ts`, `WEATHER`), named in the address (`?weather=`) or on the bar, else by the seed among
    what the day's season brings. Clear changes nothing. Fog: no weapon reaches past 3 (the guns, 6.5, all but
    blind; rifles lose nothing). Rain: mud, a march at 0.9 on foot, 0.6 for guns, 0.7 on tracks, and shells 15% less.
    Heat: men on foot march at 0.8 and fire 10% less. Snow: a march at 0.75 on foot, 0.6 for guns, 0.85 on tracks,
    and no reach past 4.5. The height adds no reach past what is seen, and the AI weighs places by the reach the
    weather leaves (`reachOf`), its guns keeping no farther off than they can see. Seen (`weather.ts`): each kind's
    light, sky and haze; rain as one draw of streaks and snow as one of flakes about the place looked at, fewer at
    less detail; under snow the country lies white.
  - *A town held is fought to the end.* Its holder no longer breaks with its org: the battle ends when the attacker
    breaks, when the holder has no ball left, or when the town is lost (the attacker alone within 3 of it for 6
    hours), which now ends the battle at once (`reason: 'town'`) and sends what is left of the holder off the field.
    This replaces ADR-1269's town that changed hands and could be retaken (the supply cut, the org lost by the hour:
    `CUT_SUPPLY`, `TOWN_ORG` are gone). A holder's org still falls with its losses and its fire with it. One end
    more, for a fight neither can finish (rifles that will not close with the tanks left in a town): an AI's attack
    in which no one has fired for 120 hours (80 seconds of the clock) is given up, and the holder has won. A
    player's attack is the player's to end.
  - *A battle between the AIs always ends.* Fog showed what the guns had hidden: two sides worn down to rifles on
    either bank of a river, out of each other's reach, neither breaking. An AI side that holds no town closes on
    the enemy's middle again when no one has fired for 24 hours (`LULL`); and a battle between AIs not over by hour
    900 (ten minutes of the clock) is ended: an AI's attack on a town is given up, and of two AIs met the one with
    the smaller share of its men left falls back. Neither touches a side the player commands.
  - *A pursuit* (`pursue`, `endPursuit`): when the player's side has won and the beaten still have balls on the field,
    the end's card offers "Run them down". The battle then goes on for the winner alone: its balls take orders
    again, fire on the move with no halt to make ready, march at 1.5 times their pace, and their fire at those who
    run tells 2.5 times; the beaten only run (1.7 times their pace: it is the tanks that catch men on foot). It ends
    when none of the beaten is left on the field or the player calls it off, and the card says what it cost them.
    A battle the player has won stands still from two hours after its end until the player chooses ("Run them
    down" or "Let them go"): at 4× the beaten would be off the field before the card was read.
    The enemy's AI makes none: a beaten player is let go. Under auto-battle the AI runs them down for the player
    once the player chooses it. Without one, nothing is changed: no shot after the end.
  - *A line drawn.* With balls picked, a drag of the right button draws the line they are to form, from its left end
    to its right (so they face away from the hand that draws left to right), a ring shown where each would stand as
    it is drawn; let go, they march there (a move-attack; Ctrl: a march). As wide as drawn: more ranks where it is
    short, files opened up to 2.5 times their gap where it is long; guns behind. Esc lets go of it. A right click is
    still the order of ADR-1269; with nothing picked the right drag still slides the view (as W A S D and the small
    map do). `lineSlots` is the one sum for what is shown and what is ordered.
  - *Auto-battle first.* The page opens with the AI giving the player's orders (`?auto=0`, or the box, for the
    player's own hand); the bar says so.
  - *The grenadier* is told from a rifleman at the camera's resting distance: a red beret for the steel helmet, a
    launcher's fat tube for the rifle, stick grenades at its belt (`grenadier.glb`, rebuilt). The game's unit is
    still `anti_tank` ("Anti-tank guns": towed guns in its words, one element to an infantry division's 24 of rifles).
  - *What comes for a town*, sized again for a holder that does not break: 34 over the river (17 infantry, 3
    grenadiers, 8 tanks, 6 guns; it was 31), 25 over the ridge (13, 3, 6, 3; it was 22), against 16 and their
    reserve of 5.
- **Consequences.** `dioramaBattle.test.ts`: the test of a town that fell and could be retaken is now of a town whose
  loss ends the battle (the rule it tested is gone); new: a holder that stands at no org, weather's reach, pace and
  fire, a battle to an end in each weather, a pursuit and its absence, a line drawn; 32 in all. Between the AIs
  (`tools/diorama/stats.ts`, 12 battles a kind, clear): meeting 6 to 6 on the river and on the ridge; a town held, its
  holder 5 and the attacker 7 on the river, 6 and 6 on the ridge, the town itself lost in 6 and 5 of the 12 (once in
  96 before); none unended. With the old groups the holder that could not break won 20 of 24 and 22 of 24; with 37
  and 27 it lost 8 of 11 and 12 of 12: a gun more or less still swings it. In weather, on the final rules, fog and
  snow alone were fought (6 a kind): none unended, and a holder behind a river won 6 to 0 in fog and 5 to 1 in snow
  (the attacker's guns cannot see to shell it, by guess: not looked into). Rain and heat were fought on the river
  alone and before the lull and the limit (3 to 3 each, none unended). One battle is ended by the limit alone and
  not understood (explained and mended in ADR-1271: the AI left four of the attack behind): snow, the river, seed 3, the town held by the east, where 23 attackers still fired at 4 rifles at
  hour 1200 and did not finish them; the limit now scores it as the attack given up. A
  frame on the Intel UHD at 1280 by 800: 20.8 ms in clear weather, in rain and in snow.

## ADR-1269 · 2026-12-13 · accepted (the user's list) · The diorama's battle: grenadiers, height, a town held, the player's hand, God Mode

- **Context.** With the field of ADR-1268 the user's list stood: "Infantry probably shouldn't try to fight tanks
  directly, unless we can give them some kind of grenadiers"; "Terrain (height/cover) should definitely have an
  advantage"; "Defenders should definitely have a supply advantage. At least defenders should be able to call
  reinforcements"; "we should also be able to drag select, and then right-click move-attack, or if right-click on enemy
  troop then attack that specific troop"; "There should be a God Mode to add troops to either side".
- **Decision.** All in the diorama's own files; the game's figures where it has them, the diorama's own where it has
  none (`rules.ts` says which).
  - *Groups.* A side fields 16 balls (8 infantry, 2 grenadiers, 3 light tanks, 3 guns). One way in for every ball
    (`addElement`): the deployment, a reserve, God Mode.
  - *Grenadiers* are the game's `anti_tank` (soft 4, hard 18, piercing 45, reach 1.5 km), drawn as the diorama's own:
    a rifleman with stick grenades in its helmet's band and a long anti-tank rifle (`grenadier.glb`). On foot in the
    front rank, not a gun.
  - *Rifles and armour.* A ball of the infantry arm does not fire of its own accord at armour it cannot pierce
    (`preys`): it picks no such target, a move-attack does not halt for one, and the AI's rifles keep out of a tank's
    reach in the open. The player can still set them on one (the game's halved fire).
  - *Height* (the diorama's own; the game has none): fire is multiplied by 1 + 0.25 a unit of height the shooter
    stands above its target, between 0.85 and 1.3, and reaches 0.6 farther a unit above, up to 1.5.
  - *A town held* (`?battle=defend|attack`, or the bar's choice; a meeting of two like groups stays the first): one
    side forms up about its town and the other comes for it. The holder is in full supply; the attacker's supply
    falls from 1 on its own line to 0.4 at the town, and fire is the game's 0.5 + 0.5 × supply. The holder's balls
    standing still within 7 of the town are in prepared ground: fire at them is divided by 1.35 (the game models no
    entrenchment, SPEC §5.2). From hour 12 the holder can call up a reserve once (3 infantry, a grenadier, a tank),
    which comes on at its edge and marches to the town. The attacker alone in the town for 6 hours takes it: the
    supply is then the attacker's, the old holder is at half, and loses 0.03 org an hour until it has it back.
  - *What comes for the town* is sized by the kind of country so that the two AIs win about as often as each
    other: 31 balls over the river, 22 over the ridge (24 battles a kind, `tools/diorama/stats.ts`: the holder 11-13
    on the river, 12-12 on the ridge; meeting battles 11-13 and 13-11). A gun more or less swings it far: the guns
    do most of the harm. The AI of a holder stays in its works; that of an attacker is drawn on to the town; on the
    approach no ball goes more than 6 ahead of its side's middle (the tanks had run on to meet the enemy alone).
    Of the tanks knocked out in 16 meeting battles the grenadiers had 53 of 113.
  - *The player's hand.* The left button picks: a click a ball, a drag a box, Shift adds, a double click all of a
    kind, Ctrl+A all. The right button orders: on the ground a move-attack (each ball halts to fire at what it comes
    on and goes on when none is left in its reach; with Ctrl a march that stops for nothing), on an enemy an attack
    on that one. A finger's tap does both. The camera roams: W A S D or the arrows or a right drag slide it, Q and E
    or a middle drag (or Alt and a left drag) turn it, the wheel zooms, C goes home, a press on the small map goes
    there.
  - *God Mode* (a brass switch, G): a side and a kind of troops are chosen, and each click on the ground sets one
    down there, for either side, while the battle runs or stands.
- **Consequences.** A battle is longer (some 130 to 220 hours between the AIs) and its test file takes over a minute.
  The supply, the works and the reserve are the diorama's stand-ins for what the game would hand it (ADR-1268's
  door): the game's own supply and its own reinforcements replace them then. Between the AIs the town itself is
  almost never taken (once in 96 battles): a holder is beaten by its losses, not by losing the town.

## ADR-1268 · 2026-12-12 · accepted (the user's decisions) · The diorama is a standalone battle on `main`, with a gate of its own; where it is headed

- **Context.** Shown ADR-1266's field, the user asked how it works in the game, for maps of Total War's scale, and for
  more of a battle (grenadiers, height, the defender's supply and reinforcements, drag-select and right-click orders, a
  God Mode). Asked what it is to become, the user decided: "A standalone mode first for sure"; the ground is to be
  generated, not authored ("we should procedurally generate the terrain now not hand-author"); and "Let's move to main
  branch if it's really standalone, but until it's linked back to the actual game, can we avoid running pins/gates for
  the main game for this development?", then "Yes, go ahead" to the gate below and to a commit on `main`.
- **Decision.**
  - *Standalone, on `main`.* The diorama stays a page of its own (`/diorama.html`), linked from nowhere in the game. It
    is committed to `main` and deployed with it; the branch `prototypes/threejs-diorama` was never pushed.
  - *Its gate.* A change of the diorama's own files alone (`src/app/diorama/`, `tools/diorama/`,
    `tests/unit/diorama*.test.ts`, `diorama.html`), with documents or none, runs the typecheck, the lint, the diorama's
    unit tests and the build (`tools/gate/check.ts`, `DIORAMA`, `dioramaOnly`; `gate.test.ts`). Nothing of the game
    imports those files and they feed the sim nothing, so the game's unit tests, its browser specs and the pin of seed
    99 cannot be moved by them. A change that touches anything else is gated as before. The rule goes when the game
    opens the diorama.
  - *The first commit* is not the diorama's alone (`three` in `package.json` and the lock file, the page in
    `vite.config.ts`, the gate's rule), and the whole unit stage it calls for is red on this machine at HEAD in three
    files (BLOCKERS). With the user's leave it was proved by hand: typecheck, lint, the diorama's tests, `gate.test.ts`,
    `specRefs.test.ts` and the tests that read the disk, the pin of seed 99, the build.
  - *The ground is generated in the page* from a seed and a kind of country, at the scale asked for; Blender keeps
    the props (balls, trees, houses, a church, a mill, a bridge, a rock). Done the same day (`terrain.ts`): a field
    sixty across and forty deep; `meadow` (a river with two bridges and three fords, a village at a bridge on each
    side) and `ridge` (a long ridge with two passes); hills, woods, marsh, ponds, fields and farms by the seed; half
    of it worked out and the other half that half turned about, so a field is fair to the bit. The baked maps of
    ADR-1266 and their figures are gone. The AI marches its side toward the enemy by the whole way (a bridge, a
    pass) until one is within 9, and then thinks as before; a march goes half as fast again (0.6 a battle hour at
    4 km/h). Of 30 battles between the two AIs on each of four fields: 14-16, 17-13, 14-16, 15-15.
  - *The door from the game, when it comes* (the user's design): the game pauses; the battle of the formation picked
    is handed over (its formations, strengths, supply, ground, who defends) and fought with the kinds of unit the
    diorama has; a ball stands for several elements; the result alone goes back, as one command (losses by formation,
    org, who retreats), and the game resumes. Only the battles the player chooses are fought so. Reinforcements on the
    march are left out for now. A battle fought by hand may do better than one resolved by the sim: accepted.
- **Consequences.** The diorama is public at the Pages address under `/diorama.html`. Work on it alone no longer waits
  on the game's suites, and a mistake in the list of its files would let a change of the game through with less proof:
  `gate.test.ts` holds the list to prefixes that are the diorama's and nothing else's.

## ADR-1267 · 2026-12-12 · accepted (the user's request, measured) · What the diorama draws goes by the view, not by the field's size

- **Context.** The user asked for a field of Total War's scale. ADR-1266's page drew every tuft and tree of the field
  each frame: 34.5 ms a frame at 1280 by 800 on this machine's Intel UHD (29 a second), 1.12 million triangles, of
  which the shadows' pass cost some 14 ms and the grass 13.5 ms. A field nine times the area could not be drawn so.
- **Decision.** Grass and flowers are rings of a repeating pattern about where the camera looks, placed and coloured
  in the shader from pictures of the ground's height, paint and tread (`nature.ts`, `landView.ts`). Trees stand in
  groves 24 across, culled by the view, each in a plainer form (`Far` in its GLB) past 54 from the eye. The shadows'
  picture is fitted to what is looked at and snapped to its own grain. The see-through windows are the twelve balls
  nearest the eye. A ball smaller than 11 pixels in radius is drawn without its dark line. The ball, tuft and tree
  models have fewer faces. The page has three levels of detail (shadow picture, share of grass, pixel ratio) and
  picks one by its own frames (`?detail=` fixes it).
- **Consequences.** The same scene: 14 ms a frame at detail 1 (what the page settles on here), 27.6 ms at detail 2.
  A view taller than wide has its home behind the player's line (`cameraRig.ts`). `shots.ts --frames` measures.

## ADR-1266 · 2026-12-12 · proposed (the user's request) · The diorama is fought over open country, not a board of tiles

- **Context.** Shown ADR-1265's board of raised tiles, the user said: "This is not bad, but let's not do it on a field
  with squares like a board game - it needs to be free terrain like a Total War game. And even though it has an animated
  look, the field should look realistic like Breath of the Wild". Those two are named for a kind of field and a kind of
  look: nothing of either is copied, and every model and shader here is our own.
- **Decision.** The tiles and the plinth go. The field is one piece of country, twenty across and fourteen deep, with no
  line on it; a ball is at a point and marches to a point; the balls stay cartoons (toon bands, a dark line round each)
  and the country is drawn without a line, soft, as a landscape.
  - *The land.* `build_assets.py` makes a map from fields of numbers in Blender (its numpy): a height at every crossing
    of a grid 0.25 apart over the field and four more about it, then wider and wider out to hills and mountains 118
    away; what is painted on it (bare earth, crop, woodland floor, wet) as four weights in the vertex colour; the
    ground's kind at each crossing, in the game's classes with two of the diorama's own (`crossing`, a ford, and `solid`,
    where nothing stands). It writes the same figures twice: `land-<name>.glb`, which the page draws (the ground, the
    village, a bridge, a mill whose sails turn), and `land-<name>.json`, by which the battle is fought (heights to
    sixteen bits, kinds, the bridge's deck, the trees, the trunks and rocks in the way, where each side forms up), and
    reads the GLB back against them. Two maps: `meadow` (a river, a stone bridge, two fords, a village on both banks)
    and `ridge` (a ridge with a saddle, a hamlet in it, two ponds). Trees (oak, pine, birch, bush), a tuft of grass and
    a flower are models of their own, set by the page.
  - *A fair field.* A map is the same turned half about its middle, to the lump: its noise is made even
    (`Noise.even`), every tree and stook has its twin, and the generator stops if the kinds or the heights are not.
    One bank has the church and the other the mill; the mill stands in a walled yard of exactly the church's ground.
    Before that the church's nave gave its side three places under cover at the hamlet's edge that the other side had
    not, and the other side won 18 battles of 20 on `ridge`; with the ground alike, 100 battles of AI against AI go
    57 to 43 on `meadow` and 53 to 47 on `ridge`.
  - *Rules* (`battle.ts`, `land.ts`, `rules.ts`). SPEC §5.2's fire and losses as ADR-1265 has them. A ball has a
    footprint (0.36, 0.52, 0.46 for a rifleman, a tank, a gun) and a reach; it marches by a way found over a grid of
    points 0.5 apart (Dijkstra, the way then pulled straight), at the pace of the ground under it, and goes round
    ground it cannot enter. Water is closed but at a ford (slow, no cover) and on the bridge. Footprints of enemies do
    not meet; two of one side brush by each other on the march (0.6 of their footprints) and part where they stand; a
    way is not laid through a trunk, a rock or three stooks in a row; a march that makes no way for an hour passes
    through its own side, and after another halts. A player's march sets its balls in line across the way they go,
    rifles and tanks in front, guns behind.
  - *The AI* (`ai.ts`). Each hour a ball weighs the points it can reach in ten hours and goes to the best: to where it
    bears, in cover, with its side. It stops on no bridge and in no ford, and counts the points an enemy stands on as
    closed: balls sent through an enemy on the bridge marched on the spot and did not fire.
  - *The picture* (`nature.ts`, `landView.ts`). The land's colour is mixed in the shader from the paint, the slope and
    the height (grass, earth, crop, rock, sand, snow far off); 18,460 tufts of grass, instanced, take the colour of the
    ground under them, blow in a wind that comes over in gusts, and lie flat about a ball; flowers in drifts; trees
    that sway; water whose colour is its depth, with foam at the bank; a sky dome, clouds that drift and their shadows
    on the ground; the far land into haze. What stands between the eye and a ball opens in a round window on the ball
    (`ENV.seen`). The camera stays above the ground and looks at a point on it (`cameraRig.ts`); a click finds the
    ground by marching the ray down the heights. The sun is low in the west-south-west (246° round, 35° up) and the
    sky's light strong (1.9 and 1.25): at the viewer's shoulder (231°, 43°) it lit the field flat, and from the side
    the shadows show the lie of the ground (`?sun=` tries another).
- **Consequences.** The GLBs are 3.28 MB (the two maps 2.5 MB of it). A frame is about 555 draw calls and 1.1 million
  triangles with the shadow's pass; this machine's Intel UHD drew one in 34.5 ms at 1280 by 800
  (the median of the firefight of seed 7 on `meadow`, by `npm run diorama:shots -- --frames 6`; an earlier 21 ms here
  was read in the app's browser pane at another size and was wrong: ADR-1267 has what was done about it). The tiled board is not kept: ADR-1265's tiles, plinth
  and `terrain.ts` are gone, its balls, flags, clips, HUD and effects stay. A ball does not climb: a hill is its kind of
  ground (cover, a slower march), not a height that carries farther. A march still stalls now and then: a ball on the
  march no farther on than an hour before in 249 ball-hours of those 200 battles (some 0.04%), not traced further.
- Tests: `dioramaBattle.test.ts`: each map the same turned half about (kinds, heights, obstacles, the march's grid for
  each arm); the sides formed up as each other turned about; eight battles of AI against AI a map fought to an end
  within 1,200 hours with no ball off the field, on ground it cannot enter or on an enemy, and each side winning some;
  the same battle for the same seed; the beaten side off by its own edge; a march in line that arrives, one into the
  river that ends on the bank, one over it that never wades deep water; an attack that fires at the enemy named; a
  halt. `npm run diorama:shots`: nine scenes with no error on the page (`docs/evidence/diorama/`). By hand in the
  app's browser, with real clicks: a ball picked, sent to a place on the ground, set on an enemy; the clock at 4; the
  end's panel; Rematch.

## ADR-1265 · 2026-12-12 · proposed (the user's request) · A battle diorama in Three.js on its own page, its models made in Blender

- **Context.** The user asked, on a branch `prototypes/threejs-diorama`: "build a playable Three.js prototype of a Warism
  battle. Make it look like a cartoon-style battle scene with animated Countryballs, raised terrain tiles, and a floating
  camera. Use a Python script to generate and export the terrain pieces and character models as GLB files using Blender.
  Run the prototype in a browser, check that it works, and capture screenshots to refine the framing and lighting." The
  game draws its map flat with its own WebGL2 renderer; nothing in it is three-dimensional.
- **Decision.** A prototype beside the game, as the benchmarks are: its own page `diorama.html` (a third input of the
  build), its code in `src/app/diorama/`, `three` a devDependency in that page's bundle alone.
  - *Models.* `tools/diorama/build_assets.py` makes every piece from code in Blender (bmesh primitives, flat named
    materials, no texture) and exports one GLB a piece to `src/app/diorama/models/`, with a `manifest.json` of what the
    page must know of each: nine terrain tiles (the game's classes), a plinth, a flagpole, a cloud, and three countryballs
    (a rifleman, a tank, a field gun) with six clips each (Idle, March, Fire, Hit, Die, Cheer), baked a key a frame into
    one action a clip. The dark line round a part is a shell of the mesh turned inside out. `npm run diorama:assets` runs
    it; the GLBs are kept in the repo (1.07 MB), so that the page builds with no Blender about.
  - *Rules.* `battle.ts` is SPEC §5.2's battle on a board of thirteen tiles by nine: the game's own figures from
    `data/units/land.json`, `data/terrain.json` and `data/combat.json`, the sim's constants restated by name (`src/app`
    may not import the sim). Its own: a weapon's reach in tiles, no fire on the march, a volley of three hours' fire at
    once that lands when its shot does; a ball is out when it has lost a quarter of its men (the formation's rule on the
    element), and its formation, which counts it lost with all its men, stands twice as long as one on the map
    (`GROUP_LOSS_TO_BREAK`): at the game's own figures a battle ended with every ball standing. The town has a quarter on
    each bank: with it on one, that side won 22 of 30. `ai.ts` gives the enemy's orders, and the player's on Auto-battle.
  - *The page.* Toon materials by the GLB's material names, the flag of the 1938 world's nation on a ball by the game's
    rasteriser, turned to the camera as the game's ball shows its flag; a tile instanced by model; a camera that sways
    and leans to the fight; orders by click (pick, march, attack, hold), a clock at 1, 2 and 4 times, a rematch on the
    same ground or a new one. `window.__diorama` steps and reads the battle for a check or a picture.
- **Consequences.** Merged to `main`, the build would publish `/diorama.html` beside the game. The page's words are
  English alone (`strings.ts`): the names of nations, units and ground are the game's. `npm run diorama:shots` takes its
  pictures in the machine's own Edge or Chrome on the GPU.
- Tests: none of its own yet. Typecheck, lint and the build take it in; `npm run diorama:shots` ran eight scenes with no
  error on the page.
- The board of tiles gave way to open country the same day, before a commit: ADR-1266 (the balls, their clips, the
  flags, the HUD and the page's place in the build stand as here).

## ADR-1264 · 2026-12-12 · proposed (the user's request) · A touch screen's tap on another nation opens its menu while one is played

- **Context.** On a touch screen there is no right click: the nation menu (war, peace, alliance) was reached by the bar's
  Diplomacy toggle and then a tap (PLAN 7.175d), and a plain tap on another nation opened its panel. The user asked: "for
  Warism, let's change it on mobile/iPad so that if you have control of a country, then default click on a different
  country is the diplomacy menu (instead of the nation panel)."
- **Decision.** `MapView.tapMenu`, asked where a click that gives no order and picks no formation would select the
  nation of its ground: with `tapOpensMenu` (`src/app/player.ts`), that is a touch screen as the drawing has it
  (`MapView.touchScreen`, ADR-1262: an iPad with a trackpad or a mouse too), a nation played, and the ground another
  nation's, the nation's menu opens there in place of its panel. The menu so opened has "Country details" first
  (`nation-menu-details`), which selects the nation and opens its panel. Orders, a formation under the tap, God tools,
  the editor and an enemy pointer go first as before. The Diplomacy toggle stays: it still opens the menu where the tap
  would give an order. Not with God Mode on (its tools act on the panel's nation), nor on the time-lapse; the played
  nation's own ground and the sea select as before.
- **Consequences.** Another nation's panel is one tap further on a touch screen while a nation is played. A desk is
  unchanged.
- Tests: `tapMenu.test.ts` (`tapOpensMenu`).

## ADR-1263 · 2026-12-12 · proposed (the user's request) · The played nation's end screen offers Restart and Main menu

- **Context.** The screen at the played nation's end (R336b, ADR-1232) offered to watch on or to play a nation alive; the
  title screen was reached only through Settings. The user asked: "If the country you're playing as dies in Warism, in the
  dialog box, let's have options for restart/main menu too."
- **Decision.** A second row of two buttons. (1) Restart (`nation-ended-restart`): this game again from its start, paused,
  with the nation that ended taken (`?play=`), by `restartUrl` (`src/app/gameUrl.ts`): the scenario, the seed and the
  options of the game (the start's own options where it was a replay's year played free), the replay's year and mode,
  or `load=scenario` for a game started from a scenario file (still staged). Never `continue`, which would load the
  autosave of the game just ended; the autosave is not written first. `?play=` also takes a nation's id where the
  scenario has no tags (the random world, the toy world: `playedOf`). (2) Main menu (`nation-ended-menu`): as Settings'
  Main menu, the autosave written and the title screen opened, with no question (the screen is itself the question).
- **Consequences.** A nation that did not exist at the start (formed later in the game) is not found by the restart's
  first stats: the game starts with no nation played, as a `?play=` of a nation not alive. A continued game started from
  a replay's year has no year in its URL (`continueUrl`): its restart is the replay from 1938 with its second seed.
- Tests: `gameUrl.test.ts` (`restartUrl`, `playedOf`). The spec `nationEnded1938` is not edited unrun (ADR-87): no browser
  runs here.

## ADR-1262 · 2026-12-12 · proposed (the user's choice) · An iPad draws as a phone with a trackpad or a mouse attached

- **Context.** The phone's measures (ADR-1152's 2 px GPU canvas and the frame not kept, ADR-1243's 30 a second, ADR-1251's
  wider box under a finger, ADR-1258's 3 glyphs a frame) were taken where `(hover: none) and (pointer: coarse)` matched.
  An iPad with a Magic Keyboard's trackpad or a mouse matches neither (its main pointer is fine and hovers), so it drew
  as a desk. Asked, the user said: "iPad performance is basically same as iPhone, so let's make that change."
- **Decision.** `drawsAsPhone()` (`src/ui/usePhone.ts`): the touch query, or `isIPad()` (R299b: iPadOS Safari's
  "Macintosh" with touch points). `MapView.touchScreen` is it. The music's phone voicing (R298, `sound.ts`) is a speaker's
  matter and stays on the touch query.
- **Consequences.** A Mac and a Windows laptop with a touch screen and a trackpad still draw as a desk.
- Tests: `isIPad.test.ts` (`drawsAsPhone`). Typecheck, lint, the related unit tests and the build run here; no browser and
  no iPad.

## ADR-1261 · 2026-12-12 · proposed (the user's choice) · Heroes on their own places, whatever is there

- **Context.** With ADR-1260 open the user asked: "Why do the heroes have to move at all?" A hero's marker at T1 stepped
  over, under or beside the markers it would cover (ROADMAP R34g, R291), eased at 6 px a frame (R131); its counter at T0
  stepped a height down or up clear of another hero's (R8, R14, R152), beside a panel over it (R34e) and inside the
  screen's edge. Each moved it from its unit as the map moved. Offered to keep them on their units, with what is under a
  hero hidden and a tap there opening the hero, the user chose to: "Keep heroes on their units".
- **Decision.** (1) A hero's marker is drawn on its place (and its stack's offset, PLAN 2.7s2), over the others; its
  order's line and march arrow start there. `heroClear`, `heroBeside`, `HERO_REACH` and `HeroLifts` go. (2) A hero's
  counter is drawn on its place: no step, no panel's side (`clearOf` goes, and the page's panels are no longer read
  for it), no clamp to the screen's edge. One whose box is over a hero counter of its nation placed before it is folded
  into it ("+n"); over another nation's it is drawn over it. In a pinch the groups are kept (ADR-1260). (3) A click opens
  the formations drawn under it in turn (`idsAt`): the top's first, then those under it, round; for hero counters the
  round's place is kept with the panel closed (R14). A marker or counter under a hero is reached by a second click.
- **Consequences.** Under a hero the others' markers and counters are hidden; a hero under a panel is hidden by it; two
  heroes' counters near each other overlap. The specs of what goes are removed: `heroesClear1938` (R34e),
  `heroStack1938` (R34g: no marker under Bismarck at Kiel) and `heroCountersRest1938` (R338: the counters' lifts).
  `MapView.heroLifts` stays as `animating(): false` for three specs that wait on it (`heroOrderLine1938`,
  `heroLooks1938`, `heroNear1938`): an edited spec is not committed unrun (ADR-87), and no browser runs here.
- Tests: `counterHeroPinch.test.ts` (a hero counter on its place over another nation's, and at the screen's edge;
  `idsAt`). Typecheck, lint, the related unit tests and the build run here; no browser and no phone.

## ADR-1260 · 2026-12-12 · proposed (the user's choice and report) · The name atlas in pages, its glyphs got before any is drawn; heroes kept on their places in a pinch

- **Context.** The user's `?perf=1` on an iPhone after ADR-1258, at T0 over France: frames 28 ms apart on average,
  three slow ones of 72 to 79 ms after 4 to 8 glyphs made, of which the code drawing them took 1 ms at most (`glyph ms`
  0.1 to 1). The atlas was one canvas of 2048 px a side, 16 MB, and a glyph was made between the pieces drawn from it:
  a browser sends a canvas changed since its last draw to the GPU again, so the atlas went once a glyph. Offered to
  split it, the user chose to. The user also saw the heroes leave their places in a pinch and float to new ones after
  the lift; the others' counters and markers do not: a hero's marker at T1 went after its clear place among the others
  at 6 px a frame as they moved under the fingers, and its counter at T0 was grouped anew each frame, stepping up and
  down and folding in and out.
- **Decision.** (1) The atlas is `ATLAS_PAGES` (8) canvases of 2048 by `PAGE_PX` (256), made as the shelves reach
  them; no glyph's box crosses from a page to the next, and a glyph taller than a page is drawn as text, as one wider
  than the atlas was. A restart wipes every page. (2) A frame gets every glyph of its names, then draws every piece: a
  page goes to the GPU once a frame. An atlas that starts again in the frame first draws the pieces got from it.
  (3) While fingers pinch, a hero's marker keeps the lift of the frame before (`HeroLifts.held`), carried with its
  formation, and the hero counters keep the last frame's groups and steps (`holdLevel`), a hero new to them placed as
  any; after the lift each eases to where it stands, as before. (4) A hero counter's offset from its place is eased in
  units of its size: a zoom that grows it carries the offset at once.
- **Consequences.** A frame that makes 3 glyphs sends a page or two of 2 MB, once, not the atlas of 16 MB three times.
  A page's foot is left empty under its last shelf: some 10 % of the atlas at far zoom's sizes. A hero's marker that
  would stand clear elsewhere at the pinch's end stays over the others until the lift, and moves then.
- Tests: `nationLabelLayout.test.ts` (pages, the order of a frame's draws, a restart in a frame; the fill and restart
  tests on pages); `heroLifts.test.ts` (held in a pinch, a lift in units; removed with `HeroLifts` by ADR-1261);
  `counterHeroPinch.test.ts` (on their places as a zoom grows them, groups kept in a pinch). Typecheck, lint, the related unit tests and the build run here; no
  browser and no phone.

## ADR-1259 · 2026-12-12 · proposed (the user's request) · The director's switch is brass while on, as God Mode

- **Context.** The director's switch (ROADMAP R142) is a camera drawn in the bar, on at the start of Watch and Random
  chaos (R278), but it looked the same on as off: only `aria-pressed` told them apart. The user asked to see it as a
  toggle when it is on, yellow like God Mode.
- **Decision.** `.bar-director.active` takes the God Mode toggle's lit look: the brass plate and dark ink (the camera
  is drawn in `currentColor`), with the phone's older lit rule beside it. No word is added: the bars' cover at
  1600 x 900 stays as it was (ADR-1086, ADR-1122).
- **Consequences.** A game that starts with the director on shows the camera lit at once; a wheel, press or camera key
  that takes the camera back turns it plain.
- Tests: none new (a look alone; `starts.spec.ts` and `director1938.spec.ts` already hold `aria-pressed`, which the
  class follows). Typecheck, lint and the build run here; no browser.

## ADR-1258 · 2026-12-12 · proposed (the user's choice and numbers) · A phone makes 3 new name glyphs a frame, and the slow frames show their main-thread ms

- **Context.** The user's `?perf=1` on an iPhone after ADR-1257, at T0 near Peiping: the four slow frames kept (72,
  105, 152 and 209 ms) each followed 8 to 24 name glyphs made (with 2 counter balls, a snapshot or a pinch's lift
  beside some). In the window of the 209 ms frame the city layer, which draws the glyphs into the atlas, took 2 ms at
  most: the frame's code is quick, and the phone draws the glyphs after it, some 7 to 9 ms each. Making them ahead
  (ADR-1257) does not reach the sizes asked for after a pinch's lift or the names coming into view. Offered to make
  fewer a frame on a phone and to time them, the user chose it.
- **Decision.** (1) On a touch screen a frame makes `PHONE_GLYPHS_A_FRAME` (3) new glyphs, not 8; past them a glyph of
  another size stands in as before (ADR-1255). A glyph with nothing to stand in is still made at once. (2) The atlas
  keeps the main-thread ms spent making glyphs, and a slow frame's notes give them as `glyph ms`, to a tenth.
- **Consequences.** A step of a zoom costs a phone some 25 ms of glyphs a frame for a few more frames, not one frame
  of 70 to 100, and a name's letters stay soft (a stand-in scaled) a few frames longer. `glyph ms` beside a long gap
  tells the main thread's part from the phone's: small, and the next step is in how the atlas is drawn (its clip and
  stroke, or the GPU sending it again), not in the code.
- Tests: `nationLabelLayout.test.ts` (3 a frame with `perFrame`, the ms kept); `perfMeter.test.ts` (a time noted shows
  its number). Typecheck, lint, the related unit tests and the build run here; no browser and no phone.

## ADR-1257 · 2026-12-12 · proposed (the user's choice and numbers) · Name glyphs made ahead in the frames the view does not draw

- **Context.** The user's `?perf=1` on an iPhone after ADR-1256, at T0 over Tibet and China: zooming is pretty good;
  the four slow frames kept (65, 87, 135 and 185 ms) each followed name glyphs made, 7 to 22 of them (one with a
  pinch's lift and 9 counter balls, one with a snapshot). Offered to make the glyphs ahead, the user chose it.
- **Decision.** A frame the view does not draw (the map idle, or a phone's paced frame owed to the next, ADR-1243) makes
  `GLYPHS_AHEAD` (1) glyph of the names last drawn at the ladder's sizes a step above and below theirs, then two, the
  larger first, unless a finger is down. The list is made again only when the names or their sizes change. Glyphs are
  made ahead while the atlas's shelves are under `AHEAD_FILL` (70 %) of it, and never where one would start the atlas
  again. `?perf=1` notes them as `ahead`.
- **Consequences.** Measured in Node on the 1938 start at a DPR of 2 (a phone's, ADR-1152) over zooms of 1,500 to 4,000
  and 5,000 to 10,000 m/px, a level at a time with 2 s still between: frames that made 7 or more glyphs, after the
  first level, 3 to 0 and 12 to 0 over Asia, 48 to 21 and 51 to 29 at far zoom over Europe and Italy, 19 to 2 and 31
  to 13 near; no restart. A still map spends some ms a frame on glyphs for a few seconds after it stops; a running
  game's frames between its paced draws do too. The first frame drawn after sends the atlas to the GPU once.
- Tests: `nationLabelLayout.test.ts` (the sizes made ahead, one a call, and a zoom a step in and two out making none;
  the same names laid out again asking for nothing; under AHEAD_FILL and no restart). Typecheck, lint, the related unit
  tests and the build run here; no browser and no phone.

## ADR-1256 · 2026-12-12 · proposed (the user's report) · Counters on whole device pixels on a phone; slow frames listed with their cause

- **Context.** After ADR-1255 the user: zooming on an iPhone is much better, with a little stutter now and then. The
  counters' balls are drawn once into canvases of their own and copied (PLAN 7.181), one for each flag, tint, look,
  size, device scale and place off the device pixel, a quarter of a pixel each way: up to 16 canvases a flag, each made
  anew as a pan or a zoom moves a counter across a pixel. The timings on screen (`?perf=1`, ADR-1252) gave a second's
  means and worsts, which hide a stutter of one frame, and said nothing of what that frame did.
- **Decision.** (1) At a device scale of 2 or more (a phone's screen) a counter's ball is copied onto the whole device
  pixel, half a device px from where it would be drawn at most (a sixth of a CSS px at 3): one canvas a flag. Under 2
  the quarter pixels stay. The sorties' balls keep theirs. (2) The timings keep the last `SLOW_KEPT` (4) gaps between
  frames of `SLOW_MS` (60) ms or more, each with what was noted since the frame before: name glyphs and counter balls
  made, snapshots taken in, a pinch's lift. They show under the window's numbers.
- **Consequences.** A pan on a phone makes a counter's ball once for each flag on screen, not up to 16 times; the balls
  can sit up to a sixth of a CSS px from their place, which a 3x screen does not show. The next phone report names the
  work before each stutter. The glyph code's notes said ADR-1254 for ADR-1255; corrected.
- Tests: `ball2dCache.test.ts` (one ball a flag across 25 places at a scale of 3, each within half a device px; a ball
  for each quarter place at 1); `perfMeter.test.ts` (the slow gaps, their notes and the last four kept). Typecheck,
  lint, the related unit tests and the build run here; no browser and no phone.

## ADR-1255 · 2026-12-12 · proposed (the user's report and numbers) · Nation-name glyphs: their own boxes, 4 sizes an octave, 8 made a frame

- **Context.** The user's sweep with `all again` (ADR-1254) on an iPhone at T0: everything drawn while panning came to
  16.8 ms between frames once the first seconds had gone by; the user: it still lags when zooming, and after a change
  of zoom. Panning does not change the names' sizes; a zoom does. Each name's glyphs are drawn once into a 2048 px
  atlas at each size of a ladder (8 an octave, the nearest), each in its nation's ink, each in a box of 1.3 em by 1.5
  whatever the letter. Measured in Node on this machine over a zoom of 1,500 to 4,000 m/px and back on a 390 × 844 view
  at a DPR of 2 (the 1938 start, over Europe and over Italy): some 45 new glyphs of up to 64 px at each step of the
  zoom, in one frame; the atlas held about 90 of them, started again 3 to 6 times in 20 steps and made every letter
  anew each time: 779 and 1,202 glyphs made where 347 and 431 were wanted. On a phone each is stroked and filled as
  text at up to 128 device px, and the atlas is sent to the GPU again after.
- **Decision.** (1) A glyph's box is its own, from `measureText`'s bounds, with its edge and a px round it; its point
  in the box is kept and the piece drawn about it (a box of a capital as before where it cannot be measured). (2) The
  ladder has 4 sizes an octave, and the size drawn is the one at or above the size asked for: the bitmap is only scaled
  down, by 19 % at most. (3) A frame makes `GLYPHS_A_FRAME` (8) glyphs; past them, the glyph made at the nearest other
  size stands in, scaled to the size asked for, and the frames after make the rest (a glyph with none to stand in is
  made at once). A held size (ADR-1244) counts an octave of the ladder to the hundredth its sizes are written in.
- **Consequences.** Over the same zoom: 214 and 324 glyphs made, no restart, at most 8 to 16 in a frame (16 where
  names come into view with nothing to stand in), nothing made going back over sizes already seen. A name's letters
  can be a little soft for a few frames after a change of zoom (a stand-in scaled) and are a little lighter on the GPU
  (scaled down up to 19 %). The ladder's test now asks for a size at or above the one asked for and within a step.
- Tests: `nationLabelLayout.test.ts` (the ladder; a measured glyph's box and point; 104 glyphs of 64 px in the atlas
  without a restart; the frame's glyphs and the stand-ins; the pinch's held size). Typecheck, lint, the related unit
  tests and the build run here; no browser and no phone.

## ADR-1254 · 2026-12-12 · proposed (the user's numbers) · The sweep draws everything once more at its end

- **Context** (the user's `?perf=sweep` on an iPhone at T0, paused, just after the page opened): all drawn 144.6 ms
  between frames on the mean (628 at worst, 14 frames); no map 27.9 (514, 72); no names 16.9 (35, 119); no units 20.4
  (217, 98); no cities 17.0 (35, 118); nothing 16.6 (19, 121). Leaving out any one part gave a frame every 17 to 28 ms,
  so no one part is the cost; only the first step was slow, and its two seconds were the first panning after the page
  opened. The sweep cannot tell that start from the whole frame.
- **Decision.** A seventh step, `all again`, draws everything for two more seconds at the end.
- **Consequences.** If `all again` is fast, the slow frames at far zoom are the first seconds of panning after the page
  opens (or after something else that starts work, to be found next), not the drawing of a frame; if it is as slow as
  the first step, it is the whole frame together. Without the parameter nothing changes.
- Tests: `perfMeter.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser and no phone.

## ADR-1253 · 2026-12-12 · proposed (the user's numbers) · The timings' sweep: a part of the frame left undrawn at a time

- **Context** (the user's `?perf=1` on an iPhone at T0, 2,343 m/px, paused): the frames came 101 ms apart on the mean,
  626 at worst, while the parts timed came to some 6 ms (WebGL 0.4, names 0.3, units 2.5, cities 1.7, a snapshot 1.0).
  The rest is work done after the frame's code: Safari keeps a 2D canvas's commands and draws them at the composite,
  and the GPU draws the map after it is told to. Which part it is cannot be read from those numbers.
- **Decision.** `?perf=sweep` (`PerfSweep`): while the map is panned or zoomed, the view leaves out one part at a time,
  for two seconds of moving frames each: all drawn; no WebGL map and sprites; no nation names; no units' layer
  (counters, markers, tags, effects, flags); no city canvas (its dots, its names and the nation names on it, which then
  keep what they last showed); nothing. Each step's mean and worst gap and its frames are shown. A gap counts only
  between two frames the camera moved for, so the pauses between strokes do not. The part whose absence shortens the
  gaps is the one to make cheaper.
- **Consequences.** Without the parameter nothing changes. With it, the map is drawn wrong for some ten seconds of
  panning by design, and is whole again once the sweep is done.
- Tests: `perfMeter.test.ts` (the steps in turn, their gaps, a frame that did not move). Typecheck, lint, the related
  unit tests and the build run here; no browser and no phone.

## ADR-1252 · 2026-12-12 · proposed (the user's report) · The city layer skips cities off the view; a finger at T0 keeps its box; the timings on screen

- **Context** (the user, after ADR-1251: close in a pan and a zoom are fine; at far zoom, and zooming out to it, they
  still lag). Read from the code and timed in Node on this machine, not on a phone. (1) `layoutCityLabels` asked the
  dot and name states of all 5,757 cities of the 1938 start in every frame, and worked out each one's place on screen
  only after: some 3 ms a frame at every zoom here on a 390 × 844 view, 0.2 to 2 ms once the cities off the view are
  skipped first. (2) At T0 the box asks for no elements and no fire (PLAN 7.21c1), but a finger kept it only while it
  held the view (ADR-1251): a zoom out at T0 outgrew it every half a level, a pan there crosses a continent in a few
  strokes, and each new box brought a whole snapshot under the fingers. (3) A phone's slow frame cannot be timed from
  here: the GPU's share, the canvas's and the snapshots' are not known.
- **Decision.** (1) A city with no copy within the view's margins is skipped before its states are asked
  (`layoutCityLabels`): what is placed is as before, and such a city lost its state at the frame's end already
  (`SwitchBank.end`). (2) `fingerKeepsBox`: a finger keeps a box of T0 while the zoom stays at T0, and otherwise as
  `subscriptionHolds`. A zoom in to T1 asks again, its markers want the elements. After the lift the box is the
  view's. (3) `?perf=1` puts the view's timings in a corner of the screen (`PerfMeter`): for each second the mean and
  the worst ms of the gap between drawn frames, the WebGL passes (their CPU side), the names' layout, the units, the
  city layer and the snapshots taken in, the zoom, and how many snapshots and new boxes came. Without the parameter
  nothing is timed.
- **Consequences.** A spatial event (a nuclear burst's, a wreck's) outside a T0 box kept by a finger is not sent while
  the finger stays down. The worker's state is not touched (invariant I4). The meter adds a few `performance.now()`
  calls a frame where asked for, and a box over the map that takes no touches.
- Tests: `cities.test.ts` (a city off the view is not asked about; what is placed is as before), `subscription.test.ts`
  (a finger at T0), `perfMeter.test.ts`. Typecheck, lint, the related unit tests and the build run here; no browser and
  no phone.

## ADR-1251 · 2026-12-12 · proposed (the user's report) · A finger on the map keeps the view's box while it holds the view

- **Context** (the user, after ADR-1250: much better, but the first split second of a zoom or a pan often stutters).
  The view sent the worker a new box whenever its key changed (`viewSubscription`), and the key's step is a 16th to a
  32nd of the box's half-size: on a phone 390 CSS px wide, some 8 to 15 px. So a gesture's first frames asked anew, the
  worker answered with a whole snapshot (`forceSend`), and the view took it in under the fingers (`MapView.apply`: the
  formations copied, the palette, the flags' atlas, the sprites' and the elements' buffers to the GPU, the interface's
  listener) and drew its next frame from new formations. A pan then asked again every tenth of a second. Read from the
  code, not timed: there is no browser here, and no phone.
- **Decision.** On a touch screen the box is the view and half of it more each way (`TOUCH_SUBSCRIPTION_PAD`, 2; a
  phone's box so is about a desk view's, 780 × 1,688 CSS px against 1,600 × 900). While a finger is on the map
  (`CameraController.touching`) the box in hand is kept as long as it holds the view padded as a desk asks
  (SUBSCRIPTION_PAD) at the same tier (`subscriptionHolds`): a pan of some three eighths of the view each way, and a
  zoom in within a tier, ask for nothing. A tier crossed, or the view near the box's edge, asks as before (at most every
  PINCH_SUB_MS in a pinch), with the larger box. After the lift the key decides again: the box is the view's at rest,
  with the map still.
- **Consequences.** A phone's snapshots carry the elements (from T1) of a box about 2.5 times the area it asked for
  before. A desk's view is as it was. The worker's state is not touched (invariant I4).
- Tests: `subscription.test.ts` (the touch box; kept through a third of the view, not half; what is sent then holds a
  desk's box of the view; a zoom in within the tier; tiers; the seam of a looping map). Typecheck, lint, the related unit
  tests and the build run here; no browser and no phone.

## ADR-1250 · 2026-12-12 · proposed (the user's report) · A pinch in makes no larger letter of a nation's name

- **Context** (the user, after ADR-1249: a pinch from far out in to T1, the Low Countries filling a phone, stutters a
  lot). Since ADR-1248 the names of a pinch's first frame are carried with the camera, each glyph's size scaled with
  the zoom, no longer capped at MAX_PX by a layout. From the world in to T1 that is some twenty times: names of 10 to
  20 px grew to letters of hundreds. `heldLadderPx` held a size within an octave and then made the glyphs anew at the
  ladder's size: a few letters of 256 or 512 px at a DPR of 2 filled the 2048 px atlas, which began again each frame
  and went to the GPU whole each time, and one too large for it (`GlyphSprites.get` null) sent the frame to the names
  drawn as text, each letter outlined anew. Zooming out shrinks the letters, and cost nothing like it.
- **Decision.** In a pinch a name's ladder size is never raised (`heldLadderPx`): growing, its bitmaps of the pinch's
  first frame are scaled, soft until the lift; shrinking, a new size past the octave as before. And a letter wholly off
  the canvas is not drawn (`drawAsSprites`), most of a name grown past the view's edges. The frame after the lift lays
  the names out at their own sizes, MAX_PX at most.
- Tests: `nationLabelLayout.test.ts` (a name grown twenty times makes no glyph and starts no atlas; its letters off
  the canvas are not drawn; `heldLadderPx` never larger). Typecheck, lint, the related unit tests and the build run
  here; no browser and no phone.

## ADR-1249 · 2026-12-12 · proposed (the user's report) · A pinch's frames: the city dots and names, the capitals' flags and the formations' tags stay as they are

- **Context** (the user, after ADR-1248: city dots and names still seem drawn and changed in a pinch). Every layer of
  a frame was gone through. The map's own pass (borders, coasts, relief, the occupied hatch) and the ground's scatter
  blend with the zoom and pop nothing. What still came, went or moved under the fingers: (1) each city's dot and name
  comes in and goes out at its own zoom (`dotMaxMPerPx`, `nameMaxMPerPx`), and a name moves to another side of its
  dot when a counter, a marker or a flag comes to stand on it, which in a pinch they do as the zoom moves them apart
  or together; (2) the capitals' flags as a layer come in at FLAG_MIN_SCALE, and each rises over a counter or is left
  out as the counters move under it; (3) at T2 and T3 the formations' tags are laid out each frame: one comes in,
  goes out, turns short (BATTLE_TAG_M) or moves to another side.
- **Decision.** While fingers pinch: (1) a city's dot and name the layer knows (`SwitchState.known`) keep their state
  on or off whatever the zoom, and a name shown keeps its place by its dot though something stands on it, and is not
  laid among obstacles (none are gathered); a city new to the layer, come in at the view's edge, is placed by the
  zoom, as a pan places it; (2) the flags' layer keeps its state, and each flag its rise and whether it shows; (3) the
  tags of the pinch's first frame move with their formations (`followTags`: the offset from the middle of its
  elements in the view kept, its side, size, text and line kept); none comes in; one whose formation has left the
  view goes with it. The frame after the lift asks the zoom again, and lays the tags out.
- Tests: `cities.test.ts` (the hold of known dots and names, a name kept under a counter), `tags.test.ts`
  (`followTags`), `timing.test.ts` (`known`). Typecheck, lint, the related unit tests and the build run here; no
  browser and no phone.

## ADR-1248 · 2026-12-11 · proposed (the user's report) · A pinch's frames: no unit or nation name comes or goes under the fingers

- **Context** (the user, after ADR-1247: units still show and hide during a pinch in and out, and the nations' names
  pop in and out). What still changed under the fingers: (1) a snapshot in a pinch (one a game hour) can give a
  counter a new key, a formation crossing into another cluster's cell, and `heldFolds` then gave up and the frame
  folded every counter afresh at the pinch's zoom; (2) a pinch out stepped the clustering level at once two levels or
  more away (ADR-1245); (3) the counters of nations at peace fade in and out with the zoom between 12,000 and 8,000
  m/px (ROADMAP R108); (4) the names were laid out each frame, and one came in as the zoom made room for it, went
  out as a larger one grew into it, or moved along its curve.
- **Decision.** While fingers pinch: (1) `heldFolds` places a counter new since in the place of the counter of its
  nation it stands on (the fold's heir), or folds it into a counter shown within HELD_FOLD_PX, or shows it; those
  folded into a counter that has gone fold into the first of them; it gives up only with no last frame; (2) the
  clustering level is kept in or out, however far; (3) the quiet counters keep the opacity of the pinch's first frame;
  (4) the names laid out at its first frame are carried to the camera (`movedNationLabels`: each glyph moved, its
  size scaled), with no layout. The frame after the lift lays out, folds, splits and fades for its zoom.
- **Consequences.** A pinch moves and scales what was on the screen when it began, as a picture; what the new zoom
  shows comes in, with its fades, once the fingers lift. A long pinch out crowds the counters and the names until then.
  Not measured on a phone.

## ADR-1247 · 2026-12-11 · proposed (the user's report) · A pinch's frames: the counters keep their folds until the fingers lift

- **Context** (the user, after ADR-1246: the counters still come apart during a smooth pinch in). The clustering level
  was held (ADR-1245, ADR-1246), but the declutter was not: each frame of a pinch is a new zoom, the fold's hold is a
  memory of one zoom (PLAN 3.5i) and was dropped, and the counters were folded afresh; as a pinch in spreads them,
  each frame let out of its neighbour a counter that now had room, with its fade (FOLD_MS).
- **Decision.** While `CounterLayer.holdLevel` (fingers pinching), `fold` keeps the last frame's folds (`heldFolds`:
  each counter folded into the one it was folded into, each shown one shown, the totals those of the strengths now);
  a frame whose counters are not all those of the last, or whose fold target has gone, folds afresh. A frame of kept
  folds leaves no hold of its zoom, so the frame after the lift folds as a step to that zoom (with its rounds).
- **Consequences.** A pinch in shows the same counters, further apart, until the lift; one out lets them overlap until
  then. Once the fingers lift the counters are those of a view opened at that zoom. Not measured on a phone.

## ADR-1246 · 2026-12-11 · proposed (the user's question) · A pinch's frames: the handovers between counters, markers and sprites wait for the fingers to lift

- **Context** (the user, after ADR-1245: a pinch still stutters, and new units appear while zooming in). Within a pinch
  three changes still put new units on the screen: the T0 → T1 handover at 2000 m/px (the markers of every formation
  in view come in over FADE_MS, the first frame stacking them all, 3.4 ms here, and both layers drawn through the fade),
  the T1 → T2 morph at 300 m/px (the boxes shrinking into the sprites over MORPH_MS), and a pinch in two levels or more
  past the counters' clustering level, which ADR-1245 stepped at once to a level short (a re-cluster, counters popping
  in mid-pinch). From close to very close (T2 ↔ T3) the user finds a pinch smooth.
- **Decision.** While fingers pinch: (1) `TierHandover.share` / `linear`'s `hold` keeps the layer shown or fading in,
  at whatever zoom, for the T0 ↔ T1 handover and the T1 ↔ T2 morph (a fade under way runs on); not the T2 ↔ T3 one;
  (2) a pinch in keeps the counters' level whole however far (ADR-1245's step stays for a pinch out, so held counters
  do not heap up); (3) the arrows go with the counters where they are the layer held inside T1. Once the fingers
  lift, the zoom's layer and level come in with their usual fade and split.
- **Consequences.** A pinch's frames draw one unit layer and change none: no first frame of stacking, no cross-fade, no
  re-cluster under the fingers. A pinch from the world's zoom into a region shows the counters until the lift, and one
  out from T1 the markers. The nations at peace still fade in by the zoom between 12,000 and 8,000 m/px (ROADMAP R108,
  a fade of alpha, not a new layout). Not measured on a phone.

## ADR-1245 · 2026-12-11 · proposed (the user's question) · A pinch's frames: the counters' splits and merges and the markers' stacks wait for the fingers to lift

- **Context** (the user, after ADR-1244: a pinch is better, but it stutters where the units merge and split; from close
  to very close it is smooth). Measured here on the 1938 start (1,467 formations, a Linux container's CPU, not a
  phone): at T1 the markers' stacking and parting (`stackMarkers`, `nudgeApart`) were 3.4 ms of every frame's 4 (1.0
  and 1.9 alone), and a pinch changes both each frame; at T0 a change of the clustering level builds clusters at two
  levels for a 250 ms split or merge with its fades, and the counters' frames were 1.2 ms (p95 2.3, at most 7).
- **Decision.** While fingers pinch: (1) `CounterLayer.holdLevel` keeps the clustering level, and a split or merge
  waits for the lift, animated then; a pinch two or more levels away steps the level at once, unanimated, to one short
  of the zoom's, so the lift has one step to animate and the counters never stand for a level far from the zoom;
  (2) `MarkerStacks.frame(…, hold)` keeps the last frame's stacks (`heldStacks`: a marker new to the view, or whose lead
  has gone, alone) and the boxes' places, with no stacking or parting.
- **Consequences.** Here a pinch's marker frames went from 3.4 ms (p95 6.1) to 0.7 (p95 1.6), and its counter frames
  from 1.2 (p95 2.3) to 0.5 (p95 1.4). During a pinch markers may stand on each other or a stack stay shut where the
  zoom has room; they fade and ease to their places once the fingers lift. Not measured on a phone.

## ADR-1244 · 2026-12-11 · proposed (the user's question) · A pinch's frames: the names' sizes held, the counters' fold settled over the frames, the view's box sent less often

- **Context** (the user: on his phone a zoom is slow and a pan is not; read from the code, not measured on a phone).
  A pan and a pinch both draw every frame, but three things cost a pinch alone: (1) the nation names' glyph atlas is
  keyed on the ladder size (8 steps an octave, ADR-408), so each step a pinch passed drew every letter of every name in
  view anew, in each nation's ink, into a 2048 px atlas (the zoom's last long task on a desktop, ADR-414 g); (2) a frame
  whose scale changed folded the counters of every formation on the map up to five times (STEP_ROUNDS, PLAN 2.7l),
  for both counter layers, and in a pinch every frame is such a step; (3) each change of the view's box at most every
  100 ms had the worker send a snapshot at once, and a pinch changes all four corners.
- **Decision.** While two fingers pinch (`CameraController.pinching`): (1) each name keeps the ladder size it was last
  drawn at while the size asked for is within an octave of it (`heldLadderPx`), its bitmaps scaled; the sizes are let
  go when the fingers lift and the next frame draws at the ladder again; (2) `CounterLayer.settleSteps` is off: one fold
  a frame, settled by the frames after; (3) the box goes to the worker at most every PINCH_SUB_MS (300).
- **Consequences.** The names are a little soft during a pinch past half an octave, sharp on the frame after it. The
  counters at rest after a pinch are those of a view opened at that zoom (`counters.test.ts`); during it, a counter can
  fold a frame or two later than it would on a step. A wheel, a key or a flight is as before. Not measured on a phone.

## ADR-1243 · 2026-12-11 · proposed (the user's decision) · A phone's frames: the interface by the day, the game's motion some 30 a second, the 2D canvases at 2 px

- **Context** (the user: the game runs sluggishly on his iPhone; read from the code, not measured on a phone). Three
  things ran on the main thread whatever the map's size: (1) the interface's root (`App.tsx`) read the game's hour
  (`hud.tick`: the date, the track's line, a formation's notice, the actions' day), so every panel and bar was drawn
  again at each snapshot, 24 times a second at the default speed and up to the browser's frame rate at the fastest;
  (2) with the game running a snapshot comes within 1.5 ticks of every frame, so `MapView.frameAt` drew every frame,
  the map and its two 2D canvases (the units' counters, flags and tags; the nation and city names), each cleared and
  drawn again; (3) those canvases were at the screen's px, 3 per CSS px on an iPhone, where the WebGL map is at 2
  (ADR-1152). The map's size was looked at too: the sim's tick is about the same at S as at M (1.99 and 1.78 ms,
  ADR-417, ADR-419), the units and the AI being the same; S holds a quarter of M's cells in memory. Not changed.
- **Decision** (the user chose all three, 2026-12-11).
  1. The root reads `hud.day` (a computed signal, the tick over 24) and `hud.trackShown` (the track's event shown,
     `shownEvent`: the stats' own object, told only when another is shown); `hud.date()` is by the day (its hour 0). A
     formation's old notice is asked in `FormationPanel`'s own drawing (`noticeOld` a function), which follows the
     hour itself. The root is drawn again once a game day, at new stats (once a second) and on the player's acts.
  2. On a touch screen the view's loop (`frame` → `frameAt(now, phonePace)`) draws the game's own motion (a snapshot,
     units on their way, an animation) at least PHONE_FRAME_MS (30) apart: every second frame of a 60 Hz screen. The
     frame that waits owes its draw to the next (`drawOwed`), so the end of a motion is drawn. The camera's motion and
     a resize draw at once. A test's `frameAt(now)` draws as before; a desk as before.
  3. The 2D canvases at `overlayDpr`: the WebGL map's (`glDpr`), at most PHONE_GL_DPR (2) on a touch screen.
- **Consequences.** On an iPhone the names, cities, counters and flags are a little softer (2 px per CSS px in place
  of 3; ADR-1152 had kept them at 3), and 2.25 times fewer of their px are cleared and drawn each frame. Units move at
  some 30 draws a second while the camera is still. A formation's panel open still draws the root each hour (it reads
  the formation's details, asked each tick). `phoneGpu1938.spec.ts`: the names at 2 on an emulated iPhone, and a
  running game with the camera still drawn at most 2000 / 30 + 3 times in 2 s; `trackShown.test.ts`: `shownEvent`.
  Not measured on a phone.

## ADR-1242 · 2026-12-09 · accepted · R345: a hero counter set beside a panel is kept off others by where it goes

- **Context.** A hero counter set beside a panel (R34e) was not drawn where its box crossed one drawn before it, so
  that the counters moved aside do not pile (R87d). The box judged was the eased one, on its way. With a hero's panel
  closed on a phone the counters ease back 87 px (some 0.3 s), and on the way their boxes crossed: the T-42's was not
  drawn for 250 ms, the Hood's went out twice; four of the start view's counters were out in 16 of 19 frames of the
  ease.
- **Decision.** The test is made on the box where the counter is going (`clearOf`'s place): one going beside a panel
  over one placed before it is not drawn, steadily; one going home is drawn all the way, over another for a frame or
  two if so. The boxes others are judged against are those places too.
- **Consequences.** `heroCountersClose1938.spec.ts` (new): seed 5521's start at 390 × 844, the Sovetsky Soyuz tapped,
  its panel closed; from the first frame of the ease back, each frame draws every hero counter of the start view, and
  the last of the run too; at the page's pace and at six frames a second (each frame held 150 ms). Red on HEAD's
  counters 4 of 4 (13 to 16 frames out); 16 of 16 green at eight pages. The one or two frames before the ease still
  hide the counters the panel covered, as while it was open: the panel's going reaches their layout a frame late.

## ADR-1241 · 2026-12-09 · accepted · R344: a time-lapse lets the hero counters' lifts go

- **Context.** A time-lapse draws the map alone: the view returns before the units' draw. A hero counter on its way
  (`HeroLifts`, R152) when it opened was never eased again, so `Counters.animating` stayed true and the view drew
  every frame until it closed (120 frames in 2 s at rest), as R338's fade did.
- **Decision.** A frame of a time-lapse lets the counters' lifts and the markers' go (`Counters.letLiftsGo`, which
  R338's frame with no counters now calls too, and `heroLifts.clear`): when it closes, the counters stand at their
  places at once.
- **Consequences.** `heroCountersRest1938.spec.ts`: a hero counter set on its way, then a time-lapse opened: no frame
  2 to 4 s into it nor 2 to 4 s after it closed, and the hero counters at their places. Red on HEAD's view, 4 of 4
  (121 frames); 48 of 48 green at eight pages with R338's cases. The test sets the lift 100 ms back: a frame's clock
  is its start, which can come before the moment the test set it, and the ease was then dropped (1 run in 16).

## ADR-1240 · 2026-12-09 · accepted (the user's decision) · Batch 71: both entries of the Found list

- **Asked** at the stop after Batch 70, with no batch open: start the next release with a critic run, or pick from
  "Found, for the user to pick".
- **Decided:** pick from Found, both entries: the time-lapse that may draw on for ever (R344) and the phone's hero
  counters that blink when a panel closes (R345). Batch 71; the list is empty.

## ADR-1239 · 2026-12-09 · accepted · R343: a file a test reads plans its reader (`READ_BY`)

- **Context.** Two unit tests read a file that no import of theirs reaches and that is none of the shared inputs:
  `replayProof.test.ts` reads `docs/replayProof.json` (a document, so a change of it alone ran no stage), and
  `gate.test.ts` reads the pin test's text (`tests/sweep/baselineHash.test.ts`), which `vitest related` does not
  follow. R276 named both in `gate.test.ts` as run by no gate for those files.
- **Decision.** `tools/gate/check.ts` keeps `READ_BY`, each such file with the test that reads it. A change of one
  plans the unit stage (`planGate`, a document too) and its reader (`planUnit`), with the rest of the plan as it was.
  A short list by name, as `DISK_TESTS` and the timeline's readers are kept, rather than a search of each test's
  reads.
- **Consequences.** `gate.test.ts` "a change of a file a test reads plans that test": each file alone, and among a
  document and a source file, plans its reader; the proof's file with a document plans its reader alone; each reader
  still reads its file. Red with the planning taken out (`READ_BY` kept). R276's two "found" notes now name
  `READ_BY`.

## ADR-1238 · 2026-12-09 · accepted · R341: `heroes1938` R14 taps the hero counters at rest

- **Context.** "R14 (phone)" was red about one run in eight under load: hero 1473 (the T-42) not reached. A probe at
  eight pages at once (3 and 7 red of 24) caught the miss. After the tap on the Sovetsky Soyuz, the test closed its
  panel, set the start view and waited a fixed 400 ms. No drawn counter held the T-42 then (the Sovetsky Soyuz
  counter 15 to 30 px off its place; 37 frames drawn in the whole run); it was back 7 to 34 ms later.
- **Seen, frame by frame** (`docs/evidence/R341/frames-after-reset.txt`, one page). With the panel closed the hero
  counters ease back 87 px (`HeroLifts`, 5 px a frame), some 0.3 s at 60 frames a second. On the way the T-42's is
  not drawn for 250 ms and the Hood's goes out twice. The frame before the ease begins already reads as at rest
  (`counters.animating` false), so a wait on that alone can end too soon.
- **Decision.** After each reset the test waits until each hero counter stands where it stood at the start view, at
  rest, as well as the 400 ms. The view is unchanged. The counters going out on the way back are filed in "Found".
- **Consequences.** R14 24 of 24 green at eight pages at once, desk and phone (48 of 48); the whole `heroes1938`
  green on chromium and swiftshader.

## ADR-1237 · 2026-12-09 · accepted · R340: `maxGlide1938` reads where sprites were drawn at the view's own clock

- **Context.** `maxGlide1938` (R53p) read "a sprite starts where it was drawn" as 0.034 for a bar of 0.02 about one
  run in three on the performance cores. Its hook read the clock before calling the view's `apply`; the view takes
  the snapshot as come (`arrived`, `maxArrival`) later, after the nations, the palette and the flags. A probe of 12
  runs at 8 workers: the gap between the hook's clock and the view's was 0.4 to 2.1 ms (the most in each run), the
  old measure 0 to 0.035 cells, and the start against where the sprites were drawn at the view's own instant 0 in
  every run.
- **Decision.** The test reads where the sprites before were drawn at the view's `maxArrival`, by the step's clock
  before the snapshot (`snapArrival`, `tickMs`), and asks that the new step's progress at that instant be 0 (no hop
  as it comes). The bar stays 0.02; the view is unchanged. One run in 20 at 8 copies drew 40 frames with every
  snapshot one tick on from a step finished: the places an hour before were where the sprites were drawn, and the
  measure could tell nothing ("elsewhere" read 0). The window goes on past 40 frames until a snapshot can tell
  (more than 0.02 cells), 20 s at most.
- **Consequences.** 20 of 20 green pinned at 4 workers, then 40 of 40 at 8 on the final spec, each at 0.0000; red
  (0.02 and over) with `glideFrom` taken out, as R53p's fault was: the bar is what catches it, "elsewhere" now asks
  only for a measure that can tell. The test reads three of the view's private fields.

## ADR-1236 · 2026-12-09 · accepted · R339: the director's cuts go toward the fights

- **Context.** The director (R142) cut to the ticker's rows only, each to its place at 1,500 km across. Watched at
  four days a second, a formation in contact was in its view for 36 to 78 % of the time one was in contact anywhere.
- **The measure** (`directorFights1938.spec.ts`). Watch mode at speed level 6 for two minutes of the page's clock, at
  1400 × 800 and on a phone (393 × 852), on the replay from 1938 and from 1941 and on seed 99. Every 250 ms: whether
  any formation is in contact anywhere (`FormationFlag.engaged`), and whether one is in the view under no panel. The
  share is aggregate and conditional: samples with one in view over samples with one anywhere, over the whole run, not
  per cut (R312's figures were per cut). A run counts only with at least 11,000 hours stepped. The replay from 1938
  has contact for only some 16 s of the two minutes, and needs 8 s at least. "Waiting" in its split of the missed
  time counts a flown row not yet seen as well. The replay's cases need its yearly starts (`npm run saves`, not in
  git): without them they are skipped, by name.
- **The bar.** 50 % or more in each of the six, judged on the worst of three runs. The news cuts keep their captions
  (R279): a cut to a row says that row a sample after it; a cut to a fight says nothing (or a row seen in the view
  since). No row is cut to twice, and each row cut to (but the last) is seen.
- **HEAD** (the same measure): replay 1938 78 % at the desk and 78 % on the phone; replay 1941 39 % and 54 %; seed 99
  36 % and 55 %. Of the missed time, most was standing with rows waiting, then idle with none.
- **Decision.** Five levers, each measured, and two mends.
  - **Fights** (`MapView.fights`): the snapshot's formations in contact, counted on a grid a quarter of a cut's view
    a square, each square at the one in contact nearest its middle, the largest first.
  - **Aim** (`aimAt`): a cut to a row aims at the fight nearest its place within twice the reach, by at most the
    reach (`DIRECTOR_AIM_SHARE`, 0.3 of the cut's view each way). The page lands the place in the view under no
    panel (`showPlaceClear`'s `keep`: where the place lands with the aim at each clear point, the panels standing
    over the map); else the aim goes halfway back, else to the place.
  - **Order** (`nextShot`): a strike first; else the first row with a fight near its place; else the first.
  - **Fill** (`fightToShow`): with no row waiting, or (once between two rows) none waiting with a fight near and no
    strike, and no fight in the view after the hold and the gap, a cut to the largest fight, with no caption.
  - **A cut's view** (`directorViewKm`): on a window wider than tall, as tall as a place's view is wide (1,500 km),
    up to DIRECTOR_VIEW_MAX_KM (2,800, inside DIRECTOR_SEEN_KM) and DIRECTOR_VIEW_MAX_M_PX (1,900, under the
    markers' 2,000 m/px); a phone keeps 1,500 km across. A per-sample probe sorted the replay from 1941's missed time
    at the desk: 71 of 106 samples had the nearest fight more than twice the view away and 33 within twice it; with the
    first three levers alone it stayed at 46 to 49 % in four runs. The other flights to a place (the ticker, History,
    alerts) keep 1,500 km.
  - **Mends.** The row flown to goes stale on the way no more: one 44 s old at its cut was passed over mid-flight,
    never seen (one run in nine on the phone; so on HEAD too). And a row flown to and not in the view under no panel
    when the camera stands is dropped unseen, not cut to again (three were, on the phone, before the landing check):
    the fallback for a place no flight can show.
- **Consequences.** After, worst of three at 8 workers: replay 1938 95 % and 93 %; replay 1941 60 % and 69 %; seed 99
  70 % and 69 %. The probe of the phone's unseen rows ran 16 of 16 clean after the mends. A desk's cut at 2,625 km
  (1400 × 800) draws its markers and fronts (`docs/evidence/R339/`). R142's `director1938` keeps 97 to 100 %
  of the rows seen (bar 80 %) and its 4.5 s gap; its caption check now asks a caption of each cut to a row
  (`Director.cutKeys`, null for a cut to a fight). The sound's far voices stay full to 3,000 km, past the widest cut.

## ADR-1235 · 2026-12-09 · accepted · R338: counters drawn by none let their heroes' lifts go

- **Context.** A hero's counter eases to where it stands (`HeroLifts`, R152), at most 6 px a frame; the flag that one
  is on its way is set and cleared only in a frame that draws the hero counters (`alpha > 0.01`). A counter on its
  way as the counters faded out at the change to T1 left the flag set, and the view drew for ever (120 frames in 2 s
  at rest; seen at R290, whose spec waited on the markers alone for it).
- **Decision.** A frame that draws no counters clears their heroes' lifts (`HeroLifts.clear`): none is on its way,
  and the next counters take their places at once, as the markers already did (their "No markers" branch).
- **Consequences.** `heroCountersRest1938.spec.ts` (new), in both looks: each hero's counter set 1000 px from its
  place, then a zoom from the world's zoom to the Maus at 700 m/px; a counter still on its way in the last frame the
  counters drew (asserted; up to three tries, as a frame 500 ms late drops an ease), and no frame 2 to 4 s after;
  the same with heroes off as a control. 16 of 16 green, 16 of 16 red on HEAD. No natural path at hand put a counter
  on its way at the fade (a jump, a flight, the wheel, the ranking, R290's own steps): the test sets it. A time-lapse
  skips the counters' draw too: filed in "Found".

## ADR-1234 · 2026-12-09 · accepted · R337: a hero tank's shot leaves its picture's gun

- **Context.** A shot at T3 leaves its figure's muzzle (`originOf`, PLAN 3.6c): the class frame's (`muzzleOf`) at the
  side of the class figure. A hero is drawn as its own picture, `HERO_SCALE` its kind's sprite and of its own shape,
  so the flash stood on its hull: 19 px short of the Maus's gun and 23 of the T28's at 15 m/px in the classic look;
  in the balls look at the ball, which hid it (the picture's gun some 110 px ahead).
- **Decision.** Each of the seven hero tanks' main gun is one record in `heroArt.ts` per look (`TopArt.gun` from
  above, in its turret's picture or the hull's; `SideArt.gun` from the side), which the painter draws from and
  `topMuzzle` / `sideMuzzle` give. `heroTopMuzzle` and `heroSideMuzzle` (`heroLayer.ts`) place its end by the
  pictures' own rules (the quads of `drawTop`, the box of `heroSideBox`); `MapView.heroMuzzle` finds the hero as the
  frame draws it, and `originOf` asks it first (`CloseTier.hero`). The shot leaves there by the close tier's share
  (the figures' in the classic look, the zoom's in the balls look), so at T2 still from its slot as any element's;
  the flash keeps its figure's size. Its direction: the turret's aim, the T28's hull (a casemate). The Maus's 75 mm
  beside its 128 mm fires no shot of its own: the 128 mm is the main gun. A hero ship keeps its kind's rule: no ship
  has a muzzle (`MUZZLE`), its shots leave its middle.
- **Consequences.** `heroLooks1938.spec.ts` R337 (two tests): the gun's end read from the drawn pixels (as far along
  it as drawn, less half the outline; aside, the middle of its end) against `fire.flashAt`, within 2 px: at most
  0.9 px at 15 m/px, 1.3 at 2.5. Red on HEAD in every case (106). `heroArt.test.ts`: the records and the placement,
  turned, scaled and mirrored. At 2.5 m/px in the balls look the picture reaches off the screen: not swept. The
  hero is found on the copy of a looping map the frame shows it through. The AT named `muzzles1938.spec.ts`; the
  case went with the hero helpers.

## ADR-1233 · 2026-12-09 · accepted · R335: a touch tap the map acted on presses nothing else

- **Context.** The map acts on a touch tap at the finger's lift (`pointerup`); the browser's click comes after it and
  goes to whatever stands at that point by then. Where the tap opens a nation's panel, that is the panel: its war
  chip opened a nation's menu (seen at R331 at 393 × 852), its name moved the camera to the capital, its tab or
  "Take control" pressed themselves, its × closed it.
- **Decision.** A click that follows a touch tap the map acted on, landing on anything but the map, is that tap's
  and is dropped (a capture listener on the document, `MapView`'s `ghost`). The next press clears the record (a tap
  sends no second press before its click), and `GHOST_CLICK_MS` 700 and 12 px from the lift bound it. A mouse is
  unchanged: its click goes to where both the press and the lift were. A second tap is a click of its own, at once.
- **Consequences.** `ghostTap1938.spec.ts`: at 393 × 852 and 852 × 393 each button the panel puts over Germany's
  land, from beneath (four heights each), opens the panel and nothing else; red on HEAD at each size, and the chip's
  menu alone red too. Seen with Playwright's touch, not on a phone.

## ADR-1232 · 2026-12-09 · accepted (the user's decision) · Batch 70: all of the Found list

- **Asked** at the stop after `release-2026-12-09`: which entries of "Found, for the user to pick" make the next batch.
- **Decided:** all of them (the user's pick of every option offered: the four a player sees, the director, the tests
  and the gate). Batch 70, R335 to R343; the list is empty.
- **Proposed, the user's decision:** what a played nation's end does to the play (R336 names it only): (a) as now, the
  game plays on with the alert; (b) a screen that says so and offers to watch or to pick a nation; (c) the watching
  view at once. Not drafted; nothing changes until decided.
- **Decided (the user, the same day): (b), a screen to choose.** R336b.
- **Addendum (R336b, built).** The worker stops the running game on the tick the played nation ends, as at a nuclear
  strike: the page's own pause came 6,018 game hours late at Max, 1 hour after. The screen follows the statistics
  (`playerEnd`): it shows while the played nation is ended and no choice was made for that world and nation, so a
  load shows it again, and the worker loads such a save paused (at Max it ran 11 hours on). Its line is the end's row
  of the log ("Hungary collapsed" names no one); with none, "Its end is not in the record". Watch on goes as the
  title's Watch history, a pick as its Play a nation, any nation alive as Take control (on the replay's track with
  its note). No × and no key of its own: Escape and Space do what they did; the alerts (three at most) and the map
  modes' menu stand above it; it steps aside while Settings is open, so its Main menu is reachable. A desk,
  393 × 852 and 852 × 393 (`nationEnded1938.spec.ts`).
