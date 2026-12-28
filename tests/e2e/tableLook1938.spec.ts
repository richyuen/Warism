import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';
import { EventKind } from '../../src/shared/events';
import { cellOf } from '../../src/sim/data/terrain';
import { NATIONS_1938, SIZE_1938 } from '../../src/sim/scenario1938';

// ROADMAP R467 (the polish of the war-room table): what the sweeps of R454 (`warRoomContrast1938`) did not open. The game
// and the title are brought to the states they missed (a nation played, its menu on others, charts with points, the
// time-lapse, the director's caption, the alerts, the editor's flag, the title's Advanced form), and in each of them every
// element seen is asked the same things:
//   old   does it wear a colour of the dark riveted plates the table replaced (ADR-1380), its scroll bar with it (R487)?
//   low   is its text under 4.5:1 on what it stands on (3:1 large), a chart's by its fill?
//   line  is it a rule, an edge or a chart's line that nobody can see on its ground?
//   near  is it a panel's or a form's control with less than 3 px between it and the next (R469), or a group's name with less
//         between it and the row before it (R485)?
//   face  is it lettered in another face than Barlow and its condensed (R470)?
//   form  is it a list, a box, a slider or a colour's swatch as the browser draws it, blue and grey (R476), or a list, a field or
//         a file's button whose words are not as large as its row's (R488, R490)?

interface Look {
  old: string[];
  low: string[];
  line: string[];
  near: string[];
  face: string[];
  form: string[];
}

