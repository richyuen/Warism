import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import type { GameSeaBattle } from '../../src/shared/gameSeaBattle';
import { NATIONS_1938 } from '../../src/sim/scenario1938';

// ADR-1294: a fleet of the player's in a fight at sea has "Fight this battle" at the top of its panel, as a formation
// in a land fight has (ADR-1281). The press pauses the game and opens the battle diorama's sea over the game's page
// on that battle as the sim has it. Fought to its end and taken, its result is in the game: the ships each fleet
// has left, the battle over.
// ADR-1295: the running game pauses itself on the hour a fleet of the player's meets the enemy, with a notice that
// has the same button; the battle is fought from there.
// A Japanese battle squadron and a Chinese one (at war from the first day of 1938), set down by the
// editor's command 20 km apart in the open Pacific east of Japan.

const AT = { lon: 152, lat: 30 } as const;
const JAP = NATIONS_1938.findIndex((n) => n.tag === 'JAP') + 1;
const CHI = NATIONS_1938.findIndex((n) => n.tag === 'CHI') + 1;

type Sea = { ready: boolean; step(seconds: number): void; state(): { minute: number; over: unknown; endShown: boolean; ofGame: boolean; title: string; ships: { side: number; out: string | null }[] }; result(): { winner: number; fleets: { id: number; breaks: boolean; ships: { e: number; ships: number }[] }[] } | null };

