import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';
import { settle } from './settle';

// ROADMAP R464 (ADR-1390): the T1 markers' plates were dark with gold figures, beside the cream tokens of R457. A
// marker's plate, its stack's tag and its retreat's badge are the tokens' cards: cream (a fleet's sea-blue) with ink
// figures, the bar on it as long as its men of its full strength.

const out = path.resolve(import.meta.dirname, '../../docs/evidence/R464');
const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;

interface Card { id: number; share: number; paper: number; ink: number; bar: number; barContrast: number; tagPaper: number | null; tagInk: number | null; badgePaper: number | null; badgeInk: number | null }

async function open(page: Page, w: number, h: number, look: string): Promise<void> {
  mkdirSync(out, { recursive: true });
  await page.addInitScript((l) => localStorage.setItem('warsim.unitLook', l), look);
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
}
async function at(page: Page, x: number, y: number, mPerPx: number): Promise<void> {
  await page.evaluate(({ x, y, m }) => {
    const v = window.__warsim!.view!;
    v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / m });
  }, { x, y, m: mPerPx });
  await settle(page);
}

/** The cards in view that no other marker's box, card or tag is on, read from the canvas they are drawn on. */
const cards = (page: Page): Promise<Card[]> =>
  page.evaluate(() => {
    const v = window.__warsim!.view!;
    const c = document.querySelector<HTMLCanvasElement>('canvas.map-nations')!;
    const g = c.getContext('2d')!;
    const k = c.width / c.clientWidth;
    const lum = (r: number, gr: number, b: number): number => {
      const f = (u: number): number => ((u /= 255) <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4);
      return 0.2126 * f(r) + 0.7152 * f(gr) + 0.0722 * f(b);
    };
    /** The share of a box's pixels that are paper, and how many are ink. */
    const read = (x: number, y: number, w: number, h: number): { paper: number; ink: number } => {
      const px = g.getImageData(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).data;
      let [paper, ink] = [0, 0];
      for (let i = 0; i < px.length; i += 4) {
        const l = px[i + 3]! < 200 ? 0.5 : lum(px[i]!, px[i + 1]!, px[i + 2]!);
        if (l > 0.65) paper++;
        if (l < 0.2) ink++;
      }
      return { paper: paper / (px.length / 4), ink };
    };
    const all = v.markerRects.filter((m) => m.alpha > 0.5);
    const got: Card[] = [];
    for (const m of all) {
      if (m.w > 30 * v.unitScale || m.x < 12 || m.y < 60 || m.x + m.w > c.clientWidth - 12 || m.y + m.h > c.clientHeight - 60) continue;
      const near = all.some((o) => o !== m && o.x < m.x + m.w + 24 && m.x < o.x + o.w + 24 && o.y < m.y + m.h + 16 && m.y < o.y + o.h + 16);
      if (near) continue;
      const s = m.w / 26;
      const [px, py] = [m.x - 4 * s, m.y + 17 * s];
      const number = read(px + 2 * s, py + 4 * s, 30 * s, 12 * s);
      // The bar's row: how far its strong colour runs, against the paper right under it.
      const row = g.getImageData(Math.round((px + 1) * k), Math.round((py + 2 * s) * k), Math.round(32 * s * k), 1).data;
      let bar = 0;
      let worst = 99;
      const under = g.getImageData(Math.round((px + 2) * k), Math.round((py + 3.6 * s) * k), 1, 1).data;
      const paper = lum(under[0]!, under[1]!, under[2]!);
      for (let i = 0; i < row.length; i += 4) {
        const l = lum(row[i]!, row[i + 1]!, row[i + 2]!);
        if (l > 0.35) continue;
        bar++;
        if (i > 4 && i / 4 < row.length / 4 * m.share - 3) worst = Math.min(worst, (paper + 0.05) / (l + 0.05));
      }
      const tag = m.tag ? read(m.tag.x + 1.5, m.tag.y + 1.5, m.tag.w - 3, m.tag.h - 3) : null;
      const badge = m.retreating ? read(m.x - 3 * s, m.y - 5 * s, 9 * s, 9 * s) : null;
      got.push({ id: m.id, share: m.share, paper: number.paper, ink: number.ink, bar: bar / (row.length / 4), barContrast: worst, tagPaper: tag?.paper ?? null, tagInk: tag?.ink ?? null, badgePaper: badge?.paper ?? null, badgeInk: badge?.ink ?? null });
    }
    return got;
  });

