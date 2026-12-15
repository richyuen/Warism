/**
 * Critic run 97 (new; stability, diplomacyWarDepth, naval): the results of battles fought by hand (ADR-1281 `battleResult`, ADR-1292
 * `seaBattleResult`) given to a running world as a hostile page could give them, with the hourly rules of `worldInvariants` and the
 * diplomacy rules checked throughout. Every EVERY days, on up to PER land battles and every sea battle of that hour, one of:
 *   wipeFoe (every unit of the other side at 0, retreating), wipeOwn, halfBoth (half of each unit, both sides falling back), bothRetreat
 *   (nothing lost, both sides fall back), orgZero; at sea sinkFoe, sinkAll, breakBoth, holed (every ship 0.99 taken).
 * and, each time, a stale result (the tick before) and one naming a formation not in the battle, which must be refused and change nothing.
 * Usage: npx tsx critic/scripts/c97_resultAbuse.ts <seed> [days=730] [every=7] [per=4] [--heroes] [--seaOnly]
 */
import { Refusal, finiteCommand, inRange, type BattleResultCommand, type SeaBattleResultCommand } from '../../src/shared/commands';
import { TAGS_1938, TEMPLATES_1938, UNIT_IDS_1938 } from '../../src/sim/scenario1938';
import { gameBattleOf, gameBattles } from '../../src/sim/systems/gameBattle';
import { gameSeaBattleOf, gameSeaBattles } from '../../src/sim/systems/gameSeaBattle';
import { applyCommand } from '../../src/sim/tick';
import { RULE_SETS, worldBreaks } from '../../tests/helpers/worldInvariants';
import { worldBreaks as diploWorld } from '../../tests/helpers/diploInvariants';
import type { Sim } from '../../src/sim/sim';

