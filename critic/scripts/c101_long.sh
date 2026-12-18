#!/bin/bash
# Critic run 101: the every-run sim jobs (ADR-1138) after the performance chain: the 20-year hashes of plain 1938 7019 and 32019 (the carry
# rule: they must end at run 100's 6e63645c and ac7f8c66), landingFuzz on 15 new seeds (101101 on), the rule checkers on three new five-year
# seeds each (diploInvariants, worldInvariants), run 100's named checker case 30041, offerTruth and resultAbuse on new seeds, the emergent diag.
cd /c/Git/Warism
D=1826; mkdir -p critic/c101_li; S=critic/c101_long.status
(npm run sim -- --scenario 1938 --seed 7019 --years 20 > critic/c101_seed7019_y20.log 2>&1; echo "s7019 $?" >> $S) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 > critic/c101_seed32019_y20.log 2>&1; echo "s32019 $?" >> $S) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 101101 --jobs 4 > critic/c101_landingFuzz.log 2>&1; echo "fuzz $?" >> $S) &
(npx tsx tools/diag/diploInvariants.ts 101001 1938 $D > critic/c101_diploinv_101001.log 2>&1; echo "dipl 101001 $?" >> $S
 npx tsx tools/diag/diploInvariants.ts 101005 1938 $D --heroes > critic/c101_diploinv_101005h.log 2>&1; echo "dipl 101005h $?" >> $S
 npx tsx tools/diag/landingInvariants.ts 30041 3517 120 30041 30,90 1 > critic/c101_li/named_30041_3517_g1_od-.log 2>&1; echo "li 30041 $?" >> $S) &
(npx tsx tools/diag/diploInvariants.ts 101003 random $D > critic/c101_diploinv_101003r.log 2>&1; echo "dipl 101003r $?" >> $S
 npx tsx tools/diag/worldInvariants.ts 101055 $D --world random > critic/c101_wi_101055w.log 2>&1; echo "wi 101055w $?" >> $S
 npx tsx tools/diag/offerTruth.ts 101901 240 24 > critic/c101_offerTruth_101901.log 2>&1; echo "offer 101901 $?" >> $S) &
(npx tsx tools/diag/worldInvariants.ts 101051 $D > critic/c101_wi_101051.log 2>&1; echo "wi 101051 $?" >> $S
 npx tsx tools/diag/worldInvariants.ts 101053 $D --heroes > critic/c101_wi_101053h.log 2>&1; echo "wi 101053h $?" >> $S
 npx tsx critic/scripts/c98_resultAbuse.ts 101701 730 7 4 > critic/c101_abuse_101701.log 2>&1; echo "abuse 101701 $?" >> $S) &
(npm run diag -- --seed 101601 --at 5,12,20,25 > critic/c101_diag_101601.log 2>&1; echo "diag 101601 $?" >> $S) &
wait
echo LONGDONE >> $S
