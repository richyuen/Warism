# Critic run 102: the corrections after the controls (c102_lit's control, the fresh 1938 frames, the hero's opening by time), applied to the draft and the filler.
def sub(p,pairs):
    s=open(p,encoding='utf8').read()
    for a,b in pairs:
        assert s.count(a)>=1,(p,a[:70]); s=s.replace(a,b)
    open(p,'w',encoding='utf8',newline='\n').write(s)
sub('critic/c102_draft.txt',[
("run 101's four fixed or decided, three small ones new","run 101's four fixed or decided; one blocking (R102-B1)"),
("**New, non-blocking (each at a supported size):**\n- **R102-N1: \"More","**New (each at a supported size; R102-B1 is blocking, the rest not):**\n- **R102-B1: \"More"),
("the only difference between the two pictures is the 4 % of a pointer's hover left by the tap)","the only difference between the two pictures is the 4 % of a hover the tap leaves: the control, More opened and shut with nothing on, is the lit button to the pixel, `pixels` `9174f075` in all four rows)"),
("It contradicts a sentence of the design; it is small and\n  loses nothing, so not blocking.","The design says it in ADR-1373 and in R447's own text, and no player at any phone size can see it:\n  a claimed feature that is not there, so blocking by the brief's rule, which has no clause for size. The mending is one rule of CSS."),
("both sides in\n  view at the takeover, the enemy gone within a second, the Maus in view at two seconds; the camera then stands at 22 while the auto-battle drives the Maus off, and by 15 s 0 of 1 and 0 of 3 are in view at both\n  sizes.","the enemy\n  in view at the takeover and gone within a second; the Maus in view when the camera stands (3.6 s, 22 off) and at 5 s, as ADR-1310 promises; the auto-battle then drives it off, and by 15 s 0 of 1 and 0 of 3 are\n  in view at both sizes."),
("eight light tanks set down win the day and no formation gains a man","eight light tanks set down a battle, and no formation of the game gains a man by them"),
("`c102_lit.mjs 393 659`: `bg`, `img` or `color` of the lit rows other than the first row's.","`c102_lit.mjs 393 659`: `pixels` of the lit rows other than the `control` row's."),
("the classic Maus at 60 m/px is a tank now with its gun, and still 20 px wide (R96-N4)","the classic Maus at 60 m/px is some 20 px wide under its label (R96-N4), its gun to be seen"),
("| a grey shape | a small tank with its gun | better |","| a grey shape, 20 px | 20 px, its gun to be seen; the two pictures not laid side by side | stands |"),
("300 days of abuse on two seeds","150 days of abuse on each of two seeds"),
("sounds (R436, R437) were not\n  listened to;","sounds (R436, R437) were not\n  listened to; run 101's `c101_ballPx`, `c101_seaTap` and the clouds' `leave`, `twice` and `running` cases were not run again (`again`, `escape` and `rotate` were; the taps on ships were met in the three sea battles);"),
("puts a coloured edge on a folded menu that holds something on: R102-N1's","puts a coloured edge on a folded menu that holds something on: R102-B1's"),
("- **30041** (`landingInvariants 30041 3517 120 30041 30,90 1`): 1 broken, `slowClick`, as run 101.","- **30041** (`landingInvariants 30041 3517 120 30041 30,90 1`): 1 broken, \"t1040 slowClick: t729's click of 366 not ashore after 13.0 days, its best way 5.9\", as run 101; the next-voyage set's one break is this run by another script\n  (`critic/scripts/c102_brk.ts` prints the same line)."),
])
sub('critic/scripts/c102_report.py',[
('''**No blocking issue. Every score at its bar: by CRITIC_PROMPT's rule this run is releasable** (non-blocking issues do not hold a release, ADR-1138).''','''**One blocking issue, small: R102-B1, the phone's More button is said to be lit while something in it is on, and nothing draws it.** Every score is at its bar. By CRITIC_PROMPT's rule (a run with no blocking issue) this
run is not releasable; one rule of CSS and a spec that reads the look answer it.'''),
('''(0.8 s at a phone's speed), and the map at 3,000 m/px draws at 41 to 44 frames a second where run 101's build draws at 59,
the same save, the same hour, both builds side by side. Neither would make a player leave; both are new in this release and the first is small to mend.''','''(0.8 s with the processor slowed four times), and on a desk the map between 5,000 and 600 m/px draws at 43 to 55 frames a second where run 101's build
has 60, from the first day of 1938, both builds side by side. SPEC's judged budget, 60 with the whole world in view, holds. Neither would make a player leave; both are new since run 101.'''),
('''## Blocking''','''## Blocking''') if False else ("'PERF':'7',","'PERF':'7',"),
('''- **R102-N5: 3,000 m/px is slower.** Level 3, the same save and place: HEAD 42.5, 41.2, 43.6 frames a second, run 101's build 58.8, 59.0, 58.9, the order of the builds swapped in the last pair
  (`critic/c102_hitch_w102_3.json`, `wp`, `wq` and their 101s). The page's own thread is not busier (8.8 s of 25 against 9.8), so it is the drawing: the coast's curve and foam, the shore or the relief of the new shader are
  where I would look. At Max both builds fall there (HEAD 33.5 to 36.7, run 101's 37.9 to 45.7 with the balls), so today's machine was slower than run 101's.''',
'''- **R102-N5: the desk's map between 5,000 and 600 m/px is slower, from the first day.** 2560 x 1305, speed level 3, frames a second:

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
  own bench has T0's GPU at 1.79 ms against the 1.0 it reports beside it, `docs/bench/G-game.json`).'''),
('''7: the world view on a busy late world still draws 59.7 at an ordinary speed, nothing hangs, no gap reaches half a second on this machine. Not 8: the two regressions above.''',
'''7: the whole world draws at 60, a phone's view at 60, the tactical zooms at 60, nothing hangs and no gap reaches half a second; 43 to 55 in the regional zooms on a large desk is smooth to play and plainly less than it was.
Not 8: the two regressions above, new since run 101.'''),
('''frames over 70 ms at 600, 120 and 30 m/px no more than run 101's build (0, 1, 0), and with `ZOOMS=3000 LV=3` its 58 or more frames a second.''','''no long run under `placeCities` in `top` once the world has loaded; and
`FRESH=1100.2311,267.4273 ZOOMS=5000,3000,600 LV=3 SECS=5 c102_hitch.mjs 99 ...` at 2560 x 1305: 58 or more frames a second at each, as run 101's build has.'''),
("'BLOCK':'''None. Tested against the brief's rule: every checker 0 broken (30041 apart, ADR-914). R102-N1 is the nearest: a sentence of ADR-1373 the player cannot see; it hides no state (the drawer's own buttons are gold, Diplomacy has its\ncross). R102-N4 contradicts ADR-1368's \"once\", and costs a fifth of a second now and then: not a reason to quit.'''",
"'BLOCK':'''1. **R102-B1 (uiUxPolish): More is not lit while something in it is on.** Claimed by ADR-1373 and ROADMAP R447. At 393 x 659 with Diplomacy, the director or the Editor on, the shut More button is the unlit one to the pixel (the control\n   and the three lit rows of `critic/c102_lit_393x659.json` have one hash); the class `active` is set and no CSS rule reads it. Fix: `.bar-more.active` beside `.bar-god.active` in `src/app/style.css`, and a spec that compares the\n   look, not the class.\n\nNo other issue meets the brief's rule: every checker 0 broken (30041 apart, ADR-914). R102-N4 contradicts a cost ADR-1368 gives (\"once\"), not a feature, and is a fifth of a second now and then; R102-N5 leaves SPEC 8.6's judged budget met.'''"),
("2. **R102-N5 (performance): 41 to 44 frames a second at 3,000 m/px where run 101's build has 59** (three pairs of three). `critic/c102_hitch_w102_3.json`, `critic/c102_hitch_wq102_3.json`. Fix: find the shader's cost at the zoom\n   where the coast's curve and the shore are finest a pixel; leave out what cannot be seen there.",
"2. **R102-N5 (performance): on a desk, 40 to 55 frames a second from 5,000 to 600 m/px where run 101's build has 60**, on a new world and a late one. `critic/c102_hitch_sweepb102_3.json`, `critic/c102_hitch_sweepb101_3.json`,\n   `critic/c102_hitch_fresh102_3.json`. Fix: find it by leaving out one of the new parts at a time at 3,000 m/px (the coast's curve and foam, the tokens and their tilt, the names under counters)."),
("4. **R102-N1 (uiUxPolish): More is not lit while something in it is on** (R447, ADR-1373). `critic/c102_lit_393x659.json`. Fix: a rule for `.bar-more.active` beside the other three; the spec asks for the look.\n5. **R102-N3","4. **R102-N3"),
("6. **Balls about 9 CSS px wide at a big battle's opening on an upright phone** (what is left of R101-N1)","5. **Small balls at a big battle's opening on an upright phone** (what is left of R101-N1: the camera as far off as then, where a ball measured 9 CSS px)"),
("7. **A landscape phone's","6. **A landscape phone's"),("8. R96-N6's","7. R96-N6's"),
("a ball is still about 9 CSS px wide.","as far off as run 101, which measured a ball at 9 CSS px there."),
("'33.5 to 60.1 fps" if False else "3.20 ms; 33.5 to 60.1 fps, a 0.2 s stop at each capital moved","3.20 ms; 60 at the world, 40 to 55 from 5,000 to 600 m/px, a 0.2 s stop at each capital moved"),
("'blocking':[]","'blocking':[{'id':'R102-B1','title':\"A phone's More button is not lit while something in its drawer is on, as ADR-1373 and R447 claim\",'evidence':'critic/c102_lit_393x659.json (critic/scripts/c102_lit.mjs 393 659): the shut More button with Diplomacy, the director or the Editor on has the same pixels as the control with nothing on; class active and data-lit are set (src/ui/BottomBar.tsx:404), no rule in src/app/style.css reads them; critic/shots/c102lit_393x659_diplomacy-btn.png','fix':'A rule for .bar-more.active beside .bar-god.active in src/app/style.css, and a spec that compares the look of the button, not its class.'}]"),
])
