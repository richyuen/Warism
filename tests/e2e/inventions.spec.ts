import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { LIES_BIT } from '../../src/render/units/ballShader';
import { SCENARIO_GEOMETRY } from '../../src/shared/scenarios';
import { Frame } from '../../src/shared/unitLooks';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1848 } from '../../src/sim/scenario1848';

// ROADMAP R559 (ADR-1460): what an army of 1848 is armed with, in its panel; the ironclads on the map in both looks; and foot that fires lying down once its rifle loads at the breech.

const OUT = 'docs/evidence/R559';
const { w: W, h: H } = SCENARIO_GEOMETRY['1848'];
const nation = (tag: string): number => NATIONS_1848.findIndex((n) => n.tag === tag) + 1;
const PHONE = { hasTouch: true, isMobile: true };
const SCREENS = [
  { name: 'desk', viewport: { width: 1400, height: 800 }, touch: false },
  { name: 'phone', viewport: { width: 390, height: 844 }, touch: true },
];

async function open(page: Page, look: 'balls' | 'classic', more = ''): Promise<void> {
  await page.addInitScript((l) => localStorage.setItem('warsim.unitLook', l), look);
  await page.goto(`/?scenario=1848&seed=1&paused=1${more}`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.hud.templates.value.length > 0, null, { timeout: 90_000 });
}
const grant = (page: Page, n: number, ...techs: string[]): Promise<void> =>
  page.evaluate(({ n, techs }) => { for (const tech of techs) window.__warsim!.sim.command({ kind: 'grantTech', nation: n, tech }, true); }, { n, techs });

for (const s of SCREENS) {
  test.describe(s.name, () => {
    test.use({ viewport: s.viewport, ...(s.touch ? PHONE : {}) });

    test('a nation\'s panel says what its foot, its guns and its ships are, and what each man\'s fire is more by it', async ({ page }) => {
      test.setTimeout(150_000);
      mkdirSync(OUT, { recursive: true });
      await open(page, 'balls');
      const PRE = nation('PRE');
      await page.evaluate((n) => window.__warsim!.view!.select(n), PRE);
      await page.getByTestId('tab-economy').click();
      const has = async (foot: string, guns: string, ships: string, worth: string): Promise<void> => {
        await expect(page.getByTestId('arms-foot')).toHaveText(foot, { timeout: 20_000 });
        await expect(page.getByTestId('arms-guns')).toHaveText(guns);
        await expect(page.getByTestId('arms-ships')).toHaveText(ships);
        await expect(page.getByTestId('arms-worth')).toHaveText(worth);
      };
      await has('Smoothbore muskets', 'Smoothbore bronze guns', 'Wooden ships', '+0%');
      await expect(page.getByTestId('panel-research')).toContainText('No new arms on order');
      await grant(page, PRE, 'rifled_musket', 'breech_loader', 'steel_guns', 'ironclads');
      await has('Breech-loading rifles', 'Breech-loading guns of steel', 'Ironclads', '+185%');
      // The block fits its panel: no line of it is cut or runs out of it.
      const block = page.getByTestId('panel-research');
      await block.scrollIntoViewIfNeeded();
      const out = await block.evaluate((el) => [...el.querySelectorAll('.panel-row')].filter((r) => r.scrollWidth > r.clientWidth + 1 || r.getBoundingClientRect().right > el.getBoundingClientRect().right + 1).map((r) => r.textContent));
      expect(out).toEqual([]);
      await page.screenshot({ path: `${OUT}/panel-${s.name}.png` });
      // What a nation's trait does to research it does to its new arms.
      await page.evaluate((n) => window.__warsim!.view!.select(n), nation('RUE'));
      await page.getByTestId('tab-overview').click();
      await expect(page.locator('[data-trait="authoritarian"]')).toHaveAttribute('title', /new arms come 5% slower/);
    });

    test('the Build list has the ironclads, shut until the yards can build them, and the yards take the order', async ({ page }) => {
      test.setTimeout(150_000);
      mkdirSync(OUT, { recursive: true });
      await open(page, 'balls', '&play=ENG');
      const ENG = nation('ENG');
      await page.evaluate((n) => window.__warsim!.view!.select(n), ENG);
      await page.getByTestId('tab-build').click();
      await page.getByTestId('build-kind-sea').click();
      const tile = page.getByTestId('build-grid').getByRole('button', { name: 'Ironclads' });
      await expect(tile).toContainText('no plans yet');
      await expect(tile).toBeDisabled();
      await grant(page, ENG, 'ironclads');
      await expect(tile).toContainText('gold', { timeout: 20_000 });
      await page.screenshot({ path: `${OUT}/build-${s.name}.png` });
      await tile.click();
      await expect(page.getByTestId('act-queue-row')).toContainText('Ironclads', { timeout: 20_000 });
    });
  });
}

