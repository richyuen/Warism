#!/bin/bash
# Critic run 102: the every-run sim jobs (ADR-1138) after the performance chain: the 20-year hashes of plain 1938 7019 and 32019 (the carry
# rule: they must end at run 100's 6e63645c and ac7f8c66), landingFuzz on 15 new seeds (102101 on), the rule checkers on three new five-year
# seeds each (diploInvariants, worldInvariants), run 100's named checker case 30041, offerTruth and resultAbuse on new seeds, the emergent diag.
cd /c/Git/Warism
D=1826; mkdir -p critic/c102_li; S=critic/c102_long.status
(npm run sim -- --scenario 1938 --seed 7019 --years 20 > critic/c102_seed7019_y20.log 2>&1; echo "s7019 $?" >> $S) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 > critic/c102_seed32019_y20.log 2>&1; echo "s32019 $?" >> $S) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 102101 --jobs 4 > critic/c102_landingFuzz.log 2>&1; echo "fuzz $?" >> $S) &
(npx tsx tools/diag/diploInvariants.ts 102001 1938 $D > critic/c102_diploinv_102001.log 2>&1; echo "dipl 102001 $?" >> $S
 npx tsx tools/diag/diploInvariants.ts 102005 1938 $D --heroes > critic/c102_diploinv_102005h.log 2>&1; echo "dipl 102005h $?" >> $S
 npx tsx tools/diag/landingInvariants.ts 30041 3517 120 30041 30,90 1 > critic/c102_li/named_30041_3517_g1_od-.log 2>&1; echo "li 30041 $?" >> $S) &
(npx tsx tools/diag/diploInvariants.ts 102003 random $D > critic/c102_diploinv_102003r.log 2>&1; echo "dipl 102003r $?" >> $S
 npx tsx tools/diag/worldInvariants.ts 102055 $D --world random > critic/c102_wi_102055w.log 2>&1; echo "wi 102055w $?" >> $S
 npx tsx tools/diag/offerTruth.ts 102901 240 24 > critic/c102_offerTruth_102901.log 2>&1; echo "offer 102901 $?" >> $S) &
(npx tsx tools/diag/worldInvariants.ts 102051 $D > critic/c102_wi_102051.log 2>&1; echo "wi 102051 $?" >> $S
 npx tsx tools/diag/worldInvariants.ts 102053 $D --heroes > critic/c102_wi_102053h.log 2>&1; echo "wi 102053h $?" >> $S
 npx tsx critic/scripts/c98_resultAbuse.ts 102701 730 7 4 > critic/c102_abuse_102701.log 2>&1; echo "abuse 102701 $?" >> $S) &
(npm run diag -- --seed 102601 --at 5,12,20,25 > critic/c102_diag_102601.log 2>&1; echo "diag 102601 $?" >> $S) &
wait
echo LONGDONE >> $S
