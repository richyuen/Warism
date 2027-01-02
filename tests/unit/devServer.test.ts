/**
 * The development server watches what its pages are made of, and no other folder of the repo (ROADMAP R593, ADR-1493).
 *
 * A folder that somebody removes and makes again at once, as the tests and the tools do with theirs, stays removed for whoever watched it: Windows told the server so 19,000 times a second from then on, and it
 * took two of the laptop's cores with nobody asking it for anything. Those folders are `.cache`, `docs`, `critic`: nothing of them is on a page.
 */
import path from 'node:path';
import { createServer } from 'vite';
import { describe, expect, it, vi } from 'vitest';
import config from '../../vite.config';

const ROOT = path.resolve(import.meta.dirname, '../..');

describe('the development server (ROADMAP R593)', () => {
  it('watches the folders that its pages are made of, and no other', async () => {
    const server = await createServer({
      ...config,
      root: ROOT,
      configFile: false,
      logLevel: 'error',
      // Its own cache of packages is another's work.
      optimizeDeps: { noDiscovery: true },
      server: { ...config.server, middlewareMode: true, hmr: false },
    });
    try {
      const folders = (): string[] => {
        const all = Object.keys(server.watcher.getWatched()).map((d) => path.relative(ROOT, path.resolve(ROOT, d)));
        return [...new Set(all.map((d) => d.split(path.sep)[0]!))].filter((d) => d !== '' && d !== '..').sort();
      };
      await vi.waitFor(() => expect(folders()).toContain('src'), { timeout: 30_000 });
      let before = '';
      await vi.waitFor(() => {
        const now = Object.keys(server.watcher.getWatched()).join();
        const still = now === before;
        before = now;
        expect(still).toBe(true);
      }, { timeout: 30_000, interval: 500 });
      expect(folders()).toEqual(['data', 'public', 'src']);
    } finally {
      await server.close();
    }
  }, 90_000);

  it('goes by the folder at the root of the repo, not by a name further in', () => {
    const ignored = config.server!.watch!.ignored as (file: string) => boolean;
    expect(['docs/SPEC.png', 'tools', '.cache/work/a.log'].map((f) => ignored(path.join(ROOT, f)))).toEqual([true, true, true]);
    expect(['src/app/tools/a.ts', 'index.html', 'public/docs/a.png', ''].map((f) => ignored(path.join(ROOT, f)))).toEqual([false, false, false, false]);
  });
});
