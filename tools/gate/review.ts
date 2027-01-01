/**
 * `npm run check:review`: the phase review's full run (ADR-297, the user's decision), every stage
 * of `npm run check:full` on its own, recorded so that the commit that ticks the review need not
 * run it again.
 *
 * Each step runs whatever the one before it did: a red stage does not stop the run. The browser
 * suite runs as one step on the GPU (ADR-1029: 9 minutes), in chunks of `E2E_CHUNK` spec files on
 * SwiftShader (about 40 minutes a chunk), and the perf spec on its own project. A unit,
 * sweep or browser test that fails is run again alone once (ROADMAP R505: a browser test by itself, one worker; a
 * unit or sweep test with those before it in its file, `unitPick`); red is what fails both times. A file whose worker was lost and a browser test that did not run are red in
 * their run as a failed test is (ROADMAP R230, ADR-1159: `vitestRed`, `playwrightRed`, `again`), and
 * so is the file of an error vitest caught outside the tests (ROADMAP R231, ADR-1160: `errorRed`).
 * Each step's result is written to `.cache/gate/review.json` under the key of what the step reads
 * as soon as it is done, so a run cut off goes on where it stopped (`npm run check:review` again).
 *
 * The code key (`codeTree`) is the tree a commit of the working tree would have without the
 * documents (Markdown, `docs/`), `critic/` and the list of known reds: a commit that changes only
 * those is proved by the record. A step's key (`stepKeys`; ROADMAP R402, ADR-1324) is that tree
 * without what the step cannot read: the unit tests' has no browser spec, the sweep's neither
 * those nor the unit tests, a browser spec's neither of the others' tests nor any spec but itself.
 * A step whose key is that of its last green run is not run again, and says so: a change of one
 * spec runs the plain stages, the unit tests that read the specs and that spec. A red result is
 * written and never taken: the step runs again. The verdict (`judge`) is taken against the list of known reds
 * as it is when it is read (`tools/gate/knownRed.json`, the failures of BLOCKERS that are this
 * machine's and not the code's): green when every step is done and every red test is on it.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { onPerformanceCores } from './cores';
import { CLOCK, CLOCK_SPECS, GPU, SUITE, suiteOf } from './render';
import { type Copy, copyIndex } from './scratch';
import { ERRORS_ENV, type RunError } from './vitestErrors';

const ROOT = path.resolve(import.meta.dirname, '../..');
const DIR = path.join(ROOT, '.cache/gate');
export const RECORD = path.join(DIR, 'review.json');
export const KNOWN = 'tools/gate/knownRed.json';
/** Spec files a chunk of the browser suite runs on SwiftShader (about 40 minutes there); on the GPU the suite is one step. */
export const E2E_CHUNK = 20;

export interface StepRecord {
  /** The tests red twice, or `stage:<step>` for a step that failed with no test to name. */
  red: string[];
  at: string;
}

export interface ReviewRecord {
  key: string;
  steps: string[];
  done: Record<string, StepRecord>;
}

export interface Verdict {
  green: boolean;
  missing: string[];
  /** Red tests not on the list of known reds. */
  unknown: string[];
  known: string[];
}

/** The step of the unit tests that read the browser specs (`SPEC_READERS`). */
export const SPEC_READERS_STEP = 'test:specs';
/**
 * The unit tests that read the browser specs from the disk: the gate's own. The unit step's key has no spec in it, so
 * a change of a spec runs these alone (`gateReview.test.ts` reads every unit test for a mention of the specs' folder
 * and has it here).
 */
export const SPEC_READERS = ['tests/unit/gate.test.ts', 'tests/unit/gateReview.test.ts'];

/** The steps of a run: the plain stages, the unit and sweep tests, the browser suite (on SwiftShader a chunk of specs each), the perf spec. */
export function reviewSteps(specs: number, gpu = GPU): string[] {
  const e2e = gpu ? ['e2e'] : Array.from({ length: Math.ceil(specs / E2E_CHUNK) }, (_, i) => `e2e:${i + 1}`);
  return ['typecheck', 'lint', 'build', 'test', SPEC_READERS_STEP, 'test:sweep', ...e2e, 'e2e:perf'];
}

/** The verdict of `record` against the known reds `known` (ids of tests). */
export function judge(record: ReviewRecord, known: readonly string[]): Verdict {
  const missing = record.steps.filter((s) => !(s in record.done));
  const red = record.steps.flatMap((s) => record.done[s]?.red ?? []);
  const list = new Set(known);
  const unknown = red.filter((t) => !list.has(t));
  return { green: missing.length === 0 && unknown.length === 0, missing, unknown, known: red.filter((t) => list.has(t)) };
}

/** Whether a file is left out of the code key: a document, the critic's output, the list of known reds. */
export function outOfKey(file: string): boolean {
  return file.endsWith('.md') || file.startsWith('docs/') || file.startsWith('critic/') || file === KNOWN;
}

