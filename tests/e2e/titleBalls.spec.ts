import { expect, test, type Page } from '@playwright/test';
import { ANGRY_CUT, BALL_R, EYE_GAP, EYE_RY, FLINCH_OPEN, EYES_ACROSS, EYES_UP } from '../../src/render/units/ballShader';
import { packSave } from '../../src/shared/saveCodec';
import { STATE_FORMAT } from '../../src/shared/saveFormat';
import { WORLDS } from '../../src/shared/scenarios';
import { SUGGESTED } from '../../src/shared/suggested';
import { Sim } from '../../src/sim/sim';

// ROADMAP R287: the title shows the game's own countryballs, beside its name and on each nation to play, and takes
// nothing from the starts (R278's bars). R301: beside the name, two of one arm in battle, one battle a page load in turn.

const BATTLES = [
  { kind: 'helmet', a: 'FRA', b: 'GER' },
  { kind: 'treads', a: 'GER', b: 'SOV' },
  { kind: 'hull', a: 'JAP', b: 'USA' },
] as const;
const KEY_BATTLE = 'warsim.titleBattle';
/** Every nation a card suggests, by what its card calls its parts (R551: one card a world). */
const OFFERED = WORLDS.flatMap((world) => SUGGESTED[world].nations.map(({ tag }) => ({ tag, of: world === '1938' ? 'start' : `europe${world}` })));
/** Watch and Play of each world. */
const GOES = ['start', 'europe1848', 'europe1805'].flatMap((of) => [`${of}-watch-go`, `${of}-play-go`]);

/** Opens the title on battle `i`: the last shown stored as the one before it. */
async function openBattle(page: Page, i: number): Promise<void> {
  await page.addInitScript(([key, last]) => localStorage.setItem(key, last), [KEY_BATTLE, String((i + BATTLES.length - 1) % BATTLES.length)] as const);
  await page.goto('/');
  await expect(page.getByTestId('title-battle')).toHaveAttribute('data-battle', BATTLES[i]!.kind);
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
const apart = (a: Box, b: Box): boolean => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

/** An image that is a ball: drawn, with a dark outline about a flag of more than one colour, and white eyes. */
async function drawn(page: Page, testid: string): Promise<{ colours: number; white: number; clearCorner: boolean }> {
  return page.getByTestId(testid).evaluate(async (el) => {
    const img = el as HTMLImageElement;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const seen = new Set<number>();
    let white = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3]! < 255) continue;
      // To 3 bits a channel: the shading is no new colour.
      seen.add(((d[i]! >> 5) << 6) | ((d[i + 1]! >> 5) << 3) | (d[i + 2]! >> 5));
      if (d[i]! > 250 && d[i + 1]! > 250 && d[i + 2]! > 250) white++;
    }
    return { colours: seen.size, white, clearCorner: d[3] === 0 };
  });
}

/**
 * What of a ball's image is drawn, on the page: its opaque pixels' bounds, turned as the ball and its fighter are, and cut
 * to the battle's row where the row hides its overflow. A hull's image is a tall square, most of it clear.
 */
async function drawnBox(page: Page, testid: string): Promise<Box> {
  return page.getByTestId(testid).evaluate(async (el) => {
    const img = el as HTMLImageElement;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width;
    let y0 = c.height;
    let x1 = 0;
    let y1 = 0;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (d[(y * c.width + x) * 4 + 3]! > 32) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x + 1);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y + 1);
        }
    const angle = (e: Element): number => {
      const m = new DOMMatrix(getComputedStyle(e).transform);
      return Math.atan2(m.b, m.a);
    };
    const turn = angle(img) + angle(img.parentElement!);
    const r = img.getBoundingClientRect();
    const sx = img.offsetWidth / c.width;
    const sy = img.offsetHeight / c.height;
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const xs: number[] = [];
    const ys: number[] = [];
    for (const [px, py] of [
      [x0, y0],
      [x1, y0],
      [x0, y1],
      [x1, y1],
    ] as const) {
      const lx = (px - c.width / 2) * sx;
      const ly = (py - c.height / 2) * sy;
      xs.push(cx + lx * Math.cos(turn) - ly * Math.sin(turn));
      ys.push(cy + lx * Math.sin(turn) + ly * Math.cos(turn));
    }
    let box = { x: Math.min(...xs), y: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
    const row = img.closest('.title-battle')!;
    if (getComputedStyle(row).overflow === 'hidden') {
      const k = row.getBoundingClientRect();
      box = { x: Math.max(box.x, k.x), y: Math.max(box.y, k.y), right: Math.min(box.right, k.right), bottom: Math.min(box.bottom, k.bottom) };
    }
    return { x: box.x, y: box.y, width: box.right - box.x, height: box.bottom - box.y };
  });
}

