import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R286 (the user's question of 4 December 2026, "What do these dashed rectangles mean?"): a breakthrough corridor named
// on the map, its nation and its days left under the cursor, and its line in the legend while one is in force.

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const [GER, POL] = [id('GER'), id('POL')];

async function step(page: Page, hours: number): Promise<void> {
  const tick = await page.evaluate(async (h) => (await window.__warsim!.sim.step(h)).tick, hours);
  await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= t, tick, { timeout: 60_000 });
}

test('a corridor: its nation and days left under the cursor, counted down; its line in the legend; both gone with it', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  const legend = page.getByTestId('legend-corridor');
  const label = page.getByTestId('tooltip-corridor');
  await expect(page.getByTestId('map-legend')).toBeVisible();
  await expect(legend).toHaveCount(0);
  // Germany's corridor from Berlin toward Warsaw, at war.
  const [ber, war] = await page.evaluate(async ([g, p]) => {
    const cities = (await window.__warsim!.sim.inspect(true)).cities;
    return [cities.find((c) => c.capitalOf === g)!, cities.find((c) => c.capitalOf === p)!];
  }, [GER, POL]);
  await page.evaluate(({ g, p, ber, war }) => {
    window.__warsim!.sim.command({ kind: 'setSetting', key: 'aiEnabled', value: false });
    window.__warsim!.sim.command({ kind: 'declareWar', attacker: g, defender: p });
    window.__warsim!.sim.command({ kind: 'forceBreakthrough', nation: g, x: ber.x, y: ber.y, toX: war.x, toY: war.y });
    window.__warsim!.view!.controller.set({ cx: ber.x + 3, cy: ber.y, scale: 6 });
  }, { g: GER, p: POL, ber, war });
  await step(page, 1);
  await expect(legend).toBeVisible({ timeout: 10_000 });
  await expect(legend).toContainText('Breakthrough');
  // ROADMAP R293: the line's swatch is dashed, and only it: its rule stood in the list of the swatches' and flags' own, and
  // since R286 a nation's flag in its panel was drawn dashed and square, the war row's names cut early on a phone.
  const look = (sel: string) => page.locator(sel).first().evaluate((e) => ({ border: getComputedStyle(e).borderTopStyle, radius: getComputedStyle(e).borderTopLeftRadius }));
  expect(await look('[data-testid="legend-corridor"] .legend-swatch')).toMatchObject({ border: 'dashed' });
  await page.evaluate((g) => window.__warsim!.view!.select(g), GER);
  await expect(page.getByTestId('nation-flag')).toBeVisible();
  // The flag's own thin solid frame (PLAN 1.37b) and the swatches' round corners; before R293 dashed and square.
  expect(await look('[data-testid="nation-flag"]')).toEqual({ border: 'solid', radius: '3px' });
  await page.evaluate(() => window.__warsim!.view!.select(0));
  // Its middle on the screen, as drawn.
  await page.waitForFunction(() => window.__warsim!.view!.corridorMarks.length > 0, null, { timeout: 10_000 });
  const mid = await page.evaluate(() => {
    const m = window.__warsim!.view!.corridorMarks[0]!;
    return [(m.ax + m.bx) / 2, (m.ay + m.by) / 2] as [number, number];
  });
  await page.mouse.move(mid[0], mid[1]);
  await expect(label).toHaveText("Germany's breakthrough: 10 days left", { timeout: 10_000 });
  await page.screenshot({ path: test.info().outputPath('corridor-tooltip.png') });
  // Counted down with the mouse still: on its last day, said so.
  await step(page, 24 * 9);
  await expect(label).toHaveText("Germany's breakthrough: its last day", { timeout: 10_000 });
  // Away from it: no line.
  await page.mouse.move(20, 400);
  await expect(label).toHaveCount(0);
  // Over: the legend's line goes, and the tooltip's.
  await page.mouse.move(mid[0], mid[1]);
  await step(page, 24);
  await expect(legend).toHaveCount(0, { timeout: 10_000 });
  await expect(label).toHaveCount(0);
});

