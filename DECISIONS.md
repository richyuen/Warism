# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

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

----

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
