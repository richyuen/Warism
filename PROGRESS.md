# PROGRESS (append-only)

> The log before the last release tag is in `docs/history/`: `PROGRESS-<YYYY-MM>.md` (October) and
> `PROGRESS-<release tag>.md` from November on (ADR-805, ADR-918). Search them; they are not read. The last
> entry before this file: `release-2026-11-30`.

## 2026-12-01 — R277: the war indicator (Batch 65, ADR-1210)

- The user: a click on a nation in the war indicator should go to a front, and only the first nation answers. Both so: the
  banner was one button, for the attackers' leader, and `warBattle` is null in an hour with no contact.
- `warPlace` (`src/sim/systems/warBattle.ts`, reads only), `Hud.toWar`, the banner a group of three buttons.
- Found on the way: as a button the banner was drawn in Arial, and the row's fitting is measured for it; as a `div` it took
  the page's Lato and "the longest names give way first" was red at 375 px. Kept in Arial.
- By hand: toBattle1938, warBannerRows1938, warToDeath1938, director1938, reviewBatch1938, phoneLayout1938, barNarrow1938,
  settings1938, phoneTaps1938: green. `toBattle1938`'s clicks on the banner are on its swords now (its middle may be a name).
