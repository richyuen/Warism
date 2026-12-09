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

## Batch 64 — the user's pick after `release-2026-11-30` (ADR-1209)

- [x] R276 **The gate does not run the tests that read the sources from the disk** (`loopBounds`, `lint-rules`, `dmath`): they import nothing
  of `src/`, so `vitest related` leaves them out, and `loopBounds` was red on `main` from 111a69dc (29 November 2026) until the next full
  run. AT: a change in `src/` that breaks one of the three is red in `npm run check` (a test of the gate, red before); their cost in the gate's time.
  - Done (ADR-1229): `DISK_TESTS`, seven unit tests that join the unit stage whenever anything but a document
    changed. The item's three were not one case: `loopBounds` and `capitalLand` (a fourth, not named) walk the
    sources; `lint-rules` reads the lint's config and fixtures; `dmath` is found by its import of `dmath.ts` and
    misses only its file of figures, as `saveFormat` its pins; `landingLegacySave1938` and `data-schemas` read
    fixtures. `gate.test.ts` (2 new cases, red on HEAD's plan; 19): each of ten such files plans all seven, documents
    alone none; every unit test that reads the disk is on the list or named with what runs it. The gate itself: a
    loop whose bound a closure writes, put in `src/worker/advancing.ts`: HEAD's gate green (exit 0, 66 files), the
    new one red at `test`, `loopBounds` red in the related run and again alone (exit 1). Cost: SPEC.md's test
    alone 2.3 s, with the seven 4.6 s (twice each): 2.3 s a gate of code, all of it where no other test relates.

## Batch 65 — fun and accessible: the user's pick of 1 December 2026 (ADR-1210), taken before Batch 64's item

- [x] R277 **The war indicator: each nation answers a click, and the camera goes to a front** (the user's report). AT: the second name of a
  banner selects that nation and flies to its part of the war; a war with no battle of the hour flies to its front line.
  - Done: `warPlace`; `warBattle.test.ts` (14), `toBattle1938` (both names, both wars), `warBannerRows1938` 18 of 18.
- [x] R278 **The title's three starts, and nations to play** (ideas 9 and 10). AT: a first visit starts each of Watch history, Play a
  nation and Random chaos in one click with no option shown; Watch and Random run with the director on; Play opens with the
  chosen nation taken and in view, paused; every option of today's form is behind "Advanced"; the cards' buttons on the first screen of a desk, each 28 px or more on a phone.
  - Done: `starts.spec.ts` (7), `title.spec.ts` and the specs of the form behind Advanced green; six nations measured on 8 seeds × 6 years.
- [x] R279 **The director says what it shows** (idea 1). AT: over 90 s of seeds 7 and 1938 every cut has its caption, shown while the
  camera is there, gone with the director; under no panel at 1280 × 720 and 390 × 844.
  - Done: `director1938` (17 and 15 cuts, each with its caption), `newsForPlayer1938` at both sizes.
- [x] R280 **Headlines before tallies** (idea 2). AT: the ticker's rows hold no month's air tally and no carrier strike while a headline of the last 30 days is there;
  History opens without the tallies ("Reports" shows them), its exports whole.
  - Done: `playerAlert.test.ts` (a month of war, no tally in the ticker; with the headlines gone, the tallies), `newsForPlayer1938` (History, export), `ticker1938`.
- [x] R281 **Your nation's alerts** (idea 3). AT: with a nation played, a war declared on it or by it, a war it joined (and why), its capital taken, a peace of its own: each an alert with Show and Pause, once, within a second of the stats; none with no nation played, none told again on a load.
  - Done: `playerAlert.test.ts`, `newsForPlayer1938` (once, Show within 12 cells of the front, none for another's war, none after a load);
    a capital taken and a peace, told to the two and to one called into the war (its fix after the first commit).
- [x] R282 **Simple command: a front held, attacked with or pulled back from** (idea 12). AT: in a held world the player's army on a front told Hold
  orders no march onto enemy land, told Attack it does at a ratio the AI would hold at, told Pull back it stands 4 cells or more behind the line in 10 days; saved, loaded and replayed alike; no other nation's plan changes (the pin).
  - Done: `frontOrders.test.ts` (8: the held border, Japan in China for a month with every AI on, saves), `frontOrders1938.spec.ts` at three sizes; the pin of seed 99 unmoved.
- [x] R283 **"Playing …" and a nation panel's name go to its capital** (the user's request, 1 December 2026). AT: a click on either, from a
  view elsewhere, ends with the capital on the clear map, at a desk and on a phone; the panel open.
  - Done: `capitalLinks1938.spec.ts`, red on HEAD.
- [x] R284 **A nation panel's tabs all whole** (the user's report, 1 December 2026: playing a nation with God Mode on, "God" ran out of the
  panel). AT: the five tabs inside the panel, none cut, at a desk, a narrow desk and a phone.
  - Done: `panelTabs1938.spec.ts`, red on HEAD.
- [x] R285 **The front orders in the enemy's menu** (the user's request, 1 December 2026). AT: a right-click on the ground of an enemy the
  played nation has a land front with gives R282's four orders, the one given lit; none in a menu of a nation at peace; greyed, with why,
  while the army's AI is off; the menu inside the screen on a phone, its buttons 24 px or more.
  - Done: `frontMenu1938.spec.ts`, red on HEAD.
- [x] R286 **A breakthrough corridor said on the map** (the user's question, 4 December 2026: "What do these dashed rectangles mean?"; the
  map named nothing of them). AT: under the cursor in a corridor, its nation and its days left, counted down without a move of the mouse,
  "its last day" on the last; the legend's line on every mode while one is in force; both gone with it; the tooltip's strip the sim's, cell for cell.
  - Done: `corridorTooltip1938.spec.ts`, red on HEAD; `corridorsAt.test.ts`.
