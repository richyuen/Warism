#!/bin/bash
# Critic run 94: code copies of other commits by `git archive` into critic/wtb/<commit> (no worktree; node resolves the packages from the
# repo's own node_modules above it), with this run's and run 93's probes beside them.
# Usage: bash critic/scripts/c94_mkwtb.sh <commit>...
cd /c/Git/Warism
for c in "$@"; do
  if [ ! -d critic/wtb/$c/src ]; then mkdir -p critic/wtb/$c && git archive $c src data public/data/earth public/data/scenarios tools tests/helpers tests/unit package.json tsconfig.json tsconfig.base.json | tar -x -C critic/wtb/$c; fi
  mkdir -p critic/wtb/$c/critic/scripts && cp critic/scripts/c93_*.ts critic/scripts/c94_*.ts critic/wtb/$c/critic/scripts/
done
