import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { CHART_MIN_DE, deltaE, parseHex } from '../../src/shared/color';
import { CHART_METRICS, SERIES_STRIDE } from '../../src/shared/statSeries';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// PLAN 1.34b AT (e2e part): the chart renders the selected nations: the top 5 of the metric at
// the latest sample plus the nation selected on the map, one line each with one point a month (from the first tick).

const POL = NATIONS_1938.findIndex((n) => n.tag === 'POL') + 1;
const FRA = NATIONS_1938.findIndex((n) => n.tag === 'FRA') + 1;
const USA = NATIONS_1938.findIndex((n) => n.tag === 'USA') + 1;

test('statistics charts: top nations plus the selected one, every metric', async ({ page }, info) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => window.__warsim?.hud.stats.value !== null && window.__warsim?.hud.stats.value !== undefined, null, { timeout: 60_000 });
  const ranking = page.getByTestId('stats-ranking');
  if ((await ranking.count()) === 0) await page.getByTestId('stats-btn').click();

  // Before the first month: no samples, the chart says so.
  await page.getByTestId('ranking-charts').click();
  await expect(page.getByTestId('chart-empty')).toBeVisible();

  // Three months on, with Poland selected.
  await page.evaluate(() => window.__warsim!.sim.step(24 * 92));
  await page.evaluate((p) => window.__warsim!.view!.select(p), POL);
  const lines = page.getByTestId('chart-line');
  await expect.poll(() => lines.count(), { timeout: 20_000 }).toBe(6);
  const nations = await lines.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-nation'))));
  expect(nations).toContain(POL);
  const rows = await page.evaluate(() => window.__warsim!.sim.statSeries().then((r) => Array.from(r)));
  // The first five lines are the top 5 by land at the latest sample.
  const last = Math.max(...rows.filter((_, i) => i % SERIES_STRIDE === 0));
  const top = [] as [number, number][];
  for (let i = 0; i < rows.length; i += SERIES_STRIDE) if (rows[i] === last) top.push([rows[i + 1]!, rows[i + 2]!]);
  top.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
  expect(nations.slice(0, 5)).toEqual(top.slice(0, 5).map((x) => x[0]));
  // 92 days from 1 January sample 1 Jan (the first tick), 1 Feb, 1 Mar and 1 Apr.
  for (const n of await lines.evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-points'))))) expect(n).toBe(4);
  await expect(page.locator('.chart-line.selected')).toHaveAttribute('data-nation', String(POL));
  await expect(page.getByTestId('chart-legend')).toHaveCount(6);
  await expect(page.getByTestId('chart-legend').filter({ hasText: 'Poland' })).toHaveCount(1);

  // Every metric renders lines (casualties: Spain and China are at war from the start).
  for (const m of CHART_METRICS) {
    await page.getByTestId('chart-metric').selectOption(m);
    await expect(page.getByTestId('stats-chart')).toHaveAttribute('data-metric', m);
    expect(await lines.count()).toBeGreaterThanOrEqual(5);
  }

  // PLAN 7.4f12 (the critic's N14): five gridlines of the value axis and five dates; under the
  // cursor the month and each line's value then, the sim's own sample.
  await page.getByTestId('chart-metric').selectOption('land');
  await expect(page.getByTestId('chart-ytick')).toHaveCount(5);
  await expect(page.getByTestId('chart-xtick')).toHaveCount(5);
  const svg = (await page.getByTestId('chart-svg').boundingBox())!;
  await page.mouse.move(svg.x + svg.width - 12, svg.y + svg.height / 2); // the last month
  const hover = page.getByTestId('chart-hover');
  await expect(hover).toBeVisible();
  const values = await page.getByTestId('chart-hover-value').evaluateAll((els) => els.map((e) => [Number(e.getAttribute('data-nation')), Number(e.getAttribute('data-value'))] as [number, number]));
  expect(values).toHaveLength(6);
  const byNation = new Map(top.map(([n, v]) => [n, v]));
  for (const [n, v] of values.slice(0, 5)) expect(v, `nation ${n} at the last month`).toBeCloseTo(byNation.get(n)!, 0);
  await page.mouse.move(svg.x + svg.width / 2, svg.y - 40);
  await expect(hover).toHaveCount(0);

  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/1.34') : info.outputPath();
  mkdirSync(out, { recursive: true });
  await page.getByTestId('chart-metric').selectOption('men');
  await page.screenshot({ path: path.join(out, 'charts.png') });
  // The air (PLAN 5.11c): the aircraft of the five largest air forces, month by month.
  await page.getByTestId('chart-metric').selectOption('aircraft');
  await page.screenshot({ path: path.join(out, 'charts-aircraft.png') });
  // Top-centre panels are exclusive (review after PLAN 1.36): History closes the charts.
  await page.getByTestId('history-btn').click();
  await expect(page.getByTestId('history-panel')).toBeVisible();
  await expect(page.getByTestId('stats-chart')).toHaveCount(0);
  await page.getByTestId('ranking-charts').click();
  await expect(page.getByTestId('history-panel')).toHaveCount(0);
  await page.getByTestId('chart-close').click();
  await expect(page.getByTestId('stats-chart')).toHaveCount(0);
});

