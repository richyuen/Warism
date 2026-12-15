#!/bin/bash
# Critic run 97 (copy of run 90's): the every-run sim jobs (ADR-1138): the 20-year saves of plain 1938 7019 and 32019, landingFuzz on 15 new
# seeds (90 runs), the rule checkers on new seeds (three five-year seeds a checker: diploInvariants, worldInvariants),
# and a 13-year save of a new seed for the AI's nukes on the page.
cd /c/Git/Warism
D=1826
(npm run sim -- --scenario 1938 --seed 97511 --years 13 --save critic/c97_seed95511_y13.bin > critic/c97_seed95511_save.log 2>&1; echo "s95511 $?" >> critic/c97_long.status) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 97101 --jobs 4 > critic/c97_landingFuzz.log 2>&1; echo "fuzz $?" >> critic/c97_long.status) &
(npx tsx tools/diag/diploInvariants.ts 97001 1938 $D > critic/c97_diploinv_97001.log 2>&1; echo "dipl 97001 $?" >> critic/c97_long.status;
 npx tsx tools/diag/diploInvariants.ts 97005 1938 $D --heroes > critic/c97_diploinv_97005h.log 2>&1; echo "dipl 95005h $?" >> critic/c97_long.status) &
(npx tsx tools/diag/diploInvariants.ts 97003 random $D > critic/c97_diploinv_97003r.log 2>&1; echo "dipl 95003r $?" >> critic/c97_long.status) &
(npx tsx tools/diag/worldInvariants.ts 97051 $D > critic/c97_wi_97051.log 2>&1; echo "wi 97051 $?" >> critic/c97_long.status;
 npx tsx tools/diag/worldInvariants.ts 97055 $D --world random > critic/c97_wi_97055w.log 2>&1; echo "wi 95055w $?" >> critic/c97_long.status) &
(npx tsx tools/diag/worldInvariants.ts 97053 $D --heroes > critic/c97_wi_97053h.log 2>&1; echo "wi 95053h $?" >> critic/c97_long.status) &
(for n in 3 2; do for s in 97601 97603; do npx tsx critic/scripts/c90_diploN.ts $s $n $D > critic/c97_diploN${n}_$s.log 2>&1; echo "diploN $n $s $?" >> critic/c97_long.status; done; done) &
wait
echo LONGDONE >> critic/c97_long.status
