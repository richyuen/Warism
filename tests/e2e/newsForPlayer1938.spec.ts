import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type {} from '../../src/app/testApi';
import { EventKind } from '../../src/shared/events';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R279 to R281 (ADR-1212): the director's caption clear of the page, headlines before tallies, the played nation's alerts.

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const GER = id('GER');
const POL = id('POL');
const BRA = id('BRA');
const MEX = id('MEX');
const ARG = id('ARG');
const CHL = id('CHL');

async function open(page: Page): Promise<void> {
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
}
/** Commands and hours, and the page's stats up to them. */
async function step(page: Page, cmds: unknown[], hours: number): Promise<void> {
  const tick = await page.evaluate(async ({ cmds, hours }) => {
    for (const c of cmds) window.__warsim!.sim.command(c as never);
    return (await window.__warsim!.sim.step(hours)).tick;
  }, { cmds, hours });
  await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= t, tick, { timeout: 60_000 });
}

for (const [w, h] of [[1280, 720], [390, 844]] as const) {
  test(`${w} × ${h}: the director's caption and the alerts stand on the screen, over no panel, and the caption takes no click`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    await open(page);
    await step(page, [{ kind: 'setSetting', key: 'aiEnabled', value: false }], 1);
    await page.evaluate(({ a, b, kind }) => {
      window.__warsim!.hud.director.caption.value = { i: 1, tick: 0, kind, a, b, x: 1100, y: 250, an: '=A very long name of a nation of the world', bn: '=Another just as long as the first one', of: '' };
    }, { a: GER, b: POL, kind: EventKind.WarDeclared });
    const boxes = (sel: string) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0).map((r) => ({ top: r.top, bottom: r.bottom, left: r.left, right: r.right })), sel);
    const clear = async (what: string): Promise<void> => {
      await page.screenshot({ path: test.info().outputPath(`${what}-${w}.png`) });
      await expect(page.getByTestId(what)).toBeVisible();
      const me = (await boxes(`[data-testid=${what}]`))[0]!;
      expect(me.left).toBeGreaterThanOrEqual(0);
      expect(me.right).toBeLessThanOrEqual(w);
      for (const other of ['.bottombar', '.topclock', '.ticker-row', '.war-banner', '.map-legend', '.nation-panel', '.stats-ranking']) {
        for (const o of await boxes(other)) expect(me.left < o.right && o.left < me.right && me.top < o.bottom && o.top < me.bottom, `${what} ${JSON.stringify(me)} over ${other} ${JSON.stringify(o)}`).toBe(false);
      }
    };
    await clear('director-caption');
    await expect(page.getByTestId('director-caption-men')).toContainText(/men against/);
    const at = (await page.getByTestId('director-caption').boundingBox())!;
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.tagName, [at.x + at.width / 2, at.y + at.height / 2])).toBe('CANVAS');
    // An alert: in the caption's place, its buttons in reach.
    await step(page, [{ kind: 'setPlayer', nation: POL }, { kind: 'declareWar', attacker: GER, defender: POL }], 2);
    await expect(page.getByTestId('player-alert').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('director-caption')).toBeHidden();
    await page.evaluate(() => window.__warsim!.hud.onSelectNation(0));
    await clear('player-alerts');
    for (const b of ['player-alert-show', 'player-alert-pause', 'player-alert-close']) expect((await page.getByTestId(b).first().boundingBox())!.height, b).toBeGreaterThanOrEqual(24);
  });
}

