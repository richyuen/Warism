import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';

// ROADMAP R291 (found at R290; R288c's): a hero's marker steps clear of the markers it would cover (R34g), and since
// R288c on from there while it covers one, by its vehicle's width in the ball look: by Berlin at the start of 1938 the
// Maus's marker stood 106 to 341 px under its place (at 1,500 m/px south of Prague, 500 km from Berlin), 70 to 166 px
// in Classic. Now no further than HERO_REACH of its heights (136 px): over or under the others, or beside its place,
// where a place that near is clear. Swept: every hero, both looks, the zooms of T1, at the start and a month into
// seed 56951 (R125's wheel run, the world R131's marker leapt in).

/** HERO_REACH × MARKER_H × the heroes' twice, and a pixel. */
const REACH = 2 * 34 * 2 + 1;

interface Seen {
  /** How far the middle of its box stands from its formation's place, px: across (under 0: left) and down (under 0: over it). */
  dx: number;
  dy: number;
  /** How much of the other markers it is drawn over, px², by its picture's width (`PlacedMarker.covers`). */
  covers: number;
  /** The markers its box lies over: each one's formations and a point of it outside the hero's box, if it has one. */
  under: { members: number[]; at: [number, number] | null }[];
}

function seen(page: Page, id: number): Promise<Seen | null> {
  return page.evaluate((id) => {
    const v = window.__warsim!.view!;
    v.draw();
    const all = v.markerRects.filter((m) => m.alpha > 0.5);
    const r = all.find((m) => m.id === id);
    if (!r) return null;
    const c = document.getElementById('map') as HTMLCanvasElement;
    const cam = v.controller.cam;
    const fx = (r.wx - cam.cx) * cam.scale + c.clientWidth / 2;
    const fy = (r.wy - cam.cy) * cam.scale + c.clientHeight / 2;
    const inside = (x: number, y: number): boolean => x >= r.x - 2 && x <= r.x + r.w + 2 && y >= r.y - 2 && y <= r.y + r.h + 2;
    const under = all
      .filter((o) => o.id !== id && o.x < r.x + r.w && r.x < o.x + o.w && o.y < r.y + r.h && r.y < o.y + o.h)
      .map((o) => {
        const pts = [0.5, 0.15, 0.85].flatMap((px) => [0.25, 0.1, 0.4].map((py) => [o.x + o.w * px, o.y + o.h * py] as [number, number]));
        return { members: [...o.members], at: pts.find(([x, y]) => !inside(x, y) && x > 0 && y > 0 && x < c.clientWidth && y < c.clientHeight) ?? null };
      });
    return { dx: r.x + r.w / 2 - fx, dy: r.y + (r.w * 17) / 52 - fy, covers: r.covers ?? 0, under };
  }, id);
}

/** Draws until no hero's marker is on its way and `id`'s box is where it was, for 300 ms and ten frames (R290's wait). */
async function rest(page: Page, id: number): Promise<void> {
  await page.evaluate(async (id) => {
    const v = window.__warsim!.view!;
    const deadline = performance.now() + 30_000;
    let [still, since, was] = [0, performance.now(), NaN];
    while (still < 10 || performance.now() - since < 300) {
      await new Promise((done) => setTimeout(done, 8));
      const now = performance.now();
      v.draw(now);
      const r = v.markerRects.find((m) => m.id === id && m.alpha > 0.5);
      const at = r ? r.x * 4096 + r.y : NaN;
      if (v.heroLifts.animating() || !Object.is(at, was)) [still, since] = [0, now];
      else still++;
      was = at;
      if (now > deadline) throw new Error('the markers did not come to rest in 30 s');
    }
  }, id);
}

const CASES = [
  { seed: 3739, hours: 2, zooms: [400, 700, 1000, 1200, 1500, 1900] },
  { seed: 56951, hours: 30 * 24, zooms: [500, 900, 1300, 1758] },
] as const;

