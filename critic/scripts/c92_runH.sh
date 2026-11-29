#!/bin/sh
# Critic run 92: the headless cases on new seeds 91xxx (c92_jobsH.txt: run 85's jobs for the dimensions src/sim touches,
# and the capitals' tools, whose rule R209 rewrote), 4 at a time, after the every-run jobs (memory).
cd /c/Git/Warism
# the peace and R221 jobs first, at once with the every-run jobs (light: few-nation worlds)
tr -d '\r' < critic/scripts/c92_jobsH.txt | xargs -P ${P:-3} -I{} sh -c '[ -f critic/c92_stop.flag ] && exit 0; {}; echo "$? {}" | cut -c1-160 >> critic/c92_jobsH.progress'
echo done > critic/c92_jobsH.done