test('the played nation is told of its war, once, and called to it (R318); Show goes to its front, Pause pauses; a load tells nothing again', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page);
  // R318: what the sound was asked for, message by message: a statistics message's alerts, and the calls asked for by
  // its end (the game's own listener, which gives the sound the message, was there first).
  await page.evaluate(() => {
    const w = window as unknown as { __told: { alerts: number; called: number }[] };
    w.__told = [];
    window.__warsim!.sim.onStats((m) => w.__told.push({ alerts: m.alerts?.length ?? 0, called: window.__warsim!.sound.called }));
  });
  /** The calls asked for, the cues the news asked of its pace (sounded or held), and the messages so far. */
  const heard = (): Promise<{ called: number; news: number; told: { alerts: number; called: number }[] }> =>
    page.evaluate(() => {
      const s = window.__warsim!.sound;
      return { called: s.called, news: s.asked.length + s.held, told: [...(window as unknown as { __told: { alerts: number; called: number }[] }).__told] };
    });
  const alerts = page.getByTestId('player-alert');
  // No nation played: none, and the war is its cue with no call.
  await step(page, [{ kind: 'setSetting', key: 'aiEnabled', value: false }, { kind: 'declareWar', attacker: BRA, defender: MEX }], 2);
  await page.waitForTimeout(1500);
  await expect(alerts).toHaveCount(0);
  const watching = await heard();
  expect(watching.called).toBe(0);
  expect(watching.news).toBeGreaterThanOrEqual(1);
  expect(watching.told.every((m) => m.alerts === 0)).toBe(true);
  await step(page, [{ kind: 'setPlayer', nation: POL }, { kind: 'declareWar', attacker: GER, defender: POL }], 2);
  const told = alerts.filter({ hasText: 'Germany declared war on Poland' });
  await expect(told).toHaveCount(1, { timeout: 10_000 });
  // The call is asked for within the message that brought the alert: not before it, and once.
  const called = await heard();
  const mine = called.told.findIndex((m) => m.alerts > 0);
  expect(mine).toBeGreaterThan(0);
  expect(called.told[mine - 1]!.called).toBe(0);
  expect(called.told[mine]!.called).toBe(1);
  expect(called.called).toBe(1);
  // Another's war is not the player's news.
  await expect(alerts.filter({ hasText: 'Mexico' })).toHaveCount(0);
  // Nor one declared while it plays: the news's pace is asked for its cue, and there is no call.
  await step(page, [{ kind: 'declareWar', attacker: ARG, defender: CHL }], 2);
  await page.waitForFunction((n) => window.__warsim!.sound.asked.length + window.__warsim!.sound.held > n, called.news, { timeout: 10_000 });
  const others = await heard();
  expect(others.called).toBe(1);
  expect(others.told.slice(called.told.length).every((m) => m.alerts === 0)).toBe(true);
  await expect(alerts.filter({ hasText: 'Chile' })).toHaveCount(0);
  await step(page, [], 24);
  await expect(told).toHaveCount(1);
  await told.getByTestId('player-alert-show').click();
  await page.waitForFunction(() => !window.__warsim!.view!.controller.animating && window.__warsim!.view!.metresPerPx < 1000, null, { timeout: 20_000 });
  const seen = await page.evaluate(async (p) => {
    const war = window.__warsim!.hud.stats.value!.wars.find((x) => x.defenders.includes(p))!;
    return { cam: { ...window.__warsim!.view!.controller.cam }, place: await window.__warsim!.sim.warPlace(war.id, p) };
  }, POL);
  expect(seen.place!.kind).toMatch(/battle|front/);
  expect(Math.hypot(seen.cam.cx - seen.place!.x, seen.cam.cy - seen.place!.y)).toBeLessThan(12);
  const paused = await page.evaluate(() => window.__warsim!.hud.paused.value);
  await told.getByTestId('player-alert-pause').click();
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(!paused);
  if (paused) await page.evaluate(() => window.__warsim!.hud.togglePause());
  // A load: the past is not told again, and not called for again.
  const before = await heard();
  await page.evaluate(async () => {
    await window.__warsim!.sim.load(await window.__warsim!.sim.save());
  });
  await expect(alerts).toHaveCount(0, { timeout: 10_000 });
  await page.waitForTimeout(1500);
  await expect(alerts).toHaveCount(0);
  const after = await heard();
  expect(after.told.length).toBeGreaterThan(before.told.length);
  expect(after.called).toBe(before.called);
});