const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const seed = Number(args[0] ?? 97701), days = Number(args[1] ?? 730), every = Number(args[2] ?? 7), per = Number(args[3] ?? 4);
const heroes = flags.includes('--heroes'), seaOnly = flags.includes('--seaOnly');
const tagOf = (n: number): string => TAGS_1938[n - 1] ?? `N${n}`;
const names = { tagOf, templates: TEMPLATES_1938.map((t) => t.id), units: UNIT_IDS_1938 };
const count: Record<string, number> = {};
const bump = (k: string): void => void (count[k] = (count[k] ?? 0) + 1);
const lines: string[] = [];
const LAND = ['wipeFoe', 'wipeOwn', 'halfBoth', 'bothRetreat', 'orgZero'] as const;
const SEA = ['sinkFoe', 'sinkAll', 'breakBoth', 'holed'] as const;
let turn = 0;
const sane = (s: Sim, where: string): void => {
  const w = s.world, c = w.formations.cols, ec = w.elements.cols;
  let bad = 0;
  w.formations.forEach((f) => { if (!Number.isFinite(c.strength[f]!) || c.strength[f]! < 0 || !Number.isFinite(c.org[f]!) || c.org[f]! < 0 || c.org[f]! > 1.0001) bad++; });
  w.elements.forEach((e) => { if (!Number.isFinite(ec.strength[e]!) || ec.strength[e]! < 0 || !Number.isFinite(ec.wound[e]!) || ec.wound[e]! < 0 || ec.wound[e]! >= 1) bad++; });
  if (bad > 0) lines.push(`${where}: ${bad} formations or elements with a figure out of range`);
  for (const l of diploWorld(w)) lines.push(`${where}: diplo: ${l}`);
};
const act = (day: number) => (s: Sim): void => {
  const w = s.world;
  const where = `seed ${seed} day ${day}`;
  if (!seaOnly) {
    const all = gameBattles(w);
    const step = Math.max(1, Math.floor(all.length / per));
    for (let i = 0, n = 0; i < all.length && n < per; i += step, n++) {
      const id = all[i]!.formation;
      const g = gameBattleOf(w, id, names);
      if (!g) { bump('land:gone'); continue; }
      const mode = LAND[turn++ % LAND.length]!;
      const fighting = (k: 0 | 1) => g.sides[k]!.formations.filter((f) => f.arrives === undefined);
      const form = (f: (typeof g.sides)[0]['formations'][0], part: number, retreats: boolean, org = f.org) => ({ id: f.id, left: f.elements.map((e) => ({ unit: g.units[e.unit]!, strength: Math.floor(e.strength * part) })), org, retreats });
      let formations: BattleResultCommand['formations'] = [];
      if (mode === 'wipeFoe') formations = fighting(1).map((f) => form(f, 0, true));
      else if (mode === 'wipeOwn') formations = fighting(0).map((f) => form(f, 0, true));
      else if (mode === 'halfBoth') formations = [...fighting(0), ...fighting(1)].map((f) => form(f, 0.5, true));
      else if (mode === 'bothRetreat') formations = [...fighting(0), ...fighting(1)].map((f) => form(f, 1, true));
      else formations = [...fighting(0), ...fighting(1)].map((f) => form(f, 1, false, 0));
      const cmd: BattleResultCommand = { kind: 'battleResult', id, tick: w.tick, formations, wings: g.sides.flatMap((sd) => sd.wings).map((x) => ({ id: x.id, unit: g.units[x.unit]!, aircraft: mode === 'halfBoth' ? Math.floor(x.aircraft / 2) : x.aircraft })) };
      if (!finiteCommand(cmd) || !inRange(cmd, w.cells.w, w.cells.h)) { bump(`land:${mode}:notInRange`); continue; }
      const h0 = s.hash();
      const stale = applyCommand(w, { ...cmd, tick: w.tick - 1 });
      if (stale === Refusal.None || s.hash() !== h0) lines.push(`${where}: a stale land result (formation ${id}) was taken or changed the world`);
      let r: Refusal;
      try { r = applyCommand(w, cmd); } catch (e) { lines.push(`${where}: land ${mode} on formation ${id} threw: ${String(e).slice(0, 200)}`); continue; }
      bump(`land:${mode}:${r === Refusal.None ? 'taken' : `refused${r}`}`);
      // A second battle in the same hour: after a result that left both sides alive and falling back, is the battle still there to be fought
      // again at once, and a second result (the other side wiped) taken? The count says how often.
      if (mode === 'halfBoth' || mode === 'bothRetreat') {
        const g2 = gameBattleOf(w, id, names);
        if (!g2) bump(`land:${mode}:second:noBattle`);
        else {
          const foes = g2.sides[1]!.formations.filter((f) => f.arrives === undefined);
          const c2: BattleResultCommand = { kind: 'battleResult', id, tick: w.tick, formations: foes.map((f) => form(f, 0, true)), wings: [] };
          try { const r2 = applyCommand(w, c2); bump(`land:${mode}:second:${r2 === Refusal.None ? `taken(${foes.length} wiped)` : 'refused'}`); } catch (e) { lines.push(`${where}: second result threw: ${String(e).slice(0, 200)}`); }
        }
        continue;
      }
      // The same again: a battle is over in the game's hour; is the same result taken twice?
      try { const again = applyCommand(w, cmd); bump(`land:${mode}:again:${again === Refusal.None ? 'taken' : 'refused'}`); } catch (e) { lines.push(`${where}: land ${mode} again threw: ${String(e).slice(0, 200)}`); }
    }
  }
  for (const b of gameSeaBattles(w)) {
    const g = gameSeaBattleOf(w, b.fleet, names);
    if (!g) { bump('sea:gone'); continue; }
    const mode = SEA[turn++ % SEA.length]!;
    const fleets: SeaBattleResultCommand['fleets'] = g.sides.flatMap((sd, k) => sd.fleets.map((f) => ({
      id: f.id,
      breaks: mode === 'breakBoth',
      ships: f.ships.map((sh) => ({ e: sh.e, ships: mode === 'sinkAll' || (mode === 'sinkFoe' && k === 1) ? 0 : sh.ships, wound: mode === 'holed' ? 0.99 : sh.wound })),
    })));
    const cmd: SeaBattleResultCommand = { kind: 'seaBattleResult', id: b.fleet, tick: w.tick, fleets };
    if (!finiteCommand(cmd) || !inRange(cmd, w.cells.w, w.cells.h)) { bump(`sea:${mode}:notInRange`); continue; }
    const h0 = s.hash();
    const stale = applyCommand(w, { ...cmd, tick: w.tick + 1 });
    if (stale === Refusal.None || s.hash() !== h0) lines.push(`${where}: a stale sea result (fleet ${b.fleet}) was taken or changed the world`);
    try { const r = applyCommand(w, cmd); bump(`sea:${mode}:${r === Refusal.None ? 'taken' : `refused${r}`}`); } catch (e) { lines.push(`${where}: sea ${mode} on fleet ${b.fleet} threw: ${String(e).slice(0, 200)}`); }
  }
  sane(s, where);
};
const acts = [];
for (let d = every; d < days; d += every) acts.push({ day: d, act: act(d) });
const t = performance.now();
let broken: string[] = [];
try { broken = worldBreaks({ seed, days, heroes, rules: [...RULE_SETS], acts }); } catch (e) { lines.push(`the run threw: ${String((e as Error).stack ?? e).slice(0, 600)}`); }
for (const l of [...broken, ...lines]) console.log(l);
console.log(JSON.stringify(count));
console.log(`seed ${seed}${heroes ? ' heroes' : ''} to day ${days}, results every ${every} days: ${broken.length} rules broken, ${lines.length} of this probe's own, ${Math.round((performance.now() - t) / 1000)} s`);
console.log('done:');
