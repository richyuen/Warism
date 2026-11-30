/**
 * ROADMAP R263 (ADR-1191 (4)): the replay's proof against the last release. Runs the historical replay on seeds 1938, 1,
 * 3 and 5 from 1938 to 1946 (`replayProofRead.ts`) on a code, and prints its figures beside those of the last release
 * (kept in docs/replayProof.json) and of the commit before; a figure a tenth worse on two seeds or more is a red line
 * (`replayProofCompare.ts`). Exit 1 with red lines.
 *
 * Usage: npx tsx tools/diag/replayProof.ts [rev = the working tree] [--before rev] [--seeds a,b] [--parallel n] [--all]
 *   --before: what to read beside the release; by default HEAD when the working tree's sim differs from it, else the
 *     commit before the last one that touched src/ or data/ (for a group, name the commit before the group). `none`: the
 *     release alone.
 *   --all: every figure, else the red lines and one line a front, power and year.
 *   --release <tag> [rev]: makes docs/replayProof.json on rev (the working tree, in the tag's commit).
 * A code's runs are kept in .cache/replayProof by the hash of its bundle, so a commit that leaves the sim as it was costs
 * nothing again.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { judged, meanOf, redLines, type Figures, type Runs } from './replayProofCompare';

const ROOT = path.resolve(import.meta.dirname, '../..');
const CACHE = path.join(ROOT, '.cache/replayProof');
const KEPT = path.join(ROOT, 'docs/replayProof.json');
const READ = 'tools/diag/replayProofRead.ts';
interface Kept {
  tag: string;
  /** The hash of replayProofRead.ts the figures were made with: other figures are not compared. */
  read: string;
  runs: Runs;
}

const git = (...a: string[]): string => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const sha = (b: Buffer | string): string => createHash('sha256').update(b).digest('hex').slice(0, 16);
const readHash = (): string => sha(readFileSync(path.join(ROOT, READ), 'utf8').replaceAll('\r\n', '\n'));

const argv = process.argv.slice(2);
const option = (name: string): string | undefined => {
  const i = argv.indexOf(`--${name}`);
  return i < 0 ? undefined : argv.splice(i, 2)[1];
};
const flag = (name: string): boolean => {
  const i = argv.indexOf(`--${name}`);
  if (i >= 0) argv.splice(i, 1);
  return i >= 0;
};
const releaseTag = option('release');
const beforeRev = option('before');
const seeds = (option('seeds') ?? '1938,1,3,5').split(',');
const parallel = Number(option('parallel') ?? 12);
const all = flag('all');
const rev = argv[0];

interface Code {
  label: string;
  key: string;
  bundle: string;
  tree?: string;
}

/** The bundle of a code: the working tree's, or a commit's extracted under the cache with today's reader. */
async function codeOf(r: string | undefined): Promise<Code> {
  const label = r === undefined ? 'the working tree' : `${r} (${git('rev-parse', '--short', `${r}^{commit}`)})`;
  const tree = r === undefined ? undefined : path.join(CACHE, 'trees', git('rev-parse', `${r}^{commit}`));
  const from = tree ?? ROOT;
  if (tree) {
    rmSync(tree, { recursive: true, force: true });
    mkdirSync(path.join(tree, 'tools/diag'), { recursive: true });
    const tar = path.join(tree, 'tree.tar');
    git('archive', '-o', tar, r!, 'src', 'data', 'tools/headless', 'public/data/earth', 'package.json');
    execFileSync('tar', ['-xf', 'tree.tar'], { cwd: tree });
    copyFileSync(path.join(ROOT, READ), path.join(tree, READ));
  }
  // Two folders under the tree: the assets are read from '../../public' of the bundle's own (`EARTH_DIR`).
  const bundle = path.join(from, '.cache/replayProof', `${process.pid}.mjs`);
  // `absWorkingDir` and no comments: the bundle names no path of its tree, so that one sim has one hash.
  await build({ entryPoints: [READ], absWorkingDir: from, bundle: true, platform: 'node', format: 'esm', target: `node${process.versions.node}`, minifyWhitespace: true, legalComments: 'none', logLevel: 'warning', outfile: bundle });
  const key = sha(Buffer.concat([readFileSync(bundle), readFileSync(path.join(from, 'public/data/earth/manifest.json'))]));
  return tree ? { label, key, bundle, tree } : { label, key, bundle };
}

