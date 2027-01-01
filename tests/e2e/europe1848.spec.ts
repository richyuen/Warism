import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { dateOfTick } from '../../src/shared/calendar';
import { MAP_MODES } from '../../src/shared/mapModes';
import { EventKind, FIRE_STRIDE } from '../../src/shared/events';
import { SCENARIO_GEOMETRY } from '../../src/shared/scenarios';
import { Frame, type UnitTypeLook, wornBy } from '../../src/shared/unitLooks';
import { contentOf } from '../../src/sim/content';
import { cellOf } from '../../src/sim/data/terrain';
import { RULES_1805, TEMPLATES_1805 } from '../../src/sim/scenario1805';
import { RULES_1848, TEMPLATES_1848 } from '../../src/sim/scenario1848';
import { Sim } from '../../src/sim/sim';
import { hatsIn } from '../../src/worker/hats';
import { loadAssets } from '../../tools/headless/assets';
import type { OldWorld } from '../helpers/europeFiles';
import { openMore } from './more';

// ROADMAP R522 (ADR-1412): 1848's page shows Europe alone, and nothing of aircraft, armour, submarines or the bomb.

const { w: W, h: H, part } = SCENARIO_GEOMETRY['1848'];
const PART = part!;
const PHONE = { hasTouch: true, isMobile: true };
const SCREENS = [
  { name: 'a desk', viewport: { width: 1400, height: 800 }, touch: false },
  { name: 'a phone upright', viewport: { width: 390, height: 844 }, touch: true },
  { name: 'a phone on its side', viewport: { width: 844, height: 390 }, touch: true },
];

