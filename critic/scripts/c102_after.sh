#!/bin/bash
# Critic run 102: once the page lanes end: the headless counts (c102_units), the God tools' rules (c102_godAbuse), the bulk landing sets (c102_bulk, stopped when the every-run jobs
# end: k of 717 reported); then, alone: the frames of HEAD against run 101's build (critic/c101_dist on 5298) in turn, the sea's frames, c102_quiet, the long watch.
cd /c/Git/Warism; S=critic/c102_after.status
until [ -f critic/c102_lanes.done ] && grep -q EDONE critic/c102_E.out; do sleep 10; done; echo "lanes done $(date +%T)" >> $S
bash critic/scripts/c102_units.sh & U=$!
(npx tsx critic/scripts/c102_godAbuse.ts 102701 150 13 --heroes > critic/c102_godAbuse_102701h.log 2>&1; echo "godAbuse h $?" >> $S) & G1=$!
(npx tsx critic/scripts/c102_godAbuse.ts 102703 150 13 > critic/c102_godAbuse_102703.log 2>&1; echo "godAbuse $?" >> $S) & G2=$!
P=3 bash critic/scripts/c102_bulk.sh & B=$!
wait $U $G1 $G2; until grep -q LONGDONE critic/c102_long.status 2>/dev/null; do sleep 10; done
touch critic/c102_stop.flag; wait $B; echo "quiet from $(date +%T)" >> $S
npx vite preview --outDir critic/c101_dist --port 5298 --strictPort --host 127.0.0.1 > critic/c102_serve101.log 2>&1 &
sleep 4; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
for r in 1 2; do for v in 102:5299 101:5298; do BASE=http://127.0.0.1:${v#*:} TAG=_c102ab_${v%:*}_$r VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c97_seed7019_y20.bin > critic/c102_ab_${v%:*}_$r.log 2>&1; echo "ab $v $r $? $(date +%T)" >> $S; done; done
for v in 102:5299 101:5298; do for z in "2560 1305 desk" "393 659 touch"; do BASE=http://127.0.0.1:${v#*:} timeout 200 node critic/scripts/c102_dioGod.mjs $z sea > "critic/c102_seafps_${v%:*}_$(echo $z | tr ' ' '_').log" 2>&1; done; done
bash critic/scripts/c102_quiet.sh > critic/c102_quiet.out 2>&1; bash critic/scripts/c102_watch.sh; echo AFTERDONE >> $S
