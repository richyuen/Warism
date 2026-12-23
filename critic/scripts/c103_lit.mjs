// Critic run 103 (run 102's, with a last read once everything is off again: it must be the control; R447, ADR-1373 "More is lit while anything in the drawer is on"): upright phone; Diplomacy, then the director, then the Editor put on from the drawer, the drawer shut:
// the More button's own pixels (a clip of it) and its computed background, border, colour, shadow against the same with nothing on. Usage: BASE=... NOMORE=1 node critic/scripts/c102_lit.mjs <W> <H>
import { chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { BASE, save } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2, 4).map(Number), out = { W, H, errors: [], rows: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
page.on('pageerror', (e) => out.errors.push(e.message));
await page.goto(`${BASE}/?scenario=1938&seed=102951&paused=1&play=GER`); await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value, null, { timeout: 180000 });
await page.waitForTimeout(1500); const g = page.getByTestId('first-cue-close'); if (await g.count()) await g.first().tap();
const read = async (name) => {
  await page.waitForTimeout(700); const m = page.getByTestId('more-btn'), r = await m.boundingBox();
  const s = await m.evaluate((e) => { const c = getComputedStyle(e); return { lit: e.dataset.lit, cls: e.className, open: e.getAttribute('aria-expanded'), bg: c.backgroundColor, img: c.backgroundImage, color: c.color, border: c.borderColor, shadow: c.boxShadow, weight: c.fontWeight, filter: c.filter }; });
  const png = await page.screenshot({ clip: { x: r.x + 3, y: r.y + 3, width: r.width - 6, height: r.height - 6 } });
  await page.screenshot({ path: `critic/shots/c103lit_${W}x${H}_${name}.png` }); out.rows.push({ name, ...s, pixels: createHash('md5').update(png).digest('hex') });
};
await read('nothing');
// the control: More opened and shut with nothing on, so the tap's hover is on the button as in the rows below
await page.getByTestId('more-btn').tap(); await page.waitForTimeout(400); await page.getByTestId('more-btn').tap(); await read('control');
for (const id of ['diplomacy-btn', 'director-btn', 'editor-btn']) {
  await page.getByTestId('more-btn').tap(); await page.waitForTimeout(400); await page.getByTestId(id).tap(); await page.waitForTimeout(400);
  if (id === 'diplomacy-btn') await page.screenshot({ path: `critic/shots/c103lit_${W}x${H}_${id}_open.png` });
  if (await page.getByTestId('bar-drawer').count()) await page.getByTestId('more-btn').tap(); await read(id);
  await page.getByTestId('more-btn').tap(); await page.waitForTimeout(400); await page.getByTestId(id).tap(); await page.waitForTimeout(400); if (await page.getByTestId('bar-drawer').count()) await page.getByTestId('more-btn').tap();
}
await page.waitForTimeout(400); await read('off_again');
console.log(JSON.stringify(out, null, 1)); save(`c103_lit_${W}x${H}.json`, out); await b.close(); console.log('done:');
