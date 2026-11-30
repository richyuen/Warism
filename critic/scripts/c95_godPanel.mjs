// Critic run 95: God Mode on and a nation's panel open at a phone's size, on the replay (its warnings shown) or a free world: the height of the panel, of its scroller
// and of the content seen; the God tab tapped, its controls by real taps. Usage: [QS=...] node c95_godPanel.mjs <W> <H> <tag>
import { chromium } from '@playwright/test';
import { BASE, shot } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2).map(Number), tag = process.argv[4];
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
await page.goto(`${BASE}/${process.env.QS ?? '?scenario=1938h&year=1944&mode=replay&paused=1&heroes=on'}`);
await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
const read = () => page.evaluate(() => { const p = document.querySelector('[data-testid=nation-panel]'); if (!p) return null; const r = p.getBoundingClientRect(); const sc = [p, ...p.querySelectorAll('*')].filter((e) => /(auto|scroll)/.test(getComputedStyle(e).overflowY)).map((e) => { const q = e.getBoundingClientRect(); return [e.className, 'top', Math.round(q.top), 'h', e.clientHeight, 'content', e.scrollHeight]; }); const t = [...p.querySelectorAll('[role=tablist], .tabs')].pop()?.getBoundingClientRect(); return { panel: [r.top, r.bottom].map(Math.round), tabsBottom: t && Math.round(t.bottom), under: t && Math.round(r.bottom - t.bottom), scrollers: sc }; });
await page.evaluate(() => window.__warsim.view.select(1)); await page.waitForTimeout(800); console.log(tag, 'nation', JSON.stringify(await read()));
await page.getByTestId('god-btn').first().tap(); await page.waitForTimeout(800); console.log('god on', JSON.stringify(await read()), await shot(page, `c95gp_${tag}_${W}x${H}_a.png`));
await page.getByTestId('tab-god').first().tap({ timeout: 3000 }).then(() => console.log('god tab tapped'), (e) => console.log('god tab NOT tapped', e.message.slice(0, 200))); await page.waitForTimeout(800);
console.log('god tab', JSON.stringify(await read()), await shot(page, `c95gp_${tag}_${W}x${H}_b.png`));
await page.evaluate(() => { const p = document.querySelector('[data-testid=nation-panel]'); for (const e of [p, ...p.querySelectorAll('*')]) if (/(auto|scroll)/.test(getComputedStyle(e).overflowY)) e.scrollTop = 160; }); await page.waitForTimeout(400); console.log('scrolled', await shot(page, `c95gp_${tag}_${W}x${H}_c.png`));
await b.close();
