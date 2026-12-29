# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1431 · 2026-12-29 · accepted (the user: "All three") · Who came to help has a truce with somebody who lives (R538)
- **Decision.** At the peace of a rising's war each who came to help has a truce with the leader of those it fought, as before; and where that one is gone by this very peace, as a people put down is, with each of the others it fought who lives and whom it does not fight in another war too (`makePeace`, ADR-1411 amended).
- **Why.** Sweden and Prussia had fought over Holstein. Denmark took the duchies back whole, and the one truce that Sweden had was with a state that was no more: it could go to war with Prussia the next day.
- **Measured.** 1848 on five seeds of 2.3 years: no rule broken (one on seed 4 before). Neither the ten seeds of ten years of 1805 nor 1848's five years of seed 99 have such a peace: the same worlds to the hash.

## ADR-1430 · 2026-12-29 · accepted (the user: "All three") · The tick of 1805 with the wars of R536, and no answer changed (R536)
- **Decision.** What the generals, the marches, the supply and the month's accounts ask again and again is kept for as long as it holds, or asked where it is told sooner; nothing is decided otherwise. (1) A march to a province that the last search found no way to is asked from the goal's side first (`shutOff`, `src/sim/nav/grid.ts`): walked back over the open ground of its corridor of provinces, that ground ends without the start, or the search is made
  as before. (2) A side's front is made once an hour and sorted into squares of 32 cells: how far an army is from it is asked of the nearest squares (`distanceTo`, `src/sim/ai/fieldArmies.ts`). (3) A bloc's beaches stay as they were until the network's refresh may write a mark of the bloc's, or a nation is of another bloc (`BeachesKept`, `src/sim/systems/supply.ts`). (4) The cells of a border are read once while none changes hands
  (`borderCells`, `src/sim/ai/massing.ts`). (5) The pressure on a front passes over each of its blocks that has no cell of it (`press`, `src/sim/systems/territory.ts`). (6) A month's accounts add up one holder's cells in a row before they put the sum down (`monthlyAccounts`).
- **Why.** With the wars of R536 five years of 1805 took 1.98 ms a tick, where the budget is 1.5, and the fourth and the fifth year 2.9. A fifth of it was searches for ways. Of the 917 marches that a search refused in the second year 904 were for a place within 60 cells of one refused the day before; each search walked tens of thousands of cells to find that out, and about the goal there were seldom more than 8,192.
- **Measured.** Seed 99 at XL, five years, on the performance cores, before and after: 1805 1.98 and 1.44 ms, in the first year 1.90 and 1.56 (budgets 1.5 and 2.4), in the fifth 2.91 and 2.12; 1848 0.88 and 0.68. 1938 at M, three years: 3.43 and 3.34. The same worlds to the hash: both of Europe at the end of each year, 1805's ten seeds after ten years, 1938's pin.
  `sameAnswers1805.test.ts` and `behindWorks.test.ts` ask each beside the plain way on worlds that change at random, and are red with any of their guards taken out.
- **Found on the way.** The first draft of (3) had a hole that no hash showed: a town that is another's by right from one hour on, while nobody moves, may cut a stretch off from the network. It was found by reading, and is a case of the test now.
- **Tried and left.** The open list of a search as three other heaps, and its steps as offsets: as fast. The blockaded provinces as a table in place of a set: no gain by itself.
- **Consequences.** None of it is state: a loaded world begins with none. An army whose way is long asks for it anew each day (Sweden's round the Gulf of Bothnia, 10 to 59 ms each time): to cure that would change what the generals do.

## ADR-1429 · 2026-12-29 · accepted (the user: "All three") · A people in arms, and a fortress that stands in the sea (R536)
- **Decision.** (1) Spain's war of 1808 is a rising's, by a state that was free (`War.rising.arms`): no land changes hands, and beaten it is France's vassal. While it holds a fortress in the land that hangs together with its capital's, it neither capitulates nor sues, and no peace binds it. (2) It and those who come to it fight on its own land. (3) Its enemy has no unrest at home for it, as a ruler has for its rebels, and lets it go only
  after 2,046 days: from May 1808 to the treaty of Valençay. (4) Cádiz and Gibraltar stand in the sea (`sea` in `fortresses.json`): no guns bring them down while ships come to them, hunger alone when they do not. (5) A siege is by land, in every world with fortresses: before one are those within its ring on land that hangs together with its works (ADR-1418 amended). (6) The British on Majorca, who fought Spain until that day, are taken home.
- **Why.** Madrid fell in 1808 and Spain fought on for five years from Cádiz, besieged for 931 days by 60,000 men and never taken; Gibraltar stood a siege of 1,324 days a generation earlier. By 1848's rules a state whose capital is taken sues within months. (2) A people rose for its own land, and what its friends want elsewhere is not its war. (5) Men before Gibraltar counted as before Ceuta, across the strait. (6) 61,000 men sat on the island for all of Spain's war, as many as Britain may have over the sea.
- **Measured.** Ten seeds of ten years: Spain rises on eight; it stands to the last day of the ten years on five, is let go in December 1813 on two, and beats France on one (December 1814). Cádiz is besieged on seven of the eight, for up to 2,517 days and by up to 325,000 men, and does not fall. Nor does Gibraltar, which Spain besieges from the first day: until the two are friends (970 to 997 days on seven seeds; given up after 189 on one), or for all ten years where Spain does not rise (two).
- **Tried and left.** Cádiz and Gibraltar with the days they stood in history (931 and 1,324 as `holds`): Cádiz fell after 931 to 1,124 days with 122,000 to 325,000 men before it, and Spain was a vassal on six seeds of eight. Longer days still would have been figures without a source.
- **Consequences.** Playing France one takes Cádiz with a fleet, or not at all. That the two lie so is told by the pages in DATA_SOURCES.md; that guns could not reach either is our reading of their sieges.

## ADR-1428 · 2026-12-29 · accepted (the user: "All three") · What a long war costs, and who can go on with it (R536)
- **Decision.** Five fields of `warfare.json`, 1805's alone: (1) `muster` 0.1: at war a formation on its own land has a tenth of its men again each month out of the pool, for no gold. (2) `recruits`: Britain has 0.3 of another nation's pool. (3) `toll`: an enemy's formation on Russian land loses 0.7 % of its men a day beside its battles. (4) A war of years ends with a side beaten or broke, not with one that is tired, nor by the peace of a stalemate.
  (5) `vassals.fall`: with its capital taken, and something given up at the peace, a leader's vassals are all free at once. And from 1813 on what the Congress of Vienna took from France is a spoil of who had it then.
- **Why.** (1) What a treasury could pay for alone filled the ranks again: France, a million men in its pool, had 111,000 under arms in August 1813, where it had some 400,000. (2) Britain, rich and with as many recruits as others, put up to 700,000 men into France and took Paris by itself in 1809 and 1810; it called nobody up by law, and its army had some 250,000 at the most. (3) Of some 450,000 who crossed the Niemen about 100,000 stood in Moscow, and most of the rest had not fallen
  in battle. (4) Britain, never beaten, paid France for a peace in 1813. (5) The Confederation, Italy and Holland were gone within months of Leipzig and Paris, not one by one over years.
- **Measured.** The war in Russia, on seven seeds of ten: France's side loses 52 to 92 % of its men on each; Russia is ahead at the end on four and France on three. Britain has 44,000 to 247,000 men under arms on five days of two seeds from 1806 to 1813 (up to 700,000 before (2)), and France 194,000 and 167,000 in August 1813, still fewer than its 400,000 of history. Of the 97 wars between states that ended the middle one lasted 74 days, half of them 37 to 127; 7.2 battles a war; the beaten lost 17 % of their men in the middle; a peace took 8 % of a land in the middle, 41 at the most (Finland from Sweden).
- **Estimates.** (1), (2) and (3) are ours, from figures of the pages in DATA_SOURCES.md: Prussia, Austria and France each had an army again some eight months after losing one, about 40,000 men a month to some 450,000; 250,000 lost beside battle between June and December 1812 are about 0.75 % a day of those there. No page gives a rate.
- **Tried and left.** `muster` abroad too: an army in Spain or Russia had its men again for nothing. A toll for Spain: no page read gives France's losses there.
- **Consequences.** 1848 has none of the five: its world of seed 99 after five years is the same to the hash.

## ADR-1427 · 2026-12-29 · accepted (the user: "All three") · What hung by a thread: the wars of 1806 to 1813, drawn by the seed (R536)
- **Decision.** (1) 1805 has a file of risings as 1848 has (ADR-1411), of nine: Prussia against France in 1806, Spain in 1808, Austria in 1809 and the Tyrol with it, France against Russia in 1812, and Prussia, Austria, Bavaria and Holland against France in 1813. Whether each comes, on which day of the weeks after its date in history, with how many men and beside whom is the seed's draw; most hang on one before them: with no war in Russia Prussia rises on a third of the seeds, not on
  most. (2) A new kind, `war`: a power goes to war by the draw and not for land it wants, breaking what bound the two, and joins a friend's war with the same enemy where it can; a friend that fights that enemy and is at war with it too lays its own war down in that hour. Neither happens to a nation whose player has taken its diplomacy from the AI. It is a war of its time like any other, and so is its peace. (3) Who comes with a corps (`sends`: Austria and Prussia into Russia) sends that share and no more. (4) For 668 days nobody gives in in Russia's war but who is crushed. (5) The Mark is a prize of France's from 1806 and a cause of war from 1807, so that it is
  Prussia that goes to war in 1806.
- **Why.** The AI goes to war for land it wants, with the men for it. None of these wars was that: Prussia went alone against the Grande Armée, a people rose for its king, Napoleon marched for the blockade. Without them France was the first power in September 1815 on all ten seeds, with more land than it began with on nine (ADR-1425), and nobody beat it for good.
- **Measured.** Ten seeds of ten years at XL (`warList.ts --world 1805`). In September 1815 France with its vassals has the most land west of Russia on seven (761 to 887 thousand km²; 788 at the start), Austria on three, on which France lost to Russia and to Austria in 1813 and 1814 (seeds 2, 4 and 8: 708 to 716 thousand, with Holland free or in arms). Prussia goes to war in 1806 on seven seeds and is beaten in 21 to 40 days on each, a seventh of its land gone at the most; Austria in 1809 on
  four, beaten in 75 to 203 days on each; Russia is marched on on seven; of the wars of 1813 Prussia comes on five, Austria and Bavaria on two, Holland on four. No two seeds have the same ones.
- **Tried and left.** The draw alone, without the rules of ADR-1428 and ADR-1429: France first on all ten still. Those were tried one after another on the same ten seeds, eight runs in all.
- **Left out.** Naples in 1806, Portugal in 1807 and Denmark in 1807, which the item does not name; Sardinia's return to Piedmont; that a beaten France makes peace with all at once: Britain's war goes on by itself.
- **Consequences.** The checkers know the new wars: how long one stands, that a people in arms is not bound, what falls with a capital, who is before a fortress by land. The chances are ours, and say no more than that each hung by a thread.

## ADR-1426 · 2026-12-28 · accepted (the user: "All three") · The generals' day, quicker, and their orders as before (R535)
- **Decision.** (1) A march that finds no way round the works of closed fortresses was searched for again from its start, by the holders alone. Now what lies behind those works is walked first, from the cells at which the first search was stopped (`liesBehind`, `src/sim/nav/grid.ts`): where the goal is not there either, there is no second search. (2) The ground that a refused search reached is kept as a bit for each cell
  and no more as a sorted list (`keepRegion`). (3) How far an army or a town is from the front is summed in a plain loop (`toFront`, `fieldArmies.ts`). (4) The reach of a war (`inReach`, 500 km) ends at the edges of a map that does not go round: the west of the map of Europe was near its east (ADR-1422 amended).
- **Why.** The tick of 1805 was 1.47 ms over five years, where the budget is 1.5 and the wars of R536 are still to come. A third of it was searches for ways, half of that time for marches to which no way leads: Prussia's divisions asked day after day for one to Neuchâtel, its land behind Switzerland.
- **Measured.** Seed 99 at XL, five years, on the performance cores, before and after on the same start: 1805 1.47 and 1.29 ms, in the first year 2.03 and 1.82; 1848 0.99 and 0.86. Both worlds to the same hash as before, and 1938's pin where it was. `behindWorks.test.ts`: on 800 small lands the way, or none, and what is remembered of it are those of the two searches.
- **Tried and left.** The open list as a heap of four children in place of two: as fast.
- **Consequences.** The generals still send a share of their men to a place that no way leads to, and those stand still. To plan by where a way leads would be another behaviour, and the figures of 1848 would have to be read again.

## ADR-1425 · 2026-12-28 · accepted (the user: "All three") · How the wars of Napoleon's time go (R535)
- **Decision.** 1805 has 1848's rules of war (ADR-1416 to ADR-1418) with figures of its own, and five rules more, each a field that a scenario may leave out, as 1848 does: (1) a war that Britain leads goes on for years, tires both sides little and binds nobody's hands (`war`); (2) an aim may be a spoil: taken at a peace, no cause of war (`spoils`); (3) who followed the beaten and gave nothing up is free again after half a year (`armistice`);
  (4) a man of one army may be worth more in a battle than another's, by the year (`worth`); (5) landings go by the fleets, by a share of the army, and to where few stand or a friend fights (`landings`). Its peaces take up to 45 % of a state's land in three years, where 1848's take a fifth in five. A power's league leaves out a state with a league of its own. A garrison may have a day of its own, and a war of the first day may be a rising's.
- **Why.** The roadmap asks for "the harsher peaces of Napoleon as the scenario's own figures". By 1848's figures a war wears its sides out within a year and a half and its peace takes a fifth of a land at most: Tilsit took half of Prussia, and Britain and France fought from 1803 to 1814, each of Napoleon's other wars beside that one (1). (2) and (3) let a coalition fall apart, and the next one begin a year later. (4) stands for the corps, the
  marshals and the marching of the Grande Armée, of which the game has nothing. (5) Without it 80,000 of Britain's men stood up on Corsica in 1806 and 8,000 were left in England.
- **Measured.** Ten seeds of ten years at XL (`warList.ts --world 1805`): 97 wars, 8 to 11 a seed; 71 days in the middle, half of them 44 to 100; 4.6 battles a war; the beaten's men lost 17 % in the middle and 55 at the most; 7 % of a land taken in the middle, 41 at the most (Sweden's, by Finland); only Salzburg and Nuremberg ended; 126 sieges, 47 fell. The war of the Third Coalition is over in 54 to 130 days (109 in 1805): France
  wins it on seven seeds, Austria on two, nobody on one. Britain's goes on for the ten years on nine and ends white in March 1813 on one. France fights Prussia on all ten, first between January 1806 and March 1809 (it wins the first on six), and Austria again on all ten from 1809 on. Russia takes Finland on all ten (1807 to 1812) and beats the Porte on eight (1810 to 1814). The Serbs are put down by February 1807 on eight seeds and win a little land on two.
  In September 1815 France holds the most land west of Russia on all ten, 754 to 927 thousand km² with its vassals (788 at the start): that nobody beats it for good is what R536 has to change.
