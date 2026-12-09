# Decisions (ADR log)

Format: ID · date · status · decision · why · consequences. Deliberate deviations
from AoC are tagged **[AoC-DEVIATION]**.

---

## ADR-1231 · 2026-12-09 · accepted (a), the user's decision · R330: Attack against Hold, measured; Japan and Finland

- **Context.** Critic run 96 (R96-N2): over 15 days the whole nation's land under Attack was below Hold's for Japan
  on China and the Soviet Union on Finland (the report says Poland; its JSON's `ENEMY` is Finland), above it for
  Germany on Poland. Filed as R330: over three seeds of each pair, Attack gains more land at that front than Hold,
  or the reason recorded.
- **Measured** (`tools/diag/frontStances.ts`, heroes on as the critic's page had it; one world per order, the order
  at the second hour after the war; 15 days unless said). Net land at that front, km²:
  - Germany on Poland (96351, 96357, 96359): Attack +11.8k, +7.1k, +10.5k; Hold -0.3k, -1.5k, -2.5k; Auto -3.6k,
    -0.2k, -3.5k. At 30 days (96359) Attack +38.4k, Hold -17k. **Met.**
  - Japan on China (96353, 96361, 96363): Attack +2.4k, +0.9k, +2.4k (Manchukuo's 9.4k in each: Japan's own -7.0k,
    -8.5k, -7.0k); Hold +7.5k, +8.1k, -3.8k. At 30 days Attack -20.6k, +6.3k, -9.8k; Hold +52.2k, +38.7k,
    -10.6k. **Unmet.**
  - The Soviet Union on Finland (96355, 96365, 96367): Attack +19.2k, +19.2k, +18.4k; Hold +22.1k, +22.1k, +22.0k.
    The seeds agree to 1k: one sample, not three. **Unmet.**
  - The critic's whole-nation figures are reproduced to 0.1k for all three pairs.
  - Begun after 120 days (Germany 96351): Attack -1.5k, Hold -0.5k. Japan after 60 days: Attack ahead of Hold on
    96353 (by 10.6k) and 96363 (0.5k), behind on 96361 (14.1k): within the seeds' spread.
  - An extra pair, the Soviet Union on Poland (not the critic's): Attack ahead on three seeds (62 to 64k against 56
    to 60k).
- **Why, as far as read.** At the order Japan has 353k men at that front against 449k (about 360k to 650k by day
  15 under every order). 501k of its 604k stand within the plan's range of the front (DEPLOY_RANGE_CELLS), and the
  plan already gives every formation of Japan's to the threatened sectors under Auto (44 of 44 on the first plan,
  `OP_PROBE.sectors`): Attack has no more men to bring, and the men at the front and those marching to it are the
  same under every order to within 3 %. Attack spends them on 74 marches onto Chinese cells (Hold: none); Hold's
  manned line takes thin ground by its pressure with no march (`territory.ts`; 162 of its 205 cells taken were
  stood in by no Japanese formation). The line's cover is no thinner under Attack (31 to 33 % of the front's cells
  with a formation within the pressure's radius, against 32 to 34). Germany's Attack brings its western army (112k
  at the front become 323k; 228k on the march on day 1 against Auto's 80k). The Soviet Union on Finland sends the
  same 650k on the march to that front under every order; Finland starts with no men at it. Why the Soviet case
  does not differ by order was not traced. Manchukuo takes 44 cells under Attack by the partners' rule (PLAN 1.42b):
  it holds the land beside them; its own plan was not read.
- **Options (the user's).** (a) Keep: Attack is the player's gamble; with the whole army already at the front it
  gains less than holding against a larger enemy. (b) Something else for Attack: not drafted and not measured.
- **Decided (the user, 2026-12-09): (a), Attack stays.** It is the player's gamble: with the whole army already at
  the front it can gain less than holding. No rule changed; R330 closes on the reason recorded here.

## ADR-1230 · 2026-12-09 · accepted · Critic run 96: the release check; its issues are Batch 69

- **Context.** With R276 done no batch had an open item, and the critic ran (PROMPT.md "Releases" 1). Its first
  attempt stopped on the Fable model's weekly limit; the user (8 December 2026): "Switch to opus if we run out of
  Fable tokens". The run was made again on Opus, on the same commit, and adopted the first attempt's background jobs
  (its report says so).
- **The run.** Focused, on `b433ef42`, every dimension afresh: each 8 but `uiUxPolish` 7 (at its bar);
  `emergentDynamics` up from 7. No blocking issue. Six new non-blocking issues, R96-N1 to R96-N6.
- **Decision.** Run 96 is the release check (ADR-1138, ADR-1139). Its six issues are Batch 69 (R329 to R334), fixed
  before the release with no critic run after them; then `check:review` and the bench, the changelog and the tag.
- **Not filed.** No dimension is under its bar, so no design objection or idea is an entry (ADR-843). The report's
  design objection (the music on by default, R298) is the user's decision of ADR-1220, kept; its idea (a first hint
  anchored to what it names, as Polytopia does) is R329's to weigh.

- **Addendum (R329, 9 December 2026): the first cue above the panels, not beside them.** On a phone held sideways the
  nation panel spans the cue's place, and both stood at one level, so the panel, later in the page, hid it. The cue is
  now a level above the panels and below the alerts: it covers the panel's top until Got it. Beside the panel there is
  little room at 734 × 343 (the panel's right edge near 468 px of 734; the banners and bar below). The critic's idea,
  a hint anchored to what it names (Polytopia), is not taken: the cue names three things, and only one is the panel.
  A tap on the cue's words still reaches what lies under it (the cue lets the pointer pass but for Got it), as before.

## ADR-1229 · 2026-12-08 · accepted · R276: the unit tests that read the disk join every gate of code

- **Context.** `vitest related` runs the unit tests whose imports reach a changed file. A test that reads a file
  from the disk is not found by that file. `loopBounds.test.ts` reads the sources of the sim, the worker and the
  shared code, and was red on `main` from 111a69dc until a full run (R260a). R276 named three such tests.
- **What was found.** The three were not one case, and there were more:
  - `loopBounds` and `capitalLand` walk `src/sim`, `src/worker` and `src/shared`;
  - `lint-rules` reads `eslint.config.js`, the plugin and `tests/lint-fixtures/`, none of which the unit plan took
    for code: such a change ran SPEC.md's test alone;
  - `dmath` imports `dmath.ts` and was run for it; what it missed is `dmath-golden.json`, as `saveFormat` its
    `saveFormat.json` (`vitest related` on either: no test);
  - `landingLegacySave1938` and `data-schemas` read `tests/fixtures/`.
- **Decision.** One list, `DISK_TESTS` (seven), joined to the related tests whenever anything but a document
  changed, where SPEC.md's test already joins. No list of paths by test: the seven cost 2 to 4 s each alone and 2.3 s
  together beside SPEC.md's test (4.6 s for 2.3, twice each), and a path list is one more thing to go
  stale. `gate.test.ts` keeps the list whole: every unit test whose text reads the disk is on it
  or named there with what runs it (`data/` and `public/data/` run every test; the timeline has its list).
- **Not done.** `replayProof.test.ts` reads a file under `docs/`, and `gate.test.ts` the text of the pin's test:
  no gate runs them for those. On the Found list. The browser specs were not read for the same gap. The guard
  reads a test's own text: a test that reads the disk through a module it imports is not seen (`specRefs` is so,
  and has its own rule; no other module of `tools/` or `tests/` that a unit test imports walks the sources today).
- **Consequences.** A gate of any code runs seven tests more, 2.3 s; where it ran SPEC.md's test alone (a browser
  spec changed, the lint's config), eight for one. A document-only gate is as it was.

## ADR-1228 · 2026-12-08 · accepted (the user's decision) · Batch 67's samples answered: R310b refused; Batch 68, seven flaws found

- **Context.** After R321a the open questions of Batch 67 were walked through for the user: R310b's sample (the music's
  harmonics on every screen, ADR-1225 (7)), what of R321a, R319, R311 and R320 was the builder's and not in the items'
  words, and seven entries of ROADMAP's "Found, for the user to pick". The user (8 December 2026): "OK, R310b is too buzzy
  after. R321a speed tick is fine. R321a pause on strike sound is fine. R319 is fine. R311 is fine. R320 works. Fix the
  flaws found."
