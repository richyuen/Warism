import { describe, expect, it } from 'vitest';
import en from '../../src/ui/i18n/en.json';
import { LISTED_SCENARIOS, SCENARIO_INFO, scenarioIdOf, WORLDS } from '../../src/shared/scenarios';
import { SUGGESTED } from '../../src/shared/suggested';

// PLAN 1.43: the scenario catalog behind the title screen. The 1938 world is offered first; the
// toy world is a test world that opens by its URL only.

describe('scenario catalog (PLAN 1.43)', () => {
  it('lists the worlds of a date with the newest first (R551), then the random one, and hides the toy world', () => {
    expect(WORLDS).toEqual(['1938', '1848', '1805']);
    const days = WORLDS.map((id) => SCENARIO_INFO[id].startDay);
    expect([...days].sort((a, b) => b - a)).toEqual(days);
    expect(LISTED_SCENARIOS).toEqual([...WORLDS, 'random']);
    expect(SCENARIO_INFO.toy.hidden).toBe(true);
    expect(SCENARIO_INFO['1938'].hidden).toBe(false);
  });

  it('every scenario carries the texts the title screen shows', () => {
    const texts = en as Record<string, string>;
    for (const info of Object.values(SCENARIO_INFO)) {
      for (const key of [info.nameKey, info.descKey, info.mapNameKey]) expect(texts[key], key).toBeTruthy();
    }
    // R551 (the user's words): a place and a year, 1938's too ("World history" until then), though its replay starts from any year to 1991.
    expect(WORLDS.map((id) => texts[SCENARIO_INFO[id].nameKey])).toEqual(['World in 1938', 'Europe in 1848', 'Europe in 1805']);
    expect(SCENARIO_INFO['1938h'].endYear).toBe(1991);
    expect(texts[SCENARIO_INFO['1938'].mapNameKey]).toBe('Earth');
  });

  it('each world suggests six states of its day, one of them first, with a word on each and on any other (R278, R551)', () => {
    const texts = en as Record<string, string>;
    for (const id of WORLDS) {
      const { nations, first } = SUGGESTED[id];
      const tags = nations.map((s) => s.tag);
      expect(new Set(tags).size, id).toBe(6);
      expect(tags, id).toContain(first);
      for (const tag of tags) expect(SCENARIO_INFO[id].livingTags, `${id} ${tag}`).toContain(tag);
      for (const key of [`start.desc.${id}`, ...[...tags, 'other'].map((tag) => `start.why.${id}.${tag}`)]) expect(texts[key], key).toBeTruthy();
    }
  });

  it('reads the scenario of a URL: a hidden one opens, an unknown one or none is the title screen', () => {
    expect(scenarioIdOf('1938')).toBe('1938');
    expect(scenarioIdOf('toy')).toBe('toy');
    for (const v of [null, '', '1939', 'TOY', 'toString', 'constructor']) expect(scenarioIdOf(v), String(v)).toBeNull();
  });
});
