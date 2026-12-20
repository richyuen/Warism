import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { openMore } from './more';

// PLAN 7.171 AT (critic runs 20–21, `c20_pt_touch.json`: on a touch screen there was no way to the
// nation menu, so no war could be declared by touch), as PLAN 7.175d changed it (the user's
// decision: a long press does not reach the page on an iPhone; the phone's Diplomacy toggle opens
// the menu, and a long press is the selection box alone): at 390 × 844 with touch, playing Germany,
// Diplomacy then a tap on Poland's land opens Poland's menu, the toggle off after, and "Declare
// war" there starts the war; Cancel with it on turns it off, and a tap selects as before; a long
// press on Germany's land, then its drag, selects the formations in the box; a long press held
// still on Poland's opens no menu.

const GER = NATIONS_1938.findIndex((n) => n.tag === 'GER') + 1;
const POL = NATIONS_1938.findIndex((n) => n.tag === 'POL') + 1;

/** A finger: down at (x, y), held `ms`, moved to (x2, y2) in steps, lifted. Pointer events as a touch screen sends them. */
// The press is one call into the page, its hold timed there (R417, ADR-1344): sent as a call for the press, a wait
// here and a call for the lift, a tap asked for 50 ms was held 190 to 490 ms beside seven other workers, and past
// the map's 450 ms it was a long press, which opens no menu.
async function press(page: Page, id: number, x: number, y: number, ms: number, x2 = x, y2 = y): Promise<void> {
  await page.evaluate(
    async ([id, x, y, ms, x2, y2]) => {
      const c = document.querySelector('canvas')!;
      const send = (type: string, px: number, py: number): void => {
        c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: px, clientY: py, bubbles: true }));
      };
      send('pointerdown', x, y);
      await new Promise((r) => setTimeout(r, ms));
      for (let k = 1; k <= 6; k++) send('pointermove', x + ((x2 - x) * k) / 6, y + ((y2 - y) * k) / 6);
      send('pointerup', x2, y2);
    },
    [id, x, y, ms, x2, y2] as const,
  );
}

test.use({ hasTouch: true });

test('Diplomacy then a tap on Poland opens its menu and declares war; a long press is the box alone', async ({ page }, info) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.evaluate((n) => window.__warsim!.view!.select(n), GER);
  await page.getByTestId('take-control').tap();
  await page.getByTestId('nation-close').tap();
  await expect(page.getByTestId('nation-panel')).toHaveCount(0);
  const [x, y] = cellOf(17, 52.3, SIZE_1938.w, SIZE_1938.h);
  await page.evaluate(([cx, cy]) => window.__warsim!.view!.controller.set({ cx, cy, scale: 10 }), [x, y] as [number, number]);
  await page.waitForTimeout(300);
  const spot = (nation: number): Promise<readonly [number, number] | null> =>
    page.evaluate((n) => {
      const v = window.__warsim!.view!;
      for (let y = 200; y <= 560; y += 12) for (let x = 40; x <= 350; x += 12) if (v.nationAt(x, y) === n && v.nationAt(x + 12, y) === n && v.nationAt(x, y + 12) === n && v.nationAt(x - 12, y) === n) return [x, y] as const;
      return null;
    }, nation);
  const pol = (await spot(POL))!;
  const own = (await spot(GER))!;
  expect(pol, "Poland's land on the screen").not.toBeNull();
  expect(own, "Germany's land on the screen").not.toBeNull();
  const menu = page.getByTestId('nation-menu');
  const atWar = (): Promise<boolean> => page.evaluate(async ([a, b]) => (await window.__warsim!.sim.inspect()).wars.some((w) => (w.attackers.includes(a) && w.defenders.includes(b)) || (w.attackers.includes(b) && w.defenders.includes(a))), [GER, POL] as [number, number]);
  expect(await atWar()).toBe(false);

  // A long press on Germany's own land, then its drag: the box selects, and no menu.
  // From Germany's land to the lower left, over Berlin's formations.
  const inBox = await page.evaluate(([ax, ay, n]) => window.__warsim!.view!.formationsInBox(ax, ay, 8, 600, n), [own[0], own[1], GER] as [number, number, number]);
  await press(page, 11, own[0], own[1], 700, 8, 600);
  await expect(menu).toHaveCount(0);
  const boxed = await page.evaluate(() => [...window.__warsim!.view!.selectedFormations]);
  expect(boxed.sort((a, b) => a - b), 'the box selects what is in it').toEqual(inBox.sort((a, b) => a - b));
  // A long press held still on Germany's land: no menu either.
  await press(page, 12, own[0], own[1], 700);
  await expect(menu).toHaveCount(0);

  // A long press held still on Poland's land: no menu (PLAN 7.175d).
  await press(page, 13, pol[0], pol[1], 700);
  await expect(menu).toHaveCount(0);

  // Diplomacy, then Cancel: off, and a tap on Poland is a tap as before (with formations selected, their order): no menu.
  // Upright the toggle is in More's drawer (ROADMAP R447, ADR-1373), which a press on the map or the bar shuts.
  const toggle = page.getByTestId('diplomacy-btn');
  await openMore(page);
  await toggle.tap();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('cancel-btn').tap();
  await openMore(page);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await press(page, 15, pol[0], pol[1], 50);
  await expect(menu).toHaveCount(0);

  // Diplomacy, then a tap on Poland's land: Poland's menu, the toggle off.
  await openMore(page);
  await toggle.tap();
  await expect(page.getByTestId('more-btn')).toHaveAttribute('data-lit', '1');
  await press(page, 16, pol[0], pol[1], 50);
  await expect(menu).toBeVisible();
  await expect(page.getByTestId('nation-menu-name')).toHaveText('Poland');
  // The toggle off: More, lit while Diplomacy was on, is not (a press on More would shut the menu).
  await expect(page.getByTestId('more-btn')).toHaveAttribute('data-lit', '0');
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/7.175') : info.outputPath();
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: path.join(out, 'touch-menu-poland.png') });
  // "Declare war" there: the war is on, and the menu closed.
  await page.getByTestId('nation-menu-war').tap();
  await expect(menu).toHaveCount(0);
  await expect.poll(atWar, { timeout: 15_000 }).toBe(true);
  // A short press there is a tap, as before: no menu.
  await press(page, 14, pol[0], pol[1], 50);
  await expect(menu).toHaveCount(0);
  expect(boxed.length, 'the box on own land selected formations').toBeGreaterThan(0);
});

