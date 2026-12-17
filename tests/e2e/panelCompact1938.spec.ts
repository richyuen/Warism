import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R393 (the user, after release-2026-12-17: "They take up the whole screen on first click. Maybe a small panel
// at first with just the name + a small fight this battle icon button for formations until you tap the name and it
// expands to a full panel"; ADR-1314). On a phone, upright and on its side, a tap on the map opens a formation's or a
// nation's panel folded to its head; a tap on its name unfolds it. Opened from the page it is whole, and at a desk a
// click on the map opens it whole as before.

test.use({ hasTouch: true });

const ready = async (page: Page): Promise<void> => {
  await page.goto('/?scenario=1938&paused=1&seed=5521&heroes=on');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.view!.counters.drawn.some((d) => d.hero !== undefined && d.alpha > 0.99), null, { timeout: 60_000 });
  await page.waitForTimeout(800);
};

/** The middle of the Sovetsky Soyuz's counter, as drawn. */
const heroAt = (page: Page): Promise<[number, number]> =>
  page.evaluate(() => {
    const d = window.__warsim!.view!.counters.drawn.find((c) => c.hero !== undefined && c.text.startsWith('Sovetsky Soyuz'))!;
    return [d.x + d.w / 2, d.y + d.h / 2] as [number, number];
  });

const height = (page: Page, id: string): Promise<number> => page.getByTestId(id).evaluate((e) => e.getBoundingClientRect().height);

for (const size of [{ width: 390, height: 844 }, { width: 852, height: 393 }] as const) {
  test(`a phone at ${size.width} × ${size.height}: a tap on the map opens a panel folded to its name; the name unfolds it`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize(size);
    await ready(page);
    // A formation's: its counter tapped.
    const [x, y] = await heroAt(page);
    await page.touchscreen.tap(x, y);
    const panel = page.getByTestId('formation-panel');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('data-compact', '1');
    await expect(page.getByTestId('formation-kind')).toHaveCount(0);
    const folded = await height(page, 'formation-panel');
    console.log(`R393 ${size.width}: the formation's folded panel ${folded.toFixed(0)} px high`);
    expect(folded, 'the folded panel a row high').toBeLessThan(64);
    await page.getByTestId('formation-name').tap();
    await expect(page.getByTestId('formation-kind')).toBeVisible();
    await expect(panel).not.toHaveAttribute('data-compact', '1');
    expect(await height(page, 'formation-panel'), 'unfolded, the whole panel').toBeGreaterThan(folded * 2.5);
    await page.getByTestId('formation-close').tap();
    await expect(panel).toHaveCount(0);
    // A nation's: its ground tapped (no nation played, so the tap opens its panel, not its menu).
    await page.evaluate(() => window.__warsim!.hud.onSelectNation(0));
    const ground = await page.evaluate(() => {
      const v = window.__warsim!.view!;
      for (let sy = 200; sy < innerHeight - 160; sy += 23)
        for (let sx = 40; sx < innerWidth - 40; sx += 23) if (v.nationAt(sx, sy) !== 0 && v.formationPick(sx, sy) === 0 && v.formationAt(sx, sy, v.nationAt(sx, sy)) === 0) return [sx, sy] as [number, number];
      return null;
    });
    expect(ground, "a nation's ground with no formation drawn on it").not.toBeNull();
    await page.touchscreen.tap(ground![0], ground![1]);
    const nation = page.getByTestId('nation-panel');
    await expect(nation).toBeVisible();
    await expect(nation).toHaveAttribute('data-compact', '1');
    await expect(page.locator('[data-testid=nation-panel] .panel-tabs')).toHaveCount(0);
    expect(await height(page, 'nation-panel'), "the nation's folded panel a row high").toBeLessThan(64);
    await page.getByTestId('nation-name').tap();
    await expect(page.locator('[data-testid=nation-panel] .panel-tabs')).toBeVisible();
    // From the page (as a list's row or a chip opens it): whole at once.
    const other = await page.evaluate(() => window.__warsim!.hud.stats.value!.nations.find((n) => n.id !== window.__warsim!.hud.selected.value)!.id);
    await page.evaluate((id) => window.__warsim!.hud.onSelectNation(id), other);
    await expect(nation).toHaveAttribute('data-nation', String(other));
    await expect(nation).not.toHaveAttribute('data-compact', '1');
    await expect(page.locator('[data-testid=nation-panel] .panel-tabs')).toBeVisible();
  });
}

test('a desk: a click on the map opens the panel whole, as before', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await ready(page);
  const [x, y] = await heroAt(page);
  await page.mouse.click(x, y);
  await expect(page.getByTestId('formation-panel')).toBeVisible();
  await expect(page.getByTestId('formation-panel')).not.toHaveAttribute('data-compact', '1');
  await expect(page.getByTestId('formation-kind')).toBeVisible();
});
