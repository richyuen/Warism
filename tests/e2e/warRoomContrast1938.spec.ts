import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';

// ROADMAP R454 (the war-room table, ADR-1380): every panel's text reads on its card, 4.5:1 at the least (3:1 for large
// text, as WCAG has it), on a desk and a phone. Each view is opened and every visible piece of text in it is weighed
// against the background it stands on: the first opaque one among its ancestors (a gradient by the mean of its stops).

interface Bad { view: string; text: string; ratio: number; fg: string; bg: string; of: string }

async function sweep(page: Page, view: string, root: string): Promise<{ seen: number; bad: Bad[] }> {
  return page.evaluate(
    ([view, root]) => {
      const parse = (c: string): number[] | null => {
        const m = c.match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const p = m[1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
        return [p[0]!, p[1]!, p[2]!, p.length > 3 ? p[3]! : 1];
      };
      const stops = (img: string): number[] | null => {
        const all = [...img.matchAll(/rgba?\([^)]+\)/g)].map((m) => parse(m[0])!).filter((c) => c[3]! > 0.5);
        if (all.length === 0) return null;
        const n = all.length;
        return [0, 1, 2].map((k) => all.reduce((s, c) => s + c[k]!, 0) / n).concat(1);
      };
      const lum = (c: number[]): number => {
        const f = (v: number): number => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
      };
      const backOf = (e: Element | null): number[] | null => {
        for (let el = e; el; el = el.parentElement) {
          const cs = getComputedStyle(el);
          const g = cs.backgroundImage !== 'none' ? stops(cs.backgroundImage) : null;
          if (g) return g;
          const b = parse(cs.backgroundColor);
          if (b && b[3]! > 0.85) return b;
        }
        return null;
      };
      const bad: Bad[] = [];
      let seen = 0;
      const base = document.querySelector(root);
      if (!base) return { seen, bad };
      const walk = document.createTreeWalker(base, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const text = (n.textContent ?? '').trim();
        const el = n.parentElement;
        if (!text || !el || /^[\s·•×✕−+▾▸⚔…|/:,.()-]*$/.test(text)) continue;
        if (el.closest('[disabled], [aria-disabled="true"], option')) continue;
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) continue;
        if (r.bottom < 0 || r.right < 0 || r.top > innerHeight || r.left > innerWidth) continue;
        // Lettering outlined in ink (the title's name) is read by its outline, as a logo is.
        if (Number.parseFloat(cs.getPropertyValue('-webkit-text-stroke-width')) >= 1) continue;
        let o = 1;
        for (let a: Element | null = el; a; a = a.parentElement) o *= Number(getComputedStyle(a).opacity);
        if (o < 0.05) continue;
        const bg = backOf(el);
        const fg = parse(cs.color);
        // Text painted by its background (a gradient clipped to the letters) is weighed by no colour of its own.
        if (!bg || !fg || fg[3]! === 0) continue;
        const a = fg[3]! * o;
        const mixed = [0, 1, 2].map((k) => fg[k]! * a + bg[k]! * (1 - a));
        const against = (b: number[]): number => {
          const [l1, l2] = [lum(mixed), lum(b)];
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };
        // A halo (a text-shadow blurred a pixel or more round the letters) is what the letters stand on.
        const halo = /(rgba?\([^)]+\))\s+-?[\d.]+px\s+-?[\d.]+px\s+([\d.]+)px/.exec(cs.textShadow);
        const haloC = halo && Number(halo[2]) >= 1 ? parse(halo[1]!) : null;
        const ratio = Math.max(against(bg), haloC && haloC[3]! > 0.85 ? against(haloC) : 0);
        const px = Number.parseFloat(cs.fontSize);
        const large = px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700);
        seen++;
        if (ratio < (large ? 3 : 4.5)) bad.push({ view, text: text.slice(0, 40), ratio: Math.round(ratio * 100) / 100, fg: cs.color, bg: `rgb(${bg.slice(0, 3).map(Math.round).join(',')})`, of: `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').split(' ').join('.')}` });
      }
      return { seen, bad };
    },
    [view, root] as const,
  );
}

async function game(page: Page, w: number, h: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}

