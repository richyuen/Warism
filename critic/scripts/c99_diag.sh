#!/bin/bash
# Critic run 99 (emergentDynamics, the rotation): the wars and great powers of two new 1938 seeds at years 5, 12, 20, 25, and run 98's lead
# (98601, one war in year 15) to year 25.
cd /c/Git/Warism
for s in 99601 99603 98601; do (npm run diag -- --seed $s --at 5,12,20,25 > critic/c99_diag_$s.log 2>&1; echo "diag $s $?" >> critic/c99_diag.status) & done
wait; echo DONE >> critic/c99_diag.status