// ROADMAP R82h (critic run 68, stats "not 9"): the chart's land (owned) and the Ranking's (held) named apart by their
// first word; France's and the United States' lines (#3f5fbf and #2a4d8f, ΔE 19) told apart, at least CHART_MIN_DE.
test('charts: owned land named apart from land held; France and the United States in colours told apart', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => window.__warsim?.hud.stats.value !== null && window.__warsim?.hud.stats.value !== undefined, null, { timeout: 60_000 });
  if ((await page.getByTestId('stats-ranking').count()) === 0) await page.getByTestId('stats-btn').click();
  const held = (await page.getByTestId('rank-metric').locator('option[value="land"]').textContent())!.trim();
  await page.getByTestId('ranking-charts').click();
  await page.evaluate(() => window.__warsim!.sim.step(24 * 62));
  await page.evaluate((n) => window.__warsim!.view!.select(n), FRA);
  const owned = (await page.getByTestId('chart-metric').locator('option[value="land"]').textContent())!.trim();
  expect(owned.split(' ')[0]).not.toBe(held.split(' ')[0]);
  const stroke = (n: number): Promise<string | null> => page.locator(`[data-testid=chart-line][data-nation="${n}"]`).getAttribute('stroke');
  await expect.poll(async () => (await stroke(FRA)) !== null && (await stroke(USA)) !== null, { timeout: 20_000 }).toBe(true);
  const [f, u] = [await stroke(FRA), await stroke(USA)];
  expect(deltaE(parseHex(f!), parseHex(u!))).toBeGreaterThanOrEqual(CHART_MIN_DE);
  // The legend's swatches in the lines' colours.
  for (const [n, c] of [[FRA, f], [USA, u]] as const) await expect(page.locator(`[data-testid=chart-legend][data-nation="${n}"]`)).toHaveAttribute('data-colour', c!);
});

// ROADMAP R477, R484: over a short span the dates say the day (five in January all read "January 1938"), and the figures and dates
// are as large on a phone as on a desk (one drawing scaled to every screen had them 6 px high there, 5 on its side), and larger
// with a larger interface, as they were.
interface Word {
  s: string;
  px: number;
  l: number;
  r: number;
}
/** The chart's figures and dates as shown: how large, and where in the chart each begins and ends. */
const wordsOf = (page: Page): Promise<{ wide: number; x: Word[]; y: Word[] }> =>
  page.getByTestId('chart-svg').evaluate((svg) => {
    const r = svg.getBoundingClientRect();
    const scale = r.width / (svg as SVGSVGElement).viewBox.baseVal.width;
    const of = (id: string) =>
      [...svg.querySelectorAll(`[data-testid=${id}] text`)].map((e) => {
        const q = e.getBoundingClientRect();
        return { s: e.textContent!.trim(), px: parseFloat(getComputedStyle(e).fontSize) * scale, l: q.left - r.left, r: q.right - r.left };
      });
    return { wide: r.width, x: of('chart-xtick'), y: of('chart-ytick') };
  });

for (const [w, h, dates] of [[1280, 800, 5], [390, 844, 3], [844, 390, 3]] as const) {
  test(`${w} × ${h}: the chart's figures and its ${dates} dates at a size that reads, each date its own and clear of the next`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    await page.evaluate(() => (window.__warsim!.hud.showCharts.value = true));
    const reads = async (where: string, least: number, dates: number): Promise<void> => {
      const seen = await wordsOf(page);
      const says = `${where}: ${seen.x.map((q) => q.s).join(' | ')}`;
      expect(seen.x, says).toHaveLength(dates);
      expect(seen.y, says).toHaveLength(5);
      expect(Math.min(...[...seen.x, ...seen.y].map((q) => q.px)), `${says}: px as shown`).toBeGreaterThanOrEqual(least);
      expect(new Set(seen.x.map((q) => q.s)).size, says).toBe(dates);
      for (const [i, q] of seen.x.slice(1).entries()) expect(q.l - seen.x[i]!.r, `${says}: before "${q.s}"`).toBeGreaterThan(6);
      for (const q of [...seen.x, ...seen.y]) {
        expect(q.l, `"${q.s}" within the chart`).toBeGreaterThanOrEqual(-0.5);
        expect(q.r, `"${q.s}" within the chart`).toBeLessThanOrEqual(seen.wide + 0.5);
      }
    };
    let at = 0;
    // Two samples a month apart, three, and six, whose dates are over a month apart and say the month alone.
    for (const [days, samples] of [[32, 2], [62, 3], [152, 6]] as const) {
      await page.evaluate((n) => window.__warsim!.sim.step(n), 24 * (days - at));
      at = days;
      await expect(page.getByTestId('chart-line').first()).toHaveAttribute('data-points', String(samples), { timeout: 20_000 });
      await reads(`day ${days}`, 10, dates);
      expect(/^\d/.test((await wordsOf(page)).x[0]!.s), `day ${days}: the day in its dates`).toBe(samples < 6);
    }
    if (w < 1280) return;
    // The interface at 130 %: its words are larger by as much, on a panel no wider at 1400 px (three dates) and wider at 1600 (five).
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.getByTestId('settings-btn').click();
    await page.getByTestId('settings-ui-scale').selectOption('1.3');
    await page.evaluate(() => window.__warsim!.hud.toggleCharts());
    await expect(page.getByTestId('chart-line').first()).toHaveAttribute('data-points', '6', { timeout: 20_000 });
    for (const [wide, n] of [[1400, 3], [1600, 5]] as const) {
      await page.setViewportSize({ width: wide, height: 900 });
      await expect(page.getByTestId('chart-xtick'), `${wide} px at 130 %`).toHaveCount(n);
      await reads(`${wide} px at 130 %`, 14, n);
    }
  });
}
