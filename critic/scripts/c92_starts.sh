#!/bin/sh
# Critic run 92: the replay's yearly starts rebuilt on HEAD's sim into critic/c92_starts, compared with run 91's
# (cmp of each .sav; expected to differ: Batch 61 changed the replay), then put in HEAD's build.
cd /c/Git/Warism
npm run saves -- critic/c92_starts > critic/c92_starts.log 2>&1; echo "saves exit $?" >> critic/c92_starts.log
same=0; diff=0; for f in critic/c92_starts/*.sav; do if cmp -s $f critic/c91_starts/$(basename $f); then same=$((same+1)); else diff=$((diff+1)); fi; done
echo "starts same $same differ $diff" >> critic/c92_starts.log
until grep -q "build exit" critic/c92_build.log 2>/dev/null; do sleep 3; done
rm -rf critic/c92_dist/data/scenarios/1938h/start && mkdir -p critic/c92_dist/data/scenarios/1938h && cp -r critic/c92_starts critic/c92_dist/data/scenarios/1938h/start
echo done > critic/c92_starts.done
