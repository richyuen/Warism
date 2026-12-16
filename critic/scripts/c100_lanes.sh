#!/bin/bash
# Critic run 100: the page lanes on HEAD's build (critic/c100_dist on 5299, forced onto the RTX). Run 99's named page cases on their seeds and
# new ones (the diorama redesigned on a phone: R349, R361, R370, R374); the walk, the zoom tiers, the monkeys (every run), God Mode, the stats,
# the editor (every dimension but performance is touched this run). Four streams; logs critic/c100_<probe>.<args>.log.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/$s.mjs "$@" > critic/c100_${s}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $? $(date +%T)"; }
until curl -s -o /dev/null http://127.0.0.1:5299/; do sleep 3; done
# A: the diorama, land (R97-N1, R98-N1, R99-N1 and the redesign)
(n c99_fight 97405 734 343 touch JAP 25; n c99_fight 99407 852 393 touch CHI 20; n c99_hintTap 852 393 land; n c99_hintTap 393 659 land; n c99_hintTap 734 343 land
 n c99_hintCost 734 343 land; n c99_hintCost 852 393 land; AGAIN=2 n c99_fight 97403 393 852 touch JAP 20; n c99_fight 100403 393 659 touch JAP 20
 n c99_fight 100407 852 393 touch CHI 20; AGAIN=2 n c99_fight 97401 2560 1305 desk JAP 20; n c99_fight 97409 2560 1305 desk NSP 30; n c99_fight 100401 2560 1305 desk GER 30
 n c99_ended 97425 734 343 touch restart; n c99_lapseRace 2560 1305) > critic/c100_A.out 2>&1 &
# B: the diorama, sea; the hint at sea; then the zoom tiers and the heroes (mapVisuals, semanticZoom)
(n c99_seaMeet 97411 2560 1305 desk 4; n c99_seaMeet 97413 393 852 touch 4; n c99_seaMeet 97417 734 343 touch 4; n c99_seaMeet 100415 852 393 touch 4
 n c99_hintTap 852 393 sea; n c99_hintTap 393 852 sea; n c99_hintCost 734 343 sea; n c99_seaTouch 393 852 touch; n c99_seaTouch 852 393 touch; n c99_seaWater 734 343
 n c96_zoomTiers 100301 60 2560 1305; DPR=3 TOUCH=1 n c96_zoomTiers 100303 60 393 852; DPR=3 TOUCH=1 n c96_zoomTiers 100305 200 852 393; n c96_heroShots 96341 2560 1305 desk 20) > critic/c100_B.out 2>&1 &
# C: the page-error monkeys at the five sizes and a random world; then the walk and the cue
(export EXTRA='&heroes=on'; TO=600 DPR=1 n c85_monkey 100803 240 2560 1305; TO=600 DPR=3 n c85_monkey 100811 200 393 852 touch; TO=600 DPR=3 n c85_monkey 100817 180 734 343 touch
 TO=600 DPR=3 n c85_monkey 100813 200 393 659 touch; TO=600 DPR=3 n c85_monkey 100815 200 852 393 touch
 QS='?scenario=random&seed=100825&nations=20&heroes=on' TAGM=rnd_ TO=600 n c95_monkeyUrl 100825 150 852 393 touch
 n c96_uiWalk 2560 1305 desk a; n c96_uiWalk 734 343 touch a; n c96_uiWalk 852 393 touch a; n c96_uiWalk 393 659 touch a; n c96_cueUnder 852 393 touch BRA; n c96_cueUnder 734 343 touch BRA) > critic/c100_C.out 2>&1 &
# D: the editor, God Mode, the play features; the stats and the replay once its starts are in the build
(n c99_editor 2560 1305 desk 100901; n c99_editor 393 852 touch 100903; n c99_editor 734 343 touch 100905; n c99_editorPan 393 852 100911; n c99_editCapital 100921
 n c95_godToggle 393 659 touch; n c96_setDown 100331 2560 1305 desk ENG GER SWE; n c96_setDown 100333 393 852 touch JAP CHI USA; n c96_feat 100301 2560 1305 desk GER POL 10; n c96_feat 100303 393 852 touch JAP CHI 10
 n c96_touchMenu 100351 393 852 GER POL
 until grep -q "starts in dist" critic/c100_long.status 2>/dev/null; do sleep 10; done
 for wh in "734 343 touch" "393 852 touch" "2560 1305"; do n c94_chartOver $wh; done; n c94_statsPhone 734 343
 QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' n c95_godPanel 734 343 rep
 QS='?scenario=1938h&year=1944&mode=replay&heroes=on' TAGM=r44_ TO=600 n c95_monkeyUrl 100821 200 2560 1305) > critic/c100_D.out 2>&1 &
wait
echo done > critic/c100_lanes.done
