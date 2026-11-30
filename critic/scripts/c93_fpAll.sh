#!/bin/bash
# Critic run 93: run 92's 28 dates of the Eastern Front's presence (c92_frontPresence.ts) on HEAD's rebuilt starts, own seed.
cd /c/Git/Warism
(npx tsx critic/scripts/c92_frontPresence.ts critic/c93_starts 1941 07-01,09-01,11-01,12-15 > critic/c93_fp_head_1941.log 2>&1) &
(npx tsx critic/scripts/c92_frontPresence.ts critic/c93_starts 1942 01-15,04-01,07-01,09-15,11-01,12-15 > critic/c93_fp_head_1942.log 2>&1) &
(npx tsx critic/scripts/c92_frontPresence.ts critic/c93_starts 1943 01-15,04-01,07-01,08-15,10-01,12-15 > critic/c93_fp_head_1943.log 2>&1) &
(npx tsx critic/scripts/c92_frontPresence.ts critic/c93_starts 1944 01-15,04-01,06-15,07-01,08-15,10-01,12-01 > critic/c93_fp_head_1944.log 2>&1) &
(npx tsx critic/scripts/c92_frontPresence.ts critic/c93_starts 1945 01-05,02-01,03-01,04-01,04-25 > critic/c93_fp_head_1945.log 2>&1) &
wait
echo done > critic/c93_fpAll.done
