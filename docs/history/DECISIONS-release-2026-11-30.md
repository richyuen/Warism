# Decisions: `release-2026-11-20` to `release-2026-11-30` (archived, ADR-805, ADR-918), in the order they had

## ADR-1209 · 2026-11-30 · accepted (the user's decision) · The open points before release-2026-11-30

- **Asked:** R256's red lines against the last release that ADR-1201 had not ruled (the Soviet army of 1 January 1943, the Chinese men of July 1942 and the
  Chinese army of 1946); ADR-1203 (R258's checker); ADR-1208 (the God tools' sentence on a short phone); the list's one entry.
- **Ruled:** "Accept all." The figures are accepted as they read; ADR-1203 and ADR-1208 stand; the gate's tests that read the sources
  from the disk are R276, in the next batch.

## ADR-1208 · 2026-11-30 · accepted · On a short phone the wars' sentence of God Mode gives way to a nation's panel (R272)

- R86d has "The wars it froze go on ..." once on screen while God Mode is on, in the God tools. In a view at most 400 px high it
  stands there until a nation's panel opens; then the panel's "Ends the replay of history" and its God tab's line say it, and the wars'
  sentence is Take control's title. At 734 x 343 the sentence took what the panel had left.

## ADR-1207 · 2026-11-30 · accepted · No AI's landing is for a neutral's beach, and a march that no front will open ends (R269)

- **The case.** `landingOf` took the land nearest the water whoever held it, and `repatriationSystem` left every march alone outside
  the replay. Twenty German divisions on Portugal's bank of the Congo waited 354 days for a cell that no front of theirs touched.
