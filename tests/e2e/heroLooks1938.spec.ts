import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { COUNTER_STRIPE } from '../../src/render/units/counters';
import { HERO_TOP_BRIGHT, heroTopTint } from '../../src/render/units/heroTint';
import { FIRE_STRIDE, FireField } from '../../src/shared/events';
import { BALL_R } from '../../src/render/units/ballShader';
import { HERO_KINDS, SIDE_BALL_R, sideAnchor, sideMuzzle } from '../../src/render/units/heroArt';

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
  /** Its nation's own tint, 0–255, as the sprites have it (before the pictures' rule). */
  own: number[];
  /** Opaque pixels the sprite program alone draws of its instances: as the view draws them (the heroes left out), and with all. */
  spriteOut: number;
  spriteAll: number;
}

/** Hero `id` drawn alone in the classic look; with `facing` its instance turned to it first; with `aimAt` a shot of its gun toward that angle. */
async function seeHeroTop(page: Page, id: number, opts: { facing?: number; aimAt?: number } = {}): Promise<SeenTop> {
  const seen = await page.evaluate(({ id, facing, aimAt }) => {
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
      drawn: (x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1]) as SeenTop['drawn'], count, x: W / 2 + top.x, y: H / 2 + top.y, half, facing: top.facing, aim: top.aim, kind: top.kind, fill,
      own: [0, 1, 2].map((c) => layers['elementProxies']!.colors[index * 4 + c]! / 255) as [number, number, number], alpha: top.alpha, spriteOut, spriteAll,
    };
  }, { id, facing: opts.facing, aimAt: opts.aimAt });
  // Its nation's own tint through the pictures' rule (its brightest channel no less than HERO_TOP_BRIGHT, R332), as the hull should be drawn.
  const { own, alpha, ...rest } = seen;
  return { ...rest, own: own.map((c) => c * 255), tint: heroTopTint(own).map((c) => c * 255 * alpha) };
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

// ROADMAP R288c: farther out the hero's counter (T0) and its marker (T1) carry the vehicle's picture.

/** How many pixels of `clip` differ (by over 40 summed over the channels) between two shots, and the box of those that do. */
async function shotDiff(page: Page, a: Buffer, b: Buffer): Promise<{ n: number; box: [number, number, number, number] | null }> {
  return page.evaluate(async ([a, b]) => {
    const read = async (s: string): Promise<ImageData> => {
      const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const g = c.getContext('2d')!;
      g.drawImage(bmp, 0, 0);
      return g.getImageData(0, 0, bmp.width, bmp.height);
    };
    const [p, q] = [await read(a!), await read(b!)];
    let n = 0;
    let box: [number, number, number, number] | null = null;
    for (let y = 0; y < p.height; y++)
      for (let x = 0; x < p.width; x++) {
        const o = (y * p.width + x) * 4;
        if (Math.abs(p.data[o]! - q.data[o]!) + Math.abs(p.data[o + 1]! - q.data[o + 1]!) + Math.abs(p.data[o + 2]! - q.data[o + 2]!) <= 40) continue;
        n++;
        box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)] : [x, y, x + 1, y + 1];
      }
    return { n, box };
  }, [a.toString('base64'), b.toString('base64')]);
}

/** Of `rect` of a shot, the share of its pixels that are over 40 (summed over the channels) from the colour at `at`. */
async function shotShare(page: Page, shot: Buffer, rect: [number, number, number, number], at: [number, number]): Promise<number> {
  return page.evaluate(async ({ s, rect, at }) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
    const c = new OffscreenCanvas(bmp.width, bmp.height);
    const g = c.getContext('2d')!;
    g.drawImage(bmp, 0, 0);
    const d = g.getImageData(0, 0, bmp.width, bmp.height).data;
    const o = (Math.round(at[1]) * bmp.width + Math.round(at[0])) * 4;
    let [n, all] = [0, 0];
    for (let y = Math.ceil(rect[1]); y < Math.floor(rect[1] + rect[3]); y++)
      for (let x = Math.ceil(rect[0]); x < Math.floor(rect[0] + rect[2]); x++) {
        const q = (y * bmp.width + x) * 4;
        all++;
        if (Math.abs(d[q]! - d[o]!) + Math.abs(d[q + 1]! - d[o + 1]!) + Math.abs(d[q + 2]! - d[o + 2]!) > 40) n++;
      }
    return all > 0 ? n / all : 0;
  }, { s: shot.toString('base64'), rect, at });
}

