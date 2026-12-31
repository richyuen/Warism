import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import type {} from '../../src/app/testApi';
import en from '../../src/ui/i18n/en.json' with { type: 'json' };

// ROADMAP R553b, ADR-1449: the commanders of 1805 on the map, in the panels and as the player's to send, at a desk and on a phone.

const OUT = 'docs/evidence/R553';
const SCREENS = [
  { name: 'a desk', key: 'desk', viewport: { width: 1400, height: 800 }, touch: false },
  { name: 'a phone upright', key: 'phone', viewport: { width: 390, height: 844 }, touch: true },
];
/** How wide the view is, km, from all of Europe to the men of a division. */
const ZOOMS = [4500, 1500, 500, 150, 40];
const words = en as Record<string, string>;

async function open(page: Page, more = '&heroes=on'): Promise<void> {
  await page.goto(`/?scenario=1805&seed=1&paused=1${more}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}
/** Until the map is at rest and drawn as it then is. */
async function rest(page: Page): Promise<void> {
  await page.waitForFunction(() => !window.__warsim!.view!.controller.animating, null, { timeout: 40_000 });
  await page.evaluate(() => window.__warsim!.view!.draw(performance.now()));
}
/** Until the map is at rest and the worker's pictures of a paused game have stopped coming: what is drawn was sent for the view as it now is, not for the one it flew over. */
async function settled(page: Page): Promise<void> {
  await rest(page);
  const count = (): Promise<number> => page.evaluate(() => window.__warsim!.view!.snapshots);
  for (let [last, same] = [await count(), 0]; same < 3; ) {
    await page.waitForTimeout(150);
    const now = await count();
    [last, same] = [now, now === last ? same + 1 : 0];
  }
  await page.evaluate(() => window.__warsim!.view!.draw(performance.now()));
}
/** Those in service on the map, by their rows: name, nation, formation and place. */
const men = (page: Page) =>
  page.evaluate(() => {
    const v = window.__warsim!.view!;
    return window.__warsim!.hud.stats.value!.nations.flatMap((n) => (n.commanders ?? []).map((c) => ({ row: c.row, key: c.nameKey, nation: n.id, state: c.state, formation: c.formation, at: v.commanderPoint(c.row) })));
  });
const plates = (page: Page) => page.evaluate(() => window.__warsim!.view!.commanderPlates.map((p) => ({ text: p.text, x: p.x, y: p.y, w: p.w, h: p.h, px: p.px, py: p.py, card: p.men[0]!.on !== undefined, nation: p.nation, rows: p.men.map((m) => m.row) })));
/** The plates that lie over another, over a counter's number, over the card of a formation that is not of theirs, or over a capital's flag. */
const covered = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    type Box = { x: number; y: number; w: number; h: number };
    const v = window.__warsim!.view!;
    const over = (p: Box, q: Box): boolean => p.x < q.x + q.w - 0.1 && q.x < p.x + p.w - 0.1 && p.y < q.y + q.h - 0.1 && q.y < p.y + p.h - 0.1;
    const far = v.shares.elements < 0.5 && v.markerRects.length === 0;
    const counters: Box[] = far ? [...v.counters.drawn, ...v.quietCounters.drawn].filter((b) => b.alpha >= 0.5) : [];
    const flags: Box[] = v.flagRects.filter((f) => f.alpha >= 0.5);
    return v.commanderPlates.filter((p) => {
      const theirs = new Set(p.men.map((m) => m.formation));
      const markers: Box[] = v.markerRects.filter((m) => m.own >= 0.5 && !m.members.some((id) => theirs.has(id)));
      const tags: Box[] = v.tagRects.filter((g) => !theirs.has(g.id));
      return [...counters, ...markers, ...tags, ...flags, ...v.commanderPlates.filter((q) => q !== p)].some((b) => over(p, b));
    }).map((p) => p.text);
  });
const press = (page: Page, touch: boolean, x: number, y: number): Promise<void> => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));

for (const s of SCREENS) {
  test.describe(s.name, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? { hasTouch: true, isMobile: true } : {}) });

    test('each commander is on the map by name at every zoom, where he is; a click on him opens his formation, which names him', async ({ page }) => {
      test.setTimeout(240_000);
      mkdirSync(OUT, { recursive: true });
      await open(page);
      const all = await men(page);
      expect(all.length).toBeGreaterThan(15);
      expect(all.map((m) => m.key)).toEqual(expect.arrayContaining(['commander.napoleon', 'commander.kutuzov', 'commander.archduke_charles', 'commander.moore', 'commander.blucher']));
      expect(all.every((m) => m.state === 'with' && m.formation > 0 && m.at !== null)).toBe(true);
      await rest(page);
      await page.screenshot({ path: `${OUT}/${s.key}-europe.png` });
      const napoleon = all.find((m) => m.key === 'commander.napoleon')!;
      for (const km of ZOOMS) {
        await page.evaluate(([x, y, k]) => window.__warsim!.view!.showPlace(x!, y!, k!), [...napoleon.at!, km]);
        await rest(page);
        const seen = await plates(page);
        // Everybody whose place is in the view, once each, on a plate of his nation.
        const inView = await page.evaluate((list) => {
          const v = window.__warsim!.view!;
          const { cx, cy, scale } = v.camera;
          const [w, h] = [innerWidth, innerHeight];
          return list.filter((m) => Math.abs((m.at![0] - cx) * scale) < w / 2 - 1 && Math.abs((m.at![1] - cy) * scale) < h / 2 - 60).map((m) => m.row);
        }, all);
        const shown = seen.flatMap((p) => p.rows);
        expect(new Set(shown).size, `at ${km} km`).toBe(shown.length);
        expect(shown, `at ${km} km`).toEqual(expect.arrayContaining(inView));
        for (const p of seen) for (const r of p.rows) expect(all.find((m) => m.row === r)!.nation).toBe(p.nation);
        // None lies over another, over a counter's number, over the card of a formation that is not his, or over a capital's flag.
        // (A flag goes to its place in a moment.)
        await expect.poll(() => covered(page), { message: `at ${km} km`, timeout: 5_000 }).toEqual([]);
        // Napoleon's own: his name, over his place in the middle of the view, whole in it.
        const his = seen.find((p) => p.rows.includes(napoleon.row))!;
        expect(his.text, `at ${km} km`).toMatch(/^Napoleon( \+\d+)?$/);
        expect([his.x >= 0, his.y >= 0, his.x + his.w <= s.viewport.width, his.y + his.h <= s.viewport.height], `at ${km} km`).toEqual([true, true, true, true]);
        expect(Math.abs(his.px - s.viewport.width / 2), `at ${km} km: beside his place`).toBeLessThan(his.card ? 90 : 1);
        expect(s.viewport.height / 2 - (his.y + his.h), `at ${km} km: over his place`).toBeLessThan(120);
        if (km === 1500 || km === 150) await page.screenshot({ path: `${OUT}/${s.key}-${km}km.png` });
        await press(page, s.touch, his.x + his.w / 2, his.y + his.h / 2);
        const panel = page.getByTestId('formation-panel');
        await expect(panel, `at ${km} km`).toBeVisible();
        if ((await panel.getAttribute('data-compact')) === '1') await panel.locator('button').first().click();
        await expect(page.getByTestId('formation-commander').first(), `at ${km} km`).toContainText(/Commander.*\+\d+%/);
        await page.locator('.panel-close').first().click();
      }
    });

    test("a nation's panel lists its commanders; the player calls one to a formation and lets him go again", async ({ page }) => {
      test.setTimeout(240_000);
      await open(page);
      const all = await men(page);
      const by = (name: string) => all.find((m) => m.key === `commander.${name}`)!;
      const [napoleon, davout, murat] = [by('napoleon'), by('davout'), by('murat')];
      await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), napoleon.nation);
      await expect.poll(() => page.evaluate(() => window.__warsim!.player!.nation.value)).toBe(napoleon.nation);
      await page.evaluate((n) => window.__warsim!.hud.onGoToNation(n), napoleon.nation);
      const nation = page.getByTestId('nation-panel');
      if ((await nation.getAttribute('data-compact')) === '1') await nation.locator('button').first().click();
      const overview = page.getByTestId('tab-overview');
      if (await overview.isVisible()) await overview.click();
      const rows = page.getByTestId('commander-row');
      const french = all.filter((m) => m.nation === napoleon.nation);
      await expect(rows).toHaveCount(french.length);
      await expect(rows.first()).toHaveText(/^Napoleon\+30%$/);
      await page.screenshot({ path: `${OUT}/${s.key}-list.png` });
      // Davout's row: his formation's panel, and the map on him.
      await rows.filter({ hasText: words['commander.davout']! }).click();
      const panel = page.getByTestId('formation-panel');
      await expect(panel).toHaveAttribute('data-formation', String(davout.formation));
      // (The camera eases to him as he is followed, and is at rest there.)
      await expect
        .poll(
          () =>
            page.evaluate(([x, y]) => {
              const { cx, cy, scale } = window.__warsim!.view!.camera;
              return Math.hypot((x! - cx) * scale, (y! - cy) * scale);
            }, davout.at!),
          { timeout: 20_000 },
        )
        .toBeLessThan(1);
      await rest(page);
      if ((await panel.getAttribute('data-compact')) === '1') await panel.locator('button').first().click();
      // Murat to the same formation: on his way, there, and let go.
      const his = page.locator(`[data-testid="formation-commander"][data-row="${murat.row}"]`);
      await page.getByTestId('commander-call').selectOption(String(murat.row));
      await expect(his).toHaveAttribute('data-state', 'riding');
      await expect(his).toContainText(/On his way here.*ride/);
      await expect.poll(async () => {
        await page.evaluate(() => window.__warsim!.sim.step(24));
        return his.getAttribute('data-state');
      }, { timeout: 60_000 }).toBe('with');
      await expect(his).toContainText(/Commander.*Murat.*\+10%/);
      await page.screenshot({ path: `${OUT}/${s.key}-called.png` });
      await his.getByTestId('commander-free').click();
      await expect(his.getByTestId('commander-free')).toHaveCount(0);
      // Davout has gone where he is of more use meanwhile, or not: the formation that is chosen stays the one opened, for the player's next order.
      await expect(panel).toHaveAttribute('data-formation', String(davout.formation));
      expect(await page.evaluate(() => [...window.__warsim!.view!.selectedFormations])).toEqual([davout.formation]);
    });

    test('of a nation nobody plays, the panel goes with the commander from formation to formation', async ({ page }) => {
      test.setTimeout(240_000);
      await open(page);
      const davout = (await men(page)).find((m) => m.key === 'commander.davout')!;
      await page.evaluate((n) => window.__warsim!.hud.onGoToNation(n), davout.nation);
      const nation = page.getByTestId('nation-panel');
      if ((await nation.getAttribute('data-compact')) === '1') await nation.locator('button').first().click();
      await page.getByTestId('commander-row').filter({ hasText: words['commander.davout']! }).click();
      const panel = page.getByTestId('formation-panel');
      await expect(panel).toHaveAttribute('data-formation', String(davout.formation));
      const now = async (): Promise<number> => (await men(page)).find((m) => m.key === 'commander.davout')!.formation;
      await expect.poll(async () => {
        await page.evaluate(() => window.__warsim!.sim.step(24));
        return now();
      }, { timeout: 90_000 }).not.toBe(davout.formation);
      await expect(panel).toHaveAttribute('data-formation', String(await now()));
    });

    test('among countryballs, in the thick of a battle: no name over the card of another; he rides in the middle of his men, also where a dozen divisions share one place', async ({ page }) => {
      test.setTimeout(240_000);
      mkdirSync(OUT, { recursive: true });
      await page.addInitScript(() => localStorage.setItem('warsim.unitLook', 'balls'));
      await open(page);
      await page.evaluate(() => window.__warsim!.sim.step(24 * 45));
      await page.waitForFunction((n) => (window.__warsim!.view?.lastTick ?? 0) >= n && (window.__warsim!.hud.stats.value?.tick ?? 0) >= n, 24 * 45, { timeout: 60_000 });
      const all = (await men(page)).filter((m) => m.state === 'with');
      expect(all.length).toBeGreaterThan(15);
      const napoleon = all.find((m) => m.key === 'commander.napoleon')!;
      // Where the armies meet, by the markers and by the tags of their formations.
      for (const km of [500, 150]) {
        await page.evaluate(([x, y, k]) => window.__warsim!.view!.showPlace(x!, y!, k!), [...napoleon.at!, km]);
        await settled(page);
        expect((await plates(page)).length, `at ${km} km`).toBeGreaterThan(3);
        await expect.poll(() => covered(page), { message: `at ${km} km`, timeout: 5_000 }).toEqual([]);
        await page.screenshot({ path: `${OUT}/${s.key}-balls-${km}km.png` });
      }
      /** With the camera on him and the view `km` wide: how far he is from the middle of the men of his formation that are drawn, km, and from his formation's place, cells. */
      const look = async (m: (typeof all)[number], km: number): Promise<{ off: number; apart: number }> => {
        await page.evaluate(([x, y, k]) => window.__warsim!.view!.showPlace(x!, y!, k!), [...m.at!, km]);
        await rest(page);
        // Close in he is where his men are drawn, no longer on his formation's place: the camera goes with him, as from his nation's list.
        await page.evaluate((row) => window.__warsim!.view!.followCommander(row), m.row);
        await expect
          .poll(
            () =>
              page.evaluate((row) => {
                const v = window.__warsim!.view!;
                const [x, y] = v.commanderPoint(row)!;
                return Math.hypot(x - v.camera.cx, y - v.camera.cy) * v.camera.scale;
              }, m.row),
            { timeout: 20_000 },
          )
          .toBeLessThan(1);
        await settled(page);
        const at = await page.evaluate((c) => {
          const v = window.__warsim!.view!;
          const [x, y] = v.commanderPoint(c.row)!;
          let [sx, sy, n] = [0, 0, 0];
          for (let i = 0; i < v.elementCount; i++) if (v.elementFormation[i] === c.formation) [sx, sy, n] = [sx + v.elementX[i]!, sy + v.elementY[i]!, n + 1];
          return { px: n === 0 ? null : Math.hypot(sx / n - x, sy / n - y) * v.camera.scale, apart: Math.hypot(x - c.at![0], y - c.at![1]) };
        }, m);
        return { off: at.px === null ? Infinity : (at.px / s.viewport.width) * km, apart: at.apart };
      };
      expect((await look(napoleon, 40)).off).toBeLessThan(1);
      await page.screenshot({ path: `${OUT}/${s.key}-balls-40km.png` });
      if (s.touch) return;
      // Close by, all of France's: a division drawn to the side of the others on its place stands where that place is out of the view, 12 km wide (some 2.5 cells).
      const alone: string[] = [];
      let apart = 0;
      for (const m of all.filter((c) => c.nation === napoleon.nation)) {
        const his = await look(m, 12);
        apart = Math.max(apart, his.apart);
        if (!(his.off < 1)) alone.push(words[m.key]!);
      }
      expect(alone).toEqual([]);
      expect(apart, 'a stack so wide that the view of one does not reach its place').toBeGreaterThan(2.5);
    });
  });
}

test('the new-game form offers them, on at first; without them the map, the panels and the address have none', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.addInitScript(() => localStorage.setItem('warsim.titleAdvanced', '1'));
  await page.goto('/');
  for (const world of ['1848', '1805']) {
    await page.getByTestId(`title-scenario-${world}`).click();
    await expect(page.getByTestId('opt-heroes'), world).toHaveValue('on');
    await expect(page.locator('label', { has: page.getByTestId('opt-heroes') }), world).toContainText('Commanders');
    await expect(page.getByTestId('opt-heroes-hint'), world).toContainText('Napoleon');
  }
  await page.getByTestId('opt-heroes').selectOption('off');
  await page.getByTestId('settings-seed').fill('1');
  await Promise.all([page.waitForURL(/scenario=1805/), page.getByTestId('settings-new-game').click()]);
  expect(page.url()).not.toContain('heroes');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
  await rest(page);
  expect(await plates(page)).toEqual([]);
  expect(await men(page)).toEqual([]);
});
