// Critic run 97 (new; ADR-1282): the title's "Battle" card at one supported size, and the battle it opens. Read and pictured: the card on the
// title (its box, each picker's box, 28 px on touch, the page's sideways scroll); the field and weather chosen; "To battle"; the diorama's page:
// seconds to ready, each control outside the window or under 28 px on touch, the hint's words, frames a second over 5 s at the opening view and
// with the camera's default; one order by hand (a ball of the player's, then the ground); the way back to the title (a control or link);
// fought on by the AIs to its end, the end card inside the window.
// Usage: BASE=... node critic/scripts/c97_titleBattle.mjs <W> <H> <touch|desk> [field=meadow] [forces=corps] [air=both] [weather=]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], touch = process.argv[4] === 'touch', field = process.argv[5] ?? 'meadow', forces = process.argv[6] ?? 'corps', air = process.argv[7] ?? 'both', weather = process.argv[8] ?? '';
const L = `c97tb_${W}x${H}_${field}_${forces}`;
const out = { W, H, touch, field, forces, air, weather, errors: [], shots: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const snap = async (n) => { await page.waitForTimeout(300); out.shots.push(await shot(page, `${L}_${n}.png`)); };
const press = async (loc) => { try { if (touch) await loc.tap({ timeout: 5000 }); else await loc.click({ timeout: 5000 }); return 'ok'; } catch (e) { return e.message.split('\n')[0].slice(0, 200); } };
try {
  await page.goto(`${BASE}/`);
  await page.waitForSelector('[data-testid="title-battle-card"]', { timeout: 120000 });
  await page.waitForTimeout(1500);
  await page.getByTestId('title-battle-card').scrollIntoViewIfNeeded();
  out.card = await page.evaluate(() => { const c = document.querySelector('[data-testid="title-battle-card"]'); const r = c.getBoundingClientRect(); return { box: [r.left, r.top, r.width, r.height].map(Math.round), pageY: Math.round(r.top + scrollY), sideways: document.documentElement.scrollWidth - innerWidth, pickers: [...c.querySelectorAll('select, a')].map((e) => { const q = e.getBoundingClientRect(); return { id: e.dataset.testid, box: [q.left, q.top, q.width, q.height].map(Math.round), inside: q.left >= 0 && q.right <= innerWidth + 0.5, cut: e.scrollWidth > e.clientWidth + 1 }; }) }; });
  await snap('card');
  await page.getByTestId('title-battle-field').selectOption(field);
  await page.getByTestId('title-battle-forces').selectOption(forces);
  await page.getByTestId('title-battle-air').selectOption(air);
  if (weather) await page.getByTestId('title-battle-weather').selectOption(weather);
  out.href = await page.getByTestId('title-battle-start').getAttribute('href');
  const t0 = Date.now();
  out.start = await press(page.getByTestId('title-battle-start'));
  await page.waitForFunction(() => window.__diorama?.ready === true, null, { timeout: 240000 });
  out.secondsToReady = (Date.now() - t0) / 1000;
  await page.waitForTimeout(2500);
  await snap('open');
  const fps = (ms = 5000) => page.evaluate((ms) => new Promise((done) => { let n = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 < ms) requestAnimationFrame(f); else done({ fps: +((n * 1000) / (t - t0)).toFixed(1), worstMs: Math.round(worst) }); }; requestAnimationFrame(f); }), ms);
  out.gl = await page.evaluate(() => { const g = window.__diorama.three.renderer.getContext(); const e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null; });
  out.state = await page.evaluate(() => { const s = window.__diorama.state(); return { title: s.title, map: s.map, kind: s.kind, weather: s.weather, night: s.night, balls: s.balls.length, calls: s.calls, triangles: s.triangles }; });
  out.fpsOpen = await fps();
  const els = await page.evaluate(() => [...document.querySelectorAll('#hud button, #hud select, #hud input, #hud label, #hud > *, [data-testid], a')].filter((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; }).map((e) => { const r = e.getBoundingClientRect(); return { tag: e.tagName, id: e.dataset.testid ?? '', cls: String(e.className).slice(0, 30), href: e.getAttribute?.('href') ?? '', text: (e.innerText || e.title || '').replace(/\s+/g, ' ').slice(0, 60), box: [r.left, r.top, r.width, r.height].map(Math.round), outside: r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 }; }));
  out.controls = els.length;
  out.outside = els.filter((e) => e.outside).map((e) => ({ c: e.id || e.text || e.cls, box: e.box }));
  out.small = touch ? els.filter((e) => (e.tag === 'BUTTON' || e.tag === 'SELECT') && (e.box[3] < 28 || e.box[2] < 28)).map((e) => ({ c: e.id || e.text, box: e.box })) : [];
  out.links = els.filter((e) => e.tag === 'A' || /menu|title|back|leave/i.test(e.text + e.id)).map((e) => ({ c: e.id || e.text, href: e.href, box: e.box }));
  out.hudShare = await page.evaluate(() => { let a = 0; for (const e of document.querySelectorAll('#hud > *')) { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); if (c.display === 'none' || c.visibility === 'hidden') continue; a += Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)); } return +(a / (innerWidth * innerHeight)).toFixed(2); });
  // The share of the window where the battlefield shows (the page's canvas on top), on a 20 x 20 grid.
  out.fieldShare = await page.evaluate((() => { let n = 0, c = 0; for (let y = 0.5; y < 20; y++) for (let x = 0.5; x < 20; x++) { n++; if (document.elementFromPoint((x / 20) * innerWidth, (y / 20) * innerHeight)?.tagName === 'CANVAS') c++; } return +(c / n).toFixed(2); }));
  out.hints = await page.evaluate(() => [...document.querySelectorAll('#hud *')].filter((e) => e.children.length === 0 && /right-click|click|wheel|WASD/i.test(e.textContent ?? '') && e.getBoundingClientRect().width > 0).map((e) => e.textContent.replace(/\s+/g, ' ').slice(0, 240)).slice(0, 5));
  // One order by hand.
  const mine = await page.evaluate(() => { const d = window.__diorama; for (const x of d.state().balls.filter((y) => y.side === 0 && !y.out && !y.fled)) { const p = d.screenOf({ ball: x.id }); if (p[0] > 30 && p[1] > 60 && p[0] < innerWidth - 120 && p[1] < innerHeight - 60 && document.elementFromPoint(p[0], p[1])?.tagName === 'CANVAS') return { id: x.id, p, goal: x.goal, own: x.own }; } return null; });
  out.mine = mine;
  if (mine) {
    if (touch) await page.touchscreen.tap(mine.p[0], mine.p[1]); else await page.mouse.click(mine.p[0], mine.p[1]);
    await page.waitForTimeout(350);
    out.selected = await page.evaluate(() => window.__diorama.state().selected);
    const gp = await page.evaluate((() => { const d = window.__diorama; const pts = d.state().balls.filter((y) => !y.out && !y.fled).map((y) => d.screenOf({ ball: y.id })); for (let y = innerHeight * 0.75; y > innerHeight * 0.2; y -= 12) for (let x = innerWidth * 0.15; x < innerWidth * 0.85; x += 12) { if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS' || !d.groundAt(x, y)) continue; if (pts.every((p) => Math.hypot(p[0] - x, p[1] - y) > 45)) return [x, y]; } return null; }));
    out.ground = gp;
    const gx = gp ? gp[0] : mine.p[0] + 90, gy = gp ? gp[1] : mine.p[1] + 4;
    out.groundUnder = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [gx, gy]);
    if (touch) await page.touchscreen.tap(gx, gy); else await page.mouse.click(gx, gy, { button: 'right' });
    await page.waitForTimeout(350);
    out.afterOrder = await page.evaluate((id) => { const x = window.__diorama.state().balls.find((y) => y.id === id); return { goal: x.goal, own: x.own, selected: window.__diorama.state().selected }; }, mine.id);
    await snap('order');
  }
  // The battle at its natural clock for 20 s: frames while it is fought.
  out.fpsFight = await fps(20000);
  await snap('fight20s');
  out.fought = await page.evaluate(async () => { const d = window.__diorama; let i = 0; for (; i < 6000 && !d.result()?.final; i++) { d.step(1); const lg = document.querySelector('[data-testid="diorama-let-go"]'); if (d.result() && lg && !lg.classList.contains('hidden')) lg.click(); if (i % 40 === 0) await new Promise((r) => setTimeout(r, 0)); } const r = d.result(); return { steps: i, final: r?.final ?? false, winner: r?.winner }; });
  await page.waitForTimeout(1200);
  out.endCard = await page.evaluate(() => { const e = document.querySelector('#hud .end'); if (!e) return null; const r = e.getBoundingClientRect(); return { box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, text: e.innerText.replace(/\s+/g, ' ').slice(0, 600), buttons: [...e.querySelectorAll('button, a')].filter((x) => x.getBoundingClientRect().width > 0).map((x) => { const q = x.getBoundingClientRect(); return { id: x.dataset.testid, text: x.innerText, box: [q.left, q.top, q.width, q.height].map(Math.round), inside: q.left >= 0 && q.top >= 0 && q.right <= innerWidth + 0.5 && q.bottom <= innerHeight + 0.5 }; }) }; });
  await snap('end');
} catch (e) { out.error = String(e.stack ?? e).slice(0, 700); try { await snap('error'); } catch {} }
console.log(JSON.stringify(out, null, 1));
save(`c97_tb_${W}x${H}_${field}_${forces}.json`, out); await b.close(); console.log('done:');
