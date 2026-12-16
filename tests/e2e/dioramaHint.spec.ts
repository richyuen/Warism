import { expect, test, type Page } from '@playwright/test';

// ROADMAP R358 (critic run 98, R98-B1): on a phone the diorama's hint, the one line that says how to give orders by a
// finger, was hidden (`display: none` under 980 px), on the sea page and the land page alike. On a short view it now
// stands over the field until the player's first order; a tap on it puts it away, the "?" brings it back. Measured as
// drawn: its box, and the page's own element at its middle.

type Debug = { ready: boolean; pause(on?: boolean): boolean; auto?(on: boolean): void };

const PAGES = [
  { name: 'the sea page', url: '/diorama.html?sea=1&seed=7&still=1', handle: '__sea', all: 'sea-all', help: 'sea-help' },
  { name: 'the land page', url: '/diorama.html?seed=7&still=1&auto=0', handle: '__diorama', all: 'diorama-all', help: 'diorama-help' },
] as const;

/** The hint as drawn: a box over nothing, and itself on top at its middle. */
async function drawn(page: Page): Promise<{ w: number; h: number; onTop: boolean; text: string }> {
  return page.evaluate(() => {
    const hint = document.querySelector<HTMLElement>('#hud .hint')!;
    const r = hint.getBoundingClientRect();
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { w: r.width, h: r.height, onTop: at !== null && (at === hint || hint.contains(at)), text: hint.textContent ?? '' };
  });
}

/** A point of the field nearest the page's middle with nothing of the page over it and no ball or ship of the player's near. */
async function openGround(page: Page, handle: string): Promise<{ x: number; y: number }> {
  const spot = await page.evaluate((name) => {
    const w = window as unknown as Record<string, { state(): { ships?: { id: number; side: number }[]; balls?: { id: number; side: number }[] }; screenOf(what: unknown): [number, number] }>;
    const d = w[name]!;
    const s = d.state();
    const spots = s.ships ? s.ships.map((q) => d.screenOf(q.id)) : (s.balls ?? []).map((b) => d.screenOf({ ball: b.id }));
    let best: { x: number; y: number } | null = null;
    let near = Infinity;
    // Clear of the page's controls by 20 px too: a browser moves a tap that lands near one onto it.
    const clear = (x: number, y: number): boolean => [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].every(([dx, dy]) => document.elementFromPoint(x + dx!, y + dy!)?.id === 'scene');
    for (let y = 20; y < innerHeight - 20; y += 8) {
      for (let x = 20; x < innerWidth - 20; x += 8) {
        const d2 = Math.hypot(x - innerWidth / 2, y - innerHeight / 2);
        if (d2 >= near || !clear(x, y)) continue;
        if (!spots.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > 45)) continue;
        best = { x, y };
        near = d2;
      }
    }
    return best;
  }, handle);
  expect(spot, 'open ground or water on the page').not.toBeNull();
  return spot!;
}

for (const where of PAGES) {
  // At 734 x 343 the field is a band too thin to tap clear of the bars (ROADMAP R349, not this): there the hint is
  // measured, put away and brought back, and the first order's part is left to the sizes with a field.
  for (const { field, ...size } of [{ width: 393, height: 852, field: true }, { width: 852, height: 393, field: true }, { width: 734, height: 343, field: false }]) {
    test.describe(`${where.name} at ${size.width} × ${size.height}`, () => {
      test.use({ viewport: size, hasTouch: true, isMobile: true });

      test('the hint says how to order by a finger, is drawn until the first order, and comes back by "?"', async ({ page }) => {
        test.setTimeout(300_000);
        await page.goto(where.url);
        await page.waitForFunction((name) => (window as unknown as Record<string, Debug | undefined>)[name]?.ready === true, where.handle, { timeout: 120_000 });
        await page.evaluate((name) => {
          const d = (window as unknown as Record<string, Debug>)[name]!;
          d.auto?.(false);
          d.pause(true);
        }, where.handle);
        // A tap on the field with nothing picked orders nothing: the hint stays.
        if (field) {
          const ground = await openGround(page, where.handle);
          await page.touchscreen.tap(ground.x, ground.y);
        }
        const first = await drawn(page);
        expect(first.text).toContain('Tap');
        expect(first.w).toBeGreaterThan(0);
        expect(first.h).toBeGreaterThan(0);
        expect(first.onTop, 'the hint on top at its middle').toBe(true);
        if (field) {
          // The first order puts it away.
          await page.getByTestId(where.all).tap();
          const again = await openGround(page, where.handle);
          await page.touchscreen.tap(again.x, again.y);
        } else await page.locator('#hud .hint').tap();
        await expect(page.locator('#hud .hint')).toBeHidden();
        // "?" brings it back; a tap on it puts it away.
        await page.getByTestId(where.help).tap();
        await expect(page.locator('#hud .hint')).toBeVisible();
        expect((await drawn(page)).onTop).toBe(true);
        await page.locator('#hud .hint').tap();
        await expect(page.locator('#hud .hint')).toBeHidden();
      });
    });
  }
}

test.describe('on a desk', () => {
  test.use({ viewport: { width: 1600, height: 900 } });
  test('the hint stands as it did, and there is no "?"', async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto('/diorama.html?sea=1&seed=7&still=1');
    await page.waitForFunction(() => (window as unknown as { __sea?: Debug }).__sea?.ready === true, null, { timeout: 120_000 });
    await expect(page.locator('#hud .hint')).toBeVisible();
    await expect(page.getByTestId('sea-help')).toBeHidden();
  });
});
