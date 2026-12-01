import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R62j1 (ADR-946): while the historical track runs, a line under the date names its next event and its date;
// its events are told in the ticker by their historical names; the first intervention ends it and the line goes.
// Screenshots at world zoom on a phone's and a desktop's sizes.

/** Steps the sim to `tick` and waits for the view's snapshot and the stats of that hour or after. */
async function stepTo(page: Page, tick: number): Promise<void> {
  await page.evaluate(async (tick) => {
    const { sim, view, hud } = window.__warsim!;
    const now = (await sim.step(0)).tick;
    const t = (await sim.step(Math.max(0, tick - now))).tick;
    await new Promise<void>((done) => {
      const wait = (): void => (view!.lastTick >= t && (hud.stats.value?.tick ?? -1) >= t ? done() : void setTimeout(wait, 20));
      wait();
    });
  }, tick);
}

const SIZES = [
  { name: 'desktop', width: 1400, height: 800 },
  { name: 'phone', width: 390, height: 844 },
];

for (const size of SIZES) {
  test(`the track's next event under the date, its events in the ticker, gone at the intervention (${size.name})`, async ({ page }, info) => {
    test.setTimeout(300_000);
    await page.setViewportSize({ width: size.width, height: size.height });
    const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R62j') : info.outputPath();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/?scenario=1938h&paused=1&after=7');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    // Past the first hour's events: the next named one is the Anschluss, on 12 March 1938.
    await stepTo(page, 2);
    const line = page.getByTestId('track-next');
    await expect(line).toContainText('The Anschluss');
    // On a phone the date is short (R70b: "12 Mar 1938: The Anschluss", on two rows), the line whole and ≥ 11 px.
    await expect(line).toContainText(size.name === 'phone' ? '12 Mar 1938' : '12 March 1938');
    const fit = await line.evaluate((e) => ({ whole: e.scrollWidth <= e.clientWidth && e.scrollHeight <= e.clientHeight, px: parseFloat(getComputedStyle(e).fontSize) }));
    expect(fit.whole).toBe(true);
    if (size.name === 'phone') expect(fit.px).toBeGreaterThanOrEqual(11);
    // R74h (critic run 65: "Next, 1 January 1960: Cameroon ind…" at 1600 × 900): on a desktop the line holds the
    // critic's note and a long one whole, and the bar stays one row inside the screen. Set by hand (the layout's), the
    // line's own text node put back after.
    if (size.name === 'desktop') {
      const long = await line.evaluate((e) => {
        const was = [...e.childNodes];
        // The plate the line is in: the clock at the top's middle on a desk (ROADMAP R94c), the bar on a phone.
        const bar = e.closest('.topclock, footer')!;
        const h = bar.getBoundingClientRect().height;
        const out = ['Next, 1 January 1960: Cameroon independent', 'Next, 6 June 1944: D-Day: the British and Canadians at Gold, Juno and Sword'].map((s) => {
          e.textContent = s;
          const r = bar.getBoundingClientRect();
          return e.scrollWidth <= e.clientWidth && r.height === h && r.left >= 0 && r.right <= innerWidth;
        });
        e.replaceChildren(...was);
        return out;
      });
      expect(long).toEqual([true, true]);
    }
    // An event the game tells no other way is told by its name (R62j1): Japan's occupation on the first day.
    await expect(page.getByTestId('ticker')).toContainText('Shanghai and Nanjing');
    await page.screenshot({ path: path.join(out, `track-next-${size.name}.png`) });
    // A day after it: the ticker tells it by its name, and the line names the next.
    await stepTo(page, (31 + 28 + 12) * 24 + 2);
    // An annexation is told by the game's own row, its name only in the line before it (R64b: one row an event).
    await expect(page.getByTestId('ticker')).toContainText('Austria was annexed by Germany');
    await expect(page.getByTestId('ticker')).not.toContainText('The Anschluss');

    await expect(line).not.toContainText('The Anschluss');
    await page.screenshot({ path: path.join(out, `track-event-${size.name}.png`) });
    // The first intervention ends the track: the line goes.
    const tick = await page.evaluate(() => window.__warsim!.hud.stats.value!.tick);
    await page.evaluate(() => window.__warsim!.hud.command({ kind: 'setGold', nation: 1, value: 1000 }));
    await stepTo(page, tick + 2);
    await expect(line).toHaveCount(0);
    await page.screenshot({ path: path.join(out, `track-ended-${size.name}.png`) });
    expect(errors).toEqual([]);
  });
}

