import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';

// ROADMAP R290 (the user's report, 4 December 2026: "When I select Maus, and try to move it, the arrow is in the wrong
// place"). At T1 a hero's marker stepped clear of the markers it would cover (R34g), a thin line to its place; its
// order's dashed line still began at the formation's place, under those markers: by Berlin, at another division's
// box three markers below the Maus. Now the line, and the march's arrow, start where the hero's marker stands: since
// ADR-1261 (the user's choice, "Keep heroes on their units") that is its place, with its stack's offset (PLAN 2.7s2).
// Swept: a land hero and a fleet, in both looks (in the balls look a hero's marker is as wide as its vehicle), at the
// zooms of T1, every frame after the view moves; a division's line starts at its formation as ever.

const { w: W, h: H } = SIZE_1938;
const ZOOMS = [400, 700, 1000, 1200, 1500, 1900];
/** The most a stack's offset moves a box from its formation (STACK_RULE_TIGHT's nudge, 13 of a marker's 34 px), and a pixel. */
const NUDGE = 13 + 1;

interface Seen {
  /** The marker's box, CSS px, and its formation's place on the screen. */
  x: number;
  y: number;
  w: number;
  h: number;
  fx: number;
  fy: number;
  /** Where its order's line starts, and where its march's arrow does when it leads one. */
  from: [number, number] | null;
  arrow: [number, number] | null;
}

/** What the last frame drew of formation `id`. */
function seen(page: Page, id: number, draw = true): Promise<Seen | null> {
  return page.evaluate(({ id, draw }) => {
    const v = window.__warsim!.view!;
    if (draw) v.draw();
    const r = v.markerRects.find((m) => m.id === id && m.alpha > 0.5);
    if (!r) return null;
    const c = document.getElementById('map') as HTMLCanvasElement;
    const cam = v.controller.cam;
    const a = v.moveArrows.find((m) => m.ids[0] === id);
    return {
      x: r.x,
      y: r.y,
      w: r.w,
      h: r.h,
      fx: (r.wx - cam.cx) * cam.scale + c.clientWidth / 2,
      fy: (r.wy - cam.cy) * cam.scale + c.clientHeight / 2,
      from: r.orderFrom ?? null,
      arrow: a ? [a.way[0]!, a.way[1]!] : null,
    };
  }, { id, draw });
}

/** Which pixels of the overlay within `ring` px of the box (x, y, w, h), outside it, have the order line's colour: 1 or 0 each, by rows. */
function lineAbout(page: Page, box: { x: number; y: number; w: number; h: number }, ring = 30): Promise<number[]> {
  return page.evaluate(({ box, ring }) => {
    window.__warsim!.view!.draw();
    const c = document.querySelector('canvas.map-nations') as HTMLCanvasElement;
    const k = c.width / c.clientWidth;
    const [x0, y0, x1, y1] = [Math.floor((box.x - ring) * k), Math.floor((box.y - ring) * k), Math.ceil((box.x + box.w + ring) * k), Math.ceil((box.y + box.h + ring) * k)];
    const px = c.getContext('2d')!.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    const out: number[] = [];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = 4 * ((y - y0) * (x1 - x0) + (x - x0));
        const outside = x < box.x * k || x > (box.x + box.w) * k || y < box.y * k || y > (box.y + box.h) * k;
        out.push(outside && px[i + 3]! > 120 && Math.abs(px[i]! - 255) + Math.abs(px[i + 1]! - 232) + Math.abs(px[i + 2]! - 150) < 60 ? 1 : 0);
      }
    }
    return out;
  }, { box, ring });
}

const inside = (s: Seen, p: [number, number]): boolean => p[0] >= s.x && p[0] <= s.x + s.w && p[1] >= s.y && p[1] <= s.y + s.h;
/** How far the middle of the marker's box stands from its formation's place, px: under 0 above it (the box is 26 by 17 of the marker's 26 by 34). */
const off = (s: Seen): number => s.y + (s.w * 17) / 52 - s.fy;

/**
 * Draws until the markers stand still: `id`'s box where it was, for 300 ms and ten frames (a stack's offset eases). Not `settle` (written while a hero's counter on its way as the counters went at the change to T1 kept the
 * view animating for ever, mended at R338): this waits on the markers alone.
 */
