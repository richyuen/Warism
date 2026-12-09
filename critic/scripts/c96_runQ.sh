#!/bin/bash
# Critic run 96: a queue of command lines, P at once; each line is claimed by a mkdir so that a second runner never runs one twice;
# critic/c96_stop.flag ends it between jobs. Usage: [P=4] bash critic/scripts/c96_runQ.sh <jobs.txt> <name>
cd /c/Git/Warism
Q=$2; mkdir -p critic/c96_claims_$Q
tr -d '\r' < $1 | awk '{print NR "\t" $0}' | P=${P:-4} xargs -P ${P:-4} -d '\n' -I{} bash -c 'L="$1"; n=${L%%	*}; c=${L#*	}; [ -f critic/c96_stop.flag ] && exit 0; mkdir critic/c96_claims_'$Q'/$n 2>/dev/null || exit 0; bash -c "$c"; echo "$? $(date +%T) $c" | cut -c1-200 >> critic/c96_jobs'$Q'.progress' _ {}
echo done > critic/c96_jobs$Q.done
