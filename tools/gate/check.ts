/**
 * `npm run check`: the gate, sized to what changed since HEAD (ADR-48, ADR-49, ADR-55).
 *
 *   nothing changed, and the gate has passed this very tree           → nothing
 *   only documents changed (Markdown anywhere, anything under docs/)  → nothing; the tree is recorded
 *     with SPEC.md among them, or one of them gone                    → the test of SPEC.md's references alone
 *     since HEAD, or since a tree the gate has passed with the code as it is uncommitted (ROADMAP R264)
 *   only the battle diorama's own files changed (and documents)      → typecheck, lint, the diorama's tests, build
 *     (ADR-1268, the user's decision: a page of its own that nothing of the game reads)
 *   no sim input changed                                             → everything but the 10-year sweep tests
 *   otherwise                                                        → everything, the sweep stage the pin alone
 *
 * The phase reviews that ran every stage are gone with the plan (ADR-805): the whole suites run in
 * `npm run check:full` and `npm run check:review`, before a release.
 *
 * Of the unit stage (ADR-280, ADR-293, the user's decisions): all of it when git cannot tell what
 * changed, under FULL, or when
 * something every test stands on changed (`UNIT_SHARED`); otherwise only the test files whose
 * imports reach a file that changed (`vitest related`), or none (`planUnit`). In full and related
 * alike, a test red in the parallel run is run again alone (with those before it in its file, ROADMAP R505), and red is what fails both
 * times (ADR-423, ADR-427, as `npm run check:review` judges, ADR-297): the parallel run is its own
 * load (a change of `shared/` relates most of the files), and the timing tests of BLOCKERS fail in
 * it one or two at a time, a different one each run, and pass alone. A file whose worker was lost
 * (out of memory, killed) is red in its run as a failed test is, and so is a browser test that did
 * not run; a file red as a whole must pass alone as a whole (ROADMAP R230, ADR-1159: `review.ts`).
 * An error vitest caught outside the tests (a rejection nothing handled) is red as its file is, and
 * as the run where vitest names no file for it (ROADMAP R231, ADR-1160: `vitestErrors.ts`).
 *
 * A timing test that the crowd of the parallel run slows past its bar is left out of it and run
 * alone after it, once (`ALONE`); `check:full` and `check:review` run it as any other. A change of
 * the replay's timeline runs the unit files that read it, by their list (`TIMELINE_TESTS`, which
 * `tests/helpers/timelineGuard.ts` keeps whole) (ROADMAP R264, ADR-1191). The tests that read from
 * the disk what no import of theirs reaches (`DISK_TESTS`) join the related tests whenever anything
 * but a document changed (ROADMAP R276, ADR-1229).
 *
 * Of the sweep stage (ADR-278, the user's decision): every 10-year test only when git cannot tell
 * what changed, or FULL is set; otherwise only the pinned state
 * hash of seed 99 (`tests/sweep/baselineHash.test.ts`, 81 s), so a rule change still moves the
 * pin in its own commit (`planSweep`).
 *
 * And of the e2e stage (ADR-87, ADR-293): all of it when something every spec stands on changed;
 * when the pin of seed 99 moved, the specs whose world moves past its start (ADR-825: a rule that
 * moves the history moves the scenes the seeded specs set up; ADR-1029: one that never steps it
 * cannot see that) and the changed ones; otherwise only the spec files that changed, or none
 * (`planE2e`). The pages draw on the GPU where there is one (`tools/gate/render.ts`, ADR-1029). As the unit stage, a test red in it is run again alone (by itself,
 * one worker), and red is what fails both times and is not on `tools/gate/knownRed.json`
 * (ADR-779, the user's decision: the timing specs of BLOCKERS fail under the parallel run's load,
 * a different few each run, and pass alone; a known red is this machine's, with its BLOCKERS entry).
 * The perf specs run on their own project, after (`e2eRuns`).
 *
 * Of the documents one is read, SPEC.md, by the test of what it cites (`SPEC_TEST`; parity is retired, ADR-805).
 * That test reads SPEC.md and the tree's names from the disk, where no import reaches: it joins the unit stage
 * whenever a change can break a line (`touchesSpec`; ROADMAP R233, ADR-1161), a commit of documents with SPEC.md
 * in it included. Nothing but a sim input can change what
 * the sweep tests prove. `critic/` is the critic's own output and is ignored. The gate runs
 * before every commit, so the stages left out were proved by the gate of an earlier commit.
 * A green gate records the tree it passed (`.cache/gate/green.json`); a clean tree whose HEAD is
 * one of those trees has nothing left to prove (the gate at the start of an iteration). A HEAD
 * the gate has not seen (a pull, a rebase, a fresh clone) still gets the code stages.
 * `npm run check:full` (or FULL=1) always runs everything: use it before a release, after
 * a pull or rebase, and whenever in doubt. If git cannot tell what changed, everything runs.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ALONE, e2eRedTwice, e2eRuns, KNOWN, knownRed, splitKnown, unitRedTwice } from './review';
import { type Copy, copyIndex } from './scratch';

const ROOT = path.resolve(import.meta.dirname, '../..');
const STAMP_DIR = path.join(ROOT, '.cache/gate');
const STAMP = path.join(STAMP_DIR, 'green.json');
/** Trees remembered as passed (the newest last). */
const STAMP_KEEP = 50;

