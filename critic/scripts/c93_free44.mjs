// Critic run 93 (new): the free game from a year of the replay (R68: "a start from any year"), on the page: what the named
// nations hold at the start and N days on (their cells and men by the statistics), and what the news told.
// Usage: [BASE=...] node critic/scripts/c93_free44.mjs <year> <Name,Name...> <day,day,...>
import { chromium } from '@playwright/test';
import { BASE, save } from './c85_lib.mjs';
const [yearS, namesS, daysS] = process.argv.slice(2);
const names = namesS.split(','), days = daysS.split(',').map(Number);
const out = { base: BASE, year: +yearS, rows: [], errors: [] };
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const page = await (await browser.newContext({ viewport: { width: 2560, height: 1305 } })).newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 200)));
try {
  await page.goto(`${BASE}/?scenario=1938h&paused=1&year=${yearS}&mode=free`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
  const t0 = await page.evaluate(() => window.__warsim.hud.stats.value.tick);
  let at = 0;
  for (const d of days) {
    for (; at < d; at += 10) await page.evaluate(async (n) => { await window.__warsim.sim.step(n); }, Math.min(10, d - at) * 24);
    at = d;
    await page.waitForFunction((k) => window.__warsim.hud.stats.value.tick >= k, t0 + d * 24, { timeout: 60000 }).catch(() => {});
    const r = await page.evaluate((ns) => {
      const s = window.__warsim.hud.stats.value;
      const list = s.nations ?? [];
      const pick = {};
      for (const n of list) if (ns.some((x) => n.name === x || String(n.name).endsWith(`.${x}`) || String(n.name) === `nation.${x}`)) pick[n.name] = { cells: n.cells, held: n.held, area: n.area, army: n.army ?? n.men ?? n.strength, formations: n.formations, gold: n.gold, manpower: n.manpower };
      return { tick: s.tick, keys: list[0] ? Object.keys(list[0]).join(',') : '', pick, some: list.slice(0, 40).map((n) => n.name).join(","), ticker: [...document.querySelectorAll('[data-testid="ticker"]')].map((e) => e.innerText).join(' | ').slice(0, 500) };
    }, names);
    out.rows.push({ day: d, ...r });
  }
} catch (e) { out.fail = String(e).slice(0, 300); }
finally { await browser.close(); }
save(`c93_free_${yearS}_${BASE.slice(-4)}.json`, out);
for (const r of out.rows) console.log(r.day, JSON.stringify(r.pick), r.day === 0 ? r.some : '', r.ticker.slice(0, 300));
if (out.fail || out.errors.length) console.log(out.fail, out.errors);
