// Critic run 92 (new): the page's frames on the replay at 2560 x 1305 (R235: the worker asks at every snapshot which marches are
// advances; R236 to R253 the held fronts). From a yearly start, stepped to a date of heavy fighting, then at a speed (x5 = 5,
// Max = 99) the camera put on the busiest front at 26131 (world), 6000, 3000, 1200, 600, 120 and 30 m/px, 4 s each: rAF frames a
// second, the view's draws, p95 and worst gap; the same while panning at 3000 and 600.
// Usage: [BASE=...] node critic/scripts/c92_replayFps.mjs <year> <stepDays> <speed> <tag>
import { launch, save } from './c85_lib.mjs';
import { BASE } from './c85_lib.mjs';
const [yearS, daysS, spS, tag] = process.argv.slice(2);
const out = { year: +yearS, days: +daysS, speed: +spS, rows: [] };
const { browser, page, errors } = await launch(2560, 1305);
try {
  await page.goto(`${BASE}/?scenario=1938h&paused=1&after=9&heroes=on${yearS === '1938' ? '' : `&year=${yearS}&mode=replay`}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null && window.__warsim.sim.elevation !== null, null, { timeout: 180000 });
  for (let d = 0; d < +daysS; d += 20) await page.evaluate(async (n) => { await window.__warsim.sim.step(n); }, Math.min(20, +daysS - d) * 24);
  await page.waitForTimeout(1500);
  await page.evaluate((sp) => { try { window.__warsim.settings.nukePause.value = false; } catch {} const h = window.__warsim.hud; h.setSpeedLevel(sp); if (h.paused.value) h.togglePause(); }, +spS);
  const measure = (pan) => page.evaluate(async (pan) => {
    const v = window.__warsim.view, c = v.controller.cam, cx0 = c.cx, f0 = v.frames, k0 = v.lastTick, t0 = performance.now(); let last = t0; const gaps = [];
    await new Promise((done) => { const tick = () => { const n = performance.now(); gaps.push(n - last); last = n; if (pan) v.controller.set({ cx: cx0 + Math.sin((n - t0) / 700) * 6, cy: c.cy, scale: c.scale }); if (n - t0 > 4000) done(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    const dt = performance.now() - t0; gaps.sort((a, b) => a - b);
    return { draws: +(((v.frames - f0) * 1000) / dt).toFixed(1), raf: +((gaps.length * 1000) / dt).toFixed(1), p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1), worst: Math.round(gaps[gaps.length - 1]), el: v.elementCount, ticks: v.lastTick - k0, bold: v.moveArrows.filter((a) => !a.faint).length };
  }, pan);
  for (const m of [26131, 6000, 3000, 1200, 600, 120, 30]) {
    await page.evaluate((m) => {
      const v = window.__warsim.view, ids = v.formationIds(), pts = [];
      for (let i = 0; i < ids.length; i++) if (v.formFlags[i] & 2) { const p = v.formationPos(ids[i]); if (p) pts.push(p); }
      let best = pts[0] ?? v.formationPos(ids[0]), bn = -1;
      for (const p of pts) { let k = 0; for (const q of pts) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 6) k++; if (k > bn) { bn = k; best = p; } }
      v.controller.set({ cx: best[0], cy: best[1], scale: (v.metresPerPx * v.controller.cam.scale) / m });
    }, m);
    await page.waitForTimeout(1500);
    out.rows.push({ m, ...(await measure(false)) });
    if (m === 3000 || m === 600) out.rows.push({ m, pan: true, ...(await measure(true)) });
  }
  out.endTick = await page.evaluate(() => window.__warsim.view.lastTick);
} catch (e) { out.fail = String(e).slice(0, 300); }
out.errors = errors;
save(`c92_rf_${tag}.json`, out);
await browser.close();
console.log(`${tag}: ${out.fail ?? ''} errors ${errors.length}; least raf ${Math.min(...out.rows.map((r) => r.raf))}`);
for (const r of out.rows) console.log(`  ${r.m} m/px${r.pan ? ' panning' : ''}: raf ${r.raf}, draws ${r.draws}, p95 ${r.p95} ms, worst ${r.worst} ms, elements ${r.el}, ticks ${r.ticks}, bold arrows ${r.bold}`);
