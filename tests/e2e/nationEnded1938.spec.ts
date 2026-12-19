import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R336b (ADR-1232, the user's decision): the played nation's end is a screen to choose. The game pauses, the screen
// says how the nation ended and by whom, and offers to watch on (the director, no nation played, the game running) or to
// play a nation still alive (taken, in view, paused); a loaded game of an ended nation shows it again.

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const [GER, HUN, POL] = [id('GER'), id('HUN'), id('POL')];

async function open(page: Page): Promise<void> {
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
/**
 * Hungary played, the AI off; then annexed by Germany (or collapsed) with the game running at `level`: the hours from its
 * end to the stop, and the milliseconds from the worker's pause reaching the page to the screen.
 */
async function endRunning(page: Page, level: number, collapse = false): Promise<{ hours: number; ms: number }> {
  await step(page, [{ kind: 'setSetting', key: 'aiEnabled', value: false }, { kind: 'setPlayer', nation: HUN }], 2);
  await expect(page.getByTestId('player-label')).toContainText('Playing Hungary');
  await page.evaluate((l) => {
    const h = window.__warsim!.hud;
    h.setSpeedLevel(l);
    if (h.paused.value) h.togglePause();
  }, level);
  await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) > t + 1, await page.evaluate(() => window.__warsim!.hud.stats.value!.tick));
  await page.evaluate(() => {
    const w = window as unknown as { pausedAt: number; screenAt: number };
    [w.pausedAt, w.screenAt] = [0, 0];
    const read = (): void => {
      if (!w.pausedAt && window.__warsim!.hud.worker.value?.paused) w.pausedAt = performance.now();
      if (!w.screenAt && document.querySelector('[data-testid="nation-ended"]')) w.screenAt = performance.now();
      if (!w.screenAt || !w.pausedAt) requestAnimationFrame(read);
    };
    read();
  });
  await page.evaluate(({ g, n, collapse }) => window.__warsim!.sim.command(collapse ? { kind: 'collapseNation', nation: n } : { kind: 'annexNation', annexer: g, target: n }), { g: GER, n: HUN, collapse });
  await expect(page.getByTestId('nation-ended')).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  await page.waitForFunction(() => (window as unknown as { pausedAt: number }).pausedAt > 0);
  // The clock stopped: the same tick two seconds on.
  const t0 = await page.evaluate(() => window.__warsim!.hud.stats.value!.tick);
  await page.waitForTimeout(2000);
  const t1 = await page.evaluate(() => window.__warsim!.hud.stats.value!.tick);
  expect(t1).toBe(t0);
  const end = await page.evaluate(() => window.__warsim!.hud.ended.value!.row!.tick);
  const ms = await page.evaluate(() => {
    const w = window as unknown as { pausedAt: number; screenAt: number };
    // The screen may be there before the pause is (its statistics go before the snapshot that waits on an ack): none
    // of the wait then. Read as it was, the screen's time less a pause of 0 was the 20 s since the page opened (R427).
    return Math.max(0, w.screenAt - w.pausedAt);
  });
  return { hours: t1 - end, ms };
}
/** Whether each of the screen's choices is on the screen and the top element at its middle; their heights. */
async function choices(page: Page): Promise<{ tid: string; ok: boolean; h: number }[]> {
  const out: { tid: string; ok: boolean; h: number }[] = [];
  for (const tid of ['nation-ended-watch', 'nation-ended-pick', 'nation-ended-play']) {
    const at = await page.getByTestId(tid).evaluate((e) => {
      const r = e.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { on: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, top: top === e || e.contains(top), h: r.height };
    });
    out.push({ tid, ok: at.on && at.top, h: at.h });
  }
  return out;
}
/** Every frame from now on: the screen's frames after it went, and what the bar read. */
async function watchFrames(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { seen: { screen: number; bars: string[] } };
    w.seen = { screen: 0, bars: [] };
    // The screen's frames once it has gone (the choice made): a frame of it after that is its return.
    let gone = false;
    const read = (): void => {
      const up = document.querySelector('[data-testid="nation-ended"]') !== null;
      if (!up) gone = true;
      else if (gone) w.seen.screen++;
      const s = document.querySelector('[data-testid="player-label"]')?.textContent ?? '';
      if (w.seen.bars.at(-1) !== s) w.seen.bars.push(s);
      requestAnimationFrame(read);
    };
    read();
  });
}
const seen = (page: Page): Promise<{ screen: number; bars: string[] }> => page.evaluate(() => (window as unknown as { seen: { screen: number; bars: string[] } }).seen);

