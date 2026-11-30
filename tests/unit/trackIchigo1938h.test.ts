import { expect, it } from 'vitest';
import type { TimelineFile } from '../../src/sim/data/schemas';
import { project } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { assets1938 } from '../helpers/earth';

// ROADMAP R267. The land of 1944's stages south of Wuhan touched none of Japan's: Chinese cells lay between the Changsha
// stage's and the Wuhan front's, and between Guilin's and Changsha's. No network of Japan's reached it, and whoever was sent
// there starved (113k men of 1944, up to four divisions at once west of the Dongting lake). Told by the timeline's own
// stages on its first day's China, each in a day of its own: all the land of the stages is on Japan's network.

type Event = TimelineFile['events'][number];
const { w: W, h: H } = SIZE_1938;
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;

it("the land of Japan's stages in China is on its network to the last of them (R267)", () => {
  const stages = TIMELINE_1938H.events.filter((e) => e.kind === 'occupy' && e.by === 'JAP' && e.of.includes('CHI') && e.date < '1945-01-01');
  expect(stages.map((e) => e.date)).toContain('1944-11-24');
  const events: Event[] = [
    ...TIMELINE_1938H.events.filter((e) => e.kind === 'hold' && e.date === '1938-01-01').map((e) => ({ ...e, until: '1938-06-01' }) as Event),
    ...stages.map((e, i) => ({ ...e, date: `1938-01-${String(2 + i).padStart(2, '0')}`, fightDays: 0 }) as Event),
  ];
  const sim = new Sim({ scenario: '1938h', seed: SEED_1938H, assets: assets1938(W) }, { events });
  sim.step((stages.length + 4) * 24, (w) => {
    w.out.events.length = 0;
    w.out.fires.length = 0;
  });
  const { controller, supply } = sim.world.cells;
  // From Wuhan to Guilin; not Canton, which the sea feeds.
  const [a, b, canton] = [project(108, 31), project(114.5, 22.4), project(112, 24)];
  let held = 0;
  let cut = 0;
  for (let c = 0; c < controller.length; c++) {
    const [u, v] = [((c % W) + 0.5) / W, (Math.floor(c / W) + 0.5) / H];
    if (controller[c] !== id('JAP') || u < a[0] || u > b[0] || v < a[1] || v > b[1] || (u > canton[0] && v > canton[1])) continue;
    held++;
    if (supply[c] === 0) cut++;
  }
  expect(held).toBeGreaterThan(100);
  expect(cut, `of ${held} cells Japan holds from Wuhan to Guilin`).toBe(0);
}, 120_000);
