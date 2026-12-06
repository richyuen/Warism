import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type {} from '../../src/app/testApi';
import { tensionOf } from '../../src/shared/music';

// ROADMAP R297 (ADR-1220): the music. Off by default: nothing scheduled. Turned on in the settings, its notes reach the
// audio context and its mix is the world's tension, read from the statistics' wars; its volume and its switch are kept over
// a reload, where it waits for the first press as every sound; muted, no note more. The settings' two rows on a desk and a
// phone.

const URL = '/?scenario=1938&paused=1&seed=2203';

interface Heard {
  on: boolean;
  notes: number;
  volume: number;
  tension: number;
  levels: { peace: number; crisis: number; war: number } | null;
  /** The tension of the last statistics as `tensionOf` reads them: paused, the sound's is the same. */
  stats: number;
}

async function heard(page: Page): Promise<Heard> {
  const r = await page.evaluate(() => {
    const w = window.__warsim!;
    const s = w.hud.stats.value!;
    return {
      on: w.sound.musicOn,
      notes: w.sound.musicNotes,
      volume: w.sound.musicVolume,
      tension: w.sound.tension,
      levels: w.sound.musicLevels,
      nations: s.nations.map((n) => ({ id: n.id, landShare: n.landShare })),
      wars: s.wars.map((x) => ({ attackers: x.attackers, defenders: x.defenders })),
    };
  });
  return { on: r.on, notes: r.notes, volume: r.volume, tension: r.tension, levels: r.levels, stats: tensionOf(r.nations, r.wars) };
}

async function open(page: Page): Promise<void> {
  await page.goto(URL);
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
}

test('music: off by default; on, it plays at the world tension; kept over a reload; silent when muted (R297)', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await page.evaluate(() => window.__warsim!.settings.setMuted(false));
  await page.getByTestId('settings-btn').click();
  const music = page.getByTestId('settings-music');
  const volume = page.getByTestId('settings-music-volume');
  await expect(music).not.toBeChecked();
  await expect(volume).toBeDisabled();
  // Presses happened (the audio is unlocked), and the music is off: none of it.
  await page.waitForTimeout(1000);
  let h = await heard(page);
  expect(h.on).toBe(false);
  expect(h.notes).toBe(0);
  expect(h.levels).toBeNull();

  await music.check();
  await expect(volume).toBeEnabled();
  // Full at first: the sound's own volume (50 % at first) sets how loud.
  await expect(volume).toHaveValue('1');
  await volume.selectOption('0.5');
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 5000 });
  h = await heard(page);
  expect(h.on).toBe(true);
  expect(h.volume).toBe(0.5);
  // The sound's tension is the statistics' own (paused: no game time to ease over).
  expect(h.tension).toBeGreaterThanOrEqual(0);
  expect(h.tension).toBeLessThanOrEqual(1);
  expect(h.tension).toBeCloseTo(h.stats, 6);
  const sum = h.levels!.peace + h.levels!.crisis + h.levels!.war;
  expect(sum).toBeGreaterThan(0);
  process.stderr.write(`R297 1938 start: tension ${h.tension.toFixed(3)}, levels ${JSON.stringify(h.levels)}\n`);

  // Muted: no note more (what was given ahead is at most 0.4 s of it).
  await page.evaluate(() => window.__warsim!.settings.setMuted(true));
  await page.waitForTimeout(600);
  const muted = (await heard(page)).notes;
  await page.waitForTimeout(1500);
  expect((await heard(page)).notes).toBe(muted);
  await page.evaluate(() => window.__warsim!.settings.setMuted(false));

  // A reload: the switch and the volume kept; nothing before the first press, notes after it.
  await page.reload();
  await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 60_000 });
  h = await heard(page);
  expect(h.on).toBe(true);
  expect(h.volume).toBe(0.5);
  expect(h.notes).toBe(0);
  await page.getByTestId('settings-btn').click();
  await expect(page.getByTestId('settings-music')).toBeChecked();
  await expect(page.getByTestId('settings-music-volume')).toHaveValue('0.5');
  await page.waitForFunction(() => window.__warsim!.sound.musicNotes > 0, null, { timeout: 5000 });
});

for (const [w, h] of [
  [1400, 800],
  [390, 844],
] as const) {
  test(`music: the settings' music rows at ${w} × ${h} (R297)`, async ({ page }, info) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript(() => localStorage.setItem('warsim.music', '1'));
    await open(page);
    await page.getByTestId('settings-btn').click();
    const panel = page.getByTestId('settings-panel');
    const boxes = [];
    for (const id of ['settings-battle-sounds', 'settings-music', 'settings-music-volume']) {
      const box = page.getByTestId(id);
      await box.scrollIntoViewIfNeeded();
      await expect(box).toBeVisible();
      await expect(box).toBeEnabled();
      boxes.push((await box.boundingBox())!);
    }
    const p = (await panel.boundingBox())!;
    for (const b of boxes) {
      expect(b.x).toBeGreaterThanOrEqual(p.x);
      expect(b.x + b.width).toBeLessThanOrEqual(Math.min(p.x + p.width, w) + 0.5);
    }
    expect(boxes[1]!.y - boxes[0]!.y).toBeGreaterThanOrEqual(boxes[0]!.height);
    expect(boxes[2]!.y - boxes[1]!.y).toBeGreaterThanOrEqual(boxes[1]!.height);
    const ev = process.env['EVIDENCE'] ? path.resolve(import.meta.dirname, '../../docs/evidence/R297') : info.outputPath();
    mkdirSync(ev, { recursive: true });
    await panel.screenshot({ path: path.join(ev, `settings-music-${w}.png`) });
  });
}
