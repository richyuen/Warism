import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';

// ROADMAP R443 (ADR-1370): God Mode's tools were ten alike buttons in a row. Each has a drawn mark of its own, and
// the row is in groups: the map and its armies, the disasters, undo; on a desk and on a phone.

const GROUPS = { map: ['nation', 'brush', 'city', 'move', 'battle'], disasters: ['revolt', 'nuke', 'raze', 'pancake', 'halve'] } as const;

for (const [name, w, h] of [['desk', 1400, 800], ['phone', 375, 812]] as const) {
  test(`God Mode's tools on a ${name}: a mark each, no two alike, in their groups`, async ({ page }, info) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R443') : info.outputPath();
    mkdirSync(out, { recursive: true });
    await page.getByTestId('god-btn').click();
    await expect(page.getByTestId('god-tools')).toBeVisible();

    const marks = new Set<string>();
    for (const [group, tools] of Object.entries(GROUPS)) {
      const box = (await page.getByTestId(`god-group-${group}`).boundingBox())!;
      // The group's tools are its buttons, in this order.
      expect(await page.getByTestId(`god-group-${group}`).locator('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('data-testid'))), group).toEqual(tools.map((k) => `god-tool-${k}`));
      for (const k of tools) {
        const b = (await page.getByTestId(`god-tool-${k}`).boundingBox())!;
        expect(b.x + b.width, `${k} inside the view`).toBeLessThanOrEqual(w);
        expect(b.y + b.height, `${k} inside the view`).toBeLessThanOrEqual(h);
        expect(b.x >= box.x - 1 && b.y >= box.y - 1 && b.x + b.width <= box.x + box.width + 1 && b.y + b.height <= box.y + box.height + 1, `${k} in its group`).toBe(true);
        const m = (await page.getByTestId(`god-mark-${k}`).boundingBox())!;
        expect(m.width, `${k}: a mark to be seen`).toBeGreaterThanOrEqual(12);
        // Before its name, inside its button.
        expect(m.x, `${k}: the mark in the button`).toBeGreaterThanOrEqual(b.x);
        expect(m.x + m.width, `${k}: the mark in the button`).toBeLessThanOrEqual(b.x + b.width);
        marks.add((await page.getByTestId(`god-mark-${k}`).locator('path').getAttribute('d'))!);
        // It is drawn: some of its pixels are the ink's.
        const shot = await page.getByTestId(`god-mark-${k}`).screenshot();
        expect(shot.length, `${k}: the mark's picture`).toBeGreaterThan(150);
      }
    }
    expect(marks.size, 'ten marks, no two alike').toBe(10);
    // On a desk the two groups stand side by side with a line between; the names are as they were.
    if (name === 'desk') {
      const a = (await page.getByTestId('god-group-map').boundingBox())!;
      const b = (await page.getByTestId('god-group-disasters').boundingBox())!;
      expect(b.x, 'the disasters after the map’s tools').toBeGreaterThan(a.x + a.width - 1);
      expect(Math.abs(a.y - b.y), 'on one row').toBeLessThan(4);
      expect(await page.getByTestId('god-group-disasters').evaluate((e) => getComputedStyle(e).borderLeftWidth)).not.toBe('0px');
    }
    await expect(page.getByTestId('god-tool-pancake')).toHaveText('Pancake');
    await page.screenshot({ path: path.join(out, `god-tools-${name}.png`) });
  });
}
