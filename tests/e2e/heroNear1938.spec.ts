import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';

// ROADMAP R291 (found at R290; R288c's): a hero's marker stepped clear of the markers it would cover (R34g), no further
// than HERO_REACH of its heights. ADR-1261 (the user's choice, 12 December 2026: "Keep heroes on their units") took the
// step away: a hero's marker is drawn on its place, with its stack's offset (PLAN 2.7s2), over the others; what is under
// it is hidden, and a click there opens the formations drawn there in turn (`idsAt`): the top's first, then those under
// it, round. Swept: every hero, both looks, the zooms of T1, at the start and a month into seed 56951 (R125's wheel run,
// the world R131's marker leapt in).

/** The most a stack's offset moves a box from its formation (STACK_RULE_TIGHT's nudge, 13 of a marker's 34 px), and a pixel. */
const NUDGE = 13 + 1;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Seen {
  /** How far the middle of its box stands from its formation's place, px: across (under 0: left) and down (under 0: over it). */
  dx: number;
  dy: number;
  /** Its box, CSS px. */
  box: Box;
  /** The markers its box lies over: each one's formations and a point of it under the hero's box, on the screen. */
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
    const under = all
      .filter((o) => o.id !== id && o.x < r.x + r.w && r.x < o.x + o.w && o.y < r.y + r.h && r.y < o.y + o.h)
      .map((o) => {
        // The middle of where the two boxes meet.
        const at: [number, number] = [(Math.max(r.x, o.x) + Math.min(r.x + r.w, o.x + o.w)) / 2, (Math.max(r.y, o.y) + Math.min(r.y + r.h, o.y + o.h)) / 2];
        const ok = at[0] > 0 && at[1] > 0 && at[0] < c.clientWidth && at[1] < c.clientHeight;
        return { members: [...o.members], at: ok ? at : null };
      });
    // The box's middle: BOX_H / 2 of the box's 26 × 17 (its width × 17 / 52) under its top.
    return { dx: r.x + r.w / 2 - fx, dy: r.y + (r.w * 17) / 52 - fy, box: { x: r.x, y: r.y, w: r.w, h: r.h }, under };
  }, id);
}

/** The formations a click at (sx, sy) opens in turn, as `idsAt` takes them from the boxes drawn: the last drawn first. */
function round(page: Page, sx: number, sy: number): Promise<number[]> {
  return page.evaluate(({ sx, sy }) => {
    const out: number[] = [];
    const rects = window.__warsim!.view!.markerRects;
    for (let i = rects.length - 1; i >= 0; i--) {
      const r = rects[i]!;
      if (sx < r.x || sx > r.x + r.w || sy < r.y || sy > r.y + r.h) continue;
      for (const id of r.members) if (!out.includes(id)) out.push(id);
    }
    return out;
  }, { sx, sy });
}

/** Draws until `id`'s box is where it was, for 300 ms and ten frames (R290's wait). */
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
      if (!Object.is(at, was)) [still, since] = [0, now];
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
    test(`T1, ${look}, seed ${seed} after ${hours} h: every hero's marker on its place, what is under it reached by clicking again`, async ({ page }, info) => {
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
      let [views, nudged, covering, far, hidden, rounds, reached] = [0, 0, 0, 0, 0, 0, 0];
      for (const { id, name } of heroes) {
        // One whole round of clicks for each hero, at the first zoom with a marker under it (each click waits for the view
        // to come to rest); in every other view the formations a click there opens in turn (`idsAt`) are read.
        let clicked = false;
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
          // On its place (ADR-1261): no further from it than its stack's offset takes any marker.
          expect(d, `${name} at ${m} m/px: its marker's distance from its place, px`).toBeLessThanOrEqual(NUDGE);
          if (d > 1) nudged++;
          if (s!.under.length === 0) continue;
          covering++;
          rows.push(`${look} ${seed} ${name} ${m} m/px: ${s!.dx.toFixed(0)}, ${s!.dy.toFixed(0)} px from its place, over ${s!.under.length} markers' boxes`);
          await page.screenshot({ path: path.join(out, `over-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${look}-${seed}-${m}m.png`), clip: { x: 400, y: 100, width: 600, height: 600 } });
          // A marker under the hero's opens by clicking again where the two are drawn (ADR-1261, `idsAt`): each click
          // there opens the next of the formations drawn there, from the top's (the hero, or a hero over it) round to the
          // top's again; the one under it among them.
          for (const o of s!.under) {
            if (!o.at) {
              hidden++;
              continue;
            }
            const ids = await round(page, o.at[0], o.at[1]);
            const where = `${name} at ${m} m/px, a click at ${o.at.map((v) => v.toFixed(0)).join(',')} (${ids.join(', ')})`;
            expect(ids, `${where}: the hero among the formations drawn there`).toContain(id);
            expect(ids.some((f) => o.members.includes(f)), `${where}: the marker under it among them`).toBe(true);
            reached++;
            if (clicked) continue;
            clicked = true;
            await page.evaluate(() => window.__warsim!.hud.selectFormation(0));
            for (let k = 0; k <= ids.length; k++) {
              await page.mouse.click(cb.x + o.at[0], cb.y + o.at[1]);
              const want = ids[k % ids.length];
              await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formation.value), { message: `${where}: click ${k + 1}`, timeout: 5_000 }).toBe(want);
              // The camera follows what a click opens (PLAN 7.183): back to the view of the hero, with it open, so the
              // next click is on the same markers.
              await look1();
            }
            rounds++;
            await page.evaluate(() => window.__warsim!.hud.selectFormation(0));
            await look1();
          }
        }
      }
      process.stderr.write(`R291 ${look} seed ${seed} after ${hours} h: ${views} views of ${heroes.length} heroes; ${nudged} off its place by its stack's offset, at most ${far.toFixed(0)} px; ${covering} over a marker (${reached} markers under one among the formations a click there opens, ${rounds} rounds clicked, ${hidden} with no point to click)\n${rows.join('\n')}\n`);
      // The case is there: in some views a marker is under the hero's, each among what a click there opens in turn, and
      // the rounds clicked.
      expect(covering, "views with a marker under the hero's (the case is there)").toBeGreaterThan(0);
      expect(rounds, 'rounds of clicks over a marker under a hero').toBeGreaterThan(0);
      expect(hidden, 'markers under a hero with no point of the two on the screen').toBe(0);
    });
  }
}
