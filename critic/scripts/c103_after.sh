#!/bin/bash
# Critic run 103: the performance chain done -> the every-run sim jobs and the page lanes together; both done -> alone: the wheel and the drag on both builds (c103_zoomJank), the long watch on run 102's seed.
cd /c/Git/Warism; until grep -q PFDONE critic/c103_pf.status; do sleep 3; done
bash critic/scripts/c103_long.sh & bash critic/scripts/c103_lanes.sh & wait
echo "quiet $(date +%T)" >> critic/c103_after.status; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
for v in 103:5299 102:5298; do BASE=http://127.0.0.1:${v#*:} node critic/scripts/c103_zoomJank.mjs ${v%:*} 2560 1305 > critic/c103_zoomJank_${v%:*}.log 2>&1; done
export BASE=http://127.0.0.1:5299; VW=2560 VH=1305 timeout 1500 node critic/scripts/c85_long_watch2.mjs 102945 12 '&heroes=on' _c103alone > critic/c103_lw_102945.log 2>&1
echo "AFTERDONE $(date +%T)" >> critic/c103_after.status