for (const [w, h, battle] of [
  [1280, 720, 0],
  [1400, 800, 1],
  [1001, 700, 2],
  [852, 393, 0],
  [761, 800, 1],
  [600, 800, 2],
  [390, 844, 0],
  [390, 844, 2],
] as const) {
  test(`${w} × ${h}, the ${BATTLES[battle].kind} battle: its countryballs beside the name, over neither it nor Advanced, and the starts where they were`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openBattle(page, battle);
    const { a, b } = BATTLES[battle];
    await expect(page.getByTestId(`title-ball-${a}`)).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(`title-balls-${w}.png`), fullPage: w < 861 });
    const name = (await page.getByTestId('app-title').boundingBox())!;
    const advanced = (await page.getByTestId('title-advanced').boundingBox())!;
    const cards = (await page.getByTestId('start-cards').boundingBox())!;
    expect(await page.locator('.title-ball:not(.title-squint)').count(), 'one a side').toBe(2);
    // Side a on the left, facing b across the field.
    expect((await page.getByTestId(`title-ball-${a}`).boundingBox())!.x).toBeLessThan((await page.getByTestId(`title-ball-${b}`).boundingBox())!.x);
    for (const tag of [a, b]) {
      const ball = page.getByTestId(`title-ball-${tag}`);
      await expect(ball).toBeVisible();
      const b = await drawnBox(page, `title-ball-${tag}`);
      expect(b.width, tag).toBeGreaterThanOrEqual(24);
      expect(apart(b, name), `${tag} off the name`).toBe(true);
      expect(apart(b, advanced), `${tag} off Advanced`).toBe(true);
      expect(b.y + b.height, `${tag} above the cards`).toBeLessThanOrEqual(cards.y);
      expect(b.x, tag).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, tag).toBeLessThanOrEqual(w);
      const look = await drawn(page, `title-ball-${tag}`);
      expect(look.colours, `${tag}: a flag, an outline and eyes`).toBeGreaterThanOrEqual(3);
      expect(look.white, `${tag}: its eyes`).toBeGreaterThan(50);
      expect(look.clearCorner, `${tag}: nothing behind the ball`).toBe(true);
    }
    // The name and Advanced on one line, as before the balls: the head did not wrap.
    expect(advanced.y, 'Advanced beside the name').toBeLessThan(name.y + name.height);
    expect(await page.evaluate(() => document.querySelector('[data-testid=title-screen]')!.scrollWidth <= window.innerWidth)).toBe(true);
    // Each nation to play has its ball, inside its button, off its name.
    for (const s of OFFERED) {
      const button = (await page.getByTestId(`${s.of}-nation-${s.tag}`).boundingBox())!;
      const ball = (await page.getByTestId(`${s.of}-ball-${s.tag}`).boundingBox())!;
      const label = (await page.getByTestId(`${s.of}-nation-${s.tag}`).locator('.start-nation-name').boundingBox())!;
      expect(ball.width, s.tag).toBeGreaterThanOrEqual(24);
      expect(ball.x, s.tag).toBeGreaterThanOrEqual(button.x);
      expect(ball.y, s.tag).toBeGreaterThanOrEqual(button.y);
      expect(ball.x + ball.width, s.tag).toBeLessThanOrEqual(button.x + button.width);
      expect(ball.y + ball.height, s.tag).toBeLessThanOrEqual(button.y + button.height);
      expect(apart(ball, label), `${s.tag}: its ball off its name`).toBe(true);
      expect(label.x + label.width, `${s.tag}: its name whole`).toBeLessThanOrEqual(button.x + button.width);
      expect((await drawn(page, `${s.of}-ball-${s.tag}`)).white, `${s.tag}: its eyes`).toBeGreaterThan(50);
    }
    // No two nations' balls are one picture, 1938's and those of Europe's two starts (R525, R537), but where they are one nation under one flag.
    const srcs = await page.locator('.start-nation-ball').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).src));
    const world = OFFERED.filter((s) => s.of === 'start').length;
    const europe = OFFERED.filter((s) => s.of !== 'start').map((s) => s.tag);
    expect(srcs).toHaveLength(OFFERED.length);
    expect(new Set(srcs).size).toBe(world + new Set(europe).size);
    // R278's bars: on a desk every world's two buttons on the first screen (R551); on a phone each 28 px or more.
    for (const go of [...GOES, 'start-random-go']) {
      if (w >= 1000 && go !== 'start-random-go') await expect(page.getByTestId(go)).toBeInViewport({ ratio: 1 });
      expect((await page.getByTestId(go).boundingBox())!.height, go).toBeGreaterThanOrEqual(28);
    }
    if (process.env['EVIDENCE']) await page.screenshot({ path: `docs/evidence/R301/title-${w}x${h}-${BATTLES[battle].kind}.png`, fullPage: w < 861 });
  });
}

