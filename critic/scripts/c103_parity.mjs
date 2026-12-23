// Critic run 103 (new; mapVisuals, R497, R498 claim speed alone): the same world, paused, at the same camera on both builds (5299 HEAD, 5298 run 102's): pictures of the page at six zooms, the share of
// pixels that differ by more than 24 of 255 in a channel and where the most of them are (a 200 px tile), and that tile from both builds side by side (enlarged).
// Usage: node critic/scripts/c103_parity.mjs <seed> <W> <H> <desk|touch> [days=20]
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
const [seed, W, H] = process.argv.slice(2, 5).map(Number), touch = process.argv[5] === 'touch', days = +(process.argv[6] ?? 20), out = [];
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] }), P = [];
for (const port of [5298, 5299]) {
  const p = await (await b.newContext({ viewport: { width: W, height: H }, ...(touch ? { deviceScaleFactor: 3, isMobile: true, hasTouch: true } : {}) })).newPage();
  await p.goto(`http://127.0.0.1:${port}/?scenario=1938&paused=1&seed=${seed}&heroes=on`); await p.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim.hud.stats.value && window.__warsim.sim.mapLayers, null, { timeout: 180000 });
  await p.evaluate(async (h) => { await window.__warsim.sim.step(h); }, days * 24); await p.waitForTimeout(6000); P.push(p);
}
const cmp = await (await b.newContext()).newPage();
for (const m of [14000, 5000, 3000, 1200, 600, 300, 120]) {
  const s = [];
  for (const p of P) { await p.evaluate(({ m }) => { const v = window.__warsim.view; v.controller.set({ cx: 1100.2311, cy: 267.4273, scale: (v.metresPerPx * v.controller.cam.scale) / m }); }, { m }); }
  await P[0].waitForTimeout(2500); for (const p of P) s.push((await p.screenshot()).toString('base64'));
  const r = await cmp.evaluate(async (s) => {
    const im = await Promise.all(s.map((x) => new Promise((d) => { const i = new Image(); i.onload = () => d(i); i.src = 'data:image/png;base64,' + x; }))); const w = im[0].width, h = im[0].height;
    const D = im.map((i) => { const c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, w, h).data; }); const T = 200, tiles = new Map(); let n = 0, worst = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4; const q = Math.max(Math.abs(D[0][k] - D[1][k]), Math.abs(D[0][k + 1] - D[1][k + 1]), Math.abs(D[0][k + 2] - D[1][k + 2])); worst = Math.max(worst, q); if (q > 24) { n++; const t = ((y / T) | 0) * 1000 + ((x / T) | 0); tiles.set(t, (tiles.get(t) ?? 0) + 1); } }
    const top = [...tiles].sort((a, c) => c[1] - a[1])[0]; let png = null;
    if (top) { const ty = Math.floor(top[0] / 1000) * T, tx = (top[0] % 1000) * T; const c = document.createElement('canvas'); c.width = 1220; c.height = 600; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; im.forEach((i, k) => g.drawImage(i, tx, ty, T, T, k * 620, 0, 600, 600)); png = c.toDataURL('image/png').split(',')[1]; }
    return { share: +(n / (w * h)).toFixed(5), worst, top, png };
  }, s);
  const name = `c103par_${seed}_${W}x${H}_${m}`; if (r.png) writeFileSync(`critic/shots/${name}_pair.png`, Buffer.from(r.png, 'base64')); delete r.png; s.forEach((x, k) => writeFileSync(`critic/shots/${name}_${[102, 103][k]}.png`, Buffer.from(x, 'base64'))); out.push({ m, ...r }); console.log(m, JSON.stringify(r));
}
writeFileSync(`critic/c103_par_${seed}_${W}x${H}.json`, JSON.stringify(out)); await b.close(); console.log('done:');
