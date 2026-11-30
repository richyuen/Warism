#!/bin/bash
# Critic run 94, lane K: the kept cases of run 93 (heroPop 85905, the opened legend over the news on a phone on its side).
. /c/Git/Warism/critic/scripts/c94_r.sh
for c in "85905 300" "56901 400" "57905 200"; do r heroPop $c head; done
MODES=political,seaControl,airControl,fallout,puppets p lo c87_legendOpen 84901 400
echo done > /c/Git/Warism/critic/c94_laneK.done
