// Critic run 98 (new; uiUxPolish, R346's "the hint says so on touch"): is the sea page's hint on the screen at each phone size, by touch? Its box, display,
// what the page has on top at its middle, and its words. Usage: BASE=... node c98_seaHint.mjs
import { chromium } from '@playwright/test';
import { BASE, shot } from './c85_lib.mjs';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const res = [];
for (const [W, H] of [[393, 852], [393, 659], [852, 393], [734, 343], [2560, 1305]]) {
  const touch = W < 2000;
  const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
  await page.goto(`${BASE}/diorama.html?sea=1&seed=7&west=ENG&east=GER`);
  await page.waitForFunction(() => window.__sea?.ready === true, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  if (touch) await page.touchscreen.tap(Math.round(W / 2), Math.round(H / 2));
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const hits = [...document.querySelectorAll('#hud *')].filter((e) => e.children.length === 0 && /Tap a ship|Pick ships|Auto-battle:/.test(e.textContent ?? '')); return hits.map((e) => { const q = e.getBoundingClientRect(); const c = getComputedStyle(e); const t = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { text: e.textContent.slice(0, 80), box: [q.left, q.top, q.width, q.height].map(Math.round), display: c.display, visibility: c.visibility, opacity: c.opacity, onTop: t === e || e.contains(t) ? 'itself' : (t?.tagName + '.' + t?.className) }; }); });
  res.push({ W, H, touch, hint: r, shot: await shot(page, `c98seaHint_${W}x${H}.png`) });
  await page.close();
}
console.log(JSON.stringify(res, null, 1)); await b.close(); console.log('done:');