- **Decision (the user's):**
  1. *R310b is not built.* A desk's music keeps no voicing. ADR-1225 (7) tied the change of R298's bar to the yes: the bar
     (a phone's music twice a desk's above 300 Hz) and R314's on each of the war's sections stand at twice. The item is
     closed on the roadmap, ticked with "Closed, not built"; nothing of it was in the tree.
  2. *R321a as built:* the speed's tick, and the pause heard when a strike's alert pauses the game.
  3. *R319 as built:* the seconds in which the music answers the nation played.
  4. *R311 as built:* the cap on the loud cues, which was not in the question (ADR-1225 (3): "the user may change it").
  5. *R320 holds in a real tab in the background:* the user's own check; ADR-1225's addendum for R320 had it untried.
  6. *The flaws found are fixed:* Batch 68.
- **The reading taken of (6), the builder's (PROMPT, "a report that can be read two ways").** "The flaws found" is the
  seven put to the user in that walk: a held Space (R322), the played nation's own end (R323), the tick at 440 Hz (R324),
  the render tests' cold compressor (R325), the bells' swing (R326), the soft clip's bound (R327) and the gate's browser
  stage on the efficiency cores (R328). The list has six more that were not in the walk (a director's cut seldom on a
  fight, a day or two of a behaviour's change; the heroes' four; five browser tests red at times): they stay on the list,
  and the message that reports Batch 68 asks of them. Not asked before the first fix: the seven are in the request under
  either reading, so no fix waits on the answer.
- **Batch 68's place.** Before R321b, the one open item of Batch 67, and before Batch 64's R276: the user asked for it
  now. R321b was not asked for in this message and stays open.
- **Bars.** A bar that a corrected figure misses (R324 and R325 move every figure of `soundRender` a little; R296's ring
  reads exactly its half second warm) is met by the sound or put to the user as proposed: none moves in passing.

- **Addendum (R322, 8 December 2026): the speed's keys still repeat. Mine.** The entry said of a held `.` or `,`,
  which runs to the end of the range, "which may be wanted". Left as it is: a held key is how a player runs from
  the slowest to Max, and it ends in one known state, where Space held ended in either. Half its ticks are heard
  (R321a's gap). The user may change it.

- **Addendum (R323, 8 December 2026): the played nation's own end as an alert. Mine, not in the entry's words:**
  1. *One alert of an end.* The sim logs an annexation or a collapse and then, in the same hour, the nation
     "destroyed" (`eliminateNation` ends both). The alert is the first, which says how; the ticker and History keep
     both rows as they did.
  2. *No alert to the annexer.* The entry asked for "the nation itself". A nation that annexes another by a peace
     has the peace's alert; by God's hand it is the player's own act.
  3. *The words are History's*, as every alert's, and Show goes to the row's place: for these three kinds, which
     have none of their own, the nation's capital as the columns hold it after its end. Annexed or destroyed that
     is where it stood; collapsed, the columns have moved it (Poland's on seed 99 some 37 cells from Warsaw, in
     the land it had). Why a collapse moves it was not traced; the place is in the nation's old land either way.
  4. *Nothing else on the screen is changed.* Read on the running game (Hungary played, annexed): the alert, the
     ticker's row, and the bar's label, which turns from "Playing Hungary" to "Playing #13" (a flaw of the label's,
     older than this item: on ROADMAP's list). No screen of defeat. Whether a played nation's end should end the
     play, or say more, is the user's to ask for: not in the entry.
  5. *A nation revived and ended again is told again*: each end is its own row.

- **Addendum (R321b, 8 December 2026; ADR-1225 (10)'s title music): how the title sounds and how it lets go.**
  1. *A sound of the game's own, the music alone.* No statistics reach it: its tension is 0 and the layers are
     the peace alone. No interface sound on the title: the item asked for the music, and a press there is silent
     as before.
  2. *A start's press is told apart by when the audio is asked for.* The game asks on pointer-down, before a
     control's click; copied here a start's press would begin a note and the page's end would cut it. The title
     asks on the click, at the window, after the control's own handler; a start has by then called `leave`.
     A key asks too unless it is on a control, whose click it makes.
  3. *"Let go as a game opens"* is: no note more from the moment a start is pressed, the music off, and the
     page's end takes the sound. No fade: the page does not wait for one, and at a start's first press nothing
     sounds yet.
  4. *The volumes by the settings' own loading* (`loadVolume`, `loadMusicVolume`, which the settings now use too),
     not the settings object: that sizes the interface for a game, and with it the title's Advanced button was
     27.2 px on a phone where R278 asks 28 (`starts.spec.ts`, red until it was taken out). The title shows no
     volume control; the game's settings are where they are set.
  5. *The hook for tests* is `window.__title`, not `__warsim`: specs take that as the sign a game is up.
  6. *A title brought back as it was left* (the browser's Back from the game, where the browser keeps the page):
     it comes back left, its music off, and no press would undo that. On a `pageshow` from that cache the leaving
     is undone. The test's browser keeps no such cache: the case gives the leaving and the event by hand.

- **Addendum (the user's answer, 8 December 2026): the fight's level stays as R324 left it.** Asked whether to keep
  the close fight half a decibel louder or trim the guns' low tones, the user answered "Keep it". R324's point (4)
  is accepted: R316's record of the default's levels is the reading in the test, and no gun is changed. The other
  points put to the user in the same report (the tank gun's swell, the six-place reading, the bells' one pitch,
  the suite's 18 minutes, the probe) were not answered: they stand as built, the user's to reverse.
- **Addendum (R324, 8 December 2026): the tick at 440 Hz off every tone; what moved with it.**
  1. *The fix is the oscillator's alone.* `frequency.value` set outright, the `setValueAtTime` kept as the anchor of
     a glide. A filter's pitch given the same way shows no such fault: noise through each kind of filter and a
     sawtooth through its lowpass are the same samples at five places in a render block. The line was tried on the
     two filters all the same: the same at every place again, every loudness of the suite the same to the last
     digit printed and the close fight's peaks 0.003 apart (0.855 to 0.862 with it, 0.858 to 0.863 without; the
     render repeats to the digit). Which of the two is the truer was not found; the filters are left as they were.
  2. *A tank gun's last swell, mine: the sound changed to keep R296's bar.* With its low tones beginning as written
     the shot's first 20 ms are louder (the written gun's peak 0.584 for 0.445 read cold), and the ring, read against
     the loudest 20 ms, came out 0.86 s: exactly the half second over rifles, which the bar asks more than. The
     roll's last swell is 40 ms later, 35 ms shorter and three tenths louder (0.68 s, 0.515 s, 1.3; a play's is
     that times its own 0.9 to 1): 0.90 s, and 0.58 s over rifles between any two plays. A longer swell alone moved
     nothing; one that ended after 1.2 s broke the bar on a play's cost. The user has the sample.
  3. *The two cues that lower nothing are read over the fight at six places, mine: R294's measure, not its bar.*
     What the mix gained by a cue is the cue and what the compressor did to the fight beside it. Under a cue that
     lowers the fight that second part falls out of the reading; under the town's and the air's (R311) it does not,
     and it is as loud as the cue: the air's share read 137, 65, 0, -15, 118 and 64 % at six places a tenth of a
     second apart before R324 and 24, -14, 124, 154, 141 and 96 % after it. The one place the test read was 68 % at
     R310a, 137 % at R321a and 17 % now: chance each time. The mean of the six is 88 % (the town's 112 %), the bar
     60 % as it was. The other cues are read at one place as before. With the two cues played at half their level
     in the mix the air's mean is 38 %, red, and the town's 61 %: the reading follows the cue, and what the
     compressor adds is worth some twelve points to the town's. A change of a measure beside a bar that was missed:
     so it is put to the user with (4), who may ask for the one place back and the air's cue made to pass it.
  4. *R316's record of the default's levels is read again: proposed, the user's decision.* R316's test holds the
     default volume to what the game played before R316, within 0.2 dB. With the tick gone the close tank fight is
     0.82 dB over that record (several guns' low tones, each beginning as written, add up more: -0.1 to +1.1 dB at
     eight places of a game's plays; the fight of the sample sent, read with the context warm at the default, 0.1431
     RMS for 0.1364, +0.4 dB) and the music at tension a half 0.28 dB over it; the music at full tension and
     every cue alone are within 0.2 dB. The record in the test is the new reading, so that the test holds what the
     game now plays. **The other way**, the user's to ask for: the guns' low tones about 0.6 dB down, which puts the
     fight back where R294 and R316 set it by ear. Not taken unasked: it would change every gun to cancel half a
     decibel, and the sample of the fight is with the user.
  5. *`renderBare`*, a render with nothing after the notes, for the test of (1): the whole graph's compressor makes
     two placements of one sound differ by more than the fault did.

- **Addendum (R325, 8 December 2026): a written sound is rendered warm; the rule is the default.** `warm` is the
  default of `renderOffline` and of each `Sound.render…` over it, and cold is what a test asks for (R318's call
  still does, beside its warm bars; R325's own case, to show the difference). A default, and not the word at
  thirty call sites, so that a new test reads as the game plays without knowing to ask. `renderBattleMix`,
  `renderMusic` and `renderRumble` are not touched: they read seconds of sound, and R316 and R310a already place
  what they compare alike. Nothing outside `sound.ts` calls `renderOffline` itself (`src`, `tests`, `tools`
  searched): its own default is there for the next caller. No bar moved. One figure for the user's ear and not a bar's: the click is the
  loudest interface sound by its peak (0.142 at the default; an order 0.103), which the cold record hid (0.025).

- **Addendum (R326, 8 December 2026): a bell has one pitch.**
  1. *The rule.* `CUE_DETUNE`, a range per cue as a battle sound has (`BATTLE_DETUNE`): 0 for the death and the
     peace, 30 cents for the rest; `cuePitch` takes a play's variation over it. The level's spread stays, so two
     plays still differ.
  2. *Why none and not less.* The room is a second and a half of noise: it answers a pure tone by its pitch to the
     hertz. The peace's bell was 1.5 dB under itself 5 cents down and 1.2 dB under 5 cents up; the bar is 1.5 dB
     over the whole range.
  3. *Why the death's too.* Its swing was smaller and one-sided (1.7 dB under above 300 Hz at the range's foot;
     0.7 dB over the whole range), read with no room and nothing after its notes it is level within 0.1 dB (which
     of the room and the compressor bends it was not told apart), and it is a bell: one rule for
     the two cues of pure tones, not a range of its own found by trial.
  4. *The other way, not taken.* Keeping the detune and shaping the bells so the room answers them evenly (a
     partial split in two a few hertz apart, as a real bell's is, or a slight fall of pitch): it would change both
     bells' sound, every written figure of the two cues and R316's record, and want the user's ear. The user's to
     ask for; the sample of what was done is with them.
  5. *A test changed with the feature.* `sound.test.ts` showed two plays of a cue detuned alike on the peace's
     bell; it shows it on the return's now, and of the bells that they are not detuned.

- **Addendum (R327, 8 December 2026): a bound after the soft clip.**
  1. *The cause.* The shaper's `oversample = '2x'`: it resamples up, bends, and resamples down, and the filters ring
     past the curve where a peak is bent flat. Read on the close tank fight at 100 % with more into the clip: 0.984,
     0.998 and 1.006 at 2.5 dB (three stretches of plays), 1.07 to 1.10 at 6 dB, 1.21 to 1.26 at 12 dB; with
     `oversample = 'none'` 0.9892 and 0.9894. So the game's margin under full scale was 2.5 dB, not what the
     curve's words said.
  2. *Why not `none`.* It holds the bound by itself, but it changes what the game plays: the same fight as played
     peaked 0.8882 for 0.8899, and R294 chose the oversampling against the harshness of a bent peak.
  3. *The bound.* A second shaper, not oversampled, its curve straight from -`CLIP_TOP` to `CLIP_TOP` (the soft
     clip's own last point, 0.9894, and no new number), fed through a gain of 1 over that: a shaper holds its input
     to its curve's ends. Under the top it gives a sample back whole: the game's fight with and without it differs
     in 746 of 520,382 samples by one step of sixteen bits.
  4. *`drive`*, on `makeBus` and `renderBattleMix`: the tests' parameter, that many times more into the clip. The
     game and `tools/musicPage` leave it at 1.
  5. *A test's count changed with the graph.* `sound.test.ts` counts the bus's own gains before a note's: 9 for 8,
     the bound's input. No bar in it moved. The same file pins that the bound passes what is under it whole (its
     gain times its curve's end is 1): the render case reads peaks only, and a gain a hundredth off would have
     passed it inside R316's 0.2 dB.

- **Addendum (R328, 8 December 2026): the gate pins its browser runs to the performance cores.**
  1. *How the machine is told: Windows is asked.* `GetLogicalProcessorInformationEx` gives each core an efficiency
     class; this machine's sixteen read eight of class 1 with two threads each (0xffff) and eight of class 0. Node
     says nothing of it (24 processors of one model and speed). Asked through PowerShell, once a run, half a
     second. Not a mask written in a file or a variable: it would be this machine's and wrong on the next.
  2. *What is pinned and how.* The gate's own process, for the length of a Playwright run, by its affinity mask;
     the runner, the server and the browsers inherit it. No `start /affinity` around the command: the command
     and the way its exit code comes back are as they were. The mask is put back after, so the unit stages run
     as before. Priority is not touched: the eight sound specs at high priority with no mask stayed on the
     efficiency cores (10.0 min, one red; 5.9 min pinned).
  3. *Where nothing is pinned.* Cores of one class, any system but Windows (CI among them), more than one
     processor group, PowerShell not answering, the mask not readable or not settable, or `GATE_PIN=off`. A gate
     already started on the performance cores is left as it is.
     *And on a day Windows gives the session every core.* Pinned, eight pages have sixteen threads for the 24 they
     would have, and the suite's 9 min might be 18. So the gate looks first: with the question a probe runs, eight
     busy threads for 0.4 s, each noting the logical processor it is on, and the gate pins only when under half of
     that work was on the performance cores (`KEPT_OFF`). It read 0.000 to 0.002 from the session's shell that
     evening, 1.000 started on the performance cores, 0.000 started on the others. A day of the first kind was
     not there to be seen: that the probe reads it right is reasoned, not measured, and wrong it would pin as
     before this point. The question and the probe together take 0.9 s a run.
  4. *The bar's last clause: proposed, the user's decision.* The item asked that the gate from the session's shell
     take "its usual time". Measured the same evening, the whole suite: 36.9 min not pinned, 17.9 pinned by the
     gate, 18.0 pinned by hand. So the gate does what pinning by hand did for the time (of the reds its run had two
     and the hand's none: `maxGlide1938`'s flake, on the Found list, and one green alone), and that is half, not the 9
     min of a day when Windows gives the session all 24 processors: sixteen threads carry eight pages, their
     sims and the GPU's process. More is not the gate's to take: where Windows puts a background session is a
     setting of the system or of the app's window, the user's. Proposed: the bar read as "what a hand-pinned run
     takes"; the other way is the user's (the app in front during a gate, or a power setting).
  5. *Unit runs and sims are not pinned by this.* The item was the browser stage; a sim has `--affinity`.

## ADR-1227 · 2026-12-08 · accepted · `cityNames1938`'s watch of the T0 names runs 600 ticks at the least

- **Context.** A spec that watches a running game counts the view's frames and the game's ticks, not seconds (ADR-1156):
  `cityNames1938`'s two watches, 120 frames and 100 ticks at the least. Its T0 case also asks that a name began to go or
  to come while it watched. R316's gate, the first of the cycle to run the whole browser suite (a helper of the specs
  changed), had that case red in the run and again alone: "0 fades begun". Not by R316: with R316 out of the tree the
  same. Read frame by frame (a script of the case's own steps on HEAD's build): over Europe at 4000 m/px, seed 1938 from
  its start, one name makes way in the first 450 ticks, Barcelona's, for a counter that passes it from about tick 152 to
  165, and a drawn frame catches that or not. From tick 450 names go and come every few days: Barcelona, Lisbon, Kiev,
  Copenhagen and Kaunas by tick 570; 104 and 110 fades begun in 1,800 ticks. On the performance cores 120 frames (2 s)
  are about 650 ticks, past tick 450, so the watch as it was saw names go and come (the file's three cases at once
  there: 120 frames, 646 ticks, 18 fades begun). On the efficiency cores, where Windows ran the session's processes that
  day (below), they are about 330 ticks, and the watch held that one passing: red in 1 run of 4 at 0cbedbb0 and at
  a411ef01 (6 December) and in 1 of 8 at HEAD. In a loaded suite the ticks are the bound, and the watch ended at tick
  100, before it (R316's gate: 294 frames, 100 ticks).
- **Decision.** The T0 case watches 120 frames and 600 ticks at the least (`WATCH_T0`). What it asks is as it was: a
  fade begun, no jump, the frames and ticks counted. The T1 case keeps 120 and 100: it asks for no fade and was not red.
  The longer watch is the stricter one for what the case is for: "no name jumps" is read over some 230 frames in which
  five names go and come, where it was 120 frames and one.
- **Measured.** Alone, 16 of 16: 220 to 238 frames, 12 to 20 fades begun, no jump (about 2 s more of the game than
  before). Eight at once on the performance cores, 16 of 16: 290 to 620 frames, 12 to 22 fades, no jump.
- **Not taken.** A watch that runs until a fade is seen: the assertion would hold by its making. `knownRed.json`: the
  case would no longer be read for jumps either.
- **The machine that day.** Windows ran every process started from the session's shell on the eight efficiency cores
  alone, the sixteen performance threads idle (read by core while sixteen busy processes ran; no affinity, CPU set or
  power throttle on the shell or its parents). The test pages draw at 59 frames a second there and the sims' workers get
  what is left: two pages at once ran the game nearly at full speed, four at a twentieth, eight at under a tick a
  second, and the suite took 27.6 min for its usual 9, seven tests red in it and six of them green alone. The watch's
  own limit (90 s) is red then, as a test timed out is, and green alone. Started pinned to the performance cores
  (`start /affinity FFFF`, as the timing tools pin a sim) eight pages at once run as fast as they did (sixteen runs of
  the case in 37 s). On ROADMAP's list.

## ADR-1226 · 2026-12-08 · accepted (the user's decision) · R316: the main volume's steps are not even in dB

- **Context.** ADR-1225 (6): the user chose "One balance at any volume" ("Moves the volume after the compressor, steps
  even in dB") and, of the volume played at, "50 % (the default)": "The default's balance is kept: nothing changes at
  50 %, and at 100 % the music and the cues come out about 4 dB quieter than today's 100 %." ADR-1225 recorded that the
  two do not both fit a useful range, and left the law to R316's measurements, anything differing from the question's
  words to be put to the user and not taken.
- **What the measurements leave room for** (ADR-1225's addendum for R316): with the default kept, 100 % is 2 dB over it.
  That is the question's own figure (the music 4.00 dB quieter than the old 100 %), and R294's bar on a close fight
  (under 2 % of its samples over the clip's knee) allows 2.5 dB at most. Even steps are then 1 dB each.
- **Built, and put to the user as proposed:** −6 dB at 25 %, 0 at 50 %, +1 at 75 %, +2 at 100 % (`VOLUME_DB`). Above
  the default the steps are even and the top is the question's. Below it 25 % is half the default, as it was for all
  that the compressor did not hold: the music, the news and the interface are what they were at 25 %, a close fight
  1.2 dB quieter. Not even in dB: 6, 1 and 1.
- **The question's words to the letter:** −1, 0, +1, +2. Then 25 % is 1 dB under the default: the music and the news
  5.0 dB louder than the old 25 % and a close fight 3.8 dB louder, and the whole control from 25 % to 100 % spans 3 dB
  (it spanned 12 dB of music and 7.5 dB of a close fight).

  | | the war's music, dB | a close tank fight, dB | against the old step: music, fight |
  |---|---|---|---|
  | the old 25, 50, 75, 100 % | −34.83, −28.81, −25.29, −22.81 | −19.61, −14.77, −12.97, −12.08 | |
  | built: −6, 0, +1, +2 | −34.83, −28.81, −27.81, −26.81 | −20.79, −14.77, −13.78, −12.90 | 25 %: 0.0, −1.2; 75 %: −2.5, −0.8; 100 %: −4.0, −0.8 |
  | to the letter: −1, 0, +1, +2 | −29.81, −28.81, −27.81, −26.81 | −15.77, −14.77, −13.78, −12.90 | 25 %: +5.0, +3.8; 75 % and 100 % as built |

  (RMS through `soundRender`'s renders: the music at tension 1 over 20 s, the fight over its 3 s. Under either law the
  fight is 14.04 dB over the music at 25 % and 50 %, 14.03 at 75 %, 13.91 at 100 %.)
- **A wider control is not to be had with the default kept**: the room over it is the clip's, 2 dB. It would take the
  default itself turned down (steps of 3 dB under the same top put 50 % 4 dB under what it is), which the user's answer
  rules out.
- **Put to the user** with the table and two samples (`R316-main-volume-steps-today-as-built-even.mp3`: the same six
  seconds, the war's music and a close fight over it, at the four steps: the old, the built, to the letter; and
  `R316-main-volume-100-today-then-as-built.mp3`): keep the built steps, or take the question's to the letter?
- **Decision (the user, 8 December 2026): "Keep as built".** −6, 0, +1 and +2 dB stand; "steps even in dB" is not
  built. `VOLUME_DB` is one table, and the tests read the law from it.

## ADR-1225 · 2026-12-07 · accepted (the user's decision) · Batch 67: the sound's second pass, twelve picks from a review

- **Context.** The user: "Please review the music and sound effects. Please recommend any improvements that would be helpful."
  The review (`docs/evidence/R310/review.md`: every sound rendered through the game's own graph and measured, nine minutes of
  the running game at three speeds, the code read; nothing heard) gave thirteen points and four samples. The user: "Can you
  ask any necessary questions?" The points were put as questions (7 December 2026).
- **Decision (the user's answers, as ticked):**
  - The main fixes: "A front heard from afar, Low cues on small speakers, News at speed, War music that varies" (all four).
  - Smaller ones: "Shot variants, One balance at any volume, A cue for nuclear news, A sound for your nation" (all four).
  - Behaviours: "Heartbeat and timpani in step, Music answers sooner, No news in a hidden tab, Pause, speed, title sounds"
    (all four).
  - A crackle or stutter in a big fight on a phone: "No, it is clean". The cost of a close fight's sound (21 % of a desktop
    core at the cap of 24 voices a second) stays a note in the review: no item.
  - The far front on a phone held upright: "Yes, phones too".
  - The music on a laptop's speakers: "Mild harmonics, always": a weaker form of the phone's voicing on every screen, to
    land only on the user's yes after a before-and-after sample (R310b).
  - The main volume the user plays at: "50 % (the default)": that setting's balance is the one kept at every volume (R316).
  - "Start now": Batch 67 is taken before Batch 64's R276, as Batches 65 and 66 were.
- **The recorded rules it changes** (each in its item, with its tests):
  1. ADR-1219 (R292c), "Nothing above 2,000 m/px": the far front's sound goes by how many km the view is across, so a
     phone's cut of the director has it (R312). The shots (under 450 m/px) and the rumble keep their rules.
  2. ADR-1220 (4), every cue ducks the music: the town's and the air's cue duck neither the music nor the battles (R311).
  3. ADR-1219's cooldown (R292a), by the cue's length: also, of the soft cues at most one in 6 s of real time, and of the
     loud ones three at once and then one in 5 s, the nuke outside it (R311). The second was not in the question: taken
     here because the first alone left a random world's war as it was (see R311); the user may change it.
  4. ADR-1220 (2) and ADR-1221, "eases over a month": with a nation played the tension eases in real seconds (R319).
     Watching is unchanged.
  5. R133 and PLAN 7.37i, the nuclear cue for a bomber stopped and for a new nuclear power: a cue of their own (R317).
  6. ADR-1224's main volume, before the compressor: after it, the default's balance at every volume (R316). The question
     said "at 100 % the music and the cues come out about 4 dB quieter than today's 100 %" and "steps even in dB"; with
     50 % kept as it is the two do not both fit a useful range. The law is settled in R316 on measurements, and whatever
     differs from the question's words is put to the user as proposed, not taken.
  7. R298's bar, a phone's music twice a desk's above 300 Hz (ADR-1221 addendum 3): with harmonics on every screen a
     desk's part rises; the bar's change is part of the user's yes to R310b.
  8. ADR-1220's crisis: its heartbeat every 1.25 s, the war's timpani's beat, in a phrase of 12.5 s (R313).
  9. ADR-1220 (5) and ADR-1219, the music and the battles silent on a hidden page: the news's cues too (R320).
  10. R292b's interface sounds: pause and the speed heard, by key as by button (R321a). The title screen: the music after
      a press there (R321b); ADR-1221 addendum 2 stands (the game tries its audio as it opens).
- **Not taken:** the review's small points (the music nearly one channel, the straight cross-fades, all three layers made
  always, the 0.4 s look-ahead, the silent volume preview with the event sounds off, iOS's `interrupted` context): no item.
- **Consequences.** Each sound an item changes is sent to the user as a before-and-after sample, since no test hears;
  the "before" set is HEAD's 69387714 through `soundRender`'s `SOUND_WAVS`. The batch ends when its items are ticked;
  R276 and a critic run were not asked for with it.
- **Addendum (R311, the same day): (2) as built.** The question's words were "Soft cues stop ducking it and are spaced
  out": it, the music. "Nor the battles" was this record's own, and it is not built: a soft cue leaves the music up, and the
  battles dip under it as under every cue (R294). Without that dip the air's drone is 48 % of its level over a close tank
  fight, under the 60 % R310a's test asks of every cue (64 % with it); the town's knock 66 % (111 % with it). (3) is built
  as recorded: the bucket of the loud cues was not in the question, and the user may change it.
- **Addendum (R312, the same day): (1) as built.**
  - The far front goes by the km across the view (m/px by the map's width on the screen): none at 450 m/px or closer,
    where the shots are heard; full up to 3,000 km (what the director's camera calls seen, `DIRECTOR_SEEN_KM`); straight
    down to none at 6,000 km. The rumble keeps ADR-1219's rule, none above 2,000 m/px, as (1) recorded.
  - "As many as the formations in view in contact (full at 30)" is built by the square root, the rumble's law: up to 1.4
    guns a second, by the root of those in contact over 30. Why: read on HEAD in Watch mode at four days a second (two
    minutes each of the replay from 1938 and from 1941 and of seed 99, in a window 1400 px wide and on a phone), a cut
    with a fight in view lasts 1.5 to 7 s and has mostly 3 to 29 formations in contact, the count jumping from one
    snapshot to the next. In proportion a fight of four would be a gun in five seconds, one or none in a cut; by the
    root one in two seconds. The item's words read the other way: the user may change it (`farShare`).
  - Seconds of the clock, not the game's hours: the far front is no denser at speed, as the news is paced (R311).
  - The echo is the shared room's, fed from after the layer's gate, so that a gun given to the context ahead (1.25 s:
    a snapshot comes once a second at the slowest speed) is not heard, nor its echo, once the game is paused, the page
    hidden, the battles turned off or the camera down at the guns. The gate is shut by the snapshot that finds it so (a
    pause sends one at once; at the slowest speed the next is up to a second away), at once when the sounds are turned
    off, and falls by itself 1.5 s after the last snapshot, as the rumble does. Like a close gun's echo it does not pass
    the battles' gain or the dip under the news.
  - The level is what R312's bars leave: at a desk's cut the rumble of T1 has 0.0165 of the 0.02 RMS allowed over the
    whole range, so the guns have 0.0096 (0.0073 above 300 Hz, where the bar asks 0.006). `FAR_GAIN` and the bar are the
    user's to move on the sample.
  - What it cannot do: it sounds where formations in view are in contact, and at a cut of the director that is seldom
    (ROADMAP's "Found" list has the figures). No rule of the director or of the replay is changed here.
- **Addendum (R313, the same day): (8) as built.** One beat for both (`MUSIC_BEAT`, four of the war's eighths, 1.25 s):
  a phrase of the crisis is ten of them, of the war eight, and the layers begin together whenever the music starts
  (`Music.step`), so no rule of the scheduler changed. In the crisis's phrase the drones, the high tones and the swell
  are where they were and as long, by 12.5 over 12, so that one drone takes over from the other as before; a
  heartbeat's two thumps stay 0.28 s apart (a heart's own interval, not the beat's). What it changes beside the drift:
  every beat now carries both strokes, so between tension 0.55 and 0.84 the mix's peak is the same on every beat (0.45
  to 0.49 at full volume at 0.6 and 0.7) where it came and went with the drift (0.27 to 0.44); its loudness is the same
  (0.0495 RMS at 0.7 before and after), and the crisis alone 3 % quieter (0.0573 for 0.0591: 4 % fewer heartbeats).
- **Addendum (R314, 8 December 2026): the war's music as built.** Inside ADR-1220: no tune, no file, every choice from
  the hash of the phrase's number, so the same phrase is the same notes.
  - Each two phrases are four chords of D minor's (D minor, B flat, G minor, A, C, F), two bars each, ending on the
    dominant: eight progressions, four that begin at home and four that begin away. A pair of an even number takes one
    of the first four, the next one of the others: that no pair is the pair before is by the rule, not by the hash's
    luck (tested over 600 pairs at three weights). A second phrase of a pair can still be the phrase two before it: 7
    to 9 times in 2,000, where every phrase was.
  - The strings' bar is one of four figures of the chord's root, fifth and octave, a pair long. The timpani strike one
    of four figures of the phrase's eight beats, every bar's first beat in each: with the bars' first beats alone a
    phrase was a fifth quieter than the rest.
  - A phrase is a section by its own hash: the strings alone (19 % of the phrases), with the timpani (41 %), in full
    with the brass and the snare (40 %); never the strings alone twice running. That is the war up to tension 0.75. At
    its height (tension 1, as the replay's world war is watched: where the loop was heard) the weight plays three
    fifths of the phrases with the timpani in full: 19.0, 16.6 and 64.4 %.
  - **Not in the item's words: a held bass under the strings alone.** The timpani are six sevenths of the war's
    loudness (the whole 0.0716 RMS, the strings and the high strings without them 0.0168): a phrase without them would
    be a quarter as loud as its neighbours, under R305's bar and outside the item's own factor of 1.5. Under the
    strings alone the basses hold the tonic (D3 whatever the chord, as the crisis's drone holds D: two sawtooths under
    a lowpass of 380 Hz and a sine, bowed anew at the second chord), and the high strings hold at 0.022 where the full
    section has R306's 0.014. The sine is at D3 and not an octave under: at 73 Hz it took a phone's shaper from the
    strings. The user has it in a sample by itself, on a desk and as a phone gives it, and may have it quieter, on the
    chord's root, or have no such section.
  - R313's rule restated, and its test's war half with it (a test goes with the feature it tests). The heartbeat is on
    every beat as it was; every stroke of the timpani that sounds is on a beat, and a phrase of the strings alone has
    none. R313's AT said "every timpani stroke … on a multiple of 1.25 s"; its test asked a stroke on every beat,
    which this item's "the timpani's figure varied" ends.
  - The weight (`warWeight`: 0 up to tension 0.75, 1 at 1; a phrase has the weight of the moment it is made, 0.8 s
    before it sounds) only adds notes, so a heavier phrase is the lighter one and more (tested note by note): the
    phrases with the timpani are played in full, three fifths of the weight of them (`WAR_FILLED`: with all of them in
    full the war at its height had two sections, the strings alone and in full; the user may move it); in full the
    brass swells on the second chord too (from a weight of 0.6) and the snare rolls into every bar (0.8); the violas
    accent each bar's first two eighths (0.45); the chords are held an octave higher (0.3); each a tenth earlier or
    later from phrase to phrase. With a nation played and its war fought the weight is the share of its men on its
    land fronts, or twice the world's tension less one where that is more (R298's 0.75 + 0.25 × the share over R304's
    floor: in a world war it is 1 whatever the share).
  - **What bounds the weight: R298's bar,** above 300 Hz a phone's music twice a desk's. A phone gets the low part by
    its harmonics, and what is added above 300 Hz is the same on both, so the share falls. First built with the chords
    an octave higher in every section: at a gain of 0.022 the bar read 1.99 at tension 1 (R298's test red); at 0.016
    it passed where that test reads (2.19, phrases 0 and 1) and failed elsewhere, under 2 on 16 of 95 stretches of two
    phrases and 1.75 on a phrase with the timpani. A bar kept by where its test happens to read is not kept. As built,
    a phrase with the timpani takes no octave above, and the violas only when it is in full (the brass brings a phone
    as much as a desk); the octave above is at 0.009. Over 96 phrases at weights 0 and 1 the share is 2.09 or more on
    every phrase and 2.13 or more on every two running, and the new render test holds the first phrase of each section
    to it at three weights (2.15 to 2.50 there). So the weight is heard where the timpani are (above 300 Hz on a desk
    0.0162 to 0.0250 on phrase 1, in full 0.0222 to 0.0278 on phrase 0) and hardly in the strings alone (0.0200 to
    0.0204). At tension 1 R298's own test reads 2.15 where the loop read 2.36: the war has more top on a desk. The
    bar's change is part of the user's yes to R310b ((7) above): the weight's top could be raised then.
  - The bench's `--music` plays the fullest phrases whatever the world's tension (`Sound.musicFullness`): 132 notes a
    phrase at most and 115 on average (88 unweighted), where the loop had 98.
- **Addendum (R315, 8 December 2026): no two shots alike, as built.** Inside ADR-1219: every sound made in code, no
  file, and no chance: a play is by its sound and its number, so a test, a render and the game play the same notes.
  - A play is the *n*th of its sound (`battlePlay`): a count a sound, where main had one count for all eight, so that
    what a burst of rifles was went by how many tank guns had fired. It has one of the sound's shapes. Six of rifles: a
    rattle of five, a machine gun's five evenly, a ragged four, three single shots, two pairs, three and two. Four of
    each other: bombs in sticks of two, of three evenly or not, and of four; flak in one burst, two, two close together,
    three; a dogfight's engine falling or coming on, with three, four or five rounds, early or late; a tank gun's roll
    coming back early, late, or its two swells close; a shell's burst sharp with the earth falling after it, dull and
    long, or soft after a nearer report; a ship's turret firing two guns, a longer roll, a tall column of water; a
    torpedo deeper and longer, the hull after the hit, a column of water.
  - The shapes are dealt as from a bag (`battleShape`): each once a bag, in an order from the hash, and a bag whose
    first would be the last of the bag before has its first two the other way round. That no two plays running are one
    shape is so by the rule, not by the hash's luck (a plain draw of four repeats one time in four), and no shape is
    waited for longer than two bags.
  - Within its shape a play draws its gaps, pitches and levels from ranges; over the whole a detune, up to 15 % of
    level (R292a's) and a place of its own in the 2 s of noise. The detune is by the sound (`BATTLE_DETUNE`): ±200
    cents of rifles and flak, 150 of a dogfight, 60 of bombs, and R292a's 30 of the guns, whose pitch is their size
    (R295's share of bass). A shell's hit keeps its time, its tracer's flight, in every play.
  - The measure of "one sound again", and what it read. Each play alone through the whole graph; of two plays running
    the loudness over time in 10 ms steps, over the longer of the two; their correlation; the median of the 15 pairs
    of 16 plays. Rifles 1.00 on main and 0.45 now (0.12 to 0.83), flak 1.00 and 0.52 (0.35 to 0.74); the bar 0.8. A
    place of its own in the noise, alone, reads 1.00 by it: it does not hear which noise. Sample for sample, the
    review's measure, rifles and flak were 1.00 and are 0.00, by the noise's place alone; a tank gun 0.94 and 0.40, a
    shell 0.98 and 0.39, bombs 0.95 and 0.40, a torpedo 0.98 and 0.19, a ship's gun 0.99 and 0.70. By the loudness
    over time the large sounds stay alike (a ship's gun 0.99, a shell 0.95, bombs and a torpedo 0.93, a tank gun 0.92,
    a dogfight 0.87): it follows a sound's largest part, the boom, the ground under a stick, the engine, and that part
    is the sound's size. The item set the bar for rifles and flak, the two heard most; the others differ in their
    counts and times (of 16 plays, 16 of bombs and of dogfights are told apart by when their notes come, 13 of a tank
    gun, 9 of flak).
  - **Mine, not in the item's words:**
    1. *A burst of rifles is shorter than written*: 0.24 s to its last crack at most (`RIFLES_SECONDS`); the written
       burst's sixth crack is at 0.32 s. R296's bar, a tank gun ringing half a second longer than rifles, is read
       between any two of the plays and not of the written two alone; with bursts as long as written the tank gun whose
       ring was shortest had 0.46 to 0.48 s over the burst whose ring was longest. As built 0.54 s, over 16 plays of
       each and over 96 (main's plays, read the same way, exactly 0.50).
    2. *A tank gun's boom and its hit's thud are drawn at 0.84 to 1 of written, a shell's thump at 0.75 to 1, and no
       note of either is louder than written.* The close fight's share of samples over the clip's knee (R294: under
       2 %) is not one figure: on main it was 1.82 % where its test reads it and 1.75 to 1.95 % by where the count of
       plays stood. The first build of the plays read 2.14 % at one place. Tried note by note there: the roll's swells
       at 0.7 of their level moved it to 2.11 %, the cracks at 0.85 to 2.23 %, the low sines at 0.85 to 1.35 to
       1.69 %. So the low sines give the room. As built: 1.54 % from the first play and 1.42 to 1.85 % at seven other
       places, the fight 0.2415 to 0.2562 RMS (0.2537 on main; the bar 0.15), its peak 0.889 to 0.908.
    3. *A play is read with the compressor open* (`WARM_SECONDS`: 0.3 s of the context running first). A sound 10 ms
       into a new context goes through a compressor not yet open: up to four times too quiet over its first 60 ms
       (the written flak's first burst a fifth of its second). The game's context has run since the first press. Read
       so, the written sounds are up to 44 % louder than `soundRender`'s figures (flak 0.0218 and 0.0315 RMS, bombs
       0.0586 and 0.0810, a ship's gun 0.0771 and 0.1037, a tank gun 0.0686 and 0.0874, rifles 0.0182 and 0.0211, a
       dogfight as it was), and the written tank gun rings exactly 0.50 s longer than the written rifles where R296's
       test reads 0.56. R315's tests of the plays read warm, the nuke they are held under too (0.1323 for 0.1209); the
       tests that were are as they were, and the flaw is on ROADMAP's list for the user. A reading also moves by where
       a sound's start falls among the context's blocks (the written tank gun 0.080 to 0.088 RMS over leads of 0.1 to
       2 s, a rifle's crack 0.39 or 0.57 at its peak): the tests read at one place, and R296's margins between plays
       (3.64 times, bar 3; 0.54 s, bar 0.5) were 3.17 and 0.54 s over 96 plays at another.
    4. *R296's loudness is read with a play's level aside, as it is of the written sounds, and with the level it is
       thinner at the worst pair than main's.* A play's level is R292a's, up to 15 % under. With it the quietest tank
       gun is 3.34 times the loudest rifles over the test's 16 plays of each, and 2.99 times at the worst pair of 96
       of each (9,216 pairs), where main's plays read 3.25 so; on average a tank gun is 4.4 times a burst of rifles
       where main's was 4.0. The gap between 2.99 and 3 is within what a reading moves by where a sound starts (3).
       Not tuned further: the user may have the gun's floor raised (its roll's swells are drawn 0.86 to 1 of written)
       or the rifles' top lowered.
    5. *A second test of the news over the fight, by R310a's measure.* R294's test projects what the fight's mix
       gained on the cue rendered alone; it is kept as it is and reads the war's cue 65 % as before, the air's 116 %
       where main read 64 %: by where the plays stood main read that cue 42 to 71 %, the fight's own dip under the cue
       being part of what is projected. The new test reads as R310a's does: against the cue alone placed where it is
       in the mix, the fight lowered as under the cue in both renders (`renderBattleMix`'s `silent`). Every cue is
       83 to 99 % of its level alone at three places in the plays (the war's 83 to 87 %); main read 84 to 99 % (85 to
       87 %) so. The bar is R294's 60 %.
  - The written sounds (`BATTLE_NOTES`) are no longer what is played. A tank gun's, a shell's, a ship's gun's and a
    torpedo's plays are made from them note by note; rifles', flak's, bombs' and a dogfight's are made anew to their
    pattern. The tests of the written sounds (R292c, R295, R296) are kept as the design's record, and the test of
    sixteen plays of each is the guard of what the game plays. The fight is read at eight places in the plays by its
    tests; twenty were measured (1.42 to 1.85 %).
  - Not touched: the far front's guns (R312, their own draw) and the rumble. What a play costs is what it cost: 2 to
    12 notes (bar 16), on average 7.3 of rifles where the written burst has 10, 6.0 of bombs for 5, 5.0 of a dogfight
    for 4, the others within a note of written.

- **Addendum (R316, 8 December 2026): (6) as built.**
  - The item's figures, read again on main (185f282f, R313 to R315 behind it) through `soundRender`'s renders, each given
    a main volume: from 100 % down to 25 % the war's music fell 12.0 dB and the close tank fight 7.5 dB (the item: 6.7),
    so the fight was 14.0 dB over that music at the default, 15.2 at 25 %, 12.3 at 75 % and 10.7 at 100 % (the item: 13
    and 9). Every cue of the news was 98 to 100 % of its level alone over the fight at the default, 85 to 99 % at 100 %.
  - Built: the drive into the compressor is the default volume's at every volume (`VOLUME_DEFAULT` of `MASTER`), and the
    main volume is a gain after the compressor (`Bus.out`, `volumeGain`): −6.02 dB at 25 %, 0 at 50 %, +1 at 75 %, +2 at
    100 %; straight in dB between two steps and under the lowest straight to silence (the music page's lever). At the
    default the graph is what it was but for a gain of 1, and the renders are the same to the fifth figure: the music
    0.02976 and 0.03627 RMS at tension a half and 1, the fight 0.18259, each cue alone and over the fight.

    | | 25 % | 50 % | 75 % | 100 % |
    |---|---|---|---|---|
    | the war's music, dB: before, now | −34.83, −34.83 | −28.81, −28.81 | −25.29, −27.81 | −22.81, −26.81 |
    | the close tank fight, dB: before, now | −19.61, −20.79 | −14.77, −14.77 | −12.97, −13.78 | −12.08, −12.90 |
    | the fight over the music, dB: before, now | 15.21, 14.04 | 14.04, 14.04 | 12.32, 14.03 | 10.73, 13.91 |
    | the fight's peak; over the clip's knee: before | 0.625; 0.00 % | 0.861; 0.31 % | 0.880; 0.99 % | 0.889; 1.54 % |
    | the same now, at three places in the plays | 0.44 to 0.47; 0.00 % | 0.84 to 0.87; 0.31 to 0.46 % | 0.877 to 0.880; 0.69 to 1.00 % | 0.889 to 0.900; 1.23 to 1.62 % |

    The news over the fight is 98 to 100 % of its level alone at every volume.
  - **The top is the question's figure.** At +2 dB the music is 4.00 dB quieter than the old 100 %, the cues alone 2.7
    (the nuke, which the compressor held at the old 100 %) to 4.0 dB quieter, 2.0 to 4.0 over a close fight, and the
    close fight 0.8 dB quieter (0.2264 for 0.2488 RMS). The fight as loud as the old 100 % would take +3.2 dB, past
    R294's bar. The law's top, measured (the volume where it is built; the close tank fight at eight places in the
    plays, twenty-four at +2 and +2.5; R294's bars: over 0.15 RMS, peaks under 0.99, under 2 % of its samples over the
    clip's knee; the news over it 98 to 100 % at +2 and at +2.69):

    | 75 % and 100 % | the fight at 100 %, RMS | its peaks | over the knee | the music against the old 100 % |
    |---|---|---|---|---|
    | +1 and +2 dB (built) | 0.2264 | 0.887 to 0.904 | 1.04 to 1.62 % | −4.0 dB |
    | +1.25 and +2.5 | 0.2362 | 0.893 to 0.909 | 1.28 to 1.90 % | −3.5 dB |
    | +1.35 and +2.69 (the fight's old rise) | 0.2397 | 0.896 to 0.910 | 1.43 to 2.00 % | −3.3 dB |
    | +1.5 and +3 | 0.2453 | 0.899 to 0.914 | 1.58 to 2.15 % | −3.0 dB |

    +2.5 dB holds the bar by a tenth of a point, on a reading that moves by where a sound starts (R315's addendum, 3):
    not taken for half a dB. The old 100 % read 1.42 to 1.85 % and 0.889 to 0.908 at those eight places. At 75 % the
    fight is bent 0.69 to 1.00 % at +1 dB and 0.82 to 1.21 % at +1.35 dB (the old 75 %: 0.99 % at the one place read).
  - **Mine, not in the item's words:**
    1. *The volume is between the compressor and the limiter, not after both.* The item: "The volume after the
       compressor." After the limiter too, the first build, a close fight's cracks above the default were left to the
       soft clip alone: at +2 dB its peaks read 0.937 to 0.982 over twenty-four places and 1.21 to 1.84 % over the knee,
       at +2.5 dB a peak of 1.012, at +2.69 dB 1.002 and 1.91 to 2.47 %. Before the limiter, it holds them as it did
       (the table). The cost is at the top of the balance: the limiter takes 0.13 dB of the fight at 100 % (13.91 dB
       over the war's music for the default's 14.04; after the limiter 14.02), nothing below. The item's bar is 1 dB
       from step to step; the test's is 0.25 dB of the default's balance at every step. What pins the place in the
       test is the fight's peak: under 0.92 at every step (0.900 at the most; 0.951 with the volume after the limiter).
    2. *25 % is half the default*, as it was for all that the compressor did not hold: the music, the news and the
       interface are what they were at 25 % (the nuke 0.1 dB quieter), a close fight 1.2 dB quieter (0.0913 for 0.1045
       RMS). "Steps even in dB" is not built: ADR-1226, the user's "Keep as built".
    3. *What "full volume" reads in the tests that were.* Their renders are at 100 %: before, the drive doubled; now
       the default's mix 2 dB up. Peaks against full scale and the clip's knee stay read there, the loudest step. Four
       tests whose bars are a sound's own level failed at the new 100 % (4 dB quieter for all the compressor does not
       hold) and are read at the default instead, where the game is what it was, each bar at half: for each the
       default's reading is half the old 100 %'s to the figures read, so no bar is nearer or further than it was. A
       fifth, which did not fail, is read so too, for its ceiling's sake.
       - R312's far front: above 300 Hz 0.006 to 0.003 (it read 0.0074 and 0.0073, now 0.0037 and 0.0036); under the
         music 0.02 to 0.01 (0.0190 and 0.0096, now 0.0095 and 0.0048); its peak 0.3 to 0.15 (0.205, now 0.103); three
         in contact 0.002 to 0.001 (0.0050, now 0.0025); none in contact, silence, 0.0001 to 0.00005 (0 read).
       - R292b's interface sounds: a peak of 0.3 to 0.15 (the refusal 0.270, now 0.135), 0.005 to 0.0025 (a click 0.0076,
         now 0.0038); a sound's end read against half as well (−66 dB of full scale), its bar 0.6 s as it was (the
         refusal 0.58 s before and now).
       - R298's and R306's music above 300 Hz: on a phone 0.015 to 0.0075 (0.0383 at the least, now 0.0191), on a desk
         0.012 to 0.006 (0.0134, now 0.0067); the phone's peak still read at 100 %.
       - R314's sections: the same two bars, at the first volumes (the timpani's phrase 0.0162 and 0.0403, now 0.0081 and
         0.0201); the quietest phrase 0.05 at 100 % to 0.025 at the default, a window's level at 100 % less the volume's
         gain there (0.0602, now 0.0302).
       - `soundBattle1938`'s far front as the running game heard it (R312): its peak 0.3 to 0.15 and its level 0.001
         to 0.0005 (0.117 and 0.0164 at the old 100 %; a game's log, a few snapshots apart from run to run).

       The tests left as they are read the new 100 %. All that the compressor did not hold is 4.0 dB quieter there, so
       its floors are that much nearer and hold: the cues 0.0170 (a town's) to 0.0841 RMS for 0.0270 to 0.1209 (bar
       0.01), a written battle sound 0.0116 at the least for 0.0182 (0.005), the rumble 0.0106 for 0.0169 (0.005), a
       music layer 0.0360 at the least for 0.0573 (0.01), the room's end after the dry cue's 0.46 s at the least for
       0.59 (0.25), `soundBattle1938`'s battle with a nuke over it 0.1047 for 0.1389 (0.02; its peak 0.882 for 0.884,
       the limiter's; a game's log, so a run's readings: 0.0950 and 0.897 in the next). Two kinds of bar are easier
       there by as much and were not
       changed: the rumble's peak (0.046 for 0.074, bar 0.6), and a sound's end, read against −60 dB of full scale, 0.04
       to 0.20 s earlier (the nuke 2.11 s for 2.28, the peace 1.44 for 1.64; the bar a cue's notes and 1.7 s). What
       the compressor held at the old 100 % is less changed (a shell 0.0550 for 0.0702, the fight above), so a ratio
       between the two moved: the quietest tank gun is 3.91 times the loudest rifles over sixteen plays of each (3.64;
       bar 3), and the loudest play of a battle sound is 0.0820 under the nuke's 0.0979 read alike (0.1136 under
       0.1323). The news over the fight at 100 %: 98 to 100 % at three places (83 to 99 %), by R294's own projection 75
       to 137 % (65 to 116 %; bar 60).
  - Also: the settings' first volume and the sound's own are `VOLUME_DEFAULT`, one constant with the drive; the music
    page's lever is the same gain (`tools/musicPage`). `Sound.masterGain` is `outGain` (the volume's) and `driveGain`.

- **Addendum (R317, 8 December 2026): (5) as built.**
  - A ninth cue, the alarm, second of `CUES`. A bomber stopped short (`NukeIntercepted`, R133: "the nuclear cue, as the
    strike it was") and a new nuclear power (`NuclearPower`, PLAN 7.37i: "the nuclear cue") ask for it; the nuke's blast
    is a strike's alone (`NukeCasualties`), and of a strike and either of the two in one message the blast is heard,
    by the cues' order. `nuclearPower1938.test.ts`, 7.37i's own test, reads the alarm.
  - The sound: an air-raid siren winding up. Two sawtooth voices 6 to 5 apart (a minor third, as two rows of ports on
    one rotor give), each one glide up an octave in 1.45 s (B flat to B flat, D flat to D flat), swelling for 0.6 s,
    held, and let go over the last quarter second; the filter opens with the pitch, three to four times it (a hoot,
    where the war's bugle is brassy at six times its first note's); 40 % of it in the room. One glide a voice: a
    wail's fall would be a second note joined to the first, and that was not tried.
  - Its level (`soundRender`, at 100 %): 0.0485 RMS over its notes, 0.0391 of it above 300 Hz (81 %; 80 and 82 % at
    the ends of a play's detune). The nuke has 0.0516 of its 0.0841 there, so of "the nuke a tenth over it" the bar
    above 300 Hz is the one that binds: 1.32 as written, 1.29 at the nearest pair of the two plays' pitches (over the
    whole range 1.73). Drafts at a level held from the start read 0.076 RMS and 0.068 above 300 Hz, over that bar.
    By an ear's weighting (A, read in a scratch harness with the context warm) it is as loud as the war's call over
    its notes (−28.5 dB for −28.6) and at its loudest 0.37 s is 3 dB under the war's and 6.5 dB under the blast's
    (−26.7, −23.5 and −20.2 dB). Over a close tank fight it keeps 99 % of its level alone (R294's projection) and
    100 % at three places in the plays (R315's).
  - **Mine, not in the item's words:**
    1. *The alarm is outside the loud cues' bucket, as the nuke is* (`NUCLEAR_CUES`). Its two events were the nuke's
       and always sounded. In the bucket ((3): three with no wait, then one in 5 s) a new nuclear power can be
       dropped: with the bucket empty an alarm is held, none of three sounding after a burst of three in the pace's
       test under that mutation. So the bucket is as it was for the two. One thing does change in when a cue
       sounds, by the cooldown, which holds a cue behind one as loud or louder: a strike within 1.2 s of a bomber
       stopped was held behind that event's blast, the same cue, and now sounds at once over the alarm, a louder
       cue never waiting (the pace's test: an alarm, a nuke 0.1 s later, both sound). An alarm within 1.2 s after
       a blast is held as it was. The user may change either.
    2. *A test of what the alarm is* (`soundRender`). The item asked for "its bars as every cue's": those are the loops
       over `CUES` (R292a, R292d, R310a, R294, R315), which have it by its place in the list. Its own test reads that
       its pitch rises (the period after which its two voices come round together is 17.4 ms at 0.4 s and 12.5 ms at
       1.1 s, 5.7 semitones; the bar a third of an octave), that it swells (its first 0.3 s 29 % of its 0.3 s from
       0.7 s; bar 40 %), that its loudest tenth of a second is 34 % of the blast's (bar half), and that the nuke is a
       tenth over it above 300 Hz at every pair of the detune's ends, where R310a's test reads the written pitch. A
       first measure of the rise, where the loudness lies between 150 and 1,200 Hz, read 2.9 semitones with no rise at
       all (the filter's opening moves it) for 4.2 with it: dropped for the period, which reads 0.0 and 5.7.
    3. *R316's test of the default* holds each cue to main's figure from before R316. The alarm has none: it is read
       there by R294's bar alone (100.0 % of its level over the fight), the eight that were as they were.
  - The alarm reads 99 % against itself placed elsewhere in a render (R294's projection with no fight in it), where
    ROADMAP's list has a struck tone at 51 to 97 % by the tick at 440 Hz. Why a gliding note is spared was not looked
    for.

- **Addendum (R318, 8 December 2026): "A sound for your nation" as built.** The question's words: "Alerts of the nation
  you play (a war declared on you, your capital taken) get a sound of their own; today they sound as any nation's
  news. Small." The item's: "A short call before the news's own cue, on the cues' channel, once an alert."
  - The call (`CALL_NOTES`): a field telephone's ring cut short. Two small gongs a minor third apart (1,250 and
    1,500 Hz) struck in turn, nine strokes 28 ms apart as a ringer's armature gives, each a sine ringing up to a tenth
    of a second with a partial of its own at 2.76 times its pitch; 0.29 s of notes, 3 % of it in the room (the
    interface sounds' share). By the interface sounds' bars at the default volume (R292b as R316 left it): peak 0.069
    (bar 0.15), 0.0145 RMS over its notes (floor 0.0025), over 0.47 s in (bar 0.6). Under the war's cue: 0.0145 for
    its 0.0261, and with the context warm, as the game's is, 0.0165 for 0.0276; by an ear's weighting (A, in a
    scratch harness, warm) −35.0 dB for the war's −32.0, beside a press's −33.0, an order's −34.7 and a selection's
    −37.9. 99 % of its loudness is above 300 Hz: a phone plays all of it.
  - When (`callOfAlerts`): a statistics message with an alert's row not told before, by a mark of the alerts' own
    beside the ticker's (an alert's row need not be on the ticker: a war joined is not). A world's first message is
    its past, so a load calls for nothing. None watching: the worker sends alerts of a nation played alone. None with
    the event sounds off, muted or the sounds at 0, and what came then counts as told.
  - Then the cue, when the call's notes are over (0.29 s after the call began); the battles are down once under both
    (R294's dip, from the call's start).
  - **Mine, not in the item's words:**
    1. *The sound.* Nothing else in the game rings: the cues are a bugle, bells, drums, a knock, an engine, a siren
       and a blast, the interface's sounds blips and ticks. First drafts with 5 % of it in the room and 0.3 s of
       notes were over 0.60 to 0.76 s in, past the bar (0.6): settled at the interface's 3 % and 0.29 s. A draft with
       the two gongs held under the strokes read strokes of 24 to 41 thousandths where 38 each was written: see 9.
    2. *The cue after the call is the alert's own, before another nation's louder news* (`cueOfNews`). One cue a
       message is the rule (ADR-1219), the first of the cues among its news: a peace of the played nation's in a
       message with another nation's war would be the call and then the bugle. Three are not put aside for the
       alert's own (`OVER_ALERT`): a strike's blast and the alarm, as they always sound, and the bell of a nation's
       end; of the alert's own and such a one the first of the cues, so its own war is before the bell. Read over
       eight years of two 1938 worlds (seeds 99 and 7), each of the twelve nations told the most taken as the one
       played, a message a second. At a day a second 288 and 339 messages have an alert. In 7 and 18 of them the
       message's cue is the bell over the alert's peace or capital, and in 7 and 16 of those the end is of the other
       nation of the alert (a capital it took, a nation it annexed at the peace) or, twice in seed 7, the played
       nation's own, which is no alert (R281). A first build put the bell aside too, and the played nation's end
       would have been the call and the peace's bells: found by reading whose end each bell was, before the commit.
       As built the cue differs from the one the cues' order gives in 4 and 8 messages at a day a second (another
       nation's war or capital put aside), in 15 and 37 of 276 and 318 at four days a second, in 59 and 70 of 221
       and 242 at Max; those louder cues are not heard, their rows on the ticker as they were. Not closed: with
       another nation's war in the message the bell is not its cue, and the played nation's own end is then the call
       and its peace's or its capital's cue (neither of the 2 at a day a second, 1 at 256 h a second, both at Max;
       before R318 the bugle of that war). The end as an alert of its own is on ROADMAP's Found list.
    3. *A war joined has the war's cue after the call* (`cueOfAlert`). Its row has no cue (every nation's joining
       would sound). In the worlds read every joining came in a message whose cue was the war's (57 and 31 at a
       day a second); alone it would have been a call and nothing after.
    4. *The call's pace is its own* (`paceCall`): three with no wait, then one in 5 s (the loud cues' figures, a
       bucket apart from theirs), and none while one rings. "Once an alert" holds at a day a second: every message
       with an alert keeps its call in both worlds. At four days a second 98 and 95 % keep it, at 256 h a second 87
       and 84 %, at Max 70 and 69 %, 14 calls in a minute at the most. A call for every one: 24 and 28 in a minute
       at Max. One in 5 s: 91 and 86 % at a day a second. Two, then one in 5 s: 100 and 99 %, 93 and 90 %, 81 and
       76 %, 62 and 61 %.
    5. *Call and cue each by its own pace.* The cue goes by the news's pace and cooldown as every cue does. So a
       call can sound with its cue held (a second war on the played nation within the first's bugle) and a cue with
       its call held, as any nation's news.
    6. *One call a message*, whatever the number of its alerts, with the first of the cues among theirs after it.
    7. *The music stays up under the call* and goes down when the cue begins, under a cue that takes it down
       (R311). Over the war's music at its fullest the call is 9.3 to 11.9 dB over the music in its gongs' band
       (1.0 to 1.9 kHz) at eight places, and reads 0.0165 RMS over it as alone. The battles do dip under it: over
       a close tank fight the call is 0.1 to 4.0 dB over the fight in that band with the dip, and from level with
       it to 6.9 dB under with none.
    8. *Played as written.* A cue's variation (R292a) keeps a sound heard twice from being the same twice; the call
       is a signal, the same each time, as the interface's sounds are. `plays` counts none of it: the cues vary as
       they did.
    9. *No held tone under the strokes.* An oscillator given its pitch by `setValueAtTime` at its start plays to its
       render block's end at the default 440 Hz (ROADMAP's Found list), so its phase after is by where it began: two
       notes of one pitch written a whole number of cycles apart read 0.37 to 1.96 of one's peak together, where
       2.00 is written (with the pitch set outright, 2.00). So each stroke rings alone: when a gong is struck again
       its last stroke is under a thirtieth of its peak (`sound.test.ts`).
    10. *Counted apart* (`called`): `asked`, `sounded` and `held` are the cues' as before, and the tests that count
        cues read what they read.
    11. *Bars beside the item's* (`soundRender`): half its loudness or more above 300 Hz, as R310a asks of a cue;
        under the war's cue warm as well as cold (a new context's first tenth of a second is quiet and the call is
        nearly all in it); nine strokes 24 to 32 ms apart, read warm. `music.test.ts`: when the music goes down.
    12. *By the "Event sounds" switch*, with the cue it calls for, not "Interface sounds": it is news. R320's
        hidden page will hold both at the one place.
- **Addendum (R319, 8 December 2026): (4) as built.** The question's words: "War on the nation you play takes 36 to
  90 game days to lead the music: 14 to 36 minutes at x1. Eases your own nation's change in real seconds; changes
  ADR-1220 (2)." The item's: "Played, it eases in real seconds (a constant of 6 s); watching as before."
  - With a nation played and living (`playerTension` gives it a tension of its own) the tension eases toward that
    over seconds of the clock (`easePlayed`, `TENSION_SECONDS` 6): the same at each of the nine speeds and with the
    game paused. Watching, and from a played nation's end on, the world's eases over the game's month as it did
    (`easeTension`). A new world, a load and a change of the nation played start from their own at once, as before.
  - ADR-1221's "otherwise it eases over a month as before" no longer holds for a nation played; ADR-1220 (2)'s month
    holds watching.
  - The figures (`layerLevels`: the crisis leads above a tension of 0.29, the war above 0.72). War coming to the
    nation played in a quiet world, from 0.05 to 0.875 (half its men on its fronts): the crisis leads after 2.1 s
    and the war after 9.9 s, at every speed and paused; by its men there (to 0.75, to 1) the crisis after 2.5 to
    1.7 s and the war after 18.1 to 7.2 s. By the game's month, as it was: the crisis after 9 to 13 days and the
    war after 36 to 90 (49 to 0.875): as many seconds at a day a second, and the war after 14 to 36 minutes at an
    hour a second. These are the tension's, as the item's bars and the review's figures are. The layers' faders
    glide to it (1.2 s, before as now): read in a render of the game's graph with the tension told as the game
    tells it, they have the crisis lead 3.4 s after the war came and the war 11.4 s (to 0.75 and to 1: 4.0 and
    3.2 s, 19.6 and 8.8 s), where the month at a day a second gave 11.2 and 50.2 s.
  - **Mine, not in the item's words:**
    1. *The clock moves it between the statistics.* A statistics message comes once a second at the most, and
       none with the game paused. The sound keeps what the tension eases toward and the second it was last moved
       (`tensionTo`, `tensionAt`) and moves it when it is read (`tensionMoved`; two eases in a row are one over
       their sum); the music's own timer (every 0.2 s, `musicStep`) tells the music when it has moved. So a war
       declared on the nation played is heard with the game paused after it, where no message more comes.
    2. *A message moves nothing by itself.* It says what the tension eases toward; the tension at it is what the
       clock made of the old one. By the month, the message that brought a war moved the tension by the hours
       since the last message toward the new figure: up to 57 % of the way at once at 600 h a message.
    3. *The world's part with it.* A played nation's tension has the world's in it (at peace half the world's, at
       war 0.5 and half the world's): one figure, eased by the clock. The review's words, "the nation's own change
       could ease in real seconds and the world's stay as it is", read either way; here the world's stays as it
       is watching.
    4. *The played nation's end.* The message at which it is no longer living moves nothing, as the seconds
       before it were the clock's; from there the world's by the game's month (ADR-1221's watching).
    5. *`music1938`.* The item's AT named R298's and R304's cases "at their new values, read after the ease".
       R298's browser case stands as it was, green: its figures are read at the message after `setPlayer`, which
       starts from the new nation's at once, so no ease is in them. `music1938` has no case of R304: its cases are
       `playerTension`'s in `music.test.ts`, with no ease in them either. What the rule did change is R298's unit
       case ("its war over, a year of the game all the way"): now a minute of the clock all the way, and a year of
       the game in no time moving nothing.
    6. *The browser case has no bar in seconds.* Sweden played, Germany's war on it, the game paused: it waits
       until the layers are within 0.05 of the levels of the statistics' tension, with no statistics message
       more. A loaded machine's clock is not a test's to judge; the seconds are `music.test.ts`'s, a clock given.
    7. *Later at the two fastest speeds.* A month of the game is 7.5 s of the clock at 96 h a second, 2.8 s at
       256 h a second and less at Max (1.2 s at 600 h a second). So at 256 h a second and at Max the played
       nation's music now answers later than it did, and later than it does watching: to 0.875 the layers had the
       war lead 5.4 s after it came at 256 h a second and 2.6 s at 600 (the same render, a message a second),
       and have it lead 11.4 s after now. The item's bars ask it ("at every speed from ×1 to Max"; "a war of two
       seconds of real time (Max) moves the tension by a third of the way or less": by the month it moved 81 % of
       the way there, and back as fast; now 28 %). The question's words said "sooner" and showed the slow speeds
       alone: the user may change it (the quicker of the two eases at each speed is the other rule).
    8. *What holds the constant.* The item's two bars hold it between 4.9 and 7.3 s (a third of the way in two
       seconds; the war within 12 s to 0.875): with the constant's own assertion out, 3, 4, 9 and 12 s are each
       red.
    9. *The fall is as quick, and what it eases toward is no single step.* Every bar, sample and figure above is
       of the tension going up. Down it is the same ease. A war of the played nation's counts as fought for ten
       days after a battle (ADR-1221), 10 s of the clock at a day a second: when that ends, from 0.875 to 0.55,
       the crisis leads again after 4.0 s (by the month 20 days), and a battle after it has the war lead again
       after 4.3 s; its peace from there, to 0.05, has the peace lead after 4.4 s (22 days). So where the fighting
       comes and goes by more than ten days the music now goes with it, which the month smoothed. Computed from
       the rules; how often it does so was not read in a running game.
- **Addendum (R320, 8 December 2026): (9) as built.** The question's words: "In a hidden tab the music and the
  battles stop but the news cues go on. Silences them too." The item's: "Hidden, no cue and no interface sound; the
  news it missed is not sounded when the page is shown again."
  - A hidden page (`document.hidden`: a tab behind another, a window put away) is as one with its sounds off: no cue
    is asked for, and what came then counts as heard, so the page shown again is silent about what it missed and
    sounds the next new row. One reading of the flag for all of the sound (`Sound.hidden`): the battles and the
    music read it as they did.
  - In the running game, the flag forced (`sound1938`, 20 s at a day a second and 20 s at Max; run alone): the
    replay ran 614 days and brought 145 rows of news, 1938 seed 99 ran 301 days and brought 291; no cue asked for
    in either. The rule before asked for 10 and 6 cues of the news in those seconds.
  - **Mine, not in the item's words:**
    1. *The call too* (R318's addendum, 12): no call from a hidden page, and an alert that came then counts as
       told, by the same line as the cue.
    2. *A cue asked for outright too* (`Sound.play`, the settings' volume chosen): nothing from a hidden page. No
       one chooses a volume there; the line is for whatever asks.
    3. *No pace is drawn on.* News that came hidden takes nothing of the loud cues' three, the soft cues' gap, the
       cooldown or the calls' three, and is not counted as held: the page shown again has them as the clock left
       them.
    4. *A cue begun before the page was hidden rings out* (the longest a few seconds). The music falls in half a
       second and the rumble by its hold, as they did.
    5. *Nothing is done at the page shown.* The flag is read when a sound is asked for; no listener waits for the
       page. The first message after it sounds its own news, a second's at the most. Messages held up while hidden
       and handed over after the page is shown would sound as new, paced as any; not seen, and not looked for
       beyond the forced flag (8).
    6. *The interface's sounds by a line of their own* (`Sound.ui`): a press cannot reach a hidden page, a refusal
       told by the worker can.
    7. *The test's control.* A test's page is never hidden: the spec sets `document.hidden` and `visibilityState`
       and sends `visibilitychange`, as the review did. That the game reads it so is seen by its music, whose notes
       stop: the first reading of ADR-1220 (5)'s hidden rule in a browser, red with the music left playing.
    8. *A real background tab is still untried.* The review said so of its own figures. Tried here once, in the
       app's browser pane on the dev build: with another tab in front, and with the pane itself reported hidden,
       the game's `document.hidden` stayed false and its `visibilityState` visible. The pane hides no page, so
       the line was never met there. Not tried in a browser's own window.
    9. *No sample:* no sound is changed.

- **Addendum (R321a, 8 December 2026): (10) as built, the clock's sounds.** The question's words: "Pause and the
  speed keys make no sound and the title screen is silent. Adds small sounds for the keys, and the peace music on
  the title after the first press." The item's: "a pause (a falling pair, a rising one to go on) and the speed's
  tick, higher the faster." The title's music is R321b.
  - Three interface sounds more (`UI_NOTES`). The pause: two soft notes falling a fourth, D5 to A4, 0.29 s. The
    go: the same two rising. The speed's tick: one note of 0.09 s with its octave, at the pitch of the level the
    speed is set to (`speedPitch`). They are asked for where the clock is changed (`Hud.togglePause`, and
    `Hud.setSpeedLevel` when the level is another), so by key as by button, and are interface sounds in all else:
    "Interface sounds" turns them off, a hidden page asks for none (R320), `uiAsked` records them.
  - Measured through the game's graph at the default volume, the context warm (A-weighted, the loudest 0.37 s):
    the pause −38.5 dB and the go −37.7 dB, between the select (−41.0) and the order (−34.3), by the click (−39.2)
    and the refusal (−38.3); the tick −41.5 dB at the slowest, −38.1 dB at the default speed, −36.7 dB at Max.
    Through a phone's speaker (a high-pass at 300 Hz) each is within 0.7 dB of that: none has a note under 440 Hz.
    Against the war's music at full tension (the sound alone against the music alone around its notes, the median
    of eight places in the music): the pause −2.2 dB, the go −1.2 dB, the tick −5.2 dB at the slowest, −1.9 dB at
    the default speed and −0.5 dB at Max, where the older four stand from −4.9 dB (the select) to +2.1 dB (the
    order).
  - **Mine, not in the question's or the item's words:**
    1. *Whoever pauses, the pause sounds.* Once the game has opened every pause and resume goes by `togglePause`
       and every change of the speed by `setSpeedLevel` (read over `src`): Space, the bar's button, an alert's, the
       time-lapse opening on a running game, a nuclear strike where the settings say so. So each sounds (the
       time-lapse's in `soundUi1938`; the strike's by the same call, not run: there the pause comes with the
       blast's cue). As the game opens its state is set, not changed (`?paused`, the stored pause and speed, a game
       booted again after a lost WebGL context going on as it ran): no sound, read of the page as opened. With the
       time-lapse open Space plays it and not the game: no sound of the clock's.
    2. *One sound a press.* Every control clicks (R292b), by a listener that comes before the control's own. The
       bar's pause, its two speed buttons and an alert's pause are marked to have their own sound alone
       (`data-own-sound`), so a key and its button sound alike. The time-lapse's button is a control like any: its
       click, with the pause under way, as a press that selects is a click and the select.
    3. *Where they stand among the seven* (`UI_SOUNDS`; of two within 80 ms the second is heard only when it
       stands before the first): refused, order, pause, go, select, speed, click. The four older ones as they
       stood. So within 80 ms a pause after a go is heard and a go after a pause is not, and of two ticks the
       first alone. No hand presses twice in 80 ms; a key held does (4).
    4. *A key held repeats faster than the gap.* Run once by a probe (Chromium, the key's repeats sent 33 ms
       apart and come 37 to 51 ms apart; a keyboard's own repeat not tried). Of the eight ticks of `.` held from
       the slowest to Max four were asked for, the last of them the level's before Max; with the repeats about
       32 ms apart four again, the last Max's. The bar shows the level. Space held paused and went on 31 times in
       1.8 s, as it did in silence before, and asked for 17 sounds, 16 of them the pause: each pause is heard
       and each go but the first held back (3). Neither is built for; the held Space is on the Found list.
    5. *The notes.* The pause and the go are D and A, the home and the fifth of the music's two keys (D major at
       peace, D minor at war). The tick climbs the four notes both keys share (A, D, E, G) from A4: a whole tone to
       a fourth a level, the default speed an octave up, Max two (1,760 Hz). First written otherwise: the pair on
       a fifth (E5 and A4, 0.1 s apart) and the tick up a major scale from C5, a ninth in all. That go was the
       order's own figure an octave down (A to E, rising, nearly as fast); two of that scale's steps were a semitone and
       three of its notes are in one of the music's keys only. Rewritten before the sample: a fourth, 0.13 s
       apart, with no squelch, an octave under the order.
    6. *The tick carries its pitch.* Its note falls to silence in 0.09 s, where a pitch could be lost: in a render
       each level's tick is loudest at its own pitch by 16.5 dB at least over any other level's (`soundRender`'s
       bar: 6 dB). At 0.06 s on the first scale the least was 6.1 dB.
    7. *The tick and the select are of a kind*: a soft triangle with a high sine, the tick a steady note, the
       select a glide up a fourth, and at the middle speeds in the same octave. Not told apart by a measure: put
       side by side in the sample for the user's ear.
    8. *A little louder the faster*: 4.8 dB from the slowest to Max, A-weighted. The notes are the same at every
       level; the ear hears the higher ones better. Left so.
    9. *Space with a control in focus* (after a press of the bar): in Chromium it pauses once and presses nothing,
       one sound. Read once by a probe; the browser case presses its keys so, after a button. *The first key on a
       page opened by its address* sounds as well: by a probe, Space alone there made the audio in that press and
       its go was played (`uiSounded` 1), and the `.` after it.
    10. *The samples* (`.cache/soundReview/`, five): the pause and the go; the nine levels up and down; each beside
        what it could be taken for (the go by an order and a selection, the pause by a refusal, the tick by a click
        and a selection); over the war's music; and as a phone plays them.

## ADR-1224 · 2026-12-06 · accepted (the user's decision) · R307, R308: three volumes, the event sounds a switch, one way to the main menu

- **Context.** The user: "can we add an option to also turn off the event cues? I'm trying to listen to just the music…
  Even at Sound Volume 25% and Music Volume 100%, the event cues are overpowering. Can there be a Main Volume vs. Sound
  Volume and Music Volume? We don't need mute sound, just have 0% sound as a sound volume option", "Also remove Music
  checkbox, just have 0% option", and "remove the New Game button in Settings and change it to Main menu (removing the
  other Main menu button)". The sound's volume was the master's, the music's under it: no way to lower the cues alone.
- **Decision (R307):** three volumes, each 0, 25, 50, 75 or 100 %: the main (the master, the old key `warsim.volume`, 50 %
  at first), the sounds' (the news's cues, the interface's and the battles' sounds and their room, a channel of its own,
  `warsim.soundVolume`, 100 %), the music's (100 %; it goes to the master by its own way). "Event sounds" switches the
  news's cues (`warsim.cues`, on); the interface's and the battles' switches stay. No mute and no music switch: a main
  volume of 0 is silence, a music volume of 0 no music. A game kept before: a mute is read once as the main volume at 0, the
  music turned off as its volume at 0, and the old keys are gone. Choosing the main or the sounds' volume plays the peace
  cue, as the volume did. A volume not kept is its default (`Number(null)` is 0, now a volume).
- **Decision (R308):** the Settings panel's new-game part (the seed, the options, "New game") is gone; a new game is made on
  the title screen. Where its button was, "Main menu", asking as before (Leave or Stay); the Main menu button beside
  Screenshot is gone. The panel still says the game's seed.
- **Consequences.** The tests of the in-game new game (the seed, the options, the replay's note in the panel) go with it, or
  move to the title screen's form where that has them.

## ADR-1223 · 2026-12-06 · accepted (the user's ask) · R301: a battle beside the title's name

- **Context.** R287 put six powers' balls beside the name (ADR-1214), R300 made each move. The user: "what if we just have
  one countryball of the same type on each side and they can fight each other like in a battle, it can be random (or
  cycled) per page load".
- **Decision.** Two balls of one arm face each other across a field and fire in turn: riflemen France and Germany, tanks
  Germany and the Soviet Union, ships Japan and the United States. Cycled, not random, so each load shows the next
  (`warsim.titleBattle`); a first visit picks at random. CSS alone on R287's images: one round of keyframes a side, side b
  half a round later and mirrored by `--look`, so each is hit as the other's shot lands; a shot is a path as wide as the
  field carrying its dot. No sound: the title's audio is not started by the page.
- **Consequences.** The head shows two balls, not six; on a phone the same two, smaller. Reduced motion stops it all.

---

## ADR-1222 · 2026-12-06 · accepted (the user's report) · R299: the Diplomacy toggle on every touch screen

- **Context.** PLAN 7.175d gave a phone a Diplomacy toggle in the bar: a long press does not reach the page on an iPhone,
  and on a touch screen it is the selection box; a nation's menu is opened by the toggle and a tap. It was shown at a phone's
  size alone (`usePhone`), so an iPad, wider, had no way to a nation's menu.
- **Decision (the user's report, 6 December 2026):** "I think we need diplomacy button on iPad too because there's no right
  click or long press just like in iPhone Safari." The toggle is shown at a phone's size or on a touch screen with no
  mouse (`TOUCH_QUERY`, `(hover: none) and (pointer: coarse)`, the map's own `touchScreen`), while the player's controls are
  there, as on a phone. A desk with a mouse has none (its right click opens the menu).
- **Consequences.** A touch laptop shows the toggle too (its touch has no menu either; its mouse's right click still opens it).
- **Addendum (the user's, the same day):** "Can we detect iPad with trackpad? That also doesn't have right click." Its
  primary pointer is then fine and hovers, so the first query missed it. Now any coarse pointer (`(any-pointer: coarse)`:
  the screen is there with a trackpad attached), or an iPad by its user agent (`isIPad`: "iPad", or iPadOS Safari's
  "Macintosh" with touch points; a Mac has none).

## ADR-1221 · 2026-12-06 · accepted (the user's decision) · R298: the music follows the nation played

- **Context.** R297's tension is the whole world's: the land at war. Counting every war leans a random world toward war (seed 7's
  peace silent from 1938 to 1947), whatever the nation a player plays is doing.
- **Decision (the user's, 6 December 2026):** "If an active country is controlled, can we tune music around that?", and "Yes" to
  the proposal below. With a nation played (`nationStats.player` not 0, living), the tension is its own:
  1. at peace: half the world's tension (a world war next door is heard as unease, not as war);
  2. at war, none of its wars fought within ten days (`WarStat.fought`): 0.5 (the crisis), or half the world's if higher;
  3. at war and fought: 0.75, up to 1 by the share of its men on its land fronts (`PlayerFront.mine` over its `men`, at most 1).
     The fronts' `mine` are summed as the fronts list gives them: a formation near two fronts counts at each (measured on
     Germany's fought days of 1938 to 1941, seed 99: the share's median 0.59, at 1 or more on 23 %); kept, no protocol change.
  Watching (no nation played, or the one played dead): the world's, as R297. A change of the nation played starts the tension
  from the new one's at once, as a new world does; otherwise it eases over a month as before. No sim, worker or protocol change.
- **Consequences.** In a random world a player out of the fighting hears the peace however much of the world is at war; the
  world's own measure is unchanged for watching and for the replay.
- **Addendum (the user's, 6 December 2026, while R298 was built):** "Can we also make music on the default without having to
  choose it in settings?" The music is on unless turned off (`warsim.music` read as the UI and battle sounds are: on unless
  '0'); a player who turned it off keeps it off. It sounds only after the first press, as every sound. The bench keeps it
  off unless `--music`, so its records stay comparable with R297's (where music cost T0 0.5 % and T2 2 %).
- **Addendum 2 (the user's, the same day):** "Does it start on click from the main menu?" No: it waited for a press in the
  game. Now the game tries its audio as it opens (`Sound.tryEarly`): Chromium counts the title screen's press on the same
  site, so the music and every sound run at once; a browser that holds it (Safari, Firefox may) has the audio let go, and
  the first press in the game makes it as before (a context held from before would resume only after that press's sound).
- **Addendum 3 (the user's report, the same day):** "On mobile I hear the sound effects but not the music at all." A
  phone's speaker gives little under about 300 Hz, where the music's basses, drones, heartbeat and strings are: above 300 Hz
  the music measured 0.0045 to 0.009 RMS against 0.022 for the quietest cue and 0.065 to 0.088 for the news. On a touch
  screen (`(hover: none) and (pointer: coarse)`) the music's part under 280 Hz also goes through a shaper (`tanh`, drive
  30) whose harmonics over 300 Hz are added (gain 0.2): the bass heard by its harmonics, as a phone's own enhancer does.
  Above 300 Hz the music is then 0.020 to 0.026, peaks under 0.4, the news still 88 to 97 % of its level over it. The
  notes are the same, and a desk's music is unchanged.
- **Addendum 4 (the user's report, the same day, R304):** "it sounds mostly like Crisis throughout WW2 on the history
  replay." Played, rule 2 held a nation at war unfought at 0.5, and the replay's wars move borders by its track and seldom
  meet in battle: Germany, Britain and the Soviet Union at 0.5 to 0.67 a year in 1940 to 1945, the war the loudest layer on
  0 to 9 % of the days of 1942 and 1943 (the layers cross near 0.72). Rules 2 and 3 become: at war, 0.5 + half the world's
  (at most 1); fought, the higher of that and 0.75 + 0.25 × the share on its fronts. A war of its own in a quiet world is
  still mostly the crisis (the world's 0.3: 0.65); in a world war it is the war (the replay's 1940 to 1944 played as Germany
  or Britain: the war loudest every day). A nation at peace and watching are unchanged.
- **Addendum (R333, 9 December 2026): sound at once only on a page a press opened.** Critic run 96 (R96-N5): on a
  direct link `tryEarly` made the audio before any press and Chromium warned ("The AudioContext was not allowed to
  start", in every page log); it ran after the first press, no sound lost. Measured on HEAD (chromium, six cases):
  the context runs at once only after the title's start and after a game's Main menu; a direct link, a reload after
  a press and a link typed in the same tab after a press each made a suspended context and a warning.
  `navigator.userActivation.hasBeenActive` was true in all six, so it cannot tell them apart. The rule: every press
  on either page marks the tab (`markPress`, capture phase, before the start's handler leaves the page), and a page
  tries early only if the mark is there, its navigation is a plain one (not a reload, not the history's) and its
  referrer is this site; the mark is taken as the page opens (`pressCarried`). Given up: a browser set by its user to
  let this site sound on a direct link now waits for a press there too (ADR-1221's "at once if the browser lets this
  page sound"; not measured, the suite is Chromium's). The game's own reboot after a lost WebGL context, started by
  no press, by `location.reload()` is no longer tried early, and by `location.replace()` is tried as before when a
  press marked the tab.

## ADR-1220 · 2026-12-06 · accepted (the user's decision) · R297: music made in code, ambient only, mixed by the world's tension [AoC-DEVIATION lifted in part]

- **Context.** ADR-212 left music out ("no sound file: nothing to license, nothing to load"; PARITY row 79 partial). The user
  asked what the options were (6 December 2026): music made in code, licensed CC0 or CC-BY tracks, public-domain recordings of
  the period, tracks of their own or from a generator, or the player's own files. To hear the first before choosing, five
  sketches were made in Web Audio on a page outside the repo (no file, no library): a peacetime pad in D major with stray bells
  ("Quiet years"), a drone, a heartbeat and high clashing tones ("Crisis"), low strings, timpani and brass swells in D minor at
  96 bpm ("Mobilisation"), a written march tune with snare and tuba ("Parade"), and the first three at once mixed by a tension
  lever ("Following the world").
- **Decision (the user's, 6 December 2026):** "The first three sound good... Yes, I don't like Parade". Music is made in code like
  the cues, ambient: chords, drones and pulses, no written melody (the march is not taken). No sound file, so ADR-212's reason
  holds and nothing goes to DATA_SOURCES.md.
- **How it plays (taken here, the user may change any):**
  1. Three layers, peace, crisis and war, play together on a music channel of the existing graph (`src/app/sound.ts`), each at a
     level set by the world's tension *t* in 0..1: peace max(0, 1 − 1.6 t), crisis max(0, 1 − 2.2 |t − 0.5|), war
     max(0, (t − 0.4) / 0.6), each gliding to its level (a time constant of about 1.2 s), as in the sketch.
  2. *t* is read from what the view already has (`nationStats`, no sim, worker or protocol change): at first the share of the
     living nations' land held by nations in a war with fighting, eased over game months so a short war does not swing it. The
     item measures it over the replay and two random seeds and may change the measure, recorded here.
  3. The notes' choices (which bell, when) come from a hash of a count, not `Math.random`, as the cues' variation (R292a), so a
     test can read them.
  4. Ducked under a news cue as the battles are (`duckBattle`); the battles and the interface are not ducked by it.
  5. A setting "Music" with its own volume, **off by default** (the user was not sure they would like music; on is one change).
     It starts at the first press like every sound (ADR-212 (5)); it fades out when the page is hidden and back in when shown.
- **Consequences.** PARITY row 79's "no music" no longer holds (the record is frozen; CHANGELOG says it). A frame pays for the
  music's scheduler: measured in the item against `npm run bench -- G`.
- **What R297 measured and changed:** the first measure (land in a war fought within ten days, `WarStat.fought`) gave the
  replay's 1942 a tension of 0.27 with 60 % of the land at war: its wars move borders by the track and seldom meet in battle, and
  the war layer never played in the Second World War. Every war waged counts now, fought or not: the replay 1.00 from 1942 to
  1944, 0.04 in 1946; in a random world the fought share is half to nine tenths of it and moves with it. `MUSIC_GAIN` 0.55:
  each layer 0.029 to 0.035 RMS at full volume, the cues 0.03 (town) to 0.09 (nuke), the war's 0.052. The music's own volume is
  full at first (ADR-1220 (5) named none): at the sound's first 50 % each layer is 0.015 to 0.017 RMS, the war cue about 0.026;
  at a half of both the music fell to 0.008, under the AT's floor. The music has its own room (a second convolver of the same
  echo) so that its echo follows its volume and duck; its duck is to 0.35 under a cue. Its part of the graph is made when it is
  first turned on, not at the press: with the music off the graph is as it was. `Note.release` (held, then a straight fall) and
  `Note.lpTo` (a lowpass opening) are new, for its pads and brass. `npm run bench -- G --music` plays it through the stages.
- **Addendum (the user's report, 6 December 2026, R305):** "the music is too quiet, even on PC." `MUSIC_GAIN` 1.1, twice:
  each layer 0.059 to 0.069 RMS at full volume (peaks at most 0.53), 0.029 to 0.035 at the settings' first volumes, about
  the quieter cues' level; the news still 88 to 97 % of its level over it (its duck to 0.35 unchanged).
- **Addendum 2 (the user's yes, the same day, R306):** the war brightened for small speakers: high strings holding each
  bar's chord an octave up, the octave strings and the brass louder and more open. Above 300 Hz the war 0.0158 RMS (was
  0.0089), the peace 0.0183; its notes otherwise the same.

## ADR-1219 · 2026-12-05 · accepted (the user's decision) · R292: the sound, richer, mixed, the interface's and the battles'

- **Decision (the user's, 5 December 2026):** "Let's improve the sound effects for the game"; of four parts offered, all four:
  richer cues, variety and mix, interface and order sounds, and battle ambience by zoom. Batch 66, before Batch 64's R276.
- **The graph (R292a):** every sound is made in code as before (no file is loaded). A note is an oscillator or a filtered white
  noise (`Note.wave` `noise`, its filter at `hz`), an oscillator may have a lowpass (`lp`), and each its own rise (`attack`). Every
  note goes to its channel and by its cue's share (`CUE_WET`) to a room: a convolver whose 1.6 s echo is decaying noise made from
  a hash. Channels and room go to the master gain, the volume (0 muted: a sound under way is taken down at once, where the volume
  was read when a note began), and that through a compressor (−14 dB, 6:1) to the speakers.
- **The cooldown (R292a):** a cue of the news sounds unless one as loud or louder (no later in `CUES`) began less than 80 % of that
  cue's length before (`cueSounds`); `Sound.held` counts the rest. A louder one never waits. `asked` is what the news asked for and
  sounded, as before; the settings' volume preview is not held.
- **The variation (R292a):** each cue played is detuned by up to ±30 cents and its gain lowered by up to 15 %, every note alike,
  from a hash of the count of cues played (no `Math.random`).
- **The interface (R292b):** four sounds on a channel of their own (`UI_NOTES`): a press of a control (a button, a select, a tab,
  a box: one listener on the page's clicks, not the map's), a formation or nation selected (or more of the played nation's), an
  order of a formation or a wing as it is sent (`SimClient.onCommands`), a refusal as it is told (`onRefused`, an order's news
  `refused`). Of two within 80 ms the second only when louder (`uiSounds`: refused, order, select, click). Neither `asked` nor
  `sounded` counts them (`uiAsked`, `uiSounded`); the settings' "Interface sounds" (on by default) turns them off.
- **The battles (R292c):** each snapshot's new shots (`FireFx`, by `Weapon`) and air marks (a dogfight, bombs and their hits,
  flak) that are on the screen are offered (`MapView.onBattle`, `BattleHeard`), at the shot's own time and panned by its place
  across the screen (a `StereoPannerNode` a voice). Of a snapshot's at most 8, of any second at most 24 (`pickVoices`): the
  heaviest first (ships' guns, bombs, artillery, torpedoes, tank guns, flak, dogfights, rifles), rifles two at most. Their gain
  0.35 at 450 m/px (where fire starts to be sent) to 1 at 15 m/px and closer (`battleGain`). Under them a rumble (looped noise
  under 110 Hz) from the voices offered a second (full at 40) at T2 and closer, and at T1 (450 to 2,000 m/px, where no shot is
  sent) from the formations in view in contact, at most half (full at 30): a front is heard far off. Nothing above 2,000 m/px.
  The rumble's level is set by each snapshot and falls to silence 1.5 s after the last on its own (a pause, a hidden page, a
  load, a cut of the director); paused, muted, turned off ("Battle sounds") or hidden: no voice and the rumble at 0. No sim,
  worker or protocol change: the view's own fire and air marks.
- **What R292d changed:** the room's echo is of unit energy and the convolver does not scale it (its own normalising left
  the echo 60 dB down: 0.00015 RMS after a bell); the interface's share of it 0.03. The nuke is the loudest cue (RMS 0.072, the
  next 0.060): a band of noise and a sawtooth under 400 Hz more, the death's bell and the capital's drums lower. A strike's hits
  at T3 are its bombs: silent (`airSoundOf`), its mark heard once.
- **What R294 changed (the user's ask of 5 December, "louder, more percussive", a tank shell):** every gun opens with a crack;
  the tank gun's, artillery's and ships' shells are heard landing in the same voice (0.19, 0.42, 0.56 s). The close gain is 2.4
  at 15 m/px. After the compressor (its attack 10 ms) a limiter and a soft clip: whatever the mix, the speakers get under 0.99,
  bent above 0.6 rather than cut (0.64 % of a close fight's samples). A battle voice is bounded by the nuke's loudness, not by a
  peak: a crack peaks high and short. While a cue of the news plays the battles are a quarter as loud (`duckBattle`): with no
  duck the war was a third of its level under a close fight. A hit is at its weapon's tracer flight (fixed by weapon).
- **What R295 changed (the user's, "I can't really distinguish tanks from infantry"):** a tank gun is told by its bass: most
  of its energy under 250 Hz (74 %), a rifle's none, with harmonics a laptop's speaker plays (a sawtooth under 260 Hz).
- **What R296 changed (the user's "Needs more"):** apart by size and place as well: rifles thin, quiet (a fourth of a tank gun's
  loudness) and dry (a tenth to the room); a tank gun rolls on for most of a second and half of it goes to the room
  (`BATTLE_WET` is a share a sound). The close gain went back to 1.6 (R294's 2.4) to leave the news room over the roll.
- **The bound:** a cue's notes are over by 1.5 s as before (`sound.test.ts`); the echo rings up to 1.6 s after them. Measured
  through the whole graph offline (`soundRender.spec.ts`): silent (−60 dB) 0.66 to 1.66 s after a cue's start.

## ADR-1218 · 2026-12-04 · accepted · R291: a hero's marker within twice its height of its place, beside it where it must

- **Decision:** at T1 a hero's marker stands no further from its formation's place than `HERO_REACH` of its own heights (2: 136 px
  at the heroes' twice). `heroClear` steps over or under the markers it would cover as before (R34g, R288c), within that; with no
  clear place that near on the side it had (R131), it takes one on the other side; with none over or under, it stands beside its
  place, left or right, within the same reach (`heroBeside`: the nearer, or the side it had; 6 px clear of a box, for a stack's tag,
  and not outside the view while its place is in it); with none anywhere, where it covers the least over or under. Both offsets ease at R131's speed (`HeroLifts`, the one across under `HeroLifts.across`); the thin line runs from its
  place to the nearest point of its box; its order's line and its march's arrow start at the marker (R290).
- **Why:** R288c let it step on up to four times, by its vehicle's width in the ball look, with no bound: by Berlin at the start of
  1938 the Maus's marker stood 106 to 341 px from its place in the ball look (at 1,500 m/px south of Prague, 500 km from the unit)
  and 70 to 166 in Classic. Found at R290 from the user's screenshot.
- **The bar:** R131's test keeps its side past two markers one over the other, 103 px under them and 129 over them: 2 heights
  (136 px) is the round figure above that. Up and down alone, at 1.5 and 1.75 heights, 5 of 36 views (the Maus, Bismarck and
  Yamato, both looks, 400 to 1,900 m/px) had a marker under the hero's, a division hidden whole at 700 m/px (R34g's flaw again):
  hence the step beside.
- **What it costs** (`heroNear1938.spec.ts`: all 14 heroes, both looks; seed 3739 at hour 2 at six zooms, seed 56951 at day 30 at
  four: 280 views): none further than 135 px; in 5 views (1.8 %) the hero's marker is drawn over another, by its picture's own
  width (`PlacedMarker.covers`: 241 to 884 px²; T-42 in the ring of divisions about Moscow in three, the Maus at 400 m/px, O-I),
  where no place in reach is clear. In each the marker under it has a point outside the hero's box and opens with a click there.
  With R288c's unbounded steps there were none, at up to 341 px.
- **What changed for R131:** a marker that kept its side at any distance now changes side when its side has no clear place in reach.
  It eases across at 6 px a frame as before; `heroLifts.test.ts`'s cases of R131 are unchanged and green.

## ADR-1217 · 2026-12-04 · accepted · R290: a hero's order line and march arrow start at its marker (the user's report)

- **Decision:** at T1 the dashed line of a hero's order, and its march's arrow, start where its marker is drawn, not at its
  formation's place, whenever the marker stands clear of the markers it would cover (R34g, R131, `heroClear`, `HeroLifts`). The
  user's report of 4 December 2026 ("When I select Maus, and try to move it, the arrow is in the wrong place"): by Berlin the Maus's
  marker stood three markers over its place and its line began at another division's box.
- **Why not the formation's place:** the marker is what the player selected and ordered; the thin line from it to its place still says
  where the formation is. Measured at the start of 1938 by Berlin: the marker 70 to 166 px from its place at 400 to 1,900 m/px in
  Classic, 106 to 341 px in the balls look.
- **What it costs:** a hero's line is drawn at its marker's turn, after the other markers' boxes: over them, where it was under them,
  and under its own. Every other formation's line is as it was (from its formation, under every box; a stack's box a few px off it,
  PLAN 2.7s2). The arrow reads the lift of the frame before (`HeroLifts.of`): 6 px behind while the marker is on its way, the same at
  rest. Which land a march behind the lines stays on (R241) is still asked from where the formation stands.
- **Not changed:** T0 (a hero's counter beside a panel or a step from its place has no order line; its arrow starts at the formation),
  T2 and T3 (from where the hero is drawn, as before).

## ADR-1216 · 2026-12-04 · accepted · R289: God Mode sets the selected troops down across the sea (the user's request)

- **Decision:** a God tool, Set down (`godMove`): the played nation's selected land formations stand on the land clicked at once. The
  user's request of 4 December 2026 ("force move selected troops across the sea regardless of any requirements") and answer: at once,
  not a sailing with no transports (troops afloat with no fleet under them would reach the sea battles, the drawing afloat, the saves
  and the landings: several parts).
- **What it passes over:** a port, transports and their room, a landing's coast (`NoLanding`), a port bombed shut, an escort, a way by
  land, and the states that take no order: on the retreat (ADR-173's `OnRetreat`: the retreat ends), aboard at sea (R33c's `AtSea`),
  in a fight, in a landing (it leaves it as one destroyed does, `leaveLanding`; its landing goes on with the rest or ends).
- **What stays a rule, and why:** the place is land a march can begin on (ADR-228: `AtSea`; R22g's open sea); a fleet or a wing is not
  set on land (PLAN 4.2a); and not the ground of a nation foreign to the formation (R20's `Neutral`, here `ForeignLand`, 34):
  `repatriationSystem` sends one idle there home at the next day's start, so the act would be undone in a day with no word. God's
  Force war first makes it an enemy's. A neutral's land was the one "requirement" kept; said in the refusal.
- **As a paradrop's set-down** (`orderParadrop`): the formation's place written, off its march, an enemy's cell under it its nation's
  (or its owner's) as a beachhead, `FormationLanded` told. Not a landing's or a drop's loss of org: God's act costs nothing. One
  command for the click, so one act of Undo and one line of the command log; refused only when it moves none.
- **The AI:** the played nation's assist (ADR-759) has a set-down formation from that hour, as it has any whose order is done; with
  the army's layer on it may march it on at once. Left so: the assist is the player's own setting.
- **The selection is the played nation's** (the map selects no other's): with none played the tool says to play one. A set-down for
  any nation's formation picked is not built.
- **ADR-803, the decisions it stands on:** R20 and R22g (kept, above), ADR-228 (kept), ADR-173 (passed over, by decision), ADR-759
  (`playerOrders` cleared), R33b–R33d (the landings' rules: `landingInvariants.ts` green with 52 and 25 set-downs among its random
  orders on seeds 3517 and 17203, from marches, gathering landings and aboard), R240 (an act ends the replay before its ground is
  judged: `trackIntervention1938h.test.ts`), R81b (Undo: the spec). No rule of a tick changed: the pin of seed 99 stands, and no
  tick or frame time moved (the command runs only when given). The tests that read the sources (`loopBounds`, `lint-rules`, `dmath`,
  R276: the gate does not run them) green by hand.
- After the advisor's review: a set-down refused for its ground ends no replay (the first draft ended the historical track, then
  judged; now refused first where the place is foreign to every one, `trackIntervention1938h.test.ts`'s refused case); the fuzz gives
  its commands through the queue between two hours, as the page does, and reads the navy's, the supply's and the heroes' rules
  (`hourChecks`) beside the landings': none broken. A land hero is set down as any division (its rules are of whose it is, not where).
- Seen in the shots (`docs/evidence/R289/d-seoul-close-running.png`): with the game running and the assist on, the two set down at
  Seoul have a new order of the AI's within the hour, by sea. As above: left so, and told to the user.
- By hand: `godMove1938.spec.ts` (a desk, a narrow desk, a phone), and with it `godTools1938`, `phoneLayout1938`, `godUi1938`,
  `godUndo1938`, `phoneTaps1938`, `godBreakthrough1938`, `godRevolt1938`, `landingMarkMore1938`: 48 green.

## ADR-1215 · 2026-12-04 · accepted · R288: a hero looks like its vehicle (the user's request)

- **Decision:** each of the 14 heroes is drawn as the vehicle it is named for, in both looks and at every zoom, still larger than a
  division's units. The user's request and two answers of 4 December 2026: in the countryball look the nation's ball crews the
  vehicle (not the vehicle alone, not a ball wearing it), and the picture shows at every zoom, not only close in. This replaces
  ADR-789's "a hero is its kind's sprite, twice the size": seven heavy tanks and seven battleships that only a name told apart.
- **Our own drawings, in code** (`heroArt.ts`), from what is publicly known of each vehicle's outline: the Maus's turret set back, the
  T28 with none, the Char 2C's and TOG II's all-round tracks, Richelieu's two quadruple turrets forward, Hood's stepped quarterdeck. No
  image is traced or loaded. The P.100 "Ercole" is a hypothetical design (DATA_SOURCES): drawn in the manner of Italy's riveted tanks.
- **From the side in the balls look (R288a):** the balls are upright and look left or right, so the vehicle is its profile, mirrored with
  the facing. The ball keeps HERO_SCALE and every face it has (blink, anger, flinch, cracks); it loses its class's prop and barrel,
  which the picture is. The picture is some 2.9 balls long for a tank and 4.7 for a ship: a hero covers about a division's ground.
- **A layer of its own** (`heroLayer.ts`): at most 14 quads a frame, built on the CPU, drawn in two passes about the balls (what is
  under the ball's eyes over it). The atlas, its 19 frames and every table indexed by them are untouched; the snapshot still carries a
  hero's class frame, so shots, wrecks, wakes and clicks are as they were. No sim input changed: the pin of seed 99 stands.
- **Parts:** R288b draws the classic look's hero from above in its nation's tint; R288c puts the picture on the T1 marker and the T0 counter.
- **From above in the classic look (R288b):** a second drawing of each vehicle, its plan, 128 × 48 atlas pixels against a sprite's 64 × 64
  (a battleship's hull is some eight beams long; the atlas's square frame cannot hold it at a hero's size). Tinted as a sprite is: the
  picture is drawn twice, lit and with a black fill, and the difference is the share the nation's colour takes, the rest grey marks.
  The sprite program draws no sprite and no turret for a hero (`HeroPass.others`); its wake stays. A turreted tank's main turret (O-I,
  T-42, Maus, TOG II, Char 2C, P.100) is a quad of its own about its ring, on the same aim a division's tank turret takes; the T28 has
  none, and a ship's turrets do not turn, as no ship's do. A shot still leaves from where the class frame's muzzle is (filed under Found).
- **On the counter and the marker (R288c):** the same side drawing, painted small as vectors (no scaled bitmap), cut to what it covers
  (`heroSideBounds`). The counter: inside the box, between the flag and the name, so the box is wider by it (Maus 115 to 198 px on a
  desk at 5,000 m/px). R42c's quarter of the screen holds: the picture takes what room the name leaves of it at the others' size, less
  wide where that is less, and none under 12 px (on a phone Maus 98 px with it, Yamato's 22 wide for 26, "P.100 Ercole" and
  "Sovetsky Soyuz" their names alone, as before).
  Not over the box: a picture standing on it would be under panels and over other counters, which the box's rules (R34e, R87d) do
  not see. The marker: its box and its clicks are unchanged; in Classic the picture is in the
  box, a pale edge about it against a dark nation's colour; in the balls look the vehicle is up to twice the box's width with the
  ball its crew, smaller than a division's marker ball (the vehicle is the larger thing, as the user asked). There `heroClear`
  (R34g) clears the others by the picture's width and its crew's height, not the box's; and, in both looks, steps on from a place
  that still covers a marker (four times at most, on the side R131 chose): one step was clear of the first fleet and on the next
  with a vehicle twice the box's width at Tokyo.
- **PLAN 7.184b2's classic bar** was 1.9 to 2.1 × its kind's sprite by the square root of the cover: the same sprite twice the size.
  The picture is the vehicle's own shape, longer than the generic hull, and reads 2.20 to 2.26; the bar is 1.9 to 2.5 for the classic
  look (still twice its kind's and more, and not three times), 1.9 to 2.1 for the ball as before.
- **Over the others:** a hero's ball is drawn after every other ball, between its picture's two parts (`HeroPass`), as its marker
  stands over the others at T1. The seven sea heroes start inside their own squadrons: drawn in one pass, the squadron's balls sat in the hull.
- **PLAN 7.184b2's test** measured a hero's ball against its kind's by the lesser side of each one's box, the same prop on both. The
  hero's has none now, so both are measured by their ball's diameter, the cover across its middle (1.9 to 2.1, as before; the measure
  reads 2 on the code before as well), the hero's drawn without its picture and found a disc; the picture is `heroLooks1938.spec.ts`'s.
- **Addendum (R332, 9 December 2026): "in its nation's tint" is "no darker than a brightness of 0.5".** Critic
  run 96 (R96-N4): the Maus at 60 m/px was a dark blob, Germany's land tint (46 of 255 each channel) against the
  picture's near-black outline and tracks. A picture from above is drawn in its nation's tint with its brightest
  channel lifted toward white to HERO_TOP_BRIGHT (0.5) where it is lower (`heroTint.ts`). Of the seven nations with
  heroes only Germany's tanks are touched (their 46 become 128): the other tints' brightest channels are 0.6 or
  more (the T28's 49, 89, 166; the T-42's 178, 36, 36; Germany's ships' 204). Brightness, not lightness: the T28
  (luma 0.34) reads by its hue; a floor in luma at the Maus's need would have lifted every tank. R288b's test
  compares the hull with the nation's own tint through the rule. The Maus is now lighter than the German tanks'
  sprites beside it (their tint is 46): the hero stands out of its kind's, as its picture already does. At 60 and
  150 m/px the ground under it is the terrain's, not Germany's grey.

## ADR-1214 · 2026-12-04 · accepted · R287: countryballs on the title (the user's pick)

- **Decision:** the title shows the game's own faces: six powers of 1938 beside its name, three facing three, each with what the map's
  ball wears for an arm (a hull, a helmet, treads), and a plain ball on each of the six nations to play. The user's pick, from a look at a
  landing page made for the game; nothing of that page is used, its idea alone.
- **The map's drawing, not new art:** `drawBall2d` with the flag of the nation's tag from the scenario's table (`tagFlagCanvas`), made
  into an image once a look. The title has no game and no WebGL view, so the Canvas2D ball, which the counters and markers already draw.
  A change of the ball's look or of a flag changes the title with it. One difference: the tint beside a helmet is the flag's first
  pixel, not the nation's colour, which the title does not load.
- **Whatever the units' look in Settings:** the title's balls are its picture, not a setting; a player of the classic counters sees them too.
- **The nations' buttons two to a row:** a ball beside "United States" on one line needs 9.5 rem a column (8.5 before), so a desk has
  three rows of two where it had two of three: the card is 35 px taller at 1280 × 720, its buttons still on the first screen, with a saved game's card above them too.
- **A phone has two,** under "Advanced": there is no room between the name and the button, and a row of its own would push the starts down.

## ADR-1213 · 2026-12-01 · accepted · R282: a front held, attacked with or pulled back from

- **Decision:** a command to a whole front, by the enemy across it, carried out by the army's AI in its daily plan: the sectors, the
  classes and the marches are the plan's, so supply, ways and refusals are as ever. Only the nation played has orders; with none the plan is unchanged.
- **Hold** keeps the sectors' threat as their weight (R257's held sectors weigh their cells: nothing threatens a front the track holds). A
  division's pressure still flips a weak cell beside it, and a landing is the invasion AI's: Hold is of the marches.
- **Pull back** is a distance, not a line drawn: 8 steps, ten days, then the army stands. A line kept for ever would be walked back
  for ever as the enemy follows; the player gives the order again, or Hold to man what is the front then. The ground is left to the enemy.
- **Attack** ignores the odds (OFFENSIVE_RATIO) and draws four times the weight; it does not empty the other fronts.
- **No checker rule:** the checkers (ADR-803, ADR-804) step worlds nobody plays, and the order is of the nation played alone; its cases are the unit test's.
- **Needs the army's AI:** with its box off nobody marches, so the buttons are disabled and say so.
- **Found on the way:** two assist boxes ticked within a second lost one (1 run in 6 on HEAD): the mask was read from the last
  statistics. A box now builds on what was last sent. The alerts' words take no pointer (a right-click on the map under them did nothing),
  and beside an open nation's panel on a phone they stand clear of its tabs.

## ADR-1212 · 2026-12-01 · accepted · R279, R280, R281: a captioned Director, headlines, the player's alerts

- **Caption:** the Director keeps the row of its shot in a signal and the page draws it in History's words; it is also told for a shot
  "seen" without a cut. It takes no pointer, so it never ends the Director. On a phone it stands below the folded legend and the ranking's bar.
- **Headlines:** the tallies (`REPORT_KINDS`) are told by the ticker only when it has nothing else, History lists them on request, and the
  exports keep them: nothing is lost. A carrier's strike folds behind "N more" while an event stands; sea battles do not.
- **Alerts:** the worker tells the rows naming the played nation since its last message, as it does the Director's, so a load tells
  nothing again. A peace names the two leaders: one called into the war is told of it by its joining (`calledInto`; one at war from the
  scenario's start, with no row of it, is not). A join is told to the one that joined; its allies' calls would be a page of rows. A massing is told to the one whose border it is on.
  The alert never pauses by itself: Pause is one click, and a game run fast to watch would stop at each.
- **Why not toasts that fade with time alone:** at ×5 ten days pass in seconds, and paused none do; so both a game age and a reading time.

## ADR-1211 · 2026-12-01 · accepted · R278: three starts, the form behind "Advanced"

- **Decision:** the title opens on Watch, Play and Random; today's whole form is one click behind and the choice is kept. Watch starts
  in 1940, not 1938: the replay is quiet until September 1939. Watch and Random run at once with the Director on; Play opens paused.
- **The difficulties** are from 8 seeds × 6 years of the AI alone: USA and the Soviet Union kept all their land in 8 of 8 (easy); Germany doubled in 7 and
  collapsed in 1 (medium); Japan grew in 8 of 8 and is called medium because it opens at war, not by its figures; China lived in 8 but
  a puppet in 7, at about 0.3 of its land (hard); Poland died in 3 of 8 (hard).
- **Consequence:** the first-visit cue has its own words for each start, kept by kind; the specs of the form open it with its kept choice.

## ADR-1210 · 2026-12-01 · accepted (the user's decision) · Batch 65: fun and accessible

- **Decision:** of eighteen ideas put to them the user took six (the title's three starts, suggested nations, the captioned
  director, headlines, the played nation's alerts, simple command) and reported two faults of the war indicator. They are R277 to
  R282, taken before R276.
- **The war indicator (R277).** Each side's name is a button: its leader selected, and the camera to that nation's part of
  the war (`warPlace`: its largest battle, else the thick of its front line, else its capital). The rest of a banner is as
  it was (the attacker's leader, the war's largest battle), but goes to a front where the hour has no battle. A war with
  neither leaves the camera where it is, as before. A banner is now a group of buttons, in the type it had.
- **Why a front by its men:** the longest stretch of a front is often the empty one (the Sahara, the Urals); the question
  is "where is it happening".
