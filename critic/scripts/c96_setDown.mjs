// Critic run 96 (new; godMode: R289, ADR-1216): God Mode's Set down on the page, off the builder's spec: other nations, places and seeds than its
// Japan / Seoul / Kansas / Chongqing. A 1938 world, NATION played at war with FOE (declared here); three of its divisions nearest its capital
// selected; God Mode on. Then, each by the bar's tool and a real click or tap on the map: (1) the foe's capital (an enemy's ground inland);
// (2) the open sea (refused, why); (3) a neutral's capital (refused, why); (4) Undo (back where they stood?); (5) its own capital again from the foe's
// ground; then 20 days at the sim's pace with the page's errors, and the tool's box inside the window at each step.
// Usage: BASE=... node critic/scripts/c96_setDown.mjs <seed> <W> <H> [touch|desk] [NATION=ENG] [FOE=GER] [NEUTRAL=SWE]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], touch = process.argv[5] === 'touch', N = process.argv[6] ?? 'ENG', F = process.argv[7] ?? 'GER', U = process.argv[8] ?? 'SWE';
const L = `c96sd_${seed}_${W}x${H}_${N}`;
const out = { seed, W, H, touch, N, F, U, errors: [], shots: [], steps: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 4000 }); else await loc.click({ timeout: 4000 }); return 'ok'; } catch (e) { return (e.message.match(/.*intercepts pointer.*/) ?? [e.message.split('\n')[0]])[0].trim().slice(0, 160); } };
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; await w.sim.step(h); const t = w.view.lastTick; for (let i = 0; i < 200 && (w.hud.stats.value?.tick ?? 0) < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
const where = (ids) => page.evaluate((ids) => ids.map((id) => (window.__warsim.view.formationPos(id) ?? [-1, -1]).map((v) => +v.toFixed(1))), ids);
const said = () => page.evaluate(() => ({ hint: document.querySelector('[data-testid="god-tool-hint"]')?.innerText ?? null, refusal: document.querySelector('[data-testid="god-tool-refusal"]')?.innerText ?? null, undo: !!document.querySelector('[data-testid="god-undo"]'), undone: document.querySelector('[data-testid="god-undone"]')?.innerText ?? null, selected: window.__warsim.player.selectedCount.value, paused: window.__warsim.hud.paused.value,
  tool: (() => { const e = document.querySelector('[data-testid="god-tool-move"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, cls: e.className }; })() }));
// The clear map's point used for clicks: the first point from the middle upward with the canvas under it.
const clearPoint = () => page.evaluate(() => { for (const fy of [0.4, 0.3, 0.5, 0.25, 0.6]) for (const fx of [0.5, 0.6, 0.4, 0.7]) { const x = Math.round(innerWidth * fx), y = Math.round(innerHeight * fy); if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') return [x, y]; } return null; });
const aim = async (cell, scale = 8) => { const p = await clearPoint(); await page.evaluate(({ cell, scale, p }) => { const v = window.__warsim.view; v.controller.set({ cx: cell[0], cy: cell[1], scale }); const at = v.controller.cam, under = v.cellAt(p[0], p[1]); v.controller.set({ scale, cx: at.cx + (Math.floor(cell[0]) + 0.5 - under[0]), cy: at.cy + (Math.floor(cell[1]) + 0.5 - under[1]) }); }, { cell, scale, p }); await page.waitForTimeout(350); return p; };
const tapMap = async (p) => { if (touch) await page.touchscreen.tap(p[0], p[1]); else await page.mouse.click(p[0], p[1]); await page.waitForTimeout(900); };
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  const g = await page.evaluate(async ({ N, F, U }) => { const w = window.__warsim, n = w.hud.stats.value.nations, f = (t) => n.find((x) => x.name === `nation.${t}`)?.id, st = await w.sim.inspect(true), cap = (i) => { const c = st.cities.find((c) => c.capitalOf === i); return c ? [c.x, c.y] : null; }; const ids = [f(N), f(F), f(U)]; return { ids, caps: ids.map(cap) }; }, { N, F, U });
  out.g = g; const [me, foe] = g.ids;
  await page.evaluate(({ a, d }) => window.__warsim.hud.command({ kind: 'declareWar', attacker: a, defender: d }), { a: me, d: foe });
  await step(1);
  await page.evaluate((n) => window.__warsim.hud.command({ kind: 'setPlayer', nation: n }), me);
  await page.waitForFunction((n) => window.__warsim.player.nation.value === n, me, { timeout: 15000 });
  const ids = await page.evaluate(({ n, c }) => { const v = window.__warsim.view; const ids = v.formationsOf(n).filter((id) => !v.formationAfloat(id)).map((id) => [id, Math.hypot(v.formationPos(id)[0] - c[0], v.formationPos(id)[1] - c[1])]).sort((a, b) => a[1] - b[1]).slice(0, 3).map((d) => d[0]); window.__warsim.player.boxSelect(ids, false); return ids; }, { n: me, c: g.caps[0] });
  out.ids = ids; out.home = await where(ids);
  out.godPress = await press(page.getByTestId('god-btn')); await page.waitForTimeout(400);
  const tool = page.getByTestId('god-tool-move');
  const act = async (name, cell) => {
    const arm = await press(tool); await page.waitForTimeout(300); const armed = await said();
    const p = await aim(cell); await tapMap(p); await step(1); await page.waitForTimeout(500);
    const r = { name, arm, hintArmed: armed.hint, toolInside: armed.tool?.inside, toolBox: armed.tool?.box, ...(await said()), at: await where(ids), target: cell.map((v) => Math.floor(v)) };
    r.far = Math.max(...r.at.map((q) => Math.max(Math.abs(Math.floor(q[0]) - r.target[0]), Math.abs(Math.floor(q[1]) - r.target[1]))));
    out.steps.push(r); out.shots.push(await shot(page, `${L}_${name}.png`));
    if (await page.getByTestId('god-tool-hint').count()) await page.keyboard.press('Escape');
    return r;
  };
  await act('1_foeCapital', g.caps[1]);
  await act('2_sea', [g.caps[0][0] - 60, g.caps[0][1] + 10]);
  await act('3_neutral', g.caps[2]);
  out.undoPress = await press(page.getByTestId('god-undo')); await step(1); await page.waitForTimeout(600);
  out.afterUndo = { ...(await said()), at: await where(ids) }; out.shots.push(await shot(page, `${L}_4_undo.png`));
  await act('5_foeAgain', g.caps[1]);
  await act('6_home', g.caps[0]);
  // Twenty days on, as the game runs.
  for (let d = 0; d < 20; d++) await step(24);
  out.later = { at: await where(ids), tick: await page.evaluate(() => window.__warsim.view.lastTick) };
} catch (e) { out.error = String(e).slice(0, 500); }
console.log(JSON.stringify(out, null, 1)); save(`c96_sd_${seed}_${W}x${H}_${N}.json`, out); await b.close(); console.log('done:');
