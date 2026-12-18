// Critic run 101 (new; R398, R399: the diorama by a finger): the page of its own at a phone's size (touch, DPR 3), land or sea. Read:
//  S the folded strip: every visible button of #hud (box, on top, under 28 px, pairs that overlap), the hint's box and words, the field's share;
//  Q one tap on All (how many picked, the drawer's state), one on Hold/Stop (what changed);
//  P Select: on, three of the player's units tapped one by one (picked 3? any order given?), a box drawn by a finger over the line;
//  L Line (land): the picked sent to a line drawn by a finger over open ground (how many goals moved);
//  T two fingers turned by 60 degrees round the middle (the camera before and after); a pinch (the distance before and after).
// Usage: BASE=... node critic/scripts/c101_strip.mjs <W> <H> [land|sea]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], P = process.argv[4] ?? 'land', sea = P === 'sea', hd = sea ? '__sea' : '__diorama';
const PRE = sea ? 'sea' : 'diorama';
const L = `c101strip_${P}_${W}x${H}`; const out = { W, H, P, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page);
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
const drag = async (a, c, steps = 12) => { await touch('touchStart', [a]); for (let i = 1; i <= steps; i++) { await touch('touchMove', [[a[0] + ((c[0] - a[0]) * i) / steps, a[1] + ((c[1] - a[1]) * i) / steps]]); await page.waitForTimeout(16); } await touch('touchEnd', []); await page.waitForTimeout(350); };
const st = () => page.evaluate((hd) => { const d = window[hd]; const s = d.state(); const us = s.balls ?? s.ships; return { selected: s.selected.length, camera: s.camera, mine: us.filter((u) => u.side === 0 && !u.out).map((u) => ({ id: u.id, goal: JSON.stringify(u.goal ?? null), target: u.target ?? null, own: u.own, hold: u.hold ?? u.holding ?? null, p: d.screenOf(s.balls ? { ball: u.id } : u.id) })) }; }, hd);
const layout = () => page.evaluate(() => { const bs = [...document.querySelectorAll('#hud button, #hud select')].map((e) => ({ e, r: e.getBoundingClientRect(), c: getComputedStyle(e) })).filter(({ r, c }) => r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && +c.opacity > 0.05).map(({ e, r }) => { const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { id: e.dataset.testid ?? (e.innerText || e.title).slice(0, 20), box: [r.left, r.top, r.width, r.height].map((n) => +n.toFixed(1)), onTop: t === e || e.contains(t), inside: r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, cut: e.scrollWidth > e.clientWidth + 1 }; }); const over = []; for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) { const a = bs[i].box, c = bs[j].box; const ox = Math.min(a[0] + a[2], c[0] + c[2]) - Math.max(a[0], c[0]), oy = Math.min(a[1] + a[3], c[1] + c[3]) - Math.max(a[1], c[1]); if (ox > 1 && oy > 1) over.push([bs[i].id, bs[j].id]); } const h = document.querySelector('#hud .hint'); const hr = h?.getBoundingClientRect(); let n = 0, c = 0; for (let y = 0.5; y < 40; y++) for (let x = 0.5; x < 40; x++) { n++; if (document.elementFromPoint((x / 40) * innerWidth, (y / 40) * innerHeight)?.tagName === 'CANVAS') c++; } return { buttons: bs, small: bs.filter((x) => x.box[3] < 28 || x.box[2] < 28).map((x) => [x.id, x.box[2], x.box[3]]), covered: bs.filter((x) => !x.onTop).map((x) => x.id), outside: bs.filter((x) => !x.inside).map((x) => x.id), cut: bs.filter((x) => x.cut).map((x) => x.id), overlap: over, hint: h ? { box: [hr.left, hr.top, hr.width, hr.height].map(Math.round), text: h.innerText.replace(/\s+/g, ' ').slice(0, 200), clipped: h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 1 } : null, fieldShare: +(c / n).toFixed(2), bottom: String(document.querySelector('#hud .bottom')?.className) }; });
const tapId = async (id) => { const l = page.locator(`[data-testid="${id}"]`); if (!(await l.count()) || !(await l.isVisible())) return 'absent'; try { await l.tap({ timeout: 4000 }); await page.waitForTimeout(350); return 'ok'; } catch (e) { return String(e.message).split('\n')[0].slice(0, 160); } };
try {
  await page.goto(`${BASE}/diorama.html?${sea ? 'sea=1&' : ''}seed=${process.env.SEED ?? 17}`);
  await page.waitForFunction((hd) => window[hd]?.ready === true, hd, { timeout: 120000 });
  await page.waitForTimeout(6000); // the opening flight
  await page.evaluate((hd) => { const d = window[hd]; d.auto?.(false); d.pause(true); }, hd);
  out.S = await layout(); await shot(page, `${L}_S.png`);
  const s0 = await st();
  out.S.mineInView = s0.mine.filter((u) => u.p[0] >= 0 && u.p[0] <= W && u.p[1] >= 0 && u.p[1] <= H).length + ' of ' + s0.mine.length;
  out.S.mineX = [Math.round(Math.min(...s0.mine.map((u) => u.p[0]))), Math.round(Math.max(...s0.mine.map((u) => u.p[0])))];
  // Q
  out.Q = { all: await tapId(PRE + '-quick-all') }; let s1 = await st(); out.Q.picked = `${s1.selected} of ${s1.mine.length}`; out.Q.bottomAfterAll = (await layout()).bottom;
  out.Q.second = await tapId(sea ? 'sea-quick-stop' : 'diorama-quick-hold'); let s2 = await st();
  out.Q.changed = s2.mine.filter((u, i) => JSON.stringify(u) !== JSON.stringify(s1.mine[i])).length; out.Q.sample = [s1.mine[0], s2.mine[0]];
  out.Q.quickIds = out.S.buttons.filter((x) => String(x.id).includes('-quick')).map((x) => x.id);
  await shot(page, `${L}_Q.png`);
  // clear the selection: a tap on open ground orders; so use Select's own taps instead
  // P (the pick emptied first, so that Select's own picks are what is counted: the first runs of the sea had All's 34 still picked)
  out.P0 = await page.evaluate((hd) => { const d = window[hd]; try { d.select([]); } catch (e) { return String(e).slice(0, 80); } return d.state().selected.length; }, hd);
  out.P = { on: await tapId(PRE + '-select') };
  out.P.cls = await page.evaluate(() => document.querySelector('[data-testid="' + (window.__sea ? 'sea' : 'diorama') + '-select"]')?.className ?? null);
  const before = await st();
  const vis = before.mine.filter((u) => u.p[0] > 20 && u.p[0] < W - 20 && u.p[1] > 60 && u.p[1] < H - 70);
  out.P.selectedAtStart = before.selected;
  let taps = 0; for (const u of vis.slice(0, 3)) { const under = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, u.p); if (under !== 'CANVAS') continue; await page.touchscreen.tap(u.p[0] + 6, u.p[1] - 5); await page.waitForTimeout(300); taps++; }
  const afterTaps = await st(); out.P.taps = taps; out.P.selectedAfterTaps = afterTaps.selected; out.P.ordersByTaps = afterTaps.mine.filter((u, i) => u.goal !== before.mine[i].goal || u.target !== before.mine[i].target).length;
  if (vis.length) { const xs = vis.map((u) => u.p[0]), ys = vis.map((u) => u.p[1]); await drag([Math.max(4, Math.min(...xs) - 20), Math.max(50, Math.min(...ys) - 30)], [Math.min(W - 4, Math.max(...xs) + 20), Math.min(H - 60, Math.max(...ys) + 25)]); const ab = await st(); out.P.boxPicked = `${ab.selected} of ${vis.length} in view`; out.P.ordersByBox = ab.mine.filter((u, i) => u.goal !== before.mine[i].goal || u.target !== before.mine[i].target).length; out.P.cameraMovedByBox = JSON.stringify(ab.camera) !== JSON.stringify(before.camera); }
  await shot(page, `${L}_P.png`);
  out.P.off = await tapId(PRE + '-select');
  // L
  if (!sea) {
    const b0 = await st(); out.L = { on: await tapId('diorama-line'), picked: b0.selected };
    const y = Math.round(H * 0.42); await drag([W * 0.2, y], [W * 0.8, y]);
    const b1 = await st(); out.L.goalsMoved = b1.mine.filter((u, i) => u.goal !== b0.mine[i].goal).length; out.L.cameraMoved = JSON.stringify(b1.camera) !== JSON.stringify(b0.camera);
    out.L.cls = await page.evaluate(() => document.querySelector('[data-testid="diorama-line"]')?.className ?? null);
    await shot(page, `${L}_L.png`);
    if (/\bon\b/.test(out.L.cls ?? '')) await tapId('diorama-line');
  }
  // T: two fingers round the middle by 60 degrees.
  const c0 = (await st()).camera; const cx = W / 2, cy = H / 2, r = Math.min(W, H) * 0.3;
  const pts = (a) => [[cx + r * Math.cos(a), cy + r * Math.sin(a)], [cx - r * Math.cos(a), cy - r * Math.sin(a)]];
  await touch('touchStart', pts(0)); for (let i = 1; i <= 20; i++) { await touch('touchMove', pts((i / 20) * Math.PI / 3)); await page.waitForTimeout(16); } await touch('touchEnd', []); await page.waitForTimeout(500);
  const c1 = (await st()).camera; out.T = { before: c0, afterTurn: c1 };
  const pp = (k) => [[cx - r * k, cy], [cx + r * k, cy]];
  await touch('touchStart', pp(1)); for (let i = 1; i <= 20; i++) { await touch('touchMove', pp(1 - i / 40)); await page.waitForTimeout(16); } await touch('touchEnd', []); await page.waitForTimeout(500);
  out.T.afterPinch = (await st()).camera;
  await shot(page, `${L}_T.png`);
  // The drawer opened: its buttons.
  out.D = { fold: await tapId(PRE + '-fold') }; const lo = await layout(); out.D.small = lo.small; out.D.outside = lo.outside; out.D.covered = lo.covered; out.D.overlap = lo.overlap; out.D.fieldShare = lo.fieldShare; await shot(page, `${L}_D.png`);
} catch (e) { out.error = String(e.stack ?? e).slice(0, 600); try { await shot(page, `${L}_error.png`); } catch {} }
console.log(JSON.stringify(out, null, 1)); save(`c101_strip_${P}_${W}x${H}.json`, out); await b.close();
