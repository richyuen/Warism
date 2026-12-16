#!/bin/bash
# Critic run 100 (tanks, aircraft, aiNukes: touched by the src/sim and src/worker diff, carried since run 96): headless counts on new seeds:
# the AI's nuclear launches (nukeVolume, nukeIntercepts), the air war (airWar), the sea battles (seaBattles), over 12 years each.
cd /c/Git/Warism; S=critic/c100_units.status
(npx tsx tools/diag/nukeVolume.ts 100611 15 critic/c100_nukeVolume_100611.json > critic/c100_nukeVolume_100611.log 2>&1; echo "nukeVol $?" >> $S) &
(npx tsx tools/diag/nukeIntercepts.ts 100613 15 > critic/c100_nukeIntercepts_100613.log 2>&1; echo "nukeInt $?" >> $S) &
(npx tsx tools/diag/airWar.ts 100615 10 critic/c100_airWar_100615.json > critic/c100_airWar_100615.log 2>&1; echo "airWar $?" >> $S) &
(npx tsx tools/diag/seaBattles.ts 100617 1938 --years 6 --out critic/c100_seaBattles_100617.json > critic/c100_seaBattles_100617.log 2>&1; echo "sea $?" >> $S) &
wait; echo UNITSDONE >> $S
