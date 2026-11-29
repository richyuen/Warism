#!/bin/sh
# Critic run 92 (copy of run 90's): the performance chain (the rotation, ADR-1147; R220's AT is its heroes arm, run twice), alone on a quiet machine: it waits for critic/c92_go.flag, touched by hand once
# every other job of this run has ended or is paused (critic/c92_stop.flag), and for nothing else; critic/c92_go.flag (touch it to start; remove critic/c92_perf.lock and
# the flag before a re-run). HEAD's build (critic/c92_dist, 5492). The page's frames at the supported desk, 2560 x 1305
# (ADR-1141; it was three sizes), plain and with heroes; the tick of seed 99; the long watch.
cd /c/Git/Warism
mkdir critic/c92_perf.lock 2>/dev/null || { echo "already running"; exit 0; }
until [ -f critic/c92_go.flag ]; do sleep 15; done
echo "start $(date +%T)" > critic/c92_pf.status
export BASE=http://127.0.0.1:5492
npm run sim -- --scenario 1938 --seed 99 --years 5 --affinity 0xFFFF > critic/c92_tick99.log 2>&1; echo "tick $? $(date +%T)" >> critic/c92_pf.status
AFF=0xFFFF npx tsx critic/scripts/c77_heroRun.ts 99 5 - > critic/c92_tick99h.log 2>&1; echo "tickh99 $? $(date +%T)" >> critic/c92_pf.status
TAG=_c88w VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c92_seed7019_y20.bin > critic/c92_pf_lookfps_w.log 2>&1; echo "pf 2560x1305 $? $(date +%T)" >> critic/c92_pf.status
TAG=_c88wh VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c79_hseed7019_y20.bin > critic/c92_pf_lookfps_wh.log 2>&1; echo "pf 2560x1305 heroes $? $(date +%T)" >> critic/c92_pf.status
TAG=_c88wh2 VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c79_hseed7019_y20.bin > critic/c92_pf_lookfps_wh2.log 2>&1; echo "pf 2560x1305 heroes again (R220 AT) $? $(date +%T)" >> critic/c92_pf.status
TAG=_c88w89 VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c89_seed7019_y20.bin > critic/c92_pf_lookfps_w89save.log 2>&1; echo "pf plain run 89 save $? $(date +%T)" >> critic/c92_pf.status
TAG=_c88qhd VW=2560 VH=1440 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c92_seed7019_y20.bin > critic/c92_pf_lookfps_qhd.log 2>&1; echo "pf qhd (run 87's size, to compare) $? $(date +%T)" >> critic/c92_pf.status
npx tsx tools/diag/lookFps.ts 7019 critic/c92_seed7019_y20.bin critic/c92_lookfps_7019.json > critic/c92_lookfps.log 2>&1; echo "lookFps $? $(date +%T)" >> critic/c92_pf.status
node critic/scripts/c85_tm_touch.mjs > critic/c92_tm_touch.alone.log 2>&1; echo "touch $? $(date +%T)" >> critic/c92_pf.status
node critic/scripts/c85_x_indfps.mjs 64111 > critic/c92_xi.log 2>&1; echo "indfps $? $(date +%T)" >> critic/c92_pf.status
VW=2560 VH=1305 timeout 3600 node critic/scripts/c85_long_watch2.mjs 92945 12 '&heroes=on' alone > critic/c92_lw_92945_alone.log 2>&1; echo "watch $? $(date +%T)" >> critic/c92_pf.status
npm run sim -- --scenario 1938 --seed 7019 --load critic/c79_seed7019_y20.bin --years 1 > critic/c92_loadold_7019.log 2>&1; echo "loadold $? $(date +%T)" >> critic/c92_pf.status
node critic/scripts/c85_tlMore.mjs old critic/c92_seed7019_y20.bin 1 > critic/c92_tm_lapse20.log 2>&1; echo "lapse20 $? $(date +%T)" >> critic/c92_pf.status
node critic/scripts/c92_replayFps.mjs 1942 180 99 r42max > critic/c92_rf_r42max.log 2>&1; echo "replay fps 1942 max $? $(date +%T)" >> critic/c92_pf.status
node critic/scripts/c92_replayFps.mjs 1944 157 6 r44x > critic/c92_rf_r44x.log 2>&1; echo "replay fps 1944 $? $(date +%T)" >> critic/c92_pf.status
TAGL=head_ node critic/scripts/c92_maxLatency.mjs 92987 2560x1305 desk 30 45 > critic/c92_ml_desk.log 2>&1; echo "max latency desk $? $(date +%T)" >> critic/c92_pf.status
TAGL=head_ node critic/scripts/c92_maxLatency.mjs 92989 393x852 touch 15 45 > critic/c92_ml_phone.log 2>&1; echo "max latency phone $? $(date +%T)" >> critic/c92_pf.status
TAGL=old_ BASE=http://127.0.0.1:5493 node critic/scripts/c92_maxLatency.mjs 92987 2560x1305 desk 30 45 > critic/c92_ml_desk_old.log 2>&1; echo "max latency desk old build $? $(date +%T)" >> critic/c92_pf.status
echo PFDONE >> critic/c92_pf.status
