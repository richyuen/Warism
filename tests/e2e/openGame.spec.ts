import { expect, test, type Page } from '@playwright/test';
import type {} from '../../src/app/testApi';

// ROADMAP R510 (ADR-1406): what a game opens with is under way before it is needed. The title screen fetches the files the
// game's page will ask for, and that page goes on while the GPU compiles the map's programs.

const opened = (page: Page): Promise<unknown> => page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });

/** The addresses the page and its worker ask for, by their paths. */
function heard(page: Page): Set<string> {
  const urls = new Set<string>();
  page.context().on('request', (r) => urls.add(new URL(r.url()).pathname));
  return urls;
}
const forTheGame = (urls: Iterable<string>): string[] => [...urls].filter((u) => u.startsWith('/data/earth/') || /\/assets\/entry-[^/]*\.js$/.test(u)).sort();

test('the title fetches ahead what a 1938 game opens with, all of it and nothing else; not for who saves data', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const ahead = heard(page);
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await expect.poll(() => forTheGame(ahead).length).toBeGreaterThanOrEqual(7);
  // No sim of its own runs behind the title.
  expect(page.workers()).toHaveLength(0);

  const game = await browser.newContext();
  const asked = await game.newPage();
  const urls = heard(asked);
  await asked.goto('/?scenario=1938&paused=1&seed=1938');
  await opened(asked);
  await expect.poll(() => forTheGame(urls)).toContainEqual(expect.stringContaining('elev-'));
  expect(forTheGame(ahead)).toEqual(forTheGame(urls));
  expect(forTheGame(urls).filter((u) => u.includes('/assets/entry-')), 'the worker, by the name the build gave it').toHaveLength(1);
  await game.close();

  const thrifty = await browser.newContext();
  const saver = await thrifty.newPage();
  await saver.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  const spared = heard(saver);
  await saver.goto('/');
  await expect(saver.getByTestId('title-screen')).toBeVisible();
  await saver.waitForLoadState('load');
  await saver.waitForTimeout(1000);
  expect(forTheGame(spared)).toEqual([]);
  await thrifty.close();
});

// ROADMAP R532: 1848 has a map of its own, whose files are fetched when somebody comes to its card.
test('beside 1848\'s card the title fetches its map ahead, all of it and nothing else', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const europe = (urls: Iterable<string>): string[] => [...urls].filter((u) => u.startsWith('/data/europe/')).sort();
  const ahead = heard(page);
  await page.goto('/');
  await expect.poll(() => forTheGame(ahead).filter((u) => u.includes('elev-')).length).toBe(1);
  expect(europe(ahead)).toEqual([]);
  await page.getByTestId('europe1848-play-go').hover();
  await expect.poll(() => europe(ahead).filter((u) => u.includes('elev-')).length).toBe(1);

  const game = await browser.newContext();
  const asked = await game.newPage();
  const urls = heard(asked);
  await asked.goto('/?scenario=1848&paused=1&seed=1');
  await opened(asked);
  await expect.poll(() => europe(urls)).toContainEqual(expect.stringContaining('elev-'));
  expect(europe(ahead)).toEqual(europe(urls));
  // Nothing of the globe's with it.
  expect([...urls].filter((u) => u.startsWith('/data/earth/'))).toEqual([]);
  await game.close();
});

