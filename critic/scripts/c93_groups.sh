#!/bin/bash
# Critic run 93: the page lanes in groups (memory, browsers). (c93_lanes.sh was this driver once; on Windows it is the same
# file as c93_laneS.sh, which ran the driver again: so the stability lane is c93_laneStab.sh and this driver c93_groups.sh.)
# Run so: first M C V D (done), then N T Stab W, then run 90's named cases X A L E B. Usage: bash c93_groups.sh <lane>...
cd /c/Git/Warism
for L in "$@"; do [ -f critic/c93_stop.flag ] && break; (bash critic/scripts/c93_lane$L.sh > critic/c93_lane$L.out 2>&1) & done; wait
