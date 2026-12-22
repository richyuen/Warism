import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R458 (the war-room table, ADR-1380; ADR-1385): what lies on the table is tilted, each thing its own way and
// always the same: the nation's dossier with its tab and stamps, the news's notes, the war cards, the map key. Under the
// mouse a thing stands straight; one that comes settles, without reduced motion; what is pressed is straight.

const ITA = NATIONS_1938.findIndex((n) => n.tag === 'ITA') + 1;

/** The `rotate` each of `sel` is drawn at, degrees. */
const turns = (page: Page, sel: string): Promise<number[]> =>
  page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => (getComputedStyle(e).rotate === 'none' ? 0 : Number.parseFloat(getComputedStyle(e).rotate))), sel);

async function open(page: Page, w: number, h: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=99');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 120_000 });
}

test('the dossier, the notes, the war cards and the key are tilted, straight under the mouse; rails and tabs are not', async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, 1280, 800);
  // The news of some weeks, the world stepped by hand to three events of it: they stay. Left to run until the news had "more",
  // that could be a carrier's strike, over by the time it was opened (R478: under load the click waited for ever).
  for (let day = 0; day < 90 && (await page.evaluate(() => window.__warsim!.hud.stats.value!.ticker.length)) < 3; day++) {
    const tick = await page.evaluate(async () => (await window.__warsim!.sim.step(24)).tick);
    await page.waitForFunction((t) => window.__warsim!.hud.stats.value!.tick >= t - 24, tick);
  }
  await page.getByTestId('ticker-more').click();
  await page.mouse.move(700, 300);
  await page.waitForTimeout(800);
  const notes = await turns(page, '.ticker-row');
  const wars = await turns(page, '.war-banner');
  expect(notes.length, 'notes of the news').toBeGreaterThan(1);
  expect(wars.length, 'war cards').toBeGreaterThan(0);
  for (const t of [...notes, ...wars]) expect(Math.abs(t)).toBeLessThanOrEqual(3);
  expect(new Set(notes).size, 'each note its own way').toBeGreaterThan(1);
  expect(await turns(page, '.map-legend')).toEqual([1]);

  await page.evaluate((n) => window.__warsim!.view!.select(n), ITA);
  const panel = page.getByTestId('nation-panel');
  await expect(panel).toBeVisible();
  await expect(page.getByTestId('dossier-tab')).toHaveAttribute('data-label', /Italy/);
  await page.waitForTimeout(800);
  const [folder] = await turns(page, '.nation-panel');
  expect(Math.abs(folder!)).toBeGreaterThan(0.2);
  expect(await turns(page, '.dossier-tab'), 'the tab with its folder').toEqual([folder]);
  const stamps = await turns(page, '.trait-chip');
  expect(stamps.length).toBeGreaterThan(1);
  expect(new Set(stamps).size, 'each stamp its own way').toBeGreaterThan(1);
  // What is pressed.
  for (const t of await turns(page, '.topbar, .topclock, .bottombar, .bar-btn, .panel-tabs, .tab, .ticker-toggle, .bar-date')) expect(t).toBe(0);

  // The panel shut and opened again: every stamp as it was.
  await page.getByTestId('nation-close').click();
  await page.evaluate((n) => window.__warsim!.view!.select(n), ITA);
  await expect(panel).toBeVisible();
  expect(await turns(page, '.trait-chip')).toEqual(stamps);

  // Straight under the mouse, and laid back when it goes.
  await panel.hover({ position: { x: 120, y: 200 } });
  await expect.poll(() => turns(page, '.nation-panel, .dossier-tab')).toEqual([0, 0]);
  await page.getByTestId('war-banner').first().hover();
  await expect.poll(async () => (await turns(page, '.war-banner'))[0]).toBe(0);
  await expect.poll(() => turns(page, '.nation-panel')).toEqual([folder]);
});

for (const motion of ['no-preference', 'reduce'] as const) {
  test(`a card laid down ${motion === 'reduce' ? 'does not move with reduced motion' : 'settles'}`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ reducedMotion: motion });
    await open(page, 1280, 800);
    const seen = await page.evaluate(async (n) => {
      window.__warsim!.view!.select(n);
      for (let k = 0; k < 60; k++) {
        const el = document.querySelector('.nation-panel');
        if (el) return el.getAnimations().map((a) => (a as CSSAnimation).animationName);
        await new Promise((f) => requestAnimationFrame(f));
      }
      return null;
    }, ITA);
    expect(seen).toEqual(motion === 'reduce' ? [] : ['laid-down']);
  });
}

test('across a phone the panel and the key are straight', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, 390, 844);
  expect(await turns(page, '.map-legend')).toEqual([0]);
  await page.evaluate((n) => window.__warsim!.view!.select(n), ITA);
  await expect(page.getByTestId('nation-panel')).toBeVisible();
  await page.waitForTimeout(500);
  expect(await turns(page, '.nation-panel')).toEqual([0]);
  await expect(page.getByTestId('dossier-tab')).toBeHidden();
});
