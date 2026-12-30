import { expect, test, type Locator, type Page } from '@playwright/test';
import { geometryOf } from '../../src/shared/scenarios';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { europeWindow } from '../../tools/data/preview';

// ROADMAP R474 (the war-room table polished), R551 (one card a world): the title's cards. Nothing in them is cut or lies over another, a picture stands within
// its card, its words are whole, 1938 and the random world show the whole world, a narrow screen's low pictures show Europe, and a countryball that leaps is
// not cut at its row's edge.

// The title is light, a run of eight browsers beside it is not.
test.beforeEach(() => test.setTimeout(90_000));

// A desk's windows, a tablet's both ways, a phone's both ways down to the smallest.
const SIZES = [[1920, 1080], [1440, 900], [1280, 800], [1120, 720], [1024, 768], [1000, 700], [860, 800], [768, 1024], [852, 393], [844, 390], [734, 343], [700, 800], [667, 375], [600, 800], [412, 915], [390, 844], [360, 740], [320, 568]] as const;
test('at every size: the pictures in their cards, every choice\'s words whole, each button on one line, nothing past its card or over another', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('start-cards')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const [w, h] of SIZES) {
    await page.setViewportSize({ width: w, height: h });
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(w);
    const out = await page.evaluate(() => {
      const wrong: string[] = [];
      const name = (e: Element): string => (e as HTMLElement).dataset.testid ?? (e.className || e.tagName);
      const g = document.createElement('canvas').getContext('2d')!;
      for (const s of document.querySelectorAll('select')) {
        const cs = getComputedStyle(s);
        g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        // Its arrow takes 20 px of it.
        const room = s.clientWidth - parseFloat(cs.paddingLeft) - Math.max(parseFloat(cs.paddingRight), 20);
        for (const o of s.options) if (g.measureText(o.text).width > room + 0.5) wrong.push(`${s.dataset.testid}: "${o.text}" ${g.measureText(o.text).width.toFixed(0)} px in ${room.toFixed(0)}`);
      }
      const over = (a: DOMRect, b: DOMRect): boolean => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      const cards = [...document.querySelectorAll<HTMLElement>('.start-cards > .title-card')];
      for (const [i, card] of cards.entries()) {
        const box = card.getBoundingClientRect();
        for (const other of cards.slice(i + 1)) if (over(box, other.getBoundingClientRect())) wrong.push(`${name(card)} over ${name(other)}`);
        const cs = getComputedStyle(card);
        const px = (...of: (keyof CSSStyleDeclaration)[]): number => of.reduce<number>((sum, k) => sum + parseFloat(String(cs[k])), 0);
        const [left, right, foot] = [box.left + px('paddingLeft', 'borderLeftWidth'), box.right - px('paddingRight', 'borderRightWidth'), box.bottom - px('paddingBottom')];
        const parts = [...card.querySelectorAll('h2, img.start-map, p, button, select, a')];
        for (const [k, e] of parts.entries()) {
          const r = e.getBoundingClientRect();
          if (r.left < left - 0.6 || r.right > right + 0.6 || r.bottom > foot + 1) wrong.push(`${name(card)}: ${name(e)} ${Math.max(left - r.left, r.right - right, r.bottom - foot).toFixed(1)} px past its text's edge`);
          if (e.tagName !== 'SELECT' && e.scrollWidth > e.clientWidth + 1) wrong.push(`${name(e)}: ${e.scrollWidth} px of words in ${e.clientWidth}`);
          for (const q of parts.slice(k + 1)) if (over(r, q.getBoundingClientRect())) wrong.push(`${name(e)} over ${name(q)}`);
        }
        for (const b of card.querySelectorAll('.start-btn')) {
          const words = document.createRange();
          words.selectNodeContents(b);
          if (words.getClientRects().length > 1) wrong.push(`${name(b)}: "${b.textContent}" on two lines`);
        }
      }
      return { wrong, cards: cards.length, wide: document.querySelector('[data-testid=title-screen]')!.scrollWidth - innerWidth };
    });
    expect(out.wrong, `${w} × ${h}`).toEqual([]);
    expect(out.cards).toBe(5);
    expect(out.wide, `${w} × ${h}: the page no wider than the screen`).toBeLessThanOrEqual(0);
  }
});

