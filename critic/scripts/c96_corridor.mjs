// Critic run 96 (new; mapVisuals, tanks: R286, R293): a breakthrough corridor on the map, off the builder's spec. A 1938 world; A declares war on D
// (no nation played, the AIs fight); stepped a day at a time until a corridor is in force (hud.corridors). Then: the legend's line, the tooltip with
// the mouse at the corridor's middle (whose, days left), the same after each day with the mouse left still (counted down?), outside its strip (none?),
// pictures at 1,200 / 400 / 150 m/px in both looks, and the line when it has gone. Also R293's case: is a nation's flag or swatch of the HUD drawn
// dashed (a canvas pattern leaking)? Read by a picture of the bottom bar's war banner before and while a corridor is in force.
// Usage: BASE=... node critic/scripts/c96_corridor.mjs <seed> <W> <H> [touch|desk] [A=GER] [D=POL] [maxDays=60]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], touch = process.argv[5] === 'touch', A = process.argv[6] ?? 'GER', D = process.argv[7] ?? 'POL', MAX = +(process.argv[8] ?? 60);
const L = `c96cor_${seed}_${W}x${H}`;
const out = { seed, W, H, errors: [], shots: [], days: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; await w.sim.step(h); const t = w.view.lastTick; for (let i = 0; i < 200 && (w.hud.stats.value?.tick ?? 0) < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
const cors = () => page.evaluate(() => { const c = window.__warsim.hud.corridors.value; const o = []; for (let i = 0; i + 8 <= c.length; i += 8) o.push({ x: c[i], y: c[i + 1], dx: c[i + 2], dy: c[i + 3], len: c[i + 4], half: c[i + 5], nation: c[i + 6], days: +c[i + 7].toFixed(2) }); return o; });
const tip = () => page.evaluate(() => ({ cor: [...document.querySelectorAll('[data-testid="tooltip-corridor"]')].map((e) => e.innerText), tip: document.querySelector('[data-testid="map-tooltip"]')?.innerText?.replace(/\s+/g, ' ').slice(0, 200) ?? null, legend: document.querySelector('[data-testid="legend-corridor"]')?.innerText ?? null, legendShown: (() => { const e = document.querySelector('[data-testid="legend-corridor"]'); return e ? e.getBoundingClientRect().height > 0 : false; })() }));
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  const ids = await page.evaluate(({ A, D }) => { const n = window.__warsim.hud.stats.value.nations; const f = (t) => n.find((x) => x.name === `nation.${t}` || x.name === t)?.id; return [f(A), f(D)]; }, { A, D });
  out.before = await tip();
  await page.evaluate(({ a, d }) => window.__warsim.hud.command({ kind: 'declareWar', attacker: a, defender: d }), { a: ids[0], d: ids[1] });
  let c = [];
  for (let d = 0; d < MAX && !c.length; d++) { await step(24); c = await cors(); out.dayFound = d + 1; }
  out.corridors = c;
  if (c.length) {
    const k = c[0];
    const mid = [k.x + k.dx * k.len / 2, k.y + k.dy * k.len / 2];
    const look = async (m) => { await page.evaluate(({ p, m }) => { const v = window.__warsim.view; v.controller.set({ cx: p[0], cy: p[1], scale: (v.metresPerPx * v.controller.cam.scale) / m }); }, { p: mid, m }); await page.waitForTimeout(700); };
    for (const lk of ['balls', 'classic']) {
      await page.evaluate((lk) => { window.__warsim.settings.unitLook.value = lk; try { window.__warsim.view.unitLook = lk; } catch {} }, lk);
      for (const m of [1200, 400, 150]) { await look(m); out.shots.push(await shot(page, `${L}_${lk}_${m}.png`)); }
    }
    await look(600);
    // The mouse at the corridor's middle (the view's centre), left there.
    if (touch) await page.touchscreen.tap(W / 2, H / 2); else { await page.mouse.move(W / 2 + 3, H / 2 + 3); await page.mouse.move(W / 2, H / 2); }
    await page.waitForTimeout(900);
    out.at = { ...(await tip()), cell: await page.evaluate(({ x, y }) => window.__warsim.view.cellAt(x, y), { x: W / 2, y: H / 2 }), mid };
    out.shots.push(await shot(page, `${L}_tooltip.png`));
    for (let d = 0; d < 14; d++) { await step(24); await page.waitForTimeout(500); const t = await tip(); const cc = await cors(); out.days.push({ d: d + 1, cor: t.cor, legend: !!t.legend && t.legendShown, n: cc.length, left: cc.filter((x) => x.nation === k.nation).map((x) => x.days) }); if (!cc.length) break; }
    // Far outside its strip: the tooltip says nothing of it.
    if (!touch) { await page.mouse.move(W / 2 + 4, 120); await page.mouse.move(W / 2, 120); await page.waitForTimeout(700); out.outside = { ...(await tip()), cell: await page.evaluate(({ x, y }) => window.__warsim.view.cellAt(x, y), { x: W / 2, y: 120 }) }; }
    out.shots.push(await shot(page, `${L}_after.png`));
  }
  out.end = await tip();
} catch (e) { out.error = String(e).slice(0, 500); }
console.log(JSON.stringify(out, null, 1)); save(`c96_cor_${seed}_${W}x${H}.json`, out); await b.close(); console.log('done:');
