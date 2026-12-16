// Critic run 99 (new; uiUxPolish, R358): what a tap the hint takes costs, and the field like for like. The land or sea page at one phone size
// (touch, DPR 3), past the opening banner: the canvas's share of the view with the hint open and put away (by "?"), each with a picture; then,
// hint open, a tap on the player's unit nearest the hint's lower edge but clear of it (canvas on top at its point): the elements that took the
// pointerdown / pointerup / click (a capture listener), picked or not, the hint after; a second tap on the same unit (picked?); a tap on open
// ground (the order: own / goal set?). Usage: BASE=... node c99_hintCost.mjs <W> <H> [land|sea]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], P = process.argv[4] ?? 'land', sea = P === 'sea';
const handle = sea ? '__sea' : '__diorama', help = sea ? 'sea-help' : 'diorama-help';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
const out = { W, H, P, errors: [] };
page.on('pageerror', (e) => out.errors.push(e.message));
await page.goto(`${BASE}/diorama.html?${sea ? 'sea=1&west=ENG&east=GER&' : ''}seed=7`);
await page.waitForFunction((n) => window[n]?.ready === true, handle, { timeout: 180000 });
await page.waitForTimeout(7000);
await page.evaluate((n) => window[n].pause(true), handle);
const share = () => page.evaluate(() => { let n = 0, c = 0; for (let y = 0.5; y < 40; y++) for (let x = 0.5; x < 40; x++) { n++; if (document.elementFromPoint((x / 40) * innerWidth, (y / 40) * innerHeight)?.tagName === 'CANVAS') c++; } return +(c / n).toFixed(3); });
const hintOpen = () => page.evaluate(() => getComputedStyle(document.querySelector('#hud .hint')).display !== 'none');
out.shareOpen = await share(); out.shotOpen = await shot(page, `c99hintCost_${P}_${W}x${H}_open.png`);
await page.getByTestId(help).tap(); await page.waitForTimeout(300);
out.hintAfterHelp = await hintOpen();
out.shareClosed = await share(); out.shotClosed = await shot(page, `c99hintCost_${P}_${W}x${H}_closed.png`);
await page.getByTestId(help).tap(); await page.waitForTimeout(300);
out.hintReopened = await hintOpen();
await page.evaluate(() => { window.__c99 = []; for (const t of ['pointerdown', 'pointerup', 'click']) document.addEventListener(t, (e) => window.__c99.push(`${t}:${e.target.tagName}.${String(e.target.className).slice(0, 16)}`), true); });
const u = await page.evaluate(({ n, sea }) => {
  const d = window[n]; const s = d.state(); const r = document.querySelector('#hud .hint').getBoundingClientRect();
  const list = sea ? s.ships.filter((q) => q.side === 0 && !q.out).map((q) => ({ id: q.id, p: d.screenOf(q.id) })) : s.balls.filter((q) => q.side === 0 && !q.out && !q.fled).map((q) => ({ id: q.id, p: d.screenOf({ ball: q.id }) }));
  const ok = list.filter(({ p: [x, y] }) => document.elementFromPoint(x, y)?.tagName === 'CANVAS' && x >= r.left && x <= r.right && (y > r.bottom || y < r.top)).map((q) => ({ ...q, gap: q.p[1] > r.bottom ? q.p[1] - r.bottom : r.top - q.p[1] }));
  ok.sort((a, b) => a.gap - b.gap);
  return ok[0] ?? null;
}, { n: handle, sea });
out.unit = u;
if (u) {
  await page.touchscreen.tap(u.p[0], u.p[1]); await page.waitForTimeout(300);
  out.tap1 = { events: await page.evaluate(() => window.__c99.splice(0)), selected: await page.evaluate((n) => window[n].state().selected, handle), hintOpen: await hintOpen() };
  await page.touchscreen.tap(u.p[0], u.p[1]); await page.waitForTimeout(300);
  out.tap2 = { events: await page.evaluate(() => window.__c99.splice(0)), selected: await page.evaluate((n) => window[n].state().selected, handle), hintOpen: await hintOpen() };
  const g = await page.evaluate(({ n, sea }) => { const d = window[n]; const s = d.state(); const pts = sea ? s.ships.map((q) => d.screenOf(q.id)) : s.balls.map((q) => d.screenOf({ ball: q.id })); for (let y = innerHeight * 0.2; y < innerHeight * 0.8; y += 8) for (let x = innerWidth * 0.15; x < innerWidth * 0.85; x += 8) { const ok = [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].every(([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.tagName === 'CANVAS'); if (ok && pts.every((p) => Math.hypot(p[0] - x, p[1] - y) > 45)) return [x, y]; } return null; }, { n: handle, sea });
  out.ground = g;
  if (g) {
    await page.touchscreen.tap(g[0], g[1]); await page.waitForTimeout(400);
    out.order = await page.evaluate(({ n, id, sea }) => { const s = window[n].state(); const x = sea ? s.ships.find((q) => q.id === id) : s.balls.find((q) => q.id === id); return sea ? { target: x.target, selected: s.selected } : { own: x.own, march: x.march, goal: x.goal, selected: s.selected }; }, { n: handle, id: u.id, sea });
    out.hintAfterOrder = await hintOpen();
  }
}
console.log(JSON.stringify(out, null, 1));
save(`c99_hintCost_${P}_${W}x${H}.json`, out); await b.close(); console.log('done:');
