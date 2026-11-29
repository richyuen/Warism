#!/bin/bash
# Critic run 92: the Eastern Front's presence (c92_frontPresence.ts) at commits of Batch 61, the replay's own seed from
# 1 January 1938 on each, at noon of five dates. Sources by `git archive` into critic/wtb/<commit> (no worktree; node
# resolves the packages from the repo's own node_modules above it). P at once.
# Usage: [P=4] bash critic/scripts/c92_bisect.sh <commit>...
cd /c/Git/Warism
DATES=1940-04-01,1942-07-01,1943-07-01,1944-01-15,1944-07-01
for c in "$@"; do
  if [ ! -d critic/wtb/$c/src ]; then mkdir -p critic/wtb/$c && git archive $c src data public/data/earth tools tests/helpers package.json tsconfig.json tsconfig.base.json | tar -x -C critic/wtb/$c; fi
  mkdir -p critic/wtb/$c/critic/scripts && cp critic/scripts/c92_frontPresence.ts critic/wtb/$c/critic/scripts/
done
printf '%s\n' "$@" | xargs -P ${P:-4} -I{} sh -c 'cd /c/Git/Warism/critic/wtb/{} && npx tsx critic/scripts/c92_frontPresence.ts none 1938 '$DATES' > ../../c92_fpb_{}.log 2>&1'
echo done > critic/c92_bisect.done
