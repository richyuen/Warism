import { expect, test, type Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import type {} from '../../src/app/testApi';
import { FormationFlag } from '../../src/shared/protocol';
import { openMore } from './more';

// ROADMAP R339 (measured at R312): watched, a cut of the director seldom had a fight in view. The measure (ADR-1236):
// Watch mode at four days a second (speed level 6) for two minutes of the page's clock, in a window 1400 px wide and
// on a phone (393 × 852), on the replay from 1938 and from 1941 and on seed 99's world. Every 250 ms: whether any
// formation is in contact (`FormationFlag.engaged`) anywhere, and whether one is in the view under no panel. The share
// is the time with one in view of the time with one anywhere; the bar 50 %. The news cuts keep their captions (R279):
// each cut to a row says it.

const RUN_MS = 120_000;
const SAMPLE_MS = 250;

const STARTS = [
  { name: 'replay 1938', url: '/?scenario=1938h&seed=1938&paused=0&watch=1&year=1938&mode=replay', start: '1938' },
  { name: 'replay 1941', url: '/?scenario=1938h&seed=1938&paused=0&watch=1&year=1941&mode=replay', start: '1941' },
  { name: 'seed 99', url: '/?scenario=1938&seed=99&paused=0&watch=1', start: null },
] as const;
const SIZES = [
  { name: 'desk', width: 1400, height: 800 },
  { name: 'phone', width: 393, height: 852 },
] as const;

interface Watched {
  anywhere: number;
  inView: number;
  cuts: number;
  captioned: number;
  ticks: number;
  /** Of the samples with contact anywhere and none in view: the camera flying, standing with rows waiting, with none. */
  missed: { flying: number; waiting: number; idle: number };
  /** Cuts whose caption, a frame on, was not their own row's (a fight's: none), and rows cut more than once. */
  wrongCaptions: string[];
  twice: number;
  /** Cuts to a row (but the last) whose row was never seen: its place not in the view under no panel when it stood. */
  unseen: string[];
  /** The formations the view holds, and the world's (the statistics'): the measure is of the whole world. */
  held: number;
  world: number;
}

/** Watches the game for RUN_MS at speed level 6 and counts, every SAMPLE_MS, contact anywhere and in the view. */
async function watch(page: Page): Promise<Watched> {
  return page.evaluate(
    async ({ RUN_MS, SAMPLE_MS, ENGAGED }) => {
      const w = window.__warsim!;
      w.hud.setSpeedLevel(6);
      const v = w.view!;
      const view = v as unknown as { formFlags: Uint8Array; formX: Float32Array; formY: Float32Array };
      const director = w.hud.director;
      const cuts0 = director.cuts.length;
      const tick0 = w.hud.tick.value;
      // Each cut's caption, read when the next sample comes: a cut to a row says that row, a cut to a fight nothing.
      const key = (r: { tick: number; kind: number; a: number; b: number } | null): string | null => (r ? `${r.tick}:${r.kind}:${r.a}:${r.b}` : null);
      const wrongCaptions: string[] = [];
      let captioned = 0;
      let seenCuts = cuts0;
      let [anywhere, inView] = [0, 0];
      const missed = { flying: 0, waiting: 0, idle: 0 };
      const end = performance.now() + RUN_MS;
      while (performance.now() < end) {
        await new Promise((done) => setTimeout(done, SAMPLE_MS));
        let [any, seen] = [false, false];
        const n = view.formFlags.length;
        for (let i = 0; i < n; i++) {
          if ((view.formFlags[i]! & ENGAGED) === 0) continue;
          any = true;
          // In the view and under no panel: seen.
          if (v.inView(view.formX[i]!, view.formY[i]!, 0, true)) {
            seen = true;
            break;
          }
        }
        if (any) anywhere++;
        if (any && seen) inView++;
        if (any && !seen) {
          const d = director as unknown as { moving(): boolean; queue: unknown[] };
          if (d.moving()) missed.flying++;
          else if (d.queue.length > 0) missed.waiting++;
          else missed.idle++;
        }
        // The newest cut, a sample (250 ms) after it: a cut to a row says that row (another is said only after
        // DIRECTOR_HOLD_MS); a cut to a fight says nothing, or a row seen in the view since. (The last 2000 kept.)
        if (seenCuts < director.cuts.length) {
          seenCuts = director.cuts.length;
          const at = director.cuts.at(-1)!;
          const want = director.cutKeys.at(-1) ?? null;
          const said = key(director.caption.value);
          if (said !== null) captioned++;
          const ok = want !== null ? said === want : said === null || director.seen.some((s) => s.key === said && s.at >= at);
          if (!ok) wrongCaptions.push(`${want ?? 'a fight'} said ${said}`);
        }
      }
      const world = w.hud.stats.value?.nations.reduce((t, n) => t + n.formations, 0) ?? -1;
      const keys = director.cutKeys.slice(cuts0).filter((k) => k !== null);
      const seenKeys = new Set(director.seen.map((s) => s.key));
      const unseen = keys.slice(0, -1).filter((k) => !seenKeys.has(k));
      return { wrongCaptions, twice: keys.length - new Set(keys).size, unseen, anywhere, inView, cuts: director.cuts.length - cuts0, captioned, ticks: w.hud.tick.value - tick0, missed, held: view.formFlags.length, world };
    },
    { RUN_MS, SAMPLE_MS, ENGAGED: FormationFlag.engaged },
  );
}

for (const start of STARTS) {
  for (const size of SIZES) {
    test(`R339: watched (${start.name}, ${size.name}), a formation in contact is in view for half the time there is one`, async ({ page }) => {
      test.setTimeout(RUN_MS + 120_000);
      // The replay's yearly starts are built at deploy and by `npm run saves`, not kept in git (R68a).
      test.skip(start.start !== null && !existsSync(`public/data/scenarios/1938h/start/${start.start}.sav`), 'the yearly starts: npm run saves');
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.goto(start.url);
      await page.waitForFunction(() => (window.__warsim?.view?.frames ?? 0) > 0 && window.__warsim!.hud.stats.value !== null, null, { timeout: 90_000 });
      await openMore(page);
      await expect(page.getByTestId('director-btn')).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
      // More's drawer shut again (upright, ROADMAP R447): the watch below presses nothing.
      if ((await page.getByTestId('bar-drawer').count()) > 0) await page.getByTestId('more-btn').click();
      const r = await watch(page);
      const share = r.anywhere > 0 ? r.inView / r.anywhere : 1;
      process.stderr.write(
        `R339 ${start.name}, ${size.name}: in view ${(100 * share).toFixed(0)} % of ${((r.anywhere * SAMPLE_MS) / 1000).toFixed(0)} s with contact anywhere; ${r.cuts} cuts, ${r.captioned} with a caption; ${r.ticks} hours; missed: ${JSON.stringify(r.missed)}; formations ${r.held} of ${r.world}\n`,
      );
      // The replay from 1938 has a contact somewhere for some 16 s of the two minutes: 64 samples, a cut swings it.
      if (r.unseen.length > 0) process.stderr.write(`R339 ${start.name}, ${size.name}: unseen ${r.unseen.join(' ')}
`);
      expect(r.ticks, 'hours stepped: the run at four days a second').toBeGreaterThanOrEqual(11_000);
      expect(r.anywhere, 'contact somewhere in the world for 8 s of the watch').toBeGreaterThanOrEqual(8000 / SAMPLE_MS);
      expect(share, 'the share of the time with contact anywhere that one is in view').toBeGreaterThanOrEqual(0.5);
      expect(r.wrongCaptions, 'a cut to a row says that row, a cut to a fight nothing').toEqual([]);
      expect(r.twice, 'rows cut twice').toBe(0);
      expect(r.unseen, 'rows cut to and not seen').toEqual([]);
    });
  }
}
