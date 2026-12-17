# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1316 · 2026-12-17 · accepted (the user's request) · The map hands a battle over to the diorama where a ball is as wide in both (R395)

- **Context:** the user, of the dive of ADR-1286: "it zooms in really close to the countryball sprites on the main map
  so they're really big, and then it switches to diorama and goes back to a large height again and zooms in". The map
  went to 1 m a pixel, a ball some 450 px wide; the diorama opened 2.4 times as far off as its whole field fits, a ball
  2 to 4 px wide. The user took the matched heights, and asked "what happens when the map camera is already zoomed in
  all the way?".
- **Decision** (changes ADR-1286's dive and opening):
  - **One measure:** the width of a ball on the screen. `src/shared/battleHandover.ts` says where the map stops: from
    farther out, at the least of a range (6.6 px on a phone held upright, 10.6 px on a 900 px high desk); inside the
    range it stays at the player's zoom; closer than the diorama's own view of its field it goes back out to that, once.
    The diorama tells that view's ball with its `ready` (it goes by the battle's width: 9 px on a phone, 32 px at the
    desk for the battle measured). A fleet's are twice as large.
  - **The way down:** the diorama opens at the height that shows a ball as wide as the map's, looking down, the enemy's
    side of the field where the enemy is on the map (`GameBattle.facing`; at sea the fight's place from the fleet), and
    comes down and round behind the player's line in 1.5 to 3.2 s. It never goes farther off. A hand on it ends it.
  - **The map's balls first:** the overlay shows once the sim has sent the elements (at most 0.9 s more), so that balls
    fade into balls and not a figure a formation. They came late because the same press had the worker reckon "the same
    battle left to the game" (ADR-1288): that is asked for once the diorama shows.
  - **Waiting**, the map closes in slowly (12% a second, at most half as close again) and does not stand still. The
    time the page itself stands still, as the diorama's program loads, is not counted as the flight's.
  - **The fade:** 0.55 s under a wisp of cloud; the overlay's own growing (1.12 to 1) is gone, it put the sizes apart.
  - **The way out:** the diorama's bars go, its camera goes up to where it took over (0.75 s), then the map shows and
    goes back to the player's view.
  - **Less motion asked for** (`prefers-reduced-motion`): no fade, no wisp and no wait for the way up.
- **Consequences:** `battleHandover1938.spec.ts` and `battleHandover.test.ts` (new); `dioramaSeaLink1938` checks the
  sizes at sea; `diveTo1938` looks for the formation at the middle of the view, as the map no longer goes as close as it
  can. The page still stands still for a moment after the press while the diorama's program loads, as before.

----

## ADR-1315 · 2026-12-17 · accepted · The dive of "Fight this battle" onto the formation pressed (R394)

- **Context:** the user saw the map go off to one side of their formation as it came down for the battle. Measured on
  seed 5381 at day 21, twelve battles: the dive's point, the battle's cell (`GameBattle.x/y`, the middle of the
  holder's men or of all), stood 0.1 to 1.5 cells from the pressed formation's block, in no one direction; the closest
  view is 0.02 cells wide on a phone, so the formation was out of view.
- **Decision:** the dive goes to the pressed formation's block, as its panel has it (`Hud.diveAt`), at sea too; the
  battle's cell only for a battle opened without its formation's panel. The battle's cell stays the battle's place: its
  ground, its seed, its name and the diorama's addresses are its.
- **Consequences:** `dioramaLink1938` checks the camera on the block; `diveTo1938.spec.ts` (new).

----

## ADR-1314 · 2026-12-17 · accepted (the user's request) · On a phone the map's tap opens a panel folded to its name (R393)

- **Context:** on a phone a nation's or a formation's panel took the screen's width and most of its height at the first
  tap. The user: "Maybe a small panel at first with just the name + a small fight this battle icon button for
  formations until you tap the name and it expands to a full panel".
- **Decision:**
  - **What folds:** a panel opened by a tap or click on the map (`MapView.onTap` around the pick, `Hud.panelCompact`),
    on a phone (`PHONE_QUERY`, upright and on its side). Opened from the page (a list's row, a chip, "Go to country", a
    refusal's reason, the first cue's start) it is whole: there the player asked for the panel. At a desk nothing
    folds.
  - **The fold:** where the panel stands, a row high (50 px): the flag, the name with an arrow, the close; a formation's
    "Fight this battle" as its sword (a button 36 by 32 px) where it may be fought by hand, and under the row what its
    press or its last order came to (R383's "battle over", the order's notice).
  - **Unfolding:** a tap on the name. A folded nation's name unfolds it; unfolded, the name goes to the capital as
    before (R283).
  - **Close:** a folded formation's closed shows its nation's folded too (the fold kept), not a whole panel at once.
  - **Around it:** the rules that clear the top of the view for an open panel (the ranking, the landings, the legend,
    the caption, the alerts) stand as for the whole panel: the fold stands where it stands.
- **Consequences:** `panelCompact1938.spec.ts` (new). The specs that tap the map on a phone and then read a panel's rows
  tap its name first.

----

