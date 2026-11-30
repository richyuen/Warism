#!/bin/bash
# Critic run 94: who stands on the replay's Eastern Front on other seeds, from 1938 (c94_frontPresence.ts). Usage: bash c94_fpSeeds.sh <seed> [old]
cd /c/Git/Warism
DATES=1942-07-01,1942-11-15,1943-03-01,1943-07-01,1944-01-15,1944-06-15,1944-07-01,1944-10-01,1945-01-15,1945-03-01
if [ "$2" = old ]; then cd critic/wtb/17b43be8; SEED=$1 /c/Git/Warism/node_modules/.bin/tsx critic/scripts/c94_frontPresence.ts none 1938 $DATES > ../../c94_fps_old_$1.log 2>&1
else SEED=$1 npx tsx critic/scripts/c94_frontPresence.ts none 1938 $DATES > critic/c94_fps_head_$1.log 2>&1; fi
