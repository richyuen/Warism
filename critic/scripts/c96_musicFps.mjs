// Critic run 96 (new; performance and uiUxPolish: Batches 66 to 68's sound): the page at 2560 x 1305 running at Max with the sound REALLY playing
// (a click on the map first: the audio context `running`), against the same world with every volume at 0, each for SECS seconds over the largest
// land fight at 400 m/px; and what the sound holds on to: the heap before and after, the music's notes, the cues asked and sounded, whether a hidden
// tab goes silent (R320), whether pause is heard as silence of the battles. Usage: BASE=... node critic/scripts/c96_musicFps.mjs <seed> <days> [SECS=60] [tag] [W H]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +(process.argv[2] ?? 96947), days = +(process.argv[3] ?? 200), SECS = +(process.argv[4] ?? 60), tag = process.argv[5] ?? 'a';
const W = +(process.argv[6] ?? 2560), H = +(process.argv[7] ?? 1305);
const out = { seed, days, SECS, W, H, arms: {}, errors: [] };
for (const arm of ['sound', 'silent', 'sound2']) {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--enable-precise-memory-info'] });
  const ctx = await b.newContext({ viewport: { width: W, height: H } });
  await ctx.addInitScript(() => { window.__ctxs = []; const A = window.AudioContext; if (A) window.AudioContext = class extends A { constructor(...a) { super(...a); window.__ctxs.push(this); } }; });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.errors.push(`${arm} pageerror: ${e.message}`.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`${arm} error: ${m.text()}`.slice(0, 300)); });
  const r = (out.arms[arm] = {});
  try {
    await page.goto(`${BASE}/?scenario=1938&paused=1&seed=${seed}&heroes=on`);
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
    if (arm === 'silent') await page.evaluate(() => { for (const k of ['warsim.volume', 'warsim.musicVolume', 'warsim.soundVolume']) localStorage.setItem(k, '0'); });
    if (arm === 'silent') { await page.reload(); await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 }); }
    for (let d = 0; d < days; d += 20) await page.evaluate((h) => window.__warsim.sim.step(h), Math.min(20, days - d) * 24);
    const at = await page.evaluate(async () => { const v = window.__warsim.view; const st = await window.__warsim.sim.inspect(true); const eng = st.formations.filter((f) => !v.formationAfloat(f.id) && v.formationEngaged(f.id)).map((f) => v.formationPos(f.id)).filter(Boolean); let best = null, bn = -1; for (const p of eng) { const n = eng.filter((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 3).length; if (n > bn) { bn = n; best = p; } } return { best, bn }; });
    r.fight = at;
    if (at.best) await page.evaluate(({ p }) => { const v = window.__warsim.view; v.controller.set({ cx: p[0], cy: p[1], scale: (v.metresPerPx * v.controller.cam.scale) / 400 }); }, { p: at.best });
    // The gesture that opens the sound: a click on the map's corner (clear of panels), and a key.
    await page.mouse.click(W / 2, H / 2); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    const snd = () => page.evaluate(() => { const s = window.__warsim.sound; return { ctx: (window.__ctxs ?? []).map((c) => c.state), musicOn: s.musicOn, notes: s.musicNotes, tension: +(+s.tension).toFixed(3), sounded: s.sounded, asked: s.asked.length, held: s.held, battleOn: s.battleOn, muted: s.muted, vol: [s.volume, s.soundVolume, s.musicVolume], levels: s.musicLevels, heap: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) }; });
    r.before = await snd();
    await page.evaluate(() => { window.__lw = { gaps: [], last: performance.now() }; const f = (t) => { const w = window.__lw; w.gaps.push(t - w.last); w.last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); window.__warsim.hud.setSpeedLevel(99); if (window.__warsim.hud.paused.value) window.__warsim.hud.togglePause(); });
    const t0 = await page.evaluate(() => window.__warsim.hud.tick.value);
    r.secs = [];
    for (let s = 0; s < SECS; s += 10) {
      await page.evaluate(() => { window.__lw.gaps = []; });
      await page.waitForTimeout(10000);
      r.secs.push(await page.evaluate(() => { const g = window.__lw.gaps.slice().sort((a, b) => a - b); return { fps: +(g.length / 10).toFixed(1), p95: +(g[Math.floor(g.length * 0.95)] ?? 0).toFixed(1), worst: Math.round(g[g.length - 1] ?? 0) }; }));
    }
    r.ticksPerS = Math.round(((await page.evaluate(() => window.__warsim.hud.tick.value)) - t0) / SECS);
    r.after = await snd();
    if (arm === 'sound') {
      out.shot = await shot(page, `c96mf_${tag}_${seed}.png`);
      // Paused: do the notes and the battle's shots stop being asked? Read over 5 s.
      await page.evaluate(() => { if (!window.__warsim.hud.paused.value) window.__warsim.hud.togglePause(); }); await page.waitForTimeout(1500);
      const p0 = await snd(); await page.waitForTimeout(5000); const p1 = await snd(); r.paused5s = { notes: p1.notes - p0.notes, sounded: p1.sounded - p0.sounded, musicOn: p1.musicOn };
      await page.evaluate(() => { if (window.__warsim.hud.paused.value) window.__warsim.hud.togglePause(); });
      // A hidden tab (R320): the page told it is hidden; notes and cues over 8 s.
      await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
      await page.waitForTimeout(1000); const h0 = await snd(); await page.waitForTimeout(8000); const h1 = await snd();
      r.hidden8s = { notes: h1.notes - h0.notes, sounded: h1.sounded - h0.sounded, asked: h1.asked - h0.asked, ctx: h1.ctx };
      await page.evaluate(() => { delete document.visibilityState; delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
      await page.waitForTimeout(3000); const v1 = await snd(); r.shownAgain3s = { notes: v1.notes - h1.notes, ctx: v1.ctx, musicOn: v1.musicOn };
    }
  } catch (e) { r.error = String(e).slice(0, 400); }
  console.log(arm, JSON.stringify(r));
  await b.close();
}
save(`c96_mf_${tag}_${seed}.json`, out); console.log('errors', JSON.stringify(out.errors)); console.log('done:');
