#!/bin/bash
# Critic run 96: this run's lanes made from run 95's and run 94's (every dimension is fresh: the diff since 330f9149 touches src/sim, src/render,
# src/app and src/ui; performance by the rotation). Output prefixes c95_/c94_ become c96_; script names keep their run; the exploration
# seeds 95xxx / 94xxx become 96xxx; the named cases' seeds (run 95's list) are written back by hand below. Port 5296.
cd /c/Git/Warism/critic/scripts
S95='s#critic/c95_#critic/c96_#g; s#/critic/c95_#/critic/c96_#g; s/run 95/run 96/g; s/5495/5296/g; s/\b95\([0-9][0-9][0-9]\)\b/96\1/g; s/scripts\/c95_\(r\|runQ\|lane[A-Za-z]*\|long\|chainPerf\)\.sh/scripts\/c96_\1.sh/g; s/TAG:-_c95/TAG:-_c96/'
S94='s#critic/c94_#critic/c96_#g; s#/critic/c94_#/critic/c96_#g; s/run 94/run 96/g; s/5496/5296/g; s/\b94\([0-9][0-9][0-9]\)\b/96\1/g; s/scripts\/c94_\(r\|runQ\|lane[A-Za-z]*\|long\|chainPerf\)\.sh/scripts\/c96_\1.sh/g'
for f in r runQ long laneM laneMk laneP laneCtx laneU laneA laneB laneE laneX chainPerf; do sed -e "$S95" c95_$f.sh > c96_$f.sh; done
for f in laneC laneD laneL laneN laneStab laneT laneV laneW laneK fixed bulk; do sed -e "$S94" c94_$f.sh > c96_$f.sh; done
sed -i 's/for pre in c88 c90 c91 c94 c95; do/for pre in c88 c90 c91 c94 c95 c96; do/; s/critic\/c96_\$name\.mjs/critic\/c96_$name.mjs/' c96_r.sh
# the r function's own output name
sed -i 's#> critic/c95_\$name#> critic/c96_$name#' c96_r.sh
sed -e "$S95" c95_jobsA.txt > c96_jobsA.txt
for j in C H; do sed -e "$S94; s/\b93\([0-9][0-9][0-9]\)\b/96\1/g" c94_jobs$j.txt > c96_jobs$j.txt; done
grep -v "wtb" c94_jobsWait.txt | sed -e 's#critic/c94_wait_head#critic/c96_wait#' > c96_jobsWait.txt
sed -e 's/run 95/run 96/; s/c95/c96/g; s/9\[0-5\]/9[0-6]/; s/2026-11-30T14:45:00/2026-12-08T23:25:00/' c95_scan.mjs > c96_scan.mjs