// ROADMAP R64a (critic run 62, R62-N1): while the track runs, the form, Take control, the God Mode bar and the editor
// say that an act ends the replay; taking a nation ends it, told in the ticker; the warnings go with it.
test('what ends the replay is said before; the end is told in the ticker', async ({ page }, info) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R64') : info.outputPath();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('warsim.titleAdvanced', '1'));
  await page.goto('/');
  await page.getByTestId('title-mode-replay').click();
  await expect(page.getByTestId('settings-fixed')).toContainText(/ends the replay/i);
  await page.goto('/?scenario=1938h&paused=1&after=7');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await stepTo(page, 30);
  await page.getByTestId('god-btn').click();
  await expect(page.getByTestId('god-ends-track')).toContainText(/ends the replay/i);
  await page.screenshot({ path: path.join(out, 'god-ends-track.png') });
  await page.getByTestId('god-btn').click();
  await page.getByTestId('editor-btn').click();
  await expect(page.getByTestId('editor-ends-track')).toContainText(/ends the replay/i);
  await page.getByTestId('editor-close').click();
  const ger = await page.evaluate(() => window.__warsim!.hud.stats.value!.nations.find((n) => n.name === 'nation.GER')?.id ?? 0);
  expect(ger).toBeGreaterThan(0);
  await page.evaluate((n) => window.__warsim!.view!.select(n), ger);
  await expect(page.getByTestId('take-ends-track')).toContainText(/ends the replay/i);
  await page.screenshot({ path: path.join(out, 'take-ends-track.png') });
  // R65b (critic run 63, R63-N2): the God tab says it at its head, in view with the tab's controls.
  await page.getByTestId('god-btn').click();
  await page.getByTestId('tab-god').click();
  await expect(page.getByTestId('god-tab-ends-track')).toContainText(/God Mode act ends the replay/i);
  await expect(page.getByTestId('god-tab-ends-track')).toBeInViewport();
  await expect(page.getByTestId('god-ends-track')).toContainText(/God Mode act ends the replay/i);
  await page.screenshot({ path: path.join(out, 'god-tab-ends-track.png') });
  await page.getByTestId('take-control').click();
  await stepTo(page, 32);
  await expect(page.getByTestId('ticker')).toContainText('ended at your first intervention');
  await expect(page.getByTestId('track-next')).toHaveCount(0);
  await expect(page.getByTestId('take-ends-track')).toHaveCount(0);
  await expect(page.getByTestId('god-tab-ends-track')).toHaveCount(0);
  await expect(page.getByTestId('god-ends-track')).toHaveCount(0);
  await page.screenshot({ path: path.join(out, 'ended-in-ticker.png') });
  expect(errors).toEqual([]);
});

// ROADMAP R64f (critic run 62, R62-N6): at Max the "Next" line never names an event dated before the date beside it
// (the stats come once a second, the date every frame; before, 14 of 60 samples were past, by up to 28 days).
// ROADMAP R65a: and it is there, moving on to the next event at its hour.
test('at Max the "Next" line names no event already past, and is there', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938h&paused=1&after=7');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  const samples = await page.evaluate(async () => {
    const { hud } = window.__warsim!;
    hud.setSpeedLevel(99);
    if (hud.paused.value) hud.togglePause();
    const out: { date: string; next: string }[] = [];
    await new Promise<void>((done) => {
      const id = setInterval(() => {
        const label = document.querySelector('[data-testid=date-label]');
        const next = document.querySelector('[data-testid=track-next]');
        if (label) out.push({ date: (label.firstElementChild as HTMLElement | null)?.innerText ?? '', next: (next as HTMLElement | null)?.innerText ?? '' });
        if (out.length >= 200) {
          clearInterval(id);
          done();
        }
      }, 100);
    });
    if (!hud.paused.value) hud.togglePause();
    return out;
  });
  const day = (s: string): number => Date.parse(`${s.replace(/ ·.*$/, '').trim()} UTC`);
  const withNext = samples.filter((s) => s.next !== '');
  // R65a (critic run 63, R63-N1): the line is there while the track runs, not blank from each event's hour to the next
  // stats (before, 24.5 % of the critic's samples at Max were blank).
  expect(withNext.length / samples.length).toBeGreaterThanOrEqual(0.95);
  // A year and more at Max: the line moved on through several events.
  expect(new Set(withNext.map((s) => s.next)).size).toBeGreaterThan(3);
  for (const s of withNext) {
    const m = /^Next, (.+?): /.exec(s.next);
    expect(m, s.next).not.toBeNull();
    expect(day(m![1]!), `${s.date} · ${s.next}`).toBeGreaterThanOrEqual(day(s.date));
  }
});

// ROADMAP R86d (critic run 71, R71-N4): at 390 × 844 with a nation chosen and God Mode on, the same four-line note stood
// three times on one screen (Take control, the God tab, the map tools). The wars' sentence once, in the map tools; the
// others say only that the act ends the replay.
test('on a phone the note on the wars an end leaves stands once', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=1938h&paused=1&after=7');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await stepTo(page, 30);
  const ger = await page.evaluate(() => window.__warsim!.hud.stats.value!.nations.find((n) => n.name === 'nation.GER')?.id ?? 0);
  await page.evaluate((n) => window.__warsim!.view!.select(n), ger);
  // God Mode off: Take control's note says it whole.
  await expect(page.getByTestId('take-ends-track')).toContainText('white peace');
  await page.getByTestId('god-btn').click();
  await page.getByTestId('tab-god').click();
  await expect(page.getByTestId('god-tab-ends-track')).toHaveText('Any God Mode act ends the replay of history.');
  await expect(page.getByTestId('take-ends-track')).toHaveText('Ends the replay of history: the world then goes its own way.');
  await expect(page.getByTestId('god-ends-track')).toContainText('except a war it holds beyond 1991, which ends in a white peace');
  await expect(page.getByText(/white peace/)).toHaveCount(1);
  await page.screenshot({ path: test.info().outputPath('phone-notes.png') });
  expect(errors).toEqual([]);
});
