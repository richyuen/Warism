// Critic run 99 (new; uiUxPolish, R358): does the hint standing over the field eat the player's taps on their own balls or ships? For the land
// and sea pages at a phone size (touch, DPR 3), paused: for each of the player's units drawn on the field, with the hint open and nothing picked,
// a tap on the unit; whether it was picked, or the tap went to the hint (the hint put away and nothing picked). Units grouped by where they lie:
// under the hint (the hint on top at their point), within 16 px of it, or clear of it.
// HINT=closed runs the control (the hint put away before each tap); PAUSE=0 leaves the battle running.
// Usage: BASE=... node c99_hintTap.mjs <W> <H> [land|sea] [seed=7]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], P = process.argv[4] ?? 'land', seed = +(process.argv[5] ?? 7);
const sea = P === 'sea';
const handle = sea ? '__sea' : '__diorama', help = sea ? 'sea-help' : 'diorama-help';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const out = { W, H, P, seed, errors: [], taps: [] };
page.on('pageerror', (e) => out.errors.push(e.message));
await page.goto(`${BASE}/diorama.html?${sea ? 'sea=1&' : ''}seed=${seed}${sea ? '&west=ENG&east=GER' : ''}`);
await page.waitForFunction((n) => window[n]?.ready === true, handle, { timeout: 180000 });
await page.waitForTimeout(+(process.env.WAIT ?? 7000)); // past the opening banner ("Each ball stands for ...") and the camera's settling
if (process.env.PAUSE !== '0') await page.evaluate((n) => window[n].pause(true), handle);
await page.waitForTimeout(300);
out.shot = await shot(page, `c99hintTap_${P}_${W}x${H}.png`);
const units = await page.evaluate(({ n, sea }) => {
  const d = window[n]; const s = d.state();
  const hint = document.querySelector('#hud .hint'); const r = hint.getBoundingClientRect();
  const list = sea ? s.ships.filter((q) => q.side === 0 && !q.out).map((q) => ({ id: q.id, p: d.screenOf(q.id) })) : s.balls.filter((q) => q.side === 0 && !q.out && !q.fled).map((q) => ({ id: q.id, p: d.screenOf({ ball: q.id }) }));
  return list.filter(({ p: [x, y] }) => x > 4 && y > 4 && x < innerWidth - 4 && y < innerHeight - 4).map(({ id, p: [x, y] }) => {
    const e = document.elementFromPoint(x, y);
    const under = e === hint || hint.contains(e);
    const gap = Math.max(r.left - x, 0, x - r.right) + Math.max(r.top - y, 0, y - r.bottom);
    const where = under ? 'under' : e?.id === 'scene' ? (gap <= 16 ? 'near' : 'clear') : 'underBar';
    return { id, x, y, where };
  });
}, { n: handle, sea });
for (const u of units.filter((q) => q.where !== 'underBar')) {
  // The hint open, nothing picked.
  await page.evaluate((n) => window[n].select(n === '__sea' ? 'none' : []), handle);
  const open = await page.evaluate(() => getComputedStyle(document.querySelector('#hud .hint')).display !== 'none');
  // HINT=closed: the control, the same taps with the hint put away first (by "?").
  if (process.env.HINT === 'closed') { if (open) { await page.getByTestId(help).tap(); await page.waitForTimeout(150); } }
  else if (!open) { await page.getByTestId(help).tap(); await page.waitForTimeout(150); }
  // Its point now (the camera may still be settling), and where it lies against the hint now.
  const now = await page.evaluate(({ n, id }) => { const d = window[n]; const p = n === '__sea' ? d.screenOf(id) : d.screenOf({ ball: id }); const hint = document.querySelector('#hud .hint'); const r = hint.getBoundingClientRect(); const e = document.elementFromPoint(p[0], p[1]); const under = r.width > 0 && (e === hint || hint.contains(e)); const gap = Math.max(r.left - p[0], 0, p[0] - r.right) + Math.max(r.top - p[1], 0, p[1] - r.bottom); return { x: p[0], y: p[1], where: under ? 'under' : e?.id === 'scene' ? (r.width > 0 && gap <= 16 ? 'near' : 'clear') : 'underBar', top: `${e?.tagName}.${String(e?.className).slice(0, 20)}` }; }, { n: handle, id: u.id });
  Object.assign(u, now);
  if (u.where === 'underBar') continue;
  await page.touchscreen.tap(u.x, u.y);
  await page.waitForTimeout(250);
  const r = await page.evaluate((n) => ({ selected: window[n].state().selected, hintOpen: getComputedStyle(document.querySelector('#hud .hint')).display !== 'none' }), handle);
  out.taps.push({ ...u, picked: r.selected.includes(u.id), pickedAny: r.selected.length, hintOpenAfter: r.hintOpen });
}
const by = {};
for (const t of out.taps) { const k = t.where; by[k] ??= { n: 0, picked: 0, hintTook: 0 }; by[k].n++; if (t.picked) by[k].picked++; if (!t.hintOpenAfter && t.pickedAny === 0) by[k].hintTook++; }
out.summary = by;
out.underBar = units.filter((q) => q.where === 'underBar').length;
console.log(JSON.stringify(out.summary), 'underBar', out.underBar);
save(`c99_hintTap_${P}_${W}x${H}${process.env.HINT === 'closed' ? '_closed' : ''}.json`, out); await b.close(); console.log('done:');
