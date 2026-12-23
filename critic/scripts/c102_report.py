# Critic run 102: fills the draft's tokens and writes the report and its JSON.
import json,datetime
t=open('critic/c102_draft.txt',encoding='utf8').read()
R={
'BULKK':'377','BULKPARTS':'251 of 396 landing setups, 77 of 153 stuck-return runs, 49 of 168 next-voyage runs','BULKLEFT':'340',
'BULKRES':'only the known setup 30041 broke a rule (`slowClick`, seen in two of the sets)',
'BULKBR':'30041 alone',
'BULKNAVAL':'377 of the 717 on this sim: landing setups 250 of 251 clean, stuck returns 77 of 77 (0 spells), next voyages 48 of 49; the two that are not are the one setup 30041 (`critic/c102_li`, `c102_sr`, `c102_nv`). Run 100 had 101.',
'VERDICT':'''**One blocking issue, small: R102-B1, the phone's More button is said to be lit while something in it is on, and nothing draws it.** Every score is at its bar. By CRITIC_PROMPT's rule (a run with no blocking issue) this
run is not releasable; one rule of CSS and a spec that reads the look answer it.

Run 101's list is met or decided, the war room is a clear gain in how the game looks, and the new God tools and heroes are honest in the world's books. **One score fell: `performance` 8 to 7.** The roads of R440c
are worked out again on the page's own thread every time a capital moves, a stop of about 0.2 s (0.8 s with the processor slowed four times), and on a desk the map between 5,000 and 600 m/px draws at 40 to 55 frames a second where run 101's build
has 60, from the first day of 1938, both builds side by side. SPEC's judged budget, 60 with the whole world in view, holds. Neither would make a player leave; both are new since run 101.''',
'PERF':'7',
'OPEN':'36 of 36 with the canvas on top when the camera stands and two seconds on (run 101: 9 and 4 of 36) (`critic/c101_open_101403_393x659.json`; run 101\'s in `critic/c102_keep/`). **The size stands:** it stands 66.6 off (60.4), and 101405 at 393 x 852 76.4 (76.5): as far off as run 101, which measured a ball at 9 CSS px there. Taps pick 21 of 24, 23 of 24 and 23 of 24 at 393 x 659, 393 x 852 and 852 x 393.',
'OPENS':'36 of 36 uncovered','O405':'28 balls, 76.4 off; the enemy 3 of 3 uncovered (2 of 3)',
'RUNPRESS':'fixed: alone, 7 to 20 ms at 393 x 852 (102535) and 6 to 15 ms on the desk (102537), six presses each, all opened (run 101: 36 to 401) (`critic/c101_runPress_102535_*.json`, `..._102537_*.json`).',
'RPS':'6 to 20 ms, 12 of 12 opened','RPV':'fixed',
'PERFROW':'3.20 ms; 60 at the world, 40 to 55 from 5,000 to 600 m/px, a 0.2 s stop at each capital moved',
'PERFTEXT':'''Alone on the machine; run 101's build beside HEAD on the same save, because the figures moved (ADR-917).
- **The tick of seed 99**, five years: mean **3.20 ms** (run 101: 3.06), year 5 p95 7.1; heroes 3.32 (2.88, another war by ADR-1346). Seed 99 ends at `824a2886` as before.
- **R102-N4: a stop of 0.2 s each time a capital moves.** `critic/scripts/c102_hitch.mjs` (new: 7019's 20-year save, 2560 x 1305, RTX, 25 s a zoom, a CPU profile beside it). Frames over 70 ms:

  | | HEAD | run 101's build |
  |---|---|---|
  | Max speed, 600 / 120 / 30 m/px | 7 / 6 / 3 (193 to 238 ms; one of 71) | 0 / 1 / 0 (198 ms) |
  | Max speed, 14,000 m/px | 7 (197 to 261 ms), 46.2 fps | 0, 59.7 fps |
  | Speed level 3, 600 / 120 / 30 m/px | 1 / 2 / 1 (163 to 179 ms) | not run |
  | Level 3, processor slowed four times, 393 x 852 viewport | one of 814 to 923 ms at each zoom | not run |

  The profile puts 160 to 200 ms of each in one function under `placeCities` (`src/app/MapView.ts:275`): `roadNet` (R440c), the net of 5,758 towns, made again whole at every `sim.onCities`, which the worker sends
  whenever `world.citiesVersion` moves: a capital moved or restored is enough. ADR-1368 has "157 ms to make the net, **once**". (`critic/c102_hitch_h102_99.json`, `top`.)
- **R102-N5: the desk's map between 5,000 and 600 m/px is slower, from the first day.** 2560 x 1305, speed level 3, frames a second:

  | | HEAD | run 101's build |
  |---|---|---|
  | New 1938 (seed 99), over Berlin, 14,000 m/px | 60.4 | 60.4 |
  | 8,000 (two sweeps) | 57.6, 59.6 | 60.4, 60.2 |
  | 5,000 | 49.0, 55.0 | 60.4, 60.2 |
  | 3,000 (two sweeps, and two of 25 s) | 43.4, 45.4, 41.2, 39.9 | 60.4, 60.2, 60.0, 60.0 |
  | 1,200 | 44.4, 46.8 | 43.4, 46.4 |
  | 600 | 47.2, 49.0 | 60.2, 60.4 |
  | A new game as Germany, the start's own camera, standing / panning | 50.1 / 47.2 | 60.0 / 58.4 |
  | 7019's 20-year save, 3,000 m/px (five pairs) | 41.2 to 44.2 | 58.8 to 59.8 |
  | 393 x 852 (ratio 3), Germany's start and the world, panning | 60.0, 60.0 | 60.0, 59.9 |

  (`critic/c102_hitch_sweep*.json`, `..._fresh*.json`, `..._w*.json`; `critic/scripts/c102_startFps.mjs`, new.) The page's own thread is not busier (8.8 s of 25 against 9.8 at 3,000), so the time goes in the drawing or
  the compositing; I did not find which. At 1,200 both builds fall alike, new worlds only. **SPEC 8.6's judged budget holds:** the whole world, panning, 60.0 on both builds at 2560 x 1305 (budget 60; the builder's
  own bench has T0's GPU at 1.79 ms against the 1.0 it reports beside it, `docs/bench/G-game.json`).
- **The page's frames at Max** (`c85_pf_lookfps`, two runs a build, `critic/c102_ab_*.log`, summed by `critic/scripts/c102_absum.py`): HEAD 55.2 to 60.1 from 1,200 to 30 m/px and panning, a worst frame of 189 ms or more
  in 17 of 18 cells; run 101's build 58.6 to 60.2, in 3 of 18. The p95 is the same (18 to 21 ms).
- **The long watch**, 102945 with heroes, 12 years: 44.0 to 58.8 frames a second by year, worst gap 250 ms, **0 over 500 ms, 0 page errors** (run 101 on its own seed: 59.1 to 60.0, 183 ms). Run 101's build on this seed:
  59.5 and 59.1 in years 1 and 2, where HEAD has 54.2 and 55.8 (`critic/c102_lw_102945_alone.log`, `critic/c85_lw_c102w101_102945.json`).
- **The dioramas alone:** the sea 59.4 frames a second on the desk and 60.2 at 393 x 659 (run 101's build 60.2, 60.1): the waves cost nothing one sees.

7: the whole world draws at 60, a phone's view at 60, the tactical zooms at 60, nothing hangs and no gap reaches half a second; 40 to 55 in the regional zooms on a large desk is smooth to play and plainly less than it was.
Not 8: the two regressions above, new since run 101.

**What 8 needs:** `c102_hitch.mjs 7019 critic/c97_seed7019_y20.bin` with `LV=99`: no long run under `placeCities` in `top` once the world has loaded; and
`FRESH=1100.2311,267.4273 ZOOMS=5000,3000,600 LV=3 SECS=5 c102_hitch.mjs 99 ...` at 2560 x 1305: 58 or more frames a second at each, as run 101's build has.''',
'BLOCK':'''1. **R102-B1 (uiUxPolish): More is not lit while something in it is on.** Claimed by ADR-1373 and ROADMAP R447. At 393 x 659 with Diplomacy, the director or the Editor on, the shut More button is the unlit one to the pixel (the control
   and the three lit rows of `critic/c102_lit_393x659.json` have one hash); the class `active` is set and no CSS rule reads it. Fix: `.bar-more.active` beside `.bar-god.active` in `src/app/style.css`, and a spec that compares the
   look, not the class.

No other issue meets the brief's rule: every checker 0 broken (30041 apart, ADR-914). R102-N4 contradicts a cost ADR-1368 gives ("once"), not a feature, and is a fifth of a second now and then; R102-N5 leaves SPEC 8.6's judged budget met.''',
'NONBLOCK':'''1. **R102-N4 (performance): the roads are made again whole each time a capital moves**, 0.16 to 0.26 s on the page's thread, 0.8 to 0.9 s with the processor slowed four times. `critic/c102_hitch_h102_99.json`, `..._h102cpu4_3.json`. Fix: make the
   net again only when a town's place changes (a new or moved town, the coast), not when a capital does; or in the worker.
2. **R102-N5 (performance): on a desk, 40 to 55 frames a second from 5,000 to 600 m/px where run 101's build has 60**, on a new world and a late one. `critic/c102_hitch_sweepb102_3.json`, `critic/c102_hitch_sweepb101_3.json`,
   `critic/c102_hitch_fresh102_3.json`. Fix: find it by leaving out one of the new parts at a time at 3,000 m/px (the coast's curve and foam, the tokens and their tilt, the names under counters).
3. **R102-N2 (uiUxPolish, tanks): a lone hero's battle leaves an empty field.** `critic/c102_hfight_101421_393x852_GER.json` (`opening`). Fix: while the pick is empty and the auto-battle leads, keep the player's units in view, or mark
   them at the view's edge.
4. **R102-N3 (uiUxPolish): the end hint of a battle from the game names Rematch and New battle.** `src/app/diorama/strings.ts:134`. Fix: words of its own when `ofGame`.
5. **Small balls at a big battle's opening on an upright phone** (what is left of R101-N1: the camera as far off as then, where a ball measured 9 CSS px): `critic/c101_open_101403_393x659.json`, `critic/c101_open_101405_393x852.json`.
6. **A landscape phone's bar has two rows**, the second for Settings and the date (66 of 343 px); an open More drawer covers the foot of a panel.
7. R96-N6's `slowClick` setup 30041; R96-N4 (the classic Maus, 20 px); the walk's small controls on phones; "god-tools not closed by its own button".''',
}
for k,v in R.items(): t=t.replace(f'@@{k}@@',v)
assert '@@' not in t, t[t.index('@@'):][:60]
t=t.replace("each of the four cards (end card, summary, panel, the hash on leaving) agrees in every fight","the end card, the summary and the panel give one count in every fight, and the hash holds on leaving")
t=t.replace('three small ones new','three small ones new')
open('critic/CRITIC_REPORT.md','w',encoding='utf8',newline='\n').write(t)
C='51bf97b4b4ad9827705762bcdf04272dbc1c7ee0'
D='mapVisuals diplomacyWarDepth emergentDynamics godMode editorScenarios statsHistory uiUxPolish performance stability semanticZoom naval tanks aircraft aiNukes'.split()
s={d:8 for d in D}; s['uiUxPolish']=7; s['performance']=7
json.dump({'commit':C,'mode':'focused','scores':s,'fresh':{d:{'run':102,'commit':C} for d in D},'blocking':[{'id':'R102-B1','title':"A phone's More button is not lit while something in its drawer is on, as ADR-1373 and R447 claim",'evidence':'critic/c102_lit_393x659.json (critic/scripts/c102_lit.mjs 393 659): the shut More button with Diplomacy, the director or the Editor on has the same pixels as the control with nothing on; class active and data-lit are set (src/ui/BottomBar.tsx:404), no rule in src/app/style.css reads them; critic/shots/c102lit_393x659_diplomacy-btn.png','fix':'A rule for .bar-more.active beside .bar-god.active in src/app/style.css, and a spec that compares the look of the button, not its class.'}],'timestamp':datetime.datetime.now().astimezone().isoformat(timespec='seconds')},open('critic/CRITIC_REPORT.json','w',encoding='utf8',newline='\n'),indent=2)
