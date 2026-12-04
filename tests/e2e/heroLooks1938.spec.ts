import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import type {} from '../../src/app/testApi';

// ROADMAP R288 (the user's request, 4 December 2026): a hero looks like the vehicle it is named for, in the
// countryball look too, where its nation's ball is the vehicle's crew; still larger than a division's units.

const EVIDENCE = path.resolve('docs/evidence/R288');
const HEROES = ['Yamato', 'O-I', 'USS Iowa', 'T28', 'Sovetsky Soyuz', 'T-42', 'Bismarck', 'Maus', 'HMS Hood', 'TOG II', 'Richelieu', 'Char 2C', 'Roma', 'P.100 Ercole'];
const TIERS = [
  { tier: 2, m: 150 },
  { tier: 3, m: 15 },
];

async function openWithHeroes(page: Page, look: 'balls' | 'classic'): Promise<void> {
  await page.setViewportSize({ width: 1400, height: 800 });
  await page.goto('/?scenario=1938&paused=1&seed=1938&heroes=on');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  await page.evaluate((look) => window.__warsim!.settings.setUnitLook(look), look);
}

/** Centres the view on hero `name` at `mPerPx` and waits for the tier's sprites; its formation. */
async function lookAtHero(page: Page, name: string, mPerPx: number, tier: number): Promise<number> {
  const id = await page.evaluate(({ name, mPerPx }) => {
    const v = window.__warsim!.view!;
    const id = v.heroFormations().find((f) => v.formationTitle(f)?.name === name) ?? 0;
    const [x, y] = v.formationPos(id)!;
    v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / mPerPx });
    return id;
  }, { name, mPerPx });
  await page.waitForFunction(({ tier, id }) => {
    const v = window.__warsim!.view!;
    if (v.subscription?.tier !== tier || v.elementCount === 0) return false;
    let there = false;
    for (let i = 0; i < v.elementCount; i++) if (v.elementFormation[i] === id) there = true;
    if (!there) return false;
    return tier === 3 ? v.shares.individuals > 0.99 : v.shares.elements > 0.99 && v.shares.individuals < 0.01;
  }, { tier, id }, { timeout: 30_000 });
  await page.waitForTimeout(600);
  return id;
}

/** What the sprite layers draw of hero `id` alone, device px, and what its picture should cover. */
interface Seen {
  /** The box of the pixels drawn (at least 3/8 opaque): left, top, right, bottom, from the view's top left. */
  drawn: [number, number, number, number] | null;
  /** The box its picture's own opaque pixels should have on the screen, by its sprite's place, size and facing. */
  due: [number, number, number, number];
  /** The ball: its middle and the side of its sprite. */
  ball: { x: number; y: number; px: number };
  /** The colour at each eye's middle, at two times of the render clock (a blink is at most one of them). */
  eyes: number[][];
  /** The side of a division's ball here. */
  normalPx: number;
  kind: number;
  right: boolean;
}

/**
 * Hero `id` drawn alone by the sprite layers (`drawUnitLayers(now, true)`), every other instance moved far off for
 * the draw; with `facing` its instance turned to it first; with `pictures` false its ball alone.
 */
