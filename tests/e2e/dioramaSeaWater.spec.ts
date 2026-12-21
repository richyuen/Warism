import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// ROADMAP R430 (the user, 19 December 2026: "For sea battle, can the water look more realistic (like Wind Waker)?"):
// a toon sea drawn by the shader alone: flat blues in a few tones, white lines of foam that drift, foam at each hull
// and a wake of two arms behind a ship under way.

interface Hook { ready?: boolean; step(s: number): void; pause(on: boolean): void }

/** The picture's pixels, counted in the page: its blues by tone, its foam, the rest. */
async function counted(page: Page, png: Buffer, box: [number, number, number, number]): Promise<{ blue: number; foam: number; tones: number; all: number }> {
  return page.evaluate(async ([data, [x0, y0, x1, y1]]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [img.width, img.height];
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const px = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    let blue = 0;
    let foam = 0;
    const tones = new Map<number, number>();
    for (let i = 0; i < px.length; i += 4) {
      const [r, gr, b] = [px[i]!, px[i + 1]!, px[i + 2]!];
      if (r > 200 && gr > 215 && b > 225) foam++;
      else if (b > r + 50 && b > gr) {
        blue++;
        const tone = Math.round(gr / 12);
        tones.set(tone, (tones.get(tone) ?? 0) + 1);
      }
    }
    const all = px.length / 4;
    // A tone: a band of blue that a fiftieth of the water has.
    return { blue, foam, tones: [...tones.values()].filter((n) => n > all / 50).length, all };
  }, [png.toString('base64'), box] as const);
}

test('the sea of a battle is a toon sea: blues in tones, foam in white lines that move, no shader refused', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errors.push(m.text().slice(0, 300));
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/diorama.html?sea=1&seed=7&paused=1');
  await page.waitForFunction(() => (window as unknown as { __sea?: { ready?: boolean } }).__sea?.ready === true, undefined, { timeout: 120_000 });
  // Under way, so that the wakes are out.
  await page.evaluate(() => {
    const d = (window as unknown as { __sea: Hook }).__sea;
    d.pause(true);
    d.step(3);
  });
  // The water below the fleets and above the bars: no ship's hull, no panel.
  const box: [number, number, number, number] = [0, 180, 1280, 640];
  const first = await page.screenshot();
  const a = await counted(page, first, box);
  expect(a.blue / a.all, 'blue water').toBeGreaterThan(0.6);
  expect(a.tones, 'tones of blue').toBeGreaterThanOrEqual(2);
  expect(a.foam / a.all, 'foam in lines, not a sheet').toBeGreaterThan(0.004);
  expect(a.foam / a.all, 'foam in lines, not a sheet').toBeLessThan(0.2);
  await page.screenshot({ path: path.resolve('docs/evidence/R430/a-sea.png') });
  // The foam moves: seconds on, the picture is another.
  await page.waitForTimeout(2500);
  const second = await page.screenshot();
  expect(second.equals(first), 'the water moves').toBe(false);
  expect(errors).toEqual([]);
});

// ROADMAP R450 (the user, 20 December 2026: "Can we also add waves to the sea battles?"): the water stands in waves,
// and every ship rides the water under it, rising, falling and leaning as it does.
test('the sea has waves: each ship rides them, its middle and lean the water\'s, and they run on', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /shader|WebGLProgram/i.test(m.text())) errors.push(m.text().slice(0, 300));
  });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/diorama.html?sea=1&seed=7&paused=1');
  await page.waitForFunction(() => (window as unknown as { __sea?: { ready?: boolean } }).__sea?.ready === true, undefined, { timeout: 120_000 });
  type Lie = { y: number; bow: number; starboard: number };
  const lies = (): Promise<Lie[]> => page.evaluate(() => {
    const d = (window as unknown as { __sea: Hook & { state(): { ships: { lie: Lie }[] } } }).__sea;
    d.pause(true);
    d.step(0.5);
    return d.state().ships.map((s) => s.lie);
  });
  const a = await lies();
  const b = await lies();
  const spread = (xs: number[]): number => Math.max(...xs) - Math.min(...xs);
  expect(spread(a.map((l) => l.y)), 'ships at different heights').toBeGreaterThan(0.2);
  expect(a.filter((l) => Math.abs(l.bow) > 0.02 || Math.abs(l.starboard) > 0.02).length, 'ships that lean').toBeGreaterThan(a.length / 3);
  expect(a.filter((l, k) => Math.abs(l.y - b[k]!.y) > 0.01).length, 'half a second on, ships have risen or fallen').toBeGreaterThan(a.length / 2);
  // Close in on the player's line: the waves' rows and the ships on them.
  await page.evaluate(() => {
    const d = (window as unknown as { __sea: { camera(v: object): void; state(): { ships: { side: number; unit: string; x: number; z: number }[] } } }).__sea;
    const s = d.state().ships.find((x) => x.side === 0 && x.unit === 'battleship')!;
    d.camera({ distance: 0.2, height: 0.35, bearing: -0.5, target: [s.x, 0, s.z] });
  });
  await page.screenshot({ path: path.resolve('docs/evidence/R450/near.png') });
  expect(errors).toEqual([]);
});


// R453 (the user, 20 December 2026: "Fix the haze on the phone view too"): a phone's opening stands farther off
// than a desk's, and the haze lay over its field twice as thick; it is the far sea's, and the field as clear.
test('the haze is the far sea\'s: a phone\'s opening sees the field as clear and blue as a desk\'s', async ({ page }) => {
  test.setTimeout(240_000);
  const seen: { size: string; far: number; haze: number; blue: number }[] = [];
  for (const [w, h] of [[1280, 800], [390, 844]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/diorama.html?sea=1&seed=7&still=1');
    await page.waitForFunction(() => (window as unknown as { __sea?: { ready?: boolean } }).__sea?.ready === true, undefined, { timeout: 120_000 });
    const s = await page.evaluate(() => (window as unknown as { __sea: { state(): { camera: { distance: number }; haze: number } } }).__sea.state());
    // The water between the fleets: how far its blue stands from grey, on the mean.
    const box = w > h ? [300, 350, 980, 470] : [20, 390, 370, 465];
    const png = await page.screenshot();
    const blue = await page.evaluate(async ([data, [x0, y0, x1, y1]]) => {
      const img = new Image();
      img.src = `data:image/png;base64,${data}`;
      await img.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [img.width, img.height];
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const px = g.getImageData(x0!, y0!, x1! - x0!, y1! - y0!).data;
      let [sum, n] = [0, 0];
      for (let i = 0; i < px.length; i += 4) {
        const [r, b] = [px[i]!, px[i + 2]!];
        if (b > r) [sum, n] = [sum + (b - r) / b, n + 1];
      }
      return sum / Math.max(1, n);
    }, [png.toString('base64'), box] as const);
    await page.screenshot({ path: path.resolve(`docs/evidence/R453/${w}-home.png`) });
    seen.push({ size: `${w}×${h}`, far: s.camera.distance, haze: s.haze, blue });
  }
  const [desk, phone] = [seen[0]!, seen[1]!];
  expect(phone.far, 'the phone\'s opening stands farther off').toBeGreaterThan(desk.far * 1.3);
  expect(phone.haze * phone.far, `the haze over the field no thicker on the phone: ${JSON.stringify(seen)}`).toBeLessThan(desk.haze * desk.far * 1.05);
  expect(phone.blue, `the phone's field as blue as the desk's: ${JSON.stringify(seen)}`).toBeGreaterThan(desk.blue * 0.85);
});
