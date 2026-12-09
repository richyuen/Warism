#!/bin/bash
# Critic run 96, lane U (uiUxPolish, the rotation): the new walk (c95_uiWalk) at the five supported sizes on a 1938 game, on the replay of 1944 and on a random world; R94-N4's cases.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5296
u() { echo "== $* $(date +%T)"; timeout 900 node critic/scripts/c96_uiWalk.mjs "$@" > critic/c96_ui_$4_$1x$2.log 2>&1; echo "   exit $?"; }
(u 393 659 touch a; u 734 343 touch a; QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' u 393 852 touch rep 1 20; QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' u 734 343 touch rep 1 20) &
(u 2560 1305 desk a; u 852 393 touch a; u 393 852 touch a; QS='?scenario=random&seed=96963&nations=20&paused=1' u 2560 1305 desk rnd 1 60; QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' u 2560 1305 desk rep 1 20) &
wait
for wh in "734 343 touch" "852 393 touch" "393 659 touch" "393 852 touch" "2560 1305"; do node critic/scripts/c94_chartOver.mjs $wh; done > critic/c96_chartOver.log 2>&1
for wh in "734 343" "393 659"; do node critic/scripts/c94_statsPhone.mjs $wh; done > critic/c96_statsPhone.log 2>&1

# Run 95's named cases: R95-N1 (the panel under God Mode on the replay at 734 x 343), R95-N3 (the bar's buttons on a phone), the mode button.
QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' node critic/scripts/c95_godPanel.mjs 734 343 rep > critic/c96_godPanel_rep734.log 2>&1
QS='?scenario=1938&seed=96965&paused=1&heroes=on' node critic/scripts/c95_godPanel.mjs 734 343 free > critic/c96_godPanel_free734.log 2>&1
QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' node critic/scripts/c95_godPanel.mjs 852 393 rep852 > critic/c96_godPanel_rep852.log 2>&1
node critic/scripts/c95_godToggle.mjs 393 659 touch > critic/c96_godToggle_393.log 2>&1
node critic/scripts/c95_godToggle.mjs 2560 1305 > critic/c96_godToggle_2560.log 2>&1
node critic/scripts/c95_modeTap.mjs 393 852 touch > critic/c96_modeTap_393.log 2>&1
node critic/scripts/c95_modeTap.mjs 2560 1305 > critic/c96_modeTap_2560.log 2>&1
echo done2 >> critic/c96_laneU.done
