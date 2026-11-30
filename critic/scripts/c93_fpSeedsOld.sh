#!/bin/bash
# Critic run 93: the same on the last report's commit (critic/wtb/f2bd4862; c93_mkwtb.sh). Usage: bash critic/scripts/c93_fpSeedsOld.sh <seed>
cd /c/Git/Warism/critic/wtb/f2bd4862
DATES=1942-07-01,1942-11-15,1943-03-01,1943-07-01,1944-01-15,1944-06-15,1944-07-01,1944-10-01,1945-01-15,1945-03-01
SEED=$1 /c/Git/Warism/node_modules/.bin/tsx critic/scripts/c92_frontPresence.ts none 1938 $DATES > ../../c93_fps_old_$1.log 2>&1
