# PROGRESS (append-only)

> The log before the last release tag is in `docs/history/`: `PROGRESS-<YYYY-MM>.md` (October) and
> `PROGRESS-<release tag>.md` from November on (ADR-805, ADR-918). Search them; they are not read. The last
> entry before this file: `release-2026-12-17`.

## 2026-12-17 · R394, R393: "Fight this battle" comes down onto the formation; on a phone the map's tap opens a panel folded (ADR-1315, ADR-1314)

The user's two of 17 December. R394: the dive went to the battle's cell, 0.1 to 1.5 cells from the pressed formation
on twelve battles of seed 5381 (the closest phone view 0.02 cells wide); now to the formation's block.
`diveTo1938.spec.ts` red before at both sizes, green; `dioramaLink1938` green. R393: on a phone a panel opened by a tap
on the map is folded to a row (flag, name, a formation's sword, the close; 50 px), its name unfolds it; from the page
and at a desk whole. `panelCompact1938.spec.ts` red before on the phone cases, green. `ghostTap1938` takes its targets
from the folded panel a tap opens (its name), `corridorTooltip1938` unfolds the panel before it measures it. The 26
phone specs that use the panels, the four other tap specs and the new ones run by hand: green but
`warBannerRows1938`'s phone row (red on the code before too; to "Found") and the time-lapse and `nationEnded1938`'s Max
case, green alone.

## 2026-12-17 · R395: the map hands a battle over to the diorama where a ball is as wide in both (ADR-1316)

The user's of 17 December: the map zoomed until a ball was some 458 px wide, then the diorama opened with one 2 to 4 px
wide and zoomed in again. Now the map stops, and the diorama opens, where a ball is as wide in both, the enemy on the
same side, under a wisp of cloud; from closer than the diorama's own view the map goes back out to it once; left, the
way is gone back. The reckoning of the same battle left to the game starts once the diorama shows: before, it kept the
map's balls from coming. `battleHandover1938.spec.ts` (three zooms, phone and desk) and `battleHandover.test.ts` new,
green; `dioramaLink1938`, `dioramaSeaLink1938` (the sizes at sea) and `diveTo1938` (the middle of the view) green. Found
by the specs on the way: the wisp took every press of the battle (`#ui > *`); they go through it now.

## 2026-12-17 · R396: clouds close over the map while the diorama loads, and hide the change (ADR-1317)

The user's of 17 December: the page stood still for 1 to 4 s after the press. Now the button says "Preparing the
battle…" at once, the map flies, clouds close with the same words and a way back, the diorama loads under them and is
shown under them, and they part once it has drawn the view it took over. Found by recording the screen: clouds made of
style gradients ran at 5 frames a second on the integrated graphics (painted once into canvases now: 60); the map's slow
closing in under the clouds cost frames nobody saw (gone); the diorama's last picture flashed before its first from the
map's height (the frame says when it has drawn). `battleClouds1938.spec.ts` (phone and desk) and a test of the sleeping
sound context new, green; `battleHandover1938`, `dioramaLink1938`, `dioramaSeaLink1938`, `diveTo1938`, `panelCompact1938`
green.

## 2026-12-17 · R397: the clouds over a battle's loading are flown through (ADR-1318)

The user's of 17 December: R396's clouds looked like a curtain. Now five sheets of cloud come towards the eye and pass it,
before a haze that clears first on the way out, the battle seen between them; the other way round on leaving. Recorded and
looked at on the phone's size and at 1600 x 900. `battleClouds1938.spec.ts` holds that the sheets are painted, with clear
air, that they come nearer, and that they are gone once the battle is in sight.

## 2026-12-17 · R398: the diorama by a finger: Select, Line, turning, and taps that may wobble (ADR-1319)

The user asked whether touch works in the diorama. Tried with touch events: mostly, but not turning the view, picking
several units, drawing a line, or a tap with a wobble. All four are in, by buttons and not by a long press, which the
user rules out for Safari. `src/app/diorama/touch.ts` has the two fingers and the tap's slop for both pages.
`dioramaTouch.spec.ts` (land and sea, two phones' shapes and a tablet upright, and a desk for what must not change).
Pictures looked at. Not tried on an iPhone.
