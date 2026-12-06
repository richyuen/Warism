import { expect, test, type Page } from '@playwright/test';
import { packSave } from '../../src/shared/saveCodec';
import { STATE_FORMAT } from '../../src/shared/saveFormat';
import { SUGGESTED } from '../../src/shared/suggested';
import { Sim } from '../../src/sim/sim';

// ROADMAP R287: the title shows the game's own countryballs, beside its name and on each nation to play, and takes
// nothing from the starts (R278's bars).

const HEAD: readonly string[] = ['ENG', 'FRA', 'SOV', 'GER', 'ITA', 'JAP'];

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
const apart = (a: Box, b: Box): boolean => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

/** An image that is a ball: drawn, with a dark outline about a flag of more than one colour, and white eyes. */
async function drawn(page: Page, testid: string): Promise<{ colours: number; white: number; clearCorner: boolean }> {
  return page.getByTestId(testid).evaluate(async (el) => {
    const img = el as HTMLImageElement;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const seen = new Set<number>();
    let white = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3]! < 255) continue;
      // To 3 bits a channel: the shading is no new colour.
      seen.add(((d[i]! >> 5) << 6) | ((d[i + 1]! >> 5) << 3) | (d[i + 2]! >> 5));
      if (d[i]! > 250 && d[i + 1]! > 250 && d[i + 2]! > 250) white++;
    }
    return { colours: seen.size, white, clearCorner: d[3] === 0 };
  });
}

for (const [w, h, shown] of [
  [1280, 720, HEAD],
  [1400, 800, HEAD],
  [1001, 700, HEAD],
  [852, 393, HEAD],
  [761, 800, HEAD],
  [600, 800, ['SOV', 'GER'] as readonly string[]],
  [390, 844, ['SOV', 'GER'] as readonly string[]],
] as const) {
  test(`${w} × ${h}: countryballs beside the name, over neither it nor Advanced, and the starts where they were`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await expect(page.getByTestId('title-ball-GER')).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`title-balls-${w}.png`), fullPage: w < 861 });
    const name = (await page.getByTestId('app-title').boundingBox())!;
    const advanced = (await page.getByTestId('title-advanced').boundingBox())!;
    const cards = (await page.getByTestId('start-cards').boundingBox())!;
    for (const tag of HEAD) {
      const ball = page.getByTestId(`title-ball-${tag}`);
      if (!shown.includes(tag)) {
        await expect(ball).toBeHidden();
        continue;
      }
      await expect(ball).toBeVisible();
      const b = (await ball.boundingBox())!;
      expect(b.width, tag).toBeGreaterThanOrEqual(24);
      expect(apart(b, name), `${tag} off the name`).toBe(true);
      expect(apart(b, advanced), `${tag} off Advanced`).toBe(true);
      expect(b.y + b.height, `${tag} above the cards`).toBeLessThanOrEqual(cards.y);
      expect(b.x, tag).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, tag).toBeLessThanOrEqual(w);
      const look = await drawn(page, `title-ball-${tag}`);
      expect(look.colours, `${tag}: a flag, an outline and eyes`).toBeGreaterThanOrEqual(3);
      expect(look.white, `${tag}: its eyes`).toBeGreaterThan(50);
      expect(look.clearCorner, `${tag}: nothing behind the ball`).toBe(true);
    }
    // The name and Advanced on one line, as before the balls: the head did not wrap.
    expect(advanced.y, 'Advanced beside the name').toBeLessThan(name.y + name.height);
    expect(await page.evaluate(() => document.querySelector('[data-testid=title-screen]')!.scrollWidth <= window.innerWidth)).toBe(true);
    // Each nation to play has its ball, inside its button, off its name.
    for (const s of SUGGESTED) {
      const button = (await page.getByTestId(`start-nation-${s.tag}`).boundingBox())!;
      const ball = (await page.getByTestId(`start-ball-${s.tag}`).boundingBox())!;
      const label = (await page.getByTestId(`start-nation-${s.tag}`).locator('.start-nation-name').boundingBox())!;
      expect(ball.width, s.tag).toBeGreaterThanOrEqual(24);
      expect(ball.x, s.tag).toBeGreaterThanOrEqual(button.x);
      expect(ball.y, s.tag).toBeGreaterThanOrEqual(button.y);
      expect(ball.x + ball.width, s.tag).toBeLessThanOrEqual(button.x + button.width);
      expect(ball.y + ball.height, s.tag).toBeLessThanOrEqual(button.y + button.height);
      expect(apart(ball, label), `${s.tag}: its ball off its name`).toBe(true);
      expect(label.x + label.width, `${s.tag}: its name whole`).toBeLessThanOrEqual(button.x + button.width);
      expect((await drawn(page, `start-ball-${s.tag}`)).white, `${s.tag}: its eyes`).toBeGreaterThan(50);
    }
    // No two nations' balls are one picture.
    const srcs = await page.locator('.start-nation-ball').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).src));
    expect(new Set(srcs).size).toBe(SUGGESTED.length);
    // R278's bars: on a desk the three buttons on the first screen; on a phone each 28 px or more.
    for (const go of ['start-watch-go', 'start-play-go', 'start-random-go']) {
      if (w >= 861) await expect(page.getByTestId(go)).toBeInViewport({ ratio: 1 });
      expect((await page.getByTestId(go).boundingBox())!.height, go).toBeGreaterThanOrEqual(28);
    }
    if (process.env['EVIDENCE']) await page.screenshot({ path: `docs/evidence/R287/title-${w}x${h}.png`, fullPage: w < 861 });
  });
}

