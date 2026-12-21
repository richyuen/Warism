import { expect, test, type CDPSession, type Page } from '@playwright/test';

// ROADMAP R398 (ADR-1319; the user: "Do touch controls work for diorama?"): what a finger could not do. A tap that
// wobbles is a tap; two fingers round each other turn the view; Select picks several by a box or by taps; on land Line
// draws the line the picked balls form. No long press: Safari sends none.

type Unit = { id: number; side: number; out: unknown; fled?: boolean; x: number; z?: number; y?: number };
type State = { selected: number[]; camera: { bearing: number; distance: number; target: [number, number, number] }; ships?: Unit[]; balls?: Unit[] };
type Handle = { ready: boolean; state(): State; screenOf(what: unknown): [number, number]; pause(on?: boolean): boolean; auto?(on: boolean): void; step(s: number): void; select(what: unknown): unknown };
type P = [number, number];

const PAGES = [
  { name: 'land', url: '/diorama.html?seed=7&still=1&auto=0', handle: '__diorama', select: 'diorama-select' },
  { name: 'sea', url: '/diorama.html?sea=1&seed=7&still=1', handle: '__sea', select: 'sea-select' },
] as const;

const state = (page: Page, handle: string): Promise<State> => page.evaluate((h) => (window as unknown as Record<string, Handle>)[h]!.state(), handle);

/** The view not slid by a finger: left to itself the camera leans a little to where the fight is. */
const still = (a: State['camera'], b: State['camera']): void => expect(Math.hypot(a.target[0] - b.target[0], a.target[2] - b.target[2])).toBeLessThan(0.3);

/** The player's units that a finger can reach, with their places on the page. */
const mine = (page: Page, handle: string): Promise<{ id: number; x: number; y: number }[]> =>
  page.evaluate((h) => {
    const d = (window as unknown as Record<string, Handle>)[h]!;
    const s = d.state();
    return (s.ships ?? s.balls ?? [])
      .filter((u) => u.side === 0 && !u.out && !u.fled)
      .map((u) => ({ id: u.id, p: d.screenOf(s.ships ? u.id : { ball: u.id }) }))
      .filter(({ p: [x, y] }) => [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16]].every(([dx, dy]) => document.elementFromPoint(x + dx!, y + dy!)?.id === 'scene'))
      .map(({ id, p: [x, y] }) => ({ id, x, y }));
  }, handle);

/** The camera come to rest: it closes on what is asked of it a frame at a time, so frames are waited for, not a time. */
const rest = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    for (let n = 0; n < 120; n++) await new Promise((done) => requestAnimationFrame(done));
  });

/** Fingers down, along their ways in `steps`, and up. */
async function fingers(cdp: CDPSession, from: P[], to: P[], steps = 12, way?: (k: number) => P[]): Promise<void> {
  const points = (ps: P[]): { x: number; y: number; id: number }[] => ps.map(([x, y], id) => ({ x, y, id }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(from) });
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(way ? way(k) : from.map((p, j) => [p[0] + (to[j]![0] - p[0]) * k, p[1] + (to[j]![1] - p[1]) * k] as P)) });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function open(page: Page, where: (typeof PAGES)[number]): Promise<CDPSession> {
  await page.goto(where.url);
  await page.waitForFunction((h) => (window as unknown as Record<string, Handle | undefined>)[h]?.ready === true, where.handle, { timeout: 120_000 });
  await page.evaluate((h) => {
    const d = (window as unknown as Record<string, Handle>)[h]!;
    d.auto?.(false);
    d.pause(true);
  }, where.handle);
  // Its lean to where the fight is run out (0.70 on land upright, still after some 120 frames; R457): what a finger
  // moved is measured from there.
  await rest(page);
  return page.context().newCDPSession(page);
}

