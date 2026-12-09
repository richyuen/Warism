// Critic run 96 (new; semanticZoom, mapVisuals, tanks, naval: R288a to c, R290, R291): every living hero's picture at each tier in both looks, off
// the builder's spec: a new seed, at day DAYS (the heroes where the AI has taken them). For each hero (stats' `heroes` of each nation: formation, name)
// and each look (balls, classic): the camera on it at 2,500 / 900 / 250 / 60 m/px, a cropped picture (300 px about the view's middle) at each,
// and a contact sheet's list. Also one hero ordered to march (God's view is not needed: its nation is played for the order): the order's line start
// against the marker at 900 m/px (R290), read from a picture. Usage: BASE=... node critic/scripts/c96_heroShots.mjs <seed> <W> <H> [touch|desk] [DAYS=20]
import { chromium } from '@playwright/test';
import { BASE, SHOTS, save } from './c85_lib.mjs';
import path from 'node:path';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], touch = process.argv[5] === 'touch', DAYS = +(process.argv[6] ?? 20);
const L = `c96hero_${seed}_${W}x${H}`;
const out = { seed, W, H, errors: [], heroes: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  for (let d = 0; d < DAYS; d += 10) await page.evaluate(async (h) => { const w = window.__warsim; await w.sim.step(h); }, Math.min(10, DAYS - d) * 24);
  await page.waitForTimeout(1500);
  const heroes = await page.evaluate(() => window.__warsim.hud.stats.value.nations.flatMap((n) => (n.heroes ?? []).filter((h) => h.formation > 0).map((h) => ({ nation: n.name, id: h.formation, name: h.nameKey, sea: h.sea, pos: window.__warsim.view.formationPos(h.formation) }))));
  const s = Math.min(300, W, H);
  const clip = { x: Math.round(W / 2 - s / 2), y: Math.round(H / 2 - s / 2), width: s, height: s };
  for (const lk of ['balls', 'classic']) {
    await page.evaluate((lk) => { window.__warsim.settings.unitLook.value = lk; try { window.__warsim.view.unitLook = lk; } catch {} }, lk);
    for (const h of heroes) {
      if (!h.pos) continue;
      const r = { ...h, look: lk, shots: [] };
      for (const m of [2500, 900, 250, 60]) {
        await page.evaluate(({ p, m }) => { const v = window.__warsim.view; v.controller.set({ cx: p[0], cy: p[1], scale: (v.metresPerPx * v.controller.cam.scale) / m }); }, { p: h.pos, m });
        await page.waitForTimeout(450);
        const f = `${L}_${lk}_${String(h.name).replace(/[^A-Za-z0-9]/g, '')}_${String(m).padStart(4, '0')}.png`;
        await page.screenshot({ path: path.join(SHOTS, f), clip });
        r.shots.push(`critic/shots/${f}`);
      }
      out.heroes.push(r);
    }
  }
} catch (e) { out.error = String(e).slice(0, 500); }
console.log(JSON.stringify({ n: out.heroes.length, names: [...new Set(out.heroes.map((h) => h.name))], errors: out.errors, error: out.error }));
save(`c96_hero_${seed}_${W}x${H}.json`, out); await b.close(); console.log('done:');
