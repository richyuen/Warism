#!/bin/bash
# Critic run 98: run 97's three blocking cases (R97-B1 seaTouch, R97-B2 fight AGAIN, R97-B3 seaMeet) on their seeds and on new ones, at the
# supported sizes, and R97-N1 (fight at 734 x 343), N2 (seaMeet notice on phones), N4, N5 read from the same logs; the results given to a
# running world (resultAbuse) on new seeds. Two page streams and one headless, on 5298, forced onto the RTX (c97_gpu.mjs).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5298; export NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c97_gpu.mjs
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/c98_$s.mjs "$@" > critic/c98_${s}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $? $(date +%T)"; }
until curl -s -o /dev/null http://127.0.0.1:5298/; do sleep 3; done
(n seaTouch 2560 1305 desk; AGAIN=4 n fight 97401 2560 1305 desk JAP 20; n seaMeet 97411 2560 1305 desk 4; AGAIN=3 n fight 98401 2560 1305 desk JAP 30
 n seaMeet 98411 2560 1305 desk 4; n fight 97409 2560 1305 desk NSP 30; AGAIN=3 n fight 98403 2560 1305 desk GER 400) > critic/c98_new_desk.out 2>&1 &
(n seaTouch 393 852 touch; n seaTouch 852 393 touch; n seaTouch 393 659 touch; n seaTouch 734 343 touch; AGAIN=2 n fight 97403 393 852 touch JAP 20
 n seaMeet 97413 393 852 touch 4; n seaMeet 97417 734 343 touch 4; n fight 97405 734 343 touch JAP 25; n seaMeet 98415 852 393 touch 4; n seaMeet 98419 393 659 touch 4
 AGAIN=2 n fight 98407 852 393 touch CHI 20; n ended 97425 734 343 touch restart) > critic/c98_new_touch.out 2>&1 &
(npx tsx critic/scripts/c98_resultAbuse.ts 98701 730 7 4 > critic/c98_abuse_98701.log 2>&1; echo "   abuse 98701 $?"
 npx tsx critic/scripts/c98_resultAbuse.ts 98705 1460 1 4 --seaOnly > critic/c98_abuse_98705sea.log 2>&1; echo "   abuse 98705 sea $?") > critic/c98_new_abuse.out 2>&1 &
wait
echo done > critic/c98_new.done
