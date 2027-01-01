import { planOf } from '../../src/app/diorama/handover';
import { Refusal } from '../../src/shared/commands';
import { EventKind } from '../../src/shared/events';
import { resultCommand, withoutLate, type GameBattle } from '../../src/shared/gameBattle';
import { elementIndex } from '../../src/sim/systems/elements';
import { gameBattles, handedBattle, type BattleNames } from '../../src/sim/systems/gameBattle';
import { applyCommand } from '../../src/sim/tick';
import type { World } from '../../src/sim/world';
import { EUROPE } from './europeFiles';

// ROADMAP R560, ADR-1461 (as ADR-804 asks of every feature that brings rules): a player who fights a world's battles by hand, for the checkers. It takes one of those on offer now and then, holds
// what it is handed against the world, gives back a result made up by its own luck (the page's two AIs fight whole battles in `tools/diorama/fromSave.ts --compare`), and looks at what the world made
// of it; then the hour goes on, and every other rule of battles, wars and sieges with it.
//   handed   a battle on offer has someone in the fight on either side, of nations at war with each other, and no formation twice; each has the men, horse or guns that it has in the world, all of them
//            of kinds that the page has a ball for; and a side is worth what its nations' men are;
//   taken    once its result is in, each formation has what that left it, and its order is no higher than it was; one with nothing left is gone; one of a beaten army that goes back is without its
//            stragglers too, the file's `battles.taken` of its men at the most;
//   broke    who broke is on the way back, or has no way and stays; who did not stays in the fight, but with a camp that is beaten;
//   told     a battle that ends with it has its end and its toll in the news, won by nobody of the side that broke;
//   again    it is not on offer again in that hour.

/** Of `taken`: as many battalions and batteries as a formation has, and some. */
const ROUNDED = 30;

/** What a formation gives back. */
type Given = { id: number; elements: { unit: string; strength: number }[]; org: number; retreats: boolean; arrived: boolean };

/** What each formation of `g` has in the world: by the name of its kind, its men, horse or guns. */
function inWorld(w: World, g: GameBattle, names: BattleNames): Map<number, Map<string, number>> {
  const of = elementIndex(w);
  const ec = w.elements.cols;
  return new Map(
    g.sides.flatMap((s) => s.formations).map((f) => {
      const by = new Map<string, number>();
      for (const e of w.formations.has(f.id) ? (of.get(f.id) ?? []) : []) if (ec.strength[e]! > 0) by.set(names.units[ec.unit[e]!]!, (by.get(names.units[ec.unit[e]!]!) ?? 0) + ec.strength[e]!);
      return [f.id, by];
    }),
  );
}

/** What is wrong with `g` as it is handed over (`handed`). */
export function handedBreaks(w: World, g: GameBattle, names: BattleNames): string[] {
  const c = w.formations.cols;
  const out: string[] = [];
  const say = (line: string): void => void out.push(`handed: the battle of ${g.sides[0].tag} and ${g.sides[1].tag} ${line}`);
  const [ours, theirs] = g.sides.map((s) => [...new Set(s.formations.map((f) => c.nation[f.id]!))]) as [number[], number[]];
  if (ours.length === 0 || theirs.length === 0) say('has nobody on a side');
  else if (!ours.some((a) => theirs.some((b) => w.wars.atWar(a, b)))) say('is between states at peace');
  const ids = g.sides.flatMap((s) => s.formations.map((f) => f.id));
  if (new Set(ids).size !== ids.length) say('has a formation twice');
  const has = inWorld(w, g, names);
  for (const f of g.sides.flatMap((s) => s.formations)) {
    const given = new Map<string, number>();
    for (const e of f.elements) given.set(e.unit, (given.get(e.unit) ?? 0) + e.strength);
    const real = has.get(f.id)!;
    if (given.size !== real.size || [...given].some(([u, n]) => real.get(u) !== n)) say(`gives a formation ${[...given].map(([u, n]) => `${n} ${u}`).join(', ')}, and it has ${[...real].map(([u, n]) => `${n} ${u}`).join(', ')}`);
  }
  const { skipped, forces, worth: fields } = planOf(g);
  if (skipped.length > 0) say(`has what the page has no ball for: ${skipped.join(', ')}`);
  else if (forces.some((f, k) => f.length !== g.sides[k]!.formations.length)) say('loses a formation on its way to the page');
  for (const [k, s] of g.sides.entries()) {
    const men = s.formations.reduce((k, f) => k + c.strength[f.id]!, 0);
    const worth = s.formations.reduce((k, f) => k + c.strength[f.id]! * (w.warfare?.worthOf(w, c.nation[f.id]!) ?? 1), 0) / Math.max(1, men);
    if (Math.abs((s.worth ?? 1) - worth) > 0.001) say(`has ${s.tag}'s men worth ${s.worth ?? 1}, and they are worth ${worth.toFixed(3)}`);
    else if (w.warfare && Math.abs((fields?.[k] ?? 1) - (s.worth ?? 1)) > 1e-9) say(`has ${s.tag}'s men worth ${s.worth ?? 1}, and the page takes them for ${fields?.[k] ?? 1}`);
  }
  return out;
}

/** What the world has of `g` before its result is taken, for `takenBreaks`. */
export function beforeTaken(w: World): { org: Float32Array; retreat: number[]; events: number } {
  const c = w.formations.cols;
  return { org: Float32Array.from(c.org), retreat: Array.from(c.retreat), events: w.out.events.length };
}

