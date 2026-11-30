#!/bin/bash
# Critic run 94: the replay's pictures at 2560 x 1305 and on the phones: R93-B1's pocket and chart, the East, R254 (Americans in Tunisia,
# Italy, the Pacific), R255 (Belgium), R260b (Courland, the Caucasus, the Crimea), R261 (Austria), R262, R267 (Dongting).
cd /c/Git/Warism
export BASE=http://127.0.0.1:5496
R="timeout 1500 node critic/scripts/c94_replayShots.mjs"
($R 1942 2560x1305 "01-03@37,61,1500;03-01@37,61,1500;07-01@35,52,3000;11-01@44,48,1500" > critic/c94_rs_1942.log 2>&1
 $R 1943 2560x1305 "01-15@8,34,1500;05-01@10,36,1200;09-15@14,39,1200;12-15@34,48,3000" > critic/c94_rs_1943.log 2>&1) &
($R 1944 2560x1305 "01-01@13,41,1200;01-05@38,45,1500;05-28@28,52,3000;06-10@113,29,1500;07-01@27,53,3000;09-20@5,51,900;11-01@125,12,2000" > critic/c94_rs_1944.log 2>&1
 $R 1945 2560x1305 "01-01@5,51,1200;02-05@23,57,1500;02-20@121,15,1500;03-20@20,52,3000;04-25@14,50,2000" > critic/c94_rs_1945.log 2>&1) &
(node critic/scripts/c94_armyChart.mjs > critic/c94_armyChart.log 2>&1; node critic/scripts/c94_armyChart.mjs 1942 1944-06-01 > critic/c94_armyChart2.log 2>&1
 $R 1947 2560x1305 "11-01@16,48,1200;12-01@16,43,1500" > critic/c94_rs_1947.log 2>&1
 $R 1944 393x852 "07-01@27,53,6000;09-20@5,51,2500" touch > critic/c94_rs_1944p.log 2>&1) &
wait; echo done > critic/c94_pics.done
