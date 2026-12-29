import { expect, test, type Locator } from '@playwright/test';
import { geometryOf } from '../../src/shared/scenarios';
import { EUROPES } from '../../src/shared/suggested';
import { cellOf } from '../../src/sim/data/terrain';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { europeWindow } from '../../tools/data/preview';

// ROADMAP R474 (the war-room table polished): the title's cards. A picture stands within its card, its words are whole, the
// starts beside "Play a nation" show the whole world, a narrow screen's low pictures show Europe, and a countryball that leaps is not
// cut at its row's edge.

// The title is light, a run of eight browsers beside it is not.
test.beforeEach(() => test.setTimeout(90_000));

for (const [w, h] of [[1280, 800], [1024, 768], [844, 390], [390, 844]] as const) {
  test(`${w} × ${h}: the pictures in their cards, every choice's words whole`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await expect(page.getByTestId('start-cards')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const out = await page.evaluate(() => {
      const wrong: string[] = [];
      for (const img of document.querySelectorAll<HTMLElement>('.start-map, .start-europe-map')) {
        const card = img.closest<HTMLElement>('.title-card')!;
        const [a, b] = [img.getBoundingClientRect(), card.getBoundingClientRect()];
        const pad = parseFloat(getComputedStyle(card).paddingRight) + parseFloat(getComputedStyle(card).borderRightWidth);
        if (a.right > b.right - pad + 0.5 || a.left < b.left + pad - 0.5) wrong.push(`${card.dataset.testid}: its picture ${(a.right - b.right + pad).toFixed(1)} px past its text's edge`);
      }
      const g = document.createElement('canvas').getContext('2d')!;
      for (const s of document.querySelectorAll('select')) {
        const cs = getComputedStyle(s);
        g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        // Its arrow takes 20 px of it.
        const room = s.clientWidth - parseFloat(cs.paddingLeft) - Math.max(parseFloat(cs.paddingRight), 20);
        for (const o of s.options) if (g.measureText(o.text).width > room + 0.5) wrong.push(`${s.dataset.testid}: "${o.text}" ${g.measureText(o.text).width.toFixed(0)} px in ${room.toFixed(0)}`);
      }
      return { wrong, wide: document.documentElement.scrollWidth - innerWidth };
    });
    expect(out.wrong).toEqual([]);
    expect(out.wide, 'the page no wider than the screen').toBeLessThanOrEqual(0);
  });
}

for (const [w, h] of [[768, 1024], [844, 390], [390, 844]] as const) {
  test(`${w} × ${h}: Europe and Japan on each start's picture, low as it is`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await expect(page.getByTestId('start-cards')).toBeVisible();
    const shown = await page.locator('.start-map').evaluateAll(async (els) => {
      const maps = els as HTMLImageElement[];
      await Promise.all(maps.map((m) => m.decode()));
      return maps.map((m) => {
        // The part of the picture's height its box keeps, and where it begins.
        const part = m.clientHeight / (m.clientWidth * (m.naturalHeight / m.naturalWidth));
        const from = (1 - part) * (parseFloat(getComputedStyle(m).objectPosition.split(' ')[1]!) / 100);
        return [from, from + part] as const;
      });
    });
    expect(shown).toHaveLength(3);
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
    for (const id of Object.keys(EUROPES)) await showsEurope(page.getByTestId(`start-europe${id}`).locator('.start-europe-map'));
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

test('at 1280 the starts beside "Play a nation" show the world whole, and no card is taller for it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.getByTestId('start-cards')).toBeVisible();
  const box = async (id: string): Promise<{ y: number; width: number; height: number }> => (await page.getByTestId(id).boundingBox())!;
  for (const id of ['start-watch', 'start-random']) {
    const map = (await page.getByTestId(id).locator('.start-map').boundingBox())!;
    // The picture is 2:1; to 1.75 it loses a sixteenth at each side, Alaska and New Zealand still on it.
    expect(map.width / map.height, `${id}'s picture`).toBeGreaterThan(1.75);
    expect(map.width / map.height, `${id}'s picture`).toBeLessThan(2.05);
  }
  // As tall as "Play a nation", which was 522 px.
  for (const id of ['start-watch', 'start-play', 'start-random']) expect((await box(id)).height, id).toBeLessThanOrEqual(524);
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
