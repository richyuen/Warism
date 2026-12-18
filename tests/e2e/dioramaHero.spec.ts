import { expect, test } from '@playwright/test';

// ROADMAP R412 (the user, 18 December 2026: "give these heroes their own proper models and animations"): a land hero
// was a tank ball of one on the ordinary tank's model (ADR-1279). Each has its own, fetched only for a battle that
// has it; the page draws it, it marches, fires and the battle is fought with no error.

interface Ball { unit: string; look: string; clip: string; side: number; x: number; out: boolean; fled: boolean; target: number }
interface Hook { ready?: boolean; state(): { balls: Ball[] }; step(n: number): void; pause(on: boolean): void }

const HEROES = [
  ['hero_maus', 'hero-maus'], ['hero_o_i', 'hero-o-i'], ['hero_t28', 'hero-t28'], ['hero_t42', 'hero-t42'], ['hero_tog2', 'hero-tog2'], ['hero_char2c', 'hero-char2c'], ['hero_p100', 'hero-p100'],
] as const;

for (const [unit, look] of HEROES) {
  test(`${unit} in a battle is drawn as ${look}, fetched for it alone, and fights`, async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const fetched: string[] = [];
    page.on('request', (r) => {
      const m = /hero-[a-z0-9-]+(?=[.-][^/]*glb|\.glb)/.exec(r.url());
      if (m) fetched.push(m[0]);
    });
    await page.goto(`/diorama.html?seed=7&west=GER&east=FRA&forces=${unit}%2Binfantry_div:infantry_div&map=meadow&paused=1`);
    await page.waitForFunction(() => (window as unknown as { __diorama?: { ready?: boolean } }).__diorama?.ready === true, undefined, { timeout: 120_000 });
    const balls = await page.evaluate(() => (window as unknown as { __diorama: Hook }).__diorama.state().balls);
    const hero = balls.filter((b) => b.unit === unit);
    expect(hero.length).toBe(1);
    expect(hero[0]!.look).toBe(look);
    // The other tanks are the ordinary tank.
    for (const b of balls) if (b.unit === 'tank_light') expect(b.look).toBe('armour');
    expect([...new Set(fetched)]).toEqual([look]);
    // It marches and fires.
    const fought = await page.evaluate((u) => {
      const d = (window as unknown as { __diorama: Hook }).__diorama;
      d.pause(true);
      const x0 = d.state().balls.find((b) => b.unit === u)!.x;
      // The clips it is seen in, its own: on the march, and at a shot.
      const clips = new Set<string>();
      let aimed = false;
      for (let k = 0; k < 60 && !aimed; k++) {
        d.step(0.5);
        clips.add(d.state().balls.find((b) => b.unit === u)!.clip);
        d.step(20);
        aimed = d.state().balls.find((b) => b.unit === u)!.target >= 0;
      }
      for (let k = 0; k < 1200 && !clips.has('Fire'); k++) {
        d.step(0.1);
        clips.add(d.state().balls.find((b) => b.unit === u)!.clip);
      }
      return { moved: d.state().balls.find((b) => b.unit === u)!.x - x0, aimed, clips: [...clips] };
    }, unit);
    expect(fought.moved).toBeGreaterThan(1);
    expect(fought.aimed).toBe(true);
    expect(fought.clips).toContain('March');
    expect(fought.clips).toContain('Fire');
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });
}

test('a battle with no hero fetches no hero\'s model', async ({ page }) => {
  test.setTimeout(120_000);
  const fetched: string[] = [];
  page.on('request', (r) => {
    if (/hero-[a-z0-9-]+/.test(r.url()) && /glb/.test(r.url())) fetched.push(r.url());
  });
  await page.goto('/diorama.html?seed=7&paused=1');
  await page.waitForFunction(() => (window as unknown as { __diorama?: { ready?: boolean } }).__diorama?.ready === true, undefined, { timeout: 120_000 });
  expect(fetched).toEqual([]);
});

// ROADMAP R416 (the user, 18 December: "let's look at the not done for hero health"): a hero's health was worn in
// the battle and kept by the game (ADR-1341) and the player was shown none of it. Its own bar is over it, always.
test('a hero\'s health is over its ball from the first, and is what the battle has left it', async ({ page }) => {
  test.setTimeout(180_000);
  interface Hero { unit: string; health?: number; healthShown?: number; out: boolean }
  interface HeroHook { state(): { balls: Hero[] }; step(n: number): void; pause(on: boolean): void }
  await page.goto('/diorama.html?seed=7&west=GER&east=FRA&forces=hero_maus:infantry_div%2Binfantry_div&map=meadow&paused=1');
  await page.waitForFunction(() => (window as unknown as { __diorama?: { ready?: boolean } }).__diorama?.ready === true, undefined, { timeout: 120_000 });
  const seen = await page.evaluate(() => {
    const d = (window as unknown as { __diorama: HeroHook }).__diorama;
    d.pause(true);
    d.step(0.1);
    const first = d.state().balls.map((b) => ({ unit: b.unit, health: b.health, shown: b.healthShown }));
    let hurt: { health: number; shown: number } | null = null;
    for (let k = 0; k < 4000 && !hurt; k++) {
      d.step(0.5);
      const b = d.state().balls.find((x) => x.health !== undefined && x.health < 1 && x.health > 0 && !x.out);
      if (b) hurt = { health: b.health!, shown: b.healthShown! };
    }
    return { first, hurt };
  });
  // Whole, its bar full; no other ball has one.
  expect(seen.first.filter((b) => b.health !== undefined).map((b) => [b.unit, b.health, b.shown]).sort()).toEqual([['hero_maus', 1, 1]]);
  expect(seen.hurt).not.toBeNull();
  expect(seen.hurt!.shown).toBeCloseTo(seen.hurt!.health, 6);
});
