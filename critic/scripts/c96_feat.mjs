// Critic run 96 (new): Batch 65's play features at one size, off the builder's specs, on a 1938 world opened as the title's "Play a nation" opens it
// (?play=<TAG>): A the opening (paused, the nation taken, its capital in view, the first cue); B the nation panel's tabs, each whole (R284), God Mode
// off and on; C the played nation's alert of its own war (R281: text, Show, Pause, once; R318's call asked); D the front orders (R282, R285): the
// Actions tab's rows and the enemy's menu, Hold for DAYS days then Attack for DAYS days, the enemy's land read each; E the war banner's names (R277);
// F the corridor's legend line and tooltip when one is in force (R286); G Settings (R307: three volumes, the switches kept over a reload; R308: Main menu).
// Usage: BASE=... node critic/scripts/c96_feat.mjs <seed> <W> <H> <touch|desk> [TAG=GER] [ENEMY tag=POL] [DAYS=10]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], touch = process.argv[5] === 'touch';
const TAG = process.argv[6] ?? 'GER', ENEMY = process.argv[7] ?? 'POL', DAYS = +(process.argv[8] ?? 10);
const L = `c96feat_${seed}_${W}x${H}_${TAG}`;
const out = { seed, W, H, touch, TAG, ENEMY, errors: [], shots: [], notes: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const snap = async (n) => { await page.waitForTimeout(350); out.shots.push(await shot(page, `${L}_${n}.png`)); };
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 4000 }); else await loc.click({ timeout: 4000 }); return 'ok'; } catch (e) { return (e.message.match(/.*intercepts pointer.*/) ?? [e.message.split('\n')[0]])[0].trim().slice(0, 160); } };
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; await w.sim.step(h); const t = w.view.lastTick; for (let i = 0; i < 200 && (w.hud.stats.value?.tick ?? 0) < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
const nat = (name) => page.evaluate((name) => { const n = window.__warsim.hud.stats.value.nations.find((x) => x.name === name || x.name === `nation.${name}`); return n ? { id: n.id, area: n.area ?? n.cells ?? null, keys: Object.keys(n).slice(0, 40) } : null; }, name);
const boxes = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.testid ?? '', text: (e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 90), box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, cls: String(e.className), dis: !!e.disabled }; }), sel);
/** A point of a nation's ground on the clear map, the camera over its capital. */
const groundOf = async (id, scale = 6) => {
  const cap = await page.evaluate(async (n) => (await window.__warsim.sim.inspect(true)).cities.find((c) => c.capitalOf === n), id);
  await page.evaluate(({ x, y, scale }) => window.__warsim.view.controller.set({ cx: x, cy: y, scale }), { ...cap, scale });
  await page.waitForTimeout(500);
  return page.evaluate((n) => { const v = window.__warsim.view; for (let r = 12; r < Math.min(innerWidth, innerHeight) / 2; r += 12) for (let k = 0; k < 16; k++) { const x = Math.round(innerWidth / 2 + r * Math.cos((k * Math.PI) / 8)), y = Math.round(innerHeight / 2 + r * Math.sin((k * Math.PI) / 8)); if (v.nationAt(x, y) === n && v.nationAt(x + 8, y) === n && document.elementFromPoint(x, y)?.tagName === 'CANVAS') return [x, y]; } return null; }, id);
};
try {
  // A. The opening.
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&heroes=on&play=${TAG}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  await page.waitForTimeout(2500);
  out.A = await page.evaluate(async () => {
    const w = window.__warsim, p = w.hud.stats.value.player, v = w.view;
    const cap = (await w.sim.inspect(true)).cities.find((c) => c.capitalOf === p);
    const me = w.hud.stats.value.nations.find((n) => n.id === p);
    // The capital on the screen: is it on the clear map (the canvas under it, no panel)?
    let capOn = null;
    if (cap) { const s = v.controller.cam; const k = (v.metresPerPx && s.scale) ? s.scale : 1; const x = innerWidth / 2 + (cap.x - s.cx) * k, y = innerHeight / 2 + (cap.y - s.cy) * k; const e = x >= 0 && y >= 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null; capOn = { x: Math.round(x), y: Math.round(y), on: e ? (e.tagName === 'CANVAS' ? 'map' : (e.closest('[data-testid]')?.dataset.testid ?? e.className)) : 'off screen' }; }
    return { player: p, name: me?.name, paused: w.hud.paused.value, mpp: Math.round(v.metresPerPx), capOn, panel: !!document.querySelector('[data-testid="nation-panel"]'), cue: document.querySelector('[data-testid="first-cue"]')?.innerText ?? null, statKeys: Object.keys(w.hud.stats.value), fronts: w.hud.stats.value.fronts ?? null };
  });
  out.A.cueBox = await boxes('[data-testid="first-cue"], [data-testid="first-cue-close"]');
  await snap('A_open');
  const me = out.A.player, foe = (await nat(ENEMY))?.id;
  // B. The panel's tabs, each whole.
  const tabsRead = async (name) => {
    const res = [];
    const ids = await page.evaluate(() => [...document.querySelectorAll('[data-testid="nation-panel"] [data-testid^="tab-"]')].map((e) => e.dataset.testid));
    for (const i of ids) {
      const r = await press(page.getByTestId(i).first()); await page.waitForTimeout(300);
      res.push({ tab: i, press: r, ...(await page.evaluate((i) => {
        const p = document.querySelector('[data-testid="nation-panel"]'), t = document.querySelector(`[data-testid="${i}"]`), pr = p.getBoundingClientRect(), tr = t.getBoundingClientRect();
        // The scroller of the tab's content and how much of it shows.
        let sc = null; for (const e of p.querySelectorAll('*')) { const c = getComputedStyle(e); if (/(auto|scroll)/.test(c.overflowY) && e.clientHeight > 0) { sc = e; break; } }
        const cutTab = tr.left < pr.left - 0.5 || tr.right > pr.right + 0.5 || t.scrollWidth > t.clientWidth + 1;
        return { tabBox: [tr.left, tr.top, tr.width, tr.height].map(Math.round), cutTab, active: /active/.test(t.className) || t.getAttribute('aria-selected') === 'true', panel: [pr.left, pr.top, pr.width, pr.height].map(Math.round), panelInside: pr.left >= 0 && pr.right <= innerWidth + 0.5 && pr.bottom <= innerHeight + 0.5 && pr.top >= 0, content: sc ? { shown: sc.clientHeight, whole: sc.scrollHeight } : null };
      }, i)) });
      await snap(`B_${name}_${i}`);
    }
    return res;
  };
  if (!out.A.panel) { await page.evaluate((p) => window.__warsim.view.select(p), me); await page.waitForTimeout(400); }
  out.B = { plain: await tabsRead('plain') };
  out.B.godPress = await press(page.getByTestId('god-btn')); await page.waitForTimeout(400);
  await page.evaluate((p) => window.__warsim.view.select(p), me); await page.waitForTimeout(400);
  out.B.god = await tabsRead('god');
  out.B.godBar = await boxes('[data-testid="god-tools"], [data-testid="god-tool-move"]');
  await press(page.getByTestId('god-btn')); await page.waitForTimeout(300);
  // C. War on the enemy, the nation's own: its alert.
  const askedBefore = await page.evaluate(() => window.__warsim.sound.asked.length);
  await page.evaluate(({ a, d }) => window.__warsim.hud.command({ kind: 'declareWar', attacker: a, defender: d }), { a: me, d: foe });
  await step(2); await page.waitForTimeout(1500);
  out.C = { alerts: await boxes('[data-testid="player-alert"]'), parts: await boxes('[data-testid="player-alert-text"], [data-testid="player-alert-show"], [data-testid="player-alert-pause"], [data-testid="player-alert-close"]') };
  out.C.under = await page.evaluate(() => { const a = document.querySelector('[data-testid="player-alert"]'); if (!a) return 'none'; const r = a.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return a.contains(t) ? '' : (t?.closest('[data-testid]')?.dataset.testid ?? String(t?.className)); });
  await snap('C_alert');
  const cam0 = await page.evaluate(() => { const c = window.__warsim.view.controller.cam; return [c.cx, c.cy, c.scale]; });
  await page.evaluate(() => window.__warsim.view.controller.set({ cx: 300, cy: 500, scale: 2 }));
  out.C.show = await press(page.getByTestId('player-alert-show').first()); await page.waitForTimeout(2500);
  out.C.camAfterShow = await page.evaluate(() => { const c = window.__warsim.view.controller.cam; return [Math.round(c.cx), Math.round(c.cy), +c.scale.toFixed(2)]; });
  out.C.frontAt = await page.evaluate((f) => { const fr = (window.__warsim.hud.stats.value.fronts ?? []).find((x) => x.enemy === f); return fr ? [Math.round(fr.x), Math.round(fr.y), fr.cells, fr.mine, fr.theirs, fr.stance] : null; }, foe);
  await snap('C_shown');
  await step(24); await page.waitForTimeout(800);
  out.C.alertsDayLater = (await boxes('[data-testid="player-alert"]')).map((a) => a.text);
  out.C.asked = await page.evaluate((k) => window.__warsim.sound.asked.slice(k).map(String), askedBefore);
  out.C.cam0 = cam0.map((v) => +v.toFixed(1));
  for (const c of await page.getByTestId('player-alert-close').all()) await press(c);
  // D. The front orders: the Actions tab's rows, then the enemy's menu.
  await page.evaluate((p) => window.__warsim.view.select(p), me); await page.waitForTimeout(300);
  await press(page.getByTestId('tab-actions').first()); await page.waitForTimeout(300);
  out.D = { rows: await boxes('[data-testid="act-fronts"] button, [data-testid="act-fronts"], [data-testid="act-fronts-why"]') };
  await page.getByTestId('act-fronts').first().scrollIntoViewIfNeeded().catch(() => {}); await snap('D_actions');
  const menuAt = async () => {
    await page.evaluate(() => window.__warsim.view.select(0));
    const g = await groundOf(foe); if (!g) return 'no ground on screen';
    if (touch) { await page.touchscreen.tap(g[0], g[1]); await page.waitForTimeout(500); if (!(await page.getByTestId('nation-menu').count())) { const d = page.getByTestId('diplomacy-btn'); if (await d.count()) { await press(d.first()); await page.touchscreen.tap(g[0], g[1]); await page.waitForTimeout(500); } } }
    else await page.mouse.click(g[0], g[1], { button: 'right' });
    await page.waitForTimeout(500); return (await page.getByTestId('nation-menu').count()) ? 'open' : 'no menu';
  };
  const land = async () => ({ foe: (await nat(ENEMY))?.area, stance: await page.evaluate((f) => (window.__warsim.hud.stats.value.fronts ?? []).find((x) => x.enemy === f)?.stance ?? null, foe), tick: await page.evaluate(() => window.__warsim.view.lastTick) });
  out.D.menu = await menuAt();
  out.D.menuParts = await boxes('[data-testid="nation-menu"], [data-testid^="nation-menu-front"]');
  await snap('D_menu');
  out.D.natKeys = (await nat(ENEMY))?.keys;
  out.D.before = await land();
  out.D.holdPress = await press(page.getByTestId('nation-menu-front-hold')); await step(1);
  for (let d = 0; d < DAYS; d++) await step(24);
  out.D.afterHold = await land(); await groundOf(foe, 4); await snap('D_hold');
  out.D.menu2 = await menuAt(); out.D.lit = (await boxes('[data-testid^="nation-menu-front-"]')).filter((x) => /active/.test(x.cls)).map((x) => x.id);
  out.D.attackPress = await press(page.getByTestId('nation-menu-front-attack')); await step(1);
  for (let d = 0; d < DAYS; d++) await step(24);
  out.D.afterAttack = await land(); await groundOf(foe, 4); await snap('D_attack');
  // E. The war banner's names.
  out.E = { banners: await boxes('[data-testid="war-banner"]'), sides: [] };
  const sides = page.locator('[data-testid="war-banner"]').first().locator('[data-testid="war-side"]');
  for (let i = 0; i < Math.min(2, await sides.count()); i++) {
    await page.evaluate(() => { window.__warsim.view.select(0); window.__warsim.view.controller.set({ cx: 300, cy: 500, scale: 2 }); }); await page.waitForTimeout(300);
    const r = await press(sides.nth(i)); await page.waitForTimeout(2500);
    out.E.sides.push({ i, press: r, text: await sides.nth(i).innerText().catch(() => ''), ...(await page.evaluate(() => { const w = window.__warsim, c = w.view.controller.cam; return { cam: [Math.round(c.cx), Math.round(c.cy), +c.scale.toFixed(2)], selected: w.hud.nation?.value ?? w.hud.selected?.value ?? null }; })) });
    await snap(`E_side${i}`);
  }
  // F. A corridor in force?
  out.F = { legend: await boxes('[data-testid="legend-corridor"]') };
  for (let d = 0; d < 40 && !out.F.legend.length; d += 2) { await step(48); out.F.legend = await boxes('[data-testid="legend-corridor"]'); out.F.dayFound = d; }
  if (out.F.legend.length) await snap('F_corridor');
  // G. Settings.
  await page.evaluate(() => window.__warsim.view.select(0));
  out.G = { open: await press(page.getByTestId('settings-btn')) }; await page.waitForTimeout(400);
  out.G.controls = await page.evaluate(() => [...document.querySelectorAll('[data-testid="settings-panel"] select, [data-testid="settings-panel"] input, [data-testid="settings-panel"] button')].map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.testid ?? e.name ?? '', label: (e.closest('label')?.innerText ?? e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 60), type: e.type ?? e.tagName, value: e.type === 'checkbox' ? e.checked : e.value, h: Math.round(r.height), w: Math.round(r.width), inside: r.left >= 0 && r.right <= innerWidth + 0.5 }; }));
  await snap('G_settings');
  out.G.sound0 = await page.evaluate(() => { const s = window.__warsim.sound; return { volume: s.volume, music: s.musicVolume, sound: s.soundVolume, muted: s.muted, musicOn: s.musicOn }; });
  out.G.ls0 = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /warsim|warism/.test(k)).map((k) => [k, localStorage.getItem(k).slice(0, 40)])));
  // Change every select of the panel that looks like a volume to its second option, and untick the switches; then reload and read them again.
  out.G.changed = await page.evaluate(() => { const ch = []; for (const e of document.querySelectorAll('[data-testid="settings-panel"] select')) { const l = (e.closest('label')?.innerText ?? '').toLowerCase(); if (/volume|music|sound/.test(l) && e.options.length > 1) { e.value = e.options[1].value; e.dispatchEvent(new Event('change', { bubbles: true })); e.dispatchEvent(new Event('input', { bubbles: true })); ch.push(`${l.replace(/\s+/g, ' ').slice(0, 30)} -> ${e.value}`); } } for (const e of document.querySelectorAll('[data-testid="settings-panel"] input[type=range]')) { e.value = e.min; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); ch.push(`range ${e.dataset.testid ?? ''} -> ${e.value}`); } return ch; });
  for (const i of ['settings-battle-sounds', 'settings-ui-sounds', 'settings-cues']) { const l = page.getByTestId(i); if (await l.count()) out.G[`press_${i}`] = await press(l.first()); }
  await page.waitForTimeout(300); await snap('G_changed');
  out.G.sound1 = await page.evaluate(() => { const s = window.__warsim.sound; return { volume: s.volume, music: s.musicVolume, sound: s.soundVolume, muted: s.muted, musicOn: s.musicOn }; });
  out.G.ls1 = await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => /warsim|warism/.test(k)).map((k) => [k, localStorage.getItem(k).slice(0, 40)])));
  out.G.menu = await boxes('[data-testid="settings-menu"]');
  out.G.menuPress = await press(page.getByTestId('settings-menu')); await page.waitForTimeout(400); await snap('G_menuAsk');
  out.G.ask = await boxes('[data-testid="settings-menu-yes"], [data-testid="settings-menu-no"]');
  out.G.yes = await press(page.getByTestId('settings-menu-yes')); await page.waitForTimeout(2500);
  out.G.title = await page.getByTestId('title-screen').count(); out.G.cont = await boxes('[data-testid="title-continue"], [data-testid="title-save"]');
  await snap('G_title');
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
  out.G.sound2 = await page.evaluate(() => { const s = window.__warsim.sound; return { volume: s.volume, music: s.musicVolume, sound: s.soundVolume, muted: s.muted, musicOn: s.musicOn }; });
} catch (e) { out.error = String(e).slice(0, 600); }
console.log(JSON.stringify(out, null, 1));
save(`c96_feat_${seed}_${W}x${H}_${TAG}.json`, out); await b.close(); console.log('done:');
