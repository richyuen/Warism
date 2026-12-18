#!/bin/bash
# Critic run 101: after lane E: the sea's strip again with the sea's own ids (sea-quick-all, sea-select: the first runs asked for the land's).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-600} node critic/scripts/$s.mjs "$@" > critic/c101_${s#c101_}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $? $(date +%T)"; }
until grep -q EDONE critic/c101_E.out; do sleep 5; done
n c101_strip 734 343 sea; n c101_strip 393 659 sea; n c101_strip 852 393 sea; n c101_strip 393 852 sea
echo E2DONE