async function look(page: Page): Promise<Look> {
  await page.waitForTimeout(350);
  return page.evaluate(() => {
    type C = [number, number, number, number];
    const parse = (c: string): C | null => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (m) {
        const p = m[1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
        return [p[0]!, p[1]!, p[2]!, p.length > 3 ? p[3]! : 1];
      }
      const s = c.match(/color\(srgb ([^)]+)\)/);
      if (!s) return null;
      const p = s[1]!.split(/[\s/]+/).filter(Boolean).map(Number);
      return [p[0]! * 255, p[1]! * 255, p[2]! * 255, p.length > 3 ? p[3]! : 1];
    };
    // The plates' gunmetal, brass and parchment inks, and their veils of white and black.
    const OLD = new Set(['214,178,94', '20,24,32', '20,24,34', '12,16,22', '16,20,26', '255,243,196', '255,243,214', '241,230,210', '242,193,78', '242,194,48', '255,122,107', '244,213,141', '232,230,223', '200,191,174', '217,192,138', '217,196,138', '180,189,203', '243,227,181', '246,234,210', '201,196,180', '143,214,148', '240,138,122', '245,197,24', '29,26,18']);
    const isOld = (c: string): boolean => {
      const p = parse(c);
      if (!p || p[3] === 0) return false;
      const k = p.slice(0, 3).map(Math.round).join(',');
      return OLD.has(k) || (k === '255,255,255' && p[3] < 0.6) || (k === '0,0,0' && p[3] > 0.2 && p[3] < 0.6);
    };
    const lum = (c: readonly number[]): number => {
      const f = (v: number): number => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
    };
    const over = (f: C, b: readonly number[], o = 1): C => [0, 1, 2].map((k) => f[k]! * f[3] * o + b[k]! * (1 - f[3] * o)).concat(1) as C;
    const ratio = (a: readonly number[], b: readonly number[]): number => {
      const [x, y] = [lum(a), lum(b)];
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    const colours = (img: string): string[] => [...img.matchAll(/rgba?\([^)]+\)/g)].map((m) => m[0]);
    /** What a thing stands on: the fills of it and of its parents laid one on another, down to the first opaque one. */
    const ground = (e: Element | null): C | null => {
      const veils: C[] = [];
      const laid = (b: C): C => veils.reverse().reduce((g, v) => over(v, g), b);
      for (let el = e; el; el = el.parentElement) {
        const cs = getComputedStyle(el);
        const stops = colours(cs.backgroundImage).map((c) => parse(c)!).filter((c) => c[3] > 0.5);
        if (stops.length > 0) return laid([0, 1, 2].map((k) => stops.reduce((s, c) => s + c[k]!, 0) / stops.length).concat(1) as C);
        const b = parse(cs.backgroundColor);
        if (b && b[3] > 0.97) return laid(b);
        if (b && b[3] > 0) veils.push(b);
      }
      return null;
    };
    const name = (el: Element): string => `${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').split(' ').join('.')}`;
    const out = { old: new Set<string>(), low: new Set<string>(), line: new Set<string>(), near: new Set<string>(), face: new Set<string>(), form: new Set<string>() };
    const round = (r: number): string => r.toFixed(2);
    for (const el of document.body.querySelectorAll('*')) {
      // Not the title's two balls at each other, a picture; not the graph of Relations, coloured by its ties.
      if (['SCRIPT', 'STYLE', 'CANVAS', 'OPTION', 'OPTGROUP'].includes(el.tagName) || el.closest('.title-battle, .relations-panel svg, .unit-icon svg')) continue;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if ((r.width < 1 && r.height < 1) || cs.visibility === 'hidden' || cs.display === 'none' || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? '').join('').trim();
      const said = /[^\s·•−+▾▸…|/:,.()-]/.test(own) ? own.slice(0, 24) : '';
      let o = 1;
      for (let a: Element | null = el; a; a = a.parentElement) o *= Number(getComputedStyle(a).opacity);
      if (o < 0.05) continue;
      if (el instanceof SVGElement) {
        const svg = el.closest('svg')!;
        const g = ground(svg);
        if (!g || svg.closest('button')) continue;
        if (said !== '') {
          const f = parse(cs.fill);
          if (isOld(cs.fill)) out.old.add(`${name(el)} fill ${cs.fill}`);
          if (f && ratio(over(f, g, o), g) < 4.5) out.low.add(`${round(ratio(over(f, g, o), g))} ${name(el)} "${said}"`);
        }
        if (['line', 'path', 'polyline'].includes(el.tagName.toLowerCase()) && cs.stroke !== 'none') {
          const s = parse(cs.stroke);
          if (isOld(cs.stroke)) out.old.add(`${name(el)} stroke ${cs.stroke}`);
          if (s && ratio(over(s, g, o), g) < 1.2) out.line.add(`${round(ratio(over(s, g, o), g))} ${name(el)} stroke ${cs.stroke}`);
        }
        continue;
      }
      const field = el.matches('select, input:not([type="checkbox"], [type="range"], [type="color"], [type="file"])');
      if ((said !== '' || field) && !/^"?Barlow/.test(cs.fontFamily)) out.face.add(`${name(el)} ${cs.fontFamily.slice(0, 24)} "${said || el.getAttribute('data-testid')}"`);
      if (el.matches('select, input:is([type="checkbox"], [type="range"], [type="color"])') && cs.appearance !== 'none') out.form.add(`${name(el)} "${el.getAttribute('data-testid')}"`);
      if (el.matches('select, input:not([type="checkbox"], [type="range"], [type="color"])')) {
        const words = parseFloat((el as HTMLInputElement).type === 'file' ? getComputedStyle(el, '::file-selector-button').fontSize : cs.fontSize);
        const row = parseFloat(getComputedStyle(el.parentElement!).fontSize);
        if (Math.abs(words - row) > 0.1) out.form.add(`${name(el)} "${el.getAttribute('data-testid')}" in ${words} px, its row in ${row}`);
      }
      if (/auto|scroll/.test(cs.overflowY)) for (const c of colours(cs.getPropertyValue('scrollbar-color'))) if (isOld(c)) out.old.add(`${name(el)} scroll bar ${c}`);
      if (own !== '' && isOld(cs.color)) out.old.add(`${name(el)} colour ${cs.color}`);
      if (isOld(cs.backgroundColor)) out.old.add(`${name(el)} ground ${cs.backgroundColor}`);
      for (const c of colours(cs.backgroundImage)) if (isOld(c)) out.old.add(`${name(el)} ground ${c}`);
      const [within, about] = [ground(el), ground(el.parentElement)];
      for (const side of ['top', 'right', 'bottom', 'left'] as const) {
        if (parseFloat(cs.getPropertyValue(`border-${side}-width`)) === 0 || cs.getPropertyValue(`border-${side}-style`) === 'none') continue;
        const c = cs.getPropertyValue(`border-${side}-color`);
        const p = parse(c);
        if (isOld(c)) out.old.add(`${name(el)} ${side} edge ${c}`);
        if (!p || p[3] === 0) continue;
        const seen = [within, about].filter((g): g is C => g !== null).map((g) => ratio(over(p, g, o), g));
        if (seen.length > 0 && Math.max(...seen) < 1.12) out.line.add(`${round(Math.max(...seen))} ${name(el)} ${side} edge ${c}`);
      }
      // Lettering outlined in ink (the title's name) is read by its outline. A quiet war's swords are dim to say that there is
      // no battle to go to (`toBattle1938.spec.ts` holds them under half as strong).
      if (said === '' || el.closest('[disabled], [aria-disabled="true"], .war-quiet .war-swords') || parseFloat(cs.getPropertyValue('-webkit-text-stroke-width')) >= 1) continue;
      const f = parse(cs.color);
      if (!within || !f || f[3] === 0) continue;
      const ink = over(f, within, o);
      // A halo round the letters is what they stand on.
      const halo = /(rgba?\([^)]+\))\s+-?[\d.]+px\s+-?[\d.]+px\s+([\d.]+)px/.exec(cs.textShadow);
      const h = halo && Number(halo[2]) >= 1 ? parse(halo[1]!) : null;
      const at = Math.max(ratio(ink, within), h && h[3] > 0.85 ? ratio(ink, h) : 0);
      const px = parseFloat(cs.fontSize);
      if (at < (px >= 24 || (px >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5)) out.low.add(`${round(at)} ${name(el)} "${said}"`);
    }
    // What is pressed in a panel or a form: not a switch of parts set edge to edge (the Build tab's kinds), nor a box,
    // which has its words, nor a nation's stamps. The bar and the news over a phone's map are tight to leave it room.
    const pressed = [...document.querySelectorAll<HTMLElement>('button, select, input, a[href]')]
      .filter((e) => !e.closest('.build-kinds, .war-banner, .bottombar, .ticker, .trait-chip, svg') && !['checkbox', 'range', 'file'].includes((e as HTMLInputElement).type))
      .filter((e) => getComputedStyle(e).borderTopWidth !== '0px' && getComputedStyle(e).visibility !== 'hidden')
      .map((e) => {
        // As drawn: a phone's × has a finger's room about its tab of paper, a border with no colour and no paper under it.
        const [r, cs] = [e.getBoundingClientRect(), getComputedStyle(e)];
        const b = cs.backgroundClip === 'padding-box' && /, 0\)$/.test(cs.borderTopColor) ? parseFloat(cs.borderTopWidth) : 0;
        return { e, r: new DOMRect(r.x + b, r.y + b, Math.max(0, r.width - 2 * b), Math.max(0, r.height - 2 * b)) };
      })
      .filter(({ r }) => r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth);
    const card = (e: HTMLElement): Element | null => e.closest('.title-card, .player-alert, .nuke-alert, #ui > *');
    const says = (e: HTMLElement): string => `${name(e)} "${(e.textContent || (e as HTMLInputElement).placeholder || '').slice(0, 14)}"`;
    for (const [i, a] of pressed.entries())
      for (const b of pressed.slice(i + 1)) {
        // Of one card: what lies on what is the layout's specs' to judge.
        if (card(a.e) !== card(b.e)) continue;
        const [x, y] = [Math.max(a.r.left, b.r.left) - Math.min(a.r.right, b.r.right), Math.max(a.r.top, b.r.top) - Math.min(a.r.bottom, b.r.bottom)];
        // Beside one another or one over the other.
        const gap = y < -4 ? x : x < -4 ? y : 99;
        if (gap > -4 && gap < 3) out.near.add(`${gap.toFixed(1)} px ${says(a.e)} | ${says(b.e)}`);
      }
    // As laid out: a dossier lies turned.
    for (const e of document.querySelectorAll<HTMLElement>('.panel-sub')) {
      const before = e.previousElementSibling as HTMLElement | null;
      if (!before || before.offsetHeight === 0 || e.offsetHeight === 0) continue;
      const gap = e.offsetTop - before.offsetTop - before.offsetHeight;
      if (gap > -4 && gap < 3) out.near.add(`${gap} px over ${name(e)} "${e.textContent!.trim().slice(0, 24)}"`);
    }
    return { old: [...out.old], low: [...out.low], line: [...out.line], near: [...out.near], face: [...out.face], form: [...out.form] };
  });
}

