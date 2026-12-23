#!/bin/bash
# Critic run 102: lane E: the dioramas' sea page at the five sizes (lane B's loop lost its size), then God Mode on the map at 393 x 852 and 852 x 393.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
for z in "393 659 touch" "734 343 touch" "393 852 touch" "852 393 touch" "2560 1305 desk"; do timeout 400 node critic/scripts/c102_dioGod.mjs $z sea > "critic/c102_dioGod.$(echo $z | tr ' ' '_')_sea.log" 2>&1; echo "$z $?"; done
for z in "393 852 touch" "852 393 touch"; do timeout 600 node critic/scripts/c102_god.mjs 102503 $z > "critic/c102_god.$(echo $z | tr ' ' '_').log" 2>&1; echo "god $z $?"; done
echo EDONE
