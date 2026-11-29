// Critic run 92 (new): the game's own screenshot (ADR-1152: a touch screen keeps no frame) and the units' look switched at T3
// both ways (ADR-1154: the ball look builds no figures; written with no browser to run its spec). A size, DPR 3 and touch when
// asked; the 1938 world 60 days on, or the replay of Normandy; at T3 (15 m/px) and T2 (60 m/px) on an engaged formation:
// the settings panel's screenshot button, the file it downloads read back (its size, black share, how it differs from the
// page's own picture of the bare map), then balls -> classic -> balls by the panel's select, with what is drawn each time,
// and the same while time runs. Page errors, GL errors.
// Usage: [BASE=...] node critic/scripts/c92_shotT3.mjs <WxH> <touch|desk> <1938|replay> <seed>
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { BASE, SHOTS, save } from './c85_lib.mjs';
const [wh, mode, scen, seedS] = process.argv.slice(2);
const [W, H] = wh.split('x').map(Number);
const touch = mode === 'touch';
const out = { wh, mode, scen, seed: +seedS, errors: [], shots: [] };
const browser = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, acceptDownloads: true, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) });
const page = await ctx.newPage();
page.on('pageerror', (e) => out.errors.push(`pageerror: ${e.message}`.slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /GL|WebGL/i.test(m.text()))) out.errors.push(`${m.type()}: ${m.text()}`.slice(0, 300)); });
const tap = async (id) => { const l = page.getByTestId(id).first(); if (touch) await l.tap(); else await l.click(); };
const stateOf = () => page.evaluate(() => { const v = window.__warsim.view; return { mpp: v.metresPerPx, look: v.unitLook, individuals: v.individualCount, shown: v.individualsShown, elements: v.elementCount, gl: document.getElementById('map').getContext('webgl2')?.getError?.() ?? null }; });
const stat = (buf) => page.evaluate(async (b64) => {
  const bin = atob(b64); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  const bmp = await createImageBitmap(new Blob([a], { type: 'image/png' }));
  const c = new OffscreenCanvas(bmp.width, bmp.height); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  const d = g.getImageData(0, 0, bmp.width, bmp.height).data;
  let black = 0, sum = 0, n = 0; const set = new Set();
  for (let i = 0; i < d.length; i += 4 * 37) { n++; const s = d[i] + d[i + 1] + d[i + 2]; if (s < 12 || d[i + 3] === 0) black++; sum += s / 3; set.add((d[i] >> 3) * 1024 + (d[i + 1] >> 3) * 32 + (d[i + 2] >> 3)); }
  return { w: bmp.width, h: bmp.height, black: +(black / n).toFixed(4), mean: +(sum / n).toFixed(1), colours: set.size };
}, buf.toString('base64'));
const grab = async (tag) => {
  // The game's own picture, by its button; and the page's own screenshot with the HUD hidden, for a look.
  if (!(await page.getByTestId('settings-panel').count())) await tap('settings-btn');
  await page.getByTestId('settings-screenshot').waitFor({ timeout: 10000 });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), tap('settings-screenshot')]);
  const p = `${SHOTS}/c92st_${scen}_${wh}_${tag}_own.png`;
  await dl.saveAs(p);
  const own = await stat(readFileSync(p));
  const pp = `${SHOTS}/c92st_${scen}_${wh}_${tag}_page.png`;
  await page.screenshot({ path: pp });
  out.shots.push({ tag, file: dl.suggestedFilename(), own, page: await stat(readFileSync(pp)) });
};
const setLook = async (v) => {
  if (!(await page.getByTestId('settings-panel').count())) await tap('settings-btn');
  await page.getByTestId('settings-unit-look').selectOption(v);
  await page.waitForTimeout(1200);
};
const look = async (m) => {
  await page.evaluate((m) => {
    const v = window.__warsim.view; const ids = v.formationIds(); let pick = -1;
    for (let i = 0; i < ids.length; i++) if (v.formFlags[i] & 2) { pick = i; break; }
    if (pick < 0) pick = 0;
    const p = v.formationPos(ids[pick]);
    v.controller.set({ cx: p[0], cy: p[1], scale: (v.metresPerPx * v.controller.cam.scale) / m });
  }, m);
  await page.waitForTimeout(2500);
};
try {
  await page.goto(`${BASE}/${scen === 'replay' ? '?scenario=1938h&paused=1&year=1944&mode=replay' : `?scenario=1938&paused=1&seed=${seedS}`}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value !== null && window.__warsim.sim.mapLayers !== null, null, { timeout: 180000 });
  const days = scen === 'replay' ? 160 : 60;
  for (let d = 0; d < days; d += 20) await page.evaluate(async (n) => { await window.__warsim.sim.step(n); }, 480);
  await page.waitForTimeout(1500);
  out.first = await stateOf();
  for (const m of [15, 60]) {
    await look(m);
    out[`balls_${m}`] = await stateOf();
    await grab(`balls${m}`);
    await setLook('classic');
    out[`classic_${m}`] = await stateOf();
    await grab(`classic${m}`);
    await setLook('balls');
    out[`balls2_${m}`] = await stateOf();
    await grab(`balls2_${m}`);
  }
  // The same while time runs at T3: eight switches in four seconds, then what is drawn.
  await look(15);
  await page.evaluate(() => { const h = window.__warsim.hud; h.setSpeedLevel(3); if (h.paused.value) h.togglePause(); });
  for (let k = 0; k < 8; k++) { await page.evaluate((v) => window.__warsim.settings.setUnitLook(v), k % 2 ? 'balls' : 'classic'); await page.waitForTimeout(500); }
  out.runBalls = await stateOf();
  await page.evaluate(() => window.__warsim.settings.setUnitLook('classic'));
  await page.waitForTimeout(1500);
  out.runClassic = await stateOf();
  await page.evaluate(() => { const h = window.__warsim.hud; if (!h.paused.value) h.togglePause(); window.__warsim.settings.setUnitLook('balls'); });
  await page.waitForTimeout(800);
  if (!touch) {
    // F2 on a desk.
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 20000 }), page.keyboard.press('F2')]);
    const p = `${SHOTS}/c92st_${scen}_${wh}_f2_own.png`; await dl.saveAs(p);
    out.f2 = await stat(readFileSync(p));
  }
} catch (e) { out.fail = String(e).slice(0, 400); }
finally { await browser.close(); }
save(`c92_st_${scen}_${wh}.json`, out);
console.log(JSON.stringify(out));
process.exitCode = out.fail || out.errors.length ? 1 : 0;
