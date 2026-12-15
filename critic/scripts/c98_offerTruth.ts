/**
 * Critic run 98 (new; diplomacyWarDepth, uiUxPolish: R347's "the panel offers no fight it would not open"): a running 1938 world, every
 * EVERY hours: each land formation the panel would show a fight for (engaged, an enemy held in contact or in reach: the worker's `enemyOf`)
 * and not on the retreat (the panel's `byHand` with nothing fought by hand) against whether the worker would open a battle for it
 * (`gameBattleOf`, and `withoutLate` leaving someone on each side). Counted by why not.
 * Usage: npx tsx critic/scripts/c98_offerTruth.ts <seed> [days=365] [every=24]
 */
import { TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { gameBattleOf } from '../../src/sim/systems/gameBattle';
import { cellDist, CONTACT_CELLS, contactsOf } from '../../src/sim/systems/elements';
import { RULE_SETS, worldBreaks } from '../../tests/helpers/worldInvariants';
import type { Sim } from '../../src/sim/sim';
const seed = Number(process.argv[2] ?? 98901), days = Number(process.argv[3] ?? 365), every = Number(process.argv[4] ?? 24);
const tagOf = (n: number): string => TAGS_1938[n - 1] ?? `N${n}`;
const names = { tagOf, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 };
const count: Record<string, number> = {};
const bump = (k: string): void => void (count[k] = (count[k] ?? 0) + 1);
const examples: string[] = [];
const act = (hour: number) => (s: Sim): void => {
  const w = s.world, c = w.formations.cols;
  const contacts = contactsOf(w);
  const reach = w.atSize(CONTACT_CELLS);
  w.formations.forEach((id) => {
    if (w.offLand(id) || w.isWing(id) || w.isFleet(id) || c.engaged[id] !== 1 || c.retreat[id]! > 0) return;
    // The worker's enemyOf.
    let enemy = contacts.get(id);
    let how = 'contact';
    if (enemy === undefined || !w.formations.has(enemy)) {
      enemy = 0; how = 'near';
      let bestD = Infinity;
      w.formations.forEach((o) => {
        if (o === id || w.offLand(o) || w.isWing(o) || w.isFleet(o) || !w.wars.atWar(c.nation[id]!, c.nation[o]!)) return;
        const d = cellDist(w, c.x[id]!, c.y[id]!, c.x[o]!, c.y[o]!);
        if (d <= reach && d < bestD) { enemy = o; bestD = d; }
      });
    }
    if (!enemy) { bump('noFightShown'); return; }
    bump('shown');
    const g = gameBattleOf(w, id, names);
    const late = g ? g.sides.map((sd) => sd.formations.filter((f) => f.arrives === undefined).length) : null;
    if (g && late![0]! > 0 && late![1]! > 0) { bump('shown:opens'); return; }
    const why = g ? 'onlyLateOnASide' : how === 'near' ? 'noContactHeld' : c.retreat[enemy]! > 0 ? 'enemyRetreating' : 'other';
    bump(`shown:refused:${why}`);
    if (examples.length < 30) examples.push(`hour ${w.tick}: ${tagOf(c.nation[id]!)} formation ${id} (${how} enemy ${enemy} ${tagOf(c.nation[enemy]!)}, retreat ${c.retreat[enemy]}): ${why}`);
  });
};
const acts = [];
for (let h = every; h < days * 24; h += every) acts.push({ day: h / 24, act: act(h) });
const broken = worldBreaks({ seed, days, heroes: false, rules: [...RULE_SETS], acts });
console.log(JSON.stringify(count, null, 1));
console.log(examples.join('\n'));
console.log(`seed ${seed}: ${broken.length} rules broken`);
console.log('done:');
