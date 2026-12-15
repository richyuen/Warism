#!/bin/bash
# Critic run 98: the page lanes besides the blocking cases (c98_new.sh): G1 the look and the zoom tiers (mapVisuals, semanticZoom: the rotation)
# and R96-N4's Maus; G2 the walk through the screens at the five sizes (uiUxPolish) and the title; G3 the page-error monkeys (every run) at the five
# sizes, the replay and a random world; G4 God Mode, the play features, the statistics at phone sizes. On 5298, forced onto the RTX.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5298; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/$s.mjs "$@" > critic/c98_${s}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $? $(date +%T)"; }
until curl -s -o /dev/null http://127.0.0.1:5298/; do sleep 3; done
(n c96_zoomTiers 98301 60 2560 1305; DPR=3 TOUCH=1 n c96_zoomTiers 98303 60 393 852; n c96_heroShots 96341 2560 1305 desk 20; n c96_heroShots 98341 2560 1305 desk 30; DPR=3 TOUCH=1 n c96_zoomTiers 98305 200 852 393) > critic/c98_G1.out 2>&1 &
(n c96_uiWalk 2560 1305 desk a; n c96_uiWalk 393 659 touch a; n c96_uiWalk 734 343 touch a; n c96_uiWalk 852 393 touch a; n c96_uiWalk 393 852 touch a
 n c96_cueUnder 852 393 touch BRA; n c96_title 2560 1305 desk none; n c96_title 734 343 touch none) > critic/c98_G2.out 2>&1 &
(export EXTRA='&heroes=on'; TO=600 DPR=1 n c85_monkey 98803 240 2560 1305; TO=600 DPR=3 n c85_monkey 98811 200 393 852 touch; TO=600 DPR=3 n c85_monkey 98817 180 734 343 touch
 TO=600 DPR=3 n c85_monkey 98813 200 393 659 touch; TO=600 DPR=3 n c85_monkey 98815 200 852 393 touch
 QS='?scenario=1938h&year=1944&mode=replay&heroes=on' TAGM=r44_ TO=600 n c95_monkeyUrl 98821 200 2560 1305
 QS='?scenario=random&seed=98825&nations=20&heroes=on' TAGM=rnd_ TO=600 n c95_monkeyUrl 98825 150 852 393 touch) > critic/c98_G3.out 2>&1 &
(QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' n c95_godPanel 734 343 rep; n c95_godToggle 393 659 touch; n c96_setDown 98331 2560 1305 desk ENG GER SWE
 n c96_setDown 98333 393 852 touch JAP CHI USA; n c96_feat 98301 2560 1305 desk GER POL 10; n c96_feat 98303 393 852 touch JAP CHI 10
 for wh in "734 343 touch" "393 852 touch" "2560 1305"; do n c94_chartOver $wh; done; n c94_statsPhone 734 343; n c96_touchMenu 98351 393 852 GER POL) > critic/c98_G4.out 2>&1 &
wait
echo done > critic/c98_lanes.done
