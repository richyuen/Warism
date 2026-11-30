#!/bin/bash
# Critic run 93: c93_hunger.ts for each year of 1939 to 1953, HEAD's starts on HEAD and run 92's on f2bd4862 (critic/wtb), P at once.
cd /c/Git/Warism
for y in 1941 1942 1943 1944 1945 1940 1939 1950 1951 1946 1947 1948 1949 1952 1953; do echo "head $y"; echo "old $y"; done | xargs -P ${P:-4} -L 1 sh -c '
if [ $0 = head ]; then npx tsx critic/scripts/c93_hunger.ts critic/c93_starts $1 1 12 all 8 > critic/c93_hg_head_$1.log 2>&1
else cd critic/wtb/f2bd4862 && ../../../node_modules/.bin/tsx critic/scripts/c93_hunger.ts ../../c92_starts $1 1 12 all 8 > ../../c93_hg_old_$1.log 2>&1; fi'
echo done > critic/c93_hgAll.done
