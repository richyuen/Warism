// Critic run 99: run 98's probe (c98_seaWater.mjs) unchanged but for its file names (c99).
// Critic run 98 (new; naval, uiUxPolish: R346 at a short view): the page's own sea battle by a finger, every ship picked and set at one enemy
// ship by the page's API, then a tap on each point of a grid over the field that the canvas has on top and no ship within 45 px of: does the
// tap sail them (targets cleared), set them at a ship (targets changed), or do nothing. Usage: BASE=... node c99_seaWater.mjs <W> <H> [seed=7]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], seed = process.argv[4] ?? '7';
const out = { W, H, seed, errors: [], taps: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
try {
  await page.goto(`${BASE}/diorama.html?sea=1&seed=${seed}&west=ENG&east=GER`);
  await page.waitForFunction(() => window.__sea?.ready === true, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__sea.auto(false); window.__sea.pause(true); });
  out.canvasShare = await page.evaluate(() => { let n = 0, c = 0; for (let y = 5; y < innerHeight; y += 10) for (let x = 5; x < innerWidth; x += 10) { n++; if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') c++; } return +(c / n).toFixed(3); });
  const pts = await page.evaluate(() => { const s = window.__sea.state(); const ps = s.ships.filter((x) => !x.out).map((x) => window.__sea.screenOf(x.id)); const r = []; for (let y = 10; y < innerHeight; y += 16) for (let x = 10; x < innerWidth; x += 24) if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && ps.every((p) => Math.hypot(p[0] - x, p[1] - y) > 45)) r.push([x, y]); return r; });
  out.points = pts.length;
  // Nearest the ships first (the field about them), not the window's top.
  const mid = await page.evaluate(() => { const ps = window.__sea.state().ships.filter((x) => !x.out).map((x) => window.__sea.screenOf(x.id)); return [ps.reduce((n, p) => n + p[0], 0) / ps.length, ps.reduce((n, p) => n + p[1], 0) / ps.length]; });
  pts.sort((p, q) => Math.hypot(p[0] - mid[0], p[1] - mid[1]) - Math.hypot(q[0] - mid[0], q[1] - mid[1]));
  const foe = await page.evaluate(() => window.__sea.state().ships.find((x) => x.side === 1 && !x.out).id);
  for (const [x, y] of pts.slice(0, 40)) {
    await page.evaluate((f) => { window.__sea.select('all'); window.__sea.attack(f); }, foe);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(150);
    const r = await page.evaluate(() => { const s = window.__sea.state(); const m = s.ships.filter((z) => z.side === 0 && !z.out); return { picked: s.selected.length, aimed: m.filter((z) => z.target).length, targets: [...new Set(m.map((z) => z.target).filter(Boolean))] }; });
    out.taps.push({ at: [x, y], did: r.picked < 2 ? 'picked' : r.aimed === 0 ? 'sail' : r.targets.length === 1 && r.targets[0] === foe ? 'nothing' : 'aimed', r });
  }
  out.tally = out.taps.reduce((t, x) => ((t[x.did] = (t[x.did] ?? 0) + 1), t), {});
  out.shot = await shot(page, `c99seaWater_${W}x${H}.png`);
} catch (e) { out.error = String(e).slice(0, 500); }
console.log(JSON.stringify(out, null, 1)); save(`c99_seaWater_${W}x${H}.json`, out); await b.close(); console.log('done:');
