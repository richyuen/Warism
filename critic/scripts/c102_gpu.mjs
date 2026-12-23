// Critic run 102: the preload of run 97 (--force_high_performance_gpu) and, since R447 put a phone's bar in one row, More's drawer: every page a probe
// opens has getByTestId for a button kept in that drawer open it first (tap, click, count, isVisible), as a player would. No probe is edited.
// Usage: NODE_OPTIONS=--import=file:///C:/Git/Warism/critic/scripts/c102_gpu.mjs
import { chromium } from '@playwright/test';
const launch = chromium.launch.bind(chromium);
const DRAWER = new Set(['stats-btn', 'history-btn', 'editor-btn', 'settings-btn', 'diplomacy-btn', 'relations-btn', 'director-btn', 'date-label']);
const fit = (page) => {
  if (process.env.NOMORE) return page;
  const get = page.getByTestId.bind(page);
  const open = async () => {
    const m = get('more-btn');
    if (!(await m.count()) || !(await m.first().isVisible()) || (await get('bar-drawer').count())) return;
    const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
    try { touch ? await m.first().tap({ timeout: 3000 }) : await m.first().click({ timeout: 3000 }); await get('bar-drawer').waitFor({ timeout: 3000 }); } catch { /* the probe's own press says what is in the way */ }
  };
  const wrap = (l) => { for (const k of ['tap', 'click', 'count', 'isVisible']) { const o = l[k].bind(l); l[k] = async (...a) => { await open(); return o(...a); }; } const f = l.first.bind(l); l.first = () => wrap(f()); return l; };
  page.getByTestId = (id, ...a) => (DRAWER.has(id) ? wrap(get(id, ...a)) : get(id, ...a));
  return page;
};
chromium.launch = async (o = {}) => {
  const b = await launch({ ...o, args: [...(o.args ?? []), '--force_high_performance_gpu'] });
  const nc = b.newContext.bind(b), np = b.newPage.bind(b);
  b.newContext = async (...a) => { const c = await nc(...a); const p = c.newPage.bind(c); c.newPage = async () => fit(await p()); return c; };
  b.newPage = async (...a) => fit(await np(...a));
  return b;
};