- **Decision.** As in R269's "Done". A player's landing is as before (it is refused at the order, `Neutral`, and its division's orders are
  the player's). A march beside a cell of its side's is left: the front there may take the cell.
- **Not taken:** ending every wait at a foe's cell after some days: at a living front that is the front's own pace.
- **The pin of seed 99**: ea629de9 -> 8d1bdbdc.
- **Stands on** (ADR-803): ADR-169, ADR-222, ADR-1188 and ADR-1202 (`movement`, `supply`, `straitShutIn1938`,
  `trackStranger1938h` green).

## ADR-1206 · 2026-11-30 · accepted · A formation a stage leaves behind is set down on an ally's fed land as far off as on its own side's (R270)

- **The case.** ADR-1190 looked for fed land of the formation's own bloc within 80 steps and of an ally's within 40. An army that fights
  beside an ally's has its own land nowhere: Italy's in Russia stood 41 steps and more from the Germans' line on some seeds, and
  39 divisions (378k men) went to the pool in an hour.
- **Decision.** Both within 80; its own bloc's still first, an unfed one's within 40 as before.
- **Stands on** (ADR-803): ADR-968, ADR-973, ADR-1190 (`trackFedGround1938h`, whole).

## ADR-1205 · 2026-11-30 · accepted · The Soviet Karelian Front is eight divisions of the timeline's, kept (R274)

- **The case.** The planner mans a held front by its threat (ADR-1189), and Finland's there is small: the Finnish half of the line, a hold from 1941, kept
  no Soviet division by rule. R270's course met that by one cell under the bar; the bar stands.
- **Decision.** Of the twenty divisions the timeline gives on 15 January 1943 at Moscow eight stand at the four places of the Karelian Front's armies, `kept`
  (ADR-976) to Finland's armistice. The count of the army is unchanged. Not taken: a rule of the planner's for a held front (every course of the
  replay and no bar that asks it).
- **Stands on** (ADR-803): ADR-1189 (its bars, raised by none), ADR-976, ADR-1190 (`redeploy` of 85 % of that front in September 1944 follows).

## ADR-1204 · 2026-11-30 · accepted · What the rings of the Reich's end leave over goes to the nation about it (R262)

- **The case.** The rings of 1944 and 1945 do not tile: cells that no one of them took stayed Germany's, and `annex` gave them to the Soviet
  Union for good (Pescara, Dalmatia, Trieste, Antwerp, Eupen). From September 1947 they drew whole armies (R94-N2).
- **Decision.** An `annex` with `patches: n` first gives each patch of the target's land of at most n cells beside none of the annexer's
  land (by sides and corners) to the owner of the most sides about it, held as that owner's land there is. Germany's has 40: the least round
  number well over the patches found (11) and far under a true exclave (East Prussia's parts are beside Soviet land). What Romania
  held past the Dniester is a handover of its date. Not taken: every ring drawn anew (some forty, each a course of its own).
- **Stands on** (ADR-803): ADR-985, ADR-1197. No other `annex` has it.

## ADR-1203 · 2026-11-30 · accepted · A gathering landing takes no group freed far away; `slowClick` judges a click by its own (R258, R92-N1)

- **The game** (92121). A group a click frees joined the gathering landing of its division wherever on the map it was; four divisions stood ten
  days at Cardiff beside a group with room. `freedGroup` for a gathering landing takes one at its port, or there within its
  wait (`thereWithin`, the rule of one called); `redirectGathering`'s join takes only such or those carrying; the rest are the AI's.
- **The checker** (92115, twice). `slowClick` (ADR-846, R223) kept a click's best way after the division that had it was ordered elsewhere by the
  player; now the way goes with it. A division whose later click leaves it in the same landing is that landing's still, and ashore it is
  the click's first. The item's AT had the checker as it is; those two are no wait of the game's, so the reading is changed and
  the case that is one (92121) still breaks with the new checker on the old game.
- **Stands on** (ADR-803): R37a (`World.freed`), R39-B1 and R40-B1 (`redirectGathering`), R56a (`callWithin`): their named runs green.

## ADR-1202 · 2026-11-30 · accepted · A stranger is fed in every world, and a garrison that no foe shuts in (R256)

- **The count** (HEAD; men lost unfed in no fight, ten years of seeds 99, 7 and 1938): strangers, standing or marching home,
  1,635k, 1,310k and 1,251k; garrisons of nations in no war 43k, 137k and 2k. The replay's own seed to 1975: strangers 0
  (R251), such garrisons 397k (the Soviets of Austria 1947, the Americans there 1949, East Pakistan's 1971).
- **Decision.**
  1. A formation on ground foreign to it (`foreignTo`), or on its march home off a foe's ground, is fed in every world (R251's rule,
     ADR-1188, without its steering). Its march stays on foot, over the land of any nation at peace (ADR-169), and no other of
     R251's clauses goes with it.
  2. On its realm's ground off every network it is fed while its nation is in no war; and in a war where the patch (`quietPatch`)
     is beside no cell of a foe of its nation's and no water. With "in no war" alone the men of the first kind died a year later: the
     Americans of Austria, saved in 1949, starved when Korea began (41k lost in patches no foe touches -> 121k; 11k with `quietPatch`).
     A patch at the water in a war starves as before: a foe's fleet is what shuts it in (§4.1).
  3. "Let an ally's army stay" (the item's second) is not taken: the count asks for it nowhere once strangers are fed.
- **After it**: strangers 0, 0, 0 (no more than 0.5k), garrisons 0, 0, 0; the replay 0 and 0. The days formations spend as strangers
  20.2k -> 16.3k, 17.2k -> 15.4k, 11.8k -> 11.5k.
- **The pin of seed 99**: 9aaa81c1 -> ea629de9 (an army of the first year walks home fed). The replay's course is another from 1939 on.
- **Tests.** Pockets built with no war (`tests/helpers/pocket.ts`, `supply.test.ts`) are pockets of a war now; the cases that stated
  ADR-143's unfed march (`movement`, `supply`, `trackStranger1938h`) state this rule. New: two cases of `supply.test.ts`,
  `worldInvariantsSupply.test.ts` (the rule set `supply`, red before on every seed) and the replay checker's `strangers`
  (6 lines before on the own seed). Its `left` takes a formation on its retreat for one under way (a beaten division of 770 men,
  thrown back each day along the Finnish front as it fell in, was called left behind; seed 3).
  `peaceWhy.test.ts`'s case of a truce near its end is seed 89406 now (89401's course has a war on day 1590): found by a scan of 56
  worlds, ten with such a war, none given a reason with R219's look at the truce, all ten without it.
- **Stands on** (ADR-803): ADR-169 and ADR-222 (unchanged but for the hunger), ADR-1188, ADR-143 (its unfed march is superseded).

## ADR-1201 · 2026-11-30 · accepted (the user's decision) · The open points of the replay's proof, as recommended

- **Asked:** ADR-1193's last point, ADR-1194's red lines, R254's (the Axis in the West on 20 March 1945).
- **Ruled:** "Accept all your recommendations for decisions."
  1. ADR-1193: a red line of R263's comparison within the seeds' spread is named in the item's record and needs no mending
     nor a question. One beyond the spread is still mended or put to the user.
  2. ADR-1194's red lines, against the commit before and against the release, are accepted as they read.
  3. R254's is accepted. It is the dip ADR-1194 (c) traced: the planner sends the last of the West to the Oder from about 8 March.
- **Not ruled by it:** choices not yet put. Each later one is asked as before.

## ADR-1200 · 2026-11-30 · accepted · Yueyang and the railway from Wuhan are a stage of Ichigo (R267)

- **The case.** The Changsha stage's ring (29.5 to 26.5 N) and the Wuhan front (from 30.1 N) had Chinese cells between them; so had
  Guilin's and Changsha's. The land of both was on no network of Japan's: 113k men of 1944 starved there, unfought.
- **Decision.** An `occupy` of 8 June 1944 (`fightDays` 2), the day the 11th Army is set down at Yueyang; Guilin's ring drawn to Hengyang's;
  the map of 1 June 1945 the same. Not taken: Yueyang from November 1938, its date in history, which would move every course and
  the maps from 1939.

## ADR-1199 · 2026-11-30 · accepted (the user's decision) · R260 and R265 accepted as read; the Dongting divisions an item (R267)

- **Asked** (the message after R265): accept R265's two readings of its bar (R263 read by the seeds' spread with one line
  beyond it, the Axis's men in the East on 20 March 1945; seed 3's tick +5 to 8 % by its course) and its stranger asked not to fight;
  accept R260's Normandy (153 of 200 on the own seed then, bar 173; 188 after R254, 164 the mean of sixteen); and the list's
  one entry.
- **Ruled:** "Accept R265/R260. Can we fix the Japanese divisions west of Dongting lake?" Both boxes are ticked; their BLOCKERS
  entries are resolved; the entry is R267, before R256.

## ADR-1198 · 2026-11-30 · accepted · The timeline's armies and hours of 1942 to 1945 (R250, R254, R255)

- **R250.** A day whose later hours undo a neutrality of its first begins in its second hour: the sending home runs at
  a day's first hour alone. Sicily stays occupied by the Americans from the armistice to 13 October 1943; the Kingdom's declaration of
  war keeps its date. Not taken: the Kingdom's war from 8 September.
- **R255.** Belgium and Luxembourg are held off from Germany and join its war beside Britain at their birth; the 21st
  Army Group goes to northern Belgium on 15 September 1944 (before: the Belgian border). The Netherlands' birth is unchanged.
- **R254.** American divisions by `forces` at the stages: Morocco 2 and eastern Algeria 3 (1942), Attu 1, Sicily 4 (the
  Africans withdrawn), Naples 5 (Sicily's withdrawn), who march to Rome, to the Gothic line and to the Po with the stages and go over
  to Austria (withdrawn on 2 May 1945, set down on the 8th: the march there crosses a strip no network feeds); Hollandia 4,
  Sansapor 1, Guam 2, Leyte 5, Luzon 5, Okinawa 3. A force moved over the sea is a `withdraw` and a `forces`.

## ADR-1197 · 2026-11-30 · accepted · Land named by code takes the lone coast cells beside it (R249)

- **The case.** A birth or handover by `countries` or `provinces` (ADR-985) passed by the land cells of no province, single cells
  on the coast: 11 in 1961, 34 in 1975, 53 in 1991 stayed the colonial owner's.
- **Decision.** Such a cell (or a few together) owned by one of the event's `from`, beside land the event takes, goes with it when
  the giver owns none of the land beside it once that is gone. So a cell beside land the giver keeps stays the giver's. Not
  "where the event takes all its neighbours" (the item's sketch): at Kuwait, Guinea and Cambodia a third nation's land is
  beside the cell too. Land by a ring takes its cells as before.
- **The judge.** `referenceOwners` left the same cells at the start's owner and so called the mend wrong; a cell of no province
  alone among others' land is its neighbours' there too, but where it was so at the start.
- **Stands on** (ADR-803): ADR-985 (`trackLandByCode1938h`: no other land changes hands), ADR-1056.

## ADR-1196 · 2026-11-30 · accepted · A way is closed at a border and not at a nation: the steps from an ally's held land onto the foe's (R265b, R244b)

- **The case.** R236 closed a held foe's land to ways by the marcher's own nation (ADR-1163), so a nation free against the
  foe was led over an ally's closed border, and stood there with its order as long as the hold lasted (ADR-1195: 108
  marches of a week or more on the own seed, 7,268 formation-days). `passageOf` opens or shuts a holder's land whole.
- **Decision.**
  1. `Passage.borders`: the pairs of holders (an ally of the marcher's in its war with the foe, that foe) whose border the
     timeline holds closed with no stage's days open (`World.closed`, act `plan`). `findPath` takes no step from the first's
     cell to the second's; every other step as before (a formation on the foe's ground walks off it onto the ally's).
  2. The route over the provinces goes by parts (`coarseByHolder`): a province of two holders is as many parts as its cells
     are by holder and reach. By the nodes alone a way round was not found: the corridor over a province of two nations led
     across the closed border, the cells refused it (Poznan to Breslau by Czechoslovakia).
  3. A march under way asks the same of its next step (the place it stands). It is made again or halts, as R236's. By where it
     stands and no more by its own nation: one already on the march from a free ally's ground onto a foe its own nation is held
     off goes on, where R236 halted it (amends ADR-1163 (2)). Asked by R236's predicates on this code, own seed and seeds
     1 and 3 to 1946, marches of a week or more: one (Germans on Finland's ground before the Soviet Union, 10 days from
     30 June 1944).
  4. What a search refused is not kept for a nation with such a border (`refusedOrders`): a flip between two open holders
     moves a border. `regions` and `barred` hold (the step closed is one way only, so what is reached from a cell they hold
     is no more than they say).
  5. Closed the one way alone (ADR-1195's fifth): a guest whose own nation is held off is led over no border.
- **Not changed.** A stage's days open ways between the two nations everywhere, as ADR-1163's. The answers by nodes and
  pockets (`open`, `group`, `joined`) stay upper bounds: an order over a closed border is refused by the search.
- **Stands on** (ADR-803): ADR-1163 (`heldFrontMarch1938h`), ADR-1168 (`trackGuest1938h`), ADR-1171 and ADR-1172
  (`advancing1938h`: the guests' marches at a frozen line are ordered as before the hold now, and halt where they waited),
  ADR-1174 (`trackBeside1938h`: a nation in a war of its own on the taker's land stands for itself; a wider `standsFor`,
  any nation at war with the foe, was tried and failed 12 of its tests, so `together` stays), ADR-1189 and ADR-1190.
- **R263's lines** (`docs/evidence/R265/red-lines.txt`): one beyond the seeds' spread, the Axis's men in the East on 20 March
  1945 (-10 to -15 % on three seeds); the others within. Put to the user with ADR-1194's.

## ADR-1195 · 2026-11-30 · accepted (the cure is the user's, ADR-1192; the split is the builder's) · The holds asked by one question of a border; what is left of the full cure (R265's first sitting)

- **Read: the callers.** Since ADR-1167 named the cure, items of one cause each have moved most of it already. Of the
  four questions: *the fight* goes by where the two stand (R243, ADR-1168); *land* by the holders of the two cells
  (ADR-929); *the ground stood on* by its holder (R239, ADR-1166; R243, R260c); *plans* by the holder of each front's
  cells (`frontsOn`, ADR-1186), *advances* by the holders beside the cell pressed on (ADR-1171, ADR-1172), *boats* by
  the coast (ADR-1185). Asked of the marcher's nation wherever it stands: **ways and the step before a foe's cell**
  (`passageOf`, `movementSystem`; ADR-1163), which is R244b.
- **Decision.**
  1. One question, `World.closed(a, cell, b, cell, act)`: each is taken for the nation it stands for there
     (`standsFor`), a hold of the timeline stands between the two, and no stage's days open it to the act.
     `holdsAt`, `holdsHere`, `holdsGround` and `holdsLand` are gone; `holdsPlan` is it, asked of no place.
  2. **The act stays part of it** (`BorderAct`: fight, stand, take, plan). A border is not closed to all acts alike in
     a stage's days: the fight is open in the area to both sides and those beside the taker (ADR-975, ADR-1174), the
     land to the taker's side alone and only the stage's (ADR-974, the user's), the ground stood on to the taker's
     side in the area (ADR-1174's third). One answer for all acts would undo three rulings.
  3. **Asked of two nations still, with the reason:** `airFoes` (a hold with `air`, R74h: wings have no ground);
     `frozenFront`, `oneFront` and `passesBy` (ADR-971, ADR-1184: what kind of hold it is and which army is brought to
     it, asked beside a cell's holder); `foesOf`, `frontsOn` and `passageOf`'s holders (a set of nations, made once for
     many cells); a stage's own set-downs (`occupy`, `withdraw`: held off from the taker, ADR-968, ADR-973) and
     `endTrack` (the war's pairs, ADR-1063).
  4. **`standsFor`** stays: it is the question's reading of a place. **`holdsGround`** is its act `stand`. **The two
     set-downs** stay as they are: a stage's own (ADR-968, R260a) and the look at the day's first hour and in the hour
     of a flip (ADR-1166, ADR-1168, R260c): they are the cure's "nobody stands on its far side, seen to when a border
     closes or an event moves it".
  5. **Not taken: a guest led over an ally's fought front** where its own nation is held off (Germany's on Finland's
     land in the summer of 1944). The cure's letter would open the Soviet Union's whole land to Germany's ways by that
     one border; it fights where it stands and leads no advance (ADR-1168's "Not changed").
- **The parts:** R265a the one question, changing nothing; R265b ways and the step by the border (R244b's marches, its
  AT); R265c the AT's formations placed by hand.
- **R244b's first read, done** (own seed, seeds 1 and 3 to July 1945, `.cache/r265/who.ts`, on R260's code: marches of
  a week or more 108, 66 and 83, formation-days 7,268, 4,290 and 5,294): **all are the planner's orders**
  (`planNation`, `askMove`), none a stage's, a muster's or a ferry's; none is in a fight. They go to land of their own
  side beyond the foe's (own, the host's or another ally's: 66, 59 and 61 % of the days) or to the foe's land
  (33, 40 and 37 %; a little to a third nation's): Britain's,
  the Raj's, Canada's and others' from the Sudan over Italian East Africa, its front held with the Sudan alone; Germany's from
  Finland over Soviet land. A way is made over a foe's land whole (`Passage.ok` by its holder), so it crosses the one
  border that is closed. The second read: a way can be shut at one border and left open at another in `findPath`
  alone, a step from holder to holder; the provinces' answers (`open`, `group`, `joined`) stay an upper bound, and
  what is kept of a refused search (`regions`, `barred`, `refusedOrders`) is not kept for such a nation.
- **The AT's "R263's comparison without a red line"** cannot be met as written by any change of the course: luck alone
  made 13 and 26 lines (ADR-1193). It is read as: no line beyond the seeds' spread, each other line named. The user's
  to say, with ADR-1193's point.

## ADR-1194 · 2026-11-30 · accepted; what it leaves by the user (ADR-1201) · What R260's two parts and R260c leave, and the checker's bound

- **The bound of `pocket`** (`tests/helpers/historyTrack.ts`): more than 6 land formations of one nation that have stood
  unfed, in no fight and off any march, on their side's ground, 30 days' first hours running, a front of theirs
  frozen. Read on the final code at most 4 at once (Japan's west of the Dongting lake, 1944), on the old code 17 to 60
  (four seeds): the bound lies between, with room for a chance of two.
- **R260c, a cause of its own:** R243's hour (ADR-1168) passed over all on the retreat. Setting down every one that does
  not march broke ADR-1168's accepted test (one that stands is left to the morning), so only those still marching to
  ground their nation is held off from are no longer passed over.
- **The red lines of R263's comparison, none mended; all put to the user** (until ADR-1193's point is decided):
  - Against the commit before: (a) the Soviet share of the Eastern line, 1942 to 1944 (e.g. 15 June 1944 within 100 km
    85 -> 64 %): the Finnish sector's, 60 to 66 N, alone; the Soviet mass that held the pocket's line is gone with the
    pocket, and the south reads 75 to 98 % as before. (b) Soviet men near the line on 1 October 1944 (2,732k ->
    1,231k): the `redeploy` is on the march, back to 2.3M to 3.1M by 1 November. (c) Germans at the Western line on
    20 March 1945 (75k -> 11k, 45k -> 0): a dip of three weeks; the planner sends them to the Oder from about 8
    March, 47k to 52k are back by 1 April; the release had none there on that date. The ten others lie within the seeds' spread (Britain's army of July 1941 and January 1942, the
    Western Front of 1 October 1944, the Eastern Front of 1941 to 1943 and of January 1945, China's of March 1945).
    All forty: `docs/evidence/R260/red-lines.txt`.
  - Against the release, from before R260: Britain's army 1941 to 1944 (1 January 1943 521k ->
    356k on seed 1), China's of 1939 and 1945 and its men at its front (March 1945 293k -> 160k), the Allies at
    Normandy on 1 July 1944 (212k -> 149k on seed 1). R260's own: (a) (the Soviet share of 1 July 1942) and (b).
- **Normandy's 173 of 200 was to stay as it is (R260 (5)) and reads 158** on the own seed; over sixteen seeds no fall
  (mean 165, least 146; HEAD's six 159, 147). It came with the Crimea's tip, which the item names, and no rule of
  Normandy's was touched: read as the course's luck, not shown to be. The item's box stays open (BLOCKERS) until the
  user says: take 158 as the figure, or leave the tip out (a Soviet cell at Yalta stays) and prove the replay again.

## ADR-1193 · 2026-11-30 · accepted; its last point by the user (ADR-1201) · How the replay's proof is compared with the last release

- **Built (R263):** `tools/diag/replayProof.ts` runs the replay from 1938 to 1946 on seeds 1938, 1, 3 and 5 and compares
  with the last release's figures (`docs/replayProof.json`, made again in each tag's commit: PROMPT.md "RELEASES" 4)
  and with the commit before (`--before`: the commit before a group). The figures: the four great fronts (Eastern,
  Western, Italian, China) on 23 dates, R92-B1's among them: each side's men within 200 km and its share of the line's
  cells with a formation within 100 and 200 km; eight powers' men on each 1 January and 1 July; men lost unfed and in no
  fight by nation and year (run 93's count). A code's runs are kept by the hash of its bundle.
- **A red line** is ADR-1191's: a tenth worse on two seeds or more, and at least 5 points of a share or 25k men (the
  build's floor: a tenth of little is not a fall). Exit 1 with any.
- **What luck alone makes:** HEAD's four seeds against four others of the same code read 26 red lines one way and 13 the
  other, 1 and 2 of them with means apart by twice the standard error of the seeds. That is the most luck makes (a
  proof reads the same seeds on both codes): 17b43be8 against the commit before read 3, all within the spread. So each
  line says whether it is within the seeds' spread.
- **Proposed, the user's decision:** a line within the spread is named in the item's record and needs no mending (ADR-1191 has
  every red line mended or put to the user: 3 of the one commit measured, up to 26 where a change moves the whole course). Until the user says so, every
  red line is put to the user.

## ADR-1192 · 2026-11-29 · the user's decision ("add all the parked items before the next critic as well") · The parked items join Batch 63 before the critic run, the full cure of the holds among them

- **Ruled:** what ADR-1170, ADR-1175, ADR-1177, ADR-1180, ADR-1184 and ADR-1188 left parked goes into Batch 63 before the next critic
  run: the full cure of the holds (filed as R265), R244b, R254, R255, R250, R249, R256. ADR-1170's parking ends.
- **The order (the builder's):** R263 and R264 (ADR-1191), R260 (a blocking regression, its drafts measured on today's
  holds), R265 with R244b, then the timeline's four on the final rules in one proof, then R256, which moves the pin. R258, R259,
  R261 and R262 stay behind the critic run (ADR-1138): they were not on the parked list.
- **Known cost:** the critic run comes after some ten items instead of one, and R265 proves the replay again from 1938.
  R263 stands first so that a regression is seen at its own group's proof.

## ADR-1191 · 2026-11-29 · the user's decision ("Yes, let's accept these changes") · What made Batches 60 to 63 slow, and six changes of process

- **The case.** Read from the sessions' transcripts: 40 items in 54.5 h of build (model, tools, own waits), 1.4 h an
  item against 0.6 over the six cycles before (266 items). Model time 30 min an item against 5 (every session at max
  effort, before at medium), tools 52 against 32. Batch 61: one report, misread, became 26 items; R241, which answered
  it, took 1.2 h, and 21 more items and 35 h followed it. The first critic run came after 36 items and found R236's
  regression 50 h late; its cure (R257) brought R260.
- **Ruled,** all six:
  1. Medium or high effort for routine items, max only to trace a hard cause; the advisor once an item.
  2. A flaw found in passing goes on a list the user picks from after the critic run, unless this cycle caused it. EACH
     ITEM 10 is of a blocked item's own cause; it had been read as of everything found.
  3. Replay items proved in groups; drafts on 3 or 4 seeds.
  4. The replay's proof compares with the last release on several seeds (R263); the critic runs when the user's items
     are done (ADR-1039 amended: what is found in passing holds no run up).
  5. The gate: records ignored in a tree it has passed, `snapshot-perf` alone, fewer tests for a timeline-only change
     (R264).
  6. The full cure of the frozen fronts is decided: taken (ADR-1192).
- **Added with them (the builder's):** a report that can be read two ways is asked about before the first fix.
- **Consequences:** PROMPT.md (EACH ITEM 10 and 11, RELEASES, KEEPING WORK SHORT, RULES), ROADMAP.md's rules and its
  list. Known flaws ship until picked; some defects are caught later than at max effort; a red group proof is harder to
  trace to one item.

## ADR-1190 · 2026-11-29 · accepted, the user's decision: (a) · In the replay an Axis army starves in pockets the timeline's stages leave (R93-B1; ADR-829's exit)

- **The case** (critic run 93, focused, on 17b43be8; ROADMAP R260). In the replay every player sees, 1.45 million Axis
  men starve in the first half of 1942 with no fight, most of them in a German pocket east of Lake Ladoga; the German
  army goes from 1,903k on 1 January 1942 to 954k on 1 July (the code before R257, f2bd4862: 45k starved, 1,886k on 1
  July). German hunger of 1943 and 1944 235k and 284k (14k, 50k).
- **Why the loop stopped:** a blocking issue that is a regression of an item ticked since the last release (R257a,
  ADR-1189 (a)): ADR-829. Every score is at its bar (`emergentDynamics` 7, held there by it).
- **The cause, three parts** (traced on HEAD, `.cache/r260/`):
  - **The stages' rings end too early.** The Soviet stages of the East are drawn as polygons that close at 59.9° N and
    by a straight line from the front's southern end to the Caspian. What the free fighting of 1941 took north of
    59.9° N (on the own seed Leningrad, and 502 cells from Ladoga past Onega) therefore stays German until 8 May 1945,
    the 502 cut off since the stage of 2 January 1942; in history Leningrad never fell and no German stood past the
    Svir. In the same way: a strip of the Caucasus from 31 March 1943 to 31 May 1944 (left in March 1943, the Kuban in
    October), the southern Crimea from 31 May 1944, the coast at Leningrad and Lake Peipus's east shore from then,
    Estonia from 31 January 1945. Courland and Samland are history's, and fed from the sea.
  - **The planner mans them.** Since R257a a held line is manned along its length, fed or not: 77 of the Axis's 371
    line cells of 1 July 1942 are on no network, 121 of 460 on 1 July 1944, and the Red Army stands round them (72 %
    of it north of 56.5° N on 20 January 1945; the Vistula-Oder is fought by a fifth).
  - **A stage sets its left-behind down there.** R66c's set-down (ADR-968) takes the nearest land of their own side
    and asks nothing of supply: on 2 January 1942 56 formations into the pocket, and 22 off the map into the pool (no
    land within 40 cells). With the rings mended alone (option (c)) it takes them into Finland, whence no way leads
    back.
- **The options**, drafted as bundles of 17b43be8 and measured in runs from 1938, the steered world alone changed (the
  pin and every ordinary game as they are). Hunger: men lost unfed and in no fight, GER, ITA, ROM and HUN, January to
  June 1942 and the whole year, then German in 1943 and 1944. Other seeds: January to June 1942 on 1, 3, 93711 and
  93713. Pocket: Axis formations unfed in it on 3 January, 1 February and 1 March 1942. Battles: large land fronts
  with both sides near (of 24), engaged, Normandy's samples (of 200) on the own seed, and Normandy's least of six
  seeds. The critic's bars: 250k, 300k, 60k, 100k; 400k on each; 25; 1.4M men; the battles as HEAD's.

  | | hunger, own seed | other seeds | pocket | German army, 1 July 1942 | battles | checker, six seeds to 1991 |
  |---|---|---|---|---|---|---|
  | f2bd4862, before R257 | 45k, 45k; 14k, 50k | 190k, 66k, 260k, 111k | 10, 1, 0 | 1,886k | 19, 14, 145 | 0 |
  | HEAD | 1,451k, 1,976k; 235k, 284k | 888k, 805k, 1,313k, 1,429k | 133, 77, 77 | 954k | 21, 17, 173; 147 | 0 |
  | **(a)** the rings and the set-down | 0, 0; 3k, 12k | 0, 0, 0, 0 | 0, 0, 0 | 1,960k | 22, 17, 178; 157 | 0 on five, 1 line on seed 5 |
  | **(b)** (a) and the planner's fed cells | 0, 0; 4k, 10k | 0, 0, 0, 0 | 0, 0, 0 | 1,992k | 23, 17, 182; 136 | 0 |
  | **(c)** the rings alone | 0, 0; 2k, 43k | 0, 0, 0, 0 | 0, 0, 0 | 1,448k | 21, 15, 152; 152 | not run |
  | **(d)** the rules alone | 549k, 552k; 5k, 77k | 932k, 725k, 500k, 892k | 78, 72, 69 | 1,534k | not run | not run |
  | **(e)** R257a's held sectors out | 146k, 147k; 0k, 15k | not run | 13, 13, 13 | 1,998k | not run | not run |

  - **(a) (recommended) The timeline's rings follow history's lines, and a stage sets its left-behind down on land
    that feeds them.** Data: the rings of the eight Soviet stages of the East from 2 January 1942 to 31 January 1945
    (each with its `withdraw`) end at Finland's line of 1941 in the north and take in the Caucasus, the Kuban and the
    Crimea on their dates, Estonia on 31 January 1945; and after Finland's armistice 85 % of the Red Army north of
    59.9° N marches to Poland and the Baltic (`redeploy`, the kind Normandy's armies use). One rule: the set-down
    takes the nearest land of the formation's own side that stays on its network, the stage's land taken out, within
    twice FALL_BACK_CELLS; else an ally's that feeds it, within FALL_BACK_CELLS; else as before. Meets every bar of
    the critic's on the own seed and on the four seeds; on twelve seeds Axis hunger of 1942 0 to 2k, German of 1943 0
    to 4k, of 1944 5k to 21k; all nations' of 1942 40k (HEAD 2,020k, f2bd4862 119k). What it brings besides:
    Stalingrad's stages fought 27, 27 and 27 of 28 samples (27, 14, 22), the five great stages of 1943 to 1945 2,660k
    men at the openings and 1,586k at the dates (2,039k, 1,457k), the line's coverage of 1944 88 (66), 89 (62), 79
    (66) and 95 (93) % (74 (84), 68 (85), 67 (66), 55 (77)), 606k Axis men near it on 1 July (529k; seeds 1 to 4 650k,
    608k, 687k, 592k), 35 % of the Red Army north of 56.5° N on 20 January 1945 and 1,446k of it between 49 and 56.5°
    N (72 %, 589k), the land held as on history's maps 99.54 % on 1 November 1942 and 99.48 % on 5 June 1944 (99.50,
    99.44), Leningrad Soviet from 2 January 1942.
  - **(b) (a), and the planner counts and mans only those cells of a held line that a network feeds** (the critic's
    first fix). Nothing left to gain on these seeds; a guard for a pocket that a later change may open. One more rule
    in the planner, and Normandy's least of six seeds falls to 136.
  - **(c) The rings alone, no code:** the hunger's bars are met, but the set-down puts the Germans of the north into
    Finland on three of five seeds (own seed, 1 July 1942: 1,168k Axis men north of 59.5° N, 241k in (a)), where they
    stay to 1944, and Normandy falls to 152.
  - **(d) The rules alone** (fed cells, set-down on the nearest fed land): the pocket stays on the map, and 0.5 to 0.9
    million still starve in it. Misses the bars.
  - **(e) R257a's held sectors taken back:** R92-B1 comes back (a formation within 200 km of 48 (46), 38 (37), 42 (45)
    and 18 (86) % of the line in 1944, HEAD 82 (95), 82 (89), 86 (73), 66 (90)).
  - **(f) The bar:** release as it is, R260 parked, the CHANGELOG says that the replay's German army starves in 1942.
    Not recommended: the last release's sim (21b070eb) starved 148k in that year.
- **What (a) would still need** (the drafts prove the direction): the one line of seed 5 traced (an American formation
  unfed on Italy's ground on 23 May 1945; HEAD 0 on all six), the Crimea's southern tip (a cell the German stages'
  rings miss); a unit test of the set-down red before, a bar on the men starved in the ten-year test of the own seed,
  SPEC §7.7, the starts rebuilt, the ten-year tests, the pages' specs, pictures. Two commits, the rule first, then the
  timeline. Then the critic again (focused), then R258 (its fix drafted and measured: the three cases and the critic's
  90 runs 0 broken), R259 (drafted), R261 and R262 before the release with no critic run after them, as at the last
  release. On three of five seeds 0.35M to 0.5M Germans still stand in Finland in 1942 in (a) (HEAD 0.2M to 0.6M in
  the pocket and beside it, starving): the free fighting of 1941 took them east of Onega.
- **The user's decision (2026-11-29):** "Let's do a, but let's just set it up to run after clearing context." Option
  (a), built in a fresh session: ROADMAP R260a (the rule) and R260b (the timeline), each described whole there; the
  drafts as patches in `.cache/r260/`.
- **The rule narrowed, found while setting it up:** the draft measured above set down every formation by it, also
  those of the day's look and of the hour a cell is taken (`setDownLeft`). 19 tests of `trackGuest1938h` and
  `trackLeft1938h` fell with it: the accepted rules of ADR-1166 (R239: an ally's land serves where it is the nearest)
  and ADR-1168 (R243: a guest falls back with its host's line). The option says "a stage sets its left-behind down":
  the rule is a stage's alone (`occupy`, `withdraw`), `setDownLeft` as before, and the replay's 370 unit tests are
  green. Measured again with the same timeline: own seed 0, 0; 1k, 14k; the four other seeds 0, 0, 0, 0; the pocket 0,
  0, 0; the German army 1,960k on 1 July 1942; large fronts near 22 of 24, engaged 17, Normandy 173 of 200 samples
  (157 the least of six seeds), Uranus 27 of 28, Stalingrad's stages 27, 27 and 27 of 28, the five great stages 2,570k
  men at the openings and 1,518k at the dates, 136 of 140 samples. The checker's six seeds to 1991: 0 lines on 1938
  and 1 to 4, two on seed 5 (day 2422, 19 August 1944: `left`, a German and a Hungarian formation found a second day
  on Soviet ground whose front the timeline holds; the wider draft's one line there was another, `strangers`, on day
  2699). On twelve seeds Axis hunger of 1942 0 to 2k, German of 1943 0 to 4k, of 1944 11k to 29k. The other figures of
  (a) above (the line's coverage and the men near it, the Red Army's latitudes, the land held, all nations' hunger)
  are the wider draft's, to be read again on the rebuilt starts.

## ADR-1189 · 2026-11-29 · accepted, the user's decision: (a) · The replay's Eastern Front is hardly manned from 1943 (R92-B1; ADR-829's exit)

- **The case** (critic run 92, focused, on f2bd4862; ROADMAP R257). In the replay the Eastern Front of 1943 to 1945 is
  hardly manned, and by the summer of 1944 there are almost no Germans on it. Own seed, 1 July 1944: an Axis formation
  within 100 km of 20 % of the line's Axis cells and a Soviet one of 27 % (before Batch 60, 21b070eb: 65 and 60 %), 5
  German formations within 200 km of it (82). The five great Eastern stages of June 1943 to January 1945, the weaker
  side's men summed: 964k at the openings, 300k at the dates, both sides engaged in 101 of 140 samples (1,950k,
  1,049k, 134).
- **Why the loop stopped:** a blocking issue that is a regression of items ticked since the last release (ADR-829). It
  begins at R236 (ADR-1163, `d184c065`: 50 (21) %) and falls again through Batch 61 (R247 40 (30), R251 20 (27)).
  Every score is at its bar (`emergentDynamics` 7, held there by it). No item of that dimension is taken till the user
  decides.
- **The cause, two parts** (traced on HEAD, `.cache/r257/`):
  - **The planner's orders are refused at a held front.** Since R236 no way leads onto a held foe's ground, and the
    planner still aims its attacks there: on the own seed from 1 to 15 January 1944 1,502 of 1,689 Soviet orders and
    93 of 143 German ones were refused. A formation stands where the last stage left it, and the allotment by threat
    masses each side opposite the other's stacks, away from the rest of the line. Before R236 the marches waited at
    the line where each way crossed it, which spread them.
  - **Germany's army does not grow back.** 1,886k men on 1 July 1942, 519k on 1 January 1943, 128k on 1 January 1944
    (before Batch 60 1,012k, 612k, 429k). The refills keep three months' income back also at war (a design objection
    of the run's, ADR-615: on 1 June 1943 124 formations, 123 short by 1,067k men, 11.0k of 13.1k gold kept back), and
    the timeline gives Germany no reserve in the East after October 1942 (the Soviets 20 divisions every other month
    to May 1944).
- **The options**, drafted and measured on the own seed and seeds 1 to 4 (rules of a steered world, so the pin and
  every ordinary game stay as they are). Coverage: the Axis (Soviet) share of the line's Axis cells with a formation
  within 100 km, own seed, on 15 January, 15 June, 1 July and 1 October 1944. Men: the Axis's within 200 km on 1 July,
  seeds 1 to 4. Stages: the five stages' openings and dates on the own seed and their engaged samples of 140. The
  critic's bars: 50 (50) % at the first three dates and 40 (60) % at the last; 350k on each seed; 1.8M, 0.9M and 130.

  | | coverage, 1944 | men, 1 July | stages |
  |---|---|---|---|
  | before Batch 60 | 64 (62), 67 (65), 65 (60), 49 (81) | 476k, 410k, 469k, 435k | 1,950k, 1,049k, 134 |
  | HEAD | 21 (30), 15 (24), 20 (27), 4 (40) | 129k, 181k, 156k, 247k | 964k, 300k, 101 |
  | **(a)** planner, refills, 26 divisions | 76 (81), 63 (87), 54 (73), 53 (88) | 538k, 445k, 565k, 456k | 2,419k, 1,744k, 136 |
  | **(b)** planner, 52 divisions | 71 (75), 78 (83), 76 (76), 66 (92) | 392k, 475k, 448k, 558k | 2,059k, 1,530k, 135 |
  | the planner alone | 70 (75), 62 (78), 62 (87), 42 (83) | 189k, 247k, 338k, 374k | 1,269k, 860k, 136 |
  | planner and refills | 75 (81), 72 (80), 69 (85), 54 (76) | 427k, 329k, 371k, 322k | 1,734k, 1,173k, 136 |
  | the timeline alone, 130 divisions | 22 (17), 21 (24), 15 (17), 15 (44) | 734k, 436k, 662k, 644k | not run |
  | **(c)** R236's clause out of HEAD | 57 (54), 41 (51) on 1 July | – | – |

  - **(a) (recommended) The planner mans a held front along its length, in the replay's wars the refills keep no
    reserve, and the timeline gives Germany two divisions every other month from December 1942 to December 1944
    (26).** A sector whose attack no way leads onto is manned evenly, a formation to each cell of the line in turn.
    Meets every bar on all five seeds. Own seed: Stalingrad is fought (its two stages engaged in 22 and 27 of 28
    samples, 0 and 0 on HEAD), D-Day 171 of 200 samples (145), large fronts near 22 of 24 (19), engaged 16 (14). The
    Soviets' army on 1 November 1942 is 2.7M to 3.0M men (HEAD 3.4M to 4.1M, the planner alone 3.3M to 4.4M; bar
    2.0M).
  - **(b) The planner and the timeline alone:** four divisions every other month (52), the refills as they are. Meets
    every bar too, but Stalingrad's two stages stay without a fight on the own seed and the refills' objection stays.
    Simpler in rules, heavier in the timeline.
  - **(c) R236's clause taken back:** a march waits at a held line with its order and its arrow as long as the hold
    lasts again (R236's case: 155 of them on one day of November 1939), and 1 July's bar is still missed (41 (51) %):
    the German army is the other half.
  - **(d) The full cure of the holds** (ADR-1167, parked): a freeze as the closed border between the land two sides
    hold, one question of two cells. Several sittings, the replay proved again from 1938; not measured.
  - **(e) The bar:** release as it is, R257 parked, and the CHANGELOG says that the replay's East is thinly manned
    from 1943. Not recommended: its battles are what the CHANGELOG sells.
- **What (a) or (b) would still need** (the drafts prove the direction, not the item): the checker on six seeds to
  1991 reads 0 lines on the own seed and a line or two on others (2 cells of Canton's stage held by China on 8
  December 1941 on four seeds in (a) and three in (b); 3 cells of Hong Kong's by the British on one in (b); a
  formation of British India sent home from Palestine on seed 3 in both; HEAD 0 on all six): traced and mended in the
  item. A unit test red before (no order refused at a held front, the line manned along its length), SPEC §7.7, the
  starts rebuilt, the ten-year tests, the pages' specs. Two or three commits, one cause each. Finland's summer of 1944
  (its front is open from June) is fought: on 1 September the Soviets hold 640 cells of Finland's on the own seed
  (HEAD 218), 685 on seed 1 (HEAD 0, and the Finns 1,362 of the Soviets'); none on 1 October.
- **Not an option by itself:** the German reserves by the timeline with the planner as it is: 130 divisions read 15
  (17) % on 1 July. The men stand in a few stacks: the planner's part is first.
- **Also in the run:** non-blocking, R92-N1 (R258: `slowClick` on 3 of 90 new `landingFuzz` runs) and R92-N2 (R259: a
  lost WebGL context comes back paused, unsaid): fixed before the release with no critic run after them, as at the
  last release. The critic runs again after R257.
- **The user (2026-11-29):** "Option (a)". Built as R257d, R257a, R257b and R257c, one cause each; what was built
  otherwise than drafted is below.
- **The planner as built (R257a).** A sector is held where no front cell of it has beside it an enemy's land that the
  planner's ways lead onto: its attack is not ordered, it is none of the threatened sectors, it weighs by its cells,
  and its formations man it one to a cell, then a second to each (`manHeld`). Beyond the draft: a formation that
  stands in a held sector keeps it, up to its allotment, the lowest ids first. Drafts measured on the months of 1942
  to 1944, the mean share of the line's cells with an Axis (Soviet) formation within 100 km, own seed and seeds 1 to
  4: the held sectors' threat set to 0 66 to 68 (64 to 68) %, formations walking along the line at every plan as the
  sectors' order changed; the standing kept, the threat's order left as it is (as built) 75 to 76 (75 to 79) %.
- **The refills as built (R257b).** No reserve at war under the track while the army's upkeep is under its peacetime
  share of the income: ADR-615's rule for the army's orders, where the draft had none whatever the army. On the own
  seed and seeds 1 to 4 with the planner, the German army is the same (446k to 567k men on 1 July 1944, 462k to 611k
  with none, 279k to 368k with the refills as they were), and the Soviets' is nearer history's (3.0M to 3.2M on 1 July
  1942, 2.5M to 2.8M with none): a nation whose army is over that share keeps its reserve as before.
- **The timeline as built (R257c).** The option's 26 divisions as drafted: two on the 15th of every other month from
  December 1942 to December 1944, at Warsaw, from August 1944 at Breslau. Beyond the option's words, each asked for by
  the item's proof:
  - **28 more German divisions, for Case Blue** (12 in the Donets Basin on 5 July 1942, 16 on the Don on 10 August,
    each kept for its stage, as the Sixth Army's of October are): on the rules as built the own seed's Stalingrad had
    no fight with the 26 alone. Samples of 28 with both sides in a fight, the stages of 24 July, 25 August and 31
    October 1942, own seed: HEAD 27, 0 and 0; the 26 alone 20, 0 and 0; as built 27, 14 and 22 (seeds 1 to 5: 25 to
    27, 27 and 27). A stage's window stays shut while its taker's side has under a third of its foes' men there
    (ADR-977), and the German south was empty: its divisions stood in the center, whose sectors they kept. History had
    two army groups there.
  - **The Japanese 38th Division before Hong Kong** (one, 8 December 1941, kept to 1 January 1942): two cells of
    Canton's stage north of it were China's on four seeds, freed by Hong Kong's garrison with the Japanese divisions
    of Canton at sectors of their own. Kept to the 25th only, it was freed seven days before and marched off.
  - **Bulgaria's divisions in the West disbanded** at its change of sides (9 September 1944, `withdraw`): one stood in
    Normandy, held off from those it stood among (`left`).
- **Measured as built** (own seed; seeds 1 to 4, or 1 to 5, in brackets where given). Coverage, the Axis (Soviet)
  share, on the four dates of 1944 from the yearly start: 74 (84), 68 (85), 67 (66), 55 (77) %. Axis men within 200 km
  on 1 July: 529k (539k, 456k, 514k, 432k). The five stages: 2,039k men at the openings, 1,457k at the dates, 135 of
  140 samples (the mean of six seeds 2,221k, 1,539k, 135). The battles, HEAD's in brackets: large land fronts with
  both sides near 21 of 24 (19), engaged 17 (14), D-Day 173 of 200 samples (145; the least of six seeds 147), Uranus
  27 of 28 on each. The Soviet army on 1 November 1942 2.95M men (bar 2.0M). The checker: no line on six seeds to
  1991. Finland's summer of 1944: 551 cells held by the Soviets on 1 September (396 to 1,009), none on 1 October.
  Pictures: `docs/evidence/R257/`.

## ADR-1188 · 2026-11-29 · accepted · In the replay an army on ground foreign to it is fed there and goes home with its men (R251)

- **The case** (R247's read, ADR-1180; ROADMAP R251). On 8 May 1945 Germany's wars end, and with them every side: what
  stands on an ally's ground is a stranger there at 00:00 and walks home without supply, 2 % of its men a day. On
  R252's course, the men of the land formations in Europe on 8 May, the same formations' on 15 June, seeds 1938 and 1
  to 5 (`at.ts`): Americans 88.8, 78.4, 44.2, 103.3, 65.5 and 89.7 %, Canadians 99.4, 80.4, 81.1, 79.2, 78.5 and 98.3
  %, Soviets 95.1, 99.6, 89.8, 98.4, 98.1 and 94.0 %, British 98.0 to 99.7 %. Traced (`trace.ts`, seed 2): the
  American planner, with a front of its own again in Austria's zones from 27 April, sends the army there; on 9 May it
  stands before shut passes and goes home through Switzerland unfed, or ends in the British zone of Austria,
  landlocked, which no network reaches.
- **The cause is not the date's.** Read over the replay to 1975 (`home.ts`: the men lost by strangers and on the march
  home): 2.86M on the own seed, 3.30M on seed 2. The own seed's largest: the Soviet army of Finland 178k in March
  1940, that of Poland 146k in May 1945, of Germany 202k in October 1949; the French, Belgian and Dutch armies of
  Korea 977k in 1953 (they walked home from Hong Kong through China); the British of Malaysia 356k in August 1966. In
  a replay only the timeline makes a stranger, by a peace, a birth or a transfer under the armies that stand there; in
  history they went home or stayed by agreement.
- **Decision.** While the track steers (`World.steered`):
  1. A formation on ground foreign to it (`foreignTo`), or on its march home but on a foe's ground, is fed
     (`supplySystem`).
  2. The march home is to its nation's nearest cell on its own network within `REPATRIATE_CELLS` (the nearest may be a
     pocket where it starves: the Givet salient, a strip of Carpatho-Ukraine). With none in reach over land, or a war
     across its way, it is set on its spawn point at once (`FormationSentHome`), off any march.
  3. At 00:00 a stranger on a march the AI ordered is taken as an idle one, unless the march leads to ground whose
     network feeds it; not one on its way home, on a retreat or on an order of the timeline's. On a march it stands
     where its path is, not its place (a step's way over land lies over a neighbour's cell at 57 borders of the 1938
     map).
- **And the timeline's.** A `redeploy` of 8 May 1945, hour 6, after the zones: the Americans to Frankfurt, Nuremberg,
  Munich, Heilbronn and Kassel, the British to Hamburg, Hanover, Münster and Cologne, the Canadians to Oldenburg and
  Aurich. A `withdraw` of two armies that had no home left to go to and would have lived on as idle stacks, where
  hunger had taken them off before: Vichy's on 27 November 1942 ("The Armistice Army disbanded", its men back to the
  pool) and Hungary's on 8 May 1945 (taken with the Wehrmacht).
- **Every other world as it was**: with no track and after the track's end a stranger is unfed and walks home however
  far (ADR-169), and a war across its way keeps it where it is (ADR-222). Whether an ordinary game should have it so
  too is the user's: R256, parked.
- **Not done.** The same in every world: it moves the pin and an ordinary game's peace. A `withdraw` of each army on 8
  May alone (the item's other mend): one date of a dozen. Every stranger set down at home at one hour of a day: it
  sends home those who are strangers for the hours between two events of one day (R250). The third clause left out: on
  15 June the Americans are at 72 % on one seed, the Canadians at 64 and 81 % on two. The third clause for every AI's
  march on foreign ground: 13 Commonwealth formations ashore on Siam's beach beside Malaya in 1963 and 1964 were set
  down at home off their march.
- **Consequences.**
  - The same formations' men of 8 May on 15 June 1945, seeds 1938 and 1 to 5: Americans 111.2, 111.8, 110.0, 108.6,
    111.5 and 120.1 % (refilled on the way), all 15 in the American zone on each; British and Canadians 100.0 % on
    each, the Canadians in the British zone; Soviets 100.0 % and on seed 4 99.6 % (a division in a pocket of the
    Carpathians). Over the replay, six seeds to 1991, none on foreign ground or on its march home is unfed at a day's
    first hour, and none is 150 days on the way (the checker). The men lost by strangers and on the march home to
    1975: under 3k on the own seed (2.86M before) and under 10k on seed 2 (3.30M).
  - The American and the British armies of West Germany go home at its birth on 23 May 1949 (15 and 5 to 7 formations:
    no land of theirs on their network within reach); before they walked to Austria's zones and starved there. An
    alliance makes no guest (ADR-169): R256. On 8 September 1943, for the hours Italy is a neutral, 15, 13, 13, 13, 17
    and 11 formations of the Allies in Libya are set down at home (13, 5, 11, 2, 10 and 1 before, and others on foot:
    R250, parked); of the British there are 6, 2, 0, 0, 3 and 3 on 1 June 1944 (12, 14, 11, 14, 12 and 0).
  - The course is another from 1939 on; the pin of seed 99 has no track and is unchanged. The tick of two months of
    1944 2.19 ms before and 2.20 with it (both at once, swapped).
  - The census on sixteen seeds (R252's in brackets): large land fronts 24.0 a seed (24.0), with both sides near 20.4
    (20.6), engaged at the hour 14.4 (13.9), samples with both in a fight 367 (373); no seed under a bar: near at
    least two thirds on each, D-Day 140 of 200 samples the least (112; bar 67); the own seed 19 of 24, 14 engaged (bar
    9), D-Day 145, Uranus 27 of 28.
- **Stands on** (ADR-803). ADR-169 and ADR-222 (the march home, and an enemy's ground): `landingNeutral1938`,
  `sentHomeMany1938` and `movement` tests; ADR-589 (shut in on a crossing): `straitShutIn1938`; ADR-931 (`withdraw`,
  `redeploy`): `trackLevers1938h`; ADR-1179 (wars fought beside each other make one side): `trackOneSide1938h`;
  ADR-1186 (a replay saved goes on): `trackSaved1938h`: 125 tests with their neighbours, green before and after.
- **Read.** `trackStranger1938h.test.ts`, 30 tests, 27 red before (the three others guard the rest): at two seeds and
  five hours of the peace, French divisions in Belgium and the Netherlands fed there and on the way, home with their
  men; marches of the AI's, the timeline's own orders, the British over the sea; strangers far from home, behind a
  war, over the sea, at three hours; a march along a border; a march home caught by a war; no track, and after its
  end. The checker's new rule `strangers` (its own reading of the wars' records): no line on six seeds to 1991; 158,
  173, 152, 160, 147 and 164 before. `historyMatch1938h`: each nation's men of 8 May at 95 % and more on 15 June, 80 %
  of the Americans in their zone, no Vichy formation left in France on 28 November 1942 nor Hungarian in Europe on 9
  May 1945. Pictures: `docs/evidence/R251/`.

## ADR-1187 · 2026-11-29 · accepted · The armies of Normandy march to the line in the autumn of 1944 by the timeline's orders (R252)

- **The case** (R247's read, ADR-1180; ROADMAP R252). The armies the timeline sets down in Normandy in the summer of
  1944 stood there from September to the surrender. On R252a's course, seeds 1938 and 1 to 5 (`monthly.ts`): 15
  Americans in Western Europe on each, of whom 1, 0, 1, 0, 2 and 2 stand within 200 km of the line (a cell of
  Germany's beside one of France's) on 1 January 1945, and as many on 1 March, the farthest 480 to 546 km off; none in
  a fight. The British (5 to 7) and the two Canadian divisions march up with the stage of 23 November on five seeds (6
  of them by the line from December) and not on seed 1. Why, read on the own seed from its start of 1945 (`why.ts`):
  from 15 September 1944 the front in the West is France's and frozen by the hold, so no planner but France's has a
  sector on it (ADR-971; R252a, ADR-1186); the American plan of those days has 20 sectors, all in the Pacific, and
  what has no sector is left where it stands.
- **Decision** (the timeline's, as the item had it). Four `redeploy` events, each of all that its nation has in the
  ring:
  1. 15 September 1944, an hour after France is freed: the Americans in Normandy to Briey, Nancy, Épinal, Verdun and
     Toul ("The American armies on the Moselle"); the British to Lille and Maubeuge ("The British 21st Army Group to
     the Belgian border") and the Canadians to Bergues, by Dunkirk.
  2. 23 November 1944, an hour after Alsace and Lorraine are France's: the Americans in France north of 47.3° to
     Thionville, Forbach, Bitche, Haguenau and Strasbourg ("The American armies on the Saar and the Rhine").
- **Why those places.** Belgium and Luxembourg are neutral in the replay from September 1944 (they are born and join
  no war: R255, parked) and the Netherlands are Germany's to 5 May 1945, so the First Army's Belgium and the 21st Army
  Group's Antwerp and Nijmegen are closed to them: they stand at the French cities nearest. The British, who on five
  seeds stood by the line from December, are at Belgium's border now, all of them within 200 km of the line; the
  Canadians by Dunkirk are not (they are of Germany's land beside Belgium's).
- **Not done.** A partner's frozen front a sector of every ally's (the planner's): ADR-971's rule, kept by R252a after
  it was measured, and the other side of R244b's question (parked). A `forces` event that sets the armies down there:
  other men. To leave them to a stage's days alone: the timeline has none in the West between 23 November 1944 and the
  surrender.
- **Consequences.**
  - On the six seeds 15 of 15 Americans stand within 200 km of the line on 1 October 1944 (14 on seed 3), and within
    30 km on 1 January and 1 March 1945. In Algeria none from January 1944, as since R253. Germany's divisions within
    100 km of its western border, 1 January 1945: 0, 1, 0, 0, 0 and 0 before (12k men at most), 5, 12, 3, 5, 9 and 5
    with it (13k to 102k): its planner mans the line that is manned.
  - The course is the one before to 15 September 1944 and another after it; the pin of seed 99 has no track and is
    unchanged.
  - The census on sixteen seeds: large land fronts 24.0 a seed, with both sides near 20.6, engaged at the hour 13.9,
    samples with both in a fight 373 (24.0, 20.5, 13.4 and 360 at R252a); no seed under a bar: near at least two
    thirds on each, D-Day 112 of 200 samples the least (bar 67); the own seed 22 of 24, 16 engaged (bar 9), D-Day 166,
    Uranus 27 of 28.
- **Stands on** (ADR-803). ADR-931 (`redeploy`: a march as a player's order, the AI leaving each alone till it is
  there): `trackLevers1938h.test.ts`, green before and after. ADR-971 and ADR-1186 (whose front is whose):
  `trackSaved1938h.test.ts`, green before and after. ADR-1184 (what no army is brought to): `trackShips1938h.test.ts`,
  green before and after.
- **Read.** `trackWest1938h.test.ts`, 3 tests, all red before: the timeline's own arrivals and orders on a world whose
  front with Germany is France's and frozen, the planners at work: the Americans by the line three weeks after the
  first order and within 60 km a week after the last, and where they stood a month later; the British and the
  Canadians by the north-east's cities; each order after the event that gives it its road. `historyMatch1938h`: at
  least half of the Americans in Western Europe within 200 km of the line on 1 January and 1 March 1945, at most two
  in Algeria on each month's first from January 1944. The checker's six seeds to 1991, no line. Pictures:
  `docs/evidence/R252/`.

## ADR-1186 · 2026-11-29 · accepted · While the replay runs a planner asks at each plan which enemies a front is with: a game saved and loaded goes on as the one played on (R252a)

- **The case** (found by R252's proof, whose own test's world went another way after a save; ROADMAP R252a). The
  planner keeps the cells of each holder's front from plan to plan and mends them at the cells that change hands
  (`World.frontParts`, PLAN 7.139), by the holder and the planner's enemies. Which of those enemies the front is with,
  it asked as it made the part: of the holds and the stages' days of that hour, as the planner that came first reads
  them (its own front has its held foes, a partner's has not, ADR-971), for every planner with those enemies. A part
  made before a hold began was the front all through it, one made in it was none when it ended, until the enemies
  changed. And a save keeps no part: a game saved and loaded plans by fronts of the hour it was loaded in. Over 15
  days from 288 saves (the own seed's yearly starts of 1938 to 1946, 1949, 1950 and 1956, each 15 days of the year:
  `saveload.ts`) 41 worlds were others than the ones played on (1939 4, 1940 5, 1941 7, 1942 6, 1943 5, 1944 7, 1945
  5, 1950 2); with every part forgotten each hour, none. The kept parts are the one cause: invariant I2 (SPEC §2.6),
  broken in the replay, and the start from a year was not the replay's own year.
- **Decision** (the sim's, while the track steers; every other world as before). A part is kept by the holder and the
  enemies it is with, and which those are is asked at each plan (`frontsOn`), as a hold begins or ends and a stage's
  days open or close:
  1. Of its own land, with every enemy; but a planner with a frozen front somewhere (`World.frozenFront`: the Eastern
     Front, China, the Pacific) with none it is held off from by a hold that freezes no war, outside a stage's days
     (ADR-971's rule, kept apart from the partners' parts as it was).
  2. Of a partner's land, with those the partner may fight (`foesOf`), and with one held off from both by one hold
     from their war's first day (`World.oneFront`, R253's: the Phoney War, "whose armies man it", ADR-1184).
  3. Which planner plans first decides nothing any more, nor what the front was before.
- **Why the second.** Before, it was one or the other by who planned first and when: on sixteen seeds (1938, 1 to 13,
  37701, 38701; `paris.ts`) a seed's mean of 16 of 32 British divisions in France stands by the line (60 km of
  Germany's border or Belgium's) on 1 February 1940, 16 of 45 on 1 April and 45 of 53 on 9 May. With a partner's held
  front never one (the plainer rule, tried first) 0 of 32, 0 of 45 and 45 of 53: the army of the Phoney War waits by
  Nice. With the one front of two allies a front, 24 of 32, 32 of 45 and 41 of 53.
- **What it costs, and the timeline's two events.** That army at the line makes the campaign of May 1940 the harder:
  Paris fell by 22 June on all sixteen seeds before (9 to 15 June, 1,688 French cells Germany's on the 22nd, the mean)
  and falls on fifteen with it. The `buff` of the German attack from 10 May goes from 2.0 to 2.3: 11 to 16 June and
  1,710 cells, the own seed on the 12th; with 2.0 11 to 20 June and 1,739, the own seed on the 15th, with 2.5 two
  seeds not (the date is chaotic, ADR-931, ADR-971; history's is the 14th). On the draft's first measures, before
  R252c, 2.0 left the own seed's Paris French on the 22nd (3 seeds of sixteen), which is why it was looked for; on the
  tree as committed the choice is of the dates alone. And an `occupy` of Germany's own land in the Low Countries and
  northern France, an hour after Britain's front is frozen on 25 June (no note, so not told): on one run of 96
  (`foot.ts`, seed 37701) a British foothold of four cells by Amsterdam stood at the freeze, kept by the hold to 1944
  with 1,061k of Germany's men at it, D-Day's window 48 of 200 samples (bar 67). R252b turned back the boats that came
  after the freeze; this is the one that came before.
- **Not done.** Frontier parts made again for every plan (no keeping): the tick (PLAN 7.139). A part's making noted in
  the save: what is derived is not saved, and the stale answer would be saved with it. The hold's hours as events that
  empty the parts: every stage's days open and close by the armies' odds too (ADR-977), at any hour.
- **Consequences.**
  - The course is another from September 1939 on; the pin of seed 99 has no track and is unchanged, and so is every
    other world's course (`steered` is false in it).
  - The census on sixteen seeds: large land fronts 24.0 a seed, with both sides near 20.5, engaged at the hour 13.4,
    samples with both in a fight 360 (24.2, 20.1, 13.5 and 364 at R252c); no seed under a bar: near at least two
    thirds on each, D-Day 112 of 200 samples the least (88 before; bar 67); the own seed 20 of 24, 13 engaged (bar 9),
    D-Day 166, Uranus 27 of 28.
  - Two questions of the checker's mended, each with a false line on this course: `stage` takes a foe's formation for
    the nation it stands for where it stands (R243: a German division on the Social Republic's land, in the box of a
    Soviet stage of January 1945, is of the Italian front; seeds 1 and 5), and `left` asks by the place, no longer by
    the cell (R252c's own; a retreat that ends in the cell; the own seed, a Hungarian and a Romanian division in
    Karelia, August 1944).
  - The stages' days are fought again: from the start of 1942, the year through, 1,211 formation-days in a fight by
    the code before, 4,321 with the rule, 5,618 by the code before with its parts forgotten each hour (`fights.ts`):
    the stale parts had kept the armies of the East off the line in the weeks before its stages (19 to 25 August 1942:
    none in a fight, 100 to 294 a day now).
  - The tick: the planner's part 0.23 to 0.27 ms a tick over the replay's eight years, each code on its own course (on
    one state, 1942 from its start, 0.44 to 0.40); the tick 1.63 to 1.81, 1942's 2.30 to 3.19 and 1943's 2.15 to 2.52:
    the combat of the stages' days (0.53 to 1.13 in 1942). In other worlds nothing.
  - Two browser specs read the own seed's course on one day. `arrowsHeld1938h` finds its day now (the guests' three
    marches and more at the Sudan's and Kenya's lines, the first of days ten apart from 27 September 1940: 17 October,
    four; 1 January 1941 has one; none drawn advancing): R244b's marches are still there (on the own seed to July 1945
    132 of a week or more and 4,486 days, 50 and 2,485 before; on seeds 1 and 2 88 and 107 for 76 and 142).
    `arrowReach1938h` counts as past the front what lies on the foe's land: one arrow of 14 May 1940 clips 5 px of a
    French cell, runs on over 16 of Germany's and ends 10 into the cell it presses on, 1.59 cells from where it first
    touched the foe's.
- **Stands on** (ADR-803). ADR-971 (a planner's own front across a frozen hold, not a partner's copy): its tests in
  `trackLevers1938h.test.ts`, green before and after. ADR-1184 (R253: the Phoney War's armies man it; what no army is
  brought to): `trackShips1938h.test.ts`, green before and after, its `passesBy` the same question by
  `World.oneFront`. PLAN 7.139 (the kept parts are what one made now would be): `frontParts1938.test.ts`, green before
  and after; `staleFrontParts` 0 in the replay's worlds too. ADR-1185, ADR-931, ADR-972: as they are.
- **Read.** `trackSaved1938h.test.ts`, 12 tests, 11 red before: five worlds on two seeds (a hold a day into the war,
  the same over on 14 January, a hold from the war's first day, the same over, a stage's days and its stage), the same
  hash each day as played on, with the parts forgotten each hour and from a save every four days, in a day's first
  hour and the middle of one; and the British of the Phoney War at the line, off a frozen one, and back as a stage's
  days open or the hold ends. The checker's `saved` (a save every 120 days, 720 from 1950, played on for
  five): lines on all six seeds without the rule (read with a save every 60 days: the first on 14 May 1938), none on
  the six to 1991 with it. From the 54 yearly
  starts 1,296 pairs of 15 days: none differs.

## ADR-1185 · 2026-11-29 · accepted · Boats bound for a coast the timeline holds their nation off from turn back (R252b)

- **The case** (found by R252a's proof; ROADMAP R252b). Britain's front with Germany is frozen on 25 June 1940, with
  the ferry of that month at sea for France's ports and the Low Countries', Germany's by then. It landed as a landing
  does, the cell it comes ashore on its nation's (the beachhead, PLAN 4.5b). On R253's course so on seven seeds of
  sixteen (1938, 1, 4, 6, 8, 9, 12): a Canadian division at Le Havre on 1 July, or two Indian ones on the 5th. That
  coast is Vichy's, which is no foe: the cell goes back to it, and the men are sent home in the next hour (read by
  R253a, and left as no item). The Low Countries are Germany's own since May, and a beach there is the lander's: on
  three seeds of sixteen of R252a's draft a cell or more is Canada's or Britain's from July 1940, kept by the hold to
  the stages of 1944. On the own seed that is one cell by Amsterdam, taken on 2 July by one Canadian division; the
  planner mans it as Germany's one front in the West (ADR-972), with 152 of 184 formations on 10 July 1940 and 115 of
  178 (1,006k of 1,375k men) on 5 June 1944. D-Day's window had both sides in a fight in 69 of its 200 samples (bar
  67).
- **Decision** (the sim's, while the track steers; every other world as before). In the hour, boats bound for a cell
  of a nation at war with theirs that theirs may not take (`World.holdsLand`: the hold stands, and the cell is no open
  stage's land for its side) turn back: the landing is off, the transports sail for the nearest port of their
  nation's, and the men go ashore where they stand next, as one thrown back from a beach does (PLAN 4.5b). No event
  tells of it.
- **Why at the boats and each hour.** The hold says that land is not taken across it, and a landing did not ask. (Nor
  does an airhead; the AI drops men on a formation of its own in a fight alone, and no case is read.) Asked when a
  hold begins (as a `withdraw` asks, ADR-1178) it would leave a port lost on the way while a hold stands, and a
  stage's days that close; asked at the shore it would have the boats sail on for a fortnight to a coast they turn
  back from. A landing on an open stage's land, and a ferry to its own side's, sail on.
- **Mends** ADR-1178's "a rule that a landing takes no cell of a held foe's has no case": it has had one since. Its
  own decision (a `withdraw` turns back its nation's boats, the land still its side's) stands.
- **Consequences.**
  - The course is R253's to 25 June 1940 and another from then on the seeds that have such boats, the own seed among
    them; the pin of seed 99 has no track and is unchanged.
  - The census on sixteen seeds (1938, 1 to 13, 37701, 38701): large land fronts 24.1 a seed, with both sides near
    20.0, engaged at the hour 13.9, samples with both in a fight 353 (24.3, 19.9, 14.0 and 364 before); no seed under
    a bar (near at least two thirds on each, D-Day 70 of 200 samples the least, bar 67; the own seed 22 of 24, 13
    engaged where the bar is 9, D-Day 139, Uranus 27 of 28).
  - A foothold that stands when the front is frozen is not this rule's: none on 24 seeds of this course.
  - The proof's checker had one false line, `arrows` on seed 1 (25 August 1944): a Romanian march in Karelia, over
    Finland's land and on to the Soviet Union's, its ally's, was asked of that next cell, which is no foe's. Asked now
    of the cell it has come to, as the arrow is drawn.
- **Stands on** (ADR-803). ADR-1178 and R253a (the boats of a `withdraw`): `trackBoats1938h`, its ten earlier tests as
  they were. PLAN 4.5b, PLAN 4.8n (thrown back; ashore where they stand): `landingRepulse1938`, `landing1938`.
  ADR-949, ADR-643 (which landings the AI plans, and the lock): untouched, `invasionBound1938`, `invasionAi1938`,
  `ferry1938`. R66d, ADR-976 (a `forces` arrival's beachhead, the days of a stage): not by boats, `trackFight1938h`.
  Each green before and after.
- **Read.** `trackBoats1938h.test.ts`, three new tests on two seeds, six red before: a hold begun while they are an
  hour, six, a day and two hours short of the landing out, for Britain's own coast and its subject's, one division and
  two; a port lost to the held foe while they are at sea; with no hold, or another nation's, they land and take their
  beach, and on the land of a stage in its days. The checker's `coasts`, its holds read from the timeline's events:
  lines on seeds 1938, 1, 4 and 6 by July 1940 without the rule, none with it.

## ADR-1184 · 2026-11-29 · accepted · A front the timeline holds is none to ship an army to, nor to raise one for (R253)

- **The case** (found by R248a's read; ADR-1180; ROADMAP R253). Traced on R248c's course, eight seeds (1938, 1 to 5,
  37701, 38701; `.cache/r253/trace.ts`, to June 1945: each land formation that went aboard for its own side's land and
  each raised, with the front it was for; the counts are the eight seeds' together). Three choices ask which front an
  army is brought to, and none asked whether the timeline holds it:
  1. The ferry (`planFerry`; ADR-612, ADR-617): the nation's own cells beside any foe, else its allies'. Of the
     Americans 302 formations went to the Raj's front with Japan, frozen from 20 May 1942; 308 in 1944 and 1945 to
     their own in New Guinea and 146 before that to Australia's; 98 to France's and 46 to Britain's in Tunisia; 24 to
     Sicily's. The free army marches to the ports where transports stand (`sendToPort`), so 20 to 71 of them were
     strung out over Canada and Alaska on 1 January 1944, on the way to Nome. Germany shipped 58 in 1940 and 1941 for
     the Sudan's front and for Somaliland's.
  2. The raising (`musterPoint`; ADR-619): the same front, at the nation's own city nearest it on its landmass.
     Gibraltar is Britain's one city on Europe's, Asia's and Africa's side of the Channel, so its divisions were
     raised there for France's front, Italy's and Libya's, neutral Spain between, and stood there: 17, 26, 21, 32, 28
     and 20 of 50 to 71 on 1 January 1945 (seeds 1938 and 1 to 5). 274 Americans were raised in Samoa for New Guinea,
     87 Germans at Tarvisio and in Epirus for the Sudan.
  3. The transports (`wantsFerry`; ADR-618): built for an army over the sea from such a front: Japan's for China, from
     1938.
  The planner had passed a partner's frozen front by since ADR-971. Such a front moves by the timeline's stages alone,
  and a stage's days have the divisions the timeline sets down.
- **Decision** (the sim's, while the track steers; every other world as before).
  1. An ally's front with a foe is none to bring an army to (`World.passesBy`) where the timeline holds the two, or
     has frozen the nation's own front with that foe; but for one hold of the two from their war's first day, which
     freezes no war in progress (`Track.oneFront`: the Phoney War; the British go to France).
  2. A nation's own front is none to ship to, nor to want transports for, where the timeline has frozen it: a cell
     whose every foe is held off so (`World.frozenFront`). A nation whose own cells are all such ships nobody; its
     allies' are not asked instead, as they were not.
  3. To raise for, its own open fronts are as before. Of its frozen ones (`onFrozenFront`: every foe beside the cell,
     over a strait too, held off by a frozen front), the cells that a city of its own, owned and held, reaches by land
     (`mayReach`) and lies nearer than its home does: the division is raised in that city (`frozenTheatre`: Japan's in
     Korea for China). The nearest the capital, open or frozen, as before; with none, its allies' by 1; with none, at
     home.
  4. So an army with no front but held ones waits at home, and what a stage needs the timeline sets down. The ferry's
     test of who on a front's land reaches it (`frontReach`) is as it was.
  5. The checker's rules (ADR-804): `ships`, no land formation aboard for its own side's land while the timeline
     leaves its nation no front to be brought to; `raises`, none raised off its nation's home but for such a front or
     for a frozen one of its own that the place reaches by land, nearer than home. The holds and what they freeze are
     read there from the timeline's events, the way by land by another function than the rule's (`reachesOnLand`).
- **Variants** (copies of the three files, each run on the eight seeds, and the census on sixteen, 6 to 13 with them,
  where the eight did not settle it; before: large land fronts 23.5 a seed, with both sides near 19.4, engaged at the
  hour 12.5, samples of the windows 319; bars: two thirds of the fronts near, D-Day 67 samples of 200, 9 engaged on
  the own seed):
  - an ally's frozen front alone passed by, and one with a foe the nation's own front with is frozen: the Americans go
    to Karachi, for a front held from its war's first day and not frozen (Germany's with the Italians);
  - any held front of either passed by: no British army in France in 1939 and 1940;
  - an ally's held front passed by, the Phoney War's not, and a frozen front of the nation's own raised for in a city
    that reaches it or at home: near 18.2 of 23.9, the own seed at its bar (16 of 24). Germany's own front with
    Britain frozen, an ally's open one drew its army to the coast, for Somaliland: the German army 462k men on 1 June
    1942 on the mean of the eight seeds (588k before). Hence "or has frozen the nation's own with that foe";
  - with that too: near 19.2, engaged 13.9, samples 355, and 8 engaged on the own seed;
  - and no ferry to a frozen front of the nation's own: D-Day 55 and 44 on seeds 4 and 6. On 3 seeds of 24 Britain
    keeps a pocket on the Dutch coast (two Indian divisions ashore at 51.7° N 4.0° E on 7 July 1940), for which
    Germany raises at the city on its side that reaches it, however far from home: 104 to 153 divisions at Rotterdam
    to 1944. Hence "nearer than its home";
  - a city nearer than home, and the ferry to a frozen front of the nation's own as before: 19.1, 13.2 and 340, and
    the pile moves: 41, 7, 54, 15, 59, 12, 14 and no Americans in Alaska on 1 June 1945, 10 to 65 on the road across
    Canada from October 1944;
  - a city nearer than home, and no such ferry (the decision): near 19.9 of 24.3, engaged 14.0, samples 364; no seed
    of sixteen under a bar (D-Day 104 the least); no such pocket on 24 seeds.
- **Why an ally's held front and one's own frozen.** A hold from a war's first day (the Phoney War; Germany and the
  United States, December 1941) is a front history had an army on, and a nation's own one it has to man: the ferry and
  the raising keep it. An ally's is a reason to go only where the nation may stand on that front in fact, which the
  one hold of both says. Frozen ones are kept by those who stand there, by the planner, without end (ADR-972): what is
  brought to one stays there until its stage, years on.
- **Consequences.**
  - The course is another from January 1938 (Japan's transports); the pin of seed 99 has no track and is unchanged.
  - Within 150 km of Chittagong no American or British formation, and of Gibraltar none, on 1 January and 1 June 1944
    and 1 January 1945, on the eight seeds (before: the Americans at Chittagong 22, 10, 10, 39, 24 and 21, then 33,
    22, 22, 72, 33 and 36 on seeds 1938 and 1 to 5; the British at Gibraltar 0 to 9, 8 to 18, 17 to 32).
  - Where they stand. The Americans: at home 110 to 113 of 120 to 125 on 1 January 1944, 119 or 120 of 127 to 134 on 1
    June, 130 to 132 of 155 to 159 on 1 January 1945 (at Washington 91 to 96, 99 to 102 and 111 to 115, San Francisco
    16 to 19); in Alaska 6 to 11 (6 or 7 at Nome, on seed 5 five more on the peninsula, there by 1 January 1943; why
    not read); in Samoa and Hawaii 2 to 4; from October 1944 in Western Europe exactly the timeline's 15, on every
    seed. In Canada, India and the Mediterranean none. The British: in England 35 to 53 of 39 to 64, 45 to 63 of 49 to
    74, 59 to 77 of 70 to 91; in southern Libya 2 to 6, at 20° N 22° E up to 5, in Oman up to 5, at Kuwait or Basra 3
    on two seeds, in Normandy 3 to 7 in 1945.
  - No American army in the Pacific (26 to 104 in New Guinea on 1 January 1945 before), in Tunisia or in Italy: their
    stages there take the land by the timeline, with no army of its own set down, and the army waits in one stack at
    Washington (1.13M men on the own seed on 1 January 1944). History's could be set down, by arrivals: data, not this
    rule's (R254, parked).
  - Still raised at Gibraltar: the British of the Phoney War (6 to 11 a seed in September 1939 to May 1940), ferried
    on to France.
  - A part of R252's case is met: no American in Algeria.
  - The proof's checker found two holes. Seed 1's Java, where boats went aboard in the hour of a `withdraw` (R253a,
    its own commit). And a division of China's raised at Haikou for its front with the Communists over the Qiongzhou
    strait, on 30 December 1949: held from that war's first day and not frozen, so as the rule says, but the checker's
    rule did not count a strait; nor did `onFrozenFront`, which took a frozen front over one for an open one (none on
    the course: the census of sixteen seeds is the same to the byte with and without). Both do now.
- **Stands on** (ADR-803). ADR-612, ADR-613 (the ferry and its port), ADR-616, ADR-617, ADR-624, ADR-636, ADR-637,
  ADR-643 (whose front, the beachhead, who is free, the turn): `ferry1938`, `invasionAi1938`, `invasionBound1938`,
  `landing1938`, `landingPort1938`. ADR-618 (`wantsFerry`) and ADR-619 (`musterPoint`): `ferry1938`, `production`,
  `ships1938`. ADR-949 (landings within an objective). ADR-971, ADR-972 (a partner's frozen front passed by, one's own
  manned): `trackLevers1938h`, `trackFight1938h`. ADR-1163 (ways shut by holds), ADR-1168 (guests), ADR-1178 (boats
  turned back), ADR-1179 (partners): `trackGuest1938h`, `trackBoats1938h`, `trackBeside1938h`. Each green before and
  after, in the whole unit suite; none asserts what a held front is shipped.
- **Read.** `trackShips1938h.test.ts`, 17 tests, 12 of them red with the three choices as before: the ferry (an ally's
  front open, frozen, held from its war's first day with the nation's own not held, open with the nation's own frozen,
  and the Phoney War's; its own, open and frozen), the transports wanted for the same, and the raising (an ally's
  front passed by, at home and not at Gibraltar; Japan's in Korea for China; with no city that reaches it, at home; in
  none that lies farther than home; over a strait; the nearest the capital of open and frozen ones; off the track as
  ever). The checker's `ships` and `raises`, with the three choices as before, have lines on all six seeds by 1945 (33
  kinds on the own seed, 24 to 30 on the others); with the rule none to 1991. `historyMatch1938h` holds the piles: at
  most a tenth of the Americans and of the British ashore within 150 km of Chittagong and of Gibraltar at the three
  dates.

## ADR-1183 · 2026-11-29 · accepted · Changsha, June 1944: the divisions that took the city are set down before it, its garrison stays to the stage (R248c)

- **The case** (found by R248a's census; ADR-1182 decision 8; ROADMAP R248c). For the stage of 18 June 1944 the
  timeline sets down four Japanese divisions at Yueyang on the 8th and four Chinese at Changsha on the 1st (ADR-976),
  134 km apart, and leaves both to the planners from the 11th, when the stage's window opens. On R247's course they
  were in a fight at the hour on 8 seeds of 8, and on R248a's on 2. Traced on the own seed and seed 5
  (`.cache/r248c/plan.ts`: both nations' plans, sector by sector):
  1. Japan attacks, and not for Changsha. The four hold a beachhead with China's land round it and have no supply from
     noon of the 8th (20.6k men a division that day, 17.0k on the 18th). On the own seed the plan has three of them
     attack from the 11th (58k men against a threat of 4k, 57k to 52k against 33k from the 12th), but an attacking
     sector's target is the enemy cell nearest its centre (`attackCell`): 113.1° E 29.5° N, then 112.6, 29.3, then
     112.8, 29.7, round the landing place and at last past the stage's ring (29.5° N), where the march waits; the
     fourth is ordered to Henan, and waits too. On seed 5 all four are ordered to Henan and stand at 113.1, 29.5.
  2. China's garrison leaves. China's planner spreads 63 to 69 formations over 102 to 117 sectors, and at 18:00 on the
     11th, the day the window opens, sends three of the four to Henan and one to 113.1° E 29.7° N (the own seed; on
     seed 5 two leave by the 14th, for 116.8, 34.3 and 119.1, 45.2); they stand at 112.9, 29.0 from the 15th, three
     cells from either Japanese stack.
  So the contact was chance on every course: on R247's the Japanese marched for the beachhead at Hong Kong and met the
  Chinese on the way. An objective at Changsha weighs the allotment of formations to sectors, not the target, and
  changed nothing (R248a's draft).
- **Variants** (each run from the eight seeds' worlds of 1 June 1944, `.cache/r248c/sweep.ts`; the seeds in a fight at
  the hour and the samples of the window with both sides in a fight, of 224: 2/23 before, 8/72 on R247's course):
  - the four farther south on 8 June at 113.05° E: 28.35° N 4/130, 28.4 3/132, 28.45 4/104, 28.5 3/98, 28.55 4/107,
    28.6 7/139, 28.65 6/112, 28.75 5/104, 28.9 3/36, 29.05 3/72;
  - with the garrison kept in the city: at 29.4 (as they stood) 2/15, 28.75 1/61, 28.65 2/68, 28.6 6/115, 28.45 to
    28.55 6/99, 28.4 3/132;
  - four in contact with a kept garrison on 12, 13, 14, 15 and 16 June: 0/114, 0/105, 0/99, 5/88, 8/56: they beat it
    in some 2.75 days. A garrison of 5, 6, 8 or 10 on the 14th: 0/109, 0/105, 8/120, 8/120;
  - two in contact, two at Yueyang, the garrison of four kept, on 12, 13, 14, 15 and 16 June: 8/184, 8/158, 8/130,
    8/104, 8/79; the garrison not kept, on the 14th at 113.05, 28.4 6/96, at 113.0, 28.35 5/87 and at 113.1, 28.3
    6/96; three in contact and one at Yueyang 6/133;
  - where the two stand on the 14th, within 40 km of the city: 113.05, 28.4; 113.0, 28.35; 113.1, 28.3; 112.85, 28.3;
    113.15, 28.2; 113.0, 28.05 (in contact, up to 23 km) 8/130 each; out of contact 113.05, 28.45 3/43 and 113.05,
    28.55 4/49.
- **Decision** (the timeline's data, no rule of the sim).
  1. On 8 June two divisions at Yueyang, for four.
  2. On 14 June two, the 34th and the 58th, at 113.05° E 28.4° N, 23 km from the garrison (1.26 cells; contact is
     1.5).
  3. The garrison is kept in the city to the stage's hour: `kept` 25 June for the 18th (the AI has it from FIGHT_DAYS
     before that date), and the stage's set-down ends the order.
- **Why two, and on the 14th.** As in fact: the 34th and 58th Divisions closed on Changsha on 14 June, and the city
  fell on the 18th. And two divisions against the garrison's four fight on for some 6.75 days; four beat it in 2.75.
  In the window Japan loses 10k of 80k men and China 6k of 41k on the mean, and 35 cells are taken in it (22 before,
  37 to 40 on R247's course).
- **Why no rule of the sim.** To attack an army, and not the nearest cell, is a rule of the planner's for every world.
  Where the timeline's arrivals stand is the timeline's to say, and the stage needs no more.
- **Consequences.** The course is R248a's to 8 June 1944. 1,223 events are 1,224; a save of the timeline before ends
  its track with a row, as always. It stands on another course: the contact is the timeline's own from the hour of 14
  June, whatever the planners do (the test runs it with the AI off). Of the census's 24 large land fronts
  (`.cache/r248c/census8.py`, samples of the eight seeds): Bagration 193 → 196 → 210 on R247's, R248a's and this
  course, the Vistula to the Oder 189 → 187 → 201, northern Italy 83 → 62 → 99, France freed 173 → 114 → 112, each
  read as the course's and none of them this item's. Guilin is fought on none of the three (its arrivals stand 290 km
  apart, not fought since ADR-976): not this item's either.
- **Stands on** (ADR-803). ADR-974, 975, 977 (a stage's days) and ADR-976 (an arrival on an enemy's land is a
  beachhead, and is kept for its stage): `trackFight1938h`, `trackBeside1938h`. ADR-1166, ADR-1168 (set down behind a
  line): `trackGuest1938h`, `trackLeft1938h`. ADR-1182 (the course before it): `trackAsia1938h`. All green before and
  after, in the whole unit suite. No rule changed, so no rule of the checker's.
- **Read.** `trackChangsha1938h.test.ts`, 3 tests: the timeline's events of the three weeks before the stage run on a
  world with the AI off, the armies in a fight on 16 of 29 six-hour samples and more and at the stage's hour (red
  before: none); with the AI on, the garrison in the city and kept to the hour (red before: none there on 13 June);
  the stage's land Japan's and the garrison set down behind the new line, its order over (green before and after).

## ADR-1182 · 2026-11-28 · accepted · Japan's conquests of 1941–42 take the allies' armies too, and its fronts in the south are held from the last of them (R248a)

- **The case** (found by R246a's read; ADR-1177; ROADMAP R248a). Read each day on R247's course
  (`.cache/r248/foothold.ts`): on every one of seeds 1938 and 1 to 5 the United States or the United Kingdom holds 340
  to 1,176 cells of Borneo or Burma that the map of 1 November 1942 gives Japan, on 529 days of 529 from 23 July 1942 to
  1 January 1944, and the planner masses their armies there (89 of 124 American and 28 of 37 British formations on the
  own seed in 1944; 107 of 128 American in Burma on seed 1). Four roots:
  1. A stage takes the army of the nation whose land it takes, and no other. In the hour before 9 March 1942 4 to 11
     British divisions (29k to 80k men) and 1 or 2 American stand in the Indies and Borneo, and have back what the stage
     gave.
  2. Sarawak: whole in Japan's hands, it is annexed at once, and no stage names land of Japan's own that a foe holds.
  3. Boats under way come ashore after a fall: at Hong Kong from 5 to 10 January 1942 on all eight seeds; at Rangoon in
     June (1 to 3 American divisions aboard on 20 May on five), where the Raj and Burma alone were held.
  4. The hold of 22 July 1942 (ADR-935) froze what they had reached.
- **Which mend** (variants of the timeline, the cells on 23 July 1942 on up to eight seeds, `.cache/r248/apply.py`):
  - the likely one of ROADMAP (on the hold's day the allies sent home and the land occupied again): 964, 340, 957 and
    931 cells stay on the own seed, 1, 2 and 4, Japan's own land by then;
  - the allies sent home on 9 March alone: Burma American on seven seeds (54 to 359), Borneo British on three (760, 528,
    231);
  - with that the stage over all of Borneo, Sarawak and British Borneo, and the hold from 20 May: Burma 1 American cell
    on seven, Borneo 124, 214 and 58 British on seeds 2, 4 and 38701;
  - with that land Japan owns too, and Burma's Americans sent home: none on eight; the armies go to the beachhead at
    Hong Kong (13 British and 5 American divisions on 1 January 1944 on the own seed, 23 British in June);
  - with Hong Kong's garrison taken: none on eight seeds, and no one at Hong Kong. But with nothing to fight in Borneo
    Japan's army there walks into Papua: 54 and 117 of Australia's cells on 1 November 1942 on the own seed and seed 1
    (17 on the others and before);
  - with Japan's front with Australia held from 9 March too: 17 on all six. The decision.
- **Decision** (the timeline's data, no rule of the sim).
  1. Hong Kong, 25 December 1941: the British, Indian and Canadian formations there are taken (`captured`), as its
     garrison was; Americans there go home. The boats bound for it turn back (R246c).
  2. The Indies, 9 March 1942: after the Dutch army is taken, the British, American, Australian and Indian formations in
     the ring go home, their men to the pool, their boats back; the stage takes all of Borneo with the Indies, `of` the
     Indies, Sarawak, the United Kingdom and Japan itself. Its ring is the Indies' without Mindanao.
  3. Burma, 20 May 1942: the Americans there go home with the British and the Indians.
  4. The Pacific's hold (Japan against the United States and the United Kingdom) from 20 May, the hour after Burma's,
     the last of Japan's conquests, and not from 22 July (it amends ADR-935). What the AI could take in those two months
     it keeps no more; Attu, Kiska and northern New Guinea are stages, whose days lift a hold in their area (ADR-974,
     ADR-975).
  5. Japan's front with Australia is held from 9 March 1942 (new): New Guinea by the timeline's stages, as its notes
     say.
  6. The maps of 1 November 1942, 5 June 1944 and 1 June 1945 have Hong Kong's three cells held by Japan: they had been
     passed over.
  7. The checker's rule `taken` (ADR-804): no land a stage of a war gave its taker in the hands of a foe of that war
     whose front with the taker is held, outside the days of a stage of that foe's side. It asks the stages alone, not
     the maps.
  8. What the mend changed for the worse is R248c, its own part and its own commit (ADR-1176's reasoning): Changsha.
- **Why home and not captured in the Indies.** The divisions there are the AI's: in history Britain and the United
  States had a few thousand men there, lost with Java. As at Dunkirk and in Burma, an army history never lost is not
  lost to the timeline. Hong Kong's was lost in fact.
- **Why no rule of the sim.** That a stage takes the army of every foe of its taker's on its land would decide at each
  of the 138 stages of the file, most of them drawn round a front that is fought (Stalingrad, Normandy); which armies
  were taken is the timeline's to say, as ADR-932 and ADR-968 have it.
- **Consequences.**
  - The course is R247's, hour for hour, to 25 December 1941.
  - The armies: ROADMAP R248a. In Normandy the British are more (17 formations for 8, 15 for 16, 29 for 13, 13 for 9 on
    15 September 1944 on 1938, 1, 37701, 4). A part of the American army goes to Chittagong (R253, ADR-1180).
  - The census (`.cache/r248/census8.py`, eight seeds, the samples of the stages' windows with both sides in a fight):
    of 24 large land fronts four change by more than a fifth: Changsha 72 to 23 (R248c), France freed 173 to 114 (the
    few Germans beaten sooner by more British), Lae, Salamaua and Buna 35 to 0 (taken in March and July 1942 without a
    fight in fact; Lae's of September 1943 is fought), northern Italy 83 to 62 (not read). The others are as before; at
    the hour itself 13.4 fronts of 23.6 are in a fight on the mean before and 10.9 of 23.5 now, 37701's 8 the lowest
    (the bar of 9 is the own seed's, ADR-976: 11).
- **Stands on** (ADR-803). ADR-934 (the records of December 1941) and ADR-935 (the Pacific's hold: its day moves, its
  sides and its end as they were): `trackLevers1938h` green before and after. ADR-949 (landings within an objective):
  `invasionBound1938`. ADR-971, ADR-972 (frozen fronts: the planner mans its own): the new hold is one, on a war in
  progress. ADR-974, 975, 977 (a stage's days): `trackFight1938h`, `trackBeside1938h`. ADR-1166, ADR-1168 (set down
  behind a line): `trackGuest1938h`, `trackLeft1938h`. ADR-1178 (boats turned back): `trackBoats1938h`. ADR-1179
  (partners; the stage's side by one record). All green before and after, in the whole unit suite.
- **Read.** `trackAsia1938h.test.ts`, 8 tests, all red on R247's timeline: the land, held by each of four allies in turn
  before each stage, Sarawak its own or annexed, against the map of 1 November 1942 (914 of 5,756 cells left before);
  the armies in fourteen places, and four beside them that stay; Hong Kong's garrison; Burma's Americans; five boats;
  the Pacific's hold (31 cells taken from a beachhead at Rangoon before); New Guinea's (11); the maps' Hong Kong. The
  checker's `taken` on R247's timeline to day 1,680, six seeds: the footholds on five and Burma's on one, Hong Kong's
  three cells on all, one or two of Canton's on all (China's, helped by Hong Kong's beachhead), and no other line; on
  the file none on eight seeds to 1991.

## ADR-1181 · 2026-11-28 · accepted · Suez, 1956: the ceasefire's land is the stages', and Britain and France leave the war with Port Said (R248b)

- **The case** (found by the checker rule R248 brings, `taken`; ROADMAP R248b). The timeline gives Israel the Sinai on 2
  November 1956 and Britain Port Said on the 6th, and holds the fronts from the ceasefire of the 7th (ADR-985). In the days
  between the fronts are the AI's: on each of eight seeds (1938, 1 to 5, 37701, 38701) Egypt's 4 formations walk back over 23
  of the Sinai's 194 cells (3 to 6 November) and both of Port Said's (the 6th). The hold then keeps them there, to 8 March
  1957 and to 22 December.
- **Decision** (the timeline's data, no rule).
  1. In the hour after the hold the rings of the two stages again, as `occupy` events without a note: the ceasefire's land is
     the stages', whatever Egypt took back, and its army on that land is set down behind its line (ADR-1166, R240). The hold
     begins at 00:00 as before.
  2. On 22 December, with the stage that gives Port Said back, Britain and France `leave` the war with Egypt.
- **Why the `leave`.** With the two stages alone, a boat under way for Port Said comes ashore there in January or February
  1957 on seeds 2 and 4: the ferry brings men to a front, and the front stood while Britain was at war. Their troops had
  left in fact, and their part of the war has nothing more to tell; Israel's ends on 8 March, as before.
- **Why not a hold from 2 November.** Port Said is landed at on the 6th, and a hold over the days before it would end the
  fighting a ceasefire ended in fact.
- **Consequences.** The course is the one before it to 7 November 1956 (the state's hash is another from the start: it has
  the timeline's). 1,210 events are 1,213; a save of the timeline before ends its track with a row, as always.
- **Stands on** (ADR-803). ADR-985 (Suez's days and its hold: as it says; Britain's and France's war ends with the last
  troops now and not with Israel's). ADR-1166 and R240 (who is set down behind a line): `trackGuest1938h`, `trackLeft1938h`
  green before and after. ADR-934 and ADR-1179 (war records; a `leave` takes the named nations out of theirs).
- **Read.** `trackSuez1938h.test.ts`: the events run on a world, Egypt having back 0, 23, 95 and all of the Sinai's cells in
  the hour before the ceasefire, its army on them; the leave, and the peace of 8 March. Both red on the timeline before.

## ADR-1180 · 2026-11-28 · the user's decision ("Let's do all three") · The armies of the West: idle in Normandy, unfed at the surrender, massed at held fronts: R253, R252 and R251 join Batch 61 before the critic run (rewritten after R248a)

- **The question.** Three things of the American and the British army that are left after R247 and R248, each read on
  six seeds (on R248a's course: R248c's is another from 8 June 1944, and was not read for these) and none of them its
  item's cause. Do their mends join Batch 61 before the critic run, or wait parked until after the release? Until the
  user says they are parked (ROADMAP.md's section of that name, no box).
- **R251: at the surrender the armies on an ally's ground march home unfed.** On 8 May 1945 Germany's wars end, and with
  them every side: what stands on an ally's ground is a stranger there at 00:00, without supply, and walks to its own
  zone. The Americans in Europe and North Africa, 8 May to 15 June 1945: 288k to 110k men on the own seed, and 206k to
  125k, 245k to 158k, 369k to 257k, 301k to 136k, 513k to 139k on seeds 1 to 5; the Soviets 1,060k to 937k on the own
  seed, 1,410k to 1,175k on seed 4. The rule is old and took the others' men before R247. The likely mend: the
  timeline's (a `withdraw` of each army on an ally's ground after that day's zones are drawn, its men to the pool, as
  they were sent home in fact), or the sim's (a march home over ground at peace is fed), which asks in every world.
- **R252: the American army of France stands idle in Normandy from September 1944 to May 1945**, fed (supply 1.00), none
  in a fight: 15 divisions on the own seed, 16 to 26 on the others, none east of 1.1° E to the end of April (seed 4's
  excepted). In Algeria stand 18 more on the own seed, 4 to 25 on the others, ferried there in 1943 for the Tunisian
  front. The likely mend, the timeline's: a `redeploy` of the American army to the West Wall in September 1944.
- **R253: the armies are shipped to fronts the timeline holds.** R248a took the pile out of Borneo, and a part of it
  moved: at Chittagong, before the Raj's line with Japan in Burma, held from 1942 to 1945, stand 22 of 118 American
  formations on the own seed on 1 January 1944 and 33 of 128 (347k men) on 1 June; 72 of 127 (814k) on seed 3 (28 on
  seed 4 before R248a, none on the own seed). All of them came by the ferry. British divisions are raised at Gibraltar
  and stay: 17 to 32 of 50 to 71 on 1 January 1945. It is the massing R248 was taken for, at a smaller front and without
  land taken, and the third front the pile has moved to as its place was taken from it (R246b's French Somaliland, R248a's
  Borneo and Burma). The likely mend, a rule of the sim while the timeline steers, for a frozen front alone
  (`frozenFront`, R66b: not the Phoney War's, which its armies must man): no shipping to it and no raising for it.
  ADR-1177 had it as "not advised": one rule instead of the cases one by one. Its cause is read from the code and not
  traced, and what it would cost and move is not known: its first step is a trace of the ferry's and the raising's choices.
- **Advised: R253 and R251 before the critic run, R253 first; R252 parked.** R253 is the case the player sees in 1944
  (a stack of three dozen American divisions by the Burmese border, in a fight with no one), and the last of R246's
  and R248's line. R248c, done since, stands on another course (its places are the timeline's own, ADR-1183), and
  waits for nothing. R253's proof is R248a's (the starts, the ten-year tests, the match, the census: some two hours of
  the machine) and, a rule of the sim, a rule of the checker. R251 by the timeline moves the course from 8 May 1945
  alone, and comes last. R252 asks for steering of its own, and R253 may move that army too.
- **Not advised here:** the sim's rule of a march home that is fed, which is every world's, its proof with it (the pin,
  the sweeps); an AI that brings an army home from a theatre with no foe.
- **Ruled** (the user, 2026-11-29: "Let's do all three"). R253, R252 and R251 are items of Batch 61, after R248c, in
  that order: R253 moves the course from 1942, R252 from September 1944 and R251 from 8 May 1945 alone, so each is
  proved on the course the one before it leaves. The batch closes after them, then the critic run and the release (the
  closing of ADR-1170, ADR-1175 and ADR-1177, amended). R249, R250, R244b and the full cure of the holds stay parked
  until after the release.

## ADR-1179 · 2026-11-28 · accepted · A war of the timeline's may be fought beside another: the two sides are partners, and in a stage each is its own war's (R247)

- **The case** (found by R245's count; ADR-1175; ROADMAP R247). The United States' war with Germany (11 December 1941,
  ADR-934) and the Kingdom of Italy's (13 October 1943) are records of their own, since `join` refuses a nation at war with
  one of the other side. So `Wars.sameSide`, one side of one record, made the United States a stranger on France's ground
  and Italy's, as Italy on Britain's: no supply, no way over it, no base, and an idle formation there is sent home at 00:00.
  Read on six seeds to 1991 from the records (`.cache/r247/homes.ts`: a formation sent home, or put on a march home, from
  the ground of a nation with a foe of its own, the two not at war): the United States' alone; from France 19 (own seed),
  15, 17, 20, 15 and 15 from 15 to 25 September 1944, from Morocco 2 and 1 (seeds 2 and 4, 31 December 1942 and 1 January
  1943), from Italy 3, 6 and 2 (seeds 2 to 4, October 1943).
- **Which cure** (an A/B from one save of 14 September 1944, the own seed, `.cache/r247/ab.ts`; the American divisions of
  France, 19):
  - v1, a foe of both asked by the ground rule alone (`foreignTo`): they stand and starve, 105k men on 14 October, 21k on 1
    January 1945, none on 1 May.
  - v2, a foe of both asked by the ground, the supply and the retreat: they stand, fed (189k, supply 1.00).
  - v3, the records (a war fought beside another's side, `sameSide` of both): the same.
  - v4, v3 with a stage's questions by one war's record: the same; the cure.
- **Decision.**
  1. A `war` event may say `beside` [a, b]: a's side of it is fought beside b's side of b's war with the other side's
     leader (`War.beside`, saved by the war's side). The nations of sides so joined are partners (`Wars.sameSide`): ground,
     ways, supply, bases, fronts, the push and the defence of a cell. No pair more is at war. A `beside` whose nation has no
     such war at that hour joins nothing; that war over, so is the link.
  2. Two events have it: 11 December 1941 (the United States beside the United Kingdom, with France's there in it) and 13
     October 1943 (the Kingdom of Italy beside the United Kingdom). Not the Soviet Union's war and not China's: no formation
     of theirs is sent home so, and a link would open ground, ways and fronts between them that the replay does not have.
  3. In a stage the taker's side stays one war's record's (`Wars.inOneWar`): whose its land is, the ways opened to it,
     whether its taker is outnumbered, what an `occupy` has lost, and the land freed to an owner in its days (ADR-1049's
     clause). So ADR-974 (the user's), 975, 977 and 1174 say what they said.
- **Why the records and not v2.** A foe of both is asked by every world: in a free game two nations at war with a third, in
  no alliance and for no common cause, would stand, be fed and base on each other's ground, a rule with a proof of its own
  to make there (the pin, the sweeps). Whose war is fought beside whose is the timeline's to say, as its wars are; a world
  with no track has no link, and asks one `some` more when a war's record changes.
- **Why not a `join`** into France's war: Romania, Hungary and Bulgaria, at war with the United States, and Croatia would be
  at war with the United Kingdom too.
- **What the link decides** (counted by the call site on the final rule: `.cache/r247/sitecount.ts`, seeds 1938, 1, 2, 3 to
  4 September 1945, each hash equal to a plain run's on the seeds compared). Asked of a link: where planes base and fly, the
  ferry's and the landings' ports, the ground rule (35,255 times on the own seed), the sectors, a war theatre's output, the
  retreat (5), supply (108,160). Never: a push on a cell (`together` is not asked of one), the fall-back cell of a
  set-down; `World.standsFor` on 15 September 1944 alone (412, 144, 24 and 125 times). The defence of a cell is asked (916,
  203, 11,842 and 17,105 cell-hours) and no outcome differs. So no cell changes hands by the link on those seeds.
- **The linked nation's men push its partner's front** (ADR-1174's decision 2, the fight alone, is wider by it): beside a
  cell the taker's stage would take, an American formation pushes it as the taker's own and the land is the taker's still.
  The replay has no case of it; `trackBeside1938h.test.ts` has the taker's and the linked nation's, both.
- **Consequences.**
  - The course is R246b's, day for day, to 25 January 1943 on seeds 1938 and 1 and to 30 December 1942 on seed 2; the first
    that differs: American wings base in Lebanon (they based in Palestine), American divisions in Morocco fed (supply 0
    before). The pin of seed 99 is unchanged.
  - The American army stands in France to the surrender: idle, fed (R252), then it marches home and starves as the others'
    do (R251): both in ADR-1180. On seeds 3 and 4 22 and 12 American divisions stay in Algeria, ferried there in February
    to June 1943 for the Tunisian front (R252).
  - The checker has the rule, `home` (ADR-804): no land formation sent home, or set on a march home, from the ground of a
    nation at war with a foe of its own nation's, the two not at war, by the war records. On R246b's code it tells France's
    on all six seeds (day 2,449), Morocco's on two (1,825, 1,826) and Italy's on three (2,116, 2,126), and no other line.
- **Stands on** (ADR-803). ADR-50 (partners fight on each other's fronts: the link is such a partnership). ADR-934 (the
  records of December 1941: two records, as they are, now linked). ADR-973 (`fallBackCell` by `sameSide`: green before
  and after, asked of a link never). ADR-974 (the user's) and ADR-975, 977, 1174 (above): `trackFight1938h`,
  `trackBeside1938h` (27 tests, the linked record among their four), `trackLeft1938h`, `trackGuest1938h` green. ADR-1049
  and R82b (the land freed in a stage's days): `territory.test.ts` and the two mutants (`takerSide` by `sameSide`: 3 red;
  `freed` by `sameSide`: 1 red). ADR-1166 and ADR-1168 (where a formation stands on a held foe's land): as they are.
  ADR-1175 (the read of which cure: this one).
- **Read.** `trackOneSide1938h.test.ts`, 11 tests, all red on R246b's code and timeline: guests by land and overseas fed
  and left to stand, on swept records and two seeds, sent home when the wars are apart; partners, no new pair at war, save
  and load; a `beside` that names no war, and one whose war is over; the timeline's own two wars; the Americans in France,
  Morocco and Italy; a control at Stockholm, sent home still. `territory.test.ts`'s case of wars fought beside one another.

## ADR-1178 · 2026-11-28 · accepted · A `withdraw` turns back its nation's boats bound for the land it leaves (R246c)

- **The case** (found by R246b's read; ROADMAP R246c). A `withdraw` takes the land formations that stand in its ring, and
  left one aboard a transport bound for that land to sail on. It lands days after its army has surrendered, on a cell that
  is nobody's to defend, and what stands round the cell stands there for years. The replay's own case is Corregidor (6 May
  1942; seeds 2, 3, 37701 and 38701: the Americans have a third of the Philippines' stage to the hold of 22 July 1942 and
  on). The own seed has none, and with East Africa's army taken (R246b) it has Assab.
- **Decision.** The event turns them back. Each formation of its nation aboard with a landing on the ring's land loses that
  landing; its transports sail for the nearest port of its nation's that is not on that land, though the land be still its
  own in that hour (an `occupy` of the same hour comes after); it goes ashore where they stand next, as one thrown back
  from a beach does (PLAN 4.5b). Every `withdraw` does so, with or without `captured`: a nation that leaves a land sends
  nobody on to it. Boats of its own bound elsewhere, and other nations', sail on.
- **Why the event and not the landing.** The boats are not a landing the AI chose against the timeline (ADR-949 lets it land
  within an objective alone): they are the ferry, which brings men to a front of the nation's own, and the front ends while
  they are at sea. A hold between Italy and Britain from May 1941 (drafted, read on three seeds) leaves Assab and Berbera as
  they are, for a ferry's landing on its own ground is not a move against a foe. A rule that a landing takes no cell of a
  held foe's has no case: on eight seeds to September 1945 no voyage ends on a cell closed to it. A second `withdraw` some
  days on would take men on a date history does not have, and only those ashore by then. Taken at sea with the army they
  would be lost to a surrender they were never at.
- **Why no flag.** On every withdraw of the timeline the event says the same (an evacuation, a pocket, a surrender): the
  land is left. Of the 53, on eight seeds, it decides at one, on five of them.
- **Consequences.**
  - The own seed's course is R246a's, hash for hash. Seeds 4 and 5 have no boat to turn back. On 1, 2, 3, 37701 and 38701
    another course from 6 May 1942; the census, D-Day's bar and the checker hold (ROADMAP R246c).
  - On those five seeds the Philippines are Japan's whole. On four the divisions that turned back go to Burma, whose front
    is open to Americans until 22 July 1942, and stay: R248's ground, moved and not mended, and named there.
  - The checker has the rule, `boats` (ADR-804): no formation at sea in the hour of its nation's `withdraw` comes ashore
    from that voyage on the ring's land, read from the landings, the ring's land worked out apart from the track's.
- **Stands on** (ADR-803). ADR-932, ADR-933 and ADR-968 (`withdraw`, its pockets and its set-down): the formations standing
  there as before, `trackLevers1938h`, `trackLeft1938h` green before and after. R62i0's `fleets`: the transports gone with
  the fleet, the men aboard are lost with them, as before. ADR-1166 and SPEC §7.7 (one aboard is left): left where it is,
  its landing alone is ended. PLAN 4.5b (thrown back): the same way ashore, `landingRepulse1938` green before and after.
  ADR-949: the ferry as before. ADR-643 (a landing's target locked until ashore): left as it is, so its plan's other boats
  do not aim there afresh; `invasionBound1938`, `ferry1938`, `landing1938` green before and after. PLAN 7.35b4b (a transport
  group's home is its nation's ports): the same ports, without those on the land left.

## ADR-1177 · 2026-11-28 · the user's decision ("Yes, let's take R248 before critic run") · The American and British armies mass at a foothold the AI made in Asia in 1942: R248 joins Batch 61 before the critic run (rewritten after R246b)

- **The question.** ADR-1175 said it was not known where the armies go with R246's ring mended. Read after R246a, and again
  after R246b: out of the Arctic and out of East Africa, and to Borneo, a front history did not have. Does its mend join
  Batch 61 before the critic run, or wait parked until after the release? Until the user says it is parked (no box).
- **The case.** Landings the AI makes in Asia before the hold of the Pacific (22 July 1942), around Japan's stages of 9
  March and 6 May, stay for the hold's three years, and the planner masses the armies at the line. On the own seed the
  United States holds 953 cells of Borneo; on 1 January 1944 86 of 124 American formations (942k of 1,383k men) stand in
  Borneo, and 28 of 37 British (249k of 340k) there and at Hong Kong, none in a fight. Every one of eight seeds has such a
  foothold (387 to 967 cells of Borneo; Burma, 342, on seed 1).
- **It is R246's own.** On R245's course the own seed had none, its armies in the Arctic. R246a brought it (170 cells, 42 of
  122 American formations, 444k men; the British in French Somaliland); R246b, by which the British army is out of East
  Africa from May 1941 and goes to Asia in 1942, made it five times the land and twice the men. By ADR-1176's reasoning (a
  batch does not close on what its item changed for the worse) it would be R246's next part and need no asking. It is put to
  the user all the same: the cause is older than R246 (R245's course has it on four seeds of six, in the Philippines), this
  ADR had asked already, and it is one more full proof before the release.
- **What it costs the replay today.** The bars hold. The land held right falls to 95.0 % on 1 November 1942, 94.6 % on 5 June
  1944 and 93.5 % on 1 June 1945 (R245's course 96.9, 96.6, 96.5; bar 90). By the eye, a line of about a hundred formations
  across Borneo in 1944 (`docs/evidence/R246/borneo-1944-01-01-1500m-R246b.png`); in Britain 3 British formations on D-Day
  (13 after R246a) and no American.
- **Advised: take it, after R247.** The timeline's data again (the land at the hold's start as the map of 1 November 1942
  draws it, the formations on it withdrawn), about half a sitting with a full proof (40 minutes of the machine). It is what
  the user took R246 for, "the armies that the replay shows on the map in 1944". Parked, the release shows them in Borneo.
- **Not advised here:** an AI that brings an army home from a theatre with no foe, and a planner that does not mass at a
  front the timeline holds. Both are rules of the sim, next to the cure parked by ADR-1170; with them the cases would not
  arise one by one.
- **Not known yet.** Where the armies go after it: at home, or the next held front (New Guinea, India's border).
  Known since R248a: India's border before Burma (10 to 39 American formations on 1 January 1944, 22 to 72 on 1 June), New
  Guinea, the march to Alaska, Gibraltar: R253 (ADR-1180, ADR-1182).
- **Ruled** (the user, 2026-11-28: "Yes, let's take R248 before critic run"). R248 is an item of Batch 61, after R247. The
  batch closes after it, then the critic run and the release (the closing of ADR-1170 and ADR-1175, amended). R249, the full
  cure of the holds and R244b stay parked until after the release.

## ADR-1176 · 2026-11-28 · accepted · R246 in two parts: Svalbard's ring (R246a), and East Africa, where the British army now fights (R246b)

- **The case.** With Svalbard's ring mended (R246a) the British army is in East Africa from the summer of 1940. There the
  timeline takes land and no army (5 and 19 May 1941, ADR-932), and no hold keeps Italy and Britain apart before November
  1942: that was enough while the Empire's few divisions alone stood there (34 cells Italian on 1 December 1941 on five
  seeds of six) and is not now (1,046, 34, 1,844, 34, 1,518, 34 on seeds 1938 and 1 to 5). On the own seed, the one a
  player sees, Eritrea is Italy's to September 1943.
- **Decision.** Every bar of R246's AT holds and the ring is right, so it lands as R246a, with that figure named; East
  Africa is its own cause and its own commit, R246b, in Batch 61 straight after it. Not put to the user as a new item
  (ADR-1175's way): it is what this item's mend changed for the worse, and a batch does not close on that.
- **Stands on:** ADR-932 (Ethiopia, Eritrea and Somalia as it says), ADR-1175 (R246 and R247 the batch's last: R246b is
  R246's, R247 after it).

## ADR-1175 · 2026-11-28 · the user's decision ("Yes, take both") · Two defects of the replay found by R245's count join Batch 61 before the critic run (R246, R247)

- **The question.** ADR-1170 (the user's): Batch 61 closes after R244c, R242 and R245, then the critic run and the
  release. R245 is done, and reading its case found two defects of the replay that are not its own. Do they join Batch
  61, before the critic run, or wait parked until after the release? Until the user says they are parked (ROADMAP.md's
  section of that name, no box), and the standing ruling holds: the critic run is next.
- **R246: the armies in the Arctic.** The ring by which the Allies hold Svalbard and Jan Mayen from 10 June 1940 (and
  give it back on 8 May 1945) is a box from 70.5° N up, and it takes 116 cells of Norway's mainland too, the coast of
  Finnmark with the North Cape: a British–German land border, and the AI's armies go to it. On the yearly starts (the own
  seed; formations standing in the box of northern Norway, `.cache/r245/svalbard.ts`): British 19 of 19 at the start of
  1941, 47 of 48, 71 of 71, 90 of 90 (769k men, the whole army) and 93 of 100 in 1945; American 65 of 109 in 1943, 121
  of 127 in 1944 (1,352k of 1,392k) and 130 of 163 in 1945; German 37 of 223 in 1942, 37 of 79, 37 of 70 in 1944 (366k
  of 540k) and 38 of 66. In Western Europe, 10° W to 15° E, stood on 1 September 1944 120k Americans, 72k British and
  30k Germans. It has been so since R62g1 (e67087f0, 10 November 2026; ADR-931). Pictures of 1 January 1944 in
  `docs/evidence/R246/`: the stacks at Hammerfest; no army in Britain, France or the west of Germany.
- **R247: the American army leaves Europe in September 1944.** The 12 American divisions in France (120k men) are sent
  home overseas from 15 to 17 September as the ground becomes France's (`FormationSentHome`, set on the spawn point);
  from the 18th to 10 May 1945 no American formation stands in Western Europe. An idle formation on ground neither of
  its bloc, nor at war with it, nor of its side in one war's record (`foreignTo`, `Wars.sameSide`) is sent home at
  00:00. The United States' war with Germany (war 15) and France's (war 4) are two records, so the two are strangers to
  that rule, as they were to R245's. Six American formations went so from Italy's ground on 14 September 1943.
- **Advised: take both, R246 first.** They are what a player sees of the war in the West: the armies that the replay
  shows on the map in 1944 stand in Lapland. R246's mend is the ring of two events (an L that leaves the mainland
  out); R247's is a choice of rule or of record, its first read. Their cost: each moves the replay's course (R246 from
  June 1940, R247 from September 1943), so each takes a full proof, about a sitting each; D-Day's bars and the fronts'
  census will read differently with the armies back, and may ask for steering of their own. R247 after R246: with the
  Americans out of the Arctic more of them stand in France to be sent home. Parked, the release carries both, as every
  release since `release-2026-11-11` has carried R246's ring.
- **Not known yet.** Where the armies go with the ring mended (the same AI sends them to the next threatened border);
  whether R247's cure is the rules that ask `sameSide` (`foreignTo` and the land and supply rules beside it), or the
  timeline's records: a `war` event that says beside whom it is fought, so that the United States is of one side with
  the United Kingdom from 1941 and with France from November 1942 (no new pair at war); the United States joined into
  war 4 instead would put Romania, Hungary, Bulgaria and Croatia at war with the British too. Also seen and not read:
  225 American formations on British-held ground sent home on 27 and 28 July 1953.
- **Ruled** (the user, 2026-11-28: "Yes, take both"). R246 and R247 are items of Batch 61, after R245, R246 first. Batch
  61 closes after R247, then the critic run and the release (ADR-1170's closing, amended); what ADR-1170 parked (the full
  cure of the holds, R244b) stays parked until after the release.

## ADR-1174 · 2026-11-28 · accepted · In a stage's days a nation at war with the stage's foe in a war of its own fights it there beside the taker; the fight alone is open to it (R245)

- **The case** (found by R243's probe; ROADMAP R245). A stage's days lift the holds in its area for its taker's side
  and their foes (ADR-975), that side being the taker and the nations on its side of one war's record
  (`Wars.sameSide`). The United States' war with Germany (11 December 1941, ADR-934) is a record of its own, with
  neither France nor the United Kingdom in it: in the days of France's stage of 15 September 1944 (from the 8th) the
  rule let British formations in its area fight the Germans and not American ones. Read before R243: 33 formation-days
  of American formations on British-held ground in contact with German ones, and out of the fight.
- **Counted first** (`.cache/r245/count.ts`; HEAD, seeds 1938 and 1 to 5 to 1991; at each day's first hour every two
  land formations in contact in the area of a stage in its days, one of a nation at war with its taker, the other's
  nation not, that the timeline holds off from each other as they stand). In the days of an open stage: none, on any
  seed. R243 had closed the replay's case: the 12 American divisions in France stand on British-held ground to the
  15th, so they stand for the United Kingdom, which is of France's side; none stands on its own ground or France's in
  contact. What the count does find (110, 165, 186, 537, 271 and 127 formation-days) is all in the days of stages
  ADR-977 keeps shut and of the taker's own side: the rule's, not this item's. Not blind: the same count on the own
  seed with each pair asked by their two nations, as before R243 (`control.ts`), reads 27 formation-days, 17 of 8
  formations on British ground (9 to 15 September 1944, in the fight as they stand) and 10 in the window's first hour.
- So the hole is real and no formation of the replay is in it today. Put there by hand on 9 September 1944 on the own
  seed (`placed.ts`), an American division beside a German one in the area was in the fight 0 hours of 6 on France's
  cell, on a cell of its own and on Germany's, and 6 on a British one; with the rule 6 on each.
- **Decision.**
  1. `Track.fightOpen`: in a stage's days, in its area, the hold is lifted between a nation at war with its taker and
     one that fights it beside the taker (`besideTaker`): the taker, the nations of its side, and now a nation at war
     with that foe, in whatever war, and not with the taker. The item's bracket (`Wars.together`) is read so: by the
     letter it asks for one side of one record, which leaves out the United States and France, the item's own case.
  2. The fight alone. Land (`takeOpen`), plans and ways (`pairOpen`), whether the stage is open at all (`outnumbered`)
     and what an `occupy` has lost still ask the taker's side: the stage's land is its taker's side's (ADR-974, the
     user's), a way opened over land a nation can take none of is a march that waits, and whose men open a stage is
     ADR-977's.
  3. The ground a formation stands on is asked apart from the fight: `World.holdsGround` (`Track.groundOpen`), for the
     set-down of those left on a held foe's ground (R239, R243) and the checker's `left`, by the taker's side as before.
- **Why the third.** First built with one question for both, seeds 3 and 5 left HEAD's course on 10 September 1944: a
  Bulgarian division far behind the German line, on its way west as Germany's ally, Bulgaria at war with Germany from
  the 9th, stood in the area of France's stage. HEAD takes it off on its first morning, its 12,000 men back to the
  pool; so built it waited there five days without supply and lost 1,200 men, then was taken off (seed 3) or went on
  through France, starving (seed 5). A co-belligerent takes no land there and no way of its goes over it, so what it has on the
  foe's ground is cut off, not fighting for it.
- **Consequences.**
  - The replay's course is HEAD's, hash for hash on the six marked days of 1939 to 1991 on seeds 1938 and 1 to 5, and
    each first of January to 1 July 1945 on 37701 and 38701; the new clause, asked of every two formations near each
    other in every hour, opened none (`course.ts`, the rule with a counter). So the replay's ten-year figures and
    D-Day's bar on the three seeds are HEAD's (as ADR-1169's). The pin is unchanged: no hold, no question.
  - The checker has the rule, `stage` (ADR-804): a formation at two days' first hours running in contact with a foe of
    an open stage's taker, in its area and days, its own nation not at war with the taker, and out of the fight; the
    stages, their areas and whether one is shut worked out apart from the track's. With R239's combat (a formation held
    as its own nation is) and the side rule it tells the Americans of September 1944 on the own seed (day 2,442, France's
    stage) and nothing else to day 2,460; with R239's combat and this rule, nothing.
- **Found, filed apart:** why those 12 divisions are the last Americans in Western Europe, and where the rest of the
  armies stand (ADR-1175: R246, R247).
- **Stands on** (ADR-803). ADR-974 (the user's: before a stage, in its area alone, land to the taker's side alone and
  only of the stage's) and ADR-975, whose "taker's side" is widened for the fight: `trackFight1938h.test.ts` green
  before and after; here, held off before the days, after the stage and outside its area, green before and after; no
  land taken by the nation beside the taker. ADR-977 (a far outnumbered taker's stage stays shut): shut to it too,
  green before and after. ADR-1166 and ADR-1168 (R239, R243): `trackLeft1938h`, `trackGuest1938h` green before and
  after; the set-down on the foe's ground in the days and the area, green before and after, red with one question for
  both. ADR-934 (the records of December 1941): as they are.
- **Read.** `trackBeside1938h.test.ts`, 18 tests, 15 red before: Czechoslovakia at war with Poland in a record of its
  own (begun by it, by Poland, by Poland with an ally), Germany's stage of western Poland, the hour (the days' first,
  middle, last), the ground (its own, the taker's, the foe's), alone and beside a formation of the taker's, the foe's
  formation of a lower id and a higher, two seeds: in the fight each hour, with men lost, as the taker's own. One at
  war with the taker too is not let in, nor a fight with a foe of its own alone; a guest on the land of a nation beside
  the taker fights as that nation; a save in the days plays on as its run.

## ADR-1173 · 2026-11-28 · accepted · An advance cut away by an arrow of its nation it would cross is drawn as one with that arrow, its men in its width (R242)

- **The case** (found by R241's review; ROADMAP R242). Two arrows of a nation do not lie across each other (ADR-1074):
  the one of fewer men, laid after, stops `CROSS_GAP_PX` (4) before the side of the one it would cross
  (`cutAtCrossing`), and one left shorter than `ARROW_SHORTEST_PX` (10) is not drawn. An advance so cut was in no
  arrow, its men in no arrow's width: a push in view that the picture did not show. Read in the page on HEAD
  (`.cache/r242/count.spec.ts`: the advancing formations whose block stands 60 px or more inside the view, against
  the marches of the frame's bold arrows; the draw's layout run again on what the view draws from gave the page's
  arrows in every view): Germany on Poland in a free game (seed 1938) at hour 48, 1 of 6, 11, 11 and 22 at 600,
  1,000, 1,500 and 4,000 m/px, none at 300; at hour 96, none of 5 to 21 at 300 to 1,500 m/px and 5 of 37 at 4,000;
  the West on the replay's 14 May 1940, 11 of 82 at 400 m/px and 4, 2 and 4 of 131 at 1,000, 1,500 and 2,500, none
  at 60 and 150. Each was cut away so, each by one arrow; there was no other cause. The specs' sweeps on HEAD found
  more of the same: the West 18 of 135 at 5,000 m/px; a free game (seed 99, day 120) 1 of 52 at 2,500 and 4 of 64 at
  5,000; Germany on Poland 1 of 7 at 1,500 m/px at hour 24. (The item was read on R241's code: 1 of 31 at 400 m/px
  and 1, 6 and 2 of 60 at 1,000, 1,500 and 2,500, of 64 advances that day; HEAD has 135. Which commit since moved the
  replay's course was not read.)
- **Decision.**
  1. An advance's arrow cut so short (its outline under `ARROW_SHORTEST_PX`) is one with the arrow it would cross:
     the one whose crossing stops it shortest, the first laid where two stop it alike (`crossingCut`, its `by`). Its
     marches are that arrow's (`DrawnArrow.ids`), its men in that arrow's men and width. That arrow is drawn along
     its way as it was laid, not lengthened for its new width: a longer one could cross those laid after it.
  2. The arrows laid after it are cut before the width of the men together. Those laid between the two were cut
     before the width it had then and are not laid again: in the 22 views read (the three scenes and seed 99's, 60 to
     5,000 m/px) the most of their gap so taken is 0.21 px of the 4.
  3. A march behind the lines is never one arrow with an advance (ADR-1075), nor, cut away, with another behind the
     lines: it is drawn nowhere, as before. The bold are laid first (R96), so an advance is cut by advances alone.
  4. Whether it is cut away is by its whole width, as where it is cut (R106): the same arrows whoever is looked at.
- **Why.** In the 22 views read every one cut away stands within 10 px of the side of the arrow that cut it, or on
  it: its marker (34 px) lies over that arrow. Drawn in it, its men are in what the picture shows of the push there;
  the arrow is up to 2.1 px wider (one already at the most width, 22 px, not at all). Its own heading is not drawn,
  as it was not before: the 25 joins in those views turn 0° to 154° from the arrow they join, 19 of them 40° to 90°,
  two 0° and four 135° or more (the most, 13 German formations on the body of a German arrow in the West at 5,000
  m/px, heading back from it). A way of its own from beyond the arrow it would cross would start where none of its
  men stand; one across it is the web ADR-1074 ended.
- **Consequences.**
  - After, in the page on this code: on the three scenes and the free game of seed 99, at 60 to 5,000 m/px, with
    nothing looked at and with a nation looked at, every advancing formation in view is in a bold arrow, and every
    bold arrow's men and width are those of its formations together.
  - The arrows' ways, where any is cut, and which marches are advances are as they were. `ARROW_SHORTEST_PX` stands
    for an arrow nothing cut (its formation's marker covers it); no bold one is so short (`ARROW_LEAST_PX`) unless its
    way has no length, and none was seen on the scenes.
  - The frame budgets: `npm run bench -- G` PASS, T0 402.3 fps (budget 60), T2 151.2 (budget 30), draw cpu p50
    1.60 and 5.50 ms (6): as R241's 402 and 151. An arrow's outline is made again only when another joins it.
- **Read.** `moveArrows.test.ts`: six tests (which arrow a way is cut before, by its place among those given; one
  beside a wider one heading across it, drawn with it at the width of the two; with a nation looked at, the same
  arrows; an arrow laid after the joining cut before the joined width; a march behind the lines never joined; a seeded
  scatter at three zooms, every advance in one arrow of its nation, its men and width its marches', none across
  another), four red on HEAD's drawing and two green (which arrow, and a march behind the lines).
  `orderLines1938.spec.ts` (Germany on Poland at hours 6 to 96, 100 to 4,000 m/px, 1,000 and 300 added; red on HEAD
  at hour 24, 1,500 m/px) and `arrowReach1938h.spec.ts` (the West and seed 99 at 60 to 5,000 m/px, 1,500 added; red
  on HEAD in twelve places): every advancing formation in view in a bold arrow, its men in the width, by
  `tests/e2e/arrowsInView.ts`.

## ADR-1172 · 2026-11-28 · accepted · A march that comes to the foe's cell corner-wise is asked of the holder of the cell it comes from, where that holder is of its side (R244c)

- **The case** (found after R244a's push by its own probe, `.cache/r244a/leak.ts`). ADR-1171 asks whether a march may
  take the cell it presses on as the territory system takes a cell, of the holders of the cells beside it on the
  march's side; by its decision 3, where no cell of its side touches that cell ("a landing from the sea, a route that
  comes to it corner-wise"), of the march's own nation. A route steps 8-way (`findRoute`, no corner cut), so it may come
  to the foe's cell from a cell of its side that touches it at a corner alone. In the replay a Finnish division on
  German-held ground east of Leningrad, Germany's front with the Soviet Union held and Finland's free, was drawn
  advancing onto a Soviet cell across that held front from 1 August to 12 September 1944: 40 formation-days on the own
  seed, none of whose cells was taken within 30 days. The checker's `arrows` asked the same way and passed it over.
- **Decision.**
  1. Where no cell of the march's side touches the cell it presses on, it is asked of the holder of the cell its route
     comes to it from (`pressesAt` gives its `takes` the route's cell before the one pressed on), where that holder is
     of the march's side against the cell's holder (its own nation, or one it fights that holder beside:
     `Wars.together`): a guest's march that comes corner-wise from its host's land is asked as its host.
  2. Else of the march's own nation, as before (R235): from the foe's own land (a formation the front went past, a
     beachhead taken back) or another's, and for the cell a march stands on (`pressesAt`'s last branch, over the front:
     come from none).
  3. In the worker alone; the checker's `arrows` asks the same way, apart from it (the cell come from found in the route
     from the march's step on). The sim is not touched: the replay's course, its hashes and the pin are as before.
- **Why the cell come from.** Asked strictly as the territory system takes a cell, a cell touched at a corner alone is
  taken by none of the march's side today, and every march that comes to the foe corner-wise would be no advance, on
  a fought front too. The two cells between touch the cell come from and the cell pressed on, and are not of the
  march's side (one that was would touch the cell, and be asked by ADR-1171's decision 1): the foe's, or a third
  nation's. The foe's are taken for the holder of the cell come from, and the cell after them: the front moves and the
  march with it (`advancing1938h.test.ts`: at a corner of Poland's fought land the cell is taken for Poland within six
  holds' hours, a cell between first; at Czechoslovakia's held one it stays Germany's). So the march is asked as that
  holder takes the cells between. An advance is a march onto land it may take today, not one that will: on the own
  seed the 12 cells the Germans' new advances from Finnish ground pressed on (below) were taken by no one before
  Finland's armistice gave them back to it.
- **Consequences.**
  - The replay's own seed to 1991, both rules asked at each day's first hour (`.cache/r244c/diff.ts`): formation-days
    on an advance 19,242 → 19,222. No longer 40: the Finnish division on German ground (1 August to 12 September 1944),
    its cells taken within 7 and 30 days 0 and 0. Now 20: German formations on Finnish ground before the Soviet Union's,
    corner-wise from Finnish cells, 16 (27 August to 18 September 1944, Finland's front free and Germany's held): their
    12 cells the Soviet Union's until the first hour of the 19th, when Finland's armistice gave them back to it, their
    owner (`.cache/r244c/armistice.ts`), none taken by the fighting before; the British on Polish ground before
    Germany's, corner-wise from Polish cells, 4 (27 and 28 September 1939, Poland's front free and the United Kingdom's
    held; not taken: Poland was gone on the 29th), as R244a draws the British guests at that front in the 4-way. The
    course R244a's: the hashes on six marked days, 1939 to 1991, the same.
  - What decision 1 asks: of the advances by R244c whose cell no cell of their side touches, on the own seed to 1991,
    251 formation-days come from a cell of a nation of the march's side; from its own 1,612; from the foe's land 3,455
    and another foe's 495 (a march over the front counted there too: the cell drawn is its next, come to from the foe's
    it stands on); from a cell nobody holds, none (water is no step of a land route, and a landing comes ashore onto a
    cell it makes its nation's, PLAN 4.5b).
  - A free game has no hold: its advances the same (seed 99, days 120, 240 and 365: 94, 26 and 72, formation for
    formation and cell for cell).
  - In the page, 8 August 1944 (the 1944 start): the division no longer drawn advancing, two other Finnish marches
    still are; Finland's bold arrows 3 → 2 at 1,000 m/px, 1 → 0 at 400 and at 150 m/px; with Finland looked at its march
    is drawn faint, to its own side. Pictures in `docs/evidence/R244c/`.
- **Stands on** (ADR-803). ADR-1171 (R244a): its decision 3 amended, the route that comes corner-wise taken out of "its
  own nation"; R244a's six tests in `advancing1938h.test.ts` green before and after. ADR-1162 (R235): a march on the
  foe's land asked of its own nation as before (two tests, green before and after). ADR-1165 (R241): where an advance
  presses, by its route, unchanged (`moveArrows.test.ts` green before and after). ADR-1088 (R96, the user's rule: an
  arrow where a nation pushes through a front, none where none can): kept more closely. ADR-588 (a strait's shores are
  front neighbours): as before. PLAN 1.14 (a march waits before an enemy's cell until it is taken): the tests' corner
  cells as the territory system has them.
- **Read.** `advancing1938h.test.ts`, ten tests more on two seeds: a Polish division at a corner of Czechoslovakia's
  held land, Poland free, no advance; a Czechoslovak one at a corner of Poland's fought land, Czechoslovakia held off,
  an advance (the target 1 and 3 cells into Germany's land; the geometry asserted: the cell pressed on at a corner of
  the one come from, no Polish or Czechoslovak cell beside it); the hosts' own corner-wise marches as before; and as
  the territory system has it, the cell at Poland's corner taken for Poland (a cell between first), the one at
  Czechoslovakia's Germany's still, the Polish guest waiting before it. Each of the three corners the border has (none
  to the south-east). Six red before, both ways (on HEAD the frozen guest flagged and the fought one not). With no
  hold both guests corner-wise advances, and a march from deep in Germany's land asked of its own nation (free one,
  held off none): four tests green before and after. `moveArrows.test.ts`: what `takes` is asked with (the cell come
  from; for the cell a march stands on, none). The checker's `arrows` asked the same way: on R244a's worker (bundled
  with HEAD's `advancing.ts` and `advances.ts`) a line at the first hour of 1 August 1944, Finland's; on R244c's none,
  to day 2,480.

## ADR-1171 · 2026-11-28 · accepted · An advance presses on a cell the territory system may take: asked of the holders beside it on the march's side, not of the march's own nation (R244a)

- **The case** (found after R243; ADR-1170, the user's "Yes, do the arrows first"). A bold arrow is an advance, a march
  onto land it may take today, and ADR-1162 asked it by "the territory system's own question" (`World.holdsLand`, by
  cell). The worker asked it of the march's own nation (`holdsLand(nation, holder, cell)`); the territory system takes
  a cell for the holder of a cell beside it (`holdsLand(an, d, c)`, `territory.ts`), the men of the nations fighting
  beside that holder counted for it (PLAN 1.42b). For a guest the two differ. In the replay the Sudan's and Kenya's
  fronts with Italy are held to 13 May 1943 ("raids, not conquest"), and the divisions of the nations beside the
  British there, their own nations free against Italy, stood with marches onto Italy's land under bold arrows, on
  cells none of which could be taken: on the own seed to 9 February 1942, 3,568 formation-days at a day's first hour
  on R243's code (1,979 on R239's), every one flagged (`.cache/r243/arrows244.ts`).
- **Decision.**
  1. Whether a march may take the cell it presses on is asked as the territory system takes a cell (`advancing.ts`,
     `mayTake`): for the holder of a cell beside it (`frontNeighbours`: its 4-neighbours and a strait's other shores)
     that is at war with the cell's holder and not held off from it there (`World.holdsLand`, by cell: a stage's land
     in its days), the march's men counted for that holder: its own nation, or one it fights the cell's holder beside
     (`Wars.together`).
  2. So a guest's march on an ally's frozen front is no advance, its own nation free; and one on an ally's fought
     front is an advance, its own nation held off (a march under way from before the hold: R236 orders none across it).
  3. Where no cell of the march's side touches the cell it presses on (a landing from the sea, a route that comes to it
     corner-wise), it is asked of the march's own nation, as before (R235).
  4. In the worker alone. The sim is not touched: the replay's course, its hashes and the pin are as before. A free game
     has no hold, so every march that presses on an enemy's cell may take it, by either rule.
- **Consequences.**
  - The replay's own seed to 1991, both rules asked at each day's first hour (`.cache/r244a/diff.ts`): formation-days
    on an advance 26,468 → 19,242. No longer 7,302: East Africa 7,058 (South Africa's, the Raj's, the Belgian
    Congo's, Palestine's, Transjordan's and Southern Rhodesia's on the Sudan's and Kenya's land before Italy's, from
    August 1940 to November 1942, the Belgian Congo's to September 1943), Ceylon's on the Raj's land before Japan's
    124 (1942), Germany's on Finland's before the Soviet Union's 120 (the autumn of 1941, Finland's front held). Now
    76: Germany's on Finland's front from 21 June to 19 September 1944 55 (R243's guests, who fight there), the
    British on Poland's land in September 1939 11, and four more pairs of 5 days or fewer. The course is R243's (its
    hashes on six marked days, 1939 to 1991).
  - The checker on its six seeds to 1991: no line, no warning. A free game (seed 99, days 120, 240 and 365): the same
    94, 26 and 72 advances, formation for formation and cell for cell.
  - The worker's question over every formation (`.cache/r244a/time.ts`, both rules in one run): 0.103 → 0.116 ms on
    14 May 1940, 0.030 → 0.026 on 1 January 1941, 0.156 → 0.185 on 10 June 1944; asked once a snapshot, of the
    formations shown. `npm run bench -- G` PASS, T0 174.4 and T2 82.5 fps (the code before it, the same sitting, 172.7
    and 81.3).
- **Found after the push** (`.cache/r244a/leak.ts`, R244's marches on this code to October 1944): decision 3 asks a
  march that comes to the foe's cell corner-wise from its host's held land of its own nation, so Finland's divisions on
  German-held ground before the Soviet Union's are drawn advancing still, 34 formation-days from 1 August to 12
  September 1944 on the own seed; the checker's `arrows` asks the same way and passes them over. Filed: R244c.
- **Not changed.** The marches themselves (R244b): the guests still stand there with their orders; a nation looked at
  sees its own drawn faint, to its own side of the line (`ownSideLength`, R241; as read from the code, not looked at
  in the page). What an arrow is drawn from and to
  (R241, `pressesAt`), and which marches are asked (R96). The fight (R243, `World.standsFor`) and the take
  (`territorySystem`).
- **Stands on** (ADR-803). ADR-1088 (R96, the user's rule: an arrow where a nation pushes through a front, none where
  none can): kept, more closely. ADR-1162 (R235): its decision 1 asked as it says, by the territory system's own
  question, amended from the march's own nation to the holders beside the cell; its tests (`advancing1938h.test.ts`,
  the held front and the stage's days; `arrowsHeld1938h.spec.ts`) green before and after. ADR-1165 (R241: the cell an
  advance presses on, by its route): `moveArrows.test.ts` and `advancing1938h.test.ts`'s R241 case green before and
  after. ADR-588 (a strait's shores are front neighbours): the same neighbours as the territory system's. ADR-1168
  (R243): the sim's fight of a guest, untouched.
- **Read.** `advancing1938h.test.ts`, six tests more (two seeds, the target 1 and 3 cells into the foe's land; and with
  no hold), four red before: a Polish division on Czechoslovakia's land at its held front with Germany, Poland free,
  no advance (and, two holds' hours on, the cell Germany's still, the march waiting before it); a Czechoslovak division
  on Poland's land at its fought front, Czechoslovakia held off, an advance (the cell taken for Poland); the hosts' own
  marches as before; with no hold both guests advances, green before. The checker (`tests/helpers/historyTrack.ts`) a
  rule `arrows`: no formation flagged as an advance onto a cell that no holder beside it on its side may take, the
  timeline holding it; asked apart from the worker's own function. On R243's code it tells the own seed by day 1,020
  (Palestine's from day 958, Transjordan's, Southern Rhodesia's, the Belgian Congo's, South Africa's). And
  `arrowsHeld1938h.spec.ts` on 1 January 1941: at the Sudan's border with Libya and Kenya's with Somaliland, 6 marches
  of the guests, 6 drawn advancing before (4 bold arrows in view at each of four views), none after; pictures in
  `docs/evidence/R244a/`.

## ADR-1170 · 2026-11-28 · the user's decision ("Yes, do the arrows first") · R244 in two parts, its arrows (R244a) taken before R242; the full cure asked again and parked with R244b until after this batch's release

- **The case.** The user asked how R243 went and whether to extend it. Answered: R243 met every bar of its AT and is
  deployed, at what cost (ADR-1168); and, read after it (`.cache/r243/arrows244.ts`, its logs `arrows244.fin.log` and
  `arrows244.head.log`, each run's hash on 1 January 1941 that of its code's course), that every march R244 counts is
  flagged by the worker as an advance onto a cell no holder beside it may take: bold arrows standing for months at a
  few places on the Sudan's and Kenya's lines, the symptom of the user's first report (R235). The rule is R235's
  (`advancing.ts` asks `holdsLand` of the marcher's nation, the territory system of the holder of a cell beside the
  one taken); R243's course made it more often met (on the own seed to 9 February 1942, 1,979 formation-days on
  R239's code, 3,568 on R243's).
- **Put to the user:** write the arrows into R244 as its first part and take that before R242. Advised: the arrows
  yes (the worker's alone, as read: the replay's course and the pin stay); R244's marches not as a promised one-item
  fix (a way opens or shuts a nation's land whole, `passageOf`, and cannot shut one border and leave another open:
  ADR-1167's question of two cells; who orders the marches is not read); R245 a seam of its own, kept as filed.
- **Ruled** (the user, 2026-11-28: "Yes, do the arrows first"). R244 is split: R244a, the arrows, first of the open
  items; R244b, the marches, where R244 stood, after R242, as filed, with the two reads named.
- **Asked** (the user, in the same message: "Should we do the full cure?"). Answered at the end of R244a's sitting,
  the builder's advice: not now. R244a closed what a player saw in one attempt without touching the sim (but R244c,
  a corner of it, filed after its push). What is left of the holds asked by pair is in the sim, and each change there
  moves the replay's course and costs a full proof: R244b's marches stand at the frozen lines with no bold arrow, a
  frozen front as the timeline means it ("raids, not conquest"), and their way is the question of two cells; R245's
  American formations outside France's stage are some days of September 1944, not all counted. The full cure is
  several sittings and the replay proved again from 1938 (ADR-1167); it reaches the way-finding (`passageOf`'s masks by
  nation, kept by key), the planner, combat, territory, the set-downs and the stages; R243, forecast as one item, took
  three attempts and three full proofs and filed two items. It pays where more history is scripted (ADR-1167): the
  user's to say. Put as one choice: the cure parked with R244b until after this batch's release (R244b out of Batch
  61, so that it closes after R244c, R242 and R245), or the cure the next batch (R244b and R245 its first cases). Not
  known yet: who orders R244b's marches; R245's count.
- **The cure, ruled too** (the user, 2026-11-28: "Yes, park it"). The full cure is parked with R244b until after this
  batch's release, and asked again then; it is not made the next batch (the other choice). R245 stays in Batch 61, as
  advised. Batch 61 closes after R244c, R242 and R245, then the critic run and the release. How it is parked (the
  builder's): R244b as filed, without its box, and a line for the cure go to a section of ROADMAP.md of their own under
  the batches, "Parked until after Batch 61's release". Not a batch, it holds no open item: "continue" takes neither,
  and the critic, which waits until no batch has one (ADR-1039), does not wait on them. The section stays in
  ROADMAP.md at the release and is put to the user at the stop after the tag with what is next (PROMPT.md "Releases"
  step 5, ADR-1139).

## ADR-1169 · 2026-11-28 · accepted · An order given while the historical track runs ends it before it is judged, and is judged by the world the end sets free (R240)

- **The case** (found by R236's review). The first command applied while the track runs ends it in that hour (ADR-945),
  and an order (a march or a sailing, a wing's mission or rebase, a paradrop) counts as applied whether or not it is
  given: its "no" is a `MoveRejected` of its own. The order was judged first and the track ended after it, so it was
  judged by the world the track steers, by rules its own command was about to end. Since R236 the land of a foe whose
  front the track holds is closed to a nation's ways (ADR-1163, `passageOf`): a march across such a front was refused
  as `NoRoute` ("there is no way by land that keeps off the ground of nations outside its wars", which the held foe is
  not), the formation stood, the replay ended all the same, and the same order sent again was carried out. Before
  R236 it was given, and went as the free world has it.
- **Where it is met.** In the page a march, a wing's order and a paradrop are the played nation's (`Player.click`), and
  the taking of a nation is an intervention itself (`setPlayer`): the track has ended before such an order is judged.
  The case is a command sent while the track runs, by the sim's own API (`window.__warsim.sim.command`): the critic's
  probes and the tests, of each order kind, its nation named or not.
- **Decision.**
  1. An order's command ends the track once its own refusals are past (another nation's formation named, one on the
     retreat; a place that is no number or off the map refused before any kind) and before the order is judged
     (`applyCommand`'s `intervene`, given by `applyPendingCommands`). A command refused so ends nothing, as before.
  2. The order is judged by the world the end sets free: no hold (the march over the held foe's land is given, and
     waits at the front as in any war, PLAN 1.14), the occupations the track excused given back (ADR-1060: a march, a
     rebase or a paradrop onto that ground is refused at once), a war whose hold outlives the timeline at peace
     (ADR-1063: a march onto the former foe's land refused by that peace).
  3. Any other command ends the track once it is carried out, as before (a cell it changed stays as it made it,
     ADR-1060).
  4. The timeline's own orders (`redeploy`, ADR-931) are no intervention: they keep the holds and end nothing, refused
     across a held front as R236 made them.
- **Why the end first.** Not judged with the holds alone lifted and ended after: the end changes more than the holds,
  the ground it gives back (`returnHeld`) and the peace of a hold that outlives the timeline, and an order judged
  before them would be given onto ground that goes back to its owner in the same hour, and barred at its first step
  onto it. Not a refusal that names the hold and leaves the replay running (the AT's other way): every command is an
  intervention (ADR-945), an order refused across a third nation's land would end the replay while one refused across
  a hold did not, and the answer the timeline's `redeploy` counts its orders by would change with it.
- **Consequences.**
  - An order's rows in its hour: `TrackEnded` and the end's own (a peace, land given back), then the order's
    (`MoveRejected`, `FormationLanded`), then `CommandApplied`. Before, the order's came first.
  - The replay's course is the same: a run with no command never enters the change (`applyPendingCommands` returns at
    an empty queue) and the timeline's events call `applyCommand` with no `intervene`. On its own seed the same hash on
    1 January 1939, 1940 and 1941 by both codes (5a620a81, 151ef136, 1469d966), past 1940's `redeploy` events; its
    ten-year tests stand on that course and were not run again. A free game has no track: the pin of seed 99 unmoved.
  - The tick: nothing in its path changes (the replay's three years 1.38 and 1.37 ms, one run of each code on cores of
    its own, not a pair).
- **The decisions it stands on (ADR-803)**, each with its test green before and after: ADR-945, the end at the first
  intervention and a refused command none (`trackIntervention1938h.test.ts`, a march and a wing's mission added to its
  13 kinds: green before too, as an order counted as applied); ADR-1060, the occupations given back and a cell the
  command changed kept (`trackEndHeld1938h.test.ts`); ADR-1063 and ADR-1067, a held war at the end
  (`trackEndHolds1938h.test.ts`); ADR-924 and ADR-931, the runner and `redeploy` (the new test of a `redeploy` across a
  held front, and the replay's hash); ADR-1163, no way over a held foe's land (`heldFrontMarch1938h.test.ts`); ADR-173,
  no order on the retreat, and ADR-759, a player's march that meets the enemy (the new tests). It amends ADR-1163's
  decision 1 ("a God Mode order while the replay runs: that one with the reason of a way barred by nations outside the
  war, and it ends the replay as any command does") and ADR-945's rule (an order ends it before it is judged). SPEC
  §7.7 says so.
- **Read.** `trackOrder1938h.test.ts`, 15 tests, 13 red before. On two fronts (Germany on Poland, seed 1938; Japan on
  China, seed 5): a march onto the held foe's land 1, 3 and 8 cells past the front, 6 hours, 1, 2, 3 and 5 days in, of
  a formation standing and of one in the middle of a step, its nation named and not, by a tick and by `applyNow` (of
  the 120 a front, 84 and 108 with a formation to order; 6 of Germany's a player's march that met the enemy in its
  hour, given and told `Contact`); several marches in one hour; each kind of order refused for its own reason, after
  the end (across a nation outside the war `NoRoute`, the right reason there); the guards, ending nothing. On Germany
  and Poland: a march to its own land beyond the foe's, with a way round and with none; a `redeploy` refused, the track
  running on; a stage's days; a hold that outlives the timeline; ground given back (a march, a rebase to Warsaw's
  airbase, a paradrop on Poznań, each refused at once).
- **The checker (ADR-804).** The track's checker sends no command, so it cannot see the rule. The war-and-peace
  checker's lines of the world (`worldBreaks`: `held`, `realm`) are asked after the order in three of the tests: none,
  the track's own occupation read before it on ground given back and gone after.

## ADR-1168 · 2026-11-28 · accepted · In a fight a formation is held as its host is on its host's land; a cell taken under it, it is set down in that hour (R243, the rule the user chose: ADR-1167)

- **The case** (found by R239; ADR-1167, the user's "Yes try it"). A hold is between two nations wherever they stand
  (ADR-929). From 9 June 1944 the Soviet Union fights Finland with no hold and takes its land cell by cell; German and
  Romanian formations on that land are held off from the Soviet Union to May 1945, so they neither fought for the
  cell they stood on nor left it. R239's look set each down on Finland's next cell at the day's first hour, and that
  cell was taken by 08:00: a cell back each morning (29 set-downs of Germany's on the Soviet Union's ground, 5 of
  Romania's, 2 of Finland's the other way round in 1941; seven mornings running on seed 5).
- **Read first** (ADR-1167's "for the item").
  1. *Does a cell still change hands under a guest that defends it?* Yes. Territory asks by the cells' holders, and a
     guest's men count there for its host already, hold or none: the defence of a cell sums the pressure of its
     holder's bloc and of the nations on its side (`territory.ts`, `sameSide`), the attack that of the nations that
     fight the foe together (`together`). So the first of ADR-1167's two ways to finish the item ("the guest's men
     count for its host in territory") was the case before it. What a guest lacked was the fight.
  2. *What does a host's own formation do when its cell is taken?* It stays in the cell, in the fight, and the track
     does not touch it (a constructed world, `trackGuest1938h.test.ts`: a Polish formation on a Polish cell that
     Germany takes). ADR-1167's second way ("it retreats as its host's formations do") is, read so, "stays and
     fights": tried twice below, and not kept.
  3. *Is the ally's land alone enough?* No. With a guest held as its host only on its host's land, the history match
     and the own seed's checker pass and the replay keeps R239's course to 1 January 1940, but the hop stays: 26
     set-downs of Germany's on the Soviet Union's ground from 23 June 1944 (29). On the cell the foe has taken the
     ground is the foe's, no host is left to ask, and the pair's freeze is back, as ADR-1167 foresaw.
- **Decision.**
  1. `World.standsFor(n, cell, foe)`: the nation a land formation of `n` is taken for against `foe` where it stands:
     on the land of an ally in its war with that foe (`Wars.together`: on one side, both at war with the foe), that
     ally; else `n`.
  2. Combat's pairing asks the hold of the two stand-ins (`findBattles`; `World.holdsAt` of them, so a stage's days
     lift it as for any pair). Both ways: on an ally's fought front a formation fights, on an ally's frozen front it
     does not, its own nation's front free or not. Whether the two are at war is asked of their own nations.
  3. In the hour a cell is taken by fighting, each land formation standing on it that is held off there from the
     nation that took it is set down as the day's look sets down (R239's `setDownLeft`, called by the territory
     system with the hour's flips: `Track.groundTaken`): on the nearest land of its own or of an ally's in its war
     within `FALL_BACK_CELLS`, `SET_DOWN_PER_CELL` to a cell; with none in reach it is taken off, its men back to the
     pool. On a march or not (its march was over ground that is the foe's now). Not one on the retreat (it walks off
     that ground by itself; the day's look has it if it does not), nor one a `forces` event keeps for its stage.
  4. A guest so falls back with its host's line as the line is lost, and fights from its host's next cell.
  5. "Held off there" is asked by the formation's own cell (`World.holdsAt` of it), at a flip and at the day's look
     alike, and by the checker's `left`: a stage's days leave a formation where it stands only in the stage's area,
     where the hold is lifted. This amends ADR-1166's decision 3, which asked by the two nations (`holdsPlan`: "every
     one in the days of a stage between the two"). Found by the review before the push, on the code first committed:
     with a Soviet stage's days open a front away, German guests whose cell Finland lost stood on Soviet ground and
     did not fight, the set-down, the look and the checker all passing them over. Measured there
     (`.cache/r243/window.ts`, to 1991): 37 formation-days on the own seed and 81 on seed 5, seven mornings running at
     the most (25 August to 19 September 1944); 11 on seed 3.
- **Not changed: what still asks by the two nations.** Land (`holdsLand`: by the cells' holders, as before). Ways and
  the step R236 shuts (`passageOf`, `movementSystem`: a guest is routed by its own nation's holds, so it fights where
  it stands and does not lead an advance). The planner (`foesOf`, `sectorShape`: it sends guests to a partner's fought
  front already). The arrows (`advancing.ts`). Whom the day's look and the stages' own set-downs call held off
  (`setDownLeft`, `occupy`, `withdraw`: the two nations' hold, not the stand-ins'; a formation on a foe's ground
  stands for itself). A stage's sides (`Track.fightOpen`). And the fire within a battle: its sides are the
  formations at war with each other (`combatSystem`, by `atWar` alone, as before the holds), so two formations a
  hold keeps apart shoot each other only where each is in the battle by a fight of its own.
- **Three attempts at the cell lost under a guest**, each with its run (PROMPT's three).
  1. *It stays and fights, of its host's front while that host's land is the nearest behind it* (a formation on an
     enemy's ground, its own nation held off, taken for the holder of the land the look would set it down on, within
     40 cells; the look leaves it). In a constructed world it does as a host's own formation does. The replay's bars
     held (Paris Germany's from 13 June 1940, 861 French cells on 22 June, 10,040 Soviet cells after 1 December
     1941, the Soviet army 4,097k; the census's bars on three seeds) and the look's set-downs of Germany's on the
     Soviet Union's ground were 11, each on one day onto Germany's own land. But when the fight moved on the guest
     stood behind the foe's line with its march waiting (PLAN 1.14: before each of that foe's cells): a bar drawn for
     this attempt ("not a week on that ground in no fight") told a German formation on seeds 3 and 5, Finland's line
     up to 22 cells behind it (seed 3: 215 formation-days there in a fight, 208 in none).
  2. *The same, with its host's land beside it* (one cell: the cells of a foe's that a holder contests are those that
     touch its land). The same bar told a German formation on the own seed and on seeds 2 and 3 within 2,500 days: a
     week in no fight on a lost cell at the line. R239's own log had it (`second.ger.log`: formation 896 "waits"):
     the planner gives such a formation a march, a way from closed ground walks over that ground, and its next step
     is a cell of the foe's. It does not step back by itself.
  3. *Set down in the hour the cell falls* (decision 3). A formation held off there is then not on the foe's ground
     after the hour it was taken, whatever the pace of the front (but one on the retreat, or kept for its stage); the
     bar of attempts 1 and 2 has nothing to count, and `left` is held to its first and stricter wording again
     (below). Its first proof was clean on six seeds and still wrong: decision 5.
- **What it costs.** A guest does not do as its host's own formation does on a lost cell (that one stays and fights
  on): it is moved a cell back with the line, and its fight for that cell ends with the cell. And the other way of
  decision 2 freezes armies that fought: South Africa's, Southern Rhodesia's, the Belgian Congo's, Palestine's and
  Transjordan's formations on Kenya's and the Sudan's held fronts no longer fight Italy there from 1940 to 1942, as
  those fronts' own formations do not (the hold names the Sudan and Kenya alone); their marches wait at those lines
  as before, more of them now (R244).
- **Consequences** (on the code as committed).
  - The hop, by the track's set-downs on the replay's own seed to 1991 (`TRACK_PROBE.onLeft`, told apart by cause):
    of Germany's on the Soviet Union's ground the day's look makes 1 (29), on 23 August 1944, onto Germany's own
    land; of Romania's and Finland's none (5 and 2). In the hour a cell fell 113, all of them German formations on
    Finland's front (five formations, on 39 days from 21 June to 18 September 1944), each onto Finland's land: the
    guests falling back with that line. No other pair has one in 54 years.
  - The checker on six seeds, `left` at its first wording and by the cell: no line on the own seed, no warning on
    seeds 1 to 5 (R239: one on seed 5, and its first wording told the own seed on three days and seeds 2, 3 and 5).
    The formations decision 5 was found by (`.cache/r243/window.ts`): none on the own seed (37), 2 formation-days on
    seed 3 and 3 on seed 5 (11 and 81), each one morning: found, and set down in the next hour.
  - The replay's course is R239's on 1 January 1940 and another on 1 January 1941 (the first contact the probe
    reads with two answers is of 20 September 1940, on the Sudan's front); decision 3 first acts on 21 June 1944.
  - Inside its bars (`historyMatch1938h`, against R239's run): Paris Germany's from 14 June 1940 and 766 French cells
    on 22 June, both as before; 10,249 Soviet cells the Axis's after 1 December 1941 (9,401; the bar 6,000); the
    Soviet army of 1 November 1942 4,006k (4,365k; the bar 2,000k). Of its 44 map lines 40 are the same and four of
    control move: 1 June 1941 right 96.3 → 96.4 %; 1 December 1941 right 95.5 → 96.4 % and astray 0.35 → 0.48 %
    (the bars 90 and 1); 1 November 1942 right 96.3 → 96.9 %; 5 June 1944 astray 0.33 → 0.32 %. The China front
    (`chinaFront1938h`) is as before; of the ten free worlds' days to a first war one moves (11 for 15).
  - The fronts' census (`tools/diag/trackFronts.ts`, 1942 to mid-1945). On the own seed: of the large land fronts
    both sides near at 18 of 23 (20 of 25; ADR-969's bar two thirds); both engaged at the stage's hour at 12 (11;
    R66d's bar 9); the Sixth Army near Stalingrad's stage, 14 formations and 161k (R76d); Uranus engaged at its
    hour, 15 Soviet and 6 Axis formations (15 and 22); D-Day both engaged in 174 of its 200 samples (101; R77's bar a
    third). On 37701: both near 20 of 23, both engaged 12, Uranus 76 and 12, D-Day 133 of 200. On 38701: both near 19
    of 24, both engaged 12, Uranus 17 and 6, D-Day 126 of 200.
  - Where the two answers differ (`.cache/r243/reach.ts`: pairs in contact at a day's first hour, the hold asked of
    the nations and of the stand-ins, the own seed to 1991). On R239's course 378 formation-days, 72 where a guest
    would now fight and 306 where it would not. On R243's own course 1,808: 43 where it fights (the United States'
    on British-held ground against Germany in September 1944, 27; Germany's on Finland's against the Soviet Union,
    16) and 1,765 where it does not (the five nations' on Kenya's and the Sudan's fronts, 1,739; Finland's on
    Germany's front in September 1944, 14; Romania's, Germany's and Hungary's on Finland's in the autumn of 1941,
    12).
  - The tick, by pairs run at once on cores of their own, the masks then swapped: the replay's first eight years
    1.90 → 1.79 ms (1.97 and 1.84 against 1.75 and 1.83): the course's. The set-down of a flip itself is not
    measurable: on one course (the replay to 1944, the same hash with it and without) the territory system reads
    0.298 ms a tick either way by `--profile` (0.2980 without it, 0.2985 with), inside what untouched systems differ
    by. (A second pair, 0.2967 and 0.3003, was of a build with a pre-filter by nation, written for this and taken
    out again: nothing to gain.) A free game has no track: seed 99 over three years ends on the same hash by both (32ec3f7f)
    at the same tick (1.95 and 1.73 against 1.94 and 1.74 ms, by core), and the pin is unmoved.
  - The replay in the page, its five browser specs by hand (`arrowsHeld1938h`, `arrowReach1938h`, `replayYear1938h`,
    `scenario1938h`, `trackView1938h`): 15 of 15, their prints of 1939 and 1940 as before (the same course).
- **Stands on** (ADR-803). ADR-929, amended ("no pairing in combat" between the two sides of a hold: now by where
  the two stand; its bars `chinaFront1938h`, green before and after, their figures the same). ADR-1166, extended (its
  set-down asked in the hour of a flip too) and its decision 3 amended (a stage's days by the cell);
  `trackLeft1938h.test.ts`, seven tests green before and after, its formation left in a stage's days stands in the
  stage's area. ADR-974 to ADR-977 (a stage's days: `trackFight1938h.test.ts`, `trackTold1938h.test.ts`, green before
  and after; `trackGuest1938h` holds a guest to its host's days, and leaves one whose cell is taken in a stage's days
  where it stands). ADR-968 and ADR-973 (the set-down's reach, its two to a cell, an ally's land:
  `trackLevers1938h.test.ts`). ADR-1163 (no way over a held foe's land: `heldFrontMarch1938h.test.ts`, untouched).
  I4 on a world with a track (R237, R238: `trackAsked1938h.test.ts`, `World.holdsHere` asked after every tick beside
  the old questions; the set-down of a flip comes after the hour's fight and keeps the hour's list of open stages).
  R72c (the pairing's cache by nation pair: kept, the stand-in's answer not written into it). The pin of seed 99: a
  world with no track takes the path it took.
- **Read.** `trackGuest1938h.test.ts`, 36 tests on two seeds, 34 red before. Of decision 2, nineteen, eighteen red
  before: a guest on its host's fought front, its own nation held off, fights (the foe on its own land or on the
  host's; the guest alone or beside a host's formation), and on its host's frozen front does not, its own nation
  free (the same four); in a stage's days on a frozen front it fights as its host does, and not before them; a
  puppet host named by the hold alone (the Burma front's shape); on its own land either way (green before). Of
  decisions 3 and 5, seventeen, sixteen red without them: the cell taken under a guest at three hours of the day,
  alone or beside a host's formation (it fought for the cell; in the hour it falls it stands on its host's land a
  cell back, told once; the host's formation is where it was; the foe come on to the cell, it fights again); the
  line driven back twelve cells in eight days under an idle guest (at no hour's end is it on the foe's ground, no
  day's first hour finds it there); three guests on a cell (two to a cell at the most); with no land of its side in
  reach, taken off in that hour, its men in the pool (a one-cell exclave); a stage's days open elsewhere between
  the two nations (set down in the hour the cell falls, and at the day's first hour: red by the two nations,
  decision 5); left alone in that hour (green before): a host's own formation, one on the retreat (the day's look
  has it), one in the area of a stage in its days. The checker (`tests/helpers/historyTrack.ts`): `left` is its
  first wording again, a formation found on a held foe's ground at two days' first hours running in whatever cells
  (R239 narrowed it to one cell, and a week in any, because of these very guests: ADR-1166), and asks a stage's days
  by the cell (decision 5); a rule `guest`: a formation that stands for another nation is not found two mornings
  running out of a fight that nation fights there, nor in one it is held off from. On R239's combat `guest` tells
  both within 2,500 days of the own seed (South Africa's, Southern Rhodesia's, Palestine's, Transjordan's and the
  Belgian Congo's on Kenya's and the Sudan's held fronts in 1940 and 1941, fighting; Finland's on Germany's front in
  October 1941, the United States' on British-held ground in September 1944, standing).
- **Filed** (found by the item's probe of where the two answers differ, `.cache/r243/reach.ts`): R244, a march of a
  nation free against a foe that waits on an ally's frozen line (`stand` asks by the two nations and does not see
  it; R243 raises its days); R245, a stage's days open to one war's side alone (the Americans outside France's stage
  of 15 September 1944).

## ADR-1167 · 2026-11-27 · the user's decision ("Yes try it") · R243 by a freeze that follows the ground under a guest; the full cure of the holds not taken now

- **The case.** After R239 the user stopped the loop and asked why each item finds new ones. One report of the
  arrows (R235) had become nine items (R235 to R243), six of them done. Answered: (1) one root: the replay freezes
  fronts between pairs of nations (`hold`), and the rules of marching, planning and arrows were written for fronts
  that move, so whatever waits for a front to move waits for ever at a frozen one (R236, R239, R243, and the arrows
  that drew them); (2) each fix adds a rule to a checker that replays 1938 to 1991 on six seeds, and finds what was
  there before (the 330 American formations of 1972; R237); of the nine only R240 was caused by a fix; (3) every
  cause found is filed, three of the open items by the reviews before a push; (4) the first report was misread
  (stuck marches, for the arrows' length at a far zoom: R241), and four items came of that. The sizes fall: about
  150 marches stuck on a day (R236), 75,055 formation-days now 121 (R239), one formation for a week on one seed of
  six (R243), 1 to 6 arrows of 60 (R242).
- **The cure, as explained to the user.** The timeline's 81 holds name nations and dates and no place; four
  questions are asked of them (`World.holds`, `holdsAt`, `holdsLand`, `holdsPlan`) in about a dozen places (combat,
  territory, movement, the operational AI, the arrows). The full cure: a freeze is the closed border between the
  land two sides hold. One question, of two cells: is the border between them closed (no shot, step, way, plan or
  cell across it); nobody stands on its far side, seen to when a border closes or an event moves it; where a
  formation stands decides, not whose it is. Its cost: the replay proved again from 1938 (every bar, six seeds),
  several sittings, and the corner cases of a new course; it does not touch R240 or R242.
- **Put to the user:** the small version, on R243 alone: a formation on the land of an ally takes that ally's front.
  Said to be probably one item, and untried.
- **Ruled** (the user, 2026-11-27: "Yes try it", and to set it up for a later "continue"). R243 is done by the
  small version. The full cure is not taken now; it is the user's to raise again (it pays where more history is
  scripted).
- **The order, ruled too** (the user, 2026-11-27, asked whether "continue" starts with R243: "Yes, R243 first").
  R243 stands first of the open items in ROADMAP. The builder had put it there so that "continue" takes it, and
  before that had advised R240 first, the one a player can meet.
- **Not ruled.** Which of R240 and R242 are still fixed: asked ("R240 only" or "all three"), not answered. Both stay
  open as filed, after R243.
- **For the item** (read from the code on R239; to settle there, not decided here):
  1. First to read: whether a cell still changes hands under a formation that defends it. Territory asks by the
     cells' holders (3 below), so the cell may go to the Soviet Union whatever the guest does. The ground under the
     guest is then the foe's, no host is left to judge it by, the pair's freeze holds again, and the next morning's
     look sets it down: the hop goes on. Opening combat alone would then miss the AT, and the item has a second
     part: the guest's men count for its host in territory, or it retreats as its host's formations do.
  2. Combat asks by the two formations' nations and has both cells (`combat.ts`: `world.holds(ma, mb)`, then
     `holdsAt(ma, mb, cellOf(a), cellOf(b))`): there a guest can be judged as its host, the holder of the cell it
     stands on, where that holder is on its side of the war.
  3. Territory asks by the holders of the two cells already (`territory.ts`: `holdsLand(an, d, c)` with `an` the
     neighbouring cell's holder): the Soviet Union takes Finland's cells whoever stands on them. Whether a guest's
     men count for its host there is to read.
  4. Planning and ways ask by the pair (`foesOf`, `frozenFront`, `passageOf`: `holdsPlan`). Whether a guest plans
     and marches as its host does, or only fights where it stands, is the item's choice; the least change is the
     second.
  5. R239's look (`setDownLeft`) and the checker's `left` and `stand` call a formation held by the pair
     (`holdsPlan`): a guest that may now fight where it stands is not left behind a line, and must not be set down
     out of its fight.
  6. The other way round holds too: a formation on an ally's frozen front is frozen there though its own nation's
     front is free. A hold covers a side's puppets by their overlord (`Track.held`); the holds with `air` (R74h)
     are not this item's.
- **If it misses a bar:** a BLOCKERS entry, and the choice goes back to the user (park R243, or the full cure).

## ADR-1166 · 2026-11-27 · accepted · A formation the timeline leaves on a held foe's ground is set down behind the line at the day's first hour (R239)

- **The case** (found by R236: ADR-1163's decision 4, ADR-1164). Across a front the track holds nobody fights on land
  and no land is taken (ADR-929), and a march waits before each cell an enemy holds (PLAN 1.14). A formation on the
  held foe's own ground may walk on it (ADR-149), but each step to that foe's next cell waits for a front no one
  moves: it stood with its order until the hold ended, or starved first. An `occupy` and a `withdraw` set down the
  formations their own stage cuts off (R66c, ADR-968, ADR-973). Nothing did for the rest.
- **Each pair's cause, read from a run** (the replay's own seed on R241's code to 1991, asked at every day's first
  hour: 539 episodes of 447 formations, 75,055 formation-days, 68,628 of them waiting on a march and 6,393 with no
  order). By how the first day found each:
  - The ground changed under it, 366 episodes and 70,999 days. A `transfer` sets no formation down: the Easter
    Offensive of 1 April 1972 under 330 American formations (68,179 days: 157 gone before the armistice of January
    1973, 173 there until it), 3 South Korean, 3 of the Philippines and 1 of French Indochina; Poland's partition of
    28 September 1939 under 7 British divisions (494 days, all gone by 20 January 1940); France freed on 15
    September 1944 under 6 German; the NPFL's Liberia of 9 September 1990 under 2 Liberian; the Sinai of 8 June 1967
    under 5 Egyptian; Manchukuo's land become China's under 6 Japanese. And an ally's land become the held foe's:
    Finland's under 2 Hungarian (1944), Romania's under 1 German.
  - The hold closed over it on ground already the foe's (a stage's days over, a hold declared), 99 episodes and
    3,439 days: 61 Soviet on Germany's from 2 December 1941 (1,939 days) and 16 German on the Soviet Union's; 11 of
    Ceylon's and 2 Australian on Japan's from 23 July 1942; 6 Hungarian and 1 Slovak on the Soviet Union's in the
    autumn of 1944; 1 British on Germany's; 1 Japanese on the United States'.
  - New there, 30 episodes and 330 days: Soviet formations arrived on land Germany had taken.
  - War come to it where it stood, 5 episodes and 128 days: 4 Italian on Germany's ground from 14 October 1943 (the
    Kingdom's war on Germany of the 13th), 1 Hungarian on Romania's.
  - Walked onto it, 39 episodes and 159 days: 30 of them a day's coming and going (Japan's 18 on China's, China's 4
    on Japan's, the Soviet Union's 3 on Finland's); the rest ground entered in a stage's days that then closed (2
    German on France's 60 days, 4 Soviet on Germany's 48, 2 Sudanese on the SPLA's 11, 1 Khmer Rouge on Cambodia's
    10).
- **Decision.**
  1. At a day's first hour, after the hour's events, the track looks at every land formation not aboard. One that
     stands with no march, or waits on a march before an enemy's cell (`waitsForFront`), on the ground of a nation
     its own is at war with and holds a front with, no stage's days open between the two (`World.holdsPlan`), is set
     down as a stage's cut-off formations are (`setDownBehind`, R66c): on the nearest land of its own or of an
     ally's in its war within `FALL_BACK_CELLS` (40) over land, `SET_DOWN_PER_CELL` (2) of a day's to a cell, its
     march and its order ended.
  2. With no such land in reach it is taken off, its men back to its nation's pool, as a `withdraw`'s with none in
     reach (ADR-968). A hero stays where it is.
  3. Left where they are: a formation on a march that does not wait (it goes by itself: a step taken back, a way
     off that ground), one a `forces` event keeps for its stage (`kept`, ADR-976), and every one in the days of a
     stage between the two nations (they may be fighting for that land, ADR-974).
  4. One rule for every cause, asked once a day: no set-down written into `transfer`, `hold`, `war` and each other
     event that can leave a formation there.
  5. The look asks for the hour's open stages before the hour's systems do, so the track forgets the list after it
     (`eventApplied`; R237, R238): the systems make their own, as on a day when nothing is found.
  6. This replaces ADR-1163's decision 4 ("left as it was"); its decisions 1 to 3 stand. The checker's `stand` loses
     the exception ADR-1164 names, and has a rule `left` beside it (below).
- **Why set down, where ADR-1164 named a walk out too.** A walk out is a march across the held foe's ground, and it
  waits before each of that foe's cells (PLAN 1.14): it would need the march home's leave to cross them (ADR-222),
  given to every formation behind a held line for as many days as its way is long, through an army it may not
  fight. And 21 formations of the run have no land of their side within 40 cells to walk to (10 British in Poland,
  6 Italian on Germany's ground). The set-down is the rule the same case has at a stage (ADR-968, the user's
  decision), with its reach, its two to a cell and its tests.
- **Why the pool, with no land in reach.** A `withdraw` returns the men of a formation it cannot set down (ADR-968).
  Before this rule those formations were lost where they stood: of the 8 British episodes every one ended with its
  formation gone, of the 4 Italian 2.
- **Consequences.**
  - The same run with the rule: 102 episodes of 80 formations, 121 formation-days, the longest 5 (300 before). Set
    down 195 and taken off 21 to 1991: the United States' on the National Liberation Front's ground 74 and none; the
    Soviet Union's on Germany's 43 and none; Germany's on the Soviet Union's 29 and none; the United Kingdom's on
    Germany's 5 and 10; Germany's on France's 8 and 2; Pakistan's on Bangladesh's 8 and none; Italy's on Germany's
    none and 6; fourteen pairs more of 1 to 5, Hungary's on the Soviet Union's and Japan's on China's with 3 taken
    off between them.
  - What is left, 121 formation-days. Each formation found is there for one read (the look comes in the tick after
    it). And guests on a front fought beside them are found again. From 9 June 1944 the Soviet Union fights Finland
    with no hold between them (the Finnish front's ends that day) and takes its land cell by cell; German and
    Romanian formations on that land are held off from the Soviet Union (the Eastern Front's hold, to May 1945), so
    they neither fight for the cell nor leave it. The track sets such a guest down on Finland's next cell at the
    day's first hour, and that cell is taken by 08:00 the same day: a cell further back each day, five days running
    at the most on the own seed (a Finnish formation the same on Germany's land in November 1941), seven on seed 5
    (a Romanian, to 22 August 1944). Not this rule's to mend: ROADMAP R243.
  - The replay's course is the same to 28 September 1939 (the partition, the British divisions) and another from 1
    October. The look alone, setting nothing down, leaves the course as it was on 19 marked days to 30 December 1991.
  - Inside its bars (`historyMatch1938h`, against the same run on R236's code; R241 changed no rule of the sim):
    Paris Germany's from 14 June 1940 (10 June; the bar the 22nd); 766 French cells Germany's on 22 June (1,009; the
    bar 500); 9,401 Soviet cells the Axis's after 1 December 1941 (11,020; the bar 6,000); the Soviet army of 1
    November 1942 4,365k (4,005k; the bar 2,000k). Of its 44 map lines 39 are the same and five of control move: on
    1 December 1941 right 96.1 → 95.5 % (the bar 90) and astray 0.61 → 0.35 % (the bar 1); on the other four right
    rises by 0.2 to 1.8 points (1 June 1945: 94.7 → 96.5 %). The China front (`chinaFront1938h`) and the ten free
    worlds' days to a first war are as before.
  - The checker (`tests/helpers/historyTrack.ts`, every day of the replay to 1991). `stand` judges a march waiting a
    week at a held front from whatever ground it stands on (its exception counted 60,578 formation-days of the
    United States' alone). `left` has two bars: no land formation stands, or waits on a march, in one cell of a held
    foe's ground at two days' first hours running (the look did not take it); and none is found on that foe's ground
    at seven days' first hours running, in whatever cells (set down each day and overrun again: the item's AT, for
    a formation with no march too). On the own seed no line; on seeds 1 to 4 no warning; on seed 5 one, the
    Romanian guest above (R243). With the look switched off (`TRACK_PROBE.leftOff`) the first 790 days tell both
    rules, of the British by the Corridor (`left` on day 636, `stand` on day 641). How `left` came to its bars: it
    was first "two days running on that ground" in any cell, and told the guests on the own seed (days 1417, 2421
    and 2425) and on seeds 2, 3 and 5; narrowed to one cell, since what the rule promises is that a formation found
    is set down that hour, it told nothing; the week in any cells was added before the push, so that a formation
    set down and overrun day after day is still told.
  - The fronts' census (`tools/diag/trackFronts.ts`, 1942 to mid-1945), the bars of the items it was made for. On
    the own seed: of the large land fronts both sides near at 20 of 25 (21 of 24; ADR-969's bar two thirds); both
    engaged at the stage's hour at 11 (14; R66d's bar 9); the Sixth Army near Stalingrad's stage, 14 formations and
    161k (R76d); Uranus engaged at its hour, 15 Soviet and 22 Axis formations (62 and 6); D-Day both engaged in 101
    of its 200 samples (81; R77's bar a third). On the two other seeds those items name, with the rule: 37701 both
    near 21 of 24, both engaged 11, Uranus 4 and 4, D-Day 99 of 200; 38701 both near 18 of 24, both engaged 11,
    Uranus 26 and 13, D-Day 91 of 200.
  - The tick, by pairs run at once on cores of their own, the masks then swapped: the replay's first eight years
    1.78 → 1.90 ms (1.84 and 1.72 against 1.85 and 1.95). Five sixths of it is 1943 and 1944 (2.37 → 2.77 and 2.33
    → 2.75 ms), and there it is the land combat's time (0.46 → 0.77 and 0.41 → 0.80 ms a tick, by `--profile`):
    the course's, not the look's (0.04 to 0.06 ms a day, 0.002 ms a tick, 2.1 ms at the most). What in the course
    costs it is not read: the shots that hit are 265,514 → 365,988 in 1943 and 189,539 → 191,311 in 1944. A free
    game has no track: seed 99 over three years ends on the same hash by both, at the same tick (1.78 and 1.78 ms),
    and the pin is unmoved.
  - The replay in the page, its five browser specs by hand on the new course (`arrowsHeld1938h`, `arrowReach1938h`,
    `replayYear1938h`, `scenario1938h`, `trackView1938h`): 15 of 15. The arrows' spec prints 135 advances on 14 May
    1940 where it printed 64, Germany's 87 for 16: that day of the campaign in this course (18 German marches wait
    before a cell for 3, 56 German formations fight for 19).
- **Stands on** (ADR-803), each with tests green before and after: ADR-968 and ADR-973 (R66c's set-down, the pool
  for one with no land in reach, an ally's land: `trackLevers1938h.test.ts`); ADR-974 to ADR-977 (a stage's days,
  the arrivals kept for their stage, no window for a taker far outnumbered: `trackFight1938h.test.ts`,
  `trackTold1938h.test.ts`); ADR-1163's decisions 1 to 3 (`heldFrontMarch1938h.test.ts`); I4 on a world with a
  track (R237, R238: `trackAsked1938h.test.ts`, `trackHourEvents1938h.test.ts`); R62j, only a command ends the
  replay (`trackIntervention1938h.test.ts`); ADR-149 and ADR-222, closed ground walked on and the march home
  (`movement.test.ts`), untouched; ADR-929 and ADR-968's bars (`chinaFront1938h`, `historyMatch1938h`).
- **Read.** `trackLeft1938h.test.ts`, seven tests red before: land ceded under Poland's formations by a `transfer`
  at hour 0, 1 and 23 (set down at the next day's first hour, none lost, two to a cell at the most, and they stay);
  left where it stands in a stage's days and set down when they end; an ally's land where that is the nearest; with
  no land of its side in reach taken off, its men in the pool (against the same world with the look off); left
  alone, one kept for its stage and one on a march that does not wait. The checker's `stand` and `left`, on six
  seeds.

## ADR-1165 · 2026-11-27 · accepted · An advance's arrow ends at the cell its march presses on, found by its route (R241, the user's report)

- **The case** (the user, 2026-11-27, of the report R235 took up: "The issue was that the arrows in far zoom looked
  like they crossed far into enemy territory, but at close zoom it looked like it was in held territory for the
  French divisions"). An arrow is drawn along the first 70 to 136 px of its march's line at every zoom
  (`ARROW_LONG_PX` and three of its widths, ADR-1074: "the way a force is going, not the whole of its way"), a bold
  one never under 26 px (R96, ADR-1088), and the line of a march on land is straight from the formation to its
  target (PLAN 7.4g3). So how far an arrow reached on the map was the zoom's: a few km inside its own cell at 60
  m/px, 100 km at 1,000. Measured on fronts fought for, the part of a bold arrow past the front, median and most, in
  cells (a cell 19.6 km): on the replay's 14 May 1940 in the West nothing at 60 m/px, 0.49 and 2.16 at 400, 1.66 and
  5.16 at 1,000, 3.32 and 13.23 at 2,500, 6.15 and 23.91 at 5,000; in a free game (seed 99, day 120) 2.11 and 4.15 at
  1,000, 6.30 and 22.91 at 5,000. The user's own scene, the Rhine on 23 November 1939, has no arrow since R235 and
  R236: it was a held front. The reading was the same on every front that is fought for.
- **Decision.**
  1. An advance's arrow ends at the cell its march presses on: the first cell of its route that a nation at war
     with it holds and it may take today. There the march waits until the cell is taken (PLAN 1.14). Its way is
     from the formation to that cell's point and no further; the stretch of it drawn is as before (the first 70 to
     136 px, at least 26).
  2. The worker finds the cell by the route (`pressesAt`, `advancing`) and sends its point with the snapshot
     (`SnapshotFormations.front`; NaN for every other formation).
  3. Which march is an advance is asked of the route too, where ADR-1088 and ADR-1162 asked the line the view
     draws: one whose route comes to such a cell within 100 km of where it stands, as the crow flies. The line lies
     over land the route goes round, and misses land the route turns into.
  4. A march behind the lines, drawn faint for the nation looked at, is drawn as far as its own side goes: its line,
     still the straight one, cut before the first land an enemy holds (`ownSideLength`, the view's).
  5. Where a cell is smaller than the least length (past 1,000 m/px: 26 px are 3.3 cells at 2,500 m/px and 6.6 at
     5,000) an advance's arrow is that length: R96's sign that a front is pushed there, kept as it is. No arrow is
     longer than that for the length of its line.
- **Why at the cell, and not a head's length further.** An arrow lies under the markers and must still be seen.
  Counted at 400 and 1,000 m/px in the West: the tips of 8 of 23 and 13 of 27 arrows lie under a marker's box (7 of
  25 and 9 of 23 before), mostly the defender's on the cell pressed; their bodies and heads show beside it
  (`docs/evidence/R241/after/`). A longer cut is the old reading again at the zoom the user reported at.
- **Consequences.**
  - After, the same measure: the West 0.52 and 0.87 at 400 m/px, 0.67 and 1.33 at 1,000 (more than a cell and a half
    past the front: 13 of 23 arrows before, none of 27), 2.56 and 3.32 at 2,500, 5.88 and 6.64 at 5,000; the free
    game 0.82 and 1.47 at 1,000 (14 of 21 before, none of 22), 5.88 and 6.64 at 5,000. Faint arrows over an enemy's
    land at 5,000 m/px: half a cell and 3.3 cells at the most before, none after.
  - Which marches are advances, the West on 14 May 1940: 63 by the line, 52 by the route, 41 by both. Of Germany's
    30 by the line, 14 have routes with none of the enemy's land (marches along its own side of the front, their
    lines over French cells) and 6 come to it beyond reach; 6 more are advances by the route alone. In a free war's
    opening (Germany on Poland, seed 1938) the route has 11 of the line's 12 at hour 48 and 21 of its 24 at hour 96.
  - The snapshot has one array more, two numbers a formation. The worker's question costs a snapshot 0.06 ms at the
    median, as before (seed 99 a year on: 1,111 formations, 509 on the march, 69 advances). `npm run bench -- G`
    PASS (T0 402 fps, T2 151 fps; draw cpu 1.6 and 5.5 ms).
  - The line's rule (`advances`) is gone, and its tests are the route's, case for case.
  - Whether an advance still has an arrow. The advancing formations well inside the view that are in no bold arrow
    of the frame, before → after: Germany on Poland in a free game (seed 1938) at hour 48, 1 of 12 → 1 of 11 at
    1,500 and at 1,000 m/px; at hour 96, 1 of 23 → none of 21 at both; the West on 14 May 1940, 2 of 71 → 1 of 60
    at 1,000 m/px, 3 of 48 → 1 of 31 at 400, 3 of 71 → 6 of 60 at 1,500. Those are arrows cut away by one of their
    nation they would cross (`cutAtCrossing`, then under `ARROW_SHORTEST_PX`), as before: ROADMAP R242. The rest
    are one arrow of several marches, as before.
  - `orderLines1938.spec.ts` guards that the arrows are on the names' canvas by counting the points of their middle
    lines that lie on it, 21 an arrow: more than 50 until now. At 1,500 m/px that war's 12 advances in view were 3
    arrows, and its 11 are 2 (one formation in none, both times). The guard is more than 20: one whole arrow drawn
    there, which is what it guards. What the test holds of names and arrows is as it was.
  - Not changed: the least length (5 above); that arrows lie under the counters at the world's zoom.
- **Read.** `arrowReach1938h.spec.ts` (the two fronts at 60 to 5,000 m/px: a bold arrow past the front by a cell and
  a half at the most, or by the least length where a cell is smaller; a nation's faint arrows with half a cell of
  them over an enemy's land at the most; red before in ten places). `moveArrows.test.ts` (`pressesAt`: over the
  front, behind it, along it, round a corner of the enemy's land the line lies over, the reach as the crow flies
  from where the formation stands, land that may not be taken, the map's seam; `ownSideLength`).
  `advancing1938h.test.ts` (on the 1938 map: a march presses on the first of the enemy's cells along its route; one
  over its own land whose line lies over a corner of the enemy's is none, where the line's rule said an advance).

## ADR-1164 · 2026-11-27 · the user's decision ("Keep the tick") · R236's two days are read "from ground not the foe's"; the divisions on the foe's own ground are R239's

- **The case.** R236's AT: "on that day and three weeks on no land formation behind a held front has stood 7 days
  with one order whose way is over the held foe's land". On R236's code the replay has, on 23 November and 14
  December 1939: from ground not the held foe's, none and none (147 and 157 before); on the held foe's own ground,
  5 and 3 British divisions by the Polish Corridor (6 and 3 before), each a week or more with one order over land
  Germany holds.
- **What was done.** R236 is ticked on the reading that a formation "behind a held front" stands on its own side
  of it. The checker's rule `stand` has the same exception (it counts the marches on the foe's own ground,
  `TrackRun.stranded`, and judges none), and the exception was written after the checker's first run failed on
  those divisions: the bar was drawn to what R236's rule owns, and the rest filed as R239 with its counts on the
  replay's own seed (16 pairs, the United States' on the National Liberation Front's 60,578 formation-days).
- **Why it is not R236's.** A way from closed ground walks on it (ADR-149), so the way of such a march made again
  is the same way. What frees those formations is another rule (to walk out as a march home does, ADR-222, or to
  be set down on their own side's land as at a stage, R66c), with decisions of its own to check.
- **Put to the user:** keep the tick, and R239 takes the rest as filed; or read the AT by its letter, and R236 is
  open again until R239 is done.
- **Ruled** (the user, 2026-11-27: "Keep the tick"). R236 stays ticked on that reading. The formations on a held
  foe's own ground are R239's, as filed.

## ADR-1163 · 2026-11-27 · accepted · No way over the land of a foe whose front the historical track holds (R236)

- **The case** (found by R235, the user's arrows of the replay's 23 November 1939). A march waits where its next step
  is onto an enemy's land until the territory system takes the cell (PLAN 1.14, SPEC §4.2, `waitsForFront`). Across a
  front the track holds no cell is taken and no attack is planned (ADR-929: `holdsLand`, `foesOf`), but a way was
  still made over the held foe's land: for a march to the marcher's own land beyond it (the five German divisions at
  Strasbourg, ordered 4 to 7 cells along their own front), for the AI's other orders, for an order from before the
  hold. Such a march stood at the front with its order for as long as the hold lasted. By a run: from one save of
  that day 155 marches wait at a front, the land ahead of all 155 held (Germany's 23, France's 25, the United
  Kingdom's 8, Japan's 28, China's 57, Manchukuo's 12, Mengjiang's 2), and 21 days on 149 are in the same cell with
  the same order, each still waiting; from the same save with the holds taken out, 11 of them stand so after five
  days and 4 after 21.
- **Decision.**
  1. The land of a foe whose front the track holds is closed to a nation's ways, as a third nation's is
     (`passageOf`, by `World.holdsPlan`: a hold between the two and no stage's days open between them). A way goes
     round by its own side's land; with no such way the order is refused, whoever gives it (the AIs, the
     timeline's `redeploy`, a God Mode order while the replay runs: that one with the reason of a way barred by
     nations outside the war, and it ends the replay as any command does, ROADMAP R240).
  2. A march under way whose next step is onto such land, from ground that is not that foe's, does not wait: its way
     is made again from the cell it stands on, by the ground of now, or it halts there (the branch a barred step
     takes, ADR-171, ADR-172). A march home keeps its own rule (ADR-222).
  3. In the days of a stage between the two (R66d, ADR-974: `pairOpen`) the land is open as in any war and a march
     waits at the front as before; when the days end, (2) takes the marches still waiting.
  4. A formation that stands on the held foe's own ground is left as it was: closed ground is walked on and out of
     by who stands on it (ADR-149), so its way made again is the same way, and it waits before its next cell. The
     checker counts these and does not judge them: ROADMAP R239, and ADR-1164 for what that makes of this
     item's AT.
- **Why by the two nations, where R235's arrows ask by the cell.** An arrow is judged on the land its line crosses
  today (`holdsLand`). A way is over holders, not cells (a `Passage` opens or closes a holder's ground, and routes are
  kept by it), and the planners ask by the pair already (`foesOf`): in a stage's days they plan attacks on that foe,
  and their marches have to be routed. So in a stage's days a march of that pair may still be ordered over the foe's
  land away from the stage's, and wait there until the days end: 7 days, or the stage's own (five stages have 10 to
  80). The checker does not count those days.
- **Consequences.**
  - A hold has a fourth leg (it amends ADR-929): no fight on land, no land taken, no attack planned, and no way over
    each other's land.
  - Before and after, by one probe on both rules from the replay's start, read as the checker reads (a march
    waiting at a held front from ground not the foe's, a week or more with one order): 10 September 1939 99 → 0, 15
    October 131 → 0, 23 November 147 → 0, 14 December 157 → 0, 1 February 1940 181 → 0, 5 April 98 → 0, 9 May
    98 → 0. The land marches under way on 23 November: 269 → 141. The Rhine that day, pictures in
    `docs/evidence/R236/`: the two armies in their cells along the front, no arrow, none with France looked at.
  - The replay's course moves inside its bars (`historyMatch1938h`, against the same run on R238's code): Paris
    Germany's from 10 June 1940 as before; 1,009 French cells Germany's on 22 June (936; the bar 500); 11,020 Soviet
    cells the Axis's after 1 December 1941 (10,734; the bar 6,000); the Soviet army of 1 November 1942 4,005k
    (3,396k; the bar 2,000k). Of its 44 map lines 40 are the same and four of control move by 0.05 points at most
    (1 December 1941: whole 99.19 → 99.14 %, right 96.2 → 96.1 %, astray 0.56 → 0.61 % with its bar at 1 %).
    The China front (`chinaFront1938h`): Japan holds 15.2 % of China on 1 November 1938 and a year on, as before;
    China's army there 746k (809k), a year held 390k (381k; the bar 0.4 of the start's).
  - A free game has no hold: seed 99 over three years ends on the same hash by both rules, and the pin is unmoved.
  - The tick, by pairs run at once on cores of their own, the masks then swapped: the replay's first eight years
    1.94 → 1.76 ms (2.01 and 1.87 against 1.81 and 1.72: fewer marches under way); a free game 1.79 and 1.77 ms
    (1.83 and 1.75 against 1.78 and 1.75: the two cores differ by more than the rules).
  - Left, R239: formations on a held foe's own ground, counted on the replay's own seed in formation-days past a
    week: the United States' on the National Liberation Front's (Vietnam) 60,578, South Korea's there 882, the
    Philippines' there 588; the Soviet Union's on Germany's 1,754; Ceylon's on Japan's 773; the United Kingdom's on
    Germany's 451 (five divisions by the Polish Corridor on 23 November 1939, three on 14 December); and ten pairs
    more of 2 to 198.
  - The checker and this item's probes ask between two ticks, and `redeploy` orders its marches while an hour's
    events are applied: both asked for the track's open stages out of turn, and the asking changed the course. Found
    by this item's measuring and mended first (R237, R238); every figure here is read on their code, the probes'
    hashes the plain run's (23 November 1939: c43d19b9 by this rule, 1a5c4ff4 before it).
- **The decisions it stands on (ADR-803)**, each with its test green before (on R238's code: its gate and its
  ten-year run) and after: ADR-929, the hold (`chinaFront1938h`); ADR-931, the West in 1940 and `redeploy`
  (`historyMatch1938h`); ADR-974, a stage's days (`trackFight1938h`, and this item's test of a march ordered in
  them); ADR-971, a planner's own front across a frozen hold (`trackLevers1938h`, `trackEndHolds1938h`); ADR-947 and
  ADR-950, the checker, its own seed the bar (`historyTrack1938h` and seeds 1 to 5); ADR-1095, the march that waits
  for the front (`heroFront1938`); ADR-149, ADR-169, ADR-172 and ADR-222, closed ground, the march home and the
  barred step (`movement.test.ts`), and ADR-171, a path and a change of the ground (`pathsKept`); ADR-1162, which
  marches are advances (`advancing1938h`, its marches now ordered as before a hold, since across one none is
  ordered; `arrowsHeld1938h.spec.ts` by hand). SPEC §4.2 and §7.7 say the rule.
- **Read.** `heldFrontMarch1938h.test.ts` (a timeline of its own, Germany and Poland held: a march to its own land
  beyond goes round and arrives; with no way round, and onto the foe's land, the order is refused; a march under way
  when the hold begins is made again or halts; in a stage's days the taker's march onto the stage's land is ordered:
  three of the four red on the rule before). The track's checker has the rule (`stand`, ADR-804: asked every day of
  the replay to 1991): no line on the replay's own seed, no warning on seeds 1 to 5.

## ADR-1162 · 2026-11-27 · accepted · A march is an advance only onto land that can be taken today, and the worker says which (R235, the user's report)

- **The case** (the user, 2026-11-27, with two pictures of the historical replay's 23 November 1939 at Strasbourg, far
  and close: "I think the arrows are misleading here"). A bold arrow is an advance: "only show arrows if a country is
  invading another country or pushing through a front" (R96, ADR-1088, the user's rule). The view judged it by what
  it knows: a march of a nation at war whose line, within 100 km, is on land a nation at war with it holds. In the
  replay the track holds fronts (R62f2): at war, and no land taken across them. On that day five German divisions
  stood in one cell at Strasbourg, each ordered 4 to 7 cells along its own front on a line that clips French land,
  each under a bold arrow over the Rhine, and a French mountain division's arrow pointed far into Germany. Of the
  day's 153 advances (the West 58, China 95) none could take a cell: three weeks on 147 of their formations were in
  the same cell, 145 with the same order.
- **Decision.**
  1. Which marches are advances is asked of the world, by the worker, and sent with the snapshot
     (`FormationFlag.advancing`, `src/worker/advancing.ts`): the same marches, lines and reach as before
     (`shared/advances`), and of the land on a line one thing more, that the marcher may take it there today
     (`World.holdsLand`, the territory system's own question, by cell).
  2. So no march is an advance across a front the track holds, and in the days of a stage (R66d) the marches of the
     taker's side onto the stage's land are, and no other. The hold asked of the two nations alone (`holdsPlan`)
     brings the Rhine's arrows back whenever Germany has a stage anywhere: run so, the replay's 5 April 1940 (the days
     of Southern Norway's stage, the West held) has 84 advances in the West, Germany's 53, France's 28, the United
     Kingdom's 3. By the cell it has none.
  3. The view draws what the flag says and judges nothing (`findAdvances` is gone).
- **Consequences.**
  - It amends ADR-1088 (R96) by the user's own rule: an arrow where a front is pushed through, none where none can be.
  - A free game has no hold, and its advances are the same formations as before: seed 99 at days 120, 240 and 365,
    90, 25 and 73 of them, id for id.
  - In the replay: on 4 September 1939 112 advances are 17 (Germany's 7 and Poland's 10, in Poland, a war the track
    holds no front of; none in the West, held since the day before); on 23 November 1939 153 are none; on 5 April
    1940 none; on 14 May 1940 186 are 92, 87 of them in the West.
  - A nation looked at still has its other marches drawn faint (R89b): France's orders that cannot be carried out are
    faint arrows into Germany. That such orders stand for months is the sim's, not the arrows': ROADMAP R236.
  - Not touched: how the arrows of several nations read together at the world's zoom. They lie under the counters,
    and two of a nation may run reversed along one line (the 6 divisions coming south to Strasbourg and the 2 going
    north from it). Asked of the user, whether that was part of the report.
- **Read.** `moveArrows.test.ts` (the rule: land that may not be taken, over it, on it, along it; land beyond it within
  reach), `advancing1938h.test.ts` (a timeline of its own, Germany and Poland held with a stage: no advance across the
  held front; in the stage's days Germany's onto the stage's land alone, not its march beside the ring nor Poland's;
  with no hold all three) and `arrowsHeld1938h.spec.ts` (the replay itself on four days, at 1,000, 400 and 60 m/px at
  Strasbourg and in the Ardennes; pictures in `docs/evidence/R235/`). The taker's advances in a stage's days are held
  by the unit test alone: the replay's Norway stage has no German march on its land four days before it. On the
  build before, the same marches read by the view: the figures above. `orderLines1938.spec.ts` green by hand.

## ADR-1161 · 2026-11-27 · accepted · The gate runs the test of what SPEC.md cites whenever a change can break a line (R233)

- **The case** (found by R231's whole unit run). `specRefs.test.ts` (R6, ADR-821) holds SPEC.md to the tree: every
  path, name and script it cites exists. It reads SPEC.md and the tree from the disk, and no import reaches either.
  The gate sizes its unit stage by imports (ADR-280) and runs nothing for documents (ADR-48, ADR-55; "nothing reads
  the documents" was written when parity was retired, ADR-805, before R6). So a SPEC line that cites what is not
  there ran no test and went to `main`: R94a's `chromeCover1938`, red in the nightly run of 2026-11-16, and R231's
  own line, red in its whole unit run. From the other side the same: a change that takes away a file or a name
  SPEC.md cites runs no test of it. And the checker read git's index for the tree: a new file SPEC.md cites was
  missing until it was added, and a file removed from the disk still counted.
- **Decision.**
  1. `specRefs.test.ts` joins the gate's unit stage whenever a change can break a line of SPEC.md: SPEC.md itself;
     anything that is not a document (a name of the code changed, a file renamed or removed); a document gone from
     the disk (SPEC.md cites a few by their path). A document edited or added can break none.
  2. A change of documents alone that can break a line runs the unit stage alone, for that test alone. Other
     documents run nothing, as before.
  3. The tree the checker reads is the working tree as a commit of it would be: its files added to git's index or
     not (never the ignored ones), less those removed from the disk.
- **Consequences.**
  - It amends "documents run nothing" (ADR-48, ADR-55) for SPEC.md and for a document removed, and "the tests whose
    imports reach a changed file" (ADR-280, the user's decision) by one test that is every change's: 2 s of a gate.
  - A change of what no unit test imports (a spec, a workflow, a page) ran no unit stage; it runs that one test.
  - By (3) a file SPEC.md cites that is on this machine and never committed passes the gate here, and is a miss in
    the nightly run: the gate judges the working tree, as the item's AT has it.
  - `npm run check:full`, `npm run check:review` and the nightly run had the test already, in the whole suite.
  - Not covered: the other documents, which no test reads; the sections of SPEC.md the test does not list (it lists
    all ten now).
- **Read.** `gate.test.ts` holds the plan (SPEC.md alone, with documents, with code; a spec, a workflow, a page; a
  document gone; documents edited or added: none; the test's file is there, since the related run passes with no
  tests), and `specRefs.test.ts` the tree (a scratch repository: a new file counts before it is added, a removed one
  does not, an ignored one never). Four tests red on HEAD. Through `npm run check` for real, each on a tree with no
  other change: SPEC.md citing a file that is not there: the stage `test` alone, red in the run and again alone, the
  gate failed and the tree not recorded; that file made and not added: green, the related run naming it and the
  test; another document alone (CHANGELOG.md): nothing runs; `docs/PARITY.md` moved away: red ("41: docs/PARITY.md
  (no such file)"). The test's file takes 2.03 s where it took 1.63 (one more test; the two listings 0.4 s).

## ADR-1160 · 2026-11-27 · accepted · An error vitest caught outside the tests is red: as its file, or as the run (R231)

- **The case** (found by R230's fixtures). vitest fails a run for an error it catches outside the tests, a rejection
  nothing handled or an exception out of a timer, while the tests of the file pass ("Errors 1 error", exit 1). It
  hands such errors to its reporters at the run's end, and its JSON reporter, whose report the gate reads, leaves
  them out. The gate took a failed run for the stage's own red only when the report named nothing: beside a test red
  by name that passed alone it ended green, as with R230's lost file. Read on fixtures (vitest 5.0.3):
  - an Error rejected or thrown while a test file's worker runs comes with that file's full path, and the test that
    was running;
  - a rejection with a value that is no Error (a string) comes with no file;
  - a lost worker's error (R230) is the pool's, one a worker, with no file as a field: its cause's message ends
    "while running test file <path>";
  - a worker that goes as it starts (a node flag it does not know) gives the pool's error with no file in it at all
    ("during starting state"), and the report leaves its file out altogether: no test of it, and no file. R230's
    reading of the report's shape cannot see that file;
  - `process.exit` in a test fails that test by its name. A timer that throws after the file's last test, and a
    worker that goes after it, leave no error at all (exit 0, every test passed).
- **Decision.**
  1. The gate's vitest runs take a reporter of the gate's own beside vitest's two (`tools/gate/vitestErrors.ts`). It
     writes the run's errors outside its tests to a file beside the JSON report, which the gate names for each run. A
     report with no such file is no report: the run is the stage's red.
  2. An error with a test file to its name is red as that file, as a whole (`<file> › (the file)`), beside whatever
     the report names (`errorRed`). The file a lost worker was running is read from the pool's words: the id R230
     reads from the report's shape.
  3. Such a file is run again alone as ADR-1159 (3) has it, and is red unless that run is clean: its tests passed,
     and no error of it caught.
  4. An error with no file to its name is the run's own red (`stage:test`), which no run alone clears.
  5. A run alone in which the file is red as a whole clears no red of it: what was red of the file stays red
     (`again`). Until (2) a run alone that left an error named nothing and was its own failure, which ADR-1159 (4)
     held; read by its file it would have cleared a test red by name that passed beside it, the hole of this item one
     run later.
- **Consequences.**
  - A file that leaves an error behind in every run is red by its name, with a red test beside it or not. Until now
    it was red only when the run named nothing else (as `stage:test`).
  - Looser in one case, as R231's AT has it: a run whose one fault was such an error was red as it stood. It is now
    judged by the file's run alone, and an error that comes only under the load of the parallel run is not red, as a
    timing test is not (ADR-423).
  - Stricter in one: an error with no file is red as it stands, with a red named beside it or not. So a worker that
    did not start fails the run, as it did before R230 when nothing else was red: its file is in no report, and there
    is none to run again.
  - Stricter in a second, by (5): a test red by its name whose file loses its worker in the run alone, or does not
    load there, stays red. It did not run there; until now it was green. The browser stage's runs alone are judged by
    the same `again`.
  - The gate reads the pool's wording of a lost worker. A vitest that words it another way gives `stage:test` for
    every lost worker, and R230's fixture test turns red by it.
  - The same reader serves `npm run check:review`, its ten-year step, and the nightly run's unit stage.
  - Not covered: what vitest tells no reporter of (a timer that throws after the file's last test).
- **Read.** `gateReview.test.ts`: `errorRed`'s shapes, and the unit stage run for real (`unitRedTwice`, `RunAt`) on two
  fixtures written under `.cache/gate`, each with a test red in the first run and green alone. One has a file that
  leaves a rejection behind in every run (red: the file) and a file whose timer throws in the first run alone (run
  again alone, clean: not red); the other a rejection of a value that is no Error (red: `stage:test`; the red test's
  file alone is run again). A fixture's file leaves a mark when it is run again, so the test tells a file cleared
  from one never noticed. On HEAD's reader both runs name nothing red. (5): a shape, and a fourth file of the first
  fixture, red by its name in the first run, whose test passes alone and leaves a rejection (red: that test); both
  red on this item's reading before (5). R230's fixture expects what it did and holds the pool's wording of a lost
  worker: no `stage:test` among its reds. The worker that did not start was read by a probe (a node flag it does not
  know: two files, neither in the report, two errors with no file) and is held as a shape. Healthy runs record no
  error, read before (5), which changes no first run's reading: the whole unit suite with the reporter (510 files,
  2,652 tests: no error, no file red as a whole; two tests red by name, the timing test `snapshot-perf` and
  `specRefs`, whose SPEC line cited the reporter before git knew the file), the pin of seed 99 under the sweep config
  (one test), and a related run that reaches no test (both files written, nothing red). A change of the reporter
  alone reaches `gateReview.test.ts` (`review.ts` imports the variable's name from it). Not read: the ten-year
  suite's whole report, and any run on Linux.

## ADR-1159 · 2026-11-27 · accepted · What did not run is red: a unit file whose worker was lost, a browser test that did not run (R230)

- **The case** (R228's first gate run, 2026-11-26). The worker of `worldTemplate.test.ts` ran out of memory. vitest
  told of it as an error of the run, outside every file ("Worker exited unexpectedly"), and its JSON report gave the
  file as passed; a timing test was red by name in the same run. The gate reads the report's failed tests and files
  and takes a failed run for the stage's own red only when it names none (`runRed`): it ran the timing test's file
  again alone and ended green, with a file whose five tests never ran. Read on fixtures whose workers kill themselves
  (vitest 5.0.3, Playwright 1.63):
  - vitest: a file whose worker goes in a test or a hook is 'passed' with every test 'pending' (a test that failed
    before that and was told of is 'failed' beside them); one whose worker goes as the file loads, or before that in
    the suite's setup file, is 'passed' with no test at all.
  - Playwright fails the test a dying worker was running and runs the rest in another worker: nothing is lost. A
    worker that goes as it loads the file fails the first test of its lot, and the rest "did not run": 'skipped' and
    `ok` in the report, as a `test.skip` is, apart only by what the test was to be (`expectedStatus` 'passed').
- **Decision.**
  1. A unit file with a 'pending' test, or with no test at all, is red in its run as a whole (`<file> › (the file)`),
     beside any test of it red by name (`vitestRed`).
  2. A browser test that did not run ('skipped' while it was to be anything else) is red in its run by its own name
     (`playwrightRed`).
  3. A file red as a whole in the first run (lost; or, as before, it failed to load or a hook threw) is run again
     alone as a red test's file is, and is red unless that run passes all of it: whatever the run alone names red is
     red, since no test of the file had a first run to be green in (`again`).
  4. A run alone that writes no report (as before) or fails with nothing of the file named has passed nothing: what
     was red of the file stays red.
  ADR-423's rule stands for a test red by its name: red is the test that fails again alone.
- **Consequences.**
  - A worker lost under the load of the parallel run, whose file passes alone, is not red, as a timing test is not
    (R230's AT). Until now a run that lost a file and named no other red was red as it stood (`stage:test`), with no
    second run; it is judged by the file's run alone. A file that runs out of memory by what it does, as R228's did,
    does so alone too, and is red.
  - (3) is stricter than before in one case: a file that failed to load in the run, and alone loads and fails a test,
    was green (the two ids differ). (4) likewise: a test red by name whose run alone failed as a run (the browser
    suite's server not started) was green.
  - The same readers serve `npm run check:review`, its ten-year step, and the nightly run's unit stage
    (`tools/ci/unit.ts`).
  - Not covered: an error vitest catches outside the tests that loses no file (an unhandled rejection) beside a test
    red by name. The JSON report has no trace of it. ROADMAP R231.
- **Read.** `gateReview.test.ts`: the reports' shapes, `again`'s cases, and each stage run for real on a fixture
  written under `.cache/gate` (`unitRedTwice` and `e2eRedTwice`, given the fixture's config and report: `RunAt`). The
  unit fixture: a test red in the first run and green alone, a file lost once and green alone, a file lost each time
  (red: the file), a file lost and then red by a test alone (red: that test). The browser fixture: a test that did not
  run and is red alone, and a file whose worker goes each time (its second test red with its first). On HEAD's reading
  those five tests are red, and the unit stage on the fixture names no red at all. False alarms: the whole unit suite's
  report (510 files, 2,644 tests, one timing test red by name) names no file as a whole, with no test 'pending' and no
  file without tests; the whole browser suite's report (551 tests on the GPU: 550 passed, one red by name, none skipped) names no test that
  did not run; the perf project's and the pin's under the sweep config (one test each) are clean.

## ADR-1158 · 2026-11-26 · accepted · The sim makes a fire record only while a reader wants it (R227)

- **The case** (the profile of 2026-11-26, Batch 60). Every shot of the land, the sea and a bombardment wrote a record
  to `World.out.fires` (the two elements, the damage, the places it flies between), and land combat worked out the two
  elements' places for it alone. The worker keeps the records only for a view that draws elements (T1.5 and closer,
  `drainFires`), and a headless run throws them all away: at a world zoom and in every sweep, soak and build they were
  made for nothing, 22 % of combat's time.
- **Decision.** `FireLog.wanted` (`src/shared/events.ts`), set by the reader and never by the sim: the worker sets it
  before each step as `drainFires` keeps or drops the records (its subscription draws elements); `Sim.step` with no
  taker of the tick's outputs steps with it false; the headless runner, the soak and the replay's build set it false. While it is false the three systems that fire (`combat`, `navalCombat`, `bombardment`) write no
  record and work out nothing a record alone needs. It is an output's switch, as `World.out` is the tick's outputs:
  not state, saved and hashed nowhere, and nothing but the records hangs on it. The systems still read no
  subscription, clock or render state (SPEC 2.1); they read whether their output has a taker.
- **Read.** With a reader the records are those of the commit before, number for number: seed 99's days 20, 70 and
  179, three days each (87,188, 104,891 and 14,119 records: the land's, 656 of ships' guns and 319 torpedoes, 208 of a
  bombardment), the same count, hash of every number and state after. With none, two years of seed 99: the same hash
  (`9e8dd1b1`), combat 0.390 and 0.382 → 0.301 and 0.302 ms a tick (−22 %), the tick 2.41 and 2.34 → 2.31 and 2.29
  (arms at once, swapped). `fireWanted1938.test.ts`: with none no record is written and the state is the same; the
  worker asks for none at T0 and T1 and for them at T2.
- **Consequences.** A view that zooms in to T2 gets fire from the next tick, as before (the records of ticks before a
  subscription were never kept). A tool that reads `World.out.fires` in its own step callback gets them as before:
  the switch is true unless a reader sets it.
- **Corrected the same day.** As first committed (`0f79149f`) the sweeps' runner (`tests/helpers/aiSweep.ts`) set it
  false too, and that runner has a reader: `fleetsStand` reads the hour's volleys to tell a fleet that fought. Without
  them `aiSweep3` was red (seed 3, day 96: two fleets "no rule should have touched"); the gate runs the pin alone of
  the ten-year tests, so it passed. The line is out; the rule for a reader stands: whoever reads the records leaves the
  switch on.

## ADR-1157 · 2026-11-26 · accepted · At Max the worker's next slice comes by a message to itself, not a timer (R226)

- **The case** (the profile of 2026-11-26, Batch 60). At Max the worker runs its ticks in slices of 12 ms and asked for
  the next with `setTimeout(0)`, to let the page's messages in between. A browser holds a timer set from a timer 4 ms or
  more once five are nested (the HTML standard's clamp), so the worker waited a quarter of its time: 290 and 363 ticks a
  second in seed 99's first two years in the page, where the sim alone (a bundle, as the game is built) ticks 402 and
  537.
- **Decision.** While the speed is Max and ticks advance, `src/worker/entry.ts` posts itself a message on a
  `MessageChannel` for its next turn; at a fixed speed, and while only derived messages are owed (paused), the 4 ms
  timer as before. The message is a task of the queue the page's messages come by: what the page sent during a slice (a
  pause, a command, an ack, a subscription) is handled before it, in its order. `SimServer` and its `pump` are
  unchanged, and so are the unit tests and the headless tools, which never ran `entry.ts`.
- **Read** (`tools/diag/maxStalls.ts 99 - 2`, the build before and this one, each twice, interleaved, on the RTX 4070
  Ti): year 1 31.2 and 31.2 s → 25.2 and 25.2 s (−19 %), year 2 24.2 and 24.1 → 20.1 and 20.1 s (−17 %); 59.5 to 60 fps
  on both. `maxLoop1938.spec.ts`: a command given at Max is applied, a pause is taken 3 to 6 ticks after the worker's
  tick was asked (16 runs under eight workers) and the date holds. It counts ticks and frames, not ms (ADR-1156): alone
  the pause was taken in 25 to 38 ms (12 runs), under eight workers in 29 to 48 ms with two of sixteen over 300 ms and
  3 and 4 ticks run, so not ticks; their cause was not looked for. The whole browser suite on the GPU: 551 of 551.
- **Consequences.** At Max the worker's thread is busy all of the time, not three quarters of it. What still parts the
  page from the sim alone, some 15 to 20 %, is the snapshot's build, the statistics and the labels.

## ADR-1156 · 2026-11-26 · proposed · A browser spec waits for the view's state, not for seconds of the wall

- **The case** (the user chose idea 3 of the Nov 24 review). Of the 12 tests on `tools/gate/knownRed.json`, 11 are
  there as "a software GPU's speed: frames and ticks counted against wall time". Waits of a fixed time made a measure
  hang on the machine: `shipMarks1938` waited 1.5 s after a zoom and drew, `fightSeen1938` waited at most 5 s for the
  section of its zoom (and went on without it) and then 400 ms, and `cityNames1938` read the frames of four seconds and
  asked for more than 8 frames and 50 ticks. `shipMarks1938`'s T3 test is red now and then on the GPU too (BLOCKERS:
  16.5 px against 17, "the frames' timing moves the measure").
- **Decision.** A spec that needs the section of a new zoom waits for it (`settleAtZoom` in `tests/e2e/settle.ts`: the
  view's `elementsZoom` within 1 % of the camera's, then `settle`), with a limit only for a section that never comes.
  A spec that watches a running game watches a number of the view's frames and of ticks (`cityNames1938`: 120 frames
  and 100 ticks at the least), not a time. What each test measures is unchanged.
- **Consequences.** The three specs take longer where frames are slow, and their limits are raised to match. The
  other known reds are not changed: `tickClock` tests the clock of a tick a second itself; `fire1938` and
  `individuals1938` hold budgets of draw and build time. On the user's PC on SwiftShader (`E2E_RENDER=software`, 4
  workers) all 22 tests of the 11 files were green in one run (8.0 min; destroyers 18 px at 20 m/px), so
  `knownRed.json` is emptied and shipMarks1938's BLOCKERS entry resolved: the suite runs on the user's PC since
  ADR-1029, and these were put on the list for a cloud container's speed. One run, not the three of
  2026-11-17's precedent: a test red again goes back on the list with a BLOCKERS entry.

## ADR-1155 · 2026-11-26 · proposed · The deploy waits on typecheck and lint; the records alone deploy nothing; one commit an item

- **The case** (the user chose ideas 1, 2 and 5 of the Nov 24 review). `pages.yml` published every push to `main` after
  only the build: lint and the unit tests ran in the nightly run alone, so a break was live before anything flagged it
  (03d8051 fixed the lint of cc9a3f0, a push later). 72 of 200 commits were "ROADMAP: Rxxx tick names its commit", each
  a push that built and deployed the site again. Every deploy checked out the whole tree, 551 MB, of which docs/evidence
  (428 MB) and critic/ (61 MB) are read by neither the build nor the checks.
- **Decision.** (1) A `check` job (typecheck, lint) beside the build; the deploy needs both. The unit suite stays
  nightly: it ran 59 min on the runner on 2026-11-26, and the deploy is a 2-min job. (2) A push whose files are all
  Markdown, `docs/` or `critic/` starts no deploy (`paths-ignore`). The tick goes in the item's own commit with its
  evidence; that commit's subject starts with the item's id, and no follow-up commit names its hash (PROMPT.md step 9,
  ROADMAP.md's rules). (3) Both jobs check out without docs/evidence and critic/ (63 MB). `deploy-pages` v4 → v5 (it
  warned of Node 20), with `upload-pages-artifact` v3 → v5, its pair. The nightly run keeps the whole tree: tests read
  critic/.
- **Consequences.** A commit that breaks typecheck or lint leaves the site as it was. The checkout's saving is small,
  seconds a deploy (it took 14 s whole). The v5 actions and the sparse checkout are first run by the merge; a failure
  there leaves the last site up.

## ADR-1154 · 2026-11-26 · proposed · The ball look builds no T3 figures

- **The case** (the user asked whether cutting close zoom would speed the game up; he said yes to this fix). The
  countryballs are one ball an element at T2 and at T3 (SPEC 8.2, PLAN 7.174c), and their draw never reads the figures.
  `MapView.tierShares` built them anyway in the frame the close tier came in, up to `MAX_INDIVIDUALS` (60,000), and
  uploaded them: CPU time and GPU memory spent at close zoom for nothing, in the default look and on a phone.
- **Decision.** In the ball look no figures are built; figures built in Classic before a switch are let go (count and
  turrets 0), and a switch back builds them again from the kept section. The close tier's share follows the zoom alone
  in the ball look, as it did whenever figures were built, so the layers that read it (sorties, air, sea marks, hulls,
  ship sizes) are unchanged. A shot at T3 in the ball look now leaves its element's slot, as at T2, not the muzzle of a
  figure that was never drawn.
- **Consequences.** `countryballs1938.spec.ts` checks no figures are built at 15 m/px; `heroes1938.spec.ts`'s wait for
  T3 no longer asks for figures in the ball look. Typecheck, lint and the build pass; neither spec has been run: written
  in a container with no browser.

## ADR-1153 · 2026-11-25 · proposed · A lost WebGL context keeps what was open, not only the camera

- **The case** (the user, after ADR-1151: "finish the iPhone fix"). ADR-1151 boots again from the save at the camera
  the player had, but the selected nation, the formation's panel, the played nation's selected formations, the open
  top-centre panel and the God tab were gone: on a phone the player was back on a bare map.
- **Decision.** `onContextLost` keeps them with the camera in sessionStorage (`warism.viewAfterLoss`,
  `src/app/viewAfterLoss.ts`; a bare camera kept before this is still read). After the boot from the save: the camera,
  the nation selected, the formation's panel asked again, the one top-centre panel (charts, History, Relations,
  Settings or the editor) and the God tab. The selected formations are given back only once the sim says the same
  nation is played again (`PlayerControl.restoreSelection`), after the first count's `clearSelection`; given up after
  30 s. The save the boot loads is the one the loss wrote, so the ids are its own; a nation dead or a formation gone is
  let go by the rules that already do it (PLAN 2.17e3, `refreshFormation`, the snapshot's selection check).
- **Not kept.** The time-lapse (it pauses the game and is opened from History), a nation panel's tab, hover and tooltips.
- **Consequences.** `tests/e2e/contextLost1938.spec.ts` has a second test (nation, formation panel, two selected
  formations, History, God Mode through a forced loss); `tests/unit/viewAfterLoss.test.ts` reads the kept value. The
  e2e test was written in a container with no browser and has not been run yet.

## ADR-1152 · 2026-11-22 · accepted · A touch screen's map at most at 2 px per CSS px, and no kept frame (the user's decision)

- **The case.** ADR-1151 makes a lost WebGL context recoverable; it does not make it rarer. iOS takes the context under
  memory pressure, and the map's drawing buffer is the largest thing in it a frame: an iPhone's screen at 3 px per CSS px
  (1179 × 2556), kept a second time by `preserveDrawingBuffer`.
- **Decision** (the user chose both, 2026-11-22). On a touch screen (`(hover: none) and (pointer: coarse)`: phones and
  tablets) the WebGL map is drawn at most at PHONE_GL_DPR = 2 px per CSS px (`MapView.glDpr`: the canvas, the map's,
  the ground's and the sprites' passes), 2.25 times fewer px on an iPhone; and its context keeps no copy of the frame
  (`preserveDrawingBuffer: false`). The names' and flags' 2D canvases keep the screen's own px: text stays sharp. The
  screenshot (`captureMap`) draws in its own task, as it did, and composes at the names' px, the map stretched to them.
  A desk keeps both as before: its tests read the map's pixels after a frame.
- **Consequences.** On a phone at 3 px the map's colours and borders are a little softer than its names; at 2 px or
  less nothing changes but the kept frame. `tests/e2e/phoneGpu1938.spec.ts` reads both on an emulated iPhone and a desk.

## ADR-1151 · 2026-11-22 · accepted · A lost WebGL context saves the game and boots again from the save

- **The case** (the user, on an iPhone): after a while of play or zoom the map stopped moving while the nation and city
  names went on scrolling. The map is drawn with WebGL; the names are on 2D canvases of their own. iOS Safari takes a
  page's WebGL context away under memory pressure (and with the page in the background), and the view never listened
  for `webglcontextlost`: every GL call after it did nothing, and the last picture stayed while the names moved.
- **Decision.** `MapView` takes the event (`preventDefault`), stops its WebGL passes and calls `onContextLost`. The game
  (`game.tsx`) saves the autosave and boots again from it (`continueUrl`, as the title screen's Continue), at the
  camera it had (sessionStorage), once the page is shown. Before the game has started (world still building) it only
  reloads: a save then could overwrite the player's autosave with a world not yet loaded. Not a rebuild of the GPU
  state in place: the map's textures come from a dozen messages of the sim and the assets, each to be kept and sent
  again, and a page booted afresh has them all by the path every game already takes.
- **Consequences.** The player sees the game load again, at the same day and view, in place of a frozen map; the
  selection and open panels are not kept. `tests/e2e/contextLost1938.spec.ts` loses the context (`WEBGL_lose_context`)
  and reads the tick and the camera after the boot.
