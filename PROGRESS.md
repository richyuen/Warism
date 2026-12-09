# PROGRESS (append-only)

> The log before the last release tag is in `docs/history/`: `PROGRESS-<YYYY-MM>.md` (October) and
> `PROGRESS-<release tag>.md` from November on (ADR-805, ADR-918). Search them; they are not read. The last
> entry before this file: `release-2026-12-09`.


## 2026-12-09 · Batch 70 filed: the Found list, all of it (ADR-1232)

- The user's pick at the stop after `release-2026-12-09`: every entry of "Found, for the user to pick". Batch 70,
  R335 to R343 (the two `heroes1938` entries are one item); the list is empty. What a played nation's end does to
  the play is proposed in ADR-1232, the user's decision; R336 only names it.

## 2026-12-09 · ADR-1232 decided: a played nation's end is a screen to choose (R336b)

- The user chose (b): a screen that says the nation has ended and offers to watch on or to pick a living nation.
  Filed as R336b after R336.

## 2026-12-09 · R335: a touch tap the map acted on presses nothing else (ADR-1233)

- The cause: the map acts on the lift, and the browser's click after it lands on the panel the tap opened. Dropped
  in a capture listener on the document when it lands off the map; a new press, 700 ms or 12 px end it.
- `ghostTap1938.spec.ts` (new): red on HEAD at 393 × 852 (the war chip's menu, y 387; the panel closed) and
  852 × 393 (the camera to the capital), green after (chromium; swiftshader runs no untagged spec).
- The tapping specs run by hand, 91 green: contextLost1938, corridorTooltip1938, heroes1938, landingMarkMore1938,
  music1938, phoneGpu1938, phoneLayout1938, relationsTap1938, starts, touchMenu1938, traitsTap1938.

## 2026-12-09 · R336: an ended played nation keeps its name in the top bar

- The bar named the played nation from the map's labels; an ended nation has none, so "#13". Now from the statistics'
  ended nations (`endedName`), as the tooltip. `newsForPlayer1938` R323 red on HEAD ("Playing #13"), green after,
  with the bar read every frame from the annexation (one text seen).
- Run by hand (chromium, swiftshader), 51 green: barNarrow1938, capitalLinks1938, forceWar1938, newsForPlayer1938,
  phoneLayout1938, player1938, playerActions1938, reviewBatch1938, ticker1938.
