import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import type { MapMode } from '../../src/shared/mapModes';
import type { LandingRow } from '../../src/shared/protocol';
import { Terrain, TERRAIN_IDS } from '../../src/shared/terrain';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';

// ROADMAP R493 (ADR-1399): the Terrain mode's key said "Terrain types" and stopped, where every other mode's lists its
// colours. It names each ground the map has beside the colour the map prints it in.

const { w: W, h: H } = SIZE_1938;
const en = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../src/ui/i18n/en.json'), 'utf8')) as Record<string, string>;
/** The names of 1938's grounds: every land class but Urban, of which the map has no cell until one is painted. */
const GROUNDS = TERRAIN_IDS.slice(Terrain.Plains).filter((id) => id !== 'urban').map((id) => en[`terrain.${id}`]!);

async function game(page: Page, w: number, h: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.view!.hasFineCoast, null, { timeout: 90_000 });
}
const setMode = (page: Page, m: MapMode): Promise<void> => page.evaluate((m) => window.__warsim!.hud.setMapMode(m), m);

/** The key's grounds: each one's name and its swatch's colour, none if it has no swatch. */
const rows = (page: Page): Promise<{ name: string; rgb: number[] }[]> =>
  page.getByTestId('map-legend').locator('.legend-row:not(.legend-units)').evaluateAll((els) =>
    els.map((e) => {
      const swatch = e.querySelector('.legend-swatch');
      return { name: e.textContent!, rgb: swatch ? getComputedStyle(swatch).backgroundColor.match(/\d+/g)!.slice(0, 3).map(Number) : [] };
    }),
  );

/** What the map prints at the middle of the view with each of `cells` ([x, y]) there, from as far as no ground is drawn on the land (T1). */
const printed = (page: Page, cells: number[][]): Promise<number[][]> =>
  page.evaluate((cells) => {
    const v = window.__warsim!.view!;
    const c = document.getElementById('map') as HTMLCanvasElement;
    const gl = c.getContext('webgl2')!;
    return cells.map(([x, y]) => {
      v.controller.set({ cx: x! + 0.5, cy: y! + 0.5, scale: 12 });
      v.draw();
      const p = new Uint8Array(4);
      gl.readPixels(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      return [p[0]!, p[1]!, p[2]!];
    });
  }, cells);

const off = (a: number[], b: number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));

test('the Terrain key names each ground of the map in the colour the map prints it in; one painted comes to it, and goes with its undo', async ({ page }) => {
  test.setTimeout(150_000);
  await game(page, 1400, 800);
  await setMode(page, 'terrain');
  const key = page.getByTestId('map-legend');
  await expect(key).toHaveAttribute('data-mode', 'terrain');
  const listed = await rows(page);
  expect(listed.map((r) => r.name)).toEqual(GROUNDS);
  await expect(key).not.toContainText(en['legend.terrain']!);

  // Five places of each ground with nothing else for four cells about (the map blends a cell's colour with its neighbours'),
  // away from the poles, where the camera stops short.
  const places = await page.evaluate(
    ({ W, H, first }) => {
      const t = window.__warsim!.sim.mapLayers!.terrain.data;
      const alone = (c: number, x: number, y: number): boolean => {
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (t[(y + j) * W + x + i] !== c) return false;
        return true;
      };
      return Array.from({ length: 12 - first }, (_, k) => {
        const found: number[][] = [];
        for (let y = 60; y < H - 60; y += 3) for (let x = 8; x < W - 8; x += 3) if (t[y * W + x] === first + k && alone(first + k, x, y)) found.push([x, y]);
        return [0.1, 0.3, 0.5, 0.7, 0.9].map((q) => found[Math.floor(q * found.length)]).filter((p) => p !== undefined);
      });
    },
    { W, H, first: Terrain.Plains },
  );
  for (const { name, rgb } of listed) {
    const at = places[TERRAIN_IDS.findIndex((id) => en[`terrain.${id}`] === name) - Terrain.Plains]!;
    expect(at.length, `places of ${name}`).toBe(5);
    // The third nearest: a border, a city's dot or an army may be on one or two of them.
    const near = (await printed(page, at)).map((p) => off(p, rgb)).sort((a, b) => a - b);
    expect(near[2], `${name}: the map's colour from its swatch's (${near.join(', ')})`).toBeLessThanOrEqual(2);
  }

  // The editor's terrain layer paints any ground: Urban, on central Poland.
  const [x, y] = cellOf(19.5, 52, W, H);
  await page.evaluate(({ x, y }) => window.__warsim!.view!.controller.set({ cx: x, cy: y, scale: 8 }), { x, y });
  await page.getByTestId('editor-btn').click();
  await page.getByTestId('editor-layer').selectOption('terrain');
  await page.getByTestId('editor-terrain').selectOption(String(Terrain.Urban));
  await page.mouse.click(700, 400);
  await expect.poll(async () => (await rows(page)).map((r) => r.name)).toEqual(TERRAIN_IDS.slice(Terrain.Plains).map((id) => en[`terrain.${id}`]!));
  const urban = (await rows(page)).find((r) => r.name === en['terrain.urban'])!;
  expect(off((await printed(page, [[Math.floor(x), Math.floor(y)]]))[0]!, urban.rgb), 'Urban on the map from its swatch').toBeLessThanOrEqual(2);
  await page.getByTestId('editor-undo').click();
  await expect.poll(async () => (await rows(page)).map((r) => r.name)).toEqual(GROUNDS);
});

