# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1401 · 2026-12-23 · accepted · Critic run 103's four: a finger's size, a battle that stands still, an annexation told once, the autosave in pieces (R501 to R504)

- **Context:** run 103 cleared the release; these are its non-blocking issues, done with no critic run after them (ADR-1139).
- **Decision:**
  - What is pressed in the panels and on the map's edge on a phone is 28 px (ADR-1330's floor), taken from the space about it where a row or a
    card would have grown. On a phone on its side 24 px, where a row's height is the panel's or the graph's (28 took what R185, R272 and R329 keep);
    a war's swords 14 px wide on a phone of 365 px or less, the room between the names. There the map modes stand in two columns: eleven rows of 28 are higher than it is.
  - A battle in the player's hand stands still when for 180 of the rules' hours (two minutes of the clock) no ball is lost and neither side is 4 %
    the weaker, and goes on so while each two minutes after are the same: a slow bleed does not add up to a fight. The hint says so once, and names Auto and End battle; a phone's folded strip has both while it lasts. An order begins the
    count again. Not said between the AIs, whose battles the rules end (`LIMIT_HOURS`). It ends nothing itself.
  - A peace whose winner annexed its loser is one alert, the annexation, with the peace's stamp, as the ticker has had it since ADR-215.
  - The autosave is compressed 64 KB at a time, 4 ms at most before the next frame has its turn (`packSaveInPieces`); on a hidden page in one go,
    since it may be closing. A save overtaken by a later one is not written over it.
- **Why:** by what is lost and not by who moves: tried by movement first, and in half the fields tried the AI's infantry milled about before a tank it
  could not hurt and the battle was never said to stand still. The stop at Max was in no profile because the browser compresses in its own
  code; a trace of the threads named it. A worker for it would have had to outlive a page that closes.
- **Consequences:** a save takes 0.6 s where it took 0.4, none of it in one piece. The sim is untouched: no pin moves.

---

## ADR-1400 · 2026-12-23 · accepted · Critic run 102's five: More lit, the roads' net kept, counters as pictures, a camera that goes after its unit

- **Context:** R496 to R500, for the release the user asked for. Batch 84.
- **Decision:**
  - **More (R496)** is in the gold of the bar's other switches while it is open or something in its drawer is on (ADR-1373's own words, never drawn).
  - **The roads' net (R497)** is made again only for a town that came, went or moved, or another coast. ADR-1368's "once" holds now: the
    worker sends the cities again for a capital too.
  - **Counters are pictures (R498),** every one, as the heroes' were (ADR-789): painted once at the device's scale, turn and all, and
    copied. A strength that changes is another picture; past 600, those no counter of the frame has are let go.
  - **A road is a path of its own (R498).** All of them in one path, stroked twice, was the frame's dearest act at 600 m/px.
  - **The diorama's camera (R499),** left to itself while the auto-battle leads, goes after the player's units once none of them is in its
    home view, looking at the one nearest their middle, and goes home when that view has them all. A camera moved by hand stays where it was put;
    while units are picked it holds where it is.
- **Why:** a mark at the view's edge (Total War's) says where they went and leaves the field as empty; the critic named both. For the
  counters, a turn in fewer steps was the other way; a picture is one copy whatever the turn.
- **Consequences:** ADR-1310's opening is as it was: the follow begins only when the last unit has left the view. Sea battles are not
  followed: none was seen to leave an empty sea.

---

## ADR-1399 · 2026-12-22 · accepted (the user: "Fix the two older flaws") · The Terrain key lists the map's own grounds; what stands beside the clock keeps clear of it

- **Context:** the Terrain mode's key said "Terrain types" and no more. The table has ten land classes, and 1938's map has nine
  of them: no cell is Urban (`terrain-golden.json`), whose grey is near the mountains'. The clock came to the top's middle
  (ADR-1086) and nothing beside it was told how wide it is: 25.5 rem in a game, 26.8 on the replay and 39.3 on it from 1280 px,
  its next event under the date. The editor, docked at the right in 28 rem, lay on it wherever the window was under 81.5 rem,
  95.3 on the replay; the ranking and a played nation's name plate the same in narrower ones.
