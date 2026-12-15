#!/bin/bash
# Critic run 98: HEAD's build (critic/c98_dist) with the replay's yearly starts of HEAD's sim (critic/c98_starts) put in it.
cd /c/Git/Warism
(npx vite build --outDir critic/c98_dist > critic/c98_build.log 2>&1; echo "build exit $?" >> critic/c98_build.log) &
(npm run saves -- critic/c98_starts > critic/c98_starts.log 2>&1; echo "saves exit $?" >> critic/c98_starts.log
 until grep -q "build exit" critic/c98_build.log 2>/dev/null; do sleep 3; done
 rm -rf critic/c98_dist/data/scenarios/1938h/start && mkdir -p critic/c98_dist/data/scenarios/1938h && cp -r critic/c98_starts critic/c98_dist/data/scenarios/1938h/start
 echo done > critic/c98_starts.done) &
wait