for (const size of [
  { width: 1400, height: 800, phone: false },
  { width: 393, height: 852, phone: true },
  { width: 852, height: 393, phone: true },
  { width: 734, height: 343, phone: true },
]) {
  test.describe(`${size.width} × ${size.height}`, () => {
    test.use({ viewport: { width: size.width, height: size.height }, hasTouch: size.phone, isMobile: size.phone });

    test('the played nation annexed: paused, the screen says how; Watch on runs the director with no nation played', async ({ page }) => {
      test.setTimeout(150_000);
      await open(page);
      const { hours, ms } = await endRunning(page, 2);
      console.log(`${size.width} × ${size.height}: ${hours} hours from the end to the stop at speed level 2; the screen ${Math.round(ms)} ms after the pause`);
      expect(hours).toBeLessThanOrEqual(1);
      expect(ms).toBeLessThanOrEqual(1000);
      await expect(page.getByTestId('nation-ended-title')).toHaveText('Hungary has ended');
      await expect(page.getByTestId('nation-ended-how')).toContainText('Hungary was annexed by Germany');
      // Every choice on the screen, the top element at its middle, and 28 px or more on a phone; with three alerts too.
      for (const c of await choices(page)) {
        expect(c.ok, `${c.tid} on the screen and on top`).toBe(true);
        if (size.phone) expect(c.h, `${c.tid}'s height`).toBeGreaterThanOrEqual(28);
      }
      const one = await page.evaluate(() => window.__warsim!.hud.playerAlerts.value);
      expect(one.length).toBe(1);
      await page.evaluate(() => {
        const h = window.__warsim!.hud;
        const a = h.playerAlerts.value[0]!;
        h.playerAlerts.value = [a, { ...a, row: { ...a.row, i: a.row.i + 1000 } }, { ...a, row: { ...a.row, i: a.row.i + 2000 } }];
      });
      await expect(page.getByTestId('player-alert')).toHaveCount(3);
      for (const c of await choices(page)) expect(c.ok, `${c.tid} on top with three alerts`).toBe(true);
      // No alert over the screen's title or its reason, and none offering Resume to a nation that is gone (R351); on a
      // phone none is shown, on a desk they keep their Show (R323).
      if (size.phone) await expect(page.getByTestId('player-alert').first()).toBeHidden();
      else await expect(page.getByTestId('player-alert-show').first()).toBeVisible();
      await expect(page.getByTestId('player-alert-pause').first()).toBeHidden();
      for (const tid of ['nation-ended-title', 'nation-ended-how']) {
        const top = await page.getByTestId(tid).evaluate((e) => {
          const r = e.getBoundingClientRect();
          const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return at === e || e.contains(at);
        });
        expect(top, `${tid} on top with three alerts`).toBe(true);
      }
      await page.screenshot({ path: test.info().outputPath('ended-three-alerts.png') });
      await page.evaluate((a) => (window.__warsim!.hud.playerAlerts.value = a), one);
      // Settings opened over it: the screen steps aside, Settings' Main menu the top element (the way out to the title).
      await page.evaluate(() => window.__warsim!.hud.toggleSettings());
      const menu = page.getByTestId('settings-menu');
      await menu.scrollIntoViewIfNeeded();
      expect(
        await menu.evaluate((e) => {
          const r = e.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return top === e || e.contains(top);
        }),
        'Main menu on top with the screen up',
      ).toBe(true);
      await page.evaluate(() => window.__warsim!.hud.toggleSettings());
      // Settings closed: the screen again.
      await expect(page.getByTestId('nation-ended')).toBeVisible();
      await expect(page.getByTestId('nation-ended-play')).toBeDisabled();
      await page.screenshot({ path: test.info().outputPath('ended.png') });
      await watchFrames(page);
      await page.getByTestId('nation-ended-watch').click();
      await expect(page.getByTestId('nation-ended')).toHaveCount(0);
      expect(await page.evaluate(() => [window.__warsim!.hud.director.on.value, window.__warsim!.hud.paused.value])).toEqual([true, false]);
      await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value!.player), { timeout: 10_000 }).toBe(0);
      const t0 = await page.evaluate(() => window.__warsim!.hud.stats.value!.tick);
      await page.waitForTimeout(3000);
      expect(await page.evaluate(() => window.__warsim!.hud.stats.value!.tick)).toBeGreaterThan(t0);
      const s = await seen(page);
      expect(s.screen, 'the screen came back after Watch on').toBe(0);
      expect(s.bars.at(-1)).toBe('');
      expect(await page.evaluate(() => [window.__warsim!.hud.director.on.value, window.__warsim!.hud.paused.value])).toEqual([true, false]);
    });
  });
}

