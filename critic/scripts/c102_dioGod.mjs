// Critic run 102 (new; godMode, uiUxPolish): the dioramas' own pages at one supported size, land or sea: their controls (outside, small, covered),
// the field's share, God Mode by a finger (R451: the drawer shut, the field between the cards and the choices, one set down a tap, its own button off),
// a sea from the title's form (R449) when MODE is title; frames a second.
// Usage: BASE=... node critic/scripts/c102_dioGod.mjs <W> <H> <touch|desk> <land|sea|title>
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2, 4).map(Number), touch = process.argv[4] === 'touch', mode = process.argv[5] ?? 'land', sea = mode !== 'land';
const L = `c102dg_${W}x${H}_${mode}`, out = { W, H, mode, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300))); page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const press = async (l) => { try { touch ? await l.tap({ timeout: 5000 }) : await l.click({ timeout: 5000 }); return 'ok'; } catch (e) { return (e.message.match(/.*intercepts pointer.*/) ?? [e.message.split('\n')[0]])[0].trim().slice(0, 200); } };
const K = sea ? ['__sea', 'ships'] : ['__diorama', 'balls'];
const n = () => page.evaluate(([h, k]) => window[h].state()[k].length, K);
const lay = () => page.evaluate(() => { const vis = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05; }; const els = [...document.querySelectorAll('#hud button, #hud select, #hud a')].filter(vis).map((e) => { const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const t = document.elementFromPoint(x, y); return { id: e.dataset.testid || (e.innerText || e.title || '').slice(0, 24), box: [r.left, r.top, r.width, r.height].map(Math.round), out: r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5, under: t && !e.contains(t) && !t.contains(e) ? (t.dataset?.testid || String(t.className) || t.tagName) : '' }; }); let c = 0; for (let y = 0.5; y < 20; y++) for (let x = 0.5; x < 20; x++) if (document.elementFromPoint((x / 20) * innerWidth, (y / 20) * innerHeight)?.tagName === 'CANVAS') c++; return { n: els.length, outside: els.filter((e) => e.out), covered: els.filter((e) => e.under), small: els.filter((e) => e.box[2] < 28 || e.box[3] < 28), field: c / 400 }; });
try {
  if (mode === 'title') {
    await page.goto(`${BASE}/`); await page.getByTestId('title-battle-card').waitFor({ timeout: 120000 }); await page.getByTestId('title-battle-card').scrollIntoViewIfNeeded(); await shot(page, `${L}_0form.png`);
    out.options = await page.evaluate(() => [...document.querySelectorAll('[data-testid=title-battle-card] select')].map((s) => [s.dataset.testid, [...s.options].map((o) => o.value)]));
    const f = page.getByTestId('title-battle-field'); const v = await f.evaluate((s) => [...s.options].find((o) => /sea/i.test(o.value + o.text))?.value ?? null); out.seaOption = v; await f.selectOption(v); await page.waitForTimeout(300); await shot(page, `${L}_1sea.png`);
    out.shown = await page.evaluate(() => [...document.querySelectorAll('[data-testid=title-battle-card] select')].filter((s) => s.getClientRects().length).map((s) => s.dataset.testid)); out.start = await press(page.getByTestId('title-battle-start'));
  } else await page.goto(`${BASE}/diorama.html?${sea ? 'sea=1&' : ''}seed=102&heroes=1`);
  await page.waitForFunction((h) => window[h]?.ready === true, K[0], { timeout: 180000 }); await page.waitForTimeout(800); await shot(page, `${L}_2first.png`); await page.waitForTimeout(6500); await shot(page, `${L}_3open.png`);
  out.url = page.url().replace(BASE, ''); out.open = await lay();
  out.fps = await page.evaluate(() => new Promise((d) => { let n = 0, w = 0, l = performance.now(); const t0 = l; const f = (t) => { n++; w = Math.max(w, t - l); l = t; t - t0 < 5000 ? requestAnimationFrame(f) : d({ fps: +((n * 1000) / (t - t0)).toFixed(1), worst: Math.round(w) }); }; requestAnimationFrame(f); }));
  await page.evaluate((h) => window[h].pause?.(true), K[0]);
  if (await page.locator('#hud button.fold').isVisible().catch(() => false)) { out.fold = await press(page.locator('#hud button.fold')); await page.waitForTimeout(300); out.drawer = await lay(); await shot(page, `${L}_4drawer.png`); }
  out.sw = await press(page.locator('#hud button.god-switch').first()); await page.waitForTimeout(400); out.god = await lay(); await shot(page, `${L}_5god.png`);
  const P = page.locator('#hud .panel.god'); out.kinds = await P.locator('button').allInnerTexts();
  out.side = await press(P.locator('button.side-pick').nth(1)); out.unit = await press(P.locator(sea ? 'button[data-unit="destroyer"]' : 'button[data-unit="tank_light"]')); await page.waitForTimeout(300);
  const n0 = await n(); out.set = [n0]; for (let k = 0; k < 4; k++) { const [x, y] = [W * (0.25 + 0.14 * k), H * 0.5]; touch ? await page.touchscreen.tap(x, y) : await page.mouse.click(x, y); await page.waitForTimeout(350); out.set.push(await n()); }
  await shot(page, `${L}_6set.png`); out.off = await press(P.locator('button.god-off')); await page.waitForTimeout(300); touch ? await page.touchscreen.tap(W / 2, H / 2) : await page.mouse.click(W / 2, H / 2); await page.waitForTimeout(300); out.set.push(await n());
  await page.evaluate((h) => window[h].pause?.(false), K[0]); await page.waitForTimeout(12000); await shot(page, `${L}_7fight.png`);
} catch (e) { out.error = String(e.stack ?? e).slice(0, 500); await shot(page, `${L}_error.png`).catch(() => {}); }
console.log(JSON.stringify(out)); save(`c102_dg_${W}x${H}_${mode}.json`, out); await b.close(); console.log('done:');