- **Tried and left** (each on the same ten seeds, or on some of them, before the last changes to the start). `tires` 0.02 and 0.017: Britain's war ended by the calendar after eight to ten years, whoever was ahead. `sues` 50, 1848's: Austria won half of the first wars. The Coalition as a standing alliance: Russia had no hands for Finland. Small aims as causes: Russia went to war with Prussia and Austria for them. `loosened` 60: all of the Porte's vassals
  free by 1811. A nation's regiments mustering by its front over the sea (Corsica, above). The share `abroad` asked only as an order is given: 46 % of an army over the sea; the boarding counts now too.
- **Consequences.** The checkers read each start's own files (`tests/helpers/europeFiles.ts`), and know two rules more of each such world, the truces after a peace and how long a war goes on, and those of what is shipped (`shippingInvariants.ts`). 1848 has none of the five fields: its world of seed 99 after five years is the same to the hash, and 1938's pin has not moved.

## ADR-1424 · 2026-12-28 · accepted (the user: "All three") · Europe on 8 September 1805: its states, armies, fleets and money (R534, R535)
- **Decision.** (1) The third start opens on the day Austria marched into Bavaria, on the map of Europe at XL, with 64 states, 23 peoples without one, and three wars. (2) Germany is as the Recess of 1803 left it, down to states of about 1,000 km² and the free cities; smaller lordships and exclaves are left with the land around them, and the duchies of Thuringia, of Anhalt and of Nassau are one state each. The Empire is no bond: its south stood with France by
  then, and its north looked to Prussia, whose guarantee thirteen of its states have. (3) Hanover is France's outright and a people without a state, not a state under occupation. (4) The units are 1848's without the steamers. (5) The corps stand where they were that day: the Grande Armée on its roads from the Channel to the Rhine, Mack on the Inn, the Archduke Charles on the Adige, Kutuzov by Radzivilov; reserves and coasts are garrisons
  until the new year. (6) Ships of the line by fours, in the ports they lay in. (7) A town that stands on a neighbour's land at some size says whose it was (`of`), in 1848 too.
- **Why.** (1) The day before, the coalition had not moved; a month later Mack was shut in. (3) An occupied state goes home at its first peace, and Hanover had nobody to make one. (4) The musket and the smooth-bored gun were the same, and a second list of the same figures would have to be kept in step by hand. (7) At XL Mainz stood in Nassau, Cattaro in Montenegro and Melilla in Morocco, each with its fortress, though the map was right to the
  cell: the nearest cell of a town by a river is as often the other bank's.
- **Measured.** Each of the 54 states with an area in the table is within 10 % of it (25 % under 5,000 km²) at XL: of the larger ones Hesse-Kassel is the furthest off, 8 % under, of the small Hohenzollern, 22 %. The 598 towns of the table that the list has stand on their state's land at every size (95 did not, at one size or more). Neighbours' colours are over ΔE 15 apart, as 1848's. 373 formations with 2.08 million men: France 365,000 (the table 350,000),
  Russia 282,000 (280,000), Austria 252,000 (235,000), Prussia 250,000 (240,000), Spain 139,000 (137,000), Bavaria 31,000 (30,000); of the armies whose strength a page gives Naples' is the furthest off, 24,000 for 22,000. 115 squadrons, 260 ships of the line; 107 fortresses. France has 22 % of the income of all, Britain 19, Austria and Russia about 10 each. The tick at XL, seed 99: 1.12 ms over five years (budget 1.5), 1.61 in the first (2.4).
- **Left out.** Naples in the war from the first day: it came in with the Russians' landing in November. Russia's war with Persia, of some thousands of men. The fortress of Kehl: the peace of 1801 gave the town back to Baden and had its works razed.
- **Consequences.** It is hidden until R537. Of a state whose army or area no page gives, the table says so (`about`): those rows check the map against our own estimate, not against a source.

