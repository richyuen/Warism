#!/bin/bash
# Critic run 95 (copy of run 90's): the every-run sim jobs (ADR-1138): the 20-year saves of plain 1938 7019 and 32019, landingFuzz on 15 new
# seeds (90 runs), the rule checkers on new seeds (three five-year seeds a checker: diploInvariants, worldInvariants),
# and a 13-year save of a new seed for the AI's nukes on the page.
cd /c/Git/Warism
D=1826
(npm run sim -- --scenario 1938 --seed 7019 --years 20 --save critic/c95_seed7019_y20.bin > critic/c95_seed7019_save.log 2>&1; echo "s7019 $?" >> critic/c95_long.status) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 --save critic/c95_seed32019_y20.bin > critic/c95_seed32019_save.log 2>&1; echo "s32019 $?" >> critic/c95_long.status) &
(npm run sim -- --scenario 1938 --seed 95511 --years 13 --save critic/c95_seed95511_y13.bin > critic/c95_seed95511_save.log 2>&1; echo "s95511 $?" >> critic/c95_long.status) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 95101 --jobs 4 > critic/c95_landingFuzz.log 2>&1; echo "fuzz $?" >> critic/c95_long.status) &
(npx tsx tools/diag/diploInvariants.ts 95001 1938 $D > critic/c95_diploinv_95001.log 2>&1; echo "dipl 95001 $?" >> critic/c95_long.status;
 npx tsx tools/diag/diploInvariants.ts 95005 1938 $D --heroes > critic/c95_diploinv_95005h.log 2>&1; echo "dipl 95005h $?" >> critic/c95_long.status) &
(npx tsx tools/diag/diploInvariants.ts 95003 random $D > critic/c95_diploinv_95003r.log 2>&1; echo "dipl 95003r $?" >> critic/c95_long.status) &
(npx tsx tools/diag/worldInvariants.ts 95051 $D > critic/c95_wi_95051.log 2>&1; echo "wi 95051 $?" >> critic/c95_long.status;
 npx tsx tools/diag/worldInvariants.ts 95055 $D --world random > critic/c95_wi_95055w.log 2>&1; echo "wi 95055w $?" >> critic/c95_long.status) &
(npx tsx tools/diag/worldInvariants.ts 95053 $D --heroes > critic/c95_wi_95053h.log 2>&1; echo "wi 95053h $?" >> critic/c95_long.status) &
(for n in 3 2; do for s in 95601 95603; do npx tsx critic/scripts/c90_diploN.ts $s $n $D > critic/c95_diploN${n}_$s.log 2>&1; echo "diploN $n $s $?" >> critic/c95_long.status; done; done) &
wait
echo LONGDONE >> critic/c95_long.status
