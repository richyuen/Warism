import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';
import type { GameBattle } from '../../src/shared/gameBattle';

// ADR-1281: a formation of the player's in a land fight has "Fight this battle" at the top of its panel. The press
// pauses the game, holds it paused, and opens the battle diorama over the game's page on that battle as the sim has
// it. The battle fought to its end, its result is in the game: what each formation has left, the beaten on the
// retreat. Another nation's formation has no such button (the player fights its own side).
// Seed 5381 on day 21, as `fightCamera1938.spec.ts`: formation 386 is in contact.

const ID = 386;

type Diorama = { ready: boolean; step(seconds: number): void; result(): { final: boolean; winner: number; formations: { id: number; lost: number; retreats: boolean; elements: { strength: number }[] }[] } | null };

test('"Fight this battle": the game waits paused under the diorama, and the battle\'s result comes back to it', async ({ page }) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/?scenario=1938&paused=1&seed=5381');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 120_000 });
  await page.evaluate(() => {
    window.__warsim!.settings.nukePause.value = false;
  });
  await page.evaluate(async (n) => {
    const w = window.__warsim!;
    const target = w.view!.lastTick + n;
    await w.sim.step(n);
    await new Promise<void>((done) => {
      const wait = (): void => void (w.view!.lastTick >= target ? done() : setTimeout(wait, 10));
      wait();
    });
  }, 21 * 24);
  await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(ID);
  await expect(page.getByTestId('formation-fight')).toBeVisible();
  // Not the player's: no button.
  await expect(page.getByTestId('formation-diorama')).toHaveCount(0);
  const nation = await page.evaluate((id) => window.__warsim!.view!.formationTitle(id)!.nation, ID);
  await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), nation);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(nation);
  const button = page.getByTestId('formation-diorama');
  await expect(button).toBeVisible();
  // The game runs; the press stops it, and it stays stopped while the battle is fought.
  await page.evaluate(() => window.__warsim!.hud.togglePause());
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(false);
  const camera = (): Promise<{ cx: number; cy: number; scale: number }> => page.evaluate(() => ({ ...window.__warsim!.view!.camera }));
  const from = await camera();
  await button.click();
  const overlay = page.getByTestId('battle-overlay');
  await expect(overlay).toBeVisible();
  // Come to from the map (ADR-1286): the map goes down to the battle while the diorama loads unseen, then it is shown.
  await expect(overlay).toHaveAttribute('data-shown', '1', { timeout: 120_000 });
  expect((await camera()).scale).toBeGreaterThan(from.scale);
  // Down to the formation pressed, where its panel stands (ROADMAP R394; the battle's cell, the middle of one side's
  // men, was up to a cell and a half from it). On a loaded machine the overlay is shown before the map is all the way
  // down: it goes on there.
  const at = await page.evaluate((id) => { const f = window.__warsim!.hud.formationInfo.value!; return f.id === id ? { x: f.x, y: f.y } : null; }, ID);
  expect(at, 'the panel still the formation pressed').not.toBeNull();
  await expect.poll(async () => Math.abs((await camera()).cx - at!.x), { timeout: 15_000 }).toBeLessThan(0.01);
  await expect.poll(async () => Math.abs((await camera()).cy - at!.y), { timeout: 15_000 }).toBeLessThan(0.01);
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  await page.evaluate(() => window.__warsim!.hud.togglePause());
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  const battle = (await page.evaluate(() => window.__warsim!.hud.diorama.value!.battle)) as GameBattle;
  expect(battle.sides[0].formations.map((f) => f.id)).toContain(ID);
  expect(battle.sides[0].formations.concat(battle.sides[1].formations).every((f) => f.arrives === undefined)).toBe(true);
  // The hour the battle was read at, the world's own: the map's last snapshot may be an hour or more behind it.
  const tick = battle.tick;
  // The same battle left to the game is reckoned meanwhile on a copy of the world (ADR-1288; the worker is busy some
  // seconds). The world itself is as it was: the battle read again is the battle handed over, and its hash holds
  // until the result is accepted.
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.diorama.value?.game !== undefined), { timeout: 60_000 }).toBe(true);
  expect(await page.evaluate((id) => window.__warsim!.sim.gameBattle(id), ID)).toEqual(battle);
  const hash = await page.evaluate(async () => (await window.__warsim!.sim.hash()).hash);
  await page.evaluate(() => window.__warsim!.hud.refreshFormation());
  await page.waitForTimeout(500);
  const before = await page.evaluate((id) => window.__warsim!.hud.formationInfo.value!.id === id && window.__warsim!.hud.formationInfo.value!.strength, ID);

  // The diorama, in its frame: the game's battle, with nothing that would change it or fight it again.
  const frame = page.frameLocator('[data-testid="battle-overlay-frame"]');
  const inner = page.frames().find((f) => f.url().includes('diorama.html'))!;
  await inner.waitForFunction(() => (window as unknown as { __diorama?: Diorama }).__diorama?.ready === true, null, { timeout: 120_000 });
  await expect(frame.locator('#hud .controls select').first()).toBeHidden();
  // Fought by its AIs to the end, the beaten let go.
  const fight = (): Promise<ReturnType<Diorama['result']>> =>
    inner.evaluate(async () => {
      const d = (window as unknown as { __diorama: Diorama }).__diorama;
      for (let i = 0; i < 4000 && !d.result()?.final; i++) {
        d.step(1);
        const letGo = document.querySelector<HTMLElement>('[data-testid="diorama-let-go"]');
        if (d.result() && letGo && !letGo.classList.contains('hidden')) letGo.click();
        if (i % 50 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      return d.result();
    });
  expect((await fight())?.final).toBe(true);
  // It was heard (ADR-1289): the press that opened it lets the frame sound, and shots were made of the fight.
  const sound = await inner.evaluate(() => (window as unknown as { __diorama: { state(): { sound: { on: boolean; context: string; made: Record<string, number> } } } }).__diorama.state().sound);
  expect(sound.on).toBe(true);
  expect(sound.context).toBe('running');
  expect(sound.made.rifle! + sound.made.heavy! + sound.made.gun!).toBeGreaterThan(0);
  // Over, and nothing is in the game yet: the result waits for the player (ADR-1283).
  await expect(frame.getByTestId('diorama-back')).toBeVisible({ timeout: 60_000 });
  await expect(overlay).toHaveAttribute('data-done', '');
  // What the hint names is there to press (ROADMAP R500; critic run 102: it named Rematch and New battle).
  const hint = (await inner.evaluate(() => document.querySelector('#hud .hint')?.textContent)) ?? '';
  for (const name of ['Accept result', 'Retry']) {
    expect(hint).toContain(name);
    await expect(frame.locator('.buttons').getByRole('button', { name, exact: true })).toBeVisible();
  }
  expect(hint).not.toMatch(/Rematch|New battle/);
  expect(await page.evaluate(() => window.__warsim!.hud.formationInfo.value?.strength ?? -1)).toBe(before);
  expect(await page.evaluate(async () => (await window.__warsim!.sim.hash()).hash)).toBe(hash);
  // It is called by its place in the game, and each side by the game's name of its nation (ADR-1285).
  const handed = (await page.evaluate(() => window.__warsim!.hud.diorama.value!.battle)) as GameBattle;
  expect(handed.place).toBeTruthy();
  expect(handed.sides.map((s) => typeof s.name)).toEqual(['string', 'string']);
  const brief = (): Promise<{ dice: number; seed: number; map: string; title: string; balls: number }> =>
    inner.evaluate(() => {
      const s = (window as unknown as { __diorama: { state(): { dice: number; seed: number; map: string; title: string; balls: unknown[] } } }).__diorama.state();
      return { dice: s.dice, seed: s.seed, map: s.map, title: s.title, balls: s.balls.length };
    });
  const first = await brief();
  // Fought on its place's own ground (ADR-1290): the cell's, not the hour's.
  expect(await inner.evaluate(() => (window as unknown as { __diorama: { state(): { ground: { seed: number } | null } } }).__diorama.state().ground?.seed)).toBe(handed.ground);
  expect(handed.around).toHaveLength(9);
  expect(first.title).toBe(`Battle of ${handed.place}`);
  // Fought again by a press: from its start, on the same ground with the same forces, its dice its own. No key does it.
  await inner.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r' })));
  expect(await inner.evaluate(() => (window as unknown as { __diorama: Diorama }).__diorama.result()?.final)).toBe(true);
  await frame.getByTestId('diorama-retry-end').click();
  await expect.poll(() => inner.evaluate(() => (window as unknown as { __diorama: Diorama }).__diorama.result())).toBeNull();
  const second = await brief();
  expect(second.dice).not.toBe(first.dice);
  expect({ ...second, dice: 0 }).toEqual({ ...first, dice: 0 });
  // In the fight, Retry asks first.
  await frame.getByTestId('diorama-retry').click();
  await expect(frame.getByTestId('diorama-retry-yes')).toBeVisible();
  await frame.getByTestId('diorama-retry-yes').click();
  const result = await fight();
  expect(result?.final).toBe(true);
  // The end card says what the same battle left to the game would have cost (ADR-1288).
  await expect(frame.locator('#hud .end .lines')).toContainText('Left to the game', { timeout: 60_000 });
  // Its lines count the same men (R352): each side's "of N men left" is its formations' men, as the game's line has them.
  const lines = await frame.locator('#hud .end .lines p').allTextContents();
  const num = (t: string): number => Number(t.replace(/,/g, ''));
  const sides = lines.map((l) => /^(.+?): [\d,]+ of ([\d,]+) men left/.exec(l)).filter((m) => m !== null);
  const game = lines.map((l) => /^Left to the game: .+? would lose [\d,]+ of ([\d,]+), .+? [\d,]+ of ([\d,]+), (?:over|in) (\d+ days?)/.exec(l)).find((m) => m !== null);
  expect(sides.length, lines.join(' | ')).toBe(2);
  expect(game, lines.join(' | ')).toBeTruthy();
  expect([num(sides[0]![2]!), num(sides[1]![2]!)], lines.join(' | ')).toEqual([num(game![1]!), num(game![2]!)]);
  expect(game![3]!, 'one day is "1 day"').not.toBe('1 days');
  const own = lines.map((l) => /: [\d,]+ of ([\d,]+) men lost$/.exec(l)).filter((m) => m !== null);
  expect(own.reduce((n, m) => n + num(m[1]!), 0), lines.join(' | ')).toBe(num(sides[0]![2]!));
  // Accepted: back in the game with it, and the world's own figures are the diorama's.
  await frame.getByTestId('diorama-back').click();
  await expect(overlay).toHaveCount(0);
  // Fought once in an hour (ROADMAP R347, critic run 97): in the hour of the result the battle is handed over no
  // more, to that formation or to another of it, and a press of the button opens nothing.
  expect((await page.evaluate(async () => (await window.__warsim!.sim.hash()).tick))).toBe(tick);
  for (const f of handed.sides[0].formations) expect(await page.evaluate((id) => window.__warsim!.sim.gameBattle(id), f.id), `formation ${f.id} again`).toBeNull();
  expect(await page.evaluate(() => window.__warsim!.hud.fightInDiorama())).toBe(false);
  // The press is not silent (R353): where the button was, the panel says the battle is over.
  await expect(page.getByTestId('formation-diorama-over')).toBeVisible();
  await expect(page.getByTestId('formation-diorama')).toHaveCount(0);
  // And the panel offers it no more: the formation's own, and another's of that battle.
  await expect(page.getByTestId('formation-panel')).toBeVisible();
  await expect(page.getByTestId('formation-diorama')).toHaveCount(0);
  await expect(overlay).toHaveCount(0);
  // What it cost is told over the map (ADR-1287): each side, and the formation that fought, until dismissed.
  const summary = page.getByTestId('battle-summary');
  await expect(summary).toBeVisible();
  await expect(summary).toContainText(`Battle of ${handed.place}`);
  await expect(page.getByTestId('battle-summary-side-0').locator('.battle-summary-row')).toHaveCount(handed.sides[0].formations.length);
  // And the same battle left to the game, reckoned meanwhile on a copy of the world (ADR-1288).
  await expect(page.getByTestId('battle-summary-game-0')).toContainText('Left to the game', { timeout: 60_000 });
  // Counted in men, as the diorama's end card (ROADMAP R382), and opaque: nothing under it reads through (R385).
  await expect(page.getByTestId('battle-summary-side-0').locator('.battle-summary-name')).toContainText(/lost [\d,]+ of [\d,]+ men/);
  for (const i of [0, 1] as const) {
    const told = /lost ([\d,]+) of ([\d,]+) men/.exec((await page.getByTestId(`battle-summary-side-${i}`).locator('.battle-summary-name').textContent()) ?? '');
    const end = /: ([\d,]+) of ([\d,]+) men left/.exec(sides[i]![0]!)!;
    expect([num(told![2]!), num(told![2]!) - num(told![1]!)], `side ${i}: the card against the end card's "${sides[i]![0]}"`).toEqual([num(end[2]!), num(end[1]!)]);
  }
  expect(await summary.evaluate((el) => getComputedStyle(el).backgroundColor)).toMatch(/^rgb\(/);
  await page.screenshot({ path: test.info().outputPath('summary.png') });
  // Inside the window on a phone held sideways too (ROADMAP R361): its rows scroll.
  for (const size of [{ width: 734, height: 343 }, { width: 852, height: 393 }]) {
    await page.setViewportSize(size);
    await expect.poll(async () => {
      const r = (await summary.boundingBox())!;
      return r.x >= 0 && r.y >= 0 && r.x + r.width <= size.width && r.y + r.height <= size.height;
    }, { message: `the summary inside ${size.width} x ${size.height}` }).toBe(true);
    // No row's name printed over its figures (ROADMAP R381; critic run 100, R100-N1: "Squar8,601e infantry division").
    // Where each span's text is drawn (a Range's rects: a span's own box is cut to its column while its text runs on).
    const over = await summary.evaluate((el) => [...el.querySelectorAll('.battle-summary-row')].flatMap((row) => {
      const drawn = (x: Element): DOMRect[] => {
        const r = document.createRange();
        r.selectNodeContents(x);
        return [...r.getClientRects()].filter((q) => q.width > 0);
      };
      const [name, ...figs] = [...row.querySelectorAll(':scope > span')].map(drawn);
      const meets = (a: DOMRect, f: DOMRect): boolean => f.left < a.right - 0.5 && f.right > a.left + 0.5 && f.top < a.bottom - 0.5 && f.bottom > a.top + 0.5;
      return figs.flat().some((f) => name!.some((a) => meets(a, f))) ? [row.textContent ?? ''] : [];
    }));
    expect(over, `rows overprinted at ${size.width} x ${size.height}`).toEqual([]);
    await page.screenshot({ path: test.info().outputPath(`summary-${size.width}x${size.height}.png`) });
  }
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.getByTestId('battle-summary-close').click();
  await expect(summary).toHaveCount(0);
  // The map is back up where it was.
  await expect.poll(async () => Math.abs((await camera()).scale / from.scale - 1), { timeout: 15_000 }).toBeLessThan(0.01);
  expect(await page.evaluate(() => window.__warsim!.hud.refusal.value)).toBe(0);
  const mine = result!.formations.find((f) => f.id === ID)!;
  const left = mine.elements.reduce((n, e) => n + e.strength, 0);
  if (left > 0) await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.strength ?? -1), { timeout: 30_000 }).toBe((before as number) - mine.lost);
  expect(result!.formations.some((f) => f.lost > 0)).toBe(true);
  // No hour of the game's passed; the game is the player's again.
  await expect.poll(() => page.evaluate(() => window.__warsim!.view!.lastTick), { timeout: 15_000 }).toBe(tick);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => window.__warsim!.view!.lastTick)).toBe(tick);
  await page.evaluate(() => window.__warsim!.hud.togglePause());
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(false);
  // A press in a running game that finds its battle gone (ROADMAP R383; critic run 100, R100-N4: the game resumed by
  // itself and the words were gone in 1.7 s): the game stays paused, and the panel says so until the player resumes.
  const quiet = await page.evaluate(async (asked) => {
    const w = window.__warsim!;
    for (let id = 1; id < 6000; id++) if (id !== asked && w.view!.formationTitle(id)?.nation === w.hud.stats.value!.player && (await w.sim.gameBattle(id)) === null) return id;
    return 0;
  }, ID);
  expect(quiet).toBeGreaterThan(0);
  await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), quiet);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(quiet);
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(false);
  expect(await page.evaluate((id) => window.__warsim!.hud.fightInDiorama(id, false), quiet)).toBe(false);
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  await expect(page.getByTestId('formation-diorama-over')).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('formation-diorama-over')).toBeVisible();
  expect(await page.evaluate(() => window.__warsim!.hud.paused.value)).toBe(true);
  await page.evaluate(() => window.__warsim!.hud.togglePause());
  await expect(page.getByTestId('formation-diorama-over')).toHaveCount(0);
});
