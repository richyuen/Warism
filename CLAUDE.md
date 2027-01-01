# Warism

Follow `PROMPT.md`. It is the standing brief for this repo (rewritten 2026-11-03 for the work after
the release, ADR-805). Unless the user asks for something else, a request like "continue", "next" or
"go" means: the first unchecked item in `ROADMAP.md`, done as PROMPT.md's "EACH ITEM" says.

Exception: if asked to act as the critic, follow `CRITIC_PROMPT.md` instead. The critic is read-only
on source and writes only to `critic/`.

## State lives in files

There is no memory between sessions. Read:
- `ROADMAP.md`: what is to do, the item at hand.
- `SPEC.md`: §1 and §2, and the sections the item touches; search the rest.
- `PROGRESS.md`: the log since the last release tag; read the tail.
- `BLOCKERS.md`: the open entries (the watch list in `docs/BLOCKERS_WATCH.md`, resolved ones in
  `docs/BLOCKERS_DONE.md`, searched).
- `DECISIONS.md`: the ADRs since the last release tag, newest first; search the rest by number or rule
  name in `docs/history/DECISIONS-*.md` (rotated at each release tag, ADR-918).
- `critic/CRITIC_REPORT.md`: the last critic run's findings on the item.

Frozen records, searched and never edited: `PLAN.md`, `docs/PLAN_DONE.md`, `docs/PARITY.md`,
`docs/history/`.

## Commands

- `npm run check`: the gate, sized to what changed since HEAD. It must pass before every commit.
  - Documents only (Markdown, `docs/`), or a tree it has passed but for its documents: nothing to run; with SPEC.md among
    them, or a document removed, the test of what SPEC.md cites (`tests/unit/specRefs.test.ts`, ADR-1161).
  - The battle diorama's own files alone (`src/app/diorama/`, `tools/diorama/`, `tests/unit/diorama*.test.ts`,
    `diorama.html`; ADR-1268): typecheck, lint, the diorama's unit tests, build. A page of its own that the game does
    not read: no test of the game, no browser spec, no pin.
  - Code: typecheck, lint, the unit tests whose imports reach a changed file (`vitest related`, and those that
    read the disk where no import reaches, `DISK_TESTS`, R276, and the reader of a file one reads,
    `READ_BY`, R343; all of them when something they stand on changed: `vitest.config.ts`, `tests/helpers/`, `data/`,
    `public/data/`, `tools/headless/`, `package.json`, the lock file; the replay's timeline runs the files of
    `tools/gate/timelineTests.json`, `historyTrack.ts` its importers) and `specRefs.test.ts`, build, the e2e specs that
    changed (all when a helper or the config changed; when the pin of seed 99 moved, those that step
    the sim, ADR-825, ADR-1029), and the
    pinned hash of seed 99 when a sim input changed. A test red in a run is run again alone (a browser test by itself, a unit test with those before it in its file, R505); red twice fails, unless it is on
    `tools/gate/knownRed.json` (machine-only reds, each with a BLOCKERS entry). A unit file whose worker was lost and a
    browser test that did not run are red in their run too (ADR-1159), and so is the file of an error vitest caught
    outside the tests (an unhandled rejection; with no file named, the run: ADR-1160).
  - The browser suite draws on the GPU on Windows, three workers to eight processors, at most 8 (`tools/gate/render.ts`, ADR-1029, ADR-1403; on
    the 16-thread laptop of December 2026 the whole suite 47 min and the clock's specs 21 min; about 9 min in November on a 24-thread desktop; twice as long when Windows keeps the session off the performance cores, which the gate sees and pins its
    browser runs to: `tools/gate/cores.ts`, R328, `GATE_PIN=off` for none); `E2E_RENDER=software` keeps
    SwiftShader. A test whose measure is SwiftShader's
    picture is tagged `@swiftshader` (its own project); the perf specs stay on SwiftShader.
  - Run the whole unit suite by hand (`npm test`) when in doubt that the import graph covers a change (a worker to two threads,
    ADR-1405; about 30 min on the laptop, which its time-judging tests need to themselves).
  - Run the specs of what you touch by hand (`npx playwright test <file> --project=chromium
    --project=swiftshader`; a perf spec with `--project=perf --no-deps`; one of the specs that judge the clock,
    `CLOCK_SPECS` in `tools/gate/render.ts`, with `--project=clock`: the gate runs those after the others, two at a
    time, ADR-1327). The pinned state hash of seed 99 after one year is
    `tests/sweep/baselineHash.test.ts`: a rule change updates the pin and logs it in DECISIONS.
