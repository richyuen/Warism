import { expect, test } from '@playwright/test';

// ROADMAP R384 (critic run 100, R100-N7): the diorama's keys pressed before its page is ready threw ("Cannot read
// properties of undefined (reading 'battle')", "'seed'", "'tags'": H, 1, 2, R, N), on the desk and on phones; the game's
// monkey met it as a battle opened. A key before there is a battle is nothing; the page then starts as ever.

const PAGES = [
  { name: 'the land page', url: '/diorama.html?seed=13', handle: '__diorama' },
  { name: 'the sea page', url: '/diorama.html?sea=1&seed=13', handle: '__sea' },
] as const;
const KEYS = ['KeyA', 'KeyH', 'KeyU', 'KeyT', 'KeyQ', 'KeyW', 'KeyE', 'KeyC', 'KeyR', 'Digit1', 'Digit2', 'Digit3', 'Space', 'Escape', 'KeyG', 'KeyN', 'Equal', 'Minus'];

for (const p of PAGES) {
  test(`${p.name}: keys pressed while it loads raise no error, and it starts`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(p.url, { waitUntil: 'commit' });
    let early = 0;
    for (let i = 0; i < 400; i++) {
      if (await page.evaluate((h) => (window as unknown as Record<string, { ready?: boolean } | undefined>)[h]?.ready === true, p.handle).catch(() => false)) break;
      for (const k of KEYS) await page.keyboard.press(k).catch(() => {});
      early++;
    }
    expect(early, 'keys pressed before the page was ready').toBeGreaterThan(0);
    await page.waitForFunction((h) => (window as unknown as Record<string, { ready?: boolean } | undefined>)[h]?.ready === true, p.handle, { timeout: 90_000 });
    expect(errors).toEqual([]);
  });
}
