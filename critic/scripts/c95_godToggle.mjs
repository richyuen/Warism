// Critic run 95: the God Mode button pressed twice, and Escape after it; the hit height of the bottom bar's buttons (how far over a button's box a tap still lands on it). Usage: node c95_godToggle.mjs <W> <H> [touch]
import { chromium } from '@playwright/test';
import { BASE, shot } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2).map(Number), touch = process.argv[4] === 'touch';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
await page.goto(`${BASE}/?scenario=1938&paused=1&seed=95961`);
await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
const st = async (n) => console.log(n, JSON.stringify(await page.evaluate(() => ({ god: window.__warsim.hud.godMode.value, tools: !!document.querySelector('[data-testid=god-tools]')?.getClientRects().length }))));
const press = async () => { const l = page.getByTestId('god-btn').first(); touch ? await l.tap() : await l.click(); await page.waitForTimeout(700); };
await st('before'); await press(); await st('pressed'); await press(); await st('pressed twice'); await press(); await st('thrice');
await page.keyboard.press('Escape'); await page.waitForTimeout(400); await st('escape');
console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[data-testid=bottombar] button')].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2; let up = 0, down = 0; while (up < 30 && e.contains(document.elementFromPoint(x, r.top - up - 1))) up++; while (down < 30 && e.contains(document.elementFromPoint(x, r.bottom + down + 1))) down++; return [e.dataset.testid, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), 'hit+', up, down]; }))));
console.log(await shot(page, `c95gt_${W}x${H}.png`)); await b.close();
