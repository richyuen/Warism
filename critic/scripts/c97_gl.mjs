// Critic run 97: which GPU the probes' browser draws on (a laptop with two: an RTX 3070 and Intel UHD), with the probes' own launch flags.
import { chromium } from '@playwright/test';
const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu'] });
const p = await b.newPage();
await p.goto((process.env.BASE ?? 'http://127.0.0.1:5297') + '/diorama.html?seed=1');
console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return { renderer: g.getParameter(e.UNMASKED_RENDERER_WEBGL), vendor: g.getParameter(e.UNMASKED_VENDOR_WEBGL), hz: null }; }));
console.log(await p.evaluate(() => new Promise((d) => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < 2000) requestAnimationFrame(f); else d({ rafPerSecond: n / 2 }); }; requestAnimationFrame(f); })));
await b.close();