test('the images are the game\'s own drawing: none is fetched', async ({ page }) => {
  const fetched: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'image') fetched.push(r.url());
  });
  await openBattle(page, 0);
  await expect(page.getByTestId('title-ball-GER')).toBeVisible();
  for (const src of await page.locator('.title-ball, .start-nation-ball').evaluateAll((els) => els.map((e) => (e as HTMLImageElement).src))) expect(src.startsWith('data:image/png')).toBe(true);
  // What the page fetched as pictures: the cards' maps, from this site.
  for (const url of fetched.filter((u) => !u.startsWith('data:'))) expect(new URL(url).origin).toBe(new URL(page.url()).origin);
});

test("1280 × 720 with a saved game: its card above the worlds', each world whole and its two buttons still on the first screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const node = new Sim({ scenario: 'toy', seed: 7 });
  node.step(24);
  const b64 = Buffer.from(await packSave(node.save())).toString('base64');
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.evaluate(
    ([b, format]) =>
      new Promise<void>((resolve, reject) => {
        const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
        const open = indexedDB.open('warsim', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('saves', { keyPath: 'slot' });
        open.onerror = () => reject(open.error ?? new Error('indexedDB open failed'));
        open.onsuccess = () => {
          const put = open.result.transaction('saves', 'readwrite').objectStore('saves').put({ slot: 'autosave', scenario: 'toy', tick: 24, format, savedAt: Date.now(), bytes, seed: 7, options: {} });
          put.onerror = () => reject(put.error ?? new Error('indexedDB put failed'));
          put.onsuccess = () => resolve();
        };
      }),
    [b64, STATE_FORMAT] as const,
  );
  await page.reload();
  await expect(page.getByTestId('title-continue')).toBeVisible();
  await expect(page.locator('.title-ball').first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('title-balls-saved.png') });
  for (const go of [...GOES, 'title-continue', ...WORLDS.map((id) => `start-world${id}`)]) await expect(page.getByTestId(go)).toBeInViewport({ ratio: 1 });
  if (process.env['EVIDENCE']) await page.screenshot({ path: 'docs/evidence/R287/title-1280x720-saved.png' });
});

test('Advanced keeps the balls of the head; a nation chosen keeps its ball', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.getByTestId('start-nation-POL').click();
  await expect(page.getByTestId('start-nation-POL')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('start-ball-POL')).toBeVisible();
  await page.getByTestId('title-advanced').click();
  await expect(page.getByTestId('settings-seed')).toBeVisible();
  await expect(page.locator('.title-ball:not(.title-squint)')).toHaveCount(2);
  for (const el of await page.locator('.title-ball:not(.title-squint)').all()) await expect(el).toBeVisible();
  await page.getByTestId('title-advanced').click();
});

/** At the moment `f` of the battle's round (0 to 1, side a's time), every fight animation stopped there. */
async function at(page: Page, f: number): Promise<void> {
  await page.evaluate((f) => {
    for (const a of document.getAnimations()) {
      if (!/^title-(rifle|tank|ship)-/.test((a as CSSAnimation).animationName)) continue;
      a.pause();
      a.currentTime = f * Number(a.effect!.getTiming().duration);
    }
  }, f);
}
const brightness = (page: Page, tag: string): Promise<number> =>
  page.getByTestId(`title-ball-${tag}`).evaluate((e) => Number(/brightness\(([\d.]+)\)/.exec(getComputedStyle(e).filter)?.[1] ?? 1));
/** Whether `tag`'s squint shows over it (R303). */
const squinting = (page: Page, tag: string): Promise<boolean> => page.getByTestId(`title-squint-${tag}`).evaluate((e) => Number(getComputedStyle(e).opacity) > 0.5);
/** Where side `side`'s shot is: its path's offset across the field, px, and whether its dot shows. */
const shot = (page: Page, side: 'a' | 'b'): Promise<{ x: number; shown: boolean }> =>
  page.getByTestId(`title-shot-${side}`).evaluate((e) => {
    const path = e.firstElementChild!;
    return { x: new DOMMatrix(getComputedStyle(path).transform).m41, shown: Number(getComputedStyle(path, '::before').opacity) > 0.5 };
  });

