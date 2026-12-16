#!/bin/bash
# Critic run 99: run 98's named page cases not in c99_lanes.sh: R98-N3 (the desk monkey 98803, c99_monkey = c98_monkey renamed), R96-N4 (the
# classic Maus, c96_heroShots 96341), the old scenario files (c96_os3_scen: run 10's file and this run's export).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299 NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
(EXTRA='&heroes=on' DPR=1 timeout 600 node critic/scripts/c99_monkey.mjs 98803 240 2560 1305 > critic/c99_mk_98803.log 2>&1; echo "mk 98803 $?") &
(timeout 900 node critic/scripts/c96_heroShots.mjs 96341 2560 1305 desk 20 > critic/c99_heroShots_96341.log 2>&1; echo "hero $?"
 timeout 600 node critic/scripts/c96_os3_scen.mjs critic/c10_critic_standoff.warsim-scenario c10 > critic/c99_os3_c10.log 2>&1; echo "os3 c10 $?"
 timeout 600 node critic/scripts/c96_os3_scen.mjs critic/c99_edited.warism-scenario c99 > critic/c99_os3_c99.log 2>&1; echo "os3 c99 $?") &
wait
