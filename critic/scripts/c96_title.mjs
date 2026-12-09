// Critic run 96 (new): the title screen of Batch 65 (R278's three starts, R287/R300/R301's countryballs and battle, R321b's music) at one size,
// off the builder's specs. The title is audited (each start button's box, whether on the first screen, what overlaps the name and "Advanced",
// the balls' images, the battle's canvas or picture), then one start is pressed and the game it opens is read for SECS seconds:
// paused or running, the nation played, the director's captions (each text, how long shown, whether its box is under another element),
// the audio contexts' states, the music's notes, the errors.
// Usage: BASE=... node critic/scripts/c96_title.mjs <W> <H> <touch|desk> <watch|play|random|none> [SECS=40] [nation tag for play]
import { chromium } from '@playwright/test';
import { BASE, shot, save } from './c85_lib.mjs';
const [W, H] = process.argv.slice(2).map(Number);
const touch = process.argv[4] === 'touch', how = process.argv[5] ?? 'none', SECS = +(process.argv[6] ?? 40), tagN = process.argv[7] ?? '';
const L = `c96title_${W}x${H}_${how}${tagN}`;
const out = { W, H, touch, how, errors: [] };
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=document-user-activation-required'] });
const ctx = await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
await ctx.addInitScript(() => {
  window.__ctxs = [];
  const A = window.AudioContext;
  if (A) window.AudioContext = class extends A { constructor(...a) { super(...a); window.__ctxs.push(this); } };
});
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') out.errors.push(`error: ${m.text()}`.slice(0, 300)); });
const audio = () => page.evaluate(() => ({ ctx: (window.__ctxs ?? []).map((c) => c.state), title: window.__title ? { on: window.__title.sound.musicOn, notes: window.__title.sound.musicNotes } : null,
  game: window.__warsim ? { on: window.__warsim.sound.musicOn, notes: window.__warsim.sound.musicNotes, tension: window.__warsim.sound.tension, muted: window.__warsim.sound.muted, vol: window.__warsim.sound.volume, sounded: window.__warsim.sound.sounded } : null }));
