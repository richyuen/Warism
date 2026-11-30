#!/bin/bash
# Critic run 94: the next-voyage runs of c94_bulk.sh from the list's end, to meet the first runner in the middle (a run whose
# file stands is passed over; its own temporary name, so a case both run at the meeting is whole either way).
cd /c/Git/Warism
{
  for s in $(seq 31179 -2 31101) 30041 29043; do
    echo "$s 15101 1"; echo "$s 3517 1"; echo "$s 15101 2"; echo "$s 3517 2"
  done
} | xargs -P ${P:-4} -L 1 sh -c '[ -f critic/c94_stop.flag ] && exit 0; f=critic/c94_nv/$0_$1_g$2.log; [ -s $f ] && exit 0; [ -e $f.tmp ] && exit 0; SEED=$0 SETUP=$1 KEEPG=$2 npx tsx critic/scripts/c77_nvtrue.ts > $f.rtmp 2>&1; mv $f.rtmp $f'
echo "nvrev $(date +%T)" >> critic/c94_bulk.status