async function seeHero(page: Page, id: number, opts: { facing?: number; pictures?: boolean } = {}): Promise<Seen> {
  return page.evaluate(({ id, facing, pictures }) => {
    const v = window.__warsim!.view!;
    const p = (v as unknown as Record<string, { data: Float32Array; count: number; upload(n: number): void }>).elementProxies!;
    let index = -1;
    for (let i = 0; i < v.elementCount; i++) if (v.elementFormation[i] === id) index = i;
    const saved = p.data.slice(0, p.count * 8);
    // Its own instance stays; its turret's too (the ball program must not draw it for a hero).
    const keep = new Set([index]);
    for (let k = 0; k < v.elementTurretOwner.length; k++) if (v.elementTurretOwner[k] === index) keep.add(v.elementCount + k);
    for (let q = 0; q < p.count; q++) if (!keep.has(q)) for (let c = 0; c < 4; c++) p.data[q * 8 + c] = 1e6;
    if (facing !== undefined) for (const q of keep) p.data[q * 8 + 4] = facing;
    p.upload(p.count);
    v.heroPictures = pictures;
    const canvas = document.querySelector('canvas')!;
    const gl = canvas.getContext('webgl2')!;
    const [W, H] = [canvas.width, canvas.height];
    const dpr = W / canvas.clientWidth;
    const read = (now: number): Uint8Array => {
      v.drawUnitLayers(now, true);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    const now = performance.now();
    const a = read(now);
    const b = read(now + 700);
    const sprite = v.heroSprites(v.controller.cam, dpr, 1, [0]).find((s) => s.formation === id)!;
    v.heroPictures = true;
    p.data.set(saved);
    p.upload(p.count);
    v.requestDraw();
    // The box of what was drawn (rows of readPixels run from the bottom).
    let [x0, y0, x1, y1] = [W, H, -1, -1];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[((H - 1 - y) * W + x) * 4 + 3]! >= 96) [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    // The picture's own opaque box in its canvas.
    const art = v.heroSidePicture(sprite.kind);
    const data = art.getContext('2d')!.getImageData(0, 0, art.width, art.height).data;
    let [u0, v0, u1, v1] = [art.width, art.height, -1, -1];
    for (let y = 0; y < art.height; y++) for (let x = 0; x < art.width; x++) if (data[(y * art.width + x) * 4 + 3]! >= 96) [u0, v0, u1, v1] = [Math.min(u0, x), Math.min(v0, y), Math.max(u1, x), Math.max(v1, y)];
    const box = v.heroSideBox(sprite);
    const sx = (box.x1 - box.x0) / art.width;
    const sy = (box.y1 - box.y0) / art.height;
    const [cx, cy] = [W / 2, H / 2];
    const due: [number, number, number, number] = sprite.right
      ? [cx + box.x0 + u0 * sx, cy + box.y0 + v0 * sy, cx + box.x0 + (u1 + 1) * sx, cy + box.y0 + (v1 + 1) * sy]
      : [cx + box.x1 - (u1 + 1) * sx, cy + box.y0 + v0 * sy, cx + box.x1 - u0 * sx, cy + box.y0 + (v1 + 1) * sy];
    // The eyes' middles (`eyeCentres`: across 0.3 toward the facing, 0.12 up, 0.21 apart; ball units of half the sprite's side).
    const half = sprite.ballPx / 2;
    const look = facing ?? v.elementFacing(index);
    const side = Math.cos(look) >= 0 ? 1 : -1;
    const eyes: number[][] = [];
    for (const px of [a, b]) {
      for (const dx of [-0.21, 0.21]) {
        const ex = Math.round(cx + sprite.x + (0.3 * side + dx) * half);
        const ey = Math.round(cy + sprite.y + (-0.12 + 0.14 * Math.sin(look)) * half);
        const o = ((H - 1 - ey) * W + ex) * 4;
        eyes.push([px[o]!, px[o + 1]!, px[o + 2]!, px[o + 3]!]);
      }
    }
    return { drawn: x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1], due, ball: { x: cx + sprite.x, y: cy + sprite.y, px: sprite.ballPx }, eyes, normalPx: sprite.ballPx / 2, kind: sprite.kind, right: sprite.right };
  }, { id, facing: opts.facing, pictures: opts.pictures ?? true });
}

/**
 * Hero `id` among the others: the sprite layers drawn whole and with the hero alone, at one time of the render clock.
 * `under`: the other elements whose place is inside its picture's box; `covered`: the px of the hero drawn alone (opaque)
 * that are another colour in the whole draw, and `of` how many there are.
 */
