#!/bin/bash
# Critic run 99 (emergentDynamics): 8 new 1938 seeds x 25 years (stopped after year 20 for time in run 99); and the ten-year page watch of seed 99945.
cd /c/Git/Warism
npx tsx tools/sweep/run.ts --seeds 8 --years 25 --scratch --first 99701 --parallel 8 > critic/c99_sweep.log 2>&1
# BASE=http://127.0.0.1:5299 VW=2560 VH=1305 node critic/scripts/c85_long_watch2.mjs 99945 12 '&heroes=on' _c99 > critic/c99_lw_99945.log
