#!/bin/bash
# Critic run 102: performance's long watch (ADR-1147), alone on the machine (every other job of the run ended or stopped first): seed 102945,
# heroes on, 2560 x 1305 on the RTX, twelve years at most (as run 97's c97_lw_96945_alone).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299 NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
VW=2560 VH=1305 timeout 1500 node critic/scripts/c85_long_watch2.mjs 102945 12 '&heroes=on' _c102alone > critic/c102_lw_102945_alone.log 2>&1
echo "watch $? $(date +%T)" >> critic/c102_pf.status
