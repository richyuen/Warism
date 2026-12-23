// Critic run 102: a sea battle of the page's own with Hood and Bismarck (?sea=1&heroes=hero_hood:hero_bismarck): the picture, frames, a run to the end. Usage: BASE=... node ... <W> <H> <touch|desk>
import { chromium } from '@playwright/test';
import { BASE } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2, 4).map(Number), touch = process.argv[4] === 'touch'; const err = [];
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage(); p.on('pageerror', (e) => err.push(e.message));
await p.goto(`${BASE}/diorama.html?sea=1&seed=103&heroes=hero_hood:hero_bismarck`); await p.waitForFunction(() => window.__sea?.ready, null, { timeout: 120000 });
await p.waitForTimeout(7000); await p.screenshot({ path: `critic/shots/c102heroSea_${W}x${H}_a.png` }); await p.waitForTimeout(15000); await p.screenshot({ path: `critic/shots/c102heroSea_${W}x${H}_b.png` });
console.log(JSON.stringify({ err, s: await p.evaluate(() => { const s = window.__sea.state(); return { minute: s.minute, over: s.over, heroes: (s.ships ?? []).filter((x) => /hero/.test(JSON.stringify(x))).slice(0, 4) }; }) }).slice(0, 1500)); await b.close(); console.log('done:');
