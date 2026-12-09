// Critic run 96 (new; diplomacyWarDepth: R282, R285): what each front order does, off the builder's tests: one 1938 world of SEED four times over,
// TAG played (as the title's Play opens it) and at war with ENEMY from the first hour, the order given by the Actions tab's own button, then DAYS days.
// Read each 5 days: the land each holds (`held`), the front's row (cells, men mine and theirs, stance), the played nation's divisions on ground the
// enemy held at the start (by the view's own cells), and a picture at the end. Hold must take no ground, Pull back must give some up or stand
// behind the line, Attack must not take less than "AI decides" would give up... (read, not asserted).
// Usage: BASE=... node critic/scripts/c96_front.mjs <seed> <W> <H> [touch|desk] [TAG=GER] [ENEMY=POL] [DAYS=15]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], touch = process.argv[5] === 'touch', TAG = process.argv[6] ?? 'GER', ENEMY = process.argv[7] ?? 'POL', DAYS = +(process.argv[8] ?? 15);
const out = { seed, W, H, TAG, ENEMY, DAYS, errors: [], arms: {} };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
for (const stance of ['auto', 'hold', 'attack', 'back']) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.errors.push(`${stance} pageerror: ${e.message}`.slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`${stance} error: ${m.text()}`.slice(0, 300)); });
  const r = (out.arms[stance] = { rows: [] });
  try {
    await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on&play=${TAG}`);
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
    const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; await w.sim.step(h); const t = w.view.lastTick; for (let i = 0; i < 200 && (w.hud.stats.value?.tick ?? 0) < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
    const ids = await page.evaluate(({ TAG, ENEMY }) => { const n = window.__warsim.hud.stats.value.nations; const f = (t) => n.find((x) => x.name === `nation.${t}`)?.id; return [f(TAG), f(ENEMY)]; }, { TAG, ENEMY });
    await page.evaluate(({ a, d }) => window.__warsim.hud.command({ kind: 'declareWar', attacker: a, defender: d }), { a: ids[0], d: ids[1] });
    await step(2);
    await page.evaluate((p) => window.__warsim.view.select(p), ids[0]); await page.waitForTimeout(300);
    const tab = page.getByTestId('tab-actions').first(); if (touch) await tab.tap(); else await tab.click(); await page.waitForTimeout(300);
    const btn = page.getByTestId(`act-front-${ids[1]}-${stance}`);
    r.button = await btn.count();
    if (stance !== 'auto') { await btn.scrollIntoViewIfNeeded(); if (touch) await btn.tap(); else await btn.click(); }
    await step(1);
    const read = () => page.evaluate(({ me, foe }) => { const s = window.__warsim.hud.stats.value, n = (i) => s.nations.find((x) => x.id === i), fr = (s.fronts ?? []).find((x) => x.enemy === foe); return { day: Math.round(s.tick / 24), mine: Math.round(n(me)?.held ?? -1), theirs: Math.round(n(foe)?.held ?? -1), front: fr ? { cells: fr.cells, mine: fr.mine, theirs: fr.theirs, stance: fr.stance } : null, lit: [...document.querySelectorAll(`[data-testid^="act-front-${foe}-"]`)].filter((e) => /active/.test(e.className)).map((e) => e.dataset.testid.split('-').pop()), war: (s.wars ?? []).length }; }, { me: ids[0], foe: ids[1] });
    r.rows.push(await read());
    for (let d = 0; d < DAYS; d += 5) { for (let k = 0; k < 5; k++) await step(24); r.rows.push(await read()); }
    const cap = await page.evaluate(async (n) => (await window.__warsim.sim.inspect(true)).cities.find((c) => c.capitalOf === n), ids[1]);
    await page.evaluate(({ x, y }) => { const v = window.__warsim.view; v.select(0); v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / 2500 }); }, cap); await page.waitForTimeout(800);
    r.shot = await shot(page, `c96front_${seed}_${W}x${H}_${TAG}_${stance}.png`);
  } catch (e) { r.error = String(e).slice(0, 400); }
  console.log(stance, JSON.stringify(r));
  await ctx.close();
}
save(`c96_front_${seed}_${W}x${H}_${TAG}.json`, out); console.log('errors', JSON.stringify(out.errors)); await b.close(); console.log('done:');
