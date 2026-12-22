import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { PRINTED_SEA } from '../../src/shared/printedSea';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R456 (the war-room table, ADR-1380; ADR-1383): the map is printed. Its sea a printed blue-grey with its relief,
// every coast an ink line a pixel wide at the least at any zoom, the sheet on the felt with a paper margin; and the
// dioramas' sea under the clouds of the hand-over the map's printed sea, so that the zoom into a battle changes no
// colour.

const SEA: readonly [number, number, number] = [(PRINTED_SEA >> 16) & 255, (PRINTED_SEA >> 8) & 255, PRINTED_SEA & 255];

/** The map alone: the game's cards, the labels and the sheet's frame hidden. */
const mapAlone = (page: Page): Promise<unknown> =>
  page.addStyleTag({ content: '#ui, .map-labels, .map-sheet { visibility: hidden !important; }' });

/** The median colour of a box of a screenshot, in the page. */
function median(page: Page, png: Buffer, box: readonly [number, number, number, number]): Promise<[number, number, number]> {
  return page.evaluate(async ([data, [x0, y0, x1, y1]]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [img.width, img.height];
    const g = c.getContext('2d')!;
    g.drawImage(img, 0, 0);
    const px = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const ch = (k: number): number => {
      const v: number[] = [];
      for (let i = k; i < px.length; i += 4) v.push(px[i]!);
      v.sort((a, b) => a - b);
      return v[v.length >> 1]!;
    };
    return [ch(0), ch(1), ch(2)] as [number, number, number];
  }, [png.toString('base64'), box] as const);
}

for (const dpr of [1, 3]) {
  test.describe(`at ${dpr} device px to a CSS px`, () => {
    test.use({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: dpr });
    test(`the farthest zoom: every coast an ink line, the sea the printed sea, the sheet on the felt (dpr ${dpr})`, async ({ page }) => {
      test.setTimeout(180_000);
      await page.goto('/?scenario=1938&paused=1&seed=99');
      await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 120_000 });
      // The sheet's frame: felt at the edge, then the paper margin.
      const edge = await page.evaluate(() => {
        const s = document.querySelector('.map-sheet');
        return s ? getComputedStyle(s).boxShadow : '';
      });
      expect(edge, 'the felt and the paper margin').toMatch(/rgb\(143, 155, 99\).*rgb\(239, 230, 207\)/);
      await mapAlone(page);
      await page.evaluate(() => {
        const v = window.__warsim!.view!;
        const { w, h } = (v as unknown as { geo: { w: number; h: number } }).geo;
        v.controller.set({ cx: w / 2, cy: h / 2, scale: 0 });
      });
      await page.waitForTimeout(800);
      const png = await page.screenshot();
      const seen = await page.evaluate(async ([data, sea]) => {
        const img = new Image();
        img.src = `data:image/png;base64,${data}`;
        await img.decode();
        const c = document.createElement('canvas');
        [c.width, c.height] = [img.width, img.height];
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        const { width: W, height: H } = c;
        const px = g.getImageData(0, 0, W, H).data;
        // The printed sea, over its shelves and its basins (×0.95 to ×1.2 of its colour).
        const isSea = (i: number): boolean => {
          const [r, gr, b] = [px[i]!, px[i + 1]!, px[i + 2]!];
          return [r, gr, b].every((v, k) => v >= sea[k]! * 0.93 - 2 && v <= Math.min(255, sea[k]! * 1.2 + 2)) && gr - r >= 10 && Math.abs(gr - b) <= 12;
        };
        const luma = (i: number): number => 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!;
        let [coasts, inked, sea_] = [0, 0, 0];
        // Each row: a step from the sea to what is not, with three pixels of land beyond it; is one of the three
        // pixels at the step (or just past it) ink?
        for (let y = 0; y < H; y += 2) {
          for (let x = 1; x + 4 < W; x++) {
            const i = (y * W + x) * 4;
            if (isSea(i)) sea_++;
            const a = isSea(i - 4);
            const b = isSea(i);
            if (a === b) continue;
            // Towards the land: from the sea's last pixel on.
            const dir = a ? 1 : -1;
            const start = a ? x : x - 1;
            const land = [1, 2, 3].map((k) => start + dir * (k + 1)).filter((xx) => xx >= 0 && xx < W);
            if (land.length < 3 || land.some((xx) => isSea((y * W + xx) * 4))) continue;
            coasts++;
            const near = [0, 1, 2].map((k) => start + dir * k).filter((xx) => xx >= 0 && xx < W);
            if (near.some((xx) => luma((y * W + xx) * 4) < 120)) inked++;
          }
        }
        return { coasts, inked, sea: sea_ / ((H / 2) * W) };
      }, [png.toString('base64'), SEA] as const);
      console.log(`R456 dpr ${dpr}: ${seen.coasts} coasts crossed, ${seen.inked} of them inked; the sea ${(seen.sea * 100).toFixed(0)} % of the view`);
      expect(seen.sea, 'the world is mostly the printed sea').toBeGreaterThan(0.45);
      expect(seen.coasts, 'coasts crossed').toBeGreaterThan(400 * dpr);
      expect(seen.inked / seen.coasts, 'coasts with an ink line').toBeGreaterThan(0.9);
      // The open Pacific at the middle of the view, west of the Americas: the printed sea itself, a shade darker over the deep.
      await page.evaluate(() => {
        const v = window.__warsim!.view!;
        const { w, h } = (v as unknown as { geo: { w: number; h: number } }).geo;
        v.controller.set({ cx: w * 0.12, cy: h * 0.5, scale: 1 });
      });
      await page.waitForTimeout(800);
      const mid = await median(page, await page.screenshot(), [560 * dpr, 300 * dpr, 720 * dpr, 420 * dpr]);
      console.log(`R456 dpr ${dpr}: the open Pacific ${mid.join(', ')}; printed ${SEA.join(', ')}`);
      for (let k = 0; k < 3; k++) expect(Math.abs(mid[k]! - SEA[k]!), `channel ${k} of the open sea`).toBeLessThanOrEqual(12);
    });
  });
}

