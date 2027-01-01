import { describe, expect, it } from 'vitest';
import { Frame, frameOf, HATS, isShipFrame, shownFrame, smallFrameOf, UNIT_TYPE_LOOKS } from '../../src/shared/unitLooks';
import { shipHullShare } from '../../src/render/units/atlas';
import { ballClassOf, dressOf } from '../../src/render/units/ballShader';
import { DRESSES, dressReach } from '../../src/render/units/dress';
import { shipSideCells } from '../../src/render/units/ships';
import { BATTLE_FLEET_INCOME, economicAi, pickFleet, RESERVE_MONTHS, RICH_INCOME } from '../../src/sim/ai/economic';
import { cellOf } from '../../src/sim/data/terrain';
import { BUILD_MIX_1848, RULES_1848, SCENARIO_1848, TEMPLATES_1848 } from '../../src/sim/scenario1848';
import { RULES_1805 } from '../../src/sim/scenario1805';
import { Sim } from '../../src/sim/sim';
import { ARMOR_PEN } from '../../src/sim/systems/combat';
import { applyLoss, destroyFormation, elementIndex, equipFormation, settleFormation } from '../../src/sim/systems/elements';
import { burdenOf, nextTech, researchSystem, yearFor } from '../../src/sim/systems/research';
import { grantTechs, techMask } from '../../src/sim/tech';
import type { World } from '../../src/sim/world';
import en from '../../src/ui/i18n/en.json' with { type: 'json' };
import { historyText } from '../../src/ui/historyText';
import { hatsIn, lyingIn } from '../../src/worker/hats';
import { historyRows } from '../../src/worker/historyRows';
import { loadAssets } from '../../tools/headless/assets';
import { id1848 as id, tag1848 } from '../helpers/risingInvariants';

// ROADMAP R559c: the ironclads of the 1860s, from when and to whom, what one is worth against the ships of the line, who builds them, and what they look like; and the foot that fires lying
// down once its rifle loads at the breech.

const unit = (u: string): number => RULES_1848.units.findIndex((x) => x.id === u);
const tpl = (t: string): number => TEMPLATES_1848.findIndex((x) => x.id === t);
const tech = (t: string): number => RULES_1848.techs.findIndex((x) => x.id === t);
const IRON = techMask([tech('ironclads')]);
const sim = (size: 'S' | 'M' = 'S', seed = 1): Sim => new Sim({ scenario: '1848', seed, assets: loadAssets('1848', size), options: { size } });
const [FRA, ENG, HAB, SRD, BAV, SWI] = ['FRA', 'ENG', 'HAB', 'SRD', 'BAV', 'SWI'].map(id) as [number, number, number, number, number, number];

