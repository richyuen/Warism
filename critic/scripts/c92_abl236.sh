#!/bin/bash
# Critic run 92: HEAD without R236's clause (`|| world.holdsPlan(nation, m)` in passageOf, src/sim/systems/movement.ts), the coverage
# probe on the replay's own seed from 1 January 1938 (as c92_bisect.sh), into critic/c92_fpb_abl236.log. A copy by `git archive` in
# critic/wtb/abl236; nothing in the repo is touched.
# Usage: bash critic/scripts/c92_abl236.sh [commit=f2bd4862]
cd /c/Git/Warism
c=${1:-f2bd4862}
mkdir -p critic/wtb/abl236 && git archive $c src data public/data/earth tools tests/helpers package.json tsconfig.json tsconfig.base.json | tar -x -C critic/wtb/abl236
sed -i 's/ || world\.holdsPlan(nation, m)) ok\[m\] = 0;/) ok[m] = 0;/' critic/wtb/abl236/src/sim/systems/movement.ts
grep -n "foreignTo(world, nation, m)" critic/wtb/abl236/src/sim/systems/movement.ts
mkdir -p critic/wtb/abl236/critic/scripts && cp critic/scripts/c92_frontPresence.ts critic/wtb/abl236/critic/scripts/
cd critic/wtb/abl236 && npx tsx critic/scripts/c92_frontPresence.ts none 1938 1940-04-01,1942-07-01,1943-07-01,1944-01-15,1944-07-01 > ../../c92_fpb_abl236.log 2>&1
