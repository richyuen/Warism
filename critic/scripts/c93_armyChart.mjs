// Critic run 93 (new): the replay's own chart of the armies, as a player has it: from the yearly start of 1941, stepped month by month to
// 1 January 1943 at 2560 x 1305, then Statistics > Charts > Army (the metric whose option's text speaks of men / army); picture and lines.
// Usage: BASE=... PFX=c93chart node critic/scripts/c93_armyChart.mjs [from year=1941] [to=1943-01-01]
import { chromium } from '@playwright/test';
import { BASE, save } from './c85_lib.mjs';
const [yearS = '1941', to = '1943-01-01'] = process.argv.slice(2);
const pfx = process.env.PFX ?? 'c93chart';
const out = { base: BASE, year: yearS, to, errors: [] };
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await browser.newContext({ viewport: { width: 2560, height: 1305 } })).newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
try {
  await page.goto(`${BASE}/?scenario=1938h&paused=1&year=${yearS}&mode=replay`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  const target = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse('1938-01-01T00:00:00Z')) / 3600e3);
  for (;;) {
    const now = await page.evaluate(() => window.__warsim.hud.stats.value.tick);
    if (now >= target) break;
    const n = Math.min(240, target - now);
    await page.evaluate(async (k) => { await window.__warsim.sim.step(k); }, n);
    await page.waitForFunction((t) => window.__warsim.hud.stats.value.tick >= t, now + n, { timeout: 60000 });
  }
  await page.getByTestId('stats-btn').click();
  await page.waitForTimeout(400);
  await page.getByTestId('ranking-charts').click();
  await page.waitForTimeout(600);
  out.options = await page.evaluate(() => [...document.querySelectorAll('[data-testid="chart-metric"] option')].map((o) => [o.value, o.textContent]));
  const pick = out.options.find(([, t]) => /army|men|strength/i.test(t)) ?? out.options[0];
  out.metric = pick;
  await page.getByTestId('chart-metric').selectOption(pick[0]);
  await page.waitForTimeout(800);
  out.legend = await page.evaluate(() => [...document.querySelectorAll('[data-testid="chart-legend"]')].map((e) => e.textContent));
  out.shot = `critic/shots/${pfx}_${yearS}_${to}.png`;
  await page.screenshot({ path: out.shot });
  const b = await page.getByTestId('stats-chart').boundingBox();
  if (b) { out.box = b; await page.screenshot({ path: out.shot.replace('.png', '_panel.png'), clip: b }); }
} catch (e) { out.errors.push(String(e).slice(0, 400)); }
save(`c93_armyChart_${pfx}_${yearS}`, out);
console.log(JSON.stringify(out).slice(0, 1500));
await browser.close();