test('"Fight this battle" on a fleet: the diorama\'s sea opens on the game\'s battle, and its result comes back', async ({ page }) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/?scenario=1938&paused=1&seed=99');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.hud.templates.value.length > 0, null, { timeout: 120_000 });
  await page.evaluate(() => {
    window.__warsim!.settings.nukePause.value = false;
  });
  const started = await page.evaluate(
    async ({ at, jap, chi }) => {
      const { sim, view, hud } = window.__warsim!;
      const { w, h } = (view as unknown as { geo: { w: number; h: number } }).geo;
      const miller = (lat: number): number => 1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180));
      const top = miller(80);
      const bottom = miller(-64.16507274496172);
      const x = ((at.lon + 180) / 360) * w;
      const y = ((top - miller(at.lat)) / (top - bottom)) * h;
      const km = (40075 * Math.cos((at.lat * Math.PI) / 180)) / w;
      const template = (key: string): number => hud.templates.value.findIndex((t) => t.nameKey === key);
      // After the first hour: the month's start at tick 0 lays up the fleets a nation cannot pay for. The player is
      // Japan from an hour before the fleets are there.
      await sim.step(1);
      sim.command({ kind: 'setPlayer', nation: jap });
      const tick = (await sim.step(1)).tick;
      sim.command({ kind: 'spawnFleet', nation: jap, x, y, template: template('template.battle_squadron'), free: true });
      sim.command({ kind: 'spawnFleet', nation: chi, x: x + 20 / km, y, template: template('template.battle_squadron'), free: true });
      return tick;
    },
    { at: AT, jap: JAP, chi: CHI },
  );
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(JAP);
  // The game runs, at Max: the two fleets meet in its first hours, and it pauses itself on the hour they do
  // (ADR-1295; a sea battle's median is two hours of the game, over before a press could be made).
  await page.evaluate(() => {
    window.__warsim!.hud.setSpeedLevel(8);
    window.__warsim!.hud.togglePause();
  });
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.paused.value), { timeout: 60_000 }).toBe(true);
  const notice = page.getByTestId('sea-meet');
  await expect(notice).toBeVisible();
  await expect(page.getByTestId('sea-meet-text')).toContainText('China');
  // On a phone held upright each of its three buttons is 28 px high or more, the game's floor for a finger (R350).
  const desk = page.viewportSize()!;
  await page.setViewportSize({ width: 393, height: 852 });
  for (const id of ['sea-meet-fight', 'sea-meet-goto', 'sea-meet-close']) {
    await expect.poll(async () => (await page.getByTestId(id).boundingBox())?.height ?? 0, { message: id }).toBeGreaterThanOrEqual(28);
  }
  await page.setViewportSize(desk);
  const meet = await page.evaluate(() => window.__warsim!.hud.seaMeet.value!);
  expect(meet.tick - started).toBeLessThanOrEqual(3);
  expect(await page.evaluate(async () => (await window.__warsim!.sim.hash()).tick)).toBe(meet.tick);
  const fleet = meet.fleet;
  const handedNow = (await page.evaluate((id) => window.__warsim!.sim.gameSeaBattle(id), fleet)) as GameSeaBattle | null;
  expect(handedNow, 'the fleet the notice names is in a sea battle').not.toBeNull();
  // "Go to" opens the fleet's panel, which has the button too (ADR-1294).
  await page.getByTestId('sea-meet-goto').click();
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.fight?.sea ?? false), { timeout: 30_000 }).toBe(true);
  await expect(page.getByTestId('formation-diorama')).toBeVisible();
  // Fought from the notice.
  const button = page.getByTestId('sea-meet-fight');
  await button.click();
  const overlay = page.getByTestId('battle-overlay');
  await expect(overlay).toBeVisible();
  await expect(notice).toHaveCount(0);
  await expect(overlay).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  const battle = (await page.evaluate(() => window.__warsim!.hud.diorama.value!.battle)) as GameSeaBattle;
  expect(battle.sea).toBe(true);
  // The player's side first, named as the game names it.
  expect(battle.sides[0].tag).toBe('JAP');
  expect(battle.sides[1].tag).toBe('CHI');
  expect(battle.sides[0].fleets.map((f) => f.id)).toContain(fleet);
  expect(battle.sides.map((s) => typeof s.name)).toEqual(['string', 'string']);
  // The world is as it was while the battle is fought: read again it is the battle handed over.
  expect(await page.evaluate((id) => window.__warsim!.sim.gameSeaBattle(id), fleet)).toEqual(battle);
  const hash = await page.evaluate(async () => (await window.__warsim!.sim.hash()).hash);

  const frame = page.frameLocator('[data-testid="battle-overlay-frame"]');
  const inner = page.frames().find((f) => f.url().includes('diorama.html'))!;
  await inner.waitForFunction(() => (window as unknown as { __sea?: Sea }).__sea?.ready === true, null, { timeout: 120_000 });
  const opened = await inner.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state());
  expect(opened.ofGame).toBe(true);
  // The sea's camera took over from the map's where a ball of each is as wide (ROADMAP R395).
  const over = await inner.evaluate(() => (window as unknown as { __sea: { state(): { tookOver: { ballPx: number } | null } } }).__sea.state().tookOver);
  const mapBall = await page.evaluate(() => window.__warsim!.view!.ballPx);
  console.log(`R395 sea: the map's ball ${mapBall.toFixed(1)} px, the diorama's ${over?.ballPx.toFixed(1)} px`);
  expect(over, 'taken over from the map').not.toBeNull();
  expect(Math.abs(Math.log(over!.ballPx / mapBall)), "a ball's width in the two views").toBeLessThan(0.15);
  // Named as the world names it (ROADMAP R387; critic run 100, R100-N6: "The battle"): off the city nearest it, on its sea.
  expect(battle.place ?? '', 'the city nearest').not.toBe('');
  expect(battle.waters ?? '', 'its sea').not.toBe('');
  expect(opened.title.startsWith(`Battle off ${battle.place}, ${battle.waters}`), opened.title).toBe(true);
  expect(opened.ships.filter((s) => s.side === 0).length).toBe(battle.sides[0].fleets.reduce((n, f) => n + f.ships.length, 0));
  expect(opened.ships.filter((s) => s.side === 1).length).toBe(battle.sides[1].fleets.reduce((n, f) => n + f.ships.length, 0));
  // Shown, its clock runs of itself: the battle is fought whether or not anything steps it.
  await expect.poll(() => inner.evaluate(() => (window as unknown as { __sea: Sea }).__sea.state().minute), { timeout: 30_000 }).toBeGreaterThan(0);
  // A battle of the game's is not thrown away for another: no "New battle" here.
  await expect(frame.getByTestId('sea-again')).toHaveCount(0);
  // Fought by its AIs to the end.
  const result = await inner.evaluate(async () => {
    const d = (window as unknown as { __sea: Sea }).__sea;
    for (let i = 0; i < 2000 && !(d.state().over && d.state().endShown); i++) {
      d.step(2);
      if (i % 25 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    return d.result();
  });
  expect(result).not.toBeNull();
  // Until it is taken the world has none of it.
  expect(await page.evaluate(async () => (await window.__warsim!.sim.hash()).hash)).toBe(hash);
  await expect(overlay).toHaveAttribute('data-done', '');
  await frame.getByTestId('sea-to-game').click();
  await expect(overlay).toHaveCount(0);
  // What it cost is told over the map: each side's ships, and each fleet of the player's a row.
  const summary = page.getByTestId('battle-summary');
  await expect(summary).toBeVisible();
  await expect(summary.locator('.battle-summary-head strong')).toHaveText(`Battle off ${battle.place}, ${battle.waters}`);
  const afloat = (side: 0 | 1): number => battle.sides[side].fleets.reduce((n, f) => n + (result!.fleets.find((r) => r.id === f.id)?.ships.filter((s) => s.ships > 0).length ?? 0), 0);
  const told = await page.evaluate(() => window.__warsim!.hud.dioramaSummary.value!);
  expect(told.winner).toBe(result!.winner);
  expect(told.sides.map((s) => s.left)).toEqual([afloat(0), afloat(1)]);
  expect(told.sides.map((s) => s.before)).toEqual(battle.sides.map((s) => s.fleets.reduce((n, f) => n + f.ships.length, 0)));
  await expect(page.getByTestId('battle-summary-side-0').locator('.battle-summary-row')).toHaveCount(battle.sides[0].fleets.length);
  // The side that won holds the water (ROADMAP R348): no fleet of it falls back but one under half its ships.
  for (const f of told.sides[told.winner]!.formations) expect(f.retreats && 2 * f.left >= f.before, `fleet ${f.id} of the winner`).toBe(false);
  // Fought once in an hour (ROADMAP R347): the same hour, the fleets of that battle are handed over no more.
  for (const f of battle.sides[0].fleets) expect(await page.evaluate((id) => window.__warsim!.sim.gameSeaBattle(id), f.id)).toBeNull();
  await expect(page.getByTestId('formation-diorama')).toHaveCount(0);
  // In the world: the battle is over, and the hour is the same one.
  await expect.poll(() => page.evaluate((id) => window.__warsim!.sim.gameSeaBattle(id), fleet)).toBeNull();
  expect(await page.evaluate(async () => (await window.__warsim!.sim.hash()).hash)).not.toBe(hash);
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  // The game goes on from there, and pauses again only for a meeting at sea a day or more on (one pause a day at
  // most, ADR-1295). The winner holds the water now (R348), so it may well meet the enemy again after that day.
  await page.evaluate(() => window.__warsim!.hud.togglePause());
  await expect
    .poll(async () => page.evaluate(async (until) => window.__warsim!.hud.paused.value || (await window.__warsim!.sim.hash()).tick > until, meet.tick + 20), { timeout: 60_000 })
    .toBe(true);
  const again = await page.evaluate(() => ({ paused: window.__warsim!.hud.paused.value, meet: window.__warsim!.hud.seaMeet.value }));
  if (again.paused) {
    expect(again.meet, 'a pause after the battle is a meeting at sea').not.toBeNull();
    expect(again.meet!.tick - meet.tick, 'a day or more after the last').toBeGreaterThanOrEqual(24);
  } else await page.evaluate(() => window.__warsim!.hud.togglePause());
  await page.getByTestId('battle-summary-close').click();
  await expect(summary).toHaveCount(0);
});
