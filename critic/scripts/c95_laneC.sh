#!/bin/bash
# Critic run 95 (copy of run 89's), lane C: God Mode (the rotation) and diplomacy and stability on the page (touched by src/sim): run 85's
# probes on new seeds 89xxx at the supported sizes (2560 x 1305 by VW, VH; the phones where a probe takes W H).
. /c/Git/Warism/critic/scripts/c95_r.sh
export VW=2560 VH=1305
r a_god_nuke 95917
r fw2_forcewar 95935
r peacebtn 95217 GER POL 40 5 852 393
r peacebtn 95217 GER POL 40 5 2560 1305
r manywars 95219 GER POL,CZE,FRA,ENG,SOV,BEL,HOL,DEN,NOR,SWE 393 852
r rg_relations 95929 365 2560 1305 desk '&heroes=on'
r rg_relations 95931 730 393 852 phone ''
r saveload_page 95937 200
r x_continue 95415 40 GER 60
r x_few 89403 3 3
r x_few 95403 3 3
r joinseen 95427 GER 120
r histgrep 95309 FRA 540 joined
r warsof 95309 FRA 540
unset VW VH
r a_god_nuke 95927
r fw2_forcewar 95939
# The replay's starts rebuilt on HEAD's sim (c95_starts.sh) are needed by these.
until [ -f critic/c95_starts.done ]; do sleep 20; done
echo done > /c/Git/Warism/critic/c95_laneC.done
