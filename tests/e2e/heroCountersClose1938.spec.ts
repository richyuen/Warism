import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R345 (seen at R341), judged by ADR-1261 (R390): a hero's counter is drawn on its place, the page's panels not
// read for it, so closing a hero's panel on a phone moves no counter back; seed 5521's start lost the T-42's for 250 ms
// and the Hood's twice on the way back while the counters stepped beside the panel. Each frame of two seconds after
// the panel closes: no counter easing, and every hero counter drawn at the start view is drawn.

test.use({ hasTouch: true });
test(`closing a hero's panel on a phone: every hero counter drawn, none moved back (ADR-1261)`, async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?scenario=1938&paused=1&seed=5521&heroes=on');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.view!.counters.drawn.some((d) => d.hero !== undefined && d.alpha > 0.99), null, { timeout: 60_000 });
  await page.waitForTimeout(800);
  const start = await page.evaluate(() => {
    const v = window.__warsim!.view!;
    const heroes = v.counters.drawn.filter((d) => d.hero !== undefined).flatMap((d) => d.heroes ?? [d.hero!]);
    const ss = v.counters.drawn.find((d) => d.hero !== undefined && d.text.startsWith('Sovetsky Soyuz'))!;
    return { cam: { ...v.controller.cam }, heroes, tap: [ss.x + ss.w / 2, ss.y + ss.h / 2] as const, lead: ss.hero! };
  });
  expect(start.heroes.length, 'hero counters at the start view').toBeGreaterThan(5);
  await page.touchscreen.tap(start.tap[0], start.tap[1]);
  await page.waitForFunction((id) => window.__warsim!.hud.formation.value === id, start.lead, { timeout: 5000 });
  await page.waitForTimeout(600);
  const rec = await page.evaluate(async ({ cam, heroes }) => {
    const v = window.__warsim!.view!;
    const drawnNow = (): Set<number> => new Set(v.counters.drawn.filter((d) => d.hero !== undefined).flatMap((d) => d.heroes ?? [d.hero!]));
    // The panel closed, as its × closes it, and the start view again.
    window.__warsim!.hud.selectFormation(0);
    v.controller.set(cam);
    const t0 = performance.now();
    const frames: { ms: number; missing: number[]; moving: boolean; panel: boolean }[] = [];
    let f0 = v.frames;
    await new Promise<void>((done) => {
      const tick = (): void => {
        if (v.frames !== f0) {
          f0 = v.frames;
          const shown = drawnNow();
          frames.push({ ms: Math.round(performance.now() - t0), missing: heroes.filter((h) => !shown.has(h)), moving: v.counters.animating(performance.now()), panel: document.querySelector('[data-testid=formation-panel]') !== null });
        }
        const ms = performance.now() - t0;
        // Two seconds: the ease the counters had (R345) was some 0.3 s.
        if (ms > 2000) done();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    return frames;
  }, start);
  const eased = rec.filter((f) => f.moving).length;
  const gaps = rec.filter((f) => f.missing.length > 0).map((f) => `${f.ms} ms${f.panel ? ' (panel)' : ''}${f.moving ? ' moving' : ''}: ${f.missing.join(',')}`);
  console.log(`R345/R390: ${rec.length} frames, ${eased} of them easing; frames with a hero counter not drawn: ${gaps.length} (${gaps.join('; ')})`);
  expect(rec.length, 'frames drawn after the panel closed').toBeGreaterThan(0);
  expect(eased, 'frames with a counter easing (none left its place, ADR-1261)').toBe(0);
  expect(gaps, 'frames with a hero counter of the start view not drawn').toEqual([]);
  expect(rec.at(-1)!.missing, 'hero counters not drawn at the end').toEqual([]);
});
