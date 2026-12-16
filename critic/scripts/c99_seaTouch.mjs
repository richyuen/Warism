// Critic run 99: run 98's probe (c98_seaTouch.mjs) unchanged but for its file names (c99).
// Critic run 97 (new; naval, uiUxPolish): can a sea battle of the diorama be ordered by a finger? ADR-1293: "Pick ships (a click, a box, a
// class's button), right-click the sea to sail there or an enemy ship to go at it". A finger has no right button (on land a tap on the ground
// is the order, main.ts `click`). The page's own sea battle (/diorama.html?sea=1), paused, auto off: every ship picked by the page's "all"
// button, then one press (a tap with touch, a right-click with a mouse) on an enemy ship and one on open water; read what is picked and
// what each of the player's ships aims at after each.
// Usage: BASE=... node critic/scripts/c99_seaTouch.mjs <W> <H> <touch|desk> [seed=7]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], touch = process.argv[4] === 'touch', seed = process.argv[5] ?? '7';
const L = `c99seaTouch_${W}x${H}_${touch ? 'touch' : 'desk'}`;
const out = { W, H, touch, seed, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const press = async (x, y, right) => { if (touch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y, { button: right ? 'right' : 'left' }); await page.waitForTimeout(400); };
const read = () => page.evaluate(() => { const s = window.__sea.state(); const mine = s.ships.filter((x) => x.side === 0 && !x.out); return { minute: s.minute, auto: s.auto, paused: s.paused, picked: s.selected.length, mine: mine.length, aimed: mine.filter((x) => x.target).length, targets: [...new Set(mine.map((x) => x.target).filter(Boolean))] }; });
try {
  await page.goto(`${BASE}/diorama.html?sea=1&seed=${seed}&west=ENG&east=GER`);
  await page.waitForFunction(() => window.__sea?.ready === true, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  // Auto-battle off (the player's own orders), the battle stopped so that nothing but the press changes an aim.
  out.controls = await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.testid, text: (e.innerText || e.title || '').replace(/\s+/g, ' ').slice(0, 50), box: [r.left, r.top, r.width, r.height].map(Math.round), inside: r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 }; }));
  await page.evaluate(() => { window.__sea.auto(false); window.__sea.pause(true); });
  out.start = await read();
  out.shot0 = await shot(page, `${L}_0.png`);
  const all = page.getByTestId('sea-all');
  if (touch) await all.tap(); else await all.click();
  await page.waitForTimeout(300);
  out.afterAll = await read();
  // An enemy ship on the screen and clear of the page's bars.
  const foe = await page.evaluate(() => { const s = window.__sea.state(); for (const x of s.ships.filter((y) => y.side === 1 && !y.out)) { const p = window.__sea.screenOf(x.id); if (p[0] > 20 && p[1] > 20 && p[0] < innerWidth - 20 && p[1] < innerHeight - 20 && document.elementFromPoint(p[0], p[1])?.tagName === 'CANVAS') return { id: x.id, p }; } return null; });
  out.foe = foe;
  if (foe) { await press(foe.p[0], foe.p[1], true); out.afterFoePress = await read(); out.shot1 = await shot(page, `${L}_1_afterEnemy.png`); }
  // Picked again, then open water: a point of the canvas where no ship is.
  if (touch) await all.tap(); else await all.click();
  await page.waitForTimeout(300);
  const water = await page.evaluate(() => { const s = window.__sea.state(); const pts = s.ships.filter((x) => !x.out).map((x) => window.__sea.screenOf(x.id)); for (let y = innerHeight * 0.75; y > innerHeight * 0.3; y -= 20) for (let x = innerWidth * 0.2; x < innerWidth * 0.8; x += 20) if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && pts.every((p) => Math.hypot(p[0] - x, p[1] - y) > 45)) return [x, y]; return null; });
  out.water = water;
  const before = await page.evaluate(() => window.__sea.state().ships.filter((x) => x.side === 0).map((x) => [x.x, x.z]));
  if (water) { out.beforeWater = await read(); await press(water[0], water[1], true); out.afterWaterPress = await read(); }
  // Does anything move to the order? 20 s of the battle with auto off.
  await page.evaluate(() => { window.__sea.pause(false); window.__sea.step(20); window.__sea.pause(true); });
  const after = await page.evaluate(() => window.__sea.state().ships.filter((x) => x.side === 0).map((x) => [x.x, x.z]));
  out.movedAfter20s = after.filter((p, i) => Math.hypot(p[0] - before[i][0], p[1] - before[i][1]) > 0.2).length;
  out.shot2 = await shot(page, `${L}_2_afterWater.png`);
  out.keysLine = await page.evaluate(() => [...document.querySelectorAll('#hud *')].filter((e) => e.children.length === 0 && /click|right|tap|drag/i.test(e.textContent ?? '')).map((e) => e.textContent.replace(/\s+/g, ' ').slice(0, 200)).slice(0, 6));
} catch (e) { out.error = String(e).slice(0, 500); }
console.log(JSON.stringify(out, null, 1));
save(`c99_seaTouch_${W}x${H}_${touch ? 'touch' : 'desk'}.json`, out); await b.close(); console.log('done:');