for (const look of ['balls', 'classic'] as const) {
  test(`an ironclad squadron between one of ships of the line and one of steamers is its own picture at every zoom (${look})`, async ({ page }) => {
    test.setTimeout(150_000);
    mkdirSync(OUT, { recursive: true });
    await page.setViewportSize({ width: 1400, height: 800 });
    // (With no player: a game opened as somebody's goes to his country once it has come, and the camera with it.)
    await open(page, look);
    const [cx, cy] = cellOf(-9, 48.6, W, H).map(Math.floor) as [number, number];
    const ENG = nation('ENG');
    await grant(page, ENG, 'ironclads');
    // Each in a cell of its own, side by side.
    await page.evaluate(
      ({ n, x, y }) => {
        const { hud, sim } = window.__warsim!;
        const idx = (key: string): number => {
          const i = hud.templates.value.findIndex((t) => t.nameKey === key);
          if (i < 0) throw new Error(`no ${key}`);
          return i;
        };
        for (const [key, dx] of [['template.line_squadron', -1], ['template.ironclad_squadron', 0], ['template.steam_squadron', 1]] as const) sim.command({ kind: 'spawnFleet', nation: n, x: x + dx + 0.5, y: y + 0.5, template: idx(key), free: true }, true);
      },
      { n: ENG, x: cx, y: cy },
    );
    const go = async (at: { cx: number; cy: number; scale: number }): Promise<void> => {
      await page.evaluate((v) => window.__warsim!.view!.controller.set(v), at);
      await page.waitForFunction(() => !window.__warsim!.view!.controller.animating);
      await page.waitForTimeout(400);
    };
    /** Where the ironclads are on the map, by the picture that each ship has. */
    const ironclads = (): Promise<[number, number][]> =>
      page.evaluate((f) => {
        const v = window.__warsim!.view!;
        const out: [number, number][] = [];
        for (let i = 0; i < v.elementCount; i++) if (v.elementFrame(i) === f) out.push([v.elementX[i]!, v.elementY[i]!]);
        return out;
      }, Frame.ironclad);
    // The three squadrons; then the three ironclads of the one, and nobody else's, in the middle of the view.
    await go({ cx: cx + 0.5, cy: cy + 0.5, scale: 330 });
    await expect.poll(async () => (await ironclads()).length, { timeout: 20_000 }).toBe(3);
    await page.screenshot({ path: `${OUT}/ironclads-${look}-ships.png` });
    const three = await ironclads();
    const mid = { cx: three.reduce((n, [x]) => n + x, 0) / 3, cy: three.reduce((n, [, y]) => n + y, 0) / 3, scale: 1500 };
    await go(mid);
    for (const [x, y] of three) {
      expect(Math.abs(x - mid.cx) * mid.scale).toBeLessThan(350);
      expect(Math.abs(y - mid.cy) * mid.scale).toBeLessThan(330);
    }
    await page.screenshot({ path: `${OUT}/ironclads-${look}-near.png` });
    for (const [name, scale] of [['fleet', 160], ['far', 40]] as const) {
      await go({ cx: cx + 0.5, cy: cy + 0.5, scale });
      await page.screenshot({ path: `${OUT}/ironclads-${look}-${name}.png` });
    }
  });
}

