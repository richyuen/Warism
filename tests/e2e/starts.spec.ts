import { expect, test, type Page } from '@playwright/test';
import { NATIONS_1805 } from '../../src/sim/scenario1805';
import { NATIONS_1848 } from '../../src/sim/scenario1848';
import { NATIONS_1938 } from '../../src/sim/scenario1938';
import { STATE_FORMAT } from '../../src/shared/saveFormat';
import { SCENARIO_GEOMETRY, WORLDS, type WorldId } from '../../src/shared/scenarios';
import { SUGGESTED } from '../../src/shared/suggested';

// ROADMAP R278, R551 (ADR-1211, ADR-1444): the title's cards, one a world, the newest first, each watched or played in one click, a random world and
// a battle under them; the whole form behind "Advanced".

/** What a world's card calls its parts. */
const part = (world: WorldId, x: string): string => (world === '1938' ? `start-${x}` : `europe${world}-${x}`);
/** Watch and Play of each world. */
const GOES = WORLDS.flatMap((w) => [part(w, 'watch-go'), part(w, 'play-go')]);

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}

test('a first visit has a card a world, the newest first, and no option; Advanced has the form, its list by the same names in the same order, and is kept', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/');
  for (const go of GOES) await expect(page.getByTestId(go)).toBeInViewport({ ratio: 1 });
  const cards = await page.getByTestId('start-cards').locator('> section h2').allTextContents();
  expect(cards).toEqual(['World in 1938', 'Europe in 1848', 'Europe in 1805', 'Random world', 'Single battle']);
  for (const form of ['settings-seed', 'opt-gold', 'title-scenario-1938', 'title-scenario-file']) await expect(page.getByTestId(form)).toHaveCount(0);
  await page.screenshot({ path: test.info().outputPath('starts.png') });
  await page.getByTestId('title-advanced').click();
  for (const form of ['settings-seed', 'opt-gold', 'title-scenario-1938', 'title-mode-replay']) await expect(page.getByTestId(form)).toBeVisible();
  await expect(page.getByTestId('start-cards')).toHaveCount(0);
  expect(await page.locator('.title-scenario .title-scenario-name').allTextContents()).toEqual(cards.slice(0, 4));
  await page.reload();
  await expect(page.getByTestId('settings-seed')).toBeVisible();
  await page.getByTestId('title-advanced').click();
  await page.reload();
  await expect(page.getByTestId('start-cards')).toBeVisible();
});

test('1440 × 900: the three worlds side by side and whole in view, the newest on the left', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const at = await Promise.all(WORLDS.map(async (w) => (await page.getByTestId(`start-world${w}`).boundingBox())!));
  for (const [i, b] of at.entries()) {
    expect(b.y + b.height, WORLDS[i]).toBeLessThanOrEqual(900);
    expect(b.y, WORLDS[i]).toBe(at[0]!.y);
    if (i > 0) expect(b.x, WORLDS[i]).toBeGreaterThanOrEqual(at[i - 1]!.x + at[i - 1]!.width);
  }
});

