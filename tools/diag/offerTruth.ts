/**
 * ROADMAP R364, R366 (ADR-1304): a running 1938 world, every EVERY hours, each land formation engaged with an enemy
 * held in contact or in reach (the panel's `fight`) and not on the retreat, sorted by what the panel does with it now:
 * `offered` (its `byHand`: `handedBattle`, the rule the worker hands over by and the result is taken by), and why not:
 * `noBattle` (`gameBattleOf` none: R364's 18, an enemy on the retreat), `onlyLate` (no one in the fight on a side),
 * `noLossThisHour` (a battle the game's last hour took no men in: R366). `opens` counts the offered whose battle the
 * worker builds with someone on each side (`withoutLate`); `offered` minus `opens` is what does not open.
 * Usage: npx tsx tools/diag/offerTruth.ts <seed> [days=365] [every=24]
 */
import { withoutLate } from '../../src/shared/gameBattle';
import { TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import type { Sim } from '../../src/sim/sim';
import { cellDist, CONTACT_CELLS, contactsOf } from '../../src/sim/systems/elements';
import { foughtInHour, gameBattleOf, handedBattle } from '../../src/sim/systems/gameBattle';
import { RULE_SETS, worldBreaks } from '../../tests/helpers/worldInvariants';

const seed = Number(process.argv[2] ?? 98901);
const days = Number(process.argv[3] ?? 365);
const every = Number(process.argv[4] ?? 24);
const tagOf = (n: number): string => TAGS_1938[n - 1] ?? `N${n}`;
const names = { tagOf, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 };
const count: Record<string, number> = { shown: 0, offered: 0, opens: 0, noBattle: 0, onlyLate: 0, noLossThisHour: 0 };
const act = (s: Sim): void => {
  const w = s.world;
  const c = w.formations.cols;
  const contacts = contactsOf(w);
  const reach = w.atSize(CONTACT_CELLS);
  w.formations.forEach((id) => {
    if (w.offLand(id) || w.isWing(id) || w.isFleet(id) || c.engaged[id] !== 1 || c.retreat[id]! > 0) return;
    // The worker's `enemyOf`: the enemy held in contact, or the nearest at war within reach.
    let enemy = contacts.get(id) ?? 0;
    if (!w.formations.has(enemy)) {
      enemy = 0;
      let best = Infinity;
      w.formations.forEach((o) => {
        if (o === id || w.offLand(o) || w.isWing(o) || w.isFleet(o) || !w.wars.atWar(c.nation[id]!, c.nation[o]!)) return;
        const d = cellDist(w, c.x[id]!, c.y[id]!, c.x[o]!, c.y[o]!);
        if (d <= reach && d < best) [enemy, best] = [o, d];
      });
    }
    if (!enemy) return;
    count.shown!++;
    const handed = handedBattle(w, id, names);
    if (handed) {
      count.offered!++;
      if (withoutLate(handed).sides.every((sd) => sd.formations.length > 0)) count.opens!++;
      return;
    }
    const g = gameBattleOf(w, id, names);
    if (!g) count.noBattle!++;
    else if (g.sides.some((sd) => !sd.formations.some((f) => f.arrives === undefined))) count.onlyLate!++;
    else if (!foughtInHour(w, g)) count.noLossThisHour!++;
  });
};
const acts = [];
for (let h = every; h < days * 24; h += every) acts.push({ day: h / 24, act });
const broken = worldBreaks({ seed, days, heroes: false, rules: [...RULE_SETS], acts });
console.log(JSON.stringify(count));
console.log(`seed ${seed}: offered ${count.offered}, of them not opening ${count.offered! - count.opens!}; ${broken.length} rules broken`);
