import { mkdirSync } from 'node:fs';
import { expect, test, type Frame, type Page } from '@playwright/test';
import { SAIL_IDS, shipRule } from '../../src/app/diorama/seaRules';
import type {} from '../../src/app/testApi';
import type { GameSeaBattle } from '../../src/shared/gameSeaBattle';
import { cellOf } from '../../src/sim/data/terrain';
import { id1805, id1848 } from '../helpers/risingInvariants';

// ROADMAP R560 (ADR-1462): the diorama's sea under sail. Two squadrons, set down by the editor's command within sight of each other off Portugal, are fought and their result comes
// back: in 1805 from the notice that they have met, on a desk, in 1848 from the fleet's panel, on a phone. And the title's single battle has the sea in 1848 and 1805 too.

const SHOTS = 'docs/evidence/R560';
const PHONE = { viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true };
const LOOKS = ['ship-of-the-line', 'frigate', 'steam-frigate', 'corvette', 'troopship', 'ironclad'];

interface Ship { id: number; side: 0 | 1; fleet: number; unit: string; look: string; out: string | null; hp: number; x: number; z: number }
interface Sea {
  ready: boolean;
  step(seconds: number): void;
  camera(v: { bearing?: number; height?: number; distance?: number; target?: [number, number, number] }): void;
  state(): { seed: number; sail: boolean; smokes: number; minute: number; tags: [string, string]; title: string; over: { winner: 0 | 1 } | null; endShown: boolean; ships: Ship[]; sound: { made: Record<string, number> } };
}
const state = (f: Frame | Page): Promise<ReturnType<Sea['state']>> => f.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state());
const ready = (f: Frame | Page): Promise<unknown> => f.waitForFunction(() => (window as unknown as { __sea?: Sea }).__sea?.ready === true, null, { timeout: 120_000 });
/** The battle by its two AIs, to its end and its card. */
const fight = (f: Frame | Page): Promise<void> =>
  f.evaluate(async () => {
    const s = (window as unknown as { __sea: Sea }).__sea;
    for (let i = 0; i < 400 && !s.state().endShown; i++) {
      s.step(5);
      await new Promise((r) => setTimeout(r, 0));
    }
  });
/** Under way until the first broadsides have been fired: their smoke is over the water, and none of a gun of 1938's is heard. */
async function broadsides(f: Frame | Page): Promise<void> {
  await expect.poll(async () => {
    await f.evaluate(() => (window as unknown as { __sea: Sea }).__sea.step(1));
    return (await state(f)).smokes;
  }, { timeout: 60_000 }).toBeGreaterThan(20);
  const { made } = (await state(f)).sound;
  expect(made['cannon'] ?? 0).toBeGreaterThan(0);
  expect((made['gun'] ?? 0) + (made['heavy'] ?? 0)).toBe(0);
}

