#!/bin/bash
# Critic run 94 (copy of run 90's): the every-run sim jobs (ADR-1138): the 20-year saves of plain 1938 7019 and 32019, landingFuzz on 15 new
# seeds (90 runs), the rule checkers on new seeds (three five-year seeds a checker: diploInvariants, worldInvariants),
# and a 13-year save of a new seed for the AI's nukes on the page.
cd /c/Git/Warism
D=1826
(npm run sim -- --scenario 1938 --seed 7019 --years 20 --save critic/c94_seed7019_y20.bin > critic/c94_seed7019_save.log 2>&1; echo "s7019 $?" >> critic/c94_long.status) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 --save critic/c94_seed32019_y20.bin > critic/c94_seed32019_save.log 2>&1; echo "s32019 $?" >> critic/c94_long.status) &
(npm run sim -- --scenario 1938 --seed 94511 --years 13 --save critic/c94_seed94511_y13.bin > critic/c94_seed94511_save.log 2>&1; echo "s94511 $?" >> critic/c94_long.status) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 94101 --jobs 4 > critic/c94_landingFuzz.log 2>&1; echo "fuzz $?" >> critic/c94_long.status) &
(npx tsx tools/diag/diploInvariants.ts 94001 1938 $D > critic/c94_diploinv_94001.log 2>&1; echo "dipl 94001 $?" >> critic/c94_long.status;
 npx tsx tools/diag/diploInvariants.ts 94005 1938 $D --heroes > critic/c94_diploinv_94005h.log 2>&1; echo "dipl 94005h $?" >> critic/c94_long.status) &
(npx tsx tools/diag/diploInvariants.ts 94003 random $D > critic/c94_diploinv_94003r.log 2>&1; echo "dipl 94003r $?" >> critic/c94_long.status) &
(npx tsx tools/diag/worldInvariants.ts 94051 $D > critic/c94_wi_94051.log 2>&1; echo "wi 94051 $?" >> critic/c94_long.status;
 npx tsx tools/diag/worldInvariants.ts 94055 $D --world random > critic/c94_wi_94055w.log 2>&1; echo "wi 94055w $?" >> critic/c94_long.status) &
(npx tsx tools/diag/worldInvariants.ts 94053 $D --heroes > critic/c94_wi_94053h.log 2>&1; echo "wi 94053h $?" >> critic/c94_long.status) &
(for n in 3 2; do for s in 94601 94603; do npx tsx critic/scripts/c90_diploN.ts $s $n $D > critic/c94_diploN${n}_$s.log 2>&1; echo "diploN $n $s $?" >> critic/c94_long.status; done; done) &
wait
echo LONGDONE >> critic/c94_long.status