// Each of the eight buttons, by the address it opens (the page itself is not opened).
test('each button opens its game', async ({ page }) => {
  let opened = '';
  await page.route((u) => u.search !== '' || u.pathname.endsWith('diorama.html'), (r) => {
    if (!r.request().isNavigationRequest()) return r.continue();
    opened = r.request().url();
    return r.fulfill({ contentType: 'text/html', body: '<title>opened</title>' });
  });
  // The years of this site's replay: a build of a checkout may have none.
  await page.route('**/data/scenarios/1938h/start/years.json', (r) => r.fulfill({ json: { format: STATE_FORMAT, seed: 1938, years: [1938, 1940, 1960].map((year) => ({ year, tick: 0, hash: 0 })) } }));
  const random = { seed: 'random' };
  const land = 'infantry_div*2+panzer_div';
  for (const [go, want, first] of [
    ['start-watch-go', { scenario: '1938h', seed: '1938', paused: '0', watch: '1', after: 'random', year: '1940', mode: 'replay' }],
    ['start-watch-go', { scenario: '1938h', seed: '1938', paused: '0', watch: '1', after: 'random' }, ['start-watch-year', '1938']],
    ['start-watch-go', { scenario: '1938h', seed: '1938', paused: '0', watch: '1', after: 'random', year: '1960', mode: 'replay' }, ['start-watch-year', '1960']],
    ['start-play-go', { scenario: '1938', ...random, paused: '1', play: 'GER', heroes: 'on' }],
    ['europe1848-watch-go', { scenario: '1848', ...random, paused: '0', watch: '1', heroes: 'on' }],
    ['europe1848-play-go', { scenario: '1848', ...random, paused: '1', play: 'HAB', heroes: 'on' }],
    ['europe1805-watch-go', { scenario: '1805', ...random, paused: '0', watch: '1', heroes: 'on' }],
    ['europe1805-play-go', { scenario: '1805', ...random, paused: '1', play: 'FRA', heroes: 'on' }],
    ['start-random-go', { scenario: 'random', ...random, paused: '0', watch: '1', nations: '60' }],
    ['title-battle-start', { west: 'FRA', east: 'GER', map: 'meadow', battle: 'meeting', forces: `${land}:${land}` }],
  ] as [string, Record<string, string>, [string, string]?][]) {
    await page.goto('/');
    if (first) await page.getByTestId(first[0]).selectOption(first[1]);
    // The year first chosen is the site's to give (R68c): read once the page is up.
    else if (go === 'start-watch-go') await expect(page.getByTestId('start-watch-year')).toHaveValue('1940');
    await page.getByTestId(go).click();
    await expect(page, go).toHaveTitle('opened');
    const u = new URL(opened);
    expect(u.pathname, go).toBe(go === 'title-battle-start' ? '/diorama.html' : '/');
    const got = Object.fromEntries(u.searchParams);
    for (const k of ['seed', 'after']) if (want[k] === 'random') expect(Number(got[k]), `${go}: ${k}`).toBeGreaterThan(0);
    expect(got, go).toEqual(Object.fromEntries(Object.entries(want).map(([k, v]) => [k, v === 'random' ? got[k] : v])));
  }
});

// ROADMAP R551: the map of the year chosen to watch from, until a nation is chosen, whose game begins on the first day.
test("1938's map is that of the year chosen to watch, and the first day's again as a nation is", async ({ page }) => {
  await page.route('**/data/scenarios/1938h/start/years.json', (r) => r.fulfill({ json: { format: STATE_FORMAT, seed: 1938, years: [1938, 1940, 1960].map((year) => ({ year, tick: 0, hash: 0 })) } }));
  await page.route('**/data/scenarios/1938h/start/1960.png', (r) => r.fulfill({ path: 'public/data/scenarios/random/preview.png', contentType: 'image/png' }));
  await page.route('**/data/scenarios/1938h/start/1940.png', (r) => r.fulfill({ status: 404, body: 'no' }));
  await page.goto('/');
  const map = page.getByTestId('start-world1938').locator('.start-map');
  const tag = page.getByTestId('start-map-year');
  const drawn = (): Promise<string> => map.evaluate(async (m) => (await (m as HTMLImageElement).decode(), (m as HTMLImageElement).currentSrc.replace(/^.*scenarios\//, '').replace(/\?.*$/, '')));
  await expect(page.getByTestId('start-watch-year')).toHaveValue('1940');
  expect(await drawn()).toBe('1938/preview.png');
  await expect(tag).toHaveCount(0);
  await page.getByTestId('start-watch-year').selectOption('1960');
  await expect(tag).toHaveText('1960');
  await expect.poll(drawn).toBe('1938h/start/1960.png');
  await page.getByTestId('start-nation-POL').click();
  await expect(tag).toHaveCount(0);
  await expect.poll(drawn).toBe('1938/preview.png');
  await expect(page.getByTestId('start-watch-year')).toHaveValue('1960');
  // A year whose map this site has not: the world's own, and no picture broken.
  await page.getByTestId('start-watch-year').selectOption('1940');
  await expect.poll(() => drawn().catch(() => 'broken')).toBe('1938/preview.png');
  await page.getByTestId('start-watch-year').selectOption('1938');
  await expect(tag).toHaveCount(0);
});

for (const [w, h] of [[393, 852], [852, 393]] as const) {
  test(`${w} × ${h}: no card cut off, each button 28 px or more`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    expect(await page.evaluate(() => document.querySelector('[data-testid=title-screen]')!.scrollWidth <= window.innerWidth)).toBe(true);
    for (const go of [...GOES, ...WORLDS.flatMap((x) => SUGGESTED[x].nations.map((s) => part(x, `nation-${s.tag}`))), 'start-random-go', 'title-battle-start', 'title-advanced']) {
      const b = (await page.getByTestId(go).boundingBox())!;
      expect(b.height, go).toBeGreaterThanOrEqual(28);
      expect(b.x, go).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, go).toBeLessThanOrEqual(w);
    }
    await page.screenshot({ path: test.info().outputPath(`starts-${w}.png`), fullPage: true });
    await page.getByTestId('start-random-go').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('start-random-go')).toBeInViewport({ ratio: 1 });
  });
}

