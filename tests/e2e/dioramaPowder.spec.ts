import { mkdirSync } from 'node:fs';
import { expect, test, type Frame, type Page } from '@playwright/test';
import { fieldForces } from '../../src/app/diorama/forces';
import { wornIn } from '../../src/app/diorama/hats';
import { hash01 } from '../../src/app/diorama/land';
import { POWDER_LOOK, POWDER_UNITS, powderLook } from '../../src/app/diorama/rules';
import type {} from '../../src/app/testApi';
import { SETUP_NATIONS_OF } from '../../src/shared/battleSetup';
import type { GameBattle } from '../../src/shared/gameBattle';
import { Sim } from '../../src/sim/sim';
import { loadAssets, tagsOf } from '../../tools/headless/assets';
import type { OldWorld } from '../helpers/europeFiles';
import texts from '../../src/ui/i18n/en.json' with { type: 'json' };

// ROADMAP R560 (ADR-1461): a land battle of 1848 or 1805 is opened from its army's panel, fought in the diorama by the arms of its time and brought back, on a desk and on a phone; and
// the title's single battle is offered in those times too. Which battle is asked of the same world stepped here, so that a change of the rules moves the test to another battle and not to red.

const SHOTS = 'docs/evidence/R560';
const en: Record<string, string> = texts;
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };

