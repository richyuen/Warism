#!/bin/bash
# Critic run 93 (copy of run 90's): the every-run sim jobs (ADR-1138): the 20-year saves of plain 1938 7019 and 32019, landingFuzz on 15 new
# seeds (90 runs), the rule checkers on new seeds (three five-year seeds a checker: diploInvariants, worldInvariants),
# and a 13-year save of a new seed for the AI's nukes on the page.
cd /c/Git/Warism
D=1826
(npm run sim -- --scenario 1938 --seed 7019 --years 20 --save critic/c93_seed7019_y20.bin > critic/c93_seed7019_save.log 2>&1; echo "s7019 $?" >> critic/c93_long.status) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 --save critic/c93_seed32019_y20.bin > critic/c93_seed32019_save.log 2>&1; echo "s32019 $?" >> critic/c93_long.status) &
(npm run sim -- --scenario 1938 --seed 93511 --years 13 --save critic/c93_seed93511_y13.bin > critic/c93_seed93511_save.log 2>&1; echo "s93511 $?" >> critic/c93_long.status) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 93101 --jobs 4 > critic/c93_landingFuzz.log 2>&1; echo "fuzz $?" >> critic/c93_long.status) &
(npx tsx tools/diag/diploInvariants.ts 93001 1938 $D > critic/c93_diploinv_93001.log 2>&1; echo "dipl 93001 $?" >> critic/c93_long.status;
 npx tsx tools/diag/diploInvariants.ts 93005 1938 $D --heroes > critic/c93_diploinv_93005h.log 2>&1; echo "dipl 93005h $?" >> critic/c93_long.status) &
(npx tsx tools/diag/diploInvariants.ts 93003 random $D > critic/c93_diploinv_93003r.log 2>&1; echo "dipl 93003r $?" >> critic/c93_long.status) &
(npx tsx tools/diag/worldInvariants.ts 93051 $D > critic/c93_wi_93051.log 2>&1; echo "wi 93051 $?" >> critic/c93_long.status;
 npx tsx tools/diag/worldInvariants.ts 93055 $D --world random > critic/c93_wi_93055w.log 2>&1; echo "wi 93055w $?" >> critic/c93_long.status) &
(npx tsx tools/diag/worldInvariants.ts 93053 $D --heroes > critic/c93_wi_93053h.log 2>&1; echo "wi 93053h $?" >> critic/c93_long.status) &
(for n in 3 2; do for s in 93601 93603; do npx tsx critic/scripts/c90_diploN.ts $s $n $D > critic/c93_diploN${n}_$s.log 2>&1; echo "diploN $n $s $?" >> critic/c93_long.status; done; done) &
wait
echo LONGDONE >> critic/c93_long.status