/** Opens 1848, or 1805, paused on its first day, with the map and the statistics there. */
async function open(page: Page, more = '', scenario: OldWorld = '1848'): Promise<void> {
  await page.goto(`/?scenario=${scenario}&seed=1&paused=1${more}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}

/** The edges of what the view shows, west, north, east and south, in cells, and its scale. */
async function seen(page: Page): Promise<{ edges: [number, number, number, number]; scale: number }> {
  return page.evaluate(() => {
    const v = window.__warsim!.view!;
    const { cx, cy, scale } = v.camera;
    const box = document.querySelector('canvas')!.getBoundingClientRect();
    const [w, h] = [box.width / 2 / scale, box.height / 2 / scale];
    return { edges: [cx - w, cy - h, cx + w, cy + h] as [number, number, number, number], scale };
  });
}

/** Until the map has come to rest: no test judges how long that takes, and with eight games drawn at once it took over ten seconds (R540). */
const rest = (page: Page): Promise<unknown> => page.waitForFunction(() => !window.__warsim!.view!.controller.animating, null, { timeout: 40_000 });

/** Drags the map from the middle of the view by (dx, dy) px: with the mouse, or with one finger. */
async function drag(page: Page, dx: number, dy: number, touch: boolean): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const [x, y] = [width / 2, height / 2];
  if (touch) {
    await page.evaluate(({ x, y, dx, dy }) => {
      const el = document.querySelector('canvas')!;
      const put = (to: EventTarget, type: string, k: number): boolean => to.dispatchEvent(new PointerEvent(type, { pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: x + dx * k, clientY: y + dy * k, bubbles: true }));
      put(el, 'pointerdown', 0);
      for (let k = 1; k <= 8; k++) put(window, 'pointermove', k / 8);
      put(window, 'pointerup', 1);
    }, { x, y, dx, dy });
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  }
  await rest(page);
}

for (const s of SCREENS) {
  test.describe(s.name, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? PHONE : {}) });

    test('the camera keeps to Europe at the least and the greatest zoom', async ({ page }) => {
      test.setTimeout(180_000);
      await open(page);
      const within = async (where: string): Promise<[number, number, number, number]> => {
        const { edges: e } = await seen(page);
        expect(Math.min(e[0] - PART[0], e[1] - PART[1], PART[2] - e[2], PART[3] - e[3]), `cells beyond the edge ${where}`).toBeGreaterThan(-0.01);
        return e;
      };
      // It opens at the least zoom, with Paris, Palermo and Pest in the view.
      const { edges, scale: least } = await seen(page);
      await within('as it opens');
      for (const [lon, lat] of [[2.35, 48.86], [13.36, 38.12], [19.04, 47.5]] as const) {
        const [x, y] = cellOf(lon, lat, W, H);
        expect(Math.min(x - edges[0], y - edges[1], edges[2] - x, edges[3] - y), `${lon}, ${lat} in the view`).toBeGreaterThan(0);
      }
      const fits = [(edges[2] - edges[0]) / (PART[2] - PART[0]), (edges[3] - edges[1]) / (PART[3] - PART[1])];
      expect(Math.max(...fits), 'the share of it in the view, the longer way').toBeCloseTo(1, 2);
      // Its armies at peace are there or not: none half seen for good (R108's fade lies about Europe's widest view on a phone).
      const faint = await page.evaluate(() => {
        const v = window.__warsim!.view!;
        v.draw(performance.now() + 1e6);
        return [...v.counters.drawn, ...v.quietCounters.drawn].filter((d) => d.alpha > 0.01 && d.alpha < 0.99).length;
      });
      expect(faint).toBe(0);
      // Out of it no further, by the wheel or the key.
      await page.mouse.move(s.viewport.width / 2, s.viewport.height / 2);
      for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 600);
      await page.keyboard.press('KeyQ');
      await rest(page);
      expect((await seen(page)).scale).toBeCloseTo(least, 6);
      // To each edge, and not a step beyond it: at the least zoom and close to the ground.
      const far = 12_000;
      for (const k of [1, 2.5]) {
        await page.evaluate((v) => window.__warsim!.view!.controller.set(v), { cx: (PART[0] + PART[2]) / 2, cy: (PART[1] + PART[3]) / 2, scale: least * k });
        await drag(page, far, 0, s.touch);
        expect((await within(`to the west at ${k}`))[0]).toBeCloseTo(PART[0], 1);
        await drag(page, 0, far, s.touch);
        expect((await within(`to the north at ${k}`))[1]).toBeCloseTo(PART[1], 1);
        await drag(page, -far, 0, s.touch);
        expect((await within(`to the east at ${k}`))[2]).toBeCloseTo(PART[2], 1);
        await drag(page, 0, -far, s.touch);
        expect((await within(`to the south at ${k}`))[3]).toBeCloseTo(PART[3], 1);
      }
      // At the greatest zoom, beside each corner: a drag towards it stops at both edges.
      for (const [east, south] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        await page.evaluate((v) => window.__warsim!.view!.controller.set(v), { cx: PART[east ? 2 : 0], cy: PART[south ? 3 : 1], scale: 1e9 });
        const most = (await seen(page)).scale;
        expect(most / least).toBeGreaterThan(1000);
        await drag(page, east ? 300 : -300, south ? 200 : -200, s.touch);
        await within('away from a corner');
        await drag(page, east ? -900 : 900, south ? -900 : 900, s.touch);
        const e = await within('at a corner');
        expect(e[east ? 2 : 0]).toBeCloseTo(PART[east ? 2 : 0], 2);
        expect(e[south ? 3 : 1]).toBeCloseTo(PART[south ? 3 : 1], 2);
      }
    });
  });
}

/** What its time has not got, in any words of the page. */
const NOT_OF_ITS_TIME = /\b(air|air[- ]?(craft|field|base|power|raid|war|zone)s?|air-minded|wings?|bomb\w*|atomic|nuclear|nukes?|warheads?|fallout|tanks?|armou?r\w*|motori[sz]ed|mechani[sz]ed|missiles?|submarines?|flak|radar|jets?|paratroop\w*|strategic|research\w*|fuel\w*)\b/i;

/** Every text of the page, with its titles, labels and what an empty field says. */
async function words(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n: Node | null = walk.currentNode; n; n = walk.nextNode()) {
      if (n.nodeType === Node.TEXT_NODE) {
        if (n.parentElement && !/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName) && n.textContent!.trim()) out.push(n.textContent!.trim());
      } else for (const a of ['title', 'aria-label', 'placeholder', 'alt']) if ((n as Element).getAttribute(a)) out.push((n as Element).getAttribute(a)!);
    }
    return out;
  });
}

test('no panel, key or map view speaks of what its time has not got', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  // A player who comes from 1938 with its choices kept: the map view and the ranking of things 1848 has not.
  await page.addInitScript(() => {
    localStorage.setItem('warsim.mapMode', 'airControl');
    localStorage.setItem('warsim.rankMetric', 'warheads');
    localStorage.setItem('warsim.showStats', '1');
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page, '&play=HAB');
  const clean = async (where: string): Promise<void> => {
    expect((await words(page)).filter((x) => NOT_OF_ITS_TIME.test(x)), where).toEqual([]);
  };
  const id = (t: string) => page.getByTestId(t);
  const options = (t: string): Promise<string[]> => id(t).locator('option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value));
  const mode = (): Promise<string> => page.evaluate(() => window.__warsim!.hud.mapMode.value);

  // Austria's panel, open since it was taken: its tabs, and all it can build.
  for (const tab of ['overview', 'economy', 'actions', 'build']) {
    await id(`tab-${tab}`).click();
    await clean(`the nation's ${tab}`);
  }
  await expect(id('build-kind-infantry')).toBeVisible();
  expect(await page.locator('[data-testid^="build-kind-"]').count()).toBe(2);
  await id('build-kind-sea').click();
  expect(await id('build-grid').locator('button').count()).toBeGreaterThan(2);
  await clean('the ships to build');

  // The map views, by the menu and by the number keys.
  expect(await mode()).toBe('political');
  await id('mapmode-btn').click();
  await expect(id('mapmode-menu')).toBeVisible();
  const views = MAP_MODES.filter((m) => m !== 'airControl' && m !== 'fallout');
  expect(await id('mapmode-menu').getByRole('menuitemradio').count()).toBe(views.length);
  await clean('the map menu');
  await page.keyboard.press('Escape');
  const keys = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];
  for (const [i, k] of keys.entries()) {
    const was = await mode();
    await page.keyboard.press(k);
    await expect.poll(mode, k).toBe(views[i] ?? was);
    await clean(`the map by ${k}`);
  }
  await page.keyboard.press('Digit1');

  // Statistics: the ranking and the charts, by each measure.
  await expect(id('stats-ranking')).toBeVisible();
  await expect(id('rank-metric')).toHaveValue('land');
  for (const m of await options('rank-metric')) {
    await id('rank-metric').selectOption(m);
    await clean(`the ranking by ${m}`);
  }
  await id('ranking-charts').click();
  for (const m of await options('chart-metric')) {
    await id('chart-metric').selectOption(m);
    await clean(`the chart of ${m}`);
  }
  await id('chart-close').click();

  // God Mode: the nation's tab, and each tool with its hint.
  await id('god-btn').click();
  await id('tab-god').click();
  await expect(id('god-traits')).toBeVisible();
  await clean('God Mode\'s tab');
  const tools = await page.locator('[data-testid^="god-tool-"]').evaluateAll((b) => b.map((x) => x.getAttribute('data-testid')!));
  expect(tools).toHaveLength(9);
  for (const t of tools) {
    await id(t).click();
    await clean(t);
  }
  await page.keyboard.press('Escape');
  await id('god-btn').click();

  // The editor with each of its tools, and the settings.
  await openMore(page);
  await id('editor-btn').click();
  const brushes = await page.locator('[data-testid^="editor-tool-"]').evaluateAll((b) => b.map((x) => x.getAttribute('data-testid')!));
  expect(brushes.length).toBeGreaterThan(8);
  expect(brushes).not.toContain('editor-tool-wing');
  for (const t of brushes) {
    await id(t).click();
    await clean(t);
  }
  await id('editor-btn').click();
  await id('settings-btn').click();
  await expect(id('settings-sea-pause')).toBeVisible();
  await clean('the settings');
  await id('settings-btn').click();

  // Two months on, with Sicily, Vienna and Milan risen: the news, the history by each kind, the relations, an army and a fleet.
  await page.evaluate(() => window.__warsim!.sim.step(24 * 95));
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.tick.value), { timeout: 60_000 }).toBeGreaterThan(24 * 90);
  await clean('the news of April 1848');
  await id('history-btn').click();
  await expect(id('history-panel').getByTestId('history-count')).toBeVisible();
  await expect(id('history-reports')).toHaveCount(0);
  await expect.poll(async () => (await options('history-kind')).length).toBeGreaterThan(5);
  await clean('the history');
  await id('history-close').click();
  await id('relations-btn').click();
  await clean('the relations');
  await id('relations-btn').click();
  for (const sea of [false, true]) {
    const unit = await page.evaluate((sea) => {
      const { hud, view } = window.__warsim!;
      const of = view!.formationIds().find((f) => view!.formationNation(f) === hud.stats.value!.player && view!.formationAfloat(f) === sea);
      if (of) hud.selectFormation(of);
      return of ?? 0;
    }, sea);
    expect(unit, sea ? 'a fleet of Austria' : 'an army of Austria').toBeGreaterThan(0);
    await expect(id('formation-panel')).toBeVisible();
    await clean(sea ? 'a fleet\'s panel' : 'an army\'s panel');
  }
  // A garrison of Austria's keeps to its place while Austria is played, and says until when (R539).
  await page.evaluate(async () => {
    const { hud, view, sim } = window.__warsim!;
    const { settings, playerOrders } = await sim.inspect();
    hud.selectFormation(playerOrders.find((f) => view!.formationNation(f) === settings.player)!);
  });
  await expect(id('formation-garrison')).toHaveText('A garrison: the AI leaves it here until 1 January 1850, unless a front beside it has your order. You can send it where you like.');
  await expect(id('formation-status')).toHaveText('Holding');
  expect(errors).toEqual([]);
});