- `npm run check:full`: every stage, whatever changed (the historical track's five other seeds apart: GitHub's nightly
  runs them, `vitest.seeds.config.ts`, ADR-1404). `npm run check:review`: the same as a release
  check, each stage on its own, a failed test run again alone, resumable. A stage, or a browser spec, green at
  the key of what it reads is not run again (ADR-1324).
- Diagnostic tools (`tools/diag/`: replayCritic, landingFuzz, seaBattles, landingRows, diploInvariants): `docs/TOOLS.md`.
- `npm run typecheck`: `src/`, `tools/` and `tests/` (a bare `tsc --noEmit -p .` checks nothing).
- Unit tests make each 1938 world after a file's first from a template, and load pure runs from
  `.cache/checkpoints/` (`tests/helpers/checkpoint.ts`; ADR-279). `NOTEMPLATES=1` builds every world.
- The battle diorama (a standalone page, `/diorama.html`): `npm run diorama:assets` makes its models with Blender
  (`BLENDER` names the program), `npm run diorama:shots` takes its pictures and frame times, `npx tsx tools/diorama/stats.ts` fights its two AIs
  against each other and counts who wins, `npx tsx tools/diorama/fromSave.ts --seed 99 --hours 4320` lists a world's land battles
  and sea battles with the address that opens the diorama on each (ADR-1279, ADR-1293; `--scenario 1805 --compare --until <hour>`: each fought here and left to the game, ADR-1461); `/diorama.html?sea=1` is a sea battle of the page's own (`&world=1805`: under sail, ADR-1462).
- `npm run dev`: title screen at `/`; the 1938 world at `/?scenario=1938`, Europe in 1848 at `/?scenario=1848`, in 1805 at `/?scenario=1805`, the toy world at
  `/?scenario=toy`; benches at `/bench.html?b=A|P|R`.
- `npm run sim -- --scenario 1938 --seed 99 --years 5 --affinity 0xFFFF`: a tick-time measurement
  (`--affinity` pins the run to the performance cores; `--profile` adds the tick by system, `--heroes` the heroes or commanders).
- `npm run sim -- --scenario toy --seed 7 --years 10`: headless runner (`--save` / `--load`).
- `npm run sim -- --scenario random --nations 60 --seed 7 --years 1`: the random world (ADR-108); `--scenario 1848`: Europe in 1848 (SPEC §7.8); `--scenario 1805`: in 1805 (§7.9).
- `npm run diag -- --seed 99 --at 5,12,20`: wars and great-power state dumps (`--load` a checkpoint).
- `npm run sweep` (10 seeds × 50 years, report in `docs/sweeps/`; `--first`, `--tag`, `--scenario 1848`) and
  `npm run sweep:quick` (10 × 20, report in `.cache/`).
- `npm run soak -- --scenario 1938 --seed 99 --minutes 30 --affinity 0xFFFF`.
- `npm run bench` (`-- G`: the game's frame budgets alone, on the GPU; `--software` adds the software rasteriser,
  reported and never judged, several minutes more; ADR-1076).
- `npm run saves [-- <out> [last year]]`: the replay's yearly starts (R68a; built by the Pages workflow, gitignored
  in `public/data/scenarios/1938h/start/`; ~7 min).
- `npm run data` / `npm run data -- --check`: data pipeline. `npm run data -- --previews`: only the
  title screen's scenario images; run it after a change of the 1938 ownership, nation colours or map
  assets. `-- --provinces`: only the provinces' raster, after a change of the outlines or of `buildProvinceRaster` (ADR-1406).
  `-- --windows`: only the map of Europe, cut from the globe's files, its finest's heights and ground out of their sources (ADR-1422, ADR-1434; 25 s, and 600 MB to download where `.cache/data/` has them not); after a change of those.

## Hard rules

- Never commit `reference/` or anything derived from another game's assets.
- Never weaken or delete a test to make it pass; a test goes only with the feature it tests.
- Keep `main` runnable.
- Push every commit (`git push`, ADR-107). A push to `main` deploys the build to GitHub Pages
  (`.github/workflows/pages.yml`) once typecheck and lint pass; a push of Markdown, `docs/` or `critic/` alone
  deploys nothing (ADR-1155): https://richyuen.github.io/Warism/
