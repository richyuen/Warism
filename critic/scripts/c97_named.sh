#!/bin/bash
# Critic run 97: run 96's named cases on their own seeds (c97_mk.sh's rewrite moved every 96xxx seed to 97xxx): R96-N1 (the cue under the panel
# at 852 x 393 and 734 x 343), R96-N3 (a corridor tapped on a phone, 96323), R96-N4 (the classic Maus at 60 m/px, 96341), R96-N6 (slowClick,
# 30041/3517). R96-N2 (Attack against Hold) is the user's decision since (ADR-1231 (a)): not run. R96-N5 (audio before a press) is read from
# every page log of this run (c97_scan).
cd /c/Git/Warism; export BASE=http://127.0.0.1:5297
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout 900 node critic/scripts/c96_$s.mjs "$@" > critic/c97_named_${s}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $?"; }
n cueUnder 852 393 touch BRA
n cueUnder 734 343 touch BRA
n cueUnder 393 852 touch BRA
n corridor 96323 393 852 touch GER POL
n heroShots 96341 2560 1305 desk 20
mkdir -p critic/c97_li
npx tsx tools/diag/landingInvariants.ts 30041 3517 120 30041 30,90 1 > critic/c97_li/named_30041_3517_g1_od-.log 2>&1; echo "   slowClick 30041 exit $?"
echo done > critic/c97_named.done
