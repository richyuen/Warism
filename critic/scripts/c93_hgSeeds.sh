#!/bin/bash
# Critic run 93: c93_hunger.ts on other seeds of the replay (from 1 January 1938), January to December 1942, HEAD and f2bd4862. P at once.
# Usage: [P=3] bash critic/scripts/c93_hgSeeds.sh <seed>...
cd /c/Git/Warism
for s in "$@"; do echo "head $s"; echo "old $s"; done | xargs -P ${P:-3} -L 1 sh -c '
if [ $0 = head ]; then SEED=$1 npx tsx critic/scripts/c93_hunger.ts none 1942 1 12 GER,ITA,ROM,HUN,FIN,SLO,SOV 4 > critic/c93_hgs_head_$1.log 2>&1
else cd critic/wtb/f2bd4862 && SEED=$1 ../../../node_modules/.bin/tsx critic/scripts/c93_hunger.ts none 1942 1 12 GER,ITA,ROM,HUN,FIN,SLO,SOV 4 > ../../c93_hgs_old_$1.log 2>&1; fi'
echo done > critic/c93_hgSeeds.done
