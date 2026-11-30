#!/bin/sh
# Critic run 94: build HEAD (49b8eb0d) into critic/c94_dist. The replay's yearly starts are rebuilt on HEAD by
# c94_starts.sh and put in it; until then the dist holds none of its own.
cd /c/Git/Warism
git rev-parse HEAD > critic/c94_commit.txt
npx vite build --outDir critic/c94_dist > critic/c94_build.log 2>&1; echo "build exit $?" >> critic/c94_build.log
