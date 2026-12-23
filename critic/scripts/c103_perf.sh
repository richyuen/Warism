#!/bin/bash
# Critic run 103: performance (the rotation), alone, first: HEAD's build (critic/c103_dist on 5299) beside run 102's (critic/c102_dist on 5298): the tick of seed 99; the critic's own two
# "what 8 needs" cases of run 102 (c102_hitch at Max on 7019's 20-year save; the fresh 1938 at speed 3), the start's camera, and the page's frames at 2560 x 1305.
cd /c/Git/Warism; S=critic/c103_pf.status; echo "start $(date +%T)" > $S
npx vite build --outDir critic/c103_dist > critic/c103_build.log 2>&1; echo "build $? $(date +%T)" >> $S
npm run sim -- --scenario 1938 --seed 99 --years 5 --affinity 0xFFFF > critic/c103_tick99.log 2>&1; echo "tick $? $(date +%T)" >> $S
AFF=0xFFFF npx tsx critic/scripts/c77_heroRun.ts 99 5 - > critic/c103_tick99h.log 2>&1; echo "tickh99 $? $(date +%T)" >> $S
npx vite preview --outDir critic/c103_dist --port 5299 --strictPort --host 127.0.0.1 > critic/c103_serve.log 2>&1 &
npx vite preview --outDir critic/c102_dist --port 5298 --strictPort --host 127.0.0.1 > critic/c103_serve102.log 2>&1 &
sleep 4; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
B=critic/c97_seed7019_y20.bin
for v in 103:5299 102:5298; do export BASE=http://127.0.0.1:${v#*:}; t=${v%:*}
 LV=99 ZOOMS=14000,3000,600,120,30 node critic/scripts/c102_hitch.mjs 7019 $B h103_$t > critic/c103_hitch_max_$t.log 2>&1; echo "hitch max $t $? $(date +%T)" >> $S
 FRESH=1100.2311,267.4273 ZOOMS=8000,5000,3000,1200,600 LV=3 SECS=5 node critic/scripts/c102_hitch.mjs 99 $B f103_$t > critic/c103_hitch_fresh_$t.log 2>&1; echo "hitch fresh $t $? $(date +%T)" >> $S
 node critic/scripts/c102_startFps.mjs 2560 1305 desk $t > critic/c103_startFps_$t.log 2>&1; echo "start $t $? $(date +%T)" >> $S
done
export BASE=http://127.0.0.1:5299
node critic/scripts/c102_startFps.mjs 393 852 touch 103 > critic/c103_startFps_phone.log 2>&1
TAG=_c103w VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 $B > critic/c103_pf_lookfps_w.log 2>&1; echo "pf $? $(date +%T)" >> $S
TAG=_c103wh VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c97_hseed7019_y20.bin > critic/c103_pf_lookfps_wh.log 2>&1; echo "pf heroes $? $(date +%T)" >> $S
echo PFDONE >> $S; wait
