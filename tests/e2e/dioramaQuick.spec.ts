import { expect, test, type Page } from '@playwright/test';

// ROADMAP R399 (ADR-1321; critic run 100's design objection, taken by the user on 17 December): on a phone every
// order of the diorama's cost two taps, the drawer's button and then the order, and the next one folded the drawer
// again. The orders given most are in the folded strip: on land All, Hold and the reinforcements where the player has
// some, at sea All and Stop. One tap each, the drawer shut before and after; the hint keeps its width; nothing of it
// off a phone.

type Ball = { id: number; side: number; out: unknown; fled?: boolean; goal?: unknown; target?: number };
type State = { selected: number[]; balls?: Ball[]; ships?: Ball[] };
type Handle = {
  ready: boolean;
  state(): State;
  pause(on?: boolean): boolean;
  auto?(on: boolean): void;
  step(s: number): void;
  select(what: unknown): unknown;
  march?(x: number, z: number): number;
  attack?(id: number): void;
};

const state = (page: Page, handle: string): Promise<State> => page.evaluate((h) => (window as unknown as Record<string, Handle>)[h]!.state(), handle);

async function open(page: Page, url: string, handle: string): Promise<void> {
  await page.goto(url);
  await page.waitForFunction((h) => (window as unknown as Record<string, Handle | undefined>)[h]?.ready === true, handle, { timeout: 120_000 });
  await page.evaluate((h) => {
    const d = (window as unknown as Record<string, Handle>)[h]!;
    d.auto?.(false);
    d.pause(true);
  }, handle);
}

