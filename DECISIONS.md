# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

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
