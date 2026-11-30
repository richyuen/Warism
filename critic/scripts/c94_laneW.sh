#!/bin/bash
# Critic run 94, lane W: emergentDynamics on the page: a 12-year watch at 2560 x 1305 on a new seed, heroes on (the game's default).
. /c/Git/Warism/critic/scripts/c94_r.sh
VW=2560 VH=1305 TO=3600 r long_watch2 94945 12 '&heroes=on' hon
echo done > /c/Git/Warism/critic/c94_laneW.done
