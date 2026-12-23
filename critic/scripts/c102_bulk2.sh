#!/bin/bash
# Critic run 102: the stuck-return and next-voyage parts of c102_bulk.sh beside its first part (the main pass skips what is done here).
cd /c/Git/Warism; mkdir -p critic/c102_sr critic/c102_nv
{
for s in 24033 26031 26033 26035 26037 26039 26041 26043 26045 26047 26049 27031 27033 27035 27037 27039 27041 27043 27045 27047 27049 27051 27053 27055 27057 27059 28031 28033 28035 28037 28039 28041 28043 28045 28047 28049 28051 28053 28055 28057 28059 29031 29033 29035 29037 29039 29041 29043 29045 29047 29049; do
  echo "head $s 3517 2"; echo "head $s 15101 2"; echo "head $s 3517 1"
done
} | xargs -P ${P:-4} -L 1 sh -c '[ -f critic/c102_stop.flag ] && exit 0; f=critic/c102_sr/$0_$1_$2_g$3.log; [ -s $f ] && exit 0; npx tsx critic/scripts/c59_stuckret.ts $1 $2 120 $1 30,90 $3 > $f.tmp 2>&1; mv $f.tmp $f'
echo "sr $(date +%T)" >> critic/c102_bulk2.status
{
  for s in 29043 30041 $(seq 31101 2 31179); do
    echo "$s 3517 2"; echo "$s 15101 2"; echo "$s 3517 1"; echo "$s 15101 1"
  done
} | xargs -P ${P:-4} -L 1 sh -c '[ -f critic/c102_stop.flag ] && exit 0; f=critic/c102_nv/$0_$1_g$2.log; [ -s $f ] && exit 0; SEED=$0 SETUP=$1 KEEPG=$2 npx tsx critic/scripts/c77_nvtrue.ts > $f.tmp 2>&1; mv $f.tmp $f'
echo "nv $(date +%T)" >> critic/c102_bulk2.status
echo BULKDONE >> critic/c102_bulk2.status
