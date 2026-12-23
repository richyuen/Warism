// Critic run 102 (new; godMode, uiUxPolish, mapVisuals): the batch's God tools on the page by the hand of a player, at one supported size: God Mode on
// (the bar's box, the map's share of the height, tool buttons' sizes); the Pancake (set down, a second refused in words, pictures of the walk, the
// flop at three zooms, its toll in the ticker, Undo: the hash back); the Halve (its own button, frames of the hand, men before and after, Undo).
// Usage: BASE=... node critic/scripts/c102_god.mjs <seed> <W> <H> <touch|desk>
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [seed, W, H] = process.argv.slice(2, 5).map(Number), touch = process.argv[5] === 'touch';
const L = `c102god_${W}x${H}`, out = { seed, W, H, touch, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const press = async (id) => { const l = page.getByTestId(id).first(); try { touch ? await l.tap({ timeout: 5000 }) : await l.click({ timeout: 5000 }); return 'ok'; } catch (e) { return (e.message.match(/.*intercepts pointer.*/) ?? [e.message.split('\n')[0]])[0].trim().slice(0, 200); } };
const at = (x, y) => (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; const t = w.view.lastTick + h; await w.sim.step(h); for (let i = 0; i < 400 && w.view.lastTick < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
const hash = () => page.evaluate(async () => (await window.__warsim.sim.hash()).hash);
const men = () => page.evaluate(() => window.__warsim.hud.stats.value.nations.reduce((n, s) => n + s.men, 0));
const mapShare = () => page.evaluate(() => { let n = 0, c = 0; for (let y = 0.5; y < 40; y++) for (let x = 0.5; x < 40; x++) { n++; if (document.elementFromPoint((x / 40) * innerWidth, (y / 40) * innerHeight)?.tagName === 'CANVAS') c++; } let rows = 0; for (let y = 0; y < innerHeight; y += 2) { let k = 0; for (let x = 4; x < innerWidth; x += innerWidth / 20) if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') k++; if (k >= 14) rows += 2; } return { area: +(c / n).toFixed(3), rows: +(rows / innerHeight).toFixed(3) }; });
const text = (id) => page.getByTestId(id).first().innerText({ timeout: 1500 }).catch(() => null);
const spot = () => page.evaluate(() => { for (let r = 0; r < 300; r += 10) for (let k = 0; k < 12; k++) { const x = innerWidth / 2 + r * Math.cos(k), y = innerHeight / 2 + r * Math.sin(k); if (x > 10 && y > 10 && x < innerWidth - 10 && y < innerHeight - 10 && [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24]].every(([a, c]) => document.elementFromPoint(x + a, y + c)?.tagName === 'CANVAS')) return [x, y]; } return null; });
const cam = (cx, cy, scale) => page.evaluate((c) => window.__warsim.view.controller.set(c), { cx, cy, scale });
try {
  await page.goto(`${BASE}/?scenario=1938&paused=1&seed=${seed}&heroes=on`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  await page.waitForTimeout(1500); out.share0 = await mapShare(); await shot(page, `${L}_0.png`);
  out.god = await press('god-btn'); await page.waitForTimeout(500); out.shareGod = await mapShare();
  out.tools = await page.evaluate(() => [...document.querySelectorAll('[data-testid=god-tools], [data-testid=god-tools] button')].map((e) => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [e.dataset.testid, ...[r.left, r.top, r.width, r.height].map(Math.round), e.contains(t) ? '' : 'UNDER ' + (t?.closest('[data-testid]')?.dataset.testid ?? '')]; }));
  await shot(page, `${L}_1god.png`);
  await cam(1098, 268, 14); await page.waitForTimeout(500);
  const h0 = await hash(); out.pk = { tool: await press('god-tool-pancake'), hint: await text('god-tool-hint'), share: await mapShare() }; await shot(page, `${L}_2pkhint.png`);
  let p = await spot(); await at(...p); await page.waitForTimeout(1500); await shot(page, `${L}_3pkdown.png`);
  out.pk.about = await page.evaluate(() => window.__warsim.view.pancake); out.pk.toolAfter = await page.getByTestId('god-tool-pancake').getAttribute('aria-pressed');
  out.pk.second = await press('god-tool-pancake'); p = await spot(); await at(...p); await page.waitForTimeout(600); out.pk.refusal = await text('god-tool-refusal') ?? await page.evaluate(() => window.__warsim.hud.refusal.value); await shot(page, `${L}_4pkrefused.png`);
  await press('god-tool-pancake');
  await step(10); await page.waitForTimeout(600); await shot(page, `${L}_5pkwalk.png`);
  let flat = 0; for (let i = 0; i < 80; i++) { await step(1); const q = await page.evaluate(() => window.__warsim.view.pancake?.phase ?? null); if (q === 3 || q === null) { flat = q; break; } }
  out.pk.phase = flat; const c = await page.evaluate(() => window.__warsim.view.pancake); out.pk.at = c;
  for (const s of [2, 14, 50]) { const to = await page.evaluate(() => window.__warsim.view.pancake?.to ?? [1100, 268]); await cam(to[0], to[1], s); await page.waitForTimeout(900); await shot(page, `${L}_6flat_${s}.png`); }
  await step(70); await page.waitForTimeout(800); out.pk.ticker = await text('ticker'); out.pk.gone = await page.evaluate(() => window.__warsim.view.pancake); await shot(page, `${L}_7gone.png`);
  out.pk.undo = await press('god-undo'); await page.waitForTimeout(2500); out.pk.hashBack = (await hash()) === h0; out.pk.undone = await text('god-undone');
  const h1 = await hash(), m0 = await men();
  out.hv = { tool: await press('god-tool-halve'), hint: await text('god-tool-hint') }; await page.waitForTimeout(300); out.hv.share = await mapShare(); await shot(page, `${L}_8halve.png`);
  out.hv.btn = await page.evaluate(() => { const r = document.querySelector('[data-testid=god-halve-do]')?.getBoundingClientRect(); return r ? [r.left, r.top, r.width, r.height].map(Math.round) : null; });
  out.hv.press = await press('god-halve-do'); for (let i = 0; i < 6; i++) { await page.waitForTimeout(350); await shot(page, `${L}_9snap${i}.png`); }
  await page.waitForTimeout(3000); out.hv.men = [m0, await men()]; out.hv.ticker = await text('ticker'); await shot(page, `${L}_10after.png`);
  out.hv.undo = await press('god-undo'); await page.waitForTimeout(2500); out.hv.hashBack = (await hash()) === h1;
  out.off = await press('god-btn'); await page.waitForTimeout(400); out.toolsAfter = await page.getByTestId('god-tools').count();
} catch (e) { out.error = String(e.stack ?? e).slice(0, 500); await shot(page, `${L}_error.png`).catch(() => {}); }
console.log(JSON.stringify(out, null, 1)); save(`c102_god_${W}x${H}.json`, out); await b.close(); console.log('done:');
