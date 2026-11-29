#!/bin/bash
# Critic run 92: is the emptied Eastern Front the own seed's course alone? The coverage probe (c92_frontPresence.ts) on other
# seeds of the replay, from 1 January 1938, on HEAD (critic/wtb/f2bd4862) and before Batches 60 and 61 (critic/wtb/21b070eb).
# Usage: [P=4] bash critic/scripts/c92_fpSeeds.sh <seed>...
cd /c/Git/Warism
DATES=1942-07-01,1943-07-01,1944-01-15,1944-07-01
for c in f2bd4862 21b070eb; do cp critic/scripts/c92_frontPresence.ts critic/wtb/$c/critic/scripts/; done
for s in "$@"; do echo "f2bd4862 $s"; echo "21b070eb $s"; done | xargs -P ${P:-4} -L 1 sh -c 'cd /c/Git/Warism/critic/wtb/$0 && SEED=$1 npx tsx critic/scripts/c92_frontPresence.ts none 1938 '$DATES' > ../../c92_fps_$0_$1.log 2>&1'
echo done > critic/c92_fpSeeds.done
