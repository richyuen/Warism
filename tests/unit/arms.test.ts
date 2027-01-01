import { afterEach, describe, expect, it } from 'vitest';
import scenario1848 from '../../data/scenarios/1848/scenario.json';
import { ARMS, hasArm, lacksArms, ofItsTime, setWithout, UNIT_ARMS } from '../../src/shared/arms';
import { MAP_MODES } from '../../src/shared/mapModes';
import type { ScenarioId } from '../../src/shared/protocol';
import { SCENARIO_INFO } from '../../src/shared/scenarios';
import { traitsOf } from '../../src/shared/traits';
import { contentOf } from '../../src/sim/content';
import { rulesHave } from '../../src/sim/gameOptions';
import { Sim } from '../../src/sim/sim';
import { t } from '../../src/ui/i18n';
import en from '../../src/ui/i18n/en.json';
import { loadAssets } from '../../tools/headless/assets';

// ROADMAP R522, ADR-1412: what a scenario's time has not got, by its file, its units, its page and its random traits.

describe('the arms a scenario lacks (ROADMAP R522)', () => {
  afterEach(() => setWithout([]));

  it('each scenario\'s file lacks the arms its units lack, and no other', () => {
    const ids = Object.keys(SCENARIO_INFO) as ScenarioId[];
    expect(ids.length).toBeGreaterThan(4);
    for (const id of ids) {
      const { rules } = contentOf(id);
      expect(UNIT_ARMS.filter((a) => !rulesHave(rules, a)), id).toEqual(SCENARIO_INFO[id].without.filter((a) => a !== 'nuclear'));
      // The bomb is a rule of the world and a tech: a scenario without it allows none and has no tech to make it (1848's have been an army's own since ROADMAP R559).
      if (SCENARIO_INFO[id].without.includes('nuclear')) expect([scenario1848.settings.nukesEnabled, rules.techs.filter((x) => x.category === 'nuclear').length], id).toEqual([false, 0]);
    }
    expect(SCENARIO_INFO['1848'].without).toEqual([...ARMS]);
    expect(SCENARIO_INFO['1938'].without).toEqual([]);
  });

  it('the page asks by the id of what it shows: all of it, but what is of an arm the scenario lacks', () => {
    const shown = ['army', 'navy', 'air', 'nukes', 'wing', 'fleet', 'nuke', 'raze', 'land', 'aircraft', 'airLost', 'warheads', 'nukeDead', 'fallout', 'gold'];
    expect(shown.filter(ofItsTime)).toEqual(shown);
    expect(MAP_MODES.filter(ofItsTime)).toEqual([...MAP_MODES]);
    expect(lacksArms()).toBe(false);
    setWithout(['air']);
    expect(hasArm('air')).toBe(false);
    expect(hasArm('nuclear')).toBe(true);
    expect(shown.filter(ofItsTime)).toEqual(['army', 'navy', 'nukes', 'fleet', 'nuke', 'raze', 'land', 'warheads', 'nukeDead', 'fallout', 'gold']);
    setWithout([...ARMS]);
    expect(shown.filter(ofItsTime)).toEqual(['army', 'navy', 'fleet', 'raze', 'land', 'gold']);
    expect(MAP_MODES.filter((m) => !ofItsTime(m))).toEqual(['airControl', 'fallout']);
  });

  it('a text that names an arm has words without it, and each such text is a text of the page', () => {
    const own = Object.keys(en).filter((k) => k.endsWith('.without')) as (keyof typeof en)[];
    expect(own.length).toBeGreaterThan(4);
    for (const k of own) {
      const plain = k.slice(0, -'.without'.length) as keyof typeof en;
      expect(en[plain], k).toBeTruthy();
      expect(t(plain)).toBe(en[plain]);
      setWithout([...ARMS]);
      expect(t(plain)).toBe(en[k]);
      expect(en[k]).not.toMatch(/\b(air|wings?|bomb|nuclear|strikes?|tanks?|research\w*)\b/i);
      setWithout([]);
    }
  });

  it('random traits: none of an arm the scenario lacks; 1938 draws from them all', () => {
    const drawn = (scenario: '1938' | '1848'): Set<string> => {
      const out = new Set<string>();
      for (const seed of [1, 2]) {
        const { nations } = new Sim({ scenario, seed, assets: loadAssets(scenario, 'S'), options: { size: 'S', traits: 'random' } }).world;
        nations.forEach((n) => traitsOf(nations.cols.traits[n]!).forEach((x) => out.add(x.id)));
      }
      return out;
    };
    const [then, now] = [drawn('1848'), drawn('1938')];
    expect(['air_minded', 'armored_doctrine'].filter((x) => then.has(x))).toEqual([]);
    expect(then.size).toBe(12);
    expect(now.size).toBe(14);
  }, 120_000);
});
