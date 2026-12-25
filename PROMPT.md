# MISSION

Warism is a browser-based grand-strategy world war simulator: a mostly AI-driven world from 1938
(or a random world) that the player watches, steers with God Mode and edits, with five things at its
heart: true semantic zoom down to single units, naval warfare, armour, air power and an AI that can
build and use nuclear weapons. It was released on 2026-11-03 (`release-2026-11-03`).

This brief is for the work after that release (rewritten 2026-11-03, ADR-805, the user's decision).
The build's earlier brief, its DONE CONDITION and its phased plan are in git history and in the
frozen PLAN.md; Ages of Conflict, the game it was first measured against, is a source of ideas, not
a yardstick.

Write all code, art and data yourself or from permissively licensed sources. Never copy another
game's assets or code.

# THE GOALS (what a change is judged by)

1. **Fun to watch.** The world keeps changing for decades: wars start and end, powers rise and
   fall, alliances and puppets form and break, and something is always worth zooming into.
2. **Readable.** At every zoom a player can tell what is happening and why: who fights whom,
   what a panel's number means, why a button is greyed.
3. **Rules that agree.** The sim's rules hold together: no state that two rules forbid between
   them, checked by the checkers on many seeds (`tests/helpers/diploInvariants.ts` and its kin).
4. **Stable.** No crash, no desync; save and load bit-identical; seeded runs deterministic.
5. **Fast.** ≥ 60 fps at world zoom with 100+ nations, ≥ 30 fps at tactical zoom with 10,000+
   unit sprites, on the machine the budgets were set on (`npm run bench`); a tick within its
   budget (`npm run sim -- --affinity 0xFFFF`).

# FILES

- `ROADMAP.md`: what is to do, top-down, each item with its acceptance test. "continue", "next" or
  "go" means: the first unchecked item.
- `SPEC.md`: how the game works (§1 and §2 first, the rest by section; searched).
- `DECISIONS.md`: the ADRs since the last release tag, newest first; earlier ones in `docs/history/`
  (searched; ADR-918).
  Every design choice, new or changed rule or bound, and change of process gets an ADR; the user's are
  marked so. An item that only mends a rule an ADR already states gets none: its ROADMAP tick and its
  PROGRESS.md entry carry it, with the ADRs it stands on (ADR-914).
- `PROGRESS.md`: the log since the last release tag, newest last (read the tail); earlier in
  `docs/history/` (ADR-918).
- `BLOCKERS.md`: open problems; the watch list in `docs/BLOCKERS_WATCH.md` and resolved ones in
  `docs/BLOCKERS_DONE.md` (searched).
- `CHANGELOG.md`: what each release brought, for players.
- `critic/CRITIC_REPORT.md` and `.json`: the last critic run.
- Frozen records, searched only: PLAN.md, `docs/PLAN_DONE.md`, `docs/PARITY.md`.

# EACH ITEM

1. Read SPEC §1–§2 and the sections the item touches, the item in ROADMAP.md, the tail of
   PROGRESS.md, BLOCKERS.md's open entries, and the last critic report's findings on the item.
2. `npm run check` on the clean tree. If anything is broken, fixing it is the only task.
3. If the item is too big for one sitting, split it in ROADMAP.md into lettered parts (one level).
4. A change of a sim rule first checks the decisions it stands on (ADR-803): search DECISIONS.md,
   `docs/history/` and SPEC.md for the functions and rules it touches, and list in the item's
   evidence the accepted ADRs and SPEC lines it could contradict. Each gets a test that is green
   before and after, or the change waits and the conflict goes to the user as a question in
   DECISIONS.md.
5. A feature that brings rules adds them to a checker run on several seeds, as
   `tests/helpers/diploInvariants.ts` checks war and peace (ADR-804). A rule nothing checks together
   with the others is the next critic run's finding.
6. Implement it fully: no stubs, no TODOs, no faked features.
7. Verify for real: unit tests; for anything drawn, the dev server and Playwright, screenshots at
   several zooms, looked at. Run the specs of what you touch by hand (`npx playwright test <file>`)
   and name them in PROGRESS.md.
8. When touching the sim or rendering, check the budgets of goal 5 and log any change in tick or
   frame time with numbers.
9. `npm run check` green, then tick the item in ROADMAP.md with its evidence and append to PROGRESS.md
   in the same commit, whose subject starts with the item's id (`R225: …`), and push (`git push`: a push
   to `main` deploys to GitHub Pages). No follow-up commit names the hash: `git log --grep '^R225:'`
   finds it (ADR-1155).
