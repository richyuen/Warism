// Critic run 101 (R404's upright claim, R101-N1's taps; after the advisor's read): a 1938 world played as TAG, stepped DAYS days, the first battle
// of the player's with at least MIN balls' worth of formations pressed from a PAUSED game, on a quiet machine. Read:
//  O the opening, each frame from the takeover: the camera's distance, and of each side how many balls are in view by two measures: the builder's
//    spec's band (x in the view, y from 60 to H-100) and "the canvas on top at the ball's point" (not under a card or bar). Told at the first frame,
//    at the frame where the distance first stands still (30 frames within 0.01), and 2 s after that.
//  F the diorama's frames a second over 5 s once it stands (a quiet machine).
//  T the diorama paused, the camera standing: every ball of the player's in view with the canvas on top is tapped at its own point (screenOf), one
//    after another; picked is `selected` equal to that ball alone. Told apart: balls with no other ball within NEAR px, and the rest.
// Usage: BASE=... node critic/scripts/c101_open.mjs <seed> <W> <H> <touch|desk> <TAG> <DAYS> [FROM=1]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [seed, W, H] = process.argv.slice(2, 5).map(Number), touch = process.argv[5] === 'touch', TAG = process.argv[6] ?? 'JAP', DAYS = +(process.argv[7] ?? 20), FROM = +(process.argv[8] ?? 1);
const NEAR = Number(process.env.NEAR ?? 12);
const L = `c101open_${seed}_${W}x${H}`; const out = { seed, W, H, touch, TAG, DAYS, FROM, NEAR, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 5000 }); else await loc.click({ timeout: 5000 }); return 'ok'; } catch (e) { return e.message.split('\n')[0].slice(0, 200); } };
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; const t = w.view.lastTick + h; await w.sim.step(h); for (let i = 0; i < 400 && w.view.lastTick < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
const frameOf = () => page.frames().find((f) => f.url().includes('diorama.html'));
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on&play=${TAG}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  const got = page.getByTestId('first-cue-close'); if (await got.count()) await press(got.first());
  await page.evaluate(() => { window.__warsim.settings.nukePause.value = false; });
  await step(DAYS * 24);
  out.found = await page.evaluate(async (from) => { const w = window.__warsim, p = w.hud.stats.value.player; for (let id = from; id < 6000; id++) { const t = w.view.formationTitle(id); if (!t || t.nation !== p) continue; const g = await w.sim.gameBattle(id); if (g) return { id, place: g.place, sides: g.sides.map((s) => [s.tag, s.formations.length]) }; } return null; }, FROM);
  if (!out.found) throw new Error('no battle');
  await page.evaluate((id) => window.__warsim.hud.selectFormation(id), out.found.id); await page.waitForTimeout(1500);
  out.press = await press(page.getByTestId('formation-diorama'));
  for (let i = 0; i < 600 && !frameOf(); i++) await page.waitForTimeout(100);
  const inner = frameOf(); await inner.waitForFunction(() => !!window.__diorama, null, { timeout: 120000 });
  await inner.evaluate(() => { const d = window.__diorama; const S = (window.__opening = []); const f = () => { const s = d.state(); if (s.tookOver) { const c = (side) => { const of = s.balls.filter((b) => b.side === side && !b.out); let band = 0, top = 0; for (const b of of) { const [x, y] = d.screenOf({ ball: b.id }); if (x >= 0 && x <= innerWidth && y >= 60 && y <= innerHeight - 100) band++; if (x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight && document.elementFromPoint(x, y)?.tagName === 'CANVAS') top++; } return [band, top, of.length]; }; const m = c(0), e = c(1); S.push({ t: Math.round(performance.now()), d: +s.camera.distance.toFixed(2), mine: m, enemy: e }); } if (S.length < 1500) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await page.waitForSelector('[data-testid="battle-overlay"][data-shown="1"]', { timeout: 120000 });
  await inner.waitForFunction(() => window.__diorama?.ready === true, null, { timeout: 120000 });
  await inner.waitForFunction(() => { const S = window.__opening; return S.length >= 40 && Math.abs(S[S.length - 1].d - S[S.length - 30].d) <= 0.01; }, null, { timeout: 60000 });
  await shot(page, `${L}_stands.png`);
  await page.waitForTimeout(2000);
  out.O = await inner.evaluate(() => { const S = window.__opening; let k = S.findIndex((x, i) => i >= 30 && Math.abs(x.d - S[i - 30].d) <= 0.01); if (k < 0) k = S.length - 1; const t2 = S.find((x) => x.t >= S[k].t + 2000) ?? S[S.length - 1]; return { frames: S.length, first: S[0], stands: S[k], msToStand: S[k].t - S[0].t, twoSecondsOn: t2, bestEnemyBand: Math.max(...S.map((x) => x.enemy[0])), bestEnemyTop: Math.max(...S.map((x) => x.enemy[1])), note: 'mine and enemy are [in the band, canvas on top, of]' }; });
  out.frameWin = await inner.evaluate(() => [innerWidth, innerHeight]);
  out.F = await inner.evaluate(() => new Promise((done) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < 5000) requestAnimationFrame(f); else done({ fps: +((n * 1000) / (t - t0)).toFixed(1), worstMs: Math.round(worst), balls: window.__diorama.state().balls.length }); }; requestAnimationFrame(f); }));
  // T
  await inner.evaluate(() => { const d = window.__diorama; d.pause(true); });
  await page.waitForTimeout(800);
  const fr = await page.evaluate(() => { const f = document.querySelector('[data-testid="battle-overlay-frame"]').getBoundingClientRect(); return [f.left, f.top]; });
  const balls = await inner.evaluate((NEAR) => { const d = window.__diorama; const s = d.state(); const all = s.balls.filter((b) => !b.out && !b.fled).map((b) => ({ id: b.id, side: b.side, p: d.screenOf({ ball: b.id }) })); return { paused: d.pause(true), distance: s.camera.distance, list: all.filter((b) => b.side === 0 && b.p[0] > 8 && b.p[0] < innerWidth - 8 && b.p[1] > 8 && b.p[1] < innerHeight - 8 && document.elementFromPoint(b.p[0], b.p[1])?.tagName === 'CANVAS').map((b) => ({ ...b, nearest: Math.min(...all.filter((o) => o.id !== b.id).map((o) => Math.hypot(o.p[0] - b.p[0], o.p[1] - b.p[1]))) })) }; }, NEAR);
  out.T = { paused: balls.paused, distance: balls.distance, tapped: 0, apart: { n: 0, picked: 0 }, close: { n: 0, picked: 0 }, misses: [] };
  for (const bl of balls.list.slice(0, 24)) {
    const again = await inner.evaluate((id) => window.__diorama.screenOf({ ball: id }), bl.id);
    if (touch) await page.touchscreen.tap(again[0] + fr[0], again[1] + fr[1]); else await page.mouse.click(again[0] + fr[0], again[1] + fr[1]);
    await page.waitForTimeout(220);
    const sel = await inner.evaluate(() => window.__diorama.state().selected);
    const ok = sel.length === 1 && sel[0] === bl.id; const g = bl.nearest >= NEAR ? out.T.apart : out.T.close; g.n++; if (ok) g.picked++; else out.T.misses.push({ id: bl.id, nearest: +bl.nearest.toFixed(1), selected: sel.slice(0, 4), moved: +Math.hypot(again[0] - bl.p[0], again[1] - bl.p[1]).toFixed(1) });
    out.T.tapped++;
  }
  out.T.cameraAfter = await inner.evaluate(() => window.__diorama.state().camera.distance);
  await shot(page, `${L}_tapped.png`);
} catch (e) { out.error = String(e.stack ?? e).slice(0, 600); try { await shot(page, `${L}_error.png`); } catch {} }
console.log(JSON.stringify(out, null, 1)); save(`c101_open_${seed}_${W}x${H}.json`, out); await b.close();
