// Critic run 96 (new; uiUxPolish): the first cue of a played nation (R278's "Play a nation" start), is it under the nation panel?
// Opens the URL the title's Play button opens (?play=<TAG>&paused=1), waits 4 s, and reads the cue's box, what the page has on top at
// five points of the cue (its centre, its first line, and its Got it button), and whether a tap on Got it closes the cue.
// Usage: BASE=... node critic/scripts/c96_cueUnder.mjs <W> <H> <touch|desk> <TAG> [seed]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const W = +process.argv[2], H = +process.argv[3], touch = process.argv[4] === 'touch', TAG = process.argv[5] ?? 'BRA', seed = process.argv[6] ?? '96961';
const L = `c96cue_${W}x${H}_${TAG}`;
const out = { W, H, touch, TAG, seed, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
// As the title's Play button does (askCue('play')): the cue is asked for the game about to open.
await ctx.addInitScript(() => { if (!localStorage.getItem('warsim.cueSeen.play')) sessionStorage.setItem('warsim.cueAsked', 'play'); });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
try {
  await page.goto(`${BASE}/?scenario=1938&seed=${seed}&paused=1&play=${TAG}&heroes=on`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
  await page.waitForTimeout(4000);
  const read = () => page.evaluate(() => {
    const c = document.querySelector('[data-testid="first-cue"]');
    if (!c) return { cue: null };
    const r = c.getBoundingClientRect();
    const got = [...c.querySelectorAll('button')].pop();
    const g = got?.getBoundingClientRect();
    const pts = { centre: [r.left + r.width / 2, r.top + r.height / 2], firstLine: [r.left + 40, r.top + 22], quarter: [r.left + r.width / 4, r.top + r.height / 3], gotIt: g ? [g.left + g.width / 2, g.top + g.height / 2] : null };
    const hit = {};
    for (const [k, p] of Object.entries(pts)) { if (!p) continue; const t = document.elementFromPoint(p[0], p[1]); hit[k] = !t ? 'nothing' : c.contains(t) ? 'cue' : (t.closest('[data-testid]')?.dataset.testid ?? t.className ?? t.tagName); }
    const panel = document.querySelector('[data-testid="nation-panel"]')?.getBoundingClientRect();
    const z = (e) => e ? getComputedStyle(e).zIndex : null;
    return { cue: c.innerText.replace(/\s+/g, ' ').slice(0, 200), box: [r.left, r.top, r.width, r.height].map(Math.round), panel: panel ? [panel.left, panel.top, panel.width, panel.height].map(Math.round) : null, hit, zCue: z(c), zPanel: z(document.querySelector('[data-testid="nation-panel"]')) };
  });
  out.at4s = await read();
  out.shot = await shot(page, `${L}.png`);
  // A tap where Got it is drawn.
  const g = out.at4s.hit?.gotIt !== undefined ? await page.evaluate(() => { const c = document.querySelector('[data-testid="first-cue"]'); const r = [...c.querySelectorAll('button')].pop().getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }) : null;
  if (g) { if (touch) await page.touchscreen.tap(g[0], g[1]); else await page.mouse.click(g[0], g[1]); await page.waitForTimeout(600); out.afterTapGotIt = await read(); out.shotAfter = await shot(page, `${L}_afterTap.png`); }
} catch (e) { out.error = String(e).slice(0, 500); }
console.log(JSON.stringify(out, null, 1));
save(`c96_cue_${W}x${H}_${TAG}.json`, out); await b.close(); console.log('done:');