async function heroOverOthers(page: Page, id: number): Promise<{ under: number; covered: number; of: number }> {
  return page.evaluate((id) => {
    const v = window.__warsim!.view!;
    const p = (v as unknown as Record<string, { data: Float32Array; count: number; upload(n: number): void }>).elementProxies!;
    const canvas = document.querySelector('canvas')!;
    const gl = canvas.getContext('webgl2')!;
    const [W, H] = [canvas.width, canvas.height];
    const dpr = W / canvas.clientWidth;
    const now = performance.now();
    const read = (): Uint8Array => {
      v.drawUnitLayers(now, true);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    const whole = read();
    let index = -1;
    for (let i = 0; i < v.elementCount; i++) if (v.elementFormation[i] === id) index = i;
    const saved = p.data.slice(0, p.count * 8);
    for (let q = 0; q < p.count; q++) if (q !== index) for (let c = 0; c < 4; c++) p.data[q * 8 + c] = 1e6;
    p.upload(p.count);
    const alone = read();
    p.data.set(saved);
    p.upload(p.count);
    v.requestDraw();
    const sprite = v.heroSprites(v.controller.cam, dpr, 1, [0]).find((s) => s.formation === id)!;
    const box = v.heroSideBox(sprite);
    const cam = v.controller.cam;
    let under = 0;
    for (let i = 0; i < v.elementCount; i++) {
      if (i === index) continue;
      const x = (v.elementX[i]! - cam.cx) * cam.scale * dpr;
      const y = (v.elementY[i]! - cam.cy) * cam.scale * dpr;
      if (x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1) under++;
    }
    let [covered, of] = [0, 0];
    for (let o = 0; o < alone.length; o += 4) {
      if (alone[o + 3]! < 255) continue;
      of++;
      if (Math.abs(alone[o]! - whole[o]!) + Math.abs(alone[o + 1]! - whole[o + 1]!) + Math.abs(alone[o + 2]! - whole[o + 2]!) > 6) covered++;
    }
    return { under, covered, of };
  }, id);
}

test('R288a: in the balls look each hero is its own vehicle from the side at T2 and T3, its nation’s ball its crew', async ({ page }) => {
  test.setTimeout(600_000);
  await openWithHeroes(page, 'balls');

  // Fourteen pictures, no two alike: of the pixels either of a pair covers, a quarter or more is in one alone or of
  // another colour in the two (30 or more apart, summed RGB).
  const alike = await page.evaluate(() => {
    const v = window.__warsim!.view!;
    const pictures: Uint8ClampedArray[] = [];
    for (let k = 0; k < 14; k++) {
      const c = v.heroSidePicture(k);
      pictures.push(c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data);
    }
    const out: string[] = [];
    for (let a = 0; a < 14; a++) {
      for (let b = a + 1; b < 14; b++) {
        const [p, q] = [pictures[a]!, pictures[b]!];
        let [either, other] = [0, 0];
        for (let i = 0; i < p.length; i += 4) {
          const [inP, inQ] = [p[i + 3]! >= 128, q[i + 3]! >= 128];
          if (!inP && !inQ) continue;
          either++;
          if (inP !== inQ || Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!) >= 30) other++;
        }
        if (other / either < 0.25) out.push(`${a} and ${b}: ${(other / either).toFixed(3)}`);
      }
    }
    return out;
  });
  expect(alike, 'pictures too alike').toEqual([]);

  const fails: string[] = [];
  const kinds = new Set<number>();
  for (const { tier, m } of TIERS) {
    for (const name of HEROES) {
      const id = await lookAtHero(page, name, m, tier);
      expect(id, `${name}'s formation`).toBeGreaterThan(0);
      if (tier === 3 || name === 'Maus' || name === 'Yamato') await page.screenshot({ path: path.join(EVIDENCE, `a-balls-t${tier}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`), clip: { x: 400, y: 200, width: 600, height: 400 } });
      const s = await seeHero(page, id);
      kinds.add(s.kind);
      const at = `${name} T${tier}`;
      if (!s.drawn) {
        fails.push(`${at}: nothing drawn`);
        continue;
      }
      // What is drawn is the picture and the ball in it: the picture's box, the ball's top above it where it is higher.
      const due = [s.due[0], Math.min(s.due[1], s.ball.y - 0.45 * s.ball.px), s.due[2], s.due[3]];
      const off = s.drawn.map((d, i) => Math.abs(d - due[i]!));
      const slack = Math.max(2, 0.03 * s.ball.px);
      // Its top is a mast's thin line where it has one: under a px wide on a small picture, it is fainter than the box's 3/8.
      const slackOf = (i: number): number => (i === 1 ? Math.max(slack, 0.25 * s.ball.px) : slack);
      if (off.some((d, i) => d > slackOf(i))) fails.push(`${at}: drawn ${s.drawn.map((d) => d.toFixed(0)).join(', ')} where ${due.map((d) => d.toFixed(1)).join(', ')} is due`);
      // Larger than a division's: wider than twice its ball, and the crew's ball itself twice it.
      const w = s.drawn[2] - s.drawn[0];
      if (!(w > 2 * 2 * 0.45 * s.normalPx)) fails.push(`${at}: ${w.toFixed(0)} px wide, a division's ball ${(0.9 * s.normalPx).toFixed(1)}`);
      // Its eyes clear of the picture: white at both middles, at one of two times at least (a blink).
      const white = (c: number[]): boolean => c[0]! > 215 && c[1]! > 215 && c[2]! > 215 && c[3]! > 250;
      // (From a ball of 48 px: under it an eye's white is a px or two inside its outline.)
      if (s.ball.px >= 48 && !((white(s.eyes[0]!) && white(s.eyes[1]!)) || (white(s.eyes[2]!) && white(s.eyes[3]!)))) fails.push(`${at}: eyes ${JSON.stringify(s.eyes)}`);
    }
  }
  expect(kinds.size, 'pictures among the 14 heroes').toBe(14);
  expect(fails).toEqual([]);

  // Turned west, the picture is mirrored and the ball looks west with it; alone, the ball wears no prop and has no barrel.
  for (const name of ['Maus', 'Yamato']) {
    const id = await lookAtHero(page, name, 15, 3);
    const west = await seeHero(page, id, { facing: Math.PI });
    expect(west.right, `${name} turned west`).toBe(false);
    const due = [west.due[0], Math.min(west.due[1], west.ball.y - 0.45 * west.ball.px), west.due[2], west.due[3]];
    for (let i = 0; i < 4; i++) expect(Math.abs(west.drawn![i]! - due[i]!), `${name} turned west, edge ${i}: ${west.drawn} against ${due}`).toBeLessThanOrEqual(Math.max(2, 0.03 * west.ball.px));
    const white = (c: number[]): boolean => c[0]! > 215 && c[1]! > 215 && c[2]! > 215 && c[3]! > 250;
    expect((white(west.eyes[0]!) && white(west.eyes[1]!)) || (white(west.eyes[2]!) && white(west.eyes[3]!)), `${name} turned west: its eyes on the west side ${JSON.stringify(west.eyes)}`).toBe(true);
    const east = await seeHero(page, id, { facing: 0 });
    // The gun is on the other side of the ball.
    expect((east.drawn![2] - east.ball.x) - (east.ball.x - east.drawn![0]), `${name}: its reach ahead and behind, east`).toBeCloseTo((west.ball.x - west.drawn![0]) - (west.drawn![2] - west.ball.x), -1);
    // Among its squadron (Yamato starts inside its own): the hero, ball and vehicle, is over every other ball, none in its hull.
    const over = await heroOverOthers(page, id);
    if (name === 'Yamato') expect(over.under, 'other elements within Yamato’s picture').toBeGreaterThan(0);
    expect(over.of, `${name}: its opaque px`).toBeGreaterThan(1000);
    expect(over.covered, `${name}: px of it under another unit (${over.under} within its picture), of ${over.of}`).toBe(0);
    const alone = await seeHero(page, id, { pictures: false });
    const d = 0.9 * alone.ball.px;
    expect(alone.drawn![2] - alone.drawn![0], `${name}'s ball alone, width`).toBeGreaterThan(d * 0.95);
    expect(alone.drawn![2] - alone.drawn![0], `${name}'s ball alone, width`).toBeLessThan(d * 1.05 + 2);
    expect(alone.drawn![3] - alone.drawn![1], `${name}'s ball alone, height`).toBeLessThan(d * 1.05 + 2);
  }
});