// ROADMAP R301 (the user's ask of 6 December 2026): the two fire in turn; a shot crosses the field and lands as the other
// flinches and flashes; then the other fires back. Seen at fixed moments of the round.
for (const [i, flight, hit] of [
  [0, 0.12, 0.65],
  [1, 0.16, 0.725],
  [2, 0.2, 0.805],
] as const) {
  const { kind, a, b } = BATTLES[i];
  for (const [w, h] of [
    [1280, 720],
    [390, 844],
  ] as const) {
    test(`${w} × ${h}, the ${kind} battle: a fires, its shot crosses to b, b is hit; then b fires back and a is hit`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await openBattle(page, i);
      await expect(page.getByTestId(`title-ball-${b}`)).toBeVisible();
      const running = await page.evaluate(() => document.getAnimations().filter((a) => /^title-/.test((a as CSSAnimation).animationName) && a.playState === 'running').length);
      expect(running, 'the battle runs').toBeGreaterThanOrEqual(8);
      const field = (await page.locator('.title-field').boundingBox())!;
      // Nothing flies before the first shot.
      await at(page, 0.05);
      expect((await shot(page, 'a')).shown, 'no shot yet').toBe(false);
      expect(await brightness(page, a)).toBe(1);
      // a's shot in flight, partway across.
      await at(page, flight);
      const mid = await shot(page, 'a');
      expect(mid.shown, 'a fires').toBe(true);
      expect(mid.x).toBeGreaterThan(field.width * 0.15);
      expect(mid.x).toBeLessThan(field.width * 0.95);
      expect(await squinting(page, a), `${a} not squinting`).toBe(false);
      // b hit (at a's landing, b's own hit time): flashed, squinting (R303).
      await at(page, hit - 0.5 + 0.004);
      expect(await brightness(page, b), `${b} hit`).toBeGreaterThan(1.5);
      expect(await brightness(page, a), `${a} not hit`).toBe(1);
      expect(await squinting(page, b), `${b} squints`).toBe(true);
      expect(await squinting(page, a), `${a} not`).toBe(false);
      // b's shot back, partway across from the right (its path mirrored).
      await at(page, flight + 0.5);
      const back = await shot(page, 'b');
      expect(back.shown, 'b fires back').toBe(true);
      expect(back.x).toBeGreaterThan(field.width * 0.15);
      expect(await squinting(page, b), `${b} over it`).toBe(false);
      await at(page, hit + 0.004);
      expect(await brightness(page, a), `${a} hit`).toBeGreaterThan(1.5);
      expect(await squinting(page, a), `${a} squints`).toBe(true);
      // The squint lies on its ball, moved with it.
      const [ball, squint] = await Promise.all([page.getByTestId(`title-ball-${a}`).boundingBox(), page.getByTestId(`title-squint-${a}`).boundingBox()]);
      expect(Math.abs(ball!.x - squint!.x) + Math.abs(ball!.y - squint!.y), 'the squint on its ball').toBeLessThan(1);
      // Still off the name, Advanced and the starts, flinching.
      const name = (await page.getByTestId('app-title').boundingBox())!;
      const advanced = (await page.getByTestId('title-advanced').boundingBox())!;
      const cards = (await page.getByTestId('start-cards').boundingBox())!;
      for (const tag of [a, b]) {
        const box = await drawnBox(page, `title-ball-${tag}`);
        expect(apart(box, name), `${tag} off the name`).toBe(true);
        expect(apart(box, advanced), `${tag} off Advanced`).toBe(true);
        expect(box.y + box.height, `${tag} above the cards`).toBeLessThanOrEqual(cards.y);
      }
      if (process.env['EVIDENCE']) {
        await at(page, flight);
        await page.screenshot({ path: `docs/evidence/R301/${kind}-${w}-flight.png`, clip: { x: 0, y: 0, width: w, height: Math.min(h, 160) } });
      }
    });
  }
}

/**
 * Each eye's pixels: at its middle, whether white; and just under where an angry brow crosses its middle (ANGRY_CUT of its
 * height down from its top), whether the eye's white or the brow's dark outline (what is above the brow is the flag, white
 * on France's). The image is square about the ball, drawn at 64 px.
 */
