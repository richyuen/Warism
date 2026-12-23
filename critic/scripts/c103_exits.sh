#!/bin/bash
# Critic run 103: the three ways out of the lone Maus's standstill (c103_stuckHero with EXIT) at 393 x 659, and End battle at 734 x 343.
cd /c/Git/Warism; node node_modules/vite/bin/vite.js preview --outDir critic/c103_dist --port 5299 --strictPort --host 127.0.0.1 > critic/c103_srv.log 2>&1 & P=$!
sleep 4; export BASE=http://127.0.0.1:5299 NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs KIND=hero
EXIT=end node critic/scripts/c103_stuckHero.mjs 101421 393 659 touch GER 50 > critic/c103_exit_end.log 2>&1 &  A=$!
EXIT=leave node critic/scripts/c103_stuckHero.mjs 101421 393 659 touch GER 50 > critic/c103_exit_leave.log 2>&1; wait $A
EXIT=auto node critic/scripts/c103_stuckHero.mjs 101421 393 659 touch GER 50 > critic/c103_exit_auto.log 2>&1 & A=$!
EXIT=end node critic/scripts/c103_stuckHero.mjs 101421 734 343 touch GER 50 > critic/c103_exit_end734.log 2>&1; wait $A
kill $P; echo EXITSDONE