for (const [w, h] of [[1280, 800], [390, 844]] as const) {
  test(`every panel's text reads on its card at ${w} × ${h}`, async ({ page }) => {
    test.setTimeout(300_000);
    const bad: Bad[] = [];
    let seen = 0;
    const take = async (view: string, root = '#ui'): Promise<void> => {
      await page.waitForTimeout(400);
      const r = await sweep(page, view, root);
      seen += r.seen;
      bad.push(...r.bad);
    };
    const open = async (id: string): Promise<boolean> => {
      let b = page.getByTestId(id);
      if (!(await b.isVisible())) {
        const more = page.getByTestId('more-btn');
        if (await more.isVisible()) await more.click();
        b = page.getByTestId(id);
      }
      if (!(await b.isVisible())) return false;
      await b.click();
      return true;
    };

    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.waitForTimeout(2500);
    await take('title', 'body');

    await game(page, w, h);
    await take('the map');
    const ger = NATIONS_1938.findIndex((n) => n.tag === 'GER') + 1;
    await page.evaluate((id) => (window.__warsim!.hud.selected.value = id), ger);
    const panel = page.getByTestId('nation-panel');
    if (await panel.isVisible()) {
      for (const tab of await panel.locator('.panel-tabs .tab').all()) {
        await tab.click();
        await take(`nation: ${(await tab.textContent())?.trim()}`);
      }
      await page.getByTestId('nation-close').click();
    }
    for (const id of ['stats-btn', 'history-btn', 'relations-btn', 'settings-btn', 'editor-btn', 'god-btn', 'mapmode-btn']) {
      if (!(await open(id))) continue;
      await take(id);
      // Shut it again: its own button toggles it, Escape shuts a menu.
      const b = page.getByTestId(id);
      if (await b.isVisible()) await b.click({ timeout: 2000 }).catch(() => undefined);
      await page.keyboard.press('Escape');
    }
    expect(seen, 'pieces of text weighed').toBeGreaterThan(80);
    const once = [...new Map(bad.map((b) => [`${b.text}|${b.fg}|${b.bg}`, b])).values()];
    expect(once, `text under 4.5:1 (3:1 large): ${JSON.stringify(once.slice(0, 80))}`).toEqual([]);
  });
}

// R458: what the sweep above did not open. The tooltip's names and the menu's title were the dark cards' pale words on
// paper from R454 on, and a phone's Diplomacy, lit, pale on its cream tab.
test('the tooltip, a nation\'s menu and the lit Diplomacy button read on their cards', async ({ page }) => {
  test.setTimeout(180_000);
  await game(page, 1280, 800);
  await page.waitForFunction(() => window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
  const [x, y] = cellOf(12.9, 51.75, SIZE_1938.w, SIZE_1938.h);
  await page.evaluate(({ x, y }) => window.__warsim!.view!.controller.set({ cx: x, cy: y, scale: 6 }), { x, y });
  await page.waitForTimeout(500);
  await page.mouse.move(640, 400);
  await expect(page.getByTestId('map-tooltip')).toHaveText('Germany');
  const tip = await sweep(page, 'tooltip', '[data-testid=map-tooltip]');
  expect(tip.seen).toBeGreaterThan(0);
  expect(tip.bad).toEqual([]);
  await page.mouse.click(640, 400, { button: 'right' });
  await expect(page.getByTestId('nation-menu')).toBeVisible();
  const menu = await sweep(page, 'menu', '[data-testid=nation-menu]');
  expect(menu.seen).toBeGreaterThan(1);
  expect(menu.bad).toEqual([]);
  await page.keyboard.press('Escape');
  // The lit button's own rule, on a button of its class (it stands on a touch screen alone).
  const lit = await page.evaluate(() => {
    const b = document.createElement('button');
    b.className = 'bar-btn bar-diplomacy active';
    b.id = 'lit-diplomacy';
    b.textContent = 'Diplomacy';
    document.querySelector('.bottombar')!.append(b);
    return true;
  });
  expect(lit).toBe(true);
  const button = await sweep(page, 'diplomacy', '#lit-diplomacy');
  expect(button.seen).toBe(1);
  expect(button.bad).toEqual([]);
});