async function eyes(page: Page, testid: string, look: 1 | -1, open = 1): Promise<{ middle: 'white' | 'dark' | 'other'; brow: 'white' | 'dark' | 'other' }[]> {
  return page.getByTestId(testid).evaluate(
    async (el, [look, k]) => {
      const img = el as HTMLImageElement;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      const at = (x: number, y: number): 'white' | 'dark' | 'other' => {
        const d = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
        return d[0]! > 235 && d[1]! > 235 && d[2]! > 235 ? 'white' : d[0]! < 80 && d[1]! < 80 && d[2]! < 80 ? 'dark' : 'other';
      };
      const u = 64 / k.ballR;
      const cx = c.width / 2 + k.across * look * u;
      const cy = c.height / 2 + k.up * u;
      return [-1, 1].map((s) => {
        const ex = cx + s * k.gap * u;
        return { middle: at(ex, cy + 0.2 * k.ry * u * k.open), brow: at(ex, cy - k.ry * k.open * (1 - 2 * k.cut) * u + 1.5) };
      });
    },
    [look, { ballR: BALL_R, across: EYES_ACROSS, up: EYES_UP, gap: EYE_GAP, ry: EYE_RY, cut: ANGRY_CUT, open }] as const,
  );
}

// R302 (the user's "Shouldn't they have angry eyes when fighting?"): the fighters' eyes are cut by the shader's brow, falling
// toward each other; a nation's ball on its button is calm.
test('the fighters have angry eyes; the balls on the nation buttons are calm', async ({ page }) => {
  for (const [i, { a, b }] of BATTLES.entries()) {
    await openBattle(page, i);
    for (const [tag, look] of [
      [a, 1],
      [b, -1],
    ] as const) {
      for (const eye of await eyes(page, `title-ball-${tag}`, look)) expect(eye, `${tag}: its brow across the eye`).toEqual({ middle: 'white', brow: 'dark' });
      // R303: its squint, the brow lower on an eye FLINCH_OPEN high (a slit, mostly its outline), where the open eye is white.
      for (const eye of await eyes(page, `title-squint-${tag}`, look, FLINCH_OPEN)) expect(eye.brow, `${tag} squints`).toBe('dark');
      for (const eye of await eyes(page, `title-ball-${tag}`, look, FLINCH_OPEN)) expect(eye.brow, `${tag} open: white there`).toBe('white');
    }
  }
  for (const s of SUGGESTED['1938'].nations) for (const eye of await eyes(page, `start-ball-${s.tag}`, 1)) expect(eye, `${s.tag} calm`).toEqual({ middle: 'white', brow: 'white' });
});

test('one battle a page load, each in turn; a first visit picks one and keeps it', async ({ page }) => {
  await page.goto('/');
  const first = await page.getByTestId('title-battle').getAttribute('data-battle');
  const i = BATTLES.findIndex((x) => x.kind === first);
  expect(i).toBeGreaterThanOrEqual(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), KEY_BATTLE)).toBe(String(i));
  for (let k = 1; k <= BATTLES.length; k++) {
    await page.reload();
    await expect(page.getByTestId('title-battle')).toHaveAttribute('data-battle', BATTLES[(i + k) % BATTLES.length]!.kind);
  }
});

test('the nation chosen to play hops on its button; the others stand', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.getByTestId('start-nation-POL').click();
  await expect(page.getByTestId('start-nation-POL')).toHaveAttribute('aria-checked', 'true');
  const running = (tag: string) => page.getByTestId(`start-ball-${tag}`).evaluate((e) => e.getAnimations().length);
  expect(await running('POL')).toBe(1);
  for (const s of SUGGESTED['1938'].nations.filter((s) => s.tag !== 'POL')) expect(await running(s.tag), s.tag).toBe(0);
});

for (const [i, { kind }] of BATTLES.entries()) {
  test(`with reduced motion asked for, nothing moves and no shot shows (the ${kind} battle)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1280, height: 720 });
    await openBattle(page, i);
    await expect(page.locator('.title-ball').first()).toBeVisible();
    await page.getByTestId('start-nation-POL').click();
    expect(await page.evaluate(() => document.getAnimations().map((a) => (a as CSSAnimation).animationName).filter((n) => /^title-/.test(n)))).toEqual([]);
    for (const side of ['a', 'b']) await expect(page.getByTestId(`title-shot-${side}`)).toBeHidden();
    for (const el of await page.locator('.title-squint').all()) expect(await el.evaluate((e) => getComputedStyle(e).opacity), 'no squint').toBe('0');
  });
}