/**
 * A file red as a whole, with no test of it to name: its id is `<file> › (the file)`. It failed to load or a hook
 * threw (PLAN 5.8p), or its worker was lost (ROADMAP R230).
 */
export const FILE_RED = '(the file)';

/**
 * The ids of the tests red in a vitest JSON report: `<file> › <full name>`; a file red as a whole, `<file> › (the
 * file)`: one that failed with no failed test, and one whose worker was lost (ROADMAP R230, ADR-1159).
 *
 * A lost file: its worker went (out of memory, killed) before its tests were done. vitest tells of it as an error of
 * the run, apart from every file, and its report calls the file 'passed': its tests 'pending' when the worker went in
 * a test or a hook (a test that failed before that is named beside), or with no test at all when it went as the file
 * loaded, or before that in the suite's setup file. Neither is a file as it stands after a run: a test left out on
 * purpose is 'skipped' or 'todo', and a file with no test in it is 'failed' by vitest. Read on vitest 5.0.3; `gateReview.test.ts` runs a fixture that loses its
 * worker, so a vitest that tells it another way turns that test red.
 */
export function vitestRed(report: { testResults?: { name: string; status?: string; assertionResults?: { fullName: string; status: string }[] }[] }): string[] {
  const out: string[] = [];
  for (const f of report.testResults ?? []) {
    const file = path.relative(ROOT, f.name).split(path.sep).join('/');
    const tests = f.assertionResults ?? [];
    const before = out.length;
    for (const a of tests) if (a.status === 'failed') out.push(`${file} › ${a.fullName}`);
    const lost = tests.length === 0 || tests.some((a) => a.status === 'pending');
    if (lost || (out.length === before && f.status === 'failed')) out.push(`${file} › ${FILE_RED}`);
  }
  return out;
}

/** The files the pool's error of a lost worker names, in its last words: "… while running test file(s) <a>, <b>". */
const LOST_WORKER = / while running test files? (.+)$/;

/**
 * The red ids of the errors vitest caught outside the tests of a run (ROADMAP R231, ADR-1160), as the gate's reporter
 * wrote them (`vitestErrors.ts`): a rejection nothing handled, an exception out of a timer, a worker lost. vitest
 * fails the run for each and its JSON report has no trace of them: the tests of the file pass.
 *
 * An error is red as its file is, as a whole (`FILE_RED`): the file whose worker it came from, where vitest names it,
 * or the file a lost worker was running, by the pool's own words (the file `vitestRed` reads from the report's
 * shape: one id for the two). Run again alone, that file is to be
 * clean (`again`). An error with no file to its name is the run's own (`stage:<stage>`), and no run alone clears it: a
 * rejection with a value that is no Error; a worker that went as it started, whose file is in no report at all. Read
 * on vitest 5.0.3, and held by fixtures run for real in `gateReview.test.ts`: a lost worker told another way turns
 * R230's fixture red by its run.
 */
export function errorRed(errors: readonly RunError[], stage: string): string[] {
  const out: string[] = [];
  const add = (id: string): void => {
    if (!out.includes(id)) out.push(id);
  };
  for (const e of errors) {
    const files = e.path !== undefined ? [e.path] : (LOST_WORKER.exec(e.cause ?? '') ?? LOST_WORKER.exec(e.message ?? ''))?.[1]?.split(', ') ?? [];
    if (files.length === 0) add(`stage:${stage}`);
    for (const f of files) add(`${path.relative(ROOT, f).split(path.sep).join('/')} › ${FILE_RED}`);
  }
  return out;
}

interface PwSuite {
  title: string;
  file?: string;
  suites?: PwSuite[];
  specs?: { title: string; ok: boolean; file: string; tests?: PwTest[] }[];
}

/** A spec's test in one project, as the JSON report has it: its outcome, and what it was to be. */
interface PwTest {
  status?: string;
  expectedStatus?: string;
}

/** The folder of the browser specs: what the id of a spec's file starts with. */
export const E2E_DIR = 'tests/e2e';

/**
 * A test that did not run (ROADMAP R230): its worker went as it loaded the file, or the run stopped before it. The
 * report calls it 'skipped', as a test left out on purpose (`test.skip`, `test.fixme`, in a declaration, a body or a
 * hook), and `ok`; what tells them apart is what the test was to be, 'skipped' only for the one left out on purpose.
 * Read on Playwright 1.63, and held by a fixture's run as `vitestRed`'s reading is.
 */
const notRun = (t: PwTest): boolean => t.status === 'skipped' && t.expectedStatus !== 'skipped';

/**
 * The ids of the tests red in a Playwright JSON report: `tests/e2e/<file> › <describe › … › title>`, a test that
 * failed and one that did not run (`notRun`); an error of the run outside every test (a spec that fails to load),
 * `tests/e2e/<file> › (the file)` where it names its file, else `stage:playwright` (PLAN 5.8p). `dir`: the folder
 * of the specs, for a run of a fixture's.
 */