/**
 * A place on each look's ball (ball units, x toward its facing) and its colour there, 0–255, by the shapes of `dress.ts`: the felt of a
 * shako beside its plate, a bicorne's front away from its cockade, a felt hat's crown, fur, a horse's flank, a wheel between two spokes, a wooden hull under its ports,
 * a funnel, an ironclad's belt over its ports; a spiked helmet's leather beside its plate, the wool of a crest, the red of a fez, the white of a Janissary's cap.
 */
const WORN: Readonly<Record<UnitTypeLook, readonly [x: number, y: number, rgb: readonly [number, number, number]]>> = {
  bicorne: [-0.35, -0.68, [51, 51, 61]],
  shako: [-0.45, -0.85, [61, 69, 92]],
  feltHat: [0, -0.88, [120, 92, 64]],
  furHat: [0, -0.77, [133, 117, 102]],
  horse: [-0.1, 0.8, [128, 79, 46]],
  fieldGun: [0.86, 0.745, [184, 168, 143]],
  lineShip: [-0.55, 0.82, [64, 48, 38]],
  frigate: [-0.55, 0.82, [64, 48, 38]],
  corvette: [-0.55, 0.82, [64, 48, 38]],
  troopship: [-0.55, 0.82, [64, 48, 38]],
  steamer: [0.02, -1.08, [33, 33, 38]],
  ironclad: [-0.7, 0.44, [59, 64, 74]],
  spikedHelmet: [-0.38, -0.72, [51, 51, 61]],
  crestedHelmet: [-0.06, -1.2, [92, 69, 51]],
  fez: [0.12, -0.7, [189, 38, 38]],
  feltCap: [0, -0.9, [242, 240, 230]],
};

