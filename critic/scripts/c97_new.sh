#!/bin/bash
# Critic run 97, the newest features (ADR-1262 to ADR-1295) at the supported sizes, off the builder's specs: a battle fought by hand from the
# game on land (c97_fight) and at sea with the game's own pause (c97_seaMeet), a finger's orders at sea (c97_seaTouch), the title's Battle
# card (c97_titleBattle), the played nation's end screen (c97_ended); and the results of such battles given to a running world as a hostile
# page could give them, under the rule checkers (c97_resultAbuse, headless). Two page streams and one headless.
cd /c/Git/Warism; export BASE=http://127.0.0.1:5297
n() { s=$1; shift; echo "== $s $* $(date +%T)"; timeout ${TO:-900} node critic/scripts/c97_$s.mjs "$@" > critic/c97_${s}.$(echo "$*" | tr ' ' '_').log 2>&1; echo "   exit $?"; }
(n seaTouch 2560 1305 desk; AGAIN=4 n fight 97401 2560 1305 desk JAP 20; n seaMeet 97411 2560 1305 desk 4; n titleBattle 2560 1305 desk meadow corps both; n ended 97421 2560 1305 desk watch
 n titleBattle 2560 1305 desk coast combined both; n fight 97409 2560 1305 desk NSP 30; n ended 97427 2560 1305 desk pick) &
(n seaTouch 393 852 touch; n seaTouch 852 393 touch; AGAIN=2 n fight 97403 393 852 touch JAP 20; n seaMeet 97413 393 852 touch 4; n fight 97405 734 343 touch JAP 25
 n seaMeet 97415 852 393 touch 4; n ended 97423 393 659 touch pick; n ended 97425 734 343 touch restart; n titleBattle 393 659 touch city infantry none
 n titleBattle 852 393 touch forest armour both; n fight 97407 393 659 touch CHI 20; n seaMeet 97417 734 343 touch 4; n titleBattle 393 852 touch meadow corps both; n ended 97429 852 393 touch menu) &
(npx tsx critic/scripts/c97_resultAbuse.ts 97701 730 7 4 > critic/c97_abuse_97701.log 2>&1; echo "   abuse 97701 $?"
 npx tsx critic/scripts/c97_resultAbuse.ts 97705 1460 1 4 --seaOnly > critic/c97_abuse_97705sea.log 2>&1; echo "   abuse 97705 sea $?"
 npx tsx critic/scripts/c97_resultAbuse.ts 97703 730 5 6 --heroes > critic/c97_abuse_97703h.log 2>&1; echo "   abuse 97703h $?") &
wait
echo done > critic/c97_new.done