export function playwrightRed(report: { suites?: PwSuite[]; errors?: { location?: { file?: string } }[] }, dir = E2E_DIR): string[] {
  const out: string[] = [];
  const walk = (s: PwSuite, titles: string[]): void => {
    for (const spec of s.specs ?? []) if (!spec.ok || (spec.tests ?? []).some(notRun)) out.push(`${dir}/${spec.file} › ${[...titles, spec.title].join(' › ')}`);
    for (const c of s.suites ?? []) walk(c, [...titles, c.title]);
  };
  // A file's suite is titled by its path: not a title of the test.
  for (const f of report.suites ?? []) walk(f, []);
  for (const e of report.errors ?? []) {
    const at = e.location?.file;
    const id = at ? `${path.relative(ROOT, path.resolve(ROOT, dir, at)).split(path.sep).join('/')} › ${FILE_RED}` : 'stage:playwright';
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/** A run's red ids, with one for the run itself where it failed and named no red (PLAN 5.8p: a non-zero exit is red). */
export function runRed(red: string[], ok: boolean, stage: string): string[] {
  return ok || red.length > 0 ? red : [`stage:${stage}`];
}

/** What a run of tests told: its red ids, and its tests that ran, passed or failed, in their files' order. */
export interface Ran {
  red: string[];
  ran: string[];
}

/** The tests of a vitest JSON report that ran, in their files' order: `<file> › <full name>`. */
export function vitestRan(report: Parameters<typeof vitestRed>[0]): string[] {
  return (report.testResults ?? []).flatMap((f) => {
    const file = path.relative(ROOT, f.name).split(path.sep).join('/');
    return (f.assertionResults ?? []).filter((a) => a.status === 'passed' || a.status === 'failed').map((a) => `${file} › ${a.fullName}`);
  });
}

/** The tests of a Playwright JSON report that ran in a project at least: the ids as `playwrightRed` makes them. */
export function playwrightRan(report: { suites?: PwSuite[] }, dir = E2E_DIR): string[] {
  const out: string[] = [];
  const walk = (s: PwSuite, titles: string[]): void => {
    for (const spec of s.specs ?? []) if ((spec.tests ?? []).some((t) => t.status !== 'skipped')) out.push(`${dir}/${spec.file} › ${[...titles, spec.title].join(' › ')}`);
    for (const c of s.suites ?? []) walk(c, [...titles, c.title]);
  };
  for (const f of report.suites ?? []) walk(f, []);
  return out;
}

/** A command line is 32,767 characters at most on Windows: a pattern of names over this is not made. */
const PATTERN_MOST = 24_000;

/** What a second run of a unit file runs: its tests' ids, and their names as vitest's `--testNamePattern` takes them. */
export interface UnitPick {
  tests: string[];
  names: string;
}

/**
 * What a second run of the red tests `mine` of a file runs
 * (ROADMAP R505): the tests of the first run up to the last red one (`ran`, in the file's order), or null for the
 * whole file: nothing comes after it, the first run does not know it, or the names are too long for a command line.
 *
 * Those before it are run too: a file's tests are one worker's, in their order, and a fifth of the unit files keep
 * something between them. (vitest matches a group's name and its test's with ` > ` between them, and reports them with a
 * space.) By itself a test could miss what one before it makes, or pass where one before it spoils it.
 */
export function unitPick(mine: readonly string[], ran: readonly string[]): UnitPick | null {
  const file = fileOf(mine[0]!);
  const tests = ran.filter((t) => fileOf(t) === file);
  if (mine.some((t) => !tests.includes(t))) return null;
  const last = Math.max(...mine.map((t) => tests.lastIndexOf(t)));
  if (last === tests.length - 1) return null;
  const picked = tests.slice(0, last + 1);
  const names = picked.map((t) => t.slice(file.length + 3).replace(/[\\^$.*+?()[\]{}|]/g, '\\$&').replaceAll(' ', '(?: >)? '));
  const pattern = `^(?:${[...new Set(names)].join('|')})$`;
  return pattern.length > PATTERN_MOST ? null : { tests: picked, names: pattern };
}

/**
 * The lines of Playwright's `--test-list` for the red tests `mine`, from the specs' folder `dir` (ROADMAP R505). Each by
 * itself: the suite is `fullyParallel`, so a browser test may stand on none before it (`gateReview.test.ts` holds the
 * specs to it).
 */
export function browserPick(mine: readonly string[], dir = E2E_DIR): string {
  return mine.map((t) => t.slice(dir.length + 1)).join('\n') + '\n';
}

/**
 * A second run of a file's red tests: of the pick alone where there is one, and of the whole file where there is none, or
 * where a test it was to run (`picked`: the red ones and any before them) did not (a name the runner reads another way:
 * a run of nothing passes, and one without the test that spoils the red one clears it).
 */
export function second(picked: readonly string[], pick: (() => Ran | null) | null, whole: () => Ran | null): string[] | null {
  if (pick === null) return whole()?.red ?? null;
  const r = pick();
  if (r === null) return null;
  // A run red as a whole, or the file in it, has answered: it clears nothing (`again`).
  const answered = r.red.some((t) => t.startsWith('stage:') || t.endsWith(` › ${FILE_RED}`)) || picked.every((t) => r.ran.includes(t) || r.red.includes(t));
  return answered ? r.red : (whole()?.red ?? null);
}

/** The file of a test id. */
const fileOf = (id: string): string => id.split(' › ')[0]!;

const git = (args: string[], env?: NodeJS.ProcessEnv, cwd = ROOT): string | null => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: env ?? process.env });
  return r.status === 0 && !r.error ? r.stdout.trim() : null;
};

