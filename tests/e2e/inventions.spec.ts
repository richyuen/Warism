import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1848 } from '../../src/sim/scenario1848';

// ROADMAP R559 (ADR-1460): what an army of 1848 is armed with, in its nation's panel (the news of a new arm: inventions1848.test.ts).

const OUT = 'docs/evidence/R559';
const nation = (tag: string): number => NATIONS_1848.findIndex((n) => n.tag === tag) + 1;
const PHONE = { hasTouch: true, isMobile: true };
const SCREENS = [
  { name: 'desk', viewport: { width: 1400, height: 800 }, touch: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, touch: true },
];

async function open(page: Page): Promise<void> {
  await page.goto('/?scenario=1848&seed=1&paused=1');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}
const grant = (page: Page, n: number, ...techs: string[]): Promise<void> =>
  page.evaluate(({ n, techs }) => { for (const tech of techs) window.__warsim!.sim.command({ kind: 'grantTech', nation: n, tech }, true); }, { n, techs });

for (const s of SCREENS) {
  test.describe(s.name, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? PHONE : {}) });

    test("a nation's panel says what its foot and its guns are armed with, and what each man's fire is more by it", async ({ page }) => {
      test.setTimeout(150_000);
      mkdirSync(OUT, { recursive: true });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await open(page);
      const PRE = nation('PRE');
      await page.evaluate((n) => window.__warsim!.view!.select(n), PRE);
      await page.getByTestId('tab-economy').click();
      const has = async (foot: string, guns: string, worth: string): Promise<void> => {
        await expect(page.getByTestId('arms-foot')).toHaveText(foot, { timeout: 20_000 });
        await expect(page.getByTestId('arms-guns')).toHaveText(guns);
        await expect(page.getByTestId('arms-worth')).toHaveText(worth);
      };
      await has('Smoothbore muskets', 'Smoothbore bronze guns', '+0%');
      await expect(page.getByTestId('panel-research')).toContainText('No new arms on order');
      await grant(page, PRE, 'rifled_musket', 'breech_loader');
      await has('Breech-loading rifles', 'Smoothbore bronze guns', '+125%');
      await grant(page, PRE, 'rifled_guns', 'steel_guns');
      await has('Breech-loading rifles', 'Breech-loading guns of steel', '+185%');
      // The block fits its panel: no line of it is cut or runs out of it.
      const block = page.getByTestId('panel-research');
      await block.scrollIntoViewIfNeeded();
      const out = await block.evaluate((el) => [...el.querySelectorAll('.panel-row')].filter((r) => r.scrollWidth > r.clientWidth + 1 || r.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map((r) => r.textContent));
      expect(out).toEqual([]);
      await page.screenshot({ path: `${OUT}/panel-${s.name}.png` });
      // What a nation's trait does to research it does to its new arms.
      await page.evaluate((n) => window.__warsim!.view!.select(n), nation('RUE'));
      await page.getByTestId('tab-overview').click();
      await expect(page.locator('[data-trait="authoritarian"]')).toHaveAttribute('title', /new arms come 5% slower/);
      expect(errors).toEqual([]);
    });
  });
}
