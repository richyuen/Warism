#!/bin/sh
# Critic run 92: build HEAD (f2bd4862) into critic/c92_dist. The replay's yearly starts are rebuilt on HEAD by
# c92_starts.sh and put in it; until then the dist holds none of its own.
cd /c/Git/Warism
git rev-parse HEAD > critic/c92_commit.txt
npx vite build --outDir critic/c92_dist > critic/c92_build.log 2>&1; echo "build exit $?" >> critic/c92_build.log
