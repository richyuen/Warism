#!/bin/bash
# Critic run 99: run 98's page cases on HEAD (the diorama changed: R358), on their seeds and new ones, at the supported sizes; the page-error
# monkeys (every run) at the five sizes; R98-N2's time-lapse race. Three page streams on 5299, forced onto the RTX (c97_gpu.mjs).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5299; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/$s.mjs "$@" > critic/c99_${s#c99_}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $? $(date +%T)"; }
(AGAIN=2 n c99_fight 97401 2560 1305 desk JAP 20; n c99_seaMeet 97411 2560 1305 desk 4; n c99_fight 97409 2560 1305 desk NSP 30; AGAIN=2 n c99_fight 99401 2560 1305 desk JAP 30
 n c99_seaMeet 99411 2560 1305 desk 4; n c99_lapseRace 2560 1305; n c99_ended 97425 734 343 touch restart) > critic/c99_A.out 2>&1 &
(n c99_fight 97405 734 343 touch JAP 25; AGAIN=2 n c99_fight 97403 393 852 touch JAP 20; n c99_seaMeet 97413 393 852 touch 4; n c99_seaMeet 97417 734 343 touch 4
 n c99_seaWater 734 343; n c99_seaTouch 393 852 touch; n c99_fight 99403 393 659 touch JAP 20; n c99_seaMeet 99415 852 393 touch 4; n c99_fight 99407 852 393 touch CHI 20) > critic/c99_B.out 2>&1 &
(export EXTRA='&heroes=on'; TO=600 DPR=1 n c85_monkey 99803 240 2560 1305; TO=600 DPR=3 n c85_monkey 99811 200 393 852 touch; TO=600 DPR=3 n c85_monkey 99817 180 734 343 touch
 TO=600 DPR=3 n c85_monkey 99813 200 393 659 touch; TO=600 DPR=3 n c85_monkey 99815 200 852 393 touch
 QS='?scenario=random&seed=99825&nations=20&heroes=on' TAGM=rnd_ TO=600 n c95_monkeyUrl 99825 150 852 393 touch) > critic/c99_C.out 2>&1 &
wait
echo done > critic/c99_lanes.done
