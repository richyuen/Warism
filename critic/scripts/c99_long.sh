#!/bin/bash
# Critic run 99: the build (critic/c99_dist), the every-run sim jobs (ADR-1138): 20-year hashes of plain 1938 7019 and 32019, landingFuzz on 15
# new seeds (99101 on), the rule checkers on three new five-year seeds each; and run 98's named checker cases (R98-B2 97109 farPort, R98-B3 97003
# random lift, R97-N6 97105 a/b, R96-N6 30041).
cd /c/Git/Warism
D=1826; mkdir -p critic/c99_li
(npx vite build --outDir critic/c99_dist > critic/c99_build.log 2>&1; echo "build exit $?" >> critic/c99_build.log) &
(npm run sim -- --scenario 1938 --seed 7019 --years 20 > critic/c99_seed7019_y20.log 2>&1; echo "s7019 $?" >> critic/c99_long.status) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 > critic/c99_seed32019_y20.log 2>&1; echo "s32019 $?" >> critic/c99_long.status) &
(npx tsx tools/diag/landingFuzz.ts --seeds 15 --first 99101 --jobs 4 > critic/c99_landingFuzz.log 2>&1; echo "fuzz $?" >> critic/c99_long.status) &
(npx tsx tools/diag/diploInvariants.ts 99001 1938 $D > critic/c99_diploinv_99001.log 2>&1; echo "dipl 99001 $?" >> critic/c99_long.status;
 npx tsx tools/diag/diploInvariants.ts 99005 1938 $D --heroes > critic/c99_diploinv_99005h.log 2>&1; echo "dipl 99005h $?" >> critic/c99_long.status) &
(npx tsx tools/diag/diploInvariants.ts 99003 random $D > critic/c99_diploinv_99003r.log 2>&1; echo "dipl 99003r $?" >> critic/c99_long.status;
 npx tsx tools/diag/diploInvariants.ts 97003 random $D > critic/c99_diploinv_97003r.log 2>&1; echo "dipl 97003r (R98-B3) $?" >> critic/c99_long.status;
 npx tsx tools/diag/diploInvariants.ts 99007 random $D > critic/c99_diploinv_99007r.log 2>&1; echo "dipl 99007r $?" >> critic/c99_long.status) &
(npx tsx tools/diag/worldInvariants.ts 99051 $D > critic/c99_wi_99051.log 2>&1; echo "wi 99051 $?" >> critic/c99_long.status;
 npx tsx tools/diag/worldInvariants.ts 99055 $D --world random > critic/c99_wi_99055w.log 2>&1; echo "wi 99055w $?" >> critic/c99_long.status) &
(npx tsx tools/diag/worldInvariants.ts 99053 $D --heroes > critic/c99_wi_99053h.log 2>&1; echo "wi 99053h $?" >> critic/c99_long.status) &
(npx tsx tools/diag/landingInvariants.ts 97109 3517 120 97109 30,90 1 > critic/c99_li/named_97109.log 2>&1; echo "li 97109 $?" >> critic/c99_long.status
 npx tsx tools/diag/landingInvariants.ts 97105 3517 120 97105 30,90 2 > critic/c99_li/named_97105_a.log 2>&1; echo "li 97105a $?" >> critic/c99_long.status
 npx tsx tools/diag/landingInvariants.ts 97105 3517 120 97105 30 2 8 > critic/c99_li/named_97105_b.log 2>&1; echo "li 97105b $?" >> critic/c99_long.status
 npx tsx tools/diag/landingInvariants.ts 30041 3517 120 30041 30,90 1 > critic/c99_li/named_30041_3517_g1_od-.log 2>&1; echo "li 30041 $?" >> critic/c99_long.status) &
wait
echo LONGDONE >> critic/c99_long.status
