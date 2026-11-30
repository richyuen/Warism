#!/bin/bash
# Critic run 93 (R92-B1's case 2 and new seeds): who stands on the replay's Eastern Front on other seeds, from 1 January 1938
# (c92_frontPresence.ts as it was), on HEAD's tree. Usage: bash critic/scripts/c93_fpSeeds.sh <seed>
cd /c/Git/Warism
DATES=1942-07-01,1942-11-15,1943-03-01,1943-07-01,1944-01-15,1944-06-15,1944-07-01,1944-10-01,1945-01-15,1945-03-01
SEED=$1 npx tsx critic/scripts/c92_frontPresence.ts none 1938 $DATES > critic/c93_fps_head_$1.log 2>&1
