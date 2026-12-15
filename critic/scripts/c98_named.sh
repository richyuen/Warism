#!/bin/bash
# Critic run 98: run 97's named cases not in c98_new.sh: R96-N6 (30041/3517 slowClick), R97-N6 (97105 two setups, 97109 farPort), R97-B2's headless
# arm on its own seed (resultAbuse 97701), the title battle at 852 x 393, the ended screen 97429, the sea meet 97415; then, once the replay's starts
# are in the build, the God panel on the replay (R95-N1's case) and the replay monkey.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5298 NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
mkdir -p critic/c98_li
(npx tsx tools/diag/landingInvariants.ts 30041 3517 120 30041 30,90 1 > critic/c98_li/named_30041_3517_g1_od-.log 2>&1; echo "li 30041 $?"
 npx tsx tools/diag/landingInvariants.ts 97105 3517 120 97105 30,90 2 > critic/c98_li/named_97105_a.log 2>&1; echo "li 97105a $?"
 npx tsx tools/diag/landingInvariants.ts 97105 3517 120 97105 30 2 8 > critic/c98_li/named_97105_b.log 2>&1; echo "li 97105b $?"
 npx tsx tools/diag/landingInvariants.ts 97109 3517 120 97109 30,90 1 > critic/c98_li/named_97109.log 2>&1; echo "li 97109 $?") &
(npx tsx critic/scripts/c98_resultAbuse.ts 97701 730 7 4 > critic/c98_abuse_97701.log 2>&1; echo "abuse 97701 $?") &
(timeout 600 node critic/scripts/c98_titleBattle.mjs 852 393 touch forest armour both > critic/c98_titleBattle.852_393.log 2>&1; echo "tb $?"
 timeout 600 node critic/scripts/c98_ended.mjs 97429 852 393 touch menu > critic/c98_ended.97429.log 2>&1; echo "ended $?"
 timeout 600 node critic/scripts/c98_seaMeet.mjs 97415 852 393 touch 4 > critic/c98_seaMeet.97415_852_393_touch_4.log 2>&1; echo "seaMeet $?"
 until [ -f critic/c98_starts.done ]; do sleep 10; done
 QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' timeout 600 node critic/scripts/c95_godPanel.mjs 734 343 rep > critic/c98_godPanel_rep734.log 2>&1; echo "godPanel $?"
 QS='?scenario=1938h&year=1944&mode=replay&heroes=on' TAGM=r44_ timeout 600 node critic/scripts/c95_monkeyUrl.mjs 98821 200 2560 1305 > critic/c98_mk_r44.log 2>&1; echo "mk r44 $?") &
wait; echo done > critic/c98_named.done
