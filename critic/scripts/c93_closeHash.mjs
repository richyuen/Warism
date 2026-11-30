// Critic run 93 (new): does looking closely move the world? (R227: the fire records are made only for a view that draws
// elements; R235: the worker asks which marches are advances at every snapshot.) The page at 2560 x 1305, running at a speed
// level, the camera at M m/px on an engaged formation (or the busiest front) and moved every second to another, for TICKS
// ticks; then paused by the HUD and the hash read; compared with the headless world's at that tick (c93_headHash.ts).
// Usage: [BASE=...] node critic/scripts/c93_closeHash.mjs <1938|1938h> <seed|year> <fromDays> <ticks> <mpp> [speed=99] [WxH]
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { BASE, ROOT, save } from './c85_lib.mjs';
const [scen, aS, fromS, ticksS, mppS, spS = '99', wh = '2560x1305'] = process.argv.slice(2);
const [W, H] = wh.split('x').map(Number);
const out = { scen, a: aS, from: +fromS, ticks: +ticksS, mpp: +mppS, speed: +spS, errors: [], cams: 0, elements: 0, fires: 0 };
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H } });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 200)));
try {
  const url = scen === '1938h' ? `?scenario=1938h&paused=1&after=9${aS === '1938' ? '' : `&year=${aS}&mode=replay`}` : `?scenario=1938&paused=1&seed=${aS}`;
  await page.goto(`${BASE}/${url}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
  const t0 = await page.evaluate(() => window.__warsim.hud.stats.value.tick);
  out.t0 = t0;
  if (+fromS) await page.evaluate(async (n) => { await window.__warsim.sim.step(n); }, +fromS * 24);
  const end = t0 + +fromS * 24 + +ticksS;
  const r = await page.evaluate(async ({ end, m, sp }) => {
    const w = window.__warsim, v = w.view;
    let cams = 0, elMax = 0, fireMax = 0;
    const go = () => {
      const ids = v.formationIds();
      let pick = -1;
      for (let k = 0; k < ids.length; k++) { const i = (k * 7919 + cams * 131) % ids.length; if (v.formFlags[i] & 2) { pick = i; break; } }
      if (pick < 0) for (let k = 0; k < ids.length; k++) { const i = (k * 7919 + cams * 131) % ids.length; if (v.formFlags[i] & 8) { pick = i; break; } }
      if (pick < 0) pick = (cams * 131) % ids.length;
      const p = v.formationPos(ids[pick]);
      v.controller.set({ cx: p[0], cy: p[1], scale: (v.metresPerPx * v.controller.cam.scale) / m });
      cams++;
    };
    go();
    await new Promise((d) => setTimeout(d, 500));
    w.hud.setSpeedLevel(sp);
    if (w.hud.paused.value) w.hud.togglePause();
    const t1 = performance.now();
    while (v.lastTick < end && performance.now() - t1 < 900000) { await new Promise((d) => setTimeout(d, 700)); elMax = Math.max(elMax, v.elementCount ?? 0); fireMax = Math.max(fireMax, v.fireCount ?? v.fires?.length ?? 0); go(); }
    if (!w.hud.paused.value) w.hud.togglePause();
    await new Promise((d) => setTimeout(d, 1500));
    const a = await w.sim.hash();
    return { tick: a.tick, hash: a.hash ?? a.stateHash, cams, elMax, fireMax, mpp: v.metresPerPx };
  }, { end, m: +mppS, sp: +spS });
  Object.assign(out, r);
} catch (e) { out.fail = String(e).slice(0, 300); }
finally { await browser.close(); }
if (out.hash !== undefined) {
  const args = ['tsx', 'critic/scripts/c93_headHash.ts', scen, aS, String(out.tick - (out.t0 ?? 0))];
  out.head = Number(execFileSync(process.execPath, ['node_modules/tsx/dist/cli.mjs', ...args.slice(1)], { cwd: ROOT, encoding: 'utf8' }).trim().split('\n').pop().split(' ').pop());
  out.same = out.head === out.hash;
}
save(`c93_ch_${scen}_${aS}_${mppS}.json`, out);
console.log(JSON.stringify(out));
