# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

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