/**
 * What a step cannot read, as git takes paths, beyond what is out of every key (ROADMAP R402, ADR-1324):
 * - the unit tests read no browser spec but the gate's own tests, which have a step to themselves (`SPEC_READERS`);
 * - the sweep's tests import the sim and the helpers, no unit test and no spec;
 * - a browser spec reads the game as built, the helpers beside it and the unit tests' shared figures
 *   (`tests/unit/dmath-golden.*`), no test of the others and no spec but itself.
 */
export const OUT_OF_STEP = {
  unit: ['tests/e2e'],
  sweep: ['tests/e2e', 'tests/unit'],
  e2e: ['tests/e2e/*.spec.ts', 'tests/unit/*.test.ts', 'tests/sweep'],
} as const;

/** The keys of what each step reads. */
export interface Keys {
  /** The code key: typecheck, lint, build, and the unit tests that read the specs. */
  full: string;
  unit: string;
  sweep: string;
  /** What every browser spec reads but its own file. */
  e2e: string;
  /** A browser spec's: `e2e` and its file's hash. The perf specs are not among them. */
  specs: Record<string, string>;
  /** The perf specs' step: `e2e` and their files' hashes. */
  perf: string;
}

/** The scratch index of the working tree at `root` without what is out of every key, or null when git cannot tell. */
function scratchIndex(root: string, copy?: Copy): { index: string; env: NodeJS.ProcessEnv } | null {
  const dir = path.join(root, '.cache/gate');
  mkdirSync(dir, { recursive: true });
  const index = path.join(dir, 'index-review');
  const real = git(['rev-parse', '--git-path', 'index'], undefined, root);
  try {
    // From the real index, so files that did not change are not hashed again.
    if (real === null) throw new Error();
    copyIndex(path.resolve(root, real), index, copy);
  } catch {
    rmSync(index, { force: true });
  }
  const env = { ...process.env, GIT_INDEX_FILE: index };
  if (git(['add', '-A', '--', '.', ':!critic'], env, root) === null) return null;
  // Out of the key: the documents, the critic's files (tracked ones are in the index copied: PLAN
  // 5.8q) and the list of known reds (`git rm` from the scratch index alone).
  if (git(['rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', '*.md', 'docs', 'critic', KNOWN], env, root) === null) return null;
  return { index, env };
}

/** The code key of the working tree of the repository at `root` (see the head of the file), or null when git cannot tell. `copy`: how the index is copied, for a test. */
export function codeTree(root = ROOT, copy?: Copy): string | null {
  const at = scratchIndex(root, copy);
  return at === null ? null : git(['write-tree'], at.env, root);
}

/** The keys of the steps for the working tree of the repository at `root`, or null when git cannot tell. */
export function stepKeys(root = ROOT): Keys | null {
  const at = scratchIndex(root);
  if (at === null) return null;
  const full = git(['write-tree'], at.env, root);
  // The specs' files by their hashes, before any is taken out.
  const listed = git(['ls-files', '-s', '--', E2E_DIR], at.env, root);
  if (full === null || listed === null) return null;
  const without = (paths: readonly string[]): string | null => {
    const index = `${at.index}-step`;
    try {
      copyFileSync(at.index, index);
      const env = { ...process.env, GIT_INDEX_FILE: index };
      if (git(['rm', '-r', '-q', '--cached', '--ignore-unmatch', '--', ...paths], env, root) === null) return null;
      return git(['write-tree'], env, root);
    } finally {
      rmSync(index, { force: true });
    }
  };
  const unit = without(OUT_OF_STEP.unit);
  const sweep = without(OUT_OF_STEP.sweep);
  const e2e = without(OUT_OF_STEP.e2e);
  if (unit === null || sweep === null || e2e === null) return null;
  const specs: Record<string, string> = {};
  const perf: string[] = [];
  for (const line of listed.split('\n')) {
    // "<mode> <hash> <stage>\t<path>"
    const m = /^\d+ ([0-9a-f]+) \d+\t(.+)$/.exec(line);
    if (!m || !/^tests\/e2e\/[^/]+\.spec\.ts$/.test(m[2]!)) continue;
    if (m[2]!.endsWith('.perf.spec.ts')) perf.push(m[1]!);
    else specs[m[2]!] = `${e2e}:${m[1]!}`;
  }
  return { full, unit, sweep, e2e, specs, perf: [e2e, ...perf].join(':') };
}

