# Critic run 94: the report's last edits (each text must be there exactly once).
import io
p = r'C:\Git\Warism\critic\CRITIC_REPORT.md'
t = io.open(p, encoding='utf-8', newline='').read()


def r(a, b):
    global t
    assert t.count(a) == 1, (t.count(a), a)
    t = t.replace(a, b)


r('12:53 to @@END', '12:53 to about 14:35')
r('lanes X, A, E, B; `trackFronts 93701`\'s rerun and the rest of the headless queue that had not ended: @@LEFT. The scripts are ready\n  (`critic/scripts/c94_jobsH.txt`, `c94_bulk.sh`). None',
  'lanes X, A, E, B; four of the 39 headless jobs, stopped with the report: `c90_peaceTruth` 94411 and 94441 (read as far as they got), `fewNationWars 3 85401`,\n  `heldAtEnd 94311` (`critic/scripts/c94_jobsH.txt`; `trackFronts` ran on 94701 in 93701\'s place). Pictures taken and not looked at: Tunisia and Sicily 1943, the Caucasus, Courland, 20 March and 25 April 1945 and others not cited here. None')
r('`c94_rings.py` (R266), `c94_statsExplore.mjs`,', '`c94_rings.py` (R266), `c94_statsExplore.mjs`, `c94_statsPhone.mjs`, `c94_chartOver.mjs` (R94-N4),')
r('0 in 477 outputs', '0 in 494 outputs')
r('(three lists that "cross" are landing points, not rings)', '(three lists that "cross", events 426, 493 and 494, are the landing points of `redeploy` events, not rings)')
r('21 few-nation seeds of `c90_peaceTruth`: 44 wars, 1 after a day with reasons, none within 30 days;',
  '33 few-nation seeds of `c90_peaceTruth`: 71 wars, 3 after a day with reasons, none within 30 days (two of the jobs partial);')
r('94491 to 94498: no row during a war,', '94491 to 94498: 8, 4 and 3 rows, none during a war,')
r('seeds: none over 4:1 (run 93 one).', 'seeds: none over 4:1 (run 93 one); on new seeds four (not compared): Germany over England 2:9 on 94139 and 2:11 on 94141, Italy over Portugal 1:6 on 94147, all plain, and Germany over the Netherlands 2:9 on 94149 with heroes.')
r('a swing of a few\n  on the same seeds, worlds moved).', 'a swing of a few\n  on the same seeds, worlds moved); new seeds from 94611: told 55, a war after 46, 9 given up, none told twice. `firstdecl`: 52 first declarations, 0 over 6,000 km.')
r('two 93421 to 93426 on 2 of 6 (as run 93).', 'two 93421 to 93426 on 2 of 6 (as run 93); new: three nations 94401 to 94405 on 5 of 5 (days 61, 125, 96, 25, 1483), two 94421 to 94424 on 2 of 4. `trackFronts 94701`: 24 of 24 land fronts with both sides near, 18 engaged\n  (93701 at run 93: 22 and 19). `borderLog 94099`: 19 of 19 maps alike, the record 2.70 % of the save (bar 7 %). `capitalMoves` on the two 20-year saves: 24 moves, 20 to the most-held land; four on 7019 not (Japan twice, the Netherlands, Denmark), not traced.')
r('and `c88_playHash2` 5 loads exit 0 at', 'and `c88_playHash2` 5 of 5 at')
r('8 loads a seed) on 94901 to 94911 plain and 94921, 94923 with heroes: one end hash a seed;', '8 loads a seed) on 94901 to 94911 plain, each load at the headless hash, and 94921, 94923 with heroes: one end hash a seed;')
r('the free worlds @@SL', 'the free worlds 16 cases, 0 broken; 70 in all')
r('@@BULK. Nothing new', 'all 717 runs ended: 1 of 396, 0 of 153, 2 of 168 broken. Nothing new')
r('`seaBattles` 94061', '`seaBattles` 94061')
r('(then 3 of 3; its world is another)', '(then 3 of 3; its world is another)')
r('94503: none.', '94503: none; new 94505: 10 launched, 5 intercepted, 5 detonated; 94507: 16, 0, 16.')
r('the ten metrics of the chart draw at 2560 × 1305 (four looked at).',
  'the ten metrics of the chart draw at 2560 × 1305 (looked at: casualties there, men at 734 × 343, casualties at 393 × 659, the army\'s panel of 1941 to 1943). By touch the Statistics button toggles the ranking, which opens on, and the ranking\'s Charts opens\n  the chart (`c94_statsPhone.mjs`: 393 × 659 and 734 × 343, 0 errors); R94-N4 is what it meets at 734 × 343.')