interface Ball { side: 0 | 1; unit: string; look: string; units: number; out: boolean; fled: boolean }
interface Result { final: boolean; winner: number; formations: { id: number; lost: number; retreats: boolean; elements: { strength: number }[] }[] }
interface Diorama {
  ready: boolean;
  step(seconds: number): void;
  restart(seed: number, west: string, east: string): void;
  add(side: 0 | 1, unit: string, x: number, z: number): number;
  result(): Result | null;
  state(): { title: string; tags: [string, string]; balls: Ball[]; sound: { made: Record<string, number> }; start: number; over: unknown };
}
const diorama = (f: Frame | Page): Promise<ReturnType<Diorama['state']>> => f.evaluate(() => (window as unknown as { __diorama: Diorama }).__diorama.state());
const ready = (f: Frame | Page): Promise<unknown> => f.waitForFunction(() => (window as unknown as { __diorama?: Diorama }).__diorama?.ready === true, null, { timeout: 120_000 });
/** The battle by its two AIs to its end, the beaten let go. */
const fight = (f: Frame | Page): Promise<Result | null> =>
  f.evaluate(async () => {
    const d = (window as unknown as { __diorama: Diorama }).__diorama;
    for (let i = 0; i < 6000 && !d.result()?.final; i++) {
      d.step(1);
      const letGo = document.querySelector<HTMLElement>('[data-testid="diorama-let-go"]');
      if (d.result() && letGo && !letGo.classList.contains('hidden')) letGo.click();
      if (i % 50 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    return d.result();
  });

/** The card of the end says that `nation` (its name's key) holds the field, and its stamp has come down on it. */
async function ended(f: Frame | Page, nation: string): Promise<void> {
  await expect(f.locator('.card h1')).toHaveText(`${(en[`${nation}.short`] ?? en[nation])!.replace(/^the /, '')} holds the field`);
  await f.waitForFunction(() => document.querySelector('.card h1')!.getAnimations().every((a) => a.playState === 'finished'));
}

/** The first noon of a world's games at which an army of `tag`'s is in a battle; one of its divisions there, in good order. */
function firstBattle(scenario: OldWorld, tag: string): { hours: number; id: number; nation: number } {
  const sim = new Sim({ scenario, seed: 1, assets: loadAssets(scenario, 'M'), options: { size: 'M' } });
  const { world } = sim;
  const nation = Array.from({ length: 200 }, (_, i) => i + 1).find((n) => tagsOf(scenario)(n) === tag)!;
  sim.step(12);
  for (let day = 0; day < 500; day++) {
    for (const mb of world.battles.majors) {
      const all = (mb.fought ?? []).map(([id]) => id).filter((id) => world.formations.has(id) && world.formations.cols.retreat[id] === 0);
      const its = all.find((id) => world.formations.cols.nation[id] === nation && world.formations.cols.org[id]! > 0.3);
      if (its !== undefined && all.length >= 2) return { hours: world.tick, id: its, nation };
    }
    sim.step(24);
  }
  throw new Error(`no battle of ${tag}'s in 500 days of ${scenario}`);
}

/** `hat`: the model of the player's line foot. */
async function byHand(page: Page, scenario: OldWorld, tag: string, hat: string, shot: string): Promise<void> {
  const { hours, id, nation } = firstBattle(scenario, tag);
  await page.goto(`/?scenario=${scenario}&seed=1&size=M&paused=1`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 120_000 });
  await page.evaluate(async (n) => {
    const w = window.__warsim!;
    const target = w.view!.lastTick + n;
    await w.sim.step(n);
    await new Promise<void>((done) => {
      const wait = (): void => void (w.view!.lastTick >= target ? done() : setTimeout(wait, 10));
      wait();
    });
  }, hours);
  await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), nation);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(nation);
  await page.evaluate((n) => window.__warsim!.hud.selectFormation(n), id);
  const button = page.getByTestId('formation-diorama');
  await expect(button).toBeVisible();
  await button.click();
  const overlay = page.getByTestId('battle-overlay');
  await expect(overlay).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
  const battle = (await page.evaluate(() => window.__warsim!.hud.diorama.value!.battle)) as GameBattle;
  expect(battle.world).toBe(scenario);
  expect(battle.sides[0].formations.map((f) => f.id)).toContain(id);
  const inner = page.frames().find((f) => f.url().includes('diorama.html'))!;
  await ready(inner);

  // The same men on both sides of the way, each drawn as his arm and in the hat of his nation that year, as on the map, under its flag.
  const at = await diorama(inner);
  expect(at.title).toBe(`Battle of ${battle.place}`);
  expect(at.tags).toEqual(battle.sides.map((s) => s.tag));
  expect(new Set(at.balls.map((b) => b.look)).size).toBeGreaterThan(1);
  for (const b of at.balls) {
    expect(POWDER_UNITS).toContain(b.unit);
    expect(b.look, `${at.tags[b.side]}'s ${b.unit}`).toBe(powderLook(b.unit, scenario, wornIn(scenario, at.tags[b.side]!, Number(battle.date.slice(0, 4)))));
    if (b.side === 0 && b.unit === 'line_infantry') expect(b.look).toBe(hat);
  }
  // (Those still on the march to the battle come as it goes on.)
  const due = fieldForces([battle.sides[0].formations, battle.sides[1].formations]).balls;
  for (const s of [0, 1] as const) {
    const here = at.balls.filter((b) => b.side === s);
    for (const unit of new Set([...due[s], ...here].map((b) => b.unit))) {
      const of = due[s].filter((b) => b.unit === unit);
      const there = here.filter((b) => b.unit === unit).length;
      expect(there, `${at.tags[s]}'s ${unit}`).toBeGreaterThanOrEqual(of.filter((b) => b.arrives === 0).length);
      expect(there, `${at.tags[s]}'s ${unit}`).toBeLessThanOrEqual(of.length);
    }
    expect(here.length).toBeGreaterThan(0);
  }
  mkdirSync(SHOTS, { recursive: true });
  await inner.evaluate(() => (window as unknown as { __diorama: Diorama }).__diorama.step(20));
  await page.screenshot({ path: `${SHOTS}/${shot}-fight.jpg`, quality: 85 });

  // Fought: volleys and guns are heard, not rifles; one side is beaten.
  const result = (await fight(inner))!;
  expect(result.final).toBe(true);
  const { made } = (await diorama(inner)).sound;
  expect(made['volley'] ?? 0).toBeGreaterThan(0);
  expect((made['rifle'] ?? 0) + (made['gun'] ?? 0)).toBe(0);
  await ended(inner, battle.sides[result.winner]!.name!);
  await page.screenshot({ path: `${SHOTS}/${shot}-end.jpg`, quality: 85 });
  const before = new Map(battle.sides.flatMap((s) => s.formations.map((f) => [f.id, f] as const)));
  expect(result.formations.map((f) => f.id).sort()).toEqual([...before.keys()].sort());

  // Back in the game: each has what the field left it, and the beaten go back.
  await page.frameLocator('[data-testid="battle-overlay-frame"]').getByTestId('diorama-back').click();
  await expect(overlay).toHaveCount(0);
  await expect(page.getByTestId('battle-summary')).toBeVisible();
  const left = await page.evaluate(async (ids) => {
    const { sim } = window.__warsim!;
    return Promise.all(ids.map(async (n) => ({ id: n, again: await sim.gameBattle(n) })));
  }, battle.sides[0].formations.map((f) => f.id));
  expect(left.filter((f) => f.again !== null)).toEqual([]);
  await page.screenshot({ path: `${SHOTS}/${shot}-back.jpg`, quality: 85 });
}