/** Everything the sim and the sweep tests are built from (a dependency change shows in the lock file). */
export const SWEEP_INPUTS = ['src/sim/', 'src/shared/', 'data/', 'public/data/', 'tests/sweep/', 'tests/helpers/', 'tools/headless/', 'vitest.sweep.config.ts', 'package-lock.json'];
export const ALL_STAGES = ['typecheck', 'lint', 'test', 'test:sweep', 'build', 'e2e'] as const;
export type Stage = (typeof ALL_STAGES)[number];

const ignored = (file: string): boolean => file.startsWith('critic/');
const isDocument = (file: string): boolean => file.endsWith('.md') || file.startsWith('docs/');

/**
 * The battle diorama's own files (ADR-1268, the user's decision): a page of its own (`/diorama.html`) that nothing of
 * the game imports and that feeds the sim nothing. A change of these alone, with documents or none, is proved by the
 * typecheck, the lint, the diorama's own unit tests and the build: the game's unit tests, its browser specs and the
 * pin of seed 99 cannot be moved by it. Once the game opens the diorama, this goes.
 */
export const DIORAMA = ['src/app/diorama/', 'tools/diorama/', 'tests/unit/diorama', 'diorama.html'];
export const DIORAMA_TESTS = ['tests/unit/dioramaAir.test.ts', 'tests/unit/dioramaBattle.test.ts', 'tests/unit/dioramaBoard.test.ts', 'tests/unit/dioramaHandover.test.ts', 'tests/unit/dioramaHeroModels.test.ts', 'tests/unit/dioramaHeroes1938.test.ts', 'tests/unit/dioramaPowder.test.ts', 'tests/unit/dioramaSail.test.ts', 'tests/unit/dioramaResultMen.test.ts', 'tests/unit/dioramaSea.test.ts', 'tests/unit/dioramaSetup.test.ts', 'tests/unit/dioramaSound.test.ts', 'tests/unit/dioramaStandstill.test.ts', 'tests/unit/dioramaTouch.test.ts'];
const isDiorama = (file: string): boolean => DIORAMA.some((p) => file.startsWith(p));
/** Whether what changed but documents is the diorama's alone. */
export function dioramaOnly(files: readonly string[]): boolean {
  const code = files.filter((f) => !ignored(f) && !isDocument(f));
  return code.length > 0 && code.every(isDiorama);
}

/** The one document a test reads, and that test (ROADMAP R233, ADR-1161): what SPEC.md cites exists (`tools/spec/refs.ts`). */
const SPEC = 'SPEC.md';
export const SPEC_TEST = 'tests/unit/specRefs.test.ts';

/**
 * Whether a change of `file` can break a line of SPEC.md (ROADMAP R233, ADR-1161). `specRefs.test.ts` reads SPEC.md
 * and the tree from the disk, the files' names and the words of the code, and no import reaches either: SPEC.md
 * itself, anything that is not a document (a name of the code changed, a file SPEC.md cites renamed), and a document
 * that is gone (SPEC.md cites some by their path). A document edited or added can break none.
 */
const touchesSpec = (file: string, exists: (f: string) => boolean): boolean => file === SPEC || !isDocument(file) || !exists(file);

