// Critic run 102 (new): the map's long frames on a busy late world (7019's 20-year save), 2560 x 1305, at Max and at speed level LV: 25 s a zoom, every gap over 70 ms with
// its time and the world's tick, the long tasks beside them, and a CPU profile whose top self times inside the long frames are printed.
// Usage: BASE=... [LV=99] node critic/scripts/c102_hitch.mjs 7019 critic/c97_seed7019_y20.bin <tag>
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { launch, open1938, save, lookAt } from './c85_lib.mjs';
const [seedS, bin, tag] = process.argv.slice(2), LV = Number(process.env.LV ?? 99), out = { tag, LV, rows: [] };
const { browser, page, errors } = await launch();
try {
  const bytes = readFileSync(path.resolve(bin));
  await page.route('**/__critic_ck.bin', (r) => r.fulfill({ status: 200, body: bytes, contentType: 'application/octet-stream' }));
  await open1938(page, Number(seedS));
  if (!process.env.FRESH) await page.evaluate(async () => window.__warsim.sim.load(new Uint8Array(await (await fetch('/__critic_ck.bin')).arrayBuffer())));
  await page.waitForTimeout(4000); await page.evaluate((s) => { window.__secs = s; }, Number(process.env.SECS ?? 25) * 1000);
  const best = await page.evaluate(() => { const v = window.__warsim.view, pts = []; for (let n = 1; n < 400; n++) { let fs; try { fs = v.formationsOf(n); } catch { continue; } for (const f of fs) if (v.formationEngaged(f)) { const p = v.formationPos(f); if (p) pts.push(p); } }
    let b = null, bn = -1; for (const p of pts) { let k = 0; for (const q of pts) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 6) k++; if (k > bn) { bn = k; b = p; } } return b ?? [0, 0]; });
  await page.evaluate((lv) => { try { window.__warsim.settings.nukePause.value = false; } catch {} window.__warsim.hud.setSpeedLevel(lv); if (window.__warsim.hud.paused.value) window.__warsim.hud.togglePause(); }, LV);
  if (process.env.FRESH) { best[0] = Number(process.env.FRESH.split(',')[0]); best[1] = Number(process.env.FRESH.split(',')[1]); }
  const cdp = await page.context().newCDPSession(page); if (process.env.CPU) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.CPU) }); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
  for (const m of (process.env.ZOOMS ?? "600,120,30").split(",").map(Number)) {
    await lookAt(page, best[0], best[1], m, false); await page.waitForTimeout(3000); await cdp.send('Profiler.start');
    const r = await page.evaluate(async () => {
      const tasks = [], po = new PerformanceObserver((l) => { for (const e of l.getEntries()) tasks.push([Math.round(e.startTime), Math.round(e.duration)]); }); po.observe({ entryTypes: ['longtask'] });
      const v = window.__warsim.view, t0 = performance.now(), H = window.__warsim.hud.tick, k0 = H.value; let last = t0, n = 0; const long = [];
      await new Promise((d) => { const f = () => { const t = performance.now(); n++; if (t - last > 70) long.push({ at: Math.round(last - t0), abs: last, ms: Math.round(t - last), tick: H.value }); last = t; if (t - t0 > (window.__secs ?? 25000)) d(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
      po.disconnect(); return { fps: +(n / ((window.__secs ?? 25000) / 1000)).toFixed(1), k0, k1: H.value, long, tasks: tasks.filter((x) => x[1] > 60) };
    });
    const { profile } = await cdp.send('Profiler.stop'); const node = new Map(profile.nodes.map((x) => [x.id, x])); const parent = new Map(); for (const x of profile.nodes) for (const c of x.children ?? []) parent.set(c, x.id);
    // frames: samples grouped by stretches without idle, the longest ones' self and inclusive times
    let t = 0, cur = null; const runs = []; for (let i = 0; i < profile.samples.length; i++) { const dt = profile.timeDeltas[i] / 1000; t += dt; const fn = node.get(profile.samples[i]).callFrame.functionName; if (fn === '(idle)' || fn === '(program)') { cur = null; continue; } if (!cur) runs.push((cur = { ms: 0, by: {} })); cur.ms += dt; const seen = new Set(); for (let id = profile.samples[i]; id !== undefined; id = parent.get(id)) { const c = node.get(id).callFrame, k = `${c.functionName}@${c.url.split('/').pop()}:${c.lineNumber}:${c.columnNumber}`; if (!seen.has(k)) { seen.add(k); cur.by[k] = (cur.by[k] ?? 0) + dt; } } }
    const all = {}; for (const x of runs) for (const [k, v] of Object.entries(x.by)) all[k] = (all[k] ?? 0) + v; r.all = Object.entries(all).sort((a, b) => b[1] - a[1]).slice(0, 45).map(([k, v]) => `${k} ${Math.round(v)}`);
    const top = runs.filter((x) => x.ms > 60).sort((a, b) => b.ms - a.ms).slice(0, 5).map((x) => ({ ms: Math.round(x.ms), by: Object.entries(x.by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${Math.round(v)}`) }));
    r.long.forEach((x) => delete x.abs); out.rows.push({ m, ...r, top });
  }
} catch (e) { out.fatal = String(e?.stack ?? e); }
out.errors = errors; save(`c102_hitch_${tag}_${LV}.json`, out); await browser.close();
for (const r of out.rows) console.log(tag, LV, r.m, 'fps', r.fps, 'ticks', r.k1 - r.k0, 'over 70 ms:', r.long.length, r.long.map((x) => `${x.ms}@t${x.tick}`).join(' '), 'tasks', r.tasks.map((x) => x[1]).join(' '));
if (out.fatal) console.log(out.fatal); console.log('done:');
