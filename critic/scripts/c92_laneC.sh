#!/bin/bash
# Critic run 92 (copy of run 90's) (copy of run 89's), lane C: God Mode (the rotation) and diplomacy and stability on the page (touched by src/sim): run 85's
# probes on new seeds 89xxx at the supported sizes (2560 x 1305 by VW, VH; the phones where a probe takes W H).
. /c/Git/Warism/critic/scripts/c92_r.sh
export VW=2560 VH=1305
r a_god_nuke 92917
r q_god_tools 92919
r undo2 92211
r fw2_forcewar 92935
r h_god
r h_godtab 393 852 god-world-ai
r h_godtab 393 659 god-world-ai
r h_godtab 852 393 god-world-ai
r peacebtn 92217 GER POL 40 5 852 393
r peacebtn 92217 GER POL 40 5 2560 1305
r manywars 92219 GER POL,CZE,FRA,ENG,SOV,BEL,HOL,DEN,NOR,SWE 393 852
r rg_relations 92929 365 2560 1305 desk '&heroes=on'
r rg_relations 92931 730 393 852 phone ''
r saveload_page 92937 200
r x_continue 92415 40 GER 60
r x_few 89403 3 3
r x_few 92403 3 3
r joinseen 92427 GER 120
r histgrep 92309 FRA 540 joined
r warsof 92309 FRA 540
unset VW VH
r a_god_nuke 92927
r q_god_tools 92923
r undo2 92213
r fw2_forcewar 92939
# The replay's starts rebuilt on HEAD's sim (c92_starts.sh) are needed by these.
until [ -f critic/c92_starts.done ]; do sleep 20; done
r godpeace 1942 JAP 'United States'
r god42 1942 92542 replay
r takescore 1942 GER 240
echo done > /c/Git/Warism/critic/c92_laneC.done
