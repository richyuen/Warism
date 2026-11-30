#!/bin/bash
# Critic run 94: the save/load queue (c94_saveload.ts): replay years and free worlds, three at once.
cd /c/Git/Warism
printf '%s\n' \
 "replay 1939 6 9201" "replay 1940 8 9202" "replay 1942 8 9203" "replay 1944 8 9204" "replay 1945 6 9205" "replay 1950 6 9206" "replay 1965 6 9207" "replay 1938 6 9208" \
 "1938 94021 900 6 9209 heroes" "1938 94025 2500 5 9210" "random 94023 400 5 9211" \
 | xargs -P 3 -I{} sh -c 'n=$(echo "{}" | tr " " "_"); npx tsx critic/scripts/c94_saveload.ts {} > critic/c94_sl_$n.log 2>&1'
echo done > critic/c94_slq.done
