#!/bin/bash
# Critic run 96 (copy of run 90's): the every-run sim jobs (ADR-1138): the 20-year saves of plain 1938 7019 and 32019, landingFuzz on 15 new
# seeds (90 runs), the rule checkers on new seeds (three five-year seeds a checker: diploInvariants, worldInvariants),
# and a 13-year save of a new seed for the AI's nukes on the page.
cd /c/Git/Warism
D=1826
(npm run sim -- --scenario 1938 --seed 96511 --years 13 --save critic/c96_seed95511_y13.bin > critic/c96_seed95511_save.log 2>&1; echo "s95511 $?" >> critic/c96_long.status) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 96101 --jobs 4 > critic/c96_landingFuzz.log 2>&1; echo "fuzz $?" >> critic/c96_long.status) &
(npx tsx tools/diag/diploInvariants.ts 96001 1938 $D > critic/c96_diploinv_95001.log 2>&1; echo "dipl 96001 $?" >> critic/c96_long.status;
 npx tsx tools/diag/diploInvariants.ts 96005 1938 $D --heroes > critic/c96_diploinv_95005h.log 2>&1; echo "dipl 95005h $?" >> critic/c96_long.status) &
(npx tsx tools/diag/diploInvariants.ts 96003 random $D > critic/c96_diploinv_95003r.log 2>&1; echo "dipl 95003r $?" >> critic/c96_long.status) &
(npx tsx tools/diag/worldInvariants.ts 96051 $D > critic/c96_wi_95051.log 2>&1; echo "wi 96051 $?" >> critic/c96_long.status;
 npx tsx tools/diag/worldInvariants.ts 96055 $D --world random > critic/c96_wi_95055w.log 2>&1; echo "wi 95055w $?" >> critic/c96_long.status) &
(npx tsx tools/diag/worldInvariants.ts 96053 $D --heroes > critic/c96_wi_95053h.log 2>&1; echo "wi 95053h $?" >> critic/c96_long.status) &
(for n in 3 2; do for s in 96601 96603; do npx tsx critic/scripts/c90_diploN.ts $s $n $D > critic/c96_diploN${n}_$s.log 2>&1; echo "diploN $n $s $?" >> critic/c96_long.status; done; done) &
wait
echo LONGDONE >> critic/c96_long.status