test('foot with a breech-loader lies down to fire, that of the musket stands in its ranks (the classic look); a countryball keeps its hat on', async ({ page }) => {
  test.setTimeout(180_000);
  mkdirSync(OUT, { recursive: true });
  await page.setViewportSize({ width: 1400, height: 800 });
  await open(page, 'balls');
  const [PRE, HAB] = [nation('PRE'), nation('HAB')];
  await grant(page, PRE, 'rifled_musket', 'breech_loader');
  // Two divisions that meet north of Prague, of states at war.
  const [cx, cy] = cellOf(14.4, 50.35, W, H).map(Math.floor) as [number, number];
  await page.evaluate(
    ({ PRE, HAB, cx, cy }) => {
      const { hud, sim } = window.__warsim!;
      const line = hud.templates.value.findIndex((t) => t.nameKey === 'template.line_division');
      sim.command({ kind: 'setSetting', key: 'aiEnabled', value: false }, true);
      sim.command({ kind: 'forceWar', attacker: PRE, defender: HAB }, true);
      sim.command({ kind: 'spawnFormation', nation: PRE, x: cx + 0.5, y: cy + 0.5, strength: 10_000, template: line }, true);
      sim.command({ kind: 'spawnFormation', nation: HAB, x: cx + 1.4, y: cy + 0.5, strength: 10_000, template: line }, true);
      return sim.step(3);
    },
    { PRE, HAB, cx, cy },
  );
  await page.evaluate((v) => window.__warsim!.view!.controller.set(v), { cx: cx + 1, cy: cy + 0.5, scale: 1900 });
  /** The pictures of the battalions of nation `n` in the view, each once, and how many of them lie down. */
  const battalions = (n: number): Promise<{ frames: number[]; lying: number }> =>
    page.evaluate(({ n, LIES_BIT }) => {
      const v = window.__warsim!.view!;
      const frames = new Set<number>();
      let lying = 0;
      for (let i = 0; i < v.elementCount; i++) {
        if (v.formationNation(v.elementFormation[i]!) !== n) continue;
        frames.add(v.elementFrame(i));
        if ((v.elementBallState(i) & LIES_BIT) !== 0) lying++;
      }
      return { frames: [...frames], lying };
    }, { n, LIES_BIT });
  // As countryballs: under its nation's spiked helmet, as before its rifle; the steel one of 1938 is not seen.
  await expect.poll(async () => (await battalions(PRE)).lying, { timeout: 20_000 }).toBeGreaterThan(8);
  expect((await battalions(PRE)).frames.sort((a, b) => a - b)).toEqual([Frame.fieldGun, Frame.spikedHelmet].sort((a, b) => a - b));
  expect((await battalions(HAB)).lying).toBe(0);
  await page.screenshot({ path: `${OUT}/foot-balls.jpg`, type: 'jpeg', quality: 85 });
  // The same battle in the classic look, chosen while the game stands still.
  await page.evaluate(() => window.__warsim!.settings.setUnitLook('classic'));
  /** The pictures of the men of nation `n` in the view, each once. */
  const frames = (n: number): Promise<number[]> =>
    page.evaluate((n) => {
      const v = window.__warsim!.view!;
      const nation = new Map<number, number>();
      for (let i = 0; i < v.elementCount; i++) nation.set(v.elementId[i]!, v.formationNation(v.elementFormation[i]!));
      const out = new Set<number>();
      for (let j = 0; j < v.individualCount; j++) if (nation.get(v.individualOwner[j]!) === n) out.add(v.individualFrame(j));
      return [...out];
    }, n);
  await expect.poll(() => frames(PRE), { timeout: 20_000 }).toContain(Frame.prone);
  expect(await frames(HAB)).not.toContain(Frame.prone);
  await page.screenshot({ path: `${OUT}/foot-classic.jpg`, type: 'jpeg', quality: 85 });
});