interface Meeting { time: '1805' | '1848'; mine: string; his: string; from: 'notice' | 'panel'; shot: string }
/** The player's squadron of the line and an enemy's, in sight of each other: fought by hand to the end, and taken by the game. */
async function byHand(page: Page, { time, mine, his, from, shot }: Meeting): Promise<void> {
  await page.goto(`/?scenario=${time}&seed=1&size=M&paused=1`);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.hud.templates.value.length > 0, null, { timeout: 120_000 });
  const id = time === '1805' ? id1805 : id1848;
  // Where that is on the map, by its middle size.
  const [W, H] = [526, 392];
  const [cx, cy] = cellOf(-11, 41, W, H);
  await page.evaluate(
    async ({ at, mine, his, war, W }) => {
      const { sim, view, hud } = window.__warsim!;
      const { w, h } = (view as unknown as { geo: { w: number; h: number } }).geo;
      const template = hud.templates.value.findIndex((t) => t.nameKey === 'template.line_squadron');
      if (war) sim.command({ kind: 'forceWar', attacker: his, defender: mine });
      await sim.step(1);
      sim.command({ kind: 'setPlayer', nation: mine });
      await sim.step(1);
      const [x, y] = [at[0]! * w, at[1]! * h];
      sim.command({ kind: 'spawnFleet', nation: mine, x, y, template, free: true });
      sim.command({ kind: 'spawnFleet', nation: his, x: x + (0.2 * w) / W, y, template, free: true });
    },
    // (Britain and France are at war as 1805 begins; in 1848 nobody is at sea.)
    { at: [cx / W, cy / H], mine: id(mine), his: id(his), war: time === '1848', W },
  );
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(id(mine));
  // The game pauses itself on the hour they meet (ADR-1295).
  await page.evaluate(() => {
    window.__warsim!.hud.setSpeedLevel(5);
    window.__warsim!.hud.togglePause();
  });
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.paused.value), { timeout: 60_000 }).toBe(true);
  await expect(page.getByTestId('sea-meet')).toBeVisible();
  if (from === 'notice') await page.getByTestId('sea-meet-fight').click();
  else {
    await page.getByTestId('sea-meet-goto').click();
    await page.getByTestId('formation-diorama').click();
  }
  const overlay = page.getByTestId('battle-overlay');
  await expect(overlay).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
  const battle = (await page.evaluate(() => window.__warsim!.hud.diorama.value!.battle)) as GameSeaBattle;
  expect(battle.world).toBe(time);
  expect(battle.sides[0].tag).toBe(mine);
  // Each side's flag goes with it: the diorama's page knows 1938's alone.
  for (const side of battle.sides) expect(side.flag, side.tag).toBeDefined();
  const inner = page.frames().find((f) => f.url().includes('diorama.html'))!;
  await ready(inner);
  const at = await state(inner);
  expect(at.sail).toBe(true);
  expect(at.tags).toEqual([mine, battle.sides[1].tag]);
  for (const side of [0, 1] as const) expect(at.ships.filter((s) => s.side === side).length).toBe(battle.sides[side].fleets.reduce((n, f) => n + f.ships.length, 0));
  expect(at.ships.filter((s) => !LOOKS.includes(s.look))).toEqual([]);
  await broadsides(inner);
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${shot}-fight.jpg`, quality: 85 });
  // Close by, between the two lines' middle ships.
  await inner.evaluate(() => {
    const d = (window as unknown as { __sea: Sea }).__sea;
    const at = [0, 1].map((side) => {
      const line = d.state().ships.filter((s) => s.side === side && !s.out).sort((a, b) => a.z - b.z);
      return line[Math.floor(line.length / 2)]!;
    });
    d.camera({ distance: 0.28, height: 0.3, bearing: -0.4, target: [(at[0]!.x + at[1]!.x) / 2, 0, (at[0]!.z + at[1]!.z) / 2] });
  });
  await page.screenshot({ path: `${SHOTS}/${shot}-near.jpg`, quality: 85 });
  await fight(inner);
  const end = await state(inner);
  expect(end.over).not.toBeNull();
  // The card's headline is brought down after the card is there.
  await expect(inner.locator('.card h1')).toHaveText(end.over!.winner === 0 ? 'Victory' : 'Defeat');
  await inner.waitForFunction(() => document.querySelector('.card h1')!.getAnimations().every((a) => a.playState === 'finished'));
  await page.screenshot({ path: `${SHOTS}/${shot}-end.jpg`, quality: 85 });
  // Taken: the game's fleets have the ships the sea left them.
  await page.frameLocator('[data-testid="battle-overlay-frame"]').getByTestId('sea-to-game').click();
  await expect(overlay).toHaveCount(0);
  await expect(page.getByTestId('battle-summary')).toBeVisible();
  for (const f of battle.sides[0].fleets) {
    const afloat = end.ships.filter((s) => s.fleet === f.id && s.out !== 'sunk').length;
    const now = await page.evaluate(async (id) => (await window.__warsim!.sim.formation(id))?.units.reduce((n, u) => n + u.strength, 0) ?? 0, f.id);
    expect(now, `fleet ${f.id}`).toBe(afloat);
  }
}

test('two squadrons of 1805 meet: the battle is fought under sail from the notice, and comes back', async ({ page }) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await byHand(page, { time: '1805', mine: 'ENG', his: 'FRA', from: 'notice', shot: '1805-sea' });
});

/** The title's single battle on the open sea in `time`, to its end. */
async function fromTitle(page: Page, time: '1848' | '1805', shot: string): Promise<void> {
  await page.goto('/');
  const pick = (key: string) => page.getByTestId(`title-battle-${key}`);
  await pick('time').selectOption(time);
  await pick('field').selectOption('sea');
  await expect(page.getByTestId('title-battle-sea')).toContainText('under sail');
  await pick('west').selectOption('ENG');
  await pick('east').selectOption('RUE');
  await page.getByTestId('title-battle-start').click();
  await page.waitForURL(/diorama\.html\?sea=1/);
  await ready(page);
  const at = await state(page);
  expect(at.sail).toBe(true);
  expect(at.tags).toEqual(['ENG', 'RUE']);
  expect(at.ships.filter((s) => !LOOKS.includes(s.look))).toEqual([]);
  expect(at.ships.some((s) => s.look === 'ship-of-the-line')).toBe(true);
  if (time === '1805') expect(at.ships.filter((s) => s.look === 'steam-frigate')).toEqual([]);
  await expect(page.getByTestId('sea-side-0').locator('.name')).toHaveText('Britain');
  await expect(page.getByTestId('sea-side-1').locator('.name')).toHaveText('Russia');
  await expect(page.locator('.clock')).toContainText(time);
  await expect(page.locator('.clock')).toContainText('wind from the north');
  // A page opened from another has no sound before its first press: that is the browser's rule.
  await page.locator('.clock').click();
  await broadsides(page);
  mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${shot}.jpg`, quality: 85 });
  await fight(page);
  expect((await state(page)).over).not.toBeNull();
}