/** By look, where a formation with such elements stands as the start of `scenario` has it, its foot in its nation's hat (R557): the sim of the same start. */
function standing(scenario: OldWorld): Map<UnitTypeLook, [number, number]> {
  const [templates, { units }] = scenario === '1848' ? [TEMPLATES_1848, RULES_1848] : [TEMPLATES_1805, RULES_1805];
  const { formations, startDay, tick } = new Sim({ scenario, seed: 1, assets: loadAssets(scenario) }).world;
  const hatOf = hatsIn(contentOf(scenario), dateOfTick(startDay, tick).year);
  const places = new Map<UnitTypeLook, [number, number]>();
  formations.forEach((f) => {
    const { nation, template, x, y } = formations.cols;
    for (const e of templates[template[f]!]!.elements) {
      const look = wornBy(units.find((u) => u.id === e.type)!.look, hatOf(nation[f]!))!;
      if (!places.has(look)) places.set(look, [x[f]!, y[f]!]);
    }
  });
  return places;
}

/** Each look is drawn on the balls of its elements, at the place given for it. */
async function wears(page: Page, places: ReadonlyMap<UnitTypeLook, readonly [number, number]>): Promise<void> {
  for (const [look, [cx, cy]] of places) {
    await page.evaluate((v) => window.__warsim!.view!.controller.set(v), { cx, cy, scale: 1200 });
    await page.waitForFunction((f) => { const v = window.__warsim!.view!; for (let i = 0; i < v.elementCount; i++) if (v.elementFrame(i) === f) return true; return false; }, Frame[look], { timeout: 20_000 });
    const [px, py, rgb] = WORN[look];
    const got = await page.evaluate(
      ({ frame, px, py }) => {
        const v = window.__warsim!.view!;
        const canvas = document.getElementById('map') as HTMLCanvasElement;
        const gl = canvas.getContext('webgl2')!;
        v.draw(performance.now());
        const cam = v.controller.cam;
        const dpr = canvas.width / canvas.clientWidth;
        const out: number[][] = [];
        for (let i = 0; i < v.elementCount; i++) {
          if (v.elementFrame(i) !== frame) continue;
          const half = v.elementBallPx(i) / 2;
          const side = Math.cos(v.elementFacing(i)) < 0 ? -1 : 1;
          const x = ((v.elementX[i]! - cam.cx) * cam.scale + canvas.clientWidth / 2 + side * px * half) * dpr;
          const y = ((v.elementY[i]! - cam.cy) * cam.scale + canvas.clientHeight / 2 + py * half) * dpr;
          if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) continue;
          const p = new Uint8Array(4);
          gl.readPixels(Math.floor(x), canvas.height - 1 - Math.floor(y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
          out.push([p[0]!, p[1]!, p[2]!]);
        }
        return out;
      },
      { frame: Frame[look], px, py },
    );
    // One may stand behind another: most are seen.
    const right = got.filter((c) => Math.hypot(c[0]! - rgb[0], c[1]! - rgb[1], c[2]! - rgb[2]) < 24);
    expect(got.length, look).toBeGreaterThan(0);
    expect(right.length / got.length, `${look}: ${JSON.stringify(got)}`).toBeGreaterThanOrEqual(0.5);
  }
}

test('its foot, horse, guns and ships are those of 1848 on the map, and their shots smoke (R524)', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.addInitScript(() => localStorage.setItem('warsim.unitLook', 'balls'));
  const places = standing('1848');
  await open(page);
  expect([...places.keys()].sort()).toEqual(Object.keys(WORN).filter((l) => l !== 'bicorne' && l !== 'feltCap' && l !== 'ironclad').sort());
  await wears(page, places);

  // A shot fired in the view leaves its cloud after its flash is over.
  const cloud = await page.evaluate((stride) => {
    const v = window.__warsim!.view!;
    const { cx, cy } = v.controller.cam;
    const shot = new Float64Array(stride);
    shot.set([100, 0, 7, 9, 0, 0.4, cx, cy, cx + 0.2, cy]);
    const now = performance.now();
    v.fire.clear();
    v.fire.add(1, shot, now, 0, v.geo);
    v.draw(now + 900);
    return { clouds: v.fire.clouds, flashes: v.fire.flashes };
  }, FIRE_STRIDE);
  expect(cloud).toEqual({ clouds: 1, flashes: 0 });
});

