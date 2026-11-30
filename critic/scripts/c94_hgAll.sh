#!/bin/bash
# Critic run 94: c94_hunger.ts for each year of 1939 to 1953 and 1960, 1966, 1971, HEAD's starts on HEAD, every nation, P at once.
cd /c/Git/Warism
until [ -f critic/c94_starts.done ]; do sleep 10; done
for y in 1942 1943 1944 1945 1941 1940 1939 1938 1946 1947 1948 1949 1950 1951 1952 1953 1960 1966 1971; do echo "$y"; done | xargs -P ${P:-4} -I{} sh -c 'npx tsx critic/scripts/c94_hunger.ts critic/c94_starts {} 1 12 all 8 > critic/c94_hg_head_{}.log 2>&1'
echo done > critic/c94_hgAll.done
