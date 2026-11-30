// Critic run 93 (new): the replay on the page from a yearly start, at dates and places of mine: pictures, the bold arrows of
// each, the engaged formations in view, the war row's and the news' texts. One page a year, stepped forward.
// Usage: [BASE=...] node critic/scripts/c93_replayShots.mjs <year> <WxH> <spec;spec...> [touch]
//   spec = MM-DD@lon,lat,mpp[,mpp...]   (e.g. 06-07@-0.5,49.2,400,1500)
import { chromium } from '@playwright/test';
import { BASE, save, shot, settle } from './c85_lib.mjs';
const [yearS, wh, specS, touchS = ''] = process.argv.slice(2);
const [W, H] = wh.split('x').map(Number), touch = touchS === 'touch';
const year = Number(yearS);
const specs = specS.split(';').map((s) => { const [d, r] = s.split('@'); const [lon, lat, ...m] = r.split(',').map(Number); return { d, lon, lat, m }; });
const out = { year, size: wh, rows: [], errors: [] };
const dayOf = (y, md) => Math.round((Date.UTC(y, Number(md.slice(0, 2)) - 1, Number(md.slice(3, 5))) - Date.UTC(1938, 0, 1)) / 86400000);
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
try {
  await page.goto(`${BASE}/?scenario=1938h&paused=1${year === 1938 ? '' : `&year=${year}&mode=replay`}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null && window.__warsim.sim.elevation !== null, null, { timeout: 180000 });
  const t0 = await page.evaluate(() => window.__warsim.hud.stats.value.tick);
  out.startTick = t0;
  for (const s of specs) {
    const tick = dayOf(year, s.d) * 24 + 12;
    const now = await page.evaluate(() => window.__warsim.hud.stats.value.tick);
    if (tick > now) {
      for (let t = now; t < tick; t += 480) { const n = Math.min(480, tick - t); await page.evaluate(async (h) => { await window.__warsim.sim.step(h); }, n); }
      await page.waitForFunction((t) => window.__warsim.view.lastTick >= t && (window.__warsim.hud.stats.value?.tick ?? 0) >= t - 24, tick, { timeout: 400000 });
    }
    for (const m of s.m) {
      // Miller cylindrical from 80 N (src/sim/data/projection.ts).
      const D = Math.PI / 180, mil = (la) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * la * D));
      const geo = await page.evaluate(() => ({ w: window.__warsim.view.geo.w, h: window.__warsim.view.geo.h }));
      const cx = ((s.lon + 180) / 360) * geo.w, cy = ((mil(80) - mil(s.lat)) / Math.PI) * geo.h;
      await page.evaluate(({ cx, cy, m }) => { const v = window.__warsim.view; v.controller.set({ cx, cy, scale: (v.metresPerPx * v.controller.cam.scale) / m }); }, { cx, cy, m });
      await page.waitForTimeout(700);
      await settle(page, 8000);
      const r = await page.evaluate(() => {
        const v = window.__warsim.view; v.draw(performance.now());
        const cam = v.controller.cam, vw = innerWidth, vh = innerHeight;
        const ids = v.formationIds();
        let inView = 0, eng = 0, adv = 0, mov = 0;
        for (let i = 0; i < ids.length; i++) {
          const p = v.formationPos(ids[i]); if (!p) continue;
          const x = (p[0] - cam.cx) * cam.scale + vw / 2, y = (p[1] - cam.cy) * cam.scale + vh / 2;
          if (x < 0 || y < 0 || x > vw || y > vh) continue;
          inView++;
          const fl = v.formFlags[i]; if (fl & 2) eng++; if (fl & 8) adv++; if (fl & 1) mov++;
        }
        return { tick: v.lastTick, mpp: Math.round(v.metresPerPx), inView, eng, adv, mov, bold: v.moveArrows.filter((a) => !a.faint).length, date: document.body.innerText.match(/\d{1,2} [A-Z][a-z]+ 19\d\d/)?.[0] ?? null, warRow: (document.querySelector('[data-testid=war-row],[data-testid=war-banners]')?.innerText ?? '').replace(/\n/g, ' ').slice(0, 300), news: (document.querySelector('[data-testid=ticker]')?.innerText ?? '').replace(/\n/g, ' | ').slice(0, 400) };
      });
      const name = `${process.env.PFX ?? "c93rs"}_${year}_${s.d}_${Math.round(s.lon)}_${Math.round(s.lat)}_${m}_${wh}.png`;
      out.rows.push({ d: s.d, lon: s.lon, lat: s.lat, m, ...r, shot: await shot(page, name) });
    }
  }
} catch (e) { out.fail = String(e).slice(0, 500); }
finally { save(`c93_${process.env.PFX ?? "rs"}_${year}_${wh}_${Date.now() % 100000}.json`, out); await browser.close(); for (const r of out.rows) console.log(`${r.date} (${r.d}) ${r.lon},${r.lat} @${r.m}: in view ${r.inView}, engaged ${r.eng}, marching ${r.mov}, advancing ${r.adv}, bold arrows ${r.bold}; ${r.shot}`); console.log(JSON.stringify({ errors: out.errors, fail: out.fail })); }
