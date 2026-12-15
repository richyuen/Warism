#!/bin/sh
# Critic run 97: the frames with the sound playing against the same world silent, alone on the quiet machine right after the performance chain.
cd /c/Git/Warism
export BASE=http://127.0.0.1:5297
# The probes draw on the RTX 3070, not the Intel adapter (c97_gpu.mjs); the headless ticks run without the preload.
export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
node critic/scripts/c96_musicFps.mjs 96947 200 60 a > critic/c97_mf_a.log 2>&1; echo "musicFps $? $(date +%T)" >> critic/c97_pf.status
