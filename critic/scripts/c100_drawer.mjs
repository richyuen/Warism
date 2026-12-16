// Critic run 100 (new; uiUxPolish, R349/ADR-1302): the diorama's drawer on a phone. The land or sea page at one size (touch, DPR 3), past
// the opening: the folded strip (its box, its buttons and their sizes); ☰ opens the drawer (its box, the share of the view it covers, what lies
// under it: the player's units under the drawer's box); an order button ("All") is pressed (does the drawer fold? is anything picked?);
// a tap on open ground orders them (own / goal); ☰ again and the view turned (W<->H) while the drawer is open, then folded: is the
// field's fit the new strip's (the units' screen box before/after); the visual cover measured by boxes, not elementFromPoint (the hint has
// pointer-events: none). Usage: BASE=... node c100_drawer.mjs <W> <H> [land|sea]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], P = process.argv[4] ?? 'land', sea = P === 'sea';
const handle = sea ? '__sea' : '__diorama', pre = sea ? 'sea' : 'diorama';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const out = { W, H, P, errors: [] };
page.on('pageerror', (e) => out.errors.push(e.message));
await page.goto(`${BASE}/diorama.html?${sea ? 'sea=1&west=ENG&east=GER&' : ''}seed=11`);
await page.waitForFunction((n) => window[n]?.ready === true, handle, { timeout: 180000 });
await page.waitForTimeout(7000);
await page.evaluate((n) => window[n].pause(true), handle);
const boxes = () => page.evaluate(() => {
  const r = (e) => { if (!e) return null; const q = e.getBoundingClientRect(); return q.width > 0 ? [q.left, q.top, q.width, q.height].map(Math.round) : null; };
  const vis = [...document.querySelectorAll('#hud button')].filter((x) => x.getBoundingClientRect().width > 0).map((x) => ({ t: (x.dataset.testid || x.innerText).slice(0, 24), box: r(x) }));
  return { bottom: r(document.querySelector('#hud .bottom')), top: r(document.querySelector('#hud .top')), hint: r(document.querySelector('#hud .hint')), drawer: document.querySelector('#hud .bottom')?.classList.contains('drawer'), buttons: vis };
});
const units = () => page.evaluate(({ n, sea }) => { const d = window[n]; const s = d.state(); const l = sea ? s.ships.filter((q) => q.side === 0 && !q.out).map((q) => d.screenOf(q.id)) : s.balls.filter((q) => q.side === 0 && !q.out && !q.fled).map((q) => d.screenOf({ ball: q.id }));
  const xs = l.map((p) => p[0]), ys = l.map((p) => p[1]); return { n: l.length, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round), pts: l }; }, { n: handle, sea });
const covered = (pts, box) => (box ? pts.filter(([x, y]) => x >= box[0] && x <= box[0] + box[2] && y >= box[1] && y <= box[1] + box[3]).length : 0);
out.folded = await boxes(); out.unitsFolded = await units(); delete out.unitsFolded.pts;
out.shotFolded = await shot(page, `c100drawer_${P}_${W}x${H}_folded.png`);
const fold = page.getByTestId(`${pre}-fold`);
out.foldCount = await fold.count();
if (out.foldCount) {
  await fold.tap(); await page.waitForTimeout(400);
  out.open = await boxes();
  const u = await units();
  out.underDrawer = covered(u.pts, out.open.bottom); out.unitCount = u.n;
  out.drawerShare = out.open.bottom ? +((out.open.bottom[2] * out.open.bottom[3]) / (W * H)).toFixed(2) : 0;
  out.shotOpen = await shot(page, `c100drawer_${P}_${W}x${H}_open.png`);
  // "All": the first order button whose text starts with All
  const all = page.locator('#hud .orders button', { hasText: /^All/ }).first();
  out.allCount = await all.count();
  if (out.allCount) { await all.tap(); await page.waitForTimeout(400); out.afterAll = { drawer: (await boxes()).drawer, selected: await page.evaluate((n) => window[n].state().selected.length, handle) }; }
  out.shotAfterAll = await shot(page, `c100drawer_${P}_${W}x${H}_afterAll.png`);
  const g = await page.evaluate(({ n, sea }) => { const d = window[n]; const s = d.state(); const pts = sea ? s.ships.map((q) => d.screenOf(q.id)) : s.balls.map((q) => d.screenOf({ ball: q.id })); for (let y = innerHeight * 0.3; y < innerHeight * 0.75; y += 8) for (let x = innerWidth * 0.2; x < innerWidth * 0.8; x += 8) { if (document.elementFromPoint(x, y)?.tagName !== 'CANVAS') continue; if (pts.every((p) => Math.hypot(p[0] - x, p[1] - y) > 45)) return [x, y]; } return null; }, { n: handle, sea });
  out.ground = g;
  if (g) { await page.touchscreen.tap(g[0], g[1]); await page.waitForTimeout(400);
    out.afterGround = await page.evaluate(({ n, sea }) => { const s = window[n].state(); const l = sea ? s.ships.filter((q) => q.side === 0) : s.balls.filter((q) => q.side === 0); return { own: l.filter((q) => q.own).length, n: l.length, targeted: l.filter((q) => q.target != null || q.goal != null).length }; }, { n: handle, sea }); }
  // the drawer open, the view turned
  await fold.tap(); await page.waitForTimeout(300);
  await page.setViewportSize({ width: H, height: W }); await page.waitForTimeout(800);
  out.turnedOpen = await boxes();
  if (await fold.isVisible()) { await fold.tap(); await page.waitForTimeout(500); }
  out.turnedFolded = await boxes();
  const ut = await units(); delete ut.pts; out.unitsTurned = ut;
  out.shotTurned = await shot(page, `c100drawer_${P}_${H}x${W}_turned.png`);
  // the same page opened at the turned size, for comparison of the fit
  const p2 = await ctx.newPage();
  await p2.setViewportSize({ width: H, height: W });
  await p2.goto(`${BASE}/diorama.html?${sea ? 'sea=1&west=ENG&east=GER&' : ''}seed=11`);
  await p2.waitForFunction((n) => window[n]?.ready === true, handle, { timeout: 180000 });
  await p2.waitForTimeout(7000);
  await p2.evaluate((n) => window[n].pause(true), handle);
  out.freshAtTurned = await p2.evaluate(({ n, sea }) => { const d = window[n]; const s = d.state(); const l = sea ? s.ships.filter((q) => q.side === 0 && !q.out).map((q) => d.screenOf(q.id)) : s.balls.filter((q) => q.side === 0 && !q.out && !q.fled).map((q) => d.screenOf({ ball: q.id })); const xs = l.map((p) => p[0]), ys = l.map((p) => p[1]); return { n: l.length, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round) }; }, { n: handle, sea });
}
console.log(JSON.stringify(out, null, 1));
save(`c100_drawer_${P}_${W}x${H}.json`, out); await b.close(); console.log('done:');
