#!/bin/bash
# Critic run 100: the every-run sim jobs (ADR-1138) after the performance chain: 20-year hashes of plain 1938 7019 and 32019 (saved, for the
# carry rule and to compare year by year with run 99's logs), landingFuzz on 15 new seeds (100101 on), the rule checkers on three new five-year
# seeds each (diploInvariants, worldInvariants), run 99's named checker cases (97109, 97105 a/b the R354 target, 30041), R98-N4's offer count
# (tools/diag/offerTruth.ts 98901, now the builder's), R97-B2's resultAbuse 97701, the replay's yearly starts on HEAD's sim (statsHistory is due),
# the emergentDynamics diags and usaWars on run 99's lead seeds.
cd /c/Git/Warism
D=1826; mkdir -p critic/c100_li; S=critic/c100_long.status
(npm run sim -- --scenario 1938 --seed 7019 --years 20 --save critic/c100_seed7019_y20.bin > critic/c100_seed7019_y20.log 2>&1; echo "s7019 $?" >> $S) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 > critic/c100_seed32019_y20.log 2>&1; echo "s32019 $?" >> $S) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 100101 --jobs 4 > critic/c100_landingFuzz.log 2>&1; echo "fuzz $?" >> $S) &
(npx tsx tools/diag/diploInvariants.ts 100001 1938 $D > critic/c100_diploinv_100001.log 2>&1; echo "dipl 100001 $?" >> $S
 npx tsx tools/diag/diploInvariants.ts 100005 1938 $D --heroes > critic/c100_diploinv_100005h.log 2>&1; echo "dipl 100005h $?" >> $S) &
(npx tsx tools/diag/diploInvariants.ts 100003 random $D > critic/c100_diploinv_100003r.log 2>&1; echo "dipl 100003r $?" >> $S
 npx tsx tools/diag/worldInvariants.ts 100055 $D --world random > critic/c100_wi_100055w.log 2>&1; echo "wi 100055w $?" >> $S) &
(npx tsx tools/diag/worldInvariants.ts 100051 $D > critic/c100_wi_100051.log 2>&1; echo "wi 100051 $?" >> $S
 npx tsx tools/diag/worldInvariants.ts 100053 $D --heroes > critic/c100_wi_100053h.log 2>&1; echo "wi 100053h $?" >> $S) &
(npx tsx tools/diag/landingInvariants.ts 97105 3517 120 97105 30,90 2 > critic/c100_li/named_97105_a.log 2>&1; echo "li 97105a $?" >> $S
 npx tsx tools/diag/landingInvariants.ts 97105 3517 120 97105 30 2 8 > critic/c100_li/named_97105_b.log 2>&1; echo "li 97105b $?" >> $S
 npx tsx tools/diag/landingInvariants.ts 30041 3517 120 30041 30,90 1 > critic/c100_li/named_30041_3517_g1_od-.log 2>&1; echo "li 30041 $?" >> $S
 npx tsx tools/diag/landingInvariants.ts 97109 3517 120 97109 30,90 1 > critic/c100_li/named_97109.log 2>&1; echo "li 97109 $?" >> $S) &
(npx tsx tools/diag/offerTruth.ts 98901 240 24 > critic/c100_offerTruth_98901.log 2>&1; echo "offer 98901 $?" >> $S
 npx tsx tools/diag/offerTruth.ts 100901 240 24 > critic/c100_offerTruth_100901.log 2>&1; echo "offer 100901 $?" >> $S) &
(npx tsx critic/scripts/c98_resultAbuse.ts 97701 730 7 4 > critic/c100_abuse_97701.log 2>&1; echo "abuse 97701 $?" >> $S
 npx tsx critic/scripts/c98_resultAbuse.ts 100701 730 7 4 > critic/c100_abuse_100701.log 2>&1; echo "abuse 100701 $?" >> $S) &
(npm run saves -- critic/c100_starts > critic/c100_starts.log 2>&1; echo "saves $?" >> $S
 rm -rf critic/c100_dist/data/scenarios/1938h/start && mkdir -p critic/c100_dist/data/scenarios/1938h && cp -r critic/c100_starts critic/c100_dist/data/scenarios/1938h/start; echo "starts in dist" >> $S) &
(for s in 100601 99601; do npm run diag -- --seed $s --at 5,12,20,25 > critic/c100_diag_$s.log 2>&1; echo "diag $s $?" >> $S; done
 npx tsx tools/diag/usaWars.ts 99601 25 > critic/c100_usaWars_99601.log 2>&1; echo "usa 99601 $?" >> $S) &
wait
echo LONGDONE >> $S
