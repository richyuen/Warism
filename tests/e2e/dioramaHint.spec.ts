import { expect, test, type Page } from '@playwright/test';

// ROADMAP R358 (critic run 98, R98-B1): on a phone the diorama's hint, the one line that says how to give orders by a
// finger, was hidden (`display: none` under 980 px), on the sea page and the land page alike. It now stands until the
// player's first order; the "?" puts it away and brings it back. Measured as drawn: its box, and no other of the
// page's elements over its middle.
// ROADMAP R370 (critic run 99, R99-N1): the hint stood on the player's front line and took the taps meant for it (a
// browser moves a tap near an element onto it). It lets every tap through: a tap on a unit under it or next to it
// picks the unit.
// ROADMAP R349 (critic run 97, R97-N1; ADR-1300): on a short view, a phone held sideways, the bars covered most of the
// field. The top bar is one line, the orders and controls fold behind one button (a drawer that the next order
// closes), the hint is a line beside that button; the field is most of the view.

type Debug = { ready: boolean; pause(on?: boolean): boolean; auto?(on: boolean): void; concede?(): void; step?(seconds: number): void };
type Seen = { state(): { selected: number[]; ships?: { id: number; side: number; out: unknown }[]; balls?: { id: number; side: number; out: boolean; fled: boolean }[] }; screenOf(what: unknown): [number, number] };

const PAGES = [
  { name: 'the sea page', url: '/diorama.html?sea=1&seed=7&still=1', handle: '__sea', all: 'sea-all', help: 'sea-help', fold: 'sea-fold' },
  { name: 'the land page', url: '/diorama.html?seed=7&still=1&auto=0', handle: '__diorama', all: 'diorama-all', help: 'diorama-help', fold: 'diorama-fold' },
] as const;

