#!/bin/bash
# Critic run 96: the things the performance chain needs, before it: HEAD's build (critic/c96_dist), the replay's yearly starts on HEAD's sim
# (critic/c96_starts, put in the build), the 20-year saves of plain 1938 7019 and 32019 (the every-run hashes) and of 7019 with heroes.
cd /c/Git/Warism
(npx vite build --outDir critic/c96_dist > critic/c96_build.log 2>&1; echo "build exit $?" >> critic/c96_build.log) &
(npm run saves -- critic/c96_starts > critic/c96_starts.log 2>&1; echo "saves exit $?" >> critic/c96_starts.log
 same=0; diff=0; for f in critic/c96_starts/*.sav; do if cmp -s $f critic/c95_dist/data/scenarios/1938h/start/$(basename $f); then same=$((same+1)); else diff=$((diff+1)); fi; done
 echo "starts same $same differ $diff" >> critic/c96_starts.log
 until grep -q "build exit" critic/c96_build.log 2>/dev/null; do sleep 3; done
 rm -rf critic/c96_dist/data/scenarios/1938h/start && mkdir -p critic/c96_dist/data/scenarios/1938h && cp -r critic/c96_starts critic/c96_dist/data/scenarios/1938h/start
 echo done > critic/c96_starts.done) &
(npm run sim -- --scenario 1938 --seed 7019 --years 20 --save critic/c96_seed7019_y20.bin > critic/c96_seed7019_save.log 2>&1; echo "s7019 $?" >> critic/c96_prep.status) &
(npm run sim -- --scenario 1938 --seed 32019 --years 20 --save critic/c96_seed32019_y20.bin > critic/c96_seed32019_save.log 2>&1; echo "s32019 $?" >> critic/c96_prep.status) &
(npx tsx critic/scripts/c77_heroRun.ts 7019 20 critic/c96_hseed7019_y20.bin > critic/c96_hseed7019_save.log 2>&1; echo "h7019 $?" >> critic/c96_prep.status) &
wait
echo PREPDONE >> critic/c96_prep.status
