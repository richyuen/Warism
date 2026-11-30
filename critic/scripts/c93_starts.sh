#!/bin/sh
# Critic run 93: the replay's yearly starts rebuilt on HEAD's sim into critic/c93_starts, compared with run 92's
# (cmp of each .sav; expected to differ: R257 changed the replay), then put in HEAD's build.
cd /c/Git/Warism
npm run saves -- critic/c93_starts > critic/c93_starts.log 2>&1; echo "saves exit $?" >> critic/c93_starts.log
same=0; diff=0; for f in critic/c93_starts/*.sav; do if cmp -s $f critic/c92_starts/$(basename $f); then same=$((same+1)); else diff=$((diff+1)); fi; done
echo "starts same $same differ $diff" >> critic/c93_starts.log
until grep -q "build exit" critic/c93_build.log 2>/dev/null; do sleep 3; done
rm -rf critic/c93_dist/data/scenarios/1938h/start && mkdir -p critic/c93_dist/data/scenarios/1938h && cp -r critic/c93_starts critic/c93_dist/data/scenarios/1938h/start
echo done > critic/c93_starts.done
