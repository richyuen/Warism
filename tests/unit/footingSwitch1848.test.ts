import { describe, expect, it } from 'vitest';
import { economicAi } from '../../src/sim/ai/economic';
import { AiLayer } from '../../src/sim/ai/layers';
import { callsUp, callUp, leaveOf } from '../../src/sim/footing';
import { BUILD_MIX_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { applyCommand } from '../../src/sim/tick';
import type { World } from '../../src/sim/world';
import { loadAssets } from '../../tools/headless/assets';
import { id1848 as id } from '../helpers/risingInvariants';

// ROADMAP R589, part b: the player says whether the army stands on a footing of peace or of war.

const PRE = id('PRE');
/** Prussia played, its army twice what it was for what it takes in. */
function played(): { s: Sim; w: World } {
  const s = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
  const w = s.world;
  w.settings.player = PRE;
  w.playerAi &= ~AiLayer.economy;
  for (const n of w.nations.ids()) [w.nations.cols.gold[n], w.nations.cols.manpower[n]] = [0, 200_000];
  w.footing.get(PRE)!.share /= 2;
  return { s, w };
}
const men = (w: World, n: number): number => w.formations.ids().reduce((s, i) => s + (w.formations.cols.nation[i] === n && !w.isFleet(i) ? w.formations.cols.strength[i]! : 0), 0);
const month = (w: World, k: number): void => {
  (w as { tick: number }).tick = Math.round((Date.UTC(1848, k, 1) - Date.UTC(1848, 0, 1)) / 36e5);
  economicAi(w.rules!.tables, BUILD_MIX_1848)(w);
};
const set = (w: World, peace: boolean): number => applyCommand(w, { kind: 'setFooting', nation: PRE, peace });

describe('the footing of the player\'s army (ROADMAP R589)', () => {
  it('stays on that of war until the player says otherwise; on that of peace a tenth goes home a month; and back again', () => {
    const { w } = played();
    const had = men(w, PRE);
    for (const k of [1, 2]) month(w, k);
    expect([men(w, PRE), leaveOf(w, PRE)]).toEqual([had, 0]);
    expect(set(w, true)).toBe(0);
    for (const k of [3, 4]) month(w, k);
    expect(men(w, PRE)).toBeLessThan(0.85 * had);
    expect(leaveOf(w, PRE)).toBeGreaterThan(0.15 * had);
    // Back on that of war: all of them in four weeks.
    expect(set(w, false)).toBe(0);
    expect(callsUp(w, PRE)).toBe(true);
    for (let d = 0; d < 28; d++) {
      (w as { tick: number }).tick += 24;
      callUp(w);
    }
    expect(men(w, PRE)).toBeGreaterThan(0.995 * had);
  }, 60_000);

  it('a war calls them back whatever it says; and what it says already is no order', () => {
    const { w } = played();
    set(w, true);
    expect(set(w, true)).not.toBe(0);
    month(w, 1);
    expect(leaveOf(w, PRE)).toBeGreaterThan(0);
    w.wars.start([PRE], [id('DEN')], w.tick);
    expect(callsUp(w, PRE)).toBe(true);
  }, 60_000);

  it('is saved with the game', () => {
    const { s, w } = played();
    set(w, true);
    const t = new Sim({ scenario: '1848', seed: 1, assets: loadAssets('1848', 'S'), options: { size: 'S' } });
    t.load(s.save());
    expect([...t.world.standsDown]).toEqual([PRE]);
    expect(t.hash()).toBe(s.hash());
  }, 60_000);
});