// ROADMAP R331 (critic run 96, R96-N3): on a phone a tap on a corridor opened the nation and said nothing of it; the legend's
// line is under the folded legend. The tap now shows the tooltip there, as a mouse's hover (R34k3's `hoverAt`), over the
// nation's panel it opens.
test.describe('a corridor tapped on a phone', () => {
  test.use({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true });
  test('says whose breakthrough and how long, beside the nation it opens', async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    const label = page.getByTestId('tooltip-corridor');
    const [ber, war] = await page.evaluate(async ([g, p]) => {
      const cities = (await window.__warsim!.sim.inspect(true)).cities;
      return [cities.find((c) => c.capitalOf === g)!, cities.find((c) => c.capitalOf === p)!];
    }, [GER, POL]);
    await page.evaluate(({ g, p, ber, war }) => {
      window.__warsim!.sim.command({ kind: 'setSetting', key: 'aiEnabled', value: false });
      window.__warsim!.sim.command({ kind: 'declareWar', attacker: g, defender: p });
      window.__warsim!.sim.command({ kind: 'forceBreakthrough', nation: g, x: ber.x, y: ber.y, toX: war.x, toY: war.y });
      window.__warsim!.view!.controller.set({ cx: (ber.x + war.x) / 2, cy: (ber.y + war.y) / 2, scale: 6 });
    }, { g: GER, p: POL, ber, war });
    await step(page, 1);
    await page.waitForFunction(() => window.__warsim!.view!.corridorMarks.length > 0, null, { timeout: 10_000 });
    // Two places of the corridor on the screen: where the panel the tap opens stands, among its rows of figures (the
    // camera 28 cells south of the line's middle; the tap's click lands on the panel opened under the finger, and a
    // war's chip there opens its menu: ROADMAP's found list), and below the panel (25 cells north). At each, the panel
    // closed first, a point of it with no counter drawn there and the map's canvas the element there.
    const mid = { x: (ber.x + war.x) / 2, y: (ber.y + war.y) / 2 };
    const ys: number[] = [];
    for (const north of [-28, 25]) {
      await page.evaluate(({ x, y }) => {
        window.__warsim!.view!.select(0);
        window.__warsim!.view!.controller.set({ cx: x, cy: y, scale: 6 });
      }, { x: mid.x, y: mid.y - north });
      const f0 = await page.evaluate(() => window.__warsim!.view!.frames);
      await page.waitForFunction((f) => {
        window.__warsim!.view!.requestDraw();
        return window.__warsim!.view!.frames > f + 2;
      }, f0);
      const at = await page.evaluate(() => {
        const v = window.__warsim!.view!;
        const m = v.corridorMarks[0]!;
        const out: [number, number][] = [];
        for (let k = 1; k < 40; k++) {
          const x = m.ax + ((m.bx - m.ax) * k) / 40;
          const y = m.ay + ((m.by - m.ay) * k) / 40;
          if (x < 20 || x > innerWidth - 20 || y < 140 || y > innerHeight - 260) continue;
          if (v.formationPick(x, y) !== 0 || document.elementFromPoint(x, y)?.tagName !== 'CANVAS') continue;
          out.push([x, y]);
        }
        return out[Math.floor(out.length / 2)] ?? null;
      });
      expect(at).not.toBeNull();
      const [x, y] = at!;
      ys.push(y);
      await page.touchscreen.tap(x, y);
      await expect(page.getByTestId('nation-flag')).toBeVisible({ timeout: 10_000 });
      await expect(label).toHaveText("Germany's breakthrough: 10 days left", { timeout: 10_000 });
      // On the screen and the top element at its own points (not under the panel), a second later too.
      await page.waitForTimeout(1000);
      await expect(label).toHaveText("Germany's breakthrough: 10 days left");
      const style = await page.addStyleTag({ content: '.map-tooltip, .map-tooltip * { pointer-events: auto !important; }' });
      const seen = await label.evaluate((e) => {
        const r = e.getBoundingClientRect();
        const on = r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
        // What stands over it at three points of its middle, if anything does.
        const over = [0.2, 0.5, 0.8].map((f) => document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2)).filter((x) => !e.contains(x)).map((x) => x?.className ?? 'none');
        return { on, over };
      });
      await style.evaluate((e) => (e as Element).remove());
      await page.screenshot({ path: test.info().outputPath(`corridor-tap-${Math.round(y)}.png`) });
      expect(seen).toEqual({ on: true, over: [] });
    }
    // The first where the whole panel stands (its bottom), the second below it. The tap opens it folded to its name on a
    // phone (R393, ADR-1314), the map left in view: unfolded by its name, it stands as before.
    await page.getByTestId('nation-name').tap();
    await expect(page.getByTestId('nation-panel')).not.toHaveAttribute('data-compact', '1');
    const panel = await page.getByTestId('nation-panel').evaluate((e) => e.getBoundingClientRect().bottom);
    expect(ys[0]!).toBeLessThan(panel);
    expect(ys[1]!).toBeGreaterThan(panel);
    // A finger on the panel's ×: the line goes with the panel (before, it stood till the next finger on the map, over
    // whatever the bar opened next).
    await page.getByTestId('nation-close').tap();
    await expect(label).toHaveCount(0, { timeout: 10_000 });
    // A tap off the corridor, on the map below the panel: no line.
    const off = await page.evaluate(() => {
      const m = window.__warsim!.view!.corridorMarks[0]!;
      const far = (x: number, y: number): number => {
        const dx = m.bx - m.ax;
        const dy = m.by - m.ay;
        const t = Math.max(0, Math.min(1, ((x - m.ax) * dx + (y - m.ay) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(x - m.ax - t * dx, y - m.ay - t * dy);
      };
      for (let y = innerHeight - 280; y > 300; y -= 20) {
        for (let x = 20; x < innerWidth - 20; x += 20) {
          if (far(x, y) > 120 && document.elementFromPoint(x, y)?.tagName === 'CANVAS' && window.__warsim!.view!.formationPick(x, y) === 0) return [x, y] as [number, number];
        }
      }
      return null;
    });
    expect(off).not.toBeNull();
    await page.touchscreen.tap(off![0], off![1]);
    await expect(label).toHaveCount(0, { timeout: 10_000 });
  });
});
