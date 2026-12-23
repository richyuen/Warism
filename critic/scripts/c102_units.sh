#!/bin/bash
# Critic run 102 (tanks, aircraft, aiNukes: touched by the src/sim and src/worker diff, carried since run 96): headless counts on new seeds:
# the AI's nuclear launches (nukeVolume, nukeIntercepts), the air war (airWar), the sea battles (seaBattles), over 12 years each.
cd /c/Git/Warism; S=critic/c102_units.status
(npx tsx tools/diag/nukeVolume.ts 102611 15 critic/c102_nukeVolume_102611.json > critic/c102_nukeVolume_102611.log 2>&1; echo "nukeVol $?" >> $S) &
(npx tsx tools/diag/nukeIntercepts.ts 102613 15 > critic/c102_nukeIntercepts_102613.log 2>&1; echo "nukeInt $?" >> $S) &
(npx tsx tools/diag/airWar.ts 102615 10 critic/c102_airWar_102615.json > critic/c102_airWar_102615.log 2>&1; echo "airWar $?" >> $S) &
(npx tsx tools/diag/seaBattles.ts 102617 1938 --years 6 --out critic/c102_seaBattles_102617.json > critic/c102_seaBattles_102617.log 2>&1; echo "sea $?" >> $S) &
wait; echo UNITSDONE >> $S
