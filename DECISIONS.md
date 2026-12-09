# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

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
