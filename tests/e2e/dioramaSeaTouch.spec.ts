import { expect, test } from '@playwright/test';

// ROADMAP R346 (critic run 97, R97-B1): a sea battle of the diorama's is ordered by a finger. On a phone a tap with
// ships picked dropped the pick and ordered nothing (the order was the right button's alone). A tap on a ship of
// one's own picks it; with ships picked, a tap on an enemy ship sends them at it and a tap on the water sails
// them there, the pick kept; the hint says so.

type Sea = {
  ready: boolean;
  step(seconds: number): void;
  pause(on?: boolean): boolean;
  auto(on: boolean): void;
  state(): { selected: number[]; ships: { id: number; side: number; unit: string; x: number; z: number; out: string | null; target: number }[] };
  screenOf(ship: number): [number, number];
};

for (const size of [{ width: 393, height: 852 }, { width: 852, height: 393 }]) {
  test.describe(`${size.width} × ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });

    test('a tap with ships picked is their order: at the enemy ship under it, or to the water there', async ({ page }) => {
      test.setTimeout(300_000);
      await page.goto('/diorama.html?sea=1&seed=7&still=1');
      await page.waitForFunction(() => (window as unknown as { __sea?: Sea }).__sea?.ready === true, null, { timeout: 120_000 });
      // The player's own to order, the battle held still so a ship is where its place on the page was read.
      await page.evaluate(() => {
        const d = (window as unknown as { __sea: Sea }).__sea;
        d.auto(false);
        d.pause(true);
        d.step(0.1);
      });
      await expect(page.locator('.hint')).toContainText('tap');
      // On a phone the orders are in the drawer (ROADMAP R349); "All" folds it again.
      await page.getByTestId('sea-fold').tap();
      await page.getByTestId('sea-all').tap();
      await expect(page.getByTestId('sea-all')).toBeHidden();
      const picked = await page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state().selected.length);
      expect(picked).toBeGreaterThan(8);
      // An enemy battleship with nothing of the page over it.
      const clear = (ids: number[]): Promise<{ id: number; x: number; y: number } | null> =>
        page.evaluate((list) => {
          const d = (window as unknown as { __sea: Sea }).__sea;
          for (const id of list) {
            const [x, y] = d.screenOf(id);
            if (x > 8 && y > 8 && x < innerWidth - 8 && y < innerHeight - 8 && document.elementFromPoint(x, y)?.id === 'scene') return { id, x, y };
          }
          return null;
        }, ids);
      const ships = await page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state().ships);
      const foe = await clear(ships.filter((s) => s.side === 1 && s.unit === 'battleship').map((s) => s.id));
      expect(foe, 'an enemy battleship in the clear').not.toBeNull();
      await page.touchscreen.tap(foe!.x, foe!.y);
      const aimed = await page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state());
      // The pick is kept, and most of it is at the tapped one (a ship with nothing that can hurt a battleship is not sent).
      expect(aimed.selected.length).toBe(picked);
      const mine = aimed.ships.filter((s) => aimed.selected.includes(s.id));
      expect(mine.filter((s) => s.target === foe!.id).length).toBeGreaterThan(mine.length / 2);
      // The water: a point of the sea with no ship near it.
      const from = mine.map((s) => ({ id: s.id, x: s.x, z: s.z }));
      const water = await page.evaluate(() => {
        const d = (window as unknown as { __sea: Sea }).__sea;
        const spots = d.state().ships.map((s) => d.screenOf(s.id));
        // The nearest such point to the middle of the page: the edge of the view may be past the sea's own.
        let best: { x: number; y: number } | null = null;
        let near = Infinity;
        for (let y = 20; y < innerHeight - 20; y += 10) {
          for (let x = 20; x < innerWidth - 20; x += 10) {
            const d2 = Math.hypot(x - innerWidth / 2, y - innerHeight / 2);
            if (d2 >= near || document.elementFromPoint(x, y)?.id !== 'scene') continue;
            if (!spots.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > 45)) continue;
            best = { x, y };
            near = d2;
          }
        }
        return best;
      });
      expect(water, 'open water on the page').not.toBeNull();
      await page.touchscreen.tap(water!.x, water!.y);
      const sailing = await page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state());
      expect(sailing.selected.length).toBe(picked);
      expect(sailing.ships.filter((s) => sailing.selected.includes(s.id)).every((s) => s.target === 0)).toBe(true);
      // And they sail: after some minutes the picked have moved.
      await page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.step(12));
      const after = await page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state().ships);
      const moved = from.filter((s) => {
        const now = after.find((a) => a.id === s.id)!;
        return Math.hypot(now.x - s.x, now.z - s.z) > 1;
      });
      expect(moved.length).toBeGreaterThan(from.length / 2);
      // A tap on the one ship picked lets it go; a tap on another picks that one.
      const own = await clear(after.filter((s) => s.side === 0 && s.out === null).map((s) => s.id));
      expect(own).not.toBeNull();
      await page.touchscreen.tap(own!.x, own!.y);
      expect(await page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state().selected)).toEqual([own!.id]);
      await page.touchscreen.tap(own!.x, own!.y);
      expect(await page.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state().selected)).toEqual([]);
    });
  });
}
