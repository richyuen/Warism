// Critic run 100: run 99's c99_seaMeet.mjs, its file names c100, and on a phone the drawer (sea-fold) opened before "All" (R349: the orders folded behind ☰).
// Critic run 97 (new; ADR-1294, ADR-1295): the played nation's fleet meets the enemy at one supported size. Japan played on a 1938 world; a
// Japanese and a Chinese battle squadron set down 20 km apart in the open Pacific (the builder's spec's setup: a natural meeting of a played
// nation's fleet is some 10 to 30 hours in four years, ADR-1295's own measure), the game then run at speed LEVEL. Read and pictured:
//  A the game pauses itself; the notice's box, what is on top of it, its text and buttons (28 px on touch), the date;
//  B "Go to": the fleet's panel with "Fight this battle";
//  C "Fight this battle" (the notice's if it is still there, else the panel's): seconds to the overlay; the sea's page in its frame: controls
//    outside the frame or under the overlay's bar or under 28 px on touch, the hint's words, frames a second;
//  D one order by hand in the frame: every ship picked by the page's button, a press on an enemy ship (tap, or right-click on the desk):
//    how many of the player's ships aim at it;
//  E fought on to the end by the page's AI; the end card; "to the game"; the summary card; the hash moved; no refusal;
//  F the game run on 30 hours at the same speed: does it pause again (once a day at most), errors.
// Usage: BASE=... node critic/scripts/c99_seaMeet.mjs <seed> <W> <H> <touch|desk> [LEVEL=4]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], touch = process.argv[5] === 'touch', LEVEL = +(process.argv[6] ?? 4);
const L = `c100sea_${seed}_${W}x${H}`;
const out = { seed, W, H, touch, LEVEL, errors: [], shots: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const snap = async (n) => { await page.waitForTimeout(300); out.shots.push(await shot(page, `${L}_${n}.png`)); };
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 5000 }); else await loc.click({ timeout: 5000 }); return 'ok'; } catch (e) { return (e.message.match(/.*intercepts pointer.*/) ?? [e.message.split('\n')[0]])[0].trim().slice(0, 200); } };
const boxOf = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, onTop: !!t && (e === t || e.contains(t)) ? 'itself' : (t?.closest('[data-testid]')?.dataset.testid ?? t?.className ?? 'nothing'), text: (e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 400) }; }, sel);
const hashNow = () => page.evaluate(async () => (await window.__warsim.sim.hash()).hash);
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.hud.templates.value.length > 0, null, { timeout: 180000 });
  await page.evaluate(() => { window.__warsim.settings.nukePause.value = false; });
  out.setting = await page.evaluate(() => Object.fromEntries(Object.entries(window.__warsim.settings).filter(([k]) => /sea/i.test(k)).map(([k, v]) => [k, v?.value])));
  const ids = await page.evaluate(() => { const n = window.__warsim.hud.stats.value.nations; const f = (x) => n.find((y) => y.name === x || y.name === `nation.${x}`)?.id ?? 0; return { jap: f('JAP'), chi: f('CHI') }; });
  out.ids = ids;
  await page.evaluate(async ({ jap, chi }) => {
    const { sim, view, hud } = window.__warsim;
    const { w, h } = view.geo;
    const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180));
    const top = miller(80), bottom = miller(-64.16507274496172);
    const x = ((152 + 180) / 360) * w, y = ((top - miller(30)) / (top - bottom)) * h, km = (40075 * Math.cos((30 * Math.PI) / 180)) / w;
    const template = (key) => hud.templates.value.findIndex((t) => t.nameKey === key);
    await sim.step(1);
    sim.command({ kind: 'setPlayer', nation: jap });
    await sim.step(1);
    sim.command({ kind: 'spawnFleet', nation: jap, x, y, template: template('template.battle_squadron'), free: true });
    sim.command({ kind: 'spawnFleet', nation: chi, x: x + 20 / km, y, template: template('template.battle_squadron'), free: true });
  }, ids);
  await page.waitForFunction((j) => window.__warsim.hud.stats.value?.player === j, ids.jap, { timeout: 20000 });
  const t0 = Date.now();
  await page.evaluate((lv) => { const h = window.__warsim.hud; h.setSpeedLevel(lv); if (h.paused.value) h.togglePause(); }, LEVEL);
  await page.waitForFunction(() => window.__warsim.hud.paused.value === true && !!document.querySelector('[data-testid="sea-meet"]'), null, { timeout: 120000 });
  // A.
  out.A = { secondsToPause: (Date.now() - t0) / 1000, tick: await page.evaluate(() => window.__warsim.view.lastTick), date: await page.evaluate(() => document.querySelector('[data-testid="date"]')?.innerText ?? null), notice: await boxOf('[data-testid="sea-meet"]'), fight: await boxOf('[data-testid="sea-meet-fight"]'), go: await boxOf('[data-testid="sea-meet-goto"]'), close: await boxOf('[data-testid="sea-meet-close"]') };
  await snap('A_notice');
  // B.
  out.B = { go: await press(page.getByTestId('sea-meet-goto')) };
  await page.waitForTimeout(1200);
  out.B.panel = await boxOf('[data-testid="formation-panel"]'); out.B.button = await boxOf('[data-testid="formation-diorama"]'); out.B.noticeStill = await page.locator('[data-testid="sea-meet"]').count();
  out.B.mpp = await page.evaluate(() => Math.round(window.__warsim.view.metresPerPx));
  await snap('B_goto');
  // C.
  const h0 = await hashNow();
  const tc = Date.now();
  out.C = { press: out.B.noticeStill ? await press(page.getByTestId('sea-meet-fight')) : await press(page.getByTestId('formation-diorama')) };
  await page.waitForSelector('[data-testid="battle-overlay"][data-shown="1"]', { timeout: 180000 });
  const inner = page.frames().find((f) => f.url().includes('diorama.html'));
  await inner.waitForFunction(() => window.__sea?.ready === true, null, { timeout: 180000 });
  out.C.secondsToShown = (Date.now() - tc) / 1000;
  out.C.noticeGone = (await page.locator('[data-testid="sea-meet"]').count()) === 0;
  await page.waitForTimeout(2500); await snap('C_open');
  const bar = await page.evaluate(() => { const f = document.querySelector('[data-testid="battle-overlay-frame"]').getBoundingClientRect(); const o = document.querySelector('[data-testid="battle-overlay"]'); return { frame: [f.left, f.top, f.width, f.height].map(Math.round), kids: [...o.children].filter((e) => e.tagName !== 'IFRAME').map((e) => { const r = e.getBoundingClientRect(); return { cls: String(e.className), text: (e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 120), box: [r.left, r.top, r.width, r.height].map(Math.round) }; }) }; });
  const els = await inner.evaluate(() => [...document.querySelectorAll('#hud button, #hud select, #hud input, #hud label, #hud > *, [data-testid]')].filter((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; }).map((e) => { const r = e.getBoundingClientRect(); return { tag: e.tagName, id: e.dataset.testid ?? '', text: (e.innerText || e.title || '').replace(/\s+/g, ' ').slice(0, 60), box: [r.left, r.top, r.width, r.height].map(Math.round), outside: r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 }; }));
  const under = [];
  for (const k of bar.kids) for (const e of els) { if (!['BUTTON', 'SELECT', 'INPUT', 'LABEL'].includes(e.tag)) continue; const a = [e.box[0] + bar.frame[0], e.box[1] + bar.frame[1], e.box[2], e.box[3]]; const ox = Math.min(a[0] + a[2], k.box[0] + k.box[2]) - Math.max(a[0], k.box[0]), oy = Math.min(a[1] + a[3], k.box[1] + k.box[3]) - Math.max(a[1], k.box[1]); if (ox > 2 && oy > 2) under.push({ control: e.id || e.text, by: k.cls, px: [Math.round(ox), Math.round(oy)] }); }
  out.C.layout = { bar, frameWin: await inner.evaluate(() => [innerWidth, innerHeight]), outside: els.filter((e) => e.outside).map((e) => ({ c: e.id || e.text, box: e.box })), underBar: under, small: touch ? els.filter((e) => e.tag === 'BUTTON' && (e.box[3] < 28 || e.box[2] < 28)).map((e) => ({ c: e.id || e.text, box: e.box })) : [] };
  out.C.fieldShare = await inner.evaluate((() => { let n = 0, c = 0; for (let y = 0.5; y < 20; y++) for (let x = 0.5; x < 20; x++) { n++; if (document.elementFromPoint((x / 20) * innerWidth, (y / 20) * innerHeight)?.tagName === 'CANVAS') c++; } return +(c / n).toFixed(2); }));
  out.C.hint = await inner.evaluate(() => [...document.querySelectorAll('#hud *')].filter((e) => e.children.length === 0 && /right-click|click|wheel|WASD/i.test(e.textContent ?? '') && e.getBoundingClientRect().width > 0).map((e) => e.textContent.replace(/\s+/g, ' ').slice(0, 220)).slice(0, 4));
  out.C.fps = await inner.evaluate(() => new Promise((done) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < 5000) requestAnimationFrame(f); else done({ fps: +((n * 1000) / (t - t0)).toFixed(1), worstMs: Math.round(worst) }); }; requestAnimationFrame(f); }));
  out.C.state = await inner.evaluate(() => { const s = window.__sea.state(); return { title: s.title, ofGame: s.ofGame, minute: s.minute, ships: [0, 1].map((k) => s.ships.filter((x) => x.side === k).length), auto: s.auto }; });
  out.C.hashHeld = (await hashNow()) === h0;
  out.C.leavingAtOpen = await inner.evaluate(() => { const s = window.__sea.state(); return [0, 1].map((k) => s.ships.some((x) => x.side === k && x.leaving)); });
  // D.
  const read = () => inner.evaluate(() => { const s = window.__sea.state(); const mine = s.ships.filter((x) => x.side === 0 && !x.out); return { picked: s.selected.length, mine: mine.length, targets: mine.map((x) => x.target) }; });
  await inner.evaluate(() => window.__sea.pause(true));
  if (touch && await inner.locator('[data-testid="sea-fold"]').isVisible()) { out.foldPress = await press(inner.locator('[data-testid="sea-fold"]')); await page.waitForTimeout(300); }
  const all = inner.locator('[data-testid="sea-all"]');
  out.D = { all: await press(all) };
  await page.waitForTimeout(300);
  out.D.afterAll = await read();
  const foe = await inner.evaluate(() => { const s = window.__sea.state(); for (const x of s.ships.filter((y) => y.side === 1 && !y.out)) { const p = window.__sea.screenOf(x.id); if (p[0] > 20 && p[1] > 20 && p[0] < innerWidth - 20 && p[1] < innerHeight - 20 && document.elementFromPoint(p[0], p[1])?.tagName === 'CANVAS') return { id: x.id, p }; } return null; });
  out.D.foe = foe;
  if (foe) { const X = foe.p[0] + bar.frame[0], Y = foe.p[1] + bar.frame[1]; if (touch) await page.touchscreen.tap(X, Y); else await page.mouse.click(X, Y, { button: 'right' }); await page.waitForTimeout(400); out.D.afterPressOnEnemy = await read(); out.D.aimedAtIt = out.D.afterPressOnEnemy.targets.filter((t) => t === foe.id).length; await snap('D_order'); }
  await inner.evaluate(() => window.__sea.pause(false));
  // E.
  out.E = { fought: await inner.evaluate(async () => { const d = window.__sea; let i = 0; for (; i < 3000 && !d.state().over; i++) { d.step(5); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 0)); } const s = d.state(); return { steps: i, over: s.over, minute: s.minute, leavingBySide: [0, 1].map((k) => s.ships.some((x) => x.side === k && x.leaving)), left: [0, 1].map((k) => s.ships.filter((x) => x.side === k && !x.out).length), result: d.result() }; }) };
  await page.waitForTimeout(1500);
  out.E.end = await inner.evaluate(() => { const e = document.querySelector('[data-testid="sea-end"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, text: e.innerText.replace(/\s+/g, ' ').slice(0, 500), buttons: [...e.querySelectorAll('button')].map((x) => { const q = x.getBoundingClientRect(); return { id: x.dataset.testid, text: x.innerText, box: [q.left, q.top, q.width, q.height].map(Math.round), inside: q.left >= 0 && q.top >= 0 && q.right <= innerWidth + 0.5 && q.bottom <= innerHeight + 0.5 }; }) }; });
  await snap('E_end');
  out.E.take = await press(inner.locator('[data-testid="sea-to-game"]'));
  await page.waitForTimeout(1500);
  out.E.overlayGone = (await page.locator('[data-testid="battle-overlay"]').count()) === 0;
  out.E.summary = await boxOf('[data-testid="battle-summary"]');
  out.E.refusal = await page.evaluate(() => window.__warsim.hud.refusal.value);
  out.E.hashMoved = (await hashNow()) !== h0;
  out.E.tickSame = (await page.evaluate(() => window.__warsim.view.lastTick)) === out.A.tick;
  await snap('E_summary');
  if (out.E.summary) out.E.close = await press(page.getByTestId('battle-summary-close'));
  // F.
  await page.waitForTimeout(1000);
  await page.evaluate((lv) => { const h = window.__warsim.hud; h.setSpeedLevel(lv); if (h.paused.value) h.togglePause(); }, LEVEL);
  const tick0 = out.A.tick; let pausedAgain = null;
  for (let i = 0; i < 240; i++) { await page.waitForTimeout(500); const s = await page.evaluate(() => ({ p: window.__warsim.hud.paused.value, t: window.__warsim.view.lastTick, n: !!document.querySelector('[data-testid="sea-meet"]') })); if (s.p) { pausedAgain = { afterHours: s.t - tick0, notice: s.n }; break; } if (s.t - tick0 >= 30) break; }
  out.F = { pausedAgain, tick: await page.evaluate(() => window.__warsim.view.lastTick) - tick0 };
  await snap('F_on');
} catch (e) { out.error = String(e.stack ?? e).slice(0, 700); try { await snap('error'); } catch {} }
console.log(JSON.stringify(out, null, 1));
save(`c100_sea_${seed}_${W}x${H}.json`, out); await b.close(); console.log('done:');
