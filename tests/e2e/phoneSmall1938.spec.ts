import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R501 (critic runs 97 to 103): on a phone what is pressed in the panels and on the map's edge was 13 to 21 px high.

/** What is pressed and is under 24 px either way, of what is shown (`Element.checkVisibility`). */
const small = (page: Page): Promise<string[]> => page.evaluate(() => {
  const out = new Set<string>();
  for (const e of document.querySelectorAll<HTMLElement>('#ui :is(button, [role=button], select, a[href], input:not([type="checkbox"], [type="radio"], [type="range"], [type="file"]))')) {
    const r = e.getBoundingClientRect();
    if (!e.checkVisibility() || r.width === 0 || (r.width >= 24 && r.height >= 24)) continue;
    out.add(`${e.dataset.testid ?? e.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  return [...out];
});

for (const [w, h] of [[393, 659], [734, 343]] as const) {
  test(`nothing pressed is under 24 px in the panels, at ${w} x ${h}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.hud.worker.value ?? null) !== null, null, { timeout: 60_000 });
    await page.evaluate(() => window.__warsim!.sim.step(24 * 40));
    await expect(page.getByTestId('war-swords').first()).toBeVisible();
    expect(await small(page), 'the map').toEqual([]);
    const upright = w < 600;
    for (const id of ['history-btn', 'relations-btn', 'settings-btn', 'editor-btn']) {
      if (upright && !(await page.getByTestId(id).isVisible())) await page.getByTestId('more-btn').tap();
      await page.getByTestId(id).tap();
      await page.waitForTimeout(300);
      expect(await small(page), id).toEqual([]);
      await page.locator('.panel-close').first().tap();
    }
    await page.getByTestId('mapmode-btn').tap();
    const menu = page.getByTestId('mapmode-menu');
    await expect(menu).toBeVisible();
    expect(await small(page), 'the map modes').toEqual([]);
    expect(await menu.evaluate((m) => m.scrollHeight - m.clientHeight), 'every mode in view').toBeLessThanOrEqual(1);
    await page.getByTestId('mapmode-opt-political').tap();
    // The names of a war's sides are not cut short for its swords, and the folded cards no higher.
    for (const id of ['legend-toggle', 'ranking-toggle']) {
      const b = await page.getByTestId(id).evaluate((e) => e.parentElement!.getBoundingClientRect().height);
      expect(b, id).toBeLessThan(44);
    }
    // A nation's dossier, its tabs, the nation played, and a formation's panel.
    const GER = await page.evaluate(async () => (await window.__warsim!.sim.inspect()).nations.find((n) => n.living && n.name === 'nation.GER')!.id);
    await page.evaluate((n) => window.__warsim!.hud.onSelectNation(n), GER);
    await expect(page.getByTestId('trait-chip').first()).toBeVisible();
    expect(await small(page), 'a nation').toEqual([]);
    const head = await page.locator('.nation-panel .panel-head').evaluate((e) => (e as HTMLElement).offsetHeight);
    expect(head, 'its head no higher for its name').toBeLessThan(36);
    await page.getByTestId('take-control').tap();
    await expect(page.getByTestId('release-control')).toBeVisible();
    for (const tab of ['economy', 'actions', 'build', 'overview']) {
      await page.getByTestId(`tab-${tab}`).tap();
      expect(await small(page), tab).toEqual([]);
      await page.screenshot({ path: `test-results/r501-${w}-${tab}.png` });
    }
    await page.evaluate((n) => window.__warsim!.hud.selectFormation(window.__warsim!.view!.formationsOf(n)[0]!), GER);
    await expect(page.getByTestId('formation-nation')).toBeVisible();
    expect(await small(page), 'a formation').toEqual([]);
    await ctx.close();
  });
}
