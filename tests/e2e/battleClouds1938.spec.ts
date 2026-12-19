import { expect, test } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R396 (the user: "what happens during the 1-4 seconds? Should we add some kind of indicator/transition?"). The
// diorama's loading holds the game's page: after "Fight this battle" the map stood still for seconds, then flew. Now the
// button says so at once, the map flies first, clouds close over it and only then the diorama loads; it is shown under
// the closed clouds, which part once it has drawn the view it took over from the map ("maybe that would hide the
// sprite/3d model transition too?").

const ID = 392;
type Step = { at: number; clouds: string; frame: boolean; shown: boolean; took: boolean; flies: boolean; button: string; preparing: boolean };
type Watched = { steps: Step[] };

for (const size of [{ width: 393, height: 852 }, { width: 1600, height: 900 }] as const) {
  test(`clouds close over the map before the diorama loads, and part from it drawn, at ${size.width} × ${size.height}`, async ({ page }) => {
    test.setTimeout(400_000);
    await page.setViewportSize(size);
    await page.goto('/?scenario=1938&paused=1&seed=5381');
    await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 120_000 });
    await page.evaluate(async (n) => {
      const w = window.__warsim!;
      w.settings.nukePause.value = false;
      const target = w.view!.lastTick + n;
      await w.sim.step(n);
      await new Promise<void>((done) => {
        const wait = (): void => void (w.view!.lastTick >= target ? done() : setTimeout(wait, 10));
        wait();
      });
    }, 21 * 24);
    const nation = await page.evaluate((id) => window.__warsim!.view!.formationTitle(id)!.nation, ID);
    await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), nation);
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(nation);
    await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
    await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(ID);
    const from = await page.evaluate(() => window.__warsim!.view!.camera.scale);
    const button = page.getByTestId('formation-diorama');
    const overlay = page.getByTestId('battle-overlay');
    const clouds = page.getByTestId('battle-clouds');

    // What stands on the page at every change of it, and between.
    await page.evaluate(() => {
      const w = window as unknown as Watched;
      w.steps = [];
      const look = (): void => {
        const q = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);
        const frame = q('battle-overlay-frame') as HTMLIFrameElement | null;
        const d = (frame?.contentWindow as unknown as { __diorama?: { state(): { tookOver: unknown } } } | null)?.__diorama;
        const step: Step = {
          at: performance.now(), clouds: q('battle-clouds')?.dataset['clouds'] ?? '-', frame: frame !== null, shown: q('battle-overlay')?.dataset['shown'] === '1', took: Boolean(d?.state().tookOver),
          flies: window.__warsim!.view!.controller.flies, button: q('formation-diorama')?.textContent ?? '', preparing: q('battle-preparing') !== null,
        };
        const last = w.steps[w.steps.length - 1];
        const key = (s: Step): string => JSON.stringify({ ...s, at: 0 });
        if (!last || key(last) !== key(step)) w.steps.push(step);
      };
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-clouds', 'data-shown'] });
      setInterval(look, 30);
    });
    await button.click();
    await expect(clouds).toHaveAttribute('data-clouds', 'away', { timeout: 120_000 });
    // Flown out of, the sheets are taken away: nothing of them is moved under the battle (R397).
    await expect(clouds.locator('canvas').first()).toBeHidden({ timeout: 5_000 });
    const steps = await page.evaluate(() => (window as unknown as Watched).steps);
    const first = (what: (s: Step) => boolean, name: string): Step => {
      const s = steps.find(what);
      expect(s, name).toBeDefined();
      return s!;
    };
    expect(first((s) => s.clouds === 'none', 'the battle on its way, the map in sight').button).toContain('Preparing the battle');
    const closed = first((s) => s.clouds === 'closed', 'the clouds closed');
    expect(closed.flies, 'the map is there before the clouds close').toBe(false);
    const loads = first((s) => s.frame, 'the diorama loads');
    expect(loads.clouds, 'it loads under the clouds').toBe('closed');
    expect(loads.at - closed.at, 'once they have closed (0.45 s of the style)').toBeGreaterThan(440);
    expect(first((s) => s.preparing, 'the note on the clouds').clouds).toBe('closed');
    expect(first((s) => s.shown, 'the diorama shown').clouds, 'shown under the clouds').toBe('closed');
    const parted = first((s) => s.clouds === 'away', 'the clouds part');
    expect(parted.took, 'from the view it took over from the map').toBe(true);
    console.log(`R396 ${size.width}x${size.height}: clouds at ${Math.round(closed.at - steps[0]!.at)} ms, the diorama loads at ${Math.round(loads.at - steps[0]!.at)}, they part at ${Math.round(parted.at - steps[0]!.at)}`);

    // The way out: they close over the diorama and part from the map.
    // Read from what the page saw of itself: under load the press comes back after the clouds have gone again.
    await page.getByTestId('battle-overlay-leave').click();
    await expect.poll(() => page.evaluate(() => (window as unknown as Watched).steps.some((s) => s.clouds === 'out')), { timeout: 15_000 }).toBe(true);
    await expect(button).toContainText('Fight this battle');
    await expect(overlay).toHaveCount(0);
    const back = async (): Promise<number> => Math.abs((await page.evaluate(() => window.__warsim!.view!.camera.scale)) / from - 1);
    await expect.poll(back, { timeout: 15_000 }).toBeLessThan(0.01);

    // The clouds are flown through (R397): sheets of cloud, painted, each coming nearer. And the way back from under them,
    // the diorama still loading.
    // All of it in the page, at the page's own changes (ADR-1347): the frame's loading holds the page, and a press
    // from outside came after it, the diorama shown and the way back from under the clouds gone.
    const under = page.evaluate(async () => {
      const q = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);
      const until = (what: () => boolean): Promise<void> =>
        new Promise((done) => {
          if (what()) return done();
          const seen = new MutationObserver(() => {
            if (!what()) return;
            seen.disconnect();
            done();
          });
          seen.observe(document.body, { subtree: true, childList: true, attributes: true });
        });
      await until(() => q('battle-preparing-leave') !== null);
      const all = [...q('battle-clouds')!.querySelectorAll('canvas')];
      const wide = (): number[] => all.map((c) => c.getBoundingClientRect().width);
      const before = wide();
      await new Promise((done) => setTimeout(done, 250));
      const after = wide();
      const sheets = all.map((c, i) => {
        const a = c.getContext('2d')!.getImageData(0, 0, 512, 512).data;
        let thick = 0;
        let clear = 0;
        for (let k = 3; k < a.length; k += 4) {
          if (a[k]! > 200) thick++;
          else if (a[k]! < 20) clear++;
        }
        return { grew: after[i]! > before[i]!, thick: thick / (512 * 512), clear: clear / (512 * 512) };
      });
      // The diorama loads: the way back is pressed as its frame is there.
      await until(() => q('battle-overlay-frame') !== null);
      const leave = q('battle-preparing-leave');
      leave?.click();
      await new Promise((done) => setTimeout(done, 50));
      return { sheets, left: leave !== null, frame: q('battle-overlay-frame') !== null };
    });
    await button.click();
    const { sheets, left, frame } = await under;
    expect(sheets).toHaveLength(5);
    // One of them may have passed the eye meanwhile, and begun again far off.
    expect(sheets.filter((s) => s.grew).length, JSON.stringify(sheets)).toBeGreaterThanOrEqual(4);
    for (const s of sheets) {
      expect(s.thick, 'cloud').toBeGreaterThan(0.1);
      expect(s.clear, 'and clear air between').toBeGreaterThan(0.1);
    }
    expect(left, 'the way back stood under the clouds as the diorama began to load').toBe(true);
    // Left, the frame is taken away at once: loading on, it held the page and the map came back late (ADR-1347).
    expect(frame, 'the frame goes at the press').toBe(false);
    await expect(overlay).toHaveCount(0);
    await expect.poll(back, { timeout: 15_000 }).toBeLessThan(0.01);
    await expect(button).toBeVisible();
  });
}

