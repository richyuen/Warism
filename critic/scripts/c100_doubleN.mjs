// Critic run 100 (new; stability): "New battle" asked for twice in a row (the N key, or the button), on the desk, once ready: page errors, and is
// the page ready again after. Usage: BASE=... node c100_doubleN.mjs [W=2560] [H=1305] [key|button] [GAPMS=150]
import { chromium } from '@playwright/test';
import { BASE, save, shot } from './c85_lib.mjs';
const W = +(process.argv[2] ?? 2560), H = +(process.argv[3] ?? 1305), how = process.argv[4] ?? 'key', GAP = +(process.argv[5] ?? 150);
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
const out = { W, H, how, GAP, errors: [] };
page.on('pageerror', (e) => out.errors.push(e.message.slice(0, 150)));
await page.goto(`${BASE}/diorama.html?seed=13`);
await page.waitForFunction(() => window.__diorama?.ready === true, null, { timeout: 120000 });
await page.waitForTimeout(3000);
const nb = page.locator('#hud button', { hasText: /^New battle/ }).first();
for (let i = 0; i < 2; i++) { if (how === 'key') await page.keyboard.press('KeyN'); else await nb.click({ timeout: 3000 }).catch((e) => out.errors.push('click: ' + e.message.split('\n')[0])); await page.waitForTimeout(GAP); }
await page.waitForTimeout(15000);
out.readyAfter = await page.evaluate(() => window.__diorama?.ready === true);
out.state = await page.evaluate(() => { try { const s = window.__diorama.state(); return { balls: s.balls.length, minute: s.minute, title: s.title }; } catch (e) { return String(e).slice(0, 150); } });
out.shot = await shot(page, `c100doubleN_${how}_${GAP}.png`);
console.log(JSON.stringify(out, null, 1)); save(`c100_doubleN_${how}_${GAP}.json`, out); await b.close(); console.log('done:');
