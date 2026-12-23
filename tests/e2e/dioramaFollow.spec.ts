import { expect, test, type Page } from '@playwright/test';

// ROADMAP R499 (critic run 102, R102-N2: "a lone hero's battle leaves an empty field"): the camera left to itself stood
// at its home, leaning to the fight, while the auto-battle drove the player's one unit off the view. It goes after it now;
// a camera the player has moved stays where they put it.

interface Hook { ready?: boolean; select(ids: number[]): void; pause(on: boolean): void; step(n: number): void; screenOf(w: { ball: number }): [number, number]; state(): { over: unknown; balls: { id: number; side: number; out: boolean }[]; camera: { target: [number, number, number] } } }
const hook = 'window.__diorama';

/** The lone unit's place on the page, every two seconds of the battle until it is over. */
const fought = (page: Page): Promise<{ x: number; y: number }[]> => page.evaluate((h) => {
  const d = (0, eval)(h) as Hook;
  d.pause(true);
  const at: { x: number; y: number }[] = [];
  for (let i = 0; i < 25 && !d.state().over; i++) {
    d.step(2);
    const mine = d.state().balls.filter((b) => b.side === 0 && !b.out);
    if (mine.length === 0) break;
    const [x, y] = d.screenOf({ ball: mine[0]!.id });
    at.push({ x: Math.round(x), y: Math.round(y) });
  }
  return at;
}, hook);
const outOf = (at: { x: number; y: number }[], w: number, h: number): number => at.filter((p) => p.x < 0 || p.x > w || p.y < 0 || p.y > h).length;

for (const [w, h] of [[393, 852], [1600, 900]] as const) {
  test(`an auto-battle's one unit stays in view as it is led off, at ${w} x ${h}`, async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/diorama.html?seed=7&west=GER&east=FRA&forces=hero_maus%3Ainfantry_div&map=town&auto=1');
    await page.waitForFunction(() => (window as unknown as { __diorama?: { ready?: boolean } }).__diorama?.ready === true, undefined, { timeout: 120_000 });
    const at = await fought(page);
    console.log(`R499 ${w}x${h}: ${at.map((p) => `${p.x},${p.y}`).join(' ')}`);
    expect(at.length).toBeGreaterThan(10);
    expect(outOf(at, w, h)).toBe(0);
  });
}

test('the unit it went after picked, the camera stays on it', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto('/diorama.html?seed=7&west=GER&east=FRA&forces=hero_maus%3Ainfantry_div&map=town&auto=1&paused=1');
  await page.waitForFunction(() => (window as unknown as { __diorama?: { ready?: boolean } }).__diorama?.ready === true, undefined, { timeout: 120_000 });
  const r = await page.evaluate((h) => {
    const d = (0, eval)(h) as Hook;
    const home = d.state().camera.target;
    const off = (): number => { const t = d.state().camera.target; return Math.hypot(t[0] - home[0], t[2] - home[2]); };
    for (let i = 0; i < 30 && off() < 12; i++) d.step(1);
    const followed = d.state().camera.target;
    d.select([0]);
    d.step(1.5);
    const t = d.state().camera.target;
    return { went: off(), swung: Math.hypot(t[0] - followed[0], t[2] - followed[2]), at: d.screenOf({ ball: 0 }) };
  }, hook);
  expect(r.went).toBeGreaterThan(10);
  expect(r.swung).toBeLessThan(4);
  expect(outOf([{ x: r.at[0], y: r.at[1] }], 393, 852)).toBe(0);
});

test('a camera the player has moved is not taken from them', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/diorama.html?seed=7&west=GER&east=FRA&forces=hero_maus%3Ainfantry_div&map=town&auto=1&paused=1');
  await page.waitForFunction(() => (window as unknown as { __diorama?: { ready?: boolean } }).__diorama?.ready === true, undefined, { timeout: 120_000 });
  await page.keyboard.down('s');
  await page.waitForTimeout(400);
  await page.keyboard.up('s');
  const target = (): Promise<[number, number, number]> => page.evaluate((h) => { const d = (0, eval)(h) as Hook; d.step(2); return d.state().camera.target; }, hook);
  const put = await target();
  await fought(page);
  const after = await target();
  expect(Math.hypot(after[0] - put[0], after[2] - put[2])).toBeLessThan(0.05);
});