async function rest(page: Page, id: number): Promise<void> {
  await page.evaluate(async (id) => {
    const v = window.__warsim!.view!;
    const deadline = performance.now() + 30_000;
    let [still, since, was] = [0, performance.now(), NaN];
    while (still < 10 || performance.now() - since < 300) {
      // (Not by the browser's frames: eight pages at a time they come a few a second.)
      await new Promise((done) => setTimeout(done, 8));
      const now = performance.now();
      v.draw(now);
      const y = v.markerRects.find((m) => m.id === id && m.alpha > 0.5)?.y ?? NaN;
      if (!Object.is(y, was)) [still, since] = [0, now];
      else still++;
      was = y;
      if (now > deadline) throw new Error('the markers did not come to rest in 30 s');
    }
  }, id);
}

async function lookAt(page: Page, id: number, mPerPx: number): Promise<void> {
  await page.evaluate(({ id, mPerPx }) => {
    const v = window.__warsim!.view!;
    const [x, y] = v.formationPos(id)!;
    v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / mPerPx });
  }, { id, mPerPx });
}

for (const [look, seed] of [['classic', 3739], ['balls', 1938]] as const) {
  test(`T1, ${look}, seed ${seed}: a hero's order line and march arrow start at its marker`, async ({ page }, info) => {
    // Eight such pages at a time take 2.3 min each (one alone 16 s).
    test.setTimeout(420_000);
    await page.setViewportSize({ width: 1400, height: 800 });
    await page.addInitScript((look) => localStorage.setItem('warsim.unitLook', look), look);
    await page.goto(`/?scenario=1938&paused=1&seed=${seed}&heroes=on`);
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
    const out = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R290') : info.outputPath();
    mkdirSync(out, { recursive: true });
    const ids = await page.evaluate(() => {
      const v = window.__warsim!.view!;
      const hero = (name: string): number => v.heroFormations().find((f) => v.formationTitle(f)?.name === name) ?? 0;
      const maus = hero('Maus');
      const [mx, my] = v.formationPos(maus)!;
      // A German division by the Maus: the nearest that is no hero.
      const division = v
        .formationsOf(v.formationTitle(maus)!.nation)
        .filter((id) => id !== maus && !v.formationAfloat(id) && !v.heroFormations().includes(id))
        .map((id) => [id, Math.hypot(v.formationPos(id)![0] - mx, v.formationPos(id)![1] - my)] as const)
        .sort((a, b) => a[1] - b[1])[0]![0];
      return { maus, bismarck: hero('Bismarck'), division };
    });
    expect(ids.maus, 'the Maus').toBeGreaterThan(0);
    expect(ids.bismarck, 'Bismarck').toBeGreaterThan(0);
    // The Maus and the division to Stettin, Bismarck into the Baltic: each on its way two hours on.
    const [sx, sy] = cellOf(14.55, 53.43, W, H);
    const [bx, by] = cellOf(15.5, 55.0, W, H);
    await page.evaluate(({ ids, sx, sy, bx, by }) => {
      const { sim } = window.__warsim!;
      sim.command({ kind: 'moveFormation', id: ids.maus, x: sx, y: sy });
      sim.command({ kind: 'moveFormation', id: ids.division, x: sx, y: sy });
      sim.command({ kind: 'moveFormation', id: ids.bismarck, x: bx, y: by });
      sim.step(2);
    }, { ids, sx, sy, bx, by });
    await page.waitForFunction(() => (window.__warsim!.view?.lastTick ?? 0) >= 2, null, { timeout: 60_000 });
    for (const id of [ids.maus, ids.division, ids.bismarck]) expect(await page.evaluate((id) => window.__warsim!.view!.formationMoving(id), id), `${id} on its way`).toBe(true);

    let nudged = 0;
    const rows: string[] = [];
    for (const [name, id] of [['Maus', ids.maus], ['Bismarck', ids.bismarck]] as const) {
      // Selected, as the user had it (a fleet's line is drawn with nothing selected too).
      await page.evaluate((id) => void (window.__warsim!.view!.pickedFormation = id), id);
      for (const m of ZOOMS) {
        await lookAt(page, id, m);
        // Every frame after the view moves: the line starts in its box.
        // (Drawn here 16 ms apart, not by the browser's frames: eight pages at a time those come a few a second.)
        for (let frame = 0; frame < 12; frame++) {
          await page.evaluate(() => new Promise((done) => setTimeout(done, 16)));
          const s = await seen(page, id);
          if (s) expect(s.from !== null && inside(s, s.from), `${name} at ${m} m/px, frame ${frame}: its line starts in its marker's box (${JSON.stringify(s)})`).toBe(true);
        }
        await rest(page, id);
        const s = (await seen(page, id))!;
        expect(s, `${name}'s marker at ${m} m/px`).not.toBeNull();
        expect(s.from, `${name}'s line at ${m} m/px`).not.toBeNull();
        expect(inside(s, s.from!), `${name} at ${m} m/px: its line starts in its marker's box (${JSON.stringify(s)})`).toBe(true);
        // Its march's arrow, where it leads one (a fleet has none): from its marker too.
        if (s.arrow) expect(inside(s, s.arrow), `${name} at ${m} m/px: its arrow starts in its marker's box (${JSON.stringify(s)})`).toBe(true);
        // Its marker on its place (ADR-1261), off it by no more than a stack's offset; its line from the box's middle.
        const d = Math.hypot(s.x + s.w / 2 - s.fx, off(s));
        expect(d, `${name} at ${m} m/px: its marker's distance from its place, px (${JSON.stringify(s)})`).toBeLessThanOrEqual(NUDGE);
        if (d > 1) nudged++;
        expect(Math.hypot(s.from![0] - (s.x + s.w / 2), s.from![1] - (s.y + (s.w * 17) / 52)), `${name} at ${m} m/px: its line starts at its box's middle (${JSON.stringify(s)})`).toBeLessThan(0.01);
        rows.push(`${look} ${name} ${m} m/px: marker ${off(s).toFixed(0)} px from its place, line from ${s.from![0].toFixed(0)},${s.from![1].toFixed(0)}, box ${s.x.toFixed(0)},${s.y.toFixed(0)} ${s.w.toFixed(0)}x${s.h.toFixed(0)}${s.arrow ? `, arrow from ${s.arrow[0].toFixed(0)},${s.arrow[1].toFixed(0)}` : ''}`);
        if (m === 700 || m === 1500) await page.screenshot({ path: path.join(out, `${name.toLowerCase()}-${look}-${m}m.png`), clip: { x: 400, y: 100, width: 600, height: 600 } });
      }
    }
    // What is drawn (the land hero's line is its selection's): pixels of the line's colour about its box that are not
    // there with it not selected (the numbers of the markers beside it have that colour too); its frame, 6 px about the
    // box, lies over the line: within 30 px. Read in every view: since ADR-1261 the marker stands on its place, so no view
    // is skipped for a marker within 60 px of it (when it stood clear, a line from the formation could have been read).
    // Read last: a canvas that was read is drawn by the CPU from then on.
    let lines = 0;
    await page.evaluate((id) => void (window.__warsim!.view!.pickedFormation = id), ids.maus);
    for (const m of [700, 1200]) {
      await lookAt(page, ids.maus, m);
      await rest(page, ids.maus);
      const s = (await seen(page, ids.maus))!;
      const drawn = await lineAbout(page, s);
      await page.evaluate(() => void (window.__warsim!.view!.pickedFormation = 0));
      const bare = await lineAbout(page, s);
      await page.evaluate((id) => void (window.__warsim!.view!.pickedFormation = id), ids.maus);
      const own = drawn.filter((v, i) => v === 1 && bare[i] === 0).length;
      expect(own, `the Maus at ${m} m/px: the line's pixels about its marker (${JSON.stringify(s)})`).toBeGreaterThanOrEqual(6);
      rows.push(`${look} Maus ${m} m/px: ${own} px of its line within 30 px of its marker`);
      lines++;
    }
    expect(lines, "views in which the line's pixels were read").toBe(2);
    process.stderr.write(`R290:\n${rows.join('\n')}\n`);
    // (No count of views in which a hero stood clear of its place, over, under or beside it: ADR-1261 took the step away.)
    process.stderr.write(`R290 ${look}: ${nudged} views of a hero off its place by its stack's offset\n`);

    // A division's line starts at its formation, as ever.
    await page.evaluate((id) => void (window.__warsim!.view!.pickedFormation = id), ids.division);
    for (const m of [700, 1200]) {
      await lookAt(page, ids.division, m);
      await rest(page, ids.division);
      const s = await seen(page, ids.division);
      // In a stack its lead's marker stands for it: nothing of its own to read.
      if (!s?.from) continue;
      expect(Math.hypot(s.from[0] - s.fx, s.from[1] - s.fy), `the division's line at ${m} m/px starts at its formation`).toBeLessThan(0.01);
    }
  });
}
