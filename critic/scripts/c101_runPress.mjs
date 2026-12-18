// Critic run 101 (new; R383, R396, run 100's R100-N4): "Fight this battle" pressed in a RUNNING game, as a player watching a war presses it.
// A 1938 world played as TAG, stepped DAYS days; then, N times: the game paused, the first formation of the player's with a battle selected (from
// the id after the last), the game set running at SPEED (a HUD level), WAIT ms let pass (the player reads the panel), then the yellow button
// pressed if it is still there. Sampled each frame from the press: the tick, paused, the button's words, the "over" words, the clouds. Counted:
// presses that opened the battle, presses that found it over, and how long after the press the page first said either.
// Usage: BASE=... node critic/scripts/c101_runPress.mjs <seed> <W> <H> <touch|desk> <TAG> <DAYS> [N=6] [SPEED=1] [WAIT=1500]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [seed, W, H] = process.argv.slice(2, 5).map(Number), touch = process.argv[5] === 'touch', TAG = process.argv[6] ?? 'JAP', DAYS = +(process.argv[7] ?? 20), N = +(process.argv[8] ?? 6), SPEED = +(process.argv[9] ?? 1), WAIT = +(process.argv[10] ?? 1500);
const L = `c101runPress_${seed}_${W}x${H}_s${SPEED}_w${WAIT}`; const out = { seed, W, H, touch, TAG, DAYS, N, SPEED, WAIT, errors: [], rounds: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 3000 }); else await loc.click({ timeout: 3000 }); return 'ok'; } catch (e) { return e.message.split('\n')[0].slice(0, 160); } };
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; const t = w.view.lastTick + h; await w.sim.step(h); for (let i = 0; i < 400 && w.view.lastTick < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on&play=${TAG}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  const got = page.getByTestId('first-cue-close'); if (await got.count()) await press(got.first());
  await page.evaluate(() => { window.__warsim.settings.nukePause.value = false; });
  await step(DAYS * 24);
  let from = 1;
  for (let k = 0; k < N; k++) {
    const r = {};
    await page.evaluate(() => { const h = window.__warsim.hud; if (!h.paused.value) h.togglePause(); }); await page.waitForTimeout(600);
    const f = await page.evaluate(async (from) => { const w = window.__warsim, p = w.hud.stats.value.player; for (let id = from; id < 6000; id++) { const t = w.view.formationTitle(id); if (!t || t.nation !== p) continue; const g = await w.sim.gameBattle(id); if (g) return { id, tick: g.tick, place: g.place }; } return null; }, from);
    if (!f) { r.none = true; out.rounds.push(r); await step(24 * 5); from = 1; continue; }
    from = f.id + 1; r.found = f;
    await page.evaluate((id) => window.__warsim.hud.selectFormation(id), f.id); await page.waitForTimeout(700);
    r.offeredPaused = (await page.locator('[data-testid="formation-diorama"]').count()) > 0;
    await page.evaluate((lv) => { const h = window.__warsim.hud; h.setSpeedLevel(lv); if (h.paused.value) h.togglePause(); }, SPEED);
    await page.waitForTimeout(WAIT);
    r.atPress = await page.evaluate(async (id) => { const w = window.__warsim; return { viewTick: w.view.lastTick, button: !!document.querySelector('[data-testid="formation-diorama"]'), over: document.querySelector('[data-testid="formation-diorama-over"]')?.innerText ?? null, speed: w.hud.speed?.value ?? null }; }, f.id);
    if (!r.atPress.button) { r.outcome = 'no button at the press'; out.rounds.push(r); continue; }
    await page.evaluate(() => { const tl = (window.__tl = []); let t0 = null, last = ''; const dn = () => { if (t0 === null) t0 = performance.now(); }; document.addEventListener('pointerdown', dn, { capture: true, once: true }); const fr = () => { if (t0 !== null) { const c = document.querySelector('[data-testid="battle-clouds"]'); const bt = document.querySelector('[data-testid="formation-diorama"]'); const o = document.querySelector('[data-testid="formation-diorama-over"]'); const s = JSON.stringify({ clouds: c?.getAttribute('data-clouds') ?? null, btn: bt ? bt.innerText.replace(/\s+/g, ' ') : null, over: o ? o.innerText.slice(0, 30) : null, paused: window.__warsim.hud.paused.value, tick: window.__warsim.view.lastTick, dio: !!window.__warsim.hud.diorama.value }); if (s !== last) { tl.push({ ms: Math.round(performance.now() - t0), ...JSON.parse(s) }); last = s; } } if (tl.length < 40 && (t0 === null || performance.now() - t0 < 6000)) requestAnimationFrame(fr); }; requestAnimationFrame(fr); });
    r.press = await press(page.getByTestId('formation-diorama'));
    await page.waitForTimeout(6500);
    r.timeline = await page.evaluate(() => window.__tl);
    const said = r.timeline.find((t) => t.over || /Preparing/.test(t.btn ?? '') || t.dio);
    r.firstWordMs = said ? said.ms : null; r.pausedMs = (r.timeline.find((t) => t.paused) ?? {}).ms ?? null;
    r.ticksOn = r.timeline.length ? r.timeline[r.timeline.length - 1].tick - r.atPress.viewTick : null;
    r.outcome = r.timeline.some((t) => t.over) ? 'over' : r.timeline.some((t) => t.dio) ? 'opened' : 'nothing';
    if (k === 0 || r.outcome !== 'opened') await shot(page, `${L}_r${k}_${r.outcome}.png`);
    if (r.outcome === 'opened') { try { await page.waitForSelector('[data-testid="battle-clouds"][data-clouds="closed"]', { timeout: 20000 }); await press(page.getByTestId('battle-preparing-leave')); } catch { if (await page.locator('[data-testid="battle-overlay-leave"]').count()) await press(page.getByTestId('battle-overlay-leave')); } await page.waitForTimeout(4500); if (await page.locator('[data-testid="battle-overlay"]').count()) { await press(page.getByTestId('battle-overlay-leave')); await page.waitForTimeout(4000); } }
    out.rounds.push(r);
  }
  const rs = out.rounds.filter((r) => r.outcome);
  out.count = { pressed: rs.filter((r) => r.press === 'ok').length, opened: rs.filter((r) => r.outcome === 'opened').length, over: rs.filter((r) => r.outcome === 'over').length, nothing: rs.filter((r) => r.outcome === 'nothing').length, noButton: rs.filter((r) => r.outcome === 'no button at the press').length, firstWordMs: rs.map((r) => r.firstWordMs).filter((x) => x != null) };
} catch (e) { out.error = String(e.stack ?? e).slice(0, 600); }
console.log(JSON.stringify(out, null, 1)); save(`c101_runPress_${seed}_${W}x${H}_s${SPEED}_w${WAIT}.json`, out); await b.close();