// ROADMAP R426 (found at R420): the clouds parted 2 s after the diorama was told to show, drawn or not, and on a slow
// machine its last view showed for a moment. A diorama that said it was ready is waited for.
test('the clouds wait for a slow diorama to say it has drawn', async ({ page }) => {
  test.setTimeout(400_000);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/?scenario=1938&paused=1&seed=5381');
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null && window.__warsim!.sim.mapLayers !== null, null, { timeout: 120_000 });
  await page.evaluate(async (n) => {
    const w = window.__warsim!;
    w.settings.nukePause.value = false;
    const target = w.view!.lastTick + n;
    await w.sim.step(n);
    await new Promise<void>((done) => {
      const wait = (): void => void (w.view!.lastTick >= target ? done() : setTimeout(wait, 10));
      wait();
    });
  }, 21 * 24);
  const nation = await page.evaluate((id) => window.__warsim!.view!.formationTitle(id)!.nation, ID);
  await page.evaluate((n) => window.__warsim!.hud.command({ kind: 'setPlayer', nation: n }), nation);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.stats.value?.player ?? 0)).toBe(nation);
  await page.evaluate((id) => window.__warsim!.hud.selectFormation(id), ID);
  await expect.poll(() => page.evaluate(() => window.__warsim!.hud.formationInfo.value?.id ?? 0)).toBe(ID);
  // The diorama's word that it has drawn reaches the game 5 s late; when the overlay is shown and the clouds part is kept.
  const LATE = 5000;
  await page.evaluate((late) => {
    const w = window as unknown as { times: { shown: number; said: number; away: number } };
    w.times = { shown: 0, said: 0, away: 0 };
    window.addEventListener(
      'message',
      (e) => {
        const d = e.data as { source?: string; kind?: string; held?: boolean } | null;
        if (d?.source !== 'warism-diorama' || d.kind !== 'shown' || d.held) return;
        e.stopImmediatePropagation();
        w.times.said = performance.now();
        setTimeout(() => window.dispatchEvent(new MessageEvent('message', { data: { ...d, held: true }, origin: e.origin, source: e.source })), late);
      },
      true,
    );
    const look = (): void => {
      const q = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);
      if (w.times.shown === 0 && q('battle-overlay')?.dataset['shown'] === '1') w.times.shown = performance.now();
      if (w.times.away === 0 && w.times.shown > 0 && q('battle-clouds')?.dataset['clouds'] === 'away') w.times.away = performance.now();
    };
    new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-clouds', 'data-shown'] });
  }, LATE);
  await page.getByTestId('formation-diorama').click();
  await expect(page.getByTestId('battle-clouds')).toHaveAttribute('data-clouds', 'away', { timeout: 120_000 });
  const times = await page.evaluate(() => (window as unknown as { times: { shown: number; said: number; away: number } }).times);
  expect(times.said, 'the diorama said it had drawn').toBeGreaterThan(0);
  // Not at the 2 s of a frame that never answers: at its word, 5 s after it was sent.
  expect(times.away - times.said, 'the clouds parted at its word').toBeGreaterThanOrEqual(LATE - 50);
});