test('Watch runs the replay with the director on, whatever the last game was left as; its cue has its own words', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => localStorage.setItem('warsim.paused', '1'));
  await page.goto('/');
  await page.getByTestId('start-watch-year').selectOption('1938');
  await Promise.all([page.waitForURL(/scenario=1938h/), page.getByTestId('start-watch-go').click()]);
  await ready(page);
  // First: the cue goes by itself after 30 s, which the waits below may take under load (R480).
  await expect(page.getByTestId('first-cue')).toContainText('camera follows the wars');
  await page.getByTestId('first-cue-close').click();
  await expect(page.getByTestId('director-btn')).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  const t0 = await page.evaluate(() => window.__warsim!.hud.tick.value);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.tick.value), { timeout: 30_000 }).toBeGreaterThan(t0 + 24);
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(false);
  // Once.
  await page.goto('/');
  await page.getByTestId('start-watch-year').selectOption('1938');
  await Promise.all([page.waitForURL(/scenario=1938h/), page.getByTestId('start-watch-go').click()]);
  await ready(page);
  await expect(page.getByTestId('first-cue')).toHaveCount(0);
});

test('Roll a world runs a random world with the director on', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/');
  await Promise.all([page.waitForURL(/scenario=random/), page.getByTestId('start-random-go').click()]);
  expect(page.url()).toContain('nations=60');
  await ready(page);
  await expect(page.getByTestId('director-btn')).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(false);
});

