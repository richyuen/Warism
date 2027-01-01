import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EventKind } from '../../src/shared/events';
import { HISTORY_ROLES, type HistoryRow } from '../../src/shared/history';
import { SCENARIO_INFO } from '../../src/shared/scenarios';
import { SCENARIO_1805 } from '../../src/sim/scenario1805';
import { SCENARIO_1848 } from '../../src/sim/scenario1848';
import { historyText } from '../../src/ui/historyText';
import { callShort, displayName, fullName, listName, shortName, t, type MessageKey } from '../../src/ui/i18n';
import en from '../../src/ui/i18n/en.json' with { type: 'json' };
import { nationMatches } from '../../src/ui/nationFind';

// ROADMAP R558 (ADR-1458): in Europe's worlds a state is called by its short name in every text and list; the map and the head of its panel have the whole
// one, and 1938 calls each as it did.
const TEXTS = en as Record<string, string>;
const OLD = ['1805', '1848'] as const;
const SCENARIOS = { '1805': SCENARIO_1805, '1848': SCENARIO_1848 };
const SHORT = {
  ENG: 'Britain', RUE: 'Russia', HAB: 'Austria', OTT: 'Turkey', NAP: 'Naples', PAP: 'the Papal States', NED: 'the Netherlands', MES: 'Schwerin', MEZ: 'Strelitz', THU: 'Thuringia', IMA: 'the Imamate',
  EMR: 'Mascara', ITK: 'Italy', LUC: 'Lucca', BAT: 'Holland', ORN: 'Fulda', SWB: 'Waldburg', ION: 'the Seven Islands', JNT: 'the Junta',
};
/** The names a state takes with a new government, and what it is called under each: as before, but for the Pope's land without the Pope. */
const TAKEN = { FRR: ['FRA', 'France'], RMR: ['PAP', 'Rome'], BDR: ['BAD', 'Baden'] } as const;
/** The whole names that a text of Europe's worlds may not have: those longer than the short one. */
const WHOLE = [...Object.keys(SHORT), ...Object.keys(TAKEN)].map((tag) => TEXTS[`nation.${tag}`]!).filter((v) => !Object.values(SHORT).some((s) => s === `the ${v}`));

afterEach(() => callShort(false));

describe('the table', () => {
  it('has these states, each of 1805 or 1848, and no two of a world by one name', () => {
    const table = Object.fromEntries(Object.entries(TEXTS).filter(([k]) => /^nation\.\w+\.short$/.test(k)).map(([k, v]) => [k.split('.')[1], v]));
    expect(table).toEqual({ ...SHORT, ...Object.fromEntries(Object.entries(TAKEN).map(([as, [, name]]) => [as, name])) });
    const tags = OLD.map((id) => SCENARIO_INFO[id].nationTags);
    for (const tag of Object.keys(SHORT)) expect(tags.some((l) => l.includes(tag)), tag).toBe(true);
    for (const l of tags) {
      const names = l.map((tag) => shortName(`nation.${tag}`));
      expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
    }
    expect(OLD.map((id) => SCENARIO_INFO[id].shortNames)).toEqual([true, true]);
    expect(['1938', '1938h', 'random', 'toy'].filter((id) => SCENARIO_INFO[id as '1938'].shortNames)).toEqual([]);
  });

  it('has the names a state takes in a game: the French Republic is France as the kingdom was', () => {
    // A rising's and a union's (`as`), those that change the name and not the flag alone.
    const taken = OLD.flatMap((id) => [...SCENARIOS[id].risings!.flatMap((r) => ('as' in r && r.as ? [[r.as, r.nation] as const] : [])), ...(SCENARIOS[id].unions ?? []).map((u) => [u.as, u.lead] as const)]);
    expect(taken.length).toBeGreaterThan(5);
    const renamed = taken.filter(([as, of]) => TEXTS[`nation.${as}`] !== TEXTS[`nation.${of}`]);
    for (const [as, of] of renamed) {
      const name = shortName(`nation.${as}`);
      expect(name, as).toMatch(/^\p{L}+$/u);
      expect([as in TAKEN ? TAKEN[as as keyof typeof TAKEN] : [of, TEXTS[`nation.${as}`]]]).toEqual([[of, name]]);
      expect(listName(`nation.${as}`, true)).toBe(as in TAKEN ? `${name} (${TEXTS[`nation.${as}`]})` : name);
    }
    expect(renamed.map(([as]) => as)).toEqual(expect.arrayContaining(Object.keys(TAKEN)));
  });

  it('leaves no name of more than two words, and none longer than the whole one', () => {
    for (const id of OLD)
      for (const tag of SCENARIO_INFO[id].nationTags) {
        const name = shortName(`nation.${tag}`);
        expect(name.split(' ').length, name).toBeLessThanOrEqual(2);
        expect(name.length, name).toBeLessThanOrEqual(fullName(`nation.${tag}`).length);
      }
  });
});