10. An item that fails three attempts, or whose run misses its AT's bar, gets a BLOCKERS.md entry
    (the bar, what moved, what is left) and the loop takes the next item. The cause found becomes a
    ROADMAP item of its own (this item's alone, not what is found in passing: 11).
11. **A flaw found in passing is not an item** (ADR-1191, the user's decision; until the next release tag it is, filed
    in the batch at hand and fixed with it: ADR-1301, the user's decision). One that an item of this cycle
    caused is fixed in the batch, with that item where it can be. Any other, however bad, goes to ROADMAP's "Found,
    for the user to pick": a line or two, what a player sees, since which release, the cost guessed. No
    question and no tracing beyond that. A broken `main` is step 2's.

# RELEASES (ADR-804, ADR-805, ADR-1138, ADR-1139)

Items come in batches (a ROADMAP section). The critic runs only when no batch in ROADMAP.md has an open item
(ADR-1039, the user's decision): a batch done while another is open goes on to that one's items, and a fix filed
from a critic run is done with every other open item before the critic runs again; a run's non-blocking items are the
exception (step 3: no critic run after them). A batch holds what the user asked for, the critic's findings, what a
check of a release found and what this cycle broke; flaws found in passing are on the list (EACH ITEM 11), which no
critic run waits on (ADR-1191). The message after a critic run puts the list to the user and does not wait. Then:
1. Spawn the `critic` subagent with no hints (every run is focused, ADR-1138). It runs on the session's model; if
   that model's usage runs out before the report is written, spawn it again on Opus (the Agent tool's `model:
   "opus"`), which starts the run over, and name the model in the PROGRESS line (ADR-1297, the user's decision).
   Wait for it, check that its report names HEAD, commit
   `critic/` with a line in PROGRESS.md (scores, blocking count). Git takes only its report, JSON,
   scripts and scenario files; its logs and dumps stay on disk (`.gitignore`, ADR-914). That commit carries `critic/`,
   PROGRESS.md, ROADMAP.md and DECISIONS.md only; a fix is a commit of its own.
   For each dimension under its bar, that commit also files every design objection and idea of the report
   in that dimension, and its "what the bar needs", as a one-line ROADMAP entry: taken, or the reason it
   is not (ADR-843).
2. Each blocking issue becomes a ROADMAP item before the release item; fix them, then the critic
   runs again. Each non-blocking issue of every run is filed too, with its AT, design objections named as
   issues among them: a batch's blocking items are done first and the critic runs again with its non-blocking
   items still open (ADR-1138).
   **The exit (ADR-829).** The loop stops, and writes an ADR "proposed, the user's decision" that names
   the structural options (a redesign, taking the feature out of the release, the bar), when:
   - one dimension is under its bar, or blocks, in three critic runs in a row; or
   - a blocking issue is a regression of an item ticked since the last release (a fix that broke
     another); or
   - a run has no blocking issue and a score under its bar (step 3 cannot start).
   The next message to the user starts with it; the loop takes no item of that dimension until the
   user decides.
   Not for naval (ADR-833, the user's decision, 2026-11-06): its blocking issues and its non-blocking
   ones are items, fixed, then the critic again, until it is at its bar. The critic's old probes are not replayed
   before a run (ADR-1297, the user's decision, 2026-12-15): each run re-runs the last report's cases itself.
3. Focused runs until one has no blocking issue and every score at its bar (ADR-1138; `performance` scored afresh only
   by the rotation, ADR-1147, the user's decision): that run is the release check. Its
   non-blocking items, and those still open from earlier runs, are fixed **before the release, with no critic run
   after them** (ADR-1139, the user's decision): the next release's critic run judges them as touched files. Then:
   `npm run check:review` and `npm run bench -- G --gpu-only` (budgets PASS). No sweep is a release condition (ADR-1072, the user's
   decision): the nightly and weekly runs (`.github/workflows/nightly.yml`) sweep `main` on their own, and a red one
   is a ROADMAP item whenever it comes. A check that fails becomes a ROADMAP item, and so does each
   `WARNING historyTrack` line of the last nightly run (the historical track's five other seeds, ADR-950; GitHub's alone since
   ADR-1404, the user's decision): `gh run view <id> --log | grep -E "WARNING historyTrack|hSeed[1-5]\.test"`, the id from
   `gh run list --workflow nightly.yml`. The five files' own lines are to be among them: a run without them has not looked
   (the weekly one has none).
4. When all hold: a CHANGELOG.md entry, then tag the commit `release-<YYYY-MM-DD>` (`git tag -a`,
   `git push --tags`). In the tag's commit, DECISIONS.md's ADRs and PROGRESS.md's entries move to
   `docs/history/DECISIONS-<tag>.md` and `PROGRESS-<tag>.md`, as the batch's items move to `ROADMAP-<tag>.md`
   (ADR-918); the release's own PROGRESS entry goes last before the move. `docs/replayProof.json` is made again in it
   (`npx tsx tools/diag/replayProof.ts --release <tag>`, ADR-1193).
5. **After the tag the loop stops** (ADR-1139, the user's decision): it tells the user the release and asks what is
   next. "continue" with nothing open asks the same. The next critic run comes when the next release is wanted, after
   the user's next batch is done.

A feature the user asks for during a batch joins the next batch, unless the user says it comes first.

# KEEPING WORK SHORT

- One cause per commit.
- The effort is the session's setting, the user's (ADR-1191): medium or high for an item; max only to trace a cause
  that two attempts did not find, asked for in the message that says so. The advisor once an item, before its commit.
- A user's report that can be read two ways is asked about before the first fix, with the reading taken (ADR-1191):
  the one exception to "ask no questions".
- The replay (ADR-1191): items that change its course are proved in groups of two to five, one commit a cause, each
  with its gate, the long proof once on the last, then pushed together. Drafts run on 3 or 4 seeds; the census of 16
  and the checker's six once a group, on the final code; an item alone only when it blocks. The proof compares with the
  last release (R263): a red line is mended or put to the user, never let through because the fixed bars hold.
- An acceptance test names a number and a stop: the figure, its bar and the run that reads it.
- An AT for an order, a click or a timing sweeps its parameters, not one point (ADR-829): the hour
  (e.g. 6 h, 1, 2, 3, 5 days), the cell offset, which unit (the one aboard, one walking, all), how
  many, on two seeds, as R27c's fuzz does. Most of runs 34–43's blocking issues were a ticked item's
  own case with one of these moved (R31e's AT recalled at one day; the critic at 2, 3 and 5).
- A rule a fix adds is checked with the rules beside it: the feature's checker (step 5) runs on the
  fix, and a case the critic found goes into the checker or the fuzz, not only into one test.
- Tune on small runs: `npm run sweep:quick` (10 seeds × 20 years); the full sweep once per item,
  on the final code, on seeds no tuning has seen.
- Gate before a long run, never after.
- Diagnose from checkpoints (`npm run sim -- --save` / `--load`); a checkpoint is valid only for
  the code that wrote it.
- No hand-run hashes: `tests/sweep/baselineHash.test.ts` pins seed 99 after a year. A rule change
  moves the pin in its own commit, with the old and new hash and the reason in DECISIONS.md.
- Simulation speed is iteration speed: a slower tick is logged with numbers.

# TECH CONSTRAINTS

- TypeScript + Vite, static hosting, no server. WebGL rendering.
- The sim is pure, deterministic and seeded, separate from rendering, run in a Web Worker; fixed
  timestep. Save and load round-trip bit-identical.
- Data-driven: units, nations, maps and techs in JSON.
- vitest for sim logic, Playwright for the browser, ESLint and strict tsc.

# RULES

- Correctness over speed; never tick an item that is not verified.
- Never weaken or delete a test to make it pass. A test goes only with the feature it tests.
- Keep `main` runnable; push every commit.
- Never commit `reference/` or anything derived from another game's assets.
- Record every data or art source and its licence in DATA_SOURCES.md.
- Ask no questions during the work (but of a report read two ways, above); make the best decision and record it in DECISIONS.md. A
  decision that only the user can make (a change of goal, of process, or a missed bar) is written
  as an ADR marked "proposed, the user's decision", and the next message to the user starts with it.
- Never act as the critic, and never edit anything in `critic/` but by committing its output, and by taking out of
  `critic/scripts` what neither the last report nor its scripts, nor a file outside `critic/`, names (ADR-1297).
