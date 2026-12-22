import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R460 (ADR-1387): the end of a war of the played nation's is stamped on the news of it, and a battle's on the
// diorama's end card, at a tilt with a thud; with reduced motion the stamp is there and does not come down.

const out = path.resolve(import.meta.dirname, '../../docs/evidence/R460');
const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const [GER, LUX] = [id('GER'), id('LUX')];

async function open(page: Page, w: number, h: number): Promise<void> {
  mkdirSync(out, { recursive: true });
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
}
async function step(page: Page, cmds: unknown[], hours: number): Promise<void> {
  const tick = await page.evaluate(async ({ cmds, hours }) => {
    for (const c of cmds) window.__warsim!.sim.command(c as never);
    return (await window.__warsim!.sim.step(hours)).tick;
  }, { cmds, hours });
  await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= t, tick, { timeout: 60_000 });
}
/** Germany's war on Luxembourg, `player` played, two days at a time until its peace is told. */
async function toPeace(page: Page, player: number): Promise<void> {
  await step(page, [{ kind: 'setPlayer', nation: player }, { kind: 'forceWar', attacker: GER, defender: LUX }], 1);
  for (let k = 0; k < 20; k++) {
    if (await page.evaluate(() => window.__warsim!.hud.playerAlerts.value.some((a) => a.row.stamp !== undefined))) return;
    await step(page, [], 48);
  }
  throw new Error('no peace in forty days');
}
const thuds = (page: Page): Promise<number> => page.evaluate(() => window.__warsim!.sound.actAsked.filter((s) => s === 'stamp').length);

for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  test(`a war won is stamped VICTORY on its news, once, with a thud, at ${w} × ${h}`, async ({ page }) => {
    test.setTimeout(200_000);
    await open(page, w, h);
    await toPeace(page, GER);
    const stamp = page.getByTestId('player-alert').getByTestId('stamp');
    await expect(stamp).toHaveAttribute('data-stamp', 'victory');
    await expect(stamp).toHaveCSS('rotate', '-7deg');
    await expect.poll(() => thuds(page)).toBe(1);
    await expect.poll(() => stamp.evaluate((el) => getComputedStyle(el).scale)).toBe('1');
    // On the card and in the window, over none of its words and buttons.
    const boxes = await page.getByTestId('player-alert').filter({ has: page.getByTestId('stamp') }).evaluate((card) => {
      const of = (el: Element): [number, number, number, number] => {
        const r = el.getBoundingClientRect();
        return [r.left, r.top, r.right, r.bottom];
      };
      return { stamp: of(card.querySelector('.stamp')!), rest: [...card.querySelectorAll('.player-alert-text, button')].map(of) };
    });
    const s = boxes.stamp;
    // Its three buttons in one line, on a phone too.
    expect(new Set(boxes.rest.slice(1).map((r) => Math.round((r[1] + r[3]) / 2))).size).toBe(1);
    expect(s[0]).toBeGreaterThanOrEqual(0);
    expect(s[2]).toBeLessThanOrEqual(w);
    // Turned, its box is wider than it is: 3 px over.
    for (const r of boxes.rest) expect(s[0] < r[2] - 3 && r[0] + 3 < s[2] && s[1] < r[3] - 3 && r[1] + 3 < s[3], `${JSON.stringify(s)} on ${JSON.stringify(r)}`).toBe(false);
    await page.screenshot({ path: path.join(out, `victory-${w}.png`) });
    // Days on it is still there, and has not come down again.
    await step(page, [], 24);
    await page.waitForTimeout(700);
    await expect(stamp).toHaveCount(1);
    expect(await thuds(page)).toBe(1);
  });
}

test('the nation that lost has DEFEAT on the news, and FALLEN on the card of its end', async ({ page }) => {
  test.setTimeout(200_000);
  await open(page, 1280, 800);
  await toPeace(page, LUX);
  await expect(page.getByTestId('player-alert').getByTestId('stamp')).toHaveAttribute('data-stamp', 'defeat');
  await expect(page.getByTestId('nation-ended').getByTestId('stamp')).toHaveAttribute('data-stamp', 'fallen');
  await expect.poll(() => thuds(page)).toBe(2);
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, 'fallen-1280.png') });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('the stamp is there and does not come down', async ({ page }) => {
    test.setTimeout(200_000);
    await open(page, 1280, 800);
    await toPeace(page, GER);
    const stamp = page.getByTestId('player-alert').getByTestId('stamp');
    await expect(stamp).toBeVisible();
    await expect(stamp).toHaveCSS('animation-name', 'none');
    await expect(stamp).toHaveCSS('rotate', '-7deg');
  });
});

for (const [name, url, key] of [['land', '/diorama.html?seed=7&still=1&auto=0', '__diorama'], ['sea', '/diorama.html?sea=1&seed=7&still=1&auto=0', '__sea']] as const) {
  for (const [w, h] of [[1280, 800], [390, 844]] as const) {
    test(`${name}: the battle given up is stamped on its end card at ${w} × ${h}`, async ({ page }) => {
      test.setTimeout(150_000);
      mkdirSync(out, { recursive: true });
      await page.setViewportSize({ width: w, height: h });
      await page.goto(url);
      await page.waitForFunction((k) => (window as unknown as Record<string, { ready?: boolean }>)[k]?.ready === true, key, { timeout: 90_000 });
      await page.evaluate((k) => {
        const d = (window as unknown as Record<string, { concede(): void; pause(on: boolean): void }>)[k]!;
        d.concede();
        d.pause(false);
      }, key);
      const head = page.locator('#hud .end .card h1');
      await expect(head).toBeVisible({ timeout: 60_000 });
      await expect(head).toHaveText(/defeat/i);
      await expect(head).toHaveClass(/lost/);
      await expect(head).toHaveCSS('rotate', '-4deg');
      await expect.poll(() => head.evaluate((el) => getComputedStyle(el).scale)).toBe('1');
      const [card, stamp] = [(await page.locator('#hud .end .card').boundingBox())!, (await head.boundingBox())!];
      expect(stamp.x).toBeGreaterThanOrEqual(card.x);
      expect(stamp.x + stamp.width).toBeLessThanOrEqual(card.x + card.width);
      await page.screenshot({ path: path.join(out, `${name}-${w}.png`) });
    });
  }
}
