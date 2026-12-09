#!/bin/bash
# Critic run 96, lane New: Batches 65 to 68 off the builder's specs, at the supported sizes: the title (c96_title), the play features (c96_feat),
# the corridor's legend and tooltip (c96_corridor), God Mode's Set down (c96_setDown), the heroes' pictures (c96_heroShots).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5296
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout 900 node critic/scripts/c96_$s.mjs "$@" > critic/c96_${s}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $?"; }
(n title 2560 1305 desk none; n title 393 659 touch none; n title 393 852 touch none; n title 734 343 touch none; n title 852 393 touch none
 n title 2560 1305 desk watch 60; n title 393 852 touch watch 45; n title 734 343 touch watch 45
 n title 2560 1305 desk play 15 GER; n title 393 659 touch play 15 POL; n title 852 393 touch play 15 BRA
 n title 2560 1305 desk random 45; n title 852 393 touch random 30) &
(n feat 96301 2560 1305 desk GER POL 10; n feat 96303 393 852 touch JAP CHI 10; n feat 96305 734 343 touch GER POL 6) &
(n feat 96307 852 393 touch SOV POL 6; n feat 96309 393 659 touch GER FRA 6; n corridor 96321 2560 1305 desk; n corridor 96323 393 852 touch GER POL) &
(n setDown 96331 2560 1305 desk ENG GER SWE; n setDown 96333 393 852 touch JAP CHI USA; n setDown 96335 734 343 touch GER POL SWE
 n heroShots 96341 2560 1305 desk 20; n heroShots 96343 393 852 touch 60) &
wait
echo done > critic/c96_laneNew.done