for (const where of PAGES) {
  for (const size of [{ width: 393, height: 852 }, { width: 852, height: 393 }, { width: 820, height: 1180 }]) {
    test.describe(`${where.name} at ${size.width} × ${size.height}`, () => {
      test.use({ viewport: size, hasTouch: true, isMobile: true });

      test('a tap that wobbles picks; one finger slides, two zoom and turn', async ({ page }) => {
        test.setTimeout(300_000);
        const cdp = await open(page, where);
        const unit = (await mine(page, where.handle))[0]!;
        expect(unit, 'a unit in reach').toBeDefined();
        const before = (await state(page, where.handle)).camera;
        await fingers(cdp, [[unit.x, unit.y]], [[unit.x + 8, unit.y + 5]], 4);
        expect((await state(page, where.handle)).selected).toEqual([unit.id]);
        still((await state(page, where.handle)).camera, before);

        const mid: P = [size.width / 2, size.height / 2];
        const settled = async (): Promise<State['camera']> => {
          await rest(page);
          return (await state(page, where.handle)).camera;
        };
        // Round each other by 60 degrees, clockwise on the page: the view turns by the 60 less the 10 that begin it.
        const r = 70;
        const pair = (deg: number, gap = r): P[] => {
          const a = (deg * Math.PI) / 180;
          return [[mid[0] + gap * Math.cos(a), mid[1] + gap * Math.sin(a)], [mid[0] - gap * Math.cos(a), mid[1] - gap * Math.sin(a)]];
        };
        await fingers(cdp, pair(0), pair(60), 24, (k) => pair(60 * k));
        const turned = await settled();
        const by = ((turned.bearing - before.bearing) * 180) / Math.PI;
        expect(by).toBeGreaterThan(40);
        expect(by).toBeLessThan(60);
        expect(Math.abs(turned.distance / before.distance - 1)).toBeLessThan(0.1);
        // Apart, rolling a little: nearer, and not turned.
        await fingers(cdp, pair(0, 50), pair(6, 100), 16, (k) => pair(6 * k, 50 + 50 * k));
        const near = await settled();
        expect(near.distance / turned.distance).toBeLessThan(0.65);
        expect(Math.abs(near.bearing - turned.bearing)).toBeLessThan(0.01);
        // Two along together, and one alone: slid.
        await fingers(cdp, pair(0), pair(0).map(([x, y]) => [x, y + 60] as P));
        const slid = await settled();
        expect(Math.hypot(slid.target[0] - near.target[0], slid.target[2] - near.target[2])).toBeGreaterThan(0.2);
        await fingers(cdp, [mid], [[mid[0] + 60, mid[1]]]);
        const again = await settled();
        expect(Math.hypot(again.target[0] - slid.target[0], again.target[2] - slid.target[2])).toBeGreaterThan(0.2);
        // None of it was a tap: the pick stands.
        expect((await state(page, where.handle)).selected).toEqual([unit.id]);
      });

      test('Select: a box and taps pick several, two fingers still move the view, and nothing is ordered', async ({ page }) => {
        test.setTimeout(300_000);
        const cdp = await open(page, where);
        const button = page.getByTestId(where.select);
        await expect(button).toBeVisible();
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(40);
        await button.tap();
        await expect(button).toHaveAttribute('aria-pressed', 'true');
        await expect(page.locator('#hud .hint')).toContainText('Drag a box');
        const units = await mine(page, where.handle);
        expect(units.length).toBeGreaterThan(2);
        const camera = (await state(page, where.handle)).camera;
        // A box over the field's middle part, from a corner with no control under it.
        const xs = units.map((u) => u.x);
        const ys = units.map((u) => u.y);
        const top = (await page.locator('#hud .top').boundingBox())!;
        const x0 = Math.max(2, Math.min(...xs) - 12);
        const y0 = Math.max(top.y + top.height + 2, Math.min(...ys) - 12);
        const x1 = Math.min(size.width - 2, Math.max(...xs) + 12);
        const y1 = Math.min(size.height - 2, Math.max(...ys) + 12);
        await fingers(cdp, [[x0, y0]], [[x1, y1]]);
        const boxed = (await state(page, where.handle)).selected;
        expect(units.filter((u) => u.x > x0 && u.x < x1 && u.y > y0 && u.y < y1).every((u) => boxed.includes(u.id))).toBe(true);
        expect(boxed.length).toBeGreaterThan(2);
        still((await state(page, where.handle)).camera, camera);
        if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/select-${where.name}-${size.width}.png` });
        // A tap takes one out, and another puts it back.
        const one = units.find((u) => boxed.includes(u.id))!;
        await page.touchscreen.tap(one.x, one.y);
        const less = (await state(page, where.handle)).selected;
        expect(less.length).toBe(boxed.length - 1);
        const out = boxed.find((id) => !less.includes(id))!;
        await page.touchscreen.tap(one.x, one.y);
        expect((await state(page, where.handle)).selected).toContain(out);
        // Two fingers: the view, not the pick.
        const picked = (await state(page, where.handle)).selected.length;
        await fingers(cdp, [[size.width / 2 - 60, size.height / 2], [size.width / 2 + 60, size.height / 2]], [[size.width / 2 - 100, size.height / 2], [size.width / 2 + 100, size.height / 2]]);
        await rest(page);
        expect((await state(page, where.handle)).camera.distance).toBeLessThan(camera.distance * 0.8);
        expect((await state(page, where.handle)).selected.length).toBe(picked);
        // Pressed again, a finger slides and orders as before.
        await button.tap();
        await expect(button).toHaveAttribute('aria-pressed', 'false');
        // Seen to be off: the finger leaves no hover's colour on it.
        await expect(button).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      });
    });
  }
}

for (const size of [{ width: 393, height: 852 }, { width: 852, height: 393 }]) {
  test.describe(`Line at ${size.width} × ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });
    test('a finger draws the line the picked balls form, once', async ({ page }) => {
      test.setTimeout(300_000);
      const where = PAGES[0];
      const cdp = await open(page, where);
      const line = page.getByTestId('diorama-line');
      await expect(line).toBeHidden();
      await page.evaluate(() => (window as unknown as { __diorama: Handle }).__diorama.select('all'));
      await expect(line).toBeVisible();
      await line.tap();
      await expect(line).toHaveAttribute('aria-pressed', 'true');
      // A tap is no order under Line: it waits for its drag.
      const a: P = [size.width * 0.25, size.height * 0.45];
      const b: P = [size.width * 0.7, size.height * 0.45];
      const before = await state(page, where.handle);
      const ground = (p: P): Promise<{ x: number; z: number } | null> => page.evaluate(([x, y]) => (window as unknown as { __diorama: { groundAt(x: number, y: number): { x: number; z: number } | null } }).__diorama.groundAt(x, y), p);
      const [ga, gb] = [(await ground(a))!, (await ground(b))!];
      expect(ga).not.toBeNull();
      expect(gb).not.toBeNull();
      await page.touchscreen.tap(...a);
      await expect(line).toHaveAttribute('aria-pressed', 'true');
      await fingers(cdp, [a], [b]);
      await expect(line).toHaveAttribute('aria-pressed', 'false');
      const after = await state(page, where.handle);
      expect(after.selected.length).toBe(before.selected.length);
      still(after.camera, before.camera);
      if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/line-${size.width}.png` });
      // They go to it: nearer the line's middle than they were.
      const mean = (s: State): number => {
        const own = s.balls!.filter((u) => u.side === 0 && !u.out && !u.fled);
        const mx = (ga.x + gb.x) / 2;
        const mz = (ga.z + gb.z) / 2;
        return own.reduce((n, u) => n + Math.hypot(u.x - mx, (u.z ?? u.y!) - mz), 0) / own.length;
      };
      await page.evaluate(() => (window as unknown as { __diorama: Handle }).__diorama.step(6));
      expect(mean(await state(page, where.handle))).toBeLessThan(mean(after) - 0.5);
      // The next drag slides the view again.
      const was = (await state(page, where.handle)).camera.target;
      await fingers(cdp, [a], [b]);
      await rest(page);
      expect((await state(page, where.handle)).camera.target).not.toEqual(was);
    });
  });
}

for (const where of PAGES) {
  test(`${where.name} at a desk: no Select and no Line, and a mouse's box as it was`, async ({ page }) => {
    test.setTimeout(300_000);
    await open(page, where);
    await expect(page.getByTestId(where.select)).toBeHidden();
    const units = await mine(page, where.handle);
    const x = units.map((u) => u.x);
    const y = units.map((u) => u.y);
    await page.mouse.move(Math.min(...x) - 14, Math.min(...y) - 14);
    await page.mouse.down();
    await page.mouse.move(Math.max(...x) + 14, Math.max(...y) + 14, { steps: 5 });
    await page.mouse.up();
    expect((await state(page, where.handle)).selected.length).toBeGreaterThanOrEqual(units.length);
    await expect(page.getByTestId(where.select)).toBeHidden();
  });
}