/** The key of a step that is no browser spec's: what it reads. The browser suite's steps go by their specs' keys. */
export function keyOf(step: string, keys: Keys): string {
  if (step === 'test') return keys.unit;
  if (step === 'test:sweep') return keys.sweep;
  if (step === 'e2e:perf') return keys.perf;
  return keys.full;
}

/** What was run, by step and by browser spec (its file), each under the key it ran at. */
export interface Store {
  v: 2;
  done: Record<string, StepRecord & { key: string }>;
}

/** The result of `name` to take in place of a run: one at this key, and green. A red one is never taken (ROADMAP R402). */
export function kept(store: Store, name: string, key: string): StepRecord | null {
  const r = store.done[name];
  return r !== undefined && r.key === key && r.red.length === 0 ? r : null;
}

/** The browser specs of `specs` to run: those with no green result at their key. */
export function staleSpecs(store: Store, specs: readonly string[], keys: Keys): string[] {
  return specs.filter((f) => keys.specs[f] === undefined || kept(store, f, keys.specs[f]) === null);
}

/** Spec files a run of the browser suite is given by name: a command line is 8,191 characters at most on Windows. */
export const E2E_NAMED = 60;

export function readStore(): Store {
  const r = readJson<Partial<Store>>(RECORD);
  // A record of the old shape (one key for every step) holds nothing to take.
  return r !== null && r.v === 2 && r.done !== undefined ? { v: 2, done: r.done } : { v: 2, done: {} };
}

export function knownRed(): string[] {
  try {
    return (JSON.parse(readFileSync(path.join(ROOT, KNOWN), 'utf8')) as { tests: { id: string }[] }).tests.map((t) => t.id);
  } catch {
    return [];
  }
}

const specFiles = (): string[] =>
  readdirSync(path.join(ROOT, 'tests/e2e'))
    .filter((f) => f.endsWith('.spec.ts') && !f.endsWith('.perf.spec.ts'))
    .sort()
    .map((f) => `tests/e2e/${f}`);

/**
 * Where a stage's runs are made, for a test of the stage itself (ROADMAP R230, `gateReview.test.ts`: a fixture whose
 * worker goes, run by the stage as the gate runs it). The gate's own runs give none of it.
 */
export interface RunAt {
  /** The runner's config as it takes one (`--config <file>`): a fixture's, in place of the repository's. */
  config?: string;
  /** The JSON report's file (a full path), in place of the gate's own under `.cache/gate`. */
  out?: string;
  /** The folder a Playwright report's files are in (the config's `testDir`, from the root), in place of `tests/e2e`. */
  dir?: string;
  /**
   * The runner's output is dropped. A fixture that loses its worker prints "Unhandled Error", and the log of a gate
   * that runs the test would read as if the gate's own run had.
   */
  quiet?: boolean;
}

function run(command: string, env?: NodeJS.ProcessEnv, quiet = false): boolean {
  if (!quiet) console.log(`review: ${command}`);
  return spawnSync(command, { cwd: ROOT, stdio: quiet ? 'ignore' : 'inherit', shell: true, env: { ...process.env, ...env } }).status === 0;
}

/** vitest's own program, for a run given names of tests: they go to it as they are, through no shell. */
const VITEST = 'node_modules/vitest/vitest.mjs';

/**
 * `command` (`npx vitest …`: words with no space in them) with `names` for its `--testNamePattern`: a test's name holds what a shell reads as its
 * own (quotes, `%`, `|`), so it goes through none.
 */
function runNamed(command: string, names: string, env: NodeJS.ProcessEnv, quiet = false): boolean {
  if (!quiet) console.log(`review: ${command} --testNamePattern=${names.length > 300 ? `${names.slice(0, 300)}…` : names}`);
  const args = command.trim().split(/\s+/).slice(2);
  return spawnSync(process.execPath, [VITEST, ...args, `--testNamePattern=${names}`], { cwd: ROOT, stdio: quiet ? 'ignore' : 'inherit', env: { ...process.env, ...env } }).status === 0;
}

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

/** The gate's reporter, as vitest takes one from the root: the errors of a run outside its tests (`vitestErrors.ts`). */
const ERRORS_REPORTER = './tools/gate/vitestErrors.ts';

/**
 * The command of a vitest run with a JSON report to `out`, and the gate's reporter beside vitest's two: `verb` is
 * `run`, or `related --run` (ADR-427).
 */
