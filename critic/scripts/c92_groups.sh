#!/bin/bash
# Critic run 92: the page lanes in groups (memory, browsers). (c92_lanes.sh was this driver once; on Windows it is the same
# file as c92_laneS.sh, which ran the driver again: so the stability lane is c92_laneStab.sh and this driver c92_groups.sh.)
# Run so: first M C V D (done), then N T Stab W, then run 90's named cases X A L E B. Usage: bash c92_groups.sh <lane>...
cd /c/Git/Warism
for L in "$@"; do [ -f critic/c92_stop.flag ] && break; (bash critic/scripts/c92_lane$L.sh > critic/c92_lane$L.out 2>&1) & done; wait
