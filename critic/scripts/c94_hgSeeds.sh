#!/bin/bash
# Critic run 94: c94_hunger.ts on other seeds of the replay (from 1938), 1942 to 1945: R93-B1's seeds and new ones. P at once.
cd /c/Git/Warism
for s in "$@"; do echo "$s"; done | xargs -P ${P:-3} -I{} sh -c 'SEED={} npx tsx critic/scripts/c94_hunger.ts none 1942 1 12 all 6 > critic/c94_hgs_head_{}.log 2>&1'
echo done > critic/c94_hgSeeds.done