test.describe('a battle of its world by hand', () => {
  test('1848, on a desk: Austria\'s', async ({ page }) => {
    test.setTimeout(900_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await byHand(page, '1848', 'HAB', POWDER_LOOK.shako!, '1848-desk');
  });

  test.describe('on a phone', () => {
    test.use(PHONE);
    test('1805: Napoleon\'s, in the bicorne', async ({ page }) => {
      test.setTimeout(900_000);
      await byHand(page, '1805', 'FRA', POWDER_LOOK.bicorne!, '1805-phone');
    });
  });
});

/** The years a battle of the page's own is drawn from. */
const YEARS = { 1848: [1848, 1878], 1805: [1805, 1814] } as const;

// The page fetches its models once, at the load: a nation picked in the bar, a year drawn by a new battle and a unit set down by God Mode's hand come after it, and what was not fetched is drawn as 1938's foot.
test.describe('a battle of the page\'s own in another time', () => {
  for (const time of ['1848', '1805'] as const)
    test(`of ${time}: whoever is picked and whatever year is drawn, every arm is that nation's of that year`, async ({ page }) => {
      test.setTimeout(300_000);
      const [from, to] = YEARS[time];
      const seedIn = (year: number): number => {
        for (let seed = 1; ; seed++) if (from + Math.floor(hash01(seed, 0x64, 0) * (to - from + 1)) === year) return seed;
      };
      const dressed = (at: ReturnType<Diorama['state']>): number => {
        const year = new Date(at.start).getUTCFullYear();
        for (const b of at.balls) expect(b.look, `${at.tags[b.side]}'s ${b.unit} in ${year}`).toBe(powderLook(b.unit, time, wornIn(time, at.tags[b.side]!, year)));
        return year;
      };
      await page.goto(`/diorama.html?world=${time}&seed=${seedIn(to)}&forces=line_brigade:line_brigade`);
      await ready(page);
      expect(dressed(await diorama(page))).toBe(to);

      // As a player does it: another enemy in the bar, another battle.
      const enemy = page.locator('#hud .controls select').nth(1);
      expect(await enemy.locator('option').evaluateAll((l) => l.map((o) => (o as HTMLOptionElement).value))).toEqual(SETUP_NATIONS_OF[time]);
      await enemy.selectOption('SVE');
      await expect.poll(async () => (await diorama(page)).tags).toEqual(['FRA', 'SVE']);
      const was = (await diorama(page)).start;
      await page.getByRole('button', { name: 'New battle', exact: true }).click();
      await expect.poll(async () => (await diorama(page)).start).not.toBe(was);
      const drawn = dressed(await diorama(page));
      expect(drawn).toBeGreaterThanOrEqual(from);
      expect(drawn).toBeLessThanOrEqual(to);

      // Every nation in the first year and in the last, with every arm set down for it.
      const all = await page.evaluate(({ nations, seeds, units }) => {
        const d = (window as unknown as { __diorama: Diorama }).__diorama;
        return seeds.flatMap((seed) => nations.filter((_, i) => i % 2 === 0).map((west, i) => {
          d.restart(seed, west, nations[2 * i + 1] ?? nations[0]!);
          for (const side of [0, 1] as const) units.forEach((unit, k) => d.add(side, unit, side === 0 ? -16 : 16, 2 * k - units.length));
          return d.state();
        }));
      }, { nations: [...SETUP_NATIONS_OF[time]], seeds: [seedIn(from), seedIn(to)], units: [...POWDER_UNITS] });
      const seen = new Set<string>();
      for (const at of all) {
        const year = dressed(at);
        for (const b of at.balls) seen.add(`${at.tags[b.side]} ${year} ${b.unit}`);
      }
      for (const tag of SETUP_NATIONS_OF[time]) for (const year of [from, to]) for (const unit of POWDER_UNITS) expect(seen, 'seen').toContain(`${tag} ${year} ${unit}`);
    });
});

test.describe('the title\'s single battle', () => {
  for (const [time, years, place, screen] of [
    ['1848', YEARS[1848], 'on a desk', { viewport: { width: 1440, height: 900 } }],
    ['1805', YEARS[1805], 'on a phone', { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }],
  ] as const) test.describe(place, () => {
    test.use(screen);
    test(`in ${time}: its nations, its forces, no aircraft and no sea; and it is fought`, async ({ page }) => {
      test.setTimeout(300_000);
      await page.goto('/');
      const pick = (key: string) => page.getByTestId(`title-battle-${key}`);
      await expect(pick('time')).toHaveValue('1938');
      await expect(pick('air')).toBeVisible();
      await pick('time').selectOption(time);
      await expect(pick('air')).toHaveCount(0);
      expect(await pick('west').locator('option').allTextContents()).toContain('Austria');
      expect(await pick('field').locator('option').evaluateAll((l) => l.map((o) => (o as HTMLOptionElement).value))).not.toContain('sea');
      await pick('west').selectOption('RUE');
      await pick('east').selectOption('OTT');
      await pick('forces').selectOption('brigades');
      await page.getByTestId('title-battle-start').click();
      await page.waitForURL(/diorama\.html/);
      await ready(page);
      const at = await diorama(page);
      expect(at.tags).toEqual(['RUE', 'OTT']);
      // By the capital of the one that holds the ground, as its world's map has it.
      expect(['Battle of St Petersburg', 'Battle of Constantinople']).toContain(at.title);
      const year = new Date(at.start).getUTCFullYear();
      for (const b of at.balls) expect(b.look, `${at.tags[b.side]}'s ${b.unit} in ${year}`).toBe(powderLook(b.unit, time, wornIn(time, at.tags[b.side]!, year)));
      expect(at.balls.some((b) => b.look === POWDER_LOOK.horse)).toBe(true);
      expect(year).toBeGreaterThanOrEqual(years[0]);
      expect(year).toBeLessThanOrEqual(years[1]);
      // The bar names them as their world does, and offers its nations alone.
      const offered = await page.locator('#hud .controls select').first().locator('option').allTextContents();
      expect(offered).toContain('Russia');
      expect(offered).toContain('Turkey');
      expect(offered).not.toContain('Germany');
      await expect(page.locator('#hud a[href*="sea=1"]')).toHaveCount(0);
      const result = (await fight(page))!;
      expect(result.final).toBe(true);
      await ended(page, `nation.${at.tags[result.winner as 0 | 1]}`);
      await page.screenshot({ path: `${SHOTS}/title-${time}.jpg`, quality: 85 });
    });
  });
});
