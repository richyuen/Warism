// Critic run 92 (new): a lost WebGL context (ADR-1151, ADR-1153) off the builder's own two cases (a paused 1938 game at
// 1280 x 720). Each case: a size, a scenario, a state opened by the HUD's own buttons, then WEBGL_lose_context; read:
// the URL it boots to, the tick, the camera, what is open, page errors, a second loss at once, the wall time back.
// Usage: [BASE=...] node critic/scripts/c92_ctxLost.mjs <case> ; cases below
import { chromium } from '@playwright/test';
import { BASE, save, shot } from './c85_lib.mjs';
const name = process.argv[2];
const CASES = {
  phone_hist: { W: 393, H: 659, touch: true, url: '?scenario=1938&paused=1&seed=92401', days: 40, open: ['history-btn'] },
  phone_rel: { W: 393, H: 852, touch: true, url: '?scenario=1938&paused=1&seed=92403', days: 40, open: ['relations-btn'] },
  side_god: { W: 852, H: 393, touch: true, url: '?scenario=1938&paused=1&seed=92405', days: 30, open: ['god-btn'] },
  side_settings: { W: 734, H: 343, touch: true, url: '?scenario=1938&paused=1&seed=92407', days: 10, open: ['settings-btn'] },
  desk_replay: { W: 2560, H: 1305, touch: false, url: '?scenario=1938h&paused=1&year=1944&mode=replay', days: 160, open: [] },
  desk_running: { W: 2560, H: 1305, touch: false, url: '?scenario=1938&seed=92409&heroes=on', days: 60, open: [], run: true },
  phone_running_max: { W: 393, H: 852, touch: true, url: '?scenario=1938&seed=92411&heroes=on', days: 30, open: [], run: true, max: true },
  random: { W: 2560, H: 1305, touch: false, url: '?scenario=random&paused=1&seed=92413&nations=12', days: 100, open: ['stats-btn'] },
  editor: { W: 2560, H: 1305, touch: false, url: '?scenario=1938&paused=1&seed=92415', days: 5, open: ['editor-btn'] },
  twice: { W: 393, H: 852, touch: true, url: '?scenario=1938&paused=1&seed=92417', days: 20, open: ['history-btn'], twice: true },
  booting: { W: 393, H: 852, touch: true, url: '?scenario=1938&paused=1&seed=92419', days: 0, open: [], boot: true },
  zoomed: { W: 2560, H: 1305, touch: false, url: '?scenario=1938&paused=1&seed=92421', days: 240, open: [], zoom: 30 },
};
const c = CASES[name];
const out = { name, ...c, errors: [] };
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: c.W, height: c.H }, ...(c.touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const ready = () => page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
const lose = () => page.evaluate(() => { const gl = document.getElementById('map').getContext('webgl2'); gl.getExtension('WEBGL_lose_context').loseContext(); });
const state = () => page.evaluate(() => {
  const w = window.__warsim, h = w.hud;
  return { url: location.search, tick: h.tick.value, vtick: w.view.lastTick, cam: { ...w.view.controller.cam }, mpp: Math.round(w.view.metresPerPx), paused: h.paused.value, speed: h.speedLevel?.value ?? null, nation: h.selected.value, formation: h.formation.value, charts: h.showCharts.value, history: h.showHistory.value, relations: h.showRelations.value, settings: h.showSettings.value, editor: h.showEditor.value, god: h.godMode.value, player: w.player?.nation.value ?? 0, sel: [...w.view.selectedFormations], lost: w.view.contextLost, date: document.querySelector('[data-testid=date]')?.innerText ?? null };
});
try {
  await page.goto(`${BASE}/${c.url}`);
  if (c.boot) {
    // A loss while the page boots (before the game has started): does it loop?
    let navs = 0; page.on('framenavigated', (f) => { if (f === page.mainFrame()) navs++; });
    await page.waitForFunction(() => document.getElementById('map')?.getContext, null, { timeout: 60000 });
    await page.waitForTimeout(400);
    await page.evaluate(() => { const gl = document.getElementById('map').getContext('webgl2'); const e = gl?.getExtension('WEBGL_lose_context'); e?.loseContext(); }).catch((e) => { out.early = String(e).slice(0, 120); });
    await page.waitForTimeout(8000);
    out.navs = navs;
    await ready();
    out.after = await state();
    out.shot = await shot(page, `c92ctx_${name}.png`);
  } else {
    await ready();
    for (let d = 0; d < c.days; d += 20) { const n = Math.min(20, c.days - d); await page.evaluate(async (h) => { await window.__warsim.sim.step(h); }, n * 24); }
    await page.waitForTimeout(800);
    if (c.zoom) await page.evaluate((m) => { const v = window.__warsim.view; const f = v.formationIds()[0]; const [x, y] = v.formationPos(f); v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / m }); }, c.zoom);
    for (const b of c.open) { const l = page.getByTestId(b); out[`has_${b}`] = await l.count(); if (await l.count()) { if (c.touch) await l.first().tap().catch(async () => { await l.first().click({ force: true }); }); else await l.first().click(); await page.waitForTimeout(700); } }
    if (c.run) { await page.evaluate((m) => { const h = window.__warsim.hud; if (m) h.setSpeedLevel(99); if (h.paused.value) h.togglePause(); }, !!c.max); await page.waitForTimeout(4000); }
    await page.waitForTimeout(600);
    out.before = await state();
    out.shotBefore = await shot(page, `c92ctx_${name}_before.png`);
    const t0 = Date.now();
    await lose();
    await page.waitForURL(/continue=1/, { timeout: 60000 });
    out.urlMs = Date.now() - t0;
    await ready();
    await page.waitForFunction(() => sessionStorage.getItem('warism.viewAfterLoss') === null, null, { timeout: 60000 });
    out.backMs = Date.now() - t0;
    await page.waitForTimeout(1500);
    out.after = await state();
    out.shot = await shot(page, `c92ctx_${name}_after.png`);
    if (c.twice) {
      await lose();
      await page.waitForTimeout(500);
      await ready();
      await page.waitForFunction(() => sessionStorage.getItem('warism.viewAfterLoss') === null, null, { timeout: 60000 });
      await page.waitForTimeout(1500);
      out.after2 = await state();
      out.shot2 = await shot(page, `c92ctx_${name}_after2.png`);
    }
    // Does the game still play? (resumed if paused, 3 s)
    const p0 = (await state()).tick;
    await page.evaluate(() => { const h = window.__warsim.hud; if (h.paused.value) h.togglePause(); });
    await page.waitForTimeout(3000);
    out.playedOn = (await state()).tick - p0;
    out.frames = await page.evaluate(async () => { const v = window.__warsim.view; const a = v.frames; await new Promise((d) => setTimeout(d, 1000)); return v.frames - a; });
  }
} catch (e) { out.fail = String(e).slice(0, 400); try { out.failShot = await shot(page, `c92ctx_${name}_fail.png`); out.failUrl = page.url(); } catch { /* none */ } }
finally { save(`c92_ctx_${name}.json`, out); await browser.close(); console.log(JSON.stringify(out)); }
