#!/bin/bash
# Critic run 102: c102_after.sh's second half, with the bulk landing sets whole (P=10) before the quiet measurements.
cd /c/Git/Warism; S=critic/c102_after.status
touch critic/c102_stop.flag; until grep -q BULKDONE critic/c102_bulk.status 2>/dev/null; do sleep 3; done; rm -f critic/c102_stop.flag critic/c102_bulk.status
rm -f critic/c102_li/*.tmp critic/c102_sr/*.tmp critic/c102_nv/*.tmp
P=10 bash critic/scripts/c102_bulk.sh & B=$!
wait $B; until grep -q UNITSDONE critic/c102_units.status && grep -q LONGDONE critic/c102_long.status && [ $(grep -c godAbuse $S) -ge 2 ]; do sleep 10; done
echo "quiet from $(date +%T)" >> $S
npx vite preview --outDir critic/c101_dist --port 5298 --strictPort --host 127.0.0.1 > critic/c102_serve101.log 2>&1 &
sleep 4; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
for r in 1 2; do for v in 102:5299 101:5298; do BASE=http://127.0.0.1:${v#*:} TAG=_c102ab_${v%:*}_$r VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c97_seed7019_y20.bin > critic/c102_ab_${v%:*}_$r.log 2>&1; echo "ab $v $r $? $(date +%T)" >> $S; done; done
for v in 102:5299 101:5298; do for z in "2560 1305 desk" "393 659 touch"; do BASE=http://127.0.0.1:${v#*:} timeout 200 node critic/scripts/c102_dioGod.mjs $z sea > "critic/c102_seafps_${v%:*}_$(echo $z | tr ' ' '_').log" 2>&1; done; done
bash critic/scripts/c102_quiet.sh > critic/c102_quiet.out 2>&1; bash critic/scripts/c102_watch.sh; echo AFTERDONE >> $S
