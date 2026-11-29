#!/bin/bash
# Critic run 92 (copy of run 90's): the every-run sim jobs (ADR-1138): the 20-year saves of plain 1938 7019 and 32019, landingFuzz on 15 new
# seeds (90 runs), the rule checkers on new seeds (three five-year seeds a checker: diploInvariants, worldInvariants),
# and a 13-year save of a new seed for the AI's nukes on the page.
cd /c/Git/Warism
D=1826
(npm run sim -- --scenario 1938 --seed 7019 --years 20 --save critic/c92_seed7019_y20.bin > critic/c92_seed7019_save.log 2>&1; echo "s7019 $?" >> critic/c92_long.status) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 --save critic/c92_seed32019_y20.bin > critic/c92_seed32019_save.log 2>&1; echo "s32019 $?" >> critic/c92_long.status) &
(npm run sim -- --scenario 1938 --seed 92511 --years 13 --save critic/c92_seed92511_y13.bin > critic/c92_seed92511_save.log 2>&1; echo "s92511 $?" >> critic/c92_long.status) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 92101 --jobs 4 > critic/c92_landingFuzz.log 2>&1; echo "fuzz $?" >> critic/c92_long.status) &
(npx tsx tools/diag/diploInvariants.ts 92001 1938 $D > critic/c92_diploinv_92001.log 2>&1; echo "dipl 92001 $?" >> critic/c92_long.status;
 npx tsx tools/diag/diploInvariants.ts 92005 1938 $D --heroes > critic/c92_diploinv_92005h.log 2>&1; echo "dipl 92005h $?" >> critic/c92_long.status) &
(npx tsx tools/diag/diploInvariants.ts 92003 random $D > critic/c92_diploinv_92003r.log 2>&1; echo "dipl 92003r $?" >> critic/c92_long.status) &
(npx tsx tools/diag/worldInvariants.ts 92051 $D > critic/c92_wi_92051.log 2>&1; echo "wi 92051 $?" >> critic/c92_long.status;
 npx tsx tools/diag/worldInvariants.ts 92055 $D --world random > critic/c92_wi_92055w.log 2>&1; echo "wi 92055w $?" >> critic/c92_long.status) &
(npx tsx tools/diag/worldInvariants.ts 92053 $D --heroes > critic/c92_wi_92053h.log 2>&1; echo "wi 92053h $?" >> critic/c92_long.status) &
(for n in 3 2; do for s in 92601 92603; do npx tsx critic/scripts/c90_diploN.ts $s $n $D > critic/c92_diploN${n}_$s.log 2>&1; echo "diploN $n $s $?" >> critic/c92_long.status; done; done) &
wait
echo LONGDONE >> critic/c92_long.status