// R551: a window made another size, or a phone turned, has the page of one opened at that size: a part of a card that asks for the room of all of them, not
// for its card's, may be left a size behind (`style.css`, `.start-cards`).
test('a window resized is laid out as one opened at that size', async ({ page, context }) => {
  const places = (p: Page): Promise<string[]> =>
    p.evaluate(() => {
      const page = document.querySelector('[data-testid=title-screen]')!;
      return [...document.querySelectorAll('.start-cards .title-card, .start-cards .start-map, .start-cards .start-btn, .start-cards select, .start-cards p')].map((e) => {
        const r = e.getBoundingClientRect();
        return [r.left, r.top + page.scrollTop, r.width, r.height].map(Math.round).join(' ');
      });
    });
  const ready = async (p: Page, w: number, h: number): Promise<void> => {
    await p.setViewportSize({ width: w, height: h });
    if (p.url() === 'about:blank') await p.goto('/');
    await expect(p.getByTestId('start-cards')).toBeVisible();
    await p.evaluate(() => document.fonts.ready);
    await expect.poll(() => p.evaluate(() => innerWidth)).toBe(w);
  };
  await ready(page, 1280, 720);
  for (const [w, h] of [[900, 700], [1440, 900]] as const) {
    await ready(page, w, h);
    const opened = await context.newPage();
    await ready(opened, w, h);
    const want = await places(opened);
    expect(want.length).toBeGreaterThan(30);
    await expect.poll(() => places(page), `${w} × ${h}`).toEqual(want);
    await opened.close();
  }
});

// R551: until then the page was 1,506 px high at 1440 and 3,009 on a phone, with 1938's world on two cards.
test('the page is under three quarters of what it was on a desk, and no longer than it was on a phone', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('start-cards')).toBeVisible();
  for (const [w, h, most] of [[1440, 900, 0.75 * 1506], [390, 844, 3009]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(w);
    expect(await page.getByTestId('title-screen').evaluate((e) => e.scrollHeight), `${w} × ${h}`).toBeLessThanOrEqual(most);
  }
});

for (const [w, h] of [[768, 1024], [844, 390], [390, 844]] as const) {
  test(`${w} × ${h}: Europe and Japan on each picture of the world, low as it is`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await expect(page.getByTestId('start-cards')).toBeVisible();
    const shown = await page.locator('.start-map:not(.of-europe)').evaluateAll(async (els) => {
      const maps = els as HTMLImageElement[];
      await Promise.all(maps.map((m) => m.decode()));
      return maps.map((m) => {
        // The part of the picture's height its box keeps, and where it begins.
        const part = m.clientHeight / (m.clientWidth * (m.naturalHeight / m.naturalWidth));
        const from = (1 - part) * (parseFloat(getComputedStyle(m).objectPosition.split(' ')[1]!) / 100);
        return [from, from + part] as const;
      });
    });
    expect(shown).toHaveLength(2);
    // On the map's own height: Berlin and Tokyo, with room over and under.
    const at = (lon: number, lat: number): number => cellOf(lon, lat, SIZE_1938.w, SIZE_1938.h)[1] / SIZE_1938.h;
    for (const [from, to] of shown) {
      expect(from, 'where the picture begins').toBeLessThan(at(13.4, 52.5) - 0.02);
      expect(to, 'where it ends').toBeGreaterThan(at(139.7, 35.7) + 0.02);
    }
  });
}

