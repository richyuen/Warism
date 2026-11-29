#!/bin/bash
# Critic run 92 (copy of run 90's) (copy of run 89's), lane T: tanks, aircraft and the AI's nukes on the page (touched by src/sim; last fresh in run 85): run
# 85's probes on new seeds 89xxx, heroes on as from the title, at 2560 x 1305 (VW, VH read by c85_lib's launch).
. /c/Git/Warism/critic/scripts/c92_r.sh
export EXTRA='&heroes=on' VW=2560 VH=1305
rp() { EXTRA_SAVE=$EXTRA; export EXTRA=; r "$@"; export EXTRA=$EXTRA_SAVE; }
r k_breakthrough 92979
r kwhist 92951
rp c_battle 7781
r c_battle 92915
r kw_breakthrough 92923
r pl_planes 92925 GER POL 5492
r w_wing 92927
r hero 92425 300 hon
r hero 92427 300 hphone 393 852
r heropanel 92929
waitfile critic/c92_seed7019_save.log
waitfile critic/c92_seed32019_save.log
rp an_ainuke 7019 critic/c92_seed7019_y20.bin 7019y20 2 400
rp an_ainuke 32019 critic/c92_seed32019_y20.bin 32019y20 2 400
waitfile critic/c92_seed92511_save.log
rp an_ainuke 92511 critic/c92_seed92511_y13.bin 92511y13 2 400
rp an_ainuke 64511 critic/c79_seed64511_y13.bin 64511y13 2 400
echo done > /c/Git/Warism/critic/c92_laneT.done