r('Poland holds one cell beside its\nborder, at cells (1164, 243), on the same component:', 'Poland holds one cell of its\nborder, (1164, 244), beside Lithuania\'s points (1163, 244), (1164, 243), (1165, 244), on the same component:')
r("takes Poland's last cell of that border, (1164, 244) of the\nboard. At", 'takes that cell. At')
r('On `17b43be8` the same kind of wait is there on the same seeds, but the men starved within it: the most at once 18k (94031), 7k (94033), 1k, 13k. R256 feeds them, so they pile up.',
  'On `17b43be8` the same seeds (another course of the world from the first year) have waits of the kind, the most men at once 18k (94031), 7k (94033), 1k, 13k. `c94_wait.ts` does not measure hunger; `c94_dry.ts` does: there such men starved (the strangers of the R256 row), and R256 feeds them, so they pile up.')
r('comes ashore on Portugal\'s bank of the river beside it, its next step is a Belgian Congo cell, which `waitsForFront`', 'comes ashore on Portugal\'s bank of the river beside it and its next step is a Belgian Congo cell, day after day. Read from the code, not measured: `waitsForFront`')
r('(no cell of Germany\'s beside it), and `repatriationSystem`', '(no cell of Germany\'s beside it), and `repatriationSystem`')
r("(Dalmatia's 11 cells, Pescara's 9, Trieste's 2, Romania's 29 in Podolia and 7 by Odessa on 1 November 1947, `c94_holders.ts`)",
  "(on 1 November 1947, by boxes near run 93's: Dalmatia 11 cells, Pescara 3, Trieste 4, the coast from Antwerp to Zealand 1, Belgium's border 2, Carpathia 16; Romania 5 by Odessa, and a yellow strip in the Ukraine in the picture: `critic/c94_holders2.log`)")
r('\n   draw the divisions of Hungary and Romania:', '\n   draw home the divisions that stood in Hungary and Romania:')
r('4. **R92-N1 (naval; R258', '''4. **R94-N4 (statsHistory, uiUxPolish; not a regression, the same on run 93's build): at 734 × 343 (a phone on its side with the browser's bars) the chart opened from the ranking lies under it.** 15 % of the chart, its newest dates, is covered, and its close button lies under a rank row
   (`closeUnder: "rank-row"`): `critic/scripts/c94_chartOver.mjs`, `critic/shots/c94sp_734x343_chart_men.png`, `c94co_734x343.png`. Closing the ranking by its toggle clears it; 0 % at 852 × 393, 393 × 659 and 393 × 852. **Seen better when:** `covered` 0 and `closeUnder` false at 734 × 343.
5. **R92-N1 (naval; R258''')
r('5. **R92-N2 (uiUxPolish; R259', '6. **R92-N2 (uiUxPolish; R259')
r('6. **Kept:**', '7. **Kept:**')
r('Pescara 9, Dalmatia 11, Trieste 2, Antwerp and Eupen 0; Romania 36: not mended (R94-N2)', 'Pescara 3 (9 in a wider box), Dalmatia 11, Trieste 4, the Low Countries 3; Romania 5 by Odessa: not mended (R262 open; R94-N2)')
r('`critic/c94_holders_head.log` |', '`critic/c94_holders2.log` |')
r('6/6, 5 loads |', '6/6, 5/5 |')
r('54 replay cases 0 broken; the rest above', '70 cases 0 broken')
r('the same broken runs, in those finished', '1 of 396, 0 of 153, 2 of 168: the same runs')
r('| 1 to 3 panning, 0 in play |', '| 0 to 4 zooming, 1 to 3 panning, 0 in play |')
r('(1 to 3 jumps panning, 0 in 20 s of play)', '(0 to 4 jumps zooming, 1 to 3 panning, 0 in 20 s of play)')
assert '@@' not in t
io.open(p, 'w', encoding='utf-8', newline='').write(t)
