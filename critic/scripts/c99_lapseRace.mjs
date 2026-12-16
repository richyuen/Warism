// Critic run 99: run 98's probe (c98_lapseRace.mjs) unchanged but for its file names (c99).
// Critic run 98 (new; uiUxPolish, statsHistory, stability): the time-lapse opened on a running game, and the game resumed (Space) while the
// plate loads (openTimeLapse pauses, then awaits the worker's time-lapse): is the plate up over a running world (R158's case)? Read the bar's
// state, the view's tick and the worker's (sim.hash) 4 s apart. Also the plain case (no Space). Usage: BASE=... node c99_lapseRace.mjs [W H]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +(process.argv[2] ?? 2560), H = +(process.argv[3] ?? 1305);
const out = { W, H, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
page.on('pageerror', (e) => out.errors.push(e.message.slice(0, 300)));
const read = () => page.evaluate(async () => { const w = window.__warsim; const h = await w.sim.hash(); return { paused: w.hud.paused.value, plate: !!w.hud.timeLapse.value, viewTick: w.view.lastTick, simTick: h.tick ?? null, hash: h.hash, bar: document.querySelector('[data-testid="pause-btn"]')?.innerText ?? null }; });
try {
  await page.goto(`${BASE}/?scenario=1938&seed=98861`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
  await page.waitForTimeout(8000);
  for (const arm of ['race', 'plain']) {
    await page.evaluate(() => { const h = window.__warsim.hud; h.closeTimeLapse(); if (h.paused.value) h.togglePause(); });
    await page.waitForTimeout(2000);
    await page.evaluate((arm) => { const h = window.__warsim.hud; void h.openTimeLapse(); if (arm === 'race') h.togglePause(); }, arm);
    await page.waitForTimeout(1500);
    const a = await read(); await page.waitForTimeout(4000); const c = await read();
    out[arm] = { a, c, simMoved: (c.simTick ?? 0) - (a.simTick ?? 0), hashMoved: a.hash !== c.hash, viewMoved: c.viewTick - a.viewTick };
    out[arm].shot = await shot(page, `c99lapse_${arm}_${W}x${H}.png`);
  }
} catch (e) { out.error = String(e).slice(0, 400); }
console.log(JSON.stringify(out, null, 1)); save(`c99_lapseRace_${W}x${H}.json`, out); await b.close(); console.log('done:');