/**
 * The unit tests that read from the disk what no import of theirs reaches (ROADMAP R276, ADR-1229): the sources of
 * the sim, the worker and the shared code (`loopBounds`, `capitalLand`), the lint's rules and their fixtures
 * (`lint-rules`), a file of figures or a fixture of their own (`dmath`, `saveFormat`, `landingLegacySave1938`, `data-schemas`), the worker's sources (`scenarioContent`), the page's (`shortNames`).
 * `vitest related` finds none of them by such a file, so each joins the related tests whenever anything but a
 * document changed: some seconds, and no list of paths to go stale. `gate.test.ts` reads every unit test for a read
 * of the disk and has each on this list or named with what runs it.
 */
/** The gate's own test: its lists of the unit tests are whole. */
export const GATE_TEST = 'tests/unit/gate.test.ts';
export const DISK_TESTS = [
  'tests/unit/loopBounds.test.ts',
  'tests/unit/capitalLand.test.ts',
  'tests/unit/lint-rules.test.ts',
  'tests/unit/dmath.test.ts',
  'tests/unit/saveFormat.test.ts',
  'tests/unit/landingLegacySave1938.test.ts',
  'tests/unit/data-schemas.test.ts',
  // The worker's sources, which name no scenario (ROADMAP R518).
  'tests/unit/scenarioContent.test.ts',
  // The page's sources, which write no state's name past `displayName` and `fullName` (ROADMAP R558).
  'tests/unit/shortNames.test.ts',
  // The hero models of the diorama, read as files (ROADMAP R421): a model changed beside other code runs it.
  'tests/unit/dioramaHeroModels.test.ts',
];

/**
 * The stages to run for `files` changed since HEAD (repo-relative, `/`-separated); null = unknown.
 * `gated`: the gate has already passed the tree of HEAD. `exists`: whether a path is on disk.
 */
export function planGate(files: readonly string[] | null, gated = false, exists: (f: string) => boolean = () => true): Stage[] {
  if (files === null) return [...ALL_STAGES];
  const changed = files.filter((f) => !ignored(f));
  if (changed.length === 0 && gated) return [];
  // Documents alone: nothing, but the unit stage for SPEC.md's references when one of them can break a line, or for the
  // reader of one a test reads (`READ_BY`, R343; `planUnit`).
  if (changed.length > 0 && changed.every(isDocument)) return changed.some((f) => touchesSpec(f, exists) || f in READ_BY) ? ['test'] : [];
  if (dioramaOnly(changed)) return ['typecheck', 'lint', 'test', 'build'];
  const sim = changed.some((f) => SWEEP_INPUTS.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p)));
  return ALL_STAGES.filter((s) => s !== 'test:sweep' || sim);
}

/** The pinned state hash: the one sweep test of a commit (ADR-278). */
export const PIN_TEST = 'tests/sweep/baselineHash.test.ts';

/**
 * Files a unit test reads that no import of it reaches, none of the shared inputs, and the test that reads each
 * (ROADMAP R343): a change of one, a document too, plans its reader. `docs/replayProof.json` is written at a release;
 * `gate.test.ts` reads the pin test's text for the pin's hash, and the sweep tests' two configs and the nightly's
 * workflow for who runs each of them (ROADMAP R508).
 */
export const READ_BY: Readonly<Record<string, string>> = {
  'docs/replayProof.json': 'tests/unit/replayProof.test.ts',
  [PIN_TEST]: 'tests/unit/gate.test.ts',
  'vitest.sweep.config.ts': 'tests/unit/gate.test.ts',
  'vitest.seeds.config.ts': 'tests/unit/gate.test.ts',
  '.github/workflows/nightly.yml': 'tests/unit/gate.test.ts',
};

/** The readers (`READ_BY`) of the files of `files`. */
const readersOf = (files: readonly string[]): string[] => files.filter((f) => f in READ_BY).map((f) => READ_BY[f]!);

/**
 * How much of the sweep stage a gate with a sim input in it runs (ADR-278, the user's decision):
 * every test when what changed is not known; otherwise the pin.
 */
export function planSweep(files: readonly string[] | null): 'full' | 'pin' {
  return files === null ? 'full' : 'pin';
}

