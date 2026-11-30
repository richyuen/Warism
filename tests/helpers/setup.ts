import { afterAll, expect, vi } from 'vitest';
import { keepWorldTemplates } from '../../src/sim/scenario1938';
import { guarded, installTimelineGuard, timelineMissed } from './timelineGuard';

// The unit tests' setup (vitest.config.ts). A 1938 world takes 2.2 s to build and the unit tests
// build some 900: each file builds the first, and the next are made from its state (ADR-279).
if (process.env['NOTEMPLATES'] === undefined) keepWorldTemplates();

// A file that reads the replay's timeline is on the gate's list of them (ROADMAP R264, `timelineGuard.ts`).
installTimelineGuard(expect.getState().testPath ?? '');
vi.mock('../../data/scenarios/1938h/timeline.json', async (original) => {
  const m = await original<{ default: object }>();
  return { default: guarded(m.default) };
});
afterAll(() => {
  expect(timelineMissed(), "unit files that read the replay's timeline and are not on tools/gate/timelineTests.json (ROADMAP R264)").toEqual([]);
});