/** The view drawn with the heroes' pictures or without them (the game before R288), and a frame since. */
async function pictures(page: Page, on: boolean): Promise<void> {
  await page.evaluate(async (on) => {
    const v = window.__warsim!.view!;
    v.heroPictures = on;
    const from = v.frames;
    v.requestDraw();
    await new Promise<void>((done) => {
      const wait = (): void => (v.frames > from + 1 ? done() : (v.requestDraw(), void setTimeout(wait, 20)));
      wait();
    });
  }, on);
}

for (const [label, width, height] of [['desk', 1400, 800], ['phone', 390, 844]] as const) {
  test(`R288c: a hero's counter and its marker carry its vehicle's picture, both looks (${label})`, async ({ page }) => {
    test.setTimeout(300_000);
    await openWithHeroes(page, 'classic');
    await page.setViewportSize({ width, height });
    const lines: string[] = [];
    for (const look of ['classic', 'balls'] as const) {
      await page.evaluate((look) => window.__warsim!.settings.setUnitLook(look), look);
      for (const name of label === 'desk' ? ['Maus', 'Yamato', 'Char 2C', 'Richelieu'] : ['Maus', 'Yamato', 'P.100 Ercole', 'Sovetsky Soyuz']) {
        const id = await page.evaluate((name) => {
          const v = window.__warsim!.view!;
          return v.heroFormations().find((f) => v.formationTitle(f)?.name === name) ?? 0;
        }, name);
        const lookAt = async (m: number): Promise<void> => {
          await page.evaluate(({ id, m }) => {
            const v = window.__warsim!.view!;
            const [x, y] = v.formationPos(id)!;
            v.controller.set({ cx: x, cy: y, scale: (v.metresPerPx * v.controller.cam.scale) / m });
          }, { id, m });
        };

        // T0: its counter, with its picture and without. The picture is between its flag and its name: the counter is
        // wider by it and as high, and what the two draw apart is the picture (some of its box, not a dot).
        // The counter that shows it: its own, or the one of its nation it is folded into ("+n", `heroes`), whose lead's
        // picture it carries (ADR-1261, as heroes1938 since ADR-1306).
        const counter = async (): Promise<{ x: number; y: number; w: number; h: number; text: string; naval: boolean }> => {
          await page.waitForFunction((id) => {
            const v = window.__warsim!.view!;
            return v.subscription?.tier === 0 && v.markerOpacity < 0.01 && v.counters.drawn.some((d) => (d.heroes ?? [d.hero]).includes(id) && d.alpha > 0.99) && !v.counters.animating(performance.now());
          }, id, { timeout: 30_000 });
          await page.waitForTimeout(500);
          return page.evaluate((id) => {
            const d = window.__warsim!.view!.counters.drawn.find((d) => (d.heroes ?? [d.hero]).includes(id))!;
            return { x: d.x, y: d.y, w: d.w, h: d.h, text: d.text, naval: d.naval };
          }, id);
        };
        // At 5,000 m/px; where the counter wider by its picture is over another hero counter of its nation and folds into
        // it, or takes it in, as it does not without the picture (ADR-1261: Char 2C into "Richelieu +1" on a desk), closer
        // (3,000 m/px, still T0), where the two stand further apart: the same counter with its picture and without.
        type Counter = Awaited<ReturnType<typeof counter>>;
        let withIt: Counter | null = null;
        let without: Counter | null = null;
        let on0: Buffer = Buffer.alloc(0);
        let clip0 = { x: 0, y: 0, width: 0, height: 0 };
        for (const m of [5000, 3000]) {
          await lookAt(m);
          await pictures(page, true);
          withIt = await counter();
          clip0 = { x: Math.max(0, Math.floor(withIt.x) - 6), y: Math.max(0, Math.floor(withIt.y) - 6), width: Math.ceil(withIt.w) + 12, height: Math.ceil(withIt.h) + 12 };
          on0 = await page.screenshot({ clip: clip0 });
          await page.screenshot({ path: path.join(EVIDENCE, `c-${label}-${look}-t0-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`), clip: { x: Math.max(0, clip0.x - 60), y: Math.max(0, clip0.y - 50), width: Math.min(width, clip0.width + 120), height: clip0.height + 100 } });
          await pictures(page, false);
          without = await counter();
          await pictures(page, true);
          if (withIt.text === without.text) break;
          lines.push(`${label} ${look} T0 ${name} at ${m} m/px: "${withIt.text}" with its picture, "${without.text}" without`);
        }
        if (!withIt || !without) throw new Error('no counter read');
        expect(withIt.text, `${look} ${name}: its counter reads its name`).toBe(without.text);
        expect(withIt.h, `${look} ${name}: its counter as high as without its picture`).toBeCloseTo(without.h, 3);
        const scale = withIt.h / 14;
        const span = (withIt.w - without.w) / scale;
        // Within R42c's quarter of the screen, or as wide as its name alone makes it ("Sovetsky Soyuz" on a phone, at the
        // others' size): a long name on a phone leaves its picture less room, or none.
        expect(withIt.w, `${look} ${name}: its counter within a quarter of the screen, or no wider than without its picture`).toBeLessThanOrEqual(Math.max(0.25 * width, without.w) + 1);
        if (span < 1) expect(without.w + 15 * scale, `${look} ${name}: no picture only where the name leaves no room for one`).toBeGreaterThan(0.25 * width);
        else {
          expect(span, `${look} ${name}: its counter wider by its picture, px at the counter's own size`).toBeGreaterThanOrEqual(15);
          expect(span, `${look} ${name}: its picture no wider than 33`).toBeLessThanOrEqual(33);
          // The picture's own place in the box, after the flag (and Classic's stripe): not the plate alone.
          const naval = withIt.naval;
          const left = withIt.x - clip0.x + (15 + (look === 'classic' ? COUNTER_STRIPE : 0)) * scale;
          const top = withIt.y - clip0.y + (naval ? 1.5 : 2) * scale;
          const share = await shotShare(page, on0, [left, top, (span - 3) * scale, (naval ? 8 : 10) * scale], [left + (span - 1.5) * scale, top + 1.5 * scale]);
          lines.push(`${label} ${look} T0 ${name}: counter ${withIt.w.toFixed(0)} × ${withIt.h.toFixed(0)} px (${without.w.toFixed(0)} without), picture ${span.toFixed(1)} wide at size 1, ${(100 * share).toFixed(0)} % of its place drawn`);
          expect(share, `${look} ${name}: the share of its picture's place that is drawn`).toBeGreaterThan(0.2);
        }
        if (span < 1) lines.push(`${label} ${look} T0 ${name}: counter ${withIt.w.toFixed(0)} × ${withIt.h.toFixed(0)} px, no room for its picture`);

        // T1: its marker. Its box where it was and as large (HERO_SCALE × the others': PLAN 7.184b3's test); the picture
        // in the box in Classic, about it with its crew in the ball look: wider than the box.
        await lookAt(1000);
        const marker = async (): Promise<{ x: number; y: number; w: number; h: number }> => {
          await page.waitForFunction((id) => {
            const v = window.__warsim!.view!;
            return v.markerOpacity > 0.99 && v.markerRects.some((r) => r.id === id);
          }, id, { timeout: 30_000 });
          await page.waitForTimeout(500);
          return page.evaluate((id) => {
            const r = window.__warsim!.view!.markerRects.find((r) => r.id === id)!;
            return { x: r.x, y: r.y, w: r.w, h: r.h };
          }, id);
        };
        await pictures(page, true);
        const m1 = await marker();
        const pad = 40;
        const clip1 = { x: Math.max(0, Math.floor(m1.x) - pad), y: Math.max(0, Math.floor(m1.y) - pad), width: Math.ceil(m1.w) + 2 * pad, height: Math.ceil(m1.h) + 2 * pad };
        const on1 = await page.screenshot({ clip: clip1 });
        await page.screenshot({ path: path.join(EVIDENCE, `c-${label}-${look}-t1-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`), clip: clip1 });
        await pictures(page, false);
        const m0 = await marker();
        const off1 = await page.screenshot({ clip: clip1 });
        await pictures(page, true);
        // Its box as large and where it was, in both looks: on its place, its picture or none (ADR-1261: no step clear of
        // the others by its vehicle's length in the ball look).
        expect([m1.x, m1.y, m1.w, m1.h].map((v) => Math.round(v)), `${look} ${name}: its marker's box with its picture as without`).toEqual([m0.x, m0.y, m0.w, m0.h].map((v) => Math.round(v)));
        const d1 = await shotDiff(page, on1, off1);
        expect(d1.box, `${look} ${name}: its marker with its picture and without, apart`).not.toBeNull();
        const [dw, dh] = [d1.box![2] - d1.box![0], d1.box![3] - d1.box![1]];
        lines.push(`${label} ${look} T1 ${name}: marker ${m1.w.toFixed(0)} × ${m1.h.toFixed(0)} px, ${d1.n} px apart in ${dw} × ${dh}`);
        expect(d1.n, `${look} ${name}: px of its marker its picture changes`).toBeGreaterThan(150);
        if (look === 'classic') {
          // In the box: nothing outside it changes (2 px for the picture's pale edge).
          expect(d1.box![0] - (m1.x - clip1.x), `${name}: the picture's left end in its box`).toBeGreaterThanOrEqual(-2);
          expect(d1.box![2] - (m1.x - clip1.x + m1.w), `${name}: the picture's right end in its box`).toBeLessThanOrEqual(2);
        } else {
          expect(dw, `${name}: its vehicle longer than a hero's ball was wide`).toBeGreaterThan(55);
          // Over the others (ADR-1261, the user's choice, "Keep heroes on their units"; it stepped clear of them by the
          // vehicle's length, R34g): every other marker under the columns that changed, from its box's top to the marker's
          // foot, is drawn before it; but another hero's, drawn over it where it stands lower on the screen (heroes among
          // themselves back to front by their places).
          const [bx0, by0, bx1, by1] = [d1.box![0] + clip1.x + 2, m1.y + 2, d1.box![2] + clip1.x - 2, m1.y + m1.h - 2];
          const under = await page.evaluate(({ id, b }) => {
            const v = window.__warsim!.view!;
            const rects = v.markerRects;
            const heroes = v.heroFormations();
            const at = rects.findIndex((r) => r.id === id);
            return rects.flatMap((r, i) => (r.id !== id && r.alpha > 0.5 && r.x < b[2]! && b[0]! < r.x + r.w && r.y < b[3]! && b[1]! < r.y + r.h ? [{ id: r.id, over: i > at && !heroes.includes(r.id) }] : []));
          }, { id, b: [bx0, by0, bx1, by1] });
          lines.push(`${label} ${look} T1 ${name}: ${under.length} markers under its vehicle`);
          expect(under.filter((u) => u.over).map((u) => u.id), `${name}: markers under its vehicle drawn over it`).toEqual([]);
          // A click anywhere on the vehicle opens the hero first (ROADMAP R380): what a click reads covers what changed.
          const hit = await page.evaluate((id) => window.__warsim!.view!.markerRects.find((r) => r.id === id)?.hit ?? null, id);
          expect(hit, `${name}: its vehicle's click area`).not.toBeNull();
          const [cx0, cx1] = [d1.box![0] + clip1.x, d1.box![2] + clip1.x];
          expect(hit!.x, `${name}: its click area from the vehicle's left end`).toBeLessThanOrEqual(cx0 + 2);
          expect(hit!.x + hit!.w, `${name}: its click area to the vehicle's right end`).toBeGreaterThanOrEqual(cx1 - 2);
        }
      }
    }
    writeFileSync(path.join(EVIDENCE, `c-${label}-sizes.txt`), `${lines.join('\n')}\n`);
  });
}