- [x] R287 **Countryballs on the title** (the user's pick, 4 December 2026, from a look at a landing page made for the game: the title shows
  none of the game's own faces). AT: the title's head has a group of countryballs beside the name, and each of Play a nation's six nations
  its ball, all drawn by the game's own ball art from its flags (no image from elsewhere); the three cards' buttons still on the first
  screen of a desk and 28 px or more on a phone (R278's bars, `starts.spec.ts`); nothing over the name or "Advanced" at 1280 × 720 and 390 × 844.
  - Done: `titleBalls.spec.ts` (10: seven sizes, and a desk with a saved game; red on HEAD), `starts.spec.ts` and `title.spec.ts` green; `docs/evidence/R287/`. A phone's head has two (ADR-1214).
- [x] R288 **A hero looks like its vehicle** (the user's request, 4 December 2026: "make the hero units look like the actual vehicles
  that they are supposed to represent (even in countryball mode)", still larger than a division's; the user's two answers: in the balls
  look the nation's ball crews the vehicle, and at every zoom). Until now the seven land heroes are one heavy tank and the seven sea
  heroes one battleship, twice the size. Our own drawings, nothing traced. In parts:
  - [x] R288a **Balls, close in.** AT: with heroes on and the balls look, at T2 and T3 each of the 14 heroes is its own picture from the
    side (14 different, each wider than twice a division's ball), its nation's ball in it with its eyes clear of the picture, facing as
    the hero faces; no generic prop or barrel on a hero's ball; the pin of seed 99 unmoved.
    - Done: `heroLooks1938.spec.ts` (14 heroes × T2 and T3: drawn where its picture is due, wider than two of a division's balls, eyes
      white; turned west; the ball alone a disc), `heroArt.test.ts`; `heroes1938.spec.ts`'s size test on the ball alone (ADR-1215); `docs/evidence/R288/`.
  - [x] R288b **Classic, close in.** AT: in the classic look at T2 and T3 each hero is its own picture from above, in its nation's tint,
    turned to its facing, a turreted tank's main turret turning to its shot; no generic hull, turret or battleship under it.
    - Done: `heroLooks1938.spec.ts` "R288b" (14 pictures apart; each hero at T2 and T3 inside its picture's box, its kind's sprite left
      out, a point of its hull its nation's tint; turned south; the Maus's turret to its shot, the T28 and Yamato nothing turning);
      `heroes1938.spec.ts`'s size test 2.20 to 2.26 × (bar 1.9 to 2.5, ADR-1215); `docs/evidence/R288/b-classic-*`.
  - [x] R288c **Markers and counters.** AT: at T1 a hero's marker and at T0 its counter carry its vehicle's picture, in both looks, on
    a desk and a phone; the marker still HERO_SCALE × the others' and clear of them (R34g, R131), the counter within R42c's bounds.
    - Done: `heroLooks1938.spec.ts` "R288c" (desk and phone, both looks: the counter wider by its picture and as high, 38 to 87 % of the
      picture's place drawn, within a quarter of the screen or its name's own width; the marker's box as large, the picture in the box
      in Classic and about it with its crew in the balls look, no other marker under the vehicle); `heroes1938` (b3, R40d, R42c, R152,
      R8, R14), `heroStack1938`, `heroesClear1938` green; `docs/evidence/R288/c-*`.
- [x] R289 **God Mode sets the selected troops down across the sea** (the user's request, 4 December 2026: "a way, in God Mode, to force
  move selected troops across the sea regardless of any requirements"; the user's answer: set down at once, not a sailing with no
  transports). AT: with a nation played and one, two or three of its divisions selected, the bar's Set down and a click put them on the
  land clicked that hour with no port, transports or landing's coast (an enemy's ground inland, the nation's own land over the sea, and
  back), from a march, a retreat, a gathering landing and aboard at sea, on two seeds; the sea, a fleet and a neutral's land refused with
  why and nothing moved; one act of the bar's Undo; a save loaded bit-identical; the landings' checker green with set-downs among
  its random orders, 60 days on two seeds; the pin of seed 99 unmoved; the tool inside the view on a desk, a narrow desk and a phone.
  - Done: `godMove1938.test.ts` (6: the cases on seeds 3517 and 99, the refusals, a save, and `landingBreaks` with 52 and 25 set-downs,
    5 and 2 of them from aboard: none broken), `trackIntervention1938h.test.ts` (it ends the replay), `godMove1938.spec.ts` at three
    sizes; `docs/evidence/R289/`. ADR-1216.
- [x] R290 **A hero's order line starts at its marker** (the user's report, 4 December 2026: "When I select Maus, and try to move it, the
  arrow is in the wrong place": the Maus's marker stood clear of three divisions by Berlin, and its line began under them at its
  formation's place). AT: at T1 the dashed line of a hero on its way, and its march's arrow, start inside its marker's box: the Maus and
  Bismarck, in both looks, at 400 to 1,900 m/px, in every frame while the marker goes to its place, with the marker under its place
  and over it; a division's line at its formation, to 0.01 px.
  - Done: `heroOrderLine1938.spec.ts` (2; red on HEAD: the arrow 53 px outside the box at 400 m/px), `heroLifts.test.ts` (`of`);
    `docs/evidence/R290/`. ADR-1217.
- [x] R291 **A hero's marker stands near its place** (found at R290, 4 December 2026; R288c's: `heroClear` steps on up to
  `HERO_CLEAR_STEPS` times, by its vehicle's width in the balls look). By Berlin at the start of 1938 the Maus's marker stands 106
  to 341 px under its place in the balls look (at 1,500 m/px south of Prague, 500 km from Berlin; its order's line starts there
  since R290) and 70 to 166 px in Classic; before R288c one step, the height of what it covered. AT: at 400 to 1,900 m/px, both
  looks, the Maus by Berlin and Bismarck at Kiel and Yamato at Tokyo (R288c's case) stand no further from their place than a bar
  set with the fix (one in sight of the place: of the order of 100 px), covering no marker where a place within it is clear and the
  least where none is; `heroStack1938`, `heroesClear1938`, `heroLooks1938` "R288c" and `heroOrderLine1938` green.
  - Done: the bar `HERO_REACH`, twice the marker's height (136 px); beside its place where no place over or under it is clear
    (`heroBeside`). `heroNear1938.spec.ts` (4: all 14 heroes, both looks, seed 3739 at hour 2 and 56951 at day 30, 280 views: at
    most 135 px from its place; 5 with a marker partly under the hero's, each opened by a click; red on HEAD),
    `heroLifts.test.ts` (9, R131's unchanged); `docs/evidence/R291/`. ADR-1218.

## Batch 66 — sound: the user's pick of 5 December 2026 (ADR-1219), taken before Batch 64's item

The user's request "Let's improve the sound effects for the game", all four parts chosen: richer cues, a mix that varies and
holds a run of cues, interface and order sounds, and the sound of the battles in view.

- [x] R292a **The news cues sound like what they are, through one mix** (eight cues of bare oscillators since PLAN 3.12d, one a
  message, every one alike each time, a run of captured capitals at Max a drum roll). AT: each of the eight rendered through the
  whole graph at full volume (`OfflineAudioContext`) peaks under 0.99, is louder than 0.01 RMS over its notes and is silent (−60 dB)
  within 1.7 s after them; a cue as loud or louder sounding holds a cue for 80 % of its length, a louder one never waits; two plays of a
  cue differ by up to 30 cents and 15 % in gain, its chord kept; the volume and the mute are the master gain's.
  - Done: `soundRender.spec.ts` (8 cues: peaks 0.20 to 0.62, RMS 0.024 to 0.075, silent 0.66 to 1.66 s after the start),
    `sound.test.ts` (10), `sound1938` green.
- [x] R292b **The interface answers**: a button's press, a formation selected, an order given and an order refused each have a short
  sound of their own, on a channel the settings can turn off. AT: each rendered as R292a's; a press of a control sounds once (as
  first written "every button of the HUD's bar"; the spec presses three of the eleven twice each, as R292d's review found); an order of a formation sounds the order, a refused one the refusal, within the message that tells it; none reaches
  `asked` or `sounded` (the news's).
  - Done: `soundUi1938.spec.ts` (6 presses 6 clicks, a select, an order, a refused Breakthrough, off in the settings), `soundRender`
    (4: peaks 0.04 to 0.21, RMS 0.009 to 0.035, silent by 0.5 s), `sound.test.ts` (11).
- [x] R292c **The battles in view are heard**: the fire on screen (small arms, cannon, artillery, ships' guns, torpedoes) and the air
  war (dogfights, bombs, flak), louder as the camera comes down, panned by where on the screen, a rumble under it as many fire; at T1
  a distant rumble of the formations in contact; silent at world zoom and when paused. AT: voices at once and a second capped,
  a frame's cost measured (`npm run bench -- G` within its budgets), the sounds rendered as R292a's.
  - Done: `soundBattle1938.spec.ts` (seed 1938 day 14 at 120 m/px running at a day a second: 15 to 24 voices a second, the
    rumble 0.60; nothing new at world zoom, paused or turned off), `soundRender` (8: peaks 0.13 to 0.33), `sound.test.ts` (13);
    `npm run bench -- G` T0 168.1 fps, T2 81.7 (budgets 60 and 30).
- [x] R292d **What R292a to R292c's checks did not hear** (the advisor's review after R292c's push): the whole mix, the rumble, the
  nuke under the death and the capital, a room 60 dB down, T1 and the air marks never through the view, no cost of the hand-over.
  AT: the mix of six seconds of seed 1938's fire at 120 m/px with a nuke on it peaks under 0.99; the rumble at half over 0.005 RMS;
  the nuke's loudness a tenth over every other cue's; the room a fifth of a cue's loudness or more, and its end 0.25 s later or more;
  at 1,000 m/px running no voice and a rumble over 0.05; `battleHeard` and `battle` under 1 ms a snapshot at p50; a weapon's and an
  air mark's sound pinned.
  - Done: `soundBattle1938` (the mix of 122 snapshots with the nuke: peak 0.684; T1 rumble 0.34; 0.10 ms p50, 1.7 ms max),
    `soundRender` (6: rumble 0.015 RMS; nuke 0.072 RMS against 0.060; the room 43 to 64 %, 0.55 to 0.68 s), `soundUi1938` (3: the
    settings' rows at 1400 × 800 and 390 × 844, `docs/evidence/R292/`), `sound.test.ts` (14); 8 × at 8 workers green.
- [x] R293 **Flags and swatches drawn as a breakthrough corridor's line** (R286's, 4 December 2026; found at R292d's whole gate,
  the user's call of 5 December to fix it before R292d): R286 put `.legend-swatch.legend-corridor` at the end of the list of
  `.panel-swatch`, `.panel-flag`, `.rank-flag` and `.chip-swatch`, so every nation's flag in its panel and the ranking, and
  every chip's swatch, had a yellow dashed border and square corners, 3 px wider; the war row's names on a phone cut early.
  `reviewBatch1938` "the played nation's war on the row" and `warBannerRows1938` "the longest names give way first" and "a
  phone's row" red (the three green at a1cb0617, R285; two red from 0c1760f4, R286, the third red at some commits after it and
  not others: counts only, the bisect did not say which). AT: a nation's flag in its panel has its solid frame
  and round corners, the corridor's swatch alone dashed (red before); the three tests green.
  - Done: `corridorTooltip1938` (the flag's look; red on HEAD: dashed, 0 px), the three green, `reviewBatch1938`'s 8 × and
    `warBannerRows1938` 4 × at 8 workers; the 72 specs that show a flag, a panel or a swatch by hand, 264 of 264.
- [x] R294 **Close battles louder and sharper, a tank gun's shell heard landing** (the user's ask of 5 December 2026: "Can we make
  the close battle sounds louder? Maybe more percussive? Is there a tank shell sound?"). Tanks and anti-tank guns fire
  `Weapon.cannon`; its sound was a thump with no hit. Every gun now opens with a crack (high-passed noise, a 0.5 ms rise); the tank
  gun a crack, a blast and a low thud, then at 0.19 s its shell's hit (a ring of steel, a crack, a crump); artillery's and ships'
  shells land too (0.42 s, 0.56 s with a splash). The close gain 1 to 2.4 at 15 m/px (0.35 at 450 as before); after the
  compressor a limiter (−2 dB, 20:1) and a soft clip that bends what is over 0.6 under full scale; the battles lowered to a
  quarter while a cue of the news plays (`duckBattle`). AT: three seconds of a close tank fight at 50 m/px (three tank guns,
  three rifles and a shell each tenth of a second) louder by a quarter or more in RMS than on HEAD (0.116), peaking under 0.99
  and under 2 % of its samples over the clip's knee; the war, the death and the nuke in that fight's mix at 60 % or more of
  their level alone; one voice under the nuke's loudness; the nuke still the loudest cue; the soft clip straight under 0.6 and
  under 0.99 at twice full scale; each shell's hit at its tracer's flight time (`LOOKS`).
  - Done: `soundRender` (7: the fight RMS 0.192, peak 0.937, 0.64 % over the knee; war 65 %, death 95 %, nuke 100 % over it,
    31 %, 78 %, 83 % with no duck; tank gun peak 0.713, RMS 0.043; the nuke 0.092 RMS, the next 0.069), `sound.test.ts` (16),
    `soundBattle1938`, `soundUi1938`, `sound1938` green.
- [x] R295 **A tank gun told from rifles by its bass** (the user's of 5 December 2026, after R294: "I can't really distinguish
  tanks from infantry - can you make these have more bass or something?"). R294's tank gun had 36 % of its energy under 250 Hz
  (a 0.2 s sine at 120 to 42 Hz, which a laptop's speaker hardly plays) under a crack like a rifle's. Now a duller crack, a
  blast to 110 Hz, a punch at 190 to 70 Hz, a half-second boom at 95 to 38 Hz with a sawtooth's harmonics under 260 Hz, and a
  thud under its hit. AT: the tank gun over half its energy under 250 Hz, a rifle's burst under a tenth; R294's bars held (the
  fight under 2 % over the clip's knee, the news over it at 60 % or more, a voice under the nuke's loudness).
  - Done: `soundRender` (8: tank gun 74 % under 250 Hz, rifles 0 %, artillery 70 %, ships' guns 69 %; the fight RMS 0.237, 1.47 %
    over the knee; war 63 %, death 92 %, nuke 98 % over it; tank gun RMS 0.068 against the nuke's 0.092), `soundBattle1938`
    (the mix with a nuke peak 0.903), `soundUi1938`, `sound1938`, `sound.test.ts` (16) green.
- [x] R296 **Tanks and rifles apart by size and space too** (the user's "Needs more" of 5 December 2026, after R295). Bass
  alone was at its end (74 % against 0 %). Rifles small, near and dry: six thin snaps over 2 kHz, two fifths quieter, a tenth
  of the room; a tank gun big and far-carrying: a longer boom, a roll of three swells of low noise over a second, half its sound
  to the room (`BATTLE_WET` by sound). The close gain 2.4 to 1.6 to pay for the roll. AT: a tank gun over half its energy under
  250 Hz, rifles under a tenth (R295); a tank gun three times a rifle burst's loudness or more, and ringing (over a tenth of its
  loudest 20 ms) half a second longer or more; R294's bars held (the fight louder than before R294 by a quarter, under 2 % over
  the knee, the news over it at 60 % or more, a voice under the nuke's loudness, a voice's notes over by 1.2 s).
  - Done: `soundRender` (8: rifles RMS 0.018, ring 0.36 s; tank gun 0.069, 0.92 s, 69 % bass; the fight RMS 0.254, 1.82 % over
    the knee; war 65 %, death 93 %, nuke 99 % over it), `soundBattle1938` (the nuke mix peak 0.900), `soundUi1938`, `sound1938`,
    `sound.test.ts` (16; the close gain's bar "over 1", what R294 meant, was "2 or more") green.
- [x] R297 **Music made in code, following the world's tension** (the user's decision of 6 December 2026, ADR-1220, after hearing
  five sketches: the peace, crisis and war pieces kept, the march not). Three ambient layers on a music channel, mixed by the
  world's tension from `nationStats`, ducked under the news, a "Music" setting with its own volume, off by default. AT: each layer
  rendered 30 s through the whole graph at full volume (`OfflineAudioContext`) peaks under 0.99 and is louder than 0.01 RMS;
  the three at *t* 0, 0.5 and 1 within a factor of 2 of one another in RMS; a war cue over the music at 60 % or more of its level
  alone; off, no note is scheduled; the setting and volume kept over a reload; *t* over the replay 1938 to 1991 and two random
  seeds' first 20 years drawn and looked at (low before 1939, high in 1942, falling after 1945 in the replay); a note's choice
  the same for the same count; `npm run bench -- G` within its budgets with the music on.
  - Done: `music1938.spec.ts` (3: off by default with no note and no graph, on at the stats' tension, kept over a reload and
    waiting for the first press, none more muted; the rows at 1400 × 800 and 390 × 844, `docs/evidence/R297/`), `soundRender`
    (2: each layer alone 30 s peak 0.115 to 0.273, RMS 0.029 to 0.035, at the first volumes 0.015 to 0.017; at *t* 0, ½, 1 RMS
    0.029, 0.031, 0.035; war 88 %, peace 97 % of their level over it), `music.test.ts` (6); the tension
    (`tools/diag/musicTension.ts`, drawn in `docs/evidence/R297/`): the replay 0.10 in 1938, 0.27 in 1939, 1.00 in 1942 to 1944,
    0.04 in 1946; random seeds 7 and 11 a year's mean 0.11 to 1.00 and 0.14 to 0.97 over 20 years; `npm run bench -- G --music` T0 391.1 fps, T2 152.2 (without, the same code: 393.2, 155.4). The tension counts every
    war (ADR-1220): the first measure, wars fought, gave the replay's 1942 0.27.
- [x] R298 **The music follows the nation played** (the user's ask of 6 December 2026, ADR-1221). With a nation played the tension
  is its own: at peace half the world's, at war unfought 0.5, at war and fought 0.75 to 1 by the share of its men on its fronts;
  watching, the world's. AT: each case of ADR-1221 in a unit test, and a change of the nation played taking the new one's at once;
  over 20 years of the 1938 world (seed 99) played as Germany and as Sweden, and of random seed 7 played as its first nation,
  the tension by day drawn and looked at (Sweden mostly the peace while the world is at war; Germany the war in its wars); in
  the browser a nation chosen to play moves the sound's tension to its own. With it (ADR-1221's addendum): the music on by
  default, turned off kept off over a reload; the bench's music off unless `--music`.
  - Done: `music.test.ts` (8: each case of ADR-1221, a change of the nation played at once), `music1938.spec.ts` (4: on by
    default with notes after a press, off with none more and kept off over a reload; watching the world's eased, Germany at war
    0.50, Sweden 0.15 under it); the tension played (`tools/diag/musicTension.ts … <tag|first>`, drawn in
    `docs/evidence/R298/`): 1938 seed 99, Germany's yearly mean 0.66 in 1939 and 0.62 in 1952, 0.60 to 0.41 in 1940 to 1942
    (its wars come and go: the peaks reach 0.9 and more, between them peace), 0.06 to 0.33 after; Sweden 0.06 to 0.43 a
    year, the crisis or war only in its own wars (1940 a mean of 0.63, 1947 to 1948 up to 0.78, 1952 at 0.5) while the
    world's is 0.13 to 0.81; random 7's first nation 0.75 to 0.93 in its wars of 1939 to 1945, 0.09 in 1955. The fronts'
    men are summed (a formation near two fronts counted at each): on Germany's fought days of 1938 to 1941 the share is
    0.05 to 1.42 (tenth to ninetieth centile, median 0.59), at 1 or more on 23 %, so the war is full sooner than by its men.

- [x] R299 **Diplomacy on an iPad too** (the user's report of 6 December 2026, ADR-1222): an iPad has no right click and its
  long press is the selection box, as an iPhone's, and the Diplomacy toggle was shown at a phone's size alone. Shown on any
  touch screen (`(hover: none) and (pointer: coarse)`) as well. AT: at 1024 × 1366 and 1366 × 1024 with touch, playing
  Germany, the toggle in the bar and a tap on Poland after it opens Poland's menu; a desk with a mouse has none.
  - Done: `touchMenu1938.spec.ts` (5, both projects: the two iPad sizes, the desk, and the phone's two as before); the
    other specs that emulate touch, 62 of 62.
  - With a trackpad too (ADR-1222's addendum): `(any-pointer: coarse)` or `isIPad` (iPadOS Safari's Mac name with touch
    points). `isIPad.test.ts` (4); `touchMenu1938` 7 (an iPad's Safari with no coarse pointer shows the toggle, a Mac's not).

- [x] R300 **The menu's countryballs move** (the user's ask of 6 December 2026): the title's balls were still pictures. Each
  moves by what it wears, in CSS (no picture redrawn): a helmet hops, squashed on landing about its foot; a hull rocks on
  the sea; treads rumble toward the other side and back; each its own time (2.8 to 4.4 s). The nation chosen to play hops
  on its button. Nothing moves with reduced motion asked for. AT: at 1280 × 720, 1001 × 700 and 390 × 844 every shown head
  ball takes more than three poses in 4.5 s, never over the name, Advanced or the starts, not all in one pose; the chosen
  nation's ball alone moves among the buttons; with reduced motion none does.
  - Done: `titleBalls.spec.ts` gains the five (15 of 15); a helmet at the top of its hop stays inside the row (30.2 px
    against its 29.7, at 1183 px wide in the browser pane).

- [x] R301 **A battle beside the title's name** (the user's ask of 6 December 2026, ADR-1223, after R300): one ball of one
  arm on each side, fighting, one battle a page load in turn: riflemen (France, Germany), tanks (Germany, Soviet Union),
  ships (Japan, United States). Replaces R287's six and R300's moves of them. AT: for each battle at 1280 × 720 and
  390 × 844, at fixed moments of its round: nothing before the first shot; side a's shot partway across the field; b hit
  (flashed) as it lands, a not; b's shot back; a hit; the balls' drawn pixels off the name, Advanced and the starts. Three
  reloads show the next three in turn; a first visit stores its pick. With reduced motion, no animation and no shot.
  - Done: `titleBalls.spec.ts` 22 of 22 on both projects (R287's layout cases now on a battle each, measured by the
    drawn pixels: a hull's image is a tall clear square); pictures mid-shot in `docs/evidence/R301/`.

- [x] R302 **The fighters' eyes angry** (the user's ask of 6 December 2026, after R301): the title's battle drew calm eyes.
  `drawBall2d` gains `angry`, the shader's engaged brow (ANGRY_CUT from the eye's top, falling by ANGRY_SLOPE toward the
  other eye, the cut outlined); the fighters are drawn with it, a nation's button's ball not. AT: each fighter's eyes white
  at their middle and dark just under the brow's line at their middle; each suggested nation's ball white at both.
  - Done: `titleBalls.spec.ts` 23 of 23 on both projects; `ball2dCache.test.ts` (anger a look of its own); pictures in
    `docs/evidence/R301/` redrawn.

- [x] R303 **The fighters squint when hit** (the user's yes of 6 December 2026, after R302): `drawBall2d` gains `open`, the
  eyes' height (the shader's FLINCH_OPEN under fire); each fighter's squinting image lies over it, moved by the same
  keyframes, shown from its hit until it has shaken it off. AT: for each battle at 1280 × 720 and 390 × 844, neither
  squints before a shot lands; the one hit squints, the other not; then the other; the squint on its ball (under 1 px);
  each squint's lowered brow dark where the open eye is white; with reduced motion no squint shows.
  - Done: `titleBalls.spec.ts` 23 of 23 on both projects; seen in the browser pane, France's slits as Germany's shot lands.

- [x] R304 **The replay's Second World War heard as the war** (the user's report of 6 December 2026: "it sounds mostly like
  Crisis throughout WW2 on the history replay"; ADR-1221 addendum 4). Played, a nation at war with none of its wars fought
  within ten days was at 0.5, the crisis: the replay's wars move borders by its track and seldom meet in battle, so Germany,
  Britain and the Soviet Union sat at 0.5 to 0.67 a year in 1940 to 1945 and the war was the loudest layer on 0 to 9 % of
  the days of 1942 and 1943. At war the tension is now at least 0.5 + half the world's. AT: the replay's first 8 years
  watched and played as Germany, Britain and the Soviet Union, the days the war layer is the loudest by year
  (`tools/diag/musicTension.ts`, a new column), the war loudest on every day of 1942 to 1944 played as each; R298's cases
  again (1938 seed 99 as Germany and Sweden, random 7's first nation) with Sweden mostly the peace and a war of its own
  alone in a quiet world still mostly the crisis; each case in `music.test.ts`.
  - Done: played, the war loudest on 100 % of the days of 1940 to 1944 (Germany, Britain) and 1942 to 1944 (the Soviet
    Union, at peace until 1941), was 0 to 48 %; watching unchanged (100 % in 1942 to 1944, half in 1940 to 1941); drawn
    before and after in `docs/evidence/R304/`. 1938 seed 99: Germany a year's mean 0.68 in 1939 and 0.66 to 0.44 in 1940 to
    1942 (R298: 0.66, 0.60 to 0.41); Sweden 0.06 to 0.71, the war only in its own wars (1940, 1948), the peace or the crisis
    the rest; random 7's first nation 0.88 to 0.99 in 1939 to 1945. `music.test.ts` 8 of 8, `music1938.spec.ts` 7 of 7
    (Germany at war with Poland at hour 3 0.65: the crisis still leads).

- [x] R305 **The music louder** (the user's report of 6 December 2026: "the music is too quiet, even on PC"; ADR-1220
  addendum). `MUSIC_GAIN` 0.55 to 1.1: at the settings' first volumes each layer was 0.015 to 0.017 RMS, the quieter
  cues' level at full. AT: each layer alone at the first volumes 0.025 RMS or more (`soundRender`, was 0.01), peaks under
  0.99, the mix at *t* 0, ½, 1 within a factor of 2, the news 60 % or more of its level over it, a phone's voicing still
  twice a desk's above 300 Hz.
  - Done: `soundRender.spec.ts` 11 of 11: each layer alone at full 0.059 to 0.069 RMS, peaks 0.229 to 0.534; at the first
    volumes 0.029 to 0.035; the news 88 % (war) and 97 % (peace) of its level over it, as before; above 300 Hz a desk
    0.009 to 0.018, a phone 0.030 to 0.044 (peak 0.58). The war's part above 300 Hz is the least (0.009): on a laptop's
    speakers it is the quietest layer.

- [x] R306 **The war heard on small speakers** (the user's yes of 6 December 2026, after R305; ADR-1220 addendum 2). Above
  300 Hz, about all a laptop's or a small desk speaker's gives, the war was 0.009 RMS, the peace 0.018. High strings hold
  each bar's chord an octave up (a pad, lowpass 2600 Hz); the octave strings louder and opened (0.07, 2000 to 600 Hz), the
  brass swells louder and brighter (0.05, 500 to 3000 Hz). AT: the music above 300 Hz on a desk 0.012 RMS or more at *t* 0,
  ½ and 1 (`soundRender`); R297's and R305's bars kept.
  - Done: above 300 Hz at *t* 1 0.0158 (was 0.0089); *t* 0 and ½ unchanged (0.0183, 0.0133); the war alone peak 0.580,
    RMS 0.072; the mix's spread 1.22; the news over it as before. `soundRender.spec.ts` 11 of 11. Not heard on real speakers.

- [x] R307 **Main, sound and music volumes; the event sounds a switch** (the user's ask of 6 December 2026, ADR-1224): the
  cues drowned the music even at a sound volume of 25 %, and there was no way to hear the music alone. Main volume (the
  master), sound volume (the cues, the interface and the battles, a channel of its own), music volume, each with 0 %;
  "Event sounds" switches the news's cues; no mute and no music switch (a kept mute or music off read once as 0). AT: the
  event sounds off, a war declared asks for no cue while the music's notes go on; the sounds at 0, no cue and no interface
  sound, the music on, the switches under it disabled, kept over a reload; the main volume at 0, no music note more and
  the music's row disabled; a game kept muted with its music off opens at 0 and 0, the old keys gone; the sounds' volume
  in a unit test (the master untouched, nothing asked for at 0).
  - Done: `music1938.spec.ts` 10 of 10 (two new), `sound1938`, `soundUi1938`, `soundBattle1938` on both projects (14 of
    14), `sound.test.ts` 17 of 17 (one new; the graph has one gain more); the settings' specs 69 of 69. First run: every
    music test red, a volume never kept read as 0 (`Number(null)`), now the default.

- [x] R308 **Settings: Main menu in place of New game** (the user's ask of 6 December 2026, ADR-1224): the panel's new-game
  part (the seed, the options, "New game") is gone, a new game made on the title screen; "Main menu" at the panel's foot
  where "New game" was, asking as before; the Main menu beside Screenshot gone; the game's seed still said. AT: no new-game
  control in the panel, one Main menu, the panel's last control; in a low view (1100 × 600, 1400 × 640, each UI size) it
  and its Leave in the panel's box and pressed, to the title screen; the new-game options, the map's size and the heroes'
  hint, tested in the panel before, tested on the title screen's form.
  - Done: `settings1938`, `gameOptions1938` (the options and the size from the title's form), `heroesRead1938` (the hint
    on a phone's title screen), `title`, `randomWorld`, `scenario1938h`, `reviewBatch1938` (one head): the 17 specs that
    open the panel or the form, 94 tests on both projects. Seen in the browser pane: the panel's foot, Main menu, its ask.
    The tests of the panel's form alone (the nations it showed for a game continued, the heroes it kept) went with it.

- [x] R309 **The music page in the repo** (the user's ask of 6 December 2026): the page of R297's sketches, a private
  artifact made from a scratch file, kept in `tools/musicPage/` and built from the game's own music code, so it cannot
  drift from the game. AT: `npx tsx tools/musicPage/build.ts` writes one HTML file stamped with its commit; it plays each
  layer, the tension's mix and the cues with no error; typecheck and lint pass.
  - Done: built and played in the browser pane (the mix at 50 % reads peace 20, crisis 100, war 17, as `layerLevels`); the
    artifact republished from it.

## Batch 67 — sound, a second pass: the user's pick of 7 December 2026 (ADR-1225), taken before Batch 64's item

The user's request "Please review the music and sound effects. Please recommend any improvements that would be helpful",
the review (`docs/evidence/R310/review.md`) and the user's answers to its questions: all twelve points taken. No test
hears: each sound an item changes goes to the user as a before-and-after sample (`.cache/soundReview/`, not in git).
"Above 300 Hz" is `soundRender`'s high-pass (24 dB an octave), about all a phone's or a laptop's speaker gives; RMS is over
a sound's notes at full volume, as `soundRender` reads it.

- [x] R310a **The low cues heard on small speakers** (the review's 2). Above 300 Hz the death is 0.0067 RMS of its 0.0601
  (19 dB lost: under an order's blip), the capital 0.0135 of 0.0563 (12 dB), the air 0.0169 of 0.0415 (8 dB), and the nuke
  0.0269 of 0.0924 (11 dB): the loudest cue is the fourth there, under the peace's 0.0624, the return's and the war's. Each
  gets a middle layer: a bell's upper partials and its stroke, the drum's stick and a brighter horn, a crack and a band of
  roar in the blast, the engines' harmonics. AT (`soundRender`, a test over every cue): above 300 Hz each cue's RMS half
  its own full-range RMS or more; the nuke's there a tenth over every other cue's there; R292a's and R292d's bars kept
  (peaks under 0.99, over within the echo, the nuke a tenth over every other cue full range, the room heard); the news
  over a close fight and over the music 60 % of its level or more as before (R294, R297).
  - Done: `soundRender` 13 of 13 (two new; each cue at 0 and ±30 cents of a play's detune). Above 300 Hz of the full range
    now: the death 0.0503 of 0.0842 (60 %; 53 % at −30 cents, the least), the capital 0.0436 of 0.0734 (59 %; 53 %), the
    nuke 0.0771 of 0.1209 (64 %), the air 0.0255 of 0.0457 (56 %). The nuke there 1.24 times the peace's 0.0624, the next,
    **at the written pitch**, as R292d reads it: a play's detune moves the peace's bell against the room (0.046 to 0.082
    there over ±30 cents, the nuke 0.077 throughout), so at +30 cents the bell is as loud there as the blast (on the
    list below; over the whole range the nuke leads every play, 0.12 to 0.084). Nothing taken from a low part: over the
    whole range the four are 2.9, 2.3, 2.3 and 0.8 dB louder, and the nuke rings 0.65 s longer (its tail 2.28 s, 1.63
    before). The room 57 % of the dry nuke and 42 % of the death (63 and 43). Over the close fight, every cue now (three
    before): 64 % (the air; 68 at HEAD) to 111 %, the death 91 and the nuke 92 (93 and 99). Over the music R297's test as
    it was (88 and 97 %); the four changed cues read its way gave the death 52 % and the nuke 59 % (33 and 86 at HEAD),
    and the same with no music in the render at all: the measure reads where a cue stands in a render (the list below),
    not the music. Against the cue alone placed at the same time all four are at 100 % over the war's music (and all
    eight at HEAD and now, 99 to 101 %): the new test. The horn under the capital's second stroke is held now, not struck:
    a struck one left the cue at 43 %. `sound.test.ts` 17 of 17, `sound1938` green. Samples to the user (before and
    after, and the same as a phone plays them).
- [x] R310b **The music's bass heard by its harmonics on every screen** (the review's 2; the user's "Mild harmonics,
  always", to land on their yes after a before-and-after sample: ADR-1225 (7)). A laptop's speakers get the music with no
  voicing: above 300 Hz 0.0183, 0.0133 and 0.0158 RMS at *t* 0, ½ and 1, a phone's 0.0442, 0.0390 and 0.0373. Every
  screen gets the phone's voicing at half its gain; a touch screen its own as before. AT (`soundRender`): a desk's music
  above 300 Hz 0.020 RMS or more at *t* 0, ½ and 1; each layer alone within 1 dB of its full-range RMS before; peaks under
  0.99; a phone's 0.035 or more as before, and 1.4 times a desk's or more (R298's bar was twice: changed with the user's
  yes). The sample is made after R310a; the change stays out of the tree until the yes.
  - Read again on the tree after R313 and R314 (8 December 2026; the scratch patch, 20 s from 4 s as R298's test reads):
    at half the gain (0.1) a desk's music above 300 Hz 0.0271, 0.0225 and 0.0349 RMS at *t* 0, ½ and 1 (0.0183, 0.0134
    and 0.0254 with no voicing), a phone's 1.63, 1.70 and 1.57 of it; each layer alone 0.5, 1.02 and 0.6 dB over its
    full-range RMS: the crisis a hair over the bar of 1 dB (0.99 before R313). At 0.09 of gain: 0.0256, 0.0211 and
    0.0333; 0.4, 0.86 and 0.5 dB; a phone's 1.73, 1.82 and 1.64 of it. At 0.08 the desk's 0.0197 at *t* ½, under its
    bar. So 0.09 when built (0.9 dB less of the harmonics than the sample sent), and R314's bar of twice on each of the
    war's sections goes to 1.4 with R298's.
  - Closed, not built (the user, 8 December 2026, of the before-and-after sample: "R310b is too buzzy after";
    ADR-1228). A desk's music has no voicing, as before; R298's bar (a phone's music twice a desk's above 300 Hz) and
    R314's on each of the war's sections stand at twice. Nothing of it was in the tree.
- [x] R311 **The news at speed** (the review's 3). In the running game (the replay from 1941 and 1938 seed 99, 90 s a
  speed, the cues logged with their times): at the default speed 4 and 17 cues, the music ducked 5 and 24 % of the time (a
  cue's length and 0.4 s); at ×7 37 and 50 cues, 50 and 75 %; at Max 57 and 76, 67 and 96 %. In the replay most are the
  town's knock and the air's drone (51 of 57 at Max); in seed 99 most are the loud ones (34 wars and 18 capitals in 90 s
  at Max). The month's air tally sounds though R280 keeps its row off the ticker (`tickerNews` sends the kind). So: the
  town's and the air's cue duck nothing, and of the two at most one sounds in 6 s; of the loud cues three may come at
  once, then one in 5 s (the nuke always sounds); a report's kind in the news asks for no cue, its row on the ticker does
  (the client's `cueOfTicker`: no worker change). AT: the six logged windows through the rule (`sound.test.ts`): at the
  default speed every loud cue sounds as before (0 and 13); at ×7 and Max the music ducked 35 % of the time or less
  (28, 11, 33 and 31 %), the soft cues 10 a minute or fewer; R292a's cooldown kept (a louder one never waits). In the
  browser (`soundNews1938.spec.ts`), both worlds at ×1, ×5, ×7, Max and paused, 20 s each: soft cues 4 or fewer, loud
  ones 7 or fewer and the nukes, none new paused; a soft cue leaves the music's duck at 1, a war lowers it.
  - Done: `sound.test.ts` 21 of 21 (four new), `music.test.ts` 8 of 8, `soundNews1938` 2 of 2 (new), the five other sound
    and music specs green by hand. The six logged windows through `paceCue` (`tests/fixtures/newsCadence.json`): at the
    default speed every loud cue sounds (0 of 0, 13 of 13); the music down 28 and 33 % of the time at ×7 (50 and 74
    before) and 11 and 31 % at Max (67 and 95); soft cues 10 and 14 in the replay's 90 s (21 and 51), 8 and 4 in seed
    99's. Three things are not as the lines above say. (1) A soft cue leaves the music up, and the battles still dip
    under it: the question said the music, and without the dip the air's drone is 48 % of its level over a close tank
    fight, under R310a's 60 % (ADR-1225's addendum; R294's test stands as it was). (2) "A louder one never waits" is the
    cooldown's, as before; the bucket holds a war as any loud cue, and which cues take its places is by when they come:
    in seed 99 20 of 40 loud cues sound at ×7 and 20 of 66 at Max, there 8 of 34 wars, 8 of 18 capitals, 4 of 8
    peaces and none of 6 deaths (a kind not heard for 15 s let through first would give 3 of the 6, the music down
    34 %: not built, the user's to ask for). (3) The windows are the cues the game sounded before R311, so the figures
    leave out what the tally's change takes away (a month's air figures in the news alone ask for nothing now), and the
    browser's replay is from its start in 1938, not from 1941 (no year's start is built where the specs run): in its
    20 s at ×7 and at Max 2 and 0 loud cues and 2 and 3 soft ones (10 held at Max), in seed 99's 6 and 4 loud (5 and 9
    held).
- [x] R312 **A front heard from afar** (the review's 1; the user's "Yes, phones too"). Watched, the war makes no sound:
  the guns sound under 450 m/px, a cut of the director is 1,500 km across the view (780 m/px on a 1920 px screen, 3,850
  on a phone held upright), and in nine minutes of Watch mode not one battle voice played. The rumble left there is under
  110 Hz (0.0169 RMS at its half, 0.0016 above 300 Hz) and stops at 2,000 m/px. A far layer on the battles' channel:
  distant guns as dull thumps and a crackle with a long echo, in the band a small speaker gives, as many as the
  formations in view in contact (full at 30), each panned to one of them, where no shot is heard (over 450 m/px) and the
  view is up to 3,000 km across, fading to none at 6,000 km. AT: `sound.test.ts`: the layer's level 0 under 450 m/px,
  with none in contact and at 6,000 km across; full at 1,500 km across with 30 in contact at 1,071 and at 3,846 m/px (a
  phone's cut); 4 to 25 voices in 10 s at full, none paused, hidden, muted or with "Battle sounds" off. `soundRender`:
  10 s at full, above 300 Hz 0.006 RMS or more, full range 0.02 or less (a third of the quietest music layer), peak under
  0.3. `soundBattle1938`: seed 1938 day 14 running at the director's cut, 1280 and 390 px wide: far voices in 5 s, none
  at world zoom or paused; `battleHeard` and `battle` under 1 ms a snapshot at p50 still; `npm run bench -- G` in budget.
  - Done: `farGain`, `farShare`, `farVoiceOf`, `FAR_NOTES` (a gun, a battery's two, a crackle; low-passed at 1.5 kHz, most
    of their power between 300 and 1,500 Hz), `Sound.farFront` behind a gate; `MapView.battleHeard` gives the km across
    and where each formation in contact is. `sound.test.ts` (25; 4 new): the level 0 at 450 m/px and closer, with none
    in contact and from 6,000 km, 1 at a cut with 30 in contact at 1,071 and at 3,846 m/px; 14 guns in 10 s at full with
    a snapshot a second and 16 with ten a second; with one in contact 6 in 20 s; none paused, hidden, muted, with the
    sounds at 0 or the battles off; the camera dragged across 450 m/px for 3 s, 2 guns; after the audio failed and a
    press made it anew, the guns behind a gate of the new context. `soundRender` (14; 1 new), 10 s at full: at a desk's
    cut, with its rumble, 0.0190 RMS, 0.0074 above 300 Hz, peak 0.205 (eight renders alike); at a phone's 0.0096,
    0.0073, 0.173; above 3 kHz 0.0004. `soundBattle1938` (2; 1 new), seed 1938 day 14 at the cut: 1280 px wide (1,172 m/px) 9
    far guns in 5 s with 18 to 40 formations in contact in view, no shot's voice; 390 px (3,846 m/px) 4 in 5 s; none
    with 6,500 km across or paused; the hand-over 0.100 ms a snapshot at p50 (62 snapshots). `npm run bench -- G`: T0
    169.5 fps (budget 60), T2 81.7 (30); HEAD in the same hour 167.1 and 82.0. The other sound and music specs by hand,
    31 in all. Mine and not the item's (ADR-1225's addendum): their number goes by the square root of those in
    contact, not in proportion; the bar of 0.02 is read with the rumble in it at a desk's cut, which leaves the guns
    half of it; the 1.4 a second at full, the 1.25 s ahead and the gate. What it does for a game watched, 45 s at four
    days a second: seed 99 from 1938, 38 far guns in a window and 42 on a phone, where there was a rumble or nothing;
    the replay from January 1941, 3 (to mid-July, never more than 3 formations in contact in view). By two minutes of
    each on HEAD, at a far view with a formation in contact 32 and 52 % of the time in seed 99, 13 and 16 % in the
    replay from 1941 (none before June, then 13 to 40 guns a minute to December), 5 and 6 % in the replay from 1938: on
    the "Found" list. The cost, scheduled as the game schedules it: 4.9 % of a core's time at full, 2 of it the room's
    echo kept fed (the rumble alone 1.1 %, the music 8 %).
- [x] R313 **The heartbeat and the timpani in step** (the review's 8; the user's pick). The crisis's heartbeat comes every
  1.20 s, the war's timpani every 1.25 s: between tension 0.55 and 0.84 both sound and drift through each other every
  30 s. The heartbeat every 1.25 s in a phrase of 12.5 s, its drones, tones and swell placed in proportion. AT
  (`music.test.ts`): every heartbeat of 20 crisis phrases is on a multiple of 1.25 s from the music's start, as every
  timpani stroke of 25 war phrases; `soundRender`'s bars for the crisis alone and the mix at *t* ½ kept (R297, R305).
  - Done: `MUSIC_BEAT` (1.25 s, four of the war's eighths), the crisis's phrase ten of them; its drones, tones and swell
    by 12.5 over 12 in place and length, a heartbeat's two thumps 0.28 s apart as before. `music.test.ts` (10; 2 new):
    the 200 heartbeats of 20 crisis phrases and the 200 timpani strokes of 25 war phrases are the beats 0 to 199,
    exactly; through the game's scheduler on a counted context, a step every 200 ms for 70 s, both begin at one moment
    and keep to one beat, and again after the music was off 3.37 s and after a mute (both red with the heartbeat at
    1.2 s). `soundRender`, `music1938` and `soundNews1938` by hand (25 of 25): the crisis alone 0.0573 RMS at full volume (0.0591
    before; bar over 0.01), 0.0286 at the first volumes (0.0295; bar over 0.025), peak 0.474 (0.439); the mix at *t* ½
    0.0595 (0.0614), peak 0.524 (0.451), the three mixes within a factor of 1.22 (bar 2); the news over the music 88
    and 97 % as before; above 300 Hz at *t* ½ 0.0134 on a desk and 0.0381 on a phone. Where both sound (64 s at *t* 0.6
    and 0.7): the same loudness (0.0495 RMS at 0.7 before and after), the peak 0.45 to 0.49 in every 10 s where it was
    0.27 to 0.44 with the drift.
- [x] R314 **The war's music varies** (the review's 4). The war layer's phrase *k* + 2 is phrase *k* note for note (98
  notes: `musicPhrase`'s war branch never asks `musicHash`): one loop of 20 s, heard 55 times over the replay's 1942 to
  1944 at the default speed. Inside ADR-1220 (no tune, no file, every choice from the hash): the progression of each two
  phrases one of several in D minor, the strings' figure one of several, the phrase a section (strings alone, with
  timpani, with brass and the snare), the timpani's figure varied, and from tension 0.75 to 1 the sections fuller. AT
  (`music.test.ts`): of the first 64 phrases no two consecutive pairs alike and 24 or more distinct; a phrase the same
  notes for the same number and weight; at weight 1 more notes on average than at 0, the timpani's strong beats on the
  1.25 s grid at every weight (R313); a phrase 140 notes at most. `soundRender`: the war alone over each of four windows
  of 30 s within a factor of 1.5 in RMS, R297's, R305's and R306's bars kept at every weight (peaks, 0.025 at the first
  volumes, above 300 Hz 0.012 on a desk); `npm run bench -- G --music` in budget.
  - Done: `warPlan` (eight progressions of D minor, four begun at home and four away by turns; four figures of the
    strings' bar; a section a phrase, `warSection`: the strings alone 19 %, with the timpani 41 %, in full 40 %, never
    the strings alone twice; four figures of the timpani's beats) and `warWeight` (tension 0.75 to 1: up to three
    fifths of the phrases with the timpani in full, the brass on both chords, the snare into every bar, the violas, an
    octave above). `music.test.ts` (17; 7 new, R313's two restated: the heartbeat on every beat, every timpani stroke
    that sounds on one, the strokes the game's scheduler gives those the phrases plan): over 1,200 phrases at weights
    0, ½ and 1 no phrase is the one before and no pair the pair before; of the first 64 phrases 63 distinct, of their
    32 pairs 32 (a phrase is the one two before it 7 to 9 times in 2,000, where every one was); the same notes for the
    same number and weight; a heavier phrase holds every note of the lighter; 88 notes a phrase on average at weight 0
    and 115 at 1, 132 at most (bar 140); no string off its chord's root, fifth and octave; as the game plays it a
    phrase has the weight of its tension. `soundRender`'s new test: each section alone at weights 0, ½ and 1 peaks
    0.26 to 0.58, has 0.0319 to 0.0365 RMS at the first volumes (bar 0.025), above 300 Hz 0.0162 to 0.0278 on a desk (0.012)
    and 0.0403 to 0.0645 on a phone (0.015; 2.15 to 2.50 of the desk's, R298's 2), the three sections within 1.07 to
    1.14 of each other (1.5); four windows of 30 s from phrase 12 on within 1.09 at weight 0 and 1.11 at 1 (1.5), the
    quietest phrase 0.0602 (0.05). R310a's low cues over the strings alone 99 to 101 %. The tests that were: the war
    alone 0.0657 RMS (the loop 0.0717), 0.0330 at the first volumes; at tension 1 above 300 Hz 0.0254 on a desk and
    0.0547 on a phone (2.15). `soundRender`, `music1938` and `soundNews1938` by hand, 26 of 26. `npm run bench -- G
    --music` with the fullest phrases: T0 404.0 fps and T2 155.3 (budgets 60 and 30), PASS. Mine, not in the item's
    words (ADR-1225's addendum): a held D under the strings alone, since the timpani were six sevenths of the
    loudness; what the weight adds above 300 Hz is bounded by R298's bar, kept on every phrase of 96 and not only
    where its test reads; and at the full weight two fifths of the phrases with the timpani stay as they are, so
    that the war at its height keeps three sections.
- [x] R315 **No two shots alike** (the review's 5). Two plays of a battle voice are one sound: ±30 cents and 15 % of
  level apart, the noise cut from the same place (`playNotes`: by the note alone); rendered, rifle bursts 0.95 to 1.00
  alike sample for sample. Each play's notes from its hash: bursts of other lengths and gaps, crumps of other counts,
  the roll's swells moved, a wider pitch for the small ones, the noise cut by the play; a shell's landing stays at its
  tracer's flight. AT: `sound.test.ts`: of 16 plays of each of the eight voices no two consecutive the same notes, 8 or
  more distinct for rifles, bombs, flak and dogfights; every hit at its weapon's flight in every variant; a variant's
  notes 16 at most. `soundRender`: two plays' loudness over time (10 ms steps) alike 0.8 or less in the median for
  rifles and flak (HEAD's read first with the same measure); R295's and R296's bars and the nuke's bound hold for
  16 variants of each voice, not the base alone; the close tank fight under 2 % over the clip's knee (1.82 % now).
  - Done: `battlePlay` (the *n*th play of a sound, a count a sound; one of six shapes of rifles and four of each
    other, dealt as from a bag, `battleShape`; its own gaps, pitches and levels; a detune of ±200 cents of rifles and
    flak, 150 of a dogfight, 60 of bombs, 30 of the guns; its own place in the noise). `sound.test.ts` (28; 3 new,
    each red under a mutation of what it asks: one count for all sounds, the noise's place or the pitch not given to
    the context, the bags' rule off, a shell's hit 20 ms early, a burst over 0.24 s): of 2,000 plays of each sound no
    two running of one shape or with the same times; 600 bags each every shape once; of the first 16 plays 16 told
    apart by when their notes come of rifles, bombs and dogfights, 9 of flak (bar 8); the hit at the tracer's flight
    in every play of a tank gun, a shell and a ship's gun; 2 to 12 notes a play (bar 16); through `Sound.battle` on a
    counted context fifteen voices of five sounds by turns are each its sound's next play, note by note. `soundRender`
    (4 new; with `soundBattle1938` and `sound1938` by hand, 22 of 22): two plays running alike 0.45 in the median of rifles (0.12 to
    0.83) and 0.52 of flak (0.35 to 0.74), where the written sound at ±30 cents, main's play, reads 1.00; sample for
    sample rifles and flak 1.00 before and 0.00 now. Of 16 plays of each sound: every peak 0.31 to 0.90 (bar under
    0.99), every one quieter than the nuke read alike (0.1136 at most for 0.1323) and over 0.005 (0.0145 at least),
    over 0.38 to 0.94 s after its notes (bar 1.7); a tank gun 68.7 to 73.8 % under 250 Hz (bar over 50) and rifles
    0.0 % (under 10); the quietest tank gun 3.64 times the loudest rifles (bar 3) and the shortest ring of a tank gun
    0.54 s over the longest of rifles (bar 0.5). The close tank fight 1.54 % over the clip's knee where its test reads
    it (1.82 % before) and 1.42 to 1.85 % at seven other places in the plays (1.75 to 1.95 % on main by where its
    count stood), 0.2415 to 0.2562 RMS (0.2537; bar 0.15); every cue of the news 83 to 99 % of its level alone over
    it at three places (84 to 99 % on main by the same measure; bar 60). Mine, not in the item's words (ADR-1225's
    addendum): a burst of rifles is 0.24 s to its last crack at most where the written one is 0.32, and a tank gun's
    and a shell's low thumps are drawn a little under written, both so that R296's and R294's bars hold on the plays
    as on the written sounds; the plays are read with the compressor open, as the game plays them (the tests that
    were read a sound 10 ms into a new context: the list below); the news over the fight has a second test, by
    R310a's measure. Thinner than main's in one place: with a play's own level in (15 %, as on main) the quietest tank
    gun is 3.34 times the loudest rifles over the 16 and 2.99 at the worst pair of 96 of each, main's 3.25; on average
    4.4 times for main's 4.0. By the loudness over time the large sounds stay alike (bombs 0.93, a dogfight 0.87):
    the bar was set for rifles and flak. The written sounds are no longer what is played; their tests stay as the
    design's record.
- [x] R316 **One balance at every main volume** (the review's 6; the user plays at the default 50 %: that balance is
  kept). The main volume stands before the compressor: from 100 % down to 25 % the music and the cues fall 12 dB and a
  close fight 6.7 dB, so a fight is 13 dB over the music at the default and 9 at 100 %, and `renderBattleMix` pins the
  fight's balance at full volume only. The volume after the compressor, the drive into it the default's. AT
  (`soundRender`): at 25, 50, 75 and 100 % the music's and the close tank fight's RMS move within 1 dB of each other
  from step to step; at 50 % each of the music, the fight, a cue alone and a cue over the fight within 0.2 dB of HEAD's
  render at 50 %; peaks under 0.99 and the fight under 2 % over the clip's knee at every step; the volume's law at 75
  and 100 % measured for two or three candidates with R294's tests on each, and what differs from the question's "music
  and cues about 4 dB quieter at 100 %" or "steps even in dB" put to the user as proposed (ADR-1225 (6)).
  - Done: the drive into the compressor is the default volume's at every volume, and the main volume is a gain after
    it (`volumeGain`, `VOLUME_DB`): −6, 0, +1 and +2 dB at 25, 50, 75 and 100 %. Not even in dB: put to the user with
    a table and two samples, and the user's "Keep as built" (ADR-1226). The item's figures read again on main: from
    100 % to 25 % the music fell 12.0 dB and the fight 7.5 (not 6.7), and the fight was 14.0 dB over the war's music
    at the default and 10.7 at 100 % (not 13 and 9). `soundRender` (21; 2 new; with `music1938`, `soundNews1938`,
    `soundBattle1938`, `sound1938` and `soundUi1938` by hand, 38 of 38): at 25, 50, 75 and 100 % the war's music
    −34.83, −28.81, −27.81 and −26.81 dB, the close tank fight −20.79, −14.77, −13.78 and −12.90, the fight 14.04,
    14.04, 14.03 and 13.91 dB over the music (bar: within 0.25 dB of the default's at every step; the item's, 1 dB from
    step to step); at 50 % the music, the fight and each of the eight cues alone and over the fight are main's to the
    fifth figure (bar 0.2 dB); the fight's peaks 0.900 at the most (bar 0.92: as at the old 100 %; the music's and the
    news's under 0.99) and the fight 1.23 to 1.62 % over the clip's knee at 100 % at the three places read at every
    step, 1.11 to 1.62 % at the eight of R294's and R315's tests (bar 2; the old 100 %: 1.42 to 1.85); the nuke's and
    the war's cue 98.9 and 98.1 % of their level alone over the fight at every step (bar 60). The top measured for
    four laws with R294's bars on each (+2, +2.5, +2.69 and +3 dB: 1.62, 1.90, 2.00 and 2.15 % over the knee at the
    worst): +2 is the question's own figure, the music 4.00 dB quieter than the old 100 %, a close fight 0.8 dB
    quieter. `sound.test.ts` (29; 1 new, the law; R292a's test of the volume restated on the new gain, with the drive
    unmoved at every volume and when muted). The unit tests of the volume and the two new render tests each red under
    a mutation of what it asks (the volume not by the law, a mute not silent, the drive by the volume, the default's
    gain not 1, a step down, no way to silence; the volume after the limiter; the volume before the compressor). Mine,
    not in the item's words
    (ADR-1225's addendum): the volume is between the compressor and the limiter, not after both (after both a close
    fight's peaks read 0.94 to 0.98 at +2 dB and 1.01 at +2.5; before the limiter 0.89 to 0.90, the balance 0.13 dB
    off at 100 %); 25 % is half the default (the music and the news as they were at 25 %, a close fight 1.2 dB
    quieter); five tests of a sound's own level (R312's far front in `soundRender` and in `soundBattle1938`, R292b's
    interface sounds, R298's and R306's music above 300 Hz, R314's sections) are read at the default with each bar at
    half, the readings half the old 100 %'s to the figures read (four had failed at the new 100 %; no mutation was
    run on them); the tests left as they are read the new 100 %, 4 dB quieter for all the compressor does not hold.
    At 75 and 100 % the control now adds 1 dB a step: a louder game is the device's volume.
- [x] R317 **A cue of their own for nuclear news with no blast** (the review's 7). A new nuclear power and a bomber
  stopped (`NuclearPower`, `NukeIntercepted`) play the nuke's cue, the loudest. A ninth cue, an alarm, for the two;
  the blast for a strike alone. AT: `sound.test.ts`: the two kinds ask for the alarm, a strike for the nuke; its place
  in `CUES` after the nuke; `soundRender`: its bars as every cue's (R292a, R310a's above 300 Hz), the nuke a tenth over
  it; `sound1938` or a unit case: a strike and a new power in one message sound the nuke.
  - Done: the alarm, a ninth cue and second of `CUES`: an air-raid siren winding up, two voices a minor third apart
    rising an octave in 1.45 s and swelling (`CUE_NOTES.alarm`). A bomber stopped and a new nuclear power ask for it, a
    strike alone for the nuke. `sound.test.ts` (30; 1 new, and the kinds' and the pace's tests with the alarm in): the
    two kinds ask for the alarm and no other does, `NukeCasualties` alone for the nuke; `CUES` begins nuke, alarm,
    war; a strike and a new power in one message sound the nuke, by the ticker's new rows in either order, by the
    message's news and through `Sound.onTicker`; a new power alone gives the alarm's notes to the context. Red under
    each of seven mutations (a new power the blast, a bomber stopped the blast, a strike the alarm, the alarm after
    the war, the alarm before the nuke, the alarm out of `NUCLEAR_CUES`, the pace by the nuke alone).
    `nuclearPower1938.test.ts` reads the alarm. `soundRender` (22; 1 new; with `sound1938`, `soundNews1938`,
    `soundBattle1938`, `nukeInterceptTold1938`, `music1938`, `soundUi1938` and `maxLoop1938` by hand, 41 of 41): by
    every cue's bars the alarm peaks 0.198 (0.204 at the most over a play's detune; bar 0.99), has 0.0485 RMS (0.01),
    is over 2.31 s in (3.15), has 81 % of its loudness above 300 Hz (80 and 82 % at the detune's ends; bar 50); the
    nuke is 1.73 over it and 1.32 above 300 Hz (bar 1.1); over a close tank fight it keeps 99 % of its level alone
    (bar 60) and 100 % at three places in the plays. Its own test: the pitch rises 5.7 semitones from 0.4 s to 1.1 s
    (bar a third of an octave), its first 0.3 s is 29 % of its 0.3 s from 0.7 s (bar 40), its loudest tenth of a second
    34 % of the blast's (bar half), and the nuke is 1.29 over it above 300 Hz at the nearest pair of the two plays'
    pitches (bar 1.1 at every pair); red under each of four mutations (no rise, no swell, twice as loud, a quarter
    louder). Mine, not in the item's words (ADR-1225's addendum): the alarm is outside the loud cues' bucket as the
    nuke is (`NUCLEAR_CUES`), since its two events were the nuke's and always sounded; the test of what it is; R316's
    test of the default reads the eight cues that were against main, the alarm by R294's bar alone. One case of when
    a cue sounds changes, by the cooldown: a strike within 1.2 s of a bomber stopped was held behind that event's
    blast and now sounds at once over the alarm.
- [x] R318 **A sound for the played nation's alerts** (the review's 11). An alert of the nation played (R281: a war on
  it or by it, a war joined, its capital taken, a peace of its own, an army massing on its border) sounds as any
  nation's news. A short call before the news's own cue, on the cues' channel, once an alert. AT: `sound.test.ts`:
  a new alert row sounds the call and its event's cue after it, once; none watching, none for a row told before
  (a load), none with the event sounds off; `newsForPlayer1938`: a war declared on the nation played asks for the call
  within the message of its alert, another nation's war for none; `soundRender`: the call's bars as an interface
  sound's, under the war cue's loudness.
  - Done: the call (`CALL_NOTES`), a field telephone's ring cut short: nine strokes 28 ms apart on two gongs a minor
    third apart (1,250 and 1,500 Hz), 0.29 s, 3 % of it in the room. A statistics message with an alert's row not
    told before sounds it, and the alert's own cue when its notes are over (`callOfAlerts`, `cueOfNews`, `paceCall`;
    `Sound.onTicker` has the message's alerts from `game.tsx`). `sound.test.ts` (32; 2 new): a new alert row sounds
    the call's notes and then its event's cue 0.29 s on (each of `ALERT_KINDS` has one, a war joined the war's),
    once; none watching; none for a world's first message, a row told before or a load; none with the event sounds
    off, muted or at 0, and what came then is told; the battles dip once under both; the cue after the call (the
    alert's own before another nation's war; the blast, the alarm and a nation's bell not put aside for it); the
    pace (three with no wait, then one in 5 s, none while one rings, the news's bucket apart). `music.test.ts` (18;
    1 new): the music as it is under the call, down when the cue begins. Red under each of 34 mutations of the
    rules, the pace and the notes. `newsForPlayer1938` (4; the third extended): with no nation played Brazil's war
    on Mexico asks for a cue and no call; Poland played and Germany declaring on it, the call is asked for in the
    message of its alert and not before; Argentina's war on Chile then asks for a cue and no call; a load for none.
    Red with the alerts not given to the sound. `soundRender` (23; 1 new): by the interface sounds' bars at the
    default the call peaks 0.069 (bar 0.15), has 0.0145 RMS (floor 0.0025), is 0.29 s of notes (0.3) and over
    0.47 s in (0.6); it is under the war's cue (0.0261; with the context warm 0.0165 for 0.0276), has 99 % of its
    loudness above 300 Hz (bar half) and nine strokes 28 ms apart (bar 24 to 32). Red under each of eight mutations
    of its notes (twice as loud with the room and without; an eighth as loud; five times the room; low gongs; five
    strokes 56 ms apart; ringing to 0.45 s; a held pair under the strokes). By hand with the two: `sound1938`,
    `soundNews1938`, `soundBattle1938`, `soundUi1938`, `music1938`, `nukeInterceptTold1938`, `maxLoop1938` and the
    three `nukeAlert` specs, 51 of 51. Mine, not in the item's words (ADR-1225's addendum, twelve points): the
    sound; the cue after the call is the alert's own before another nation's louder news, with the blast, the alarm
    and a nation's bell not put aside for it; a war joined has the war's cue; the call's own pace ("once an alert"
    holds at a day a second; 95 to 98 % of the alerts' messages keep their call at four days a second, 69 to 70 % at
    Max); call and cue each by its own pace; one call a message; the music up under the call; played as written; no
    held tone under the strokes; counted apart (`called`); the bars beside the item's; by the "Event sounds"
    switch. Found in passing (the list below): the played nation's own end is no alert; the 440 Hz entry's cause
    measured.
- [x] R319 **The music answers the nation played in seconds** (the review's 9; ADR-1225 (4)). With a nation played the
  tension eases over a month of the game: war coming to it in a quiet world leads the music after 36 to 90 days, 36 to
  90 s at the default speed and 14 to 36 min at ×1. Played, it eases in real seconds (a constant of 6 s); watching as
  before. AT (`music.test.ts`, a clock given): played, from 0.05 to a war fought with half its men on the fronts, the
  crisis leads within 4 s and the war within 12 s at every speed from ×1 to Max and paused; a war of two seconds of
  real time (Max) moves the tension by a third of the way or less; watching, a month two thirds of the way as before.
  `music1938`: R298's and R304's cases at their new values, read after the ease.
  - Done: with a nation played and living the tension eases toward its own over seconds of the clock (`easePlayed`,
    `TENSION_SECONDS` 6), the same at every speed and paused: a statistics message says what it eases toward, the
    clock moves it (`Sound.tensionMoved`) and the music's timer tells the music (`musicStep`). Watching, and from
    a played nation's end, the world's over the game's month as it was. `music.test.ts` (19; 1 new, and R298's
    ease in seconds): played, from 0.05 to 0.875 the crisis leads after 2.1 s and the war after 9.9 s at each of
    the nine speeds and paused (bars 4 and 12 s), the music's levels those of the tension; no message moves it by
    itself; a war of two seconds at Max moves it 28 % of the way (bar a third) and it falls back; watching, a
    minute of the clock moves nothing and a month of the game 63 %; the played nation's end moves nothing at its
    message nor in the minute after, then the world's month. Red under each of nine mutations (played by the
    game's hours; by both; watching by the clock; the new figure over the seconds past; a jump at its end; the
    timer telling nothing; 12 s; 3 s; another nation eased to), and under 3, 4, 9 and 12 s with the constant's
    own assertion out. `music1938` (10; 1 new): Sweden played, at peace 0.051; Germany's war on it, 0.052 of
    0.556 at its message; the game paused and no statistics more, the layers come within 0.05 of the levels of
    0.556 (the tension then 0.534). Red with the timer telling nothing and with the old rule. R298's browser case
    as it was, green. By hand with it: `contextLost1938`, `soundRender`, `newsForPlayer1938`, `sound1938`,
    `soundNews1938`, `soundBattle1938`, `soundUi1938`, `nukeInterceptTold1938`, `maxLoop1938` and the three
    `nukeAlert` specs, 60 of 60. By the layers' faders, in a render of the game's graph: the crisis leads 3.4 s
    after the war came and the war 11.4 s, where the month at a day a second gave 11.2 and 50.2 s. Mine, not in
    the item's words (ADR-1225's addendum, nine points): the clock moves it between the statistics; a message
    moves nothing by itself; the world's part of it with it; the played nation's end; `music1938` has no case of
    R304 and R298's has no ease in it (R298's unit case is the one rewritten); no bar in seconds in the browser;
    later than it was at 256 h a second and at Max, as the item's bars ask (the user may change it); what holds
    the constant; the fall as quick as the rise (the crisis back 4.0 s after a war's fighting ends, by the rules:
    not read in a running game).
- [x] R320 **No news from a hidden tab** (the review's 10). The music and the battles stop on a hidden page; the
  cues go on (`Sound.play` asks nothing of it). Hidden, no cue and no interface sound; the news it missed is not
  sounded when the page is shown again. AT: `sound.test.ts`: hidden, a war declared asks for nothing and counts as
  heard; shown again, the next new row sounds, the missed one not. `sound1938`: the page hidden (its `visibilitychange`),
  at ×5 and Max 20 s each in both worlds: `sounded` unchanged; shown, a cue again.
  - Done: a hidden page is as one with its sounds off (`Sound.hidden`, read by `onTicker`, `tell` and `ui`; the
    battles and the music read it as they did): no cue, no call and no interface sound is asked for, no pace drawn
    on, and what came counts as heard and as told. `sound.test.ts` (33; 1 new): hidden, a war declared and ten more
    on the nation played ask for nothing, hold nothing and call for nothing, a cue asked for outright and the four
    interface sounds neither; shown, the eleven rows still on the ticker and among the alerts ask for nothing, and
    the capital taken next is the cue (not the war's) after its call; no pace was drawn on, so of three wars with
    no wait after it two sound and one is held, as buckets of three give, and after ten more hidden seconds of
    wars three sound with no wait. Red under each of eight
    mutations (the news paced while hidden; a cue asked for outright; the news as before; the interface; the
    hidden news not heard; its rows not heard; its alerts not told; never hidden). `sound1938` (3; 2 new, the
    replay and 1938 seed 99): the flag forced, the music's notes stop; 20 s at a day a second and 20 s at Max (run
    alone 614 and 301 days, 145 and 291 rows of news): nothing asked for, sounded, held or called, no interface
    sound, no note of the music; shown and paused, nothing; an interface sound again, and at Max a cue after 1 s.
    Red under each of five mutations in both worlds (the news as before: 10 and 6 cues in those seconds; paced
    while hidden; a cue asked for outright; the interface; the music left playing). By hand with it:
    `soundRender`, `newsForPlayer1938`, `soundNews1938`, `soundBattle1938`, `soundUi1938`, `music1938`,
    `contextLost1938`, `nukeInterceptTold1938`, `maxLoop1938` and the three `nukeAlert` specs, 62 of 62. Mine, not
    in the item's words (ADR-1225's addendum, nine points): the call and a cue asked for outright too; no pace
    drawn on; a cue already begun rings out; nothing done at the page shown; the interface's own line; the forced
    flag and its control; a real background tab still untried (the app's browser pane does not hide one); no
    sample.
  - The user, 8 December 2026: "R320 works" (their own check, a real tab in the background; ADR-1228).
- [x] R321a **Pause and the speed heard** (the review's 12). Pause and the speed change by key or button with no sound
  of their own. Two interface sounds: a pause (a falling pair, a rising one to go on) and the speed's tick, higher the
  faster. AT: `soundUi1938`: Space twice asks for the pause and the go; each speed key and button for the tick, its
  pitch rising over the nine levels; none with "Interface sounds" off; `soundRender`: their bars as every interface
  sound's.
  - Done: three interface sounds more (`UI_NOTES`): the pause (two soft notes falling a fourth, D5 to A4), the go
    (the same two rising) and the speed's tick (one note at its level's pitch, `speedPitch`: A4 at the slowest, a
    level a step up A, D, E and G, two octaves up at Max). Asked for where the clock is changed (`Hud.togglePause`;
    `Hud.setSpeedLevel` when the level is another), so by key as by button; the bar's pause and speed buttons and
    an alert's pause have that sound alone (`data-own-sound`). `sound.test.ts` (34; 1 new): the pause falls and the
    go rises on the same two notes, the second after the first; nine pitches, each a whole tone to a fourth over
    the one before, a level out of range the nearest's; the tick's notes at its pitch on the context and the pitch
    on record; the gap's rule for them; none turned off. Red under each of fourteen mutations. `soundUi1938` (4; 1
    new): the game as it opens asks for none; Space is the go and then the pause (it opens paused) and the bar's
    button the same with no click beside it; `,`, `.` and the two buttons a tick a level at the level's pitch,
    each higher than the one below, none at either end of the range; an alert's pause the same sound alone; the
    time-lapse opening the pause with its button's click, and Space there no sound of the clock's; with
    "Interface sounds" off none, on again the tick. Red under each of fourteen mutations. `soundRender` (24; 1
    new): the three within every interface sound's bars, and the tick at each of the nine levels within them and
    loudest at its own pitch by 16.5 dB at least over any other level's (bar 6 dB); red with the render at one
    pitch. By hand with them: `sound1938`, `newsForPlayer1938`, `soundNews1938`, `soundBattle1938`, `music1938`,
    `contextLost1938`, `nukeInterceptTold1938`, `maxLoop1938`, the three `nukeAlert` specs and the eight that
    press the pause or the speed's controls (`speed.spec`, `timeLapse1938`, `settings1938`, `ticker1938`,
    `chromeCover1938`, `godMove1938`, `phoneLayout1938`, `worldBuilding1938`), 107 of 107. Mine, not in the
    item's words (ADR-1225's addendum, ten points): whoever pauses, the pause sounds (the time-lapse, a strike's
    pause), and the game as it opens makes none; one sound a press; where the three stand among the seven and
    what the gap of 80 ms does to them; a key held repeats faster than the gap (by a probe: four of eight ticks
    asked for, and a held Space a rattle of pauses); the notes, in the music's keys, written twice (the first go
    was the order's figure an octave down); the tick's length and its pitch's bar; the tick and the select of a
    kind; a little louder the faster; Space with a control in focus, and the first key on a fresh page, sound;
    the samples.
- [x] R321b **Music on the title screen** (the review's 12; the user's pick). The title is silent. The peace layer
  there once the browser lets the page sound (a press on the title that starts no game, or at once where it lets it),
  at the settings' main and music volumes, let go as a game opens. AT (`music1938` or `title.spec.ts`): after a press
  on the title's Advanced the music's notes go and the layers read the peace alone; with the music's volume 0 none;
  a start pressed, the game sounds with no press in it as before (R298's case green).
  - Done: `titleMusic.ts`: a `Sound` on the title with the music alone wired, tension 0, the stored main and music
    volumes; the audio asked for on a click after the control's own handler, or by a key not on a control, and tried
    as the page opens; every way to a game from the title lets the music go first. `music1938` (5 new, each red under
    its mutation of eight): no note before a press; after a press on Advanced, or a key as the page's first input,
    notes, and the layers read peace 1, crisis 0, war 0; none at a music volume of 0, none at a main volume of 0; a
    start's button held down and let go as the first press: no note and the music off in the click itself, and the
    game sounds with no press in it; back from a game by Main menu the title sounds with no press there; a title left
    and brought back as it was by the browser's Back plays again. R298's case green. By hand: the thirteen specs that
    open the title, 97 of 97, and the sound specs that set the volumes; in the app's own browser the title sounded as
    it opened (98 notes, the peace alone). No sample: the layer is the one the user has heard.

## Batch 68 — the flaws found: the user's pick of 8 December 2026 (ADR-1228), taken before R321b

The user, with their answers on Batch 67's samples: "Fix the flaws found." The seven entries of the list below that
were put to the user in that walk through the open questions, each as it stood on the list with its acceptance test
added. The list's other six (the director's cuts, the heroes' four, the five browser tests) stay on it: not in that
walk, the user's to say. The order is the builder's: the small ones first, R324 and R325 back to back with one reading
of `soundRender`'s figures, R326 measured after them.

- [x] R322 **A held Space pauses and resumes at the key's repeat rate** (run at R321a by a probe, 8 December 2026;
  since PLAN 1.8 of 2 October, in every release): `Hud.installKeys` takes each repeat of a held key as a press, so
  Space held toggles the pause at the key's rate (31 times in 1.8 s with the repeats sent 33 ms apart in Chromium; a
  keyboard's own repeat not tried) and leaves the game in either state. Since R321a it is heard: 16 pauses in that
  time, each go but the first held back by the gap of two interface sounds. A held `.` or `,` runs to the end of the
  range, which may be wanted. Cost as guessed: small (Space passes over `KeyboardEvent.repeat`; a case in
  `speed.spec.ts`). AT: `speed.spec.ts`: Space held (the repeats of a held key sent) changes the pause once, in the
  game and in the time-lapse; `soundUi1938`: one sound for it; a held `.` runs up the range as before.
  - Done: `Hud.installKeys` passes over a repeat of Space (`KeyboardEvent.repeat`), in the game and with the
    time-lapse open; `,` and `.` repeat as before. `speed.spec.ts` (new case): Space held through eight and through
    seven repeats changes the pause once each time (the worker's read after the first), pressed again it is a press, `,`
    and `.` held through two repeats go three levels; `timeLapse1938`: held through seven repeats the time-lapse
    plays, the game still paused; `soundUi1938`: held, one go. The three specs 10 of 10; each case red with the
    line out (`timeLapse1938` at its held-Space line in both worlds). A press that is no repeat is as it was.
- [x] R323 **The played nation's own end is not one of its alerts** (seen at R318, 8 December 2026; since R281 of 1
  December, in no release yet): `ALERT_KINDS` has its wars, its peace, a capital taken from or by it, an army massing
  on its border and a puppet's revolt, and no annexation, elimination or collapse of the nation itself. A player whose
  nation is annexed at a peace has the peace's alert, and of the end itself the ticker's row as any nation's: no alert
  of its own (`alertRows`; what else the interface says of a played nation that has ended was not read). The call
  (R318) is followed by the bell when no other nation's war is in the same message and by the peace's bells or the
  capital's drum when one is (neither of seed 7's two such ends in eight years at a day a second, one at 256 h a
  second, both at Max; before R318 the bugle of that war). Cost as guessed: small (the three kinds in `ALERT_KINDS`
  for the nation itself, the alert's words and its Show, a case each in `playerAlert.test.ts` and `newsForPlayer1938`;
  the bell then follows the call by `cueOfAlert`). AT: `playerAlert.test.ts`: the played nation annexed, eliminated or
  collapsed is an alert of its own, another nation's is none; `newsForPlayer1938`: the alert in the running game with
  its words and its Show; the pin of seed 99 as it was.
  - Done: `END_KINDS` (annexed, collapsed, destroyed) in `ALERT_KINDS`, taken by `alertRows` for the nation itself
    (`a`) alone, and "destroyed" passed over when it follows that nation's annexation or collapse of the same hour
    (the log has both rows; the alert is one). The words are History's ("Hungary was annexed by Germany"), Show goes
    to the capital its columns hold after the end (annexed or destroyed where it stood; collapsed, Poland's 37 cells
    from Warsaw on seed 99, not traced), and the call is followed by the bell (`cueOfAlert`, as it was), with a
    peace's alert in the same message too. `playerAlert.test.ts`
    (4; 1 new): each of the three ends one alert of its kind with its words and a place, the log's two rows, none
    for the annexer, a neighbour or a far nation, none again; red under each of four mutations. `newsForPlayer1938`
    (5; 1 new): Hungary played and annexed: one alert, its words, one call and the bell after it, Show to its place,
    and Brazil's collapse after it no alert and no call; red with the second row told. By hand with it:
    `frontOrders1938`, `music1938`, `sound1938`, `soundNews1938`, `soundUi1938`, 27 of 27. Mine (ADR-1228's
    addendum): told once of two rows; no alert to an annexer; nothing new on the screen of a nation that has ended
    (the bar's label turns to "Playing #13": on the list below). The pin of seed 99 as it was (the gate's run);
    `sound.test.ts`'s table of every alert's cue has the three, the bell.
- [x] R324 **Every struck tone begins with a tick at 440 Hz** (seen at R310a, 7 December 2026; since the first
  release, PLAN 3.12d, and on every note of the music since R297): `playNotes` gives an oscillator its pitch by
  `setValueAtTime` at its start, and Chromium plays it at an oscillator's default 440 Hz until the next render block,
  up to 2.9 ms (read in a bare `OfflineAudioContext`: the first samples are 440 Hz's; with `frequency.value` set they
  are the note's). A player hears a faint tick on the bells, the drum, the interface's blips and each note of the
  music, loudest where a note rises fast. It also turns a note's phase by where it starts, so one sound placed twice
  is not the same samples: `soundRender`'s "heard over" tests read a cue against itself at 51 to 97 % with nothing
  else in the render. Cost: a line and a pass over `soundRender`'s figures, which all move a little; an hour or two.
  Measured at R318 (8 December 2026): the phase at a note's start is anywhere in a cycle by where the start falls in
  its block of 128 frames (none with the pitch set outright), and two notes of one pitch written a whole number of
  cycles apart read 0.37 to 1.96 of one's peak together where 2.00 is written. No sound can be written as one tone
  struck over itself held: R318's call has each stroke ring alone for that. AT (`soundRender`): a tone struck anywhere
  in a render block begins at its own pitch (its first samples the note's, the same wherever the start falls in the
  block); a cue read against itself placed at another time 99 % or more; every bar of the suite kept, a bar a figure
  now misses put to the user and not moved.
  - Done: `playNotes` sets an oscillator's pitch outright before the anchor of its glide: one line. `soundRender`
    (25; 1 new, with `renderBare`: notes with nothing after them): a 1760 Hz and a 110 Hz tone struck at five places
    in a render block are the tone as written over their first 256 frames within 0.82 and 0.44 % (6 to 186 % off
    with the line out, by the place) and the same samples at each place; every cue's notes placed 61 frames on are
    100.0 % of themselves; noise through each filter and a sawtooth through its lowpass are the same samples at
    every place with no change (a filter shows no such fault: the line tried there left every loudness as it was
    and the fight's peaks 0.003 apart, and is not in).
    Every figure of the suite moved a little, and five bars were missed. Three are met: (1) R296's ring, the tank
    gun's half second over rifles: the shot's first 20 ms are louder now, as written, and the ring is read against
    them (0.86 s, exactly the half second over): its roll's last swell 40 ms later, 35 ms shorter and three
    tenths louder: 0.90 s written (0.92 before R324), 0.58 s over rifles between any two of sixteen plays (0.54
    before). (2) R294's news over a close fight: the air's cue read 17 % at its one place (137 % before): of the
    two cues that lower nothing under them the figure went by the place at every build (the air's -15 to 137 % at
    six places before, -14 to 154 % now): those two are read at six and the mean taken, 88 % and the town's 112 %
    (38 % and red with the air's cue at half its level in the mix): a measure changed, so **put to the user** too.
    Two are the same figure, **put to the user** (ADR-1228's addendum): R316's record of the default's levels,
    0.2 dB a bar, read again: the close tank fight 0.2007 for 0.18259 (+0.82 dB; at eight places of a game's plays
    -0.1 to +1.1 dB, half a dB as a rule), the music at tension a half +0.28 dB, the cues within 0.2 dB alone.
    Nothing clips: the fight peaks 0.890 at 100 % with 1.71 % of samples over the clip's knee (1.23 %; bar 2 %).
    `sound.test.ts` 53 of 53 with `music.test.ts`. By hand: `soundRender`, `sound1938`, `soundNews1938`,
    `soundBattle1938`, `soundUi1938`, `music1938`, `contextLost1938`, `newsForPlayer1938`, 59 of 59. Samples to the
    user, before and after: the bells, the interface, a tank gun, a close fight, the war's music.
- [x] R325 **The render tests read a sound alone through a compressor not yet open** (measured at R315, 8 December
  2026; since R292a of 5 December, in no release yet; R310a's test noted it of the music): `renderOffline` plays a
  sound 10 ms into a new context, whose compressor lets its first 60 ms through up to four times too quiet. The game's
  context has run since the first press, so a player hears nothing of it: what it bends is the record. Read after 0.3
  s of the context running, the written battle sounds are up to 44 % louder than `soundRender`'s figures (flak 0.0218
  and 0.0315 RMS, its first burst a fifth of its second cold; bombs 0.0586 and 0.0810, a ship's gun 0.0771 and 0.1037,
  a tank gun 0.0686 and 0.0874, rifles 0.0182 and 0.0211) and the cues up to 20 % (the town's; the nuke 0.1209 and
  0.1323). The written tank gun's ring is then exactly 0.50 s over the written rifles', where R296's bar (half a
  second) reads 0.56. R315's plays are read warm and hold the bar between any two (0.54 s); the tests of the written
  sounds and cues are as they were, and so are the levels R292 to R296 set by their figures. Cost: `renderOffline`'s
  `warm` on every caller and a pass over `soundRender`'s figures and bars (R292a's floors, the nuke a tenth over every
  cue, R296's ring), half a day; one pass with R324 above, which moves the same figures. AT
  (`soundRender`): every figure of a written sound or cue read with the context 0.3 s old, as a player hears it; every
  bar kept on the warm figures; one a warm figure misses (R296's ring at exactly its half second) met by the sound,
  with a sample, or put to the user as the bar's change.
  - Done: `renderOffline` and every render of a written sound over it (a cue, a cue with no room, an interface
    sound, the call, a battle sound) are warm unless asked cold. `soundRender` 26 of 26 (1 new: each of the five
    renders is as one asked warm and its first 60 ms 1.7 to 4.9 times a cold one's; red with any one's rule put
    back to cold). No bar missed and none moved; no sound changed, so no sample. The record, cold to warm (RMS at
    full volume): the nuke 0.0845 to 0.0975 (peak 0.579 to 0.838), death 0.0549 to 0.0636, capital 0.0475 to
    0.0546, peace 0.0402 to 0.0443, return 0.0437 to 0.0462; flak 0.0141 to 0.0207, bombs 0.0372 to 0.0554, a
    ship's gun 0.0500 to 0.0757 (peak 0.260 to 0.678), a tank gun 0.0513 to 0.0616, rifles 0.0116 to 0.0134. R296's
    ring: the written tank gun 0.88 s for rifles' 0.36 (0.52 over; R324's swell is what holds it), 0.58 s between
    plays as before. The nuke above 300 Hz 57 % of itself (61; bar a half). A cue over the fight or the music is
    95 (the death over the fight) to 100 % of itself alone where it read 100 to 107; of the two read at six places
    the town's mean 101 % (112) and the air's 85 % (88). The interface at the default: the click's peak 0.142
    and the selection's 0.081 where the cold record said 0.025 and 0.016 (bar 0.15: held, by 0.008 for the
    click); the speed's tick 0.096 (0.018), its pitch 14.0 dB or more over any other level's (17.2). The call's
    bars are on its warm figures too (the cold ones kept, asked for). By hand: `soundRender`, both projects.
- [x] R326 **The bells are up to 5 dB louder or softer from one play to the next** (seen at R310a, 7 December 2026;
  since R292d of 5 December, in no release yet): a play's detune (±30 cents, R292a) moves a pure tone against the
  room's echo of it. The peace's bell reads 0.047 to 0.084 RMS over the range (0.0566 at every pitch with no room),
  and above 300 Hz it is as loud as the nuke at +30 cents. A player hears the same news now soft, now loud. Cost: an
  hour or two (the echo's share turned against the detune, or the detune narrowed for pure tones). AT (`soundRender`):
  each bell cue's RMS over a play's detune (−30, 0 and +30 cents and between) within 1.5 dB of its written pitch's,
  over the whole range and above 300 Hz; the nuke a tenth over every other cue above 300 Hz at each of those; the room
  still heard (R292d's bar). A sample before the commit.
  - Done: a bell has one pitch. The death's and the peace's cues are played as written (`CUE_DETUNE`, `cuePitch`),
    their level still varied by a play's 15 %; every other cue keeps its 30 cents. Measured first on the tree after
    R324 and R325 (warm, every 5 cents): the peace's bell 3.6 dB under to 2.4 over its written loudness (1.5 dB
    off within 5 cents, so no narrower range would do), at +25 cents 0.0573 RMS above 300 Hz for the nuke's
    0.0550; the death's 1.7 dB under above 300 Hz at -30 cents; the capital's drum 1.2 dB, every other 0.7 dB or
    less. With no room and nothing after the notes all three are level within 0.3 dB: the room's doing.
    `soundRender` 27 of 27 (1 new: each cue at 13 pitches of its own range, or its one, within 1.5 dB of itself
    as written over the whole range and above 300 Hz, the nuke's quietest a tenth over every other's loudest
    there. With the peace's range put back: red at its first reading past the bar, 1.64 dB, and with that line
    made soft red at the nuke's too, 0.0550 for the peace's 0.0573; with the death's: 1.67 dB); `sound.test.ts` (the
    bells' every play at the written pitches with its level varied; red with the game's play taking the bare
    variation). R292d's room is as it was (the peace's 46 %, the death's 37 % of the dry cue). By hand: the eight
    sound specs, 61 of 61. Sample to the user: the peace's bell four times and the death's twice, before and after.
- [x] R327 **The soft clip does not hold a peak under 0.99** (measured at R316, 8 December 2026; since R294 of 5
  December, in no release yet): R294's test says "the soft clip's peak is under 0.99 by its making", and its curve
  does end there, yet with 2.5 dB more into it a close tank fight's peak read 1.012, and 1.002 at 2.69 dB (R316's
  first build, the volume after the limiter). Nothing the game plays reaches it: the limiter stands before the clip
  and a close fight peaks 0.89 to 0.90 at 100 %. The cause was not looked for (the shaper is oversampled twice;
  untested). A fix would be the comment's words, or a bound after the shaper; it matters to whoever next puts more
  level into the clip. AT (`soundRender`): a close tank fight with 6 dB more into the clip than the game plays peaks
  under 0.99, or, if the clip is left, the test's and the comment's words say what it holds and from what level; what
  the game plays (a close fight at 100 %) sample for sample as before within the test's tolerance.
  - Done: the cause, then a bound. The clip's curve tops out at 0.9894, but the shaper is oversampled twice and its
    resampling overshoots the curve on a bent peak: the close fight at 100 % with 2.5 dB more into the clip peaked
    0.984 to 1.006, with 3 dB 1.007 to 1.026, with 6 dB 1.07 to 1.10, with 12 dB 1.21 to 1.26 (three stretches of
    a game's plays); not oversampled, 0.9892 and 0.9894 at 6 and 12 dB. Not oversampling was not the fix: it moved
    what the game plays (the fight's peak 0.8899 to 0.8882). A second shaper after the clip, not oversampled, with
    a straight curve to the clip's own top (`CLIP_TOP`), cuts what is over it. `soundRender` 28 of 28 (1 new: the
    fight driven 6 and 12 dB harder (`drive`, the tests' own) peaks 0.9894 at each of three stretches, under 0.99;
    as played 0.8892 to 0.8925, a twentieth or more under the bound. Red with the bound out, 1.10; with it at 0.8;
    with the game's level a quarter up). What the game plays: the fight's render with the bound and without, as
    16-bit WAVs, 746 of 520,382 samples differ, by one step of 32,767 each; all 185 figures `soundRender` prints
    are R326's to the digit, R316's record with them; `sound.test.ts` holds the bound's gain times its curve's end
    to 1, its curve straight, the clip oversampled and the bound not (red with the gain a hundredth off). R294's comment says what holds the peak. No sample: no
    sound changed. By hand: the eight sound specs, 62 of 62; `sound.test.ts` and `music.test.ts` 54 of 54.
- [x] R328 **The browser suite crawls when Windows keeps background work on the efficiency cores** (seen at R316's
  gate, 8 December 2026; the machine, not the game: a player sees nothing): every process started from the session's
  shell ran on the eight efficiency cores alone that day, the sixteen performance threads idle. The test pages keep
  their 59 frames a second there and the sims' workers get what is left: four pages at once run the game at a
  twentieth of its speed, eight at under a tick a second. The suite took 27.6 min for its usual 9, with seven tests
  red in the run and six of them green alone (the seventh was `cityNames1938`'s own flake, ADR-1227). Started pinned
  to the performance cores (`start /affinity FFFF`, as `--affinity` pins a sim) eight pages at once run as fast as
  they did. Cost as guessed: an hour for the gate to pin its own browser stage where the machine has both kinds of
  core (`tools/gate/review.ts`; a change of process, so an ADR). AT (`gate.test.ts` or the unit test of the new part):
  on a machine with both kinds of core the browser stage is started on the performance cores, and anywhere else as
  before (no pinning, the command unchanged); the gate run unpinned from the session's shell takes its usual time. An
  ADR: how the machine is told.
  - Done: the gate's Playwright runs go through `onPerformanceCores` (`tools/gate/cores.ts`): Windows is asked for
    each core's efficiency class and a probe is run (eight busy threads for 0.4 s, each noting its processor);
    with two classes and under half the probe on the higher, the gate's process is confined to that class's
    logical processors for the run, what it starts inherits that, and its own mask is put back after. Anywhere
    else (cores of one class, the probe on the performance cores, not Windows, no answer, `GATE_PIN=off`) nothing
    is asked of the process and the command is the same. The probe read 0.000 to 0.002 from the session's shell
    that evening and 1.000 started on the performance cores. `gateCores.test.ts` (6, red under five mutations:
    this machine's sixteen cores give 0xffff; one class, none, two groups give none; the probe's share decides;
    pinned, run, put back, also when the stage throws; run as it is where there is no mask or it cannot be read or
    set; and on this machine a process the stage starts reports 0xffff, a failing stage's exit code 3 comes back,
    the gate's mask as before). The whole browser suite through the gate's stage, three times from the session's
    shell on 8 December, Windows keeping the session on the efficiency cores that evening (they read 124 % busy,
    the performance cores 14 %): not pinned 36.9 min with 12 tests red in the run; pinned by the gate 17.9 min
    with 2 (one green alone, one `maxGlide1938`'s flake, on the list below); pinned by hand as before this item
    18.0 min with none. **The bar's last clause is half met, and put to the user** (ADR-1228's addendum): the gate
    now takes what a hand-pinned run takes, 18 min, not the 9 of a day Windows gives the session every core;
    higher priority with no pinning did not move the work off the efficiency cores. `gateReview.test.ts`'s browser
    fixture (red tests through the pinned stage) and `gate.test.ts` green.

## Batch 69 — critic run 96's non-blocking issues: the release check (ADR-1139, ADR-1230)

Run 96 (focused, on `b433ef42`) had no blocking issue and every score at its bar: it is the release check. Its
non-blocking issues are fixed before the release, with no critic run after them (PROMPT.md "Releases" 3).

- [x] R329 **R96-N1: on a phone held sideways the first cue of "Play a nation" is drawn under the nation panel**
  (852 × 393 and 734 × 343: its three lines hidden, "Got it" in part; `critic/shots/c96cue_852x393_BRA.png`). AT:
  `critic/scripts/c96_cueUnder.mjs 852 393 touch BRA` and `734 343 touch BRA` show the three lines and the button
  whole; a spec red before.
  - Done (ADR-1230 addendum): the cue one level above the panels (the alerts still above it). `starts.spec.ts`, Play's
    cue at 852 × 393, 734 × 343, 393 × 852 and 393 × 659 on touch: each line and Got it on top at three points, then
    closed by a tap (red before at the two sideways sizes, the cue's lines under `tab-economy` and `panel-overview`).
    The measure is the spec and the shots (`docs/evidence/R329/`): the critic's probe was not run after, and it would
    still name the panel, as it reads through the cue, which lets the pointer pass.
- [x] R330 **R96-N2: Attack does not out-gain Hold** (15 days from one start, whole-nation land: Japan on China
  96353 Attack -7.0k km², Hold +7.3k; the Soviet Union on Finland 96355 +19.2k and +22.1k (the report says Poland;
  its JSON, `ENEMY`, Finland); Germany on Poland 96351 +23.3k and +11.7k; one run a stance,
  `critic/c96_front_*.log`). AT: over three seeds of each of the three pairs, Attack gains more land at that front
  than Hold; or, measured so and not, the reason recorded.
  - Done, the reason recorded (ADR-1231, (a) the user's decision of 2026-12-09: Attack stays). Measured, no rule
    changed: the bar is met for Germany on Poland and unmet for Japan on China and the Soviet Union on Finland;
    the critic's figures reproduced for all three. Japan's whole army is allotted to the Chinese front under Auto
    already: Attack has no more to bring, and spends the same men attacking a front where it stands about 1 to 1.8.
    `tools/diag/frontStances.ts`.
- [x] R331 **R96-N3: a breakthrough corridor on a phone has no word** (a tap opens the nation; the legend's line is
  under the folded legend; `critic/shots/c96sheet_cor.png`). AT: a tap on a corridor at 393 × 852 says whose
  breakthrough and how long; a spec red before.
  - Done: a touch tap that gives no order on a corridor shows the map's tooltip there, as a mouse's hover
    (`hoverAt`, R34k3), over the panel it opens; a tap on a counter opens that counter's panel and says nothing of
    the corridor. A finger down anywhere off the map (the panel's ×, the bar) takes the line away; before, a tap's
    line (R34k3's too) stood till the next finger on the map. `corridorTooltip1938` "a corridor tapped on a phone" at
    393 × 852: under the panel and below it, then the ×; red on HEAD at the line, and without the second change at
    the ×.
- [x] R332 **R96-N4: the classic look's hero tank at 60 m/px is a dark blob** (`critic/shots/c96sheet_hero.png`).
  AT: the Maus at 60 m/px in the classic look reads as a tank (its outline, turret and gun drawn), before and after
  shots.
  - Done: a picture from above is drawn with its tint's brightest channel no less than 0.5 (ADR-1215's addendum):
    Germany's tanks' 46 grey become 128, no other hero's tint is touched. The Maus at 60 m/px shows its hull, turret
    and gun as the T28 does (`docs/evidence/R332/before-maus-60m.png`, `after-maus-60m.png`, `after-t28-60m.png`).
    `heroLooks1938` "R332": its hull 90 or more from its outline (RGB), the T28's tint its own; red on HEAD.
- [x] R333 **R96-N5: on a direct link the music's audio context is made before any press, and the console warns**
  ("The AudioContext was not allowed to start", 101 page logs; no sound lost: it runs after the first click). AT: a
  direct link opened with no press logs no such warning; a press starts the music; R298's case (from the title, no
  press in the game) and R321b's green.
  - Done: a page makes its audio before its own press only when a press on this site opened it (ADR-1221's
    addendum: a mark of the tab, a plain navigation, a referrer of this site). `music1938` "R333": the title and a
    game by direct link, a reload and a typed link after a press, and a reload of a game the title opened, warn of
    nothing and play no note before a press; a press plays. Red on HEAD (six warnings), and red without the referrer
    clause and without the navigation's. `music1938`, `sound1938`, `soundNews1938`, `soundRender`: 49 green.
- [x] R334 **R96-N6: `slowClick` broken in one named setup, as on runs 93 and 94** (`landingInvariants 30041 3517
  120 30041 30,90 1`: t729's click of formation 366 ashore after 15.4 days, its best way 5.9; 1 of 396 named, 0 of
  90 on new seeds; under ADR-914's 5 %). AT: that run reports 0 broken, or the cause recorded and the setup on the
  watch list with why.
  - Done, the cause recorded and the setup on the watch list (`docs/BLOCKERS_WATCH.md`, 2026-12-09): 366 was joined
    to the landing at Tokyo, where 364 stood; 364 was ordered away at t763, the landing kept its port, and 366
    walked 250 hours there over hills (the estimates reckon 171 by distance). No rule re-picks a gathering landing's
    port; with no orders after day 31 the setup is 0 broken. No rule changed before the tag (no critic run follows).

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