// R173 (relationsTap red 1 run in 20): a nation's menu closed only on a press on the map; opened from a panel, it stayed
// over the relations graph after the panel closed, and the next pinch began on it. A press anywhere outside closes it;
// one inside it does not.
test("a nation's menu closes on a press anywhere outside it, not inside", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  const open = (): Promise<void> => page.evaluate(() => window.__warsim!.player!.openMenu(1, 400, 300));
  await open();
  const menu = page.getByTestId('nation-menu');
  await expect(menu).toBeVisible();
  // Inside: kept.
  const box = (await menu.boundingBox())!;
  await page.mouse.move(box.x + 4, box.y + 4);
  await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x!, clientY: y! })), [box.x + 4, box.y + 4]);
  await expect(menu).toBeVisible();
  // Outside, on the page's chrome (the bottom bar), not the map: closed.
  const bar = (await page.getByTestId('mapmode-btn').boundingBox())!;
  await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x!, clientY: y! })), [bar.x + bar.width / 2, bar.y + bar.height / 2]);
  await expect(menu).toHaveCount(0);
});

// The user's report (6 December 2026): an iPad has no right click and its long press is the box, as an iPhone's, and the
// Diplomacy toggle was a phone's size alone. On a touch screen of an iPad's size, upright and on its side, it is in the bar
// and a tap after it opens the nation's menu; a desk's mouse (no touch) has none.
for (const [w, h] of [
  [1024, 1366],
  [1366, 1024],
] as const) {
  test(`an iPad at ${w} × ${h}: Diplomacy in the bar, then a tap on Poland opens its menu`, async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    const toggle = page.getByTestId('diplomacy-btn');
    await page.evaluate((n) => window.__warsim!.view!.select(n), GER);
    await page.getByTestId('take-control').tap();
    await page.getByTestId('nation-close').tap();
    await expect(toggle).toBeVisible();
    const [x, y] = cellOf(17, 52.3, SIZE_1938.w, SIZE_1938.h);
    await page.evaluate(([cx, cy]) => window.__warsim!.view!.controller.set({ cx, cy, scale: 10 }), [x, y] as [number, number]);
    await page.waitForTimeout(300);
    const pol = await page.evaluate(
      ([n, w, h]) => {
        const v = window.__warsim!.view!;
        for (let y = h * 0.3; y <= h * 0.7; y += 12) for (let x = w * 0.2; x <= w * 0.8; x += 12) if (v.nationAt(x, y) === n && v.nationAt(x + 12, y) === n && v.nationAt(x, y + 12) === n && v.nationAt(x - 12, y) === n) return [x, y] as const;
        return null;
      },
      [POL, w, h] as const,
    );
    expect(pol, "Poland's land on the screen").not.toBeNull();
    await toggle.tap();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await press(page, 21, pol![0], pol![1], 50);
    await expect(page.getByTestId('nation-menu')).toBeVisible();
    await expect(page.getByTestId('nation-menu-name')).toHaveText('Poland');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await context.close();
  });
}

// R299b (the user's: an iPad with a trackpad has no right click either): iPadOS Safari names itself a Mac, its pointer
// fine and its hover there; its touch points tell it. With them, the toggle; a Mac's Safari (none) has none.
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
for (const [name, points, shown] of [
  ['an iPad with a trackpad', 5, true],
  ["a Mac's Safari", 0, false],
] as const) {
  test(`${name}: the Diplomacy toggle ${shown ? 'shown' : 'not shown'} (R299b)`, async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: 1366, height: 1024 }, hasTouch: false, isMobile: false, userAgent: MAC_SAFARI });
    await context.addInitScript((n) => Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => n }), points);
    const page = await context.newPage();
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    expect(await page.evaluate(() => matchMedia('(any-pointer: coarse)').matches)).toBe(false);
    await page.evaluate((n) => window.__warsim!.view!.select(n), GER);
    await page.getByTestId('take-control').click();
    await expect(page.getByTestId('nation-panel')).toBeVisible();
    await openMore(page);
    await expect(page.getByTestId('diplomacy-btn')).toHaveCount(shown ? 1 : 0);
    await context.close();
  });
}

test('a desk with a mouse: no Diplomacy toggle (its right click opens the menu)', async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, hasTouch: false, isMobile: false });
  const page = await context.newPage();
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.evaluate((n) => window.__warsim!.view!.select(n), GER);
  await page.getByTestId('take-control').click();
  await expect(page.getByTestId('nation-panel')).toBeVisible();
  await openMore(page);
  await expect(page.getByTestId('diplomacy-btn')).toHaveCount(0);
  await context.close();
});
