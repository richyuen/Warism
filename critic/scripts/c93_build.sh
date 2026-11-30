#!/bin/sh
# Critic run 93: build HEAD (17b43be8) into critic/c93_dist. The replay's yearly starts are rebuilt on HEAD by
# c93_starts.sh and put in it; until then the dist holds none of its own.
cd /c/Git/Warism
git rev-parse HEAD > critic/c93_commit.txt
npx vite build --outDir critic/c93_dist > critic/c93_build.log 2>&1; echo "build exit $?" >> critic/c93_build.log
