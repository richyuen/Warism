#!/bin/bash
# Critic run 97, lane New: Batches 65 to 68 off the builder's specs, at the supported sizes: the title (c96_title), the play features (c96_feat),
# the corridor's legend and tooltip (c96_corridor), God Mode's Set down (c96_setDown), the heroes' pictures (c96_heroShots).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5297
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout 900 node critic/scripts/c96_$s.mjs "$@" > critic/c97_${s}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $?"; }
(n title 2560 1305 desk none; n title 393 659 touch none; n title 393 852 touch none; n title 734 343 touch none; n title 852 393 touch none
 n title 2560 1305 desk watch 60; n title 393 852 touch watch 45; n title 734 343 touch watch 45
 n title 2560 1305 desk play 15 GER; n title 393 659 touch play 15 POL; n title 852 393 touch play 15 BRA
 n title 2560 1305 desk random 45; n title 852 393 touch random 30) &
(n feat 97301 2560 1305 desk GER POL 10; n feat 97303 393 852 touch JAP CHI 10; n feat 97305 734 343 touch GER POL 6) &
(n feat 97307 852 393 touch SOV POL 6; n feat 97309 393 659 touch GER FRA 6; n corridor 97321 2560 1305 desk; n corridor 97323 393 852 touch GER POL) &
(n setDown 97331 2560 1305 desk ENG GER SWE; n setDown 97333 393 852 touch JAP CHI USA; n setDown 97335 734 343 touch GER POL SWE
 n heroShots 97341 2560 1305 desk 20; n heroShots 97343 393 852 touch 60) &
wait
echo done > critic/c97_laneNew.done
