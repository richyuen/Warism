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
- A flaw found in passing is an item as it is found (ADR-1472, the user's decision): at the end of the batch of found flaws, now Batch 96, with what a player sees, since when, and its AT.
- A batch ends with a critic run and a release tag (`release-<YYYY-MM-DD>`, PROMPT.md "Releases"; a
  second on one day takes a letter, `release-2026-11-03b`, ADR-820).

## Batch 86: the release check's hours (23 December 2026; the user, asked whether to do the two after the release: "Yes, after the release")

After the release of batches 79 to 85, not before it. The check of 23 December took 5 h 10 min: units 35 min, the sweep tests 48, the browser
suite 78, the clock's 38, and the files with a red run again alone some 1 h 45.

- [x] R505 **A red is run again alone, not its whole file** (`tools/gate/`). One red of `soundRender` had its 28 tests run again, 32 min. AT: a red
  test's second run is that test (and what its file needs before it), in units and in the browser; a lost worker, a test that did not run and
  an error outside the tests are red as now (ADR-1159, ADR-1160); a fixture for each; no test runs less often in its first run.
  Done (ADR-1402): a browser test runs again by itself, a unit or sweep test with those before it in its file. Fixtures: two in
  `gateReview.test.ts`, those of R230 and R231 green unchanged; all 977 browser tests found by their names, each once.
- [x] R506 **Why the browser suite takes 78 min** (some 9 in November, 52 on 18 December). AT: measured, each share by itself: the tests added,
  the cores Windows gives (`cores.ts`, R328), what else the machine runs, the pages' own start; the largest mended if it is ours, else written
  here. No test dropped and none weakened.
  Done (ADR-1403). The machine is the largest share and not ours: the repo moved on 12 December from a 24-thread desktop to a 16-thread
  laptop; a test took some 12 s of a worker there (672 tests, 17 min, 9 December) and 34 s here (736, 52 min, 18 December). The tests added:
  736 to 905 since, 52 min to 66 at the same 35 s a test. `cores.ts`: nothing, this processor has one class of core. Other programs: 1.5 to 4
  of 16 threads in readings after a run (a browser most of it, the virus scanner up to 0.8), not measured during one. The pages' start: 0.7 to 1.1 s a page,
  3.9 s the first of the 1938 world. Ours: 8 pages at once and a film of every test; now 6 and none. Old, new, new, old on 64 tests:
  324, 292, 305, 308 s, 5 % less, the tests' own time 27 % less; on 65 others earlier that day 308 and 321 s to 250. The whole suite shows
  none of it: 1.1 h before and after, one run each (905 of 905 green at first, 903 before).

## Batch 87: the tests' repeated work, and the game's opening (24 December 2026; the user, asked which: "Yes, make all three, drop seeds too, and let's see what we can do about opening the game faster")

Asked whether tests can be reduced or consolidated. Looked at on 24 December: hardly any are duplicates (one found, a minute); the time goes on
the same dear work done over. Half of a browser test is the game's opening (10.7 s of 22.5 in a sample of 129 at six pages at once).

- [x] R507 **The sound tests' samples handed over packed** (`soundRender.spec.ts`; nothing a player sees). A test had a render's samples from
  the page as text, a number at a time: half of a tank fight's wait and most of a cue's. AT: all 28 green at the same measures; the file in half its time or less.
  Done: base64 of the 32-bit samples (`rendered`), and a 29th test that a render given both ways is the same, sample for sample. All 191
  measures the tests print are those of the gate's run of 24 December, to the last digit. The file: 31.4 min of tests on 23 December
  (one at a time), now 7.2 min two at a time with the build; four of them before and after, the same day: 355 s and 131. The two that ran out of their time on
  24 December (120 and 300 s) take 56 and 129.
- [x] R508 **The historical track's five other seeds out of the release check** (ADR-950's warnings; the user's decision). They are over half of
  the sweep step's work, GitHub runs the same five every night, and they bar nothing. AT: no release check runs them; the nightly runs every
  sweep test once, held by a test; the release reads the nightly's warnings, with a line that shows the five ran; the step's time before (48 min) and after.
  Done (ADR-1404): a config of their own (`vitest.seeds.config.ts`), run by two parts of the nightly's job. A test asks vitest itself which
  files each run has: red on a seed left out of the nightly, on a file in two parts, on the seeds back in the release check. PROMPT.md's
  release step has the command; on the night of 24 December it shows the five files, green, and no warning, and so on that of 25 December,
  the first with the new parts. By a model of the step (47.4 min for the 48 it took)
  38 are left; the run itself, with R510's proof: 28.0 min, as what is left runs quicker without the five beside it (the longest file 28 min for 38 to 49).
- [x] R509 **One run a world for the world-rule tests, and the unit tests at one to two threads.** Seven files step the same worlds, a set of rules
  each (49 runs); at 16 workers on 8 cores some seventeen files run out of their time and run again (31 min on 23 December). AT: every world, length and rule set
  of the 49 in the merged runs, held by a case each; the whole suite measured: its time, its reds.
  Done (ADR-1405): four files, 15 runs, each world once with every rule set (446 s of tests for 1,290). What the 49 asked for was recorded and
  compared, none is missing; a launch that spends no warhead and a desertion left out, each made on purpose, are told by them. The whole
  suite alone on the laptop at 8 workers: 38.9 min, three files red (a battle at its 90 s limit, two that judge time), green alone; 40 min
  with their second run (23 December: 35.5, seventeen files, 67).
- [x] R510 **The game opens faster.** From the address to a map with its units and the bar's figures: 3.5 s on this laptop, 7 to 8 with six at once, 7 the
  first in a browser. AT: where the time goes, measured; each part that is ours mended, or written here with its cost; before and after in turns, alone
  and six at once; the pin of seed 99 where it is; the whole browser suite green, with its time.
  Done (ADR-1406). From the address to a map with its units and the bar's figures, medians in turns with the build before: 3.4 → 1.2 s alone, 7.4 → 3.3
  with six at once, 6.9 → 1.8 a browser's first page, 3.8 → 1.6 a game continued, 9.8 → 2.5 over a simulated network (40 ms, 30 Mbit/s) and 9.4 → 1.5
  there by way of the title. Where it went: 3.3 s of a browser's first page over two WebGL programs; the world 1.3 s (now 0.5), the land's outline
  0.3 (0.03), the lanes 0.8 (0.4, and after the first picture), a copy of the land's cells 0.15 (0.002). What is left of the 1.2: the page's script 0.1, the
  worker's start and its files 0.2, the world 0.5, the page's coast, cities and roads 0.2, names, figures and the first draw 0.2. Left as it is: a
  game continued still builds a new world, only to load the kept one over it (0.5 s). The first world and its map's caches are bit for bit what they
  were, and so are the pin of seed 99 and the replay's first two yearly starts.
  The whole browser suite green at its first run: 908 tests in 47 min (905 in 1.1 h on 24 December), the clock's 73 in 21 (72 in 40,
  most of that R507's). The release check whole, with all of this batch: 2 h 6 min and one test run again (3 s); on 23 December 5 h 10 min, 1 h 45 of it in
  second runs.
  Mended with it, though older than this cycle (PROGRESS): a game continued, or a scenario file from the title, showed 1938's terrain where the editor had painted another until
  the next edit (the release of 23 December too); a save asked for while a game was being continued (Main menu, pressed at once) wrote the new world of
  1 January over the kept game.

## Batch 88: a game continued (25 December 2026; the user, asked whether to load the kept game without building a new world first: "Speed up Continue")

- [x] R511 **Continue loads the kept game without a new world.** 1.31 s on this laptop from the address to the map with its units and figures, a new
  game's 1.2. Of the worker's 1.1 s some 0.75 go on what is thrown away: a new world of 1938 (0.4, but for the map it stands on), its hash, and a copy
  of it for a save that is refused (0.15). AT: ready in 0.9 s or less, in turns with the build before; the same game as before, for every kind of kept game (the
  first day, a year in, S and L, heroes, no looping, an edited map, the replay's years): its hash, all it has outside its save, and its next days; a save that
  lacks any one part taken or refused as before, and a refused one neither shown nor kept; with no kept game a new world, as before; the pin where it is.
  Done (ADR-1407). Medians in turns with the build before, a new browser each round: 1.34 → 0.73 s for a game on its second day, 1.37 → 0.68 a month in,
  1.43 → 0.76 for the replay from 1950, 1.31 → 1.15 where nothing was kept. The worker makes the map alone (0.1 s for a new world's 0.47), takes no copy of
  it and works out no hash that nobody reads; the first picture, names and figures no longer ask for the route grid, its graph and the sea's zones, which
  follow them. The same game for seven kinds of kept game (`continued1938.test.ts`: the first day, half a year in, the replay, L, S with heroes and
  all that a start may draw drawn, no looping, an edited map): its hash, all it has outside its save, its next hours; by hand saves of one, two and three years
  and the replay's of 1941, 1946 and 1962, each a day on. Each of a save's 138 parts left out in turn is taken or refused as before. The random world is
  still made whole (its ports stand where its seed put the nations), so it gains the copy and the hash alone. The pin of seed 99 and the tick are where they were.

## Batch 95: the home page, and 1805 and 1848 better to play (30 December 2026; the user, asked what else to improve and how the home page's cards should stand: "Let's do in reverse chronological for home page on roadmap. Let's add all the improvements to roadmap. And then we will loop continue")

It stands above Batch 89 so that "continue" comes to it first. The three improvements are in the order put to the user (commanders, the player's own terms, wars that vary), with the tick of 1805
before them, which has no room for more; the small touches after them, the two big jobs last. R561, a flaw found at R552, stands before what is measured on who wins. 1938's pin does not move in any of it. The numbers of today are of forty games of 1848 of thirty years and ten of
1805 of ten (R550's measure, 29 December) and of the live site that day.

- [x] R551 **The home page: one card a world, the newest first** (the user's order). Today the first row is called after what one does ("Watch history", "Play a nation", "Random chaos"), the second after a place and
  a year, and two cards of the first row are the same world of 1938. To be: *World in 1938*, *Europe in 1848*, *Europe in 1805*, each with its map, its words, six nations, any other nation, Watch and Play, 1938's
  Watch with the year it begins from; under them *Random world* and *Single battle*. The same names and the same order in the list under "Advanced"; the kept game and the settings call a world by the same name ("World in 1938" for
  "World history"). Amends ADR-1211, the work's own (three starts by what one does). AT: the names and the order from one list, held by a test for the cards and for the form; each of the eight buttons opens the address it opened before;
  the three worlds whole in view at 1440 × 900, nothing cut or lying over another at 1440, 1024, 860 and 390 px and on a phone on its side; the page shorter than today's (1440 px: under three quarters of it; a phone: not longer);
  pictures at each looked at, on the live site too.
  Done (ADR-1444). The names and the order come from one list (`WORLDS`), held for the cards and for the form. All 31 addresses of the page before (the eight buttons, three years of 1938, every suggested nation, two others) are the same but for their
  seeds. The three worlds are whole in the window from 1280 × 720 on, and their six buttons from 1,000 px of width, a saved game over them or not. Nothing is cut or over another at 99 widths from 320 to 1,920 px. The page is 1,065 px high at 1440 (71 % of the
  1,506 before) and 2,477 on a phone (3,009). *Roll a world* is no longer on a laptop's first screen. `docs/evidence/R551/`.
- [x] R552 **Room in 1805's tick.** 1.47 ms a tick over five years of seed 99, of the 1.5 allowed; its fourth and fifth year have wars all over the map. AT: 1.25 ms or less over the same five years on the performance cores, its share by system before and
  after; the same worlds to the hash at the end of each of the five years in 1805 and 1848, 1938's pin where it is; 1848 and 1938 no slower.
  Done (ADR-1445). 1.14 ms (1.12, 0.70, 0.53, 1.77 and 1.56 by year); 1848 0.60 (0.72 before), 1938's first year 3.33 (3.55, in turns). By system, before | after: the generals 0.52 | 0.36, territory 0.24 | 0.13, supply 0.19 | 0.18, combat 0.09 | 0.09, the strategic AI 0.07 | 0.06, movement 0.06 | 0.06, the economic AI 0.04 | 0.04, the economy 0.03 | under 0.01.
  Every year's end of both worlds and the pin the same to the hash, on other seeds and in the replay, the random and the toy world too; 280 saved worlds thrown about at random the same in the old code and the new. Each quicker way is asked beside its plain rule in a test.
- [x] R561 **A war that waits for an army which may not march** (found at R552; of this cycle's rules, R527 with R535 and R536, so mended here, and before what is measured on who wins). In a state that is in a war of years the strategic AI brings its army to a neighbour's border before it declares (`massing.ts`), and the generals, who plan for the war of years, halt each day whoever is in none of their armies: ordered on
  and halted by turns, the army does not come, and the war is given up after 90 days. In 1805 it is Napoleon's: on seed 99 France masses on Austria from January 1809 and never declares; 4,207 orders in that year, 986 of them to men who stood where they had stood the day before. AT: in ten games of 1805 of ten years no formation on its way to a massing is halted by its own generals, and no massing of a state in a war of years
  is given up with its men on the way for that reason; a checker's rule for it, on several seeds; how often France goes to war with Austria in 1809 and with whom else, before and after; who wins as before within what the seeds differ by, or the scenario's figures set again until it is; 1848's games the same to the hash where no war of years is in them, 1938's pin where it is; the ticks within budget.
  Done (ADR-1446). The generals bring the army to that border themselves, and have two fifths of it for the war at hand meanwhile; who is bound there is called back by an enemy on his road or before his capital alone. Ten games of ten years, before | after: halted on the way 23,606 | 0 formation-quarters of 200,212 | 198,970, sent elsewhere 2,916 | 15; wars prepared so 13 | 12, given up 4 | 0.
  On seed 99 Napoleon declares on 21 March 1809, after 53 days. France at war with Austria in 1809 in 5 | 6 games, with Austria, Prussia and Britain in all ten and with Russia in eight, both times; first west of Russia in 8 | 9, 13.5 | 13.6 wars and risings a game: no figure of the scenario changed. The checker's rule `border` clean on eleven seeds. 1848 the same to the hash on four seeds, the pin where it is; 1805's tick 1.08 ms (1.14).
- [x] R562 **The allies of 1813 are one side** (found at R561 by the checkers, in two games of ten; of this cycle's rules, R536's `stoodBy` on R247's `fightBeside`, so mended here, and before what is measured on who wins). A war that is fought beside another is of that one's side alone, one step and no more: in April 1813 Russia's war on France was put beside Prussia's,
  then Prussia's beside Britain's and Spain's, and Russia was on one side with none of them. Their generals did not count on one another's armies, and each kept the other off its ground. AT: all wars that hang together by `beside` are of one side, in whatever order they were put so, and still when one of them is over (random orders against a plain list); 1813 staged, Prussia, Russia, Austria,
  Britain and Spain in arms against France; the checkers of drawn wars clean on ten seeds and on seed 99; who wins in ten games of 1805 as before within what the seeds differ by, or the scenario's figures set again until it is; the replay, 1848 and 1938's pin the same to the hash; the tick of 1805 within budget.
  Done (ADR-1447). All that hangs together is one group with one key, and the group that comes takes the other's; not where the two sides of one war would then be of one. The checkers clean on eleven seeds (five lines in two games before); in those two Prussia beats France in June 1813 instead of the autumn. Ten games: the same wars and land in seven, France first in 9 | 10, 13.6 | 13.8 wars and risings a game. The replay (63 quarters), 1848 on four seeds and 1938's pin the same to the hash; 1805's tick 1.14 ms, as with the code before.
- [x] R563 **Britain's army is not left on an island** (found at R553, in the games that measure the commanders; of this cycle's rules, R535's share of an army that may be over the sea, so mended here, and before what is measured on who wins). Whoever stands on an island that Britain took counts as abroad, and the ferry had ships for what the share leaves and no more: in 1806 all that may be abroad went to Minorca,
  where no Spanish soldier stood, and nobody fetched them from there, nor from Corsica and Elba, while Spain fought. AT: whoever is over the sea with nobody left to fight is carried on to where his side fights, and no more leave home than may; to an island go no more than are a match for who is there; a checker's rule for each, clean on ten games of 1805 and broken by the old code; British battles in Spain in every game in which it rises;
  who wins as before within what the seeds differ by, or the scenario's figures set again until it is; 1848 the same to the hash, 1938's pin where it is; the ticks within budget.
  Done (ADR-1451). The share holds back those at home alone, and an island gets three men for each enemy on it. Ten games of ten years, before | after: ten British divisions or more on one island in 113 | 18 of 210 quarters up to 1810; in the eight games in which Spain rises 4,000 | 16,000 British on Spanish ground from 1809 to 1813, and battles there from 1808 to 1810 in seven | all eight.
  Who wins, twenty games: France first west of Russia in 20 | 18, with 821 | 806 thousand km² and 77 | 72 % of its battles won, one standard error each: no figure of the scenario changed. The checker's rules `crowd` and `stranded` clean on the ten games and seed 99 (the code before breaks the one in all ten, the other in two). 1848 the same to the hash on four seeds, the pin where it is; 1805's tick 0.82 ms.
- [x] R564 **A division turned from its way to a border** (found at R553 by the checkers' rule `border`, in one game of ten; of this cycle's rules, R561's). The last French in Andalusia hunt some thousands of beaten Spaniards. While these go back they are nobody's enemy at hand, so the division has no use there and is sent to the border of the war that is prepared; when they come to order again within a day's march it is called back:
  three times in a week. AT: who has a beaten enemy by him, one that goes back, is not sent to the border; the rule `border` clean on ten games of 1805 and on seed 99, with commanders and without; the wars prepared beside one of years are declared as before, none given up; 1848 the same to the hash.
  Done (ADR-1452). He follows the beaten one or stands. On seeds 1 to 10 and 99, ten years each, `border` says nothing with commanders and without; 14 of 17 wars prepared beside a war of years are declared, and the three given up are given up without the change too (France's in seed 9, for a cause of its own: R565); eight of the eleven games and four worlds of 1848 are the same to the hash.
- [x] R565 **Who has no way there is counted** (found at R564 in seed 9 of 1805; of this cycle's rules, R561's and R542's). A peace gives France the north of Germany from the Weser to the Oder, and small neutral princes lie between that and the Rhine. 50 of its 110 to 156 formations stand there for years: the generals book them for the front by Narbonne and count them as come,
  and the border of a second war waits for half of the whole army, so that Napoleon's wars on Austria of 1812, 1813 and 1815 are all given up. AT: nobody is counted for a place or a border that he has no way to; those shut in have a way home where the time gave one (Bernadotte's corps came from Hanover through Hesse-Kassel and Ansbach in September 1805), or the item says why not;
  from that game's saves the wars prepared in 1813 and 1815 are declared; a checker's rule on it, clean on ten games of 1805 and seed 99, ten years, and on 1848, thirty years, seeds 99, 3, 7 and 12; who wins as before within what the seeds differ by, or the scenario's figures set again; the ticks within budget; 1938's pin stands.
  Done (ADR-1453). Who has a way is told to the cell; who stands on land of his own behind states at peace is called home, but for a garrison, when there is a war to fight there, over those states' land and no strait, as Bernadotte was: in September 1805 his corps comes from Göttingen now. In that game 1815's war is declared, on day 3505. Ten games of ten years and seed 99: 70 of 75 prepared wars are declared (67 of 78 before), the checker's rule `shut` finds nothing (six lines before), nor in 1848 on four seeds over thirty years; France is first in 18 of twenty games as before; 1.21 ms a tick; the pin stands.
- [x] R566 **A whole army before one that it cannot beat** (found at R564 in seed 9 of 1805, 1812; of this cycle's rules, the generals' places, R542 and R546). Spain and its allies stand by Narbonne with 330,000 men and 320,000 French before them; an attack wants two to one, which neither has. The plan gives that one place every formation it can get, as it is short of what it wants, and none is left for any other:
  108 of 110 stand still for half a year while three tenths of France are in Spain's hands with nobody on it. AT: from that save the land that nobody stands on is taken back while the front holds; no state at war leaves such land of its own for 60 days while a tenth of its army or more stands still with a way there (a checker's rule, on the games of R565);
  who wins as before within what the seeds differ by, or the scenario's figures set again; the ticks within budget; 1938's pin stands.
  Done (ADR-1454). The generals fill their places in rounds, those near by first: Russia's army no longer goes to the French before Cádiz past the Poles next door. What is lost of a state's own country has places in their plan beside the six, and to land that nobody stands on a tenth of the army goes at the most, of those at home and then of those before an army that all are too few for; a beaten army takes no place any more. A vassal that broke away no longer keeps its overlord's army at home, and of two divisions near an enemy it is no longer now the one and now the other that is called back from the road to a border. From the save it was found in, French provinces with nobody by them fell from 41 to 2 in two months and to none in three (32 and 21 before), with the enemy's army held at Narbonne. The checker's rule `empty`: ten lines in three games of the code before, none now in eleven of 1805 and four of 1848. Twenty games of 1805 and forty of 1848: who wins as before; 1.02 ms a tick; 1938's pin where it was.
- [x] R567 **Who helps a ruler against the risen keeps none of their land** (found at R566 by the risings' checker on forty seeds of 1848; of this cycle's rules, R527's, so mended here, and before what is measured on who wins). Russia comes to Austria's help against Hungary, and when Hungary ends, what Russia's army stands on is Russia's: 657 cells
  in one game, some 8,000 km². R527 gave what those who came for the risen stand on to the ruler. But it looks for their war after that has ended with them, so it finds one only where somebody fights on for them; and with helpers on both sides it takes the ruler for one of the helpers. In the same way a pledge that a rising broke does not come
  back when the people ends with nobody beside it (Austria's to Parma). AT: at every end of a people that rose its land is its ruler's from that hour, whoever of their war stands on it, and the pledges stand again; the risings' checker over the same forty games of 1848 and over four of 1805 says nothing (the two false alarms it had in them
  mended); who wins as before within what the seeds differ by; 1938's pin stands.
  Done (ADR-1459). Whose the land is, is asked while the war still stands, and by who the ruler is and not by which side has a helper; it is his to hold as well as to own. The pledges come back too where the war ends with nobody beside the risen. The same forty games of 1848: every rising ends as before, and the checker's four lines are none; none in ten years of 1805 on four seeds either.
- [ ] R568 **Lost land by a fortress, and the few who turn round** (found at R553a by the checkers in games with commanders, in which it only showed; of this cycle's rules, R566's). In seed 3 of 1805 land of Spain's by Pamplona lies empty in France's hands for months of 1809, with 33 of Spain's 56 formations standing still: the fortress of San Sebastián, some 65 km from it, is one of the plan's places, more than
  Spain can besiege, and a place has no other within ten cells of it; so nobody goes to the fortress and nobody to the land. And in 1813 Russians land by Lorient, go on to Bordeaux, and France leaves 22 to 27 provinces to its enemies with nobody by them: the tenth of its army that may go to such land is given out anew each day, to whatever land is the first of that day, and who was sent to
  Nantes is called off to Magdeburg or Strasbourg within five days and arrives nowhere. AT: from that game's two saves the land is taken back; the checker's rule `empty` says nothing in ten games of 1805 and seed 99, ten years, and in 1848, thirty years, seeds 99, 3, 7 and 12, with commanders; its rule on vassals that go free with a fallen capital counts what those who follow the beaten give up
  (Austria in Paris in 1810, seed 10); who wins as before within what the seeds differ by, or the scenario's figures set again; the ticks within budget; 1938's pin stands.
R553 **Commanders** (goal 2, what one looks for on such a map). 1938 has fourteen heroes, both old worlds none: no Napoleon. For 1805 Napoleon, Wellington, Kutuzov and the others of each great power; for 1848 Radetzky, Garibaldi and others, each where he was
  on the day and there from the year he was. A man leads an army: what he is worth, what becomes of him when it is beaten, and how one sees and follows him are the item's to decide. AT: each stands where a table of the time has him, by name, seen at every
  zoom on a desk and a phone; with the start's option off the worlds are today's to the hash; what he is worth measured on his battles (with him and without, equal armies, several seeds); ten games of 1805 and forty of 1848: who wins as before within what the seeds differ by, or the scenario's figures set again until it
  is; a checker's rule: never in two places, never at the head of another state's army, never with none after a day; the ticks within budget.
In two parts:
- [x] R553a **The men, what they are worth, and the balance.** AT: where each stands, the option off, his worth, who wins, the checker's rule and the ticks, as above.
  Done (ADR-1448). 30 men in 1805 and 32 in 1848, each with one of his nation's formations: some 140 km a day from one to the next, a prisoner where an enemy is by as he loses his, and in a battle he is at his whole camp fires 5 to 30 % better. Equal armies, forty battles each: France beats Austria in 19 with nobody, in 35 with Napoleon; Britain France in 14, with Wellington in 23.
  Who wins is as before: in twenty games of 1805 France wins 76.2 % of its battles without them and 76.4 % with them, and no state's land differs by more than the seeds do (the most Austria's: 30 thousand km² of 657, where they differ by 50; seed by seed 2.7 standard errors, the only one of sixteen figures over two). In forty of 1848 wars, battles and unions differ by no more than 1.3. Somebody is taken prisoner in 8 of the twenty and in 31 of the forty, on a shore only where the enemy holds the sea. With the option off both worlds are the same to the hash. The checker clean on 38 runs (1805 on twelve seeds, 1848 on four) but for lines of older rules in three, whose causes R568 has; the tick of 1805 1.29 ms with them and 1.00 without, of 1848 0.80 and 0.53, of the 1.5 they may. "Never with none after a day" is read so: he is with one, on his way to one, or a prisoner. Not offered before R553b.
- [ ] R553b **They are seen, followed and called.** On the map each has a plate with his name at every zoom; the nation's panel lists them, a formation's names who leads it; the player calls one to a formation. Offered with a new game, and on in the cards' games. AT: each seen by name where he is, at every zoom, on a desk and a phone; a click opens his formation; one called rides there and stays; the form offers them, and without them nothing of it is there.
- [ ] R554 **The player's own terms at a peace** (1805 and 1848). "Offer peace" signs what the scenario's file says the nation wants; the panel tells it, and nothing can be chosen. To be: the player who leads a side picks what it asks for: of the provinces it holds, money by the
  month, the beaten state for its vassal, each with its price in the lead, up to what the lead is worth. AT: with nothing changed the peace is today's to the hash; every limit of the time holds for a player's terms (`claimed`, `share`, `km2`, what was given up in the last years), a test each; the enemy
  signs all that its own rules would have it give and refuses what is more, and the panel says which part; a browser spec on a desk and a phone (two of four provinces, money for the third, a vassal, one refusal); the checker of peaces clean on several seeds with offers made at random. The AI's peaces stay as they are.
- [ ] R555 **Wars of 1848 that vary from game to game** (goal 1). The same come back: of forty games Prussia went to war with Denmark in all forty, Sardinia with Austria in 34 and with Naples in 31, France with Prussia in 31; eight pairs of the states of Europe were at war in four games or more,
  and Spain, Sweden, the Netherlands, Belgium and Portugal fought no other state in any. AT: forty games of thirty years on seeds no tuning has seen: no war of one state of Europe on another in more than 26 of them; sixteen pairs or more in four games or more; each of the five in a war with another state in two games or more; no two
  games with the same list (29 lists of forty today); as many wars a game (8.4) and unions (Romania 26, Italy 26, Germany 11 of forty) as before within what the seeds differ by, or more; each cause in the file one of the time, with its source; the checkers of war and peace, sieges and unions clean.
- [ ] R556 **Muskets and cannon to be heard** (1805 and 1848; left out at R524, ADR-1414). Their volleys crackle like 1938's rifles and their field guns crack like a tank's. AT: sounds of their own for a line's volley, a field gun, a ship's broadside and a sortie of horse, made in code; measured as the others are (`soundRender.spec.ts`: where
  a volley's weight lies, how long a gun rolls, no clipping with all of them at once); a month of each world with its battles in view plays none of 1938's; 1938's measures the same to the last digit.
- [ ] R557 **Hats by nation** (1848 and 1805; one hat for all since R524). Spiked helmets for Prussia and Russia and fezzes for the Ottomans and Egypt in 1848, what each great power's line wore in 1805, from sources of the time. AT: a table of who wears what, held by a test; the same on the map, on
  the markers and in the classic look; each told from the others at the least size a ball is drawn at, on pictures looked at; 1938 drawn as before, frames within budget.
- [ ] R558 **States called by their short names in the news** (1805 and 1848). "France beat Austrian Empire", "Naples" as "Two Sicilies". AT: one table gives a state its short name ("Austria", "Russia", "Naples", "the Papal States"); every text of the news, the ticker, the captions, the war row and the lists has it (a test over all of them), its panel's
  head and the map the full one; a nation is found by either in every list; nothing of 1938 changes.
- [ ] R559 **Inventions of the century** (1848; a big job, in parts). It has none: an army of 1878 still has the muskets of 1848. Rifles and breech-loaders, rifled guns, railways that carry armies, the telegraph, ironclads, by the dates of the time and by who can pay. AT: in ten games of thirty years the great powers have rifles by 1860 and
  breech-loaders by 1872 in the middle of the games, Prussia the needle gun first; of two equal armies one generation apart the newer wins eight in ten; a corps by rail as fast as in 1866; the Research panel, the Build list and the looks show it (a browser spec); how many wars, how long and who unites as before within what the seeds differ by, or set again;
  the world the same to the hash up to the first of them; ticks within budget. 1805 stays without: its ten years changed no arm.
- [ ] R560 **Battles of 1805 and 1848 by hand** (a big job, in parts). "Fight this battle" is 1938's alone: the diorama has models and rules for its arms and none for foot in line, horse and field guns, nor for ships under sail. AT: a battle of either world opened from its army's panel, fought and brought back, on land and at sea, on a desk and a phone: the same men, guns and
  ships on both sides of the way; its losses by hand and left to the game within what 1938's differ by (ADR-1288); the models our own (`npm run diorama:assets`); frames within the diorama's budget; the title's single battle offers both times.

## Batch 89: what the user picked on 27 December (27 December 2026; the user, asked what to work on next: "Let's add All of these except release to roadmap")

All that was put to the user that day but the release. R514, R515 and R516 come off the list of flaws found, R513 from the critic's runs 102 and 103, R512 and R517
were found on 27 December while the live site and the nightly runs were looked at.

- [ ] R512 **The game opens at its http address too** (a setting of the user's on GitHub, no code: it waits for the user's own word, and "continue" passes it over until then). At http://richardyuen.com/Warism/ the page stands at "Building
  the world…" for good: `crypto.subtle`, by which the worker checks its files (`src/worker/assets.ts`), is there on a secure page alone. "Enforce HTTPS" is off
  in the Warism repository's Pages settings (its certificate is approved) and on at the user's main site. AT: with it on, the http address answers with
  a redirect to https (today it answers with the page); a new browser sent to it, and one sent to the github.io address, each have a running 1938 world, no error on the page.
- [ ] R513 **A puppet stronger than its master breaks free** (goal 1; the critic's "8, not 9" in runs 102 and 103). In peace a puppet's loyalty reads nothing of its strength:
  one made by a peace starts at autonomy 30, gains 3 a year and is let go past 90, some 20 years on, unless its master dies or is losing a war (ADR-807). In four of the
  critic's seven 25-year games of 15 to 23 December a puppet with more men and more income than its master obeyed it still (six bonds): Germany was the Soviet Union's from
  year 8 to 25, at the end with twice its men and its income. Amends ADR-807, which left strength out in peace so that the panel's loyalty never moves for no reason seen: the
  panel is to say the reason. AT: first the rule as it is, counted (`tools/diag/puppetLoyalty.ts`, with the years each bond had the puppet ahead in both);
  then on six seeds no tuning has seen, 30 years each: no puppet ahead in both for over 5 years on end, risings at most 1 in 10 of the puppets made (ADR-807's bar), none
  in 1938's first months (`puppets.test.ts`); the checker's `rise` with the new cause, red with the rule taken out; the panel's reason in a browser spec; the replay's years as they were, the pin's move logged.
- [ ] R514 **On a desk the map at 1,200 m/px at 60 frames a second when the game is opened there** (found at R498; at `release-2026-12-18` too). Some 45 at 2560 x 1305 on the RTX, a new
  1938 at speed 3 (44 and 45 on 23 December); 60 when come to from farther out (critic run 103), and at 3,000 and 600. AT: the critic's case with that zoom first
  (`FRESH=1100.2311,267.4273 ZOOMS=1200,3000,600 LV=3 SECS=5 c102_hitch.mjs`): 58 or more at each, and at 1,200 come to from 3,000 and from 600; the cause named.
- [ ] R515 **Coasts without steps close in** (critic run 103, R103-N3; since the coasts were drawn from the fine mask, before `release-2026-12-18`). At 600 m/px on a desk some four pixels a step,
  beside borders that are curves: the mask's pixels are 2.5 km, and R438's curve is as smooth as they let it be (ADR-1365). AT: the drawn coast held against the outline the mask
  is made from, on three coasts (the Netherlands, Norway, Greece) at 600 m/px, measured before and after: 95 % of the outline's length within a pixel of it; the rules of R438 kept
  (`shore1938.spec.ts`: nothing surely land drawn as sea, nor surely water as land); at most 1 MB more to fetch (the mask is 0.4 today) and 0.1 s more to an opening (R510's 1.2);
  the bench's frames within budget; the pin where it is, or its move with the reason, as the sim stands things on the same mask.
- [ ] R516 **`battleAgain1938`'s second press made in the page** (nothing a player sees). Red once at 6 workers beside 75 specs (23 December) at 1600 x 900: its second press came after the map had
  risen, which is what the test needs and not what it judges. AT: pressed by the page itself while the map rises, at any pace of the machine: 20 of 20 at 8 workers beside other
  specs; red with R406's fix taken out.
- [ ] R517 **The gate's keys see a file changed in the second it was written** (`scratchIndex` in `tools/gate/review.ts`, `worktreeTree` in `tools/gate/check.ts`; nothing a player sees). "a step's key moves
  with what the step reads" (`gateReview.test.ts`) was red at first in the nightlies of 19, 22 and 27 December and green alone. The likely cause, its mechanism seen in a repository made
  for it and not proven on GitHub's machine: there the copy of git's index takes the time of the copying (Windows keeps the index's own), so git does not read again a file changed in the same second at the
  same size. AT: the copy keeps the index's time in both places; a test that makes the copy late, red before and green after on Windows too; the first nightlies after it read, a line in PROGRESS.

## Batch 96: the flaws found on the way (31 December 2026; the user, with Batch 95 in hand: "Are we working on Roadmap items still? Can we add the found items to the roadmap as well?" and, the same day, "Let's add the found items to roadmap and keep adding found items to roadmap as we go along.")

Every entry of the list of flaws found with something left to do, and three found in Batch 95 that had not been put on it yet (R572 at R553, R573 at R559, R574 at R556). Worked after Batch 95 and Batch 89, in this order: what every game shows, then 1805 and 1848, then how 1938 begins, then the tests.
From R580 on, what is found is added at the end as it is found (ADR-1472).
R575 and R576 move the pinned world of 1938, each by itself; the replay's yearly saves are made anew once, after the second.

- [ ] R569 **A revolt at home is told to its own leader as a revolt** (found at R521; every world; since R281, first in `release-2026-12-09`). A player who leads Germany, when its rebels rise, is alerted "Germany declared war on Rebels", and the director's caption says the same; the ticker beside it says "Rebels broke away from Germany". The alert and the caption do not
  ask who rose (`alertRows`, `directorRows`), the ticker does (`roseThen`). AT: a revolt against the player's nation, in 1938 and in 1848: the alert, the caption, the ticker and History say one thing, that they rose; a war one state declares on another is told as now; red with the question taken out. No rule of the sim, no pin.
- [ ] R570 **An order from Algiers to Marseilles finds a ship** (found at R565; 1938 and 1848; since before `release-2026-11-03`). The two shores are one landmass by the Strait of Gibraltar, so the order looks for a road and never for a ship (`overSea`, `src/sim/systems/movement.ts`): a player of France is told that there is no way, while the same division sails to Corsica at a word.
  AT: in both worlds a division of France's in Algiers ordered to Marseilles is fetched by ship, as it is to Corsica; one with a road open to it marches as now; where neither leads there the refusal stands, with its reason. The AI's ferries go by landmass too: divisions of its own that stand 30 days across such a strait from where they are wanted are counted on five seeds of each world, before and after, none more after; the pin where it is, or its move logged.
- [ ] R571 **Troopships for a war over the sea in weeks, not four months** (found at R544; 1805 and 1848). A state that has lost them, as Sardinia and Naples do in some of their wars, has new ones after 120 days, as in 1938, and a war in which nothing happens is over after 90 (ADR-1437): the second landing seldom comes, and a player sees the war stop and end as it stands. Merchantmen hired for the
  voyage were there within weeks. AT: how long, from a source of the time; in forty games of 1848 and twenty of 1805 no war ends for its stillness while the attacker's army waits in port for its ships (counted before and after); wars, unions and who wins as before within what the seeds differ by.
- [ ] R572 **Britain's army goes back to its ships** (found at R553; 1805). Where it lands, in Spain or in France, the Grande Armée comes together against it, and it stands and is beaten: in twenty games of ten years it wins 29 battles of 302, one of the 49 in which it has a third of the enemy's men, and loses 45,000 men a game in them. The generals' rule is that who is outnumbered goes back
  toward the capital, and from over the sea no way leads there. History's went back to its ships (Corunna, Walcheren) or behind lines by the sea (Torres Vedras). AT: twenty games: battles with a third of the enemy's men or less at most half as many as now, the men it loses in battles at most 25,000 a game; it still lands and fights in Spain in as many games; who wins else, and how the wars end, as before within what the seeds differ by; the checker of sieges, wars and battles clean.
- [ ] R573 **The states of 1848 spend what they take in** (seen at R559; 1848, and 1805 for who is at peace). Every treasury only grows: on the smallest map (seed 7) Britain has four months of its income in hand as the game begins, 70 after ten years and 229 after thirty, 683,000 gold; France 211, Prussia 132, the Porte 242. A player who leads one never has to choose what to pay for. In 1805 Britain has 51 months after ten years and
  Naples 93, France, at war, one. (1938 has it for the United States alone, 84 to 105 months after fifteen years; not touched here.) AT: what an army and a fleet cost a state of the time, of its whole budget, with the source; in forty games of thirty years no state has more than two years of its income in hand at a year's end; wars, unions and who wins as before within what the seeds differ by, or the scenario's figures set again until they are.
- [ ] R574 **No telephone rings in 1805** (found at R556; 1805 and 1848). Before an alert of the player's own nation the page rings a field telephone's gong (`CALL_NOTES`, R318), in every world, seventy years before there was one. AT: in both worlds a drum's beat or a rider's bugle in its place, as loud and no longer (`soundRender.spec.ts`), told apart from the call of a declaration of war; 1938's as it is, to the sample.
- [ ] R575 **1938 on its largest map begins with all its people** (found at R530; since `release-2026-11-03`; the default map, M, is hardly touched). A cell holds whole thousands, and on the map of size L most cells of a thin land have under half a thousand, which is rounded to none: Brazil begins with 8 of its 42 million people and 4.7 of 21.3 of its output, Argentina with 2.3 of 9.3 million, Canada 2.3 of 5.4,
  Peru 2.7 of 6.8, Angola 0.8 of 5.0, while Tibet or Uruguay gain half as much again; their recruits and money go with it. AT: 1848's rule for it too (`fillEconomy`, a cell's remainder to the next, ADR-1421): at S, M and L every nation of 1938 begins with its people and its output within 1 % of the file's; the pin's move logged; `npm run sweep` at its criteria.
- [ ] R576 **One port a town in 1938** (found at R532; since before `release-2026-11-03`). New York, Boston, Lisbon, Norfolk, San Diego, Barcelona, Casablanca and Sydney have two each: a port of the file's stands beside the one the town has by its size, where finer cells put the two apart. A player sees next to nothing of it. AT: one each at every size, as 1848's own map has them (`twinOf`, ADR-1422); a game kept before it opens with its ports as they were, for it knows
  them by number, and goes on; the pin's move logged; then the replay's saves for R575 and this one together (`npm run saves`), its years as they were.
- [ ] R577 **No speck of Slovenia off Italy on the smallest map** (found at R535; since before `release-2026-11-03`; size S alone). Elba and Giglio are Yugoslavia's there in 1938 and Austria's in 1805: Slovenia has some 190 provinces in the map's data, each has to have a cell of its own at every size, and at that size they find theirs as far off as Tuscany. AT: at S no cell of Slovenia's
  provinces lies outside Slovenia's outline by more than two cells, Elba and Giglio are of Italy's; the maps of the other sizes the same to the byte.
- [ ] R578 **`tableLook1938` waits until the page knows who plays** (found at R551; nothing a player sees). "A nation played" at 844 × 390 was red in one of two runs beside others at 6 workers and green alone: it counts the tabs of the nation's panel once, as soon as that is open, and where the page has not yet heard who plays there are two. AT: 20 of 20 at 6 workers beside other specs; red still where a player has two tabs.
- [ ] R579 **Three browser tests red once in a release check, green alone** (nothing a player sees): `directorFights1938` stepped 10,231 and 10,734 hours of the 11,000 asked for in the first check of 23 December (R462 found one cause of it before that, ADR-1389), `godUndoPicture1938` was red once in the second, `nationEnded1938` on 19 December beside a crowd the gate never makes. AT: each 20 times in its own project, as many at a time as the check runs: 20 of 20, or the cause found and fixed; no bar lowered.
- [ ] R580 **`morphRatio1938` says what it saw when it is red** (found at R391; nothing a player sees). It was red once at a ratio of 1.5, in the gate's run of the whole suite, and never since: 64 of 64 at 8 workers alone and beside four heavy specs, no pixel differing each time. Its two pictures are drawn in one act of the page, which load cannot part, and that run's report is gone. AT: red, it keeps both pictures and
  says how many pixels differ and where (shown with the box's scale put wrong on purpose); then 40 of 40 as many at a time as the gate runs, or the cause found and fixed; no bar lowered.
- [ ] R581 **A whole army does not march out for a day because a patrol stepped over the border** (found at R568; 1805, in the war of 1812). A state that sends a part of its army to another's war (`War.corps`) sends all of it while any enemy stands on its own land (`sentBy`, `src/sim/ai/fieldArmies.ts`), and calls it back when he is gone: in seed 6 of 1805 three Russian formations stood on its land by Brest-Litovsk on 9 July
  1813, 45 of Austria's 60 formations, most of them at Vienna and Raab, set out that day for the Tsar's army at Tilsit, and halted on the road the day after. AT: counted in twenty games of 1805 before and after: the days on which more than half of a state's army sets out and has halted again two days later, none after; who comes onto its land is met as soon as now, by as many as he takes; the checker of sieges, wars and battles clean; who wins as before within
  what the seeds differ by.

## Batch 90: Europe in 1848 (27 December 2026; the user, asked whether to start in 1848 or in 1805: "Let's start in 1848 with the revolutions")

A trial on the map and the war rules there are, before Batch 89 as the user's direct word. Not in it, to be put to the user after it: rules of war for the period (a beaten army that breaks,
sieges, a peace for one province, states that unite) and a map of Europe alone in finer detail. The scenario stays hidden (it opens by `/?scenario=1848` alone) until R525. 1938's
pin does not move in any of it.

- [x] R518 **A scenario carries its own data.** The sim and its worker read 1938's units, upkeep, build list, nations, towns and ports by name in some twenty places; each is to ask the scenario.
  AT: no `_1938` left in `src/worker/` nor in the systems' list of `sim.ts`; the pin and the replay's tests where they were; no slower to open.
  Done 2026-12-27 (ADR-1408): `contentOf(scenario)` (`src/sim/content.ts`) gives a scenario's rules, templates, build list, nations and towns, and the worker, its history rows and the sim's
  systems ask it; none names 1938 any more. The pin and the replay's tests where they were; `new Sim` in Node 438 ms against 455 (medians of five each). See PROGRESS.
- [x] R519 **The map of 1 January 1848.** Some fifty states with their borders, names, flags, colours, capitals and bonds, the small German ones drawn by hand, each a province of its own: by today's rules
  a state that holds no province's centre has no neighbour, is attacked by nobody, and a revolt on its land is its neighbour's (Danzig in 1938, measured). Land beyond Europe and its
  edges is nobody's. AT: each state's land within 10 % of its area of the time (25 % under 5,000 km², one cell the least), from a table in the test; each living state holds a province's centre; neighbours' colours as
  far apart as 1938's; the pictures at three zooms looked at.
  Done 2026-12-27 (ADR-1409): 55 states and 22 peoples without one, 107 provinces drawn by hand out of the modern ones, 72 with other borders, 334 with their names of the time. `scenario1848.test.ts` (12 tests)
  holds each state's area to the table of `states1848.json`, a province's centre to each living state, the colours of neighbours as far apart as 1938's, and the makers of the world to one another. Pictures: `docs/evidence/R519/`. It
  opens by `/?scenario=1848`. See PROGRESS.
- [x] R520 **Its armies, fleets, towns and money.** Units of the time (infantry of the line, light infantry, cavalry, field guns, insurgents; ships of the line, frigates, steamers, transports): no aircraft,
  tank, submarine or bomb to be had. AT: each army's men within 15 % of a table of its strength of the time; the five powers rich enough for the great powers' build rules; ten years on five
  seeds with every state left alone in peace: none bankrupt that was not in 1848, nothing built that is not in the list.
  Done 2026-12-27 (ADR-1410): 413 formations with 2.41 million men and 76 squadrons, of twelve templates of the time; what each of a hundred lands yields, over the towns R519 placed. `forces1848.test.ts` (5 tests)
  holds each army to its strength in the table, the five powers over the build rules' bars, and ten years of peace on a seed to nobody bankrupt and nothing built off the list (by hand on five). See PROGRESS.
- [x] R521 **The revolutions.** Risings with the peoples they were of, near their dates, never twice the same: Palermo, Paris, Vienna, Berlin, Milan, Venice, Schleswig-Holstein, Posen, Prague, Bucharest,
  Hungary, Rome, Baden, and those that hung by a thread. No script: they begin and the armies decide. AT: ten seeds: in each a first rising by the end of February 1848 and eight or more by the end of 1849; Hungary and
  Lombardy each with two outcomes or more among the ten; Austria alive in 1860 on seven or more, and not whole on all; a checker of their rules on the same seeds.
  Done 2026-12-27 (ADR-1411): 23 risings in a file, drawn by the seed. On ten seeds to 1860 the first between 12 and 14 January 1848, 10 to 17 by the end of 1849, no rule of theirs broken on any day.
  In May 1850 Hungary is free on five, gone on four, did not rise on one; Lombardy free, Sardinia's or cut down on one each, gone on five, did not rise on two. Austria lives in 1860 on all ten, less than whole
  on seven (20 to 173 % of its land). `risings1848.test.ts` runs the ten to the spring of 1850 with the checker (`risingInvariants.ts`). See PROGRESS.
- [x] R522 **Europe alone on the screen.** The camera keeps to Europe; no panel, key or map view of aircraft, tanks or the bomb. AT: a browser spec for the camera's edges at the least and the greatest zoom on a
  desk and a phone, and for each panel.
  Done 2026-12-27 (ADR-1412): the camera keeps to the scenario's part of the map, which fills the view at the least zoom, and opens on 12° east, 50° north; what the time has not got is one line of its file, and the page has no
  map view, measure, tool, setting, trait or text of it. `tests/e2e/europe1848.spec.ts`: the edges at the least and the greatest zoom on a desk and on a phone both ways, and every panel read for the words. Pictures in `docs/evidence/R522/`.
- [x] R523 **Decades of it.** AT: ten seeds, 30 years: the war and peace checker with no breach; the states alive, the wars a decade and the largest state's share of the land read and set against 1938's; the tick and the opening
  within goal 5's budgets at the size it opens at.
  Done 2026-12-28 (ADR-1413): the rules of war and peace and those of the other systems on ten seeds of 30 years, the risings' on ten to the spring of 1850: none broken. 41 to 59 states alive, 13 wars a decade (1938: 77, among half as
  many states again), the largest land Russia's, 44 to 52 % at the most (1938's 18 to 28). At L a tick is 0.73 ms over five years and 1.41 in the first, Europe at the least zoom 346 frames a second. The sweep: `docs/sweeps/2026-12-28-sweep-1848.md`.
- [x] R524 **It looks like 1848.** Every zoom looked at, on a desk and a phone; what is out of its time (steel helmets, half-tracks, modern province names) mended.
  Done 2026-12-28 (ADR-1414): shakos, felt hats and hats of fur, horses, guns on two wheels, ships under sail or by paddle, on the map, the markers, the classic look and the Build list; powder smoke; 118 provinces and
  eight towns by their names of the time. Every zoom looked at on a desk and an upright phone: `docs/evidence/R524/`. The three checkers of R523 again on ten seeds each (its insurgents are a rising's alone now): none broken. See PROGRESS.
- [x] R525 **On the title.** Shown among the scenarios and by a card of its own, with its picture; SPEC's section; the tests of the listed scenarios.
  Done 2026-12-28 (ADR-1415): listed, with a picture of its own, and on a card as wide as the three starts: Watch, or Play with one of six nations, each marked by how it fares alone and by what it opens on, or with any other state of its day.
  SPEC §7.8 and §9.1; the tests of the listed scenarios and of the title's cards. Pictures in `docs/evidence/R525/`. See PROGRESS.

## Batch 91: How wars of the time went (28 December 2026; the user, offered the rules of war of the time, a Europe-only map and a start in 1805: "All three")

Before Batch 89, as Batch 90 was, with Batches 92 and 93: the user's direct word. The rules are the scenario's (1805 is to have them too): 1938's pin does not move in any of it. The wars of the risings keep
R521's terms. The yardstick is `tools/diag/warList.ts`: ten seeds of 1848 at L, ten years, a line a war (risings apart). On the rules there are: 11.4 wars a decade, 54 % of them begun on a state in a war
already; 65 of 106 peaces make the beaten a vassal, 16 of 26 when it is one of the first eight by income; the beaten has lost 69 % of its men (middle); 7 of 10 wars have no battle that is counted. Beaten once, a
state has no army, and is everybody's best target: by the peaces of five years one lost 173 % of what it had (each took its share of what the one before had left).

- [x] R526 **A peace for a province or money.** What a beaten state gives up is what the winner may ask, not what it stands on: first the provinces it claims, then one beside its own land, whole, to a cap that holds for all the
  peaces of five years together; the rest goes back. The beaten pays, by the month. Only a small state can be bound, or annexed by one that claims it. It asks for peace sooner; and nobody attacks one that is in another's war or
  just out of a lost one, but for a claim. Told on the news. AT (`warList.ts`, the ten seeds): no state over 40,000 km² bound or ended by a peace; by all its peaces of five years none of them loses more than a fifth of its land;
  at most 15 % of the wars begun on a state in a war already; the checker of war and peace with the new rules, red with each taken out, clean on ten seeds of 30 years.
  Done 2026-12-28 (ADR-1416): on the ten seeds 42 wars, 4.2 a decade (11.4 before); nobody over 40,000 km² bound or ended (ten smaller ones were); the most one of them gave up by its peaces of five years 20 %; none of the 42 begun on a state in a war
  already. The checker (`peaceInvariants.ts`) red with each rule out (`peace1848.test.ts`) and clean on ten seeds of 30 years at L. The news says what a peace asked, the Actions tab what one of today would. Pictures in `docs/evidence/R526/`. See PROGRESS.
- [x] R527 **An army that has lost a battle.** A battle has two armies, a day or two, a winner and a name; the beaten army goes back together, some days' march, and is out of the field for weeks, but it is not gone. AT (the same runs):
  the beaten has lost under 40 % of its men (middle); of the wars in which both sides had 30,000 men or more, three in four with a battle told, the middle one over in three days; the risings' outcomes read again (R521's bars hold).
  Done 2026-12-28 (ADR-1417): on the ten seeds the beaten had lost 8 % of their men (33 before); all 13 wars of two such armies had a battle, the middle one 21 hours long, the longest 57. R521's bars hold: Hungary gone on six, cut down on three, not risen on
  one; Lombardy gone on seven, free on one, not risen on two; Austria alive in 1860 on ten, whole on seven. The checker of battles (`battleInvariants.ts`) red with each rule out (`battles1848.test.ts`), and clean in the runs of the others: the ten seeds to 1860,
  five more of ten years. Pictures in `docs/evidence/R527/`. See PROGRESS.
- [x] R528 **Fortress towns and sieges.** The fortresses of the time (a list with its sources) are not taken in passing: they are invested, and fall after weeks to months to enough men and guns, or are relieved. Seen on the map with how far it is,
  and told. AT: each rule in a unit test; on the ten seeds the middle siege that ends in a fall 3 to 16 weeks, some relieved; none falls in under a week; the tick within budget; pictures at three zooms looked at.
  Done 2026-12-28 (ADR-1418): 114 fortresses, each with its source. On the ten seeds 283 sieges told: 109 fell, the middle one in 46 days (6½ weeks; the shortest 11 days), 141 were raised, 33 ended with a peace. Each rule in a unit test that is red without it (`sieges1848.test.ts` and the
  three beside it); the checker (`siegeInvariants.ts`) clean on ten seeds to 1860 and five more of ten years. A tick 1.11 ms over five years (budget 1.5), 1.52 in the first (2.4). R521's bars hold: Hungary gone on seven seeds, cut down on one, free on one, not risen on one; Austria alive in 1860 on ten. Pictures at three zooms, on a desk and a
  phone, in `docs/evidence/R528/`. See PROGRESS.
- [x] R529 **States that unite.** Italy round Sardinia, Germany round Prussia, Moldavia with Wallachia: the small states of the same people join the one that leads when those who protect them are beaten; from a share of the people's
  land on it has the new name and flag. No date is set. AT: on ten seeds of 30 years Italy on 2 to 8 and Germany on 2 to 8, none before the lead state has won a war; a checker of the rule on the same runs.
  Done 2026-12-28 (ADR-1419): on the ten seeds of 30 years at L Italy on seven (1858 to 1874), Germany on three (1857, 1875, 1876), Romania on eight, each after Austria (for Romania the Sultan) was beaten. The checker (`unionInvariants.ts`), with those of war and peace and of sieges, clean on each day of the same
  runs (the battles' had one line, a flaw of R527's: R530); each rule in a unit test (`unions1848.test.ts`). A war on a small state is its protector's now, and France and Prussia want the Rhine's land from 1860 on. A tick at L 1.04 ms over five years (budget 1.5). In the panel of each of these states, on a desk and a phone, in `docs/evidence/R529/`. See PROGRESS.
- [x] R530 **Decades on these rules.** AT: ten seeds of 30 years, all checkers with no breach; 3 to 9 wars a decade (13 before); nothing of ADR-1413's absurd ends (a small state with an empire as its vassal); the tick within goal 5's budgets; the
  report beside `docs/sweeps/2026-12-28-sweep-1848.md`. To look at there, from R526 to R528: land that none of the winners wants goes to their leader alone (`termsOf`: the Papal States, France's vassal, kept Venetia and South Tyrol, and cut Austria from its fortresses); the same few wars on
  nearly every seed (Prussia on Denmark, France on Prussia); Hungary's armies in Venice and Bohemia; a siege that makes no way and is never raised (Messina's on seed 1: as many before it as in it, and ships feed it); the generals' share of a tick, two fifths in the second year.
  From R529: wars with no cause but money (a free Hungary on Wallachia, seven on seeds 6 and 9); France on Prussia for the Saar between 1860 and 1864 on nine seeds, for an aim of 1860 is every seed's (the seed could draw its year); Austria on Italy again, five to nine years after its defeat, on four seeds of eight;
  Greece on the Sultan with 8,000 men beside Russia.
  Done 2026-12-28 (ADR-1420, ADR-1421): on the ten seeds of 30 years at L 3.2 wars between states a decade (4 to 14 a seed), none that left a small state with an empire as its vassal, none that ended or bound a power; Italy on five, Germany on four, Romania on seven. A state goes to war for a cause alone, in a year the seed
  draws; what a peace took is gone for longer (8 to 40 years); the vassals of the time go free by their overlord's defeats and no more by the clock; all the people of a thin land are in its cells. The checkers of war and peace, unions, battles and sieges clean on each day of the same runs, those of the other systems on five
  seeds more; the risings read again. A tick at L 1.14 ms over five years (budget 1.5), 1.54 in the first (2.4). The report: `docs/sweeps/2026-12-28-sweep-1848-b91.md`. See PROGRESS.

## Batch 92: A map of Europe alone (28 December 2026; the user: "All three")

A window of the world's projection at a finer cell, in place of the whole globe at L: about 26° W to 62° E and 28° to 72.5° N at twice L's detail is 1.4 to 1.5 million cells (L 8.4 million, M 2.1), a cell some
3.3 km wide at 48° N (6.5 today). A map of its own beside `earth`, whose figures stay as they are. The provinces' outlines, the coast (the mask of 16,384) and the heights at L are in the repository; finer heights and
kinds of ground would need the public sources downloaded again (they are not on this disk): the user's to allow, asked when the batch comes to it, and the map is made without them until then.

- [x] R531 **The sim on a map that is not the globe.** Where a cell is, how wide and how large, is asked of the map (`projection.ts` is read in some thirty places). AT: 1938's pin and the 1848 tests where they were; on the new map each
  state's land within 3 % of its land on the globe at L, each town on land, no path, flight or sea lane past an edge.
  Done 2026-12-28 (ADR-1422): `europe`, a window of the globe's projection with cells of its own (`projection.ts`, `tools/data/window.ts`): every state of 5,000 km² or more has its land within 1.6 % of its land on the globe at L; of the smaller ones eight are more than 3 % off by their finer cells, seven of them nearer to the table of their time (Bremen 379 km²; the globe 464, the table 400); every town on land; no path, flight or sea lane past an edge (`europeMap.test.ts`). 1938's pin has not moved. See PROGRESS.
- [x] R532 **1848 on it.** Its assets of their own; opened at once from the title; a game saved on the globe still opens; Ceuta and Melilla Spain's, with their works (left out at R528: no cell to themselves). AT: no larger to download and no slower to open than today (9.7 MB; 2.9 s on the laptop); the tick within budget; Batch 91's
  figures read again on ten seeds, and tuned where the size moved them.
  Done 2026-12-28 (ADR-1422): 2.95 MB of map files to download (9.27) and open from an empty cache in 1.9 s (3.9, the middle of five tries on the laptop); the tick 0.99 ms over five years (budget 1.5). A game saved on the globe goes on there. Ceuta and Melilla are Spain's, with their works. Ten seeds of thirty years, read again: 3.3 wars a decade (3.2 on the globe), 60 days in the middle (46), 3 % of a land taken in the middle (5), no power ended; no figure was tuned, once an army pressed each cell of a front within its reach at the finer size. See PROGRESS.
- [x] R533 **It looks finer.** Every zoom on a desk and a phone, the coasts, borders, relief, towns and rivers, the edges of the map. AT: the pictures beside today's, looked at; the frames within goal 5's budgets.
  Done 2026-12-28 (ADR-1423): beside the older map at eleven places on a desk and four on a phone: woods with a wood's outline, coasts that do not fray, islets in their land's colour, small states at their size, and roads, names, borders and flags from as far as before. Rivers there are none: the game draws them on no map. Frames within the budgets: the whole of Europe 189 fps, its towns close by 173 and more; 1938's bench 125 (60) and 55 (30). Pictures beside the older ones in `docs/evidence/R533/`. See PROGRESS.

## Batch 93: Europe in 1805 (28 December 2026; the user: "All three")

On the map of Batch 92 with the rules of Batch 91. It opens in September 1805, when Austria marches into Bavaria.

- [x] R534 **The map of September 1805.** The Empire's small states, Napoleon's Italy, the neutrals; borders from before Vienna. AT: each state's land within 10 % of a table of its area of the time (25 % under 5,000 km²), as R519's; the colours of
  neighbours as far apart; the pictures at three zooms looked at.
  Done 2026-12-28 (ADR-1424): `data/scenarios/1805/`, 64 states and 23 peoples without one, at `/?scenario=1805` until it has its card. All 54 states with an area in the table are within their bar (Hesse-Kassel 8 % under, the furthest of the larger; Hohenzollern 22 % of the small), neighbours' colours over ΔE 15 apart, and 598 towns stand on their own state's land at
  each of the four sizes; 95 did not at some size, Mainz with its fortress among them, and 1848 had 47 such at its smallest: both say whose they are now. Pictures: `docs/evidence/R534/`. See PROGRESS.
- [x] R535 **Its armies, fleets and money.** The Grande Armée's corps, Mack at Ulm, the Archduke Charles in Italy, Kutuzov on the march; Britain's blockades. AT: each army within 15 % of a table of its strength of the time; the harsher peaces
  of Napoleon as the scenario's own figures.
  Done 2026-12-28 (ADR-1424 to ADR-1426): 373 formations with 2.08 million men, each army within 15 % of its row (the furthest Egypt's, 11,200 for about 10,000; of those a page gives Naples', 24,000 for 22,000), 260 ships of the line, 107 fortresses. Wars of its own: Britain's goes on for years beside the others, a coalition falls apart by its peaces, landings go by the fleets, the Grande Armée is worth more in 1805 than in 1814. Ten seeds of
  ten years: France wins the first campaign on seven, Austria on two, in 54 to 130 days (109 then). The checkers of war and peace, battles, sieges and shipping clean on each day of the ten, those of the other systems on two. The tick 1.12 ms over five years, 1.61 in the first (budgets 1.5 and 2.4). See PROGRESS.
- [x] R536 **What hung by a thread.** Prussia in 1806, Spain in 1808, Austria in 1809, Russia in 1812: drawn by the seed, as the risings of 1848 are. AT: ten seeds of ten years: France first in land west of Russia on some and beaten on some; the
  checkers clean.
  Done 2026-12-29 (ADR-1427 to ADR-1430): nine wars and risings from 1806 to 1813, no two of the ten seeds with the same ones. In September 1815 France is first west of Russia on seven seeds, and on three it was beaten in 1813 and 1814 and Austria is. Spain, risen on eight, holds out in Cádiz as it did, beaten on none; the march on Russia costs France's side 52 to 92 % of its men on each of seven. For that armies fill their ranks again at home,
  Russia's land wears an invader away, Napoleon's vassals fall with Paris, and a fortress in the sea falls to hunger alone. The checkers of war and peace, battles, sieges, shipping and the draw clean on ten seeds of ten years, those of the other systems on two; 1848's on five and 1938's pin as before. The tick 1.44 ms over five years, 1.56 in the first (budgets 1.5 and 2.4). See PROGRESS.
- [x] R537 **On the title.** Its looks (bicornes and shakos, sail alone), its card and picture, SPEC, its tests; the live site looked at.
  Done 2026-12-29 (ADR-1432): the two starts of Europe have a card each, side by side under the three of the world; six nations suggested for 1805, France first, how hard each is measured on ten seeds; its picture, its place in the form; the line in bicornes, as balls and in the classic look. SPEC §7.9, §8.2, §9.1. `docs/evidence/R537/`. See PROGRESS.
- [x] R538 **A truce with somebody who lives** (found at R536 by the risings' checker on seed 4 of 1848; since R521). Who came to help has its truce with the leader of those it fought, and none at all where that one is gone by the peace: Sweden and Prussia, which had fought over Holstein. AT: the checker clean on that seed; the worlds that have no such peace the same to the hash.
  Done 2026-12-29 (ADR-1431): a truce with each of the others who lives. 1848's five seeds clean; 1805's ten and 1848's seed 99 the same worlds. See PROGRESS.
- [x] R539 **Who takes a nation takes nothing else** (found at R537, by a game played from 1805's card; since R521). Taking a nation freed the garrisons of every nation of 1805 and 1848: as France, no order given, Paris was Britain's in October 1805. AT: a nation taken and given no order goes as with nobody playing, in both starts.
  Done 2026-12-29 (ADR-1433): the garrisons stay, whoever is played, and one of the player's says so in its panel. A war made by hand calls them up, and an order to a front those beside it. `takenAlike.test.ts`. See PROGRESS.
- [x] R540 **A test of R529 lays its figures over the last ones** (found at the gate of R537 and R539, red once and green alone; nothing a player sees). `europe1848`'s test of a union's panel writes what the worker would send over what it sent, and a later message took it away. AT: under a load that had it red in five of sixteen, none red for that in 48.
  Done 2026-12-29: it waits for the last of the three messages of an opening, and longer for the map to come to rest; 60 of 60 green with eight at once. See PROGRESS.

## Batch 94: Europe's hills and ground from their sources (29 December 2026; the user, asked whether to download the nine files of the heights, the land cover and the outlines: "Yes do it")

The finest map of Europe had its heights and kinds of ground smoothed from the globe's coarser cells (ADR-1422): the sources were not on this disk. Beside the item that was asked for, nine flaws of the wars of 1848 and 1805 that its measuring turned up: six of Batch 91's rules for how armies march and besiege, two of how a war ends in which nobody does anything any more, and one of whom a state counts on that begins one.

- [x] R541 **The finest map's heights and ground out of their sources.** AT: where land and water are the same cell for cell, and each kind's share of Europe's land within a point of what it was; the towns of the great valleys not on mountains, Mont Blanc and Elbrus over their height
  of before; no more cells of a kind alone among their neighbours than on the globe's finest; no larger to download; the wars of 1848 on forty seeds and of 1805 on ten as before within what the seeds differ by; ticks and frames within goal 5's budgets; pictures beside today's looked at.
  Done 2026-12-29 (ADR-1434): at XL each cell is as high as its own land, and its ground is told from the 6.5 km of land about it, valleys apart (`tools/data/finest.ts`). Every cell of land and water where it was, no kind's share moved by over 0.3 points; Bolzano, Trento, Chur and Aosta in valleys and no more on mountains, Mont Blanc 3,795 m (2,814); 0.7 % of the cells alone (the globe's finest 1.6);
  2.78 MB to open a game (2.95). Forty seeds of 1848: 393 wars and 389, 53 days in the middle and 54; ten of 1805: 108 and 108. Ticks 1.30 and 0.54 ms (budget 1.5), frames as before. A browser with the version before opens the new one: a file's sum is in its name. `docs/evidence/R541/`. See PROGRESS.
- [x] R542 **Generals and an enemy that nobody can march to** (found at R541; since R527). An army over a strait or behind a land at peace is taken for a place to go to, and stands before others: in 1855 of seed 16 118,000 French and Sardinians stood for months 30 km from 16,000 Tuscans, for an Austrian army behind papal land. AT: a test of each case, red before; the checkers
  clean on several seeds with a rule for it; the wars of forty seeds read again.
  Done 2026-12-29 (ADR-1435): who has no way to a place counts neither for nor against it, a place that nobody can go to is none, and where the march itself is refused the day is planned again. The checker's `stands`: over thirty years of seeds 1 to 5 and 16 nobody forgets an army it has four times the might of (two on seed 16 before). The forty seeds: ADR-1440, with all eight in.
- [x] R543 **A fortress and the shore across a strait** (found at R541; since R528). Messina's works reached over to Reggio, and Naples besieged it for months from there, where nobody could come at the besiegers. AT: as R542's.
  Done 2026-12-29 (ADR-1436): a fortress's works and the ring it is besieged from lie on its own side of the water. The checker's `shore`: red 400 times in that siege on the rules before, silent on these.
- [x] R544 **Two at war with the sea between them, and nobody fights** (found at R541; since R529). Sardinia has Sicily and Naples the mainland; the way to the other is by troopships, which take 120 days to replace, a landing goes for a port or the capital alone, and in the one there is stands Naples' whole army, or its fleet holds the sea. Seven of the thirteen wars of over 180 days in forty seeds are theirs,
  the longest 565 days, and on a third of the days nobody of either side moves. AT: in forty seeds no war between states goes on for months in which nobody fights, besieges or takes land, with a rule for it in the checker; how many wars there are, who wins and who unites as before within what the seeds differ by.
  Done 2026-12-29 (ADR-1437): one in which for 90 days nobody does is over, on that day's terms; the Actions tab says so to the player from the thirtieth on, and the troopships a player has in the yards hold it open. In forty games five wars had 94 to 146 such days on end before; now three come to ninety, and end of it. The wars and unions are as before within what the seeds differ by (ADR-1440). `docs/evidence/R544/`.
- [x] R545 **Two friends that wait for each other** (found at R544; since R527). Those sent against one enemy gather on the strongest army of their side about, and of two friends each took the other's for that: neither marched, for most of a war of 286 days (seed 13). AT: as R542's. Done 2026-12-29 (ADR-1438): who has the odds where it stands waits for nobody; that war takes 209 days. The checker's `stands`, red with the rule out.
- [x] R546 **Land lost of a province that is not** (found at R544; since R527). An army was sent for a province whose middle was lost, never for the half of one: two armies stood 90 and 85 days with such land before them (seeds 30 and 31). AT: as R542's. Done 2026-12-29 (ADR-1439): it is won back, after all else there is to do. The checker's `idle`.
- [x] R547 **The weaker enemy at an army's back** (found at R546's measuring; since R527). The enemy's strongest army was the first place and took every man: 43,000 Prussians before Fredericia, bound for Copenhagen, starved for a month with 8,000 beaten Danes on their road behind them. AT: as R542's. Done 2026-12-29 (ADR-1440): one at hand that they have twice the might of is met first. In sixteen games of twelve years two such spells of ten days and more, nine before.
- [x] R548 **A beaten state without a soldier** (found at R544's measuring; since R526). Salzburg in 1805 has no army: Austria held all it can come at by the eleventh day, and the war went on for up to six months, for what never fights is never worn enough to ask for peace. AT: as R544's. Done 2026-12-29 (ADR-1441): once beaten it asks. In ten games of 1805 that war takes 7 to 15 days, up to 188 before. The checker's `unarmed`.
- [x] R549 **An army beside a fortress under siege** (found by R547's checker; since R528). The English by Cádiz were taken for a part of its garrison, which was the siege's affair: 171,000 French stood twenty days by 22,000 of them. AT: as R542's. Done 2026-12-29 (ADR-1442): who stands outside the works is an army of its own and is met; whom a siege holds counts in no fight outside.
- [x] R550 **A small state goes to war in the hour its great friend makes peace** (found at R549's measuring; since R526, which has the wars of the time end in small peaces and states count on who already fights their enemy). Twice in forty games of thirty years Montenegro declared war on the Ottomans, counting on Russia, whose peace with them was signed later in the same hour, and stood alone with 9,000 men.
  AT: who is about to make peace is not counted on; a test of it, red before; on both days (seed 10 day 8031, seed 20 day 8997) Montenegro stays at peace; the checker of peaces (`odds`) clean on several seeds.
  Done 2026-12-29 (ADR-1443): a friend's war counts only where, as it has gone so far, it goes on for two months more. Forty games of 1848 before | with it: 38 | 17 wars begun beside another's, 16 | 2 of them in that one's last month; Montenegro is at peace on both days, and no checker has a line over them or over ten games of 1805. Tests of the rule, of Britain's war of years (which is counted on however quiet it is) and of the checker, red with each piece out; the ticks of seed 99 as before (1805 1.47 ms, 1848 0.72).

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
- `release-2026-12-23` (2026-12-23): Batches 79 to 85 (R411–R504: the heroes' own models in a battle by hand, God Mode's pancake and
  Halve, the map's coasts, fields and roads, the sea battle from the title, the war-room table's look, runs 102 and 103's findings),
  in CHANGELOG.md for players; the items with their evidence in `docs/history/ROADMAP-release-2026-12-23.md`.