// ROADMAP R332 (critic run 96, R96-N4): the classic look's Maus at 60 m/px was a dark blob: its hull in Germany's tint
// (46 of 255 each channel) against its near-black outline and tracks, its turret and gun lost. The pictures from above
// are drawn with the brightest channel no less than HERO_TOP_BRIGHT; the T28's blue as before. Shots with R332_SHOT=before on the code before.
test('R332: the classic Maus at 60 m/px reads as a tank: its hull lighter than its outline, the T28 as it was', async ({ page }) => {
  test.setTimeout(240_000);
  await openWithHeroes(page, 'classic');
  const out = path.resolve('docs/evidence/R332');
  mkdirSync(out, { recursive: true });
  const phase = process.env['R332_SHOT'] ?? 'after';
  for (const name of ['Maus', 'T28']) {
    // Out of its city (Berlin's name lay over the Maus), onto open ground 8 cells south.
    const moved = await page.evaluate(async (name) => {
      const v = window.__warsim!.view!;
      const id = v.heroFormations().find((f) => v.formationTitle(f)?.name === name) ?? 0;
      const [x, y] = v.formationPos(id)!;
      window.__warsim!.sim.command({ kind: 'godMove', ids: [id], x: x + 0.5, y: y + 8.5 });
      await window.__warsim!.sim.step(1);
      return { id, y };
    }, name);
    // The view has it where it went before the camera goes to it (else to where it was, and it out of the view).
    await page.waitForFunction(({ id, y }) => (window.__warsim!.view!.formationPos(id)?.[1] ?? y) > y + 4, moved, { timeout: 30_000 });
    const id = await lookAtHero(page, name, 60, 2);
    const s = await seeHeroTop(page, id);
    await page.screenshot({ path: path.join(out, `${phase}-${name.toLowerCase()}-60m.png`), clip: { x: s.x - 40, y: s.y - 25, width: 80, height: 50 } });
    expect(s.drawn, `${name}: drawn`).not.toBeNull();
    expect(s.fill, `${name}: a point of its hull`).not.toBeNull();
    // Its hull in its nation's tint through the rule: within 24 at this size, the hull's fill a few px between outlines
    // (R288b's 14 is at 150 m/px).
    for (let i = 0; i < 3; i++) expect(Math.abs(s.fill![i]! - s.tint[i]!), `${name}: its hull ${s.fill}, its tint ${s.tint}`).toBeLessThanOrEqual(24);
    // A tint above the rule's floor is its own (the T28's); below it, lifted to it (the Maus's).
    const top = (c: readonly number[]): number => Math.max(c[0]!, c[1]!, c[2]!);
    if (top(s.own) >= HERO_TOP_BRIGHT * 255) expect(s.tint.map(Math.round), `${name}: its own tint`).toEqual(s.own.map(Math.round));
    else expect(top(s.tint), `${name}: lifted`).toBeCloseTo(HERO_TOP_BRIGHT * 255, 0);
    // Its hull at least 90 apart (RGB distance, 0–255 a channel) from its outline, the darkest of what is drawn of it:
    // before, the Maus's 41 grey against about 15 (45); a hue reads as a lightness does (the T28's blue against its ink).
    const ink = await page.evaluate((box) => {
      const canvas = document.querySelector('canvas')!;
      const gl = canvas.getContext('webgl2')!;
      const [w, h] = [box[2] - box[0], box[3] - box[1]];
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(box[0], canvas.height - box[3], w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let best = [255, 255, 255];
      for (let i = 0; i < px.length; i += 4) if (px[i]! + px[i + 1]! + px[i + 2]! < best[0]! + best[1]! + best[2]!) best = [px[i]!, px[i + 1]!, px[i + 2]!];
      return best;
    }, s.drawn!);
    const apart = Math.hypot(s.fill![0]! - ink[0]!, s.fill![1]! - ink[1]!, s.fill![2]! - ink[2]!);
    expect(apart, `${name}: its hull ${s.fill!.slice(0, 3)}, its outline ${ink}`).toBeGreaterThanOrEqual(90);
  }
});

/**
 * Hero `id`'s gun (ROADMAP R337): drawn alone, its instance turned to `facing` and its turret by a shot toward `aimAt`
 * (in the classic look; in the balls look its picture from the side faces east or west by its facing, its gun level).
 * The end of its gun as drawn: the point of the gun's line as far along it as the farthest of its opaque pixels within
 * `band` picture units of it (at least a device px), less half the outline's width. And where a cannon shot of it
 * starts as the view draws it (`fire.flashAt`). Device px from the canvas's top left, and px a unit.
 */
async function seeHeroGun(page: Page, id: number, facing: number, aimAt: number, band: number, turret: boolean): Promise<{ tip: [number, number]; flash: [number, number] | null; px: number }> {
  // Each picture's ball's height and its gun's from the side, units (`heroArt`'s), and a unit's share of a ball's side.
  const side = HERO_KINDS.map((_, k) => [sideAnchor(k)[1], sideMuzzle(k)?.[1] ?? 0]);
  const sideUnit = (BALL_R * 0.5) / SIDE_BALL_R;
  return page.evaluate(({ id, facing, aimAt, band, turret, S, F, side, sideUnit }) => {
    const v = window.__warsim!.view!;
    interface Proxies {
      data: Float32Array;
      count: number;
      upload(n: number): void;
    }
    const layers = v as unknown as Record<string, Proxies>;
    let index = -1;
    for (let i = 0; i < v.elementCount; i++) if (v.elementFormation[i] === id) index = i;
    const element = v.elementId[index]!;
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
        else p.data[q * 8 + 4] = facing;
      }
      if (p.count > 0) p.upload(p.count);
    }
    const canvas = document.querySelector('canvas')!;
    const gl = canvas.getContext('webgl2')!;
    const [W, H] = [canvas.width, canvas.height];
    const dpr = W / canvas.clientWidth;
    const cam = v.controller.cam;
    const [x, y] = [v.elementX[index]!, v.elementY[index]!];
    const t0 = performance.now();
    // Its turret on a target toward `aimAt` a second before the shot.
    v.turretAims.add([{ shooter: element, target: 0, weapon: 1, x0: x, y0: y, x1: x + Math.cos(aimAt), y1: y + Math.sin(aimAt), dx: 0, dy: 0, start: t0, from: null }], t0, 0);
    // A cannon shot toward the same: `add` begins it TURN_MS on, the flash read at its start.
    const data = new Float64Array(S);
    data[F.tick] = v.lastTick;
    data[F.shooter] = element;
    data[F.weapon] = 1;
    [data[F.x0], data[F.y0], data[F.x1], data[F.y1]] = [x, y, x + Math.cos(aimAt), y + Math.sin(aimAt)];
    const vv = v as unknown as { figureOfShooter(): unknown; geo: unknown };
    // All in this task: the page's own frame draws after it.
    v.fire.clear();
    v.fire.add(1, data, t0 + 1000, 1000, vv.geo as never, vv.figureOfShooter() as never);
    const shot = v.fire.shots[0]!;
    const now = shot.start + 1;
    v.drawUnitLayers(now, true);
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    // At the frame's own place between two snapshots, as `drawUnitLayers` drew it.
    const u = (v as unknown as { tickProgress(now: number): number }).tickProgress(now);
    const balls = window.__warsim!.settings.unitLook.value === 'balls';
    // The gun's line [k px a unit, its origin, its direction].
    const line = (): [number, number, number, number] => {
      if (balls) {
        // From the side: level at the gun's height, ahead of the ball.
        const sp = v.heroSprites(cam, dpr, u, [0]).find((s) => s.formation === id)!;
        const k = sp.ballPx * sideUnit;
        return [k, W / 2 + sp.x, H / 2 + sp.y + (side[sp.kind]![1]! - side[sp.kind]![0]!) * k, sp.right ? 0 : Math.PI];
      }
      // From above: through the ring (turned with the hull) along the aim, or through the middle along the facing.
      const top = v.heroTops(cam, dpr, u, [0], now, v.shares.individuals).find((s) => s.formation === id)!;
      const k = top.sidePx / 64;
      const ring = turret ? v.heroTopRing(top.kind)! : ([0, 0] as const);
      const [c, s] = [Math.cos(top.facing), Math.sin(top.facing)];
      return [k, W / 2 + top.x + (c * ring[0] - s * ring[1]) * k, H / 2 + top.y + (s * ring[0] + c * ring[1]) * k, turret ? top.aim : top.facing];
    };
    const [k, ox, oy, dir] = line();
    const [dx, dy] = [Math.cos(dir), Math.sin(dir)];
    // Its pixels near the line: how far along it and how far aside.
    const near: [number, number][] = [];
    for (let yy = 0; yy < H; yy++) {
      for (let xx = 0; xx < W; xx++) {
        if (px[((H - 1 - yy) * W + xx) * 4 + 3]! < 96) continue;
        const [rx, ry] = [xx + 0.5 - ox, yy + 0.5 - oy];
        const aside = -dy * rx + dx * ry;
        if (Math.abs(aside) <= Math.max(1, 2 * band * k)) near.push([dx * rx + dy * ry, aside]);
      }
    }
    const best = Math.max(...near.filter(([, b]) => Math.abs(b) <= Math.max(1, band * k)).map(([a]) => a));
    // Aside: the middle of its end as drawn, within twice the band (a gun may lie off the ring's line, the Maus's by
    // a unit, and be wider than the band).
    const end = near.filter(([a]) => a >= best - Math.max(1, k));
    const aside = end.reduce((t, [, b]) => t + b, 0) / end.length;
    // Along: as far as it is drawn, less half its outline (`barrel`'s 1.12 units from the side, `topGun`'s 2.4 from
    // above): the end of its fill, the muzzle.
    const reach = best - (balls ? 0.56 : 1.2) * k;
    const tip: [number, number] = [ox + dx * reach - dy * aside, oy + dy * reach + dx * aside];
    // The flash as the view draws it.
    v.draw(now);
    const f = v.fire.flashAt.find((q) => q.shot === shot);
    const flash: [number, number] | null = f ? [W / 2 + (f.x - cam.cx) * cam.scale * dpr, H / 2 + (f.y - cam.cy) * cam.scale * dpr] : null;
    for (const [q, d] of saved) {
      q.data.set(d);
      if (q.count > 0) q.upload(q.count);
    }
    v.turretAims.clear();
    v.fire.clear();
    return { tip, flash, px: k };
  }, { id, facing, aimAt, band, turret, S: FIRE_STRIDE, F: FireField, side, sideUnit });
}