/**
 * What every unit test stands on, or reads without importing it (the earth's assets and the
 * scenario's data are read from disk): a change to any of it runs the whole unit stage.
 */
export const UNIT_SHARED = ['vitest.config.ts', 'tests/helpers/', 'package.json', 'package-lock.json', 'tsconfig.json', 'data/', 'public/data/', 'tools/headless/'];

/** The replay's timeline, and the list of the unit files that read it (ROADMAP R264; `tests/helpers/timelineGuard.ts`). */
const TIMELINE = 'data/scenarios/1938h/timeline.json';
export const TIMELINE_LIST = 'tools/gate/timelineTests.json';
/** A helper only its importers stand on, big and changed with the timeline: related by its imports (ROADMAP R264). */
const HISTORY_TRACK = 'tests/helpers/historyTrack.ts';

/** The unit files that read the replay's timeline. */
export function timelineTests(): string[] {
  return (JSON.parse(readFileSync(path.join(ROOT, TIMELINE_LIST), 'utf8')) as { tests: string[] }).tests;
}

export interface UnitPlan {
  /** 'full': every unit test. 'related': the test files whose imports reach `files`. 'none': the stage is left out. */
  mode: 'full' | 'related' | 'none';
  files: string[];
  why: string;
}

/**
 * How much of the unit stage a gate runs (ADR-280). `exists`: whether a path is on
 * disk (a file removed runs everything: what imported it is not known any more).
 *
 * The test of SPEC.md's references (`SPEC_TEST`) is no file's by its imports: it joins the related tests whenever a
 * change can break a line of SPEC.md (`touchesSpec`; ROADMAP R233, ADR-1161), and is the stage alone when nothing else is.
 * The tests that read the disk (`DISK_TESTS`, ROADMAP R276) join with it whenever anything but a document changed.
 *
 * Two files under the shared ones run less than all (ROADMAP R264): the replay's timeline, the files that read it
 * (`readers`, the list); `historyTrack.ts`, those that import it.
 */
export function planUnit(files: readonly string[] | null, exists: (f: string) => boolean, readers: () => string[] = timelineTests): UnitPlan {
  if (files === null) return { mode: 'full', files: [], why: 'what changed is not known' };
  const live = files.filter((f) => !ignored(f));
  const changed = live.filter((f) => !isDocument(f));
  // A unit test added, renamed or changed: the gate's own test of its lists of them (R421; two of the diorama's
  // were on no list and nothing ran the test that says so).
  const lists = changed.some((f) => /^tests\/unit\/[^/]+\.test\.ts$/.test(f)) ? [GATE_TEST] : [];
  if (dioramaOnly(live)) return { mode: 'related', files: [...DIORAMA_TESTS, ...lists], why: "the diorama's own files alone changed: its tests (ADR-1268)" };
  const timeline = changed.includes(TIMELINE);
  const gone = changed.find((f) => (f === TIMELINE || f === HISTORY_TRACK) && !exists(f));
  if (gone !== undefined) return { mode: 'full', files: [], why: `${gone} removed` };
  const shared = changed.find((f) => f !== TIMELINE && f !== HISTORY_TRACK && UNIT_SHARED.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p)));
  if (shared !== undefined) return { mode: 'full', files: [], why: `${shared} changed` };
  const code = changed.filter((f) => ((f.startsWith('src/') || f.startsWith('tools/') || f.startsWith('tests/unit/')) && /\.(ts|tsx|js|json)$/.test(f)) || f === HISTORY_TRACK);
  const removed = code.find((f) => !exists(f));
  if (removed !== undefined) return { mode: 'full', files: [], why: `${removed} removed` };
  const spec = live.some((f) => touchesSpec(f, exists));
  const disk = changed.length > 0 ? DISK_TESTS : [];
  // The readers of the files changed that a test reads (R343).
  const read = readersOf(live);
  if (timeline) return { mode: 'related', files: [...new Set([...code, ...readers(), ...read, SPEC_TEST, ...disk, ...lists])], why: `the tests that read the replay's timeline (${TIMELINE_LIST}), those that import what else changed, SPEC.md's references and the tests that read the disk` };
  if (code.length === 0) {
    if (!spec && read.length === 0) return { mode: 'none', files: [], why: 'no source or unit test changed' };
    if (!spec) return { mode: 'related', files: [...new Set([...read, ...disk])], why: 'no source or unit test changed: the tests that read the files changed' };
    return { mode: 'related', files: [...new Set([SPEC_TEST, ...read, ...disk])], why: disk.length > 0 ? "no source or unit test changed: SPEC.md's references and the tests that read the disk" : "no source or unit test changed: SPEC.md's references alone" };
  }
  return { mode: 'related', files: [...new Set([...code, ...read, SPEC_TEST, ...disk, ...lists])], why: "the tests that import what changed, SPEC.md's references and the tests that read the disk" };
}

