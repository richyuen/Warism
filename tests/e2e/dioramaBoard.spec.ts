import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

// ROADMAP R459 (ADR-1386): the diorama's field, on land and at sea, is a board in a wooden frame on the game's felt; its
// cards, rails, tabs, hint and minimap are the war-room table's. That the picture is whole while the camera is the map's
// is `printedSea1938.spec.ts`'s.

const out = path.resolve(import.meta.dirname, '../../docs/evidence/R459');
const rgb = (s: string): number[] => (/rgba?\(([^)]+)\)/.exec(s)?.[1] ?? '').split(',').map(Number);
const light = (s: string): number => rgb(s).slice(0, 3).reduce((n, v) => n + v, 0) / 3;

async function open(page: Page, url: string, key: string, width: number, height: number): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.goto(url);
  await page.waitForFunction((k) => (window as unknown as Record<string, { ready?: boolean }>)[k]?.ready === true, key, { timeout: 90_000 });
  await expect(page.locator('body')).not.toHaveClass(/aloft/);
  await expect(page.locator('#frame')).toHaveCSS('opacity', '1');
}

for (const [name, url, key] of [['land', '/diorama.html?seed=7&still=1&paused=1', '__diorama'], ['sea', '/diorama.html?sea=1&seed=7&still=1&paused=1', '__sea']] as const) {
  for (const [w, h] of [[1280, 800], [390, 844], [844, 390]] as const) {
    test(`${name} at ${w} × ${h}: the field in its frame between the cards and the rails, the felt about it`, async ({ page }) => {
      test.setTimeout(150_000);
      await open(page, url, key, w, h);
      const got = await page.evaluate(() => {
        const box = (sel: string): { x: number; y: number; r: number; b: number } => {
          const q = document.querySelector(sel)!.getBoundingClientRect();
          return { x: q.left, y: q.top, r: q.right, b: q.bottom };
        };
        const wood = parseFloat(getComputedStyle(document.querySelector('#frame')!).borderLeftWidth);
        const frame = box('#frame');
        const hit = (x: number, y: number): string => document.elementFromPoint(x, y)?.id ?? '';
        const css = (sel: string): string => getComputedStyle(document.querySelector(sel)!).backgroundColor;
        return {
          wood, frame, scene: box('#scene'), middle: box('.middle'), controls: box('.controls'),
          // A press on the felt at the left edge, one inside the frame there, and one on the wood's inner side.
          felt: hit(frame.x / 2, innerHeight / 2), field: hit(frame.x + wood + 3, innerHeight / 2),
          card: css('.side.west'), rail: css('.controls'), tab: css('.controls button:not(.on)'), hint: css('.hint'),
          wide: document.documentElement.scrollWidth,
        };
      });
      // The canvas is the window's: the hand-over's ball widths stand on it.
      expect(got.scene).toEqual({ x: 0, y: 0, r: w, b: h });
      expect(got.frame.x).toBeGreaterThan(1);
      expect(w - got.frame.r).toBeCloseTo(got.frame.x, 0);
      expect(got.wood).toBeGreaterThanOrEqual(4);
      expect(got.frame.y, 'the frame begins under the title card').toBeLessThan(got.middle.b);
      expect(got.frame.y).toBeGreaterThan(got.middle.y);
      expect(got.frame.b, 'the frame ends above the rails').toBeLessThan(got.controls.y);
      expect(got.felt, 'the felt takes no press for the field').not.toBe('scene');
      expect(got.field).toBe('scene');
      expect(light(got.card), 'a cream card').toBeGreaterThan(210);
      expect(light(got.rail), 'a dark rail').toBeLessThan(80);
      expect(light(got.tab), 'a cream tab').toBeGreaterThan(210);
      const note = rgb(got.hint);
      expect(note[0]! - note[2]!, 'a yellow note').toBeGreaterThan(60);
      expect(got.wide).toBe(w);
      mkdirSync(out, { recursive: true });
      await page.screenshot({ path: path.join(out, `${name}-${w}.png`) });
      // Left for the map: the picture is the whole window's again, and the frame goes with the bars.
      await page.evaluate(() => document.body.classList.add('leaving'));
      await expect(page.locator('#scene')).toHaveCSS('clip-path', /^inset\(0(px)?\)$/);
      await expect(page.locator('#frame')).toHaveCSS('opacity', '0');
    });
  }
}

test('the board follows the bars: a window made smaller, a phone\'s drawer opened over it', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, '/diorama.html?seed=7&still=1&paused=1', '__diorama', 1280, 800);
  const gap = (): Promise<number> => page.evaluate(() => document.querySelector('.orders, .controls')!.getBoundingClientRect().top - document.querySelector('#frame')!.getBoundingClientRect().bottom);
  const before = await gap();
  await page.setViewportSize({ width: 1000, height: 700 });
  await expect.poll(gap).toBeCloseTo(before, 0);
  await page.setViewportSize({ width: 390, height: 844 });
  const foot = (): Promise<number> => page.evaluate(() => Math.round(document.querySelector('#frame')!.getBoundingClientRect().bottom));
  await expect.poll(foot).toBeGreaterThan(740);
  const shut = await foot();
  await page.getByTestId('diorama-fold').click();
  await expect(page.locator('#hud .bottom')).toHaveClass(/drawer/);
  await page.waitForTimeout(300);
  expect(await foot(), 'the drawer lies over the board').toBe(shut);
});

test('the minimap is a sketch on paper: pale, with ink on it', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, '/diorama.html?seed=7&still=1&paused=1', '__diorama', 1280, 800);
  const seen = await page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('#hud .map')!;
    const px = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let [pale, dark, n] = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) {
      const v = (px[i]! + px[i + 1]! + px[i + 2]!) / 3;
      n++;
      if (v > 170) pale++;
      else if (v < 135) dark++;
    }
    return { pale: pale / n, dark: dark / n };
  });
  expect(seen.pale).toBeGreaterThan(0.75);
  expect(seen.dark).toBeGreaterThan(0.01);
});
