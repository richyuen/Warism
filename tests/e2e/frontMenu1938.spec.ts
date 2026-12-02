import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R285: the front orders of R282 in the menu of the enemy across the front (a right-click on its ground).

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const [GER, POL, FRA] = [id('GER'), id('POL'), id('FRA')];

/** A point of `nation`'s ground on the screen, the camera over its capital at 6 px a cell. */
async function groundOf(page: Page, nation: number): Promise<[number, number]> {
  const cap = (await page.evaluate(async (n) => (await window.__warsim!.sim.inspect(true)).cities.find((c) => c.capitalOf === n)!, nation))!;
  await page.evaluate(({ x, y }) => window.__warsim!.view!.controller.set({ cx: x, cy: y, scale: 6 }), cap);
  await page.waitForTimeout(400);
  const spot = await page.evaluate((n) => {
    const v = window.__warsim!.view!;
    const [w, h] = [innerWidth, innerHeight];
    for (let r = 12; r < Math.min(w, h) / 2; r += 12)
      for (let k = 0; k < 16; k++) {
        const x = Math.round(w / 2 + r * Math.cos((k * Math.PI) / 8));
        const y = Math.round(h / 2 + r * Math.sin((k * Math.PI) / 8));
        if (v.nationAt(x, y) === n && v.nationAt(x + 8, y) === n && v.nationAt(x, y + 8) === n && document.elementFromPoint(x, y)?.tagName === 'CANVAS') return [x, y] as [number, number];
      }
    return null;
  }, nation);
  expect(spot, `ground of nation ${nation} on the screen`).not.toBeNull();
  return spot!;
}

async function open(page: Page, w: number, h: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.evaluate((p) => window.__warsim!.player!.take(p), POL);
  await page.waitForFunction((p) => window.__warsim!.hud.stats.value?.player === p, POL, { timeout: 20_000 });
  await page.evaluate(() => window.__warsim!.view!.select(0));
}

test('playing Poland: the menu of Germany at war gives the front orders, the one given lit; none at peace; greyed with the army\'s AI off', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, 1400, 800);
  const menu = page.getByTestId('nation-menu');
  const front = page.getByTestId('nation-menu-front');
  // At peace: the menu has no front.
  let ger = await groundOf(page, GER);
  await page.mouse.click(ger[0], ger[1], { button: 'right' });
  await expect(page.getByTestId('nation-menu-name')).toHaveText('Germany');
  await expect(front).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.evaluate(async ({ g, p }) => {
    window.__warsim!.sim.command({ kind: 'declareWar', attacker: g, defender: p });
    await window.__warsim!.sim.step(2);
  }, { g: GER, p: POL });
  await page.waitForFunction((g) => (window.__warsim!.hud.stats.value?.fronts ?? []).some((f) => f.enemy === g), GER, { timeout: 15_000 });
  for (const [key, stance] of [['attack', 1], ['hold', 2], ['back', 3], ['auto', 0]] as const) {
    ger = await groundOf(page, GER);
    await page.mouse.click(ger[0], ger[1], { button: 'right' });
    await expect(front).toBeVisible();
    await page.getByTestId(`nation-menu-front-${key}`).click();
    // An order given closes the menu, as the menu's other commands do.
    await expect(menu).toHaveCount(0);
    await page.evaluate(() => window.__warsim!.sim.step(1));
    await page.waitForFunction(({ g, s }) => window.__warsim!.hud.stats.value?.fronts?.find((f) => f.enemy === g)?.stance === s, { g: GER, s: stance }, { timeout: 10_000 });
    await expect(page.getByTestId(`act-front-${GER}`)).toHaveCount(0);
    ger = await groundOf(page, GER);
    await page.mouse.click(ger[0], ger[1], { button: 'right' });
    await expect(front).toHaveAttribute('data-stance', String(stance));
    await expect(page.getByTestId(`nation-menu-front-${key}`)).toHaveClass(/active/);
    for (const b of ['auto', 'attack', 'hold', 'back']) {
      const box = (await page.getByTestId(`nation-menu-front-${b}`).boundingBox())!;
      const m = (await menu.boundingBox())!;
      expect(box.x + box.width, b).toBeLessThanOrEqual(m.x + m.width);
      expect(box.y + box.height, b).toBeLessThanOrEqual(800);
    }
    if (key === 'attack') await page.screenshot({ path: test.info().outputPath('front-menu.png') });
    await page.keyboard.press('Escape');
  }
  // France, at peace with Poland: no front in its menu.
  const fra = await groundOf(page, FRA);
  await page.mouse.click(fra[0], fra[1], { button: 'right' });
  await expect(page.getByTestId('nation-menu-name')).toHaveText('France');
  await expect(front).toHaveCount(0);
  await page.keyboard.press('Escape');
  // The army's AI off: shown, greyed, and why.
  await page.evaluate(async () => {
    window.__warsim!.sim.command({ kind: 'setPlayerAi', layers: 0 });
    await window.__warsim!.sim.step(1);
  });
  await page.waitForFunction(() => ((window.__warsim!.hud.stats.value?.playerAi ?? 1) & 1) === 0, null, { timeout: 10_000 });
  ger = await groundOf(page, GER);
  await page.mouse.click(ger[0], ger[1], { button: 'right' });
  await expect(page.getByTestId('nation-menu-front-hold')).toBeDisabled();
  await expect(page.getByTestId('nation-menu-front-hold')).toHaveAttribute('title', /Tick Army/);
});

test('on a phone, the menu with the front orders stands inside the screen', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, 390, 844);
  await page.evaluate(async ({ g, p }) => {
    window.__warsim!.sim.command({ kind: 'declareWar', attacker: g, defender: p });
    await window.__warsim!.sim.step(2);
  }, { g: GER, p: POL });
  await page.waitForFunction((g) => (window.__warsim!.hud.stats.value?.fronts ?? []).some((f) => f.enemy === g), GER, { timeout: 15_000 });
  await page.evaluate((g) => window.__warsim!.player!.openMenu(g, 380, 830), GER);
  await expect(page.getByTestId('nation-menu-front')).toBeVisible();
  const m = (await page.getByTestId('nation-menu').boundingBox())!;
  expect(m.x).toBeGreaterThanOrEqual(0);
  expect(m.y).toBeGreaterThanOrEqual(0);
  expect(m.x + m.width).toBeLessThanOrEqual(390);
  expect(m.y + m.height).toBeLessThanOrEqual(844);
  for (const b of ['auto', 'attack', 'hold', 'back']) expect((await page.getByTestId(`nation-menu-front-${b}`).boundingBox())!.height, b).toBeGreaterThanOrEqual(24);
  await page.screenshot({ path: test.info().outputPath('front-menu-phone.png') });
});