const id = (tag: string): number => NATIONS_1938.findIndex((n) => n.tag === tag) + 1;
const { w: W, h: H } = SIZE_1938;

/** Each state's findings, one list. */
class Faults {
  readonly all: string[] = [];
  constructor(private readonly page: Page) {}
  async take(view: string): Promise<void> {
    const r = await look(this.page);
    for (const k of ['old', 'low', 'line', 'near', 'face', 'form'] as const) for (const l of r[k]) if (!this.all.some((a) => a.endsWith(`${k}: ${l}`))) this.all.push(`${view}: ${k}: ${l}`);
  }
}

async function game(page: Page, w: number, h: number): Promise<void> {
  await page.setViewportSize({ width: w, height: h });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
}
/** Runs the world on, and waits for the page to have it. */
async function run(page: Page, hours: number): Promise<void> {
  const tick = await page.evaluate(async (hours) => (await window.__warsim!.sim.step(hours)).tick, hours);
  await page.waitForFunction((t) => (window.__warsim!.hud.stats.value?.tick ?? 0) >= t - 24, tick, { timeout: 60_000 });
}
async function press(page: Page, testid: string): Promise<void> {
  const b = page.getByTestId(testid).first();
  if (!(await b.isVisible()) && (await page.getByTestId('more-btn').isVisible())) await page.getByTestId('more-btn').click();
  await b.click();
}

