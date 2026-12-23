#!/bin/bash
# Critic run 103: the every-run sim jobs (ADR-1138) after the performance chain: the 20-year hashes of plain 1938 7019 and 32019 (the carry
# rule: they must end at run 102's 6e63645c and ac7f8c66), landingFuzz on 15 new seeds (102101 on), the rule checkers on three new five-year
# seeds each (diploInvariants, worldInvariants), run 102's named checker case 30041, offerTruth and resultAbuse on new seeds, the emergent diag.
cd /c/Git/Warism
D=1826; mkdir -p critic/c103_li; S=critic/c103_long.status
(npm run sim -- --scenario 1938 --seed 7019 --years 20 > critic/c103_seed7019_y20.log 2>&1; echo "s7019 $?" >> $S) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 > critic/c103_seed32019_y20.log 2>&1; echo "s32019 $?" >> $S) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 103101 --jobs 4 > critic/c103_landingFuzz.log 2>&1; echo "fuzz $?" >> $S) &
(npx tsx tools/diag/diploInvariants.ts 103001 1938 $D > critic/c103_diploinv_103001.log 2>&1; echo "dipl 103001 $?" >> $S
 npx tsx tools/diag/diploInvariants.ts 103005 1938 $D --heroes > critic/c103_diploinv_103005h.log 2>&1; echo "dipl 103005h $?" >> $S
 npx tsx tools/diag/landingInvariants.ts 30041 3517 120 30041 30,90 1 > critic/c103_li/named_30041_3517_g1_od-.log 2>&1; echo "li 30041 $?" >> $S) &
(npx tsx tools/diag/diploInvariants.ts 103003 random $D > critic/c103_diploinv_103003r.log 2>&1; echo "dipl 103003r $?" >> $S
 npx tsx tools/diag/worldInvariants.ts 103055 $D --world random > critic/c103_wi_103055w.log 2>&1; echo "wi 103055w $?" >> $S
 npx tsx tools/diag/offerTruth.ts 103901 240 24 > critic/c103_offerTruth_103901.log 2>&1; echo "offer 103901 $?" >> $S) &
(npx tsx tools/diag/worldInvariants.ts 103051 $D > critic/c103_wi_103051.log 2>&1; echo "wi 103051 $?" >> $S
 npx tsx tools/diag/worldInvariants.ts 103053 $D --heroes > critic/c103_wi_103053h.log 2>&1; echo "wi 103053h $?" >> $S
 npx tsx critic/scripts/c98_resultAbuse.ts 103701 730 7 4 > critic/c103_abuse_103701.log 2>&1; echo "abuse 103701 $?" >> $S) &
(npm run diag -- --seed 103601 --at 5,12,20,25 > critic/c103_diag_103601.log 2>&1; echo "diag 103601 $?" >> $S) &
wait
echo LONGDONE >> $S
