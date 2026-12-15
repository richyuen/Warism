#!/bin/bash
# Critic run 97: run 96's commit (b433ef42) beside HEAD on this machine (not run 96's), in the quiet window right after the performance
# chain, for the two figures of the chain that differ from run 96's report: the tick of seed 99 (pinned as HEAD's reading was) and the
# page's frames at 2560 x 1305 on the same save and the same probe (the old commit built to critic/c97_dist_old, served on 5296).
cd /c/Git/Warism
until grep -q CHAINDONE critic/c97_pf.status 2>/dev/null; do sleep 5; done
(cd critic/wt && npx tsx tools/headless/cli.ts --scenario 1938 --seed 99 --years 5 --affinity 0xFFFF > ../c97_tick99_old.log 2>&1; echo "old tick $? $(date +%T)" >> ../c97_pf.status)
(cd critic/wt && npx vite build --outDir ../c97_dist_old > ../c97_build_old.log 2>&1; echo "old build $? $(date +%T)" >> ../c97_pf.status)
(cd critic/wt && npx vite preview --outDir ../c97_dist_old --port 5296 --strictPort --host 127.0.0.1 > ../c97_serve_old.log 2>&1 &)
sleep 6
export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
BASE=http://127.0.0.1:5296 TAG=_c97old VW=2560 VH=1305 node critic/scripts/c85_pf_lookfps.mjs 7019 critic/c97_seed7019_y20.bin > critic/c97_pf_lookfps_w_old.log 2>&1; echo "old pf $? $(date +%T)" >> critic/c97_pf.status
# The replay of 1942 at Max (HEAD's chain read 35 to 42 frames a second at 1,200 and 600 m/px where run 96's machine read 59): the old build
# with the same yearly starts, then HEAD again.
rm -rf critic/c97_dist_old/data/scenarios/1938h/start && mkdir -p critic/c97_dist_old/data/scenarios/1938h && cp -r critic/c97_starts critic/c97_dist_old/data/scenarios/1938h/start
BASE=http://127.0.0.1:5296 node critic/scripts/c92_replayFps.mjs 1942 180 99 r42maxold > critic/c97_rf_r42max_old.log 2>&1; echo "old replay fps $? $(date +%T)" >> critic/c97_pf.status
BASE=http://127.0.0.1:5297 node critic/scripts/c92_replayFps.mjs 1942 180 99 r42maxagain > critic/c97_rf_r42max_again.log 2>&1; echo "head replay fps again $? $(date +%T)" >> critic/c97_pf.status
echo OLDTICKDONE >> critic/c97_pf.status