const outOf = (c: Code, seed: string): string => path.join(CACHE, `${c.key}.${seed}.json`);
/** Runs what is not kept yet, `parallel` at once. */
async function runAll(codes: Code[]): Promise<void> {
  const jobs = new Map<string, () => Promise<void>>();
  for (const c of codes)
    for (const seed of seeds) {
      const out = outOf(c, seed);
      if (existsSync(out) || jobs.has(out)) continue;
      jobs.set(out, () => new Promise((done, fail) => {
        // Written beside and renamed by the parent, so that a run cut short keeps nothing.
        const part = `${out}.${process.pid}`;
        const p = spawn(process.execPath, [c.bundle], { env: { ...process.env, SEED: seed, OUT: part }, stdio: ['ignore', 'ignore', 'inherit'] });
        p.on('exit', (code) => {
          if (code !== 0) return fail(new Error(`${c.label}, seed ${seed}: exit ${code}`));
          copyFileSync(part, out);
          rmSync(part);
          done();
        });
      }));
    }
  const queue = [...jobs.values()];
  await Promise.all(Array.from({ length: Math.max(1, parallel) }, async () => {
    for (let j = queue.shift(); j; j = queue.shift()) await j();
  }));
}
const runsOf = (c: Code): Runs => Object.fromEntries(seeds.map((s) => [s, (JSON.parse(readFileSync(outOf(c, s), 'utf8')) as { figures: Figures }).figures]));

const t0 = Date.now();
mkdirSync(CACHE, { recursive: true });
const codes: Code[] = [];
const clean = (): void => {
  for (const c of codes) {
    rmSync(c.bundle, { force: true });
    if (c.tree) rmSync(c.tree, { recursive: true, force: true });
  }
};
try {
  const subject = await codeOf(rev);
  codes.push(subject);
  if (releaseTag !== undefined) {
    await runAll(codes);
    const kept: Kept = { tag: releaseTag, read: readHash(), runs: runsOf(subject) };
    writeFileSync(KEPT, `${JSON.stringify(kept, null, 1)}\n`);
    console.log(`docs/replayProof.json: ${releaseTag} on ${subject.label}, seeds ${seeds.join(', ')}, ${Math.round((Date.now() - t0) / 1000)} s`);
  } else {
    const kept = JSON.parse(readFileSync(KEPT, 'utf8')) as Kept;
    const newest = git('tag', '--list', 'release-*', '--sort=-refname').split('\n')[0];
    if (kept.tag !== newest) throw new Error(`docs/replayProof.json is ${kept.tag}'s, the last release is ${newest}: --release ${newest} ${newest}`);
    if (kept.read !== readHash()) throw new Error(`docs/replayProof.json was made by another ${READ}: --release ${newest} ${newest}`);
    const lacking = seeds.filter((s) => !(s in kept.runs));
    if (lacking.length) throw new Error(`docs/replayProof.json has no seed ${lacking.join(', ')}`);
    const bases: { label: string; runs: () => Runs }[] = [{ label: kept.tag, runs: () => Object.fromEntries(seeds.map((s) => [s, kept.runs[s]!])) }];
    if (beforeRev !== 'none') {
      let name = beforeRev;
      if (name === undefined) {
        const dirty = rev === undefined && git('status', '--porcelain', '--', 'src', 'data') !== '';
        name = dirty ? 'HEAD' : `${git('log', '-1', '--format=%h', rev ?? 'HEAD', '--', 'src', 'data')}~1`;
      }
      const before = await codeOf(name);
      codes.push(before);
      bases.push({ label: `before: ${before.label}`, runs: () => runsOf(before) });
    }
    await runAll(codes);
    const now = runsOf(subject);
    const read = bases.map((b) => ({ label: b.label, runs: b.runs() }));
    const names = [...new Set([...read.map((b) => b.runs), now].flatMap((r) => Object.values(r).flatMap((f) => Object.keys(f))))];
    const num = (name: string, v: number): string => (name.endsWith(', %') || name.endsWith('cells') ? v.toFixed(0) : `${Math.round(v / 1000)}k`);
    console.log(`${subject.label}, seeds ${seeds.join(', ')}; means: ${[...read.map((b) => b.label), 'now'].join(' | ')}`);
    for (const name of names.sort()) {
      const row = [...read.map((b) => meanOf(b.runs, name)), meanOf(now, name)];
      // Hunger of a nation nobody reads a tenth of a floor of is left out of the list, not of the judging.
      if (!all && (name.startsWith('Hunger,') ? Math.max(...row) < 10_000 : !/share of the line within 100 km|men within 200 km|Army/.test(name))) continue;
      console.log(`  ${name}: ${row.map((v) => num(name, v)).join(' | ')}`);
    }
    let red = 0;
    for (const b of read) {
      const lines = redLines(b.runs, now);
      red += lines.length;
      console.log(`against ${b.label}: ${lines.length} red of ${names.filter(judged).length}, ${lines.filter((l) => l.luck).length} of them within the seeds' spread`);
      for (const l of lines.sort((x, y) => Number(x.luck) - Number(y.luck))) console.log(`  RED${l.luck ? ' (within the spread)' : ''} ${l.name}: ${l.seeds.map((s) => `${s.seed} ${num(l.name, s.base)} -> ${num(l.name, s.now)}`).join(', ')}`);
    }
    console.log(`done: ${red} red, ${Math.round((Date.now() - t0) / 1000)} s`);
    if (red > 0) process.exitCode = 1;
  }
} finally {
  clean();
}
