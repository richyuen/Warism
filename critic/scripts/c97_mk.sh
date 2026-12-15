#!/bin/bash
# Critic run 97: this run's lanes made from run 96's (every dimension is fresh: the diff since b433ef42 touches src/sim, src/worker, src/render,
# src/app and src/ui; performance by the rotation). Output prefixes c96_ become c97_; probe script names keep their run; the exploration seeds
# 96xxx become 97xxx (the misnamed 95xxx of run 96's output names too); port 5297. The machine is another one than run 96's (an i7-10870H, 8 cores, RTX 3070
# laptop): none of run 96's saves or outputs is on its disk, so the chain's old saves (c94_, c79_, c89_) are this run's own (c97_).
cd /c/Git/Warism/critic/scripts
S='s#critic/c96_#critic/c97_#g; s/run 96/run 97/g; s/5296/5297/g; s/\b96\([0-9][0-9][0-9]\)\b/97\1/g; s/scripts\/c96_\(r\|runQ\|lane[A-Za-z]*\|long\|chainPerf\|chainSound\|chainGo\|prep\|all\|fixed\|bulk\|stopAll\)\.sh/scripts\/c97_\1.sh/g; s/TAG:-_c96/TAG:-_c97/; s/c96_stop\.flag/c97_stop.flag/g; s/c96_claims/c97_claims/g; s/c96_jobs/c97_jobs/g; s/_95\([0-9][0-9][0-9]\)\([a-z]*\)\(_save\)\?\.\(log\|bin\)/_97\1\2\3.\4/g; s/_95945_alone/_97945_alone/'
for f in r runQ long laneM laneMk laneP laneCtx laneU laneA laneB laneE laneX laneC laneD laneL laneN laneStab laneT laneV laneW laneK laneNew fixed bulk chainPerf chainSound chainGo prep all stopAll; do sed -e "$S" c96_$f.sh > c97_$f.sh; done
sed -i 's/for pre in c88 c90 c91 c94 c95 c96; do/for pre in c88 c90 c91 c94 c95 c96 c97; do/' c97_r.sh
sed -e "$S" c96_jobsAll.txt > c97_jobsAll.txt
sed -e 's/run 96/run 97/; s/c96/c97/g; s/9\[0-6\]/9[0-7]/' c96_scan.mjs > c97_scan.mjs
# the chain's saves are this run's
sed -i 's#critic/c94_seed7019_y20.bin#critic/c97_seed7019_y20.bin#g; s#critic/c89_seed7019_y20.bin#critic/c97_seed7019_y20.bin#g; s#critic/c79_hseed7019_y20.bin#critic/c97_hseed7019_y20.bin#g; s#critic/c79_seed7019_y20.bin#critic/c97_seed7019_y20.bin#g' c97_chainPerf.sh
