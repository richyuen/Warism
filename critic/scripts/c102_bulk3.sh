#!/bin/bash
# Critic run 102: the next-voyage part alone.
cd /c/Git/Warism
{
  for s in 29043 30041 $(seq 31101 2 31179); do
    echo "$s 3517 2"; echo "$s 15101 2"; echo "$s 3517 1"; echo "$s 15101 1"
  done
} | xargs -P ${P:-4} -L 1 sh -c '[ -f critic/c102_stop.flag ] && exit 0; f=critic/c102_nv/$0_$1_g$2.log; [ -s $f ] && exit 0; SEED=$0 SETUP=$1 KEEPG=$2 npx tsx critic/scripts/c77_nvtrue.ts > $f.tmp 2>&1; mv $f.tmp $f'
echo "nv $(date +%T)" >> critic/c102_bulk3.status
echo BULKDONE >> critic/c102_bulk3.status
