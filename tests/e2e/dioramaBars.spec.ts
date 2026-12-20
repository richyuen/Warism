import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

// ROADMAP R448 (ADR-1374): the two dioramas' bars in one order (the clock, Sound, Auto-battle, then God Mode, New
// battle, the other battle, Main menu), the hint on a plate, and the sea's opening: its fleet as wide on the screen
// as the land's line, no horizon in the view at rest.

interface Debug { ready?: boolean; state: () => { camera: { height: number; distance: number }; ships?: { id: number; side: number }[] }; screenOf?: (id: number) => [number, number] }

for (const [name, url, key, tail] of [
  ['land', '/diorama.html', '__diorama', ['God Mode', 'New battle', 'Sea battle', 'Main menu']],
  ['sea', '/diorama.html?sea=1', '__sea', ['God Mode', 'New battle', 'Land battle', 'Main menu']],
] as const) {
  test(`${name}: the controls in the one order, the hint on a plate`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1400, height: 800 });
    await page.goto(url);
    await page.waitForFunction((k) => (window as unknown as Record<string, { ready?: boolean }>)[k]?.ready === true, key, { timeout: 60_000 });
    // The opening sweep done.
    await expect.poll(() => page.evaluate((k) => (window as unknown as Record<string, { state: () => { camera: { height: number } } }>)[k]!.state().camera.height, key), { timeout: 20_000 }).toBeGreaterThan(0.54);
    const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R448') : info.outputPath();
    mkdirSync(out, { recursive: true });
    await page.screenshot({ path: path.join(out, `${name}-bars.png`) });
    const got = await page.evaluate(() => {
      const shown = (el: Element): boolean => (el as HTMLElement).offsetParent !== null;
      const controls = document.querySelector('#hud .controls')!;
      const texts = [...controls.querySelectorAll(':scope > button, :scope > a, :scope > label')].filter(shown).map((el) => el.textContent.trim());
      const hint = document.querySelector<HTMLElement>('#hud .hint')!;
      const css = getComputedStyle(hint);
      const r = hint.getBoundingClientRect();
      const under = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { texts, hint: { text: hint.textContent, back: css.backgroundColor, border: css.borderTopWidth, w: r.width, h: r.height, taken: under === hint || hint.contains(under) } };
    });
    console.log(`${name}: ${got.texts.join(' | ')}; the hint's plate ${got.hint.back}`);
    // The clock first, then what is heard and who orders, then God Mode and the ways out, the same on both.
    expect(got.texts.slice(-4)).toEqual(tail);
    const [sound, auto, god] = [got.texts.indexOf('Sound'), got.texts.indexOf('Auto-battle'), got.texts.indexOf('God Mode')];
    expect(sound).toBeGreaterThan(0);
    expect(auto).toBe(sound + 1);
    expect(god).toBeGreaterThan(auto);
    // The hint: words, on a plate that is not the scene, and no press is the plate's.
    expect(got.hint.text.length).toBeGreaterThan(20);
    const alpha = Number(/rgba?\(([^)]+)\)/.exec(got.hint.back)![1]!.split(',')[3] ?? '1');
    expect(alpha, 'the plate is not clear').toBeGreaterThan(0.6);
    expect(parseFloat(got.hint.border)).toBeGreaterThan(0);
    expect(got.hint.taken, 'a press on the hint is the field’s').toBe(false);
  });
}

test('the sea opens on its fleets: the player’s as wide on the screen as a land line is, no horizon in the view', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/diorama.html?sea=1');
  await page.waitForFunction(() => (window as unknown as { __sea?: { ready?: boolean } }).__sea?.ready === true, null, { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __sea: Debug }).__sea.state().camera.height), { timeout: 20_000 }).toBeGreaterThan(0.54);
  const r = await page.evaluate(() => {
    const sea = (window as unknown as { __sea: Debug }).__sea;
    const s = sea.state();
    const at = s.ships!.map((x) => ({ side: x.side, p: sea.screenOf!(x.id) }));
    const xs = at.filter((a) => a.side === 0).map((a) => a.p[0]);
    const ys = at.map((a) => a.p[1]);
    return { span: (Math.max(...xs) - Math.min(...xs)) / innerWidth, top: Math.min(...ys) / innerHeight, height: s.camera.height };
  });
  console.log(`the sea at its opening: the player's fleet ${(r.span * 100).toFixed(0)} % of the width; the highest ship ${(r.top * 100).toFixed(0)} % down; the camera ${r.height.toFixed(2)} rad up`);
  // A land line at its opening is some 29 % of 1400 px (ADR-1310: every unit in view between the bars).
  expect(r.span).toBeGreaterThan(0.29);
  expect(r.span).toBeLessThan(0.9);
  // 31° down from level and more: the view's top is 20° above its middle (a field of view of 40°), so the horizon is over it.
  expect(r.height).toBeGreaterThan(0.5);
});
