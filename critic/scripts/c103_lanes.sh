#!/bin/bash
# Critic run 103: the page lanes on HEAD's build (critic/c103_dist on 5299, the RTX; More's drawer opened by c102_gpu.mjs) once the performance chain is done. Run 102's named cases on their seeds, the batch's
# five (R496 to R500), new seeds for the dimensions the diff touches. Logs critic/c103_<probe>.<args>.log.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/$s.mjs "$@" > critic/c103_${s#c10?_}.$(echo "$*" | tr -c 'a-zA-Z0-9\n' '_' | cut -c1-90)${SUF}.log 2>&1; echo "   exit $? $(date +%T)"; }
# A: battles by hand from the game
(for z in "393 852 touch" "2560 1305 desk" "734 343 touch"; do KIND=hero n c103_heroFight 101421 $z GER 50; done
 n c103_fight 101403 393 659 touch JAP 20; n c103_fight 97405 734 343 touch JAP 25; KIND=armour SUF=_armour n c103_fight 101401 2560 1305 desk GER 40; GOD=1 SUF=_god n c103_fight 103405 393 659 touch JAP 20
 n c103_fight 103407 852 393 touch CHI 20; n c100_overPress 97409 2560 1305 desk NSP 30; n c99_ended 97425 734 343 touch restart; n c101_clouds 101511 852 393 touch JAP 20 again; n c101_clouds 101507 2560 1305 desk JAP 20 escape; n c101_clouds 101509 393 852 touch JAP 20 rotate) > critic/c103_A.out 2>&1 &
# B: More, the follow camera, sea battles, the dioramas' God Mode
(NOMORE=1 n c103_lit 393 659; NOMORE=1 n c103_lit 393 852; NOMORE=1 n c103_more 393 659
 M='west=GER&east=FRA&forces=hero_maus%3Ainfantry_div&map=town&auto=1'
 for z in "393 659 touch" "393 852 touch" "734 343 touch" "852 393 touch" "2560 1305 desk"; do n c103_follow $z land "seed=7&$M" 60; done
 for s in 21 22 23; do n c103_follow 393 852 touch land "seed=$s&west=GER&east=FRA&forces=infantry_div*2%3Apanzer_div*3&map=ridge&auto=1&speed=2" 70; done
 n c103_follow 734 343 touch land "seed=31&west=JAP&east=CHI&forces=infantry_div%3Ainfantry_div*3&map=forest&auto=1&speed=2" 70; n c103_follow 393 659 touch land "seed=32&west=POL&east=GER&forces=infantry_div*3%3Apanzer_div*4&map=meadow&auto=1&speed=2" 70
 for z in "393 852 touch" "734 343 touch" "2560 1305 desk"; do n c103_follow $z sea "seed=103&speed=4" 70; done
 n c100_seaMeet 97413 393 852 touch 4; n c100_seaMeet 97411 2560 1305 desk 4
 n c103_dioGod 393 659 touch land; n c103_dioGod 734 343 touch sea; n c103_dioGod 2560 1305 desk land; n c100_earlyTap 2560 1305 desk land; n c99_hintTap 734 343 land; n c99_lapseRace 2560 1305) > critic/c103_B.out 2>&1 &
# C: the monkeys, the zoom tiers, the parity of the look
(n c103_parity 103101 2560 1305 desk 20; n c103_parity 103103 393 852 touch 40
 n c96_zoomTiers 103301 60 2560 1305; DPR=3 TOUCH=1 n c96_zoomTiers 103303 60 393 852; DPR=3 TOUCH=1 n c96_zoomTiers 103305 120 734 343
 export EXTRA='&heroes=on'; TO=600 DPR=1 n c85_monkey 103803 200 2560 1305; TO=600 DPR=3 n c85_monkey 103811 180 393 852 touch; TO=600 DPR=3 n c85_monkey 103817 180 734 343 touch
 TO=600 DPR=3 n c85_monkey 103813 180 393 659 touch; TO=600 DPR=3 n c85_monkey 103815 180 852 393 touch
 QS='?scenario=random&seed=103825&nations=20&heroes=on' TAGM=rnd_ TO=600 n c95_monkeyUrl 103825 150 852 393 touch) > critic/c103_C.out 2>&1 &
# D: the walk; God Mode; the editor, the play features; the stats and the replay
(for z in "393 659 touch" "734 343 touch" "2560 1305 desk"; do n c96_uiWalk $z a; done
 n c103_god 103501 393 659 touch; n c103_god 103503 734 343 touch; n c103_god 103505 2560 1305 desk
 n c99_editor 2560 1305 desk 103901; n c99_editor 393 852 touch 103903; n c99_editor 734 343 touch 103905; n c99_editorPan 393 852 103911
 n c95_godToggle 393 659 touch; n c96_setDown 103331 2560 1305 desk ENG GER SWE; n c96_setDown 103333 393 852 touch JAP CHI USA; n c96_feat 103301 2560 1305 desk GER POL 10; n c96_feat 103303 393 852 touch JAP CHI 10; n c96_touchMenu 103351 393 852 GER POL
 n c102_stamp 103701 393 659 touch
 for wh in "734 343 touch" "393 852 touch" "2560 1305"; do n c94_chartOver $wh; done; n c94_statsPhone 734 343; n c94_statsPhone 393 659
 QS='?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on' n c95_godPanel 734 343 rep
 QS='?scenario=1938h&year=1944&mode=replay&heroes=on' TAGM=r44_ TO=600 n c95_monkeyUrl 101821 180 2560 1305) > critic/c103_D.out 2>&1 &
wait
echo done > critic/c103_lanes.done
