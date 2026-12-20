import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { openMore } from './more';

// ROADMAP R410 (critic runs 97 to 101, the walk's `small`: "the panels' × 22 x 22, the war row 16 px high"; what held
// `uiUxPolish` at 7). On a phone every panel's close button and every part of the war row that takes a tap is at
// least 28 px each way (the diorama's floor, ADR-1303), and the tap at its corners is its own.

const ID = 392;
const LEAST = 28;
type Box = { name: string; w: number; h: number; own: boolean };

/** Each shown control of `selector`: its size, and whether the four corners of the middle 24 px of it are its own to tap. */
const boxes = (page: Page, selector: string): Promise<Box[]> =>
  page.evaluate(({ selector, least }) => {
    const out: Box[] = [];
    for (const e of document.querySelectorAll<HTMLElement>(selector)) {
      const r = e.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const half = least / 2 - 2;
      const own = [[-half, -half], [half, -half], [-half, half], [half, half]].every(([dx, dy]) => {
        const t = document.elementFromPoint(cx + dx!, cy + dy!);
        return t !== null && (e.contains(t) || t.contains(e));
      });
      out.push({ name: `${e.dataset['testid'] ?? e.className} "${(e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 24)}"`, w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10, own });
    }
    return out;
  }, { selector, least: LEAST });

for (const size of [{ width: 734, height: 343 }, { width: 393, height: 659 }] as const) {
  test.describe(`a phone at ${size.width} × ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true });
    test('every panel closes by a button a finger can hit, and so is every part of the war row', async ({ page }) => {
      test.setTimeout(300_000);
      await page.goto('/?scenario=1938&paused=1&seed=5381');
      await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 120_000 });
      await page.evaluate(async (n) => {
        const w = window.__warsim!;
        w.settings.nukePause.value = false;
        const target = w.view!.lastTick + n;
        await w.sim.step(n);
        await new Promise<void>((done) => {
          const wait = (): void => void (w.view!.lastTick >= target ? done() : setTimeout(wait, 10));
          wait();
        });
      }, 21 * 24);
      const seen: Box[] = [];
      const check = async (selector: string, least = 1): Promise<void> => {
        const found = await boxes(page, selector);
        expect(found.length, selector).toBeGreaterThanOrEqual(least);
        seen.push(...found);
      };

      // The war row, folded and opened: each side is its nation's, the rest of a banner (its swords too) is the war's.
      await expect(page.getByTestId('war-side').first()).toBeVisible({ timeout: 30_000 });
      await check('[data-testid="war-side"], [data-testid="war-banner"], [data-testid="war-more"]', 3);
      if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/controls-${size.width}-row.png` });
      // With more wars than the row holds, the "+N" opens the rest.
      if ((await page.getByTestId('war-more').count()) > 0) {
        await page.getByTestId('war-more').tap();
        await check('[data-testid="war-side"], [data-testid="war-banner"], [data-testid="war-more"]', 3);
        if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/controls-${size.width}-opened.png` });
        await page.getByTestId('war-more').tap();
      }

      // The four panels of the bar.
      for (const panel of ['history', 'relations', 'settings', 'editor']) {
        await openMore(page);
        await page.getByTestId(`${panel}-btn`).tap();
        await expect(page.getByTestId(`${panel}-close`)).toBeVisible();
        await check(`[data-testid="${panel}-close"]`);
        if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/controls-${size.width}-${panel}.png` });
        await page.getByTestId(`${panel}-close`).tap();
        await expect(page.getByTestId(`${panel}-panel`)).toBeHidden();
      }

      // A nation's and a formation's, opened whole from the page.
      const nation = await page.evaluate((id) => window.__warsim!.view!.formationTitle(id)!.nation, ID);
      await page.evaluate((n) => window.__warsim!.view!.select(n), nation);
      await expect(page.getByTestId('nation-close')).toBeVisible();
      await check('[data-testid="nation-close"]');
      if (process.env['SHOTS']) await page.screenshot({ path: `${process.env['SHOTS']}/controls-${size.width}-nation.png` });
      await page.getByTestId('nation-close').tap();
      await expect(page.getByTestId('nation-panel')).toBeHidden();
      await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
      await expect(page.getByTestId('formation-close')).toBeVisible();
      await check('[data-testid="formation-close"]');
      await page.getByTestId('formation-close').tap();
      await expect(page.getByTestId('formation-close')).toBeHidden();

      console.log(`R410 ${size.width}x${size.height}: ${seen.map((b) => `${b.name} ${b.w}x${b.h}${b.own ? '' : ' (not its own)'}`).join('; ')}`);
      for (const b of seen) {
        expect(b.w, `${b.name} wide`).toBeGreaterThanOrEqual(LEAST);
        expect(b.h, `${b.name} high`).toBeGreaterThanOrEqual(LEAST);
        expect(b.own, `${b.name}: the tap is its own`).toBe(true);
      }
    });
  });
}