for (const [w, h] of [[1600, 900], [1280, 800], [768, 1024], [844, 390], [390, 844]] as const) {
  test(`${w} × ${h}: the pictures of 1805 and 1848 show Europe from Paris to Moscow and from Stockholm to Naples (R525, R537)`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    for (const id of ['1848', '1805']) await showsEurope(page.getByTestId(`start-world${id}`).locator('.start-map'));
  });
}
async function showsEurope(map: Locator): Promise<void> {
  await expect(map).toBeVisible();
  const [x0, y0, x1, y1] = await map.evaluate(async (el) => {
    const m = el as HTMLImageElement;
    await m.decode();
    // The part of the picture its box keeps, in the picture's px.
    const scale = Math.max(m.clientWidth / m.naturalWidth, m.clientHeight / m.naturalHeight);
    const [px, py] = getComputedStyle(m).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    const [vw, vh] = [m.clientWidth / scale, m.clientHeight / scale];
    const [x, y] = [(m.naturalWidth - vw) * px!, (m.naturalHeight - vh) * py!];
    return [x, y, x + vw, y + vh] as const;
  });
  const from = europeWindow();
  const { w: W, h: H } = geometryOf('1848');
  for (const [place, lon, lat] of [['Paris', 2.35, 48.85], ['Moscow', 37.6, 55.75], ['Stockholm', 18.05, 59.3], ['Naples', 14.25, 40.85], ['Vienna', 16.37, 48.2]] as const) {
    const [x, y] = cellOf(lon, lat, W, H);
    const [px, py] = [(x - from.x) / from.step, (y - from.y) / from.step];
    expect(px > x0 && px < x1 && py > y0 && py < y1, `${place} at ${px.toFixed(0)}, ${py.toFixed(0)} of ${[x0, y0, x1, y1].map((v) => v.toFixed(0)).join(' ')}`).toBe(true);
  }
}

test('at 1280 the pictures of 1938 and of the random world show the world whole, and no card of a world is taller than the window for it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await expect(page.getByTestId('start-cards')).toBeVisible();
  for (const id of ['start-world1938', 'start-random']) {
    const map = (await page.getByTestId(id).locator('.start-map').boundingBox())!;
    // The picture is 2:1; to 1.75 it loses a sixteenth at each side, Alaska and New Zealand still on it.
    expect(map.width / map.height, `${id}'s picture`).toBeGreaterThan(1.75);
    expect(map.width / map.height, `${id}'s picture`).toBeLessThan(2.05);
  }
  for (const id of ['1938', '1848', '1805']) await expect(page.getByTestId(`start-world${id}`)).toBeInViewport({ ratio: 1 });
});

for (const [i, kind] of [[0, 'helmet'], [1, 'treads'], [2, 'hull']] as const) {
  for (const w of [1280, 390]) {
    test(`the ${kind} battle at ${w} px: no ball cut at its row's edge as it leaps`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      // The battle after the last one shown.
      await page.addInitScript((last) => localStorage.setItem('warsim.titleBattle', String(last)), (i + 2) % 3);
      await page.goto('/');
      await expect(page.getByTestId('title-battle')).toHaveAttribute('data-battle', kind);
      const past = await page.evaluate(async () => {
        const row = document.querySelector('[data-testid=title-battle]')!;
        const r = row.getBoundingClientRect();
        const balls = [...row.querySelectorAll<HTMLImageElement>('.title-ball:not(.title-squint)')];
        await Promise.all(balls.map((b) => b.decode()));
        // Where in its square picture each begins and ends.
        const drawn = balls.map((im) => {
          const c = document.createElement('canvas');
          [c.width, c.height] = [im.naturalWidth, im.naturalHeight];
          const g = c.getContext('2d')!;
          g.drawImage(im, 0, 0);
          const d = g.getImageData(0, 0, c.width, c.height).data;
          const rows = Array.from({ length: c.height }, (_, y) => y).filter((y) => Array.from({ length: c.width }, (_, x) => d[(y * c.width + x) * 4 + 3]!).some((a) => a > 40));
          return [rows[0]! / c.height, (rows.at(-1)! + 1) / c.height] as const;
        });
        let [over, under] = [-99, -99];
        // Its hop and its cycle are 2.6 and up to 5.6 s: each animation stepped through by hand.
        const anims = [...row.getAnimations({ subtree: true })];
        for (const a of anims) a.pause();
        for (let t = 0; t < 14_000; t += 20) {
          for (const a of anims) a.currentTime = t;
          balls.forEach((b, k) => {
            const q = b.getBoundingClientRect();
            over = Math.max(over, r.top - (q.top + drawn[k]![0] * q.height));
            under = Math.max(under, q.top + drawn[k]![1] * q.height - r.bottom);
          });
        }
        return { over, under };
      });
      console.log(`${kind} at ${w}: ${past.over.toFixed(1)} px over the row's top, ${past.under.toFixed(1)} under its foot`);
      expect(past.over, 'over the row').toBeLessThanOrEqual(0);
      expect(past.under, 'under the row').toBeLessThanOrEqual(0);
    });
  }
}
