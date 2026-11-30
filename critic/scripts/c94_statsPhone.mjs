// Critic run 94 (new): the Statistics button at a phone's size: what it opens, its way to the charts, each with its shot and the testids visible.
// Usage: BASE=... node critic/scripts/c94_statsPhone.mjs <W> <H>
import { chromium } from '@playwright/test';
import { BASE, shot } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2).map(Number);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${BASE}/?scenario=1938h&paused=1&year=1944&mode=replay`);
await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
const ids = () => page.evaluate(() => [...document.querySelectorAll('[data-testid]')].filter((e) => e.offsetParent !== null && /rank|stat|chart|legend/.test(e.dataset.testid)).map((e) => e.dataset.testid).slice(0, 30));
console.log('start', JSON.stringify(await ids()));
for (let i = 1; i <= 2; i++) { await page.getByTestId('stats-btn').tap(); await page.waitForTimeout(700); console.log('tap', i, JSON.stringify(await ids()), await shot(page, `c94sp_${W}x${H}_tap${i}.png`)); }
for (const id of ['ranking-toggle', 'ranking-open', 'rank-toggle']) if (await page.getByTestId(id).count()) { await page.getByTestId(id).first().tap().catch(() => {}); await page.waitForTimeout(600); console.log(id, JSON.stringify(await ids())); }
const r = page.getByText('Ranking', { exact: true }).first();
if (!(await page.getByTestId('ranking-charts').isVisible().catch(() => false)) && await r.count()) { await r.tap().catch((e) => console.log(String(e).slice(0, 120))); await page.waitForTimeout(600); console.log('Ranking tapped', JSON.stringify(await ids()), await shot(page, `c94sp_${W}x${H}_rank.png`)); }
if (await page.getByTestId('ranking-charts').count()) { await page.getByTestId('ranking-charts').tap(); await page.waitForTimeout(700); if (await page.getByTestId('chart-metric').count()) { for (const o of ['men', 'casualties']) { await page.getByTestId('chart-metric').selectOption(o); await page.waitForTimeout(500); console.log('chart', o, await shot(page, `c94sp_${W}x${H}_chart_${o}.png`)); } } }
console.log('errors', JSON.stringify(errs)); await b.close();