export function vitestCommand(verb: string, config: string, out: string, files: string[]): string {
  return `npx vitest ${verb} ${config} --reporter=default --reporter=json --outputFile=${out} --reporter=${ERRORS_REPORTER} ${files.join(' ')}`;
}

/**
 * A vitest run (`config` '' for the unit tests) of `files` (all when empty): its red ids, the tests' and those of the
 * errors outside them, or null when it wrote no report, or none of its errors. `names`: the tests of it to run
 * (`unitPick`), all when null.
 */
function vitest(config: string, files: string[], stage: string, verb = 'run', at: RunAt = {}, names: string | null = null): Ran | null {
  const out = at.out ?? path.join(DIR, 'vitest.json');
  // The errors' file is named for each run, beside its report: a run inside another (a fixture's, from a test of the
  // gate's own run) must not write to the file of the one about it.
  const errors = out.replace(/\.json$/, '') + '.errors.json';
  mkdirSync(path.dirname(out), { recursive: true });
  rmSync(out, { force: true });
  rmSync(errors, { force: true });
  const command = vitestCommand(verb, at.config === undefined ? config : `${config} ${at.config}`.trim(), out, files);
  const ok = names === null ? run(command, { [ERRORS_ENV]: errors }, at.quiet) : runNamed(command, names, { [ERRORS_ENV]: errors }, at.quiet);
  const r = readJson<Parameters<typeof vitestRed>[0]>(out);
  const e = readJson<RunError[]>(errors);
  // A lost file is told twice, by the report's shape and by the pool's error: one id.
  return r === null || e === null ? null : { red: runRed([...new Set([...vitestRed(r), ...errorRed(e, stage)])], ok, stage), ran: vitestRan(r) };
}

/** `again` for vitest: each file of `first`'s reds by its red tests and those before them, or whole (`second`). */
function vitestAgain(first: Ran, config: string, stage: string, at: RunAt = {}): string[] {
  return again(first.red, (f, mine) => {
    const pick = mine === null ? null : unitPick(mine, first.ran);
    return second(pick?.tests ?? [], pick === null ? null : () => vitest(config, [f], stage, 'run', at, pick.names), () => vitest(config, [f], stage, 'run', at));
  });
}

/** A Playwright run: its red ids and the tests that ran, or null when it wrote no report. */
function playwright(args: string, stage: string, at: RunAt = {}): Ran | null {
  const out = at.out ?? path.join(DIR, 'playwright.json');
  mkdirSync(path.dirname(out), { recursive: true });
  rmSync(out, { force: true });
  // On the performance cores where the machine has both kinds (R328, `cores.ts`); the command is the same.
  const ok = onPerformanceCores(() => run(`npx playwright test ${at.config === undefined ? '' : `${at.config} `}${args} --reporter=line,json`, { PLAYWRIGHT_JSON_OUTPUT_NAME: out }, at.quiet));
  const r = readJson<Parameters<typeof playwrightRed>[0]>(out);
  return r === null ? null : { red: runRed(playwrightRed(r, at.dir), ok, stage), ran: playwrightRan(r, at.dir) };
}

/** `again` for the browser: each file of `first`'s reds by its red tests alone, or whole (`second`), one worker. */
function playwrightAgain(first: Ran, stage: string, at: RunAt = {}): string[] {
  return again(first.red, (f, mine) => {
    const args = `${suiteOf(f)} --workers=1 ${f}`;
    const list = path.join(path.dirname(at.out ?? path.join(DIR, 'x')), 'again.txt');
    const pick = mine === null ? null : (): Ran | null => {
      writeFileSync(list, browserPick(mine, at.dir));
      return playwright(`${args} --test-list=${path.relative(ROOT, list).split(path.sep).join('/')}`, stage, at);
    };
    return second(mine ?? [], pick, () => playwright(args, stage, at));
  });
}

/**
 * Red twice: the ids of `first` still red when run again alone, a file's at a time: `rerun` is given the file and its
 * red tests, or null for all of the file, where it is red as a whole (ROADMAP R505).
 *
 * A test red in the first run is red when the run alone fails it again (ADR-423). Two cases have no such
 * second answer (ROADMAP R230, ADR-1159):
 * - A file red as a whole in the first run (`FILE_RED`: it failed to load, a hook threw, its worker was lost) had no
 *   run of its tests to hold the second against. Alone all of it is to pass: whatever its run alone names red is red.
 * - A run alone that wrote no report, or failed with nothing of the file named (its own `stage:` id), has not passed
 *   the file: what was red of it stays red.
 * - So with a run alone in which the file is red as a whole (ROADMAP R231, ADR-1160): its worker was lost there, it
 *   did not load, or it left an error outside its tests, which the run alone told as its own failure until the gate
 *   read such errors by their file. A test that passed beside that has not cleared its red.
 */