describe("in a game of Europe's", () => {
  beforeEach(() => callShort(true));

  const row = (kind: number, more: Partial<HistoryRow> = {}): HistoryRow => ({ tick: 0, kind, a: 1, b: 2, x: null, y: null, an: 'nation.HAB', bn: 'nation.PAP', of: '', ...more });

  it('the news calls each by its short name, with its article in a sentence and a capital at its head', () => {
    expect(historyText(row(EventKind.WarDeclared))).toBe('Austria declared war on the Papal States');
    expect(historyText(row(EventKind.WarDeclared, { an: 'nation.PAP', bn: 'nation.RUE' }))).toBe('The Papal States declared war on Russia');
    expect(historyText(row(EventKind.MajorBattleEnded, { an: 'city.x', bn: 'nation.OTT' }))).not.toContain('Ottoman Empire');
  });

  it('no text of the news has a whole name, or a name without its article, whoever it is of', () => {
    const variants = (kind: string): string[] => ['', ...Object.keys(TEXTS).filter((k) => k.startsWith(`history.${kind}.`)).map((k) => k.slice(`history.${kind}.`.length).split('.')[0]!)];
    let told = 0;
    for (const [name, kind] of Object.entries(EventKind)) {
      if (typeof kind !== 'number' || !HISTORY_ROLES[kind]) continue;
      for (const as of new Set(variants(name)))
        for (const [an, bn, cn] of [['HAB', 'PAP', 'NAP'], ['PAP', 'OTT', 'ENG'], ['JNT', 'IMA', 'RUE']] as const) {
          const text = historyText(row(kind, { an: `nation.${an}`, bn: `nation.${bn}`, cn: `nation.${cn}`, of: `nation.${bn}`, ...(as ? { as: as as NonNullable<HistoryRow['as']> } : {}) }));
          for (const whole of WHOLE) expect(text, `${name} ${as}`).not.toContain(whole);
          for (const v of ['Papal States', 'Junta', 'Imamate']) expect(text.replaceAll(new RegExp(`[Tt]he ${v}`, 'g'), ''), `${name} ${as}`).not.toContain(v);
          told++;
        }
    }
    expect(told).toBeGreaterThan(200);
  });

  it('every text of the page that takes a name has it so: with the article in a sentence, without where it is a label', () => {
    expect(t('wars.who', { a: displayName('nation.PAP'), d: displayName('nation.HAB') })).toBe('Papal States (attacking) against Austria');
    expect(t('wars.sideMore', { name: displayName('nation.PAP'), n: 2 })).toBe('The Papal States and 2 more');
    expect(t('legend.seaHolder', { name: displayName('nation.NED'), n: 3 })).toBe('Netherlands: 3 zones');
    expect(t('relations.edge.guarantee', { a: displayName('nation.ENG'), b: displayName('nation.NED') })).toBe('Britain guarantees the Netherlands');
    expect(t('tooltip.occupiedBy', { name: displayName('nation.JNT') })).toContain('the Junta');
    expect(t('panel.dossier', { name: fullName('nation.PAP') })).toBe('Dossier · Papal States');
    // A colon after it makes a label of the first word alone.
    expect(t('relations.war', { att: displayName('nation.NED'), def: displayName('nation.PAP'), na: 1, nd: 2 })).toBe('The Netherlands against the Papal States: 1 on 2');
    expect(t('panel.restraint.deterred', { name: displayName('nation.HAB'), by: displayName('nation.PAP') })).toMatch(/^Austria is deterred by the Papal States: /);
    // A people's or a town's name of the same word is nobody's: only a whole name takes the article.
    expect(t('relations.edge.guarantee', { a: 'Papal States of Rome', b: 'Bern' })).toBe('Papal States of Rome guarantees Bern');
  });

  it('a list has both, and the map and the head of a panel the whole one', () => {
    expect(displayName('nation.PAP')).toBe('Papal States');
    expect(listName('nation.HAB')).toBe('Austria (Austrian Empire)');
    expect(listName('nation.PAP')).toBe('Papal States');
    expect(listName('nation.FRA')).toBe('France');
    expect(listName('=New Rome')).toBe('New Rome');
    expect(fullName('nation.HAB')).toBe('Austrian Empire');
  });

  it("the editor's filter finds a state by either", () => {
    for (const [name, key] of [['nation.HAB', 'austria'], ['nation.HAB', 'austrian emp'], ['nation.OTT', 'turkey'], ['nation.OTT', 'ottoman'], ['nation.ENG', 'brit'], ['nation.ENG', 'united k'], ['nation.NAP', 'naples'], ['nation.NAP', 'two sic']] as const)
      expect(nationMatches(name, key), `${name} by ${key}`).toBe(true);
    expect(nationMatches('nation.OTT', 'austria')).toBe(false);
  });
});