/** What the sprite layers draw of hero `id` alone in the classic look, device px. */
interface SeenTop {
  /** The box of the pixels drawn (at least 3/8 opaque), and how many there are. */
  drawn: [number, number, number, number] | null;
  count: number;
  /** Its picture's middle on the screen, half its length and width, its facing and its turret's aim. */
  x: number;
  y: number;
  half: [number, number];
  facing: number;
  aim: number;
  kind: number;
  /** The colour drawn at a point of its hull that the tint colours whole, and the tint. */
  fill: number[] | null;
  tint: number[];
  /** Opaque pixels the sprite program alone draws of its instances: as the view draws them (the heroes left out), and with all. */
  spriteOut: number;
  spriteAll: number;
}

/** Hero `id` drawn alone in the classic look; with `facing` its instance turned to it first; with `aimAt` a shot of its gun toward that angle. */
async function seeHeroTop(page: Page, id: number, opts: { facing?: number; aimAt?: number } = {}): Promise<SeenTop> {
  return page.evaluate(({ id, facing, aimAt }) => {
    const v = window.__warsim!.view!;
    interface Proxies {
      data: Float32Array;
      colors: Uint8Array;
      count: number;
      upload(n: number): void;
      draw(...args: unknown[]): void;
    }
    const layers = v as unknown as Record<string, Proxies>;
    const figures = v.shares.individuals > 0.5 && v.individualCount > 0;
    let index = -1;
    for (let i = 0; i < v.elementCount; i++) if (v.elementFormation[i] === id) index = i;
    const element = v.elementId[index]!;
    // Every other instance of both layers off the map; the hero's own (hull, turret) stay: the sprite program must leave them out.
    const saved: [Proxies, Float32Array][] = [];
    for (const name of ['elementProxies', 'individualProxies']) {
      const p = layers[name]!;
      saved.push([p, p.data.slice(0, p.count * 8)]);
      const first = name === 'elementProxies' ? v.elementCount : v.individualCount;
      const owner = name === 'elementProxies' ? v.elementTurretOwner : v.individualTurretOwner;
      const keep = new Set<number>();
      if (name === 'elementProxies') keep.add(index);
      else for (let q = 0; q < v.individualCount; q++) if (v.individualOwner[q] === element) keep.add(q);
      for (let k = 0; k < owner.length; k++) if (keep.has(owner[k]!)) keep.add(first + k);
      for (let q = 0; q < p.count; q++) {
        if (!keep.has(q)) for (let c = 0; c < 4; c++) p.data[q * 8 + c] = 1e6;
        else if (facing !== undefined) p.data[q * 8 + 4] = facing;
      }
      if (p.count > 0) p.upload(p.count);
    }
    const canvas = document.querySelector('canvas')!;
    const gl = canvas.getContext('webgl2')!;
    const [W, H] = [canvas.width, canvas.height];
    const dpr = W / canvas.clientWidth;
    const cam = v.controller.cam;
    let now = performance.now();
    if (aimAt !== undefined) {
      // A cannon's shot from its place toward `aimAt`, begun a second ago: its turret is on its target.
      const [x, y] = [v.elementX[index]!, v.elementY[index]!];
      v.turretAims.add([{ shooter: element, target: 0, weapon: 1, x0: x, y0: y, x1: x + Math.cos(aimAt), y1: y + Math.sin(aimAt), dx: 0, dy: 0, start: now, from: null }], now, 0);
      now += 1000;
    }
    const read = (): Uint8Array => {
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return px;
    };
    v.drawUnitLayers(now, true);
    const px = read();
    const top = v.heroTops(cam, dpr, 1, [0], now, figures ? v.shares.individuals : 0).find((s) => s.formation === id)!;
    // The sprite program alone on the hero's own instances.
    const p = figures ? layers.individualProxies! : layers.elementProxies!;
    const opaque = (pass: number): number => {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      p.draw(cam, dpr, 1, 2.5, [0], 1, 0, 1, undefined, 0, undefined, pass);
      const d = read();
      let n = 0;
      for (let o = 3; o < d.length; o += 4) if (d[o]! >= 96) n++;
      return n;
    };
    const spriteOut = opaque(1);
    const spriteAll = opaque(0);
    for (const [q, d] of saved) {
      q.data.set(d);
      if (q.count > 0) q.upload(q.count);
    }
    v.turretAims.clear();
    v.requestDraw();
    let [x0, y0, x1, y1, count] = [W, H, -1, -1, 0];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (px[((H - 1 - y) * W + x) * 4 + 3]! < 96) continue;
        count++;
        [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
      }
    }
    // A point of the hull that the tint colours whole (red full, no mark), 8 picture px clear on every side, and not under the turret.
    const art = v.heroTopPicture(top.kind, false);
    const a = art.getContext('2d')!.getImageData(0, 0, art.width, art.height).data;
    const ring = v.heroTopRing(top.kind);
    const whole = (ax: number, ay: number): boolean => {
      for (let dy = -8; dy <= 8; dy += 4) for (let dx = -8; dx <= 8; dx += 4) {
        const o = ((ay + dy) * art.width + ax + dx) * 4;
        if (!(a[o]! >= 250 && a[o + 1]! <= 4 && a[o + 3]! === 255)) return false;
      }
      return true;
    };
    const unit = art.width / 128;
    const turretArt = ring ? v.heroTopPicture(top.kind, true) : null;
    const tp = turretArt ? turretArt.getContext('2d')!.getImageData(0, 0, turretArt.width, turretArt.height).data : null;
    const turretAt = (ux: number, uy: number): boolean => {
      for (let dy = -3; dy <= 3; dy += 3) for (let dx = -3; dx <= 3; dx += 3) {
        const [tx, ty] = [Math.round((ux + dx + 64) * unit), Math.round((uy + dy + 24) * unit)];
        if (tx >= 0 && ty >= 0 && tx < art.width && ty < art.height && tp![(ty * art.width + tx) * 4 + 3]! > 0) return true;
      }
      return false;
    };
    let fill: number[] | null = null;
    const half = [(top.sidePx / 64) * 64, (top.sidePx / 64) * 24] as [number, number];
    for (let ay = 12; ay < art.height - 12 && !fill; ay += 4) {
      for (let ax = 12; ax < art.width - 12 && !fill; ax += 4) {
        if (!whole(ax, ay)) continue;
        const [ux, uy] = [ax / unit - 64, ay / unit - 24];
        // Not under its turret (which lies along its facing here: no shot has turned it), 3 units clear.
        if (ring && turretAt(ux - ring[0], uy - ring[1])) continue;
        const k = top.sidePx / 64;
        const [c, s] = [Math.cos(top.facing), Math.sin(top.facing)];
        const sx = Math.round(W / 2 + top.x + (c * ux - s * uy) * k);
        const sy = Math.round(H / 2 + top.y + (s * ux + c * uy) * k);
        const o = ((H - 1 - sy) * W + sx) * 4;
        fill = [px[o]!, px[o + 1]!, px[o + 2]!, px[o + 3]!];
      }
    }
    return {
      drawn: x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1], count, x: W / 2 + top.x, y: H / 2 + top.y, half, facing: top.facing, aim: top.aim, kind: top.kind, fill,
      tint: [top.tint[0] * 255 * top.alpha, top.tint[1] * 255 * top.alpha, top.tint[2] * 255 * top.alpha], spriteOut, spriteAll,
    };
  }, { id, facing: opts.facing, aimAt: opts.aimAt });
}