test("the foot of 1805 wears its nation's hat on the map: the bicorne, the shako, a helmet with a crest, the Janissaries' cap (R537, R557)", async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.addInitScript(() => localStorage.setItem('warsim.unitLook', 'balls'));
  const places = standing('1805');
  expect(places.has('steamer')).toBe(false);
  await open(page, '', '1805');
  await wears(page, new Map((['bicorne', 'shako', 'crestedHelmet', 'feltCap'] as const).map((l) => [l, places.get(l)!])));
});

test('the Build list shows what a nation of 1848 can raise, each by its own picture (R524), its foot in its hat (R557)', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page, '&play=HAB');
  const id = (t: string) => page.getByTestId(t);
  await id('tab-build').click();
  const pictures = (): Promise<[string, string][]> => id('build-grid').locator('.build-tile').evaluateAll((l) => l.map((x) => [x.querySelector('.build-tile-name')!.textContent!, x.querySelector('[data-icon]')!.getAttribute('data-icon')!]));
  expect(await pictures()).toEqual([
    ['Infantry Division', 'shako'],
    ['Infantry Brigade', 'shako'],
    ['Conscript Division', 'shako'],
    ['Light Brigade', 'shako'],
    ['Militia Brigade', 'feltHat'],
    ['Cavalry Brigade', 'cavalry'],
    ['Mountain Band', 'mountain'],
  ]);
  await id('build-kind-sea').click();
  expect((await pictures()).map((x) => x[1])).toEqual(['lineShip', 'frigate', 'steamer', 'troopship', 'ironclad']);
  // Prussia's line, conscripts and light foot wear the helmet with a spike, its militia, horse and mountaineers what they are.
  await open(page, '&play=PRE');
  await id('tab-build').click();
  expect((await pictures()).map((x) => x[1])).toEqual(['spikedHelmet', 'spikedHelmet', 'spikedHelmet', 'spikedHelmet', 'feltHat', 'cavalry', 'mountain']);
});

