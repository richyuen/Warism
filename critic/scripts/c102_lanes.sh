#!/bin/bash
# Critic run 102: the page lanes on HEAD's build (critic/c102_dist on 5299, forced onto the RTX; More's drawer opened by c102_gpu.mjs). Run 101's named page
# cases on their seeds and new ones; the batch's features (the pancake, the Halve, the dioramas' God Mode, the title's sea battle). Logs critic/c102_<probe>.<args>.log.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/$s.mjs "$@" > critic/c102_${s#c102_}.$(echo "$*" | tr ' ' '_')${SUF}.log 2>&1; echo "   exit $? $(date +%T)"; }
# A: the diorama from the game, land; with God Mode; armour; the named page cases of run 101
(n c102_fight 97405 734 343 touch JAP 25; n c102_fight 99407 852 393 touch CHI 20; n c102_fight 101403 393 659 touch JAP 20; n c102_fight 101405 393 852 touch GER 40
 KIND=armour SUF=_armour n c102_fight 102401 2560 1305 desk GER 40; n c102_fight 97401 2560 1305 desk JAP 20
 GOD=1 SUF=_god n c102_fight 102403 2560 1305 desk JAP 20; GOD=1 SUF=_god n c102_fight 102405 393 659 touch JAP 20; GOD=1 SUF=_god n c102_fight 102407 734 343 touch CHI 20
 n c100_overPress 97409 2560 1305 desk NSP 30; n c100_drawer 734 343 land; n c100_drawer 393 852 land; n c100_earlyTap 2560 1305 desk land
 n c99_hintTap 734 343 land; n c99_ended 97425 734 343 touch restart; n c99_lapseRace 2560 1305
 n c101_clouds 101511 852 393 touch JAP 20 again; n c101_clouds 101513 2560 1305 desk JAP 20 again; n c101_clouds 101507 2560 1305 desk JAP 20 escape; n c101_clouds 101509 393 852 touch JAP 20 rotate) > critic/c102_A.out 2>&1 &
# B: the diorama, sea; the dioramas' pages and God Mode by a finger; the zoom tiers and the heroes
(n c100_seaMeet 97413 393 852 touch 4; n c100_seaMeet 97417 734 343 touch 4; n c99_seaMeet 97411 2560 1305 desk 4
 for s in "393 659 touch" "734 343 touch" "393 852 touch" "852 393 touch" "2560 1305 desk"; do n c102_dioGod $s land; n c102_dioGod $s sea; done; n c102_dioGod 393 659 touch title; n c102_dioGod 2560 1305 desk title
 n c100_drawer 393 659 sea; for z in "734 343" "393 659"; do n c101_strip $z land; n c101_strip $z sea; done
 n c96_zoomTiers 102301 60 2560 1305; DPR=3 TOUCH=1 n c96_zoomTiers 102303 60 393 852; DPR=3 TOUCH=1 n c96_zoomTiers 102305 120 734 343; n c96_heroShots 96341 2560 1305 desk 20) > critic/c102_B.out 2>&1 &
# C: the monkeys at the five sizes and a random world; the walk and the cue
(export EXTRA='&heroes=on'; TO=600 DPR=1 n c85_monkey 102803 240 2560 1305; TO=600 DPR=3 n c85_monkey 102811 200 393 852 touch; TO=600 DPR=3 n c85_monkey 102817 180 734 343 touch
 TO=600 DPR=3 n c85_monkey 102813 200 393 659 touch; TO=600 DPR=3 n c85_monkey 102815 200 852 393 touch
 QS='?scenario=random&seed=102825&nations=20&heroes=on' TAGM=rnd_ TO=600 n c95_monkeyUrl 102825 150 852 393 touch
 n c96_cueUnder 852 393 touch BRA; n c96_cueUnder 734 343 touch BRA) > critic/c102_C.out 2>&1 &
# D: the walk; God Mode; the editor, the play features; the stats and the replay
(n c96_uiWalk 393 659 touch a; n c96_uiWalk 734 343 touch a; n c96_uiWalk 2560 1305 desk a; n c96_uiWalk 852 393 touch a; n c96_uiWalk 393 852 touch a
 for s in "393 659 touch" "734 343 touch" "2560 1305 desk"; do n c102_god 102501 $s; done
 n c99_editor 2560 1305 desk 102901; n c99_editor 393 852 touch 102903; n c99_editor 734 343 touch 102905; n c99_editorPan 393 852 102911
 n c95_godToggle 393 659 touch; n c96_setDown 102331 2560 1305 desk ENG GER SWE; n c96_setDown 102333 393 852 touch JAP CHI USA; n c96_feat 102301 2560 1305 desk GER POL 10; n c96_feat 102303 393 852 touch JAP CHI 10
 n c96_touchMenu 102351 393 852 GER POL
 for wh in "734 343 touch" "393 852 touch" "2560 1305"; do n c94_chartOver $wh; done; n c94_statsPhone 734 343; n c94_statsPhone 393 659
 QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' n c95_godPanel 734 343 rep
 QS='?scenario=1938h&year=1944&mode=replay&heroes=on' TAGM=r44_ TO=600 n c95_monkeyUrl 101821 200 2560 1305) > critic/c102_D.out 2>&1 &
wait
echo done > critic/c102_lanes.done
