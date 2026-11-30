// Critic run 94 (new): Statistics, History and the Editor by the mouse or the thumb on the replay (year 1944, stepped 200 days) and on a random world,
// at a supported size: every metric of the chart, the ranking's columns, History's filters (type, nation, years) with the counts, the editor's tabs; each shot;
// boxes out of the window or under another control counted. Usage: BASE=... node critic/scripts/c94_statsExplore.mjs <W> <H> [touch]
import { chromium } from '@playwright/test';
import { BASE, save, shot } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2).map(Number), touch = process.argv[4] === 'touch';
const out = { W, H, errors: [], steps: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const n = (s) => `c94st_${W}x${H}_${s}.png`;
const click = async (id) => { const l = page.getByTestId(id).first(); if (!(await l.count())) { out.steps.push(`no ${id}`); return false; } try { if (touch) await l.tap({ timeout: 4000 }); else await l.click({ timeout: 4000 }); await page.waitForTimeout(500); return true; } catch (e) { out.steps.push(`${id}: ${String(e).slice(0, 160)}`); return false; } };
const outside = () => page.evaluate(() => [...document.querySelectorAll('button,select,input')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && e.offsetParent !== null && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => (e.dataset.testid || e.innerText || e.tagName).slice(0, 30)).slice(0, 10));
try {
  for (const q of ['scenario=1938h&paused=1&year=1944&mode=replay', 'scenario=random&paused=1&seed=94951&nations=20']) {
    const p = q.includes('1938h') ? 'rep' : 'rnd';
    await page.goto(`${BASE}/?${q}`);
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
    for (let i = 0; i < 10; i++) await page.evaluate(async () => { await window.__warsim.sim.step(480); });
    await page.waitForTimeout(1500);
    if (!(await click('stats-btn')) && (await click('more-btn'))) await click('stats-btn');
    out.steps.push({ p, stats: await shot(page, n(`${p}_ranking`)), outside: await outside() });
    if (await click('ranking-charts')) {
      const opts = await page.evaluate(() => [...document.querySelectorAll('[data-testid="chart-metric"] option')].map((o) => o.value));
      for (const o of opts) { await page.getByTestId('chart-metric').selectOption(o); await page.waitForTimeout(350); if (['land', 'men', 'casualties', 'fallout'].includes(o)) out.steps.push({ p, o, shot: await shot(page, n(`${p}_chart_${o}`)) }); out.steps.push({ o, legend: (await page.getByTestId('chart-legend').first().innerText().catch(() => '')).replace(/\n/g, ' ').slice(0, 120) }); }
      out.steps.push({ outside: await outside() });
    }
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    if (!(await click('history-btn')) && (await click('more-btn'))) await click('history-btn');
    const cnt = async () => (await page.evaluate(() => document.body.innerText.match(/\d[\d,]* of \d[\d,]* events/)?.[0] ?? null));
    out.steps.push({ p, hist: await cnt(), shot: await shot(page, n(`${p}_history`)), outside: await outside() });
    const sels = await page.evaluate(() => [...document.querySelectorAll('select')].filter((s) => s.offsetParent).map((s) => ({ id: s.dataset.testid, n: s.options.length, v: [...s.options].slice(0, 4).map((o) => o.text) })));
    out.steps.push({ sels });
    for (const s of sels.filter((s) => s.id && /hist/.test(s.id))) { const vals = await page.evaluate((id) => [...document.querySelector(`[data-testid="${id}"]`).options].map((o) => o.value), s.id); let sum = 0; for (const v of vals) { await page.getByTestId(s.id).selectOption(v); await page.waitForTimeout(60); const c = await cnt(); if (v !== vals[0]) sum += Number((c ?? '0').split(' ')[0].replace(/,/g, '')); } await page.getByTestId(s.id).selectOption(vals[0]); out.steps.push({ p, select: s.id, values: vals.length, sumOfEach: sum, all: await cnt() }); }
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    if (!(await click('editor-btn')) && (await click('more-btn'))) await click('editor-btn');
    out.steps.push({ p, editor: await shot(page, n(`${p}_editor`)), outside: await outside() });
  }
} catch (e) { out.fail = String(e).slice(0, 400); } finally { save(`c94_statsExplore_${W}x${H}.json`, out); console.log(JSON.stringify(out, null, 0).slice(0, 5000)); await b.close(); }