test('at Max the game stops within the hour of the end, the screen within a second', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page);
  const { hours, ms } = await endRunning(page, 99);
  console.log(`Max: ${hours} hours from the end to the stop; the screen ${Math.round(ms)} ms after the pause`);
  expect(hours).toBeLessThanOrEqual(1);
  expect(ms).toBeLessThanOrEqual(1000);
});

test('a collapse of the played nation: the screen says so, naming no one', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page);
  const { hours } = await endRunning(page, 2, true);
  expect(hours).toBeLessThanOrEqual(1);
  const how = await page.getByTestId('nation-ended-how').textContent();
  console.log(`collapse: ${how}`);
  expect(how).toContain('Hungary');
  expect(how).not.toContain('Germany');
});

test('a nation picked at the end is played, in view, paused; the screen does not come back', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page);
  await endRunning(page, 2);
  await watchFrames(page);
  await page.getByTestId('nation-ended-pick').selectOption(String(POL));
  await page.getByTestId('nation-ended-play').click();
  await expect(page.getByTestId('nation-ended')).toHaveCount(0);
  await expect(page.getByTestId('player-label')).toContainText('Playing Poland', { timeout: 10_000 });
  await expect(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(POL));
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  // In view: Warsaw within the screen's middle half.
  const war = await page.evaluate(async (p) => (await window.__warsim!.sim.inspect(true)).cities.find((c) => c.capitalOf === p)!, POL);
  await page.waitForFunction(() => !window.__warsim!.view!.controller.animating, null, { timeout: 20_000 });
  const cam = await page.evaluate(() => ({ ...window.__warsim!.view!.controller.cam }));
  expect(Math.hypot(cam.cx - war.x, cam.cy - war.y), 'the camera at Poland').toBeLessThan(30);
  // Stepped on: the screen stays away, the bar names Poland.
  await step(page, [], 24);
  await page.waitForTimeout(1500);
  const s = await seen(page);
  expect(s.screen).toBe(0);
  // Once it named Poland, never Hungary again (a statistics message sent before the choice).
  expect(s.bars.slice(s.bars.findIndex((b) => b.includes('Poland'))).filter((b) => b.includes('Hungary'))).toEqual([]);
});

test('a loaded game of an ended played nation shows the screen again, paused', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page);
  await step(page, [{ kind: 'setSetting', key: 'aiEnabled', value: false }, { kind: 'setPlayer', nation: HUN }], 2);
  await step(page, [{ kind: 'annexNation', annexer: GER, target: HUN }], 2);
  await expect(page.getByTestId('nation-ended')).toBeVisible({ timeout: 20_000 });
  // A save made with Hungary played and ended; then Watch on, the game running, and the save loaded.
  const save = await page.evaluate(async () => Array.from(await window.__warsim!.sim.save()));
  await page.getByTestId('nation-ended-watch').click();
  await expect(page.getByTestId('nation-ended')).toHaveCount(0);
  // Loaded with the game running at Max: it stops within the hour of the load.
  await page.evaluate(() => {
    const h = window.__warsim!.hud;
    h.setSpeedLevel(99);
    if (h.paused.value) h.togglePause();
  });
  await page.evaluate(async (b) => window.__warsim!.sim.load(Uint8Array.from(b)), save);
  await expect(page.getByTestId('nation-ended')).toBeVisible({ timeout: 20_000 });
  const end = await page.evaluate(() => window.__warsim!.hud.ended.value!.row!.tick);
  await page.waitForTimeout(2000);
  const at = await page.evaluate(() => window.__warsim!.hud.stats.value!.tick);
  console.log(`load at Max: ${at - end} hours from the end in the save to the stop`);
  expect(at - end).toBeLessThanOrEqual(2);
  await expect(page.getByTestId('nation-ended-how')).toContainText('Hungary was annexed by Germany');
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
});
