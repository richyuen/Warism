import { describe, expect, it } from 'vitest';
import hats1805 from '../../data/scenarios/1805/hats.json' with { type: 'json' };
import hats1848 from '../../data/scenarios/1848/hats.json' with { type: 'json' };
import { markerProp } from '../../src/render/units/markers';
import { dayOfIso } from '../../src/shared/calendar';
import { NATION_STRIDE, NationField, type FromWorker, type Snapshot } from '../../src/shared/protocol';
import { Frame, type Hat, hatNumber, HATS, isFootFrame, UNIT_TYPE_LOOKS, type UnitTypeLook, type Worn, wornBy, wornOf } from '../../src/shared/unitLooks';
import { contentOf } from '../../src/sim/content';
import { HatsFile } from '../../src/sim/data/schemas';
import { Sim } from '../../src/sim/sim';
import { iconOf } from '../../src/ui/unitIcons';
import { hatsIn } from '../../src/worker/hats';
import { SimServer } from '../../src/worker/server';
import { loadAssets } from '../../tools/headless/assets';

// ROADMAP R557: whose foot wears what in 1805 and 1848, from pages that say so (DATA_SOURCES.md), on the map, on the markers and in the panels.

type Old = '1805' | '1848';
const TAGS = (y: Old): string[] => contentOf(y).nations.map((n) => n.tag);
/** By tag, what a nation's regular foot wears by the table in a year, where it is not its units' own. */
const worn = (y: Old, year: number): Record<string, Hat> => {
  const of = hatsIn(contentOf(y), year);
  return Object.fromEntries(TAGS(y).flatMap((tag, i) => (of(i + 1) ? [[tag, of(i + 1)!.hat]] : [])));
};
/** Whose militia wear it too. */
const militias = (y: Old, year: number): string[] => {
  const of = hatsIn(contentOf(y), year);
  return TAGS(y).filter((_, i) => of(i + 1)?.militia).sort();
};
const pick = (w: Record<string, Hat>, ...tags: string[]): (Hat | undefined)[] => tags.map((t) => w[t]);

