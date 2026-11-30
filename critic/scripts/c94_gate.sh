#!/bin/bash
# Critic run 94: c94_gate.ts on HEAD and on 17b43be8, the same worlds: one line each into critic/c94_gate_{head,old}.log.
cd /c/Git/Warism
for a in "1938 94931 8760 heroes" "1938 94933 8760 heroes" "random 94935 8760 heroes 20" "random 94937 8760 none 60" "random 94939 17520 none 3"; do
  npx tsx critic/scripts/c94_gate.ts $a >> critic/c94_gate_head.log 2>&1
  (cd critic/wtb/17b43be8 && ../../../node_modules/.bin/tsx critic/scripts/c94_gate.ts $a >> ../../c94_gate_old.log 2>&1)
done
echo done >> critic/c94_gate_head.log