function judge(got: readonly Card[], what: string): void {
  console.log(`R464 ${what}: ${got.length} cards clear; paper ${Math.min(...got.map((c) => c.paper)).toFixed(2)} at the least, ink ${Math.min(...got.map((c) => c.ink))}, bar's contrast ${Math.min(...got.map((c) => c.barContrast)).toFixed(1)}; ${got.filter((c) => c.tagPaper !== null).length} tags, ${got.filter((c) => c.badgePaper !== null).length} badges; shares ${got.map((c) => c.share.toFixed(2)).join(' ')}`);
  for (const c of got) {
    expect(c.paper, `${what}, marker ${c.id}: a light card`).toBeGreaterThan(0.35);
    expect(c.ink, `${what}, marker ${c.id}: figures in ink`).toBeGreaterThan(4);
    expect(Math.abs(c.bar - c.share), `${what}, marker ${c.id}: its bar ${c.bar.toFixed(2)} for ${c.share.toFixed(2)}`).toBeLessThan(0.08);
    expect(c.barContrast, `${what}, marker ${c.id}: its bar on the card`).toBeGreaterThanOrEqual(3);
    if (c.tagPaper !== null) expect([c.tagPaper > 0.35, c.tagInk! > 4], `${what}, marker ${c.id}: its tag`).toEqual([true, true]);
    if (c.badgePaper !== null) expect([c.badgePaper > 0.35, c.badgeInk! > 2], `${what}, marker ${c.id}: its badge`).toEqual([true, true]);
  }
}

for (const [w, h, look] of [[1280, 800, 'classic'], [1280, 800, 'balls'], [390, 844, 'classic']] as const) {
  test(`the markers' cards are cream with ink figures, at ${w} × ${h} (${look})`, async ({ page }) => {
    test.setTimeout(240_000);
    await open(page, w, h, look);
    let clear = 0;
    for (const [place, lon, lat, m] of [['france', 4, 48, 1400], ['channel', -1, 50.6, 1400], ['poland', 20, 52, 1000]] as const) {
      const [x, y] = cellOf(lon, lat, SIZE_1938.w, SIZE_1938.h);
      await at(page, x, y, m);
      const got = await cards(page);
      judge(got, `${place} ${w} ${look}`);
      clear += got.length;
      await page.screenshot({ path: path.join(out, `${place}-${look}-${w}.png`) });
    }
    expect(clear, 'cards judged').toBeGreaterThan(w > 1000 ? 12 : 3);
  });
}

test('worn formations and those on the retreat: the bar and the badge read on the card', async ({ page }) => {
  test.setTimeout(240_000);
  await open(page, 1280, 800, 'classic');
  const spots = await page.evaluate(async ([g, p]) => {
    const { sim, view } = window.__warsim!;
    sim.command({ kind: 'declareWar', attacker: g!, defender: p! });
    for (let d = 0; d < 60; d++) {
      const tick = (await sim.step(24)).tick;
      await new Promise<void>((done) => {
        const wait = (): void => (view!.lastTick === tick ? done() : void setTimeout(wait, 5));
        wait();
      });
      const back: [number, number][] = [];
      for (const f of view!.formationIds()) {
        const info = await sim.formation(f);
        if (info && info.retreat > 2) back.push([...view!.formationPos(f)!] as [number, number]);
      }
      if (back.length >= 3) return back.slice(0, 4);
    }
    return [];
  }, [id('GER'), id('POL')]);
  expect(spots.length, 'formations on the retreat').toBeGreaterThan(0);
  let [badges, worn] = [0, 0];
  for (const [i, s] of spots.entries()) {
    await at(page, s[0], s[1], 400);
    const got = await cards(page);
    judge(got, `front ${i}`);
    badges += got.filter((c) => c.badgePaper !== null).length;
    worn += got.filter((c) => c.share <= 0.5).length;
    await page.screenshot({ path: path.join(out, `front-${i}.png`) });
  }
  console.log(`R464: ${badges} badges and ${worn} worn formations judged`);
  expect(badges, 'badges judged').toBeGreaterThan(0);
});
