// Critic run 101 (R101-N1): how wide a ball (0.6 units, BALL_UNITS) is on the screen at a given camera distance: the page of its own at W x H
// (touch, DPR 3), paused, its camera set to each distance of the list (the view otherwise as it settled); px per unit read off the ground at
// the middle ball of the player's line (groundAt 10 px either side of its point).
// Usage: BASE=... node critic/scripts/c101_ballPx.mjs <W> <H> <d1,d2,...>
import { chromium } from '@playwright/test';
import { BASE, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], DS = process.argv[4].split(',').map(Number);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
const out = { W, H, rows: [] };
await page.goto(`${BASE}/diorama.html?seed=17`);
await page.waitForFunction(() => window.__diorama?.ready === true, null, { timeout: 120000 });
await page.waitForTimeout(6000);
await page.evaluate(() => { const d = window.__diorama; d.auto?.(false); d.pause(true); });
out.home = await page.evaluate(() => window.__diorama.state().camera);
for (const dist of DS) {
  const r = await page.evaluate((dist) => { const d = window.__diorama; const c = d.state().camera; d.camera({ bearing: c.bearing, height: c.height, distance: dist / c.fit, target: c.target }); const s = d.state(); const mine = s.balls.filter((b) => b.side === 0 && !b.out); const m = mine[Math.floor(mine.length / 2)]; const p = d.screenOf({ ball: m.id }); const a = d.groundAt(p[0] - 10, p[1]), e = d.groundAt(p[0] + 10, p[1]); const perPx = a && e ? Math.hypot(a.x - e.x, a.z - e.z) / 20 : null; return { asked: dist, distance: s.camera.distance, p: p.map(Math.round), unitsPerPx: perPx, ballPx: perPx ? +(0.6 / perPx).toFixed(1) : null }; }, dist);
  out.rows.push(r);
}
console.log(JSON.stringify(out, null, 1)); save(`c101_ballPx_${W}x${H}.json`, out); await b.close();
