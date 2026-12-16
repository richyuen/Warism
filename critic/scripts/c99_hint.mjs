// Critic run 99 (new; uiUxPolish, R358's "on a phone the diorama's hint stands over the field until the first order; a tap puts it away,
// '?' brings it back"). For the land page and the sea page, at the four phone sizes (touch, DPR 3) and the desk: the hint as drawn (box, on top,
// its words cut or not, its top inside the window), how much of the field it covers (the canvas area not under a bar), how many balls or
// ships lie under it, the "?" button's box; then a tap on the hint, the "?" again, and the first order (All, then a tap on open ground).
// Usage: BASE=... node c99_hint.mjs [land|sea|both]
import { chromium } from '@playwright/test';
import { BASE, shot } from './c85_lib.mjs';
const which = process.argv[2] ?? 'both';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const out = [];
const PAGES = [
  { name: 'sea', url: '/diorama.html?sea=1&seed=7&west=ENG&east=GER', handle: '__sea', all: 'sea-all', help: 'sea-help' },
  { name: 'land', url: '/diorama.html?seed=7', handle: '__diorama', all: 'diorama-all', help: 'diorama-help' },
].filter((p) => which === 'both' || p.name === which);
const measure = (page, handle) => page.evaluate((name) => {
  const hint = document.querySelector('#hud .hint');
  const r = hint.getBoundingClientRect();
  const c = getComputedStyle(hint);
  const at = r.width > 0 ? document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) : null;
  const help = document.querySelector('#hud button.help');
  const hr = help?.getBoundingClientRect();
  // The field: canvas points not under any HUD element (sampled every 6 px), and how many of them the hint covers.
  let field = 0, underHint = 0;
  for (let y = 3; y < innerHeight; y += 6) for (let x = 3; x < innerWidth; x += 6) {
    const e = document.elementFromPoint(x, y);
    const inHint = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && r.width > 0;
    if (e?.id === 'scene') field++;
    else if (inHint && (e === hint || hint.contains(e))) { field++; underHint++; }
  }
  const d = window[name];
  const s = d.state();
  const units = s.ships ? s.ships.map((q) => ({ side: q.side, p: d.screenOf(q.id) })) : (s.balls ?? []).map((q) => ({ side: q.side, p: d.screenOf({ ball: q.id }) }));
  const under = units.filter(({ p: [x, y] }) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && r.width > 0);
  const onScreen = units.filter(({ p: [x, y] }) => x >= 0 && x <= innerWidth && y >= 0 && y <= innerHeight);
  return {
    text: hint.textContent, display: c.display, box: [r.left, r.top, r.width, r.height].map(Math.round), fontPx: c.fontSize,
    cut: hint.scrollHeight > hint.clientHeight + 1 || hint.scrollWidth > hint.clientWidth + 1, topInside: r.top >= 0,
    onTop: at ? (at === hint || hint.contains(at) ? 'itself' : `${at.tagName}#${at.id}.${at.className}`) : null,
    fieldPts: field, hintCoversField: field ? +(underHint / field).toFixed(3) : null,
    units: units.length, onScreen: onScreen.length, underHint: under.length, ownUnder: under.filter((u) => u.side === 0).length,
    help: hr ? { box: [hr.left, hr.top, hr.width, hr.height].map(Math.round), shown: getComputedStyle(help).display !== 'none' } : null,
  };
}, handle);
const openGround = (page, handle) => page.evaluate((name) => {
  const d = window[name]; const s = d.state();
  const spots = s.ships ? s.ships.map((q) => d.screenOf(q.id)) : (s.balls ?? []).map((q) => d.screenOf({ ball: q.id }));
  const clear = (x, y) => [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20]].every(([dx, dy]) => document.elementFromPoint(x + dx, y + dy)?.id === 'scene');
  let best = null, near = Infinity;
  for (let y = 20; y < innerHeight - 20; y += 8) for (let x = 20; x < innerWidth - 20; x += 8) {
    const d2 = Math.hypot(x - innerWidth / 2, y - innerHeight / 2);
    if (d2 >= near || !clear(x, y) || !spots.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > 45)) continue;
    best = { x, y }; near = d2;
  }
  return best;
}, handle);
for (const P of PAGES) {
  for (const [W, H] of [[393, 852], [393, 659], [852, 393], [734, 343], [2560, 1305]]) {
    const touch = W < 2000;
    const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    const r = { page: P.name, W, H, touch };
    try {
      await page.goto(`${BASE}${P.url}`);
      await page.waitForFunction((n) => window[n]?.ready === true, P.handle, { timeout: 180000 });
      await page.waitForTimeout(1500);
      r.A_open = await measure(page, P.handle);
      r.A_shot = await shot(page, `c99hint_${P.name}_${W}x${H}_A.png`);
      if (touch) {
        // A tap on the hint itself: put away?
        const [x, y, w, h] = r.A_open.box;
        if (w > 0) { await page.touchscreen.tap(x + w / 2, y + h / 2); await page.waitForTimeout(400); }
        r.B_afterTapHint = await measure(page, P.handle);
        await page.getByTestId(P.help).tap({ timeout: 5000 }).catch((e) => (r.B_helpErr = String(e).slice(0, 120)));
        await page.waitForTimeout(400);
        r.C_afterHelp = await measure(page, P.handle);
        r.C_shot = await shot(page, `c99hint_${P.name}_${W}x${H}_C.png`);
        // The first order: All, then a tap on open ground or water.
        await page.getByTestId(P.all).tap({ timeout: 5000 }).catch((e) => (r.D_allErr = String(e).slice(0, 120)));
        await page.waitForTimeout(300);
        r.D_afterAll = await measure(page, P.handle);
        const g = await openGround(page, P.handle);
        r.D_ground = g;
        if (g) { await page.touchscreen.tap(g.x, g.y); await page.waitForTimeout(600); }
        r.E_afterOrder = await measure(page, P.handle);
        r.E_shot = await shot(page, `c99hint_${P.name}_${W}x${H}_E.png`);
      }
    } catch (e) { r.err = String(e).slice(0, 300); }
    r.errs = errs;
    out.push(r);
    await ctx.close();
  }
}
console.log(JSON.stringify(out, null, 1));
await b.close(); console.log('done:');
