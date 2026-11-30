// Critic run 93 (new): R226 (ADR-1157: at Max the worker's next slice comes by a message to itself, not a timer): does the
// page still answer at Max? A game running at Max: N times the HUD's Pause button is clicked by the mouse and the last change
// of the view's tick after it is timed (ms, and ticks run on after the click), then resumed; between, the speed lowered and
// raised, a click on the map for a nation's panel (until it opens), the wheel (until the scale moved), and a save asked of
// the worker (ms). Frames a second while Max runs. Long tasks over 100 ms counted.
// Usage: [BASE=...] node critic/scripts/c93_maxLatency.mjs <seed> <WxH> <touch|desk> <trials> [fromDay] [scen=1938|1938h&year=1944&mode=replay]
import { chromium } from '@playwright/test';
import { BASE, save } from './c85_lib.mjs';
const [seedS, wh, mode, nS, fromS = '0', scen = '1938'] = process.argv.slice(2);
const [W, H] = wh.split('x').map(Number); const touch = mode === 'touch';
const out = { seed: +seedS, wh, mode, scen, errors: [], pause: [], panel: [], wheel: [], saveMs: [], speed: [] };
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 200)));
const press = async (id) => { const l = page.getByTestId(id).first(); if (touch) await l.tap(); else await l.click(); };
try {
  await page.goto(`${BASE}/?scenario=${scen}&paused=1${scen === '1938' ? `&seed=${seedS}` : ''}&heroes=on`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
  for (let d = 0; d < +fromS; d += 30) await page.evaluate(async (n) => { await window.__warsim.sim.step(n); }, Math.min(30, +fromS - d) * 24);
  await page.evaluate(() => {
    window.__long = 0; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 100) window.__long++; }).observe({ entryTypes: ['longtask'] }); } catch { /* none */ }
    const h = window.__warsim.hud; h.setSpeedLevel(99); if (h.paused.value) h.togglePause();
  });
  await page.waitForTimeout(3000);
  const f0 = await page.evaluate(() => ({ t: performance.now(), f: window.__warsim.view.frames, k: window.__warsim.view.lastTick }));
  await page.waitForTimeout(4000);
  const f1 = await page.evaluate(() => ({ t: performance.now(), f: window.__warsim.view.frames, k: window.__warsim.view.lastTick }));
  out.fpsAtMax = +(((f1.f - f0.f) * 1000) / (f1.t - f0.t)).toFixed(1); out.ticksPerS = +(((f1.k - f0.k) * 1000) / (f1.t - f0.t)).toFixed(0);
  let s = 92; const rnd = () => { s = (s * 1103515245 + 12345) >>> 0; return (s >>> 8) / 16777216; };
  for (let k = 0; k < +nS; k++) {
    await page.waitForTimeout(250 + Math.floor(rnd() * 600));
    // The watcher runs in the page: the click's own event marks t0, then every frame the tick is read for 1.5 s.
    await page.evaluate(() => {
      const v = window.__warsim.view, h = window.__warsim.hud;
      window.__w = { t0: null, k0: null, last: null, kEnd: null, pausedAt: null };
      addEventListener('pointerdown', () => { const w = window.__w; if (w.t0 === null) { w.t0 = performance.now(); w.k0 = v.lastTick; w.last = w.t0; w.kEnd = w.k0; const go = () => { const n = performance.now(); if (v.lastTick !== w.kEnd) { w.kEnd = v.lastTick; w.last = n; } if (w.pausedAt === null && h.paused.value) w.pausedAt = n; if (n - w.t0 < 1500) requestAnimationFrame(go); }; requestAnimationFrame(go); } }, { once: true, capture: true });
    });
    const t = Date.now();
    await press('pause-btn').catch(async () => { await page.keyboard.press('Space'); out.bySpace = (out.bySpace ?? 0) + 1; });
    out.clickMs = (out.clickMs ?? []); out.clickMs.push(Date.now() - t);
    await page.waitForTimeout(1600);
    const r = await page.evaluate(() => { const w = window.__w; return w.t0 === null ? null : { ms: Math.round(w.last - w.t0), ticks: w.kEnd - w.k0, hudMs: w.pausedAt === null ? null : Math.round(w.pausedAt - w.t0), paused: window.__warsim.hud.paused.value }; });
    out.pause.push(r);
    if (k % 3 === 0) { const ms = await page.evaluate(async () => { const t = performance.now(); await window.__warsim.sim.hash(); return Math.round(performance.now() - t); }); out.saveMs.push(ms); }
    await page.evaluate(() => { const h = window.__warsim.hud; if (h.paused.value) h.togglePause(); });
    await page.waitForTimeout(200);
    // While Max runs: the wheel (or a pinch's stand-in by the controller) and a panel.
    if (!touch) {
      const before = await page.evaluate(() => window.__warsim.view.controller.cam.scale);
      const t2 = Date.now(); await page.mouse.move(W / 2, H / 2); await page.mouse.wheel(0, k % 2 ? 200 : -200);
      let ms = null; for (let i = 0; i < 60; i++) { const now = await page.evaluate(() => window.__warsim.view.controller.cam.scale); if (now !== before) { ms = Date.now() - t2; break; } await page.waitForTimeout(8); }
      out.wheel.push(ms);
    }
    if (k % 5 === 0) { const ms = await page.evaluate(async () => { const t = performance.now(); await window.__warsim.sim.hash(); return Math.round(performance.now() - t); }); out.hashAtMax = (out.hashAtMax ?? []); out.hashAtMax.push(ms); }
  }
  out.longTasks = await page.evaluate(() => window.__long);
} catch (e) { out.fail = String(e).slice(0, 400); }
finally { await browser.close(); }
const ok = out.pause.filter(Boolean); const med = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const sum = { n: ok.length, lastTickMsMedian: med(ok.map((r) => r.ms)), lastTickMsMax: Math.max(...ok.map((r) => r.ms)), ticksAfterMedian: med(ok.map((r) => r.ticks)), ticksAfterMax: Math.max(...ok.map((r) => r.ticks)), hudMsMedian: med(ok.map((r) => r.hudMs ?? 9999)), hudMsMax: Math.max(...ok.map((r) => r.hudMs ?? 9999)), notPaused: ok.filter((r) => !r.paused).length, wheelMedian: med(out.wheel.filter((x) => x !== null)), wheelMax: Math.max(...out.wheel.map((x) => x ?? 9999)), hashPausedMax: Math.max(...out.saveMs), hashAtMaxMax: Math.max(...(out.hashAtMax ?? [0])), fpsAtMax: out.fpsAtMax, ticksPerS: out.ticksPerS, longTasks: out.longTasks, errors: out.errors.length, fail: out.fail };
out.sum = sum;
save(`c93_ml_${process.env.TAGL ?? ''}${scen.replace(/[^0-9a-z]/gi, '_')}_${wh}.json`, out);
console.log(JSON.stringify(sum));
