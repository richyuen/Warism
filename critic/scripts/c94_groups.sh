#!/bin/bash
# Critic run 94: the page lanes in groups (memory, browsers). (c94_lanes.sh was this driver once; on Windows it is the same
# file as c94_laneS.sh, which ran the driver again: so the stability lane is c94_laneStab.sh and this driver c94_groups.sh.)
# Run so: first M C V D (done), then N T Stab W, then run 90's named cases X A L E B. Usage: bash c94_groups.sh <lane>...
cd /c/Git/Warism
for L in "$@"; do [ -f critic/c94_stop.flag ] && break; (bash critic/scripts/c94_lane$L.sh > critic/c94_lane$L.out 2>&1) & done; wait