/** The key as it lies: its columns, a row's height, what of it is outside it or the view or on what stands beside it, and its height. */
const lies = (page: Page): Promise<{ columns: number; rows: number; rowH: number; out: string[]; h: number }> =>
  page.evaluate(() => {
    const key = document.querySelector<HTMLElement>('[data-testid=map-legend]')!;
    // Flat: a desk's lies at a tilt.
    key.style.cssText += 'rotate:0deg;transition:none;animation:none';
    const k = key.getBoundingClientRect();
    const list = [...key.querySelectorAll<HTMLElement>('.legend-grounds .legend-row')];
    const boxes = list.map((r) => r.getBoundingClientRect());
    const out: string[] = [];
    list.forEach((r, i) => {
      const words = r.lastElementChild!.getBoundingClientRect();
      if (words.right > k.right - 4 || words.bottom > k.bottom) out.push(`${r.textContent} out of the key`);
      if (boxes.some((b, j) => j !== i && Math.min(b.right, words.right) - Math.max(b.left, words.left) > 1 && Math.min(b.bottom, words.bottom) - Math.max(b.top, words.top) > 1)) out.push(`${r.textContent} on another`);
    });
    if (k.left < 0 || k.top < 0 || k.right > innerWidth || k.bottom > innerHeight) out.push('the key out of the view');
    for (const q of ['.bottombar', '.war-banners > *', '.ticker > *', '.topbar', '.topclock', '.landings-bar', '.stats-ranking']) {
      for (const e of document.querySelectorAll(q)) {
        const b = e.getBoundingClientRect();
        if (b.width > 0 && Math.min(k.right, b.right) - Math.max(k.left, b.left) > 1 && Math.min(k.bottom, b.bottom) - Math.max(k.top, b.top) > 1) out.push(`the key on ${q}`);
      }
    }
    const r = { columns: new Set(boxes.map((b) => Math.round(b.left))).size, rows: list.length, rowH: Math.max(...boxes.map((b) => b.height)), out, h: key.offsetHeight };
    key.style.rotate = key.style.transition = key.style.animation = '';
    return r;
  });

for (const [w, h] of [[1280, 800], [820, 640], [700, 600], [390, 844], [844, 390]] as const) {
  test(`${w} × ${h}: the Terrain key's grounds in two columns, whole and clear of what stands beside them`, async ({ page }) => {
    test.setTimeout(120_000);
    await game(page, w, h);
    await page.evaluate(() => document.fonts.ready);
    const folded = page.getByTestId('legend-toggle');
    await setMode(page, 'terrain');
    if ((await folded.count()) > 0) await folded.click();
    await expect.poll(async () => (await rows(page)).length).toBe(GROUNDS.length);
    expect(await lies(page)).toMatchObject({ columns: 2, rows: GROUNDS.length, out: [] });
    const { rowH, h: high } = await lies(page);
    expect(rowH, "a row's height, one line").toBeLessThan(24);
    // No taller than the tallest of the modes whose keys are always as long.
    await setMode(page, 'diplomacy');
    await expect(page.getByTestId('map-legend')).toHaveAttribute('data-mode', 'diplomacy');
    expect(high, "the key's height by Diplomacy's").toBeLessThanOrEqual((await lies(page)).h);
  });
}

test('640 × 600, a landing under way: the key held narrower than two columns has its grounds in one', async ({ page }) => {
  test.setTimeout(120_000);
  await game(page, 640, 600);
  await page.evaluate(() => document.fonts.ready);
  await setMode(page, 'terrain');
  await page.evaluate((row) => void (window.__warsim!.hud.landings.value = [row as LandingRow]), {
    id: 1, state: 'gathering', port: 'Portsmouth', target: 'Bremerhaven', land: [1072, 259], to: [1072, 259], portAt: [1023, 275], divisions: [], ships: { need: 4, have: 4 }, sails: { days: 3 }, click: 1,
  } satisfies LandingRow);
  await expect(page.getByTestId('landings-bar')).toBeVisible();
  await page.getByTestId('legend-toggle').click();
  await expect.poll(async () => (await rows(page)).length).toBe(GROUNDS.length);
  expect(await lies(page)).toMatchObject({ columns: 1, rows: GROUNDS.length, out: [] });
});
