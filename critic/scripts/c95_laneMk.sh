#!/bin/bash
# Critic run 95 (new): the page-error monkeys on the replay and on a random world.
cd /c/Git/Warism
export BASE=http://127.0.0.1:5495 DPR=3
(QS='?scenario=1938h&year=1944&mode=replay&heroes=on' TAGM=r44_ timeout 600 node critic/scripts/c95_monkeyUrl.mjs 95821 200 2560 1305 > critic/c95_mk_r44.log 2>&1; QS='?scenario=random&seed=95825&nations=20&heroes=on' TAGM=rnd_ timeout 600 node critic/scripts/c95_monkeyUrl.mjs 95825 150 852 393 touch > critic/c95_mk_rnd.log 2>&1) &
(QS='?scenario=1938h&year=1941&mode=replay&heroes=on' TAGM=r41_ timeout 600 node critic/scripts/c95_monkeyUrl.mjs 95823 200 393 852 touch > critic/c95_mk_r41.log 2>&1) &
wait
echo done > critic/c95_laneMk.done
