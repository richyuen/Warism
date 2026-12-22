import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { MAP_MODES, ownColours } from '../../src/shared/mapModes';
import { settle } from './settle';

// ROADMAP R473 (the war-room table polished): a nation's name is lettered for the land it lies on as the map's mode prints it.
// White names lay on the paper of the air's mode and on the faded land of the sea's. Read off the page: the letters from
// the names' own canvas, the land from the map with the names hidden. (Terrain and Revolts draw no name.)

for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  test(`${w} × ${h}: in every map mode each name is told from the land it is on`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.labels !== null, null, { timeout: 90_000 });
    // A nation picked: Diplomacy tells the others by it. No cities: their dots and names lie over the nations'.
    await page.evaluate(() => {
      const c = window.__warsim!.view!.controller;
      const { w, h } = (window.__warsim!.view as unknown as { geo: { w: number; h: number } }).geo;
      c.set({ cx: w * 0.56, cy: h * 0.38, scale: 1.3 });
      window.__warsim!.hud.onSelectNation(1);
      window.__warsim!.view!.cityLabels.setCities([]);
    });
    let modes = 0;
    for (const mode of MAP_MODES) {
      await page.evaluate((m) => window.__warsim!.hud.setMapMode(m), mode);
      await page.waitForTimeout(300);
      await settle(page);
      const labels = await page.evaluate(() => {
        const cv = document.querySelector('canvas.map-cities') as HTMLCanvasElement;
        const k = cv.width / cv.clientWidth;
        const g = cv.getContext('2d')!;
        // Of each name whole on the view, the letters' own colour: the median of its strokes' middles, the most opaque third
        // of what the letters cover (the rest is their edges, half ink and half rim).
        return window.__warsim!.view!.nationLabels.filter((l) => l.alpha > 0.95 && l.glyphs.every((q) => q.x > 20 && q.y > 60 && q.x < innerWidth - 20 && q.y < innerHeight - 120)).map((l) => {
          const inks: number[][] = [];
          let all = 0;
          for (const q of l.glyphs) {
            const r = Math.ceil(l.fontPx * 0.4 * k);
            const d = g.getImageData(Math.round(q.x * k) - r, Math.round(q.y * k) - r, 2 * r, 2 * r).data;
            all += d.length / 4;
            for (let i = 0; i < d.length; i += 4) if (d[i + 3]! > 0.9 * 255) inks.push([d[i]!, d[i + 1]!, d[i + 2]!, d[i + 3]! / 255]);
          }
          const core = inks.sort((a, b) => b[3]! - a[3]!).slice(0, Math.ceil(inks.length / 3));
          const mid = (c: number): number => core.map((p) => p[c]!).sort((a, b) => a - b)[core.length >> 1] ?? 0;
          return { id: l.id, text: l.text, px: l.fontPx, share: inks.length / all, ink: [mid(0), mid(1), mid(2), mid(3)], at: l.glyphs.map((q) => [Math.round(q.x), Math.round(q.y)]) };
        });
      });
      // A name dimmed under the counters (Germany's, its army over it) is no name to read.
      const said = labels.filter((l) => l.share > 0.1);
      if (mode === 'terrain' || mode === 'revolts') {
        expect(labels, mode).toHaveLength(0);
        continue;
      }
      expect(said.length, `${mode}: names read`).toBeGreaterThanOrEqual(w === 1280 ? 8 : 3);
      // The land alone.
      const hidden = await page.addStyleTag({ content: '#ui, .map-labels { visibility: hidden !important; }' });
      const png = (await page.screenshot()).toString('base64');
      await hidden.evaluate((s) => (s as unknown as HTMLElement).remove());
      const read = await page.evaluate(async ({ png, said }) => {
        const view = window.__warsim!.view as unknown as { controlGrid: Uint16Array; geo: { w: number }; controller: { cam: { cx: number; cy: number; scale: number } } };
        const img = new Image();
        img.src = `data:image/png;base64,${png}`;
        await img.decode();
        const c = document.createElement('canvas');
        [c.width, c.height] = [img.width, img.height];
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0);
        const k = img.width / innerWidth;
        const lum = (p: readonly number[]): number => {
          const f = (v: number): number => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
          return 0.2126 * f(p[0]!) + 0.7152 * f(p[1]!) + 0.0722 * f(p[2]!);
        };
        return said.map((l) => {
          // What most of its own land about its letters is printed in: a narrow land's letters stand half over its fjords, and
          // some of any land is its coasts' and borders' ink.
          const bins = new Map<string, number[][]>();
          for (const [x, y] of l.at) {
            const r = Math.round(l.px * 0.5 * k);
            const [x0, y0] = [Math.round(x! * k) - r, Math.round(y! * k) - r];
            const d = g.getImageData(x0, y0, 2 * r, 2 * r).data;
            for (let i = 0; i < d.length; i += 4) {
              const [px, py] = [x0 + ((i / 4) % (2 * r)), y0 + Math.floor(i / 4 / (2 * r))];
              const cell = Math.floor(view.controller.cam.cy + (py / k - innerHeight / 2) / view.controller.cam.scale) * view.geo.w + Math.floor(view.controller.cam.cx + (px / k - innerWidth / 2) / view.controller.cam.scale);
              if (view.controlGrid[cell] !== l.id) continue;
              const p = [d[i]!, d[i + 1]!, d[i + 2]!];
              const key = p.map((v) => v >> 4).join(',');
              (bins.get(key) ?? bins.set(key, []).get(key)!).push(p);
            }
          }
          const most = [...bins.values()].sort((a, b) => b.length - a.length)[0] ?? [[0, 0, 0]];
          const land = [0, 1, 2].map((c) => most.reduce((a, p) => a + p[c]!, 0) / most.length);
          const a = l.ink[3]!;
          const over = [0, 1, 2].map((i) => l.ink[i]! * a + land[i]! * (1 - a));
          const [x, y] = [lum(land), lum(over)];
          return { text: l.text, land, ink: l.ink.slice(0, 3), c: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) };
        });
      }, { png, said });
      const least = read.reduce((a, b) => (b.c < a.c ? b : a));
      console.log(`${w} ${mode}: ${read.length} names, the least contrast ${least.c.toFixed(2)} (${least.text}, ink ${least.ink.join(',')} on ${least.land.map(Math.round).join(',')})`);
      // On their nations' own colours the names are as they were (ADR-1073): 2 or more by the colours (`nationLabels.test.ts`),
      // 1.89 as drawn (white on Tibet's lilac).
      expect(least.c, `${mode}: ${least.text}`).toBeGreaterThanOrEqual(ownColours(mode, true) ? 1.85 : 3);
      // Two names on one colour are in one ink (Turkey's was white by its own colour, Iran's dark on the same land).
      const apart = (a: number[], b: number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i]!)));
      if (!ownColours(mode, true)) for (const [i, a] of read.entries()) for (const b of read.slice(i + 1)) if (apart(a.land, b.land) <= 6) expect(apart(a.ink, b.ink), `${mode}: ${a.text} and ${b.text}, on one colour`).toBeLessThan(60);
      modes++;
    }
    expect(modes).toBe(MAP_MODES.length - 2);
  });
}
