// Critic run 102 (new): a new 1938 game as a player gets it: the start's own camera untouched, then the whole world with the bench's pan (T0 of SPEC 8.6), frames a second for 8 s each.
// Usage: BASE=... node critic/scripts/c102_startFps.mjs <W> <H> <desk|touch> [tag]
import { chromium } from '@playwright/test';
const [W, H] = process.argv.slice(2, 4).map(Number), touch = process.argv[4] === 'touch', B = process.env.BASE;
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] }), out = [];
for (const q of ['', '&play=GER']) {
  const p = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
  await p.goto(`${B}/?scenario=1938&seed=102971${q}`); await p.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value, null, { timeout: 180000 }); await p.waitForTimeout(6000);
  await p.evaluate(() => { const h = window.__warsim.hud; h.setSpeedLevel(3); if (h.paused.value) h.togglePause(); });
  const run = (pan) => p.evaluate(async (pan) => { const v = window.__warsim.view, c = v.controller.cam, t0 = performance.now(), f0 = v.frames, x0 = c.cx, y0 = c.cy, s0 = c.scale; let last = t0, w = 0, n = 0; await new Promise((d) => { const f = () => { const t = performance.now(); n++; w = Math.max(w, t - last); last = t; if (pan) v.controller.set({ cx: x0 + (t - t0) / 100, cy: y0, scale: s0 }); if (t - t0 > 8000) d(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }); const s = (performance.now() - t0) / 1000; return { raf: +(n / s).toFixed(1), drawn: +((v.frames - f0) / s).toFixed(1), worst: Math.round(w), scale: +s0.toFixed(2) }; }, pan);
  const r = { q, still: await run(false), pan: await run(true) };
  await p.evaluate(() => { const v = window.__warsim.view, c = v.controller.cam; v.controller.set({ cx: c.cx, cy: c.cy, scale: 0.0001 }); }); await p.waitForTimeout(1500);
  r.world = await run(false); r.worldPan = await run(true); out.push(r); await p.close();
}
await b.close(); console.log(process.argv[5] ?? '', W, H); for (const r of out) console.log(JSON.stringify(r)); console.log('done:');
