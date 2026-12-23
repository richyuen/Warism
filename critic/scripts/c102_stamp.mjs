// Critic run 102 (new; uiUxPolish, diplomacyWarDepth, R460): Germany played, war declared on Luxembourg and Denmark; the game run by the day until an alert
// with a stamp stands; its words, its box, whether it lies in the window and over what; then the same nation asked how it stands: the word true?
// Usage: BASE=... node critic/scripts/c102_stamp.mjs <seed> <W> <H> <touch|desk>
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [seed, W, H] = process.argv.slice(2, 5).map(Number), touch = process.argv[5] === 'touch', L = `c102stamp_${W}x${H}`, out = { seed, W, H, errors: [], stamps: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
page.on('pageerror', (e) => out.errors.push(e.message.slice(0, 300)));
const step = (h) => page.evaluate(async (h) => { const w = window.__warsim; const t = w.view.lastTick + h; await w.sim.step(h); for (let i = 0; i < 400 && w.view.lastTick < t; i++) await new Promise((d) => setTimeout(d, 25)); }, h);
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&play=GER`); await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value?.player > 0, null, { timeout: 180000 });
  const ids = await page.evaluate(() => { const s = window.__warsim.hud.stats.value; const f = (n) => s.nations.find((x) => x.name === n)?.id; return { me: s.player, L: f('Luxembourg') ?? f('nation.LUX'), D: f('Denmark') ?? f('nation.DEN') }; }); out.ids = ids;
  for (const d of [ids.L, ids.D]) if (d) await page.evaluate(([a, d]) => window.__warsim.hud.command({ kind: 'declareWar', attacker: a, defender: d }), [ids.me, d]);
  for (let d = 0; d < 160 && out.stamps.length < 2; d += 2) {
    await step(48); await page.waitForTimeout(250);
    const s = await page.evaluate(() => { const e = document.querySelector('[data-testid=stamp]'); if (!e) return null; const c = e.closest('[data-testid=player-alert]'); const r = e.getBoundingClientRect(), q = c?.getBoundingClientRect(); return { kind: e.dataset.stamp, text: c?.innerText.replace(/\s+/g, ' '), stamp: [r.left, r.top, r.right, r.bottom].map(Math.round), card: q ? [q.left, q.top, q.right, q.bottom].map(Math.round) : null, inside: r.left >= 0 && r.right <= innerWidth }; });
    if (s) { await page.waitForTimeout(800); out.stamps.push({ day: d, ...s, enemies: await page.evaluate(() => window.__warsim.hud.stats.value.nations.filter((n) => /Luxem|Denmark|LUX|DEN/.test(n.name)).map((n) => [n.name, n.alive ?? n.living, n.area ?? n.cells])) }); await shot(page, `${L}_${out.stamps.length}.png`); for (const x of await page.getByTestId('player-alert-close').all()) await x.click({ timeout: 2000 }).catch(() => {}); }
  }
} catch (e) { out.error = String(e.stack ?? e).slice(0, 400); }
console.log(JSON.stringify(out, null, 1)); save(`c102_stamp_${W}x${H}.json`, out); await b.close(); console.log('done:');
