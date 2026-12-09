#!/bin/sh
# Critic run 96: the frames with the sound playing against the same world silent, alone on the quiet machine right after the performance chain.
cd /c/Git/Warism
export BASE=http://127.0.0.1:5296
node critic/scripts/c96_musicFps.mjs 96947 200 60 a > critic/c96_mf_a.log 2>&1; echo "musicFps $? $(date +%T)" >> critic/c96_pf.status
# The tick of seed 99 again: the chain's first reading began while a probe of mine was still ending (some 20 s of its first year).
npm run sim -- --scenario 1938 --seed 99 --years 5 --affinity 0xFFFF > critic/c96_tick99b.log 2>&1; echo "tick again $? $(date +%T)" >> critic/c96_pf.status