test('while the GPU compiles the map\'s programs the page is up and the world built; the map comes when they are done', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const ask = gl.getProgramParameter;
    const held = window as unknown as { compiled?: boolean; waited: number };
    held.waited = 0;
    // KHR_parallel_shader_compile's COMPLETION_STATUS_KHR and LINK_STATUS: no program is done until told; to ask for the link then is to wait.
    gl.getProgramParameter = function (program: WebGLProgram, name: number) {
      if (!held.compiled && name === 0x91b1) return false;
      if (!held.compiled && name === gl.LINK_STATUS) held.waited++;
      return ask.call(this, program, name) as unknown;
    };
  });
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.hud.stats.value ?? null) !== null, null, { timeout: 60_000 });
  await expect(page.getByTestId('date-label')).toHaveText(/1 January 1938/);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => [window.__warsim!.view!.frames, (window as unknown as { waited: number }).waited])).toEqual([0, 0]);
  // The world is there and its map is not: it still says so.
  await expect(page.getByTestId('world-building')).toBeVisible();
  await page.evaluate(() => void ((window as unknown as { compiled?: boolean }).compiled = true));
  await opened(page);
  await expect(page.getByTestId('world-building')).toHaveCount(0);
  // The map is on the screen: land and sea of more than one colour.
  const colours = await page.evaluate(() => {
    const v = window.__warsim!.view!;
    v.draw();
    const gl = document.querySelector<HTMLCanvasElement>('#map')!.getContext('webgl2')!;
    const px = new Uint8Array(4 * gl.drawingBufferWidth);
    gl.readPixels(0, gl.drawingBufferHeight >> 1, gl.drawingBufferWidth, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return new Set(Array.from({ length: gl.drawingBufferWidth }, (_, i) => `${px[4 * i]},${px[4 * i + 1]},${px[4 * i + 2]}`)).size;
  });
  expect(colours).toBeGreaterThan(20);

  // A game opened to run, as the title's to be watched: its clock waits for the map.
  await page.goto('/?scenario=1938&paused=0&seed=1938');
  await page.waitForFunction(() => (window.__warsim?.hud.stats.value ?? null) !== null, null, { timeout: 60_000 });
  await page.waitForTimeout(500);
  const hour = (): Promise<number> => page.evaluate(async () => (await window.__warsim!.sim.hash()).tick);
  expect(await hour()).toBe(0);
  await expect(page.getByTestId('world-building')).toBeVisible();
  await page.evaluate(() => void ((window as unknown as { compiled?: boolean }).compiled = true));
  await opened(page);
  await expect.poll(hour).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('a game continued opens on its own day, the game it was: nothing of another world comes before it, and its cities are on the map', async ({ page, browser }) => {
  test.setTimeout(120_000);
  // Each picture and each set of figures the worker sends, by its hour. And a speed the player presses between the new
  // world's end and the saved one's loading: the worker answers each message with what it has to show.
  const hours = (): void => {
    const heard = ((window as unknown as { hours: number[] }).hours = []) as number[];
    const Plain = window.Worker;
    window.Worker = class extends Plain {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', (e: MessageEvent<{ type: string; tick: number; snap: { tick: number } }>) => {
          if (e.data.type === 'snapshot') heard.push(e.data.snap.tick);
          if (e.data.type === 'nationStats') heard.push(e.data.tick);
        });
      }
      override postMessage(message: { type: string }, options?: Transferable[] | StructuredSerializeOptions): void {
        if (message.type === 'load') super.postMessage({ type: 'speed', speed: 10 });
        super.postMessage(message, options as Transferable[]);
      }
    };
  };
  const seen = (p: Page): Promise<number[]> => p.evaluate(() => [...new Set((window as unknown as { hours: number[] }).hours)]);
  // The game by its state's hash, its cities as the view has them (the map comes without any where a game is waited for:
  // R511), and who may build a fleet: the first figures of a loaded game do not know it yet.
  const game = async (p: Page): Promise<{ hash: number; cities: number; berlin: number; fleets: string[] }> => {
    await p.waitForFunction(() => window.__warsim!.hud.stats.value!.nations.every((n) => n.shipyard !== null));
    return p.evaluate(async () => {
      const { sim, view, hud } = window.__warsim!;
      const berlin = sim.mapLayers!.cities.find((c) => c.name === 'Berlin');
      return {
        hash: (await sim.hash()).hash,
        cities: sim.mapLayers!.cities.length,
        berlin: berlin ? view!.cityNear(berlin.x, berlin.y) : 0,
        fleets: hud.stats.value!.nations.filter((n) => n.shipyard).map((n) => n.name),
      };
    });
  };
  await page.addInitScript(hours);
  await page.goto('/?scenario=1938&paused=1&seed=1938');
  await opened(page);
  expect(await seen(page)).toEqual([0]);
  const start = await game(page);
  expect(start.cities).toBeGreaterThan(300);
  expect(start.berlin).toBeGreaterThan(0);
  expect(start.fleets).toContain('nation.GER');
  await page.evaluate(async () => {
    await window.__warsim!.sim.step(72);
    await window.__warsim!.autosave.saveNow();
  });
  const left = await game(page);
  await page.goto('/?scenario=1938&paused=1&continue=1');
  await opened(page);
  await expect(page.getByTestId('date-label')).toHaveText(/4 January 1938/);
  await expect(page.getByTestId('world-building')).toHaveCount(0);
  expect(await game(page)).toEqual(left);
  expect(await seen(page)).toEqual([72]);

  // Where no game is kept, the new world it is.
  const other = await browser.newContext();
  const none = await other.newPage();
  await none.addInitScript(hours);
  await none.goto('/?scenario=1938&paused=1&continue=1');
  await opened(none);
  await expect(none.getByTestId('world-building')).toHaveCount(0);
  const { hash, ...rest } = start;
  expect(await game(none)).toMatchObject(rest);
  expect(hash).not.toBe(left.hash);
  expect(await seen(none)).toEqual([0]);
  await other.close();
});
