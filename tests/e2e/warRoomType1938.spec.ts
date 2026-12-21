import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ROADMAP R455 (the war-room table's type, ADR-1382): Barlow and Barlow Condensed load from the build, from no other
// host, the map's names in the condensed face; and no label of the game's own strings is cut in any panel, on a desk
// and a phone. A label is cut when its box clips it (its overflow not visible and its text wider than the box). What
// is cut on purpose with an ellipsis, a nation's or a war's or a unit's name, is the world's, not the game's own.

/** The parts that hold a name of the world's (a nation, a war, a unit, a place), shortened with an ellipsis by design. */
const NAMES = ['rank-name', 'war-name', 'war-side', 'nation-chip', 'chip-name', 'act-wing-kind', 'act-wing-mission', 'war-peace-why', 'bar-track', 'ticker-text', 'history-text', 'formation-name', 'map-tooltip'];

async function cut(page: Page, view: string): Promise<string[]> {
  return page.evaluate(
    ([view, names]) => {
      const out: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>('#ui *, .title-screen *')) {
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 1);
        if (!own) continue;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width < 1 || cs.visibility === 'hidden' || r.bottom < 0 || r.top > innerHeight) continue;
        if (el.closest(names.map((n) => `.${n}`).join(','))) continue;
        const clips = cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis';
        if (clips && el.scrollWidth > el.clientWidth + 1) out.push(`${view}: "${(el.textContent ?? '').trim().slice(0, 30)}" ${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').split(' ').join('.')} ${el.scrollWidth} > ${el.clientWidth}`);
      }
      return out;
    },
    [view, NAMES] as const,
  );
}

for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  test(`the table's type: loaded from the build, and no label cut at ${w} × ${h}`, async ({ page }) => {
    test.setTimeout(300_000);
    const hosts = new Set<string>();
    page.on('request', (r) => {
      if (r.resourceType() === 'font') hosts.add(new URL(r.url()).host);
    });
    const bad: string[] = [];
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.waitForTimeout(2000);
    bad.push(...(await cut(page, 'title')));
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^Barlow\b/);

    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
    // The faces the map draws with are in: the names' condensed, the cities' and the numbers' Barlow.
    expect(await page.evaluate(() => document.fonts.check('800 32px "Barlow Condensed"') && document.fonts.check('700 12px Barlow'))).toBe(true);
    bad.push(...(await cut(page, 'the map')));
    const fra = NATIONS_1938.findIndex((n) => n.tag === 'FRA') + 1;
    await page.evaluate((id) => (window.__warsim!.hud.selected.value = id), fra);
    const panel = page.getByTestId('nation-panel');
    await expect(panel).toBeVisible();
    for (const tab of await panel.locator('.panel-tabs .tab').all()) {
      await tab.click();
      await page.waitForTimeout(300);
      bad.push(...(await cut(page, `nation: ${(await tab.textContent())?.trim()}`)));
    }
    await page.getByTestId('nation-close').click();
    for (const id of ['stats-btn', 'history-btn', 'relations-btn', 'settings-btn', 'editor-btn', 'god-btn', 'mapmode-btn']) {
      let b = page.getByTestId(id);
      if (!(await b.isVisible()) && (await page.getByTestId('more-btn').isVisible())) await page.getByTestId('more-btn').click();
      b = page.getByTestId(id);
      if (!(await b.isVisible())) continue;
      await b.click();
      await page.waitForTimeout(400);
      bad.push(...(await cut(page, id)));
      if (await b.isVisible()) await b.click({ timeout: 2000 }).catch(() => undefined);
      await page.keyboard.press('Escape');
    }
    expect([...hosts], 'fonts from the build alone').toEqual([new URL(page.url()).host]);
    expect(bad, 'labels cut').toEqual([]);
  });
}
