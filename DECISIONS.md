# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1214 · 2026-12-04 · accepted · R287: countryballs on the title (the user's pick)

- **Decision:** the title shows the game's own faces: six powers of 1938 beside its name, three facing three, each with what the map's
  ball wears for an arm (a hull, a helmet, treads), and a plain ball on each of the six nations to play. The user's pick, from a look at a
  landing page made for the game; nothing of that page is used, its idea alone.
- **The map's drawing, not new art:** `drawBall2d` with the flag of the nation's tag from the scenario's table (`tagFlagCanvas`), made
  into an image once a look. The title has no game and no WebGL view, so the Canvas2D ball, which the counters and markers already draw.
  A change of the ball's look or of a flag changes the title with it. One difference: the tint beside a helmet is the flag's first
  pixel, not the nation's colour, which the title does not load.
- **Whatever the units' look in Settings:** the title's balls are its picture, not a setting; a player of the classic counters sees them too.
- **The nations' buttons two to a row:** a ball beside "United States" on one line needs 9.5 rem a column (8.5 before), so a desk has
  three rows of two where it had two of three: the card is 35 px taller at 1280 × 720, its buttons still on the first screen, with a saved game's card above them too.
- **A phone has two,** under "Advanced": there is no room between the name and the button, and a row of its own would push the starts down.

## ADR-1213 · 2026-12-01 · accepted · R282: a front held, attacked with or pulled back from

- **Decision:** a command to a whole front, by the enemy across it, carried out by the army's AI in its daily plan: the sectors, the
  classes and the marches are the plan's, so supply, ways and refusals are as ever. Only the nation played has orders; with none the plan is unchanged.
- **Hold** keeps the sectors' threat as their weight (R257's held sectors weigh their cells: nothing threatens a front the track holds). A
  division's pressure still flips a weak cell beside it, and a landing is the invasion AI's: Hold is of the marches.
- **Pull back** is a distance, not a line drawn: 8 steps, ten days, then the army stands. A line kept for ever would be walked back
  for ever as the enemy follows; the player gives the order again, or Hold to man what is the front then. The ground is left to the enemy.
- **Attack** ignores the odds (OFFENSIVE_RATIO) and draws four times the weight; it does not empty the other fronts.
- **No checker rule:** the checkers (ADR-803, ADR-804) step worlds nobody plays, and the order is of the nation played alone; its cases are the unit test's.
- **Needs the army's AI:** with its box off nobody marches, so the buttons are disabled and say so.
- **Found on the way:** two assist boxes ticked within a second lost one (1 run in 6 on HEAD): the mask was read from the last
  statistics. A box now builds on what was last sent. The alerts' words take no pointer (a right-click on the map under them did nothing),
  and beside an open nation's panel on a phone they stand clear of its tabs.

## ADR-1212 · 2026-12-01 · accepted · R279, R280, R281: a captioned Director, headlines, the player's alerts

- **Caption:** the Director keeps the row of its shot in a signal and the page draws it in History's words; it is also told for a shot
  "seen" without a cut. It takes no pointer, so it never ends the Director. On a phone it stands below the folded legend and the ranking's bar.
- **Headlines:** the tallies (`REPORT_KINDS`) are told by the ticker only when it has nothing else, History lists them on request, and the
  exports keep them: nothing is lost. A carrier's strike folds behind "N more" while an event stands; sea battles do not.
- **Alerts:** the worker tells the rows naming the played nation since its last message, as it does the Director's, so a load tells
  nothing again. A peace names the two leaders: one called into the war is told of it by its joining (`calledInto`; one at war from the
  scenario's start, with no row of it, is not). A join is told to the one that joined; its allies' calls would be a page of rows. A massing is told to the one whose border it is on.
  The alert never pauses by itself: Pause is one click, and a game run fast to watch would stop at each.
- **Why not toasts that fade with time alone:** at ×5 ten days pass in seconds, and paused none do; so both a game age and a reading time.

## ADR-1211 · 2026-12-01 · accepted · R278: three starts, the form behind "Advanced"

- **Decision:** the title opens on Watch, Play and Random; today's whole form is one click behind and the choice is kept. Watch starts
  in 1940, not 1938: the replay is quiet until September 1939. Watch and Random run at once with the Director on; Play opens paused.
- **The difficulties** are from 8 seeds × 6 years of the AI alone: USA and the Soviet Union kept all their land in 8 of 8 (easy); Germany doubled in 7 and
  collapsed in 1 (medium); Japan grew in 8 of 8 and is called medium because it opens at war, not by its figures; China lived in 8 but
  a puppet in 7, at about 0.3 of its land (hard); Poland died in 3 of 8 (hard).
- **Consequence:** the first-visit cue has its own words for each start, kept by kind; the specs of the form open it with its kept choice.

## ADR-1210 · 2026-12-01 · accepted (the user's decision) · Batch 65: fun and accessible

- **Decision:** of eighteen ideas put to them the user took six (the title's three starts, suggested nations, the captioned
  director, headlines, the played nation's alerts, simple command) and reported two faults of the war indicator. They are R277 to
  R282, taken before R276.
- **The war indicator (R277).** Each side's name is a button: its leader selected, and the camera to that nation's part of
  the war (`warPlace`: its largest battle, else the thick of its front line, else its capital). The rest of a banner is as
  it was (the attacker's leader, the war's largest battle), but goes to a front where the hour has no battle. A war with
  neither leaves the camera where it is, as before. A banner is now a group of buttons, in the type it had.
- **Why a front by its men:** the longest stretch of a front is often the empty one (the Sahara, the Urals); the question
  is "where is it happening".
