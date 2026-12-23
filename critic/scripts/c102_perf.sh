#!/bin/bash
# Critic run 102: performance (the rotation, ADR-1147), alone on a quiet machine, first: HEAD's build (critic/c102_dist), the tick of seed 99
# (plain and heroes, --affinity 0xFFFF), the page's frames at 2560 x 1305 (ADR-1141) on the RTX over run 97's 20-year saves of 7019 (plain,
# heroes) loaded on HEAD (the same files run 97 measured, so the figure pairs with run 97's c97_pf_lookfps_w*.log). Serves on 5299.
cd /c/Git/Warism
echo "start $(date +%T)" > critic/c102_pf.status
npx vite build --outDir critic/c102_dist > critic/c102_build.log 2>&1; echo "build $? $(date +%T)" >> critic/c102_pf.status
npm run sim -- --scenario 1938 --seed 99 --years 5 --affinity 0xFFFF > critic/c102_tick99.log 2>&1; echo "tick $? $(date +%T)" >> critic/c102_pf.status
AFF=0xFFFF npx tsx critic/scripts/c77_heroRun.ts 99 5 - > critic/c102_tick99h.log 2>&1; echo "tickh99 $? $(date +%T)" >> critic/c102_pf.status
npx vite preview --outDir critic/c102_dist --port 5299 --strictPort --host 127.0.0.1 > critic/c102_serve.log 2>&1 &
echo $! > critic/c102_serve.pid; sleep 4
export BASE=http://127.0.0.1:5299 NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
TAG=_c102w VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c97_seed7019_y20.bin > critic/c102_pf_lookfps_w.log 2>&1; echo "pf 2560x1305 $? $(date +%T)" >> critic/c102_pf.status
TAG=_c102wh VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c97_hseed7019_y20.bin > critic/c102_pf_lookfps_wh.log 2>&1; echo "pf 2560x1305 heroes $? $(date +%T)" >> critic/c102_pf.status
echo PFDONE >> critic/c102_pf.status