test('R288b: in the classic look each hero is its own vehicle from above, in its nation’s tint, in place of its kind’s sprite', async ({ page }) => {
  test.setTimeout(600_000);
  await openWithHeroes(page, 'classic');

  // Fourteen pictures from above, no two alike (the hull and the turret together): a quarter or more of what either covers.
  const alike = await page.evaluate(() => {
    const v = window.__warsim!.view!;
    const pictures: Uint8ClampedArray[] = [];
    for (let k = 0; k < 14; k++) {
      const c = document.createElement('canvas');
      const hull = v.heroTopPicture(k, false);
      [c.width, c.height] = [hull.width, hull.height];
      const g = c.getContext('2d')!;
      g.drawImage(hull, 0, 0);
      const ring = v.heroTopRing(k);
      if (ring) g.drawImage(v.heroTopPicture(k, true), (ring[0] * hull.width) / 128, (ring[1] * hull.width) / 128);
      pictures.push(g.getImageData(0, 0, c.width, c.height).data);
    }
    const out: string[] = [];
    for (let a = 0; a < 14; a++) {
      for (let b = a + 1; b < 14; b++) {
        const [p, q] = [pictures[a]!, pictures[b]!];
        let [either, other] = [0, 0];
        for (let i = 0; i < p.length; i += 4) {
          const [inP, inQ] = [p[i + 3]! >= 128, q[i + 3]! >= 128];
          if (!inP && !inQ) continue;
          either++;
          if (inP !== inQ || Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) >= 60) other++;
        }
        if (other / either < 0.25) out.push(`${a} and ${b}: ${(other / either).toFixed(3)}`);
      }
    }
    return out;
  });
  expect(alike, 'pictures too alike').toEqual([]);

  const fails: string[] = [];
  const kinds = new Set<number>();
  for (const { tier, m } of TIERS) {
    for (const name of HEROES) {
      const id = await lookAtHero(page, name, m, tier);
      if (tier === 3) await page.waitForFunction(() => window.__warsim!.view!.individualCount > 0, null, { timeout: 30_000 });
      if (tier === 3 || name === 'Maus' || name === 'Yamato') await page.screenshot({ path: path.join(EVIDENCE, `b-classic-t${tier}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`), clip: { x: 500, y: 250, width: 400, height: 300 } });
      const s = await seeHeroTop(page, id);
      kinds.add(s.kind);
      const at = `${name} T${tier}`;
      if (!s.drawn) {
        fails.push(`${at}: nothing drawn`);
        continue;
      }
      // Inside its picture's box as it lies, and most of the box's length.
      const [c, sn] = [Math.abs(Math.cos(s.facing)), Math.abs(Math.sin(s.facing))];
      const reach = [c * s.half[0] + sn * s.half[1], sn * s.half[0] + c * s.half[1]];
      const box = [s.x - reach[0]!, s.y - reach[1]!, s.x + reach[0]!, s.y + reach[1]!];
      if (s.drawn[0] < box[0]! - 2 || s.drawn[1] < box[1]! - 2 || s.drawn[2] > box[2]! + 2 || s.drawn[3] > box[3]! + 2) fails.push(`${at}: drawn ${s.drawn.join(', ')} outside ${box.map((b) => b.toFixed(0)).join(', ')}`);
      const long = Math.hypot(s.drawn[2] - s.drawn[0], s.drawn[3] - s.drawn[1]);
      if (!(long > 1.0 * s.half[0])) fails.push(`${at}: ${long.toFixed(0)} px across, its picture ${(2 * s.half[0]).toFixed(0)} long`);
      // Its own sprite, hull and turret, is not drawn under it; the sprite program would draw it otherwise.
      if (s.spriteOut !== 0 || !(s.spriteAll > 0)) fails.push(`${at}: its kind's sprite ${s.spriteOut} px with the heroes left out, ${s.spriteAll} with all`);
      // In its nation's tint (from a picture some 40 px long: under it a hull's fill is a few px between its outlines).
      if (2 * s.half[0] >= 100) {
        if (!s.fill) fails.push(`${at}: no point of its hull to read`);
        else if (s.fill.slice(0, 3).some((ch, i) => Math.abs(ch - s.tint[i]!) > 14)) fails.push(`${at}: its hull ${s.fill.join(', ')}, its tint ${s.tint.map((t) => t.toFixed(0)).join(', ')}`);
      }
    }
  }
  expect(kinds.size, 'pictures among the 14 heroes').toBe(14);
  expect(fails).toEqual([]);

  // The land heroes closer in, where a tank's hull is wide enough to read: each in its nation's tint.
  for (const name of ['O-I', 'T28', 'T-42', 'Maus', 'TOG II', 'Char 2C', 'P.100 Ercole']) {
    const id = await lookAtHero(page, name, 4, 3);
    await page.waitForFunction(() => window.__warsim!.view!.individualCount > 0, null, { timeout: 30_000 });
    const s = await seeHeroTop(page, id);
    expect(2 * s.half[0], `${name} at 4 m/px: its picture's length, px`).toBeGreaterThan(100);
    expect(s.fill, `${name}: a point of its hull`).not.toBeNull();
    for (let i = 0; i < 3; i++) expect(Math.abs(s.fill![i]! - s.tint[i]!), `${name}: its hull ${s.fill}, its tint ${s.tint}`).toBeLessThanOrEqual(14);
    expect(s.spriteOut, `${name}: its kind's sprite under it`).toBe(0);
  }

  // Turned south, it lies north to south; its turret turns to its shot, a casemate's gun and a ship's turrets do not.
  for (const name of ['Maus', 'Yamato', 'T28']) {
    const id = await lookAtHero(page, name, 15, 3);
    await page.waitForFunction(() => window.__warsim!.view!.individualCount > 0, null, { timeout: 30_000 });
    const east = await seeHeroTop(page, id, { facing: 0 });
    const south = await seeHeroTop(page, id, { facing: Math.PI / 2 });
    expect(east.drawn![2] - east.drawn![0], `${name} facing east: longer than wide`).toBeGreaterThan(1.5 * (east.drawn![3] - east.drawn![1]));
    expect(south.drawn![3] - south.drawn![1], `${name} facing south: longer than wide`).toBeGreaterThan(1.5 * (south.drawn![2] - south.drawn![0]));
    const shot = await seeHeroTop(page, id, { facing: 0, aimAt: Math.PI / 2 });
    if (name === 'Maus') {
      expect(shot.aim, 'the Maus’s turret on its target').toBeCloseTo(Math.PI / 2, 2);
      // Its gun points south: the picture reaches further down than it did.
      expect(shot.drawn![3], 'the Maus’s gun to the south').toBeGreaterThan(east.drawn![3] + 0.3 * east.half[0]);
    } else {
      expect(shot.aim, `${name}: nothing turns`).toBe(0);
      expect(shot.drawn, `${name}: drawn as before its shot`).toEqual(east.drawn);
    }
  }
});