for (const look of ['classic', 'balls'] as const)
test(`R337: in the ${look} look a hero tank’s shot leaves the end of its drawn gun`, async ({ page }) => {
  test.setTimeout(300_000);
  await openWithHeroes(page, look);
  // Each hero tank (the seven of HERO_KINDS that are no ship); the T28's gun is its hull's (no turret).
  const tanks: [string, boolean][] = [['T28', false], ['T-42', true], ['Maus', true], ['TOG II', true], ['Char 2C', true], ['P.100 Ercole', true], ['O-I', true]];
  const worst: string[] = [];
  // At 2.5 m/px a ball is some 400 px: its picture from the side reaches off the screen.
  for (const m of look === 'classic' ? [15, 6, 2.5] : [15, 6]) {
    for (const [name, turret] of tanks) {
      const id = await lookAtHero(page, name, m, 3);
      for (const facing of [0, 2.2]) {
        for (const turn of turret && look === 'classic' ? [0, 1.1] : [0]) {
          // Within 3 units of the gun's line: a main gun is at most 7.5 thick, a small turret's beside it 8 off (the O-I's).
          const g = await seeHeroGun(page, id, facing, facing + turn, 3, turret);
          expect(g.flash, `${name} at ${m} m/px: a flash`).not.toBeNull();
          const off = Math.hypot(g.flash![0] - g.tip[0], g.flash![1] - g.tip[1]);
          worst.push(`${name} ${m} m/px facing ${facing} turn ${turn}: ${off.toFixed(1)} px (${g.px.toFixed(2)} px a unit)`);
          expect.soft(off, `${name} at ${m} m/px, facing ${facing}, turret ${turn}: flash ${g.flash!.map(Math.round)} from the gun's end ${g.tip.map(Math.round)}`).toBeLessThanOrEqual(2);
        }
      }
    }
  }
  console.log(worst.join('\n'));
});
