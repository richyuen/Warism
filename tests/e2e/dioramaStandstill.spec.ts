import { expect, test, type Page } from '@playwright/test';

// ROADMAP R502 (critic run 103, R103-N2): a battle in the player's hand can stand still for good. After two minutes of its
// clock the hint says so and names the ways out, and a phone's folded strip has them.

interface Hook { ready?: boolean; select(ids: number[]): void; march(x: number, y: number): void; pause(on: boolean): void; step(n: number): void; state(): { over: unknown; hour: number; auto: boolean; balls: { id: number; side: number; own: boolean; x: number; y: number }[] } }
const hook = 'window.__diorama';

async function open(page: Page, auto: 0 | 1): Promise<void> {
  await page.goto(`/diorama.html?seed=7&west=GER&east=FRA&forces=hero_maus%3Ainfantry_div%250.08&map=meadow&auto=${auto}&paused=1`);
  await page.waitForFunction(() => (window as unknown as { __diorama?: { ready?: boolean } }).__diorama?.ready === true, undefined, { timeout: 120_000 });
}
/** Steps ten seconds at a time until the hint speaks of ground gained by nobody, `limit` seconds at most; the seconds, or -1. */
const stood = (page: Page, limit: number): Promise<number> => page.evaluate(({ h, limit }) => {
  const d = (0, eval)(h) as Hook;
  for (let s = 0; s < limit && !d.state().over; s += 10) {
    if (/Nobody is gaining ground/.test(document.querySelector('#hud .hint')!.textContent!)) return s;
    d.step(10);
  }
  return -1;
}, { h: hook, limit });
/** The Maus sent to the field's own corner behind it and left there. */
const sent = (page: Page): Promise<void> => page.evaluate((h) => {
  const d = (0, eval)(h) as Hook;
  const mine = d.state().balls.find((b) => b.side === 0)!;
  d.select([mine.id]);
  d.march(mine.x - 1, mine.y - 7);
}, hook);

test('on a phone: the hint and, on the folded strip, Auto and End battle; Auto gives the balls back', async ({ browser }) => {
  test.setTimeout(240_000);
  for (const [w, h] of [[393, 659], [734, 343]] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    await open(page, 1);
    const auto = page.getByTestId('diorama-still-auto');
    await expect(auto).toBeHidden();
    await sent(page);
    const s = await stood(page, 400);
    console.log(`R502 ${w}x${h}: said after ${s} s`);
    expect(s).toBeGreaterThanOrEqual(120);
    await expect(page.locator('#hud .hint')).toBeVisible();
    for (const id of ['diorama-still-auto', 'diorama-still-end']) {
      const b = (await page.getByTestId(id).boundingBox())!;
      expect(b.height, id).toBeGreaterThanOrEqual(28);
      expect(b.x, id).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, id).toBeLessThanOrEqual(w);
      expect(b.y + b.height, id).toBeLessThanOrEqual(h);
    }
    await page.screenshot({ path: `test-results/r502-${w}x${h}.png` });
    await auto.tap();
    await page.evaluate((k) => ((0, eval)(k) as Hook).step(1), hook);
    await expect(auto).toBeHidden();
    expect(await page.evaluate((k) => ((0, eval)(k) as Hook).state().balls.some((b) => b.side === 0 && b.own), hook)).toBe(false);
    await ctx.close();
  }
});

test('at a desk the hint names both; End battle ends it', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await open(page, 1);
  await sent(page);
  expect(await stood(page, 400)).toBeGreaterThanOrEqual(120);
  await expect(page.locator('#hud .hint')).toHaveText(/pick your balls and press Auto .* End battle/);
  await expect(page.getByTestId('diorama-still-auto')).toBeHidden();
  await page.getByRole('button', { name: 'End battle' }).first().click();
  await page.evaluate((k) => ((0, eval)(k) as Hook).step(8), hook);
  expect(await page.evaluate((k) => ((0, eval)(k) as Hook).state().over, hook)).not.toBeNull();
});

test('a battle the AIs fight never says it', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, 1);
  expect(await stood(page, 300)).toBe(-1);
});
