#!/bin/bash
# Critic run 98: the every-run sim jobs (ADR-1138): the 20-year hashes of plain 1938 7019 and 32019, landingFuzz on 15 new seeds (90 runs),
# the rule checkers on three new five-year seeds each (diploInvariants, worldInvariants).
cd /c/Git/Warism
D=1826
(npm run sim -- --scenario 1938 --seed 7019 --years 20 > critic/c98_seed7019_y20.log 2>&1; echo "s7019 $?" >> critic/c98_long.status) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 > critic/c98_seed32019_y20.log 2>&1; echo "s32019 $?" >> critic/c98_long.status) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 98101 --jobs 4 > critic/c98_landingFuzz.log 2>&1; echo "fuzz $?" >> critic/c98_long.status) &
(npx tsx tools/diag/diploInvariants.ts 98001 1938 $D > critic/c98_diploinv_98001.log 2>&1; echo "dipl 98001 $?" >> critic/c98_long.status;
 npx tsx tools/diag/diploInvariants.ts 98005 1938 $D --heroes > critic/c98_diploinv_98005h.log 2>&1; echo "dipl 98005h $?" >> critic/c98_long.status) &
(npx tsx tools/diag/diploInvariants.ts 98003 random $D > critic/c98_diploinv_98003r.log 2>&1; echo "dipl 98003r $?" >> critic/c98_long.status;
 npx tsx tools/diag/diploInvariants.ts 97003 random $D > critic/c98_diploinv_97003r.log 2>&1; echo "dipl 97003r (R97-N7) $?" >> critic/c98_long.status) &
(npx tsx tools/diag/worldInvariants.ts 98051 $D > critic/c98_wi_98051.log 2>&1; echo "wi 98051 $?" >> critic/c98_long.status;
 npx tsx tools/diag/worldInvariants.ts 98055 $D --world random > critic/c98_wi_98055w.log 2>&1; echo "wi 98055w $?" >> critic/c98_long.status) &
(npx tsx tools/diag/worldInvariants.ts 98053 $D --heroes > critic/c98_wi_98053h.log 2>&1; echo "wi 98053h $?" >> critic/c98_long.status) &
wait
echo LONGDONE >> critic/c98_long.status
