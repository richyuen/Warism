#!/bin/bash
# Critic run 98: four more desk monkeys (c98_monkey: warnings and workers kept) after the first one's frozen end (98803), the same seed among them.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5298 NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs EXTRA='&heroes=on' DPR=1
for s in 98803 98805 98807 98809; do (timeout 600 node critic/scripts/c98_monkey.mjs $s 240 2560 1305 > critic/c98_mk2_$s.log 2>&1) & done
wait; echo done > critic/c98_mk2.done