## ADR-1423 · 2026-12-28 · accepted (the user: "All three") · The ground, the coast's ink, roads and names on a finer map (R533)
- **Decision.** On every map: (1) The ground of T2 and T3 is drawn by its kinds: at each place the shares of those of the nine cells about it, the stronger by far the more (its share cubed), and of land cells alone (`groundAt`); its colour, its shade and its fields go by the same shares, and a grey tank's tint is judged by them (`lightGroundBlend`, ADR-888 amended). The place is moved a little first, by the two broadest octaves of the ground's own noise (`GROUND_WARP`, 0.8 of a cell at most; `groundWarp` of `ground.ts` is the shader's sum again, for the tint).
  (2) The noise of the shore begins at the width of a pixel of the land mask, whatever the map's cells (it began at an eighth of a cell). (3) The coast's ink is laid where there is water within its reach, no more by the steepness of the coast's field alone. (4) A road reaches as many km at every size (`ROAD_REACH` in cells of M). (5) A town's name does not stand on the dot of
  another capital, nor beyond one. (6) What comes in by px a cell (a border's width and where it fades, a capital's flag) goes by px to as much ground as a cell of the globe's finest map covers where the cells are finer than those (`zoomOf`), so that it comes in from as far as before; the line between two armies in contact is as many metres long at every size.
- **Why.** On the finer map (1) the woods were stacks of squares, 3 km each, and (2) the coasts frayed, a fjord to every pixel; (4) most roads were gone, twelve cells being 40 km there; (5) Kassel's name was at Arolsen's dot and Arolsen's at Kassel's; (6) from afar the states had no border lines, and the small ones their flags only at half the distance. Some were as old as the globe: islets and capes were navy blue on every map, for the fine coast draws land in a cell that counts as
  sea, whose colour is the sea's; (3) thin dark dashes stood a mask pixel inside the coasts, where the field is steep a second time.
- **Measured.** Frames at 1920 × 1080 on the laptop's GPU. 1848, the new map beside the globe's, the camera panning: the whole of Europe 189 fps (215), its middle 57 (53), Germany 96 (86), Verona 236 (213), Mainz 173 (114); the GPU's work for a frame 1.8 to 3.3 ms (1.8 to 4.2). 1938 (`npm run bench -- G`) with the new ground beside the older: the whole world 125 fps (138; budget 60), 10,752 sprites at 200 m/px
  55 (59; budget 30), the GPU 1.89 and 2.75 ms (1.84 and 2.72). The page's sum of the move (`groundWarp`) against the shader's at 12,288 places: at most a millionth of a cell apart. Woods, coasts, names, roads, borders and flags looked at at eleven places on a desk and four on a phone (`docs/evidence/R533/`).
- **Tried and left.** The kinds without the move: woods in boxes with round corners along the lines of cells. The colours of the sixteen cells by the cubic B-spline, as the Terrain mode's (R444): a wood of a cell was pale, and a wood beyond a border greyed the nation's colour at it (the two sides of the German-Polish border 17 apart in RGB, 24 before; the bar is twice the 10 inland). The four nearest by an S-curve: 23, but squares again. The noise of the shore
  fading out near the bounds of the field, for the dashes: the smallest islets became diamonds.
- **Consequences.** 1938's map has cleaner coasts, rounder woods and land-coloured islets too. The Terrain mode is as it was. `coastPicture1938` tells land drawn as sea by its being flat as well as of the sea's colour: with the navy gone a slope in Greece's light blue was the sea to it at one place of 10,813 (with the drawn coast moved by 2.5 pixels of the mask on purpose it finds 118).

## ADR-1422 · 2026-12-28 · accepted (the user: "All three") · Europe has a map of its own, a window on the globe (R531, R532)
- **Decision.** (1) A map can be a part of the globe's projection with cells of its own size (`WINDOWS` in `projection.ts`), and says which by its shape: `europe`, 26° W to 66.4° E and 72.5° to 20.3° N. It has edges and does not go round. (2) Its files are cut from the globe's as shipped (`tools/data/window.ts`), with no download; at S, M and L they are the
  globe's own cells. Its finest size, XL, 2104×1568, has cells half as wide as the globe's finest: 3.3 km at 48° N. (3) 1848 is on it, at XL. The globe's sizes of 1848 stay for the games kept on it (`older`; `GS`, `GM`, `GL`), and no new one begins there. (4) At XL a cell's land weighs in the economy as the share of a cell of L that it is
  (`GLOBE_FINEST`). (5) Ceuta and Melilla are Spain's, with their works; a town of the file's may say whose land it stands on (`of`: Cattaro and those two); where a port is given by hand there is no second one of the town's (`twinOf`). (6) An army presses every cell of the front within its reach, wherever the two lie against the blocks of the front's index (PLAN 7.1h; `territory.ts`): all the blocks its reach falls in are asked, no more the four at its corners. (7) Four reaches still in cells are the map's by its scale, as ADR-416 has it: the massing's nearness and sectors
  (`MASS_NEAR_CELLS`, `MASS_SECTOR_CELLS`), a pocket at a peace (`POCKET_CELLS`, an area) and a ship hero's way to a blockade (`BLOCKADE_CELLS`).
- **Why.** The user asked for a map of Europe alone in finer detail. The whole globe at such cells is 33 million (ADR-419 dropped it), and nine in ten of the cells of L lay outside the part 1848 is played on, opened, sent and kept for nothing. A window of the same projection keeps every place, outline, reach and test as it is, and 1938's world to the byte of its pin.
  By its shape alone, since a map's width and height go everywhere a place is worked out, and a third thing to hand on would have been forgotten somewhere. (4) Four cells of land lie where one of L's did, and a town's weight is its own: with each cell weighed as before Paris had a quarter of its part of France's output.
- **Measured.** Beside the globe at L (R530's figures, ADR-1420): the map's files to download 2.95 MB for 9.27; a game open from an empty cache in 1.9 s for 3.9 (the middle of five, on the laptop); the tick 0.99 ms over five years (budget 1.5; 1.14), 1.53 in the first (2.4). Every state of 5,000 km² or more has its land within 1.6 % of the globe's; at S, M and L the two maps are the same cell for cell.
  Ten seeds of thirty years: 3.3 wars a decade (3.2), 60 days in the middle (46), the beaten's men lost 10 % (10), 3 % of a land taken in the middle and 17 at the most (5; 17), no power ended or bound; 312 sieges (325), 115 fell (124). Before the front's rule was mended the same ten had 22 wars of a year and more (1 on the globe; none since), Russia's on the Imamate standing still for its five years on seven of them: at XL an army's reach is 17 cells across and a block 8,
  so that a front between the blocks at its corners was not seen. Taken up from its save with the rule mended, that war was over in 40 days. At S, M and L a reach falls in two blocks each way at the most, those of its corners.
- **Tried and left.** A projection made for Europe (a cone's, as an atlas has): at 60° N the Miller map is twice as wide as high for its distances, and Scandinavia looks broad. It would need the outlines, coasts, heights and grounds made anew from sources that are not here, and every reach and picture read again. Rivers: the game has none, on any map. All the globe's
  provinces with none dropped: a table of 4,596 for the 2,175 in sight.
- **Consequences.** What is finer at XL is where land and water are for an army or a ship, the borders and provinces (their outlines), and where a town, an army and a battle stand. (The coast was drawn from the mask before too.) The ground and the heights are smoothed from L's. The public sources would give both at the cell's own size: a download, the user's to allow (on the list of ROADMAP's Batch 92).

## ADR-1421 · 2026-12-28 · accepted (the user: "All three") · All the people and the output of a land are in its cells (R530)
- **Decision.** Where a scenario has economic units of its own (1848's, ADR-1409), what the rounding of a cell's people and output takes or leaves goes to the unit's next cell (`fillEconomy`). In 1938 each cell is rounded by itself, as before.
- **Why.** A cell holds whole thousands of people. At L, on which 1848 plays, most cells of a thin land have under half a thousand, which became none: Russia had 38 of its 68 million, Sweden 0.7 of 3.6, Norway 0.3 of 1.4, Persia 3 of 6.5, and their recruits are a share of them. On the finer map of Batch 92 Russia
  would have had 2.9 million, which is how it was found.
- **Measured.** The sum of each unit's cells is what `economy.json` says at every size, to one thousand people and one million dollars (`scenario1848.test.ts`). Russia begins with 676,000 men to call up (384,000).
- **Consequences.** A game kept from before goes on with the people it has. 1938 has the same flaw on its largest map (Brazil 8 of 42 million): on the list for the user, since its pinned world would move.

## ADR-1420 · 2026-12-28 · accepted (the user: "All three") · Thirty years of these wars: a cause, its year, and the vassals (R530)
- **Decision.** In the world of 1848: (1) The AI goes to war for a cause alone, land it wants or the union of its people; no more on whoever is at peace (ADR-1416 (6) amended). (2) An aim may have a span of years, and the seed draws the one in which the state takes it up. (3) For what it gave up at a peace a
  state goes to war after 8 to 40 years, by the seed's draw; at a peace it may have it back at once. (4) Land that no winner wants goes to the one that leads them, and to no other. (5) A battle that beats armies of several wars sends them all back, and weighs in each war (ADR-1417 amended). (6) The vassals of the
  time have figures of their own: their autonomy grows by 0.05 a month of itself, where 1938's grows by 0.25, and by up to 40 when their overlord gives something up at a peace, the more the worse it was beaten; one bound at a peace, or put back under the overlord it rose against, has 60 and not 30, under which
  an overlord makes it a part of itself in time. (7) A small state is annexed by a winner that wants most of its land, no more by one that wants the province it governs from; and one that was the winner's vassal in 1848 is its vassal again (ADR-1416 (4) amended). (8) `declares` is 0.08 (0.05).
- **Why.** On R529's rules the decades had wars enough, but nearly the same ones in the same years on every seed: France on Prussia between 1860 and 1864 on nine of ten, and every vassal free on the same day in every game (Egypt in February 1857, Serbia in October 1858, Norway in June 1861), by 1938's clock. (1) A free
  Hungary made war on Wallachia seven times on two seeds, for money. (3) Austria went to war for Lombardy again five to nine years after it gave it up, on half the seeds; of the states of Europe that gave land up to another between 1815 and 1871 Russia alone went to war for it within thirty years, after
  twenty-one. (4) The Papal States, come to France's war, were left with Venetia and South Tyrol. (6) Serbia and Rumania went free by the Sultan's defeat of 1878, Montenegro with them; Luxembourg in 1890, Norway in 1905 and Egypt in 1914. (7) Montenegro, its capital fallen, governed from Nikšić, which it had taken:
  the Sultan's own province, and so he annexed the whole; and a free Serbia became a part of his land by the claim he has on it.
- **Measured.** `tools/diag/warList.ts --years 30`, ten seeds at L: 96 wars between states, 3.2 a decade (13 on the rules of Batch 90): 29 in the first ten years, 39 in the next, 28 in the last; 4 to 14 a seed. Days 46 in the middle (quarters 16 and 79, the longest 581); battles a war 2.41; the men the beaten had lost 10 %.
  Land for 54, all of a small state for 32, money for 6, nothing for 4. The five powers, Spain, Sweden and the Ottomans, beaten in 31 of them, were never ended or bound and gave up at most 6 % of their land at one peace (any other of over 40,000 km² at most 17); the one state of over 40,000 km² that a peace ended was Naples, by Sardinia, on five seeds. Seventeen pairs of states
  fought, three of them on every seed: Prussia and Denmark (1848 to 1863), Russia and Circassia (1860 to 1872), Russia and the Imamate (1855 to 1867). Italy has its name on five seeds (1854 to 1875), Germany on four (1855, 1856, 1876 twice), Romania on seven (1866 to 1877). On five seeds of thirty years (M), before: Egypt free in February 1857, Moldavia in February 1858, Serbia that October, Luxembourg in October 1859, Tunis in June 1860, Norway in June 1861 on every one. Now: on one all five of the Sultan's go free between 1872 and 1876, by his defeats; on one Egypt alone (1873); on three none has by 1878; Moldavia joins Wallachia on three, on two of them while both are his still; Luxembourg and Norway stay vassals on all. The rules of war and peace, unions, battles and sieges held on each day of the same ten seeds and thirty years, two rules more among them: a vassal's autonomy grows no faster than the file says and is what the file says when it is bound, and a small state is ended by none but one who may. A tick at L 1.14 ms over five years of seed 99 (1.04 on R529's rules, budget 1.5), 1.54 in the first (budget 2.4), 1.90 in the second.
- **Tried and left.** `declares` at 0.05: 2.8 wars a decade; the causes, and not the chance, are what the number hangs on. The long sieges (four of 325 over 200 days, all of Venice in its rising): history had them. An army of a free Hungary that fights on in Venice or Bohemia for some weeks after its land is
  lost. Greece on the Sultan while Russia beats him, as in 1878. The generals' share of a tick, two fifths of the second year's: it is within the budget.
- **Consequences.** 1938 is as it was, to the byte of its pin. A peace is no longer the end of a small vassal, and a Sultan beaten late, or twice, loses his: all five on one seed of five in the thirty years. Spain has no war with Morocco, for which it wants Tetuan from 1856 on: on this map Ceuta is Morocco's cell, on the finer one Spain's (Batch 92).

## ADR-1419 · 2026-12-28 · accepted (the user: "All three") · The states of one people unite once who keeps them apart is beaten (R529)
- **Decision.** In a world whose scenario names the peoples that may unite (`unions.json`; 1848's are Italy round Sardinia, Germany round Prussia, and Moldavia with Wallachia), and in no other: (1) A people is kept apart by the powers the file names (Austria, of the Italians and the Germans; Tsar and
  Sultan, on the Danube), and each of its states by who guarantees it. Once one of the powers loses a war to the side the lead is on (for the principalities: to anybody) and gives something up at the peace, its say over that people is void for good, its pledges with it, and the way is open. Until then that
  power is a cause of war to the lead, as land it wants is. No date is set, and nothing says who wins. (2) The way open, a state nobody else keeps joins the lead in its time, by the seed's draw: the small ones soon, a larger one the later the nearer its land comes to half of the lead's. One with so much
  does not come of itself: beaten by the lead, with its capital taken, it is annexed whole (ADR-1416 (4) amended: a peace ends a state of more than 40,000 km² here alone). The lead's AI makes no war on one that will come. The two principalities are equals and come together all the same. The player's own
  state joins nobody of itself. (3) From a share of its people's land on (Italy 65 %, Germany 75, Romania 98) the lead has its people's name and flag, for good; on the map it keeps its colour. (4) A friend may stand by the lead, France by Sardinia and Sardinia by Prussia, against Austria: offered by the
  seed's draw, 12 % a year, for two years. It comes to that war whichever of the two declares it, and has its price once the lead gains land by it: Savoy and Nice (ADR-1416 (3) amended: a winner gives land). (5) The lead dares that war at even odds, where any other wants five men to four. (6) A war on a
  small state is a war with the power that guarantees it, if that one has the larger army: it leads the defenders and makes the peace, and a truce or a bond with it covers the small state too, as with a puppet's overlord (PLAN 3.8e; ADR-1416 (7) amended). Not in a rising's war. (7) France wants the Saar
  and the Palatinate, and Prussia Alsace and northern Lorraine, from 1860 on, and no more from 1848. (8) Each step is told; the panel of the lead and of each state says how far it has come, who keeps them apart, who will come and who is too large to, and who stands by it; and the standing of a small state
  names who guards it.
- **Why.** On R528's rules nothing came of the two unions the time is known for: in 150 years of five seeds neither Sardinia nor Prussia once made war on Austria, and with five men to four asked for they never would have; 2.5 wars a decade were left, and next to none after 1870. (1), (2): Tuscany, Parma,
  Modena and Bologna joined Sardinia within nine months of Austria's defeat in 1859, and Naples, larger than Sardinia, was conquered in 1860. (4), (5): in 1859 and in 1866 the one who led went to war with a friend, and with about as many men as Austria. (6): in the first draft Italy's wars were all on Modena,
  with Austria behind it. Modena led its side, so Austria gave up Lombardy on the sixth day, when Modena's capital fell; and while a truce kept Sardinia from Austria it took Parma and Modena. (7): France went to war for the Saar in the 1850s on nearly every seed and left Prussia beaten; Napoleon asked for
  that land in 1866.
- **Measured.** `tools/diag/warList.ts --years 30`, ten seeds at L. Italy has its name on seven (1858, 1862, 1867 twice, 1868, 1870, 1874), Germany on three (1857, 1875, 1876), Romania on eight (1851 to 1870); each after a war its lead's side won, Austria beaten for Italy on eight seeds and for Germany on
  three. Naples was conquered on six, in 14 to 166 days, the only state of over 40,000 km² that a peace ended. Wars between states 3.4 a decade (2.5 on R528's rules, five seeds): 29 in the first ten years, 54 in the next, 20 in the last. A war's days 31 (middle; quarters 15 and 72, the longest
  201); battles a war 2.38; the men the beaten had lost 11 %. The checkers of war and peace, of sieges and unions on each day of the ten runs: none broken; of battles one line, a flaw of ADR-1417's that R530 mends (men beaten beside those of another war stood on the field). The risings end as
  they did: Hungary put down on seven seeds, left a part of its land on one, free on one, not risen on one; Lombardy put down on six, living on three, not risen on one. A tick at L on seed 99: 1.04 ms over five years (1.11 on R528's rules; budget 1.5), 1.58 in the first (budget 2.4).
- **Tried and left.** Reserves that a power calls up at war, and France as Prussia's friend, for Germany's sake: even odds and Sardinia beside it are enough. A Naples that joins of itself: it was Sardinia's within weeks of Austria's defeat, without a war. France as a keeper of the south of Germany (the
  line of the Main, 1866 to 1870): Germany is rare as it is. The same half for the principalities: Moldavia has 52 % of Wallachia's land, and they came together on no seed. New guarantees of Austria's over the Pope and Naples in the file of 1848's bonds, so that its fall frees them: Austria never gave
  them, and the union names it instead.
- **Consequences.** 1938 is as it was, to the byte of its pin. A great war of Austria's comes on most seeds now, and it is often beaten: on four of the eight seeds on which Italy's way was opened it came back five to nine years later and took land of it again. The same wars on nearly every
  seed (France on Prussia between 1860 and 1864 on nine, Russia on the Caucasus and the Sultan, Prussia on Denmark), and those with no cause but money (a free Hungary's on Wallachia, seven on two seeds), are R530's.

## ADR-1418 · 2026-12-28 · accepted (the user: "All three") · A fortress is besieged, not walked into (R528)
- **Decision.** In a world whose scenario lists the fortress towns of its time (`fortresses.json`; 1848's are 114, each with the page it is taken from; of 16 that page tells of the works before and after 1848, not of that year), and in no other: (1) No pressure turns a fortress's works, and no enemy's march has a cell of them on its way or cuts a corner of them: it
  goes round, or stops before them. Two ways an enemy can be in them all the same, both left so: for some hours where a step's way over land leads round water by a corner of them (PLAN 4.1d2: the coast road under Königsberg); and on a cell that is won back into them under his
  feet, until he is beaten or goes. Who is in them of the holder's side is in no fight and is fed. (2) It falls to a siege. As many men before it as in it begin one, and the faster of two clocks runs it out: the guns', its days (21 to 200, by the place) with three times as many before it as in it, longer with
  fewer; and hunger's, twice those days for its garrison alone, down to half of them the more are shut up in it, and never for a port that is not blockaded. With too few before it for three days it is raised. At its fall all in it lay down their arms, which weighs in the war as an army
  beaten in a battle. (3) The AI's armies go for the fortresses in the land they want, with three times the garrison; those before one stay until it falls or a relief as strong as they are comes; those shut up in one stay in it. (4) In a rising (ADR-1411 amended) nine fortresses go
  over, as they did; the others stay their ruler's, with who is in them. A people that holds one in its own land neither lays down its arms nor sues. Crushed, it goes back whole, whatever it still holds. (5) A small state (ADR-1416 amended) is ended by a peace once its capital itself was
  taken, not the province about it, and never while that capital is a fortress that stands; and while the enemy's leader wants it and has not got it, it asks for nothing. (6) An army (ADR-1417 amended) that is sent against an enemy gathers with who is sent, not with the greater one that
  stays at home; and a march takes by itself an enemy's cell that its side's land touches at a corner alone, which no front turns. (7) A siege is told once it has gone on for three days, at its fall, and when it is raised. The map has a star at each fortress, and at one besieged a ring
  that fills until it falls; under the mouse, or at a tap, how many are before it and in it and the days left, or why it makes no way. (8) 39 towns by a border name whose land they stand on (a flaw of R519: Mainz stood in Nassau, Vidin in Wallachia).
- **Why.** (1), (2): on R527's rules a land's strongest places fell to whoever walked in. Peschiera fell in 1848 to 34 days of blockade and 16 of guns, Rome in 1849 in a month, Venice a year after the land about it was lost; of France's in 1870 and 1871 Thionville held 11 days, Verdun 26,
  Toul 38, Strasbourg 45, Metz 69, for hunger, and Belfort to the peace. The days a place holds and the men in it are the game's own figures, set by these. (4): Komorn and Venice went over to those who rose; Mantua, Verona, Temesvár and Arad did not. (5): on the first rules
  Austria annexed Venetia, with 61,000 men in Venice, and Lombardy, with 54,000 before Milan, on the fourteenth day and without a battle. (6): four divisions of Sardinia's sent against Parma were called back each day to the forty at home, for a year; and its army stood ten months
  before a cell of Lombardy's that lay between two of Austria's.
- **Measured.** `tools/diag/warList.ts`, ten seeds of ten years at L, the risings' wars apart, on R527's rules and on these: wars 26 and 34; a war's days 28 and 51 (middle; the longest 66 and 167); the men the beaten had lost 8 and 8 %, the upper quarter 10 and 16; battles a war 1.74 and
  2.15; wars without one 1 and 9 (Denmark's, decided before Fredericia and Rendsburg, and states with no army to speak of). Of 283 sieges told 109 ended in a fall, 141 were raised and 33 ended with a peace. The middle one that fell took 46 days (quarters 35 and 84, the shortest 11, the
  longest 328). The risings on the ten seeds, to 1860: Hungary gone on seven, between March 1849 and September 1850, left a part of its land on one, free on one, not risen on one (gone on six before, a part on three); Lombardy gone on five by the war it rose in and on three by a later one,
  not risen on two; Sicily free on one; Austria alive on all ten, with 97 % of its land or more on eight. A tick at L 1.11 ms over five years of seed 99 (0.90 before, budget 1.5), 1.52 in the first (1.31, budget 2.4).
- **Tried and left.** An army counted before every fortress within reach: the four of the Quadrilateral stand 30 km apart, and one army besieged them all. No army on the march counted: one whose only road leads through a fortress stood before it for months. A province kept at a peace while a
  fortress in it stands: nothing in the ten decades asked for it, and the place goes with the land, as such places did. Viborg and Constantinople, for which no page was found, and Ceuta and Melilla, which have no cell to themselves on this map.
- **Consequences.** 1938 is as it was, to the byte of its pin. Sieges are why a war is twice as long and most of them end by what was taken, not by who tired. Wars between states are 3.4 a decade. The same few come back on nearly every seed (Prussia on Denmark, France on Prussia for the Saar and the
  Palatinate): R530's. The generals' orders are two fifths of a tick in the second year, the dearest there is. Ceuta and Melilla come back on the finer map (R532).

## ADR-1417 · 2026-12-28 · accepted (the user: "All three") · 1848's armies meet, and the beaten one goes back whole (R527)
- **Decision.** In a world with rules of war of its own (`World.warfare`), and in no other: (1) A battle has two armies and an end. It begins with 25,000 men in contact, 8,000 of them on either side; the camp has lost it of which two fifths of the men that
  came have broken, those who stand by near the field counted with them; after a day out of contact they count no more, for they did not come. All of the beaten go back together to one place some 100 km off, are in no fight for four days, leave 6 % of their men
  behind, and have their order back in twenty days (in 1938 a formation breaks by itself, is out for a day, and is in order again after a day and a half). A nation out of the war is out of its battles. (2) The AI has armies, and no front from sea to sea: they
  go for the enemy's army, gather out of its reach, and attack together at five men to four, a side's as one; outnumbered they go back. While a side is in a battle, and the day after it lost one, all of it has its orders every six hours. (3) A battle's fire is one
  and a half times a skirmish's; of the larger army only so many find room as the geometric mean of the two; and each camp has its fortune of the day, up to a half either way, by the seed. (4) In a war's score and in how weary a side is, a battle weighs by the
  share of the side's army that was beaten in it. (5) A ruler whose people rose keeps half its army at home, and those who rose have a fifth of their men again each month, for nothing. (6) A rising's war ends in the hour its people are gone; what its friends stood
  on is the ruler's, and beaten at the table its army lays down its arms. (7) A battle is told in one row: who beat whom, where, and what it cost both.
- **Why.** (1), (2): on R526's rules 27 of 42 wars had no battle. The front AI spread each army along its border, where brigades met brigades, and a war was over in eighteen days by who had walked in where nobody stood. (3): by plain numbers the larger army won every
  battle within a day, and Hungary was put down on eight seeds of ten; at Novara 72,000 Austrians beat 85,000 Sardinians. (5): on the first rules Hungary was beaten on every seed: the whole of Austria's army came at once, with nobody left in its other lands, and the risen, who raised
  battalions as they went, had what their treasury paid for. (6): the beaten army went over to its ruler by the rule of an annexation, and Venice's 52,000 marched on Milan for Austria the day after; Hanover, come for Holstein, was left with half of it.
- **Measured.** `tools/diag/warList.ts`, ten seeds of ten years at L, the risings' wars apart, on R526's rules and on these: wars 42 and 26; a war's days 18 and 28 (middle); the men the beaten had lost 33 and 8 %, the upper quarter 54 and 10; battles a war 0.64 and 1.74; wars without
  one 27 and 1. Of the 13 in which both sides had 30,000 men or more, all had one. 36 of the 40 battles were won; the middle one was 21 hours long (quarters 11 and 29, the longest 57), with 102,000 men in it (upper quarter 241,000, the most 723,000), of whom the winner lost 1 % and the
  beaten 14. The risings on ten seeds: Hungary gone by the spring of 1850 on six (between December 1848 and March 1850), left a part of its land on three, not risen on one; Lombardy gone on seven, free on one, not risen on two; Sicily free on two; Rome's old government put back between April and
  June 1849 on the six looked at. Austria lives in 1860 on all ten, whole on seven. A tick at L 0.90 ms over five years of seed 99 (0.745 before, budget 1.5), 1.31 in the first (1.48, budget 2.4).
- **Tried and left.** A battle's fire at 1.2 and at 2 times a skirmish's: no end in three days, and one in some hours. Armies that attack as they come up (from five cells off, not two and a half): beaten one after the other. A fortune of the day of three tenths:
  the same winner on nearly every seed. Three fifths of a ruler's army at home: Lombardy fell on the same days, and one line of Hungary's was other. An army's place by its strongest formation: 440,000 men turned aside in a battle for one fresh division.
- **Consequences.** 1938 is as it was, to the byte of its pin. Wars between states are 2.6 a decade, under the 3 to 9 that R530 asks for: how often a state declares (`declares`) is set there, once sieges and unions have moved it again. What R521 and R523 measured of the risings is read
  again above; their bars hold. A power's army of the frontier is still beaten before its main one is there (France on the Rhine, eight seeds): the fortresses of R528 are for that.

## ADR-1416 · 2026-12-28 · accepted (the user: "All three") · 1848's peaces are small, and its wars are for land a state wants (R526)
- **Decision.** (1) A scenario may have rules of war of its own (`warfare.json`, `World.warfare`), which every other world has not: 1938's rules and its pin stand as they were. (2) They hold in a war between states. A rising's war, and one inside
  a realm (a holder's on its rebels, a vassal's on its overlord), are 1938's still. (3) A peace gives whole provinces the winners hold: from a lead of 10 those they want (their cores and claims, the aims of the time written in the file, what they gave up at a
  peace before), from 25 then those beside their own land, and money by the month for one to four years. By all its peaces of five years a state gives up no more than a fifth of its land, and 5 % of what nobody wanted; never the province of its
  capital. (4) Only a state of up to 40,000 km² is ended by a peace, by one that wants its capital, or bound, by one that does not. (5) A peace is asked for by one side and granted by the other: from a lead of 50, or when the winners have all they
  want, or when both are worn; not in the first fourteen days. A state that is overrun is not ended before it. (6) The AI goes to war for land it wants; on one that is in another's war, or was beaten within five years, for that alone; with five men to four,
  those who fight the target already with its own; not over the sea alone with the weaker fleet; and draws for it five times more rarely than in 1938. A player is held to none of it. (7) The states a power guarantees are its league: those beside
  the enemy that have an army come to its wars, and the others let its armies through; but Belgium and Switzerland, which all the powers guaranteed.
- **Why.** (3): between 1815 and 1878 a power gave up little at a time: Lombardy was 3 % of Austria's land and Venetia 4, Alsace and northern Lorraine 3 % of France's, the duchies 12 % of Denmark's with Iceland. (4): the largest that a peace ended was Hanover, with 38,000 km².
  (5): on 1938's bars a side sues when it is exhausted (80) or crushed (90), and by then it had lost 69 % of its men. (6): 54 % of the wars were begun on a state in a war already, which one beaten once always was. (7): without the leagues Prussia has no way to
  Holstein by land. On one seed Hanover and Mecklenburg had a truce with Denmark, and the war went a year without a shot, the Danes holding the Baltic: so the rule on the weaker fleet.
- **Measured.** `tools/diag/warList.ts`, ten seeds of ten years at L, the risings' wars apart, before and after. Wars a decade 11.4 and 4.2. Begun on a state in a war already: 54 % and none of 42. Peaces that ended or bound the beaten: 68 of 106 and 10 of 42, none of these ten over
  40,000 km² (before, 16 of the 26 beaten among the first eight by income were bound). The most a state over that size gave up by its peaces of five years: 173 % (each took its share of what the last had left) and 20 %. The men the beaten had lost: 69 and 33 % (middle). A war's
  length: 77 and 18 days (middle). Prussia has the duchies on nine seeds of ten, France the Saar or the Palatinate on eight, Russia the mouths of the Danube and Kars on two. The revolutions end as before on nine seeds: on the tenth Prussia
  has the duchies in February 1848, and Holstein does not rise.
- **Tried and left.** Armies crossing the land of a league in every war: a rising's helpers then came otherwise, and Hungary and Lombardy were free on two seeds where they had been beaten. A peace as soon as one side asks: wars of a week, 16.6 a decade.
- **Consequences.** The wars are short now: what makes them longer is an army that goes back whole and a fortress that holds (R527, R528). A state too small to matter (the Imamate, Parma, Lombardy when it is free) can be gone in two weeks.

## ADR-1415 · 2026-12-27 · accepted (the user: "Let's start in 1848 with the revolutions") · Europe in 1848 on the title (R525)
- **Decision.** (1) 1848 is a listed scenario: in the Advanced form with its picture, its form without the looping option (its page shows a part of the map). The picture is made with
  the others (`npm run data -- --previews`): Europe alone, a window of the map at the size it opens at, a cell to a pixel, in the nations' own colours. (2) It has a card of its own under the
  three starts and as wide as they are, not a fourth beside them: the map at its left, then Watch (a new seed, running with the Director on) and Play (paused, the nation taken). Under 641 px
  the map stands over the words. (3) The nation is picked as 1938's is, by one component for both (`NationPick.tsx`): six suggested, or any other state of the day; Austria is the
  one chosen at first, the empire most of the risings are against. (4) How hard each is says what its AI alone keeps of it, measured as 1938's was (ADR-1211): ten seeds, six years, at the size
  the game opens at. France and Russia keep all they had on ten of ten (easy). Prussia is whole or near it on six and a vassal on four (medium). Denmark is whole on ten and called
  medium for the war it opens on, as Japan is. Austria is down to three quarters or less on four, a vassal on one of them, and has up to six risings in its first year (hard); Sardinia is a vassal on six and gone on one (hard).
- **Why.** (2): a fourth card in the row leaves each 280 px wide at 1280, and the nations' balls no longer fit in two columns; behind "Advanced", where the random world was before
  R278, nobody finds it.
- **Consequences.** The title fetches ahead what 1938 opens with and nothing of 1848's: its first opening on a slow line is as long as it was. A saved game of 1848 has its picture and
  its Continue as every other. `docs/evidence/R525/`.

## ADR-1414 · 2026-12-27 · accepted (the user: "Let's start in 1848 with the revolutions") · What 1848 looks like (R524)
- **Decision.** (1) A unit type may say what it is drawn as (`look` in its scenario's units), apart from its class, which says how it fights. 1848's line
  wears shakos, its militia and insurgents felt hats, its mountaineers hats of fur; its cavalry rides, its guns stand on two high wheels, its ships go under
  sail or by paddle wheels. A formation's marker wears what its battalions wear. (2) Hats, horses, guns and ships are lists of plain shapes in one file
  (`dress.ts`), and the map's shader and the markers' canvas are both made from it. The classic look has sprites of its own for them. (3) Its foot
  fires standing in its ranks. (4) Each of its shots leaves a white cloud (`powderSmoke` in the scenario's file) that hangs a second and a half. (5) The provinces the
  map still called by names of this century have those of the time (118: a people that frees itself is called after its province), and so have eight towns
  (Bougie, Kissingen, San Germano). (6) The Build list has pictures of its own, and no insurgents: what a rising alone puts in the field no nation can order.
- **Why.** (1): the class decides the tables of combat, terrain and combined arms; a class for each hat would have been another row in each. (2): 1938's helmet, treads and hull
  are drawn twice, once in the shader and once on the canvas, and kept alike by hand; seven more would have been too. (3): a muzzle-loader is loaded standing.
- **Measured.** 1938 with 10,752 units in view: 63 frames a second (67 on 21 December; the budget is 30), the GPU's part 2.71 ms as before; the whole world 145 (155; 60).
- **Consequences.** 1938 is drawn as it was. The sounds of 1848 are 1938's: a crackle of rifles for a volley of muskets. Its hats are one for all nations: no fez, no
  spiked helmet.

## ADR-1413 · 2026-12-27 · accepted (the user: "Let's start in 1848 with the revolutions") · 1848 over decades: what its large map changed, and four rules it was missing (R523)
- **Decision.** (1) 1848 is tuned and measured at L, the size it opens at. At S a cell is 39 km, Sicily's shore touches Calabria's, and the revolutions end otherwise: ADR-1411's figures are S's, and
  those below stand for them. (2) What was not yet built is not there: a canal and a crossing may say when they were `opened`, and a world that begins before has none (Suez, Kiel, Panama; the train
  ferry at Messina, so that Sicily is an island). (3) For its first two years a ruler that is not broke takes no suit of the risen before they are crushed (amends ADR-1411 (4)). (4) The first to come
  against a fallen government needs a way there, by land or in ships it has. (5) A vassal that broke away and is beaten goes back whole: no border moves in its war (amends ADR-1411 (3)). (6) The
  Ottoman Empire starts no war (aggression 10, not 15: amends ADR-1409 (9)). (7) Palermo, Milan and Venice raise more men. (8) The checkers, the headless run and the sweep take 1848.
- **Why.** (3): Hungary, worn out and ahead, sued in the spring of 1849 and was free on seven seeds of nine, the week 479,000 Russians reached it. (4): Prussia declared on the Baden republic with no road to it
  and no ships. (5): on six seeds of ten Wallachia kept a quarter of its land, and Serbia and Moldavia, who had marched for their overlord, had the rest. (6): each value alone, ten seeds, six years: at 15 it made
  a vassal of Austria, of Naples and of Sardinia once each, and on two seeds lost Serbia and Wallachia for good; at 10 it and its vassals are whole on all ten. It started none in those years
  but the one Russia forced on it. (7): Sicily was crushed in five to nine weeks on ten seeds of ten; it held 16 months.
- **Measured.** Ten seeds at L to the spring of 1850, no rule of the risings broken on any day: Hungary free on four, beaten on five between January and August 1849, not risen on one; Lombardy beaten on five,
  Sardinia's vassal on two, free on one; Sicily beaten by July 1848 on seven and still holding a part of its island after two years on three; Wallachia, risen on six, under the Sultan again on all; Austria whole
  on six and about half on four. The rules of war and peace, ten seeds of 30 years at M: none broken (its one line was the checker's own: a vassal annexed in the hour its overlord declared by its land). The sweep,
  ten seeds of 30 years at L (`docs/sweeps/2026-12-28-sweep-1848.md`), beside six of 1938 with the same code: 13 wars a decade among 55 states (1938: 77 among 80), about 20 in the first ten years and 10 in each ten after; a war in 50 to
  70 % of the years (97 to 100); 41 to 59 states alive (57 to 100); the largest land Russia's, 42 % at the start and 44 to 52 % at the most (18 to 28); the largest income 23 to 40 % (30 to 36). A tick at L 0.73 ms
  over five years and 1.41 in the first (budgets 1.5 and 2.4). Europe at the least zoom 346 frames a second, a war at 200 m a pixel over 400 (60 and 30); it opens in 2.9 s, 1938 in 1.2 to 2.2.
- **Tried and left.** Sardinia less eager for war (26, not 40): in six years a vassal or gone on six seeds instead of seven, and others in its place; no change past chance.
- **Left as it is.** Peace is 1938's: a power beaten in a war of some weeks loses half its land and its freedom. In six years by themselves Sardinia is a vassal or gone on seven seeds of ten, Spain a vassal on five, Prussia on four.
  And after 1850 a war is going on in about one day of five. Both are for rules of the period (retreats, sieges, smaller peaces), which the user has not asked for yet.

## ADR-1412 · 2026-12-27 · accepted (the user: "Let's start in 1848 with the revolutions") · 1848's page: Europe alone, and nothing its time had not (R522)
- **Decision.** (1) The camera keeps to a part of the map (`part` in the scenario's file) that fills the view at the least zoom, so that nothing beyond is ever
  seen. The part is the window outside which nobody holds land, 26° west to 62° east and 28° to 72.5° north, and a strip of 7.5° south of it: without
  that the bar at the foot of the page would lie on Egypt and the Maghreb for good. The page opens at 12° east, 50° north (`at`), with Paris, Palermo and Pest in the
  view on an upright phone too. (2) One line of the file says what the time has not got (`without`: aircraft, armour, submarines, nuclear weapons), and the page asks one
  place (`src/shared/arms.ts`) for each map view, measure, tool, setting and trait. A test holds the line to the scenario's units. What is not there is
  left out, not greyed, and a text that names it has words without it (`<key>.without`). (3) So with research where there are no techs, the kinds of the Build tab with nothing to build, the
  looping option of a map shown in part, and "fight it by hand" of a sea battle whose ships the diorama has not. (4) The counters of nations at peace, which fade between 8,000
  and 12,000 m a pixel (R108), are whole or gone at the widest view where that lies between: Europe on a phone on its side stops at 11,500, where they were ghosts for good.
- **Why.** (1): a view that holds the whole part, with paper about it, makes Europe 270 px high on an upright phone; filled, it shows 32 of its 88 degrees
  and the rest by a drag. (2): a switch for each panel would be a dozen lines to keep in step with units that already say it.
- **Measured.** Of the land with a holder 3.3 % is beyond the part (Novaya Zemlya, the slopes of the Urals, the edge of the Sahara), of the towns and formations none. With the
  line taken out the browser test finds what it names in every panel it opens.
- **Consequences.** 1938's page is as it was, but on screens over 3,340 px wide, where its armies at peace were half faint at the least zoom and are gone.

## ADR-1411 · 2026-12-27 · accepted (the user: "Let's start in 1848 with the revolutions") · The revolutions: what hung by a thread, and no script (R521)
- **Decision.** (1) 23 risings in a file (`risings.json`), each with the first day it may come, how many days it still may, its likelihood, what it
  answers (with none of those come, a part of its likelihood: `without`), and who may come to its help or against it, when and for how long. The seed draws which
  come and when, who helps, and how many answer the call (0.6 to 1.4 of what the file has it raise), each rising and each help by a stream of its own. The draw is a function of
  file and seed, so nothing of it is saved. What comes of a rising is the armies'. A rising breaks out in a town (`seat`) and comes only while
  those it rises against hold it. (2) Three kinds. A people without a state rises
  on its land: it returns as a revival does, a share of its ruler's garrison there goes over and the rest leaves its land. A government falls: months of disorder (income
  −25 %, attack −20 %, unrest) and, for a republic, another name and flag. A vassal breaks from its overlord. (3) A rising's war is between the
  risen and the one they rose from. Who came to help takes nothing and loses nothing by it, goes home on its day or when its capital falls, with a truce; when the last has gone the risen fall
  back to their own land (the armistice of Malmö). The risen win their own provinces and no more; beaten they go back whole, and keep them for their core. A government
  put back changes no border. Pledges the war broke stand again at its peace. (4) A ruler holds two years, unless broke or overrun, and
  refuses the suit of the risen while it is ahead and not worn. (5) A rising's war is nobody's opening: the AI's `OPPORTUNITY` leaves it out. (6) 133 of the 286 groups
  of the army file are garrisons: the AI leaves them where they stand until 1850. (7) In this scenario land becomes its holder's core after 50 years, not 10.
  (8) The nation the player leads goes to help only while its diplomacy is left to the AI, as in every other act of it. (9) A rising has a headline in the history, and so
  have the eight greatest comings to help; the ticker tells an hour by its headline alone, the nation the player leads is alerted with it, and the director's
  camera goes to a rising once.
- **Why.** Played without them. (3): Tuscany and Modena were wiped off the map for having sent a brigade, and Sardinia swallowed Tuscany and Parma, whose pledges had
  lapsed for good; a freed Holstein kept Jutland. (4): Denmark signed on the day the Germans went home, and with a year's patience, holding half of Jutland, Holstein won on
  every seed. (5): England was in Copenhagen in April 1848 and Russia marched on Tuscany, a nation at war being an opening. (1): Vienna rose a second time two days after the Hungarians had taken
  it. (9): a player leading Austria was told that it had declared war on Lombardy, and nothing of Vienna's fall. (6): Austria threw its whole army at one front, so that 15,000 Czechs won
  their peace in ten days and Hungary was gone in 24. (7): a province taken in 1849 would have been Austrian to the core by 1859.
- **Measured.** Ten seeds at S to 1860, the checker on each day (`tests/helpers/risingInvariants.ts`, `tools/diag/risings.ts`): no rule broken in 120
  years. The first rising on 12 to 14 January 1848 and 10 to 17 of them by the end of 1849. In the spring of 1850 Hungary is free on five seeds, gone on four and did not rise on one; Lombardy free on one,
  Sardinia's vassal on one, cut down on one, gone on five, and did not rise on two. Austria is alive in 1860 on all ten, with 20 to 173 % of its land, less than whole on seven.
  The checker found what no reading had: all that rose fought as insurgents, whatever the file had them raise.
  At L, the size it opens at, a tick costs 1.28 ms on average over 500 days, the hour a people rises 0.1 to 0.2 s (its land changes hands and its war is declared).
- **Consequences.** 1938's worlds and the random ones do not move (the pin): no war of theirs is a rising's.

## ADR-1410 · 2026-12-27 · accepted (the user: "Let's start in 1848 with the revolutions") · The armies, fleets and money of 1848 (R520)
- **Decision.** (1) Twelve templates of the time's own: a division and a brigade of the line, conscripts, light infantry, militia, horse, mountain bands and
  insurgents (template 0, what a revolt or a revival raises); squadrons of the line, of frigates and of steamers, and troopships. Only the division and the brigade of the
  line and the ships are built. (2) The armies at their peace strength in Europe, 413 formations with 2.41 million men; a state with under two thousand has
  none. (3) The money at eight times 1938's for the same output (`level`): so that the five powers pass the bars of the great powers' build rules (400 a month)
  and no army costs more than its state takes in. (4) Britain's income a head is the long-run series' figure for the United Kingdom,
  2,332 dollars of 1990. (5) A vassal's autonomy starts at 50 to 63, by how free it was: at a quarter of a point a month the first, Egypt, leaves in 1857. (6) No war in
  the Caucasus on the first day: played on three seeds, Russia has the Imamate in 19 days (94 with R521's garrisons), which in truth held until 1859. The
  mountain states stand, and fight to the death if attacked. (7) Every German state is guaranteed by Austria and by Prussia, and while the Holy Alliance
  stands neither answers for one against the other: Prussia on Bavaria brings nobody, and Austria once the alliance has parted (a test).
- **Why.** (4): first set by hand (2,300 to 3,100 by region), it gave Britain 26.9 % of the world's income once the revolutions had cut everyone else's, and
  over a quarter the world forms a coalition (`HEGEMON_SHARE`): in May 1848 the Ottomans, Spain, Morocco, Sweden and Denmark stood
  against Britain. Now 23.2 % at the most over five years on nine seeds, 24.4 with the revolutions.
- **Measured.** Ten years on five seeds with every state left alone: nobody bankrupt, 55 states alive, 127 divisions of the line become 174 and the
  ships of the line 47 squadrons from 32; nothing else is built.
- **Consequences.** 1938's worlds do not move (the pin). A great power saves most of what it takes in while it is at peace (Britain 89,000 after five quiet
  years), as 1938's United States does (151,000 after four).

## ADR-1409 · 2026-12-27 · accepted (the user: "Let's start in 1848 with the revolutions") · Another time's map out of the modern one (R519)
- **Decision.** (1) A scenario may have provinces of its own (`provinces.json`): each is whole modern provinces, or those of their cells inside a ring
  drawn by hand, and has a name, an id above the map's and at least one cell at every size (`redraw.ts`). 1848 has 107 new ones, 72 of the map's own with other borders, 334 other names;
  a state's border of the time is always the border of provinces, never a cut through one (`regions`). (2) A window (`ownership.json`: west,
  south, east, north): a province whose place is outside is nobody's, unless named. (3) A people without a state is in the nation table, not
  alive, with `cores`: provinces whose core is it and not who holds them. (4) One builder makes every world of a nation table on the earth
  map (`earthWorld.ts`); 1938's was moved into it as it stood. (5) The economy may name units of its own (provinces) and a level. (6) A tag
  has one flag in all scenarios. (7) The scenario's default size is L (4096 cells round): the free cities and the smallest principalities need it.
  (8) One alliance a nation, as everywhere: the Holy Alliance and Britain with Portugal; the German Confederation is the guarantee of Austria
  and of Prussia to each of its states. (9) The powers' aggression is 15 to 22: under 25 a nation three times as strong does not attack for that
  alone (`warUtility`), so the first years are left to the revolutions; measured on three seeds over six years, the first war between May and July 1851 (with 1938's sort of figures, on 10 January 1848).
- **Why.** By today's rules a state that holds no province's centre has no neighbour, is attacked by nobody and cannot be freed by a revolt (Danzig in
  1938, measured): borders cut through modern provinces would have left a third of the German states so. Hand-drawn rather than taken: the
  datasets of historical borders are of licences this repository cannot take (ADR-8).
- **What it leaves out.** Exclaves under 1,000 km² (Eutin, Birkenfeld, Wetzlar, Schmalkalden and others); the eight Thuringian states are one nation,
  San Marino is with the Papal States, Monaco with Sardinia, Andorra with France. Areas are within a tenth of the time's, a
  quarter under 5,000 km²; Semlin and Orsova, across the river from Serbia, fall on its side by a cell.
- **Consequences.** 1938's worlds do not move (the pin). The scenario opens by `/?scenario=1848` alone until R525.

## ADR-1408 · 2026-12-27 · accepted (the user: "Let's start in 1848 with the revolutions") · A scenario carries its own data (R518)
- **Decision.** (1) One function makes a scenario's rules from its unit, template and tech files (`buildRules`); the rules carry the ids of their units
  and templates and the economy's tables. (2) What is read of a scenario beside its world is asked of one record a scenario (`contentOf`: rules, build
  list, nation table, towns, map inputs), by the systems' list, the worker and the tools. The worker names no scenario. (3) A battle is
  handed to the diorama only from a world with 1938's units, as before: it has models of no others.
- **Why.** 1938's tables were named in some twenty places of the worker and the sim: a world with other units would have been told by
  1938's names, paid by 1938's upkeep and built 1938's divisions.
- **Consequences.** No world moves: the pin is where it was. A new scenario is its files, one record and one case in the sim's
  constructor. Rebels are of template 0 still (`spawnRebels`): a scenario's first template is what its rebels are.

## ADR-1407 · 2026-12-25 · accepted (the user: "Speed up Continue") · A kept game is loaded into the map alone, not over a new world (R511)
- **Decision.** (1) Where a saved world is to come (`init`'s `loads`: a game continued, a scenario file, a later year of the replay) the worker
  makes the scenario's map and what else a world has outside its save: cells, islets, ports, airbases, rules, the replay's track
  (`mapWorld1938`; `Sim.blank`). The start itself (nations, armies, economy, options, heroes, air) is state, all of it, and the save writes
  it. One function lays that map for a new world and for this one (`layMap1938`), so that the two cannot part. The random world is made whole as
  before: its ports stand where its seed put the nations. (2) No copy is taken of a world nobody has seen: a save refused leaves it blank, and
  held. (3) Whoever reads the world before the save is there, or `begin`s without one, has the new world built first, in one place
  (`requireSim`). (4) The state's hash is not worked out for who does not read it: in the reply to an `init` with `loads`, and to a Continue's
  `load`. (5) A crossing's shores are read from the terrain, and the navigation grid and the provinces' graph are each built when first asked
  for (`Nav`): a loaded game's first picture, names and figures ask for neither. (6) Nor do these wait for the sea's zones: who holds them and the
  air's is sent when they are made, and figures that did not know who has a shipyard (null, which bars no fleet) go again when the lanes are. (7) The replay's own first
  year going on is the new world itself and is held no more; played free it still is, until it has left the track. Amends ADR-1406 (3) and (4).
- **Why.** A Continue took 1.35 s on the laptop, 1.1 of them the worker's. What the save then wrote over was 0.4 of it, a copy of that for a save
  refused 0.15, its hash twice, and the grid, the graph and the zones were made before a picture that shows none of them.
- **Consequences.** Medians in turns with the build before, a new browser each round: a game continued on its second day 1.34 → 0.73 s, a month in
  1.37 → 0.68, the replay from 1950 1.43 → 0.76, asked to continue with nothing kept 1.31 → 1.15. A new game and the tick are as they were
  (4.39 and 4.40 ms over 1938's first year, two runs each, the same hash). Who holds the sea is known at 0.73 s (1.06 before), who has a shipyard at
  1.34 (1.24 before). What a world gets outside its state must be given where the map is laid or the track is bound, not with the start:
  `continued1938.test.ts` compares all of it for each kind of kept game. What is left of the wait is the page's own first drawing.
- **Not chosen.** The map as laid, shipped as a file (the same facts a second time, to be made again at each change of the map, for some 0.1 s); a second
  worker to read the save (the sim's code started twice); the first figures before the names (the page would be made twice).

## ADR-1406 · 2026-12-25 · accepted (the user: "let's see what we can do about opening the game faster") · What a game opens with is under way before it is needed (R510)
- **Decision.** (1) The page asks the worker for its world before it makes its own view, and both go on at once. (2) The WebGL programs
  compile while the page goes on (`LateProgram`); "Building the world…" stands, and a running game's clock waits, until the map can be drawn.
  (3) The worker sends a world's first picture, names and figures before it makes the map's caches, which it still makes before any tick.
  (4) An `init` says when a saved world is to be loaded over the new one (`loads`): nothing of the new one is sent or saved, and the save is read
  while it is built. (With (3) alone a message of the page's between the two would have shown 1 January 1938; the order before did not.) (5) The title screen, once it stands, fetches the files a game of the Earth opens with, one after another at low
  priority; none for who asked the browser to save data. (6) The provinces' raster ships ready made at the three map sizes (101 KB at the
  game's), where the worker built it from 3.1 MB of outlines at every opening. (7) The map is built with less work to the same bytes: a search
  a zone for the lanes, typed arrays for sets and closures. The app may name the worker's script by its address (`?worker&url`, an exception in
  `module-boundaries`), which (5) needs.
- **Why.** An opening took 3.4 s on the laptop, 7.4 with six at once and 6.9 the first time in a browser, where the page stood 3.3 s over the
  map's WebGL programs before it asked for the world; over a home's network (simulated: 40 ms, 30 Mbit/s) 9.8. It went one thing after another: the
  page's view, the files, the world, the map's caches and the picture last, which needs none of the caches; and 3.1 MB of the 4.1 MB fetched before
  it were the provinces' outlines.
- **Consequences.** Who opens the title and plays nothing has fetched some 3.4 MB more. The first close zoom in a browser new to the game may
  wait for the ground's program, as its opening did before. A change of the outlines or of `buildProvinceRaster` asks for `npm run data -- --provinces`
  (`provinces.test.ts` is red until then). The worker asks the site for its list of files each time, or a page of this version with the
  last one's list in the browser's cache would find no raster. The old, plain ways of the map's build are kept in `mapBuildPlain.test.ts`
  and must give the same on any map. Bench A draws once before it measures: a program's compile, which its making waited for before, is in its
  first draw now, and is no part of a frame's time as it was none. Measured in turns with the build before (medians): alone 3.4 → 1.2 s, six at once 7.4 → 3.3, a browser's first page 6.9 → 1.8, a
  game continued 3.8 → 1.6, over that network 9.8 → 2.5, and 9.4 → 1.5 by way of the title.

## ADR-1405 · 2026-12-24 · accepted (the user: "Yes, make all three") · One run a world for the world-rule tests, the unit tests at a worker to two threads (R509)
- **Decision.** The seven `worldInvariants*.test.ts` are four, by world and not by rule set (1938, the random world, 1938 with heroes, 1938 as God
  changes it): each world is run once, as long as its longest rule asked, with every rule set on it. The unit tests run on half
  the processor's threads, 8 of the laptop's 16; under `CI` on vitest's own number.
- **Why.** The seven stepped the same worlds again for each set: 49 runs for 15 worlds. At 16 workers on 8 cores a test took three to four times
  its time alone, and seventeen files ran out of it on 23 December: 35.5 min, and 31 more for the second run. Measured before (ADR-1348):
  at 8 workers the suite is two minutes longer and has one test at its limit for fifteen.
- **Consequences.** What the 49 runs asked for (world, length, rule set) was recorded and compared: all of it is in the 15, and 21,350 days of rules
  are read where 9,170 were. A broken rule is known by its line, not by the file that is red. The whole suite alone on the laptop: 38.9 min,
  three files red (a battle at its 90 s limit, two that judge time), green alone; 40 min with the runs again.

## ADR-1404 · 2026-12-24 · accepted (the user: "drop seeds too") · The historical track's five other seeds: GitHub's nightly, no release check (R508)
- **Decision.** `npm run test:sweep`, and so `check:full` and `check:review`, leave out `historyTrack1938hSeed1` to `Seed5`. They have a
  config of their own (`vitest.seeds.config.ts`), which the nightly runs. A release reads the last nightly's log for their
  warnings (PROMPT.md, RELEASES 3). The scenario's own seed, the one every game plays, stays in both.
- **Why.** They are 11,760 of the sweep step's 22,080 s of work, warn and bar nothing (ADR-950), and one release check since
  has had a warning of theirs (15 November, R88a). The nightly has run the same five all along.
- **Consequences.** What a change made on a release's day does to those seeds is known the night after it, not before. A warning
  leaves the nightly green: it is read for, not waited for. `gate.test.ts` holds each sweep test to one part of the
  nightly, and every one but the five to the release check.

## ADR-1403 · 2026-12-24 · accepted · The browser suite at three workers to eight processors, a failed test's trace without its film (R506)
- **Decision.** On the GPU the suite runs floor(3/8 of the logical processors) pages at once, at most 8: 6 on 16 threads, 8 on 24 as
  before. A failed test keeps its trace (actions, page snapshots, network, sources) but not the film of the page; a picture of the page as
  it failed is kept instead. SwiftShader's rule (half, at most 4) and the clock's two workers stay.
- **Why.** Eight pages filled a 16-thread machine and waited on each other. Old, new, new, old on the same 64 tests: 324, 292, 305,
  308 s, the tests' own time 2,186 s to 1,601. Ten workers, in one run: no better in all, two tests red.
- **Consequences.** A small gain in time (5 % there; 20 % in one run earlier that day; none seen in the whole suite, 1.1 h before and
  after, on different days). What it does buy is room: a test is nearer its time alone, so further from its timeout. A red that
  needs the film is run by hand with `--trace=retain-on-failure`. Why the suite is so much slower than in November is the machine, and
  the tests added since.

## ADR-1402 · 2026-12-24 · accepted · A red test is run again, not its whole file (R505)
- **Decision.** The second run of a red browser test is that test alone. Of a red unit or sweep test it is the tests of its
  file up to the last red one. A file red as a whole (lost, not loaded, an error outside its tests) runs in full, as before, and
  so does one whose picked test did not run.
- **Why.** One red of `soundRender` had 28 tests run again, 32 min of the check of 23 December. The browser suite is
  `fullyParallel` and no spec makes a series or a `beforeAll` (a test holds them to it), so a browser test stands on none
  before it. A unit file's tests are one worker's in their order, and some keep something between them (126 of 580 files have a
  `let` outside their tests): by itself a test spoiled by the one before it would pass, and a real red be cleared.
- **Consequences.** What clears a red is as strict as it was but for what comes after the red test in its file, which
  cannot have caused it. A unit red late in its file saves little.
