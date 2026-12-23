import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { MAP_MODES } from '../../src/shared/mapModes';

// ROADMAP R475 (the war-room table polished): what the mockup the user accepted has and the game had not
// (docs/design/war-room/game-desk.png): the nation's name heads its dossier, its × and its tabs are tabs of paper, "Take
// control" and the speed are gold, and the desk's key is named as one. R483: on a phone on its side the date and Settings stand on
// one row of the bar whatever the map's mode is called.

async function game(page: Page, w: number, h: number): Promise<void> {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}

/** Is it gold: a yellow well over grey? By the fill's own colour, or its shades' middle. */
const GOLD = (fill: string): boolean => {
  const c = [...fill.matchAll(/rgba?\((\d+), (\d+), (\d+)/g)].map((m) => [Number(m[1]), Number(m[2]), Number(m[3])] as const);
  const [r, g, b] = [0, 1, 2].map((k) => c.reduce((s, p) => s + p[k]!, 0) / c.length) as [number, number, number];
  return r > 200 && g > 150 && b < 120;
};

/** The longest names a nation has in the game: all come after 1938. */
const LONG = ['Turkish Republic of Northern Cyprus', 'Saint Vincent and the Grenadines', "People's Republic of the Congo", 'Revolutionary United Front', 'Eritrean Liberation Front'];

interface Head {
  text: string;
  /** Its letters' size, the lines it takes, what is left before the ×, and the head's height. */
  px: number;
  lines: number;
  room: number;
  high: number;
}

/** The open panel's head, once it says `nation` and no other name than `not`. */
const headOf = (page: Page, nation: number, not = ''): Promise<Head> =>
  page.evaluate(
    async ([nation, not]) => {
      const panel = () => document.querySelector<HTMLElement>('[data-testid=nation-panel]');
      const name = () => panel()?.querySelector<HTMLElement>('[data-testid=nation-name]') ?? null;
      for (let k = 0; k < 300 && (panel()?.dataset['nation'] !== String(nation) || name()?.textContent?.trim() === not); k++) await new Promise((r) => requestAnimationFrame(r));
      const [p, n] = [panel()!, name()!];
      const range = document.createRange();
      range.selectNodeContents(n);
      const parts = [...range.getClientRects()].filter((q) => q.width > 1);
      return {
        text: n.textContent!.trim(),
        px: parseFloat(getComputedStyle(n).fontSize),
        lines: new Set(parts.map((q) => Math.round(q.top / 6))).size,
        room: p.querySelector('.panel-close')!.getBoundingClientRect().left - Math.max(...parts.map((q) => q.right)),
        // As laid out: each dossier lies turned its own way.
        high: p.querySelector<HTMLElement>('.panel-head')!.offsetHeight,
      };
    },
    [nation, not] as const,
  );

for (const [w, h] of [[1280, 800], [390, 844], [844, 390]] as const) {
  test(`${w} × ${h}: a nation's name heads its dossier, on one line and clear of the ×, whatever its length`, async ({ page }) => {
    await game(page, w, h);
    const living = await page.evaluate(async () => (await window.__warsim!.sim.inspect()).nations.filter((n) => n.living).map((n) => n.id));
    expect(living.length).toBeGreaterThan(90);
    const heads: Head[] = [];
    for (const id of living) {
      await page.evaluate((n) => window.__warsim!.hud.onSelectNation(n), id);
      heads.push(await headOf(page, id));
    }
    const short = heads.length;
    // The longest that come later, on the last one opened.
    for (const name of LONG) {
      const was = heads.at(-1)!.text;
      await page.evaluate(async ([n, to]) => {
        window.__warsim!.sim.command({ kind: 'renameNation', nation: n, name: to });
        await window.__warsim!.sim.step(1);
      }, [living.at(-1)!, name] as const);
      heads.push(await headOf(page, living.at(-1)!, was));
    }
    expect(heads.slice(short).map((q) => q.text)).toEqual(LONG);
    expect(heads.filter((q) => q.lines > 1).map((q) => q.text), 'names on two lines').toEqual([]);
    expect(heads.filter((q) => q.room < 2).map((q) => `${q.text}: ${q.room.toFixed(1)} px`), 'names at the ×').toEqual([]);
    // One height for all: a name does not push the panel down.
    expect(Math.max(...heads.map((q) => q.high)) - Math.min(...heads.map((q) => q.high)), 'the heads as high as each other').toBeLessThan(1);
    // A name that has the room is half as large again as the rows under it.
    const row = await page.locator('[data-testid=nation-panel] .panel-row').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize)).catch(() => 13);
    const of = (px: number): number => heads.filter((q) => Math.abs(q.px - px) < 0.6).length;
    console.log(`${w}: ${[...new Set(heads.map((q) => q.px))].map((px) => `${of(px)} names at ${px} px`).join(', ')}; the least room before the × ${Math.min(...heads.map((q) => q.room)).toFixed(1)} px`);
    expect(heads.filter((q) => q.text.length <= 15 && q.px < 1.4 * row).map((q) => `${q.text} ${q.px} px`), 'short names no larger than the rows').toEqual([]);
  });

  test(`${w} × ${h}: the × and the tabs are tabs of paper, "Take control" and the speed gold`, async ({ page }) => {
    await game(page, w, h);
    await page.evaluate(() => window.__warsim!.hud.onSelectNation(1));
    const panel = page.getByTestId('nation-panel');
    await expect(panel).toBeVisible();
    if (await panel.evaluate((e) => e.classList.contains('compact'))) await page.getByTestId('nation-name').click();
    await expect(page.getByTestId('take-control')).toBeVisible();
    const of = (sel: string) =>
      page.locator(sel).first().evaluate((e) => {
        const cs = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        return { fill: `${cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? '' : cs.backgroundColor} ${cs.backgroundImage === 'none' ? '' : cs.backgroundImage}`.trim(), edge: parseFloat(cs.borderTopWidth), left: r.left, right: r.right, top: r.top };
      });
    // The × is a tab of paper of its own; a phone's is drawn within the finger's 28 px. It stands clear of the sheet's line, which is
    // measured where the dossier does not lie turned, and of the button under it.
    const close = await panel.evaluate((p) => {
      const x = p.querySelector('.panel-close')!;
      const drawn = getComputedStyle(x);
      const inset = /, 0\)$/.test(drawn.borderTopColor) ? parseFloat(drawn.borderTopWidth) : 0;
      const [r, s, b] = [x, p, p.querySelector('.panel-control')!].map((e) => e.getBoundingClientRect()) as [DOMRect, DOMRect, DOMRect];
      const [l, t] = [p.clientLeft, p.clientTop];
      return { fill: drawn.backgroundColor !== 'rgba(0, 0, 0, 0)' || drawn.backgroundImage !== 'none', edge: /inset/.test(drawn.boxShadow), right: s.left + l + p.clientWidth - r.right + inset, top: r.top + inset - s.top - t, under: b.top - r.bottom + inset };
    });
    expect(close, 'the ×: a paper and an edge of its own').toMatchObject({ fill: true, edge: true });
    if (w < 1280) for (const k of ['right', 'top', 'under'] as const) expect(close[k], `the ×'s room, ${k}`).toBeGreaterThanOrEqual(3);
    expect(GOLD((await of('[data-testid=take-control]')).fill), 'Take control: gold').toBe(true);
    expect(GOLD((await of('[data-testid=speed-label]')).fill), 'the speed: gold').toBe(true);
    const [a, b] = [await of('.panel-tabs .tab:nth-child(1)'), await of('.panel-tabs .tab:nth-child(2)')];
    for (const [k, t] of [['Overview', a], ['Economy', b]] as const) {
      expect(t.edge, `${k}: an edge`).toBeGreaterThanOrEqual(1);
      expect(t.fill, `${k}: a paper of its own`).not.toBe('');
    }
    expect(a.fill, 'the one open told from the other').not.toBe(b.fill);
    expect(b.left - a.right, 'room between the tabs').toBeGreaterThanOrEqual(3);
    // Played, the nation is given up by a plain tab.
    await page.getByTestId('take-control').click();
    await expect(page.getByTestId('release-control')).toBeVisible();
    expect(GOLD((await of('[data-testid=release-control]')).fill), 'Release control: plain').toBe(false);
  });
}