export function again(first: string[], rerun: (file: string, mine: string[] | null) => string[] | null): string[] {
  // A run's own failure is no file's to run again: red as it stands.
  const red: string[] = first.filter((t) => t.startsWith('stage:'));
  for (const file of [...new Set(first.filter((t) => !t.startsWith('stage:')).map(fileOf))]) {
    const mine = first.filter((t) => fileOf(t) === file);
    const whole = `${file} › ${FILE_RED}`;
    const twice = rerun(file, mine.includes(whole) ? null : mine);
    if (twice === null || twice.some((t) => t.startsWith('stage:'))) red.push(...mine);
    else if (mine.includes(whole)) red.push(...twice);
    else if (twice.includes(whole)) red.push(...mine);
    else red.push(...mine.filter((t) => twice.includes(t)));
  }
  return red;
}

/** The unit tests whose measure is a time the crowd of a parallel run takes from them: the ordinary gate runs them after it (ROADMAP R264). */
export const ALONE = ['tests/unit/snapshot-perf.test.ts'];
/** The vitest config of their run: those files alone. */
const ALONE_CONFIG = '--config tools/gate/alone.config.ts';

/**
 * The unit tests in full, or with `related` those whose imports reach these files (`vitest
 * related`), a test red in that run run again alone (`vitestAgain`): the ids red both times. The
 * ordinary gate's unit stage (ADR-423, ADR-427), as this run's. `at`: for a test of the stage.
 * `alone` (`ALONE`): left out of that run and run after it, once, its red as it stands (ROADMAP R264): of a related
 * run, where the imports reach it.
 */
export function unitRedTwice(related?: string[], at: RunAt = {}, alone: readonly string[] = [], aloneConfig = ALONE_CONFIG): string[] {
  const out = alone.map((f) => `--exclude ${f}`).join(' ');
  const run = (config: string, where: RunAt): Ran | null =>
    related ? vitest(`--passWithNoTests ${config}`.trim(), related, 'test', 'related --run', where) : vitest(config, [], 'test', 'run', where);
  const first = run(out, at);
  const red = first === null ? ['stage:test'] : vitestAgain(first, '', 'test', at);
  if (alone.length === 0) return red;
  // Its own config takes the place of the repository's, and of a fixture's.
  const { config: _, ...where } = at;
  const last = run(aloneConfig, where);
  return [...red, ...(last?.red ?? ['stage:test']).filter((t) => !red.includes(t))];
}

/** A run of the browser suite: a project's specs (its arguments to `npx playwright test`). */
export interface E2eRun {
  project: 'chromium' | 'clock' | 'perf';
  args: string;
}

/**
 * The runs of the ordinary gate's e2e stage for `specs` (all of them when empty): the chromium
 * project, and the perf specs on their own project with no dependencies (ADR-779). Run as one, a
 * red in chromium left perf not run.
 */
export function e2eRuns(specs: readonly string[]): E2eRun[] {
  const perf = specs.filter((f) => f.endsWith('.perf.spec.ts'));
  const rest = specs.filter((f) => !f.endsWith('.perf.spec.ts'));
  const runs: E2eRun[] = [];
  // The specs that judge the clock after the others, two at a time (`CLOCK_SPECS`, ADR-1327).
  const clock = rest.filter((f) => CLOCK_SPECS.includes(f));
  const others = rest.filter((f) => !CLOCK_SPECS.includes(f));
  if (specs.length === 0 || others.length > 0) runs.push({ project: 'chromium', args: [...others, SUITE].join(' ') });
  if (specs.length === 0 || clock.length > 0) runs.push({ project: 'clock', args: [...clock, CLOCK].join(' ') });
  if (specs.length === 0 || perf.length > 0) runs.push({ project: 'perf', args: [...perf, '--project=perf', '--no-deps'].join(' ') });
  return runs;
}

/**
 * The ordinary gate's e2e stage (ADR-779, the user's decision), as this run judges a chunk: each
 * run, a chromium test red in it run again alone (`playwrightAgain`); the ids red both times. A
 * perf test is red once (its timings are the test), as `e2e:perf` here. `at`: for a test of the stage.
 */
export function e2eRedTwice(runs: readonly E2eRun[], at: RunAt = {}): string[] {
  const red: string[] = [];
  for (const r of runs) {
    const stage = r.project === 'perf' ? 'e2e:perf' : 'e2e';
    const first = playwright(r.args, stage, at);
    if (first === null) red.push(`stage:${stage}`);
    else red.push(...(r.project === 'perf' ? first.red : playwrightAgain(first, stage, at)));
  }
  return red;
}

/** The ids of `red` on the list of known reds (`known`) and those not on it. */
export function splitKnown(red: readonly string[], known: readonly string[]): { known: string[]; unknown: string[] } {
  const list = new Set(known);
  return { known: red.filter((t) => list.has(t)), unknown: red.filter((t) => !list.has(t)) };
}