describe('an ironclad (ROADMAP R559)', () => {
  /** Who breaks off when `left` of one kind and `right` of another meet on the open Atlantic, and the share of its ships each has lost. */
  const meet = (seed: number, left: readonly [string, number], right: readonly [string, number]): { beaten: 'left' | 'right' | 'none'; lost: [number, number] } => {
    const s = sim('M', seed);
    const w = s.world;
    w.settings.aiEnabled = false;
    w.risings = null;
    for (const f of w.formations.ids()) destroyFormation(w, f);
    for (const x of [...w.wars.list]) w.wars.end(x);
    w.wars.start([HAB], [SRD], 0);
    s.step(1);
    const [x0, y0] = cellOf(-14, 46, w.cells.w, w.cells.h).map(Math.floor) as [number, number];
    const c = w.formations.cols;
    const ec = w.elements.cols;
    /** So many ships of a kind: the squadrons that hold them, with every other ship of theirs taken out. */
    const fleet = (n: number, [kind, count]: readonly [string, number], east: number): number[] => {
      const t = RULES_1848.templates.findIndex((r) => r.elements.some((e) => e.unit === unit(kind)));
      const out: number[] = [];
      for (let left = count; left > 0; ) {
        const f = w.formations.create();
        [c.nation[f], c.template[f], c.x[f], c.y[f], c.supply[f], c.org[f]] = [n, t, x0 + east + 0.5, y0 + 0.5, 1, 1];
        equipFormation(w, f, t);
        for (const e of elementIndex(w).get(f)!) {
          if (ec.unit[e] === unit(kind) && left > 0) left--;
          else applyLoss(w, e, ec.strength[e]!);
        }
        settleFormation(w, f);
        out.push(f);
      }
      return out;
    };
    const both = [fleet(HAB, left, 0), fleet(SRD, right, 0.1)] as const;
    const ships = (l: readonly number[]): number => l.reduce((n, f) => n + (w.formations.has(f) ? (elementIndex(w).get(f) ?? []).reduce((q, e) => q + ec.strength[e]!, 0) : 0), 0);
    const had = both.map(ships);
    for (let h = 0, met = false; h < 480; h++) {
      s.step(1);
      if (w.seaBattles.length > 0) met = true;
      else if (met) break;
    }
    const out = both.map((l) => l.every((f) => !w.formations.has(f) || c.retreat[f]! > 0));
    return { beaten: out[0] === out[1] ? 'none' : out[0] ? 'left' : 'right', lost: both.map((l, i) => 1 - ships(l) / had[i]!) as [number, number] };
  };

  it('beats two ships of the line, and is beaten by four; so do three of six', () => {
    for (const seed of [1, 2, 3, 4]) {
      expect(meet(seed, ['ironclad', 1], ['ship_of_the_line', 2]).beaten, `seed ${seed}, two`).toBe('right');
      expect(meet(seed, ['ironclad', 1], ['ship_of_the_line', 4]).beaten, `seed ${seed}, four`).toBe('left');
    }
    const { beaten, lost } = meet(5, ['ironclad', 3], ['ship_of_the_line', 6]);
    expect(beaten).toBe('right');
    expect(lost[0]).toBeLessThan(lost[1] / 2);
  });

  it('because no gun of the ships of 1848 goes through its side, and its own go through every other\'s; one ironclad\'s do not go through another\'s', () => {
    const iron = RULES_1848.units[unit('ironclad')]!;
    const ships = RULES_1848.units.filter((u) => u.domain === iron.domain && u.id !== 'ironclad');
    expect(ships.length).toBe(5);
    for (const u of ships) {
      expect(iron.armor, u.id).toBeGreaterThan(u.piercing);
      expect(iron.piercing, u.id).toBeGreaterThanOrEqual(u.armor);
    }
    expect(iron.armor).toBeGreaterThan(iron.piercing);
    expect(ARMOR_PEN).toBeLessThan(1);
    // And it is the dearest ship there is, for fewer men than a ship of the line's.
    const gold = (t: string): number => RULES_1848.templates[tpl(t)]!.gold;
    expect(gold('ironclad_squadron')).toBeGreaterThan(gold('line_squadron'));
    expect(iron.menPerUnit).toBeLessThan(RULES_1848.units[unit('ship_of_the_line')]!.menPerUnit);
  });

  it('is of 1848\'s world alone, last in its tables, which a save has by their place', () => {
    expect(unit('ironclad')).toBe(RULES_1848.units.length - 1);
    expect(tpl('ironclad_squadron')).toBe(TEMPLATES_1848.length - 1);
    expect(tech('ironclads')).toBe(RULES_1848.techs.length - 1);
    for (const x of [...RULES_1805.units, ...RULES_1805.templates]) expect(x.id).not.toMatch(/iron|steam/);
    // Nobody has one at the start.
    expect(SCENARIO_1848.fleets!.some((g) => JSON.stringify(g).includes('ironclad'))).toBe(false);
  });

  it('can be built from 1858, in Britain from 1857 and in France from 1855, by who has a port on the sea; its plans are for sale, and cost a state next to nothing, whatever its army', () => {
    const w = sim().world;
    const rule = RULES_1848.techs[tech('ironclads')]!;
    const others = RULES_1848.techs.map((_, i) => i).filter((i) => i !== tech('ironclads'));
    const next = (n: number, year: number): string | undefined => RULES_1848.techs[nextTech(w, n, year, others)]?.id;
    const ESP = id('ESP');
    expect([FRA, ENG, ESP].map((n) => yearFor(rule, n))).toEqual([1855, 1857, 1858]);
    expect([1854, 1855].map((y) => next(FRA, y))).toEqual([undefined, 'ironclads']);
    expect([1856, 1857].map((y) => next(ENG, y))).toEqual([undefined, 'ironclads']);
    expect([1857, 1858].map((y) => next(ESP, y))).toEqual([undefined, 'ironclads']);
    for (const n of [BAV, SWI]) expect(next(n, 1875)).toBeUndefined();
    // By its year among the arms, before the railways: it keeps nothing back from either.
    grantTechs(w, FRA, techMask(['rifled_musket', 'rifled_guns'].map(tech)));
    expect(RULES_1848.techs[nextTech(w, FRA, 1866, [])]?.id).toBe('ironclads');
    expect(RULES_1848.techs[nextTech(w, FRA, 1865, [])]?.id).toBe('ironclads');
    expect(rule.gold / rule.days).toBeLessThan(0.05 * (RULES_1848.techs[tech('rifled_musket')]!.gold / RULES_1848.techs[tech('rifled_musket')]!.days));
    for (const men of [1e4, 1e6]) expect(burdenOf(w, ENG, rule, new Map([[ENG, men]]))).toBe(1);
  });

  it('takes the place of the ship of the line in the yards of who can build it, and is built by states of a lesser income too', () => {
    const w = sim().world;
    const kinds = BUILD_MIX_1848.fleets!;
    const c = w.nations.cols;
    const pick = (n: number, income: number, gold: number): string | undefined => {
      c.gold[n] = gold;
      return TEMPLATES_1848[pickFleet(w, n, income, kinds)]?.id;
    };
    const rich = 1e5;
    expect(pick(ENG, BATTLE_FLEET_INCOME, rich)).toBe('line_squadron');
    expect(pick(HAB, RICH_INCOME, rich)).toBe('frigate_squadron');
    for (const n of [ENG, HAB]) grantTechs(w, n, IRON);
    expect(pick(ENG, BATTLE_FLEET_INCOME, rich)).toBe('ironclad_squadron');
    expect(pick(HAB, RICH_INCOME, rich)).toBe('ironclad_squadron');
    expect(pick(HAB, RICH_INCOME - 1, rich)).toBe('steam_squadron');
    // Who cannot pay for them yet builds what it can, but no ship of the line.
    const short = (income: number): number => RULES_1848.templates[tpl('ironclad_squadron')]!.gold + RESERVE_MONTHS * income - 1;
    expect(pick(ENG, BATTLE_FLEET_INCOME, short(BATTLE_FLEET_INCOME))).toBe('frigate_squadron');
    expect(pick(HAB, RICH_INCOME, short(RICH_INCOME))).toBe('frigate_squadron');
    expect(pick(FRA, BATTLE_FLEET_INCOME, short(BATTLE_FLEET_INCOME))).toBe('line_squadron');
  });

  it('is laid down in peace for a squadron of the line given up, so that a navy of wood over its share is made new; at war, or at sea, the wood stays', () => {
    const w = sim().world;
    const RUE = id('RUE');
    const c = w.nations.cols;
    const f = w.formations.cols;
    const wood = (): number[] => w.formations.ids().filter((i) => f.nation[i] === RUE && f.template[i] === tpl('line_squadron'));
    /** Its squadrons of the line, and what its yards build of ironclads and of anything else, after the ministers of a month's first. */
    const queued = (): number[] => w.production.ids().filter((i) => w.production.cols.nation[i] === RUE);
    const month = (k: number): [number, number, number] => {
      (w as { tick: number }).tick = (Date.UTC(1848, k, 1) - Date.UTC(1848, 0, 1)) / 3_600_000;
      for (const n of w.nations.ids()) [c.gold[n], c.manpower[n]] = [1e5, 1e5];
      economicAi(w.rules!.tables, BUILD_MIX_1848)(w);
      const yards = w.production.ids().filter((i) => w.production.cols.nation[i] === RUE).map((i) => TEMPLATES_1848[w.production.cols.template[i]!]!.id).filter((t) => t.endsWith('squadron'));
      return [wood().length, yards.filter((t) => t === 'ironclad_squadron').length, yards.filter((t) => t !== 'ironclad_squadron').length];
    };
    // As many squadrons of the line as Russia has in the sixties: more than its navy's share of what it takes in.
    while (wood().length < 20) {
      const [like, k] = [wood()[0]!, w.formations.create()];
      [f.nation[k], f.template[k], f.x[k], f.y[k], f.supply[k], f.org[k]] = [RUE, f.template[like]!, f.x[like]!, f.y[like]!, 1, 1];
      equipFormation(w, k, f.template[like]!);
      settleFormation(w, k);
    }
    const had = wood().length;
    expect(month(1), 'over its share, it lays nothing down').toEqual([had, 0, 0]);
    grantTechs(w, RUE, IRON);
    const war = w.wars.start([RUE], [SRD], w.tick);
    expect(month(2), 'at war').toEqual([had, 0, 0]);
    w.wars.end(war);
    // The weakest of those in port goes, not the weakest of all, which is at sea.
    const [afloat, weak] = wood() as [number, number];
    [f.strength[afloat], f.moving[afloat]] = [1, 1];
    f.strength[weak] = f.strength[weak]! - 100;
    const [crew, before] = [f.strength[weak]!, queued()];
    expect(month(3), 'in peace').toEqual([had - 1, 1, 0]);
    // Half its crews are men for the new ships, as half an army's are that is sent home.
    const taken = queued().filter((i) => !before.includes(i)).reduce((s, i) => s + RULES_1848.templates[w.production.cols.template[i]!]!.manpower, 0);
    expect(c.manpower[RUE]).toBeCloseTo(1e5 - taken + 0.5 * crew, 0);
    expect([afloat, weak].map((i) => w.formations.has(i))).toEqual([true, false]);
    expect(month(4), 'one at a time').toEqual([had - 1, 1, 0]);
  });

  it('is news when the first yards can build it and when a great power\'s can', () => {
    const w = sim().world;
    (w as { tick: number }).tick = (Date.UTC(1870, 0, 1) - Date.UTC(1848, 0, 1)) / 3_600_000;
    const told = (n: number): string | undefined => {
      for (const r of w.research.ids()) w.research.remove(r);
      const r = w.research.create();
      [w.research.cols.nation[r], w.research.cols.tech[r], w.research.cols.paid[r]] = [n, tech('ironclads'), RULES_1848.techs[tech('ironclads')]!.gold - 1e-6];
      // (Gold for its other lines too: the yards have what the arms of its army leave.)
      [w.nations.cols.research[n], w.nations.cols.gold[n]] = [1000, 1e5];
      const had = w.history.rows.length;
      researchSystem(w);
      w.nations.cols.research[n] = 0;
      return w.history.rows.length === had ? undefined : historyText(historyRows(w, (m) => `=${tag1848(m)}`, () => '').at(-1)!);
    };
    expect(told(FRA)).toBe("FRA's yards can build ironclads, the first in the world");
    expect(told(ENG)).toBe("ENG's yards can build ironclads");
    expect(told(id('HEL'))).toBeUndefined();
  });

  it('has a picture of its own in both looks, the longest hull of the century\'s ships, and a name', () => {
    expect(UNIT_TYPE_LOOKS).toContain('ironclad');
    const f = frameOf('bb', 'ironclad');
    expect(f).toBe(Frame.ironclad);
    expect(isShipFrame(f)).toBe(true);
    expect(smallFrameOf(f)).toBe(f);
    expect(dressOf(f)).toBe('ironclad');
    expect(new Set([Frame.lineShip, Frame.steamer, Frame.ironclad].map(ballClassOf)).size).toBe(3);
    expect(dressReach(DRESSES.ironclad)).toBeLessThanOrEqual(DRESSES.ironclad.quad);
    const metres = (k: number): number => shipSideCells(k, 1) * shipHullShare(k);
    for (const k of [Frame.lineShip, Frame.frigate, Frame.corvette, Frame.steamer, Frame.troopship]) expect(metres(f), String(k)).toBeGreaterThan(metres(k));
    for (const k of ['unit.ironclad', 'template.ironclad_squadron', 'tech.ironclads', 'panel.arms.ships', 'panel.arms.ships.old']) expect(en[k as keyof typeof en], k).toBeTruthy();
  });
});

