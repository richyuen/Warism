import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { settle } from './settle';

// ROADMAP R466 (ADR-1392; the user: "Yes" to the cream look for the tags): the tags over formations under 300 m/px were
// near-black with gold figures, one zoom step in from the markers' cream cards (R464). A tag is the same card: cream, a
// fleet's sea-blue, its strength and its name in ink, the bar at its foot as long as its men of its full strength.

const out = path.resolve(import.meta.dirname, '../../docs/evidence/R466');
const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

interface Card { id: number; naval: boolean; picked: boolean; blue: number; white: number; paper: number; ink: number; name: number | null; share: number | null; bar: number }

async function at(page: Page, x: number, y: number, mPerPx: number): Promise<void> {
  await page.evaluate(({ x, y, m }) => {
    const v = window.__warsim!.view!;
    v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / m });
  }, { x, y, m: mPerPx });
  await settle(page);
  await page.waitForTimeout(500);
}

const read = (page: Page): Promise<Card[]> =>
  page.evaluate(() => {
    const v = window.__warsim!.view!;
    const c = document.querySelector<HTMLCanvasElement>('canvas.map-nations')!;
    const g = c.getContext('2d')!;
    const k = c.width / c.clientWidth;
    const lum = (r: number, gr: number, b: number): number => {
      const f = (u: number): number => ((u /= 255) <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(gr) + 0.0722 * f(b);
    };
    const part = (x: number, y: number, w: number, h: number): { paper: number; ink: number; blue: number; white: number } => {
      const px = g.getImageData(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).data;
      let [paper, ink, blue, white] = [0, 0, 0, 0];
      for (let i = 0; i < px.length; i += 4) {
        const l = px[i + 3]! < 200 ? 0.5 : lum(px[i]!, px[i + 1]!, px[i + 2]!);
        if (l > 0.65) {
          paper++;
          if (px[i + 2]! > px[i]! + 15) blue++;
          if (Math.min(px[i]!, px[i + 1]!, px[i + 2]!) > 248) white++;
        }
        if (l < 0.2) ink++;
      }
      return { paper: paper / (px.length / 4), ink, blue: blue / Math.max(1, paper), white: white / Math.max(1, paper) };
    };
    const s = v.unitScale;
    return v.tagRects
      .filter((t) => t.x > 2 && t.y > 2 && t.x + t.w < c.clientWidth - 2 && t.y + t.h < c.clientHeight - 2)
      .map((t) => {
        // The first line right of its flag, and the second, the name.
        const first = part(t.x + 22 * s, t.y + 3 * s, t.w - 25 * s, 10 * s);
        const second = t.short ? null : part(t.x + 4 * s, t.y + 15 * s, t.w - 8 * s, 9 * s);
        const bw = t.w - 6 * s;
        const row = g.getImageData(Math.round((t.x + 3 * s) * k), Math.round((t.y + t.h - 2 * s) * k), Math.round(bw * k), 1).data;
        let bar = 0;
        for (let i = 0; i < row.length; i += 4) if (lum(row[i]!, row[i + 1]!, row[i + 2]!) < 0.35) bar++;
        return { id: t.id, naval: t.naval === true, picked: t.picked, blue: first.blue, white: first.white, paper: first.paper, ink: first.ink, name: second?.ink ?? null, share: t.share ?? null, bar: bar / (row.length / 4) };
      });
  });

function judge(got: readonly Card[], what: string): void {
  console.log(`R466 ${what}: ${got.length} tags, ${got.filter((c) => c.naval).length} of fleets; paper ${Math.min(...got.map((c) => c.paper)).toFixed(2)} at the least, ink ${Math.min(...got.map((c) => c.ink))}, a name's ink ${Math.min(...got.map((c) => c.name ?? 999))}; shares ${got.map((c) => c.share?.toFixed(2)).join(' ')}`);
  expect(got.length, `${what}: tags`).toBeGreaterThan(0);
  for (const c of got) {
    expect(c.paper, `${what}, tag ${c.id}: a light card`).toBeGreaterThan(0.35);
    expect(c.ink, `${what}, tag ${c.id}: its strength in ink`).toBeGreaterThan(4);
    if (c.name !== null) expect(c.name, `${what}, tag ${c.id}: its name in ink`).toBeGreaterThan(8);
    if (c.share !== null) expect(Math.abs(c.bar - Math.min(1, c.share)), `${what}, tag ${c.id}: its bar ${c.bar.toFixed(2)} for ${c.share.toFixed(2)}`).toBeLessThan(0.08);
    if (!c.picked) expect(c.white, `${what}, tag ${c.id}: not lit`).toBeLessThan(0.1);
    if (!c.picked) expect(c.blue > 0.5, `${what}, tag ${c.id}: ${c.naval ? 'a fleet’s card is blue' : 'an army’s is cream'}`).toBe(c.naval);
  }
}

for (const [w, h, look] of [[1280, 800, 'classic'], [1280, 800, 'balls'], [390, 844, 'classic']] as const) {
  test(`the tags are cream cards with ink figures, at ${w} × ${h} (${look})`, async ({ page }) => {
    test.setTimeout(240_000);
    mkdirSync(out, { recursive: true });
    await page.addInitScript((l) => localStorage.setItem('warsim.unitLook', l), look);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/?scenario=1938&paused=1&seed=1938');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
    // A fleet and its harbour, then a war's front a week on, with one formation's panel open.
    const [px, py] = cellOf(-1.1, 50.7, SIZE_1938.w, SIZE_1938.h);
    await at(page, px, py, 250);
    const fleets = await read(page);
    judge(fleets, `portsmouth ${w} ${look}`);
    expect(fleets.some((c) => c.naval), 'a fleet’s tag').toBe(true);
    await page.screenshot({ path: path.join(out, `portsmouth-${look}-${w}.png`) });
    const spot = await page.evaluate(async ([g, p]) => {
      const { sim, view } = window.__warsim!;
      sim.command({ kind: 'declareWar', attacker: g!, defender: p! });
      const tick = (await sim.step(24 * 8)).tick;
      await new Promise<void>((done) => {
        const wait = (): void => (view!.lastTick === tick ? done() : void setTimeout(wait, 5));
        wait();
      });
      const world = await sim.inspect(true);
      // One of Germany's by the border, among Poland's: the nearest pair.
      const [ours, theirs] = [g, p].map((n) => world.formations.filter((q) => q.nation === n && !q.wing && q.elements > 0));
      let best = { id: 0, d: Infinity };
      for (const a of ours!) for (const b of theirs!) if (Math.hypot(a.x - b.x, a.y - b.y) < best.d) best = { id: a.id, d: Math.hypot(a.x - b.x, a.y - b.y) };
      return { id: best.id, at: view!.formationPos(best.id)! };
    }, [id('GER'), id('POL')]);
    for (const m of [220, 60]) {
      await at(page, spot.at[0], spot.at[1], m);
      judge(await read(page), `front ${m} m/px ${w} ${look}`);
      await page.screenshot({ path: path.join(out, `front-${m}-${look}-${w}.png`) });
    }
    // Its panel's formation: a white card, none of the cream in it, and the only one.
    await at(page, spot.at[0], spot.at[1], 220);
    await page.evaluate((f) => {
      window.__warsim!.view!.pickedFormation = f;
      window.__warsim!.view!.requestDraw();
    }, spot.id);
    await page.waitForTimeout(400);
    const lit = (await read(page)).filter((c) => c.picked);
    judge(lit, `the picked, ${w} ${look}`);
    expect(lit.map((c) => c.id)).toEqual([spot.id]);
    expect(lit[0]!.white, 'the picked one is white').toBeGreaterThan(0.6);
    await page.screenshot({ path: path.join(out, `picked-${look}-${w}.png`) });
  });
}
