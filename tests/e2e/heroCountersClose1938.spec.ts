import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R345 (seen at R341): on a phone a hero's panel moves the hero counters aside, and with it closed they ease
// back (`HeroLifts`, 5 px a frame); on the way one off its place was not drawn where it crossed one drawn before it
// (the T-42's for 250 ms, the Hood's out twice, seed 5521's start). Each frame of the ease back, and the last of two
// seconds: every hero counter drawn at the start view is drawn. At the page's pace, and at a tenth of it (each frame
// held 150 ms by a busy wait).

test.use({ hasTouch: true });
for (const slow of [false, true] as const) {
  test(`closing a hero's panel on a phone: every hero counter drawn on the way back (${slow ? 'six frames a second' : "the page's pace"})`, async ({ page }) => {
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
    // A tenth of the pace: each frame held 150 ms.
    if (slow)
      await page.evaluate(() => {
        const w = window as unknown as { hog: boolean };
        w.hog = true;
        const hog = (): void => {
          const t = performance.now();
          while (performance.now() - t < 150);
          if (w.hog) requestAnimationFrame(hog);
        };
        requestAnimationFrame(hog);
      });
    const rec = await page.evaluate(async ({ cam, heroes, slow }) => {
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
          // Two seconds: the ease is some 0.3 s at the page's pace; four at six frames a second.
          if (ms > (slow ? 6000 : 2000)) done();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return frames;
    }, { ...start, slow });
    await page.evaluate(() => ((window as unknown as { hog: boolean }).hog = false));
    const eased = rec.filter((f) => f.moving).length;
    // From the first frame of the ease back: the frames before it still hide those the panel covered, as while it was
    // open (one or two, the panel's going reaching the counters' layout a frame late).
    const first = rec.findIndex((f) => f.moving);
    const gaps = rec.slice(Math.max(0, first)).filter((f) => f.missing.length > 0).map((f) => `${f.ms} ms${f.panel ? ' (panel)' : ''}${f.moving ? ' moving' : ''}: ${f.missing.join(',')}`);
    console.log(`R345 ${slow ? 'slow' : 'pace'}: ${rec.length} frames, ${eased} of them easing; frames with a hero counter not drawn: ${gaps.length} (${gaps.join('; ')})`);
    expect(eased, 'frames of the ease back').toBeGreaterThan(1);
    expect(gaps, 'frames of the ease back with a hero counter of the start view not drawn').toEqual([]);
    expect(rec.at(-1)!.missing, 'hero counters not drawn at the end').toEqual([]);
  });
}
