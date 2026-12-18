#!/bin/bash
# Critic run 101: performance's long watch (ADR-1147), alone on the machine (every other job of the run ended or stopped first): seed 101945,
# heroes on, 2560 x 1305 on the RTX, twelve years at most (as run 97's c97_lw_96945_alone).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299 NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
VW=2560 VH=1305 timeout 1500 node critic/scripts/c85_long_watch2.mjs 101945 12 '&heroes=on' _c101alone > critic/c101_lw_101945_alone.log 2>&1
echo "watch $? $(date +%T)" >> critic/c101_pf.status
