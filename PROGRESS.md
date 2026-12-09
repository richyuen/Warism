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

## 2026-12-09 · R336b: a played nation's end is a screen to choose (ADR-1232 addendum)

- The screen (`NationEnded.tsx`) follows the statistics' `playerEnd` (the end's row, `endRow`), shown while the played
  nation is ended and no choice was made for that world and nation; Watch on and a pick go as the title's starts.
- Timing swept: the page's pause alone came 6 hours late at ×3 and 6,018 at Max; the worker now stops the running
  game on the end's tick, as at a nuclear strike: 1 hour at both, the screen within 285 ms of the stop. A save of the
  end loaded at Max ran 11 hours on: the worker loads it paused. The screen steps aside under Settings (its Main
  menu was covered at two sizes).
- `nationEnded1938.spec.ts` (new, 7) green; with it, by hand on chromium and swiftshader on the final code, 125 green:
  arrowsHeld1938h, barNarrow1938, burning1938, canvasOpaque1938, capitalLinks1938, fightSeen1938, flagsClear1938,
  forceWar1938, formationFight1938, frontOrders1938, heroes1938, longStep1938, newsForPlayer1938, phoneLayout1938,
  planesClose1938, player1938, playerActions1938, reviewBatch1938, soundRender, soundUi1938, ticker1938, toBattle1938,
  trackView1938h, settings1938. Shots in `docs/evidence/R336b/` (three alerts over it at the phone's two sizes too).
- Left as it is: at 852 × 393 three alerts cover the screen's title and line (its choices stay on top); an alert's ×
  uncovers it. One alert, the end's own, covers only its top edge.