/** A step that is no browser suite's: its red ids. */
function step(name: string): string[] {
  if (['typecheck', 'lint', 'build'].includes(name)) return run(`npm run ${name}`) ? [] : [`stage:${name}`];
  if (name === 'test') return unitRedTwice();
  if (name === SPEC_READERS_STEP) {
    const first = vitest('', [...SPEC_READERS], name);
    return first === null ? [`stage:${name}`] : vitestAgain(first, '', name);
  }
  if (name === 'test:sweep') {
    const config = '--config vitest.sweep.config.ts';
    const first = vitest(config, [], name);
    if (first === null) return [`stage:${name}`];
    return vitestAgain(first, config, name);
  }
  const first = playwright('--project=perf --no-deps', name);
  return first === null ? ['stage:e2e:perf'] : first.red;
}

/** The browser suite for `files` (all of it when `all`): its red ids, a red test run again alone. */
function browser(name: string, files: readonly string[], all: boolean): string[] {
  const red: string[] = [];
  const named = all ? [[] as string[]] : Array.from({ length: Math.ceil(files.length / E2E_NAMED) }, (_, i) => files.slice(i * E2E_NAMED, (i + 1) * E2E_NAMED));
  // Each lot as the gate's own stage runs it: the specs that judge the clock after the others, two at a time.
  for (const lot of named) {
    for (const r of e2eRuns(lot).filter((x) => x.project !== 'perf')) {
      const first = playwright(r.args, name);
      red.push(...(first === null ? [`stage:${name}`] : playwrightAgain(first, name)));
    }
  }
  return [...new Set(red)];
}

function main(): void {
  const keys = stepKeys();
  if (keys === null) {
    console.error('review: git cannot tell the tree');
    process.exitCode = 1;
    return;
  }
  const specs = specFiles();
  const store = readStore();
  const save = (name: string, key: string, red: string[]): void => {
    store.done[name] = { key, red, at: new Date().toISOString() };
    mkdirSync(DIR, { recursive: true });
    writeFileSync(RECORD, JSON.stringify(store, null, 1));
  };
  const record: ReviewRecord = { key: keys.full, steps: reviewSteps(specs.length), done: {} };
  /** The unit step's reds of this run, where it ran: the readers of the specs ran in it. */
  let unitRan: string[] | null = null;
  for (const name of record.steps) {
    const suite = name === 'e2e' || /^e2e:\d+$/.test(name);
    if (!suite) {
      const key = keyOf(name, keys);
      const old = kept(store, name, key);
      if (old !== null) {
        console.log(`review: ${name} not run: what it reads is as at its green run of ${old.at}`);
        record.done[name] = old;
        continue;
      }
      const ran: string[] | null = unitRan;
      const red: string[] = name === SPEC_READERS_STEP && ran !== null ? ran.filter((t) => t.startsWith('stage:') || SPEC_READERS.includes(fileOf(t))) : step(name);
      const after = stepKeys();
      if (after === null || keyOf(name, after) !== key) {
        console.error('review: the code changed during the run; nothing recorded for this step');
        process.exitCode = 1;
        return;
      }
      if (name === 'test') unitRan = red;
      save(name, key, red);
      record.done[name] = store.done[name]!;
      continue;
    }
    const i = Number(name.slice(4)) - 1;
    const mine = name === 'e2e' ? specs : specs.slice(i * E2E_CHUNK, (i + 1) * E2E_CHUNK);
    const stale = staleSpecs(store, mine, keys);
    if (stale.length < mine.length) console.log(`review: ${name}: ${mine.length - stale.length} of ${mine.length} spec files not run: each as at its green run`);
    if (stale.length === 0) {
      record.done[name] = { red: [], at: new Date().toISOString() };
      continue;
    }
    const red = browser(name, stale, name === 'e2e' && stale.length === specs.length);
    const after = stepKeys();
    if (after === null || after.e2e !== keys.e2e) {
      console.error('review: the code changed during the run; nothing recorded for this step');
      process.exitCode = 1;
      return;
    }
    // A run that failed as a whole has passed no spec. A spec changed during the run is not recorded.
    const whole = red.some((t) => t.startsWith('stage:'));
    if (!whole) for (const f of stale) if (keys.specs[f] !== undefined && after.specs[f] === keys.specs[f]) save(f, keys.specs[f], red.filter((t) => fileOf(t) === f));
    record.done[name] = { red, at: new Date().toISOString() };
  }
  const v = judge(record, knownRed());
  for (const t of v.known) console.log(`review: known red: ${t}`);
  for (const t of v.unknown) console.log(`review: RED, not on ${KNOWN}: ${t}`);
  console.log(`review: ${v.green ? 'green' : 'RED'} (${v.known.length} known red, ${v.unknown.length} not known)`);
  if (!v.green) process.exitCode = 1;
}

if (process.argv[1] && existsSync(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