describe('the hats of the foot by nation (ROADMAP R557)', () => {
  it('are those of the time: in September 1805 France, Prussia and Spain in bicornes, Russia and Britain in shakos, Austria and Bavaria in helmets with a crest', () => {
    const w = worn('1805', 1805);
    expect(pick(w, 'FRA', 'PRE', 'ESP', 'PTG', 'DEN', 'SVE', 'ITK')).toEqual(Array(7).fill(undefined));
    expect(pick(w, 'ENG', 'RUE', 'HAB', 'BAV', 'WUR', 'BAD')).toEqual(['shako', 'shako', 'crestedHelmet', 'crestedHelmet', 'crestedHelmet', 'crestedHelmet']);
    expect(pick(w, 'OTT', 'MIS', 'ALR', 'MRC', 'PSA', 'CIR')).toEqual(['feltCap', 'feltCap', 'feltCap', 'fez', 'furHat', 'furHat']);
    // Beyond Europe the militia too: there Algiers and Persia have nobody else, and a felt hat with a feather was not theirs.
    expect(militias('1805', 1805)).toEqual(['ALR', 'CIR', 'IMA', 'MIS', 'MRC', 'OTT', 'PSA', 'TNS', 'TRP']);
    // The shako comes to one after the other: France's line has it at Friedland, Prussia's after it, Austria's after Wagram, and all others by the Russian war.
    const first = (tag: string): number => [...Array(12).keys()].map((k) => 1805 + k).find((year) => worn('1805', year)[tag] === 'shako') ?? Infinity;
    expect(['ENG', 'FRA', 'PTG', 'PRE', 'ESP', 'HAB', 'WUR', 'BAD', 'DEN', 'POL', 'SVE', 'BAV', 'OTT'].map(first)).toEqual([1805, 1807, 1807, 1808, 1809, 1810, 1811, 1811, 1811, 1811, 1815, Infinity, Infinity]);
  });

  it('in 1848 Prussia, Russia and Sweden in helmets with a spike, Bavaria in its crest, the Ottomans and Egypt in the fez, all others in the shako; Russia again from 1856', () => {
    const of = (year: number): Record<string, string[]> => {
      const by: Record<string, string[]> = {};
      for (const [tag, hat] of Object.entries(worn('1848', year))) (by[hat] ??= []).push(tag);
      return by;
    };
    const always = { crestedHelmet: ['BAV'], fez: ['OTT', 'MIS', 'TNS', 'MRC'], furHat: ['PSA', 'CIR', 'IMA'] };
    const sorted = (r: Record<string, string[]>): Record<string, string[]> => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [...v].sort()]));
    expect(sorted(of(1848))).toEqual(sorted({ ...always, spikedHelmet: ['PRE', 'RUE', 'SVE'] }));
    expect(sorted(of(1855))).toEqual(sorted(of(1848)));
    expect(sorted(of(1856))).toEqual(sorted({ ...always, spikedHelmet: ['PRE', 'SVE'], shako: ['RUE'] }));
    expect(sorted(of(1878))).toEqual(sorted(of(1856)));
    expect(militias('1848', 1848)).toEqual(['CIR', 'IMA', 'MIS', 'MRC', 'OTT', 'PSA', 'TNS']);
  });

  it('come from a table whose nations are the scenario\'s, each with where it is from; a nation\'s rows are in the order of the years', () => {
    for (const [y, file] of [['1805', hats1805], ['1848', hats1848]] as const) {
      const { hats } = HatsFile.parse(file);
      expect(hats.filter((h) => h.nation && !TAGS(y).includes(h.nation)), y).toEqual([]);
      // None is drawn for nothing: a row says something else than the row before it, and begins before the game is over.
      for (const h of hats) expect(h.from, `${y} ${h.nation}`).toBeLessThan(y === '1805' ? 1816 : 1879);
    }
    const row = (nation: string, hat: Hat, from: number) => ({ nation, hat, from, note: 'x' });
    expect(HatsFile.safeParse({ hats: [row('FRA', 'shako', 1807), row('PRE', 'shako', 1800), row('FRA', 'fez', 1808)] }).success).toBe(true);
    expect(HatsFile.safeParse({ hats: [row('FRA', 'shako', 1807), row('FRA', 'fez', 1807)] }).success).toBe(false);
    expect(HatsFile.safeParse({ hats: [{ ...row('FRA', 'shako', 1807), hat: 'horse' }] }).success).toBe(false);
  });

  it('a nation that no row names wears what is said for all, one that has a row nothing before its year; a nation founded in the game is none of the table', () => {
    const table = { nations: contentOf('1805').nations, hats: [{ nation: 'FRA', hat: 'shako' as const, from: 1807, note: '' }, { hat: 'fez' as const, from: 1806, note: '' }] };
    const [FRA, HAB] = ['FRA', 'HAB'].map((t) => TAGS('1805').indexOf(t) + 1) as [number, number];
    const at = (year: number) => [FRA, HAB, 900].map((id) => hatsIn(table, year)(id)?.hat);
    expect([1805, 1806, 1807].map(at)).toEqual([[undefined, undefined, undefined], [undefined, 'fez', 'fez'], ['shako', 'fez', 'fez']]);
    for (const y of ['1938', '1938h', 'random', 'toy'] as const) expect(contentOf(y).hats, y).toEqual([]);
  });

  it('are worn by the regular foot, line and light, where a row says so by the militia too, and by nobody else', () => {
    for (const hat of HATS) {
      expect(isFootFrame(Frame[hat]), hat).toBe(true);
      for (const look of UNIT_TYPE_LOOKS) {
        expect(wornBy(look, { hat }), `${look}, ${hat}`).toBe(look === 'bicorne' || look === 'shako' ? hat : look);
        expect(wornBy(look, { hat, militia: true }), `${look}, ${hat} with the militia`).toBe(look === 'bicorne' || look === 'shako' || look === 'feltHat' ? hat : look);
      }
      // As one number in a nation's row, and back.
      for (const w of [{ hat }, { hat, militia: true as const }]) expect(wornOf(hatNumber(w))).toEqual(w);
    }
    expect(new Set(HATS.flatMap((hat) => [hatNumber({ hat }), hatNumber({ hat, militia: true })])).size).toBe(2 * HATS.length);
    expect([hatNumber(undefined), wornOf(0)]).toEqual([0, undefined]);
    for (const look of [...UNIT_TYPE_LOOKS, undefined]) expect(wornBy(look, undefined)).toBe(look);
    expect(wornBy(undefined, { hat: 'fez', militia: true })).toBeUndefined();
  });

  /** A world of the time in the worker: its last snapshot, with the battalions about one formation. */
  function server(y: Old): { sim: Sim; at: (f: number) => Snapshot } {
    let last: Snapshot | null = null;
    const s = new SimServer((m: FromWorker) => {
      if (m.type === 'snapshot') last = m.snap;
    });
    const sim = new Sim({ scenario: y, seed: 1, assets: loadAssets(y, 'M'), options: { size: 'M' } });
    s.sim = sim;
    const at = (f: number): Snapshot => {
      const { x, y: north } = sim.world.formations.cols;
      // An answer it owes, as the hour has changed, comes with the word that the last one is done with: that one is let go too.
      while (last) {
        const { seq, buffers }: Snapshot = last;
        last = null;
        s.handle({ type: 'ack', seq, buffers }, 0);
      }
      s.handle({ type: 'subscribe', sub: { bbox: [x[f]! - 0.05, north[f]! - 0.05, x[f]! + 0.05, north[f]! + 0.05], z: 7, tier: 2, wantsElements: true } }, 0);
      return last!;
    };
    return { sim, at };
  }
  const NAMES = Object.fromEntries(Object.entries(Frame).map(([k, v]) => [v, k]));

  it('are on every battalion the page is sent, and in each nation\'s row for its markers; at the turn of the year they change', () => {
    const { sim, at } = server('1848');
    const w = sim.world;
    const { templates } = contentOf('1848');
    const f = w.formations.cols;
    /** The first formation of a nation with a battalion of a type, and what its battalions are drawn as, by type. */
    const drawn = (tag: string, type: string): Record<string, string[]> => {
      const n = TAGS('1848').indexOf(tag) + 1;
      const k = w.formations.ids().find((q) => f.nation[q] === n && templates[f.template[q]!]!.elements.some((e) => e.type === type))!;
      const { elements: e, nations } = at(k);
      const out: Record<string, Set<string>> = {};
      for (let i = 0; i < e.count; i++) if (e.formation[i] === k) (out[w.rules!.units[w.elements.cols.unit[e.id[i]!]!]!.id] ??= new Set()).add(NAMES[e.frame[i]!]!);
      const row = [...Array(nations.count).keys()].find((i) => nations.data[i * NATION_STRIDE + NationField.id] === n)!;
      const wears = wornOf(nations.data[row * NATION_STRIDE + NationField.hat]!);
      out.row = new Set([wears ? `${wears.hat}${wears.militia ? ', the militia too' : ''}` : 'none']);
      return Object.fromEntries(Object.entries(out).map(([t, s]) => [t, [...s]]));
    };
    const now = (): unknown[] => [drawn('PRE', 'line_infantry'), drawn('RUE', 'line_infantry'), drawn('FRA', 'line_infantry'), drawn('OTT', 'conscript_infantry')].map((d) => [d.line_infantry ?? d.conscript_infantry, d.row, d.field_guns]);
    const [guns, prussia, ottomans] = [['fieldGun'], [['spikedHelmet'], ['spikedHelmet'], ['fieldGun']], [['fez'], ['fez, the militia too'], ['fieldGun']]];
    expect(now()).toEqual([prussia, [['spikedHelmet'], ['spikedHelmet'], guns], [['shako'], ['none'], guns], ottomans]);
    // Sweden's militia keep their felt hats beside its line's helmets.
    expect(drawn('SVE', 'militia')).toEqual({ militia: ['feltHat'], row: ['spikedHelmet'] });
    // Tunis, which has nobody else, wears the fez.
    expect(drawn('TNS', 'militia')).toEqual({ militia: ['fez'], row: ['fez, the militia too'] });
    // The last hour of 1855, and the first of 1856.
    w.tick = 24 * (dayOfIso('1856-01-01') - w.startDay) - 1;
    expect(drawn('RUE', 'line_infantry').row).toEqual(['spikedHelmet']);
    w.tick++;
    expect(now()).toEqual([prussia, [['shako'], ['shako'], guns], [['shako'], ['none'], guns], ottomans]);
  }, 60_000);

  it('are on a formation\'s marker what they are on its battalions, and in the panels a picture of their own', () => {
    const line = contentOf('1848').templates.find((t) => t.id === 'line_division')!;
    const militia = contentOf('1848').templates.find((t) => t.id === 'militia_brigade')!;
    const looks = new Map(contentOf('1848').rules.units.map((u) => [u.id, u.look]));
    const info = (t: typeof line) => ({ nameKey: `template.${t.id}`, symbol: 'infantry' as const, domain: 0, look: looks.get(t.elements[0]!.type)! });
    const pictures = new Set<string>();
    for (const hat of HATS) {
      const all: Worn = { hat, militia: true };
      expect(markerProp('infantry', wornBy(info(line).look, { hat })), hat).toBe(hat);
      expect(iconOf(info(line), { hat }), hat).toBe(hat);
      pictures.add(iconOf(info(line), { hat }));
      expect(iconOf(info(militia), { hat }), hat).toBe('feltHat');
      expect([iconOf(info(militia), all), markerProp('infantry', wornBy(info(militia).look, all))], hat).toEqual([hat, hat]);
    }
    expect(pictures.size).toBe(HATS.length);
    expect(iconOf(info(line))).toBe('shako');
    // Mountaineers keep their peaks, and 1938's have no hat to change.
    expect(iconOf({ nameKey: 'template.mountain_band', symbol: 'mountain', domain: 0, look: 'furHat' as UnitTypeLook }, { hat: 'fez', militia: true })).toBe('mountain');
    expect(iconOf({ nameKey: 'template.infantry_div', symbol: 'infantry', domain: 0 }, { hat: 'fez', militia: true })).toBe('infantry');
  });
});