// The hand-over (ROADMAP R395, R396): a Japanese battle squadron and a Chinese one set down in the open Pacific east of
// Japan, as `dioramaSeaLink1938.spec.ts` sets them; fought from the notice. The clouds hidden, the map under them and the
// diorama's first picture are compared.
const AT = { lon: 152, lat: 30 } as const;
const JAP = NATIONS_1938.findIndex((n) => n.tag === 'JAP') + 1;
const CHI = NATIONS_1938.findIndex((n) => n.tag === 'CHI') + 1;

test('the zoom into a sea battle changes no colour: the diorama opens on the map\'s printed sea and comes down to its own', async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/?scenario=1938&paused=1&seed=99');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.hud.templates.value.length > 0, null, { timeout: 120_000 });
  await page.evaluate(() => {
    window.__warsim!.settings.nukePause.value = false;
  });
  await page.evaluate(
    async ({ at, jap, chi }) => {
      const { sim, view, hud } = window.__warsim!;
      const { w, h } = (view as unknown as { geo: { w: number; h: number } }).geo;
      const miller = (lat: number): number => 1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180));
      const top = miller(80);
      const bottom = miller(-64.16507274496172);
      const x = ((at.lon + 180) / 360) * w;
      const y = ((top - miller(at.lat)) / (top - bottom)) * h;
      const km = (40075 * Math.cos((at.lat * Math.PI) / 180)) / w;
      const template = (key: string): number => hud.templates.value.findIndex((t) => t.nameKey === key);
      await sim.step(1);
      sim.command({ kind: 'setPlayer', nation: jap });
      await sim.step(1);
      sim.command({ kind: 'spawnFleet', nation: jap, x, y, template: template('template.battle_squadron'), free: true });
      sim.command({ kind: 'spawnFleet', nation: chi, x: x + 20 / km, y, template: template('template.battle_squadron'), free: true });
    },
    { at: AT, jap: JAP, chi: CHI },
  );
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(JAP);
  await page.evaluate(() => {
    window.__warsim!.hud.setSpeedLevel(8);
    window.__warsim!.hud.togglePause();
  });
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.paused.value), { timeout: 60_000 }).toBe(true);
  await expect(page.getByTestId('sea-meet')).toBeVisible();
  // The clouds out of the way: what is under them is compared.
  await page.addStyleTag({ content: '.battle-clouds { display: none !important; }' });
  await page.getByTestId('sea-meet-fight').click();
  const overlay = page.getByTestId('battle-overlay');
  await expect(page.getByTestId('battle-clouds')).toHaveAttribute('data-clouds', 'closed', { timeout: 60_000 });
  await page.waitForTimeout(300);
  // The water about the battle, off the balls in its middle: the view's left and right thirds at its middle height.
  const boxes = [[160, 330, 520, 570], [1080, 330, 1440, 570]] as const;
  const mapShot = await page.screenshot();
  const mapSea = await Promise.all(boxes.map((b) => median(page, mapShot, b)));
  await expect(overlay).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
  const diorama = await page.screenshot();
  const inner = page.frames().find((f) => f.url().includes('diorama.html'))!;
  const opened = await inner.evaluate(() => (window as unknown as { __sea: { state(): { print: number } } }).__sea.state().print);
  // The board's frame is not there yet (R459): the picture is the whole window's, as the map's is.
  const clip = await inner.evaluate(() => getComputedStyle(document.querySelector('#scene')!).clipPath);
  const dioSea = await Promise.all(boxes.map((b) => median(page, diorama, b)));
  console.log(`R456 hand-over: the map's sea ${JSON.stringify(mapSea)}, the diorama's ${JSON.stringify(dioSea)}, printed by ${opened.toFixed(2)}`);
  expect(opened, 'the diorama\'s water the printed sea as it opens').toBeGreaterThan(0.85);
  expect(clip, 'no frame while the camera is the map\'s').toMatch(/^inset\(0(px)?\)$/);
  for (let b = 0; b < boxes.length; b++)
    for (let k = 0; k < 3; k++) expect(Math.abs(dioSea[b]![k]! - mapSea[b]![k]!), `box ${b}, channel ${k}: the map's sea and the diorama's`).toBeLessThanOrEqual(18);
  // Come down to the battle, the water is its own.
  await expect.poll(() => inner.evaluate(() => (window as unknown as { __sea: { state(): { print: number } } }).__sea.state().print), { timeout: 30_000 }).toBeLessThan(0.05);
  await expect(inner.locator('#frame')).toHaveCSS('opacity', '1');
  await expect.poll(() => inner.evaluate(() => parseFloat(/inset\(([\d.]+)px/.exec(getComputedStyle(document.querySelector('#scene')!).clipPath)?.[1] ?? '0'))).toBeGreaterThan(20);
});
