cd /c/Git/Warism/critic/scripts
for f in r.sh laneM.sh laneMk.sh laneP.sh laneCtx.sh laneC.sh long.sh runQ.sh; do sed -e 's/c94_/c95_/g; s/run 94/run 95/g; s/5496/5495/g; s/\b94\([0-9][0-9][0-9]\)\b/95\1/g' c94_$f > c95_$f; done
for s in peaceHist.ts peaceHistPage.mjs; do sed -e 's/c94_/c95_/g; s/run 94/run 95/g' c94_$s > c95_$s; done
sed -i 's/for pre in c88 c90 c91 c94/for pre in c88 c90 c91 c94 c95/; s/for pre in c88 c90 c91 c95;/for pre in c88 c90 c91 c94 c95;/' c95_r.sh
cp c94_monkeyUrl.mjs c95_monkeyUrl.mjs; cp c94_ctxLost.mjs c95_ctxLost.mjs
sed -e 's/run 94/run 95/; s/c94/c95/g; s/9\[0-4\]/9[0-5]/; s/2026-11-30T12:50:00/2026-11-30T14:45:00/' c94_scan.mjs > c95_scan.mjs
for L in A B E X; do sed -e 's/c92_/c95_/g; s/run 92/run 95/g; s/5492/5495/g' c92_lane$L.sh > c95_lane$L.sh; done
sed -e 's/c92_chainPerf/c95_chainPerf/;s/run 92/run 95/g; s/5492/5495/g; s/c92_/c95_/g; s/c95_replayFps/c92_replayFps/; s/c95_maxLatency/c92_maxLatency/g; s/9298/9598/g; s/92945/95945/; s/c95_seed7019_y20/c94_seed7019_y20/g' c92_chainPerf.sh | grep -v 'qhd\|5493\|until \[ -f' > c95_chainPerf.sh
sed -i 's#node critic/scripts/c85_x_indfps.mjs 64111 > critic/c95_xi.log#node critic/scripts/c92_indClassic.mjs 64111 > critic/c95_xic.log#' c95_chainPerf.sh
cat c95_r.sh c95_chainPerf.sh c95_long.sh