describe('elsewhere', () => {
  it('1938 calls each as it did, and gives none an article', () => {
    expect(displayName('nation.ENG')).toBe('United Kingdom');
    expect(listName('nation.ENG')).toBe('United Kingdom');
    expect(t('relations.edge.guarantee', { a: displayName('nation.ENG'), b: displayName('nation.NED') })).toBe('United Kingdom guarantees Netherlands');
    expect(historyText({ tick: 0, kind: EventKind.WarDeclared, a: 1, b: 2, x: null, y: null, an: 'nation.ENG', bn: 'nation.NED', of: '' })).toBe('United Kingdom declared war on Netherlands');
  });

  it('nothing of the page asks for the name of a state but through these', () => {
    const files = ['src/ui', 'src/app'].flatMap((d) => readdirSync(d).filter((f) => /\.tsx?$/.test(f)).map((f) => `${d}/${f}`));
    // The replay's own of 1938, and the diorama, whose battles are 1938's.
    const own = new Set(['src/ui/BattleCard.tsx', 'src/ui/TitleScreen.tsx']);
    expect(files.filter((f) => !own.has(f) && /\bt\(`nation\./.test(readFileSync(f, 'utf8')))).toEqual([]);
    const whole = files.filter((f) => /\bfullName\(/.test(readFileSync(f, 'utf8')));
    // The map's labels and tooltip, a panel's head, the name to give a state and the ranking's hint; the title's card of 1938; the editor's filter.
    expect(whole.sort()).toEqual(['src/ui/GodTab.tsx', 'src/ui/MapTooltip.tsx', 'src/ui/NationPanel.tsx', 'src/ui/NationPick.tsx', 'src/ui/StatsRanking.tsx', 'src/ui/nationFind.ts']);
    expect(readFileSync('src/app/MapView.ts', 'utf8')).toContain('names: m.names.map(fullName)');
  });

  it('a key of a short name is a message as any other', () => {
    expect(t('nation.HAB.short' as MessageKey)).toBe('Austria');
  });
});
