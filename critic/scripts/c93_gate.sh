#!/bin/bash
# Critic run 93: c93_gate.ts on HEAD and on f2bd4862, the same worlds: one line each into critic/c93_gate_{head,old}.log.
cd /c/Git/Warism
for a in "1938 93931 8760 heroes" "1938 93933 8760 heroes" "random 93935 8760 heroes 20" "random 93937 8760 none 60" "random 93939 17520 none 3"; do
  npx tsx critic/scripts/c93_gate.ts $a >> critic/c93_gate_head.log 2>&1
  (cd critic/wtb/f2bd4862 && ../../../node_modules/.bin/tsx critic/scripts/c93_gate.ts $a >> ../../c93_gate_old.log 2>&1)
done
echo done >> critic/c93_gate_head.log
