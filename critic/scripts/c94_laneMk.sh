#!/bin/bash
# Critic run 94 (new): the page-error monkeys on the replay and on a random world.
cd /c/Git/Warism
export BASE=http://127.0.0.1:5496 DPR=3
(QS='?scenario=1938h&year=1944&mode=replay&heroes=on' TAGM=r44_ timeout 600 node critic/scripts/c94_monkeyUrl.mjs 94821 200 2560 1305 > critic/c94_mk_r44.log 2>&1; QS='?scenario=random&seed=94825&nations=20&heroes=on' TAGM=rnd_ timeout 600 node critic/scripts/c94_monkeyUrl.mjs 94825 150 852 393 touch > critic/c94_mk_rnd.log 2>&1) &
(QS='?scenario=1938h&year=1941&mode=replay&heroes=on' TAGM=r41_ timeout 600 node critic/scripts/c94_monkeyUrl.mjs 94823 200 393 852 touch > critic/c94_mk_r41.log 2>&1) &
wait
echo done > critic/c94_laneMk.done
