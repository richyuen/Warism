// Critic run 100 (new, from c99_fight.mjs's setup; R353's claim: a press that finds no battle says "This battle is over" for that hour): the
// press on 97409's Albacete fight sampled every 40 ms; the setup and the rest below as c99_fight.mjs.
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
const L = `c100over_${seed}_${W}x${H}_${TAG}`;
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
  for (let id = from; id < 6000; id++) { const t = w.view.formationTitle(id); if (!t || t.nation !== p) continue; const g = await w.sim.gameBattle(id); if (g) return { id, tick: g.tick, place: g.place, sides: g.sides.map((s) => ({ name: s.name, tag: s.tag, formations: s.formations.length, late: s.formations.filter((f) => f.arrives !== undefined).length, wings: s.wings.length, men: s.formations.reduce((n, f) => n + f.elements.reduce((m, e) => m + e.strength, 0), 0) })) }; }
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
const fightOn = (inner) => inner.evaluate(async () => { const d = window.__diorama; let i = 0; for (; i < 6000 && !d.result()?.final; i++) { d.step(1); const lg = document.querySelector('[data-testid="diorama-let-go"]'); if (d.result() && lg && !lg.classList.contains('hidden')) lg.click(); if (i % 40 === 0) await new Promise((r) => setTimeout(r, 0)); } const r = d.result(); return r ? { steps: i, final: r.final, winner: r.winner, formations: r.formations.map((f) => ({ id: f.id, lost: f.lost, retreats: f.retreats, left: f.elements.reduce((n, e) => n + e.strength, 0) })) } : { steps: i, final: false }; });
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on&play=${TAG}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  out.gl = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; });
  // The first cue closed as a player closes it.
  const got = page.getByTestId('first-cue-close'); if (await got.count()) await press(got.first());
  await page.evaluate(() => { window.__warsim.settings.nukePause.value = false; });
  await step(DAYS * 24);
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
  // B. Running at speed LEVEL (env, 1 default) or paused (PAUSED=1), then the press; the panel's words sampled every 40 ms for 3 s.
  const PAUSED = process.env.PAUSED === '1', LEVEL = +(process.env.LEVEL ?? 1);
  await page.evaluate(({ PAUSED, LEVEL }) => { const h = window.__warsim.hud; h.setSpeedLevel(LEVEL); if (PAUSED !== h.paused.value) h.togglePause(); }, { PAUSED, LEVEL });
  out.B = { paused: PAUSED, level: LEVEL, tickBefore: await page.evaluate(() => window.__warsim.view.lastTick) };
  out.B.press = await press(page.getByTestId('formation-diorama'));
  const samples = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 3000) {
    samples.push(await page.evaluate(() => { const p = document.querySelector('[data-testid="formation-panel"]'); return { tick: window.__warsim.view.lastTick, paused: window.__warsim.hud.paused.value, over: /battle is over/i.test(p?.innerText ?? ''), button: !!document.querySelector('[data-testid="formation-diorama"]'), overlay: !!document.querySelector('[data-testid="battle-overlay"]') }; }).then((x) => ({ ms: Date.now() - t0, ...x })));
    if (samples.length === 3) await snap('B_after');
    await page.waitForTimeout(40);
  }
  out.B.samples = samples.filter((x, i) => i < 3 || i % 10 === 0 || x.over !== samples[i - 1]?.over);
  out.B.overShownMs = samples.filter((x) => x.over).length * 40;
  out.B.overlay = samples.some((x) => x.overlay);
} catch (e) { out.error = String(e?.stack ?? e).slice(0, 600); }
console.log(JSON.stringify(out, null, 1));
save(`c100_over_${seed}_${W}x${H}_${TAG}_${process.env.PAUSED === '1' ? 'paused' : 'running'}.json`, out); await b.close(); console.log('done:');