// The page fetches its models once, at the load: a new battle's ships and those God Mode's hand sets down come after it, and what was not fetched is drawn as a ship of 1938.
for (const time of ['1848', '1805'] as const)
  test(`at sea in ${time}: every ship a new battle brings or God Mode sets down is one of that time's, and drawn as it`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/diorama.html?sea=1&world=${time}&seed=7&paused=1`);
    await ready(page);
    const ofTime = SAIL_IDS.filter((id) => time === '1848' || !shipRule(id).sail!.steam);
    const seen = new Set<string>();
    const look = async (): Promise<ReturnType<Sea['state']>> => {
      const at = await state(page);
      for (const s of at.ships) {
        expect(ofTime).toContain(s.unit);
        expect(s.look, s.unit).toBe(shipRule(s.unit).model);
        seen.add(s.unit);
      }
      return at;
    };
    await look();
    for (let n = 0; n < 6; n++) {
      const was = (await state(page)).seed;
      await page.getByRole('button', { name: 'New battle', exact: true }).click();
      await expect.poll(async () => (await state(page)).seed).not.toBe(was);
      await look();
    }
    // God Mode's hand has every ship of the time with guns, and no steamer before there were any.
    await page.getByTestId('sea-god').click();
    const offered = ofTime.filter((id) => shipRule(id).hard > 0);
    expect(offered).toContain('ship_of_the_line');
    for (const id of SAIL_IDS) await expect(page.getByTestId(`sea-god-${id}`), id).toHaveCount(offered.includes(id) ? 1 : 0);
    for (const [k, unit] of offered.entries()) {
      await page.getByTestId(`sea-god-side-${k % 2}`).click();
      await page.getByTestId(`sea-god-${unit}`).click();
      const n = (await state(page)).ships.length;
      await page.mouse.click(560 + 40 * k, 420);
      await expect.poll(async () => (await state(page)).ships.length).toBe(n + 1);
      expect((await look()).ships.at(-1)!.unit).toBe(unit);
    }
    for (const unit of offered) expect([...seen]).toContain(unit);
  });

test('the title\'s battle at sea in 1848, on a desk; from there to a land battle of the same time', async ({ page }) => {
  test.setTimeout(600_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await fromTitle(page, '1848', 'title-sea-1848');
  // The card of its end lies over the bar: another battle first.
  await page.getByTestId('sea-end').getByRole('button', { name: 'New battle' }).click();
  await page.getByRole('link', { name: 'Land battle' }).click();
  await page.waitForURL(/diorama\.html\?world=1848/);
  await page.waitForFunction(() => (window as unknown as { __diorama?: { ready: boolean } }).__diorama?.ready === true, null, { timeout: 120_000 });
  // And back to the sea of that time.
  await expect(page.getByRole('link', { name: 'Sea battle' })).toHaveAttribute('href', '?sea=1&world=1848');
});

test.describe('on a phone', () => {
  test.use(PHONE);
  test('two squadrons of 1848 meet: the battle is fought from the fleet\'s panel, and comes back', async ({ page }) => {
    test.setTimeout(900_000);
    await byHand(page, { time: '1848', mine: 'ENG', his: 'RUE', from: 'panel', shot: '1848-sea-phone' });
  });
  test('the title\'s battle at sea in 1805', async ({ page }) => {
    test.setTimeout(600_000);
    await fromTitle(page, '1805', 'title-sea-1805-phone');
  });
});