- **Decision:**
  - The key names each land class the map has a cell of (`groundsOf`, `Hud.grounds`), in the colours the worker sends the page,
    which are those the map is printed with: the two cannot part. One painted in the editor comes to it, and goes with its
    last cell. Not all ten at once: with a colour on the key that is nowhere on the map, the mountains read as towns. The sea
    and a strait are printed as the sea in every mode and have no row. A world with no terrain layer (the toy world) keeps the
    note. It is the page's (`src/ui/grounds.ts`), not `shared/terrain.ts`'s or `mapModes.ts`'s, which the simulation reads.
  - Its rows are in two columns, in one where the key is held narrower than two (a narrow desk's beside a landing).
  - The clock tells its width (`--clock-w`, `BottomBar.tsx`), and `--room` is what that leaves at each side. What is docked at
    the top right is at the top where the room holds it, else under the clock's line with the middle's panels (3.4 rem). The
    editor may reach no lower for that: what no longer fits it scrolls. The ranking keeps the top where the room holds 17.9
    rem, its list as the game starts; a longer name is cut to the room there, as at 20 rem elsewhere.
  - On a desk the ranking ends above the map key, whose height the key tells (`--key-h`, `MapLegend.tsx`), and scrolls, as it
    does over a phone's bar (R188). Lower by the clock's line it came down on the key in a low window, and so did the longer
    Terrain key; the seas' key lay on it before. Not the key moved to the left, as beside the editor (R469): there it gives
    way to a nation's panel, and one may want all three.
  - The name plate ends before the clock. The tagline goes whole where it has no room, as on a phone; a played nation's name
    is cut short, as there.
  - The clock itself neither moves nor narrows for them: its buttons stay where they are (R62j1).
- **Why:** a key that names no colour is no key; the date and "Paused" are what a player looks up for, and the editor is where
  one paints with the game paused.
- **Consequences:** at 1280 × 800 the open editor is 46 px lower. No other box of nine surfaces moved there, at 1920 × 1080 or
  on a phone either way (the two builds compared), and nothing lies deeper on anything than before in 429 states of each world.
  The ranking's fifteen rows are whole from 1280 × 720 at 100 % but over the seas' key; at 1366 × 650 that leaves it eleven, the
  rest scrolled. The scroll bar takes 10 px: at 1024 px wide the longest name is cut while it is there. An act in the editor
  that ends the replay narrows the clock: in a window of 1,323 to 1,543 px the editor goes up to the top with it. The grounds
  are counted when the map comes and after a change of terrain, 2 to 4 ms. `terrainKey1938.spec.ts` and `clockRoom1938.spec.ts`
  hold it. `chromeCover1938` measures the panels once the cards lie still (R495); its bars are as they were.

---

## ADR-1398 · 2026-12-22 · accepted (the user: "a visual polish pass keeping the idea of the new design style") · The dossier's head, the forms' own parts, the chart at its size

- **Context:** the mockup the user accepted (`docs/design/war-room/game-desk.png`, `game-phone.png`) gives the dossier a head, its tabs
  one by one, the speed on a gold chip and a key that says it is one. The game had the name no larger than its rows, a bare × and
  the tabs as one control in parts. Lists, boxes, sliders and swatches were drawn by the browser: its arrow, its grey edges, its
  blue round the focus. The chart was one drawing scaled to its panel: on a phone its figures and dates were 6 px high, on its
  side 5.
- **Decision:**
  - The nation's name heads its dossier in the heads' capitals, 20 px on a desk to 15 letters, in three steps smaller for longer
    names, so that every name in the game stays on one line. The × and each tab are tabs of paper, the open tab in ink; a phone's ×
    is drawn within the finger's 28 px, clear of the sheet's edge. "Take control" is gold, being what a nation's dossier is opened
    for; "Release control" is plain. The sheet has its ink line.
  - The speed is ink on a gold chip. Gold stays a fill (ADR-1381); the clock and the bar stay on their dark rail (ADR-1380).
  - The desk's key is headed "Map key · Political". A phone's folded key keeps the mode's name alone: its row has no room for more.
  - A list's arrow, a box and its tick, a slider and a colour's swatch are drawn in ink, paper and gold, as large as the browser's
    were. The keyboard's focus is an ink line (a paper one on a rail), text picked in a field is on gold.
  - The words of a list, a field and a file's button are as large as their row's, whatever the interface's size (R488, R490): the
    browser's own 13.3 px stood over a phone's words and under a large interface's. A list in a panel's head is not bold with it:
    it shows a value. Every list has the room about its words that Settings' and God Mode's had; the others had the browser's.
    Relations' has less on a phone on its side, where the graph's 150 px (R185) come first. The bomb's, on God Mode's bar, is as
    high as the tools beside it, a finger's 28 px on a phone (R273's rule had missed it: 20).
  - On an upright phone the fleet's notice has its words over its three buttons (R492), as an alert with a stamp has. On a phone on
    its side the alerts have what the folded map key leaves them, no longer half the view, and stand in the middle where the key
    lets them. Two lines on every phone, for three to eight.
  - The chart is drawn as large as it is shown, its words 11 px on every screen and larger with the interface's size; where it is
    under forty of them wide (440 px) it has three dates for five (PLAN 7.4f12's five on a desk). Dates under a month apart
    say the day.
  - The two starts beside "Play a nation" show the world whole in room they had blank. On a phone the pictures, 72 px high, are cut
    about Berlin and Tokyo, not about the tropics. The battle's forces have two columns.
  - On a phone on its side the date and Settings go to the bar's second row together, in the order ADR-763 gave them (R483).
- **Why:** the first thing read in a dossier is whose it is; a control the browser draws says two hands made the page; a chart whose
  dates cannot be read says nothing of when.
- **Consequences:** every control and panel of the game is where it was and as large to a px on the three screens (each box of nine
  surfaces compared between the two builds) but for what is said here and this: Settings is 4 px shorter, its lists 0.7 px each, and what
  stands at its right edge is 10 px further out (R487); the × of a phone's dossier is a px lower; the Economy tab's rows under
  its second group are 5 px lower (R485); the title's cards are 1 to 5 px shorter; the lists and fields of the editor, History,
  Relations and the ranking are 3 to 4 px higher on a desk and within a px on a phone, and with them the editor is 18 to 20 px
  taller on a desk and 2 to 3 on a phone, History and Relations 4 and 1, the ranking 1 (R490); God Mode's bar is 8 px higher on an
  upright phone while a bomb is in hand; the fleet's notice is 15 px shorter on an upright phone, and on one on its side as much
  wider as makes it 17 px shorter at 844 × 390 and 102 at 667 × 375 (R492). `dossierHead1938.spec.ts`, `titleCards.spec.ts`, `charts1938.spec.ts` and
  `tableLook1938.spec.ts` (`form`, the box's tick, the keyboard's line on cream and on a rail) hold it.

---

## ADR-1397 · 2026-12-22 · accepted · The page's word on who is played stands until the worker has heard it

- **Context:** a taking is shown at once and sent to the worker, and the page follows the sim from its statistics, the sim being the
  truth (a load may change the player). Statistics built before the command was heard were taken for the truth as well. On a loaded
  machine they came up to 0.8 s after the taking and said that no one was played: the page let the nation go until the next, and
  what had been selected in between was dropped for good. `contextLost1938`'s first was red with it at six browsers, 6 of 24 on
  7ba1b7d5 and 9 of 24 on 16a7625f, 0 of 24 on `release-2026-12-18`. The race is older: a scratch spec that waits for such a
  message, 12 runs a commit, was red 1 on that release, 2 on e52467f3, 0 on bf9dd0ae, 1 on ba4fc89a, 2 on 0b68e873, 5 on
  f99c137e. It became common in this cycle, and no one commit is to blame.
- **Decision:** the statistics say how many messages of commands the worker had heard when it built them (`nationStats.heard`), the
  client counts those that have gone out (`SimClient.sent`), and the page passes over the player of statistics from before its
  own last word (`PlayerControl.take`, `release`). The rest of them is read as before.
- **Why:** a count and not a wait: the worker is as late as the machine makes it. Not the tick: of two statistics of one tick, the
  game paused, the first was the old one. The sim keeps the last word: a taking it refuses is let go with its answer, and a
  loaded world's player is followed.
- **Consequences:** `playerTaken1938.test.ts` puts the page's client and the worker's server together with the post between them held
  back: red with the guard taken out, or any of the four counts. `contextLost1938`'s first is green 24 of 24 at six browsers.

---

## ADR-1396 · 2026-12-22 · accepted (the user: "a visual polish pass keeping the idea of the new design style") · A name in the ink of the land it is on, neutral land unprinted

- **Context:** a nation's name took its ink from its nation's own colour in every map mode. The air's mode prints all land as
  bare paper and the sea's and the fallout's fade it, so most names there were white on cream. In the modes of sides
  (Alliances, Wars, Diplomacy, Puppets) land of no side was the grey from before the war-room table.
- **Decision:**
  - Land of no side is the map's own paper (`PAPER_LAND`, `#ede6cf`), which the air's mode and the faded land have had: what is
    printed in a colour is what the mode is about.
  - In a mode that prints other colours than the nations' own, a name is lettered for the land under it (`landInk`): the map's
    ink with a paper rim over a luminance of 0.24 (`LIGHT_LAND`), white with a rim of that ink under it, both solid. The two read
    alike there. By the mode, not by the nation: names on one colour are in one ink, whatever colours their nations have
    elsewhere. Two inks for every land, so no letter is drawn anew as incomes move the Income map's greens.
  - On the nations' own colours (Political; Diplomacy with none picked) a name is as it was: white capitals, the user's
    choice (ADR-1073).
  - The tags over formations and the enemy pointers are in Barlow, the counters' face, for the system's; a counter's number stands
    3 px clear of its ball, in the room the card kept for the flag look's band.
- **Why:** a printed campaign map letters in ink on bare paper and leaves the neutrals bare.
- **Consequences:** in those modes the least contrast of a name with its land is 3.65 by the colours (every nation in every mode,
  `nameInkModes.test.ts`) and 3.63 as drawn (`nameInk1938.spec.ts`, from the letters and the land on the page). On the nations'
  own colours it is 1.89 as drawn, as it was (white on Tibet's lilac). The frame times are as they were: the two builds alternated on
  the fast cores, the Income map with the game running 111 and 114 fps before, 112 and 117 after, no letter drawn anew; the
  political map (bench G) 102 to 120 far out and 51 to 64 close in before, 105 to 107 and 55 to 59 after (budgets 60 and 30).
  Two tests' measures moved with the picture. `coast1938`'s "an atoll is land" asked for 40 from the sea's colour, a figure
  of the navy sea: Japan's cream is 33 from the printed one and that sea's own shallows are up to 47. It asks for 24 and for the
  ink of a coast, which open sea has none of (R482). `tokens1938` measures a token's card right of its ball and over its
  strip, not its right half.

---

## ADR-1395 · 2026-12-22 · accepted (the user: "a visual polish pass keeping the idea of the new design style") · The war cards in ink

- **Context:** the war row's cards kept the type they had as buttons, Arial in its regular weight, and a quiet war's names were
  brown on grey. The mockup the user accepted has the names in ink and the score in red.
- **Decision:**
  - Barlow, the names in its Bold and in ink on both cards. The grounds are lighter, a battle's still red-washed and a quiet
    war's grey, its swords dim (PLAN 7.4f35).
  - The score is in the colour of who is ahead, as the bar under it has them: the attackers' red, the defenders' blue
    (`#2a4f94`, 6:1 on either ground), muted at 0. The mockup's red one is a war its attackers lead.
  - A line is 16 px, what the swords' and the skull's own face made it: the cards are as high as they were. Barlow's are 3 to 7 px
    narrower, so a phone's row drops an ally count ("& 2") less often.
  - The row is measured again when a face comes in after it.
- **Why:** who fights whom is what the row is read for; a red "-11" would say the attackers are ahead.
- **Consequences:** `warBannerRows1938.spec.ts` has the scores by their sign, the row laid again and a phone's swatches whole
  (R481), `toBattle1938.spec.ts` the names' ink on both cards.

---

## ADR-1394 · 2026-12-22 · accepted (the user: "a visual polish pass keeping the idea of the new design style") · Room between what is pressed, and one face of type

- **Context:** History's filters and the editor's rows were written as God Mode's rows (`god-row`), whose layout held in God Mode's
  tab alone: there each button stood on the next, 0 px apart, each row on the one below. A button takes the browser's own
  face, Arial, unless a rule gives it another: the tabs, the ×, the nations' chips, the lists and the fields had it.
- **Decision:**
  - A row of controls is laid alike in every panel, 5 px between two controls; a panel's own rule for a row is over it (`:where`),
    so Relations' filters, laid for a phone on its side, are as they were.
  - History's two lists share a row. On a phone on its side the filters are two rows for three, and the list is longer.
  - An alert's words take the room there is, so the buttons of every row stand in one column at its right.
  - With the editor open the map key stands at the top left, a narrow desk's place for it (ADR-1140 (b)), and gives way to a
    nation's panel there: the foot of a tall editor lay on it. Beside the editor it stood where one paints.
  - Every word is in Barlow or its condensed. The × is a third larger in it, as large to the eye as Arial's was.
  - The folded ranking is as wide as its name (R479).
- **Why:** two buttons that touch read as one, and are pressed for one another; a second face says two things were made at
  two times.
- **Consequences:** History's and the editor's rows are 8 px apart where they touched; both panels keep within the screen.
  `tableLook1938.spec.ts` measures both of every state (`near`, `face`). The war cards keep Arial until R471.

---

## ADR-1393 · 2026-12-22 · accepted (the user: "a visual polish pass keeping the idea of the new design style") · What R454 did not open is dressed as the table

- **Context:** ADR-1381 rewrote the plates' block of the style and swept the panels a click opens. What needs a game to run,
  a nation to be played or a second click was not swept, and its base rules, some after the block, kept the plates' colours:
  the charts (labels 1.06:1 on cream), the time-lapse, the director's caption, a nation's menu, the Build tab's kinds, the
  title's Advanced form.
- **Decision:**
  - Each is mended at its own rule, not by another override below it.
  - What holds controls that run something is a rail, as the clock and the toolbar are: the time-lapse and the strip over a
    battle fought by hand. What says something is paper: the director's caption is a slip with its date in red, as a
    note's of the news.
  - Gold stays a fill alone. "Playing Germany" and the title's year are the dark gold.
  - A panel's groups are headed alike: Settings' were in gold, the others' in the muted ink.
  - With a time-lapse open on a desk of 1400 px or less the map key stands over its rail: it lay on the ×.
- **Why:** a state nobody sweeps is where an old rule stays. The spec asks every state the same questions, the plates'
  own colours among them, so that one left over is found by its colour and not by eye.
  - A sign may be dim to say something: a quiet war's swords (PLAN 2.14f5b3, under half as strong) are the one thing the
    spec leaves out of its 4.5:1.
- **Consequences:** the map key moves while a time-lapse is open; on a phone the time-lapse's slider gives a few px to Play,
  whole again; the caption is within 1 px of its size. Every other box as it was. `tableLook1938.spec.ts` (new).

---

## ADR-1392 · 2026-12-22 · accepted (the user: "Yes", to the tags' cream look) · The tags over formations are cards too

- **Context:** ADR-1390 left the tags of T2 and T3 dark with gold figures: the last label of a unit that was.
- **Decision:**
  - A tag is a card of the tokens' (`TOKEN`): cream, a fleet's sea-blue, with an ink edge, its strength and its name in ink
    and the bar in `CARD_BAR`'s colours. The red edge of one in contact, the strip of its nation's colour, the line to
    its elements, its size and its place are as they were.
  - The card is solid; the dark plate let a fifth of the ground through.
  - The picked formation's is white, in the frame it had. It was a lighter dark.
  - The flag's frame is ink where it was light (ADR of R81d): a white stripe at a flag's edge is now what would be lost.
- **Why:** as ADR-1390: a zoom step should not change what a unit's label is made of.
- **Consequences:** `tagCards1938.spec.ts` (new) reads every tag in view from the canvas; bars from 0.33 of full strength up
  were among them.

---

## ADR-1391 · 2026-12-22 · accepted (the user: "Norway looks drawn on the wrong place?") · A nation's name keeps to its own land

- **Context:** "NORWAY" lay across Sweden. Since ADR-1082 a name is turned at most 30 degrees, on one line through the
  middle of its land. Norway bends about Sweden: that line ran 0.71 of its length over Sweden and Finland and came back
  in the far north, so it was long enough to be kept over the line along the land. Nothing asked whose land it lay on.
  The same in kind: Iran after its partition (0.46), Afghanistan (0.41) and others of 1991, Indochina (0.17).
- **Decision:**
  - A line with more than `MAX_STRAY` (0.15) of it on another nation's land is cut to its longest stretch that is not. The
    two ways of laying a name are weighed after that, by the old rule. Norway's goes along the land, at 42 degrees.
  - A name this changes is then given the room there is: its line slides sideways to where the neighbour's land is
    furthest, on its own land for three quarters of its way, and its letters are no taller than reach that land. The sea
    is room: Norway's N stands on the shore.
- **Why:** the 30 degrees were asked for so that names read upright; a name on the wrong country reads as that country's.
  Cutting every line would have moved names that nobody missed.
- **Consequences:** of 83 to 140 names on each of six yearly starts the ones that strayed move (none in 1941, one or two
  in most years, seven in 1991) and the others are the same to the bit. The cost is as it was (some 90 ms). Norway's
  letters are smaller than they were. `nameOnLand1938.spec.ts` (new), `nationLabels.test.ts`.

---

## ADR-1390 · 2026-12-22 · accepted (the user: "Fix all three") · The T1 markers' plates are the tokens' cards

- **Context:** ADR-1384 made the counters of T0 cream tokens with ink figures. One step in, a formation's strength was
  still on a near-black plate with gold figures, and so were a stack's "×n" and a retreat's badge.
- **Decision:**
  - The three are small cards: an ink edge of a px within the old plate's own rectangle, cream in it, ink figures. A
    fleet's are the navy token's sea-blue. The colours are in one file for both, `tokenColours.ts`.
  - The bar's colours are darker (`CARD_BAR`), as light green and yellow do not read on cream: each 3 to 1 or more on both
    cards; the figures 7 to 1 or more.
  - The retreat's « is two strokes of 1.6 px in a burnt orange. The font's, light on dark before, was a pale smudge on
    a light card.
  - A number too long for the card (a stack's "123.4k") is set a little narrower, within the edge.
  - No tilt and no shadow: markers stand close, and one turned would lean on its neighbour.
- **Why:** one zoom step should not change what a unit's label is made of.
- **Consequences:** a marker's size, place, stacking and click are as they were. The box over the card keeps its dark
  outline. The tags over formations at T2 and T3 (`tags.ts`) are still dark with gold figures: in ROADMAP's found list.
  `markerCards1938.spec.ts`, `tokenColours.test.ts` (new).

---

## ADR-1389 · 2026-12-22 · accepted (the user: "Fix all three") · The worker's labels and its air map cost a third of what they did

- **Context:** `directorFights1938`'s replay from 1941, two at a time, stepped 9,865 to 10,516 of the 11,000 hours it asks,
  before the war-room table and after it alike; alone it had 11,478. The worker lets no hour go (ADR-1345), so it had not
  the time. Measured in Node on that world (`SimServer`, four days a second, the page's turns): 7.5 ms an hour of the
  10.4 there are, and of those only 3 to 3.6 the sim's. A fifth of all was `airHolders`, who holds each air zone for one
  map mode, twice a day whether looked at or not: a `Map` asked at each cell of the world. A seventh was the nations' names
  (`deriveNationLabels`), every 2 s: an array of arrays made for each cell of the flood.
- **Decision:** both are the same functions written without that. `airHolders` keeps a flag for each zone flown in and the
  controller last seen there, and asks the map only where that changes. The flood has one typed stack and looks at its four
  neighbours in the old order; the cells of a name go in typed arrays of their component's size.
- **Why:** nothing is told later or left out, so there is nothing to weigh. To send the air only while its mode is on was
  the other way: a message and a state more, for the 7 ms a call that are left.
- **Consequences:** the eleven yearly starts tried from 1939 to 1991, 30 hours on: names and holders the same to the bit;
  names 280 to 315 ms before, 73 to 82 now; holders 18 to 23 ms, 6 to 8. The worker's hour is 6.0 ms, over a longer stretch
  of the war. `directorFights1938` from 1941, two at a time, in turn: old 4 of 4 red, new 11,471 and 11,521, old again
  10,321 and 10,362. No bar moved. The sim reads neither, and the pinned hash is as it was.

---

## ADR-1388 · 2026-12-21 · accepted · A photograph in the dossier

- **Context:** R461, the last of ADR-1380's table: the nation panel is a folder's sheet with a flag, stamps and numbers.
- **Decision:**
  - A 52 px print with a white border and a paper clip, floated right of the traits, the land and the share, turned up to
    5° by the nation's own tilt. The Army row, whose numbers are the longest, starts under it.
  - What it shows is the nation's countryball by `drawBall2d`, the map's own drawing, with no hat or weapon, of the flag it
    flies now (`FlagStore.photoOf`, made when first asked for and again when the flag changes). No picture of a person, and
    nothing loaded.
  - It is a decoration: hidden from a screen reader, and it takes no press.
- **Why:** the folder reads as one kept on somebody. In the header it would have taken the name's width on a phone.
- **Consequences:** the overview is up to one row taller for a nation with one line of traits. `dossierPhoto1938.spec.ts` (new).

---

## ADR-1387 · 2026-12-21 · accepted · A battle's end and a war's end are stamped

- **Context:** R460, ADR-1380's stamps. A diorama's end was a word in gold or red; a war's end was a line of the news.
- **Decision:**
  - The end card's word is a rubber stamp (a double border and condensed capitals, turned 4°), green for a battle won, red
    for one lost, brought down 0.34 s after the card and landing with a thud at 0.64 s; land and sea.
  - On the map, the alert that tells the played nation its war is over has a stamp, turned 7°: VICTORY, DEFEAT, PEACE where
    the peace gives every place back (under the sim's `WHITE_PEACE`), or WAR OVER where none was signed. The card of the
    nation's end has FALLEN. A war of others, which no alert tells, has none.
  - The outcome is the sim's: it keeps the last 64 peaces it signed with their lead and both sides (`World.peaces`), which
    it never reads and which is neither saved nor hashed, and the worker stamps the player's alert by them. Read from the
    page's last statistics instead, a week's war was a day or two behind: Germany's victory over Luxembourg was a "peace".
  - A stamp comes down once: shown again (the settings closed), it is there. With reduced motion it is there at once and
    the thud with it. The thud is a sound of its own (`stamp` in `ACT_NOTES` and in the diorama's), made of two falling
    tones and a slap of noise; on the map it is on the news's channel, with its setting.
- **Why:** an end should be felt, and the played nation's news said only "made peace with", whoever had won.
- **Consequences:** `stamps1938.spec.ts`, `warStamp.test.ts` (new). The pinned hash of seed 99 is as it was.

---

## ADR-1386 · 2026-12-21 · accepted · The diorama is a board on the war-room table

- **Context:** R459, ADR-1380's third mockup. The dioramas' picture filled the window, its cards and bars over it in a
  style of their own.
- **Decision:**
  - The canvas stays the window's size, so its camera, the fitting of the field between the bars and the ball widths of
    the hand-over (R395) are untouched. It is clipped (`clip-path`) to a board between the cards and the rails, in a
    wooden frame, the felt about it the page's own ground (`board.ts`; the edges are CSS variables kept as the bars and
    the window change). What is clipped away takes no press: no order goes to a place that is not seen.
  - The frame begins under the card that ends first, and the taller cards lie over its edge, as things laid on it. A
    phone has 3 px of felt and 4 px of wood, a desk 12 and 8. A phone's open drawer lies over the board, which stays.
  - No frame while the camera is the map's (`mapShare` over 0.6: under the clouds and as they part), and none as the
    battle is left for the map: the picture is the whole window's, and the board closes on it in 0.6 s (at once with
    reduced motion).
  - The cards cream, with the condensed capitals, the sides' turned 0.8° (straight on a phone); the rails dark with
    cream tabs, gold when chosen; the hint a yellow note with a pin (it was a dark plate, R448), straight and unpinned
    in a phone's strip; the minimap a sketch on a sheet of paper: pale washes, an ink line round waters, towns and
    walls, a pencil's trees, peaks, slopes and reeds, the balls in the sides' printed colours. The minimap is not turned:
    a press on it is a place.
- **Why:** the battle is fought on the table the map lies on.
- **Consequences:** `dioramaBoard.spec.ts` and `dioramaBoard.test.ts` (new); `printedSea1938.spec.ts` reads that the
  picture is whole as the diorama takes over and framed after. `dioramaTouch.spec.ts`: a mode's button that is off is
  the table's cream, `rgb(251, 246, 232)`, where it was white. `dioramaHint.spec.ts`: under the hint of a phone's
  strip is the felt (the page's body), where the field ran on under the bars; a control there fails as before. A camera leant low still sees its sky, inside the frame.

---

## ADR-1385 · 2026-12-21 · accepted · What lies on the table is tilted; the nation's panel is a dossier

- **Context:** R458, ADR-1380's tilts. R457 turned the counters by a hash of their key.
- **Decision:**
  - One hash for every tilt (`src/shared/tilt.ts`: `tiltDeg(key, most)`), so a thing lies the same way each time it is
    seen. In the page the `rotate` property turns what is drawn and moves no box of the layout: a note of the news up to
    1.2° either way by its event, a war's card up to 0.8°, a trait's stamp up to 2.5°, the map key 1°, the nation's
    panel 0.4° about its top left corner, its foot to the page's edge, so that its right side stays off its neighbours.
  - Straight under a mouse (`hover: hover` alone) and with the keyboard in it. A card that comes is laid down turned
    3° further (the panel 1.4°) and settles in 0.35 s; with reduced motion nothing moves. The rails, the tabs and the
    clock are never turned; on a phone the panel and its foldable key are straight and do not settle, a note 0.7 of its
    turn.
  - The nation's panel is a folder: its frame the folder's card, a tab over its head with its name (drawn from an
    attribute: the page's text has the name once), its traits red stamps. A formation's panel, the same class, has the
    folder and no tab. A note of the news has a red pin.
  - The war row is measured with its cards flat (`war-flat`): a turned card's corner counts in the row's `scrollWidth`,
    and the row took itself for too wide and dropped a war. No transition on a war's card, which each measuring would
    start.
- **Also:** three texts pale on the cream cards since R454 (the map's tooltip, its nation's line, the head of a nation's
  menu) are ink, and the phone's lit Diplomacy button is gold as the other chosen ones. A town's dot no longer shrinks
  and dims in one frame as its name takes another side of it (R446's fault): it follows the name going out as well as
  the one coming in.
- **Why:** things put down by hand lie a little askew; what is pressed must not.
- **Consequences:** `tableTilt1938.spec.ts` (new); `warRoomContrast1938.spec.ts` reads the tooltip, the menu and the lit
  button; `cities.test.ts`: the dot while its name moves. Two specs count the war row's rows by where its cards are laid
  out, and three checks of its width lay them flat first; `landingsBarPanel1938` waits for the panel to settle before
  its click (Playwright, trying again on a moving button, scrolled the panel's head away). No bar was changed.

---

## ADR-1384 · 2026-12-21 · accepted · Counters as tokens on the table

- **Context:** R457, ADR-1380's counters. The counters of T0 were dark plates with gold figures (ADR-1083, R93), a
  navy's a dark blue one with a pale hull.
- **Decision:**
  - Each counter is a card (`TOKEN` in `counters.ts`): an army's cream `#f6efda`, a navy's pale sea-blue `#cfe2ee`, an
    ink edge, its figures in ink (`#2e2c28`; a navy's `#1f3d5c`, its hull `#2f5f8a`), "+n" in the muted ink. Under it
    a hard shadow, the card again a px and a half down (a blur on each counter would cost frames).
  - Its nation's colour a strip: in the classic look the band under its flag at the left end, as before (R112); in
    the ball look, whose ball is over that end, a strip of 2 px along the card's foot.
  - Turned about its middle by `counterTilt(key)`, a hash of the counter's key (its nation and its cell of the grid),
    between −3° and 3°: the same on every frame for the same counter; a counter that splits or merges is another and
    may lie otherwise. Its place, its box for a click and its fold are as they were: the turn is drawn, not laid out.
  - A hero's counter is the same card, not turned (its picture is cached square).
- **Why:** the counters as the tokens a war room moves on its map.
- **Consequences:** `tokens1938.spec.ts`: in both looks, every token's right half a light card with ink figures, and
  the same pixels a frame later; `counters.test.ts`: the turn's range and spread. The markers of T1 keep their dark
  plates: a found item.

---

## ADR-1383 · 2026-12-21 · accepted · The printed map: a blue-grey sea, ink coasts and borders, the sheet on the felt

- **Context:** R456, ADR-1380's map. The map's sea was navy (`0x1d3557`), its coasts the land's colour darkened, its
  borders a dark line of the coast's width; the dioramas' water a deep blue under a pale haze.
- **Decision:**
  - The sea is the printed blue-grey `PRINTED_SEA` (`#b2c7c5`, `src/shared/printedSea.ts`), palette entry 0. Its relief
    is kept and set about the light colour: at T2 and T3 the ocean's basins `SEA_DEEP` = `PRINTED_DEEP` 0.96 of it and
    the shelves `SEA_SHALLOW` 1.16 (1.32 to 0.72 on the navy: 1.32 of a light colour is white); at T0 and T1 the far
    shades 1.14 to 0.97 (1.2 to 0.8). The shore's wash a pale blue-grey, its foam near white.
  - Every coast an ink line (`--ink`, `MAP_INK_RGB`) on the land's side, a pixel deep at the least at every zoom. At
    the far zooms (under 3 device px to a cell) the coast's distance is read from the four pixels about each one as
    well as from the screen's derivative, which is taken over squares of four pixels and missed a coast between two
    squares: one coast pixel in three had no ink at the world's zoom. A nation's border a finer ink line, 0.6 of the
    coast's width and 0.38 device px at the least.
  - The sea-control, air and fallout modes fade the land toward the paper (`FADED_LAND`, `#ede6cf`), not the grey of
    0.78 (`0xc7c7bf`), which is the printed sea's own lightness; the air mode's sea is the sea's.
  - A ship of a hue near the sea's is made darker, to `SHIP_SEA_DARK` 0.42 within 25° of it (on the navy it was made
    lighter, to 0.6): a light hull of the sea's hue is lost on the light sea.
  - The sheet on the felt: a frame over the map's edges (`.map-sheet`, `MapView`), felt 6 px, then the paper margin
    `#efe6cf` and its edge (3 px of felt and 2 of paper on a phone). It draws over the map and under the cards, takes no
    press, and the map keeps its size. R214's sea past the map's top and bottom is unchanged: the sheet is the view's,
    as on the mockup (`docs/design/war-room/game-desk.png`).
  - The dioramas: their water is the map's open sea (`PRINTED_SEA` × `PRINTED_DEEP`) by the camera's `mapShare`, 1
    while it waits under the clouds, where it took over from the map and while the clouds part (1.1 s, the overlay's
    `PARTED_MS`), falling to 0 by the end of its way down, rising again on its way back up; eased, so that a hand on the camera, which ends the way down, makes
    no jump. The sea diorama's haze and sky ground by the same share (its pale haze lightened the printed water by 19).
    Come down, the water is its own blues and waves (R430, R452, R453).
  - The page's ground, the title's previews' ground and the benches' sea the printed sea's or the felt.
- **Re-pinned:**
  - `coast1938.spec.ts`, `coastPicture1938.spec.ts`: the sea `[0x1d, 0x35, 0x57]` → `PRINTED_SEA`; the off-map rows
    "blue by 20 over its red" → the printed sea, flat or at the deep's shade, within 8.
  - `seaControl1938.spec.ts`, `fallout1938.spec.ts`: the faded land toward `FADED_LAND`, not `0xc7c7bf`;
    `airControl1938.spec.ts`: its land `FADED_LAND` (`0xccccc2`), its sea the sea's (faded 0.45 toward `0xc7c7bf`).
  - `shore1938.spec.ts`: the sea `PRINTED_SEA`; foam lighter than any of the sea (r > 228, g > 236, b > 232; on the
    navy "light and bluer than any land", which the printed shelves are). `title.spec.ts`: the previews' sea.
  - `scenarioPreview.test.ts`: the previews on the printed sea, the coast 90 % ink and a border 65 % (a border 80 % of a
    near black, a coast 0.75 of the land); the three previews made again (`npm run data -- --previews`).
  - `seaDepth1938.spec.ts`: the bank against the ocean as a step of CIE L*, 4.7 at T0 and T1 and 6.8 at T2: the steps
    the ratios of luma 1.25 and 1.4 asked of the navy sea (a ratio of luma on a light colour asks several times the
    step of lightness). Measured: 10 and 13.
  - `seaShade.test.ts`: an ocean basin 0.95 to 1 of the sea's colour (under 0.8 on the navy); `tint.test.ts`: the
    sea's hue 174 (215), and the ships' rule turned about.
- **Why:** one printed sheet for the map and the dioramas; a light sea lets the ink of the coasts read, as a printed
  campaign map's does.
- **Consequences:** `printedSea1938.spec.ts`: the coasts at the world's zoom inked (over 9 in 10, at 1 and 3 device px
  to a CSS px), the open Pacific within 12 of the printed sea, the sheet's felt and margin, and the map's sea and the
  sea diorama's within 18 a channel as it opens, its water its own once down. Of the nations Austria (`#d4d4d4`) is the
  nearest the sea (ΔE 9.9), and has no coast; `recolour1938h.ts` keeps new colours clear of the printed sea.

---

## ADR-1382 · 2026-12-21 · accepted · The table's type: Barlow and Barlow Condensed (supersedes ADR-444's Lato)

- **Context:** R455, ADR-1380's type. The user gave leave to add the packages ("Yes, install them").
- **Decision:**
  - `@fontsource/barlow` 5.3.1 and `@fontsource/barlow-condensed` (SIL OFL 1.1), bundled as Lato was: the faces come
    from the build, no other host. `@fontsource/lato` goes.
  - The game reads in Barlow, its Medium (500) for running text (Barlow's Regular is lighter than Lato's), Bold and
    Black as before. Titles, a group's head, the clock and the dates are Barlow Condensed; the headings of the bars,
    the ranking, the legend and the title's cards in its spaced capitals.
  - The map: the nations' names in Barlow Condensed ExtraBold (800) capitals (`NAME_FONT`, `NAME_WEIGHT`); the
    cities and the counters' and markers' numbers Barlow Bold (`MAP_FONT`, `UNIT_FONT`). The names' size rule is as it
    was: a condensed name is narrower at the same size, so it stands within its land more easily.
  - The dioramas load the same faces (`src/app/diorama/fonts.css`, linked from `diorama.html`), their floating words
    in the condensed face.
  - `warRoomType1938.spec.ts`: the faces load, from the page's host alone; no label of the game's own is clipped by
    its box on the title, the map or any panel, at 1280 × 800 and 390 × 844. A name of the world's (a nation, a war, a
    unit) that is shortened with an ellipsis by design is not the game's own and is not weighed.
- **Why:** one printed-map voice for the map, the panels and the dioramas; the condensed capitals fit names and dates
  in today's widths.
- **Consequences:** a new label is held to its box by the spec; a canvas that draws text names `MAP_FONT` or
  `NAME_FONT`, never a face of its own. A canvas that measures the page's text for a layout measures it at the page's
  weight too: the relations graph measured its labels at the canvas's 400 while they drew at 500, and two of seed
  39939's overlapped (`RelationsPanel.tsx` now reads the body's weight).

---

## ADR-1381 · 2026-12-21 · accepted · The table's surfaces: how the cards are drawn, the rail's inks, what text is weighed

- **Context:** R454 puts ADR-1380's surfaces on every panel without moving a box.
- **Decision:**
  - A panel keeps ADR-762's 5 px transparent border; its 2 px ink edge is an `outline` drawn inside it
    (`outline-offset: -2px`) and the card's paper fills the border box. A tab's 2 px is a 1 px border and a 1 px ring
    inside it. No width, padding or border width changes.
  - `--ui-accent` is gold, a fill only; text that was gold is `--ui-accent-ink` (`#7d5800`, 5.6:1 on the card). Tabs,
    fields and gold buttons take `--ink`, never `--ui-text`, so a ground may set its own text colour.
  - The clock and the toolbar are the rail (`#3a3226`): they set `--ui-text` to paper and their own muted, gold, red and
    green inks for words on the rail; More's drawer inside the bar sets the card's back.
  - The ranking's bars keep each nation's colour; the name and the figure on them are ink on a paper halo, read on the
    bar and on the card past its end.
  - The plates that stood on their own dark ground (the first cue, a nation's end, the battle's summary, a landing, the
    player's alert, the world being built, the news's toggle, the relations graph) are cards or a sheet too. The
    director's caption keeps the film's dark band: it is the camera's, not the table's.
  - `warRoomContrast1938.spec.ts` weighs every visible piece of text on the title, the map and each panel at 1280 × 800
    and 390 × 844 against its ground: 4.5:1, 3:1 for large text. The ground is the nearest opaque fill or gradient;
    text on a halo of a pixel or more is weighed against the halo too; lettering painted by its background or outlined
    in ink (the title's name, a logo) is not weighed.
- **Why:** the user's look with no layout spec moved; a token that is a fill and a text colour at once cannot be gold
  and readable both.
- **Consequences:** a new colour for text goes through the tokens, and the contrast spec finds one that does not.

---

## ADR-1380 · 2026-12-21 · accepted · The war-room table: one look for the map, the dioramas and the title (supersedes ADR-762)

- **Context:** the user, of mockups on a Design canvas private to them: the game in the diorama's look, at today's
  sizes, on khaki, then a look for the map and the diorama both; the war-room table picked and its tilts liked ("Yes
  all this seems good. Let's do it."). The mockups' pictures: `docs/design/war-room/` (`game-desk.png`,
  `game-phone.png`, `battle.png`; the same-size boards; the title's four grounds).
- **Decision:** the map is a printed campaign map on khaki felt; a diorama is that table seen close, its field a board
  in a wooden frame. Every box keeps today's size and place; only its surface changes (ROADMAP R454–R461).
  - Ground: felt `#8f9b63`, darker to `#76824f` at its edge. Paper: cards `#f6efda`, tabs and sheets `#fbf6e8`,
    a folder `#e6cc8f`, a note `#f4e38c`, the map's margin `#efe6cf`. Ink `#2e2c28`, muted ink `#6b5a3a` (4.5:1 on
    the cards), stamp red `#9b2c22`. A rail `#3a3226`. Active: gold `#e8b931`, a fill only, never text on paper.
    Sides: blue `#3a6fc4`, red `#c8402f`. The printed sea `rgb(178,199,197)` with its relief.
  - A card: a 2 px ink edge, 6 px corners, a hard 3 px shadow of ink at 55 %; the 5 px of ADR-762's frame are kept
    in all (edge and padding), so no box moves. A tab: 2 px ink edge, 5 px corners, on a rail or a card.
  - Type: Barlow, its condensed capitals for names, dates and headings (R455).
  - A tilt only for what lies on the table (notes, tokens, cards, stamps), from −3° to 3°, fixed by the thing's id;
    never for what is pressed (rails, tabs, the clock).
- **Why:** one idea that explains both views: the diorama is the table leaned over. Cream cards with ink read over a
  busy map, and khaki is the table itself.
- **Consequences:** ADR-762's gunmetal plates, rivets and brass go. Tokens that were both a fill and a text colour
  (`--ui-accent`) are split. The specs that read the panels' or the sea's colours are re-pinned to the new look.

---

## ADR-1379 · 2026-12-20 · accepted · The sea's haze thins as the camera stands farther off

- **Context:** R453. The sea's haze was of one density however far the camera stood; a phone's opening, upright,
  stands 130 units from the battle where a desk's stands 79, so its field lay under a haze half as thick again.
- **Decision:** the density is the clear day's (`look.haze` × 0.55) out to 80 units from what is looked at, and that
  times 80 ÷ the distance beyond: the haze over the field is never thicker than at a desk's opening.
- **Why:** the haze is for the far sea and the horizon, not the battle; the land's diorama does the same
  (`hazeAtField`, ADR-1270).
- **Consequences:** drawn far out, the sea hazes later; the horizon still fades into the sky.

---

## ADR-1378 · 2026-12-20 · accepted · The sea's light is a sea's: the rows' slope to the horizon, the sky and the sun in it

- **Context:** R452. From the opening's height R450's waves read as dark strokes: the light was stepped into two or
  three flat tones, and a net of white foam lines (R430) over the whole sea was the strongest thing in it; past the
  field the water was flat.
- **Decision:** the water's light is the slope of the rows (`waveLight`, written from the same figures as
  `waveAt`, out to the horizon, with two short ripples that no ship rides), a little steepened: the body darker on
  the side from the sun and green-blue at a high crest, the sky's colour as the water turns from the eye (Schlick),
  the sun's glitter. A wave whose length is under some five pixels is left out. The foam net stays only close in;
  whitecaps are a narrow band, at least a pixel wide. The ships' heights are R450's: the far rows are light alone.
- **Why:** a row reads from far by the light on its two faces, not by lines; the user allowed less stylized water.
- **Consequences:** the sea is no longer a toon sea in tones; the ships and their marks stay drawn as they were.

---

## ADR-1377 · 2026-12-20 · accepted · God Mode's choices stand over a phone's folded strip, not in its drawer

- **Context:** R451. On a phone the dioramas' God Mode (R431) was in the ☰ drawer, which covers the field upright
  (land: 29 % of the height left), so a tap meant for the field could land on the drawer; at sea the drawer shut at
  each ship set down.
- **Decision:** turning God Mode on shuts the drawer. Its sides and kinds stand over the folded strip, smaller, and
  are not in the drawer; the hint saying what a tap does stays up while it is on; a ✕ at the panel's end turns it off,
  on a desk as well.
- **Why:** God Mode is many taps in a row on the field; its choices must stay at hand and the field open.
- **Consequences:** the hint's "God to stop" is "✕ to stop" on both pages.

---

## ADR-1376 · 2026-12-20 · accepted · The diorama's sea stands in waves that the ships ride

- **Context:** R450. The water was a flat plane with tones that moved; each ship rocked on a beat of its own.
- **Decision:** three rows of waves before one wind, the crest sharper than the trough (e^(sin−1)), bent a little and
  coming in sets; written once in `seaWaves.ts` and given to the shader as text from the same figures. The water is a
  net of 240 × 240, fine over the field and coarse to the horizon, where the waves are gone. A ship's height and its
  lean are the water's under its bow, stern and sides; what lies on the water (its ring, halo, wake and foam,
  torpedoes) is lifted point by point by its material. The tones are a wave's height and the side the sun is on.
- **Why:** the height in the vertex alone, no sideways push: one function then answers "how high is the water here"
  for the ships, the clicks and the marks. The battle knows nothing of it.
- **Consequences:** a click on the sea finds the water's height there; the shells' marks are on the waves.

---

## ADR-1375 · 2026-12-20 · accepted · The open sea is a ground of the title's Battle form

- **Context:** R449. The diorama's sea battle (ADR-1293) was reached from a land battle's own controls alone.
- **Decision:** "Open sea (fleets)" is the last of the form's grounds. With it the form asks for the two sides alone and
  says what fleets they have; the kind of battle, the weather, the forces and the aircraft are put away, and kept for a
  return to land.
- **Why:** a ground and not a second form: the sides are the same choice, and the title has no room for another card.
- **Consequences:** every nation offered may sail, Hungary too. The fleets are the sea page's own (`sampleSea`).

---

## ADR-1374 · 2026-12-20 · accepted · The dioramas' controls in one order; the hint on a dark plate

- **Context:** R448. The sea's controls ended "New battle, Land battle, God Mode" and had no way to the title;
  the land's end "God Mode, New battle, Sea battle, Main menu". The hint was white text with a shadow, over snow,
  foam and sky.
- **Decision:** both pages: the clock, Sound, Auto-battle, (the land's choices), God Mode, New battle, the other
  battle, Main menu. The hint stands on a plate of the ink's colour at 0.78, edged as the panels are; it takes no
  press, as before (R370), and an empty hint has no plate.
- **Why:** a dark plate and not the panels' paper: the hint's word of news is gold, which paper does not show, and
  a paper plate across the field's middle would be the largest thing on it.
- **Consequences:** none for the sea's opening, which was measured and held (the player's fleet 36 % of the
  width, no horizon in the view once the sweep is done).

---

## ADR-1373 · 2026-12-20 · accepted · A phone upright: the bar is one row, the rest in More's drawer

- **Context:** R447. PLAN 7.169 (critic runs 19 to 21) made the phone's bar wrap onto rows so that no button was
  off the view with no sign of it; with the director, Relations and Diplomacy since, that was four rows at 375 px
  wide, 125 px, and the map had 63 % of the height.
- **Decision:** at 600 px wide or less (`UPRIGHT_QUERY`; a phone on its side has the width, and keeps its bar)
  the bar is one row: Cancel as a cross when there is one, Pause, the speed as "×5", "God", "Map", "More". More
  opens a drawer on the bar's top with Diplomacy, the director, Statistics, History, Relations, the Editor,
  Settings and the date. The drawer is drawn in the UI layer as the map's menu is (PLAN 7.159), so the bar is no
  taller and nothing that stands on the bar moves. It stays open while its buttons are tapped; More again, Escape
  or a press elsewhere shuts it. More is lit while anything in the drawer is on (not Statistics: the ranking is in
  view, folded). On the replay the date and the track's next event stay in the bar, a second row.
- **Why:** the map is what a phone has least of. A button named More is the sign the critic's runs asked for.
- **Consequences:** PLAN 7.169's AT is restated for a phone upright: every tab is whole, in view, the top thing at
  its middle and tapped open and shut, with More opened first for those in the drawer; nothing scrolls. R273's 28
  px holds in the bar and the drawer's buttons are 32. `speed-label` reads "×5" and `god-btn` "God" there, with
  their whole names for a reader. Diplomacy, the only way to a nation's menu by touch, is two taps upright.

---

## ADR-1372 · 2026-12-20 · accepted · A town's dot steps back with its name

- **Context:** R446. A town has a dot from farther out than it has a name (`dotMaxMPerPx`, `nameMaxMPerPx`), and
  a name that finds no clear place is left out: at 16 px a cell Germany was 46 white dots without a name among
  24 with one, all one size by the town's.
- **Decision:** a dot is drawn at 0.7 of its radius and 0.55 of its opacity when its name is not drawn, at its own
  when it is, between by the name's opacity (so it grows as the name fades in). A capital's dot is always whole.
  What the pointer finds (`dotAt`) is the dot's full radius and four px, as before.
- **Why:** the dots with names are the ones a reader can use; the others say "towns here" and need no weight.
- **Consequences:** a town's dot changes size when its name gives way to a counter. The layout's places for names
  are by the full radius, unchanged.

---

## ADR-1371 · 2026-12-20 · accepted · The Terrain mode's colours are the cubic spline of sixteen cells

- **Context:** R444. A terrain class is one of twelve by cell; the Terrain mode blended the four nearest cells'
  colours in straight lines, which is continuous and creased along the lines through the cells' middles: a wood of
  a few cells read as a stack of squares at 5 px a cell.
- **Decision:** the colour is the sixteen cells' about the place weighed by the cubic B-spline (the weights of the
  borders' fields and the hillshade's heights), in the Terrain mode alone.
- **Why:** no crease, at sixteen reads of a texture in one mode's pixels.
- **Consequences:** a cell of one class among others is a soft spot of 0.44 of its colour at its middle, not a
  square of all of it: the mode says what the land is like thereabouts, and the cell under the pointer is still
  told by the tooltip. The ground's cast at T2 and T3 is the four cells' blend as before.

---

## ADR-1370 · 2026-12-20 · accepted · God Mode's tools: a mark each, in two groups and undo

- **Context:** R443. Ten buttons of one shape and colour in the order they were built (Revolt, Spawn nation,
  Breakthrough, Territory, Nuke, Found city, Raze city, Set down, Pancake, Halve).
- **Decision:** two groups, a line between them on a desk: what remakes the map and its armies (Spawn nation,
  Territory, Found city, Set down, Breakthrough), then the disasters (Revolt, Nuke, Raze city, Pancake, Halve),
  whose buttons have a red edge; Undo, when there is one, is a group of its own after them. Each button has a mark
  before its name: one SVG path of lines and arcs on 16 × 16, drawn in the file, in the button's ink.
- **Why:** a group says what kind of thing a click does before its name is read, and the disasters are the ones
  not to click by mistake.
- **Consequences:** the tools' order changed (their test ids and names did not). On a phone a group wraps onto
  rows of its own, without the line.

---

## ADR-1369 · 2026-12-20 · accepted · A nation's name is faint, letter by letter, under what stands on it

- **Context:** R441. A nation's name is laid along its land's spine, and the land's armies stand on the same land:
  "GERMANY" ran through Berlin's counters, a white letter round each number. City names keep clear of counters by
  moving (`nameObstacles`); a nation's name has one place worth having.
- **Decision:** the name stays where it is, and each letter is drawn by how much of its upright box lies under the
  cover that hides most of it: whole when clear, 0.18 of the name's opacity with half or more under, between by
  the share. Covers: the counters or T1 markers that are shown, the capitals' flags, God Mode's pancake, as the
  last frame laid them out, each by its own opacity (a flag that fades in takes the letter with it: with the
  covers whole at once `labelFades1938` saw the letter pop). Per letter and by a share, so a counter that moves a pixel changes a letter a little.
- **Why:** moving a name off its land loses what it says; hiding the whole name where one counter stands loses it
  at every front. A letter is the least that can give way.
- **Consequences:** a name with every letter under a counter is a ghost (a small nation with one army on it), and
  is read from its counters' flags. The covers are a frame old: a counter that jumps has its letter a frame late.

---

## ADR-1368 · 2026-12-20 · accepted · Roads are the picture's: the Gabriel graph of the towns, over land

- **Context:** R440c. The sim has no roads (a march goes cell by cell by the terrain), and the user's item says
  drawn, of no effect on the game.
- **Decision:** the page makes a net once the coast has come (`roadNet`, render): two towns within 12 cells are
  joined where no third town is in the circle between them (the Gabriel graph: neighbours, never past one, no two
  crossing) and the straight line between them, looked at every eighth of a cell, is land by the fine mask. Each
  is drawn as a curve bent to one side by a hash of its two towns, a pale line with a dark casing, on the canvas
  of the names under everything else there, by the ground's share (none beyond 750 m/px). `view.roads` turns them
  off (tests).
- **Why:** the towns' places are all the map knows of where people go; a rule with no number to tune but the reach
  gives every town a road and no tangle. Tried first: the relative neighbourhood graph within 5 and 8 cells, which
  left Berlin with one road.
- **Consequences:** nothing of the world reads them: no march is faster on one, and a road crosses a front as if
  it were not there. 157 ms to make the net for 5,774 towns in node, once. A town on an island or behind a bay has
  none. Roads in every mode that has the ground.

---

## ADR-1367 · 2026-12-20 · accepted · The plains close in are fields, drawn in the ground's pass

- **Context:** R440b. Close in a plain was one green wash with a tree here and there; the map's ground has the
  terrain's class by cell and a noise, nothing of what people made of the land.
- **Decision:** in the political mode, on cells of plains (and grassland, by 0.6), from 50 CSS px a cell (in full
  from 120): the land is in blocks of a third of a cell, their lines bent by the ground's broadest noise, each one
  to three strips across or down by its hash; a strip is a field of one of four crops (the ground's own green,
  corn, a darker green, ploughed earth: casts of a quarter on the ground's colour), a hedge's line of 0.12 between
  two. Blocks are named by integers and hashed as the noise's lattice is, so a field is the same at every zoom and
  after a reload, and the seam has no line. `view.fields` turns them off (the tests' comparison).
- **Why:** it says "farmland" at a glance and costs two octaves of noise and two hashes a pixel of plain; nothing
  of the game reads it.
- **Consequences:** fields 2 to 7 km wide, several times a real one, so that one is some px at 400 m/px; at 30 m/px
  a field is a broad flat patch. The same fields the world over (a Chinese plain as a Hungarian one). The other
  modes, the mountains, forests, deserts and the far map are as they were.

---

## ADR-1366 · 2026-12-20 · accepted · The map's shore: a wash and a line of foam, within a mask pixel of the land

- **Context:** R439 asked for the map's sea close in what the diorama's has: a lighter band at the coast, foam, a
  drift. The map's sea at T2 and T3 is already its colour by its depth (PLAN 4.7f), and the coast's spec holds every
  place the mask says surely water (the nine pixels about it water) to that colour.
- **Decision:** in the ground's pass, in the political mode, where the coast's field is over nought (which
  `sureClamp` allows only within a mask pixel of land): the water pales to a wash toward the land, and a line of
  foam lies where the field nears a half, broken by two octaves of the ground's noise. Nothing else of the sea
  changes. No drift: the map draws a frame when something changed, and a sea that moved would draw sixty a second on
  a paused map.
- **Why:** the shoreline is what was missing close in; the rest of the sea already says its depth.
- **Consequences:** the shore's band is as wide as a mask pixel on the screen (6 px at 45 px a cell, 2 at 16). The
  other modes' seas are as they were.

---

## ADR-1365 · 2026-12-20 · accepted · The drawn coast is the mask's cubic spline, held to what the mask says surely (amends PLAN 2.9b's blend)

- **Context:** the coast of T2 and T3 (and of T1 from where a mask pixel is a screen pixel) was the half of the four
  mask pixels round a place blended in straight lines (PLAN 2.9b, ADR-79), moved by the shore's noise. Close in, at
  six screen pixels to a mask pixel, that is a staircase of chamfered steps (the survey of 20 December, R438). The
  rule the blend stood for: a place the mask says is surely land (`SURE_LAND`, the blend 0.85 or more: where a
  formation, an element, a town and a tree stand) is drawn as land.
- **Decision:** the field is the cubic B-spline of the sixteen mask pixels about a place (`maskSpline`), whose half
  runs as a curve through a staircase; along a straight shore it is the pixels' edge, as before. It is then held
  between two lines of the old blend (`sureClamp`): with the blend 0.84 or more the field is over a half, with it
  0.16 or less under a half, whatever the spline or the noise say; the noise is added before the hold. So the drawn
  coast may leave the old one only where the four pixels differ and neither side is sure, a third of a pixel at
  most. The quadratic spline alone (tried first) left the steps; the cubic alone drowned a lone pixel of land.
- **Why:** the picture may round what the mask steps, and may not move what the sim stands things on.
- **Consequences:** sixteen reads of the mask where the four pixels round a place differ, four where they agree
  (the hold puts the field within 0.02 of theirs there, so it is taken as theirs), as before; the mask is read only
  where the coverage is between 0 and 1. A lone land pixel is a dot a third of a pixel across (it was a diamond a
  pixel across); `addIslet`'s islets are 52 pixels and as they were. `shared/landMask.ts` still says the drawn
  coast is the four pixels' blend: its `maskField` is the sim's and the tests' field, unchanged, and what it says of
  the picture holds as a bound. Steps of 2.5 km remain a wobble in the line: a finer mask would take them away.

---

## ADR-1364 · 2026-12-20 · accepted · The pancake's stomp and its sinking are heard (adds to ADR-1363)

- **Context:** ADR-1363 gave the pancake a footfall, a spring and a flop, and left the stomp (the 20 km under its
  feet crushed each hour of its walk) and its sinking with no sound but the row's knock when it is gone. The user:
  "Add sounds for the stomps and the pancake sinking".
- **Decision:** `stomp`: a step and more, a lower and longer thud, a crunch of grit and three small cracks. Heard
  where the foot came down on something: the worker adds to the pancake's message whether its toll (men and people)
  rose since it was last told, an eighth number, since the page cannot know what was under it; the map asks for the
  stomp at the frame that first draws such an hour of its walk, in place of that frame's footfall. A stomp waits
  `STEP_GAP` for a stomp alone and a step for either. `sink`: a second of low slurp falling, the mud's hiss and four
  rising bubbles, asked for at the frame its phase turns to sinking, once. Both with ADR-1363's rules (the news's
  channel, "Event sounds", in view only).
- **Why:** a stomp on empty sea or desert is a footfall; the crunch is for what was there. The toll as a number
  would lose its small steps in a 32-bit float past sixteen million, so the worker says the one bit.
- **Consequences:** the flop's own crushing is the flop's sound (the stomp is of the walk alone). A game stepped many
  hours between two frames (the browser test's sixty-two at once) draws no frame of the sinking's beginning and so
  sounds none: the test steps two hours at a time. `sound.test.ts`: the stomp against the step, the gaps, the sink's
  shape. `godPancake1938.spec.ts`: a stomp before the leap, one sink after the flop.

---

## ADR-1363 · 2026-12-19 · accepted · God's acts are heard as the map draws them: the snap, and the pancake's step, leap and flop

- **Context:** the Halve and the pancake had the news's cues alone, at their events' rows (a capital's drum as the
  pancake comes down and as the world is halved, a town's knock as the pancake sinks): nothing at the snap of the
  fingers, nothing as the pancake walks, leaps or lands. The user: "does pancake and snap have sound effects?", then
  "Add the sounds".
- **Decision:** a family of sounds of their own, `ACT_SOUNDS`, made in code as every sound is (no file): `snap` (a
  crack of a few milliseconds, a hollow pop about 1.2 kHz and the hand's ring, and a small clink of plate, all over
  in an eighth of a second), `step` (a soft thud and a sole's squeak), `leap` (a rising whoop), `flop` (a wet slap, a
  splat falling to the bass, the ground's thump). The map asks for them at the frame that draws the thing
  (`MapView.onAct`): the snap at the first frame with the fingers snapped; a step as the pancake comes down from the
  sky and at each stride of its walk (the legs' own, `STRIDE_KM`), the leap and the flop as its phase turns. Only a
  pancake in view is heard. `Sound.act` plays them on the news's channel with the settings' "Event sounds", through
  the room; they are not the news (no pace, no count, no dip of the music or the battles), and a footfall comes no
  sooner than `STEP_GAP` (0.22 s) after the last, since at speed the legs go faster than feet sound.
- **Why:** a sound belongs to the frame of what it is the sound of; the event's row comes at another time (the
  Halve's command goes at the snap and its row after it; the pancake's rows are its coming and its going).
- **Consequences:** the news's cues of the same acts stay: the snap is followed by the drum of the world halved.
  With reduced motion the Halve has no art and so no snap. Levels are as written, not measured against the cues.
  `sound.test.ts`: the snap's shape, each sound its own, the gap, the settings. `godHalve1938.spec.ts`: one snap
  asked for, none before. `godPancake1938.spec.ts`: steps, one leap, one flop, in that order.

---

## ADR-1362 · 2026-12-19 · accepted · The Halve's hand is seen from its palm: a fist, a short thumb at its side (amends ADR-1361)

- **Context:** ADR-1361's hand was the back of a hand with fingers drawn in front of it: the first finger stood up
  at the left and read as a thumb, the thumb ran from the hand's far side to a pinch high over it and was the
  longest thing on it, and the fingers' round roots lay on the plate like fingertips. The user: "I still don't get
  it - is the thumb the leftmost finger? why is the thumb so long?"
- **Decision:** the hand is seen from its palm, so that fingers in front of it are where fingers are. The thumb is
  drawn first, rooted behind the hand's edge at its side, and is short (its seen length about two thirds of the
  middle finger's). The first, ring and little fingers are folded down with their tips on the palm. The middle
  finger alone is long: over to the thumb's tip beside the hand before the snap; down the palm onto the heel of the
  hand at it, the thumb sprung out to the side. The knuckle domes of the hand's back are gone. The beats, the burst
  and the times are ADR-1361's.
- **Why:** one long finger and one short thumb that meet, on a fist, is the least there is to read; a finger that
  stands by itself beside them is read as one of the two.
- **Consequences:** the tests of ADR-1361 stand as they are (they count the picture's parts against the pressed
  hand's own, and read the press, the whip and the burst).

---

## ADR-1361 · 2026-12-19 · accepted · The Halve's hand is a steel gauntlet, and its snap is drawn as a comic draws one (amends ADR-1356)

- **Context:** ADR-1356's art was a white cartoon glove seen from its back whose middle finger moved a little way
  off the thumb's tip in 70 ms as the hand began to fade, and it kept clear of any glove of metal. The user: "I don't
  think the snap is readable as a snap. Let's make the snap so it looks more like a snap. Also let's make the glove
  more like a medieval gauntlet".
- **Decision:** the snap in four beats. Coming up, the thumb and the middle finger close on each other (`apart` 1 to
  0); they are pressed tip to tip high over the hand, a loop of the two to see, and the hand trembles and leans into
  it; at `SNAP_MS` the middle finger whips down across the hand onto its heel in `WHIP_MS` (60 ms) and the thumb
  flies up, with a smear of light along the finger's way, a comic's burst of eleven points where it lands and three
  bows of sound on either side, and the hand kicks back; it is held whole as it snapped for `HOLD_MS` (450 ms) and
  only then goes to dust over `FADE_MS`. The hand is a knight's gauntlet: plain steel plate, a flared cuff with a
  ridge, a brass rim and a riveted wrist band, a plate over the back of the hand, four knuckle domes, fingers of
  jointed lames with a rivet at each joint. `SNAP_MS`, the time the world is halved at, is as it was.
- **Why:** a snap is read from the pose before, the pose after and a mark at the place of it, none of which the
  first drawing had long enough to see. A gauntlet as a museum has them is nobody's: steel, no gold, no stones (the
  user's "nothing copyright infringing" stands).
- **Consequences:** `HalvingShown` says `apart`, `whip` and `burst`. `halvingFx.test.ts` is of the new picture (the
  feature it tests, changed by the user): the fingers ever nearer and pressed for the last third before the snap,
  the finger down within the whip, the burst's two stars and its bows, the hand whole through the hold, then the
  dust. `godHalve1938.spec.ts`: steel where the glove's white was, the press, the whip and the burst seen in the
  game's frames.

---

## ADR-1360 · 2026-12-19 · accepted · The pancake is as large as its reach, 44 px at the least (amends ADR-1352)

- **Context:** ADR-1352 made the figure 44 px at every zoom and ADR-1359 drew its reach as a ring. The user: "Can we
  make the pancake the size of its AOE when possible but stop making it smaller beyond its current size?"
- **Decision:** the figure's radius on the screen is the reach at the view's zoom, `PANCAKE_PX` at the least
  (`pancakeRadii`: across and down, each the larger of the two). Standing it is a round face of the radius the reach
  has from north to south; lying it is stretched across to the reach's own oval, so it lies on exactly the ground it
  flattened. The fall, the leap, the legs and the dust are in its radii as before, so they grow with it. The ring of
  ADR-1359 stays: under a standing figure it is still where the flop would come down.
- **Why:** close in the picture can say what it flattens by its own size, as the user's Cities has it; far out a
  figure of its true size would be a dot, which ADR-1352 was for.
- **Consequences:** at Berlin's row the reach passes 44 px at about scale 10.7; the size is continuous there. Very
  close in (scale 60 and more) the figure is larger than the window and its leap goes off the top of it.
  `pancakeFx.test.ts`'s test of "one size at every zoom" is now of this rule (the feature it tested, changed by the
  user): one size and one picture where the reach is under 44 px, the reach above, the oval when it lies.
  `godPancake1938.spec.ts`: the reach's size at scales 14 and 60, 44 px at scale 2, the reach's when it lies.

---

## ADR-1359 · 2026-12-19 · accepted · The pancake's reach is a ring on the ground (amends ADR-1352's consequence)

- **Context:** ADR-1352 made the figure one size on the screen and left it written that its picture no longer says
  how wide the flop reaches. The user: "The pancake now seems to get smaller as you zoom in - is the area of effect
  still the same?" It is (60 km, `PANCAKE_KM`). Asked whether to draw it: "Draw the ring".
- **Decision:** under the figure, an ellipse at the flop's reach: `PANCAKE_KM` over the km of a cell at the
  pancake's row, east-west and north-south (`navOf(world).grid`, what `crush` measures by), so wider in cells toward
  the poles. The page has no projection (the layers' rule, SPEC §2.1): the worker sends the two with the pancake's
  message (`pancakeReachCells`, the message's sixth and seventh numbers). Dashed and faintly filled while the pancake
  walks, crouches and leaps (where it would come down); whole and filled darker once it lies flat and while it sinks.
  The figure is as it was. The stomp's 20 km under its feet as it walks is not drawn.
- **Why:** the figure says where it is, the ring what it will flatten; one ring, of the act that matters.
- **Consequences:** far out the ring is under the figure (narrower than it at scale 2), close in far wider than it.
  `pancake1938.test.ts`: `rx` cells east is `PANCAKE_KM` by `seaKm` at three rows, `ry` south within a twentieth
  (`seaKm` takes the row between). `pancakeFx.test.ts`: drawn at the reach given times the zoom, at four zooms.
  `godPancake1938.spec.ts`: the ring by the reach at scales 2 and 60, wider than the figure at 60, flat when it lies.

---

## ADR-1358 · 2026-12-19 · accepted · God Mode in the game's diorama battles, on land and at sea (amends ADR-1281, ADR-1269, ADR-1293)

- **Context:** the user: "Can we add god mode to main game diorama battles?" The diorama's God Mode (ADR-1269: a
  side, a kind of troops, a click of the ground sets them down) was hidden in a battle the game handed over
  (ADR-1281: "nothing that would change the battle is offered"), its key dead there. The sea (ADR-1293) had none.
- **Decision:** (1) *When.* The battle's address carries `?godmode=1` when the map's God Mode is on at the press of
  "Fight this battle" (`src/app/hud.ts`); only then are the diorama's God button and its key G there in a battle of
  the game's. The page's own battles have it as before. (2) *Land.* As it was: `addElement`, a ball of no formation
  (`formation` −1), with its men. `resultOf`'s loss of a side as a whole, which a formation with no ball of its own
  takes, is now of the game's own balls alone. (3) *Sea, new.* `addShip`: a ship, whole, at the place clicked (kept
  on the field), in a fleet of its side's that is none of the game's (`godFleetId`: −1 west, −2 east; attack and
  defence 1, no wings; it came with as many as were set down, so it breaks off at half as any fleet does).
  `seaResultOf` leaves God's fleets out. The kinds: a battleship, a heavy and a light cruiser, a destroyer, a
  submarine (a carrier has its squadrons from its fleet in the game, a transport nothing to fight with).
  `SeaView.add` draws it; the page's panels are built again, so the side counts it and its class has a button.
  The sea's God Mode: a button, key G, a side, a kind, a click or tap of the water; Esc lets the kind go.
- **Why:** God Mode is the player's leave to change the world; with it on, the battle is theirs to change too, and
  with it off the battle stays the game's. What is set down is a gift to the battle, not to the world: it wins or
  loses the fight (and a town with it), the game's formations and fleets come back with what they themselves lost,
  and nothing set down goes back to the map.
- **Consequences:** a battle won by what was set down is won in the game (the town, the retreat). It does not end
  the historical track by itself, as no battle fought by hand does; the map's God Mode being on is no act. No undo
  in the battle: "Retry" (land) fights it again as the game gave it. `dioramaGod1938.spec.ts`: the game at war,
  God Mode on, formation 392's battle: the button there, light tanks for Japan and infantry for China each a ball
  more; God Mode off: no button, G does nothing; the sea's page: a battleship west and a submarine east, each in
  God's fleet and counted in its side's panel. `dioramaSea.test.ts`: two destroyers against four ships lose; with
  two battleships set down they win, and the result names fleets 1 and 11 and their elements alone.
  `dioramaHandover.test.ts`: a ball set down for each side and knocked out, the battle given up: every formation's
  loss and men as without them. Not covered by a browser test: God Mode in a sea battle the game handed over (the
  flag is read as on land; the set-down is the page's own, tested); a phone.

---

## ADR-1357 · 2026-12-19 · accepted · The sea of a battle is a toon sea (amends ADR-1293's water)

- **Context:** the user: "For sea battle, can the water look more realistic (like Wind Waker)?" ADR-1293's water was
  three bands of blue from a sum of sines and white where the sum was highest. Read as: the look of a drawn sea, flat
  colour and lines of foam; that game's sea is drawn, not real.
- **Decision** (`src/app/diorama/seaView.ts`): (1) the water: blues closer to one another, in two or three flat tones
  that a slow swell moves; over them thin white lines, the edges of a pattern of cells whose middles drift, bent so
  that none is straight, each shown only where a patch of its own passes: short strokes that come and go, not a net.
  Two sizes of them, the finer near. A line is a pixel wide at the least and goes out where it would be thinner.
  (2) A wake: two arms that open behind the ship and a churned streak between, by its pace, in place of a white
  quad. (3) Foam at the hull: a ragged white rim about each ship afloat, not a submarine's. All three cut by the
  weather's light as the water is. All of it is arithmetic in the shaders: no picture, palette or shape is taken
  from any game.
- **Why:** the style asked for is flat colour and drawn foam. The surface stays flat: the rings, wakes, torpedoes
  and what picks a place on the water stand on a plane.
- **Consequences:** `dioramaSeaWater.spec.ts`: the water blue in two tones or more, foam between 0.4 % and 20 % of
  it, the picture another 2.5 s on, no shader refused. On the dev page the frame is as long with the old water as
  with the new (both at the pane's 34.7 ms). Not measured: SwiftShader's frame, a phone's. Not looked at: the sea by
  night.

---

## ADR-1356 · 2026-12-19 · accepted · God Mode's Halve: half of the world gone at the snap of a hand

- **Context:** the user: "add something like an Infinity Gauntlet to God Mode, where you can snap 50% of the
  people/armies out of existence", and while it was built: "it should have some kind of art though when it happens,
  but nothing copyright infringing".
- **Decision, the sim** (`godHalve`, `src/sim/systems/halving.ts`): the whole world in one act, no place. Half of the
  people of every cell; half of every element of every formation (men, ships, aircraft; a hero is one of one, so about half of the heroes go, each lost as a hero is in battle, told in a row of its own and back after its wait); half of
  every nation's pool of men not called up. Of an odd number the odd one goes or stays by a bit mixed from its place
  (the cell's index, the element's id), the hour and the world's people before the act: no draw from the random
  stream, about half of the lone ships go, and of those left about half at the next act, the same hour or later (the
  place and the hour alone spared the same ones twice in one hour: found by the test). A formation of no elements
  (the toy world's) is halved as one. Nobody's: no war, grievance or taboo, and no nation's casualties (they fell in
  no battle; `settleFormation` counts them, the act puts the count back). Queued production, gold, industry and
  warheads are left. One row, `WorldHalved` 90, with no place (History's row has none to go to; the ticker's goes to the world's middle, as the track's end does), with what went (`packHalvedToll`: the people in thousands, a world's
  being past `packPancakeToll`'s 67 million).
- **Decision, the page:** a tool of the God bar, Halve, that takes no click of the map: chosen, it shows what it does
  and a button of its own, "Snap the fingers" (asked twice, as Kill is). Pressed, the art begins and the command goes
  when the fingers snap (`SNAP_MS` 900), as one God act: Undo brings the world back. For one who asked for less
  motion the command goes at once with no art.
- **Decision, the art** (`src/render/fx/halving.ts`): the game's own, from paths: a great white cartoon glove with a
  red cuff, as the pancake's gloves, comes up over the middle of the map, its middle finger on its thumb, snaps, and
  goes to dust: a flash, a ring of light, `MOTES` 140 motes rising, `HALVING_MS` 3,600 in all. No glove of metal, no
  stones, no name of anybody's: the tool is "Halve", the row "Half of the world turned to dust at the snap of a hand".
- **Why not each formation whole or gone:** half of the men of each is what a half of everybody is; a coin for each
  formation would empty some fronts and leave others whole.
- **Consequences:** the armies' upkeep halves with them and the pools refill by the month from half the people. A
  nation whose last formation was a lone ship may be left with none. The seed-99 pin does not move (no system, nothing
  without the command). The dust is over the screen, not off each unit; it has the fall of a capital for its sound.
  A replay or a watched game shows no hand (the page's own press begins it).

---

## ADR-1355 · 2026-12-19 · accepted · The sweep's tests run eight at a time

- **Context:** the found list's last of the release check's once-reds: `aiSweep1` and `aiSweep2` timed out at 900 s in
  the sweep step and were green alone. Measured on this machine (8 cores, 16 threads), nothing else running:
  the two alone 330 s each; the step at vitest's default workers 2,763 s, the three AI runs 834, 894 and 982 s (one
  red); at 8 workers 2,884 s, the three 479, 494 and 656 s, all 29 tests green.
- **Decision:** `maxWorkers: 8` in `vitest.sweep.config.ts`.
- **Why:** each file is one long run of the sim on one thread; sixteen on eight cores slow each other threefold and
  put the AI runs at their limit, where a red costs its run again alone (330 s and more). Two minutes on the step
  (4%) buy 240 s of room. The limit is not raised: it is what says a run has hung. ADR-1348 left the unit suite at
  16 workers because its reds there are short tests settled in seconds; these are not.
- **Consequences:** the step's time is its longest files' (the five history tracks, 2,360 to 2,490 s at 8 workers
  against 2,650 to 2,760), not the AI runs'. On a machine with fewer cores eight is still too many; not measured.

---

## ADR-1354 · 2026-12-19 · accepted · A tick that stops the game sends its statistics before the labels

- **Context:** the found list's `nationEnded1938` (the screen of the played nation's end 5,981 ms after the pause,
  1,000 allowed, once in the release check). At 8 workers it is red most times: the screen 1.1 to 1.8 s after the
  pause at a fixed speed, and "19 to 25 s" at Max.
- **Found:** two things. (1) The game's: after the tick that stops the run the pump sent the snapshot, derived the
  labels, then sent the statistics the screen comes with; an annexation's labels took 1.0 to 2.7 s there (timed in
  the worker), 40 ms on a free machine. (2) The test's: when the snapshot waits on an ack the statistics reach the
  page first, the screen is there before the pause, the test stopped looking and took the screen's time less a
  pause of 0: the seconds since the page opened.
- **Decision:** (1) a pump whose tick stopped the run (the played nation's end, a strike, a battle at sea) calls
  `maybeStats` before `maybeLabels`. (2) The spec waits for both times and counts a screen there first as 0.
- **Why:** the screen and a strike's alert are what the player waits for; the labels keep their own pace. The
  spec's limit stays 1,000 ms.
- **Consequences:** `workerStopStats1938.test.ts` (red before: the statistics after the labels).
  `nationEnded1938.spec.ts` 48 of 48 at 8 workers, the screen 0 to 177 ms after the pause (before: 10 of 20 red).

---

## ADR-1353 · 2026-12-19 · accepted · The clouds wait for a live diorama's word; the `soundUi1938` entry was wrong

- **Context:** the found list (the user, 19 December: "Let's also take up the found items"). The overlay parted its
  clouds `DRAWN_BY` 2 s after the diorama was told to show, whether it had said it had drawn or not; under load its
  two frames took longer and its last view showed for a moment (ADR-1347, twice in 16 runs at 8 workers).
- **Decision:** a diorama that itself said it was ready is alive and will say it has drawn: it is waited for
  `DRAWN_LATE`, 15 s. `DRAWN_BY`'s 2 s stays for one shown without its word (`SHOWN_BY`'s 30 s, or `failed`).
- **Why:** the 2 s was for a frame that never answers; one that has answered once only needs its time.
- **Consequences:** `battleClouds1938.spec.ts`, a third test: the diorama's word held back 5 s, the clouds part at
  it (red before: at 1,589 ms). The spec 6 times of 6 at 8 workers (18 passed). A diorama alive that then hangs
  keeps its clouds 15 s, with no way back under them (as before for 2 s).
  The list's entry on `soundUi1938`'s tap is struck, not done: it was mine and wrong. Its `press` is a click and a
  wait of 120 ms, the least gap between two interface sounds; held longer under load it only waits longer. No spec
  but `touchMenu1938` timed a short press from outside the page (`player1938`'s is a long press, 700 ms at the least).

---

## ADR-1352 · 2026-12-19 · accepted · The pancake is one size on the screen at every zoom (amends ADR-1350)

- **Context:** the user, 19 December: "The pancake seems like it's a different size at different zooms - can we change
  it so it's a constant size?" ADR-1350 drew it as wide as the ground it flattens (60 km) and never under 26 px: 26 px
  far out, and past any screen close in, where a cell is up to 20,000 px.
- **Decision:** `PANCAKE_PX`, 44 CSS px its half, at every zoom, as a unit's ball is one size. `pancakeRadius`,
  `PANCAKE_DRAW_KM` and `PANCAKE_MIN_PX` go.
- **Why:** it is a figure on the map as the units are, not ground. 44 is what it was at the zoom its pictures were
  taken at.
- **Consequences:** its picture no longer says how wide the flop reaches (60 km in the sim, unchanged): far out it
  covers more than it flattens, close in less. `pancakeFx.test.ts`: the draw's widest stroke the same at four zooms,
  in place of the radius's test. `godPancake1938.spec.ts` reads 44 at scales 2, 14 and 60.

---

## ADR-1351 · 2026-12-19 · accepted · The toy world steps the pancake too (amends ADR-1349's consequence)

- **Context:** ADR-1349 left it written that the toy world takes `godPancake` and has no system for it: at
  `/?scenario=toy` a pancake set down stood for ever and every other was refused (`OnePancake`).
- **Decision:** `pancakeSystem` is the last of `TOY_SYSTEMS`. The random world has the 1938 list already.
- **Why:** a God tool on the bar must work in every world the bar is on. A world with no pancake is stepped as it
  was: the system returns at once.
- **Consequences:** `pancake1938.test.ts`, a fifth: in the toy world it walks, flops, is gone, and another is taken.
  `headless.test.ts` names the toy's fourth system. Checked after R423 on the dev page, 1938 seed 99: in a running
  game at a day a second the worker's message came each hour, 72 of them to "gone"; Undo takes it off the map.
  `godPancake1938` 8 of 8 at 8 workers beside `godMove1938` and `editorDrag1938` (64 passed). The clock's sixteen
  specs in full, two at a time, the first such run since ADR-1345's slice of 100 ms and ADR-1347: 71 passed in
  32.6 min, `nationEnded1938` and `battleClouds1938` among them. Not seen: its walk
  frame by frame in a running game (the pane was hidden and drew 7 frames in 7 s).

---

## ADR-1350 · 2026-12-19 · accepted (the user: "a new feature to main map god mode that spawns a giant pancake, similar to our Cities project") · The giant pancake on the map, and its tool

- **Context:** ADR-1349 has the pancake in the sim. This is what a player sees and presses.
- **Decision:** (1) a ninth God tool, "Pancake": a click sets it down there (`godPancake`), the tool is put away;
  a second while one is about is refused with why on the bar. (2) The worker tells the page where it stands and
  its phase each hour it is about, and once that it is gone (`pancake`, kept for a late listener). (3) The map
  draws it on the 2D overlay from paths (`render/fx/pancake.ts`), after the Cities one: a round pancake with a
  breakfast for a face (whipped-cream eyes with blueberries, chocolate-chip brows, a strawberry nose, banana
  cheeks, a rasher of bacon for a smile, butter and syrup on its head), two legs in red sneakers, gloved hands, a
  fork. Standing, it is over the place it stands on, as the map's balls are; lying, it is the disc from above, of
  the radius the sim crushed (60 km, 26 px at the least). (4) Between the hours it is moved from where it was
  drawn to where the sim has it over the time the last hour took (600 ms at the most), its legs by the km walked:
  paused it stands still, and at any speed its steps fit its way. (5) Its drop from the sky is the page's: 1.4 s of
  the render clock when it is first seen in its first hour, so it falls in a paused game too; a save loaded later
  has it standing. (6) The frame at the end of each movement is drawn before the map rests.
- **Why:** (3) the map is a 2D picture with the units standing on it; three.js stays in the diorama. No model, no
  picture from anywhere: paths. (5) a God act lands while paused more often than not, and the sim has no hour to
  give a fall. (6) found by the spec: the map stopped a frame short and it hung 0.04 px off the ground.
- **Consequences:** `godPancake1938.spec.ts` (the tool and its hint, the pancake where clicked, down from the sky
  and standing, batter's gold on the overlay at its cheek, the second refused, the walk east, the leap off the
  ground, flat at the sim's radius, gone with nothing drawn and the toll on the ticker) green on both renderers;
  `pancakeFx.test.ts` 2; `godTools1938` and `phoneLayout1938` with the ninth button, `godUndo1938`, `godMove1938`:
  20 passed in all. Pictures in `docs/evidence/R423/`. Seen on the dev page. Not done: a capital's flag stands
  over it where it lies on one (the flags are a layer above the overlay); no sound of its own beyond the rows'
  cues; nothing of it in the diorama. Not checked: on a phone by hand; at Max speed.

---

## ADR-1349 · 2026-12-19 · accepted (the user: "a new feature to main map god mode that spawns a giant pancake, similar to our Cities project") · God Mode's giant pancake, in the sim

- **Context:** the user's Cities has a giant pancake among its disasters: flipped in from the sky, it walks on two
  legs stomping what is under them, crouches, leaps, comes down flat on its back, lies there and sinks away; one at
  a time. Asked for on this game's map, in God Mode. This is its sim; the map's picture and the tool are R423.
- **Decision:** (1) a command, `godPancake {x, y}`, and one pancake on the world (`world.pancake`), stepped by a
  system of its own after the nuclear one. (2) Its life is in game hours, 120 in all at the most: five seconds at
  the default day a second. It walks 10 km an hour for up to 48 to the cell of the most people within 400 km of
  where it came down, stomps where it stands each hour (20 km: 0.15 of each element, 0.005 of the people), crouches
  4, leaps 8, flops (60 km: 0.9 of each element, 0.2 of the people, industry out of work by 0.9), lies 48, sinks 12.
  (3) It walks over sea as over land. (4) It is nobody's: its harm is its own function (`crush`), after the
  blast's walk of cells and formations, and none of a bomb's consequences. (5) Two rows of History and the ticker:
  its coming, and its going with its toll. (6) A second while one is about is refused (`OnePancake`).
- **Why:** (2) the Cities phases are seconds of a city's street; a world's hour is the sim's step, and the life
  must be seen at the speed the game is played at. (3) a giant that stops at a coast would stand on most drops.
  (4) `detonate` would break the taboo and have the AIs answer with warheads. The flop is harder on troops than a
  bomb at its middle and far lighter on people: it is a joke that clears a front, not a city's end.
- **Consequences:** `pancake1938.test.ts`, 4: the walk at its pace to the cell no other within reach outnumbers,
  the flop's fifth of the people under it and more than half of each formation there, the toll in the log and in
  words, nothing of a bomb's; one at a time; where nobody lives; saved in the middle of its walk, the loaded world
  goes on to the same hash. The pin of seed 99 does not move (no pancake, no section, nothing drawn). The toy world
  has no system for it: the command is taken there and the pancake stands. Not done here: its picture, the tool.

---

## ADR-1348 · 2026-12-19 · accepted (the user: "Let's do the found") · A changed unit test runs the gate's test of its lists; the release check's unit reds measured

- **Context:** the found list's entry on the release check of 18 December: fifteen unit tests of ten files timed
  out together and were green alone; guessed, that the step did not have the cores to itself. Measured: the whole
  unit suite at 8 workers on this machine (8 cores, 16 threads, 16 GB; no efficiency cores, so nothing to pin).
  The run also showed `gate.test.ts` red on `main`: `dioramaHeroModels.test.ts` and `dioramaHeroes1938.test.ts`
  (R412, R414) were on neither of the gate's lists, and no gate had run the test that says so, since no import
  reaches it from a new test.
- **Decision:** (1) both are in `DIORAMA_TESTS`, and `dioramaHeroModels.test.ts`, which reads the models as files,
  in `DISK_TESTS`. (2) `planUnit`: a change of any `tests/unit/*.test.ts` adds `gate.test.ts` (`GATE_TEST`) to the
  related run, the diorama's own gate too. (3) The unit step's workers stay as they are.
- **Why:** (3) by the figures. At 16 workers (the release check): 1,864 s, 15 tests red, all at the 90 s limit or
  their own. At 8: 1,983 s, one at the limit (`dioramaBattle`'s meadow, 90.9 s; 134.7 s at 16) and the two that
  judge a time (`scenario1938`, `snapshot-perf`), and `gate.test.ts`'s two of (1). On 16 December, at 16: 1,770 s,
  five files. So it is the crowd, each time: a test of 12 s alone takes 41 to 48 s beside fifteen others. Half the
  workers costs two minutes and saves most of the second runs (some twenty minutes on 18 December), but the second
  run alone is what the check already does with them, and its verdict was right each time.
- **Consequences:** `gate.test.ts` 23 passed, with a case of (2). The found entry is closed but for
  `nationEnded1938` (the clock's project; one sighting) and the sweep's two at 900 s, neither looked into. Not
  done: the release check's unit step at 8 workers, which the figures would allow.

---

## ADR-1347 · 2026-12-19 · accepted (the user: "Let's do the found") · Left from under the clouds, the diorama's frame goes at once

- **Context:** `battleClouds1938` was red twice in the gate's runs (a count of elements at 393 × 852: the overlay
  still there 15 s after "Leave the battle"). At 8 workers and 8 repeats it was red 13 of 16, in five ways. The
  diorama's frame loads on the game's own thread. Left from under the clouds, the frame went on loading until the
  overlay was taken away, 0.8 s later by a timer of that same thread: the page was held, the map came back as late
  as the loading took, and to no end, the battle being left.
- **Decision:** (1) `BattleOverlay` has its frame only while it loads and is not being left unshown
  (`loads && (shown || !leaving)`): the press takes it away and its loading with it. (2) The spec's way back from
  under the clouds is one act in the page, at the page's own changes: the sheets measured once the note stands, the
  press as the frame is there. From outside, a press waited for a still page, which came with the diorama shown
  and the way back gone. Its first way out reads "out" from what the page's watcher saw, not from the page after
  the press came back.
- **Why:** (1) is the player's: on a slow machine "Leave the battle" under the clouds gave the map back only after
  the models it was leaving had loaded. (2) judges the same things, where they happen.
- **Consequences:** the spec holds that the frame is gone 50 ms after the press (red before). 16 of 16 at 8
  workers and at 4 (3 of 16 before at 8). `morphRatio1938`, red once in a run of the suite, was green 64 of 64 at 8
  workers alone and beside `godMove1938`, `editorDrag1938`, `markers1938` and `fades1938`, 0 pixels differing each
  time: not found, and it stays on the list. The overlay's other eight specs (`battleAsked1938`,
  `battleHandover1938`, `battleKeys1938`, `battleOpening1938`, `battleOpeningCards1938`, `dioramaLink1938`,
  `dioramaSeaLink1938`, `diveTo1938`) 16 passed. Not explained: two of the five ways are in the spec's first pass,
  which nothing here touches, and were not seen in the 32 runs after: the clouds parted before the frame said it
  had drawn (twice at 1600 × 900; `DRAWN_BY`'s 2 s at the latest, it seems, which on a machine that slow shows the
  frame's last view for a moment), and no clouds 60 s after the second press (twice). Not checked: on a phone, by
  hand.

---

## ADR-1346 · 2026-12-18 · accepted (the user: "Let's do the found") · A hero's fire at a hero is capped at a share of its health an hour

- **Context:** a hero's hard attack is 3000 and a hero is one unit of 700 hit points: an hour of one's fire at
  another is several times its health. By hand, Maus against T28 were both out 12 s in, the first shots crossing;
  in the game both were gone in their first hour (found at R416).
- **Decision:** `HERO_DUEL_SHARE` = 0.05 (`src/shared/gameBattle.ts`). In the game's hour a hero element's fire at
  a hero element is that much of the target's health at the most; in a battle by hand a volley, which is
  `VOLLEY_HOURS` (3) hours of fire, is three times that at the most. Any other fire at a hero, and a hero's fire at
  anything else, is as it was.
- **Why:** the two great tanks meeting is the fight a player brings them together for; twenty hours of it and not
  one. One figure for both, so by hand and by the game it is the same duel (ADR-1341's rule for its health).
- **Consequences:** `dioramaHeroes1938.test.ts`: by hand, the first hit takes a volley's cap and neither is out five
  volleys after it, worn by steps; in the game, with the T28 set beside the Maus, both stand after the first hour
  and the T28 has taken at least the share and less than half (both red before). The pinned hash of seed 99 has
  no heroes and did not move. Not checked: in a browser; two heroes alone are still even, so the first to fire or
  the one with friends beside it wins.

---

## ADR-1345 · 2026-12-18 · accepted · The slice is 100 ms and lets no hour go (amends ADR-1344 (1))

- **Context:** ADR-1344 cut a fixed speed's ticking at 30 ms a pump and let go what was owed past 250 ms of the
  speed. Its own "not checked", run after: the clock's sixteen specs, 66 passed and 5 red. `directorFights1938` at
  four days a second stepped 9,864 to 10,442 hours of the 11,000 it asks in two minutes (11,507 to 11,527 with no
  slice, measured); `director1938` red once beside it. A debt of 2 s: 10,746 to 11,102, three red. A slice of
  100 ms with it: 11,000 to 11,514, green on its edge. On a free machine in the dev page: ×24, ×48 and ×96 at
  their speed; ×256 at 106 hours a second against 185 before.
- **Decision:**
  1. `FIXED_SLICE_MS` is 100. At 30 ms a world that is behind builds a snapshot a slice, a third of its time.
  2. Nothing owed is let go (`BEHIND_MS` is gone): what a slice leaves is stepped in the turns after, each with its
     snapshot. The hours a speed steps are what they were before ADR-1344; only their grouping changed.
  3. A pump cut short asks for its next turn at once (`SimServer.behind`, as Max does), not after the 4 ms timer.
- **Why:** the lag was the burst, not the catching up. A game that drops hours to stay smooth is a slower game
  than the one asked for, and a spec of the clock said so.
- **Consequences:** `directorFights1938` 11,470 to 11,515 hours, 8 passed with `director1938`; `godMove1938`,
  `touchMenu1938` and `editorDrag1938` at 8 workers, 8 repeats: 112 of 112. ×256 in the dev page 170 hours a second
  (185 before, in bursts). `workerSlice.test.ts`: all 256 owed are stepped, a slice and a snapshot a turn.
  `healthShown` of a hero that is out is -1 (ADR-1343's hook said 1). Not checked: the clock's other fourteen specs
  at 100 ms (green at 30 ms and 250 ms, the stricter); the whole browser suite, which the release check runs.

---

## ADR-1344 · 2026-12-18 · accepted (the user: "let's look at those open items") · A fixed speed ticks by the slice; two specs time their own acts in the page

- **Context:** `godMove1938` (desk) and `touchMenu1938` were red at 8 workers and 6 repeats with ADR-1342's hold and
  without it. Probed, each has its own cause.
  1. **`touchMenu1938`:** its tap was a call for the press, a wait of 50 ms in the test, six calls for the moves and
     one for the lift. Beside seven workers it was held 190 to 490 ms; past the map's 450 ms it is a long press,
     which opens no menu. The test's, not the game's.
  2. **`godMove1938`:** the set-down stood the two at Seoul every time. With the game running they are held by no
     order after it (ADR-1216) and Japan's command marches them to its war, a cell in some 30 hours. The page's
     frames ran 20 to 50 ms apart and it had a snapshot only every 0.3 to 2.3 s: the worker's labels took 1 s, the
     26 to 47 ticks owed after them were stepped in one go (400 to 750 ms, a tick 15 ms), and the ack waited
     behind both. Watched every frame, the two were first seen 2 to 8 cells from Seoul. The game's: on a machine
     that cannot keep the speed the map moved in jumps.
- **Decision:**
  1. At a fixed speed a pump ticks one hour at a time for `FIXED_SLICE_MS` (30 ms) of wall time at the most, then
     sends and reads its messages, as Max does in its 12 ms. Cut short, it owes `BEHIND_MS` (250 ms) of its speed at
     the most: the game runs slower than asked, it does not catch up in a rush. A machine that keeps the speed is
     never cut and steps what it did.
  2. `touchMenu1938`'s press is one call into the page, its hold timed there.
  3. `godMove1938`'s look at a set-down in a running game is the page's own, every frame from before the click:
     the nearest the two stood together to Seoul. What it asks is what it asked: there at once, within a cell.
- **Why:** the map's picture is what the player steers by; an hour late is better than a second's jump. The two
  specs measured their own round trips.
- **Consequences:** `workerSlice.test.ts` (all 256 owed in one pump on a clock that stands; on one where a tick is
  10 ms, a slice, a snapshot, then no more than a quarter second's ticks: red before, 256 in one go). The three
  specs at 8 workers, 8 repeats: 112 passed (`godMove1938` 4 of 8 red with the test's change alone). Not checked:
  the whole browser suite and the clock's specs with the slice; a bench.

---

## ADR-1343 · 2026-12-18 · accepted (the user: "let's look at the not done for hero health") · A hero's health is a bar of its own over it

- **Context:** ADR-1341 gave a hero's ball its health and showed the player none of it: the one bar over a ball is
  its order.
- **Decision:** a hero's ball has a second bar over that one, wider and taller, in the heroes' gold (red at three
  tenths or less), its fill the hero's health. It is always shown, hurt or not, picked or not, and goes with the
  ball when it flees or is out. No other ball has one.
- **Why:** what it loses here it keeps in the game, so it is the one figure of the battle the player has to see at
  every moment; a second bar says it is another thing than order.
- **Consequences:** `state().balls[].healthShown` (the fill as last drawn); `dioramaHero.spec.ts`: full at the
  first, and the fill is the health once hurt. Seen on the page over the Maus. Found and not of this: two heroes
  that meet knock each other out at the first shot (the found list).

---

## ADR-1342 · 2026-12-18 · accepted (the user: "Do both first") · The worker holds its labels as long again as they took

- **Context:** `editorDrag1938` ("the brush and the line paint") was red once in three whole-suite runs and green
  alone. At 8 workers, 16 repeats, 5 of 16 failed: 26 of 31 tiles unpainted when the 15 s poll gave up. Probed: every
  pointer event and every `editPaint` arrived and the sim painted. The page's `ack` of a snapshot was handled up to
  6 s late: each handled message derives the labels when the map changed and 2 s have gone since the last
  derivation **began**; under load a derivation took about 2 s (40 ms free), so one followed the other and the
  snapshot with the stroke's tiles waited behind them. A slow machine has the same: painted land seconds late.
- **Decision:** after a derivation the worker derives none for twice the time that one took (`labelHoldMs`), beside
  the 2 s interval. Free, 80 ms: nothing changes. Slow, the labels take half of the worker at the most (the hold counts from a derivation's start).
- **Why:** the labels are the map's lettering and may be late; the map's colours under a brush may not. The
  interval was a rate; it has to be a share when the work outgrows it.
- **Consequences:** `workerLabels.test.ts`: a derivation of 2.5 s on a mocked clock, twelve paints after it derive
  none, the ack's snapshot goes out, labels after the hold (red before: a second derivation at once). The spec's
  test 16 of 16 at 8 workers, 16 repeats. Not fixed, and not of this: `godMove1938` and `touchMenu1938` at the same
  load fail with the change (7) and without it (13 of 60); they stay on the found list.

---

## ADR-1341 · 2026-12-18 · accepted (the user: "Do both first") · A land hero's health goes into a battle by hand and comes back

- **Context:** a hero's health is its one element's wound (`heroHealth`). The sea's hand-over carries a ship's
  wound; the land's carried strength alone, and in the diorama a tank is knocked out whole on a draw. A Maus at a
  third of its health fought by hand as a fresh one, and came back whole or gone (found at R411).
- **Decision:**
  1. **In:** `gameBattleOf` gives a hero's element its `wound` (where it has one; no other formation's). The
     hero's ball has `health` = 1 − wound; every other ball has none.
  2. **In the battle:** what reaches a hero wears its health down a share at a time, as the game's wound does, and
     it is out when none is left. No draw: a hit of 0.3 was a Maus gone three times in ten, and is now three tenths
     of it. Any other tank is knocked out whole on a draw, as before.
  3. **Back:** a hero left alive comes back with `wound` = 1 − its health; `battleResult` takes it of a hero alone,
     only upward (as strength only goes down), 0.999 at the most. Gone, it is lost and comes back after
     `HERO_RETURN_HOURS`, as before.
- **Why:** the game's own rule for a hero, so by hand and by the game it is one unit with one health; the sea has
  it already (ADR-1335).
- **Consequences:** `dioramaHeroes1938.test.ts`, from a 1938 world with the Maus beside a Polish division: handed
  over with its wound and fielded at that health; fought, worn down through more than two values and its wound in
  the world after; the game takes a wound upward only, of a hero only; gone is lost. A sim input changed and the
  pinned hash of seed 99 did not move (no rule of the game's own hour changed). Not done: the hero's health is not
  shown on its ball in the diorama. Not checked: in a browser from the game's button.

---

## ADR-1340 · 2026-12-18 · accepted · The heroes' clips are tested by name, on both pages

- **Context:** ADR-1336 to ADR-1339 tested that a hero is drawn as its own model, marches and aims; no test said
  which clip ran, and at sea `Hit` was hidden by `playing()` behind a `Fire` still running.
- **Decision:** each page's hook reports the clip a ball or a ship is in (`BallView.clip`: the one-shot over the
  loop; `SeaView.playing`: `Sink` once sunk, else the clip last asked once while it runs, else `Idle`). The specs
  ask `March` and `Fire` of each land hero, `Fire`, `Hit` and `Sink` of each hero ship. The unit test of the 1938
  world asks that the game's own sea battle names each hero's model, which is what the page fetches.
- **Why:** a model that falls back to its class's draws with no error (`lookOf`), and a clip that never plays fails
  nothing: the names are the only witness.
- **Consequences:** `dioramaHero.spec.ts` and `dioramaHeroSea.spec.ts` 16 passed. Seen by hand: a land hero added
  to a game battle's own address (`#game=`) is drawn as its model; in a battle T28 `March`, `Idle`, `Fire`, `Hit`,
  Maus `Die`; Bismarck `Idle`, `Fire`, `Hit`, `Sink`. Not checked: `Cheer`; a hero's hand-over begun from the
  game's own button in a browser; a phone's frame time with a hero.

---

## ADR-1339 · 2026-12-18 · accepted · The other six hero ships, each its own model

- **Context:** ADR-1338 made Bismarck and the page's playing of a ship's clips; R413b asks the other six.
- **Decision:** each from `hero_ship` by its own figures (`HERO_SHIPS` of `build_assets.py`), told apart by its
  outline: Yamato three triple turrets, a tall pagoda tower and one funnel raked far back; Iowa the longest bow,
  three triples and two capped funnels; Sovetsky Soyuz three triples, two funnels and a red star on its tower;
  Hood the longest of all, four twins two and two, two funnels and a quarterdeck a step down; Richelieu both its
  quadruple turrets forward and its funnel a mack leaning aft; Roma three triples and red and white stripes on its
  bow. Each rolls to its own side and trim as it sinks.
- **Why:** as on land (ADR-1337): the outline names the ship, and one family of clips is one thing to keep.
- **Consequences:** six GLBs (212 to 239 kB, fetched by need). `dioramaHeroModels.test.ts` runs each of the seven;
  `dioramaHeroSea.spec.ts` runs each (drawn as its own, `Fire` seen, sunk in `Sink`; 8 passed). A picture of each
  to the user. Not checked: each from every side, `Hit` in a browser test, a phone's frame time with a hero.

---

## ADR-1338 · 2026-12-18 · accepted (the user's request) · A hero ship has its own model, and clips as no other ship has: Bismarck first

- **Context:** R411 sails a hero ship as an ordinary battleship. No ship of the diorama has a clip: the page sways
  it, lays its guns, and heels and lowers it as it sinks. The user asked the heroes their own models and animations,
  on land and at sea.
- **Decision:**
  1. **The model** (`hero_ship` of `build_assets.py`): its own hull (the bow's length, the sheer, a quarterdeck a
     step down where it has one: `hull`'s new `step`, nothing for the ships there were), a long house, its tower in
     tiers, its funnels raked and capped as its own are, secondary guns along the sides, a mast (a tripod where it
     has one), in the map's paint for it; longer than a battleship (4.1 to 4.6 against 3.3), which the sea's rule
     takes as its length. Bismarck: four twin turrets two and two, one broad capped funnel.
  2. **What the page still does:** `Turret<k>` is laid on the target and `Crew` turned to the camera, as for any ship.
  3. **Clips of its own**, under `Rig` and the turrets' barrels (`Guns<k>`, a piece apart from the gun house the
     page turns): `Idle`, the rangefinder turning and the pennant flying; `Fire`, at each salvo the barrels run back
     one turret after another and the ship heels from its guns; `Hit`, as a shell lands on it; `Sink`, five seconds,
     the page's own time to lower it: it rolls over (each hero to its own side and trim), its guns falling.
     `SeaView.fired`, `struck`; a ship with no clip is moved as ever.
  4. **Fetched for its battle alone**, as a land hero's (`ShipRule.model`, `HERO_SHIP_LOOK`).
  5. A battle of the page's own takes a hero a side (`?sea=1&heroes=hero_hood:hero_bismarck`), a fleet of the one
     ship as in the game; the sea page's hook has the land's `camera`, for pictures.
- **Why:** the same reason as on land (ADR-1336); a clip for what a ship's parts do, the page for where it is.
- **Consequences:** `hero-bismarck.glb` (234 kB). `dioramaHeroModels.test.ts` (the ship's nodes and clips, the
  length drawn is the rule's, the page's own battle with a hero); `dioramaHeroSea.spec.ts` (drawn as its own,
  fetched for it alone, `Fire` seen, sunk and in `Sink`; a battle with no hero fetches none). Two pictures: afloat,
  and going down. Not checked: `Hit` in a browser test (it is played on the page's clock, 0.7 s after the salvo).

---

## ADR-1337 · 2026-12-18 · accepted · The other six land heroes, each its own model

- **Context:** ADR-1336 made the Maus; R412b asks the other six as the map draws them.
- **Decision:** each from the same frame, tracks, guns and clips (`build_assets.py`), told apart by its shape:
  the O-I a tall hull with a short thick gun and three small turrets (two on the bow, one astern); the T28 with no
  turret at all, four tracks under skirts and a very long gun out of a round cast bow (no `Turret`: the page turns
  the whole of it to its target, as it turns a gun); the T-42 three turrets in a row, the middle one tall on a step,
  a red star on it; TOG II long and narrow with its tracks round a slab side and a boxy turret forward; the Char 2C
  with tracks round its whole side in three colours, its turret on the bow and a small one astern; the P.100 a
  riveted casemate with a turret on it, on leaf-sprung bogies, sand with green. The small turrets search to and fro
  at rest and on the march, stand still at a shot, and swing wide in a cheer.
- **Why:** a hero's shape is what names it; the clips are one family's, so seven heroes are one thing to keep.
- **Consequences:** six GLBs (243 to 331 kB each, fetched one at a time by need). `dioramaHeroModels.test.ts` and
  `dioramaHero.spec.ts` run each of the seven (8 passed). A picture to the user. Not checked: each by eye from
  every side, the clips in motion.

---

## ADR-1336 · 2026-12-18 · accepted (the user's request) · A hero is drawn as the vehicle it is named for: the Maus first

- **Context:** the user, 18 December: "For both land and sea, give these heroes their own proper models and
  animations." A land hero fought as a tank ball of one on the ordinary tank's model (ADR-1279): nothing told a Maus
  from a light tank but its fire.
- **Decision:**
  1. **The model.** Made by `build_assets.py` as every piece is, from boxes and drums, nothing read: the vehicle as
     the map draws it (`heroArt.ts`), the nation's ball its crew, up through the turret's roof to 0.32 of a radius
     under its middle (the map's `SIDE_CUT`). The Maus: a slab of a hull behind skirts 1.47 long (an ordinary tank's
     is 0.6), the turret set back, the long gun and the short one beside it.
  2. **A ball still.** The crew's ball is a tank's ball (radius 0.3) with every node the page reads, so the page's
     flag, eyes, brows, plasters, bar and ring are as ever, and the map hands over at one ball's width (R395)
     unchanged. `Turret` is the page's to lay on the target; the turret's piece is `House` under it, the clips' to
     move.
  3. **Clips of its own**, a heavy thing's (`hero_clips`): it trembles at rest, pitches slowly on the march, the gun
     runs a third of a radius back and the hull is thrown back at a shot, and when it dies the turret jumps on its
     ring and comes down askew, the gun drooping.
  4. **The room it takes.** `HERO_FOOTPRINT` 0.78 against a tank's 0.52: no ball stands in its hull. This is a rule
     of the diorama's battle for a hero with a model (spacing, the ring); its fire is unchanged.
  5. **Fetched for its battle alone.** `HERO_LOOK` names a unit's model; `loadModels(heroes)` fetches those the
     battle's forces have and no other (253 kB a hero; a phone in a battle with none fetches none).
  6. A hero by itself is a formation in the page's address (`?forces=hero_maus+infantry_div:…`), as a unit is.
- **Why:** a hero is the game's named thing; the map already draws each as itself, and the battle is where it is
  looked at closest.
- **Consequences:** `hero-maus.glb`, the manifest's entry (the other models' files untouched: Blender 5.3.1 writes
  the old ones a few bytes apart from the repo's, so only the new one is built, `--only`).
  `dioramaHeroModels.test.ts` (the GLB's nodes and clips, the rule's look and room), `dioramaHero.spec.ts` (the page
  draws it, fetches it alone, it marches and fires with no error; a battle with no hero fetches none). By hand:
  `battleOpening1938`, `battleOpeningCards1938`, `battleHandover1938`, `dioramaLink1938`, `dioramaQuick` 24 passed.
  A picture to the user. Not checked: the clips by eye in a running battle (the page plays them by the names it
  plays a tank's), a phone's frame time with a hero on the field.

---

## ADR-1335 · 2026-12-18 · accepted (the user's request) · A hero ship is a ship of the diorama's sea

- **Context:** the user, 18 December: "Add sea heroes to the diorama after the release." The sea's rules read
  `data/units/sea.json` alone, so `seaPlanOf` left a hero ship out and said so, and a fleet that is a hero alone (every
  hero's is) threw "a side has no ship the diorama can sail": its battle could not be fought by hand.
- **Decision:** the seven heroes of `data/units/heroes.json` whose domain is the sea are ships of the diorama's sea
  (`HERO_SHIP_IDS`, after the sea's own in `SHIP_IDS`), each of its class (all `bb`) with its own figures: 1,100 hard
  attack, 120 armour, 25,000 hit points against a battleship's. No rule of its own: it fires, is fired on, breaks off
  and goes down as a battleship does. Nothing of the game changed: it already handed a hero's element over by its
  unit's name and takes the result by the element, and an element at no ships goes the way the game's own sinking
  does (`settleFormation`, `heroLost`).
- **Why:** the land's heroes have fought by hand since ADR-1279 by the same reading of the data; the sea's were
  left out only because its rules were written from one file.
- **Consequences:** `dioramaHeroes1938.test.ts`: Hood against Bismarck set 20 km apart in a 1938 world with the
  heroes on is handed over with nothing skipped and fought to an end (red before on the throw); Bismarck sunk by
  hand is gone, told as `HeroLost` and due back after `HERO_RETURN_HOURS`, Hood hit to 0.4 has a health of 0.6.
  Drawn as an ordinary battleship until R413. Not checked: a land hero's hand-back in a world (its ball of one and
  its unit's name are; the game's path from an element at none is the one tested here), and the button on a hero's
  panel in a browser. A land hero's wound is not handed over or back (ADR-1279: a ball of one, whole or gone): on
  the Found list.

---