for (const [w, h] of [[1280, 800], [390, 844], [844, 390]] as const) {
  test(`${w} × ${h}: the title, its starts and its Advanced form, dressed as the table`, async ({ page }) => {
    const f = new Faults(page);
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.waitForTimeout(1500);
    await f.take('title');
    await page.getByTestId('title-advanced').click();
    for (const mode of ['title-mode-free', 'title-mode-replay']) {
      await page.getByTestId(mode).click();
      await page.getByTestId(mode).scrollIntoViewIfNeeded();
      await f.take(mode);
    }
    // The year over the slider's thumb, on a small screen under the fold.
    await page.locator('.title-year-thumb').scrollIntoViewIfNeeded();
    await f.take('the year');
    expect(f.all).toEqual([]);
  });

  test(`${w} × ${h}: a nation played, its tabs and its menu on the others, dressed as the table`, async ({ page }) => {
    test.setTimeout(120_000);
    const f = new Faults(page);
    await game(page, w, h);
    await page.waitForFunction(() => window.__warsim!.sim.mapLayers !== null, null, { timeout: 60_000 });
    await page.evaluate(({ GER, LUX }) => {
      window.__warsim!.sim.command({ kind: 'setPlayer', nation: GER });
      window.__warsim!.sim.command({ kind: 'forceWar', attacker: GER, defender: LUX });
    }, { GER: id('GER'), LUX: id('LUX') });
    await run(page, 1);
    await page.evaluate((n) => window.__warsim!.hud.onSelectNation(n), id('GER'));
    const panel = page.getByTestId('nation-panel');
    await expect(panel).toBeVisible();
    const tabs = await panel.locator('.panel-tabs .tab').all();
    expect(tabs.length, 'the played nation\'s tabs').toBeGreaterThanOrEqual(4);
    for (const tab of tabs) {
      await tab.click();
      // The month in parts is asked for when the tab is opened.
      if ((await tab.getAttribute('data-testid')) === 'tab-economy') await expect(page.getByTestId('panel-month')).toBeVisible();
      await f.take(`played: ${(await tab.textContent())?.trim()}`);
    }
    await page.getByTestId('nation-close').click();
    // The menu on a neutral, an ally and an enemy.
    for (const [who, tag, lon, lat, standing] of [['Poland', 'POL', 21, 52, 'neutral'], ['Italy', 'ITA', 11.2, 43.8, 'allied'], ['Luxembourg', 'LUX', 6.1, 49.75, 'war']] as const) {
      const [cx, cy] = cellOf(lon, lat, W, H);
      await page.evaluate(({ cx, cy }) => window.__warsim!.view!.controller.set({ cx, cy, scale: 12 }), { cx, cy });
      await page.waitForTimeout(400);
      // Its ground nearest the middle, clear of what the page has over the map.
      const at = await page.evaluate((n) => {
        const v = window.__warsim!.view!;
        for (let r = 0; r < 170; r += 6)
          for (let k = 0; k < 16; k++) {
            const [x, y] = [Math.round(innerWidth / 2 + r * Math.cos((k * Math.PI) / 8)), Math.round(innerHeight / 2 + r * Math.sin((k * Math.PI) / 8))];
            if (v.nationAt(x, y) === n && document.elementFromPoint(x, y)?.tagName === 'CANVAS') return [x, y] as const;
          }
        return null;
      }, id(tag));
      expect(at, `${who}'s ground on the screen`).not.toBeNull();
      await page.mouse.click(at![0], at![1], { button: 'right' });
      await expect(page.getByTestId('nation-menu'), who).toBeVisible();
      await expect(page.locator(`.nation-menu-standing.standing-${standing}`), `${who} is ${standing}`).toBeVisible();
      await f.take(`menu: ${who}`);
      await page.keyboard.press('Escape');
    }
    expect(f.all).toEqual([]);
  });

  test(`${w} × ${h}: History, the time-lapse and the charts, dressed as the table`, async ({ page }) => {
    test.setTimeout(120_000);
    const f = new Faults(page);
    await game(page, w, h);
    // Three samples of the charts, each a month's.
    await run(page, 24 * 95);
    await press(page, 'history-btn');
    await expect(page.getByTestId('history-row').first()).toBeVisible();
    await f.take('History');
    await page.getByTestId('history-timelapse').click();
    await expect(page.getByTestId('time-lapse')).toBeVisible();
    await page.evaluate(() => window.__warsim!.hud.seekTimeLapse(2));
    await f.take('the time-lapse');
    await page.getByTestId('time-lapse-close').click();
    await page.evaluate(() => (window.__warsim!.hud.showCharts.value = true));
    await expect(page.getByTestId('chart-svg')).toBeVisible();
    const box = (await page.getByTestId('chart-svg').boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5);
    await expect(page.getByTestId('chart-hover')).toBeVisible();
    await f.take('the charts');
    expect(f.all).toEqual([]);
  });

  test(`${w} × ${h}: Relations, Settings, the editor and God Mode, dressed as the table`, async ({ page }) => {
    test.setTimeout(120_000);
    const f = new Faults(page);
    await game(page, w, h);
    // R487: Settings kept room for its scroll bar, and its × stood 10 px further in than the others'.
    const corners: number[][] = [];
    for (const panel of ['history', 'relations', 'settings', 'editor']) {
      await press(page, `${panel}-btn`);
      await expect(page.getByTestId(`${panel}-panel`)).toBeVisible();
      corners.push(await page.getByTestId(`${panel}-panel`).evaluate((e) => {
        const [a, x] = [e, e.querySelector('.panel-close')!].map((el) => el.getBoundingClientRect());
        return [a!.right - x!.right, x!.top - a!.top];
      }));
      if (panel === 'editor') {
        await page.evaluate((n) => (window.__warsim!.hud.editor.value = { ...window.__warsim!.hud.editor.value, nation: n }), id('GER'));
        await page.getByTestId('editor-flag-open').click();
        await expect(page.getByTestId('flag-editor')).toBeVisible();
      }
      // Its head, then its foot.
      await f.take(panel);
      await page.getByTestId(`${panel}-panel`).evaluate((el) => (el.scrollTop = 1e5));
      await f.take(`${panel}, its foot`);
      await press(page, `${panel}-btn`);
    }
    for (const k of [0, 1]) {
      const at = corners.map((c) => c[k]!);
      expect(Math.max(...at) - Math.min(...at), `px between the panels' × from their ${k ? 'top' : 'right'}: ${at.map((v) => v.toFixed(1)).join(', ')}`).toBeLessThan(0.6);
    }
    await press(page, 'god-btn');
    await page.getByTestId('god-tool-nuke').click();
    await expect(page.getByTestId('god-nuke-size')).toBeVisible();
    await f.take('God Mode, a bomb in hand');
    // R490: the bomb's list as high as the tools beside it, 28 px on a phone: R273's rule had missed it, and it was 20.
    const [pick, tool] = await page.evaluate(() => ['god-nuke-size', 'god-tool-nuke'].map((id) => document.querySelector(`[data-testid=${id}]`)!.getBoundingClientRect().height));
    expect(Math.abs(pick! - tool!), `the bomb's list ${pick} px high, the tool ${tool}`).toBeLessThan(0.6);
    await page.getByTestId('god-tool-nuke').click();
    await page.evaluate((n) => window.__warsim!.hud.onSelectNation(n), id('POL'));
    await page.getByTestId('tab-god').click();
    await f.take('God Mode');
    expect(f.all).toEqual([]);
  });

  test(`${w} × ${h}: what comes over the map by itself, dressed as the table`, async ({ page }) => {
    test.setTimeout(120_000);
    const f = new Faults(page);
    await page.addInitScript(() => sessionStorage.setItem('warsim.cueAsked', 'play'));
    await game(page, w, h);
    await expect(page.getByTestId('first-cue')).toBeVisible();
    await f.take('the first cue');
    await page.getByTestId('first-cue-close').click();
    await page.evaluate(({ GER, LUX, POL }) => {
      window.__warsim!.sim.command({ kind: 'setPlayer', nation: GER });
      for (const defender of [LUX, POL]) window.__warsim!.sim.command({ kind: 'forceWar', attacker: GER, defender });
    }, { GER: id('GER'), LUX: id('LUX'), POL: id('POL') });
    await run(page, 2);
    await expect(page.locator('.player-alert').nth(1)).toBeVisible();
    await f.take('the player\'s alerts');
    // R469: their buttons in one column at the right, whatever the words' length.
    const ends = await page.locator('.player-alert').evaluateAll((els) => els.map((e) => {
      const [show, close] = ['show', 'close'].map((b) => e.querySelector(`[data-testid=player-alert-${b}]`)!.getBoundingClientRect());
      return [Math.round(show!.left), Math.round(e.getBoundingClientRect().right - close!.right)];
    }));
    expect(new Set(ends.map(([left]) => left)).size, `"Show" at ${ends.map(([left]) => left).join(', ')}`).toBe(1);
    for (const [, room] of ends) expect(room, 'the last button at the card\'s right end').toBeLessThanOrEqual(16);
    // R479: the ranking folded, on a phone, as wide as its name.
    if (w !== 1280) {
      const [box, words] = await page.getByTestId('stats-ranking').evaluate((e) => {
        const r = document.createRange();
        r.selectNodeContents(e.querySelector('[data-testid=ranking-toggle]')!);
        return [e.getBoundingClientRect().width, r.getBoundingClientRect().width];
      });
      expect(box! - words!, 'px of the folded ranking that are not its name').toBeLessThanOrEqual(40);
    }
    // The caption, a nuclear alert and a fleet's meeting, of this war's own row: each the page's to draw, set as the sim would.
    const row = await page.evaluate(async (kind) => {
      const r = (await window.__warsim!.sim.history()).filter((x) => x.kind === kind).pop()!;
      const hud = window.__warsim!.hud;
      hud.playerAlerts.value = [];
      hud.nukeAlerts.value = [{ row: { ...r, i: 1, x: 1000, y: 300 }, at: performance.now() }];
      hud.seaMeet.value = { fleet: 1, tick: hud.tick.value, x: 1000, y: 300, enemy: 'nation.FRA', byHand: true };
      return { ...r, i: 1, x: 1000, y: 300 };
    }, EventKind.WarDeclared);
    await expect(page.getByTestId('nuke-alert')).toBeVisible();
    await expect(page.getByTestId('sea-meet')).toBeVisible();
    await f.take('the alerts');
    // R492: the fleet's notice said in two lines. Beside its three buttons its words had five on an upright phone, where the
    // buttons are under them now, and three to eight on a phone on its side, where it is clear of the map key at its widest (by
    // itself: under another alert it is lower than the key).
    await page.evaluate(() => {
      const hud = window.__warsim!.hud;
      hud.nukeAlerts.value = [];
      hud.setMapMode('airControl');
    });
    for (const [nw, nh] of w === 844 ? ([[667, 375], [734, 343], [w, h]] as const) : ([[w, h]] as const)) {
      await page.setViewportSize({ width: nw, height: nh });
      await expect
        .poll(() =>
          page.evaluate(() => {
            const [card, words, fight, key] = ['sea-meet', 'sea-meet-text', 'sea-meet-fight', 'map-legend'].map((id) => document.querySelector(`[data-testid=${id}]`)!.getBoundingClientRect());
            const lines = Math.round(words!.height / (1.2 * parseFloat(getComputedStyle(document.querySelector('[data-testid=sea-meet-text]')!).fontSize)));
            const clear = card!.left >= key!.right || card!.top >= key!.bottom || card!.bottom <= key!.top;
            return `${lines <= 2 ? 'two lines or one' : `${lines} lines`}, its buttons ${fight!.top >= words!.bottom ? 'under' : 'beside'} its words, ${clear ? 'clear of' : 'over'} the key`;
          }),
          { message: `the fleet's notice at ${nw} × ${nh}` },
        )
        .toBe(`two lines or one, its buttons ${w === 390 ? 'under' : 'beside'} its words, clear of the key`);
    }
    await page.evaluate(() => window.__warsim!.hud.setMapMode('political'));
    await page.evaluate((row) => {
      const hud = window.__warsim!.hud;
      hud.nukeAlerts.value = [];
      hud.seaMeet.value = null;
      hud.director.caption.value = row;
    }, row);
    await expect(page.getByTestId('director-caption')).toBeVisible();
    await f.take('the director\'s caption');
    expect(f.all).toEqual([]);
  });
}

