#!/bin/bash
# Critic run 97: everything after the performance chain (which runs alone): two groups of page lanes, the every-run sim jobs, the queue of
# headless jobs (named cases first), then the bulk landing sets (due: src/sim/systems, src/sim/ai and src/sim/tick.ts changed) and R93-B1's cases.
cd /c/Git/Warism
until grep -q CHAINDONE critic/c97_pf.status; do sleep 5; done
bash critic/scripts/c97_long.sh &
P=5 bash critic/scripts/c97_runQ.sh critic/scripts/c97_jobsAll.txt A &
for l in M Mk New U C T N V P; do bash critic/scripts/c97_lane$l.sh > critic/c97_lane$l.out 2>&1 & done
(until [ -f critic/c97_laneNew.done ] && [ -f critic/c97_laneM.done ] && [ -f critic/c97_laneC.done ]; do sleep 10; done
 for l in D L Stab W K Ctx; do bash critic/scripts/c97_lane$l.sh > critic/c97_lane$l.out 2>&1 & done
 (for l in X A E B; do bash critic/scripts/c97_lane$l.sh > critic/c97_lane$l.out 2>&1; done) &
 wait) &
(until grep -q LONGDONE critic/c97_long.status 2>/dev/null; do sleep 10; done
 P=5 bash critic/scripts/c97_fixed.sh > critic/c97_fixed.out 2>&1
 P=6 bash critic/scripts/c97_bulk.sh > critic/c97_bulk.out 2>&1) &
wait
echo ALLDONE > critic/c97_all.done