// ROADMAP R329 (critic run 96, R96-N1): on a phone held sideways Play's first cue was drawn under the nation panel
// (the two at one level, the panel later in the page): its lines hidden, "Got it" in part. At each touch size the
// cue's lines and its button are what the page has on top, and a tap on Got it closes it.
for (const [w, h] of [[852, 393], [734, 343], [393, 852], [393, 659]] as const) {
  test.describe(`${w} × ${h}, touch`, () => {
    test.use({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
    test("Play's first cue is above the nation panel, its lines and its button whole (R329)", async ({ page }) => {
      test.setTimeout(150_000);
      await page.goto('/');
      await page.getByTestId('start-nation-other').selectOption('BRA');
      await Promise.all([page.waitForURL(/scenario=1938&/), page.getByTestId('start-play-go').tap()]);
      await ready(page);
      await expect(page.getByTestId('nation-panel')).toBeVisible();
      const cue = page.getByTestId('first-cue');
      await expect(cue).toContainText('This nation is yours');
      // Opaque: the panel's figures do not read through it (ROADMAP R385; critic run 100, R100-N2).
      expect(await cue.evaluate((el) => getComputedStyle(el).backgroundColor)).toMatch(/^rgb\(/);
      const hidden = await page.evaluate(() => {
        const c = document.querySelector('[data-testid="first-cue"]')!;
        const parts = [...c.querySelectorAll('li'), c.querySelector('[data-testid="first-cue-close"]')!];
        // The cue lets the pointer through but for its button: for this reading alone, it takes it, so that what is
        // drawn on top at a point is what the page names there.
        const take = document.createElement('style');
        take.textContent = '.first-cue, .first-cue * { pointer-events: auto !important; }';
        document.head.append(take);
        const out: string[] = [];
        for (const el of parts) {
          const r = el.getBoundingClientRect();
          for (const [x, y] of [[r.left + 4, r.top + r.height / 2], [r.left + r.width / 2, r.top + r.height / 2], [r.right - 4, r.top + r.height / 2]]) {
            const t = document.elementFromPoint(x!, y!);
            if (!t || !c.contains(t)) out.push(`${(el.textContent ?? '').slice(0, 24)} at ${Math.round(x!)},${Math.round(y!)}: ${t?.closest('[data-testid]')?.getAttribute('data-testid') ?? t?.className ?? 'nothing'}`);
          }
          if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) out.push(`${(el.textContent ?? '').slice(0, 24)}: off the view`);
        }
        take.remove();
        return out;
      });
      await page.screenshot({ path: test.info().outputPath(`cue-${w}x${h}.png`) });
      expect(hidden).toEqual([]);
      // The Actions tab the cue names is clear of it and on top, and takes a tap with the cue up (ROADMAP R367).
      const tab = page.getByTestId('tab-actions');
      const [cb, tb] = [(await cue.boundingBox())!, (await tab.boundingBox())!];
      const apart = cb.x + cb.width <= tb.x || tb.x + tb.width <= cb.x || cb.y + cb.height <= tb.y || tb.y + tb.height <= cb.y;
      expect(apart, `the cue ${JSON.stringify(cb)} and the Actions tab ${JSON.stringify(tb)}`).toBe(true);
      await tab.tap();
      await expect(tab).toHaveClass(/active/);
      await expect(cue).toBeVisible();
      await page.getByTestId('first-cue-close').tap();
      await expect(cue).toHaveCount(0);
    });
  });
}

for (const [how, tag] of [['suggested', 'POL'], ['another', 'BRA']] as const) {
  test(`Play opens paused, the ${how} nation taken, its panel open and its capital in view; Continue does not take it again`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.goto('/');
    if (how === 'suggested') await page.getByTestId(`start-nation-${tag}`).click();
    else await page.getByTestId('start-nation-other').selectOption(tag);
    await Promise.all([page.waitForURL(/scenario=1938&/), page.getByTestId('start-play-go').click()]);
    await ready(page);
    const n = id(tag);
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player), { timeout: 20_000 }).toBe(n);
    await expect(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(n));
    await expect.poll(() => page.evaluate((k) => {
      const v = window.__warsim!.view!;
      const c = v.capitalOf(k);
      return c !== null && !v.controller.animating && v.inView(c[0], c[1], 0) && v.metresPerPx < 3000;
    }, n), { timeout: 20_000 }).toBe(true);
    expect(await page.evaluate(() => [window.__warsim!.hud.paused.value, window.__warsim!.hud.tick.value])).toEqual([true, 0]);
    await expect(page.getByTestId('first-cue')).toContainText('This nation is yours');
    await page.screenshot({ path: test.info().outputPath('play.png') });
    if (how === 'another') return;
    // Released, saved and continued: the game is as it was left.
    await page.evaluate(async () => {
      window.__warsim!.player!.release();
      await window.__warsim!.sim.step(24);
      await window.__warsim!.autosave.saveNow();
    });
    await page.goto('/');
    await Promise.all([page.waitForURL(/continue=1/), page.getByTestId('title-continue').click()]);
    await ready(page);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => window.__warsim!.hud.stats.value?.player)).toBe(0);
  });
}

