import { expect, test, type Page } from '@playwright/test';
import { NATIONS_1938 } from '../../src/sim/scenario1938';
import { SUGGESTED } from '../../src/shared/suggested';

// ROADMAP R278 (ADR-1211): the title's three starts, each a game in one click; the whole form behind "Advanced".

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}

test('a first visit has three starts and no option; Advanced has the form, and is kept', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/');
  for (const go of ['start-watch-go', 'start-play-go', 'start-random-go']) await expect(page.getByTestId(go)).toBeInViewport({ ratio: 1 });
  for (const form of ['settings-seed', 'opt-gold', 'title-scenario-1938', 'title-scenario-file']) await expect(page.getByTestId(form)).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('starts.png') });
  await page.getByTestId('title-advanced').click();
  for (const form of ['settings-seed', 'opt-gold', 'title-scenario-1938', 'title-mode-replay']) await expect(page.getByTestId(form)).toBeVisible();
  await expect(page.getByTestId('start-cards')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('settings-seed')).toBeVisible();
  await page.getByTestId('title-advanced').click();
  await page.reload();
  await expect(page.getByTestId('start-cards')).toBeVisible();
  // Every suggested nation is one of 1938's living, with its own words.
  for (const s of SUGGESTED) {
    await page.getByTestId(`start-nation-${s.tag}`).click();
    await expect(page.getByTestId(`start-nation-${s.tag}`)).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByTestId('start-nation-why')).not.toContainText('start.why');
    await expect(page.getByTestId('start-nation-why')).not.toBeEmpty();
  }
});

for (const [w, h] of [[393, 852], [852, 393]] as const) {
  test(`${w} × ${h}: the starts in one column, none cut off, each button 28 px or more`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    expect(await page.evaluate(() => document.querySelector('[data-testid=title-screen]')!.scrollWidth <= window.innerWidth)).toBe(true);
    for (const go of ['start-watch-go', 'start-play-go', 'start-random-go', 'title-advanced', 'start-nation-USA']) {
      const b = (await page.getByTestId(go).boundingBox())!;
      expect(b.height, go).toBeGreaterThanOrEqual(28);
      expect(b.x, go).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, go).toBeLessThanOrEqual(w);
    }
    await page.screenshot({ path: test.info().outputPath(`starts-${w}.png`), fullPage: true });
    await page.getByTestId('start-random-go').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('start-random-go')).toBeInViewport({ ratio: 1 });
  });
}

test('Watch runs the replay with the director on, whatever the last game was left as; its cue has its own words', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => localStorage.setItem('warsim.paused', '1'));
  await page.goto('/');
  await page.getByTestId('start-watch-year').selectOption('1938');
  await Promise.all([page.waitForURL(/scenario=1938h/), page.getByTestId('start-watch-go').click()]);
  await ready(page);
  await expect(page.getByTestId('director-btn')).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  const t0 = await page.evaluate(() => window.__warsim!.hud.tick.value);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.tick.value), { timeout: 30_000 }).toBeGreaterThan(t0 + 24);
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(false);
  await expect(page.getByTestId('first-cue')).toContainText('camera follows the wars');
  await page.getByTestId('first-cue-close').click();
  // Once.
  await page.goto('/');
  await page.getByTestId('start-watch-year').selectOption('1938');
  await Promise.all([page.waitForURL(/scenario=1938h/), page.getByTestId('start-watch-go').click()]);
  await ready(page);
  await expect(page.getByTestId('first-cue')).toHaveCount(0);
});

test('Random chaos runs a random world with the director on', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/');
  await Promise.all([page.waitForURL(/scenario=random/), page.getByTestId('start-random-go').click()]);
  expect(page.url()).toContain('nations=60');
  await ready(page);
  await expect(page.getByTestId('director-btn')).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(false);
});

for (const [how, tag] of [['suggested', 'POL'], ['another', 'BRA']] as const) {
  test(`Play opens paused, the ${how} nation taken, its panel open and its capital in view; Continue does not take it again`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto('/');
    if (how === 'suggested') await page.getByTestId(`start-nation-${tag}`).click();
    else await page.getByTestId('start-nation-other').selectOption(tag);
    await Promise.all([page.waitForURL(/scenario=1938&/), page.getByTestId('start-play-go').click()]);
    await ready(page);
    const n = id(tag);
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player), { timeout: 20_000 }).toBe(n);
    await expect(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(n));
    await expect.poll(() => page.evaluate((k) => {
      const v = window.__warsim!.view!;
      const c = v.capitalOf(k);
      return c !== null && !v.controller.animating && v.inView(c[0], c[1], 0) && v.metresPerPx < 3000;
    }, n), { timeout: 20_000 }).toBe(true);
    expect(await page.evaluate(() => [window.__warsim!.hud.paused.value, window.__warsim!.hud.tick.value])).toEqual([true, 0]);
    await expect(page.getByTestId('first-cue')).toContainText('This nation is yours');
    await page.screenshot({ path: test.info().outputPath('play.png') });
    if (how === 'another') return;
    // Released, saved and continued: the game is as it was left.
    await page.evaluate(async () => {
      window.__warsim!.player!.release();
      await window.__warsim!.sim.step(24);
      await window.__warsim!.autosave.saveNow();
    });
    await page.goto('/');
    await Promise.all([page.waitForURL(/continue=1/), page.getByTestId('title-continue').click()]);
    await ready(page);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__warsim!.hud.stats.value?.player)).toBe(0);
  });
}
