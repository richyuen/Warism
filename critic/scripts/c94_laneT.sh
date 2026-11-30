#!/bin/bash
# Critic run 94 (copy of run 89's), lane T: tanks, aircraft and the AI's nukes on the page (touched by src/sim; last fresh in run 85): run
# 85's probes on new seeds 89xxx, heroes on as from the title, at 2560 x 1305 (VW, VH read by c85_lib's launch).
. /c/Git/Warism/critic/scripts/c94_r.sh
export EXTRA='&heroes=on' VW=2560 VH=1305
rp() { EXTRA_SAVE=$EXTRA; export EXTRA=; r "$@"; export EXTRA=$EXTRA_SAVE; }
r k_breakthrough 94979
r kwhist 94951
rp c_battle 7781
r c_battle 94915
r kw_breakthrough 94923
r pl_planes 94925 GER POL 5496
r w_wing 94927
r hero 94425 300 hon
r hero 94427 300 hphone 393 852
r heropanel 94929
waitfile critic/c94_seed7019_save.log
waitfile critic/c94_seed32019_save.log
rp an_ainuke 7019 critic/c94_seed7019_y20.bin 7019y20 2 400
rp an_ainuke 32019 critic/c94_seed32019_y20.bin 32019y20 2 400
waitfile critic/c94_seed94511_save.log
rp an_ainuke 94511 critic/c94_seed94511_y13.bin 94511y13 2 400
rp an_ainuke 64511 critic/c79_seed64511_y13.bin 64511y13 2 400
echo done > /c/Git/Warism/critic/c94_laneT.done
