#!/bin/bash
# Critic run 101: after every other job, alone: the opening and the taps at 852 x 393 (c101_open), the strip with the pick emptied before Select
# (sea 734 x 343, sea 393 x 659, land 393 x 659), and the press in a running game on a phone (c101_runPress), for the seconds a quiet machine gives.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
timeout 170 node critic/scripts/c101_open.mjs 99407 852 393 touch CHI 20 > critic/c101_open.99407.log 2>&1; echo "open $?"
timeout 120 node critic/scripts/c101_strip.mjs 734 343 sea > critic/c101_strip.734_343_sea_b.log 2>&1; echo "strip $?"
timeout 120 node critic/scripts/c101_strip.mjs 393 659 sea > critic/c101_strip.393_659_sea_b.log 2>&1; echo "strip $?"
timeout 120 node critic/scripts/c101_strip.mjs 393 659 land > critic/c101_strip.393_659_land_b.log 2>&1; echo "strip $?"
timeout 300 node critic/scripts/c101_runPress.mjs 101535 393 852 touch CHI 20 6 1 300 > critic/c101_runPress.101535.log 2>&1; echo "runPress $?"
timeout 300 node critic/scripts/c101_runPress.mjs 101537 2560 1305 desk JAP 20 6 1 300 > critic/c101_runPress.101537.log 2>&1; echo "runPress $?"
echo QUIETDONE
