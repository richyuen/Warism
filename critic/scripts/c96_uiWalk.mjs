// Critic run 96 (copy of run 95's c95_uiWalk; the title's form now behind "Advanced", pressed first): a walk through the page's screens at one supported size by its own buttons, each screen audited:
//   clipped  a text whose box cuts it (scrollWidth > clientWidth, overflow not visible) with no title or aria-label that has it whole
//   outside  a visible control or text that lies outside the window and in no scroller
//   covered  a control whose centre, scrolled into view, is under another element
//   small    (touch) a control under 24 x 24 css px
//   low      contrast under 3 of plain text on its nearest opaque ground
//   also: whether Escape closes the panel (desk)
// Usage: BASE=... [QS=...] [SCALE=ui scale] node critic/scripts/c95_uiWalk.mjs <W> <H> [touch|desk] [tag] [seed] [days]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2).map(Number);
const touch = process.argv[4] === 'touch', tag = process.argv[5] ?? 'a', seed = +(process.argv[6] ?? 96961), days = +(process.argv[7] ?? 300);
const out = { W, H, tag, seed, errors: [], screens: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const L = `c96ui_${tag}_${W}x${H}`;
const audit = () => page.evaluate(({ touch }) => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; const c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.05; };
  const name = (e) => (e.closest('[data-testid]')?.dataset.testid ?? '') + ':' + (e.innerText || e.title || e.getAttribute('aria-label') || e.tagName).trim().replace(/\s+/g, ' ').slice(0, 50);
  const scroller = (e) => { for (let p = e.parentElement; p; p = p.parentElement) { const c = getComputedStyle(p); if (/(auto|scroll)/.test(c.overflowY + c.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return p; } return null; };
  const rgb = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const lum = (k) => { const [a, d, h] = k.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * a + 0.7152 * d + 0.0722 * h; };
  const clipped = [], outside = [], covered = [], small = [], low = [];
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e) || e.closest('svg,canvas,select')) continue;
    const c = getComputedStyle(e);
    const hasText = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    if (e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1 && c.overflowX !== 'visible' && !/(auto|scroll)/.test(c.overflowX)) {
      const t = e.title || e.closest('[title]')?.title || e.getAttribute('aria-label') || '';
      if (!t.includes(e.innerText.trim().slice(0, 12))) clipped.push(name(e) + ` ${e.scrollWidth}>${e.clientWidth}`);
    }
    const r = document.createRange(); r.selectNodeContents(e); const q = r.getBoundingClientRect();
    if (q.width && !scroller(e) && (q.right > innerWidth + 1 || q.left < -1) && !e.closest('.ticker,[data-testid=ticker]')) outside.push('text ' + name(e) + ` ${Math.round(q.left)}..${Math.round(q.right)}`);
    let g = null; for (let p = e; p; p = p.parentElement) { const k = rgb(getComputedStyle(p).backgroundColor); if (k.length >= 3 && (k[3] ?? 1) > 0.85) { g = k; break; } }
    const f = rgb(c.color);
    if (g && (f[3] ?? 1) > 0.9 && !e.closest('[disabled]')) { const [x, y] = [lum(f), lum(g)]; const r2 = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); if (r2 < 3) low.push(name(e) + ' ' + r2.toFixed(1)); }
  }
  for (const e of document.querySelectorAll('button, select, input, a[href], [role=button]')) {
    if (!vis(e) || e.disabled || (e.tagName === 'INPUT' && e.type === 'file')) continue;
    let r = e.getBoundingClientRect(); const s = scroller(e);
    if (!s && (r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2)) outside.push(name(e) + ` ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
    const st = s?.scrollTop, sl = s?.scrollLeft;
    if (s) { e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); r = e.getBoundingClientRect(); }
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x > 0 && y > 0 && x < innerWidth && y < innerHeight) { const t = document.elementFromPoint(x, y); if (t && !e.contains(t) && !t.contains(e)) covered.push(name(e) + ' under ' + (t.closest('[data-testid]')?.dataset.testid ?? String(t.className) ?? t.tagName)); }
    if (touch && (r.width < 24 || r.height < 24) && e.type !== 'checkbox' && e.type !== 'radio') small.push(name(e) + ` ${Math.round(r.width)}x${Math.round(r.height)}`);
    if (s) { s.scrollTop = st; s.scrollLeft = sl; }
  }
  const u = (a) => [...new Set(a)].slice(0, 12);
  return { clipped: u(clipped), outside: u(outside), covered: u(covered), small: u(small), low: u(low), scrollsX: document.documentElement.scrollWidth > innerWidth + 1 };
}, { touch });
let n = 0;
const rec = async (name) => {
  await page.waitForTimeout(500); const a = await audit(); const s = await shot(page, `${L}_${String(n++).padStart(2, '0')}_${name}.png`); out.screens.push({ name, shot: s, ...a });
  const f = Object.entries(a).filter(([, v]) => (Array.isArray(v) ? v.length : v)); console.log(`${W}x${H} ${name}`, f.length ? JSON.stringify(Object.fromEntries(f)) : 'ok');
};
const press = async (id) => {
  const l = page.getByTestId(id).first(); if (!(await l.count()) || !(await l.isVisible())) return `no ${id}`;
  try { if (touch) await l.tap({ timeout: 3000 }); else await l.click({ timeout: 3000 }); } catch (e) { console.log(`   PRESS ${id} FAILED ${(e.message.match(/.*intercepts pointer.*/) ?? [e.message.split('\n')[0]])[0].trim().slice(0, 200)}`); return 'failed'; }
  await page.waitForTimeout(400); return 'ok';
};
const isOpen = (id) => page.getByTestId(id).first().isVisible().catch(() => false);
const tabs = async (name) => {
  const sel = '[data-testid=nation-panel] [role=tab], [data-testid=nation-panel] .tabs button';
  const k = await page.locator(sel).count();
  for (let i = 0; i < k; i++) { await page.locator(sel).nth(i).click({ timeout: 2000 }).catch(() => {}); await rec(`${name}_tab${i}`); }
};
try {
  if (!process.env.QS) {
    await page.goto(`${BASE}/`); await page.getByTestId('title-screen').waitFor({ timeout: 60000 }); await rec('title'); await press('title-advanced'); await rec('title_advanced');
    const ids = await page.evaluate(() => [...document.querySelectorAll('[data-testid^=title-scenario-]')].map((e) => e.dataset.testid).filter((i) => !/file/.test(i)));
    for (const i of ids) { await press(i); await rec(i); for (const m of ['title-mode-free', 'title-mode-replay']) if (await isOpen(m)) { await press(m); await rec(`${i}_${m.slice(11)}`); } }
  }
  await page.goto(`${BASE}/${process.env.QS ?? `?scenario=1938&paused=1&seed=${seed}&heroes=on`}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
  await rec('start');
  for (let d = 0; d < days; d += 30) await page.evaluate(async (h) => { await window.__warsim.sim.step(h); }, Math.min(30, days - d) * 24);
  await page.waitForTimeout(1000); await rec(`day${days}`);
  for (const [btn, panel] of [['history-btn', 'history-panel'], ['relations-btn', 'relations-panel'], ['settings-btn', 'settings-panel'], ['editor-btn', 'editor-panel'], ['god-btn', 'god-tools'], ['mapmode-btn', 'mapmode-menu'], ['stats-btn', 'stats-ranking'], ['ranking-charts', 'stats-chart']]) {
    const r = await press(btn); if (r !== 'ok') { console.log(`   ${btn}: ${r}`); if (r !== 'failed') continue; }
    await rec(btn);
    if (!touch && panel !== 'stats-ranking') { await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await isOpen(panel)) console.log(`   ${panel} still open after Escape`); }
    if (panel !== 'stats-ranking' && await isOpen(panel)) { const close = panel.replace('-panel', '-close').replace('stats-chart', 'chart-close'); if (await isOpen(close)) await press(close); else await press(btn); if (await isOpen(panel)) { console.log(`   ${panel} not closed by its own button`); await page.evaluate(() => window.__warsim.hud.escape()); } }
  }
  const GER = Number(process.env.NATION ?? 1);
  await page.evaluate((g) => window.__warsim.view.select(g), GER); await rec('nation'); await tabs('nation');
  if (await isOpen('take-control')) { await page.getByTestId('take-control').first().scrollIntoViewIfNeeded(); await press('take-control'); await rec('playing'); await tabs('playing'); if (await isOpen('diplomacy-btn')) { await press('diplomacy-btn'); await rec('diplomacy'); await press('diplomacy-btn'); } }
  else console.log('   no take-control seen');
  const id = await page.evaluate((g) => { const v = window.__warsim.view; const ids = v.formationsOf(g).filter((i) => !v.formationAfloat(i)); window.__warsim.hud.formation.value = ids[0] ?? -1; return ids[0]; }, GER); await rec('formation'); console.log('   formation', id);
} catch (e) { out.error = String(e).slice(0, 400); console.log('ERROR', out.error); }
console.log('errors', JSON.stringify(out.errors)); save(`c96_ui_${tag}_${W}x${H}.json`, out); await b.close(); console.log('done:');
