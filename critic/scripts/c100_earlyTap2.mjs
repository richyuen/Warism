// Critic run 100 (new; stability): does the diorama start after taps before it is ready? The land or sea page at one size: taps on the field's
// middle (and nothing else) for TAPSECS seconds from the first byte (or none, TAPSECS=0, the control), then waiting up to 60 s for `ready`;
// page errors with their first stack line; the picture at the end. Usage: BASE=... node c100_earlyTap2.mjs <W> <H> <touch|desk> [land|sea] [TAPSECS=4]
import { chromium } from '@playwright/test';
import { BASE, save, shot } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], touch = process.argv[4] === 'touch', P = process.argv[5] ?? 'land', TAPSECS = +(process.argv[6] ?? 4);
const sea = P === 'sea', handle = sea ? '__sea' : '__diorama';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
const out = { W, H, touch, P, TAPSECS, errors: [], taps: 0, readyAt: null };
const t0 = Date.now();
page.on('pageerror', (e) => out.errors.push({ at: (Date.now() - t0) / 1000, msg: e.message, stack: String(e.stack).split('\n').slice(0, 3).join(' | ') }));
await page.goto(`${BASE}/diorama.html?${sea ? 'sea=1&' : ''}seed=13`, { waitUntil: 'commit' });
while ((Date.now() - t0) / 1000 < TAPSECS) { try { if (touch) await page.touchscreen.tap(W / 2, H / 2); else await page.mouse.click(W / 2, H / 2); out.taps++; } catch {} await page.waitForTimeout(100); }
try { await page.waitForFunction((n) => window[n]?.ready === true, handle, { timeout: 60000 }); out.readyAt = (Date.now() - t0) / 1000; } catch { out.readyAt = null; }
await page.waitForTimeout(1500);
out.state = await page.evaluate((n) => { try { const s = window[n].state(); return { balls: s.balls?.length, ships: s.ships?.length, minute: s.minute }; } catch (e) { return String(e).slice(0, 200); } }, handle);
out.shot = await shot(page, `c100earlyTap2_${P}_${W}x${H}_${TAPSECS}.png`);
console.log(JSON.stringify(out, null, 1));
save(`c100_earlyTap2_${P}_${W}x${H}_${TAPSECS}.json`, out); await b.close(); console.log('done:');
