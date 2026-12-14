/**
 * Pictures of the battle diorama (ADR-1265, ADR-1266), for looking at its framing and its light:
 *
 *     npm run diorama:shots [-- --out DIR] [--only NAME ...] [--size 1280x800]
 *     npm run diorama:shots -- --look BEARING,HEIGHT,DISTANCE[,X,Y,Z] [--query "seed=7&map=ridge"] [--step SECONDS]
 *                              [--name NAME] [--clip X,Y,W,H] [--scale 2]
 *     npm run diorama:shots -- --frames SECONDS [--query "seed=7&map=ridge&auto=1"] [--size 1280x800] [--scale 1]
 *                              [--try "d.three.sun.castShadow = false"]
 *
 * The second form is one picture from a view of one's own: degrees round the field and above the ground, the
 * distance in shares of the one the field fits in, the point looked at; the clock stepped first; a part of the
 * page alone (`--clip`, CSS pixels), at more pixels to the CSS pixel (`--scale`). The third takes no picture: it
 * lets the battle run at its height for so many seconds and prints how long the frames took, how much of that
 * was the page's own work, and on what; `--try` runs a line of the page's own first (`d` is its hook), to
 * see what a thing costs, and prints what the line gives back.
 *
 * Serves the page with Vite, opens it in the machine's own Edge or Chrome on the GPU (Playwright's browsers
 * need not be installed), and for each scene below puts the battle where the scene wants it by the page's
 * own hook (`window.__diorama`: its clock stepped by hand, so that a scene is the same picture every run),
 * then saves what is on the page. The pictures kept in the repo are in `docs/evidence/diorama/`.
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { createServer } from 'vite';
import type { DioramaDebug } from '../../src/app/diorama/main';
import { GPU_ARGS } from '../gate/render';

interface Scene {
  name: string;
  /** The page's address after `diorama.html?`. */
  query: string;
  /** Puts the battle where the picture is taken; runs in the page. */
  set?: (d: DioramaDebug) => void;
}

