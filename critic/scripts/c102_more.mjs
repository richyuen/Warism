// Critic run 102 (new; uiUxPolish, R447): More's drawer on an upright phone: each panel opened from it, the drawer still open: how much of the panel lies under
// the drawer, whether its last row can be scrolled clear of it, how the lit button differs, whether the drawer goes when the panel is used; the map's
// share (rows where 14 of 20 points are the canvas) at the start, with the news, on the replay, playing.
// Usage: BASE=... NOMORE=1 node critic/scripts/c102_more.mjs <W> <H>
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2, 4).map(Number), out = { W, H, errors: [], panels: {} }, L = `c102more_${W}x${H}`;
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
page.on('pageerror', (e) => out.errors.push(e.message.slice(0, 300)));
const share = () => page.evaluate(() => { let rows = 0; for (let y = 0; y < innerHeight; y += 2) { let k = 0; for (let x = innerWidth / 40; x < innerWidth; x += innerWidth / 20) if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') k++; if (k >= 14) rows += 2; } return +(rows / innerHeight).toFixed(3); });
const open = async (q) => { await page.goto(`${BASE}/${q}`); await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 }); await page.waitForTimeout(1500); };
try {
  await open('?scenario=1938&paused=1&seed=102601&heroes=on'); out.start = await share();
  await page.evaluate(async () => { for (let i = 0; i < 6; i++) await window.__warsim.sim.step(24 * 30); }); await page.waitForTimeout(1500); out.day180 = await share(); await shot(page, `${L}_day180.png`);
  for (const [btn, sel] of [['history-btn', '[data-testid=history-panel]'], ['settings-btn', '[data-testid=settings-panel]'], ['editor-btn', '[data-testid=editor-panel]'], ['relations-btn', '[data-testid=relations-panel]'], ['stats-btn', '[data-testid=stats-ranking]']]) {
    await page.getByTestId('more-btn').tap(); await page.waitForTimeout(300); const plain = await page.evaluate((b) => { const c = getComputedStyle(document.querySelector(`[data-testid=${b}]`)); return [c.backgroundColor, c.backgroundImage.slice(0, 60), c.color]; }, btn);
    await page.getByTestId(btn).tap(); await page.waitForTimeout(900);
    out.panels[btn] = await page.evaluate(({ btn, sel }) => { const p = document.querySelector(sel), d = document.querySelector('[data-testid=bar-drawer]'); if (!p) return { none: true }; const pr = p.getBoundingClientRect(), dr = d?.getBoundingClientRect(); const st = (id) => { const e = document.querySelector(`[data-testid=${id}]`); if (!e) return null; const c = getComputedStyle(e); return [e.className, e.getAttribute('aria-pressed'), c.backgroundColor, c.backgroundImage.slice(0, 60), c.color]; }; let sc = p; for (const e of [p, ...p.querySelectorAll('*')]) if (/(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 2) { sc = e; break; } sc.scrollTop = 1e6; const kids = [...p.querySelectorAll('button,input,select,tr,li,p,label')].filter((e) => e.getClientRects().length); const last = kids.map((e) => e.getBoundingClientRect()).reduce((m, r) => (r.bottom > m ? r.bottom : m), 0); return { drawerStill: !!d, panel: [pr.top, pr.bottom].map(Math.round), drawer: dr ? [dr.top, dr.bottom].map(Math.round) : null, underShare: dr ? +((Math.max(0, Math.min(pr.bottom, dr.bottom) - Math.max(pr.top, dr.top))) / pr.height).toFixed(2) : 0, lastRowBottom: Math.round(last), lastRowUnder: dr ? last > dr.top + 2 : false, btn: st(btn), more: st('more-btn') }; }, { btn, sel });
    out.panels[btn].plain = plain; await shot(page, `${L}_${btn}.png`);
    if (await page.getByTestId('bar-drawer').count()) await page.getByTestId('more-btn').tap(); await page.waitForTimeout(300);
    out.panels[btn].moreLit = await page.evaluate(() => { const e = document.querySelector('[data-testid=more-btn]'); const c = getComputedStyle(e); return [e.className, c.backgroundColor, c.backgroundImage.slice(0, 60)]; }); await shot(page, `${L}_${btn}_shut.png`);
    await page.evaluate(() => window.__warsim.hud.escape()); await page.waitForTimeout(300); if (btn === 'stats-btn') { await page.getByTestId('more-btn').tap(); await page.getByTestId(btn).tap(); await page.getByTestId('more-btn').tap(); }
  }
  await open('?scenario=1938h&year=1941&mode=replay&heroes=on'); await page.waitForTimeout(12000); out.replay = await share(); await shot(page, `${L}_replay.png`);
  await open('?scenario=1938&seed=102601&paused=1&play=GER&heroes=on'); out.play = await share(); await shot(page, `${L}_play.png`);
} catch (e) { out.error = String(e.stack ?? e).slice(0, 500); }
console.log(JSON.stringify(out, null, 1)); save(`c102_more_${W}x${H}.json`, out); await b.close(); console.log('done:');
