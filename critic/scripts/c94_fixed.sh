#!/bin/bash
# Critic run 94: R93-B1's "Fixed when" with its own commands, on HEAD's rebuilt starts: (1) the own seed's hunger 1942 to 1944, (2) the four
# seeds of 1942, (3) the pocket's formations, (4) the German army of 1 July 1942; and the onFoe spells, the lines' cells, the holders' slivers.
cd /c/Git/Warism
H=critic/scripts/c94_hunger.ts; S=critic/c94_starts; T=GER,ITA,ROM,HUN,SOV
{ for y in 1942 1943 1944; do echo "npx tsx $H $S $y 1 12 $T 4 > critic/c94_fx_hunger_$y.log"; done
  for s in 1 3 93711 93713 94713; do echo "SEED=$s npx tsx $H none 1942 1 12 $T 4 > critic/c94_fx_hunger_s$s.log"; done
  echo "npx tsx critic/scripts/c94_boxMen.ts $S 1942-01-03,1942-02-01,1942-03-01 pocket:32.5,41.5,59.9,62.6 > critic/c94_fx_pocket.log"
  echo "npx tsx critic/scripts/c94_frontPresence.ts $S 1942 07-01 > critic/c94_fx_army.log"
  echo "npx tsx critic/scripts/c94_boxMen.ts $S 1947-11-01,1948-03-01 austria:9.5,17.2,46.4,49.0 > critic/c94_fx_austria.log"
  echo "npx tsx critic/scripts/c94_onFoe.ts $S 1942 2 > critic/c94_onFoe_1942.log"
  echo "npx tsx critic/scripts/c94_onFoe.ts $S 1944 2 > critic/c94_onFoe_1944.log"
  echo "npx tsx critic/scripts/c94_holders.ts $S > critic/c94_holders_head.log"
  echo "npx tsx critic/scripts/c94_vAfter.ts > critic/c94_va_head.log"
  echo "npx tsx critic/scripts/c94_fights.ts $S > critic/c94_fights_head.log"
} | xargs -P ${P:-5} -d '\n' -I{} sh -c '{} 2>&1'
echo done > critic/c94_fixed.done
