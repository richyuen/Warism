#!/bin/sh
# Critic run 97 (run 96's, less its second heroes arm, the run 89 save and the old-save load: none of those saves is on this machine): the performance chain (the rotation, ADR-1147; R220's AT is its heroes arm, run twice), alone on a quiet machine: it waits for critic/c97_go.flag, touched by hand once
# every other job of this run has ended or is paused (critic/c97_stop.flag), and for nothing else; critic/c97_go.flag (touch it to start; remove critic/c97_perf.lock and
# the flag before a re-run). HEAD's build (critic/c97_dist, 5297). The page's frames at the supported desk, 2560 x 1305
# (ADR-1141; it was three sizes), plain and with heroes; the tick of seed 99; the long watch.
cd /c/Git/Warism
mkdir critic/c97_perf.lock 2>/dev/null || { echo "already running"; exit 0; }
echo "start $(date +%T)" > critic/c97_pf.status
export BASE=http://127.0.0.1:5297
# The probes draw on the RTX 3070, not the Intel adapter (c97_gpu.mjs); the headless ticks run without the preload.
export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
node critic/scripts/c97_gl.mjs > critic/c97_gl.log 2>&1
NODE_OPTIONS= npm run sim -- --scenario 1938 --seed 99 --years 5 --affinity 0xFFFF > critic/c97_tick99.log 2>&1; echo "tick $? $(date +%T)" >> critic/c97_pf.status
NODE_OPTIONS= AFF=0xFFFF npx tsx critic/scripts/c77_heroRun.ts 99 5 - > critic/c97_tick99h.log 2>&1; echo "tickh99 $? $(date +%T)" >> critic/c97_pf.status
TAG=_c88w VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c97_seed7019_y20.bin > critic/c97_pf_lookfps_w.log 2>&1; echo "pf 2560x1305 $? $(date +%T)" >> critic/c97_pf.status
TAG=_c88wh VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c97_hseed7019_y20.bin > critic/c97_pf_lookfps_wh.log 2>&1; echo "pf 2560x1305 heroes $? $(date +%T)" >> critic/c97_pf.status
npx tsx tools/diag/lookFps.ts 7019 critic/c97_seed7019_y20.bin critic/c97_lookfps_7019.json > critic/c97_lookfps.log 2>&1; echo "lookFps $? $(date +%T)" >> critic/c97_pf.status
node critic/scripts/c85_tm_touch.mjs > critic/c97_tm_touch.alone.log 2>&1; echo "touch $? $(date +%T)" >> critic/c97_pf.status
node critic/scripts/c92_indClassic.mjs 64111 > critic/c97_xic.log 2>&1; echo "indfps $? $(date +%T)" >> critic/c97_pf.status
VW=2560 VH=1305 timeout 3600 node critic/scripts/c85_long_watch2.mjs 96945 12 '&heroes=on' alone > critic/c97_lw_96945_alone.log 2>&1; echo "watch $? $(date +%T)" >> critic/c97_pf.status
node critic/scripts/c92_replayFps.mjs 1942 180 99 r42max > critic/c97_rf_r42max.log 2>&1; echo "replay fps 1942 max $? $(date +%T)" >> critic/c97_pf.status
node critic/scripts/c92_replayFps.mjs 1944 157 6 r44x > critic/c97_rf_r44x.log 2>&1; echo "replay fps 1944 $? $(date +%T)" >> critic/c97_pf.status
TAGL=head_ node critic/scripts/c92_maxLatency.mjs 96987 2560x1305 desk 30 45 > critic/c97_ml_desk.log 2>&1; echo "max latency desk $? $(date +%T)" >> critic/c97_pf.status
TAGL=head_ node critic/scripts/c92_maxLatency.mjs 96989 393x852 touch 15 45 > critic/c97_ml_phone.log 2>&1; echo "max latency phone $? $(date +%T)" >> critic/c97_pf.status
echo PFDONE >> critic/c97_pf.status