for (const s of SCREENS.slice(0, 2)) {
  test.describe(`${s.name}: sieges`, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? PHONE : {}) });
    test('a siege is seen and told: a star at each fortress and in the key, a ring at one that is besieged, in words under the mouse or a finger, and in the news (R528)', ({ page }) => siegeSeen(page, s.touch));
  });
}
async function siegeSeen(page: Page, touch: boolean): Promise<void> {
  test.setTimeout(240_000);
  await open(page);
  const id = (t: string) => page.getByTestId(t);
  if (!touch) await expect(id('legend-fort')).toBeVisible();
  const forts = await page.evaluate(() => window.__warsim!.sim.mapLayers!.forts!.map((f) => f.name));
  expect(forts.length).toBeGreaterThan(100);
  expect(forts).toEqual(expect.arrayContaining(['Mantua', 'Venice', 'Peschiera', 'Sevastopol']));
  // Day by day, until one is told of.
  const siege = await page.evaluate(async (began) => {
    const { sim } = window.__warsim!;
    for (let d = 0; d < 90; d++) {
      await sim.step(24);
      const told = (await sim.history()).find((r) => r.kind === began);
      if (told) return { fort: told.a, by: told.b, x: told.x, y: told.y };
    }
    return null;
  }, EventKind.SiegeBegan);
  expect(siege).not.toBeNull();
  for (const km of [900, 260, 60]) {
    await page.evaluate(([x, y, k]) => void window.__warsim!.view!.showPlace(x!, y!, k!), [siege!.x, siege!.y, km]);
    await rest(page);
    const mark = await (await page.waitForFunction((f) => window.__warsim!.view!.siegeMarks.find((m) => m.fort === f), siege!.fort)).jsonValue();
    if (touch) await page.touchscreen.tap(mark!.x, mark!.y);
    else await page.mouse.move(mark!.x, mark!.y);
    await expect(id('tooltip-fort'), `at ${km} km`).toHaveText(/^Fortress: [\d,]+ men, holds out about \d+ days/);
    await expect(id('tooltip-siege')).toHaveText(/besiege.* with [\d,]+ men against [\d,]+\. (It falls|Too few|Ships feed)/);
    if (touch) {
      // The panel the tap opened, closed: the next tap is on the map.
      const close = page.locator('.panel-close').first();
      if (await close.isVisible()) await close.click();
      continue;
    }
    await page.mouse.move(700, 790);
    await expect(id('tooltip-siege')).toHaveCount(0);
  }
  if (touch) {
    // The besieger's player: his own men stand about the mark, and a tap on it that selects one tells of the siege as well; one that selects nobody opens no menu over it.
    await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), siege!.by);
    await expect.poll(() => page.evaluate(() => window.__warsim!.player!.nation.value)).toBe(siege!.by);
    const taps = { chose: 0, none: 0 };
    for (const km of [1200, 900, 700, 260, 150]) {
      await page.evaluate(([x, y, k]) => {
        const { view, player } = window.__warsim!;
        view!.selectedFormations.clear();
        player!.selectedCount.value = 0;
        view!.showPlace(x!, y!, k!);
      }, [siege!.x, siege!.y, km]);
      await rest(page);
      const mark = await (await page.waitForFunction((f) => window.__warsim!.view!.siegeMarks.find((m) => m.fort === f), siege!.fort)).jsonValue();
      await page.touchscreen.tap(mark!.x, mark!.y);
      await expect(id('tooltip-siege'), `as its besieger, at ${km} km`).toHaveText(/besiege/);
      await expect(page.locator('.nation-menu')).toHaveCount(0);
      if ((await page.evaluate(() => window.__warsim!.view!.selectedFormations.size)) > 0) taps.chose++;
      else taps.none++;
      const close = page.locator('.panel-close').first();
      if (await close.isVisible()) await close.click();
    }
    expect(taps.chose, 'taps on the mark over his own men').toBeGreaterThan(0);
    expect(taps.none, 'taps on the mark alone').toBeGreaterThan(0);
    await openMore(page);
  }
  await id('history-btn').click();
  await expect(id('history-panel')).toContainText(/laid siege to \S+, held by [\d,]+ men/);
}

