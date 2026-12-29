import { execFile } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { e2eRuns, splitKnown } from '../../tools/gate/review';
import { CLOCK_SPECS, e2eWorkers, suiteOf } from '../../tools/gate/render';
import { ALL_STAGES, changedFiles, DIORAMA_TESTS, dioramaOnly, DISK_TESTS, GATE_TEST, READ_BY, documentsSince, gatedTrees, historySpecs, PIN_TEST, planE2e, planGate, planSweep, planUnit, runsTheSim, SPEC_TEST, timelineTests, worktreeTree } from '../../tools/gate/check';

// ADR-48, ADR-49: the gate is sized to what changed since HEAD. ADR-55: a clean tree that the
// gate has already passed runs nothing. ADR-805: the plan's phase reviews no longer widen it; the
// whole suites run in check:full and check:review, before a release.

describe('gate plan (ADR-48, ADR-49)', () => {
  it('documents only: nothing to run (parity retired, ADR-805), but the unit stage for SPEC.md, which a test reads (R233)', () => {
    expect(planGate(['PROGRESS.md', 'docs/PARITY.md', 'docs/sweeps/2026-10-03-sweep-b1.json', 'docs/evidence/2.3/warsaw.png'])).toEqual([]);
    expect(planGate(['CLAUDE.md', 'critic/shots/s1.png'])).toEqual([]); // critic/ is ignored
    // SPEC.md among them: the unit stage alone, for the test of what it cites (ADR-1161).
    expect(planGate(['SPEC.md', 'PROGRESS.md'])).toEqual(['test']);
    expect(planGate(['SPEC.md'], true)).toEqual(['test']);
    expect(planGate(['SPEC.md', 'src/render/units/counters.ts'])).toEqual(ALL_STAGES.filter((s) => s !== 'test:sweep'));
    // A document removed (or renamed: its old name): SPEC.md may cite it by its path. One edited or added cannot break a line.
    expect(planGate(['docs/PARITY.md', 'PROGRESS.md'], false, (f) => f !== 'docs/PARITY.md')).toEqual(['test']);
    expect(planGate(['docs/PARITY.md', 'PROGRESS.md'], false, () => true)).toEqual([]);
  });

  // ROADMAP R276 (ADR-1229): a test that reads from the disk what none of its imports reaches is not found by
  // `vitest related`. `loopBounds` reads the sim's, the worker's and the shared sources, and was red on `main` from
  // 111a69dc (29 November 2026) until the next full run. Such tests join whenever anything but a document changed.
  it('the tests that read the disk run when anything but a document changed (R276)', () => {
    const on = (): boolean => true;
    const loop = 'tests/unit/loopBounds.test.ts';
    expect(DISK_TESTS).toContain(loop);
    // A source of the worker, which few tests import; one of the sim; the lint's rules and a fixture of theirs, a
    // fixture of a test, a file of a test's figures: none is found by an import.
    for (const f of ['src/worker/worker.ts', 'src/sim/systems/supply.ts', 'src/shared/sound.ts', 'eslint.config.js', 'tools/eslint/warism-plugin.js', 'tests/lint-fixtures/sim-date.ts', 'tests/fixtures/landingPreR33b-3517.bin.gz', 'tests/fixtures/data-invalid/x.json', 'tests/unit/dmath-golden.json', 'tests/unit/saveFormat.json']) {
      const plan = planUnit([f, 'PROGRESS.md'], on);
      expect(plan.mode, f).toBe('related');
      for (const t of DISK_TESTS) expect(plan.files, `${f}: ${t}`).toContain(t);
      expect(planGate([f, 'PROGRESS.md'], false, on), f).toContain('test');
    }
    // Documents alone, SPEC.md among them or not: none of them (no test of the list reads a document).
    expect(planUnit(['SPEC.md', 'PROGRESS.md'], on).files).toEqual([SPEC_TEST]);
    expect(planUnit(['PROGRESS.md', 'docs/TOOLS.md'], on).mode).toBe('none');
    // Each is there once, and is a file.
    expect(new Set(DISK_TESTS).size).toBe(DISK_TESTS.length);
    for (const t of DISK_TESTS) expect(existsSync(path.resolve(import.meta.dirname, '../..', t)), t).toBe(true);
  });

  // ROADMAP R343: a file a test reads that no import reaches plans its reader, alone, and a document among the rest.
  it('a change of a file a test reads plans that test (R343)', () => {
    const on = (): boolean => true;
    expect(READ_BY).toEqual({
      'docs/replayProof.json': 'tests/unit/replayProof.test.ts',
      [PIN_TEST]: GATE_TEST,
      'vitest.sweep.config.ts': GATE_TEST,
      'vitest.seeds.config.ts': GATE_TEST,
      '.github/workflows/nightly.yml': GATE_TEST,
    });
    for (const [file, reader] of Object.entries(READ_BY)) {
      expect(planGate([file], true, on), file).toContain('test');
      expect(planUnit([file], on), file).toEqual({ mode: 'related', files: expect.arrayContaining([reader]), why: expect.any(String) });
      expect(planUnit([file, 'PROGRESS.md', 'src/render/fx/wrecks.ts'], on).files, file).toContain(reader);
    }
    // The proof's file alone is a document: the stage is its reader's, nothing more.
    expect(planUnit(['docs/replayProof.json', 'PROGRESS.md'], on).files).toEqual(['tests/unit/replayProof.test.ts']);
    // Each reader reads its file: the list does not go stale.
    for (const [file, reader] of Object.entries(READ_BY)) expect(readFileSync(path.resolve(import.meta.dirname, '../..', reader), 'utf8'), reader).toContain(file === PIN_TEST ? "readFileSync(path.resolve(import.meta.dirname, '../..', PIN_TEST)" : file);
  });

  // The list kept whole: every unit test that reads the disk is on it, or is named here with what runs it when the
  // file it reads changes. A new test that reads the disk is red here until it is one or the other.
  it('every unit test that reads the disk is on the list, or named with what runs it (R276)', () => {
    const dir = path.resolve(import.meta.dirname);
    const reads = readdirSync(dir)
      .filter((f) => f.endsWith('.test.ts') && /\b(readFileSync|readdirSync|readFile|createReadStream|openSync)\(/.test(readFileSync(path.join(dir, f), 'utf8')))
      .map((f) => `tests/unit/${f}`);
    const elsewhere: Record<string, string> = {
      'tests/unit/airbases1938.test.ts': '`data/`: every unit test runs (UNIT_SHARED)',
      'tests/unit/fleets1938.test.ts': '`data/`: every unit test runs',
      'tests/unit/seaTemplates.test.ts': '`data/`: every unit test runs',
      'tests/unit/noSlbm1938.test.ts': '`data/`: every unit test runs',
      'tests/unit/data-manifest.test.ts': '`public/data/`: every unit test runs',
      'tests/unit/europeMap.test.ts': '`public/data/`: every unit test runs',
      'tests/unit/scenarioPreview.test.ts': '`public/data/`: every unit test runs',
      'tests/unit/serverOpening1938.test.ts': '`public/data/`: every unit test runs',
      'tests/unit/trackText.test.ts': "the replay's timeline: `tools/gate/timelineTests.json`",
      'tests/unit/replayProof.test.ts': '`docs/replayProof.json`, written at a release: `READ_BY` (R343)',
      'tests/unit/gate.test.ts': "the gate's own files and the pin test's text: by its imports of `tools/gate/`, and `READ_BY` (R343)",
      'tests/unit/gateReview.test.ts': "`tools/gate/`'s lists and what its own cases write: by its imports",
    };
    const unnamed = reads.filter((f) => !DISK_TESTS.includes(f) && !(f in elsewhere));
    expect(unnamed, 'unit tests that read the disk, on no list').toEqual([]);
    // Neither list names a test that reads nothing, or one that is gone.
    expect([...DISK_TESTS, ...Object.keys(elsewhere)].filter((f) => !reads.includes(f))).toEqual([]);
    expect(Object.keys(elsewhere).filter((f) => DISK_TESTS.includes(f))).toEqual([]);
  });

  // ROADMAP R233 (ADR-1161): `specRefs.test.ts` reads SPEC.md and the tree's names from the disk, and no import
  // reaches either: a SPEC line that cites what is not there, or a change that takes away what a line cites, ran no
  // test of the gate and went to `main` (R94a's `chromeCover1938`, red in the nightly run of 2026-11-16).
  it("SPEC.md's references are run when SPEC.md changed, when anything but a document did, and when a document is gone (R233)", () => {
    const on = (): boolean => true;
    // SPEC.md alone, or with other documents: that test alone.
    expect(planUnit(['SPEC.md', 'PROGRESS.md'], on)).toEqual({ mode: 'related', files: [SPEC_TEST], why: expect.any(String) });
    // Code: the tests that import it, and that test (a name gone from the code is a SPEC line's miss).
    expect(planUnit(['src/render/fx/wrecks.ts'], on).files).toEqual(['src/render/fx/wrecks.ts', SPEC_TEST, ...DISK_TESTS]);
    // What no unit test imports is a file SPEC.md may cite too: a spec, a workflow, a page.
    for (const f of ['tests/e2e/fire1938.spec.ts', '.github/workflows/pages.yml', 'index.html']) expect(planUnit([f], on), f).toEqual({ mode: 'related', files: [SPEC_TEST, ...DISK_TESTS], why: expect.any(String) });
    // The test itself changed: once.
    expect(planUnit([SPEC_TEST, 'SPEC.md'], on).files).toEqual([SPEC_TEST, ...DISK_TESTS, GATE_TEST]);
    // A document removed: its path may be cited. Documents edited or added, pictures and the critic's output: none.
    expect(planUnit(['docs/PARITY.md', 'PROGRESS.md'], (f) => f !== 'docs/PARITY.md').files).toEqual([SPEC_TEST]);
    expect(planUnit(['PROGRESS.md', 'docs/PARITY.md', 'docs/evidence/4.7/a.png', 'critic/x.json'], on).mode).toBe('none');
    // In full it is one of all of them.
    expect(planUnit(['SPEC.md', 'package.json'], on).mode).toBe('full');
    // The related run passes with no tests: a test of that name must be there.
    expect(readFileSync(path.resolve(import.meta.dirname, '../..', SPEC_TEST), 'utf8')).toContain('specMisses');
  });

  it('code outside the sim: everything but the sweep tests', () => {
    const stages = planGate(['src/render/units/counters.ts', 'PROGRESS.md']);
    expect(stages).toEqual(ALL_STAGES.filter((s) => s !== 'test:sweep'));
    expect(planGate(['package.json'])).not.toContain('test:sweep'); // scripts; dependencies show in the lock file
    expect(planGate(['tests/unit/war.test.ts'])).toContain('test');
  });

  it('a sim input: everything', () => {
    for (const f of ['src/sim/systems/war.ts', 'src/shared/calendar.ts', 'data/terrain.json', 'tests/helpers/aiSweep.ts', 'tools/headless/runner.ts', 'package-lock.json', 'vitest.sweep.config.ts']) {
      expect(planGate([f, 'PLAN.md']), f).toEqual([...ALL_STAGES]);
    }
  });

  it('a clean tree, or only critic output, still checks the code; unknown changes run everything', () => {
    expect(planGate([])).toEqual(ALL_STAGES.filter((s) => s !== 'test:sweep'));
    expect(planGate(['critic/CRITIC_REPORT.json'])).toEqual(ALL_STAGES.filter((s) => s !== 'test:sweep'));
    expect(planGate(null)).toEqual([...ALL_STAGES]);
  });

  it('a clean tree the gate has already passed runs nothing; any change runs as before (ADR-55)', () => {
    expect(planGate([], true)).toEqual([]);
    expect(planGate(['critic/CRITIC_REPORT.json'], true)).toEqual([]);
    expect(planGate(['PROGRESS.md'], true)).toEqual([]);
    expect(planGate(['src/render/units/counters.ts'], true)).toEqual(ALL_STAGES.filter((s) => s !== 'test:sweep'));
    expect(planGate(['src/sim/systems/war.ts'], true)).toEqual([...ALL_STAGES]);
    expect(planGate(null, true)).toEqual([...ALL_STAGES]);
  });

  // ADR-278 (the user's decision, 2026-10-12): the pin alone; every 10-year test in check:full.
  it('the sweep stage: the pin alone, every sweep test when what changed is not known', () => {
    expect(planSweep(['src/sim/systems/war.ts'])).toBe('pin');
    expect(planSweep(null)).toBe('full');
    expect(readFileSync(path.resolve(import.meta.dirname, '../..', PIN_TEST), 'utf8')).toContain('BASELINE');
  });

  // ADR-280 (the user's decision, 2026-10-12): the test files whose imports reach what changed;
  // all of them when something every test stands on changed.
  it('the unit stage: in full when a shared file changed or what changed is not known; otherwise the related tests', () => {
    const on = (): boolean => true;
    // With the test of SPEC.md's references beside them (R233).
    expect(planUnit(['src/render/fx/wrecks.ts', 'PROGRESS.md'], on)).toEqual({ mode: 'related', files: ['src/render/fx/wrecks.ts', SPEC_TEST, ...DISK_TESTS], why: expect.any(String) });
    expect(planUnit(['src/sim/world.ts', 'tests/unit/war.test.ts'], on).files).toEqual(['src/sim/world.ts', 'tests/unit/war.test.ts', SPEC_TEST, ...DISK_TESTS, GATE_TEST]);
    // A unit test changed or added runs the gate's own test of its lists of them (R421); a source file alone does not.
    expect(planUnit(['src/sim/world.ts'], on).files).not.toContain(GATE_TEST);
    expect(planUnit(['tests/unit/dioramaNew.test.ts'], on).files).toContain(GATE_TEST);
    expect(planUnit(null, on).mode).toBe('full');
    for (const f of ['vitest.config.ts', 'tests/helpers/earth.ts', 'package-lock.json', 'data/scenarios/1938/oob.json', 'public/data/earth/manifest.json', 'tools/headless/assets.ts']) expect(planUnit([f], on).mode, f).toBe('full');
    // A file removed: what imported it is not known any more.
    expect(planUnit(['src/sim/gone.ts'], (f) => f !== 'src/sim/gone.ts').mode).toBe('full');
    // A commit of documents alone runs nothing (ADR-805).
    expect(planGate(['PLAN.md', 'PROGRESS.md'])).toEqual([]);
    expect(planUnit(['PLAN.md', 'PROGRESS.md'], on).mode).toBe('none');
    // No source and no unit test (a spec, a picture, the critic's output): no test by its imports.
    expect(planUnit(['tests/e2e/fire1938.spec.ts', 'docs/evidence/4.7/a.png', 'critic/x.json'], on).files).toEqual([SPEC_TEST, ...DISK_TESTS]);
    expect(planUnit(['docs/evidence/4.7/a.png', 'critic/x.json'], on).mode).toBe('none');
  });

  // ROADMAP R264 (ADR-1191 (5)): the records are put right after the gate has proved the code, all of it uncommitted.
  it('a tree the gate passed is matched without its documents: what is left to prove is the documents since (R264)', () => {
    const diffs: Record<string, string[] | null> = { old: ['src/sim/world.ts', 'PROGRESS.md'], code: ['src/sim/world.ts'], docs: ['PROGRESS.md', 'docs/TOOLS.md', 'critic/x.json'], spec: ['SPEC.md', 'PROGRESS.md'], gone: null };
    const diff = (a: string, b: string): string[] | null => {
      expect(b).toBe('now');
      return diffs[a]!;
    };
    expect(documentsSince('now', ['old', 'now'], diff)).toEqual([]);
    expect(documentsSince('now', ['docs', 'old'], diff)).toEqual(['PROGRESS.md', 'docs/TOOLS.md']);
    // The newest of them; one git has let go, and one of other code, are passed over.
    expect(documentsSince('now', ['docs', 'spec', 'gone', 'code'], diff)).toEqual(['SPEC.md', 'PROGRESS.md']);
    // Code edited since: as today.
    expect(documentsSince('now', ['old', 'code', 'gone'], diff)).toBeNull();
    expect(documentsSince('now', [], diff)).toBeNull();
    expect(documentsSince(null, ['docs'], diff)).toBeNull();
    // What is left is planned as documents on a tree the gate passed: nothing, or SPEC.md's references alone.
    expect(planGate([], true)).toEqual([]);
    expect(planGate(['PROGRESS.md', 'docs/TOOLS.md'], true)).toEqual([]);
    expect(planGate(['SPEC.md', 'PROGRESS.md'], true)).toEqual(['test']);
    expect(planGate(['docs/PARITY.md'], true, () => false)).toEqual(['test']);
    expect(planUnit(['SPEC.md', 'PROGRESS.md'], () => true).files).toEqual([SPEC_TEST]);
    // On this repository's own trees: HEAD's against itself with a document in it differs by nothing else.
    const tree = worktreeTree()!;
    expect(documentsSince(tree, [tree])).toEqual([]);
    expect(documentsSince(tree, ['0'.repeat(40)])).toBeNull();
  });

  // ROADMAP R264: the timeline's readers are 46 of some 530 files, historyTrack.ts's none.
  it("a change of the replay's timeline runs the files that read it, one of historyTrack.ts those that import it (R264)", () => {
    const on = (): boolean => true;
    const TL = 'data/scenarios/1938h/timeline.json';
    const readers = (): string[] => ['tests/unit/a.test.ts', 'tests/unit/b.test.ts'];
    expect(planUnit([TL, 'SPEC.md', 'PROGRESS.md'], on, readers)).toEqual({ mode: 'related', files: [...readers(), SPEC_TEST, ...DISK_TESTS], why: expect.any(String) });
    expect(planUnit(['tests/helpers/historyTrack.ts'], on, readers)).toEqual({ mode: 'related', files: ['tests/helpers/historyTrack.ts', SPEC_TEST, ...DISK_TESTS], why: expect.any(String) });
    // With other code: that code's importers beside them.
    expect(planUnit([TL, 'src/sim/track.ts', 'tests/helpers/historyTrack.ts', 'tests/unit/a.test.ts'], on, readers).files).toEqual(['src/sim/track.ts', 'tests/helpers/historyTrack.ts', 'tests/unit/a.test.ts', 'tests/unit/b.test.ts', SPEC_TEST, ...DISK_TESTS, GATE_TEST]);
    // With anything else of data/ or tests/helpers/, or gone: all of them, as before.
    for (const f of ['data/scenarios/1938h/flags.json', 'data/scenarios/1938/timeline.json', 'tests/helpers/historyTrackWarn.ts', 'tests/helpers/setup.ts', 'vitest.config.ts']) expect(planUnit([TL, f], on, readers).mode, f).toBe('full');
    for (const f of [TL, 'tests/helpers/historyTrack.ts']) expect(planUnit([f], (g) => g !== f, readers).mode, f).toBe('full');
    // The rest of the gate as before: the pin with the sim's input.
    expect(planGate([TL])).toEqual([...ALL_STAGES]);
    // The list: each once, of a file that exists; the replay's own tests on it.
    const list = timelineTests();
    expect(new Set(list).size).toBe(list.length);
    for (const f of list) expect(existsSync(path.resolve(import.meta.dirname, '../..', f)), f).toBe(true);
    for (const f of ['trackAsia1938h', 'trackSuez1938h', 'trackText', 'data-schemas', 'trackHeld']) expect(list).toContain(`tests/unit/${f}.test.ts`);
  });

  it('the working tree has a tree id, the same when asked twice; the record of passed trees is a list of ids', () => {
    const tree = worktreeTree();
    expect(tree).toMatch(/^[0-9a-f]{40,64}$/);
    expect(worktreeTree()).toBe(tree);
    for (const t of gatedTrees()) expect(t).toMatch(/^[0-9a-f]{40,64}$/);
  });

  // ADR-87 (the user's decision): the specs that changed, or all when what they stand on changed.
  it('e2e: the changed specs, or none; in full when what every spec stands on changed', () => {
    const code = ['src/render/units/markers.ts', 'PLAN.md'];
    expect(planE2e(code)).toMatchObject({ mode: 'none' });
    // With a spec written or edited: that spec is run.
    expect(planE2e([...code, 'tests/e2e/tags1938.spec.ts', 'tests/unit/tags.test.ts'])).toMatchObject({ mode: 'changed', specs: ['tests/e2e/tags1938.spec.ts'] });
    // What every spec stands on, or an unknown change: everything.
    expect(planE2e([...code, 'tests/e2e/settle.ts'])).toMatchObject({ mode: 'full' });
    expect(planE2e([...code, 'playwright.config.ts'])).toMatchObject({ mode: 'full' });
    expect(planE2e(null)).toMatchObject({ mode: 'full' });
    // ADR-825 (ROADMAP R19), ADR-1029: the pin of seed 99 moved, with the rule that moved it: the
    // specs whose world moves past its start, and the changed ones.
    const history = (): string[] => ['tests/e2e/b1938.spec.ts'];
    expect(planE2e(['src/sim/systems/elements.ts', PIN_TEST], history)).toMatchObject({ mode: 'changed', specs: ['tests/e2e/b1938.spec.ts'] });
    expect(planE2e(['src/sim/systems/elements.ts', PIN_TEST, 'tests/e2e/a.spec.ts'], history)).toMatchObject({ mode: 'changed', specs: ['tests/e2e/a.spec.ts', 'tests/e2e/b1938.spec.ts'] });
    expect(planE2e([PIN_TEST, 'tests/e2e/settle.ts'], history)).toMatchObject({ mode: 'full' });
    expect(planE2e(['src/sim/systems/elements.ts'])).toMatchObject({ mode: 'none' });
    // The critic's own files are not a change.
    expect(planE2e(['critic/scripts/x.spec.ts', 'src/app/hud.ts'])).toMatchObject({ mode: 'none' });
  });

  // ADR-1029: a spec whose world never moves past its start cannot see a rule that moves the history.
  it('a spec runs the sim when it steps it, starts its clock, loads a game or opens a page not paused', () => {
    const none = (): null => null;
    const still = "await page.goto('/?scenario=1938&paused=1&seed=99');\nawait page.evaluate(() => window.__warsim!.view!.select(3));";
    expect(runsTheSim(still, none)).toBe(false);
    expect(runsTheSim(`${still}\nawait page.evaluate(() => window.__warsim!.sim.step(24));`, none)).toBe(true);
    expect(runsTheSim(`${still}\nawait page.getByTestId('pause-btn').click();`, none)).toBe(true);
    expect(runsTheSim(`${still}\nawait page.keyboard.press('Space');`, none)).toBe(true);
    expect(runsTheSim(`${still}\nawait page.getByTestId('settings-new-game').click();`, none)).toBe(true);
    expect(runsTheSim("await page.goto('/?scenario=toy');", none)).toBe(true);
    expect(runsTheSim("await page.goto('/');", none)).toBe(true);
    expect(runsTheSim('await page.goto(url);', none)).toBe(true);
    expect(runsTheSim('await page.goto(`/?scenario=1938h&paused=1&after=7`);', none)).toBe(true);
    expect(runsTheSim('const x = 1;', none)).toBe(true);
    // Through a helper of tests/e2e it imports.
    const helper = (h: string): string | null => (h === 'reach' ? 'await page.evaluate(() => window.__warsim!.sim.step(1));' : null);
    expect(runsTheSim(`import { reach } from './reach';\n${still}`, helper)).toBe(true);
    expect(runsTheSim(`import { settle } from './settle';\n${still}`, helper)).toBe(false);
    // This repository's specs: a battle needs its days; the camera spec has none.
    const specs = historySpecs();
    expect(specs).toContain('tests/e2e/battleView1938.spec.ts');
    expect(specs).not.toContain('tests/e2e/camera.spec.ts');
  });

  // A perf spec named alone ran the whole suite: the perf project depends on chromium (PLAN 4.7's tick).
  it('the e2e runs: a perf spec on its project without its dependency, the others on chromium', () => {
    expect(e2eRuns(['tests/e2e/camera.spec.ts'])).toEqual([{ project: 'chromium', args: 'tests/e2e/camera.spec.ts --project=chromium --project=swiftshader' }]);
    // A spec that judges the clock: its own project, two at a time (ROADMAP R391, ADR-1327).
    expect(e2eRuns(['tests/e2e/fire1938.spec.ts'])).toEqual([{ project: 'clock', args: 'tests/e2e/fire1938.spec.ts --project=clock --workers=2' }]);
    expect(e2eRuns(['tests/e2e/fire1938.spec.ts', 'tests/e2e/camera.spec.ts', 'tests/e2e/maxGlide1938.spec.ts'])).toEqual([
      { project: 'chromium', args: 'tests/e2e/camera.spec.ts --project=chromium --project=swiftshader' },
      { project: 'clock', args: 'tests/e2e/fire1938.spec.ts tests/e2e/maxGlide1938.spec.ts --project=clock --workers=2' },
    ]);
    for (const f of CLOCK_SPECS) expect(existsSync(path.resolve(import.meta.dirname, '../..', f)), f).toBe(true);
    expect(suiteOf('tests/e2e/fire1938.spec.ts')).toBe('--project=clock');
    expect(suiteOf('tests/e2e/camera.spec.ts')).toBe('--project=chromium --project=swiftshader');
    expect(e2eRuns(['tests/e2e/provinces.perf.spec.ts'])).toEqual([{ project: 'perf', args: 'tests/e2e/provinces.perf.spec.ts --project=perf --no-deps' }]);
    expect(e2eRuns(['tests/e2e/a.spec.ts', 'tests/e2e/b.perf.spec.ts'])).toEqual([
      { project: 'chromium', args: 'tests/e2e/a.spec.ts --project=chromium --project=swiftshader' },
      { project: 'perf', args: 'tests/e2e/b.perf.spec.ts --project=perf --no-deps' },
    ]);
    // In full (ADR-779): chromium and swiftshader (ADR-1029), then perf on its own (a red in chromium left perf not run).
    expect(e2eRuns([])).toEqual([
      { project: 'chromium', args: '--project=chromium --project=swiftshader' },
      { project: 'clock', args: '--project=clock --workers=2' },
      { project: 'perf', args: '--project=perf --no-deps' },
    ]);
  });

  it('fails the e2e stage only on a test red twice that is not a known red (ADR-779)', () => {
    const red = ['tests/e2e/seaRow1938.spec.ts › x', 'tests/e2e/new.spec.ts › y'];
    expect(splitKnown(red, ['tests/e2e/seaRow1938.spec.ts › x', 'tests/e2e/other.spec.ts › z'])).toEqual({ known: ['tests/e2e/seaRow1938.spec.ts › x'], unknown: ['tests/e2e/new.spec.ts › y'] });
    expect(splitKnown([], ['tests/e2e/seaRow1938.spec.ts › x'])).toEqual({ known: [], unknown: [] });
  });

  it('a file that only looks like a document is code', () => {
    expect(planGate(['src/docs/readme.ts'])).toContain('typecheck');
    expect(planGate(['docs.ts'])).toContain('typecheck');
  });

  it('git reports the changed files of this repository', () => {
    const files = changedFiles();
    expect(files).not.toBeNull();
    for (const f of files!) expect(f).not.toMatch(/^.. /); // paths, not status lines
  });
});

// ADR-1268 (the user's decision): the battle diorama is a page of its own; a change of its files alone is proved by
// the typecheck, the lint, its own tests and the build.
describe("the gate: the diorama's own files", () => {
  const own = ['src/app/diorama/battle.ts', 'tools/diorama/build_assets.py', 'src/app/diorama/models/oak.glb', 'tests/unit/dioramaBattle.test.ts', 'diorama.html'];

  it('alone, or with documents: typecheck, lint, its tests and the build, and no test of the game', () => {
    for (const files of [own, [...own, 'PROGRESS.md', 'docs/evidence/diorama/01-deployed.png'], [own[0]!]]) {
      expect(dioramaOnly(files)).toBe(true);
      expect(planGate(files)).toEqual(['typecheck', 'lint', 'test', 'build']);
      expect(planUnit(files, () => true)).toMatchObject({ mode: 'related', files: [...DIORAMA_TESTS, ...(files.some((f) => f.startsWith('tests/unit/')) ? [GATE_TEST] : [])] });
      expect(planE2e(files).mode).toBe('none');
    }
  });

  it('with anything else of the code, the gate is as it was', () => {
    for (const other of ['package.json', 'vite.config.ts', 'src/app/hud.ts', 'src/sim/world.ts', 'tests/unit/gate.test.ts', 'src/app/dioramas.ts']) {
      const files = [...own, other];
      expect(dioramaOnly(files), other).toBe(false);
      expect(planGate(files), other).toContain('e2e');
      expect(planUnit(files, () => true).files, other).not.toEqual(DIORAMA_TESTS);
    }
    expect(planGate([...own, 'src/sim/world.ts'])).toContain('test:sweep');
    // Documents alone are no diorama.
    expect(dioramaOnly(['PROGRESS.md'])).toBe(false);
    expect(planGate(['PROGRESS.md'])).toEqual([]);
  });

  it("its tests are every unit test named for it", () => {
    const onDisk = readdirSync(path.join(import.meta.dirname)).filter((f) => f.startsWith('diorama') && f.endsWith('.test.ts')).map((f) => `tests/unit/${f}`);
    expect([...DIORAMA_TESTS].sort()).toEqual(onDisk.sort());
  });
});

describe("the browser suite's workers (ROADMAP R506)", () => {
  it('three to eight processors on the GPU, at most 8; half of them on SwiftShader, at most 4', () => {
    expect([1, 4, 8, 16, 24, 64].map((n) => e2eWorkers(n, true))).toEqual([1, 1, 3, 6, 8, 8]);
    expect([1, 4, 8, 16].map((n) => e2eWorkers(n, false))).toEqual([1, 2, 4, 4]);
  });
});

describe('who runs each sweep test (ROADMAP R508, ADR-1404)', () => {
  const root = path.resolve(import.meta.dirname, '../..');
  /** The files vitest itself finds by `config`, given these arguments. */
  const listed = (config: string, args: readonly string[] = []): Promise<string[]> =>
    new Promise((done, failed) => {
      execFile(process.execPath, ['node_modules/vitest/vitest.mjs', 'list', '--filesOnly', '--config', config, ...args], { cwd: root }, (err, out) => {
        if (err) failed(err);
        else done(out.split(/\r?\n/).filter((l) => l !== '').sort());
      });
    });

  it("the release check every one but the historical track's five other seeds; GitHub's nightly every one, once", async () => {
    const files = readdirSync(path.join(root, 'tests/sweep')).filter((f) => f.endsWith('.test.ts')).map((f) => `tests/sweep/${f}`).sort();
    const seeds = [1, 2, 3, 4, 5].map((n) => `tests/sweep/historyTrack1938hSeed${n}.test.ts`);
    // The parts of the nightly's job, each a config and its arguments, as its one command takes them.
    const workflow = readFileSync(path.join(root, '.github/workflows/nightly.yml'), 'utf8');
    expect(workflow).toContain('- run: npx vitest run --config ${{ matrix.part.config }} ${{ matrix.part.args }}');
    const parts = [...workflow.matchAll(/config: (\S+), args: (?:'([^']*)'|"([^"]*)") \}/g)].map((m) => ({ config: m[1]!, args: [...(m[2] ?? m[3]!).matchAll(/'([^']*)'|(\S+)/g)].map((a) => a[1] ?? a[2]!) }));
    expect(parts).toHaveLength(workflow.match(/config: vitest/g)!.length);
    const [release, alone, ...nightly] = await Promise.all([listed('vitest.sweep.config.ts'), listed('vitest.seeds.config.ts'), ...parts.map((p) => listed(p.config, p.args))]);
    expect(release).toEqual(files.filter((f) => !seeds.includes(f)));
    expect(alone).toEqual(seeds);
    expect(nightly.flat().sort()).toEqual(files);
  });
});
