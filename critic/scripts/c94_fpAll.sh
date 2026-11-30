#!/bin/bash
# Critic run 94: run 93's 28 dates of the Eastern Front's presence (c94_frontPresence.ts) on HEAD's rebuilt starts, own seed.
cd /c/Git/Warism
until [ -f critic/c94_starts.done ]; do sleep 10; done
(npx tsx critic/scripts/c94_frontPresence.ts critic/c94_starts 1941 07-01,09-01,11-01,12-15 > critic/c94_fp_head_1941.log 2>&1) &
(npx tsx critic/scripts/c94_frontPresence.ts critic/c94_starts 1942 01-15,04-01,07-01,09-15,11-01,12-15 > critic/c94_fp_head_1942.log 2>&1) &
(npx tsx critic/scripts/c94_frontPresence.ts critic/c94_starts 1943 01-15,04-01,07-01,08-15,10-01,12-15 > critic/c94_fp_head_1943.log 2>&1) &
(npx tsx critic/scripts/c94_frontPresence.ts critic/c94_starts 1944 01-15,04-01,06-15,07-01,08-15,10-01,12-01 > critic/c94_fp_head_1944.log 2>&1) &
(npx tsx critic/scripts/c94_frontPresence.ts critic/c94_starts 1945 01-05,02-01,03-01,04-01,04-25 > critic/c94_fp_head_1945.log 2>&1) &
wait
echo done > critic/c94_fpAll.done
