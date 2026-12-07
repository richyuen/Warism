/**
 * The music page (ROADMAP R309): `page.ts`, the game's own music code (`src/shared/music.ts`, `src/app/music.ts`,
 * `src/app/sound.ts`), bundled by esbuild into `page.html` as one file with no other to load, to listen to the layers, the
 * tension's mix and the news's cues away from the game. Stamped with the commit it was built from.
 *
 * Usage: npx tsx tools/musicPage/build.ts [out.html]   (default `.cache/musicPage/index.html`)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { buildSync } from 'esbuild';

const here = import.meta.dirname;
const out = path.resolve(process.argv[2] ?? '.cache/musicPage/index.html');

const js = buildSync({ entryPoints: [path.join(here, 'page.ts')], bundle: true, format: 'iife', minify: true, write: false, target: 'es2022' }).outputFiles[0]!.text;
if (js.includes('</script')) throw new Error('the bundle closes its own script tag');
const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim();
const built = `${git('rev-parse', '--short', 'HEAD')} (${git('log', '-1', '--format=%cs')})${git('status', '--porcelain', '--', 'src/shared/music.ts', 'src/app/music.ts', 'src/app/sound.ts', 'src/shared/sound.ts', 'tools/musicPage') ? ', with changes' : ''}`;

const html = readFileSync(path.join(here, 'page.html'), 'utf8').replace('__BUILT__', built).replace('/*SCRIPT*/', () => js);
mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(out, html);
process.stderr.write(`wrote ${out} (${(html.length / 1024).toFixed(0)} kB, built from ${built})\n`);
