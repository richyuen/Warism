#!/bin/sh
# Critic run 92: the headless jobs from line 6 of c92_jobsH.txt on (lines 1-5: the first runner, c92_runH.sh, stopped at
# 14:11 with lines 3-5 still running to their end), P at once (default 4); each line claimed by a mkdir so that a second
# copy of this runner never runs a job twice.
cd /c/Git/Warism
mkdir -p critic/c92_claims
tr -d '\r' < critic/scripts/c92_jobsH.txt | tail -n +6 | awk '{print NR+5 "\t" $0}' | xargs -P ${P:-4} -I{} sh -c 'L="{}"; n=${L%%	*}; c=${L#*	}; [ -f critic/c92_stop.flag ] && exit 0; mkdir critic/c92_claims/$n 2>/dev/null || exit 0; sh -c "$c"; echo "$? $c" | cut -c1-160 >> critic/c92_jobsH.progress'
echo done > critic/c92_jobsH.done
