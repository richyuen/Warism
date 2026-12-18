// Critic run 101: at sea, Select on and the pick emptied: each of the player's ships in view with the canvas on top is tapped at its own point
// (screenOf), paused; does the tap pick that ship? Then the same with Select off (a plain tap).
// Usage: BASE=... node critic/scripts/c101_seaTap.mjs <W> <H>
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3];
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
const out = { W, H, errors: [] }; page.on('pageerror', (e) => out.errors.push(e.message.slice(0, 200)));
await page.goto(`${BASE}/diorama.html?sea=1&seed=17`);
await page.waitForFunction(() => window.__sea?.ready === true, null, { timeout: 120000 });
await page.waitForTimeout(5000);
await page.evaluate(() => window.__sea.pause(true));
const run = async (mode) => {
  const r = { n: 0, picked: 0, misses: [] };
  await page.evaluate(() => window.__sea.select('none'));
  const sel = page.getByTestId('sea-select'); const on = /\bon\b/.test((await sel.getAttribute('class')) ?? '');
  if ((mode === 'select') !== on) await sel.tap();
  const ships = await page.evaluate(() => { const d = window.__sea, s = d.state(); return s.ships.filter((x) => x.side === 0 && !x.sunk).map((x) => ({ id: x.id, p: d.screenOf(x.id) })).filter((x) => x.p && x.p[0] > 10 && x.p[0] < innerWidth - 10 && x.p[1] > 10 && x.p[1] < innerHeight - 10 && document.elementFromPoint(x.p[0], x.p[1])?.tagName === 'CANVAS'); });
  for (const s of ships.slice(0, 12)) { await page.evaluate(() => window.__sea.select('none')); await page.touchscreen.tap(s.p[0], s.p[1]); await page.waitForTimeout(250); const got = await page.evaluate(() => window.__sea.state().selected); r.n++; if (got.length === 1 && got[0] === s.id) r.picked++; else r.misses.push({ id: s.id, got: got.slice(0, 4) }); }
  return r;
};
try { out.keys = await page.evaluate(() => Object.keys(window.__sea.state().ships[0])); out.select = await run('select'); await shot(page, `c101seaTap_${W}x${H}.png`); out.plain = await run('plain'); } catch (e) { out.error = String(e.stack ?? e).slice(0, 500); }
console.log(JSON.stringify(out)); save(`c101_seaTap_${W}x${H}.json`, out); await b.close();
