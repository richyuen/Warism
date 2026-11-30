// Critic run 95: the map-mode button tapped twice; History opened and its count read every 200 ms. Usage: node c95_modeTap.mjs <W> <H> [touch]
import { chromium } from '@playwright/test';
import { BASE, shot } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2).map(Number), touch = process.argv[4] === 'touch';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
await page.goto(`${BASE}/?scenario=1938&paused=1&seed=95961`);
await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
await page.evaluate(() => window.__warsim.sim.step(2400));
const st = async (n) => console.log(n, JSON.stringify(await page.evaluate(() => ({ mode: window.__warsim.hud.mapMode.value, sel: window.__warsim.hud.selected.value, menu: !!document.querySelector('[data-testid=mapmode-menu]')?.getClientRects().length }))));
const press = async (id) => { const l = page.getByTestId(id).first(); touch ? await l.tap() : await l.click(); await page.waitForTimeout(600); };
await st('before'); for (const i of [1, 2, 3, 4]) { await press('mapmode-btn'); await st('tap ' + i); }
await press('stats-btn'); await st('stats'); await press('god-btn'); await st('god');
{ const l = page.getByTestId('history-btn').first(); touch ? await l.tap() : await l.click(); const t0 = Date.now(); let last = ''; while (Date.now() - t0 < 8000) { const s = await page.getByTestId('history-count').first().innerText().catch(() => 'none'); if (s !== last) { console.log(Date.now() - t0, 'ms', s); last = s; } await page.waitForTimeout(50); } }
await page.getByTestId('history-btn').first()[touch ? 'tap' : 'click'](); await page.waitForTimeout(400);
await page.evaluate(() => { window.__warsim.view.select(1); }); await page.waitForTimeout(800); await st('germany selected');
console.log(await shot(page, `c95mt_${W}x${H}.png`)); await b.close();
