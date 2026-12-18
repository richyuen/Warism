#!/bin/bash
# Critic run 101: the batch's new features by the new probes: the strip and a finger's modes (R398, R399) at the four phone sizes, land and sea;
# the clouds (R396, R397): left, Escape and taps, the phone turned, pressed and left five times.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-600} node critic/scripts/$s.mjs "$@" > critic/c101_${s#c101_}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $? $(date +%T)"; }
n c101_strip 734 343 land; n c101_strip 393 659 land; n c101_strip 393 852 land; n c101_strip 852 393 land
n c101_strip 734 343 sea; n c101_strip 393 659 sea; n c101_strip 852 393 sea
n c101_clouds 101501 393 852 touch JAP 20 leave; n c101_clouds 101503 2560 1305 desk JAP 20 leave; n c101_clouds 101505 734 343 touch JAP 20 escape
n c101_clouds 101507 2560 1305 desk JAP 20 escape; n c101_clouds 101509 393 852 touch JAP 20 rotate; n c101_clouds 101511 852 393 touch JAP 20 twice; n c101_clouds 101513 2560 1305 desk JAP 20 twice
echo EDONE
