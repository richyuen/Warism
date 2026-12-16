// Critic run 99: run 98's probe (c98_ended.mjs) unchanged but for its file names (c99).
// Critic run 97 (new; R336b, ADR-1232, ADR-1263): the played nation's end screen at one supported size. Hungary played (the title's Play),
// the game running; Germany annexes it (God's annexNation, as the builder's spec). Read and pictured: the game pauses; the screen's box, inside
// the window, on top; each button's box (28 px on touch), the picker; then one choice: watch (running, no nation played), restart, or pick.
// Usage: BASE=... node critic/scripts/c99_ended.mjs <seed> <W> <H> <touch|desk> [watch|restart|pick|menu]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const seed = +process.argv[2], W = +process.argv[3], H = +process.argv[4], touch = process.argv[5] === 'touch', choice = process.argv[6] ?? 'watch';
const L = `c99ended_${seed}_${W}x${H}_${choice}`;
const out = { seed, W, H, touch, choice, errors: [], shots: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const snap = async (n) => { await page.waitForTimeout(300); out.shots.push(await shot(page, `${L}_${n}.png`)); };
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 5000 }); else await loc.click({ timeout: 5000 }); return 'ok'; } catch (e) { return (e.message.match(/.*intercepts pointer.*/) ?? [e.message.split('\n')[0]])[0].trim().slice(0, 200); } };
const boxes = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { id: e.dataset.testid ?? e.tagName, text: (e.innerText ?? '').replace(/\s+/g, ' ').slice(0, 160), box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, onTop: !!t && (e === t || e.contains(t) || t.contains(e)) ? 'itself' : (t?.closest('[data-testid]')?.dataset.testid ?? t?.className ?? 'nothing') }; }), sel);
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&play=HUN`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  const got = page.getByTestId('first-cue-close'); if (await got.count()) await press(got.first());
  const ids = await page.evaluate(() => { const n = window.__warsim.hud.stats.value.nations; const f = (x) => n.find((y) => y.name === x || y.name === `nation.${x}`)?.id ?? 0; return { ger: f('GER'), hun: f('HUN'), player: window.__warsim.hud.stats.value.player }; });
  out.ids = ids;
  await page.evaluate(() => { const h = window.__warsim.hud; h.setSpeedLevel(3); if (h.paused.value) h.togglePause(); });
  await page.waitForTimeout(3000);
  await page.evaluate(({ ger, hun }) => window.__warsim.sim.command({ kind: 'annexNation', annexer: ger, target: hun }), ids);
  await page.waitForSelector('[data-testid="nation-ended"]', { timeout: 60000 });
  await page.waitForTimeout(800);
  out.paused = await page.evaluate(() => window.__warsim.hud.paused.value);
  out.screen = (await boxes('[data-testid="nation-ended"]'))[0];
  out.parts = await boxes('[data-testid="nation-ended"] [data-testid]');
  out.small = touch ? out.parts.filter((p) => /watch|play|restart|menu|pick/.test(p.id) && !/title|how|track/.test(p.id) && p.box[3] < 28) : [];
  out.under = await page.evaluate(() => { const e = document.querySelector('[data-testid="nation-ended"]').getBoundingClientRect(); return ['nation-panel', 'news', 'top-bar', 'bottom-bar', 'legend'].map((id) => { const x = document.querySelector(`[data-testid="${id}"]`); if (!x) return null; const r = x.getBoundingClientRect(); const ox = Math.min(r.right, e.right) - Math.max(r.left, e.left), oy = Math.min(r.bottom, e.bottom) - Math.max(r.top, e.top); return ox > 0 && oy > 0 ? { id, px: [Math.round(ox), Math.round(oy)] } : null; }).filter(Boolean); });
  await snap('screen');
  if (choice === 'watch') { out.press = await press(page.getByTestId('nation-ended-watch')); await page.waitForTimeout(2500); out.after = await page.evaluate(() => ({ paused: window.__warsim.hud.paused.value, player: window.__warsim.hud.stats.value.player, screen: !!document.querySelector('[data-testid="nation-ended"]'), director: window.__warsim.hud.director?.value ?? window.__warsim.settings.director?.value ?? null })); }
  else if (choice === 'restart') { out.press = await press(page.getByTestId('nation-ended-restart')); await page.waitForTimeout(1000); await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 }).catch(() => {}); await page.waitForTimeout(3000); out.after = await page.evaluate(() => ({ url: location.search, paused: window.__warsim?.hud.paused.value, player: window.__warsim?.hud.stats.value?.player, tick: window.__warsim?.view?.lastTick, screen: !!document.querySelector('[data-testid="nation-ended"]'), title: !!document.querySelector('[data-testid="title-screen"]') })); }
  else if (choice === 'menu') { out.press = await press(page.getByTestId('nation-ended-menu')); await page.waitForTimeout(2500); out.after = await page.evaluate(() => ({ title: !!document.querySelector('[data-testid="title-screen"]'), dialog: document.querySelector('[role="dialog"]')?.innerText?.slice(0, 200) ?? null, cont: !!document.querySelector('[data-testid="title-continue"]') })); }
  else { const sel = page.getByTestId('nation-ended-pick'); const opts = await sel.evaluate((s) => [...s.options].map((o) => [o.value, o.text])); out.options = opts.length; const pick = opts.find((o) => /Germany/.test(o[1])) ?? opts[1]; await sel.selectOption(pick[0]); out.press = await press(page.getByTestId('nation-ended-play')); await page.waitForTimeout(2500); out.after = await page.evaluate(() => ({ paused: window.__warsim.hud.paused.value, player: window.__warsim.hud.stats.value.player, screen: !!document.querySelector('[data-testid="nation-ended"]'), panel: document.querySelector('[data-testid="nation-panel"]')?.innerText.slice(0, 60) ?? null })); out.picked = pick; }
  await snap('after');
} catch (e) { out.error = String(e.stack ?? e).slice(0, 700); try { await snap('error'); } catch {} }
console.log(JSON.stringify(out, null, 1));
save(`c99_ended_${seed}_${W}x${H}_${choice}.json`, out); await b.close(); console.log('done:');
