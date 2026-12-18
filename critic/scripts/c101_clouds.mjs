// Critic run 101 (new; R394 to R397: the dive, the clouds, the note and the way back): a 1938 world played as TAG, stepped DAYS days, the first
// battle of the player's found and "Fight this battle" pressed, then, by MODE:
//  leave   under the closed clouds "Leave" pressed: is the map back where it was (scale, centre), paused, no overlay, no summary, the hash held;
//  escape  under the closed clouds Escape pressed, and a tap in the middle of the view: what the page does;
//  rotate  under the closed clouds the phone turned (W x H to H x W); once shown: the diorama's controls inside its window, the field's share,
//          then turned back; then left: the map's panels inside the window;
//  twice   pressed, left under the clouds, pressed again at once, five times: errors, and does the fifth open.
// Usage: BASE=... node critic/scripts/c101_clouds.mjs <seed> <W> <H> <touch|desk> <TAG> <DAYS> <MODE>
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [seed, W, H] = process.argv.slice(2, 5).map(Number), touch = process.argv[5] === 'touch', TAG = process.argv[6] ?? 'JAP', DAYS = +(process.argv[7] ?? 20), MODE = process.argv[8] ?? 'leave';
const L = `c101clouds_${MODE}${process.env.SUF ?? ''}_${seed}_${W}x${H}`; const out = { seed, W, H, touch, TAG, DAYS, MODE, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 5000 }); else await loc.click({ timeout: 5000 }); return 'ok'; } catch (e) { return e.message.split('\n')[0].slice(0, 200); } };
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; const t = w.view.lastTick + h; await w.sim.step(h); for (let i = 0; i < 400 && w.view.lastTick < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
const cam = () => page.evaluate(async () => { const w = window.__warsim; const c = w.view.controller?.cam ?? w.view.cam ?? null; return { cam: c ? { cx: +c.cx.toFixed(2), cy: +c.cy.toFixed(2), scale: +c.scale.toFixed(3) } : null, paused: w.hud.paused.value, tick: w.view.lastTick, overlay: document.querySelector('[data-testid="battle-overlay"]')?.getAttribute('data-shown') ?? null, clouds: document.querySelector('[data-testid="battle-clouds"]')?.getAttribute('data-clouds') ?? null, cloudsCls: document.querySelector('[data-testid="battle-clouds"]')?.className ?? null, summary: !!document.querySelector('[data-testid="battle-summary"]'), diorama: !!w.hud.diorama.value, panel: document.querySelector('[data-testid="formation-panel"]') ? [document.querySelector('[data-testid="formation-panel"]').getAttribute('data-compact'), document.querySelector('[data-testid="formation-diorama"]')?.innerText ?? null] : null, hash: (await w.sim.hash()).hash }; });
const frameOf = () => page.frames().find((f) => f.url().includes('diorama.html'));
const closed = () => page.waitForSelector('[data-testid="battle-clouds"][data-clouds="closed"]', { timeout: 30000 });
const findBattle = () => page.evaluate(async () => { const w = window.__warsim, p = w.hud.stats.value.player; for (let id = 1; id < 6000; id++) { const t = w.view.formationTitle(id); if (!t || t.nation !== p) continue; const g = await w.sim.gameBattle(id); if (g) return id; } return 0; });
const outsideOf = (f) => f.evaluate(() => { const els = [...document.querySelectorAll('#hud button, #hud select, #hud .panel, #hud .hint, [data-testid]')].filter((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && +c.opacity > 0.05; }); let n = 0, c = 0; for (let y = 0.5; y < 20; y++) for (let x = 0.5; x < 20; x++) { n++; if (document.elementFromPoint((x / 20) * innerWidth, (y / 20) * innerHeight)?.tagName === 'CANVAS') c++; } return { win: [innerWidth, innerHeight], canvas: (() => { const k = document.querySelector('canvas'); const r = k.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), k.width, k.height]; })(), outside: els.filter((e) => { const r = e.getBoundingClientRect(); return r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5; }).map((e) => [e.dataset.testid ?? e.className, ...[e.getBoundingClientRect()].map((r) => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)])]), fieldShare: c / n }; });
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on&play=${TAG}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  const got = page.getByTestId('first-cue-close'); if (await got.count()) await press(got.first());
  await page.evaluate(() => { window.__warsim.settings.nukePause.value = false; });
  await step(DAYS * 24);
  const ID = await findBattle(); if (!ID) throw new Error('no battle');
  await page.evaluate((id) => window.__warsim.hud.selectFormation(id), ID); await page.waitForTimeout(Number(process.env.SETTLE ?? 1200));
  out.before = await cam(); await shot(page, `${L}_0.png`);
  const btn = page.getByTestId('formation-diorama');
  if (MODE === 'leave' || MODE === 'escape') {
    out.press = await press(btn); const t0 = Date.now();
    out.btnAt150 = await page.waitForTimeout(150).then(() => page.evaluate(() => document.querySelector('[data-testid="formation-diorama"]')?.innerText ?? null));
    await closed(); out.msToClosed = Date.now() - t0; await page.waitForTimeout(250); await shot(page, `${L}_1_closed.png`);
    out.note = await page.evaluate(() => { const n = document.querySelector('.battle-clouds-note'); const r = n?.getBoundingClientRect(); const lb = document.querySelector('[data-testid="battle-preparing-leave"]')?.getBoundingClientRect(); return n ? { text: n.innerText.replace(/\s+/g, ' '), box: [r.left, r.top, r.width, r.height].map(Math.round), leave: lb ? [lb.left, lb.top, lb.width, lb.height].map(Math.round) : null, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight } : null; });
    if (MODE === 'leave') out.leave = await press(page.getByTestId('battle-preparing-leave'));
    else { await page.keyboard.press('Escape'); await page.waitForTimeout(300); out.afterEscape = await cam(); if (touch) await page.touchscreen.tap(W / 2, H / 2); else await page.mouse.click(W / 2, H / 2); await page.waitForTimeout(300); out.afterTap = await cam(); await page.keyboard.press('Space'); await page.waitForTimeout(300); out.afterSpace = await cam(); }
    await page.waitForTimeout(4000); out.after4s = await cam(); await shot(page, `${L}_2_after.png`);
    if (process.env.SETTLE) { await page.waitForTimeout(5000); out.after9s = await cam(); await shot(page, `${L}_3_after9.png`); }
    if (MODE === 'escape' && out.after4s.overlay === null && out.after4s.clouds === 'closed') { await page.waitForTimeout(15000); out.after19s = await cam(); }
    if (await page.locator('[data-testid="battle-overlay"][data-shown="1"]').count()) { out.leaveShown = await press(page.getByTestId('battle-overlay-leave')); await page.waitForTimeout(4000); out.afterLeaveShown = await cam(); }
    out.sameCam = JSON.stringify(out.before.cam) === JSON.stringify((out.afterLeaveShown ?? out.after4s).cam); out.sameHash = out.before.hash === (out.afterLeaveShown ?? out.after4s).hash;
  } else if (MODE === 'running') {
    // The game running at SPEED (a level of the HUD's): from the press, when the game pauses, when the button's words change, when the clouds close.
    await page.evaluate((lv) => { const h = window.__warsim.hud; h.setSpeedLevel(lv); if (h.paused.value) h.togglePause(); }, Number(process.env.SPEED ?? 1));
    await page.waitForTimeout(1500);
    await page.evaluate(() => { const tl = (window.__tl = []); let t0 = null, last = ''; document.addEventListener('pointerdown', () => { if (t0 === null) t0 = performance.now(); }, true); const f = () => { if (t0 !== null) { const c = document.querySelector('[data-testid="battle-clouds"]'); const b = document.querySelector('[data-testid="formation-diorama"]'); const o = document.querySelector('[data-testid="formation-diorama-over"]'); const s = JSON.stringify({ clouds: c?.getAttribute('data-clouds') ?? null, btn: b ? b.innerText.replace(/\s+/g, ' ') : null, disabled: b ? b.disabled : null, over: o ? o.innerText : null, paused: window.__warsim.hud.paused.value, tick: window.__warsim.view.lastTick, shown: document.querySelector('[data-testid="battle-overlay"]')?.getAttribute('data-shown') ?? null }); if (s !== last) { tl.push({ ms: Math.round(performance.now() - t0), ...JSON.parse(s) }); last = s; } } if (tl.length < 60) requestAnimationFrame(f); }; requestAnimationFrame(f); });
    out.press = await press(btn);
    await page.waitForTimeout(15000); out.timeline = await page.evaluate(() => window.__tl); await shot(page, `${L}_after15.png`);
    out.end = await cam();
  } else if (MODE === 'again') {
    // Pressed, left under the clouds, pressed again GAP ms later, left again; then 15 s of nothing: is the map back where it was before the first press?
    out.rounds = [];
    for (let k = 0; k < 2; k++) { const r = { press: await press(btn) }; await closed(); r.leave = await press(page.getByTestId('battle-preparing-leave')); await page.waitForTimeout(Number(process.env.GAP ?? 300)); r.state = await cam(); out.rounds.push(r); }
    await page.waitForTimeout(8000); out.after8s = await cam(); await page.waitForTimeout(7000); out.after15s = await cam(); await shot(page, `${L}_after15.png`);
    out.sameCam = JSON.stringify(out.before.cam) === JSON.stringify(out.after15s.cam); out.still = JSON.stringify(out.after8s.cam) === JSON.stringify(out.after15s.cam);
  } else if (MODE === 'rotate') {
    out.press = await press(btn); await closed(); await page.setViewportSize({ width: H, height: W }); await page.waitForTimeout(500); await shot(page, `${L}_1_turnedUnderClouds.png`);
    await page.waitForSelector('[data-testid="battle-overlay"][data-shown="1"]', { timeout: 120000 }); const inner = frameOf(); await inner.waitForFunction(() => window.__diorama?.ready === true, null, { timeout: 120000 });
    await page.waitForTimeout(6000); out.turned = await outsideOf(inner); await shot(page, `${L}_2_turned.png`);
    await page.setViewportSize({ width: W, height: H }); await page.waitForTimeout(2500); out.turnedBack = await outsideOf(inner); await shot(page, `${L}_3_back.png`);
    await page.setViewportSize({ width: H, height: W }); await page.waitForTimeout(1500);
    out.leave = await press(page.getByTestId('battle-overlay-leave')); await page.waitForTimeout(5000); out.afterLeave = await cam(); await shot(page, `${L}_4_left.png`);
    out.mapOutside = await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1) && getComputedStyle(e).visibility !== 'hidden'; }).map((e) => e.dataset.testid).slice(0, 15));
  } else if (MODE === 'twice') {
    out.rounds = [];
    for (let k = 0; k < 5; k++) { const r = { press: await press(btn) }; try { await closed(); await page.waitForTimeout(k * 150); r.leave = await press(page.getByTestId('battle-preparing-leave')); } catch (e) { r.err = String(e).slice(0, 150); } await page.waitForTimeout(k % 2 ? 300 : 2500); r.state = await cam(); out.rounds.push(r); if (r.state.overlay === '1') { await press(page.getByTestId('battle-overlay-leave')); await page.waitForTimeout(3000); } }
    await page.waitForTimeout(3000); out.settled = await cam(); out.finalPress = await press(btn);
    try { await page.waitForSelector('[data-testid="battle-overlay"][data-shown="1"]', { timeout: 120000 }); await frameOf().waitForFunction(() => window.__diorama?.ready === true, null, { timeout: 60000 }); out.finalOpened = true; await page.waitForTimeout(5000); out.finalBalls = await frameOf().evaluate(() => window.__diorama.state().balls.length); } catch (e) { out.finalOpened = String(e).slice(0, 200); }
    await shot(page, `${L}_final.png`); out.end = await cam();
  }
} catch (e) { out.error = String(e.stack ?? e).slice(0, 600); try { await shot(page, `${L}_error.png`); } catch {} }
console.log(JSON.stringify(out, null, 1)); save(`c101_clouds_${MODE}${process.env.SUF ?? ''}_${seed}_${W}x${H}.json`, out); await b.close();
