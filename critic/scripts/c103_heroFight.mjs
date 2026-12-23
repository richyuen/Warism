// Critic run 101: run 99's probe (c99_fight.mjs) under c101 names, with: KIND=armour (a battle with tanks in it), the panel opened by a tap on
// the map on touch (R393: folded?), the clouds' timeline from the press (R396, R397), a key and a tap under the clouds, the opening's frames
// (R404: how many of each side in view as the diorama takes over and when it settles), the men of the result against the end card, the summary
// card and the panel (R382, R400), the summary's overlapping words (R381) and its background (R385).
// Critic run 99: run 98's probe (c98_fight.mjs) unchanged but for its file names (c99).
// Critic run 97 (new; the newest feature, ADR-1281 to 1291): "Fight this battle" from the game at one supported size, off the builder's spec
// (which runs at 1600 x 900 on seed 5381). A 1938 world opened as the title's Play opens it (?play=<TAG>), stepped DAYS days; the first land
// formation of the played nation that the world gives a battle for (sim.gameBattle) is selected. Read and pictured:
//  A the panel's yellow button (its box, inside the window, what the page has on top of it);
//  B the press with the game running: paused and held (Space), the seconds until the overlay shows, the overlay's bar and frame;
//  C the diorama in its frame: every control's box against the frame's window and against the overlay's bar, its frames a second over 5 s,
//    what the hint says (does it name a mouse to a finger), one order by hand (a tap/click on a ball of the player's, then on the ground);
//  D fought on by its AIs to the end (step), the end card: its buttons inside, "Left to the game";
//  E Back to the game: the summary card (inside, on top, its lines), the formation's men against the result, the tick, no refusal;
//  F the same hour again: is a battle still offered for a formation of the player's at this tick, and does it open (then Leave: nothing changes);
//  G the game resumed, 48 h on: errors.
// Usage: BASE=... node critic/scripts/c99_fight.mjs <seed> <W> <H> <touch|desk> [TAG=JAP] [DAYS=20]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], touch = process.argv[5] === 'touch', TAG = process.argv[6] ?? 'JAP', DAYS = +(process.argv[7] ?? 20);
const L = `c103hfight_${process.env.GOD ? 'god_' : ''}${seed}_${W}x${H}_${TAG}`;
const out = { seed, W, H, touch, TAG, DAYS, errors: [], shots: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const snap = async (n) => { await page.waitForTimeout(300); out.shots.push(await shot(page, `${L}_${n}.png`)); };
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 5000 }); else await loc.click({ timeout: 5000 }); return 'ok'; } catch (e) { return (e.message.match(/.*intercepts pointer.*/) ?? [e.message.split('\n')[0]])[0].trim().slice(0, 200); } };
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; const t = w.view.lastTick + h; await w.sim.step(h); for (let i = 0; i < 400 && w.view.lastTick < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
const boxOf = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, onTop: !!t && (e === t || e.contains(t)) ? 'itself' : (t?.closest('[data-testid]')?.dataset.testid ?? t?.className ?? 'nothing'), text: (e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 400) }; }, sel);
// The first land formation of the played nation with a battle, from `from` on.
const findBattle = (from = 1) => page.evaluate(async (from) => {
  const w = window.__warsim, p = w.hud.stats.value.player;
  for (let id = from; id < 6000; id++) { const t = w.view.formationTitle(id); if (!t || t.nation !== p) continue; const g = await w.sim.gameBattle(id); if (g && (!window.__kind || g.sides.some((s) => s.formations.some((f) => f.elements.some((e) => (window.__kind === 'hero' ? /hero/i : /^tank_|armou?r/i).test(e.unit) && e.strength > 0))))) return { id, x: g.x, y: g.y, units: [...new Set(g.sides.flatMap((s) => s.formations.flatMap((f) => f.elements.filter((e) => e.strength > 0).map((e) => e.unit))))], tick: g.tick, place: g.place, sides: g.sides.map((s) => ({ name: s.name, tag: s.tag, formations: s.formations.length, late: s.formations.filter((f) => f.arrives !== undefined).length, wings: s.wings.length, men: s.formations.reduce((n, f) => n + f.elements.reduce((m, e) => m + e.strength, 0), 0) })) }; }
  return null;
}, from);
const frameOf = () => page.frames().find((f) => f.url().includes('diorama.html'));
const overlayIn = async () => {
  const t0 = Date.now();
  await page.waitForSelector('[data-testid="battle-overlay"][data-shown="1"]', { timeout: 180000 });
  const inner = frameOf();
  await inner.waitForFunction(() => window.__diorama?.ready === true || window.__sea?.ready === true, null, { timeout: 180000 });
  return { inner, seconds: (Date.now() - t0) / 1000 };
};
// Every control and bar of the diorama's page: its box in the frame's window, cut text, and whether the overlay's bar (in the page around) lies over it.
const frameLayout = async (inner) => {
  const bar = await page.evaluate(() => { const f = document.querySelector('[data-testid="battle-overlay-frame"]').getBoundingClientRect(); const o = document.querySelector('[data-testid="battle-overlay"]'); const kids = [...o.children].filter((e) => e.tagName !== 'IFRAME').map((e) => { const r = e.getBoundingClientRect(); return { cls: String(e.className), text: (e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 120), box: [r.left, r.top, r.width, r.height].map(Math.round) }; }); return { frame: [f.left, f.top, f.width, f.height].map(Math.round), kids, win: [innerWidth, innerHeight] }; });
  const els = await inner.evaluate(() => [...document.querySelectorAll('#hud button, #hud select, #hud input, #hud label, #hud > *, [data-testid]')].filter((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && Number(c.opacity) > 0.05; }).map((e) => { const r = e.getBoundingClientRect(); return { tag: e.tagName, id: e.dataset.testid ?? '', cls: String(e.className).slice(0, 30), text: (e.innerText || e.title || '').replace(/\s+/g, ' ').slice(0, 60), box: [r.left, r.top, r.width, r.height].map(Math.round), outside: r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5, cut: e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON' }; }));
  const [fx, fy] = bar.frame;
  const under = [];
  for (const k of bar.kids) for (const e of els) { if (e.tag !== 'BUTTON' && e.tag !== 'SELECT' && e.tag !== 'INPUT' && e.tag !== 'LABEL') continue; const a = [e.box[0] + fx, e.box[1] + fy, e.box[2], e.box[3]]; const ox = Math.min(a[0] + a[2], k.box[0] + k.box[2]) - Math.max(a[0], k.box[0]), oy = Math.min(a[1] + a[3], k.box[1] + k.box[3]) - Math.max(a[1], k.box[1]); if (ox > 2 && oy > 2) under.push({ control: e.id || e.text, by: k.cls, px: [Math.round(ox), Math.round(oy)] }); }
  const small = touch ? els.filter((e) => (e.tag === 'BUTTON' || e.tag === 'SELECT') && (e.box[3] < 28 || e.box[2] < 28)).map((e) => ({ c: e.id || e.text, box: e.box })) : [];
  return { bar, frameWin: await inner.evaluate(() => [innerWidth, innerHeight]), controls: els.length, outside: els.filter((e) => e.outside).map((e) => ({ c: e.id || e.text || e.cls, box: e.box })), cut: els.filter((e) => e.cut).map((e) => e.id || e.text), underBar: under, small };
};
const fps = (inner, ms = 5000) => inner.evaluate((ms) => new Promise((done) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else done({ fps: +((n * 1000) / (t - t0)).toFixed(1), worstMs: Math.round(worst) }); }; requestAnimationFrame(f); }), ms);
const fightOn = (inner) => inner.evaluate(async () => { const d = window.__diorama; let i = 0; for (; i < 6000 && !d.result()?.final; i++) { d.step(1); const lg = document.querySelector('[data-testid="diorama-let-go"]'); if (d.result() && lg && !lg.classList.contains('hidden')) lg.click(); if (i % 40 === 0) await new Promise((r) => setTimeout(r, 0)); } const r = d.result(); return r ? { steps: i, final: r.final, winner: r.winner, formations: r.formations.map((f) => ({ id: f.id, lost: f.lost, men: f.men, retreats: f.retreats, left: f.elements.reduce((n, e) => n + e.strength, 0) })) } : { steps: i, final: false }; });
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on&play=${TAG}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  out.gl = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; });
  // The first cue closed as a player closes it.
  const got = page.getByTestId('first-cue-close'); if (await got.count()) await press(got.first());
  await page.evaluate(() => { window.__warsim.settings.nukePause.value = false; });
  await step(DAYS * 24);
  if (process.env.KIND) await page.evaluate((k) => { window.__kind = k; }, process.env.KIND);
  if (process.env.GOD) await page.evaluate(() => window.__warsim.hud.toggleGod());
  out.found = await findBattle();
  if (!out.found) throw new Error(`no battle of ${TAG}'s after ${DAYS} days`);
  const ID = out.found.id;
  await page.evaluate((id) => window.__warsim.hud.selectFormation(id), ID);
  await page.waitForFunction((id) => window.__warsim.hud.formationInfo.value?.id === id, ID, { timeout: 20000 });
  await page.waitForTimeout(500);
  // A.
  out.A = { button: await boxOf('[data-testid="formation-diorama"]'), panel: await boxOf('[data-testid="formation-panel"]') };
  out.A.menBefore = await page.evaluate(() => window.__warsim.hud.formationInfo.value.strength);
  await snap('A_panel');
  // A2 (R393): on touch, the panel closed and opened again by a tap on the formation where the map draws it.
  if (touch) {
    try {
      await page.evaluate(() => window.__warsim.hud.selectFormation(0)); await page.waitForTimeout(400);
      await page.evaluate(([x, y]) => window.__warsim.view.showPlace(x, y, 120), [out.found.x, out.found.y]); await page.waitForTimeout(2500);
      const at = await page.evaluate((id) => { const v = window.__warsim.view; const hits = []; for (let y = 50; y < innerHeight - 50; y += 4) for (let x = 6; x < innerWidth - 6; x += 4) if (v.formationPick(x, y) === id && document.elementFromPoint(x, y)?.tagName === 'CANVAS') hits.push([x, y]); if (!hits.length) return null; const m = hits.reduce((a, h) => [a[0] + h[0], a[1] + h[1]], [0, 0]).map((n) => n / hits.length); return hits.sort((a, b) => Math.hypot(a[0] - m[0], a[1] - m[1]) - Math.hypot(b[0] - m[0], b[1] - m[1]))[0].concat(hits.length); }, ID);
      out.A2 = { at };
      if (at) {
        await page.touchscreen.tap(at[0], at[1]); await page.waitForTimeout(900);
        out.A2.selected = await page.evaluate(() => window.__warsim.hud.formationInfo.value?.id ?? 0);
        out.A2.panel = await page.evaluate(() => { const e = document.querySelector('[data-testid="formation-panel"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { compact: e.getAttribute('data-compact'), box: [r.left, r.top, r.width, r.height].map(Math.round), text: e.innerText.replace(/\s+/g, ' ').slice(0, 200), buttons: [...e.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().width > 0).map((b) => { const q = b.getBoundingClientRect(); const t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { id: b.dataset.testid, text: (b.innerText || b.title).slice(0, 40), box: [q.left, q.top, q.width, q.height].map(Math.round), onTop: !!t && (b === t || b.contains(t)) }; }) }; });
        await snap('A2_tapped');
      }
      if (out.A2.selected !== ID) { await page.evaluate((id) => window.__warsim.hud.selectFormation(id), ID); await page.waitForTimeout(700); out.A2.fellBack = true; }
    } catch (e) { out.A2 = { ...(out.A2 ?? {}), error: String(e).slice(0, 300) }; await page.evaluate((id) => window.__warsim.hud.selectFormation(id), ID); await page.waitForTimeout(700); }
  }
  // B. Running, then the press.
  await page.evaluate(() => { const h = window.__warsim.hud; h.setSpeedLevel(1); if (h.paused.value) h.togglePause(); });
  out.B = { runningBefore: !(await page.evaluate(() => window.__warsim.hud.paused.value)) };
  await page.evaluate(() => { const tl = (window.__tl = []); const t0 = performance.now(); let last = ''; const f = () => { const c = document.querySelector('[data-testid="battle-clouds"]'); const o = document.querySelector('[data-testid="battle-overlay"]'); const b = document.querySelector('[data-testid="formation-diorama"]'); const s = JSON.stringify({ clouds: c?.getAttribute('data-clouds') ?? null, cls: c ? String(c.className) : null, prep: document.querySelector('[data-testid="battle-preparing"]')?.innerText ?? null, leave: !!document.querySelector('[data-testid="battle-preparing-leave"]'), shown: o?.getAttribute('data-shown') ?? null, btn: b ? (b.innerText || b.title).replace(/\s+/g, ' ').slice(0, 40) : null, paused: window.__warsim.hud.paused.value, scale: +window.__warsim.view.controller?.cam?.scale?.toFixed?.(2) || null }); if (s !== last) { tl.push({ ms: Math.round(performance.now() - t0), ...JSON.parse(s) }); last = s; } if (tl.length < 400) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  out.B.press = await press(page.getByTestId('formation-diorama'));
  await page.waitForTimeout(700); await snap('B_dive');
  // Under the clouds: a picture.
  try { await page.waitForSelector('[data-testid="battle-clouds"][data-clouds="closed"]', { timeout: 20000 }); await snap('B_clouds'); } catch (e) { out.B.cloudsNever = String(e).slice(0, 120); }
  // The opening's frames, from the takeover (R404).
  try {
    for (let i = 0; i < 600 && !frameOf(); i++) await page.waitForTimeout(100);
    const fr0 = frameOf(); await fr0.waitForFunction(() => !!window.__diorama || !!window.__sea, null, { timeout: 120000 });
    await fr0.evaluate(() => { const d = window.__diorama; if (!d) return; const S = (window.__opening = []); const f = () => { const s = d.state(); if (s.tookOver) { const c = (side) => { const of = s.balls.filter((b) => b.side === side && !b.out); return [of.filter((b) => { const [x, y] = d.screenOf({ ball: b.id }); return x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight && document.elementFromPoint(x, y)?.tagName === 'CANVAS'; }).length, of.length]; }; const m = c(0), e = c(1); S.push({ t: Math.round(performance.now()), d: +s.camera.distance.toFixed(1), mine: m[0], ofMine: m[1], enemy: e[0], ofEnemy: e[1] }); } if (S.length < 3600) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  } catch (e) { out.B.openingErr = String(e).slice(0, 200); }
  const o = await overlayIn(); const inner = o.inner; out.B.secondsToShown = o.seconds;
  out.B.paused = await page.evaluate(() => window.__warsim.hud.paused.value);
  out.B.timeline = await page.evaluate(() => window.__tl);
  await page.keyboard.press('Space'); await page.waitForTimeout(200);
  out.B.pausedAfterSpace = await page.evaluate(() => window.__warsim.hud.paused.value);
  out.B.battle = await page.evaluate(() => { const g = window.__warsim.hud.diorama.value.battle; return { tick: g.tick, place: g.place, date: g.date, sides: g.sides.map((s) => [s.name, s.formations.length, s.wings.length]), ids: g.sides.flatMap((s) => s.formations.map((f) => f.id)) }; });
  out.B.hash = await page.evaluate(async () => (await window.__warsim.sim.hash()).hash);
  await page.waitForTimeout(2500); await snap('C_open');
  // C.
  out.opening = await inner.evaluate(() => { const S = window.__opening ?? []; if (!S.length) return null; const pick = (i) => S[Math.min(S.length - 1, i)]; const t0 = S[0].t; const at = (ms) => S.find((x) => x.t - t0 >= ms) ?? S[S.length - 1]; let far = 0; for (let i = 1; i < S.length; i++) far = Math.max(far, S[i].d - S[i - 1].d); const series = []; for (const x of S) if (!series.length || x.t - t0 - series[series.length - 1][0] >= 500) series.push([Math.round(x.t - t0), x.d, x.mine, x.enemy]); return { series, n: S.length, first: S[0], at500: at(500), at1000: at(1000), at2000: at(2000), last: S[S.length - 1], maxEnemyShare: Math.max(...S.map((x) => x.enemy / Math.max(1, x.ofEnemy))), msEnemyOverHalf: S.filter((x) => x.enemy > x.ofEnemy / 2).length ? S.filter((x) => x.enemy > x.ofEnemy / 2).slice(-1)[0].t - t0 : 0, fartherBy: +far.toFixed(2) }; });
  out.C = { layout: await frameLayout(inner), fps: await fps(inner), title: await inner.evaluate(() => window.__diorama.state().title), balls: await inner.evaluate(() => window.__diorama.state().balls.length) };
  out.C.fieldShare = await inner.evaluate((() => { let n = 0, c = 0; for (let y = 0.5; y < 20; y++) for (let x = 0.5; x < 20; x++) { n++; if (document.elementFromPoint((x / 20) * innerWidth, (y / 20) * innerHeight)?.tagName === 'CANVAS') c++; } return +(c / n).toFixed(2); }));
  out.C.hints = await inner.evaluate(() => [...document.querySelectorAll('#hud *')].filter((e) => e.children.length === 0 && /right-click|right click|click|wheel|WASD/i.test(e.textContent ?? '') && e.getBoundingClientRect().width > 0).map((e) => e.textContent.replace(/\s+/g, ' ').slice(0, 220)).slice(0, 5));
  // One order by hand: a ball of the player's on the screen, then the ground 80 px toward the enemy.
  const mine = await inner.evaluate(() => { const d = window.__diorama; for (const x of d.state().balls.filter((y) => y.side === 0 && !y.out && !y.fled)) { const p = d.screenOf({ ball: x.id }); if (p[0] > 30 && p[1] > 60 && p[0] < innerWidth - 30 && p[1] < innerHeight - 60 && document.elementFromPoint(p[0], p[1])?.tagName === 'CANVAS') return { id: x.id, p, goal: x.goal, own: x.own }; } return null; });
  out.C.mine = mine;
  if (mine) {
    const fr = out.C.layout.bar.frame; const X = mine.p[0] + fr[0], Y = mine.p[1] + fr[1];
    if (touch) await page.touchscreen.tap(X, Y); else await page.mouse.click(X, Y);
    await page.waitForTimeout(350);
    out.C.selectedAfterPress = await inner.evaluate(() => window.__diorama.state().selected);
    // Open ground: a point of the field with no ball within 45 px and the canvas on top.
    const gp = await inner.evaluate((() => { const d = window.__diorama; const pts = d.state().balls.filter((y) => !y.out && !y.fled).map((y) => d.screenOf({ ball: y.id })); for (let y = innerHeight * 0.75; y > innerHeight * 0.2; y -= 12) for (let x = innerWidth * 0.15; x < innerWidth * 0.85; x += 12) { if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS' || !d.groundAt(x, y)) continue; if (pts.every((p) => Math.hypot(p[0] - x, p[1] - y) > 45)) return [x, y]; } return null; }));
    out.C.ground = gp;
    const gx = (gp ? gp[0] : mine.p[0] + 90) + fr[0], gy = (gp ? gp[1] : mine.p[1] + 4) + fr[1];
    out.C.groundUnder = await inner.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [gx - fr[0], gy - fr[1]]);
    if (touch) await page.touchscreen.tap(gx, gy); else await page.mouse.click(gx, gy, { button: 'right' });
    await page.waitForTimeout(350);
    out.C.afterOrder = await inner.evaluate((id) => { const x = window.__diorama.state().balls.find((y) => y.id === id); return { goal: x.goal, own: x.own, march: x.march, selected: window.__diorama.state().selected }; }, mine.id);
    await snap('C_order');
  }
  // Run 102 (R431, R451): with GOD=1 the map's God Mode was on: eight light tanks set down for the player's side through the diorama's God Mode.
  if (process.env.GOD) {
    const g = (out.GOD = { before: await inner.evaluate(() => window.__diorama.state().balls.length) });
    if (touch) g.fold = await press(inner.locator('#hud button.fold'));
    g.sw = await press(inner.locator('#hud button.god-switch')); await page.waitForTimeout(300);
    g.side = await press(inner.locator('#hud .panel.god button.side-pick').nth(0)); g.unit = await press(inner.locator('#hud .panel.god button[data-unit="tank_light"]'));
    g.panel = await inner.evaluate(() => { const r = document.querySelector('#hud .panel.god').getBoundingClientRect(); const t = document.querySelector('#hud .top').getBoundingClientRect(); return { box: [r.left, r.top, r.width, r.height].map(Math.round), topEnds: Math.round(t.bottom), win: [innerWidth, innerHeight], small: [...document.querySelectorAll('#hud .panel.god button')].map((e) => { const q = e.getBoundingClientRect(); return [e.innerText, Math.round(q.width), Math.round(q.height)]; }).filter((q) => q[1] < 28 || q[2] < 28) }; });
    await snap('C_god'); const fr = out.C.layout.bar.frame;
    for (let k = 0; k < 8; k++) { const q = await inner.evaluate((k) => { const pts = []; for (let y = innerHeight * 0.3; y < innerHeight * 0.75; y += 25) for (let x = innerWidth * 0.2; x < innerWidth * 0.8; x += 35) if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && window.__diorama.groundAt(x, y)) pts.push([x, y]); return pts[Math.floor((k + 0.5) * pts.length / 8)] ?? null; }, k); if (!q) break; if (touch) await page.touchscreen.tap(q[0] + fr[0], q[1] + fr[1]); else await page.mouse.click(q[0] + fr[0], q[1] + fr[1]); await page.waitForTimeout(250); }
    g.after = await inner.evaluate(() => window.__diorama.state().balls.length); await snap('C_godset'); g.off = await press(inner.locator('#hud .panel.god button.god-off'));
  }
  // D.
  out.D = { result: await fightOn(inner) };
  await page.waitForTimeout(1200);
  out.D.endCard = await inner.evaluate(() => { const e = document.querySelector('#hud .end'); if (!e) return null; const r = e.getBoundingClientRect(); return { box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, text: e.innerText.replace(/\s+/g, ' ').slice(0, 1500), buttons: [...e.querySelectorAll('button')].filter((x) => x.getBoundingClientRect().width > 0).map((x) => { const q = x.getBoundingClientRect(); return { id: x.dataset.testid, text: x.innerText, box: [q.left, q.top, q.width, q.height].map(Math.round), inside: q.left >= 0 && q.top >= 0 && q.right <= innerWidth + 0.5 && q.bottom <= innerHeight + 0.5 }; }) }; });
  for (let i = 0; i < 40 && !/Left to the game/.test(await inner.evaluate(() => document.querySelector('#hud .end')?.innerText ?? '')); i++) await page.waitForTimeout(1000);
  out.D.leftToGame = await inner.evaluate(() => (document.querySelector('#hud .end')?.innerText.match(/Left to the game[^\n]*/g) ?? []));
  out.D.layout = await frameLayout(inner);
  out.D.hashHeld = (await page.evaluate(async () => (await window.__warsim.sim.hash()).hash)) === out.B.hash;
  await snap('D_end');
  // E.
  const back = inner.locator('[data-testid="diorama-back"]');
  out.E = { back: await press(back) };
  await page.waitForTimeout(1500);
  out.E.overlayGone = (await page.locator('[data-testid="battle-overlay"]').count()) === 0;
  out.E.summary = await boxOf('[data-testid="battle-summary"]');
  out.E.card = await page.evaluate(() => { const e = document.querySelector('[data-testid="battle-summary"]'); if (!e) return null; const cs = getComputedStyle(e); const leaves = [...e.querySelectorAll('*')].filter((x) => x.children.length === 0 && (x.textContent ?? '').trim() && x.getBoundingClientRect().width > 0).map((x) => ({ t: x.textContent.trim().slice(0, 40), r: x.getBoundingClientRect() })); const over = []; for (let i = 0; i < leaves.length; i++) for (let j = i + 1; j < leaves.length; j++) { const a = leaves[i].r, b = leaves[j].r; const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (ox > 2 && oy > 2) over.push([leaves[i].t, leaves[j].t, Math.round(ox), Math.round(oy)]); } return { bg: cs.backgroundColor, opacity: cs.opacity, backdrop: cs.backdropFilter, text: e.innerText.slice(0, 1800), overlaps: over.slice(0, 12), scroll: [e.scrollHeight, e.clientHeight] }; });
  await snap('E_summary');
  out.E.refusal = await page.evaluate(() => window.__warsim.hud.refusal.value);
  out.E.menAfter = await page.evaluate(async () => { const h = window.__warsim.hud; h.refreshFormation?.(); await new Promise((r) => setTimeout(r, 600)); return h.formationInfo.value?.strength ?? null; });
  out.E.tickSame = (await page.evaluate(() => window.__warsim.view.lastTick)) === out.B.battle.tick;
  out.E.paused = await page.evaluate(() => window.__warsim.hud.paused.value);
  out.E.close = await press(page.getByTestId('battle-summary-close'));
  await page.waitForTimeout(1500); await snap('E_after');
  // F. The same hour again.
  out.F = { again: await findBattle() };
  if (out.F.again) {
    await page.evaluate((id) => window.__warsim.hud.selectFormation(id), out.F.again.id);
    await page.waitForFunction((id) => window.__warsim.hud.formationInfo.value?.id === id, out.F.again.id, { timeout: 20000 });
    await page.waitForTimeout(500);
    out.F.button = await boxOf('[data-testid="formation-diorama"]');
    if (out.F.button) {
      const h0 = await page.evaluate(async () => (await window.__warsim.sim.hash()).hash);
      out.F.press = await press(page.getByTestId('formation-diorama'));
      const o2 = await overlayIn();
      out.F.secondsToShown = o2.seconds; out.F.sameTick = (await page.evaluate(() => window.__warsim.hud.diorama.value.battle.tick)) === out.B.battle.tick;
      await page.waitForTimeout(1500); await snap('F_second');
      // With AGAIN=n: the same hour's battle fought to its end and accepted, up to n times more, the game never stepping.
      out.F.rounds = [];
      for (let k = 0; k < Number(process.env.AGAIN ?? 0); k++) {
        const inner2 = frameOf();
        const res = await fightOn(inner2);
        await page.waitForTimeout(800);
        const bk = await press(inner2.locator('[data-testid="diorama-back"]'));
        await page.waitForTimeout(1500);
        const sum = await boxOf('[data-testid="battle-summary"]');
        out.F.rounds.push({ round: k + 2, winner: res.winner, formations: res.formations, back: bk, summary: sum?.text, tick: await page.evaluate(() => window.__warsim.view.lastTick), refusal: await page.evaluate(() => window.__warsim.hud.refusal.value) });
        await snap(`F_round${k + 2}`);
        if (sum) await press(page.getByTestId('battle-summary-close'));
        await page.waitForTimeout(1200);
        const next = await findBattle();
        out.F.rounds[out.F.rounds.length - 1].next = next;
        if (!next) break;
        await page.evaluate((id) => window.__warsim.hud.selectFormation(id), next.id);
        await page.waitForFunction((id) => window.__warsim.hud.formationInfo.value?.id === id, next.id, { timeout: 20000 });
        await page.waitForTimeout(400);
        if (!(await page.locator('[data-testid="formation-diorama"]').count())) break;
        await press(page.getByTestId('formation-diorama'));
        await overlayIn();
      }
      if (await page.locator('[data-testid="battle-overlay"]').count()) {
      out.F.leave = await press(page.getByTestId('battle-overlay-leave'));
      await page.waitForTimeout(2500);
      out.F.overlayGone = (await page.locator('[data-testid="battle-overlay"]').count()) === 0;
      out.F.hashHeldOnLeave = (await page.evaluate(async () => (await window.__warsim.sim.hash()).hash)) === h0;
      out.F.pausedAfterLeave = await page.evaluate(() => window.__warsim.hud.paused.value);
      out.F.summaryAfterLeave = (await page.locator('[data-testid="battle-summary"]').count());
      }
    }
  }
  // H (run 98, R347's guard lives in the worker, not in the world): the game saved and loaded at the same tick, as a reload of the page or a
  // player's own save does; then is any battle offered at that tick that holds a formation of the first battle, and does its panel offer the button.
  try {
    if (await page.locator('[data-testid="battle-overlay"]').count()) { await press(page.getByTestId('battle-overlay-leave')); await page.waitForTimeout(2000); }
    const t0 = await page.evaluate(() => window.__warsim.view.lastTick);
    out.H = { tickBefore: t0 };
    out.H.loaded = await page.evaluate(async () => { const w = window.__warsim; const bytes = await w.sim.save(); const st = await w.sim.load(bytes); return { bytes: bytes.length, tick: st?.tick ?? null }; });
    await page.waitForTimeout(2500);
    out.H.tickAfter = await page.evaluate(() => window.__warsim.view.lastTick);
    out.H.offered = await page.evaluate(async (ids) => { const w = window.__warsim; const res = []; for (const id of ids) { const g = await w.sim.gameBattle(id); if (g) res.push({ id, tick: g.tick, place: g.place, holdsFirst: g.sides.flatMap((s) => s.formations.map((f) => f.id)).filter((x) => ids.includes(x)).length, sides: g.sides.map((s) => [s.tag, s.formations.length]) }); } return res; }, out.B.battle.ids ?? []);
    if (out.H.offered.length) {
      const id = out.H.offered[0].id;
      await page.evaluate((id) => window.__warsim.hud.selectFormation(id), id);
      await page.waitForTimeout(1500);
      out.H.button = await boxOf('[data-testid="formation-diorama"]');
      await snap('H_afterLoad');
    }
  } catch (e) { out.H = { ...(out.H ?? {}), error: String(e).slice(0, 300) }; }
  // G.
  await page.evaluate(() => { const h = window.__warsim.hud; if (h.paused.value) h.togglePause(); });
  await page.waitForTimeout(400);
  out.G = { running: !(await page.evaluate(() => window.__warsim.hud.paused.value)) };
  await page.evaluate(() => { const h = window.__warsim.hud; if (!h.paused.value) h.togglePause(); });
  await step(48);
  out.G.tick = await page.evaluate(() => window.__warsim.view.lastTick);
  await snap('G_on');
} catch (e) { out.error = String(e.stack ?? e).slice(0, 700); try { await snap('error'); } catch {} }
console.log(JSON.stringify(out, null, 1));
save(`c103_hfight_${process.env.GOD ? 'god_' : ''}${seed}_${W}x${H}_${TAG}.json`, out); await b.close(); console.log('done:');
