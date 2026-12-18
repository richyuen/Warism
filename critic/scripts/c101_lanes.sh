#!/bin/bash
# Critic run 101: the page lanes on HEAD's build (critic/c101_dist on 5299, forced onto the RTX). Run 100's named page cases on their seeds and
# new ones; the batch's features (R393 to R404: the folded panel, the dive, the clouds, the opening, the strip, the finger's modes); the walk,
# the zoom tiers, the monkeys (every run), God Mode, the stats, the editor. Four streams; logs critic/c101_<probe>.<args>.log.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/$s.mjs "$@" > critic/c101_${s}.$(echo "$*" | tr ' ' '_')${SUF}.log 2>&1; echo "   exit $? $(date +%T)"; }
until curl -s -o /dev/null http://127.0.0.1:5299/; do sleep 3; done
# A: the diorama from the game, land
(n c101_fight 97405 734 343 touch JAP 25; n c101_fight 99407 852 393 touch CHI 20; n c101_fight 97401 2560 1305 desk JAP 20
 KIND=armour SUF=_armour n c101_fight 101401 2560 1305 desk GER 40; n c101_fight 101403 393 659 touch JAP 20; KIND=armour SUF=_armour n c101_fight 101405 393 852 touch GER 40
 n c100_overPress 97409 2560 1305 desk NSP 30; n c100_drawer 734 343 land; n c100_drawer 852 393 land; n c100_drawer 393 852 land
 n c100_earlyTap 2560 1305 desk land; n c99_hintTap 734 343 land; n c99_ended 97425 734 343 touch restart; n c99_lapseRace 2560 1305) > critic/c101_A.out 2>&1 &
# B: the diorama, sea; then the zoom tiers and the heroes (mapVisuals, semanticZoom)
(n c100_seaMeet 97413 393 852 touch 4; n c100_seaMeet 97417 734 343 touch 4; n c99_seaMeet 97411 2560 1305 desk 4; n c100_seaMeet 101415 852 393 touch 4
 n c100_drawer 852 393 sea; n c100_drawer 393 659 sea
 n c96_zoomTiers 101301 60 2560 1305; DPR=3 TOUCH=1 n c96_zoomTiers 101303 60 393 852; DPR=3 TOUCH=1 n c96_zoomTiers 101305 120 734 343; n c96_heroShots 96341 2560 1305 desk 20) > critic/c101_B.out 2>&1 &
# C: the page-error monkeys at the five sizes and a random world; then the walk and the cue
(export EXTRA='&heroes=on'; TO=600 DPR=1 n c85_monkey 101803 240 2560 1305; TO=600 DPR=3 n c85_monkey 101811 200 393 852 touch; TO=600 DPR=3 n c85_monkey 101817 180 734 343 touch
 TO=600 DPR=3 n c85_monkey 101813 200 393 659 touch; TO=600 DPR=3 n c85_monkey 101815 200 852 393 touch
 QS='?scenario=random&seed=101825&nations=20&heroes=on' TAGM=rnd_ TO=600 n c95_monkeyUrl 101825 150 852 393 touch
 n c96_uiWalk 2560 1305 desk a; n c96_uiWalk 734 343 touch a; n c96_uiWalk 852 393 touch a; n c96_uiWalk 393 659 touch a; n c96_cueUnder 852 393 touch BRA; n c96_cueUnder 734 343 touch BRA) > critic/c101_C.out 2>&1 &
# D: the editor, God Mode, the play features; the stats and the replay (run 100's yearly starts: the sim's diff is empty)
(n c99_editor 2560 1305 desk 101901; n c99_editor 393 852 touch 101903; n c99_editor 734 343 touch 101905; n c99_editorPan 393 852 101911
 n c95_godToggle 393 659 touch; n c96_setDown 101331 2560 1305 desk ENG GER SWE; n c96_setDown 101333 393 852 touch JAP CHI USA; n c96_feat 101301 2560 1305 desk GER POL 10; n c96_feat 101303 393 852 touch JAP CHI 10
 n c96_touchMenu 101351 393 852 GER POL
 for wh in "734 343 touch" "393 852 touch" "2560 1305"; do n c94_chartOver $wh; done; n c94_statsPhone 734 343
 QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' n c95_godPanel 734 343 rep
 QS='?scenario=1938h&year=1944&mode=replay&heroes=on' TAGM=r44_ TO=600 n c95_monkeyUrl 101821 200 2560 1305) > critic/c101_D.out 2>&1 &
wait
echo done > critic/c101_lanes.done