try {
  await page.goto(`${BASE}/`);
  await page.getByTestId('title-screen').waitFor({ timeout: 60000 });
  await page.waitForTimeout(2500);
  out.title = await page.evaluate(() => {
    const box = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
    const q = (id) => document.querySelector(`[data-testid="${id}"]`);
    const over = (a, c) => a && c && a[0] < c[0] + c[2] && c[0] < a[0] + a[2] && a[1] < c[1] + c[3] && c[1] < a[1] + a[3];
    const btns = Object.fromEntries(['start-watch-go', 'start-play-go', 'start-random-go', 'title-advanced', 'app-title', 'title-battle', 'start-watch-year', 'start-nation-other', 'title-continue'].map((i) => [i, box(q(i))]));
    const balls = [...document.querySelectorAll('[data-testid^="title-ball-"], [data-testid^="start-ball-"], .title-balls img, .title-balls canvas')].map((e) => ({ id: e.dataset.testid ?? e.className, box: box(e), ok: e.tagName === 'IMG' ? e.complete && e.naturalWidth > 0 : true }));
    const nations = [...document.querySelectorAll('[data-testid^="start-nation-"]')].filter((e) => e.tagName === 'BUTTON').map((e) => ({ id: e.dataset.testid, box: box(e), text: e.innerText.replace(/\s+/g, ' ') }));
    const name = btns['app-title'], adv = btns['title-advanced'];
    const overs = [];
    for (const e of document.querySelectorAll('[data-testid="title-screen"] *')) {
      if (e.children.length || !e.getBoundingClientRect().width) continue;
      const r = box(e);
      for (const [n, t] of [['name', name], ['advanced', adv]]) { const te = q(n === 'name' ? 'app-title' : 'title-advanced'); if (t && over(r, t) && !te.contains(e) && !e.contains(te)) overs.push(`${n} under/over ${e.dataset.testid ?? e.className ?? e.tagName} ${r}`); }
    }
    // What a tap on each start button's centre would hit.
    const hit = Object.fromEntries(['start-watch-go', 'start-play-go', 'start-random-go', 'title-advanced'].map((i) => { const r = q(i)?.getBoundingClientRect(); if (!r) return [i, 'none']; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [i, r.top + r.height / 2 > innerHeight ? 'below the first screen' : t && (q(i).contains(t) || t.contains(q(i))) ? 'self' : (t?.dataset?.testid ?? t?.className ?? 'other')]; }));
    return { btns, hit, balls, nations, overs: overs.slice(0, 10), scrollH: document.documentElement.scrollHeight, innerH: innerHeight, scrollsX: document.documentElement.scrollWidth > innerWidth + 1,
      why: q('start-nation-why')?.innerText, small: [...document.querySelectorAll('[data-testid="title-screen"] button, [data-testid="title-screen"] select')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 28 || r.width < 28); }).map((e) => `${e.dataset.testid ?? e.innerText.slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`) };
  });
  out.shots = [await shot(page, `${L}_title.png`)];
  out.audioBefore = await audio();
  // Two frames of the battle a second apart: do the balls move (R300, R301)?
  const clipOf = out.title.btns['title-battle'] ?? out.title.btns['app-title'];
  if (clipOf) {
    const clip = { x: Math.max(0, clipOf[0] - 20), y: Math.max(0, clipOf[1] - 20), width: Math.min(W, clipOf[2] + 40), height: Math.min(H, clipOf[3] + 40) };
    const a = await page.screenshot({ clip }); await page.waitForTimeout(700); const c = await page.screenshot({ clip });
    out.battleMoves = !a.equals(c);
    await page.screenshot({ clip, path: `critic/shots/${L}_battle.png` });
  }
  if (how === 'none') {
    // The form behind Advanced.
    const adv = page.getByTestId('title-advanced');
    if (touch) await adv.tap(); else await adv.click();
    await page.waitForTimeout(800); out.shots.push(await shot(page, `${L}_advanced.png`));
    out.advanced = await page.evaluate(() => ({ scen: [...document.querySelectorAll('[data-testid^="title-scenario-"]')].map((e) => e.dataset.testid), scrollsX: document.documentElement.scrollWidth > innerWidth + 1 }));
    out.audioAfterPress = await audio();
  } else {
    if (how === 'play' && tagN) { const n = page.getByTestId(`start-nation-${tagN}`); if (await n.count()) { if (touch) await n.tap(); else await n.click(); } else await page.getByTestId('start-nation-other').selectOption(tagN); await page.waitForTimeout(300); out.shots.push(await shot(page, `${L}_picked.png`)); out.whyPicked = await page.getByTestId('start-nation-why').innerText(); }
    const go = page.getByTestId(`start-${how}-go`);
    out.goText = await go.innerText();
    await go.scrollIntoViewIfNeeded();
    const t0 = Date.now();
    if (touch) await go.tap(); else await go.click();
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null, null, { timeout: 180000 });
    out.loadMs = Date.now() - t0;
    out.url = await page.evaluate(() => location.search);
    out.samples = []; const caps = new Map();
    for (let s = 0; s <= SECS; s += 1) {
      const st = await page.evaluate(() => {
        const w = window.__warsim, c = document.querySelector('[data-testid="director-caption"]');
        let cap = null;
        if (c && c.getBoundingClientRect().width > 0) { const r = c.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); cap = { text: c.innerText.replace(/\s+/g, ' '), box: [r.left, r.top, r.width, r.height].map(Math.round), under: t && !c.contains(t) && !t.contains(c) ? (t.closest('[data-testid]')?.dataset.testid ?? t.className) : '', out: r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight }; }
        return { tick: w.view.lastTick, paused: w.hud.paused.value, player: w.hud.stats.value?.player ?? null, cam: [Math.round(w.view.controller.cam.cx), Math.round(w.view.controller.cam.cy), Math.round(w.view.metresPerPx)], cap,
          alerts: [...document.querySelectorAll('[data-testid="player-alert-text"]')].map((e) => e.innerText), cue: document.querySelector('[data-testid="first-cue"]')?.innerText ?? null };
      });
      if (st.cap) { const k = caps.get(st.cap.text) ?? { secs: 0, under: new Set(), out: false, box: st.cap.box }; k.secs++; if (st.cap.under) k.under.add(st.cap.under); k.out ||= st.cap.out; caps.set(st.cap.text, k); }
      if (s % 5 === 0) out.samples.push(st);
      if (s === 3 || s === Math.floor(SECS / 2) || s === SECS) out.shots.push(await shot(page, `${L}_t${s}.png`));
      await page.waitForTimeout(1000);
    }
    out.captions = [...caps].map(([text, k]) => ({ text, secs: k.secs, under: [...k.under], out: k.out, box: k.box }));
    out.camMoves = new Set(out.samples.map((s) => s.cam.join())).size;
    out.audioGame = await audio();
    out.end = await page.evaluate(() => { const w = window.__warsim; const p = w.hud.stats.value?.player ?? 0; const n = w.hud.stats.value?.nations.find((x) => x.id === p); return { player: p, name: n?.name ?? null, tick: w.view.lastTick, paused: w.hud.paused.value, playing: document.querySelector('.playing, [data-testid="playing"]')?.innerText ?? null }; });
  }
} catch (e) { out.error = String(e).slice(0, 500); }
console.log(JSON.stringify(out, null, 1));
save(`${L.replace('c96title', 'c96_title')}.json`, out); await b.close(); console.log('done:');
