#!/bin/bash
# Critic run 94: every minute, HEAD and the changed files among those the jobs read: a builder session in the main tree
# would otherwise change the code under a run. Ends with critic/c94_stop.flag.
cd /c/Git/Warism
until [ -f critic/c94_stopall.flag ]; do
  echo "$(date +%T) $(git rev-parse --short HEAD) $(git status --porcelain -- src data public tools tests package.json index.html vite.config.ts | tr '\n' ' ')" >> critic/c94_treewatch.log
  sleep 60
done
