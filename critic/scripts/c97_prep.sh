#!/bin/bash
# Critic run 97: the things the performance chain needs, before it: HEAD's build (critic/c97_dist), the replay's yearly starts on HEAD's sim
# (critic/c97_starts, put in the build), the 20-year saves of plain 1938 7019 and 32019 (the every-run hashes) and of 7019 with heroes.
cd /c/Git/Warism
(npx vite build --outDir critic/c97_dist > critic/c97_build.log 2>&1; echo "build exit $?" >> critic/c97_build.log) &
(npm run saves -- critic/c97_starts > critic/c97_starts.log 2>&1; echo "saves exit $?" >> critic/c97_starts.log
 same=0; diff=0; for f in critic/c97_starts/*.sav; do if cmp -s $f critic/c97_dist_none/data/scenarios/1938h/start/$(basename $f); then same=$((same+1)); else diff=$((diff+1)); fi; done
 echo "starts same $same differ $diff" >> critic/c97_starts.log
 until grep -q "build exit" critic/c97_build.log 2>/dev/null; do sleep 3; done
 rm -rf critic/c97_dist/data/scenarios/1938h/start && mkdir -p critic/c97_dist/data/scenarios/1938h && cp -r critic/c97_starts critic/c97_dist/data/scenarios/1938h/start
 echo done > critic/c97_starts.done) &
(npm run sim -- --scenario 1938 --seed 7019 --years 20 --save critic/c97_seed7019_y20.bin > critic/c97_seed7019_save.log 2>&1; echo "s7019 $?" >> critic/c97_prep.status) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 --save critic/c97_seed32019_y20.bin > critic/c97_seed32019_save.log 2>&1; echo "s32019 $?" >> critic/c97_prep.status) &
(npx tsx critic/scripts/c77_heroRun.ts 7019 20 critic/c97_hseed7019_y20.bin > critic/c97_hseed7019_save.log 2>&1; echo "h7019 $?" >> critic/c97_prep.status) &
wait
echo PREPDONE >> critic/c97_prep.status
