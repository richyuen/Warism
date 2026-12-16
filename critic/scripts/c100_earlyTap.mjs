// Critic run 100 (new; stability: the monkey's "Cannot read properties of undefined (reading 'battle')" at 393 x 659, c85_mky_100813): the
// diorama page (land or sea) opened and, before it is ready, every visible button tapped and the order keys pressed, again and again for
// SECS seconds (each error with the act before it); page errors with their stacks, the time each came, and whether the page then became ready.
// Usage: BASE=... node c100_earlyTap.mjs <W> <H> <touch|desk> [land|sea] [SECS=12]
import { chromium } from '@playwright/test';
import { BASE, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], touch = process.argv[4] === 'touch', P = process.argv[5] ?? 'land', SECS = +(process.argv[6] ?? 12);
const sea = P === 'sea', handle = sea ? '__sea' : '__diorama';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
const out = { W, H, touch, P, errors: [], acts: 0, readyAt: null };
let cur = 'load';
const t0 = Date.now();
page.on('pageerror', (e) => out.errors.push({ cause: cur, at: (Date.now() - t0) / 1000, msg: e.message, stack: String(e.stack).split('\n').slice(0, 5).join(' | ') }));
await page.goto(`${BASE}/diorama.html?${sea ? 'sea=1&' : ''}seed=13`, { waitUntil: 'commit' });
const keys = ['KeyA', 'KeyH', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'Digit1', 'Digit2', 'Space', 'Escape', 'KeyG', 'KeyN'];
while ((Date.now() - t0) / 1000 < SECS) {
  if (out.readyAt === null && (await page.evaluate((n) => window[n]?.ready === true, handle).catch(() => false))) out.readyAt = (Date.now() - t0) / 1000;
  const bs = await page.evaluate(() => [...document.querySelectorAll('button')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, (x.dataset.testid || x.innerText).slice(0, 20)]; })).catch(() => []);
  for (const [x, y, t] of bs.slice(0, 12)) { cur = `button ${t}`; try { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y); out.acts++; } catch {} }
  for (const k of keys) { cur = `key ${k}`; try { await page.keyboard.press(k); out.acts++; } catch {} }
  cur = 'field'; try { if (touch) await page.touchscreen.tap(W / 2, H / 2); else await page.mouse.click(W / 2, H / 2); } catch {}
  await page.waitForTimeout(50);
}
console.log(JSON.stringify(out, null, 1));
save(`c100_earlyTap_${P}_${W}x${H}_${touch ? 'touch' : 'desk'}.json`, out); await b.close(); console.log('done:');