const SCENES: readonly Scene[] = [
  // The field as the armies form up on it, from where the camera rests: behind the player's line.
  { name: '01-deployed', query: 'seed=7&map=meadow&paused=1&still=1' },
  // The country about it, low and far.
  {
    name: '02-vista',
    query: 'seed=7&map=meadow&paused=1&still=1',
    set: (d) => {
      d.camera({ bearing: -36 * (Math.PI / 180), height: 8 * (Math.PI / 180), distance: 1.0, target: [0, 0.5, 0] });
      d.step(0.3);
    },
  },
  // The two lines closing on the river: the march, the first shots.
  {
    name: '03-advance',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(19);
      const balls = (d.state()['balls'] as { side: number; x: number; y: number; out: boolean }[]).filter((b) => b.side === 0 && !b.out);
      const x = balls.reduce((s, b) => s + b.x, 0) / balls.length;
      const z = balls.reduce((s, b) => s + b.y, 0) / balls.length;
      d.camera({ bearing: -90 * (Math.PI / 180), height: 27 * (Math.PI / 180), distance: 0.32, target: [x + 4, 0.5, z] });
      d.step(0.3);
    },
  },
  // The fight at its height, nearer and lower.
  {
    name: '04-firefight',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(46);
      const balls = (d.state()['balls'] as { x: number; y: number; out: boolean }[]).filter((b) => !b.out);
      const x = balls.reduce((s, b) => s + b.x, 0) / balls.length;
      const z = balls.reduce((s, b) => s + b.y, 0) / balls.length;
      d.camera({ bearing: -62 * (Math.PI / 180), height: 17 * (Math.PI / 180), distance: 0.2, target: [x, 0.5, z] });
      d.step(0.4);
    },
  },
  // Balls close to, in the grass: their flags, their eyes, their kit; a grenadier among the rifles.
  {
    name: '05-closeup',
    query: 'seed=7&map=meadow&paused=1&still=1',
    set: (d) => {
      const g = (d.state()['balls'] as { side: number; unit: string; x: number; y: number }[]).find((b) => b.side === 0 && b.unit === 'anti_tank')!;
      d.camera({ bearing: -58 * (Math.PI / 180), height: 11 * (Math.PI / 180), distance: 0.042, target: [g.x, 0.6, g.y + 0.35] });
      d.step(0.5);
    },
  },
  // The player's hand: the rifles picked, sent on a move-attack to the bridge; the field in small.
  {
    name: '06-orders',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=0',
    set: (d) => {
      d.step(1);
      d.select('infantry');
      d.march(-12, -6, true);
      d.step(4);
    },
  },
  // The other country, from its far side.
  {
    name: '07-ridge',
    query: 'seed=21&map=ridge&west=ENG&east=ITA&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(30);
      const balls = (d.state()['balls'] as { x: number; y: number; out: boolean }[]).filter((b) => !b.out);
      const x = balls.reduce((s, b) => s + b.x, 0) / balls.length;
      const z = balls.reduce((s, b) => s + b.y, 0) / balls.length;
      d.camera({ bearing: 118 * (Math.PI / 180), height: 22 * (Math.PI / 180), distance: 0.42, target: [x, 0.8, z] });
      d.step(0.3);
    },
  },
  // The end of it.
  {
    name: '08-end',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=1&speed=4',
    set: (d) => {
      for (let i = 0; i < 200 && d.state()['over'] === null; i++) d.step(2);
      d.step(3.5);
    },
  },
  // A phone held upright.
  { name: '09-portrait', query: 'seed=7&map=meadow&paused=1&still=1&auto=1', set: (d) => d.step(8) },
  // A town held: the attacker over the river and at it, its supply thinned; the holder's reserve called up.
  {
    name: '10-defend',
    query: 'seed=7&map=ridge&battle=defend&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(36);
      const town = d.state()['town'] as { x: number; y: number };
      d.camera({ bearing: -100 * (Math.PI / 180), height: 30 * (Math.PI / 180), distance: 0.3, target: [town.x + 2, 0.5, town.y] });
      d.step(0.3);
    },
  },
  // God Mode: tanks set down for the enemy, grenadiers for the player.
  {
    name: '11-god',
    query: 'seed=7&map=meadow&paused=1&still=1&god=1',
    set: (d) => {
      const mine = (d.state()['balls'] as { side: number; x: number; y: number }[]).filter((b) => b.side === 0);
      const x = mine.reduce((s, b) => s + b.x, 0) / mine.length;
      const z = mine.reduce((s, b) => s + b.y, 0) / mine.length;
      for (let k = 0; k < 4; k++) d.add(1, 'tank_light', x + 9, z - 3 + k * 2);
      for (let k = 0; k < 3; k++) d.add(0, 'anti_tank', x + 3, z - 2 + k * 2);
      d.step(0.6);
    },
  },
  // The weather (ADR-1270). Fog: the fight at its height, the far bank gone.
  {
    name: '12-fog',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=1&weather=fog&date=1940-11-03&hour=8',
    set: (d) => {
      d.step(46);
      const balls = (d.state()['balls'] as { x: number; y: number; out: boolean }[]).filter((b) => !b.out);
      const x = balls.reduce((s, b) => s + b.x, 0) / balls.length;
      const z = balls.reduce((s, b) => s + b.y, 0) / balls.length;
      d.camera({ bearing: -62 * (Math.PI / 180), height: 19 * (Math.PI / 180), distance: 0.26, target: [x, 0.5, z] });
      d.step(0.4);
    },
  },
  // Rain on the ridge.
  {
    name: '13-rain',
    query: 'seed=21&map=ridge&west=ENG&east=ITA&paused=1&still=1&auto=1&weather=rain&date=1940-04-21&hour=15',
    set: (d) => {
      d.step(34);
      const balls = (d.state()['balls'] as { x: number; y: number; out: boolean }[]).filter((b) => !b.out);
      const x = balls.reduce((s, b) => s + b.x, 0) / balls.length;
      const z = balls.reduce((s, b) => s + b.y, 0) / balls.length;
      d.camera({ bearing: 118 * (Math.PI / 180), height: 22 * (Math.PI / 180), distance: 0.36, target: [x, 0.8, z] });
      d.step(0.3);
    },
  },
  // Heat: the march to the river under a white sun.
  {
    name: '14-heat',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=1&weather=heat&date=1940-07-28&hour=13',
    set: (d) => {
      d.step(22);
      const balls = (d.state()['balls'] as { side: number; x: number; y: number; out: boolean }[]).filter((b) => b.side === 0 && !b.out);
      const x = balls.reduce((s, b) => s + b.x, 0) / balls.length;
      const z = balls.reduce((s, b) => s + b.y, 0) / balls.length;
      d.camera({ bearing: -90 * (Math.PI / 180), height: 27 * (Math.PI / 180), distance: 0.32, target: [x + 4, 0.5, z] });
      d.step(0.3);
    },
  },
  // Snow: a town held in winter.
  {
    name: '15-snow',
    query: 'seed=7&map=ridge&battle=defend&paused=1&still=1&auto=1&weather=snow&date=1940-01-16&hour=10',
    set: (d) => {
      d.step(44);
      const town = d.state()['town'] as { x: number; y: number };
      d.camera({ bearing: -100 * (Math.PI / 180), height: 30 * (Math.PI / 180), distance: 0.3, target: [town.x + 2, 0.5, town.y] });
      d.step(0.3);
    },
  },
  // A line being drawn with the right button for all the player's balls: a ring where each would stand.
  {
    name: '16-line',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=0',
    set: (d) => {
      d.step(0.5);
      d.select('all');
      const mine = (d.state()['balls'] as { side: number; x: number; y: number }[]).filter((b) => b.side === 0);
      const x = mine.reduce((s, b) => s + b.x, 0) / mine.length;
      const z = mine.reduce((s, b) => s + b.y, 0) / mine.length;
      d.preview(x + 4.5, z - 5, x + 7.5, z + 4.5);
    },
  },
  // The beaten run down before they are off the field.
  {
    name: '17-pursuit',
    query: 'seed=2&map=ridge&paused=1&still=1&auto=1&speed=4',
    set: (d) => {
      for (let i = 0; i < 300 && d.state()['over'] === null; i++) d.step(2);
      d.step(2);
      if (!d.pursue()) return;
      d.step(1);
      const balls = (d.state()['balls'] as { side: number; x: number; y: number; out: boolean; fled: boolean }[]).filter((b) => b.side === 1 && !b.out && !b.fled);
      if (balls.length === 0) return;
      const x = balls.reduce((s, b) => s + b.x, 0) / balls.length;
      const z = balls.reduce((s, b) => s + b.y, 0) / balls.length;
      d.camera({ bearing: -70 * (Math.PI / 180), height: 24 * (Math.PI / 180), distance: 0.3, target: [x - 2, 0.6, z] });
      d.step(0.4);
    },
  },
  // A battle begun at eleven at night: a moon's light, the clock's note of it.
  {
    name: '18-night',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=1&date=1940-05-10&hour=23',
    set: (d) => {
      d.step(44);
      d.camera({ bearing: -30 * (Math.PI / 180), height: 26 * (Math.PI / 180), distance: 0.5, target: [0, 0.5, 0] });
      d.step(0.3);
    },
  },
  // The village from close by: tiles, timber, shutters, the bridge's stone; what is painted on the trees.
  {
    name: '19-village',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=1',
    set: (d) => {
      d.camera({ bearing: -150 * (Math.PI / 180), height: 22 * (Math.PI / 180), distance: 0.09, target: [-7.4, 0.6, -8.2] });
      d.step(0.3);
    },
  },
  // The player gives the battle up: the card says what it cost each side.
  {
    name: '20-result',
    query: 'seed=7&map=meadow&paused=1&still=1&auto=0&speed=4',
    set: (d) => {
      d.select('all');
      d.march(0, 0, true);
      d.step(60);
      d.concede();
      d.step(5);
    },
  },
  // The kinds of country a battle's place makes (ADR-1272), each named as the game names its province's terrain.
  {
    name: '21-forest',
    query: 'seed=7&terrain=forest&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(40);
      d.camera({ bearing: -30 * (Math.PI / 180), height: 30 * (Math.PI / 180), distance: 0.5, target: [-3, 0.5, 0] });
      d.step(0.3);
    },
  },
  {
    name: '22-pass',
    query: 'seed=7&terrain=mountains&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(40);
      d.camera({ bearing: -30 * (Math.PI / 180), height: 28 * (Math.PI / 180), distance: 0.6, target: [-2, 0.5, 0] });
      d.step(0.3);
    },
  },
  {
    name: '23-city',
    query: 'seed=7&terrain=urban&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(60);
      d.camera({ bearing: -35 * (Math.PI / 180), height: 32 * (Math.PI / 180), distance: 0.42, target: [-2, 0.5, 0] });
      d.step(0.3);
    },
  },  // Dry, cold and wet country (ADR-1274).
  {
    name: '24-desert',
    query: 'seed=7&terrain=desert&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(40);
      d.camera({ bearing: -30 * (Math.PI / 180), height: 28 * (Math.PI / 180), distance: 0.5, target: [-4, 0.5, -2] });
      d.step(0.3);
    },
  },
  {
    name: '25-tundra',
    query: 'seed=7&terrain=tundra&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(40);
      d.camera({ bearing: -30 * (Math.PI / 180), height: 28 * (Math.PI / 180), distance: 0.5, target: [-4, 0.5, -2] });
      d.step(0.3);
    },
  },
  {
    name: '26-marsh',
    query: 'seed=7&terrain=marsh&paused=1&still=1&auto=1',
    set: (d) => {
      d.step(40);
      d.camera({ bearing: -30 * (Math.PI / 180), height: 28 * (Math.PI / 180), distance: 0.5, target: [-4, 0.5, -2] });
      d.step(0.3);
    },
  },
  // A landing (ADR-1275): the player's side come ashore, its barges behind it.
  {
    name: '27-coast',
    query: 'seed=7&terrain=plains&landing=1&paused=1&still=1&auto=1&weather=clear',
    set: (d) => {
      d.step(14);
      d.camera({ bearing: -35 * (Math.PI / 180), height: 28 * (Math.PI / 180), distance: 0.5, target: [-19, 0.5, 0] });
      d.step(0.3);
    },
  },
  {
    // The game's forces, and wings over them (ADR-1276, ADR-1277): a strike passing over the line it bombs.
    name: '28-air-strike',
    query: 'seed=3&map=ridge&forces=infantry_div*2:infantry_div*2%2Banti_air*4&air=close_support_group*2:close_support_group*2&paused=1&still=1&auto=1',
    set: (d) => {
      // The aircraft are the scene's own groups at their scale (no helper function here: the page is sent this text).
      for (let n = 0; n < 900 && !d.three.scene.children.some((c) => c.type === 'Group' && c.scale.x === 1.5); n++) d.step(0.1);
      d.step(1.15);
      const over = d.three.scene.children.filter((c) => c.type === 'Group' && c.scale.x === 1.5 && c.position.x > 0);
      const mid = over[Math.floor(over.length / 2)] ?? { position: { x: 0, z: 0 } };
      d.camera({ bearing: -40 * (Math.PI / 180), height: 30 * (Math.PI / 180), distance: 0.3, target: [mid.position.x - 2, 2.5, mid.position.z - 3] });
    },
  },
  {
    // An anti-aircraft gun: the field gun's carriage, two thin barrels laid high.
    name: '29-anti-air',
    query: 'seed=3&map=ridge&forces=infantry_div*2:infantry_div*2%2Banti_air*4&air=close_support_group*2:close_support_group*2&paused=1&still=1&auto=1',
    set: (d) => {
      const g = (d.state()['balls'] as { unit: string; x: number; y: number; height: number }[]).find((x) => x.unit === 'anti_air')!;
      d.camera({ bearing: -58 * (Math.PI / 180), height: 11 * (Math.PI / 180), distance: 0.042, target: [g.x, g.height + 0.45, g.y] });
      d.step(0.3);
    },
  },
];

