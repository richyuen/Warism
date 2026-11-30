#!/bin/bash
# Critic run 94: the stuck-return runs of c94_bulk.sh from the list's end (as c94_bulkRev.sh does for the next-voyage runs).
cd /c/Git/Warism
for s in 29049 29047 29045 29043 29041 29039 29037 29035 29033 29031 28059 28057 28055 28053 28051 28049 28047 28045 28043 28041 28039 28037 28035 28033 28031 27059 27057 27055 27053 27051 27049 27047 27045 27043 27041 27039 27037 27035 27033 27031 26049 26047 26045 26043 26041 26039 26037 26035 26033 26031 24033; do
  echo "head $s 3517 2"; echo "head $s 15101 2"; echo "head $s 3517 1"
done | xargs -P ${P:-4} -L 1 sh -c '[ -f critic/c94_stop.flag ] && exit 0; f=critic/c94_sr/$0_$1_$2_g$3.log; [ -s $f ] && exit 0; [ -e $f.tmp ] && exit 0; npx tsx critic/scripts/c59_stuckret.ts $1 $2 120 $1 30,90 $3 > $f.rtmp 2>&1; mv $f.rtmp $f'
echo "srrev $(date +%T)" >> critic/c94_bulk.status
