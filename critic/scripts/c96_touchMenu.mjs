// Critic run 96 (new; R285, R299): the enemy's menu with the front orders on a touch screen: TAG played, at war with ENEMY; the bar's Diplomacy
// toggle on, a tap on the enemy's ground; the menu's box and its buttons (inside the window, 24 px or more), an order tapped and read back; then
// the toggle off and the same tap (a selection, no menu). Usage: BASE=... node critic/scripts/c96_touchMenu.mjs <seed> <W> <H> [TAG=GER] [ENEMY=POL]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], TAG = process.argv[5] ?? 'GER', ENEMY = process.argv[6] ?? 'POL';
const L = `c96tm_${seed}_${W}x${H}`; const out = { seed, W, H, errors: [], shots: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const boxes = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.testid ?? '', text: (e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 80), box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, cls: String(e.className), dis: !!e.disabled }; }), sel);
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; await w.sim.step(h); const t = w.view.lastTick; for (let i = 0; i < 200 && (w.hud.stats.value?.tick ?? 0) < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on&play=${TAG}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  const ids = await page.evaluate(({ TAG, ENEMY }) => { const n = window.__warsim.hud.stats.value.nations; const f = (t) => n.find((x) => x.name === `nation.${t}`)?.id; return [f(TAG), f(ENEMY)]; }, { TAG, ENEMY });
  await page.evaluate(({ a, d }) => window.__warsim.hud.command({ kind: 'declareWar', attacker: a, defender: d }), { a: ids[0], d: ids[1] });
  await step(2);
  for (const c of await page.getByTestId('player-alert-close').all()) await c.tap().catch(() => {});
  await page.evaluate(() => window.__warsim.view.select(0)); await page.waitForTimeout(300);
  const ground = async () => { const cap = await page.evaluate(async (n) => (await window.__warsim.sim.inspect(true)).cities.find((c) => c.capitalOf === n), ids[1]); await page.evaluate(({ x, y }) => window.__warsim.view.controller.set({ cx: x, cy: y, scale: 6 }), cap); await page.waitForTimeout(500);
    return page.evaluate((n) => { const v = window.__warsim.view; for (let r = 8; r < Math.max(innerWidth, innerHeight) / 2; r += 8) for (let k = 0; k < 16; k++) { const x = Math.round(innerWidth / 2 + r * Math.cos((k * Math.PI) / 8)), y = Math.round(innerHeight / 2 + r * Math.sin((k * Math.PI) / 8)); if (x > 4 && y > 4 && x < innerWidth - 4 && y < innerHeight - 4 && v.nationAt(x, y) === n && document.elementFromPoint(x, y)?.tagName === 'CANVAS') return [x, y]; } return null; }, ids[1]); };
  out.toggle = await boxes('[data-testid="diplomacy-btn"]');
  await page.getByTestId('diplomacy-btn').tap(); await page.waitForTimeout(300);
  out.toggleOn = (await boxes('[data-testid="diplomacy-btn"]'))[0]?.cls;
  let g = await ground(); out.ground = g;
  if (g) { await page.touchscreen.tap(g[0], g[1]); await page.waitForTimeout(700); }
  out.menu = await boxes('[data-testid="nation-menu"], [data-testid^="nation-menu-front"], [data-testid="nation-menu"] button');
  out.shots.push(await shot(page, `${L}_menu.png`));
  const hold = page.getByTestId('nation-menu-front-hold');
  if (await hold.count()) { out.holdTap = await hold.tap({ timeout: 4000 }).then(() => 'ok', (e) => e.message.split('\n')[0].slice(0, 150)); await step(1); }
  out.stance = await page.evaluate((f) => (window.__warsim.hud.stats.value.fronts ?? []).find((x) => x.enemy === f)?.stance ?? null, ids[1]);
  out.menuAfter = (await boxes('[data-testid="nation-menu"]')).length;
  out.toggleAfter = (await boxes('[data-testid="diplomacy-btn"]'))[0]?.cls;
  // The toggle off: the same tap selects.
  if (/active/.test(out.toggleAfter ?? '')) { await page.getByTestId('diplomacy-btn').tap(); await page.waitForTimeout(300); }
  g = await ground(); if (g) { await page.touchscreen.tap(g[0], g[1]); await page.waitForTimeout(700); }
  out.off = { menu: (await boxes('[data-testid="nation-menu"]')).length, panel: (await boxes('[data-testid="nation-name"]'))[0]?.text ?? null };
  out.shots.push(await shot(page, `${L}_off.png`));
} catch (e) { out.error = String(e).slice(0, 400); }
console.log(JSON.stringify(out, null, 1)); save(`c96_tm_${seed}_${W}x${H}.json`, out); await b.close(); console.log('done:');