describe('the foot of an army with breech-loaders (ROADMAP R559)', () => {
  it('fires lying down, in the classic look; that of any other stands in its ranks, and nobody marches so', () => {
    const feet = [Frame.shako, Frame.bicorne, Frame.feltHat, Frame.furHat, ...HATS.map((h) => Frame[h])];
    for (const f of feet) expect([shownFrame(f, true, true), shownFrame(f, true, false), shownFrame(f, false, true)], String(f)).toEqual([Frame.prone, f, f]);
    for (const f of [Frame.horse, Frame.fieldGun, Frame.lineShip, Frame.ironclad]) expect(shownFrame(f, true, true), String(f)).toBe(f);
  });

  it('is who knows it: Prussia\'s from the day it has the needle gun; nobody\'s in a world without', () => {
    const w: World = sim().world;
    const PRE = id('PRE');
    expect([PRE, FRA].map(lyingIn(w))).toEqual([false, false]);
    grantTechs(w, PRE, techMask([tech('breech_loader')]));
    expect([PRE, FRA].map(lyingIn(w))).toEqual([true, false]);
    (w as { rules: unknown }).rules = { ...RULES_1848, techs: [] };
    expect(lyingIn(w)(PRE)).toBe(false);
    expect(hatsIn({ hats: [], nations: [] }, 1870)(PRE)).toBeUndefined();
  });
});
