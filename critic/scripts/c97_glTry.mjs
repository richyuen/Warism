// Critic run 97: which adapter headless Chromium takes on this two-GPU laptop under each switch.
import { chromium } from '@playwright/test';
for (const extra of [[], ['--force_high_performance_gpu'], ['--use-angle=d3d11', '--force_high_performance_gpu'], ['--gpu-vendor-id=0x10de'], ['--use-gl=angle', '--use-angle=d3d11', '--enable-features=ForceHighPerformanceGPUForWebGL']]) {
  const b = await chromium.launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', ...extra] });
  const p = await b.newPage();
  await p.goto('about:blank');
  const r = await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }); const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); });
  console.log(JSON.stringify(extra), '=>', r);
  await b.close();
}
