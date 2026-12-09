# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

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
