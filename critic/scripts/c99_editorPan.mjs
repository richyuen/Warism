// Critic run 99 (new; editorScenarios on touch): the editor's hint says "Click or drag on the map to paint. The right button moves the map." On a
// phone (touch, DPR 3) with the editor open and a nation picked: what one finger dragged across the map does (paints? moves the map?), and two
// fingers. Measured: the editor's undo depth and the camera's centre before and after. Touch by CDP (Input.dispatchTouchEvent).
// Usage: BASE=... node c99_editorPan.mjs <W> <H> [seed=99911]
import { chromium } from '@playwright/test';
import { BASE, shot, save, lookAt } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], seed = +(process.argv[4] ?? 99911);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const out = { W, H, seed, errors: [] };
page.on('pageerror', (e) => out.errors.push(e.message));
await page.goto(`${BASE}/?scenario=1938&paused=1&seed=${seed}`);
await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
const [cx, cy] = await page.evaluate(() => { const c = window.__warsim.sim.mapLayers.cities.find((q) => /^Warsaw$/i.test(q.name)); return [c.x, c.y]; });
await lookAt(page, cx, cy, 3000);
await page.getByTestId('editor-btn').tap();
await page.getByTestId('editor-nation').selectOption('1');
const cdp = await ctx.newCDPSession(page);
const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
const state = () => page.evaluate(async () => ({ undo: (await window.__warsim.sim.inspect()).edits.undo, cam: [window.__warsim.view.controller.cam.cx, window.__warsim.view.controller.cam.cy, window.__warsim.view.controller.cam.scale] }));
const mapPt = await page.evaluate(() => { let best = null, d = 1e9; for (let y = 10; y < innerHeight; y += 8) for (let x = 10; x < innerWidth; x += 8) { if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS' || document.elementFromPoint(x + 60, y)?.tagName !== 'CANVAS') continue; const q = Math.hypot(x - innerWidth / 2, y - innerHeight * 0.7); if (q < d) { d = q; best = [x, y]; } } return best; });
out.mapPt = mapPt;
const drag = async (fingers) => {
  const s0 = await state();
  const [x, y] = mapPt;
  const at = (dx) => (fingers === 1 ? [[x + dx, y]] : [[x + dx, y], [x + dx, y + 40]]);
  await touch('touchStart', at(0));
  for (let i = 1; i <= 10; i++) { await touch('touchMove', at(i * 6)); await page.waitForTimeout(16); }
  await touch('touchEnd', []);
  await page.waitForTimeout(800);
  const s1 = await state();
  return { undoDelta: s1.undo - s0.undo, camMoved: +Math.hypot(s1.cam[0] - s0.cam[0], s1.cam[1] - s0.cam[1]).toFixed(2), before: s0, after: s1 };
};
out.one = await drag(1);
out.shotOne = await shot(page, `c99edPan_${W}x${H}_one.png`);
out.two = await drag(2);
out.shotTwo = await shot(page, `c99edPan_${W}x${H}_two.png`);
out.hint = await page.getByTestId('editor-hint').innerText();
console.log(JSON.stringify(out, null, 1));
save(`c99_editorPan_${W}x${H}.json`, out); await b.close(); console.log('done:');
