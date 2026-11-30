// Critic run 93 (new): what the player is told of the armies that starve on the replay's held front (own seed). The page of 1942 at
// 2560 x 1305: Germany's and Italy's army and casualties as the statistics have them on the first of each month; on 1 March a starving
// formation of each selected, its panel's text and a picture; History's and the news' rows of those months that speak of it.
// Usage: [BASE=...] node critic/scripts/c93_starvePage.mjs [WxH] [touch]
import { chromium } from '@playwright/test';
import { BASE, save, shot, settle } from './c85_lib.mjs';
const [wh = '2560x1305', touchS = ''] = process.argv.slice(2);
const [W, H] = wh.split('x').map(Number), touch = touchS === 'touch';
const out = { wh, months: [], panels: [], errors: [] };
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
const step = async (tick) => {
  for (;;) {
    const now = await page.evaluate(() => window.__warsim.hud.stats.value.tick);
    if (now >= tick) break;
    await page.evaluate(async (n) => { await window.__warsim.sim.step(n); }, Math.min(240, tick - now));
    await page.waitForFunction((t) => window.__warsim.hud.stats.value.tick >= t, Math.min(now + 240, tick), { timeout: 60000 });
  }
};
try {
  await page.goto(`${BASE}/?scenario=1938h&paused=1&year=1942&mode=replay`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  const t0 = await page.evaluate(() => window.__warsim.hud.stats.value.tick);
  const days = [0, 31, 59, 90, 120, 151, 181];
  for (const [m, d] of days.entries()) {
    await step(t0 + d * 24);
    const r = await page.evaluate(() => {
      const s = window.__warsim.hud.stats.value;
      const pick = {};
      for (const n of s.nations) if (/GER|Germany|ITA|Italy|SOV|Soviet/.test(String(n.name)) || /nation\.(GER|ITA|SOV)/.test(String(n.name))) pick[n.name] = n;
      return { tick: s.tick, pick, ticker: [...document.querySelectorAll('[data-testid="ticker"]')].map((e) => e.innerText).join(' | ').slice(0, 600) };
    });
    out.months.push({ month: m + 1, ...r });
    if (m === 2) {
      for (const want of [[37, 60.6], [39, 60.0], [34.5, 60.6]]) {
        const D = Math.PI / 180, mil = (la) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * la * D));
        const p = await page.evaluate(({ lon, cyf }) => {
          const v = window.__warsim.view, geo = v.geo, cx = ((lon + 180) / 360) * geo.w, cy = cyf * geo.h;
          v.controller.set({ cx, cy, scale: (v.metresPerPx * v.controller.cam.scale) / 600 });
          const ids = v.formationIds();
          let best = -1, bd = 1e18;
          for (let i = 0; i < ids.length; i++) { const q = v.formationPos(ids[i]); if (!q) continue; const e = (q[0] - cx) ** 2 + (q[1] - cy) ** 2; if (e < bd) { bd = e; best = ids[i]; } }
          window.__warsim.hud.selectFormation(best);
          return best;
        }, { lon: want[0], cyf: (mil(80) - mil(want[1])) / Math.PI });
        await page.waitForTimeout(1500);
        await settle(page, 8000);
        const txt = await page.evaluate(() => [...document.querySelectorAll('[data-testid*="formation"],[data-testid*="panel"]')].map((e) => `${e.getAttribute('data-testid')}: ${e.innerText.replace(/\n/g, ' ')}`).join(' || ').slice(0, 1500));
        out.panels.push({ want, id: p, txt, shot: await shot(page, `c93starve_${want[0]}_${wh}.png`) });
      }
    }
  }
} catch (e) { out.fail = String(e).slice(0, 400); }
finally { await browser.close(); }
save(`c93_starvePage_${wh}.json`, out);
for (const m of out.months) console.log(m.month, JSON.stringify(m.pick).slice(0, 900), '|', m.ticker);
for (const p of out.panels) console.log(JSON.stringify(p));
console.log(JSON.stringify({ errors: out.errors, fail: out.fail }));