for (const { seed, hours, zooms } of CASES) {
  for (const look of ['classic', 'balls'] as const) {
    test(`T1, ${look}, seed ${seed} after ${hours} h: every hero's marker within reach of its place`, async ({ page }, info) => {
      test.setTimeout(600_000);
      await page.setViewportSize({ width: 1400, height: 800 });
      await page.addInitScript((look) => localStorage.setItem('warsim.unitLook', look), look);
      await page.goto(`/?scenario=1938&paused=1&seed=${seed}&heroes=on`);
      await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
      await page.evaluate((hours) => window.__warsim!.sim.step(hours), hours);
      await page.waitForFunction((hours) => (window.__warsim!.view?.lastTick ?? 0) >= hours, hours, { timeout: 300_000 });
      const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R291') : info.outputPath();
      mkdirSync(out, { recursive: true });
      const heroes = await page.evaluate(() => {
        const v = window.__warsim!.view!;
        return v.heroFormations().map((id) => ({ id, name: v.formationTitle(id)?.name ?? `${id}` }));
      });
      expect(heroes.length, 'heroes in the world').toBeGreaterThanOrEqual(10);
      const cb = (await page.locator('canvas').first().boundingBox())!;
      const rows: string[] = [];
      let [views, stoodOff, beside, covering, far, hidden, clicks] = [0, 0, 0, 0, 0, 0, 0];
      for (const { id, name } of heroes) {
        for (const m of zooms) {
          const look1 = async (): Promise<void> => {
            await page.evaluate(({ id, m }) => {
              const v = window.__warsim!.view!;
              const [x, y] = v.formationPos(id)!;
              v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / m });
            }, { id, m });
            await rest(page, id);
          };
          await look1();
          const s = await seen(page, id);
          expect(s, `${name}'s marker at ${m} m/px`).not.toBeNull();
          views++;
          const d = Math.hypot(s!.dx, s!.dy);
          far = Math.max(far, d);
          expect(d, `${name} at ${m} m/px: its marker's distance from its place, px`).toBeLessThanOrEqual(REACH);
          if (d > 1) stoodOff++;
          if (Math.abs(s!.dx) > 1) beside++;
          if (s!.covers > 0 || s!.under.length > 0) {
            covering++;
            rows.push(`${look} ${seed} ${name} ${m} m/px: ${s!.dx.toFixed(0)}, ${s!.dy.toFixed(0)} px from its place, over ${s!.under.length} markers' boxes, ${s!.covers.toFixed(0)} px² by its picture`);
            await page.screenshot({ path: path.join(out, `over-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${look}-${seed}-${m}m.png`), clip: { x: 400, y: 100, width: 600, height: 600 } });
            // A marker under the hero's still opens with a click on what of it shows (R34g: every click opened Bismarck).
            for (const o of s!.under) {
              if (!o.at) {
                hidden++;
                continue;
              }
              await page.mouse.click(cb.x + o.at[0], cb.y + o.at[1]);
              await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formation.value), { message: `${name} at ${m} m/px: a click on the marker under it`, timeout: 5_000 }).not.toBe(0);
              expect(o.members, `${name} at ${m} m/px: the click on the marker under it opened one of its formations`).toContain(await page.evaluate(() => window.__warsim!.hud.formation.value));
              clicks++;
              await page.evaluate(() => window.__warsim!.hud.selectFormation(0));
              await look1();
            }
          }
        }
      }
      // The first hero that stands beside its place, and the Maus, drawn (the evidence).
      process.stderr.write(`R291 ${look} seed ${seed} after ${hours} h: ${views} views of ${heroes.length} heroes; ${stoodOff} off its place, ${beside} beside it, at most ${far.toFixed(0)} px; ${covering} over a marker (${clicks} of those opened by a click, ${hidden} with no point outside the hero's box)\n${rows.join('\n')}\n`);
      expect(stoodOff, 'views in which a hero stood clear of its place (the case is there)').toBeGreaterThan(5);
      // Over a marker in few of the views (the cost of the reach, ADR-1218), and never one hidden whole.
      expect(covering, "views with a marker under the hero's").toBeLessThanOrEqual(Math.ceil(views * 0.05));
      expect(hidden, "markers with no point outside the hero's box").toBe(0);
    });
  }
}
