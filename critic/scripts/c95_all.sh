#!/bin/bash
# Critic run 95: everything after the performance chain (which runs alone).
cd /c/Git/Warism
until grep -q PFDONE critic/c95_pf.status; do sleep 5; done
bash critic/scripts/c95_long.sh &
P=9 bash critic/scripts/c95_runQ.sh critic/scripts/c95_jobsA.txt A &
for l in M Mk P Ctx C U; do bash critic/scripts/c95_lane$l.sh > critic/c95_lane$l.out 2>&1 & done
(for l in X A E B; do bash critic/scripts/c95_lane$l.sh > critic/c95_lane$l.out 2>&1; done) &
wait
echo ALLDONE > critic/c95_all.done