// R468: at 1280 the map key, grown by its line on breakthroughs, lay over the time-lapse's right end: its close took no click.
test('the time-lapse\'s rail and the map key do not lie on each other, from 1024 to 1600 px', async ({ page }) => {
  test.setTimeout(120_000);
  await game(page, 1280, 800);
  await run(page, 24 * 40);
  // The key at its widest: a breakthrough's line in it.
  await page.evaluate(() => (window.__warsim!.hud.corridors.value = new Float32Array([1000, 300, 1010, 300, 1, 1, 1, 1])));
  await expect(page.getByTestId('legend-corridor')).toBeVisible();
  await page.evaluate(() => window.__warsim!.hud.toggleHistory());
  await page.getByTestId('history-timelapse').click();
  for (const [w, h] of [[1600, 900], [1400, 800], [1280, 720], [1100, 700], [1024, 600]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(300);
    const [a, b] = await page.evaluate(() => ['time-lapse', 'map-legend'].map((t) => document.querySelector(`[data-testid=${t}]`)!.getBoundingClientRect()).map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })));
    const [x, y] = [Math.min(a!.r, b!.r) - Math.max(a!.l, b!.l), Math.min(a!.b, b!.b) - Math.max(a!.t, b!.t)];
    expect(Math.min(x, y), `px of one on the other at ${w} × ${h}`).toBeLessThanOrEqual(0);
    expect(b!.t, `the key on the screen at ${w} × ${h}`).toBeGreaterThan(0);
  }
  await page.getByTestId('time-lapse-close').click();
  await expect(page.getByTestId('time-lapse')).toHaveCount(0);
});

