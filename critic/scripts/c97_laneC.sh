#!/bin/bash
# Critic run 97 (copy of run 89's), lane C: God Mode (the rotation) and diplomacy and stability on the page (touched by src/sim): run 85's
# probes on new seeds 89xxx at the supported sizes (2560 x 1305 by VW, VH; the phones where a probe takes W H).
. /c/Git/Warism/critic/scripts/c97_r.sh
export VW=2560 VH=1305
r a_god_nuke 97917
r q_god_tools 97919
r undo2 97211
r fw2_forcewar 97935
r h_god
r h_godtab 393 852 god-world-ai
r h_godtab 393 659 god-world-ai
r h_godtab 852 393 god-world-ai
r peacebtn 97217 GER POL 40 5 852 393
r peacebtn 97217 GER POL 40 5 2560 1305
r manywars 97219 GER POL,CZE,FRA,ENG,SOV,BEL,HOL,DEN,NOR,SWE 393 852
r rg_relations 97929 365 2560 1305 desk '&heroes=on'
r rg_relations 97931 730 393 852 phone ''
r saveload_page 97937 200
r x_continue 97415 40 GER 60
r x_few 89403 3 3
r x_few 97403 3 3
r joinseen 97427 GER 120
r histgrep 97309 FRA 540 joined
r warsof 97309 FRA 540
unset VW VH
r a_god_nuke 97927
r q_god_tools 97923
r undo2 97213
r fw2_forcewar 97939
# The replay's starts rebuilt on HEAD's sim (c94_starts.sh) are needed by these.
until [ -f critic/c97_starts.done ]; do sleep 20; done
r godpeace 1942 JAP 'United States'
r god42 1942 97542 replay
r takescore 1942 GER 240
echo done > /c/Git/Warism/critic/c97_laneC.done
