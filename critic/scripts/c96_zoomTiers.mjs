// Critic run 96 (new; mapVisuals, semanticZoom): the run's look lane (c85_look) could not start on Batch 65's title screen, so this
// opens a 1938 world by URL with heroes, steps DAYS days, finds the largest land fight, and shoots it at seven zoom tiers in both looks.
// Usage: BASE=... [DPR=3 TOUCH=1] node critic/scripts/c96_zoomTiers.mjs <seed> <days> <W> <H>
import { launch, open1938, lookAt, shot, hours, save } from './c85_lib.mjs';
const seed = +process.argv[2], days = +process.argv[3], W = +process.argv[4], H = +process.argv[5];
const { browser, page, errors } = await launch(W, H);
const out = { seed, days, W, H, shots: [] };
try {
  await open1938(page, seed, '&heroes=on');
  for (let d = 0; d < days; d += 20) await hours(page, 24 * Math.min(20, days - d));
  out.fight = await page.evaluate(async () => { const v = window.__warsim.view; const st = await window.__warsim.sim.inspect(true); const eng = st.formations.filter((f) => !v.formationAfloat(f.id) && v.formationEngaged(f.id)).map((f) => v.formationPos(f.id)).filter(Boolean); let best = null, bn = -1; for (const p of eng) { const n = eng.filter((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 3).length; if (n > bn) { bn = n; best = p; } } return { best, bn }; });
  out.date = await page.evaluate(() => document.querySelector('[data-testid="date"], .date')?.innerText ?? null);
  const p = out.fight.best ?? [1100, 270];
  for (const look of ['balls', 'classic']) {
    await page.evaluate((l) => { window.__warsim.view.unitLook = l; }, look);
    for (const m of [14000, 3000, 1200, 400, 120, 30, 10]) { await lookAt(page, p[0], p[1], m); out.shots.push(await shot(page, `c96zt_${seed}_${W}x${H}_${look}_${m}.png`)); }
  }
} catch (e) { out.error = String(e).slice(0, 400); }
out.errors = errors.filter((e) => !/AudioContext/.test(e));
console.log(JSON.stringify(out, null, 1)); save(`c96_zt_${seed}_${W}x${H}.json`, out); await browser.close(); console.log('done:');