/** The strip's visible buttons as drawn, and the hint beside or over them. */
const strip = (page: Page): Promise<{ buttons: { name: string; x: number; y: number; w: number; h: number; onTop: boolean }[]; hint: { w: number; h: number } }> =>
  page.evaluate(() => {
    const buttons = [...document.querySelectorAll<HTMLElement>('#hud .bottom button')]
      .map((b) => ({ b, r: b.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0)
      .map(({ b, r }) => {
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { name: b.dataset['testid'] ?? b.textContent ?? '', x: r.left, y: r.top, w: r.width, h: r.height, onTop: at === b || b.contains(at) };
      });
    const h = document.querySelector<HTMLElement>('#hud .hint')!.getBoundingClientRect();
    return { buttons, hint: { w: h.width, h: h.height } };
  });

/** The share of the view where a tap reaches the field (`dioramaHint.spec.ts`'s measure). */
const fieldShare = (page: Page): Promise<number> =>
  page.evaluate(() => {
    let n = 0;
    let c = 0;
    for (let y = 0.5; y < 40; y++) for (let x = 0.5; x < 40; x++) {
      n++;
      if (document.elementFromPoint((x / 40) * innerWidth, (y / 40) * innerHeight)?.id === 'scene') c++;
    }
    return c / n;
  });

/** What holds of the strip at every phone's shape: its buttons whole, apart, tall enough; the hint wide enough to read. */
async function laidOut(page: Page, size: { width: number; height: number }, quick: readonly string[]): Promise<void> {
  const s = await strip(page);
  for (const id of quick) expect(s.buttons.map((b) => b.name), 'in the strip').toContain(id);
  for (const b of s.buttons) {
    expect(b.onTop, `${b.name} under nothing`).toBe(true);
    expect(b.x, b.name).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w, b.name).toBeLessThanOrEqual(size.width);
    expect(b.y + b.h, b.name).toBeLessThanOrEqual(size.height);
    expect(b.h, `${b.name}: the game's floor for a finger`).toBeGreaterThanOrEqual(27.5);
  }
  for (const a of s.buttons) for (const b of s.buttons) {
    if (a === b) continue;
    const apart = a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5;
    expect(apart, `${a.name} and ${b.name} apart`).toBe(true);
  }
  // The hint, open at the start: a line or three, never a column a few words wide.
  expect(s.hint.w, 'the hint\'s width').toBeGreaterThan(240);
  expect(s.hint.h, 'the hint\'s height').toBeLessThan(70);
  expect(await fieldShare(page), 'the field').toBeGreaterThan(0.6);
}

const PHONES = [{ width: 393, height: 852 }, { width: 852, height: 393 }, { width: 734, height: 343 }];

for (const size of PHONES) {
  test.describe(`a phone, ${size.width} × ${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });

    test('land: All and Hold by one tap each, the drawer shut', async ({ page }) => {
      test.setTimeout(300_000);
      await open(page, '/diorama.html?seed=7&still=1&auto=0', '__diorama');
      await laidOut(page, size, ['diorama-quick-all', 'diorama-quick-hold']);
      // No reinforcements in a meeting battle: no button for them.
      await expect(page.getByTestId('diorama-quick-reserve')).toBeHidden();
      await expect(page.getByTestId('diorama-all'), 'the drawer shut').toBeHidden();
      await page.getByTestId('diorama-quick-all').tap();
      const s = await state(page, '__diorama');
      const mine = s.balls!.filter((b) => b.side === 0 && !b.out && !b.fled).map((b) => b.id);
      expect(mine.length).toBeGreaterThan(3);
      expect([...s.selected].sort((a, b) => a - b)).toEqual(mine);
      await expect(page.getByTestId('diorama-all'), 'the drawer still shut').toBeHidden();
      // Sent forward, they have a way to go; Hold takes it from them.
      await page.evaluate(() => (window as unknown as Record<string, Handle>)['__diorama']!.march!(0, 0));
      const going = (await state(page, '__diorama')).balls!.filter((b) => mine.includes(b.id) && b.goal !== null).length;
      expect(going, 'balls on their way').toBeGreaterThan(3);
      await page.getByTestId('diorama-quick-hold').tap();
      expect((await state(page, '__diorama')).balls!.filter((b) => mine.includes(b.id) && b.goal !== null)).toEqual([]);
      await expect(page.getByTestId('diorama-all'), 'the drawer still shut').toBeHidden();
    });

    test('land: the reinforcements by one tap, where the player has some', async ({ page }) => {
      test.setTimeout(300_000);
      await open(page, '/diorama.html?seed=7&still=1&auto=0&battle=defend', '__diorama');
      const button = page.getByTestId('diorama-quick-reserve');
      await expect(button).toBeVisible();
      await expect(button).toHaveText(/\+\d+/);
      await laidOut(page, size, ['diorama-quick-all', 'diorama-quick-hold', 'diorama-quick-reserve']);
      // Not before their hour: the button says so by being off, as the drawer's does.
      const before = (await state(page, '__diorama')).balls!.filter((b) => b.side === 0).length;
      for (let n = 0; n < 120 && (await button.isDisabled()); n++) await page.evaluate(() => (window as unknown as Record<string, Handle>)['__diorama']!.step(5));
      await expect(button, 'the reinforcements\' hour comes').toBeEnabled();
      await button.tap();
      await expect.poll(async () => (await state(page, '__diorama')).balls!.filter((b) => b.side === 0).length).toBeGreaterThan(before);
      await expect(button, 'none left to call').toBeHidden();
      await expect(page.getByTestId('diorama-all'), 'the drawer shut').toBeHidden();
    });

    test('sea: All and Stop by one tap each, the drawer shut', async ({ page }) => {
      test.setTimeout(300_000);
      await open(page, '/diorama.html?sea=1&seed=7&still=1', '__sea');
      await laidOut(page, size, ['sea-quick-all', 'sea-quick-stop']);
      await expect(page.getByTestId('sea-all'), 'the drawer shut').toBeHidden();
      await page.getByTestId('sea-quick-all').tap();
      const s = await state(page, '__sea');
      const mine = s.ships!.filter((q) => q.side === 0 && !q.out).map((q) => q.id);
      expect([...s.selected].sort((a, b) => a - b)).toEqual(mine);
      // Set on an enemy, each has a target; Stop takes it.
      const foe = s.ships!.find((q) => q.side === 1 && !q.out)!.id;
      await page.evaluate((id) => (window as unknown as Record<string, Handle>)['__sea']!.attack!(id), foe);
      expect((await state(page, '__sea')).ships!.filter((q) => mine.includes(q.id) && q.target === foe).length).toBe(mine.length);
      await page.getByTestId('sea-quick-stop').tap();
      expect((await state(page, '__sea')).ships!.filter((q) => mine.includes(q.id) && q.target !== 0)).toEqual([]);
      await expect(page.getByTestId('sea-all'), 'the drawer still shut').toBeHidden();
    });
  });
}

// Where the orders stand whole, a tablet and a desk, the strip's are not drawn a second time.
for (const size of [{ width: 820, height: 1180 }, { width: 1400, height: 800 }]) {
  test.describe(`no strip at ${size.width} × ${size.height}`, () => {
    test.use({ viewport: size });
    for (const [url, handle, all, quick] of [['/diorama.html?seed=7&still=1&auto=0', '__diorama', 'diorama-all', 'diorama-quick-all'], ['/diorama.html?sea=1&seed=7&still=1', '__sea', 'sea-all', 'sea-quick-all']] as const) {
      test(`${handle}: the orders once`, async ({ page }) => {
        test.setTimeout(300_000);
        await open(page, url, handle);
        await expect(page.getByTestId(all)).toBeVisible();
        await expect(page.getByTestId(quick)).toBeHidden();
      });
    }
  });
}