/** A scene with no day or weather of its own is of one clear afternoon: its picture does not change with the seed's season. */
const dated = (query: string): string => `${query}${query.includes('weather=') ? '' : '&weather=clear'}${query.includes('date=') ? '' : '&date=1940-05-10&hour=14'}`;

function arg(name: string): string[] {
  const out: string[] = [];
  const at = process.argv.indexOf(`--${name}`);
  if (at < 0) return out;
  for (let i = at + 1; i < process.argv.length && !process.argv[i]!.startsWith('--'); i++) out.push(process.argv[i]!);
  return out;
}

async function launch(): Promise<Browser> {
  const args = process.platform === 'win32' ? GPU_ARGS : [];
  // The machine's own browser first; Playwright's, where it is installed, last.
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel, args, headless: true });
    } catch {
      // Not on this machine: the next.
    }
  }
  return chromium.launch({ args, headless: true });
}

interface Look {
  steps: number;
  view: { bearing: number; height: number; distance: number; target?: [number, number, number] };
  clip: { x: number; y: number; width: number; height: number } | undefined;
}

async function shoot(page: Page, base: string, scene: Scene, out: string, look?: Look): Promise<void> {
  const errors: string[] = [];
  const onConsole = (m: { type(): string; text(): string; location(): { url: string } }): void => {
    if (m.type() === 'error') errors.push(`${m.text()} (${m.location().url})`);
  };
  const onError = (e: Error): void => void errors.push(e.message);
  page.on('console', onConsole);
  page.on('pageerror', onError);
  await page.goto(`${base}diorama.html?${dated(scene.query)}`);
  await page.waitForFunction(() => window.__diorama?.ready === true, undefined, { timeout: 60_000 });
  if (scene.set) await page.evaluate(`(${scene.set.toString()})(window.__diorama)`);
  if (look) {
    await page.evaluate(({ steps, view }) => {
      const d = window.__diorama!;
      if (steps > 0) d.step(steps);
      d.camera(view);
      d.step(0.1);
    }, { steps: look.steps, view: look.view });
  }
  // Two frames, so that what was set is what is drawn.
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const file = resolve(out, `${scene.name}.png`);
  await page.screenshot(look?.clip ? { path: file, clip: look.clip } : { path: file });
  const state = await page.evaluate(() => window.__diorama!.state());
  page.off('console', onConsole);
  page.off('pageerror', onError);
  console.log(`${scene.name}: hour ${Number(state['hour']).toFixed(1)}, out ${JSON.stringify(state['outs'])}, ${String(state['calls'])} draw calls${errors.length > 0 ? `, ERRORS: ${errors.join(' | ')}` : ''}`);
  if (errors.length > 0) process.exitCode = 1;
}

