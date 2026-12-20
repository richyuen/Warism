import { expect, test, type Page } from '@playwright/test';

// The user, 20 December 2026: "is God Mode available on diorama yet (especially on mobile)?" By a finger on a phone,
// upright and on its side: God Mode from the drawer, a side, a kind, a tap on the field sets it down; a second tap another.
// ROADMAP R451: the choices stand over the folded strip, not in the drawer that covers the field; ✕ puts it away.

interface Unit { side: number; unit: string }
const SEA = { hook: '__sea', page: '/diorama.html?sea=1&seed=7&paused=1', key: 'ships' } as const;
const LAND = { hook: '__diorama', page: '/diorama.html?seed=7&paused=1', key: 'balls' } as const;

const units = (page: Page, at: typeof SEA | typeof LAND): Promise<Unit[]> =>
  page.evaluate(([hook, key]) => ((window as unknown as Record<string, { state(): Record<string, Unit[]> }>)[hook]!.state()[key]!).map((u) => ({ side: u.side, unit: u.unit })), [at.hook, at.key] as const);

for (const [w, h] of [[390, 844], [844, 390]] as const) {
  for (const [name, at, unit] of [['land', LAND, 'tank_light'], ['sea', SEA, 'destroyer']] as const) {
    test.describe(`${name} at ${w} × ${h}`, () => {
      test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      test('God Mode by a finger sets down for the other side, one a tap', async ({ page }) => {
        test.setTimeout(240_000);
        await page.goto(at.page);
        await page.waitForFunction((hook) => (window as unknown as Record<string, { ready?: boolean } | undefined>)[hook]?.ready === true, at.hook, { timeout: 120_000 });
        await page.evaluate((hook) => (window as unknown as Record<string, { pause(on: boolean): void }>)[hook]!.pause(true), at.hook);
        await page.locator('#hud button.fold').tap();
        await page.locator('#hud button.god-switch').tap();
        const panel = page.locator('#hud .panel.god');
        await expect(panel).toBeVisible();
        // The drawer is shut, and the field between the cards at the top and God Mode's choices is most of the view.
        await expect(page.locator('#hud .bottom')).not.toHaveClass(/drawer/);
        const top = await page.locator('#hud .top').evaluate((e) => e.getBoundingClientRect().bottom);
        const under = await page.locator('#hud .bottom').evaluate((e) => Math.min(...[...e.children].filter((c) => c.getBoundingClientRect().height > 0 && !c.classList.contains('hand')).map((c) => c.getBoundingClientRect().top)));
        console.log(`${name} ${w} × ${h}: the field ${Math.round(top)} to ${Math.round(under)} px, ${Math.round((100 * (under - top)) / h)} % of the height`);
        expect((under - top) / h, 'the field free').toBeGreaterThan(w < h ? 0.5 : 0.38);
        for (const b of await panel.locator('button').all()) expect((await b.boundingBox())!.height, 'a finger\'s button').toBeGreaterThanOrEqual(28);
        await page.screenshot({ path: `docs/evidence/R451/${name}-${w}-panel.png` });
        await panel.locator('button.side-pick').nth(1).tap();
        await panel.locator(`button[data-unit="${unit}"]`).tap();
        await page.waitForTimeout(300);
        await page.screenshot({ path: `docs/evidence/R451/${name}-${w}-held.png` });
        const n = (await units(page, at)).length;
        for (let k = 1; k <= 2; k++) {
          await page.touchscreen.tap(w * (0.4 + 0.1 * k), h * 0.45);
          await expect.poll(async () => (await units(page, at)).length).toBe(n + k);
          expect((await units(page, at)).at(-1)).toEqual({ side: 1, unit });
        }
        await page.screenshot({ path: `docs/evidence/R451/${name}-${w}-set.png` });
        // Its own button puts it away; a tap then sets nothing down.
        await panel.locator('button.god-off').tap();
        await expect(panel).toBeHidden();
        await page.touchscreen.tap(w * 0.5, h * 0.45);
        await page.waitForTimeout(300);
        expect((await units(page, at)).length).toBe(n + 2);
      });
    });
  }
}