test('the desk\'s key says that it is one, a phone\'s folded key its mode alone', async ({ page }) => {
  await game(page, 1280, 800);
  await expect(page.locator('.legend-title')).toContainText('Map key · Political');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByTestId('legend-toggle')).toHaveText(/^▸ Political$/);
});

for (const [w, h] of [[844, 390], [932, 430], [740, 360]] as const) {
  test(`${w} × ${h}: the date and Settings on one row of the bar in every map mode`, async ({ page }) => {
    await game(page, w, h);
    const rows: { mode: string; apart: number; after: number }[] = [];
    for (const mode of MAP_MODES) {
      await page.evaluate((m) => window.__warsim!.hud.setMapMode(m), mode);
      await expect(page.getByTestId('mapmode-btn')).toHaveAttribute('data-mode', mode);
      rows.push(
        await page.evaluate((mode) => {
          const [d, s] = ['date-label', 'settings-btn'].map((id) => document.querySelector(`[data-testid=${id}]`)!.getBoundingClientRect()) as [DOMRect, DOMRect];
          return { mode, apart: Math.abs(d.top + d.height / 2 - s.top - s.height / 2), after: s.left - d.right };
        }, mode),
      );
    }
    expect(rows.filter((r) => r.apart > 4).map((r) => r.mode), 'the date on another row than Settings').toEqual([]);
    expect(rows.filter((r) => r.after < 3).map((r) => r.mode), 'Settings after the date, clear of it').toEqual([]);
  });
}
