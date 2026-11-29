#!/bin/bash
# Critic run 92: run 90's named cases (lanes X A L E B) once lanes N, T, W, Stab and R have ended.
cd /c/Git/Warism
until [ -f critic/c92_laneN.done ] && [ -f critic/c92_laneT.done ] && [ -f critic/c92_laneW.done ] && [ -f critic/c92_laneStab.done ] && [ -f critic/c92_laneR.done ]; do sleep 20; done
bash critic/scripts/c92_groups.sh X A L E B
echo LANESDONE > critic/c92_lanes.status
