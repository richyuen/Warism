import { chromium } from '@playwright/test';
const b = await chromium.launch(); const p = await b.newPage();
const bad = []; p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(-80)); });
p.on('console', (m) => { if (m.type() !== 'log') bad.push(m.type() + ': ' + m.text().slice(0, 200)); });
await p.goto('http://127.0.0.1:5298/?scenario=1938h&year=1944&mode=replay&paused=1');
await p.waitForTimeout(25000);
console.log(JSON.stringify({ bad: bad.slice(0, 20), body: (await p.evaluate(() => document.body.innerText)).slice(0, 300), frames: await p.evaluate(() => window.__warsim?.view?.frames ?? null) }, null, 1));
await b.close();