/** The hint as drawn: a box over nothing, and itself on top at its middle. */
async function drawn(page: Page): Promise<{ w: number; h: number; onTop: boolean; text: string }> {
  return page.evaluate(() => {
    const hint = document.querySelector<HTMLElement>('#hud .hint')!;
    const r = hint.getBoundingClientRect();
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    // The hint lets taps through (R370): what is under its middle is itself, the field, or beside a phone's
    // strip the felt the board lies on (R459: the page's own ground), never another control.
    return { w: r.width, h: r.height, onTop: at !== null && (at === hint || hint.contains(at) || at.id === 'scene' || at === document.body), text: hint.textContent ?? '' };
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

/** The share of the view where a tap reaches the field: a grid of 40 x 40 points (the critic's measure). */
async function fieldShare(page: Page): Promise<number> {
  return page.evaluate(() => {
    let n = 0;
    let c = 0;
    for (let y = 0.5; y < 40; y++) for (let x = 0.5; x < 40; x++) {
      n++;
      if (document.elementFromPoint((x / 40) * innerWidth, (y / 40) * innerHeight)?.id === 'scene') c++;
    }
    return c / n;
  });
}

async function open(page: Page, where: (typeof PAGES)[number], flown = false): Promise<void> {
  // `flown`: the camera's own opening flight, as a player sees it (the critic's probe waits 7 s), not `still`.
  await page.goto(flown ? where.url.replace('&still=1', '') : where.url);
  await page.waitForFunction((name) => (window as unknown as Record<string, Debug | undefined>)[name]?.ready === true, where.handle, { timeout: 120_000 });
  if (flown) {
    await page.waitForTimeout(7000);
    // The flight closes on its end a frame at a time: on a loaded machine it was still under way after the 7 s, and a
    // unit was 20 px from where it had been measured when the tap came (seen at R399). Until the view stands.
    await page.waitForFunction(async (name) => {
      const d = (window as unknown as Record<string, { state(): { camera: Record<string, number | number[]> } }>)[name]!;
      const was = JSON.stringify(d.state().camera);
      for (let n = 0; n < 20; n++) await new Promise((done) => requestAnimationFrame(done));
      const now = d.state().camera;
      const then = JSON.parse(was) as typeof now;
      return Object.keys(now).every((k) => [now[k]!].flat().every((v, i) => Math.abs(v - [then[k]!].flat()[i]!) < 1e-3));
    }, where.handle, { timeout: 120_000 });
  }
  await page.evaluate((name) => {
    const d = (window as unknown as Record<string, Debug>)[name]!;
    d.auto?.(false);
    d.pause(true);
  }, where.handle);
}

const SIZES = [
  { width: 393, height: 852 },
  { width: 393, height: 659 },
  { width: 852, height: 393 },
  { width: 734, height: 343 },
];

for (const where of PAGES) {
  for (const size of SIZES) {
    test.describe(`${where.name} at ${size.width} × ${size.height}`, () => {
      test.use({ viewport: size, hasTouch: true, isMobile: true });

      test('the hint says how to order by a finger, is drawn until the first order, and comes back by "?"', async ({ page }) => {
        test.setTimeout(300_000);
        await open(page, where);
        // A tap on the field with nothing picked orders nothing: the hint stays.
        const ground = await openGround(page, where.handle);
        await page.touchscreen.tap(ground.x, ground.y);
        const first = await drawn(page);
        expect(first.text).toContain('Tap');
        expect(first.w).toBeGreaterThan(0);
        expect(first.h).toBeGreaterThan(0);
        expect(first.onTop, 'the hint on top at its middle').toBe(true);
        // The first order puts it away: "All" (in the drawer, on a short view), then a tap on open ground.
        if (await page.getByTestId(where.fold).isVisible()) await page.getByTestId(where.fold).tap();
        await page.getByTestId(where.all).tap();
        const again = await openGround(page, where.handle);
        const help = page.getByTestId(where.help);
        await expect(help, 'the "?" lit while the hint stands').toHaveClass(/\bon\b/);
        await page.touchscreen.tap(again.x, again.y);
        await expect(page.locator('#hud .hint')).toBeHidden();
        await expect(help, 'the "?" plain, the hint put away').not.toHaveClass(/\bon\b/);
        // "?" brings it back and puts it away, and is lit by it (R491: the sea's was not).
        await help.tap();
        await expect(page.locator('#hud .hint')).toBeVisible();
        expect((await drawn(page)).onTop).toBe(true);
        await expect(help).toHaveClass(/\bon\b/);
        await help.tap();
        await expect(page.locator('#hud .hint')).toBeHidden();
      });

      test('a tap on a unit under the hint or next to it picks the unit (R370)', async ({ page }) => {
        test.setTimeout(300_000);
        await open(page, where, true);
        await expect(page.locator('#hud .hint')).toBeVisible();
        // The player's units nearest the hint, in the window and under no control but the hint.
        const near = await page.evaluate((name) => {
          const d = (window as unknown as Record<string, Seen>)[name]!;
          const s = d.state();
          const hint = document.querySelector('#hud .hint')!;
          const r = hint.getBoundingClientRect();
          const mine = s.ships ? s.ships.filter((q) => q.side === 0 && !q.out).map((q) => ({ id: q.id, p: d.screenOf(q.id) })) : (s.balls ?? []).filter((b) => b.side === 0 && !b.out && !b.fled).map((b) => ({ id: b.id, p: d.screenOf({ ball: b.id }) }));
          return mine
            .filter(({ p: [x, y] }) => x > 4 && y > 4 && x < innerWidth - 4 && y < innerHeight - 4 && document.elementFromPoint(x, y)?.id === 'scene')
            .map(({ id, p: [x, y] }) => ({ id, x, y, gap: Math.max(r.left - x, 0, x - r.right) + Math.max(r.top - y, 0, y - r.bottom) }))
            .sort((a, b) => a.gap - b.gap)
            .slice(0, 3);
        }, where.handle);
        expect(near.length, 'units of the player\'s on the field').toBeGreaterThan(0);
        for (const u of near) {
          await page.evaluate((name) => (window as unknown as Record<string, { select(w: unknown): void }>)[name]!.select('none'), where.handle);
          await page.touchscreen.tap(u.x, u.y);
          await expect.poll(() => page.evaluate((name) => (window as unknown as Record<string, Seen>)[name]!.state().selected, where.handle), { message: `unit ${u.id}, ${Math.round(u.gap)} px from the hint` }).toContain(u.id);
        }
      });
    });
  }
}

for (const where of PAGES) {
  for (const size of SIZES) {
    test.describe(`${where.name}, a phone, ${size.width} × ${size.height}`, () => {
      test.use({ viewport: size, hasTouch: true, isMobile: true });

      test('the field is most of the view; the drawer opens over it, and an order folds it (R349)', async ({ page }) => {
        test.setTimeout(300_000);
        await open(page, where);
        // Folded: the strip's button, "?", the pause, the hint beside them; no order of the drawer's.
        await expect(page.getByTestId(where.fold)).toBeVisible();
        await expect(page.getByTestId(where.all)).toBeHidden();
        expect(await fieldShare(page), 'the field, the hint open').toBeGreaterThan(0.6);
        const camera = await page.evaluate((name) => (window as unknown as Record<string, { state(): { camera: { fit: number } } }>)[name]!.state().camera.fit, where.handle);
        await page.getByTestId(where.fold).tap();
        await expect(page.getByTestId(where.all)).toBeVisible();
        // Every button of the open drawer and the strip 28 px high at least, the game's floor (ADR-1303; ROADMAP R388,
        // critic run 100: 27 px on a short view).
        const low = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#hud button')].filter((b) => {
          const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden' && r.height < 27.5;
        }).map((b) => `${b.dataset['testid'] ?? b.textContent} ${Math.round(b.getBoundingClientRect().height)}`));
        expect(low).toEqual([]);
        // Over the field: the field is not fitted to the open drawer.
        await page.evaluate(() => window.dispatchEvent(new Event('resize')));
        expect(await page.evaluate((name) => (window as unknown as Record<string, { state(): { camera: { fit: number } } }>)[name]!.state().camera.fit, where.handle)).toBe(camera);
        await page.getByTestId(where.all).tap();
        await expect(page.getByTestId(where.all)).toBeHidden();
        await page.getByTestId(where.help).tap();
        expect(await fieldShare(page), 'the field, the hint away').toBeGreaterThan(0.6);
      });

      test('the end card is inside the window (R361)', async ({ page }) => {
        test.setTimeout(300_000);
        await open(page, where);
        await page.evaluate((name) => {
          const d = (window as unknown as Record<string, Debug>)[name]!;
          d.concede!();
          d.pause(false);
        }, where.handle);
        const card = page.locator('#hud .end .card');
        await expect(card).toBeVisible({ timeout: 60_000 });
        await page.waitForTimeout(600);
        const r = (await card.boundingBox())!;
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.y + r.height).toBeLessThanOrEqual(size.height);
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(size.width);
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
    await expect(page.getByTestId('sea-fold')).toBeHidden();
  });
});

// ROADMAP R389 (critic run 100, R100-N9): upright, the battle opened on a line of the player's wider than the view (land
// 393 x 852 balls from x -18 to 446; sea 393 x 659 ships from -88 to 448). The home view keeps every unit of the
// player's in view (at sea both fleets, as it opened on both), and costs a ball's size no more than it needs: on a
// phone held sideways the land page's camera is as near as it was (22); on the desk a little farther (24), the line
// clear of the bars. R386, both lines at the
// opening, is not taken (ADR-1310): the balls would be four to five times smaller, too small to tap (R370).
for (const where of PAGES) {
  for (const size of [...SIZES, { width: 1600, height: 900 }]) {
    test.describe(`${where.name}, the opening at ${size.width} × ${size.height}`, () => {
      test.use({ viewport: size, ...(size.width < 1000 ? { hasTouch: true, isMobile: true } : {}) });
      test("the player's line is in view (R389)", async ({ page }) => {
        test.setTimeout(300_000);
        await open(page, where);
        const out = await page.evaluate((name) => {
          const d = (window as unknown as Record<string, Seen>)[name]!;
          const s = d.state();
          const units = s.ships ? s.ships.filter((q) => !q.out).map((q) => ({ side: q.side, at: d.screenOf(q.id) })) : (s.balls ?? []).filter((b) => b.side === 0 && !b.out && !b.fled).map((b) => ({ side: b.side, at: d.screenOf({ ball: b.id }) }));
          return { n: units.length, distance: (s as unknown as { camera: { distance: number } }).camera.distance, outside: units.filter((u) => u.at[0] < 0 || u.at[0] > innerWidth || u.at[1] < 0 || u.at[1] > innerHeight).map((u) => `side ${u.side} at ${Math.round(u.at[0])},${Math.round(u.at[1])}`) };
        }, where.handle);
        expect(out.n).toBeGreaterThan(0);
        expect(out.outside).toEqual([]);
        // A phone held sideways, where the line fitted before and every tap of R370 was measured: as near as it was.
        if (where.handle === '__diorama' && size.width > size.height && size.width < 1000) expect(out.distance, 'as near as before where the line fits').toBeLessThanOrEqual(22.01);
      });
    });
  }
}
