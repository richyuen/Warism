// Critic run 100 (new; stability): the diorama page (land or sea) once ready: each order key pressed alone, then each visible button tapped/clicked
// alone (the end's and "New battle" left out), the page errors after each, with the key or button that raised them.
// Usage: BASE=... node c100_keysAfter.mjs <W> <H> <touch|desk> [land|sea] [ofGame=0]
import { chromium } from '@playwright/test';
import { BASE, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], touch = process.argv[4] === 'touch', P = process.argv[5] ?? 'land';
const sea = P === 'sea', handle = sea ? '__sea' : '__diorama';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
const out = { W, H, touch, P, byKey: {}, byButton: {}, errors: [] };
let cur = 'load';
page.on('pageerror', (e) => out.errors.push({ cause: cur, msg: e.message.slice(0, 120) }));
await page.goto(`${BASE}/diorama.html?${sea ? 'sea=1&' : ''}seed=13`);
await page.waitForFunction((n) => window[n]?.ready === true, handle, { timeout: 120000 });
await page.waitForTimeout(6000);
const keys = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyH', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyG', 'KeyN', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Space', 'Escape', 'Tab', 'Enter', 'Delete', 'Backspace'];
for (const k of keys) { cur = `key ${k}`; const n = out.errors.length; await page.keyboard.press(k); await page.waitForTimeout(250); if (out.errors.length > n) out.byKey[k] = out.errors.slice(n).map((e) => e.msg); }
const bs = await page.evaluate(() => [...document.querySelectorAll('button')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !/New battle|Back|Concede|End battle|Accept|Retry/i.test(x.innerText); }).map((x) => { const r = x.getBoundingClientRect(); return { t: (x.dataset.testid || x.innerText).slice(0, 20), p: [r.left + r.width / 2, r.top + r.height / 2] }; }));
for (const x of bs) { cur = `button ${x.t}`; const n = out.errors.length; if (touch) await page.touchscreen.tap(...x.p); else await page.mouse.click(...x.p); await page.waitForTimeout(300); if (out.errors.length > n) out.byButton[x.t] = out.errors.slice(n).map((e) => e.msg); }
out.buttons = bs.map((x) => x.t);
console.log(JSON.stringify(out, null, 1));
save(`c100_keysAfter_${P}_${W}x${H}_${touch ? 'touch' : 'desk'}.json`, out); await b.close(); console.log('done:');
