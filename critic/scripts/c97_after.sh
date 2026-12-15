#!/bin/bash
# Critic run 97: everything after the performance chain, sized to this machine's 8 cores (run 96's c96_all.sh started 9 lanes, a queue of 5 and
# 8 long jobs at once). In order: the every-run sim jobs (c97_long: the checkers, landingFuzz, a 13-year save) with the newest features'
# probes and run 96's named cases; the monkeys; then run 96's lanes two at a time and its headless queue three at a time, as time allows
# (critic/c97_stop.flag ends the queue; what did not run is listed in the report).
cd /c/Git/Warism
export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
until grep -q OLDTICKDONE critic/c97_pf.status 2>/dev/null; do sleep 5; done
bash critic/scripts/c97_long.sh > critic/c97_long.out 2>&1 &
bash critic/scripts/c97_new.sh > critic/c97_new.out 2>&1 &
bash critic/scripts/c97_named.sh > critic/c97_named.out 2>&1
until [ -f critic/c97_new.done ]; do sleep 10; done
bash critic/scripts/c97_laneM.sh > critic/c97_laneM.out 2>&1 &
bash critic/scripts/c97_laneMk.sh > critic/c97_laneMk.out 2>&1
until [ -f critic/c97_laneM.done ]; do sleep 10; done
echo MONKEYSDONE >> critic/c97_after.status
P=3 bash critic/scripts/c97_runQ.sh critic/scripts/c97_jobsAll.txt A &
for pair in "New U" "C T" "N V" "P Ctx" "D K" "L Stab" "W X" "A E" "B B"; do
  [ -f critic/c97_stop.flag ] && break
  set -- $pair
  bash critic/scripts/c97_lane$1.sh > critic/c97_lane$1.out 2>&1 &
  [ "$1" != "$2" ] && bash critic/scripts/c97_lane$2.sh > critic/c97_lane$2.out 2>&1
  wait %% 2>/dev/null
  echo "lanes $pair $(date +%T)" >> critic/c97_after.status
done
wait
echo ALLDONE >> critic/c97_after.status