/** What is wrong with what the world made of `given` (`taken`, `broke`, `told`, `again`), which it has just taken; `was` before it. */
export function takenBreaks(w: World, g: GameBattle, asked: number, given: readonly Given[], was: ReturnType<typeof beforeTaken>, names: BattleNames): string[] {
  const c = w.formations.cols;
  const out: string[] = [];
  const say = (rule: string, line: string): void => void out.push(`${rule}: after the battle of ${g.sides[0].tag} and ${g.sides[1].tag} by hand ${line}`);
  const has = inWorld(w, g, names);
  const e = w.out.events;
  const ends: number[] = [];
  for (let i = was.events; i < e.length; i += 6) if (e[i + 1] === EventKind.MajorBattleEnded) ends.push(i);
  const broke = new Set(given.filter((f) => f.retreats).map((f) => f.id));
  const stragglers = ends.length > 0 && names.world ? EUROPE[names.world].warfare.battles.taken : 0;
  const nationOf = new Map(given.filter((f) => w.formations.has(f.id)).map((f) => [f.id, c.nation[f.id]!]));
  for (const f of given) {
    const real = has.get(f.id)!;
    const left = f.elements.filter((x) => x.strength > 0);
    const back = stragglers > 0 && (broke.has(f.id) || c.retreat[f.id]! > 0);
    const as = (x: { unit: string; strength: number }): boolean => {
      const n = real.get(x.unit) ?? 0;
      // (A share is taken of each of its battalions and batteries, to the next whole man.)
      return back ? n <= x.strength && n >= x.strength * (1 - stragglers) - ROUNDED : n === x.strength;
    };
    if (left.length === 0 ? w.formations.has(f.id) : !left.every(as) || [...real.keys()].some((u) => !left.some((x) => x.unit === u))) say('taken', `a formation has ${[...real].map(([u, n]) => `${n} ${u}`).join(', ') || 'nobody'}, and ${left.map((x) => `${x.strength} ${x.unit}`).join(', ') || 'nobody'} came back`);
    if (!w.formations.has(f.id)) continue;
    if (c.org[f.id]! > was.org[f.id]! + 1e-6) say('taken', 'a formation has more order than before');
    if (broke.has(f.id) && c.retreat[f.id] === 0 && c.moving[f.id] === 1) say('broke', 'one that broke marches as if it had not');
    if (!broke.has(f.id) && ends.length === 0 && c.retreat[f.id] !== 0 && was.retreat[f.id] === 0) say('broke', 'one that stood is on the way back, and no battle was lost');
  }
  if (ends.length > 1) say('told', `${ends.length} battles ended`);
  for (const i of ends) {
    if (e[i + 7] !== EventKind.BattleToll) say('told', 'its end has no toll');
    if ([...broke].some((id) => nationOf.get(id) === e[i + 3])) say('told', 'who broke has won it');
  }
  if (handedBattle(w, asked, names)) say('again', 'it is on offer again');
  return out;
}

export class RandomHands {
  /** The battles it was handed, those that ended the game's own battle, those given up at once, and those that nobody broke in. */
  readonly told = { handed: 0, decided: 0, yielded: 0, drawn: 0 };

  /** `next`: its luck, 0 to 1, no draw of the world's. `every`: an hour in so many it looks for a battle. */
  constructor(
    private readonly names: BattleNames,
    private readonly next: () => number,
    private readonly every = 48,
  ) {}

  /** Between two hours, whatever watches the world having looked at it: a battle by hand, or none. What the world's rules say of it. */
  hour(w: World): string[] {
    const { next, names, told } = this;
    if (next() * this.every >= 1) return [];
    const on = gameBattles(w).filter((b) => handedBattle(w, b.formation, names));
    if (on.length === 0) return [];
    const asked = on[Math.floor(next() * on.length)]!.formation;
    const g = withoutLate(handedBattle(w, asked, names)!);
    const out = handedBreaks(w, g, names);
    told.handed++;
    const c = w.formations.cols;
    const lost = (next() < 0.5 ? 0 : 1) as 0 | 1;
    const yields = next() < 1 / 6;
    const stood = !yields && next() < 0.15;
    if (yields) told.yielded++;
    if (stood) told.drawn++;
    // Half of the beaten sides break to the last formation; of the others some stay.
    const all = yields || next() < 0.5;
    const given = g.sides.flatMap((s, k): Given[] =>
      s.formations.map((f) => {
        // One in twenty of the beaten is cut down to the last man.
        const cut = k === lost && !yields && next() < 0.05;
        const share = yields ? 0 : cut ? 1 : next() * (k === lost ? 0.25 : 0.12);
        return {
          id: f.id, arrived: true, org: c.org[f.id]! * (k === lost ? 0.3 : 0.5 + 0.5 * next()), retreats: k === lost && !stood && (all || next() < 0.5),
          elements: f.elements.map((e) => ({ unit: e.unit, strength: Math.floor(e.strength * (1 - share)) })),
        };
      }),
    );
    const was = beforeTaken(w);
    const why = applyCommand(w, resultCommand(g, asked, { formations: given, wings: [] }));
    if (why !== Refusal.None) return [...out, `taken: the result of the battle of ${g.sides[0].tag} and ${g.sides[1].tag} is refused (${why})`];
    for (let i = was.events; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === EventKind.MajorBattleEnded) told.decided++;
    return [...out, ...takenBreaks(w, g, asked, given, was, names)];
  }
}