export interface E2ePlan {
  /** 'full': every spec. 'changed': only `specs`. 'none': the stage is left out. */
  mode: 'full' | 'changed' | 'none';
  specs: string[];
  why: string;
}

/**
 * What can move a spec's world past its start (ADR-1029): a step of the sim, the clock started (the
 * pause button, Space, a speed), a game loaded, continued or begun from the title or the settings, a
 * replay started after its first day. Wide on purpose: a spec it misses is run by no gate when the
 * pin moves, until `npm run check:review`.
 */
export const RUNS_THE_SIM = /\bstep\(|togglePause|setSpeed|Space|press\(\s*['"`] ['"`]|pause-btn|speed-(up|down)|new-game|title-(continue|file-start|start)|\.load\(|restore\(|after=|continue=1|paused=0/;

/**
 * Whether a spec's world can move past its start (ADR-1029): a page opened anywhere but a paused
 * world named by a plain string, or `RUNS_THE_SIM` in the spec or in a helper of `tests/e2e` it
 * imports (`helper`: that file's text, or null). A spec that does none of these cannot see a rule
 * that moves the history: 36 of 223 on 2026-11-13, each green on a build whose `step` throws.
 */
export function runsTheSim(text: string, helper: (name: string) => string | null): boolean {
  const pages = [...text.matchAll(/\.goto\(\s*([^,)]*)/g)].map((m) => m[1]!.trim());
  if (pages.length === 0 || !pages.every((u) => /^['"][^'"]*paused=1[^'"]*['"]$/.test(u))) return true;
  if (RUNS_THE_SIM.test(text)) return true;
  return [...text.matchAll(/from '\.\/([A-Za-z0-9_]+)'/g)].some((m) => RUNS_THE_SIM.test(helper(m[1]!) ?? ''));
}

/** The spec files of `tests/e2e` whose world can move past its start (`runsTheSim`). */
export function historySpecs(): string[] {
  const dir = path.join(ROOT, 'tests/e2e');
  const read = (f: string): string | null => {
    try {
      return readFileSync(path.join(dir, f), 'utf8');
    } catch {
      return null;
    }
  };
  return readdirSync(dir)
    .filter((f) => f.endsWith('.spec.ts'))
    .sort()
    .filter((f) => runsTheSim(read(f) ?? '', (h) => read(`${h}.ts`)))
    .map((f) => `tests/e2e/${f}`);
}

/**
 * How much of the e2e stage a gate with code in it runs (ADR-87, the user's decision): all of it
 * when git cannot tell what changed, or when something every spec stands on changed (a helper under
 * tests/e2e, the Playwright config). When the pin of seed 99 moved (ROADMAP R19, ADR-825): a rule
 * change that moves the history moves the battles, falls and fleets that seeded specs find on a day
 * (R16b and R18 each broke specs no gate ran), so the specs whose world moves (`history`, ADR-1029)
 * and the changed ones. Otherwise only the spec files that changed: a new or an edited spec is never
 * committed unrun.
 */
export function planE2e(files: readonly string[] | null, history: () => string[] = historySpecs): E2ePlan {
  if (files === null) return { mode: 'full', specs: [], why: 'what changed is not known' };
  const changed = files.filter((f) => !ignored(f));
  const shared = changed.filter((f) => f === 'playwright.config.ts' || (f.startsWith('tests/e2e/') && !f.endsWith('.spec.ts')));
  if (shared.length > 0) return { mode: 'full', specs: [], why: `${shared[0]} changed` };
  const specs = changed.filter((f) => f.startsWith('tests/e2e/') && f.endsWith('.spec.ts'));
  if (changed.includes(PIN_TEST)) {
    const moved = [...new Set([...history(), ...specs])].sort();
    return { mode: 'changed', specs: moved, why: 'the pin of seed 99 moved: the specs whose world moves past its start, and the changed ones' };
  }
  if (specs.length > 0) return { mode: 'changed', specs, why: 'the changed specs only' };
  return { mode: 'none', specs: [], why: 'no spec changed' };
}

/** Files that differ from HEAD (modified, staged, untracked, both ends of a rename), or null when git cannot tell. */
export function changedFiles(): string[] | null {
  const r = spawnSync('git', ['status', '--porcelain', '-z', '--untracked-files=all'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0 || r.error) return null;
  const out: string[] = [];
  const parts = r.stdout.split('\0');
  for (let i = 0; i < parts.length; i++) {
    const entry = parts[i]!;
    if (entry.length < 4) continue;
    out.push(entry.slice(3));
    // A rename or copy is followed by its source path as a separate entry.
    if (entry[0] === 'R' || entry[0] === 'C') out.push(parts[++i] ?? '');
  }
  return out.filter((f) => f !== '');
}

const git = (args: string[], env?: NodeJS.ProcessEnv, root = ROOT): string | null => {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8', env: env ?? process.env });
  return r.status === 0 && !r.error ? r.stdout.trim() : null;
};

/**
 * The tree a commit of the working tree would have (everything but `critic/`, as the builder
 * commits), or null when git cannot tell. Written through a scratch index, so the real index and
 * the working tree are untouched. `root` and `copy` (how the index is copied): another repository's, for a test.
 */
export function worktreeTree(root = ROOT, copy?: Copy): string | null {
  const real = git(['rev-parse', '--git-path', 'index'], undefined, root);
  if (real === null) return null;
  const dir = path.join(root, path.relative(ROOT, STAMP_DIR));
  mkdirSync(dir, { recursive: true });
  const index = path.join(dir, 'index');
  try {
    // From the real index, so files that did not change are not hashed again.
    copyIndex(path.resolve(root, real), index, copy);
  } catch {
    rmSync(index, { force: true });
  }
  const env = { ...process.env, GIT_INDEX_FILE: index };
  if (git(['add', '-A', '--', '.', ':!critic'], env, root) === null) return null;
  return git(['write-tree'], env, root);
}

/** The trees the gate has passed on this machine (oldest first). */
export function gatedTrees(): string[] {
  try {
    const trees = (JSON.parse(readFileSync(STAMP, 'utf8')) as { trees?: unknown }).trees;
    return Array.isArray(trees) ? trees.filter((t): t is string => typeof t === 'string') : [];
  } catch {
    return [];
  }
}

/** The files that differ between two trees of this repository, or null when git cannot tell (a tree git has let go). */
const treeDiff = (a: string, b: string): string[] | null => {
  const out = git(['diff-tree', '-r', '-z', '--name-only', '--no-renames', a, b]);
  return out === null ? null : out.split('\0').filter((f) => f !== '');
};

/**
 * What changed since the newest tree the gate has passed that has `tree`'s code (ROADMAP R264): the documents that
 * differ, none too; null when no passed tree has it. The records are written after the code is proved and often put
 * right after that, with the code uncommitted: the same code is not proved twice.
 */
export function documentsSince(tree: string | null, trees: readonly string[] = gatedTrees(), diff: (a: string, b: string) => string[] | null = treeDiff): string[] | null {
  if (tree === null) return null;
  for (const t of [...trees].reverse()) {
    const files = t === tree ? [] : diff(t, tree)?.filter((f) => !ignored(f));
    if (files?.every(isDocument)) return files;
  }
  return null;
}

function recordGreen(tree: string | null): void {
  if (tree === null) return;
  const trees = gatedTrees().filter((t) => t !== tree);
  trees.push(tree);
  mkdirSync(STAMP_DIR, { recursive: true });
  writeFileSync(STAMP, JSON.stringify({ trees: trees.slice(-STAMP_KEEP) }, null, 1));
}

function main(): void {
  let files = process.env['FULL'] ? null : changedFiles();
  const head = git(['rev-parse', 'HEAD^{tree}']);
  const onDisk = (f: string): boolean => existsSync(path.join(ROOT, f));
  // Code changed since HEAD, and the gate has passed it: what is left to prove is the documents edited since (R264).
  const since = files?.some((f) => !ignored(f) && !isDocument(f)) ? documentsSince(worktreeTree()) : null;
  if (since !== null) files = since;
  const stages = planGate(files, since !== null || (head !== null && gatedTrees().includes(head)), onDisk);
  const sweep = planSweep(files);
  if (stages.length === 0) {
    // Documents alone (or nothing) changed: record the tree, so the clean tree after the commit runs nothing.
    recordGreen(worktreeTree());
    console.log('gate: no code changed since a tree the gate passed (npm run check:full runs everything)');
    console.log('gate: green');
    return;
  }
  // The tree as it is now: what the stages below prove. A file edited while they run is not in it.
  const tree = worktreeTree();
  // The e2e stage: the specs that changed, or all when what they stand on changed (ADR-87).
  let e2e: E2ePlan = { mode: 'full', specs: [], why: '' };
  if (stages.includes('e2e') && !process.env['FULL']) {
    e2e = planE2e(files);
    e2e.specs = e2e.specs.filter((f) => existsSync(path.join(ROOT, f)));
    if (e2e.mode === 'changed' && e2e.specs.length === 0) e2e.mode = 'none';
    if (e2e.mode === 'none') stages.splice(stages.indexOf('e2e'), 1);
  }
  // The unit stage: the tests related to what changed, or all when what they stand on changed (ADR-280).
  const unit: UnitPlan = process.env['FULL'] ? { mode: 'full', files: [], why: '' } : planUnit(files, onDisk);
  const unitWhy = unit.why !== '' && stages.includes('test');
  if (stages.includes('test') && unit.mode === 'none') stages.splice(stages.indexOf('test'), 1);
  const skipped = ALL_STAGES.filter((s) => !stages.includes(s));
  console.log(`gate: ${stages.join(' → ')}${skipped.length > 0 ? `   (skipped: ${skipped.join(', ')}; npm run check:full runs everything)` : ''}`);
  if (unitWhy) console.log(`gate: unit ${unit.mode === 'full' ? 'in full' : unit.mode === 'related' ? `the tests related to ${unit.files.length} file(s)` : 'left out'}: ${unit.why}`);
  if (e2e.why !== '') console.log(`gate: e2e ${e2e.mode === 'full' ? 'in full' : e2e.mode === 'changed' ? `of ${e2e.specs.length} spec file(s)` : 'left out'}: ${e2e.why}`);
  if (stages.includes('test:sweep')) console.log(`gate: sweep ${sweep === 'full' ? 'in full' : `the pin alone (${PIN_TEST}); every sweep test in npm run check:full`}`);
  for (const stage of stages) {
    if (stage === 'test') {
      const red = unitRedTwice(unit.mode === 'related' ? unit.files : undefined, {}, process.env['FULL'] ? [] : ALONE);
      if (red.length === 0) continue;
      console.error(`gate: red in the ${unit.mode} run and again alone:\n  ${red.join('\n  ')}`);
      console.error('gate: FAILED at test');
      process.exitCode = 1;
      return;
    }
    if (stage === 'e2e') {
      const { known, unknown } = splitKnown(e2eRedTwice(e2eRuns(e2e.mode === 'changed' ? e2e.specs : [])), knownRed());
      for (const t of known) console.log(`gate: known red (${KNOWN}): ${t}`);
      if (unknown.length === 0) continue;
      console.error(`gate: red in the e2e run and again alone, not on ${KNOWN}:\n  ${unknown.join('\n  ')}`);
      console.error('gate: FAILED at e2e');
      process.exitCode = 1;
      return;
    }
    const command =
      stage === 'test:sweep' && sweep === 'pin'
          ? `npx vitest run --config vitest.sweep.config.ts ${PIN_TEST}`
          : `npm run ${stage}`;
    const r = spawnSync(command, { cwd: ROOT, stdio: 'inherit', shell: true });
    if (r.status !== 0) {
      console.error(`gate: FAILED at ${stage}`);
      process.exitCode = r.status ?? 1;
      return;
    }
  }
  recordGreen(tree);
  console.log('gate: green');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
