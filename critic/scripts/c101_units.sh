#!/bin/bash
# Critic run 101 (tanks, aircraft, aiNukes: touched by the src/sim and src/worker diff, carried since run 96): headless counts on new seeds:
# the AI's nuclear launches (nukeVolume, nukeIntercepts), the air war (airWar), the sea battles (seaBattles), over 12 years each.
cd /c/Git/Warism; S=critic/c101_units.status
(npx tsx tools/diag/nukeVolume.ts 101611 15 critic/c101_nukeVolume_101611.json > critic/c101_nukeVolume_101611.log 2>&1; echo "nukeVol $?" >> $S) &
(npx tsx tools/diag/nukeIntercepts.ts 101613 15 > critic/c101_nukeIntercepts_101613.log 2>&1; echo "nukeInt $?" >> $S) &
(npx tsx tools/diag/airWar.ts 101615 10 critic/c101_airWar_101615.json > critic/c101_airWar_101615.log 2>&1; echo "airWar $?" >> $S) &
(npx tsx tools/diag/seaBattles.ts 101617 1938 --years 6 --out critic/c101_seaBattles_101617.json > critic/c101_seaBattles_101617.log 2>&1; echo "sea $?" >> $S) &
wait; echo UNITSDONE >> $S