test('the images are the game\'s own drawing: none is fetched', async ({ page }) => {
  const fetched: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'image') fetched.push(r.url());
  });
  await page.goto('/');
  await expect(page.getByTestId('title-ball-GER')).toBeVisible();
  for (const src of await page.locator('.title-ball, .start-nation-ball').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).src))) expect(src.startsWith('data:image/png')).toBe(true);
  // What the page fetched as pictures: the cards' maps, from this site.
  for (const url of fetched.filter((u) => !u.startsWith('data:'))) expect(new URL(url).origin).toBe(new URL(page.url()).origin);
});

test('1280 × 720 with a saved game: its card above the starts, the three buttons still on the first screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const node = new Sim({ scenario: 'toy', seed: 7 });
  node.step(24);
  const b64 = Buffer.from(await packSave(node.save())).toString('base64');
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.evaluate(
    ([b, format]) =>
      new Promise<void>((resolve, reject) => {
        const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
        const open = indexedDB.open('warsim', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('saves', { keyPath: 'slot' });
        open.onerror = () => reject(open.error ?? new Error('indexedDB open failed'));
        open.onsuccess = () => {
          const put = open.result.transaction('saves', 'readwrite').objectStore('saves').put({ slot: 'autosave', scenario: 'toy', tick: 24, format, savedAt: Date.now(), bytes, seed: 7, options: {} });
          put.onerror = () => reject(put.error ?? new Error('indexedDB put failed'));
          put.onsuccess = () => resolve();
        };
      }),
    [b64, STATE_FORMAT] as const,
  );
  await page.reload();
  await expect(page.getByTestId('title-continue')).toBeVisible();
  await expect(page.getByTestId('title-ball-GER')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('title-balls-saved.png') });
  for (const go of ['start-watch-go', 'start-play-go', 'start-random-go', 'title-continue']) await expect(page.getByTestId(go)).toBeInViewport({ ratio: 1 });
  if (process.env['EVIDENCE']) await page.screenshot({ path: 'docs/evidence/R287/title-1280x720-saved.png' });
});

test('Advanced keeps the balls of the head; a nation chosen keeps its ball', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.getByTestId('start-nation-POL').click();
  await expect(page.getByTestId('start-nation-POL')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('start-ball-POL')).toBeVisible();
  await page.getByTestId('title-advanced').click();
  await expect(page.getByTestId('settings-seed')).toBeVisible();
  await expect(page.getByTestId('title-ball-ENG')).toBeVisible();
  await page.getByTestId('title-advanced').click();
});

// ROADMAP R300 (the user's ask of 6 December 2026): the balls move, each in its own time, and never over the name,
// Advanced or the starts; none moves when the device asks for reduced motion.
for (const [w, h] of [
  [1280, 720],
  [1001, 700],
  [390, 844],
] as const) {
  test(`${w} × ${h}: the balls of the head move, and stay off the name, Advanced and the starts as they do`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await expect(page.getByTestId('title-ball-GER')).toBeVisible();
    const name = (await page.getByTestId('app-title').boundingBox())!;
    const advanced = (await page.getByTestId('title-advanced').boundingBox())!;
    const cards = (await page.getByTestId('start-cards').boundingBox())!;
    const shown = w < 761 ? ['SOV', 'GER'] : HEAD;
    const seen = new Map<string, Set<string>>(shown.map((t) => [t, new Set()]));
    // Thirty looks over about four and a half seconds: longer than the slowest ball's round.
    for (let i = 0; i < 30; i++) {
      for (const tag of shown) {
        const ball = page.getByTestId(`title-ball-${tag}`);
        seen.get(tag)!.add(await ball.evaluate((e) => getComputedStyle(e).transform));
        const b = (await ball.boundingBox())!;
        expect(apart(b, name), `${tag} off the name`).toBe(true);
        expect(apart(b, advanced), `${tag} off Advanced`).toBe(true);
        expect(b.y + b.height, `${tag} above the cards`).toBeLessThanOrEqual(cards.y);
      }
      await page.waitForTimeout(150);
    }
    for (const tag of shown) expect(seen.get(tag)!.size, `${tag} moved`).toBeGreaterThan(3);
    // Not as one: at a moment, the balls stand in different poses.
    const poses = await page.locator('.title-ball').evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== 'none').map((e) => getComputedStyle(e).transform));
    expect(new Set(poses).size, 'not all alike').toBeGreaterThan(1);
  });
}

test('the nation chosen to play hops on its button; the others stand', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.getByTestId('start-nation-POL').click();
  await expect(page.getByTestId('start-nation-POL')).toHaveAttribute('aria-checked', 'true');
  const running = (tag: string) => page.getByTestId(`start-ball-${tag}`).evaluate((e) => e.getAnimations().length);
  expect(await running('POL')).toBe(1);
  for (const s of SUGGESTED.filter((s) => s.tag !== 'POL')) expect(await running(s.tag), s.tag).toBe(0);
});

test('with reduced motion asked for, nothing moves', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await expect(page.getByTestId('title-ball-GER')).toBeVisible();
  await page.getByTestId('start-nation-POL').click();
  expect(await page.locator('.title-ball, .start-nation-ball').evaluateAll((els) => els.reduce((n, e) => n + e.getAnimations().length, 0))).toBe(0);
});