test('a fortress that stands in the sea says that no siege takes it while ships feed it (R536)', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page, '', '1805');
  // Spain is before Gibraltar from the first day on; from the fifth its fleet and France's close the strait now and then, and the siege goes on by hunger.
  await page.evaluate(() => window.__warsim!.sim.step(24 * 3));
  const fort = await page.evaluate(() => {
    const f = window.__warsim!.sim.mapLayers!.forts!.find((x) => x.name === 'Gibraltar')!;
    window.__warsim!.view!.showPlace(f.x, f.y, 260);
    return f.id;
  });
  await rest(page);
  const mark = await (await page.waitForFunction((f) => window.__warsim!.view!.siegeMarks.find((m) => m.fort === f), fort)).jsonValue();
  await page.mouse.move(mark!.x, mark!.y);
  await expect(page.getByTestId('tooltip-fort')).toHaveText(/^Fortress in the sea: [\d,]+ men\. No siege takes it while ships feed it; cut off, it holds out about \d+ days/);
  await expect(page.getByTestId('tooltip-siege')).toHaveText(/^Spain .* with [\d,]+ men against [\d,]+\. Ships feed it: the siege makes no way\.$/);
});

for (const s of SCREENS.slice(0, 2)) {
  test.describe(`${s.name}: pledges`, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? PHONE : {}) });
    // On seed 292 Sweden gives Denmark its guarantee on 1 February 1848 (`src/sim/pledges.ts`): in six games of ten it does, in some month up to 1856.
    test('a guarantee that a power gives in the course of a game is told in the news, which leads to whom it guards, and found in the History (R555)', async ({ page }) => {
      test.setTimeout(180_000);
      await page.goto('/?scenario=1848&seed=292&paused=1');
      await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
      const row = page.locator('[data-testid=ticker-row][data-kind-name=PledgeNews]');
      const step = async (hours: number): Promise<void> => {
        const tick = await page.evaluate(async (n) => (await window.__warsim!.sim.step(n)).tick, hours);
        await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= t, tick, { timeout: 60_000 });
      };
      await step(31 * 24 - 1);
      await expect(row).toHaveCount(0);
      await step(2);
      await expect(row).toHaveCount(1);
      await expect(row).toContainText('1 February 1848');
      await expect(row).toContainText('Sweden gave Denmark its guarantee');
      await page.screenshot({ path: test.info().outputPath('pledge-news.png') });
      const off = (): Promise<number> =>
        page.evaluate(() => {
          const g = window.__warsim!;
          const den = g.hud.stats.value!.nations.find((n) => n.name === 'nation.DEN')!.id;
          const [x, y] = g.view!.capitalOf(den)!;
          return Math.hypot(g.view!.camera.cx - x, g.view!.camera.cy - y);
        });
      expect(await off(), 'the camera before').toBeGreaterThan(100);
      await row.click();
      await expect.poll(off, { timeout: 20_000 }).toBeLessThan(60);
      await openMore(page);
      await page.getByTestId('history-btn').click();
      await page.getByTestId('history-kind').selectOption({ label: 'Guarantee given or run out' });
      const told = page.getByTestId('history-row');
      await expect(told).toHaveCount(1);
      await expect(told).toContainText('Sweden gave Denmark its guarantee');
      await page.screenshot({ path: test.info().outputPath('pledge-history.png') });
    });
  });
}