// ROADMAP R525 (ADR-1415), R537, R551: each world has a card of its own.
for (const [id, name, all, first] of [['1938', 'World in 1938', NATIONS_1938, 'Germany'], ['1848', 'Europe in 1848', NATIONS_1848, 'Austrian Empire'], ['1805', 'Europe in 1805', NATIONS_1805, 'France']] as const) {
  test(`${id} has its card: six nations to lead, each with its ball and its word, and every other state of its day`, async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 1300 });
    await page.goto('/');
    const of = (x: string) => page.getByTestId(part(id, x));
    const { nations: suggested, first: tag } = SUGGESTED[id];
    await expect(page.getByTestId(`start-world${id}`)).toContainText(name);
    await expect(of(`nation-${tag}`)).toHaveAttribute('aria-checked', 'true');
    await expect(of('play-go')).toHaveText(`Play ${first}`);
    const said = new Set<string>();
    for (const s of suggested) {
      await of(`nation-${s.tag}`).click();
      await expect(of(`nation-${s.tag}`)).toHaveAttribute('aria-checked', 'true');
      expect(await of(`ball-${s.tag}`).evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBeGreaterThan(60);
      said.add((await of('nation-why').textContent())!);
    }
    expect(said.size).toBe(suggested.length);
    expect([...said].filter((x) => x === '' || x.includes('start.why'))).toEqual([]);
    // The other cards keep their own choice.
    for (const other of WORLDS.filter((x) => x !== id)) await expect(page.getByTestId(part(other, `nation-${SUGGESTED[other].first}`))).toHaveAttribute('aria-checked', 'true');
    const others = await of('nation-other').locator('option').evaluateAll((l) => l.map((o) => (o as HTMLOptionElement).value).filter((v) => v !== ''));
    expect(others.sort()).toEqual(all.filter((n) => n.alive !== false && !suggested.some((s) => s.tag === n.tag)).map((n) => n.tag).sort());
    await of('nation-other').selectOption('SWI');
    await expect(of('play-go')).toHaveText('Play Switzerland');
    await expect(of('nation-why')).toContainText(id);
  });
}

test("Play on 1805's card opens paused, France taken and Paris in view; its line wears the bicorne (R537)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/');
  await Promise.all([page.waitForURL(/scenario=1805&/), page.getByTestId('europe1805-play-go').click()]);
  await ready(page);
  const n = NATIONS_1805.findIndex((x) => x.tag === SUGGESTED['1805'].first) + 1;
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player), { timeout: 20_000 }).toBe(n);
  await expect.poll(() => page.evaluate((k) => {
    const v = window.__warsim!.view!;
    const c = v.capitalOf(k);
    return c !== null && !v.controller.animating && v.inView(c[0], c[1], 0) && v.metresPerPx < 3000;
  }, n), { timeout: 20_000 }).toBe(true);
  expect(await page.evaluate(() => [window.__warsim!.hud.paused.value, window.__warsim!.hud.tick.value])).toEqual([true, 0]);
  await expect(page.getByTestId('date-label')).toContainText('1805');
  await page.getByTestId('first-cue-close').click();
  await page.getByTestId('tab-build').click();
  const pictures = (): Promise<(string | undefined)[]> => page.getByTestId('build-grid').locator('.build-tile').evaluateAll((l) => l.map((x) => x.querySelector<HTMLElement>('[data-icon]')?.dataset.icon));
  await expect.poll(pictures).toEqual(['bicorne', 'bicorne', 'bicorne', 'shako', 'feltHat', 'cavalry', 'mountain']);
  await page.getByTestId('build-kind-sea').click();
  expect(await pictures()).toEqual(['lineShip', 'frigate', 'troopship']);
});

test("Watch on 1848's card runs Europe with the director on, whatever the last game was left as (R525)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => localStorage.setItem('warsim.paused', '1'));
  await page.goto('/');
  await Promise.all([page.waitForURL(/scenario=1848&/), page.getByTestId('europe1848-watch-go').click()]);
  await ready(page);
  await expect(page.getByTestId('first-cue')).toContainText('camera follows the wars');
  await page.getByTestId('first-cue-close').click();
  await expect(page.getByTestId('director-btn')).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  const t0 = await page.evaluate(() => window.__warsim!.hud.tick.value);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.tick.value), { timeout: 30_000 }).toBeGreaterThan(t0 + 24);
  await expect(page.getByTestId('date-label')).toContainText('1848');
});

