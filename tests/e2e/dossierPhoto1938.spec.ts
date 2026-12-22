import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R461 (ADR-1388): a nation's dossier holds its countryball in a small photograph, clipped at a tilt, drawn from
// the game's own ball and of the flag it flies.

const out = path.resolve(import.meta.dirname, '../../docs/evidence/R461');
const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

async function open(page: Page, w: number, h: number): Promise<void> {
  mkdirSync(out, { recursive: true });
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
}
const pick = (page: Page, n: number): Promise<void> => page.evaluate((v) => window.__warsim!.hud.onSelectNation(v), n);

for (const [w, h] of [[1280, 800], [390, 844], [844, 390]] as const) {
  test(`the photograph is in the dossier, over none of its words, at ${w} × ${h}`, async ({ page }) => {
    test.setTimeout(150_000);
    await open(page, w, h);
    const seen = new Set<string>();
    for (const tag of ['GER', 'ENG', 'LUX', 'TIB']) {
      await pick(page, id(tag));
      const photo = page.getByTestId('dossier-photo');
      await expect(photo).toHaveCount(1);
      const got = await page.getByTestId('nation-panel').evaluate(async (panel) => {
        const ph = panel.querySelector<HTMLElement>('.dossier-photo')!;
        const img = ph.querySelector('img')!;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        const corner = g.getImageData(1, 1, 1, 1).data[3]!;
        const middle = g.getImageData(64, 90, 1, 1).data[3]!;
        const p = ph.getBoundingClientRect();
        const box = panel.getBoundingClientRect();
        // Every line of the panel's text, by its own boxes.
        const over: string[] = [];
        const walk = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT);
        for (let t = walk.nextNode(); t; t = walk.nextNode()) {
          if (!t.textContent!.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(t);
          for (const r of range.getClientRects()) if (r.width > 0 && r.left < p.right - 2 && p.left + 2 < r.right && r.top < p.bottom - 2 && p.top + 2 < r.bottom) over.push(t.textContent!);
        }
        return { src: img.src, corner, middle, over, inside: p.left >= box.left && p.right <= box.right, turned: getComputedStyle(ph).rotate, sideways: panel.scrollWidth - panel.clientWidth };
      });
      expect(got.over, tag).toEqual([]);
      expect(got.inside, tag).toBe(true);
      expect(got.sideways, tag).toBeLessThanOrEqual(0);
      expect([got.corner, got.middle], `${tag}: a ball on nothing`).toEqual([0, 255]);
      expect(got.turned).toMatch(/deg$/);
      seen.add(got.src);
      await page.screenshot({ path: path.join(out, `${tag}-${w}.png`) });
    }
    expect(seen.size, 'each its own ball').toBe(4);
  });
}
