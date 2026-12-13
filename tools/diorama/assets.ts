/**
 * Makes the battle diorama's models (ADR-1265 to ADR-1269): runs `build_assets.py` in Blender, in the background.
 *
 *     npm run diorama:assets [-- --only NAME ...] [--out DIR]
 *
 * The Blender is the one `BLENDER` names, or the one on the PATH (made with 5.3). The GLBs it writes are kept in
 * the repo (`src/app/diorama/models/`), so that the page builds with no Blender about. The ground is not among
 * them: the page makes it (`src/app/diorama/terrain.ts`, ADR-1268).
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const blender = process.env['BLENDER'] ?? 'blender';
const script = resolve(import.meta.dirname, 'build_assets.py');
const run = spawnSync(blender, ['--background', '--factory-startup', '--python', script, '--', ...process.argv.slice(2)], { stdio: 'inherit' });
if (run.error) {
  console.error(`Blender did not start (${run.error.message}): put it on the PATH, or name it in BLENDER.`);
  process.exit(1);
}
process.exit(run.status ?? 1);
