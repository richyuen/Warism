// Critic run 103 (new; performance, R498's pictures): what the pictures might cost: the wheel turned in and out over Europe for 12 s and a drag for 8 s, at Max and at speed 3, on 7019's 20-year save:
// frames a second, p95 and worst gap, frames over 50 ms, pictures made. Usage: BASE=... node critic/scripts/c103_zoomJank.mjs <tag> <W> <H>
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [tag, W, H] = [process.argv[2], +process.argv[3], +process.argv[4]], b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] }), p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(), er = [];
p.on('pageerror', (e) => er.push(e.message)); const bytes = readFileSync('critic/c97_seed7019_y20.bin'); await p.route('**/__critic_ck.bin', (r) => r.fulfill({ status: 200, body: bytes, contentType: 'application/octet-stream' }));
await p.goto(`${process.env.BASE}/?scenario=1938&paused=1&seed=7019`); await p.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value, null, { timeout: 180000 });
await p.evaluate(async () => window.__warsim.sim.load(new Uint8Array(await (await fetch('/__critic_ck.bin')).arrayBuffer()))); await p.waitForTimeout(4000);
for (const lv of [3, 99]) for (const act of ['wheel', 'drag', 'still']) {
  await p.evaluate((lv) => { const h = window.__warsim.hud; h.setSpeedLevel(lv); if (h.paused.value) h.togglePause(); window.__warsim.settings.nukePause.value = false; const v = window.__warsim.view; v.controller.set({ cx: 1100, cy: 267, scale: (v.metresPerPx * v.controller.cam.scale) / 5000 }); }, lv); await p.mouse.move(W / 2, H / 2); await p.waitForTimeout(2500);
  await p.evaluate(() => { const g = (window.__g = []); let l = performance.now(); window.__on = true; window.__pm = window.__warsim.view.counters.picturesMade ?? null; const f = (t) => { g.push(t - l); l = t; if (window.__on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const t0 = Date.now(); let k = 0; if (act === 'drag') await p.mouse.down();
  while (Date.now() - t0 < 10000) { if (act === 'wheel') { await p.mouse.wheel(0, Math.floor(k / 14) % 2 ? 120 : -120); await p.waitForTimeout(60); } else if (act === 'drag') { await p.mouse.move(W / 2 + 400 * Math.sin(k / 25), H / 2 + 200 * Math.cos(k / 25)); await p.waitForTimeout(16); } else await p.waitForTimeout(500); k++; }
  if (act === 'drag') await p.mouse.up();
  const r = await p.evaluate(() => { window.__on = false; const g = window.__g.slice(1).sort((a, c) => a - c), s = g.reduce((a, c) => a + c, 0); const pm = window.__warsim.view.counters.picturesMade; return { fps: +(g.length * 1000 / s).toFixed(1), p95: +g[Math.floor(g.length * 0.95)].toFixed(1), worst: Math.round(g.at(-1)), over50: g.filter((x) => x > 50).length, made: pm === undefined ? null : pm - window.__pm, kept: window.__warsim.view.counters.pictures?.size ?? null }; });
  console.log(tag, 'lv', lv, act, JSON.stringify(r));
}
console.log('errors', er.length); await b.close(); console.log('done:');
