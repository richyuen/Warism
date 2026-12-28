import { describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { Sim } from '../../src/sim/sim';
import { declareWar } from '../../src/sim/systems/war';
import { loadAssets } from '../../tools/headless/assets';
import { boundOf, diploBreaks, liftBreaks } from '../helpers/diploInvariants';
import { id1848 } from '../helpers/risingInvariants';
import { worldBreaks } from '../helpers/worldInvariants';

// ROADMAP R523 (ADR-1413): Europe in 1848 keeps the rules every other world keeps. The two checkers of ADR-803 and ADR-804 on
// its first three years, with the wars a player or God could declare tried on the way; decades of ten seeds by hand:
// `npx tsx tools/diag/diploInvariants.ts <seed> scenario 10950 <probe days> 4 --world 1848 --size M`.

describe('the checker of a war over the sea', () => {
  it('asks no lift of a war declared by the land of a vassal that the same hour took (seed 6 at M, 11 December 1851)', () => {
    const w = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } } as never).world;
    const [srd, mrc, vne] = ['SRD', 'MRC', 'VNE'].map(id1848) as [number, number, number];
    w.nations.cols.overlord[vne] = srd;
    const bound = boundOf(w);
    declareWar(w, srd, mrc);
    const row = (kind: number, a: number, b: number): number[] => [w.tick, kind, a, b, NaN, NaN];
    const declared = row(EventKind.WarDeclared, srd, mrc);
    expect(liftBreaks(w, declared, new Map(), new Set(), bound)).toHaveLength(1);
    expect(liftBreaks(w, [...declared, ...row(EventKind.NationEliminated, id1848('MOD'), 0)], new Map(), new Set(), bound)).toHaveLength(1);
    expect(liftBreaks(w, [...declared, ...row(EventKind.NationEliminated, vne, 0)], new Map(), new Set(), bound)).toEqual([]);
  });
});

describe('Europe in 1848 keeps the rules of every other world', () => {
  it('seed 2, three years: no land held at peace, no silent exit, no war in a realm, no bond refused, no rising out of turn but a drawn one', () => {
    expect(diploBreaks({ seed: 2, diplomacy: 'scenario', world: '1848', size: 'S', days: 1095, probeDays: [90, 280, 700], perKind: 4 })).toEqual([]);
  }, 300_000);

  it('seed 7, three years, two of its states in debt: gold, fleets, bonds and supply', () => {
    expect(worldBreaks({ seed: 7, world: '1848', size: 'S', days: 1095, bankrupt: [['SRD', -800], ['DEN', -500]] })).toEqual([]);
  }, 300_000);
});
