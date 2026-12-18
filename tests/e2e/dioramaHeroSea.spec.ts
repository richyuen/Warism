import { expect, test } from '@playwright/test';

// ROADMAP R413 (the user, 18 December 2026: "Add sea heroes to the diorama… give these heroes their own proper models
// and animations"): a hero ship has its own model, fetched only for a battle that has it, and clips as no other ship
// has: at rest, at a salvo, and going down its own way.

interface Ship { unit: string; look: string; clip: string; out: string | null; side: number }
interface Hook { ready?: boolean; state(): { ships: Ship[]; over: unknown }; step(s: number): void; pause(on: boolean): void }

// Each hero on the west of seed 7 against another on the east, where the west's goes down: its own `Sink` is seen.
const HEROES = [
  ['hero_bismarck', 'hero-bismarck', 'hero_hood'], ['hero_yamato', 'hero-yamato', 'hero_iowa'], ['hero_iowa', 'hero-iowa', 'hero_yamato'],
  ['hero_sovetsky_soyuz', 'hero-sovetsky-soyuz', 'hero_bismarck'], ['hero_hood', 'hero-hood', 'hero_bismarck'],
  ['hero_richelieu', 'hero-richelieu', 'hero_roma'], ['hero_roma', 'hero-roma', 'hero_richelieu'],
] as const;

for (const [unit, look, against] of HEROES) {
  test(`${unit} in a sea battle is drawn as ${look}, fetched for it alone, fires and goes down by its own clips`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const fetched = new Set<string>();
    page.on('request', (r) => {
      const m = /hero-[a-z0-9-]+?(?=(-[A-Za-z0-9_]{6,})?\.glb)/.exec(r.url());
      if (m) fetched.add(m[0]);
    });
    await page.goto(`/diorama.html?sea=1&seed=7&west=GER&east=ENG&heroes=${unit}:${against}&paused=1`);
    await page.waitForFunction(() => (window as unknown as { __sea?: { ready?: boolean } }).__sea?.ready === true, undefined, { timeout: 120_000 });
    const ships = await page.evaluate(() => (window as unknown as { __sea: Hook }).__sea.state().ships);
    const hero = ships.filter((s) => s.unit === unit);
    expect(hero.length).toBe(1);
    expect(hero[0]!.look).toBe(look);
    expect(hero[0]!.clip).toBe('Idle');
    // A ship that is no hero is its class's, with no clip; no model is fetched but the battle's heroes'.
    for (const s of ships) if (!s.unit.startsWith('hero_')) expect(s.clip).toBe('');
    expect([...fetched]).toContain(look);
    expect([...fetched].every((f) => ships.some((x) => x.look === f))).toBe(true);
    const seen = await page.evaluate((u) => {
      const d = (window as unknown as { __sea: Hook }).__sea;
      d.pause(true);
      const clips = new Set<string>();
      let out: string | null = null;
      for (let k = 0; k < 6000 && out === null && d.state().over === null; k++) {
        d.step(0.25);
        const h = d.state().ships.find((s) => s.unit === u)!;
        clips.add(h.clip);
        out = h.out;
      }
      d.step(0.5);
      return { clips: [...clips], out, after: d.state().ships.find((s) => s.unit === u)!.clip };
    }, unit);
    expect(seen.clips).toContain('Fire');
    expect(seen.clips).toContain('Hit');
    expect(seen.out).toBe('sunk');
    expect(seen.after).toBe('Sink');
    expect(errors).toEqual([]);
  });
}

test('a sea battle with no hero fetches no hero\'s model', async ({ page }) => {
  test.setTimeout(120_000);
  const fetched: string[] = [];
  page.on('request', (r) => {
    if (/hero-[a-z0-9-]+/.test(r.url()) && /glb/.test(r.url())) fetched.push(r.url());
  });
  await page.goto('/diorama.html?sea=1&seed=7&paused=1');
  await page.waitForFunction(() => (window as unknown as { __sea?: { ready?: boolean } }).__sea?.ready === true, undefined, { timeout: 120_000 });
  expect(fetched).toEqual([]);
});