/** How long a frame takes while the fight is at its height: the page left to run, its own frames timed. */
async function frames(page: Page, base: string, query: string, seconds: number, trial: string | undefined): Promise<void> {
  await page.goto(`${base}diorama.html?${dated(query)}`);
  await page.waitForFunction(() => window.__diorama?.ready === true, undefined, { timeout: 60_000 });
  // As text: the page has none of what the loader of this file wraps a named function in.
  const got = (await page.evaluate(`(async () => {
    const d = window.__diorama;
    // To the fight, and the camera in from its opening.
    d.step(34);
    const tried = ${trial ? `(function (d) { ${/\breturn\b/.test(trial) ? trial : `return (${trial.replace(/;\s*$/, '')})`} })(d)` : 'undefined'};
    // The page's own work in a frame: what its frame takes before it hands back.
    const raf = window.requestAnimationFrame.bind(window);
    const busy = [];
    window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); busy.push(performance.now() - a); });
    // One frame of the page's goes by before its next asks through the line above.
    await new Promise((done) => raf(() => raf(done)));
    const gl = document.createElement('canvas').getContext('webgl2');
    const info = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'unknown';
    const ms = ${seconds * 1000};
    const took = [];
    await new Promise((done) => {
      let last = -1;
      let end = Infinity;
      // The first second is not counted: what was not yet drawn is made ready in it.
      raf(function tick(now) {
        if (last < 0) end = now + 1000 + ms;
        else if (now >= end - ms) took.push(now - last);
        last = now;
        if (now < end) raf(tick);
        else done();
      });
    });
    const s = d.state();
    busy.sort((a, b) => a - b);
    let shown;
    try { shown = tried === undefined ? undefined : JSON.stringify(tried); } catch { shown = String(tried); }
    return { gpu, took, own: busy[Math.floor(busy.length / 2)] ?? 0, tried: shown, calls: Number(s.calls), triangles: Number(s.triangles), hour: Number(s.hour), detail: Number(s.detail), pixels: [innerWidth, innerHeight, devicePixelRatio] };
  })()`)) as { gpu: string; took: number[]; own: number; tried?: string; calls: number; triangles: number; hour: number; detail: number; pixels: [number, number, number] };
  if (got.tried !== undefined) console.log(got.tried);
  const sorted = [...got.took].sort((a, b) => a - b);
  const at = (share: number): string => (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? NaN).toFixed(1);
  console.log(`${sorted.length} frames in ${seconds} s at ${got.pixels[0]}x${got.pixels[1]} (x${got.pixels[2]}) on ${got.gpu}`);
  console.log(`a frame: median ${at(0.5)} ms (the page's own work ${got.own.toFixed(1)} ms), 95 in 100 within ${at(0.95)} ms, the longest ${at(1)} ms; ${got.calls} draw calls, ${got.triangles} triangles at detail ${got.detail}; the battle at hour ${got.hour.toFixed(1)}`);
}

