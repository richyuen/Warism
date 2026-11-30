// Critic run 94 (new): the chart under the opened ranking: the boxes of both with the share of the chart covered, what lies at its close button, and
// after the ranking's toggle is tapped. Usage: BASE=... node critic/scripts/c94_chartOver.mjs <W> <H> [touch]
import { chromium } from '@playwright/test';
import { BASE, shot } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2).map(Number), touch = process.argv[4] === 'touch';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
await page.goto(`${BASE}/?scenario=1938&paused=1&seed=94955`);
await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
for (let i = 0; i < 4; i++) await page.evaluate(async () => { await window.__warsim.sim.step(2400); });
await page.waitForTimeout(800);
const tap = async (id) => { const l = page.getByTestId(id).first(); if (await l.isVisible().catch(() => false)) { touch ? await l.tap() : await l.click(); await page.waitForTimeout(600); return true; } return false; };
if (!(await page.getByTestId('ranking-charts').isVisible().catch(() => false))) await tap('ranking-toggle');
await tap('ranking-charts');
const read = () => page.evaluate(() => { const c = document.querySelector('[data-testid=stats-chart]'), r = document.querySelector('[data-testid=stats-ranking]'); const R = (e) => { const x = e?.getBoundingClientRect(); return x && [x.left, x.top, x.right, x.bottom].map(Math.round); }; const a = R(c), d = R(r); if (!a) return null; let cov = 0, n = 0; for (let x = a[0] + 4; x < a[2]; x += 6) for (let y = a[1] + 4; y < a[3]; y += 6) { n++; const e = document.elementFromPoint(x, y); if (e && !c.contains(e)) cov++; } const cl = [...c.querySelectorAll('button')].pop(), k = cl?.getBoundingClientRect(); const at = k && document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2); return { chart: a, ranking: d, covered: Math.round((100 * cov) / n), closeUnder: k ? !cl.contains(at) && (at?.closest('[data-testid]')?.dataset.testid ?? at?.tagName) : 'none' }; });
console.log(`${W}x${H}`, JSON.stringify(await read()), await shot(page, `c94co_${W}x${H}.png`));
console.log('   ranking closed:', await tap('ranking-toggle'), JSON.stringify(await read()));
await b.close();