// R469: the editor's foot lay on the map key. R493: its terrain layer brings the Terrain mode's key, a row a ground.
test('the map key clear of the editor, its flag\'s part open or not, and with its terrain layer, from 820 to 1600 px', async ({ page }) => {
  test.setTimeout(120_000);
  await game(page, 1280, 800);
  // With news and a row of wars.
  await run(page, 24 * 40);
  await press(page, 'editor-btn');
  await page.evaluate((n) => window.__warsim!.hud.setEditor({ ...window.__warsim!.hud.editor.value, nation: n }), id('GER'));
  for (const part of ['shut', 'flag', 'terrain'] as const) {
    if (part === 'flag') await page.getByTestId('editor-flag-open').click();
    if (part === 'terrain') {
      await page.getByTestId('editor-layer').selectOption('terrain');
      await expect(page.locator('.legend-grounds .legend-row')).toHaveCount(9);
    }
    for (const [w, h] of [[1600, 900], [1280, 800], [1280, 720], [820, 640]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const key = document.querySelector('[data-testid=map-legend]')!.getBoundingClientRect();
        const on = (q: string): number => Math.max(...[...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect()).map((b) => Math.min(Math.min(key.right, b.right) - Math.max(key.left, b.left), Math.min(key.bottom, b.bottom) - Math.max(key.top, b.top))));
        return { top: key.top, left: key.left, right: key.right, on: Object.fromEntries(['[data-testid=editor-panel]', '.war-banners > *', '.ticker > *', '.bottombar', '.topclock', '.topbar'].map((q) => [q, Math.round(on(q))])) };
      });
      for (const [q, px] of Object.entries(r.on)) expect(px, `px of the key on ${q} at ${w} × ${h}`).toBeLessThanOrEqual(0);
      expect(Math.min(r.top, r.left), `the key on the screen at ${w} × ${h}`).toBeGreaterThan(0);
      // The middle of the map is to paint on.
      expect(r.right, `the key's right edge at ${w} × ${h}`).toBeLessThan(w / 4);
    }
  }
});