test("Play on 1848's card opens paused, Austria taken and Vienna in view; saved, the title offers it and Continue opens it as it was (R525)", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await Promise.all([page.waitForURL(/scenario=1848&/), page.getByTestId('europe1848-play-go').click()]);
  await ready(page);
  const n = NATIONS_1848.findIndex((x) => x.tag === SUGGESTED['1848'].first) + 1;
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player), { timeout: 20_000 }).toBe(n);
  await expect(page.getByTestId('nation-panel')).toHaveAttribute('data-nation', String(n));
  await expect.poll(() => page.evaluate((k) => {
    const v = window.__warsim!.view!;
    const c = v.capitalOf(k);
    return c !== null && !v.controller.animating && v.inView(c[0], c[1], 0) && v.metresPerPx < 3000;
  }, n), { timeout: 20_000 }).toBe(true);
  expect(await page.evaluate(() => [window.__warsim!.hud.paused.value, window.__warsim!.hud.tick.value])).toEqual([true, 0]);
  await expect(page.getByTestId('first-cue')).toContainText('This nation is yours');
  const left = await page.evaluate(async () => {
    const hash = await window.__warsim!.sim.step(24 * 20);
    await window.__warsim!.autosave.saveNow();
    return hash;
  });
  await page.goto('/');
  await expect(page.getByTestId('title-save')).toContainText('Europe in 1848');
  await expect(page.getByTestId('title-save-date')).toHaveText('21 January 1848');
  await Promise.all([page.waitForURL(/continue=1/), page.getByTestId('title-continue').click()]);
  await ready(page);
  await page.waitForFunction(() => window.__warsim!.hud.tick.value === 24 * 20, null, { timeout: 60_000 });
  expect(await page.evaluate(() => window.__warsim!.sim.hash())).toEqual(left);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player), { timeout: 20_000 }).toBe(n);
});

// ROADMAP R532: 1848 has a map of its own, and its games were on the globe before.
test('a game of 1848 kept on the globe goes on there, from the title and from a tab left open; a new one is on the map of Europe', async ({ page }) => {
  test.setTimeout(240_000);
  const map = (): Promise<{ w: number; wrapX: boolean; hash: unknown }> =>
    page.evaluate(async () => {
      const { w, wrapX } = window.__warsim!.view!.geo;
      return { w, wrapX, hash: await window.__warsim!.sim.hash() };
    });
  const resumed = (): Promise<unknown> => page.waitForFunction(() => window.__warsim!.hud.tick.value === 24 * 20, null, { timeout: 60_000 });
  await page.goto('/?scenario=1848&seed=5&paused=1&size=GS');
  await ready(page);
  await page.evaluate(async () => {
    await window.__warsim!.sim.step(24 * 20);
    await window.__warsim!.autosave.saveNow();
  });
  const left = await map();
  expect(left).toMatchObject({ w: 1024, wrapX: true });
  // The record as the version before wrote it: the size by the globe's own name, and no word of the map.
  await page.goto('/');
  await expect(page.getByTestId('title-save')).toContainText('Europe in 1848');
  await page.evaluate(
    () =>
      new Promise<void>((done, fail) => {
        const open = indexedDB.open('warsim');
        open.onerror = () => fail(open.error!);
        open.onsuccess = () => {
          const saves = open.result.transaction('saves', 'readwrite').objectStore('saves');
          const get = saves.get('autosave');
          get.onsuccess = () => {
            const { map, options, ...rec } = get.result as { map: string; options: { size: string } };
            if (map !== 'earth' || options.size !== 'GS') return fail(new Error(`kept as ${map} ${options.size}`));
            const put = saves.put({ ...rec, options: { ...options, size: 'S' } });
            put.onsuccess = () => (open.result.close(), done());
          };
        };
      }),
  );
  await page.reload();
  await expect(page.getByTestId('title-save-date')).toHaveText('21 January 1848');
  await Promise.all([page.waitForURL(/size=GS.*continue=1/), page.getByTestId('title-continue').click()]);
  await ready(page);
  await resumed();
  expect(await map()).toEqual(left);
  // The address of then said nothing of the globe.
  await page.goto('/?scenario=1848&seed=5&paused=1&size=S&continue=1');
  await page.waitForURL(/size=GS.*continue=1/);
  await ready(page);
  await resumed();
  expect(await map()).toEqual(left);

  await page.goto('/?scenario=1848&seed=5&paused=1');
  await ready(page);
  expect(await map()).toMatchObject({ w: SCENARIO_GEOMETRY['1848'].w, wrapX: false });
});