for (const s of SCREENS.slice(0, 2)) {
  test.describe(`${s.name}: unions`, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? PHONE : {}) });
    test("a nation's panel says how far its people's union has come, who keeps it apart and who stands by it, and the menu which power guards a small state (R529)", ({ page }) => unionSeen(page, s.touch));
  });
}
async function unionSeen(page: Page, touch: boolean): Promise<void> {
  test.setTimeout(180_000);
  await open(page, '&play=SRD');
  const id = (t: string) => page.getByTestId(t);
  const nation = (tag: string): Promise<number> => page.evaluate((t) => window.__warsim!.hud.stats.value!.nations.find((n) => n.name === `nation.${t}`)!.id, tag);
  const [SRD, TUS, NAP, FRA, HAB] = [await nation('SRD'), await nation('TUS'), await nation('NAP'), await nation('FRA'), await nation('HAB')];
  const show = (n: number): Promise<void> => page.evaluate((n) => void window.__warsim!.view!.select(n), n);
  const block = id('panel-union');

  await show(SRD);
  await expect(block).toContainText('The Italian states');
  await expect(id('stat-union-share')).toHaveText(/^2\d%$/);
  await expect(id('stat-union-goal')).toHaveText('65% (Italy)');
  await expect(id('union-keepers')).toHaveText('Austria');
  await show(TUS);
  await expect(block).toContainText('Led by');
  await expect(block.getByTestId('nation-chip')).toHaveText(['Sardinia', 'Austria']);
  await show(FRA);
  await expect(id('panel-wars')).toBeVisible();
  await expect(block).toHaveCount(0);

  // With France beside it, and then with Austria beaten: what the worker would send (`unions1848.test.ts` has its figures).
  // Laid over the worker's own once the last of those is here: an opening sends the world's, then with its ports, then with the nation taken, and a later one took this test's away (R540).
  await page.waitForFunction((n) => { const s = window.__warsim!.hud.stats.value!; return s.player === n && s.nations.every((x) => x.shipyard !== null); }, SRD, { timeout: 60_000 });
  const say = (n: number, more: object): Promise<void> =>
    page.evaluate(([n, more]) => {
      const { stats } = window.__warsim!.hud;
      stats.value = { ...stats.value!, nations: stats.value!.nations.map((x) => (x.id === n ? { ...x, union: { ...x.union!, ...(more as object) } } : x)) };
    }, [n, more] as const);
  await show(SRD);
  await say(SRD, { friend: { nation: FRA, against: HAB, until: '1850-05-31' } });
  await expect(id('union-friend')).toHaveText('France stands by it against Austria until 31 May 1850. Its price: Savoy and Nice.');
  await say(SRD, { keepers: [], comes: [TUS], beat: [NAP], share: 0.42 });
  await expect(id('stat-union-share')).toHaveText('42%');
  await expect(id('union-keepers')).toHaveCount(0);
  await expect(block).toContainText('Will join it in timeTuscanyToo large to join of itselfNaples');
  await say(TUS, { keepers: [], comes: [TUS] });
  await show(TUS);
  await expect(id('union-comes')).toHaveText('It will join Sardinia in time.');
  const box = (await block.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);

  // The menu: a war on Tuscany is one with Austria, on Naples with Naples alone.
  await show(0);
  for (const [n, says] of [[TUS, 'Neutral · guarded by Austria'], [NAP, 'Neutral']] as const) {
    const at = await groundOf(page, n);
    if (touch) await page.touchscreen.tap(...at);
    else await page.mouse.click(...at, { button: 'right' });
    await expect(id('nation-menu-standing')).toHaveText(says);
    await page.keyboard.press('Escape');
  }
}

/** A point of a nation's ground on the screen, away from its formations, the map gone there. */
async function groundOf(page: Page, nation: number): Promise<[number, number]> {
  await page.evaluate((n) => {
    const v = window.__warsim!.view!;
    const [x, y] = v.capitalOf(n)!;
    v.showPlace(x, y, 500);
  }, nation);
  await rest(page);
  const spot = await page.evaluate((n) => {
    const v = window.__warsim!.view!;
    for (let r = 24; r < Math.min(innerWidth, innerHeight) / 2; r += 12)
      for (let k = 0; k < 16; k++) {
        const x = Math.round(innerWidth / 2 + r * Math.cos((k * Math.PI) / 8));
        const y = Math.round(innerHeight / 2 + r * Math.sin((k * Math.PI) / 8));
        if (document.elementFromPoint(x, y)?.tagName === 'CANVAS' && v.nationAt(x, y) === n && v.nationAt(x + 9, y) === n && v.nationAt(x, y + 9) === n && v.nationAt(x - 9, y) === n && v.formationAt(x, y, n) === 0) return [x, y] as [number, number];
      }
    return null;
  }, nation);
  expect(spot, `ground of nation ${nation} on the screen`).not.toBeNull();
  return spot!;
}
