# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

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

----
