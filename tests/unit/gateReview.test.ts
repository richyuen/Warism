import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { worktreeTree } from '../../tools/gate/check';
import { SUITE } from '../../tools/gate/render';
import { again, ALONE, browserPick, codeTree, kept, keyOf, SPEC_READERS, staleSpecs, stepKeys, type Keys, type Store, E2E_CHUNK, e2eRedTwice, errorRed, FILE_RED, judge, KNOWN, outOfKey, playwrightRed, reviewSteps, runRed, second, unitPick, unitRedTwice, vitestCommand, vitestRed, type ReviewRecord, type RunAt } from '../../tools/gate/review';

// ADR-297 (the user's decision): the phase review's full run is recorded by `npm run check:review`
// under a code key, and judged against a list of known reds, so that the commit that ticks the
// review (documents alone) does not run it again.

const ROOT = path.resolve(import.meta.dirname, '../..');

/**
 * A folder of a fixture's files under `.cache/gate` (in the repository, where its files find `vitest` and
 * `@playwright/test`; ignored by git, and outside what the suites take for tests), gone after `body`. `rel`: from the root.
 */
function withFixture<T>(files: Record<string, string[]>, body: (dir: string, rel: string) => T): T {
  mkdirSync(path.join(ROOT, '.cache/gate'), { recursive: true });
  const dir = mkdtempSync(path.join(ROOT, '.cache/gate/fixture-'));
  const rel = path.relative(ROOT, dir).split(path.sep).join('/');
  try {
    for (const [file, lines] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
      writeFileSync(path.join(dir, file), lines.join('\n').replaceAll('<rel>', rel) + '\n');
    }
    return body(dir, rel);
  } finally {
    // A killed worker may hold its files a moment longer (Windows).
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

/** A fixture file's first lines: whether this is the first run of it (it leaves a mark beside itself, and another when it is run again). */
const FIRST_RUN = ["const mark = import.meta.filename + '.ran';", 'const first = !existsSync(mark);', "writeFileSync(first ? mark : mark + '.again', '');"];
/** The fixture's worker goes, as one out of memory or killed does: at once, with nothing said. */
const WORKER_GOES = "process.kill(process.pid, 'SIGKILL');";
/** A fixture of unit tests: its config, and a test red by its name in the first run and green alone, as a timing test under the load of the run: the red the gate has a name for. */
const UNIT_FIXTURE = {
  'vitest.config.ts': ["import { defineConfig } from 'vitest/config';", '', "export default defineConfig({ test: { include: ['<rel>/unit/*.test.ts'], exclude: ['**/node_modules/**'], environment: 'node' } });"],
  'unit/red.test.ts': ["import { existsSync, writeFileSync } from 'node:fs';", "import { expect, it } from 'vitest';", ...FIRST_RUN, "it('red in the first run, green alone', () => {", '  expect(first).toBe(false);', '});'],
};
/**
 * The gate's unit stage run on a fixture's files: its red ids (from the fixture's folder), and the files it ran again
 * alone, of those that leave their mark (`FIRST_RUN`): the files red in the first run.
 */
const unitStage = (files: Record<string, string[]>): { red: string[]; again: string[] } =>
  withFixture(files, (dir, rel) => {
    const at: RunAt = { config: `--config ${rel}/vitest.config.ts`, out: path.join(dir, 'report.json'), quiet: true };
    const red = unitRedTwice(undefined, at).map((t) => t.replace(`${rel}/`, '')).sort();
    const again = readdirSync(path.join(dir, 'unit')).filter((f) => f.endsWith('.ran.again')).map((f) => f.replace('.ran.again', '')).sort();
    return { red, again };
  });

const record = (done: Record<string, string[]>, steps = ['lint', 'test', 'e2e:1']): ReviewRecord => ({
  key: 'k',
  steps,
  done: Object.fromEntries(Object.entries(done).map(([s, red]) => [s, { red, at: '' }])),
});

describe('npm run check:review (ADR-297)', () => {
  it('steps: the plain stages, the unit and sweep tests, a step a chunk of specs, the perf spec', () => {
    // On SwiftShader in chunks; on the GPU the browser suite is one step (ADR-1029).
    expect(reviewSteps(2 * E2E_CHUNK + 1, false)).toEqual(['typecheck', 'lint', 'build', 'test', 'test:specs', 'test:sweep', 'e2e:1', 'e2e:2', 'e2e:3', 'e2e:perf']);
    expect(reviewSteps(E2E_CHUNK, false)).toContain('e2e:1');
    expect(reviewSteps(E2E_CHUNK, false)).not.toContain('e2e:2');
    expect(reviewSteps(2 * E2E_CHUNK + 1, true)).toEqual(['typecheck', 'lint', 'build', 'test', 'test:specs', 'test:sweep', 'e2e', 'e2e:perf']);
  });

  it('green: every step done and every red test known; a step not done or a red not known is not', () => {
    expect(judge(record({ lint: [], test: ['a › t'], 'e2e:1': [] }), ['a › t']).green).toBe(true);
    const unfinished = judge(record({ lint: [], test: [] }), []);
    expect(unfinished.green).toBe(false);
    expect(unfinished.missing).toEqual(['e2e:1']);
    const unknown = judge(record({ lint: ['stage:lint'], test: ['a › t', 'b › u'], 'e2e:1': [] }), ['a › t']);
    expect(unknown.green).toBe(false);
    expect(unknown.unknown).toEqual(['stage:lint', 'b › u']);
    expect(unknown.known).toEqual(['a › t']);
  });

  it('the code key leaves out the documents, the critic and the list of known reds, and nothing else', () => {
    for (const f of ['PLAN.md', 'PROGRESS.md', 'docs/PARITY.md', 'docs/evidence/4.7/a.png', 'critic/CRITIC_REPORT.json', KNOWN]) expect(outOfKey(f), f).toBe(true);
    for (const f of ['src/sim/sim.ts', 'tests/unit/gate.test.ts', 'tools/gate/review.ts', 'data/terrain.json', 'package.json']) expect(outOfKey(f), f).toBe(false);
  });

  it('red twice: a test red in the first run is red only when its file run alone fails it again (ADR-423)', () => {
    const first = ['tests/unit/a.test.ts › slow', 'tests/unit/a.test.ts › broken', 'tests/unit/b.test.ts › flaky', 'stage:test'];
    const files: string[] = [];
    const red = again(first, (f) => {
      files.push(f);
      return f === 'tests/unit/a.test.ts' ? ['tests/unit/a.test.ts › broken'] : [];
    });
    expect(files).toEqual(['tests/unit/a.test.ts', 'tests/unit/b.test.ts']);
    expect(red).toEqual(['stage:test', 'tests/unit/a.test.ts › broken']);
    // A file whose run alone wrote no report: its tests stay red.
    expect(again(['tests/unit/c.test.ts › x'], () => null)).toEqual(['tests/unit/c.test.ts › x']);
  });

  it('the related run is the related tests with a report, and a red file of it is run again alone (ADR-427)', () => {
    // With the gate's own reporter beside vitest's two: the errors outside the tests (R231).
    expect(vitestCommand('related --run', '--passWithNoTests', 'r.json', ['src/a.ts', 'src/b.ts'])).toBe('npx vitest related --run --passWithNoTests --reporter=default --reporter=json --outputFile=r.json --reporter=./tools/gate/vitestErrors.ts src/a.ts src/b.ts');
    expect(vitestCommand('run', '', 'r.json', ['tests/unit/a.test.ts'])).toBe('npx vitest run  --reporter=default --reporter=json --outputFile=r.json --reporter=./tools/gate/vitestErrors.ts tests/unit/a.test.ts');
  });

  it('the ids of red tests: a vitest report by file and full name, a Playwright one by file and titles', () => {
    const v = vitestRed({
      testResults: [
        { name: path.join(ROOT, 'tests/unit/a.test.ts'), assertionResults: [{ fullName: 'suite one', status: 'passed' }, { fullName: 'suite two', status: 'failed' }] },
      ],
    });
    expect(v).toEqual(['tests/unit/a.test.ts › suite two']);
    const p = playwrightRed({
      suites: [
        {
          title: 'b.spec.ts',
          file: 'b.spec.ts',
          specs: [{ title: 'top', ok: false, file: 'b.spec.ts' }, { title: 'fine', ok: true, file: 'b.spec.ts' }],
          suites: [{ title: 'group', specs: [{ title: 'inner', ok: false, file: 'b.spec.ts' }] }],
        },
      ],
    });
    expect(p).toEqual(['tests/e2e/b.spec.ts › top', 'tests/e2e/b.spec.ts › group › inner']);
  });

  it('a file red with no test red, a spec that fails to load, a run failed with no red named: each red (PLAN 5.8p)', () => {
    // A unit file that fails to import, or throws in a hook: failed, no failed test.
    const v = vitestRed({
      testResults: [
        { name: path.join(ROOT, 'tests/unit/broken.test.ts'), status: 'failed', assertionResults: [] },
        { name: path.join(ROOT, 'tests/unit/hook.test.ts'), status: 'failed', assertionResults: [{ fullName: 'skipped one', status: 'skipped' }] },
        { name: path.join(ROOT, 'tests/unit/one.test.ts'), status: 'failed', assertionResults: [{ fullName: 'it', status: 'failed' }] },
        { name: path.join(ROOT, 'tests/unit/fine.test.ts'), status: 'passed', assertionResults: [{ fullName: 'it', status: 'passed' }] },
      ],
    });
    expect(v).toEqual([`tests/unit/broken.test.ts › ${FILE_RED}`, `tests/unit/hook.test.ts › ${FILE_RED}`, 'tests/unit/one.test.ts › it']);
    // Playwright's errors outside every test: by the file they name, else the run's.
    const p = playwrightRed({ suites: [], errors: [{ location: { file: path.join(ROOT, 'tests/e2e/c.spec.ts') } }, { location: { file: 'd.spec.ts' } }, {}] });
    expect(p).toEqual([`tests/e2e/c.spec.ts › ${FILE_RED}`, `tests/e2e/d.spec.ts › ${FILE_RED}`, 'stage:playwright']);
    // A non-zero exit with no red named is the stage's red; with reds, those; a clean exit, none.
    expect(runRed([], false, 'test')).toEqual(['stage:test']);
    expect(runRed(['a › t'], false, 'test')).toEqual(['a › t']);
    expect(runRed([], true, 'test')).toEqual([]);
    // And none of these is green against an empty list of known reds.
    expect(judge(record({ lint: [], test: v, 'e2e:1': p }), []).green).toBe(false);
  });

  // ROADMAP R230 (ADR-1159). On 2026-11-26 the worker of `worldTemplate.test.ts` ran out of memory in a gate's unit
  // run; vitest told of it as an error of the run and reported the file as passed, the gate ran the one test red by
  // name again alone, and ended green with a file whose five tests never ran.
  it('a unit file whose worker was lost is red as a whole: its tests pending, or none (R230)', () => {
    // The shapes of vitest 5.0.3's report (the live run below holds them against the vitest installed).
    const v = vitestRed({
      testResults: [
        // The worker went in a test or in a hook: every test of the file pending, the file "passed".
        { name: path.join(ROOT, 'tests/unit/mid.test.ts'), status: 'passed', assertionResults: [{ fullName: 'first', status: 'pending' }, { fullName: 'second', status: 'pending' }] },
        // It went as the file loaded: no test at all.
        { name: path.join(ROOT, 'tests/unit/load.test.ts'), status: 'passed', assertionResults: [] },
        // A test failed and was told of, then the worker went: the test by its name, and the file.
        { name: path.join(ROOT, 'tests/unit/part.test.ts'), status: 'failed', assertionResults: [{ fullName: 'passes', status: 'passed' }, { fullName: 'fails', status: 'failed' }, { fullName: 'never starts', status: 'pending' }] },
        // Tests left out on purpose are no loss.
        { name: path.join(ROOT, 'tests/unit/skips.test.ts'), status: 'passed', assertionResults: [{ fullName: 'runs', status: 'passed' }, { fullName: 'left out', status: 'skipped' }, { fullName: 'to do', status: 'todo' }] },
      ],
    });
    expect(v).toEqual([`tests/unit/mid.test.ts › ${FILE_RED}`, `tests/unit/load.test.ts › ${FILE_RED}`, 'tests/unit/part.test.ts › fails', `tests/unit/part.test.ts › ${FILE_RED}`]);
  });

  it('a file red as a whole is red unless its run alone passes all of it; a run alone that failed has passed nothing (R230)', () => {
    const whole = `tests/unit/lost.test.ts › ${FILE_RED}`;
    // Alone it passes: it was the load of the run.
    expect(again([whole], () => [])).toEqual([]);
    // Lost again alone.
    expect(again([whole], () => [whole])).toEqual([whole]);
    // Alone it loads and a test of it is red: that test had no first run to be green in.
    expect(again([whole], () => ['tests/unit/lost.test.ts › never ran before'])).toEqual(['tests/unit/lost.test.ts › never ran before']);
    // A test told of as failed before the worker went: green alone, and another red alone.
    expect(again(['tests/unit/lost.test.ts › fails', whole], () => ['tests/unit/lost.test.ts › other'])).toEqual(['tests/unit/lost.test.ts › other']);
    // No report alone, or the run alone failed with nothing of the file named: the file has not passed.
    expect(again([whole], () => null)).toEqual([whole]);
    expect(again([whole], () => ['stage:test'])).toEqual([whole]);
    // The same of a test red by its name: a run alone that failed as a run has not passed it.
    expect(again(['tests/unit/a.test.ts › slow'], () => ['stage:test'])).toEqual(['tests/unit/a.test.ts › slow']);
    // And a test red by its name is red only when it fails again (ADR-423): another test's red alone is not held against it.
    expect(again(['tests/unit/a.test.ts › slow'], () => ['tests/unit/a.test.ts › other'])).toEqual([]);
  });

  it('a browser test that did not run is red; one left out on purpose is not (R230)', () => {
    // The shapes of Playwright 1.63's report: a test's outcome, and what it was to be.
    const of = (status: string, expectedStatus: string): { status: string; expectedStatus: string } => ({ status, expectedStatus });
    const p = playwrightRed({
      suites: [
        {
          title: 'lost.spec.ts',
          file: 'lost.spec.ts',
          specs: [
            // The worker went as it loaded the file: the first test failed by it, the rest did not run, and read ok.
            { title: 'first', ok: false, file: 'lost.spec.ts', tests: [of('unexpected', 'passed')] },
            { title: 'did not run', ok: true, file: 'lost.spec.ts', tests: [of('skipped', 'passed')] },
            // Left out on purpose (`test.skip`, `test.fixme`: in a declaration, a body, a hook, a group).
            { title: 'left out', ok: true, file: 'lost.spec.ts', tests: [of('skipped', 'skipped')] },
            { title: 'ran', ok: true, file: 'lost.spec.ts', tests: [of('expected', 'passed')] },
            // Of two projects, not run in one.
            { title: 'in two projects', ok: true, file: 'lost.spec.ts', tests: [of('expected', 'passed'), of('skipped', 'passed')] },
          ],
        },
      ],
    });
    expect(p).toEqual(['tests/e2e/lost.spec.ts › first', 'tests/e2e/lost.spec.ts › did not run', 'tests/e2e/lost.spec.ts › in two projects']);
    // The ids of a run of another folder's specs (a fixture's).
    expect(playwrightRed({ suites: [{ title: 'a.spec.ts', specs: [{ title: 't', ok: false, file: 'a.spec.ts' }] }], errors: [{ location: { file: 'b.spec.ts' } }] }, '.cache/x/e2e')).toEqual(['.cache/x/e2e/a.spec.ts › t', `.cache/x/e2e/b.spec.ts › ${FILE_RED}`]);
  });

  // ROADMAP R505: one red of `soundRender` had its 28 tests run again, 32 minutes.
  it('what a second run is given: a unit test with those before it, a browser test by itself, all of the file where that cannot be told (R505)', () => {
    const f = 'tests/unit/a.test.ts';
    const ran = ['one', 'two (2.5 | x)', 'three', 'four'].map((t) => `${f} › ${t}`).concat('tests/unit/b.test.ts › five');
    expect(unitPick([ran[0]!], ran)).toEqual({ tests: [ran[0]], names: '^(?:one)$' });
    expect(unitPick([ran[2]!, ran[0]!], ran)).toEqual({ tests: ran.slice(0, 3), names: '^(?:one|two(?: >)? \\(2\\.5(?: >)? \\|(?: >)? x\\)|three)$' });
    // The last of its file: that is the whole file. One the first run does not know: the whole file.
    expect(unitPick([ran[3]!], ran)).toBe(null);
    expect(unitPick([`${f} › six`], ran)).toBe(null);
    // Too long for a command line.
    const many = Array.from({ length: 300 }, (_, i) => `${f} › ${'n'.repeat(100)}${i}`);
    expect(unitPick([many[298]!], many)).toBe(null);
    expect(browserPick(['tests/e2e/a.spec.ts › x', 'tests/e2e/a.spec.ts › d › y'])).toBe('a.spec.ts › x\na.spec.ts › d › y\n');

    const red = [`${f} › one`];
    const whole = { red: ['whole'], ran: [] };
    // It ran: its answer stands. It did not (a run of nothing passes): the whole file is asked, whatever else was red.
    expect(second(red, () => ({ red: [], ran: red }), () => whole)).toEqual([]);
    expect(second(red, () => ({ red, ran: red }), () => whole)).toEqual(red);
    expect(second(red, () => ({ red: [], ran: [] }), () => whole)).toEqual(['whole']);
    expect(second(red, () => ({ red: [`${f} › two`], ran: [`${f} › two`] }), () => whole)).toEqual(['whole']);
    // So where the red one ran and one before it did not: what spoils it was not there.
    expect(second([`${f} › zero`, ...red], () => ({ red: [], ran: red }), () => whole)).toEqual(['whole']);
    // Red as a whole, or with no report: an answer, and no third run to clear it.
    expect(second(red, () => ({ red: [`${f} › ${FILE_RED}`], ran: [] }), () => whole)).toEqual([`${f} › ${FILE_RED}`]);
    expect(second(red, () => null, () => whole)).toBe(null);
    expect(second(red, null, () => whole)).toEqual(['whole']);
  });

  it('the unit stage runs a red test again with those before it, and none after it (R505)', () => {
    const log = (t: string): string => `appendFileSync(import.meta.filename + '.log', '${t} ');`;
    const top = ["import { appendFileSync, existsSync, writeFileSync } from 'node:fs';", "import { describe, expect, it } from 'vitest';", ...FIRST_RUN];
    const { red, runs } = withFixture(
      {
        'vitest.config.ts': UNIT_FIXTURE['vitest.config.ts'],
        // Red in the first run; alone it needs what the test before it made. Its name is a shell's bad day.
        'unit/needs.test.ts': [...top, 'let made = 0;', `it('makes it', () => { ${log('a')} made = 1; });`, "describe('of \"it\"', () => {", `  it('needs it: 100% of a|b & <c> (^d$) "e"', () => { ${log('b')} expect(made).toBe(first ? 2 : 1); });`, '});', `it('after it', () => { ${log('c')} });`],
        // Spoiled each time by the test before it: by itself it would pass.
        'unit/spoiled.test.ts': [...top, 'let fine = true;', `it('spoils it', () => { ${log('a')} fine = false; });`, `it('is spoiled', () => { ${log('b')} expect(fine).toBe(true); });`, `it('after it', () => { ${log('c')} });`],
      },
      (dir, rel) => {
        // Red by name in the first run, with a test after it; picked, it passes and leaves an error, or loses its worker.
        for (const [f, what] of [['leaves', "void Promise.reject(new Error('alone'));"], ['goes', WORKER_GOES]]) {
          const lines = [...top, "it('red by its name', async () => {", '  expect(first).toBe(false);', `  ${what}`, '  await new Promise((r) => setTimeout(r, 50));', '});', `it('after it', () => { ${log('c')} });`];
          writeFileSync(path.join(dir, `unit/${f}.test.ts`), lines.join('\n') + '\n');
        }
        const at: RunAt = { config: `--config ${rel}/vitest.config.ts`, out: path.join(dir, 'report.json'), quiet: true };
        const ids = unitRedTwice(undefined, at).map((t) => t.replace(`${rel}/`, ''));
        return { red: ids.sort(), runs: ['needs', 'spoiled', 'leaves', 'goes'].map((f) => readFileSync(path.join(dir, `unit/${f}.test.ts.log`), 'utf8')) };
      },
    );
    expect(red).toEqual(['unit/goes.test.ts › red by its name', 'unit/leaves.test.ts › red by its name', 'unit/spoiled.test.ts › is spoiled']);
    // The last two: the test after the red one ran in the first run alone.
    expect(runs).toEqual(['a b c a b ', 'a b c a b ', 'c ', 'c ']);
  }, 300_000);

  it('the browser stage runs a red test again by itself; a spec stands on no test before it (R505)', () => {
    const { red, runs } = withFixture(
      {
        'playwright.config.ts': ["import { defineConfig } from '@playwright/test';", '', "export default defineConfig({ testDir: 'e2e', outputDir: 'results', workers: 1, retries: 0, projects: [{ name: 'chromium', grepInvert: /@swiftshader/ }, { name: 'swiftshader', grep: /@swiftshader/ }] });"],
        'e2e/many.spec.ts': [
          "import { appendFileSync, readFileSync } from 'node:fs';",
          "import { test } from '@playwright/test';",
          "const log = import.meta.filename + '.log';",
          "const ran = (t: string): number => { appendFileSync(log, t + ' '); return readFileSync(log, 'utf8').split(' ').filter((x) => x === t).length; };",
          "test('before', () => void ran('a'));",
          // Two from one line, as a loop makes them: one is red.
          "for (const n of [1, 2]) test(`100% of \"${n}\" | <b> & (c)`, () => { if (ran('n' + n) === 1 && n === 2) throw new Error('the first run'); });",
          "test.describe('a group', () => { test('red each time @swiftshader', () => { ran('g'); throw new Error('each time'); }); });",
          "test('after', () => void ran('z'));",
        ],
      },
      (dir, rel) => {
        const at: RunAt = { config: `--config ${rel}/playwright.config.ts`, out: path.join(dir, 'report.json'), dir: `${rel}/e2e`, quiet: true };
        const ids = e2eRedTwice([{ project: 'chromium', args: SUITE }], at).map((t) => t.replace(`${rel}/`, ''));
        return { red: ids, runs: readFileSync(path.join(dir, 'e2e/many.spec.ts.log'), 'utf8').trim().split(' ') };
      },
    );
    expect(red).toEqual(['e2e/many.spec.ts › a group › red each time @swiftshader']);
    expect(runs.slice(0, 5).sort()).toEqual(['a', 'g', 'n1', 'n2', 'z']);
    expect(runs.slice(5).sort()).toEqual(['g', 'n2']);
    // A test by itself is its whole file's answer only where none stands on another: no spec makes a series of its tests
    // or anything for all of them, and the suite gives each its own place among the workers.
    expect(readFileSync(path.join(ROOT, 'playwright.config.ts'), 'utf8')).toContain('fullyParallel: true');
    for (const f of readdirSync(path.join(ROOT, 'tests/e2e')).filter((x) => x.endsWith('.spec.ts'))) {
      expect(readFileSync(path.join(ROOT, 'tests/e2e', f), 'utf8'), f).not.toMatch(/\b(?:beforeAll|afterAll|describe\.serial|describe\.configure)\b|mode: 'serial'/);
    }
  }, 300_000);

  it('the unit stage on a fixture whose workers go: a lost file is red unless it passes alone, beside a red that does (R230)', () => {
    const files = {
      ...UNIT_FIXTURE,
      // Its worker goes in a test of the first run; alone it passes.
      'unit/once.test.ts': ["import { existsSync, writeFileSync } from 'node:fs';", "import { it } from 'vitest';", ...FIRST_RUN, "it('before', () => {});", "it('its worker goes in the first run', () => {", `  if (first) ${WORKER_GOES}`, '});', "it('after', () => {});"],
      // Its worker goes as the file loads, each time (as one out of memory does).
      'unit/twice.test.ts': ["import { it } from 'vitest';", WORKER_GOES, "it('never runs', () => {});"],
      // Its worker goes as the file loads in the first run; alone it loads, and a test of it is red.
      'unit/then.test.ts': ["import { existsSync, writeFileSync } from 'node:fs';", "import { expect, it } from 'vitest';", ...FIRST_RUN, `if (first) ${WORKER_GOES}`, "it('fine', () => {});", "it('red when it runs', () => {", '  expect(1).toBe(2);', '});'],
    };
    const { red, again } = unitStage(files);
    // No `stage:test` among them: vitest's error of each lost worker is read as that file's too (R231, `errorRed`).
    expect(red).toEqual(['unit/then.test.ts › red when it runs', `unit/twice.test.ts › ${FILE_RED}`]);
    // Each file red in the first run was run again alone (`twice` leaves no mark).
    expect(again).toEqual(['once.test.ts', 'red.test.ts', 'then.test.ts']);
  }, 300_000);

  // ROADMAP R264: `snapshot-perf` was red in the crowd of 35 runs of 66 and green alone each time.
  it('a file run alone is out of the crowd, run after it, once: its red stands, and it is not run where nothing relates (R264)', () => {
    const files = {
      ...UNIT_FIXTURE,
      'alone.config.ts': ["import { defineConfig } from 'vitest/config';", '', "export default defineConfig({ test: { include: ['<rel>/unit/alone.test.ts'], environment: 'node' } });"],
      'unit/src.ts': ['export const one = 1;'],
      'unit/other.ts': ['export const two = 2;'],
      // Red in its first run, green in a second: the second would be a run again.
      'unit/alone.test.ts': ["import { existsSync, writeFileSync } from 'node:fs';", "import { expect, it } from 'vitest';", "import { one } from './src';", ...FIRST_RUN, "it('its measure', () => {", '  expect(first).toBe(one === 2);', '});'],
    };
    const stage = (related: string | undefined): { red: string[]; runs: string[] } =>
      withFixture(files, (dir, rel) => {
        const at: RunAt = { config: `--config ${rel}/vitest.config.ts`, out: path.join(dir, 'report.json'), quiet: true };
        const red = unitRedTwice(related === undefined ? undefined : [`${rel}/${related}`], at, [`${rel}/unit/alone.test.ts`], `--config ${rel}/alone.config.ts`).map((t) => t.replace(`${rel}/`, ''));
        return { red, runs: readdirSync(path.join(dir, 'unit')).filter((f) => f.includes('.ran')).sort() };
      });
    // In full: red once and for all, beside a red of the crowd that its run alone cleared.
    expect(stage(undefined)).toEqual({ red: ['unit/alone.test.ts › its measure'], runs: ['alone.test.ts.ran', 'red.test.ts.ran', 'red.test.ts.ran.again'] });
    // Related: where the imports reach it, and not else.
    expect(stage('unit/src.ts')).toEqual({ red: ['unit/alone.test.ts › its measure'], runs: ['alone.test.ts.ran'] });
    expect(stage('unit/other.ts')).toEqual({ red: [], runs: [] });
    // The gate's own: the list, and the config of its run.
    expect(ALONE).toEqual(['tests/unit/snapshot-perf.test.ts']);
    for (const f of ALONE) expect(readFileSync(path.join(ROOT, 'tools/gate/alone.config.ts'), 'utf8')).toContain(`'${f}'`);
  }, 300_000);

  // ROADMAP R264: the list of the timeline's readers cannot miss a new test.
  it("a unit file that reads the replay's timeline and is not on the list is red, by the module or the disk, its error swallowed or not (R264)", () => {
    const unit = (from: string[]): string[] => ["import { readFileSync } from 'node:fs';", "import { it } from 'vitest';", ...from];
    const files = {
      'vitest.config.ts': ["import { defineConfig } from 'vitest/config';", '', "export default defineConfig({ test: { include: ['<rel>/unit/*.test.ts'], exclude: ['**/node_modules/**'], environment: 'node', setupFiles: ['tests/helpers/setup.ts'] } });"],
      'unit/module.test.ts': unit(["import { TIMELINE_1938H } from '../../../../src/sim/scenario1938h';", "it('looks into it', () => void TIMELINE_1938H.events.length);"]),
      'unit/disk.test.ts': unit(["it('reads it', () => void readFileSync('data/scenarios/1938h/timeline.json'));"]),
      'unit/swallowed.test.ts': unit(["it('reads it', () => { try { readFileSync('data/scenarios/1938h/timeline.json'); } catch { /* none */ } });"]),
      // Imports it and looks into none of it; reads another file of that folder.
      'unit/none.test.ts': unit(["import { SEED_1938H } from '../../../../src/sim/scenario1938h';", "it('does not', () => void [SEED_1938H, readFileSync('data/scenarios/1938h/flags.json')]);"]),
    };
    expect(unitStage(files).red).toEqual(['unit/disk.test.ts › reads it', 'unit/module.test.ts › looks into it', `unit/swallowed.test.ts › ${FILE_RED}`]);
  }, 300_000);

  // ROADMAP R231 (ADR-1160). vitest fails a run for an error it caught outside the tests (a rejection nothing handled,
  // an exception out of a timer) and its JSON report has no trace of it: beside a test red by its name that passed
  // alone, the gate ended green. The gate's reporter (`tools/gate/vitestErrors.ts`) writes those errors beside the report.
  it('an error vitest caught outside the tests is red: its file as a whole where it names one, else the run (R231)', () => {
    // As vitest hands them to a reporter (5.0.3; the live runs below hold them against the vitest installed): a file by its full path.
    const full = (f: string): string => path.join(ROOT, f).split(path.sep).join('/');
    const pool = '[vitest-pool]: Worker forks emitted error.';
    const red = errorRed(
      [
        // From a test file's worker: vitest names the file, and the test that was running.
        { type: 'Unhandled Rejection', message: 'not caught', path: full('tests/unit/a.test.ts'), test: 'a' },
        // Another of the same file: the file once.
        { type: 'Uncaught Exception', message: 'from a timer', path: full('tests/unit/a.test.ts') },
        // A lost worker (R230): the pool's error names the file in its cause's last words, as Windows says it and as Linux does.
        { type: 'Unhandled Error', message: pool, cause: `Worker exited unexpectedly with exit code 1 during started state while running test file ${full('tests/unit/lost.test.ts')}` },
        { type: 'Unhandled Error', message: pool, cause: `Worker exited unexpectedly with signal SIGKILL during started state while running test files ${full('tests/unit/b.test.ts')}, ${full('tests/unit/c.test.ts')}` },
        // No file named: a rejection with a value that is no Error; a worker that went as it started, whose file the
        // report leaves out altogether. The run's, once.
        { type: 'Unhandled Rejection', message: 'a string' },
        { type: 'Unhandled Error', message: pool, cause: 'Worker exited unexpectedly with exit code 9 during starting state' },
      ],
      'test',
    );
    expect(red).toEqual([`tests/unit/a.test.ts › ${FILE_RED}`, `tests/unit/lost.test.ts › ${FILE_RED}`, `tests/unit/b.test.ts › ${FILE_RED}`, `tests/unit/c.test.ts › ${FILE_RED}`, 'stage:test']);
    expect(errorRed([], 'test')).toEqual([]);
    expect(errorRed([{}], 'test:sweep')).toEqual(['stage:test:sweep']);
  });

  it('a run alone in which the file is red as a whole clears no red of it: an error left there, a worker lost there (R231)', () => {
    const slow = 'tests/unit/a.test.ts › slow';
    const whole = `tests/unit/a.test.ts › ${FILE_RED}`;
    // Alone the test passes and the file leaves an error outside its tests. Until the gate read such errors by their
    // file that run named nothing and was its own failure (`stage:test`), and the test stayed red: so it does.
    expect(again([slow], () => [whole])).toEqual([slow]);
    // The same of a file whose worker is lost alone, or that does not load there: the test did not pass, it did not run.
    expect(again([slow], () => ['tests/unit/a.test.ts › other', whole])).toEqual([slow]);
    // Another file's red as a whole is none of its: `again` asks of one file's run alone.
    expect(again([slow, 'tests/unit/b.test.ts › x'], (f) => (f === 'tests/unit/b.test.ts' ? [`tests/unit/b.test.ts › ${FILE_RED}`] : []))).toEqual(['tests/unit/b.test.ts › x']);
  });

  /** A fixture's test that passes and leaves an error outside it (`what` raises it): vitest catches it while the test waits. */
  const leaves = (what: string): string[] => ["it('passes, and leaves an error behind', async () => {", `  ${what}`, '  await new Promise((r) => setTimeout(r, 50));', '});'];

  it('the unit stage on a fixture with errors outside its tests: such a file is red unless its run alone is clean, beside a red that passes alone (R231)', () => {
    const files = {
      ...UNIT_FIXTURE,
      // A rejection nothing handles, each time; its test passes.
      'unit/each.test.ts': ["import { existsSync, writeFileSync } from 'node:fs';", "import { it } from 'vitest';", ...FIRST_RUN, ...leaves("void Promise.reject(new Error(first ? 'not caught' : 'nor alone'));")],
      // An exception out of a timer, in the first run alone.
      'unit/once.test.ts': ["import { existsSync, writeFileSync } from 'node:fs';", "import { it } from 'vitest';", ...FIRST_RUN, ...leaves("if (first) setTimeout(() => { throw new Error('from a timer'); }, 0);")],
      // Red by its name in the first run; alone its test passes, and leaves a rejection behind.
      'unit/after.test.ts': [
        "import { existsSync, writeFileSync } from 'node:fs';",
        "import { expect, it } from 'vitest';",
        ...FIRST_RUN,
        "it('red in the first run, and alone leaves an error behind', async () => {",
        '  expect(first).toBe(false);',
        "  void Promise.reject(new Error('alone'));",
        '  await new Promise((r) => setTimeout(r, 50));',
        '});',
      ],
    };
    const { red, again } = unitStage(files);
    // `after`'s test is not cleared by a run alone that left an error; `each` is red as a whole both times.
    expect(red).toEqual(['unit/after.test.ts › red in the first run, and alone leaves an error behind', `unit/each.test.ts › ${FILE_RED}`]);
    // Each of the four was red in the first run, `each` and `once` by their errors alone: run again alone, where `once` and `red` are clean.
    expect(again).toEqual(['after.test.ts', 'each.test.ts', 'once.test.ts', 'red.test.ts']);
  }, 300_000);

  it('the unit stage on a fixture with an error vitest names no file for: the run is red, and no run alone clears it (R231)', () => {
    // A rejection with a value that is no Error; its test passes.
    const files = { ...UNIT_FIXTURE, 'unit/bare.test.ts': ["import { it } from 'vitest';", ...leaves("void Promise.reject('a string');")] };
    // The file of that error has no name to be run again by: the red test's file alone was.
    expect(unitStage(files)).toEqual({ red: ['stage:test'], again: ['red.test.ts'] });
  }, 300_000);

  it('the browser stage on a fixture whose worker goes: a test that did not run is red unless it passes alone (R230)', () => {
    const files = {
      'playwright.config.ts': [
        "import { defineConfig } from '@playwright/test';",
        '',
        // One worker: a file's tests are one worker's, in their order. The suite's two projects, with no browser asked for.
        // Its output in its own folder: left to itself Playwright takes `test-results` beside the nearest package.json,
        // the browser suite's own, and empties it as it starts (a suite running beside this test lost 28 tests' traces so).
        "export default defineConfig({ testDir: 'e2e', outputDir: 'results', workers: 1, retries: 0, projects: [{ name: 'chromium', grepInvert: /@swiftshader/ }, { name: 'swiftshader', grep: /@swiftshader/ }] });",
      ],
      // Its worker goes as it loads the file, in the first run (the runner loads the file too, to list its tests): the
      // first test fails by it, the rest do not run. Alone the file loads, and the second test is red.
      'e2e/lost.spec.ts': [
        "import { existsSync, writeFileSync } from 'node:fs';",
        "import { test } from '@playwright/test';",
        "const mark = import.meta.filename + '.ran';",
        "if (process.env['TEST_WORKER_INDEX'] !== undefined && !existsSync(mark)) {",
        "  writeFileSync(mark, '');",
        `  ${WORKER_GOES}`,
        '}',
        "test('first', () => {});",
        "test('second', () => {",
        "  throw new Error('red when it runs');",
        '});',
        "test('third', () => {});",
      ],
      // Its worker goes as it loads the file, each time.
      'e2e/gone.spec.ts': ["import { test } from '@playwright/test';", `if (process.env['TEST_WORKER_INDEX'] !== undefined) ${WORKER_GOES}`, "test('one', () => {});", "test('two', () => {});"],
      // Red in the first run and green alone.
      'e2e/red.spec.ts': [
        "import { existsSync, writeFileSync } from 'node:fs';",
        "import { test } from '@playwright/test';",
        "const mark = import.meta.filename + '.ran';",
        "test('red in the first run, green alone', () => {",
        '  if (existsSync(mark)) return;',
        "  writeFileSync(mark, '');",
        "  throw new Error('the first run');",
        '});',
        "test('fine beside it', () => {});",
      ],
    };
    const { red, own } = withFixture(files, (dir, rel) => {
      const at: RunAt = { config: `--config ${rel}/playwright.config.ts`, out: path.join(dir, 'report.json'), dir: `${rel}/e2e`, quiet: true };
      const ids = e2eRedTwice([{ project: 'chromium', args: SUITE }], at).map((t) => t.replace(`${rel}/`, ''));
      // Playwright writes its last run's record into its output folder.
      return { red: ids, own: existsSync(path.join(dir, 'results/.last-run.json')) };
    });
    // `gone`'s first test fails by its worker both times and its second never runs; `lost`'s second is red in the one run it had.
    expect(red.sort()).toEqual(['e2e/gone.spec.ts › one', 'e2e/gone.spec.ts › two', 'e2e/lost.spec.ts › second']);
    // The fixture's runs wrote to their own folder, not the browser suite's `test-results`.
    expect(own).toBe(true);
  }, 300_000);

  // ROADMAP R517: red at first in the nightlies of 19, 22 and 27 December, on Linux, where a copy has the time of the copying.
  it('sees a file changed in the second it was written, at the same size, with a copy of the index made later', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'review-second-'));
    try {
      const git = (...args: string[]): void => {
        const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir, encoding: 'utf8' });
        expect(r.status, r.stderr).toBe(0);
      };
      /** The one second in which all of it is written. */
      const at = new Date(Math.floor(Date.now() / 1000 - 60) * 1000);
      const put = (text: string): void => {
        writeFileSync(path.join(dir, 'a.ts'), text);
        utimesSync(path.join(dir, 'a.ts'), at, at);
      };
      git('init', '-q');
      // (The time of a file's last change of any kind cannot be set: it tells such a change on a machine where the second is over.)
      git('config', 'core.trustctime', 'false');
      writeFileSync(path.join(dir, '.gitignore'), '.cache/\n');
      put('one\n');
      git('add', '-A');
      utimesSync(path.join(dir, '.git/index'), at, at);
      /** A copy as Linux makes it: its time is the copying's. */
      const late = (from: string, to: string): void => writeFileSync(to, readFileSync(from));
      const [code, tree] = [codeTree(dir, late), worktreeTree(dir, late)];
      expect(code).not.toBeNull();
      expect(tree).not.toBeNull();
      expect([codeTree(dir, late), worktreeTree(dir, late)]).toEqual([code, tree]);
      put('two\n');
      expect(codeTree(dir, late)).not.toBe(code);
      expect(worktreeTree(dir, late)).not.toBe(tree);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 60_000);

  // ROADMAP R402 (ADR-1324): a step's key is the tree without what the step cannot read.
  it('a step\'s key moves with what the step reads: a spec moves its own and the plain stages\', a unit test the unit step\'s, a source file every one', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'review-steps-'));
    try {
      const git = (...args: string[]): void => {
        const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir, encoding: 'utf8' });
        expect(r.status, r.stderr).toBe(0);
      };
      const put = (file: string, text: string): void => {
        mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
        writeFileSync(path.join(dir, file), text);
      };
      git('init', '-q');
      put('.gitignore', '.cache/\n');
      put('src/a.ts', 'export const a = 1;\n');
      put('tests/unit/a.test.ts', '// one\n');
      put('tests/unit/dmath-golden.ts', '// figures\n');
      put('tests/sweep/a.test.ts', '// one\n');
      put('tests/helpers/h.ts', '// one\n');
      put('tests/e2e/a.spec.ts', '// one\n');
      put('tests/e2e/b.spec.ts', '// one\n');
      put('tests/e2e/p.perf.spec.ts', '// one\n');
      put('tests/e2e/settle.ts', '// one\n');
      put('README.md', 'one\n');
      git('add', '-A');
      git('commit', '-q', '-m', 'one');
      const keys = (): Keys => {
        const k = stepKeys(dir);
        expect(k).not.toBeNull();
        return k!;
      };
      /** The names of what moved between two sets of keys. */
      const moved = (a: Keys, b: Keys): string[] =>
        [
          ...(['full', 'unit', 'sweep', 'e2e', 'perf'] as const).filter((n) => a[n] !== b[n]),
          ...[...new Set([...Object.keys(a.specs), ...Object.keys(b.specs)])].filter((f) => a.specs[f] !== b.specs[f]).sort(),
        ];
      const one = keys();
      expect(Object.keys(one.specs).sort()).toEqual(['tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts']);
      expect(one.full).toBe(codeTree(dir));
      // The same tree, the same keys; a document moves none.
      put('README.md', 'two\n');
      expect(moved(one, keys())).toEqual([]);
      // One spec: itself, and what reads every file (typecheck, lint, the unit tests that read the specs).
      put('tests/e2e/a.spec.ts', '// two\n');
      const spec = keys();
      expect(moved(one, spec)).toEqual(['full', 'tests/e2e/a.spec.ts']);
      // The perf spec: its step's.
      put('tests/e2e/p.perf.spec.ts', '// two\n');
      const perf = keys();
      expect(moved(spec, perf)).toEqual(['full', 'perf']);
      // A unit test: the unit step's, no sweep and no spec.
      put('tests/unit/a.test.ts', '// two\n');
      const unit = keys();
      expect(moved(perf, unit)).toEqual(['full', 'unit']);
      // The figures the unit tests share with a spec: the specs' too.
      put('tests/unit/dmath-golden.ts', '// two\n');
      const golden = keys();
      expect(moved(unit, golden)).toEqual(['full', 'unit', 'e2e', 'perf', 'tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts']);
      // A sweep test: the sweep's and the unit step's (a unit test may read it), no spec.
      put('tests/sweep/a.test.ts', '// two\n');
      const sweep = keys();
      expect(moved(golden, sweep)).toEqual(['full', 'unit', 'sweep']);
      // A helper of the specs: every spec, no unit test and no sweep.
      put('tests/e2e/settle.ts', '// two\n');
      const helper = keys();
      expect(moved(sweep, helper)).toEqual(['full', 'e2e', 'perf', 'tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts']);
      // A source file, and a helper of every test: all of them.
      const all = ['full', 'unit', 'sweep', 'e2e', 'perf', 'tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts'];
      put('src/a.ts', 'export const a = 2;\n');
      const source = keys();
      expect(moved(helper, source)).toEqual(all);
      put('tests/helpers/h.ts', '// two\n');
      expect(moved(source, keys())).toEqual(all);
      // A new spec has a key; one gone has none.
      put('tests/e2e/c.spec.ts', '// one\n');
      rmSync(path.join(dir, 'tests/e2e/b.spec.ts'));
      expect(Object.keys(keys().specs).sort()).toEqual(['tests/e2e/a.spec.ts', 'tests/e2e/c.spec.ts']);
      // The step that goes by each key.
      expect(['typecheck', 'lint', 'build', 'test:specs', 'test', 'test:sweep', 'e2e:perf'].map((s) => keyOf(s, one))).toEqual([one.full, one.full, one.full, one.full, one.unit, one.sweep, one.perf]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);

  it('a result is taken in place of a run at its key and green; a red one never, and a spec with none is run', () => {
    const store: Store = {
      v: 2,
      done: {
        test: { key: 'u1', red: [], at: 'then' },
        'test:sweep': { key: 's1', red: ['tests/sweep/a.test.ts › x'], at: 'then' },
        'tests/e2e/a.spec.ts': { key: 'e1:a1', red: [], at: 'then' },
        'tests/e2e/b.spec.ts': { key: 'e1:b1', red: ['tests/e2e/b.spec.ts › y'], at: 'then' },
        'tests/e2e/c.spec.ts': { key: 'e1:c0', red: [], at: 'then' },
      },
    };
    expect(kept(store, 'test', 'u1')).toEqual({ key: 'u1', red: [], at: 'then' });
    expect(kept(store, 'test', 'u2')).toBeNull();
    expect(kept(store, 'test:sweep', 's1')).toBeNull();
    expect(kept(store, 'lint', 'f1')).toBeNull();
    const keys: Keys = { full: 'f1', unit: 'u1', sweep: 's1', e2e: 'e1', perf: 'e1:p1', specs: { 'tests/e2e/a.spec.ts': 'e1:a1', 'tests/e2e/b.spec.ts': 'e1:b1', 'tests/e2e/c.spec.ts': 'e1:c1', 'tests/e2e/d.spec.ts': 'e1:d1' } };
    // a: green at its key. b: red. c: changed. d: never run. e: no key (not in the tree).
    expect(staleSpecs(store, ['tests/e2e/a.spec.ts', 'tests/e2e/b.spec.ts', 'tests/e2e/c.spec.ts', 'tests/e2e/d.spec.ts', 'tests/e2e/e.spec.ts'], keys)).toEqual(['tests/e2e/b.spec.ts', 'tests/e2e/c.spec.ts', 'tests/e2e/d.spec.ts', 'tests/e2e/e.spec.ts']);
    // What every spec reads changed: all of them.
    expect(staleSpecs(store, ['tests/e2e/a.spec.ts'], { ...keys, specs: { 'tests/e2e/a.spec.ts': 'e2:a1' } })).toEqual(['tests/e2e/a.spec.ts']);
  });

  it('the unit tests that read the browser specs have the step of their own: every unit test that names the specs\' folder in its code', () => {
    const dir = path.join(ROOT, 'tests/unit');
    const code = (text: string): string => text.split(/\r?\n/).filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    const readers = readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && /tests\/e2e|e2e\//.test(code(readFileSync(path.join(dir, f), 'utf8'))))
      .map((f) => `tests/unit/${f}`);
    expect(readers.sort()).toEqual([...SPEC_READERS].sort());
  });

  it('the code key of a repository: the same after a commit of the critic\'s files or the documents, tracked or not; another after code (PLAN 5.8q)', () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'review-key-'));
    try {
      const git = (...args: string[]): void => {
        const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir, encoding: 'utf8' });
        expect(r.status, r.stderr).toBe(0);
      };
      const put = (file: string, text: string): void => {
        mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
        writeFileSync(path.join(dir, file), text);
      };
      git('init', '-q');
      put('.gitignore', '.cache/\n');
      put('src/a.ts', 'export const a = 1;\n');
      put('critic/CRITIC_REPORT.json', '{}\n');
      put('README.md', 'one\n');
      git('add', '-A');
      git('commit', '-q', '-m', 'one');
      const key = codeTree(dir);
      expect(key).not.toBeNull();
      // A critic's report changed, not committed; then committed: the same key.
      put('critic/CRITIC_REPORT.json', '{"verdict":1}\n');
      expect(codeTree(dir)).toBe(key);
      git('add', '-A');
      git('commit', '-q', '-m', 'critic');
      expect(codeTree(dir)).toBe(key);
      put('README.md', 'two\n');
      git('commit', '-q', '-am', 'docs');
      expect(codeTree(dir)).toBe(key);
      put('src/a.ts', 'export const a = 2;\n');
      expect(codeTree(dir)).not.toBe(key);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('the list of known reds: each test once, of a file that exists, with why it is there', () => {
    const list = (JSON.parse(readFileSync(path.join(ROOT, KNOWN), 'utf8')) as { tests: { id: string; why: string }[] }).tests;
    // A list, with none on it too: emptied on 2026-11-26 when its tests ran green on the user's PC (ADR-1156).
    expect(Array.isArray(list)).toBe(true);
    expect(new Set(list.map((t) => t.id)).size).toBe(list.length);
    for (const t of list) {
      expect(existsSync(path.join(ROOT, t.id.split(' › ')[0]!)), t.id).toBe(true);
      expect(t.why.length, t.id).toBeGreaterThan(20);
    }
  });
});