async function main(): Promise<void> {
  const out = resolve(arg('out')[0] ?? '.cache/diorama-shots');
  const only = arg('only');
  const [w, h] = (arg('size')[0] ?? '1280x800').split('x').map(Number);
  mkdirSync(out, { recursive: true });
  const server = await createServer({ logLevel: 'error', server: { port: 5183, strictPort: false } });
  await server.listen();
  const base = server.resolvedUrls?.local[0];
  if (!base) throw new Error('the server gave no address');
  const browser = await launch();
  try {
    const timed = Number(arg('frames')[0] ?? 0);
    if (timed > 0) {
      const trials: (string | undefined)[] = arg('try');
      for (const trial of trials.length > 0 ? trials : [undefined]) {
        const page = await browser.newPage({ viewport: { width: w!, height: h! }, deviceScaleFactor: Number(arg('scale')[0] ?? 1) });
        if (trial) console.log(`with: ${trial.length > 90 ? `${trial.slice(0, 90)}…` : trial}`);
        await frames(page, base, arg('query')[0] ?? 'seed=7&map=meadow&auto=1', timed, trial);
        await page.close();
      }
      return;
    }
    const look = arg('look')[0]?.split(',').map(Number);
    if (look) {
      const rad = Math.PI / 180;
      const [bearing = 0, height = 30, distance = 1, x, y, z] = look;
      const clip = arg('clip')[0]?.split(',').map(Number);
      const page = await browser.newPage({ viewport: { width: w!, height: h! }, deviceScaleFactor: Number(arg('scale')[0] ?? 1) });
      await shoot(page, base, { name: arg('name')[0] ?? 'look', query: arg('query')[0] ?? 'seed=7&map=meadow&paused=1&still=1' }, out, {
        steps: Number(arg('step')[0] ?? 0),
        view: { bearing: bearing * rad, height: height * rad, distance, ...(x !== undefined && y !== undefined && z !== undefined ? { target: [x, y, z] as [number, number, number] } : {}) },
        clip: clip && clip.length === 4 ? { x: clip[0]!, y: clip[1]!, width: clip[2]!, height: clip[3]! } : undefined,
      });
      await page.close();
      return;
    }
    for (const scene of SCENES) {
      if (only.length > 0 && !only.some((o) => scene.name.includes(o))) continue;
      const portrait = scene.name.includes('portrait');
      const page = await browser.newPage({ viewport: portrait ? { width: 430, height: 860 } : { width: w!, height: h! }, deviceScaleFactor: portrait ? 2 : 1 });
      await shoot(page, base, scene, out);
      await page.close();
    }
  } finally {
    await browser.close();
    await server.close();
  }
  console.log(`pictures in ${out}`);
}

await main();
