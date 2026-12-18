import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';
import { GPU, HIGH_PERFORMANCE } from '../../tools/gate/render';

// ROADMAP R401 (ADR-1323; found at R392, ADR-1312): on a laptop of two GPUs the suite's pages drew on the integrated
// one, the GPU Windows gives a browser, and the frame-rate specs measured it (41 first-time reds at 8 workers in a
// release's run, green alone). The suite asks for the high-performance GPU: where the machine has a discrete one, the
// page's renderer is it.

/** The machine's display adapters by name (Windows). */
function adapters(): string[] {
  const out = execFileSync('powershell', ['-NoProfile', '-Command', 'Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name'], { encoding: 'utf8' });
  return out.split(/\r?\n/).map((l) => l.trim()).filter((l) => l !== '');
}

const DISCRETE = /NVIDIA|GeForce|Radeon RX|Radeon Pro|Intel\(R\) Arc/i;

test('the suite\'s pages draw on the machine\'s discrete GPU where it has one', async ({ page }) => {
  test.skip(!GPU, 'the suite draws on SwiftShader here');
  const discrete = adapters().filter((name) => DISCRETE.test(name));
  await page.goto('about:blank');
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')!;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  });
  test.info().annotations.push({ type: 'renderer', description: renderer });
  // Never the CPU, whatever the machine.
  expect(renderer).not.toMatch(/SwiftShader|llvmpipe|Basic Render/i);
  test.skip(discrete.length === 0, `no discrete GPU among ${adapters().join(', ')}`);
  test.skip(!HIGH_PERFORMANCE, 'E2E_GPU=windows: the GPU Windows gives');
  expect(discrete.some((name) => renderer.includes(name)), `${renderer}, of ${discrete.join(', ')}`).toBe(true);
});