// ROADMAP R323: the played nation's own end. Before, a player whose nation was annexed, collapsed or destroyed had no
// alert of it: the ticker's row as any nation's, and the bell with no call.
test("the played nation's own end is an alert, once, with the call and the bell; Show goes to where its capital was; another's end is none (R323)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page);
  const HUN = id('HUN');
  const alerts = page.getByTestId('player-alert');
  const heard = (): Promise<{ called: number; asked: string[] }> => page.evaluate(() => ({ called: window.__warsim!.sound.called, asked: [...window.__warsim!.sound.asked] }));
  await step(page, [{ kind: 'setSetting', key: 'aiEnabled', value: false }, { kind: 'setPlayer', nation: HUN }], 2);
  await page.waitForTimeout(1000);
  await expect(alerts).toHaveCount(0);
  await expect(page.getByTestId('player-label')).toContainText('Playing Hungary');
  const before = await heard();
  // The bar's text read every frame from the end on (R336): no "#" between the map's label going and the statistics.
  await page.evaluate(() => {
    const w = window as unknown as { barSeen: string[] };
    w.barSeen = [];
    const read = (): void => {
      const s = document.querySelector('[data-testid="player-label"]')?.textContent ?? '';
      if (w.barSeen.at(-1) !== s) w.barSeen.push(s);
      requestAnimationFrame(read);
    };
    read();
  });
  await step(page, [{ kind: 'annexNation', annexer: GER, target: HUN }], 2);
  // One alert of the end: the log has "annexed" and then "destroyed" of the same hour.
  await expect(alerts).toHaveCount(1, { timeout: 10_000 });
  await expect(alerts.first()).toHaveAttribute('data-kind-name', 'NationAnnexed');
  await expect(alerts.getByTestId('player-alert-text')).toHaveText('Hungary was annexed by Germany');
  // The top bar names it still, from the statistics' ended nations (R336: before, "Playing #13", the map has no label of it).
  await expect.poll(() => page.evaluate((n) => window.__warsim!.hud.stats.value!.dead.some((d) => d.id === n), HUN)).toBe(true);
  await page.waitForTimeout(1000);
  await expect(page.getByTestId('player-label')).toHaveText('Playing Hungary · 0 selected');
  expect(await page.evaluate(() => (window as unknown as { barSeen: string[] }).barSeen)).toEqual(['Playing Hungary · 0 selected']);
  await page.screenshot({ path: test.info().outputPath('own-end.png') });
  // The call, and after it the bell of a nation's end.
  await expect.poll(async () => (await heard()).called).toBe(before.called + 1);
  const told = await heard();
  expect(told.asked.slice(before.asked.length)).toEqual(['death']);
  // Show: to where its capital stood.
  const row = await page.evaluate(() => {
    const r = window.__warsim!.hud.playerAlerts.value[0]!.row;
    return [r.x, r.y];
  });
  expect(row.every((v) => Number.isFinite(v) && v > 0), String(row)).toBe(true);
  await page.evaluate(() => window.__warsim!.view!.showPlace(200, 600));
  await page.waitForFunction(() => !window.__warsim!.view!.controller.animating, null, { timeout: 20_000 });
  await alerts.getByTestId('player-alert-show').click();
  await page.waitForFunction(([x, y]) => {
    const c = window.__warsim!.view!.controller;
    return !c.animating && Math.hypot(c.cam.cx - x!, c.cam.cy - y!) < 12;
  }, row, { timeout: 20_000 });
  // Another nation's end, with its bell: no alert of the played nation's, and no call.
  await step(page, [{ kind: 'collapseNation', nation: BRA }], 2);
  expect(await page.evaluate((n) => window.__warsim!.hud.stats.value!.dead.some((d) => d.id === n), BRA), 'Brazil has ended').toBe(true);
  await page.waitForFunction((n) => window.__warsim!.sound.asked.length + window.__warsim!.sound.held > n, told.asked.length + (await page.evaluate(() => window.__warsim!.sound.held)), { timeout: 10_000 });
  await page.waitForTimeout(1000);
  await expect(alerts).toHaveCount(1);
  expect((await heard()).called).toBe(before.called + 1);
});

test('History opens without the tallies, "Reports" lists them, and their kind does; the export has them', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page);
  await step(page, [{ kind: 'declareWar', attacker: GER, defender: POL }], 24 * 33);
  await page.evaluate(() => window.__warsim!.hud.toggleHistory());
  const tallies = page.locator('[data-testid=history-row][data-kind-name=AirWar], [data-testid=history-row][data-kind-name=AirRaids], [data-testid=history-row][data-kind-name=ConvoyRaided]');
  await expect(page.getByTestId('history-row').first()).toBeVisible({ timeout: 20_000 });
  await expect(tallies).toHaveCount(0);
  await page.getByTestId('history-reports').check();
  await expect(tallies.first()).toBeAttached();
  await page.getByTestId('history-reports').uncheck();
  await expect(tallies).toHaveCount(0);
  await page.getByTestId('history-kind').selectOption(String(EventKind.AirRaids));
  await expect(tallies.first()).toBeVisible();
  await page.getByTestId('history-kind').selectOption('');
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('history-json').click()]);
  expect(readFileSync((await file.path())!, 'utf8')).toContain('AirRaids');
  // The ticker: headlines, no tally.
  await page.evaluate(() => window.__warsim!.hud.toggleHistory());
  for (const k of await page.getByTestId('ticker-row').evaluateAll((es) => es.map((e) => (e as HTMLElement).dataset['kindName']))) expect(k).not.toMatch(/AirWar|AirRaids|ConvoyRaided/);
});