// R476: a control's state is told by its shape as well as by its colour, and what the keyboard is on is seen, on cream and on the
// rails (a bar's button had an ink line on dark wood, the title's "Choose a file" the old plates' pale gold).
test('1280 × 800: a box ticked by its tick, and the line about what the keyboard is on 3:1 or more on its ground', async ({ page }) => {
  test.setTimeout(120_000);
  const faults: string[] = [];
  let read = 0;
  const walk = async (view: string): Promise<void> => {
    // The keyboard was the last thing used: what is focused from here on shows it.
    await page.keyboard.press('Shift');
    const r = await page.evaluate(() => {
      const lum = (c: string): number => {
        const [r, g, b] = c.match(/[\d.]+/g)!.slice(0, 3).map((v) => Number(v) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const wrong: string[] = [];
      let n = 0;
      for (const e of document.querySelectorAll<HTMLElement>('button, select, input, a[href]')) {
        const box = e.getBoundingClientRect();
        if (box.width === 0 || e.matches(':disabled') || getComputedStyle(e).visibility === 'hidden') continue;
        e.focus({ preventScroll: true });
        if (document.activeElement !== e) continue;
        n++;
        // A file's field lies unseen within its button, which has the line.
        const shown = e.closest<HTMLElement>('.title-file-btn') ?? e;
        const cs = getComputedStyle(shown);
        let at = shown.parentElement;
        while (at && !/^rgb\(/.test(getComputedStyle(at).backgroundColor)) at = at.parentElement;
        const ground = getComputedStyle(at ?? document.body).backgroundColor;
        const [a, b] = [lum(cs.outlineColor), lum(ground)];
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (cs.outlineStyle !== 'solid' || parseFloat(cs.outlineWidth) < 2 || ratio < 3) wrong.push(`${e.dataset['testid'] ?? e.className}: ${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} on ${ground}, ${ratio.toFixed(2)}`);
      }
      (document.activeElement as HTMLElement | null)?.blur();
      return { wrong, n };
    });
    read += r.n;
    faults.push(...r.wrong.map((w) => `${view}: ${w}`));
  };
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.getByTestId('start-cards')).toBeVisible();
  await walk('the title');
  await page.getByTestId('title-advanced').click();
  await expect(page.getByTestId('settings-new-game')).toBeVisible();
  await walk('Advanced');
  await game(page, 1280, 800);
  await press(page, 'settings-btn');
  await expect(page.getByTestId('settings-panel')).toBeVisible();
  await walk('Settings');
  const tick = (): Promise<string> => page.getByTestId('settings-cues').evaluate((e) => getComputedStyle(e).backgroundImage);
  const was = await page.getByTestId('settings-cues').isChecked();
  const first = await tick();
  await page.getByTestId('settings-cues').click();
  const second = await tick();
  expect([was ? first : second, was ? second : first], 'a tick in the ticked box, none in the other').toEqual([expect.stringContaining('svg'), 'none']);
  await press(page, 'editor-btn');
  await expect(page.getByTestId('editor-panel')).toBeVisible();
  await walk('the editor');
  await press(page, 'editor-btn');
  await page.evaluate(() => window.__warsim!.hud.onSelectNation(1));
  await expect(page.getByTestId('take-control')).toBeVisible();
  await walk('a nation');
  expect(read, 'controls read').toBeGreaterThan(100);
  expect([...new Set(faults)]).toEqual([]);
});
