// Critic run 94 (new): c94_away.ts's jam on the page: plain 1938 SEED stepped to DAY, the camera at CELL, pictures at 400, 1200 and 3000 m/px, the panel of
// the stack. Usage: BASE=... node critic/scripts/c94_jamPage.mjs <seed> <day> <cx> <cy> <formation id>
import { launch, shot } from './c85_lib.mjs';
const [seed, day, cx, cy, id] = process.argv.slice(2).map(Number);
const { browser, page, errors } = await launch(2560, 1305);
try {
  await page.goto(`${process.env.BASE}/?scenario=1938&paused=1&seed=${seed}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 120000 });
  for (let t = 0; t < day * 24; t += 2400) await page.evaluate(async (k) => { await window.__warsim.sim.step(k); }, Math.min(2400, day * 24 - t));
  await page.waitForFunction((t) => window.__warsim.hud.stats.value?.tick >= t, day * 24, { timeout: 600000 });
  for (const m of [3000, 1200, 400]) {
    await page.evaluate(({ cx, cy, m }) => { const v = window.__warsim.view; v.controller.set({ cx, cy, scale: (v.metresPerPx * v.controller.cam.scale) / m }); }, { cx, cy, m });
    await page.waitForTimeout(2500);
    console.log(await shot(page, `c94jam_${seed}_d${day}_${m}.png`));
  }
  const p = await page.evaluate((id) => { const v = window.__warsim.view, p = v.formationPos(id), c = v.controller.cam; return p && [(p[0] - c.cx) * c.scale + innerWidth / 2, (p[1] - c.cy) * c.scale + innerHeight / 2, v.formationTitle(id)]; }, id);
  console.log(JSON.stringify(p));
  if (p) { await page.mouse.click(p[0], p[1]); await page.waitForTimeout(1200); console.log(await shot(page, `c94jam_${seed}_d${day}_sel.png`)); console.log((await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].filter((e) => /formation|unit|panel/.test(e.dataset.testid)).map((e) => `${e.dataset.testid}: ${e.innerText.replace(/\n/g, ' ').slice(0, 260)}`))).slice(0, 6).join('\n')); }
} catch (e) { console.log(String(e).slice(0, 400)); } finally { console.log(JSON.stringify({ errors })); await browser.close(); }
