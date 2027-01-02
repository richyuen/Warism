# Warism — Specification & Architecture

Status: v1.0 (2026-11-03, after `release-2026-11-03`; ADR-805). This document says how the game works
now. The *why* of each choice is in `DECISIONS.md` and `docs/history/DECISIONS-<YYYY-MM>.md` (cited as
`[ADR-n]`). Every section is current (ROADMAP R6); where one disagrees with the code, the code and the newest
ADR win. A current
section names only files, code and scripts that exist (`tests/unit/specRefs.test.ts`, ADR-821).

**Contents.** 1 Goals · 2 Architecture (2.1 module rules, 2.2 repo layout, 2.3 worker protocol,
2.4 snapshot layout, 2.5 tick order, 2.6 determinism, 2.7 persistence) · 3 World model and data
schemas (map, cells, provinces and zones, nations, diplomacy, military, tech and production) ·
4 Territory, fronts and the strategic layer · 5 Combat (engagement, element combat, combat
efficiency, Major Battles) · 6 Armour, naval, aircraft, nuclear weapons · 7 AI (layers, strategic,
operational, economic) · 8 Semantic zoom (tiers, forces by tier, effects, the map, interest
management, budgets) · 9 UI and UX · 10 Testing and verification (10.1 suites and checkers, 10.2 test API, 10.3 gate,
10.4 long runs, 10.5 nightly, 10.6 critic and release).

---

## 1. Goals, non-goals

**What it is.** A browser grand-strategy world war simulator. A mostly AI-driven world, the 1938
world or a random one, fights for decades: nations expand, make war and peace, ally, guarantee,
make and free puppets, revolt, collapse and come back. The player watches, steers with God Mode,
takes control of a nation, or builds a scenario in the editor. Five things are at its heart: true
semantic zoom from the world down to single units, naval warfare, armour, air power, and an AI that
builds and uses nuclear weapons. Everything is original or permissively licensed (DATA_SOURCES.md).

**Goals** (PROMPT.md "THE GOALS"): fun to watch for decades; readable at every zoom; rules that
agree with each other, checked together on many seeds; stable (no crash, no desync, bit-identical
save and load, deterministic seeds); fast (≥ 60 fps at world zoom with 100+ nations, ≥ 30 fps at
tactical zoom with 10,000+ unit sprites).

**Non-goals.** Multiplayer networking (deterministic replay would make lockstep possible later). A
server: the game is static files. Historical railroading of the free worlds: in 1938 and the random
world the start is plausible and history then diverges freely. The one exception is the historical
scenario, which follows a scripted 1938–1953 until it ends or the player intervenes (§7.7, ADR-919).

**Origins.** The game was first built to match *Ages of Conflict: World War Simulator* and go
beyond it; its observations of that game and the measure kept against it are frozen in
`docs/PARITY.md`. It is now judged by its own goals [ADR-805].

---

## 2. Architecture overview

```
 ┌──────────────── main thread ─────────────────┐        ┌────────── sim worker ──────────┐
 │ app/ (bootstrap, input, settings, autosave)  │ cmds → │ worker/ (protocol, scheduler)  │
 │ ui/ (Preact + signals, i18n)                 │ subs → │   ├─ sim/  (pure engine)       │
 │ editor/                                      │        │   ├─ snapshot builder +        │
 │ render/ (WebGL2: map, units, fx, labels, lod)│ ← snap │   │   interest management      │
 │   ↑ interpolates prev/cur snapshot on GPU    │ ← evts │   └─ derive/ (labels, modes;   │
 └──────────────────────────────────────────────┘        │       non-authoritative)       │
                                                         └────────────────────────────────┘
 Node (vitest, tools/headless, soak, sweep, critic) runs the same sim/ directly.
```

### 2.1 Module rules (enforced by ESLint) [ADR-2]
| Module | May import | Forbidden |
|---|---|---|
| `src/sim/**` | `src/sim/**`, `src/shared/**`, `data/**` (JSON), package `zod` | other packages, Node builtins, DOM, `window`, `self`, `Math.random`, `Date`, `performance`, inexact `Math` functions such as `Math.sin` or `Math.pow` (use `sim/core/dmath`), `setTimeout`, iteration over unordered keys |
| `src/shared/**` | itself, `data/**` | everything else (incl. all packages) |
| `src/worker/**` | sim, shared | render, ui |
| `src/render/**` | shared | sim internals (types come via `shared/protocol`) |
| `src/ui/**` | shared, render | sim, worker, app |
| `src/app/**` | shared, render, ui (of the worker the address of its script alone, `src/worker/entry.ts` with `?worker&url`: `SimClient` starts it, the title fetches it ahead) | sim |

The editor has no layer of its own: its panel is `src/ui/EditorPanel.tsx` and its commands
`src/sim/editor.ts` (the rule still names a layer `editor`, which no folder fills).

Enforcement (`eslint.config.js`): the layer table is the local rule `module-boundaries` of the plugin `warism`
(`tools/eslint/warism-plugin.js`, lexical path resolution, so it also works on virtual
fixture paths; its one exception is the app's import of the worker's address, `WORKER_ADDRESS`
[ADR-1406]). Sim purity uses `no-restricted-globals`, `no-restricted-properties`
(`Math.random`, non-exact `Math.*`, `localeCompare`, `toLocaleString`) and
`no-restricted-syntax` (`for-in`, `**`, Math destructuring/computed access). Fixtures in
`tests/lint-fixtures/` are linted by `tests/unit/lint-rules.test.ts`.

### 2.2 Repo layout
```
src/sim/           the pure engine: world.ts (cell layers, entity tables, RNG, command log), tick.ts (the
                   fixed tick order, §2.5), sim.ts (the facade: init, step, command, hash, save, load),
                   scenario1938.ts, randomWorld.ts, toy.ts (the worlds), rules.ts (a scenario's rules from its
                   files), content.ts (what is read of a scenario beside its world), editor.ts and scenarioEdit.ts (the
                   editor's commands), wars.ts, alliances.ts, battles.ts, buffs.ts, history.ts, stats.ts,
                   tech.ts, provinces.ts, placeForces.ts, landArea.ts, landCounts.ts, border.ts, gameOptions.ts
  core/            table.ts (SoA + free lists), sections.ts, state.ts (save and hash), rng.ts (PCG32 streams),
                   hash.ts (xxHash32), dmath.ts (exact maths)
  systems/         the tick's systems: economy, production, research, supply, movement, elements, combat,
                   retreat, territory, war, warFront, warBattle, majorBattles, fieldBattles, settlement, efficiency, capitals, revolts,
                   revival, puppets, alliances, buffs, heroes, commanders, playerOrders; at sea: sail, navalCombat,
                   seaControl, seaSupply, convoys, amphibious, bombardment; in the air: air, airCombat,
                   airSuperiority, airLift, sorties, bombing; nuclear
  ai/              strategic, operational, fieldArmies, economic, naval, invasion, air, hollow, layers
  data/            the map build chain (projection, provinces, terrain, ownership, cities, oob,
                   politicalMap) and the data schemas (zod)
  nav/             the movement grid, crossings and air zones
src/shared/        what the sim, the worker and the page share: protocol.ts (messages, snapshots),
                   commands.ts, events.ts, history.ts, peace.ts, nuclear.ts, mapModes.ts, saveFormat.ts and
                   saveCodec.ts, scenarioFile.ts, calendar.ts, speed.ts, terrain.ts, flags.ts, unitLooks.ts …
src/worker/        entry.ts, server.ts (scheduler, requests, snapshot builder), pool.ts, assets.ts,
                   deriveLabels.ts
src/render/        camera.ts, timing.ts; map/ (MapRenderer, the ground, its scatter); labels/; units/ (the
                   unit sprites, counters, markers and their stacks, countryballs, ships, sorties, contact
                   lines, handover between zoom tiers); fx/ (fire, wrecks, hulls, air, nukes, ruins)
src/ui/            Preact + signals: the title screen and new-game form, the bars, the nation panel with its
                   Actions and God tabs, the nation menu, the formation panel, statistics and charts, history
                   and the ticker, war banners, the map legend and tooltip, the editor and flag editor, the
                   nuke alert, settings; i18n/ (en.json the source of truth)
src/app/           main.tsx (no ?scenario: the title screen; ?scenario=1938|1848|random|toy: game.tsx), MapView.ts,
                   simClient.ts, hud.ts, battleView.ts, input/, settings, autosave and saveDb (IndexedDB),
                   scenarioFiles.ts, sound.ts, testApi.ts (`__warsim`), bench/ (the bench pages)
tools/             data/ (the data pipeline), headless/ (runner, asset loader), soak/, sweep/, diag/ (probes and
                   the rule checkers), gate/ (`npm run check`, `check:review`), bench/, dmath/, eslint/
data/              terrain, units, templates, tech, traits, buildings, flags, maps/<id>/, scenarios/<id>/
                   (every file validated by tests/unit/data-schemas.test.ts)
public/data/       generated map assets + manifest.json (sha256)
tests/             unit/, e2e/ (timing specs: *.perf.spec.ts), sweep/ (the ten-year tests), helpers/ (shared
                   asset access, checkpoints, the rule checkers such as diploInvariants.ts), fixtures/
```

### 2.3 Worker protocol (`src/shared/protocol.ts`) [ADR-2]
Main → worker (implemented: init, begin, step, cmd, hash, inspect, save, load, speed, pause, subscribe,
ack, buildProvinces, buildTerrain, buildPolitical; requests carry a `reqId` and get a `reply`,
`provinces`, `terrain`, `political` or `error` back):
- `init {init: {scenario, seed, options?, assets?}}`: `scenario` is `'1938' | 'random' | 'toy'`,
  `options` the new-game options (`GameOptions`, §9), `assets` the map assets of the two worlds
  on the earth map (the worker loads them when absent). A fresh sim starts paused. With `loads` a saved world is
  loaded next (a game continued, a scenario file, a later year of the replay): the worker makes the map alone for it
  (`Sim.blank`; the random and the toy world whole), and until the `load`, or a `begin` where none came, the page is sent the
  map without its cities and nothing of a world, a `save` is refused and the map caches wait [ADR-1406]. A `begin` builds the new
  world, and so does whatever reads the world before the save is there (`requireSim`) [ADR-1407].
- `cmd {cmd: Command, now?}`: applied at the next tick boundary, stamped with that tick,
  and appended to `commandLog`. `now` (God Mode and player UI, PLAN 1.32b) applies it at once
  between ticks with the same stamp (`Sim.applyNow`); plain commands stay pending (I3).
- `cmds {cmds: Command[], now?}`: one click's commands, each taken as `cmd` takes it, then, with
  `now`, applied together by one `applyNow`: the map's click sends the selection's orders so
  (`Hud.commands`, ROADMAP R29a), and the sim judges them as one hour's (§6.2, `landingOrders`,
  `tellLandingsLeft`), not one division at a time.
  A command of a kind that is not in the `Command` type is refused at `World.enqueue`: not
  queued, no sequence number, no line in the log, so the hash is that of a sim that never got
  it (PLAN 2.12b). `COMMAND_KINDS` is held to the type by the compiler. A kind's fields are
  checked by its handler, as before.
- `inspect {full?}`: a JSON world summary (`Inspection`: seed, nations incl. dead, wars,
  alliances, buffs, majors, corridors, settings, terrain counts, raster hashes, editor stack
  depths; with `full` also cities, cores and unrest, ~600 KB) for tests and the critic (PLAN
  1.32a). Read-only replies (inspect, history, stats) report `status.hash` NaN: not computed.
- `formation {id, generation?}`: one formation as JSON (`FormationDetail`: the count of its id
  (`Table.generation`), nation, template, men now and when whole, supply, engaged, moving, its
  elements by unit type, its voyage over the sea) for the formation panel, or `null` (PLAN 2.14b). With `generation`,
  `null` also when the id's count is another: ids are given out again, and the formation asked
  for is gone (ADR-115). Read-only, as `inspect`.
- `overSea {id, x, y}`: whether formation `id`'s order to (x, y) goes over the sea, and the landing
  it is for, JSON `SeaHint` (`how` 0 no, 1 by sea, 2 onto a neutral's ground; `water`, `land`, and
  `same` when it is the landing the formation already has: `landingFor`, the function the order's
  news uses too; ROADMAP R17c, R21c, R27a, ADR-827). Read-only.
- `warBattle {war}`: the largest battle of a war as JSON (`WarBattle`: where to look, the pair
  of formations there, formations and men of each side), or `null` when the war has none (PLAN
  2.14e; `largestBattle`, `src/sim/systems/warBattle.ts`). Worked out from the state when
  asked; read-only. A battle of the war's two leaders comes before one of a leader, before one
  of allies alone (ADR-95); of those, the one whose smaller side has the most men (ADR-94).
  Each war of `nationStats` says whether it has one (`battle`, ADR-96). `span` is how far
  apart the two blocks' middles stand, in cells: the camera goes as far out as holds both, to
  250 m/px (`battleViewM`, `src/app/battleView.ts`; PLAN 4.1d1, ADR-245). Two with water
  between them stand each on its shore, up to a contact's reach apart.
- `exportScenario`: the world without run history as state bytes + `scenarioHash` (PLAN 1.38).
- `speed {ticksPerSecond | 'max'}`, `pause {paused}`, `step {n}`
- `subscribe {bbox: [x0,y0,x1,y1] (world units, wrap-aware), z, tier, wantsElements}`
- `ack {seq, buffers: ArrayBuffer[]}`: rAF handshake + buffer pool return
- `buildProvinces {assetBase, w, h, withIds}`: the province raster built from the outlines, as the pipeline
  builds it (PLAN 0.19; the bench page's, no game's)
- `buildTerrain {assetBase, w, h}`: terrain raster with crossings (PLAN 1.2)
- `buildPolitical {assetBase, w, h}`: the 1938 political map via `buildPoliticalMap`: owner,
  controller, placed cities (PLAN 1.3–1.5). Bench views `?b=T` and `?b=W` use these until the
  1938 scenario boots in the app.
- `save`, `load {bytes}`, `history` (the log as JSON rows, PLAN 1.34a; filtered in the UI by type, nation, years,
  and, while a nation is played, "My wars only": its war rows, `WAR_KINDS`, R53f, ADR-882),
  `stats` (the monthly series as raw f32 bytes, PLAN 1.34b)

Worker → main:
- `snapshot {snap}` (transferable; layout in §2.4), `reply {reqId, status: {tick, hash}, bytes?}`,
  `provinces | terrain | political {reqId, result}`, `error {reqId, message, stack}`
- `terrainLayer {data, landChanged}` / `cityLayer {cities}`: the terrain layer and the city list
  again after editor edits (PLAN 1.35/1.36/1.37a)
- `flags {custom}`: custom pixel flags, after init/load and on change (PLAN 1.37b)
- `mapLayers {land, terrain, terrainColors, cities, province, templates}` once after a
  real-geography init (PLAN 1.28b): the fine land coverage, the terrain layer, city dots and
  names, the province raster (revolts mode, picking) and the buildable templates (PLAN 1.33b).
- `provinceStats {unrest}`: per-province unrest bytes when `Provinces.version` changes (1.30b).
- `nationStats {tick, nations, wars, dead, aiEnabled, player, heard}`: panel, ranking, banner and God/player
  data (PLAN 1.31–1.33), at most 1 Hz while ticks advance, at once after a `now` command. While
  paused the worker keeps pumping (without ticking) until owed derived messages are sent. `heard` counts the messages
  of commands the worker had heard when it built them: the page passes over statistics from before it took or released
  a nation (R486 [ADR-1397]), which would let the nation go again for a moment, and what was selected since with it.
- `labels {data, names}`: nation label curves (PLAN 1.29), after init or load and when control
  changed, at most every 2 s of wall time.

The worker sends **at most one snapshot per ack**. When main is slow, intermediate
ticks are coalesced: dirty tiles accumulate, and events stay in a ring with a
sequence cursor, so they are never lost. **No SharedArrayBuffer** [ADR-6].

Implementation (PLAN 0.13):
- `src/worker/server.ts` `SimServer` is environment-agnostic (injected `post`, driven by `pump(now, clock)`).
  `src/worker/entry.ts` wires it to `postMessage` and a timer (4 ms pacing at a fixed speed); at `'max'` its
  12 ms slices follow each other by a message the worker posts itself, not a timer of 0 ms, which a browser
  holds 4 ms or more once timers nest (R226, ADR-1157): the page's messages sent during a slice are handled
  first. `src/app/simClient.ts` acks from `requestAnimationFrame` and transfers the snapshot's `buffers` back.
- Dirty tiles: the sim marks 64×64 tiles through `World.setController` into `World.out`
  (`TickOutputs`, derived and never hashed). The server clears them when it sends.
- Events: systems call `World.out.emit`. After every tick the server moves them into an unsent queue
  with a global `seq`; spatial events outside the subscription bbox are skipped, and global ones (x = NaN)
  are always sent. Queue hard cap 2^20 records; overflow is counted in `events.dropped`.
- Buffer pool: power-of-two size classes. Leak test: 10k frames, allocation stays flat.

### 2.4 Snapshot layout
| Section | Content | Size bound |
|---|---|---|
| header | seq, tick, date, speed, paused, globals (nuclear taboo, etc.) | 64 B |
| dirtyTiles | list of 64×64 tiles: `owner u16[]`, `controller u16[]`, `flags u8[]` | changed tiles only |
| nations | per nation: color, stats row (gold, income, mil size, land, …), flags. As built: a row for every nation, the destroyed ones too, with `living` (a destroyed nation has no capital flag) and `founded` (a nation founded in the game: its flag is made, PLAN 2.15c). The view keeps of the nations what the last snapshot says and nothing else: a world loaded into a running game can have fewer nations (PLAN 2.7q) | 100s × 64 B, when changed |
| formations | all land formations, fleets, air wings: id, nation, kind, x, y (f64), prevX, prevY, facing, strength, maxStrength, org, state bits | ~4k × 48 B |
| elements | **only** for formations whose block, where it is drawn (`blockPose`: of several on one place side by side), intersects the subscribed bbox when tier ≥ T1 (≥ T1.5 until PLAN 7.21c1, ADR-498: a T1 marker shows its elements; their fire, `hit` and ends only from T1.5, where the sprites are drawn): type, strength, x, y, prevX, prevY, facing, state. As built (`SnapshotElements`): id, formation, nation, the atlas frame of the unit's class, strength, size (the units of the element when whole, since PLAN 2.10b), x, y, prevX, prevY, facing, the formation's flags (moving, engaged), and `hit`: fired at since the snapshot before, by anything, from anywhere (PLAN 3.6e5, ADR-167; §8) | ≤ 40k × 32 B |
| events | ring slice since the last ack, filtered by bbox/tier for spatial events (fire, death, explosion), global events always included | bounded ring |
| derived | label curves, map-mode textures (throttled, optional) | when changed |

_As of PLAN 0.13 the snapshot carries `tiles` (ids + owner/controller u16 per tile), `nations` (f64 stride 5:
id, color, cells, capitalX, capitalY), `formations` (id, nation, x, y, prevX, prevY, facing, strength) and
`events` (f64 stride 7: seq, tick, kind, a, b, x, y); see `src/shared/protocol.ts`. Other rows arrive with their systems._

_`prevX`, `prevY` are where the formation stood before the last step. A formation created in that step has none
and is sent with its own place: it was not alive before, or the count of its id (`Table.generation`) has changed
(PLAN 2.7o)._

_As of PLAN 2.4a fire events travel in a section of their own, `fires` (f64 stride 10: tick, subtick, shooter,
target, weapon, dmg, x0, y0, x1, y1; `src/shared/events.ts`), not in `events`: only for a subscription that gets
elements, filtered when they happen to those with an end in the subscribed bbox, queue cap 2^13 with
`fires.dropped`. The sim makes the records only while such a view reads them (`FireLog.wanted`, set by the
reader: the worker as its subscription draws elements, a headless run to false; R227, ADR-1158): with none it
writes no record and works out no element's place for one, and the world is the same._

### 2.5 Tick order (1 tick = 1 sim hour) [ADR-5]
Calendar (PLAN 1.8, ADR-21): tick 0 = 00:00 of the scenario start date (`World.startDay`, saved);
proleptic Gregorian, so 1938 = 8760 ticks and 1940 = 8784 (`src/shared/calendar.ts`, integer-only;
`isDayStart` and `isMonthStart` gate the daily and monthly systems). Speed levels
(`src/shared/speed.ts`): 1, 3, 6, 12, 24 (default, 1 day/s), 48, 96, 256 h/s and Max. The bottom bar
(`src/ui/BottomBar.tsx`, app `hud.ts`) shows the date and has Pause, −/+ and Speed ×N. It is one line, as
wide as its widest labels: the pause button and the date keep the room of their widest text, so no button
moves at a pause or with the month (PLAN 3.12Rh1, ADR-217). Space pauses,
`,`/`.` change speed; Space held is one press, the speed's keys held repeat (R322). Speed level and
pause persist in localStorage.
```
 1. apply queued commands (sorted by arrival seq)
 2. AI: operational (every 6h, staggered by nation id), strategic & nuclear (daily, staggered)
 3. production / research (daily) · economy (monthly on day 1, 00:00)
 4. supply network refresh (every 6 h) · supply consumption (hourly)
 5. air: mission scheduling, sorties, air combat, bombing
 6. naval: movement, detection, fleet battles, blockade/convoy/raid
 7. land movement (formations along paths; slotted element poses implied)
 8. the retreat (formations with little org break off; before the engagement, so that one
    on the retreat is in no battle); engagement detection (spatial hash) → battles; element
    combat; org lost to the hour's losses
 9. territory control: pressure → cell flips (frontier set only); city/capital capture
10. diplomacy (daily): war score, peace, alliances/unity, puppets/autonomy
    revolts / collapse / revival (daily)
11. nuclear: launches in flight, impacts, fallout decay (hourly)
12. buff/debuff timers · history events · stats sampling (daily)
```
Implemented order for the 1938 world (`src/sim/sim.ts`, review after PLAN 1.25):
the scenario's timeline (§7.7) or risings (§7.8), right after the commands → buff expiry → strategic AI (weekly per nation) → operational AI (6-hourly, daily per nation) →
production (daily) → research (daily) → economic AI (monthly, before the economy charges the
month) → economy (monthly) → combat efficiency (monthly) → supply (12-hourly network, hourly
use) → repatriation (daily) → movement → the retreat → engagement and combat (incl. Major
Battles) → org lost to the hour's losses → the end of 1848's battles, and its sieges (§7.8) → territory → capitals → wars (daily) → alliances,
puppets, revolts, collapse (monthly) → the heroes' return and the commanders' hour (§3.6) → statistics sampling (monthly, last, PLAN 1.34b). (Research,
the economic AI, repatriation, the retreat and the org loss were missing from this line until
the review of Phase 3, PLAN 3.7b.) History events are recorded as they are emitted (PLAN 1.34a). The average tick is
1.0 ms over the first 5 years of seed 99 and 1.9 ms in its war-heavy first year (Node, M; budget
1.5 ms, PLAN 7.1; measured after PLAN 1.42a). The main costs in that first year are combat
(~35%), A* for AI orders (~28%), the supply flood over warring blocs (~15%) and territory (~10%).
Since the rules of Phase 3 the tick is over both budgets: 1.67 ms over the five years and 2.44 ms
in the first (PLAN 3.5e, 2026-10-07; the budget of the first year is 2.4 ms); PLAN 7.1 has what
it is spent on. Europe at XL has the same budgets: 1805 (§7.9) takes 1.14 ms over its first five years, 1.8 at the most in one of them, 1848 (§7.8) 0.60 (R552, ADR-1445; seed 99, the
laptop's performance cores).

**Save files and autosave (PLAN 1.27).**
- *Format:* a save is the sim's section bytes (all of `World.parts()`, the command log included),
  gzipped (`src/shared/saveCodec.ts`; raw bytes still load). A 1938 world after one year of AI
  play is 38.6 MB raw and 0.79 MB gzipped.
- *Autosave* (`src/app/autosave.ts`; the store is `src/app/saveDb.ts`): IndexedDB
  `warsim`/`saves`, slot `autosave`, holding {scenario, tick, savedAt, bytes, seed, options}. It
  runs every 60 s of real time while the game runs, when the page is hidden, and on Main menu.
- *Resume:* `?continue=1` restores the slot for the same scenario after init, the save read and unpacked while
  the worker makes the map it is loaded into (`loads`, §2.3); the title screen offers it as Continue (§9).
- *Status:* the worker's save reply carries the status taken at the same tick.

### 2.6 Determinism [ADR-5]
- Numbers: f64 using only `+ − × ÷`, `Math.sqrt`, `Math.floor/ceil/round/abs/min/max/
  trunc/imul/fround` (all exactly specified by ECMAScript). Trig, exp, log and pow come from
  `dmath` (table + polynomial, identical in every engine).
- RNG: PCG32 implemented with `Math.imul` and 32-bit ops. One stream per subsystem
  (`scenario`, `combat`, `ai`, `diplomacy`, `revolt`, `weather`, `nuclear`, `naval`, `air`,
  `toy`) is seeded from `xxhash32(name, worldSeed ^ k)` only, so a new subsystem doesn't perturb
  existing ones. The one exception (designed, §7.7, ADR-919): the historical scenario's track, as it ends,
  derives every stream again from its second seed. Order-independent draws use `hash32(seed, tick, entityId, salt)`.
  `dmath` = fdlibm ports (polynomial kernels + atan table), golden bits pinned in Node and Chromium.
- Iteration is always in ascending id order. Entity ids come from free lists in
  deterministic order. `Map`/`Set` are allowed only with insertion order derived from id order.
  An id is therefore not an identity over time: a row created in a step can have the id of a row
  destroyed in that step. A table counts how often each id has been given out
  (`Table.generation`), for an observer that remembers something by id. The count is not state:
  it is not serialized or hashed, and the sim does not read it (PLAN 2.7o). A load leaves the
  counts as they are, for a table as large as the loaded one (PLAN 2.7x).
- A loop's own bounds and counters are written in the loop's function, never by a closure it calls (ADR-1143:
  with a closure doing it in `enemyDistance`, Chromium 153's Maglev made another world of the page's than the headless
  one, read as the loop entered by on-stack replacement losing the closure's writes; `tests/e2e/longStep1938.spec.ts` steps 9,600 hours in one message against the headless hash;
  `tests/unit/loopBounds.test.ts` reads the sim's and the worker's sources for such a loop, R215).
- **State hash**: `hashSections` chains (name, dtype, length, xxhash32(data)) over every
  authoritative section (`World.parts()`: meta incl. tick and seed, RNG states, command log and
  pending commands, cell layers, entity tables). Events and derived outputs are excluded.
- **How long a table is, is no part of the state** (PLAN 2.12, ADR-84). A table grows by
  doubling, and a growth moves it to new arrays; a loaded table is as long as its save. So no
  reference to a table's columns is held across a create (`Table.create`): it would read the
  old arrays and write nowhere, at a size nobody chose and at another one after a load.
  `tests/unit/tableGrowth.test.ts` runs a game whose tables move at every create beside the
  same game without (`Table.volatile`). And no number of the state is a NaN out of
  arithmetic: its bits are in the hash and need not be the same in two engines. Nor an
  `undefined` where a number is kept: a typed array takes it as a NaN, with bits of the engine's
  own (PLAN 3.5f: a peace signed by nobody, in the history).
- **Invariant tests** (must always pass): (I1) same seed + commands → same hash
  at N ticks; (I2) save → load → continue == uninterrupted, bit-identical bytes (in the
  replay too, R252a: `tests/unit/trackSaved1938h.test.ts`, and the checker's `saved` on any seed);
  (I3) Node run == worker run; (I4) random viewport/subscription churn leaves the hash
  unchanged (and so does any question asked of the world between two ticks: what a tick keeps of
  its own working, as the historical track's open stages, is made by the tick, R237,
  `tests/unit/trackAsked1938h.test.ts`); (I5) save bytes → load → save bytes are identical.

### 2.7 Persistence [ADR-9]
As built (reviewed 2026-10-04; §2.5 has the details of saves and autosave):
- **Save**: the sim's WSEC section stream (`src/sim/core/sections.ts`: every section of
  `World.parts()`, the command log included), gzipped with `CompressionStream` (browser and
  Node 18+; `src/shared/saveCodec.ts`). No header of its own: the seed and the tick are in the
  `meta` section.
- **Scenario** (`.warism-scenario`, `src/shared/scenarioFile.ts`): gzip of a magic line, a JSON
  header line (name, base scenario, map size, tick, state hash) and the state bytes without run
  history (`Sim.exportScenario`). Shareable; loaded in the editor or from the title screen.
- **IndexedDB** (`src/app/saveDb.ts`, database `warsim`, store `saves`): slot `autosave` (one
  slot; every 60 s of real time while running, on page hide and on Main menu) and slot
  `scenario` (the scenario file on its way from the title screen into its game).
- Settings (speed, paused, UI size, locale, unit size, map mode, etc.): localStorage.
- **Designed, not built:** a `.warism-save` file on disk with its own header (magic, version,
  scenario hash), several rotating autosave slots, an autosave interval in sim months as a
  setting (PARITY row 65).

---

## 3. World model & data schemas

### 3.1 Coordinates & map [ADR-1, ADR-7]
- **Projection:** Miller cylindrical, latitude cropped to 80° N … 64.165° S (`LAT_TOP_DEG`,
  `LAT_BOTTOM_DEG`), so the map is exactly 2:1 and its cells are square (`src/sim/data/projection.ts`;
  the schema checks the 2:1). The map meta is `data/maps/<id>/map.json`: `widthKm` 40,075, `wrapX`,
  the sizes and `defaultSize`.
- **A window** [ADR-1422]: a map can be a part of that projection with cells of its own size (`WINDOWS`: its west and its north edge, its width and its height, in cells of a globe `CUT_W`, 8192, across;
  its edges are edges of the globe's cells at every size). Which part it is follows from its shape alone (`frameOf(w, h)`): `project`, `unproject`, `kmPerCell(w, h)` and the scaling of lengths go by it. It
  has edges and does not go round (`goesRound`): no path, flight, sea lane or picture goes past one. The one there is, `europe`, is 26.0° W to 66.4° E and 72.5° to 20.3° N, `widthKm` 10,292.7.
- **Units:** every place in the sim (a formation, a city, an element) is in cells, as fractional
  x and y. A cell is `kmPerCell` = 40,075.017 / W km wide at the equator (W the globe's width in such cells). `x` wraps when the game's
  `loopingMap` is on (the default; the schema refuses it on a map that does not wrap).
- **Sizes:** S 1024×512, **M 2048×1024 (the default, `DEFAULT_W`)**, L 4096×2048 [ADR-419]. `europe`: S 263×196, M 526×392 and L 1052×784, whose cells are the globe's of that size, and XL 2104×1568, whose
  cells are half as wide as L's (3.3 km at 48° N). Reaches,
  areas and holds are given at the globe's M and scaled to a game's size (`World.atSize`, `atSizeWhole`,
  `atSizeSnap`, `atSizeArea`; `atWidth`, `atWidthSnap`) [ADR-417].
- **True distances:** the nav grid keeps, per row, the true km of a step across, down and
  diagonally (`NavGrid.kx`, `ky`, `kd`, earth radius `EARTH_R` 6371.0088 km) and each row's cell area
  (`cellAreaByRow`). Movement (`stepKm`), path search, air and sea ranges, fallout and land areas
  (`src/sim/landArea.ts`) read them; the economy's cell weights have their own row areas.
- **Fine land mask** (static): 1 bit a pixel, 16384×8192 (8 px a cell at M), from Natural Earth 10m
  land minus its lakes of scalerank ≤ 7 (`LAKE_MAX_SCALERANK`), not reservoirs (`europe`'s is a cut of it, 4208×3136); islands in lakes
  stay land. The sim (placing, naval passability below a cell) and the renderer (coastlines) read
  the same bits; the page keeps them packed by cell (`CoastMask`). `World.landMask` comes from
  `ScenarioAssets.landMask` (the worker's and the Node loader's alike) and is neither saved nor
  hashed. In `src/shared/landMask.ts`:
  - a point is on land when its pixel's bit is set (`maskLand`); it is *surely land* (`maskSure`)
    when the four pixels round it, blended by nearness (`maskField`, 0–1, a half on a straight
    coast), make `SURE_LAND` (0.85) or more. The drawn shore moves inside a pixel by a noise of at
    most `SHORE_NOISE` (0.35) × 4f(1 − f), which the map shader takes from the module, so surely
    land is land in the picture too.
  - *Islets:* a territory with no land cell is given one (`reconcileIslands`, the cell set to
    Plains), and where the mask has no land there the world sets the cell's pixels but its corners
    (`addIslet`).
- **The coast's finer bits** (static, the picture's alone; `src/shared/fineShore.ts`, `tools/data/shore.ts`) [ADR-1485]: 4 × 4 bits for each
  pixel of the land mask that is not all one with the eight round it, from the same outlines, a 16-bit number each in the mask's row order
  (`shore-16384x8192.u16.wsz`; `europe`'s is cut with its mask). An islet that a world adds to the mask has none.
- **Where a thing stands on land** (formations at rest stand on sure land):
  - *in a cell:* at its middle when that is surely land, else at its land point, the middle of the
    pixel furthest from water (`World.cellPoint`, `landPoint`); a cell with no land in the mask
    keeps its middle;
  - *on the march* [ADR-246]: on the straight line between the two cells' points where it is clear
    of water (`lineClear`), else on the step's way over land (`landWay`, cached by `World.stepWay`:
    land pixels, 8-way, no corner of water cut, within the two cells' box and `WAY_MARGIN_CELLS` (1)
    round it, in one land body of the nav grid), as far along as the share of the step done
    (`stepPlace`); where neither exists, the straight line. Two cells' points may be up to 1.9
    cells apart; a step across the map's seam goes the short way. The step's time is the cell
    grid's either way.
  - *at a given place* (the order of battle's, a capital's, a command's): there when surely land,
    else at its cell's point (`World.standPoint`);
  - *by a city* (a division mustered in a theatre): at the city's place when that is in its cell and
    surely land, else at the cell's point (`cityStand`) [ADR-224];
  - *an element:* at its slot in the block, else at the first sure land on the way from the slot to
    its formation, searched in eighths (`slotPlace`); a formation on water keeps its slots;
  - *a fleet:* at its water cell's sea point (`seaPoint`, `waterPoint`), searched for once a cell and kept, as the
    land's (`cellPoint`), for the mask as it is and the map's looping (R228).
  - Inland cells (their pixels and the ring round them all land) answer at once (`World.onLand`).
- **Elevation:** ETOPO 2022 60″, box-averaged into Miller cells; levels 4096, 2048, 1024 and 512
  wide ship in `public/data/earth/` (`SHIP_MAX_W`) [ADR-13]. `manifest.json` lists every asset and
  source with its size and sha256 (`npm run data`).
- **A window's files** (`public/data/europe/`, `tools/data/window.ts`, `npm run data -- --windows`): at S, M and L they are the globe's cells as shipped and no others. At XL: land and water by the mask (two of its pixels to a cell's side;
  at half and half as the cell of L about it is, `finerLand`), the provinces from their outlines, the heights and the ground out of their sources (`tools/data/finest.ts`, ROADMAP R541 [ADR-1434]; the ground: §3.2). A cell of land is as high as
  its land, the sea in it as level, one of the sea as deep as its water, a lake's at its surface (`cellHeights`); land to 5 m (`LAND_QUANTUM_M`). Its seas are the globe's cut to it, a seed to each part (`data/maps/europe/seas.json`); its
  crossings and passages the globe's that lie on it.
- **A file made anew.** The names of a window's files have the first digits of their sums in them: a page that a browser kept from the version before, with that version's files, finds today's in today's manifest. The globe's keep their names:
  a file that is not the manifest's is fetched once more, past the browser's store (`AssetStore.load`, `src/worker/assets.ts`).

### 3.2 Cell layer (SoA, length W·H)
`CellLayers` (`src/sim/world.ts`), row-major, every array saved (`cells.*` sections):

| field | type | meaning |
|---|---|---|
| owner | u16 | rightful owner (nation id; 0 = none) |
| controller | u16 | current controller (occupation when ≠ owner) |
| terrain | u8 | terrain class (below) |
| province | u16 | admin-1 province (0 = none; from polygons, so a coastal water cell may have one) |
| econ | u32 | industrial output, $M a year |
| pop | u32 | population, thousands |
| supply | u16 | the supply bloc that reaches the cell (0 = none; refreshed every 6 hours) |
| flip | u8 | hours running an attacker has out-pressed the holder (§4) |

Sparse cell state, saved: `world.fallout` (cell → 0..1) and `world.bombDamage` (cell → share).
Derived and not saved: the inland cache, the frontier mask, borders, cell points, step ways. A
frontier cell's pressure is the hour's scratch of the territory system, not state.

**Terrain classes** (`src/shared/terrain.ts`, in order): Water, Crossing, Plains, Grassland, Forest,
Hills, Mountains, Desert, Tundra, Marsh, Urban, Ice. `isLand` is Plains and above; a crossing is
sea that land units walk. The sim never paints Urban; only the renderer names it.

**Terrain raster** [ADR-15]: `terrain-<w>x<h>.u8.wsz` for S, M and L, made offline by
`tools/data/terrain.ts` (`npm run data`):
- land where the land mask covers ≥ 50 % of the cell;
- the biome from the cell's mean Natural Earth I land-cover colour, matched to the nearest of 30
  labelled sites (forest, plains, grassland, desert, tundra, ice), with no desert poleward of 52°
  (`DESERT_MAX_ABS_LAT`) and ice only poleward of 58° (`ICE_MIN_ABS_LAT`), and forest where its
  pixels are the majority of a plains or grassland match; a land cell with no land-cover pixel takes
  its neighbours' commonest class, else Plains;
- relief from the elevation's standard deviation in the cell: mountains ≥ 280 m
  (`MOUNTAIN_STD_M`), hills ≥ 110 m (`HILLS_STD_M`) or a mean ≥ 3000 m (`HIGH_PLATEAU_M`);
- marsh from Natural Earth's wetlands and deltas and `tools/data/wetlands.json`, on flat ground
  (deviation < 40 m, `MARSH_MAX_STD_M`), never desert;
- priority ice > mountains > hills > marsh > biome (`groundOf`). S is the 2×2 mode of M (land from the mask); L is
  built at its own size.

A window's XL (`tools/data/finest.ts`) has some 2.6 × 1.8 of the sources' pixels to a cell at 48° N, too few to be counted whole: each counts by the part of it in the cell (`spans`, `overCells`). A cell's ground is told by the
same rules from the land about it two cells wide (`ABOUT`), as wide as a cell of L: the land cover is dithered, and by its own pixels every other cell of a wood would be none. A cell lower than that land is a valley's: hills and
mountains are told there by its own relief, from 75 m and 200 m (`VALLEY_HILLS_STD_M`, `VALLEY_MOUNTAIN_STD_M`: as much of Europe's land has those within a cell as has L's 110 and 280), so that a valley's floor is open between them.

**Crossings** are not baked in: `data/maps/<map>/straits.json` lists land-to-land segments (Messina's with the day its train ferry
`opened`: a world that begins before has none there, `straitsOf`, R523 [ADR-1413]), and
`applyCrossings` (`src/sim/data/terrain.ts`) paints the water cells between each segment's first and
last land cell, extended `STRAIT_EXTEND_CELLS` (4, scaled) past both shores, at load; a segment
without land on both halves is not painted.

**The terrain table** (`data/terrain.json`, one row a class in enum order, which the validator
checks): `nameKey`, move cost by mobility (foot, motor, tracked; null = impassable), defence, attack
modifiers by unit class, supply attrition, economic weight, colour.

**Data files.** zod schemas in `src/sim/data/schemas.ts`, strict objects (an unknown key is an
error). `validateDataSet`'s cross-file checks: unique ids by kind; `techReq`, `prereqs` and
`excludes` refer to real ids, `excludes` both ways; a prereq's year ≤ its tech's; an acyclic tech
graph; a scenario's map and size exist; `loopingMap` only on a map that wraps. Errors read
`<file>: <path>: <message>`. That every `nameKey` and `descKey` is in `en.json` is a unit test
(`tests/unit/data-schemas.test.ts`). Map meta: `data/maps/<id>/map.json` (projection, `widthKm`,
sizes, `defaultSize`, `wrapX`, optional assets). Scenario meta: `data/scenarios/<id>/scenario.json`
(map, optional size, `startDate`, settings, optional `hidden`).

### 3.3 Provinces, cities, sea zones, air zones
- **Provinces.** The raster comes ready made at each of the map's sizes (`provinces-<w>x<h>.u16.wsz`,
  `loadProvinces`, read by `buildPoliticalMap`) [ADR-1406]; `npm run data` builds it from
  `admin1-geometry.wsz` and `admin1-meta.json.wsz` (`buildProvinceRaster`, `src/sim/data/provinces.ts`;
  `-- --provinces`: it alone). Province id = Natural Earth admin-1 feature index + 1. Every province gets
  a cell: those smaller than a cell are placed largest first, at their label point when that is
  free water, else in rings out to `MAX_RADIUS` (scaled), taking a cell of their own country that
  leaves its donor one, else free water, else any donor.
  - *Static* (`Admin1Meta`, `src/shared/admin1.ts`): id, adm1, name, adm0, admin, iso2, type, the
    label point, `areaKm2`.
  - *State* (`src/sim/provinces.ts`, saved): `unrest`, `core` (the nation whose core it is),
    `heldBy` and `heldSince`, and `claims` (extra cores). Cores start as the owner of each
    province's centre cell plus the scenario's extra cores (§4). A province has no buildings:
    ports and airbases are the scenario's (below; `src/sim/data/airbases.ts`).
- **Cities.**
  - *Static* (`CityDef`, `src/sim/data/cities.ts`, from `data/scenarios/1938/cities.json`): name
    (English), longitude and latitude, size 1–5, `capitalOf` (a nation's tag). The file (5,774
    cities) is made by `npm run data` (`tools/data/cities.ts`) from Natural Earth's populated places
    and `city-rules.json` (renames, exclusions, inclusions, `maxScalerank` 8, `minSpacingCells`
    2.5). Size = the larger of the scalerank tier (≤ 1 → 5, ≤ 3 → 4, ≤ 4 → 3, ≤ 6 → 2, else 1) and
    the population tier (≥ 5 M → 5, ≥ 1.5 M → 4, ≥ 500 k → 3, ≥ 150 k → 2, else 1); a capital is at
    least 3, bound to the nearest place within `CAPITAL_BIND_KM` (40) of its nation's capital or
    made there.
  - *Placed at load* (`placeCities`): each city takes a land cell within `CITY_SNAP_CELLS` (2,
    scaled), a capital one of its own nation, and is left out with none; its owner is its cell's.
  - *State* (`world.cities`, saved): def, x, y, cell, size, `capitalOf` (nation id) and econ (the
    editor's); an editor's city's name is in `world.cityNames`. Industry and population are the
    cells' (`econ`, `pop`), filled by city size (`fillEconomy`). A capital's capture is a history
    row (`CapitalCaptured`); God's spawned and razed cities are too.
  - *Drawn* (`src/render/labels/cityLabels.ts`, on a canvas of its own under the overlay; dots moved
    onto sure land of the fine coast): a dot shows from 12,000 m/px for size 4, 6,000 size 3, 3,000
    size 2 and 1,500 size 1, and always for capitals and size 5; a name from 5,000 m/px for a
    capital, 3,500 size 5, 2,000 size 4, 1,400 size 3, 800 size 2 and 450 size 1. Each turns on and
    off with a hysteresis of ×1.15 (`ZOOM_HYSTERESIS`) and fades over 250 ms (`FADE_MS`). Font
    10 + size px, 2 more for a capital; a capital's dot and name are yellow.
  - *Where a name stands* [ADR-76]: never on another capital's dot, nor beyond one from its own (ADR-1423). Names are laid out after the frame's counters and flags,
    capitals first, then by size, then in the file's order. A name takes the first place by its dot
    (`NAME_SIDES`: right, left, below right, below left, below; then past the counter or flag beside
    the dot, at most 40 px to the side and 26 px down, a capital's reach ×1.6 (`CAPITAL_REACH`); then
    above, right, left or centred) where its letters cross no name placed before it and no
    obstacle; with none it is left out. A new place must clear an obstacle by 2 px (`NAME_CLEAR_PX`);
    a place held need only be untouched, and is kept to the pixel as an offset from the dot; when
    something stands on it, the name takes the first free place at once and cross-fades from the
    old over 250 ms. The obstacles: T0 counters and capital flags; at T1 each marker's box with its
    bar and number, a stack's tag and the Major Battles (not the order arrows); at T2 and T3 the
    formations' tags. The unit layer that counts is the one shown or coming in, from the first
    frame in which the coming one is drawn.
  - *Label layers:* on the city canvas, the curved nation names and over them the city dots and
    names; on the overlay above, the unit layers, then the capital flags.
- **Sea zones** [ADR-242] (`src/sim/nav/seaZones.ts`, `seaOf(world)`; derived from terrain and the
  map's seeds, neither saved nor hashed, dropped with the nav grid): a zone is the water and
  crossing cells nearest its seed in 4-way steps over water (the earlier seed on a tie), so it is one
  piece and crosses no land. `SeaZones`: `zoneOf`, `count`, `seedCell`, `seed` (−1 for an unnamed
  zone), `cells`, `areaKm2`, `closed`, `adj`, `dropped`. A zone's name is its seed's.
  - *Seeds* (`data/maps/earth/seas.json`, made by `npm run data -- --seas`, `tools/data/seas.ts`): each
    named marine polygon of Natural Earth drawn on the M map; one under 10,000 km² of water
    (`MIN_NAMED_KM2`) is left out, a cell in several goes to the smallest, and water in none to the
    sea nearest over water. A sea is given a seed for each `ZONE_KM2` (1.5 M km²) of its area, or
    each `ZONE_SPAN_KM` (1,500 km) of its length when that asks for more, spread over each piece of
    it (`spreadSeeds`: the deepest cell, then each furthest from the seeds so far, then each moved to
    the middle of its part, at most 16 rounds). A seed has the sea's English name and its part (0 for
    a sea of one seed, else 1…k).
  - *Water no seed reaches* (a lake, the toy world, a map with no seas file): a body of
    `MIN_WATER_KM2` (10,000 km²) or more is given unnamed seeds by the same spread; a smaller one has
    zone 0. A seed on land takes the nearest water no seed has within `SEED_SNAP` (2 cells), or is
    dropped.
  - The tests hold the 1938 map at M to 300–450 zones, none dropped, none over twice `ZONE_KM2`. A
    zone's edge is where two seeds are as near, not the polygon's line; bodies the grid closes are
    joined only by the lane graph.
- **Lane graph** [ADR-243] (`src/sim/nav/lanes.ts`, `laneOf(world)`; derived, not saved). The worker
  builds it with the other map caches (air zones, basins, port waters: `buildMapCaches`) after an
  init or a load, once the page has the world's first picture, names and figures and before any tick
  [ADR-1406]; a `Sim.load` without a page and the world template build them at once. What is read from them follows
  them: who holds the sea's and the air's zones when those are made, who has a shipyard (null in the figures sent before)
  when the lanes are [ADR-1407].
  - *Nodes* (`LaneNode`: zone, strait or port): one a zone at its seed (node `zone − 1`); then one
    a strait, a 4-way body of crossing cells with a zoned cell, at the middle of those cells; then
    one a port.
  - *Edges:* between zones that touch, from a strait to each zone it has a cell in (`crossing`), one
    a passage, one a port. An edge holds its km and its cells, from its lower node's to the other's,
    each an 8-way neighbour of the one before, all zoned water. Its length: one 8-way search from
    every seed over its own zone (`stepKm`; a diagonal only between two sea cells), and between two
    zones the least of seed to cell, step, cell to seed over the cells where they touch.
  - *Passages* (`data/maps/<map>/passages.json`, by hand: id, name, the water at each end): what a
    ship passes and the grid closes. On the earth 7: the Bosporus, the Dardanelles, the Suez, Panama
    and Kiel canals, and the Strait of Magellan's First Narrows and western arm. An end takes the
    nearest zoned water within `PASSAGE_SNAP` (2 cells); a passage with an end that finds none, or
    both ends in one zone, is dropped. A canal says when it was dug (`opened`): a world that begins before has not got it
    (`passagesOf`, R523 [ADR-1413]: in 1848 none of the three), and gets none later. Its km: seed to end, the great circle between the ends
    (`greatCircleKm`), end to seed; `landAt` is where its cells jump. A passage is shut while its
    bank's controller is at war with the ship's nation (`passageShut`).
  - *Ice* [ADR-251] (`data/maps/<map>/ice.json`, by hand; `World.seaIce`): the seas, by name, that
    pack ice closes all year. On the earth 21 (the Arctic Ocean, the Kara Sea to the Chukchi Sea, the
    Beaufort Sea to Baffin Bay). Their zones are `closed`: no lane edge has one at an end, no walk
    crosses one, no way begins or ends in one. The validator refuses a name not in `seas.json`.
  - *Basins* (`seaBasins`, `basinOf`): the zones the lanes join; `ocean` is the largest. The shipyard,
    a sea hero's return, the invasion AI and sea battles read them.
  - *The route* (`laneRoute`): the shortest over the edges (Dijkstra, the lower node on a tie),
    leaving out the edges `shut` names (an enemy's passage).
  - *A fleet's way* (`sailRoute`, `src/sim/nav/sailRoute.ts`) [ADR-250]: from a water cell to
    another: to its zone's seed by the seeds' tree (`toSeed`), the route's edges, and from the last
    seed to the cell; then drawn tight, twice (from each cell a straight walk, `seaWalk`, Bresenham
    over zoned water with no corner of land cut, across the seam of a looping map and never through
    a closed zone, to the furthest cell of a row it reaches; the second time only walks no longer in
    km than what they replace), the shorter kept. Each side of a passage is drawn tight by itself.
    The way: its cells, its km (`sailStepKm`: a neighbour's `stepKm`, a passage's great circle), its
    lane km (`laneKm`) and the cells it turns at.
- **Ports and naval bases** [ADR-244] (`src/sim/data/ports.ts`, `world.ports`): static data of the
  scenario, not saved. Who holds a port is who holds its land cell. A port has a `port` level 1–5
  and a `navalBase` level 0–5; levels never change. Its state is elsewhere: bomb damage
  (`world.portDamage`, saved, repaired daily; a port damaged `PORT_SHUT` or more is shut), and
  blockade, when an enemy holds the sea zone of its water (`world.seaControl`, §6.2).
  - *The file* (`data/scenarios/<id>/ports.json`): `minCitySize` (3), `reachCells` (2, scaled),
    `levelBySize` ([1, 2, 3]) and `ports`, by hand: name, place, `nation` (who holds it at the start;
    it takes that nation's land within `PORT_SNAP_CELLS`, and the world's build fails without),
    `port`, `navalBase`, and `water` where the sea is further than the reach (a river's mouth).
  - *A city's port* (`placePorts`): a placed city of `minCitySize` or more with water in reach, by
    terrain alone, its level by its size; one port a cell. A port by hand in a city port's cell takes
    its place, keeps its city and takes the higher level. In 1938: 105 by hand, 87 of them naval
    bases.
  - *Its node:* after the straits, in the ports' order, at the zoned water nearest its place within
    reach of its cell (or the `water` given, within `PASSAGE_SNAP`), with one edge from that zone's
    seed. A port whose cell is no longer land, or with no zoned water in reach (a lake under
    10,000 km²), has no node (`portNode` −1) and no ship uses it; one in the ice keeps a node with no
    edge. `portWaters` and `portSeaOf` give a port's water without the edges; `portWater` (by
    terrain) is where fleets stand.
  - The tests hold the 1938 map at M to 500–700 ports with a node, in 400 or more provinces, and a
    port on the seas for every nation with a coast on them. The random world has the same ports, the
    file's nations not read; the toy world has none. A port of a city placed in the editor, or in a
    scenario file, does not exist.
- **Air zones** (`src/sim/nav/airZones.ts`, `buildAirZones`, `airOf(world)`; derived, not saved): on
  land, regions of whole provinces of about `AIR_ZONE_KM2` (300,000 km²) each; over water, the sea
  zones. Air superiority is a nation's, not a zone's: its side's share of the air power of it and
  its enemies, 0–1, a half when neither flew (`src/sim/systems/airSuperiority.ts`; `world.airPower`,
  saved; §6.3).

**The world's build.** `Sim({scenario, seed, assets, options})` (`src/sim/sim.ts`) builds the 1938
world with `createWorld1938` (`src/sim/scenario1938.ts`), which runs `buildPoliticalMap`: the
province raster, `reconcileIslands`, then `buildOwnership`; then nations (id = index + 1, colour,
`living`, the capital's place `capitalX`, `capitalY`), cities, and formations from the order of
battle (`equipFormation`). The first world built is kept as a template and later ones are loaded
from its bytes. Static facts (names, templates) are looked up by id and are not state. The
worker fetches the assets from `data/earth/`, checks their sha256 (`src/worker/assets.ts`) and builds
the Sim; the page opens it with `?scenario=1938`.

**Scenario ownership** [ADR-16] (`data/scenarios/1938/nations.json`, id = index + 1, and
`ownership.json`; `buildOwnership`, `src/sim/data/ownership.ts`):
- each province takes `byProvince[adm1] ?? byCountry[adm0]`;
- with a `window` (west, south, east, north, degrees; ADR-1409), a province whose place is outside it and that
  `byProvince` does not name is nobody's;
- land cells take their province's owner; land with no province, or a displaced province of
  `DISPLACED_CELLS` (2) cells or fewer, takes its neighbours' majority; an islet nothing reaches
  takes the nearest owned land within `ISLET_REACH` (16 cells);
- polygon `regions` apply in order, each only to cells owned by its `onlyFrom` tags;
- `occupation` rings set the controller, on cells the occupied nation owns.

### 3.4 Nations
- **Static** (`NationDef`, `src/sim/data/schemas.ts`; `data/scenarios/1938/nations.json`, id = index
  + 1): `tag` (three capitals), `nameKey`, `adjectiveKey`, `color`, `government`, `traits` (at most 4),
  `aggression` 0–100, `incomeBonus` −100–100, `fightToDeath`, `capital` {name, lonLat}, optional
  `overlord` {tag, autonomy}, `extraCores` {countries, provinces}, `alive` and `techs`. The validator
  checks traits and their `excludes`, puppets one level deep with both alive, and one capital city in
  `cities.json` and a flag for each living nation. `adjectiveKey` and `government` are read by
  nothing. 1938 has 103 nations, 102 alive (Ethiopia dead, with cores); a unit test holds
  neighbours' colours apart (ΔE*ab > 15).
- **State** (`NATION_SCHEMA`, `src/sim/world.ts`, a saved table, id = row): `color`; the capital's
  place `capitalX`, `capitalY`; `cells` (owned, kept by `setOwner`); `living`; `gold`, `income`,
  `expenses` (last month's); `incomeBonus`, `incomeMult`; `bankrupt`, `brokeMonths`; `manpower`,
  `manpowerMult`; `fightToDeath`; `overlord`, `autonomy`, `loyalty`, `integration`; `suppression`;
  `origin` and `people` (a founded nation's province and core people); `revivalsLeft`, `revivalAt`;
  `aggression`; `aiOff`; `builds`; `efficiency`, `ceStatic`, `ceLocked` (§5.3); `casualties`;
  `tech0`, `tech1` (known techs, a bit each); `research` (gold a day). Kept on the world, not as
  columns: names (`world.names`), painted flags (`world.flags`), `world.nukesBanned`,
  `world.unionBarred`, warheads and the air totals. A capital is the city whose `capitalOf` names
  the nation (§3.3).
- **Traits** (`data/traits/traits.json`, 14; `src/shared/traits.ts`) [ADR-822]: a nation's are the
  bit mask `nations.traits` (saved), set by the scenario, by random traits (1–3 compatible a nation,
  `src/sim/gameOptions.ts`) or by `setTraits` (refused `TraitsClash` for two that exclude each
  other); a rebel, a spawned nation or a reused id has none, a revived nation keeps its own.
  `aggressionBias` acts only when the traits are random. The modifiers, summed over a nation's
  traits (`traitMod`, `src/sim/traits.ts`), each act in one rule:

  | modifier | acts on |
  |---|---|
  | `income`, `manpower` | gross income, manpower growth (`incomeMult`, `manpowerMult`, set by `applyTraits`) |
  | `landAttack`, `landDefense` | land fire given, and taken ÷ (§5.2) |
  | `armorAttack` | the fire of its armour elements alone (§5.2) |
  | `navalAttack` | its ships' fire (§6.2) |
  | `airAttack`, `airDefense` | its wings' air fire and strikes; air fire taken ÷ (§6.3) |
  | `warExhaustion` | a war side's exhaustion, by its leader's (§3.5) |
  | `stability` | unrest − 10 × it a month on its own core land, not on conquests (§4.6) |
  | `revoltSuppression` | suppression's unrest taken off × (1 + it) (§4.6) |
  | `research` | each gold paid counts 1 + it towards a tech (§3.7) |
  | `industry`, `buildSpeed` | an order's price ÷ (1 + it), its training days ÷ (1 + it), at least a day (`priceWith`, `daysWith`; §3.7) |
  | `org` | org regained, fed and out of contact (§4.1) |
  | `fortStrength` | the defence of a cell it holds against a flip × (1 + it) (§4.3) | The game options can also make aggression
  random (0–100), gold random (× 0.25–2) or equal (the median), and diplomacy random (§3.5).
- **Cores:** each province's core is the owner of its centre cell at the start, plus `extraCores`
  (`src/sim/systems/revolts.ts`; §4). A province a nation's `cores` lists has that nation for core, whoever
  holds it: a people under another's rule, mostly a nation not alive (ADR-1409).

**A scenario's own data** [ADR-1408]: a scenario's units, templates and techs are files of its own, made into the rules
the sim reads by index by one function (`buildRules`, `src/sim/rules.ts`): `ScenarioRules`, with each unit's and template's id
and the economy's tables. What the systems, the worker and the tools read of a scenario beside its world (rules, what its
AI builds, its nation table, its towns' names, its map's inputs) they ask of `contentOf(scenario)` (`src/sim/content.ts`);
the worker names no scenario. The replay and the random world have 1938's rules and towns.
One builder makes every world of a nation table on the earth map (`src/sim/earthWorld.ts`, an `EarthScenario` a
scenario; ADR-1409): 1938's, the replay's, 1848's.

**The random world** [ADR-108] (`src/sim/randomWorld.ts`): scenario `random`, the earth map with the
1938 terrain, cities, ports, airbases, economy, units, templates, rules and start date, and nations
made by the seed (`hash32(seed, …)`, not the world's streams; the same seed and count give the same
world):
- *count:* the option `nations`, 2 to 200, 60 when none is asked (`RANDOM_NATIONS`). A world of few may stay at
  peace: two near-equal neighbours never pass `DECLARE_AT` by restlessness alone (`RESTLESS` is under it, §7.2), and
  a nation alone on its land fights only over the sea. Measured (ROADMAP R60d, seeds 32401–32430, 10 years): of 3
  nations, 24 of 30 worlds at war; of 2, 6 of 10; of 4, 9 of 10; of 5 to 8, all;
- *capitals:* of `CAPITAL_TRIES` (12) cities drawn, the one farthest from the capitals so far; one a
  province, none on land under `HOME_CELLS` (12, scaled);
- *land:* a province goes to the nation that reaches it first over the province graph, each
  nation's km costing 0.6–1.8 by the seed; a province no road reaches goes to the nearest capital;
- *nations:* named by `randomNationName` (the capital's province without its kind word, or the
  capital's name when that is generic or taken, then II, III…), the name in `world.names`; a
  golden-angle hue; aggression 15–85; no traits, techs, alliances, wars or puppets;
- *armies:* infantry divisions for `ARMY_SHARE` (0.5) of the income after the margin, one in eight
  armoured and one in eight motorised, round up to `ARMY_ANCHORS` (6) cities, at most about
  `ARMY_TOTAL` (900).

**Names and flags** [ADR-109, ADR-19]. `ScenarioInfo.nationTags` (`src/shared/scenarios.ts`) holds a
scenario's tags by id (none for the random and toy worlds). A nation's name is, in order: its entry
in `world.names` (a rename, a random or toy world's), its tag's name key, or a founded nation's
`foundedName` ("Free <province>", then "II", "III" by `foundedNth`, so no two living nations share a
name and none changes) (`src/shared/nationNames.ts`); the worker's `nameOf` resolves it, a literal
name with a leading `=`. A flag is a `FlagSpec` {aspect, layers} (`src/shared/flags.ts`: stripes,
rect, cross, saltire, hoist triangle, disc, star, crescent, poly, canton, preset from
`data/flags/presets.json`), expanded by `flagShapes` into polygons for `flagSvg` and `rasterizeFlag`
(4×4 supersampled), packed by `buildFlagAtlas` into 48×32 cells; `data/scenarios/1938/flags.json`
maps tag → spec. A nation without one flies `foundedFlag` (one of 11 presets by a hash of its id and
colour; `src/shared/flagPixels.ts`), the view's and not state. `FlagStore` (`src/app/flagStore.ts`)
gives the painted flag, else the scenario's (a tagged nation not `founded`), else the made one.

**Economy** [ADR-22] (`src/sim/systems/economy.ts`, monthly at 00:00 of day 1):
- *Cell values* (`cells.econ`, $M a year): each country's capacity, GDP × (GDP per head ÷ the US's)^
  `INDUSTRY_EXP` (0.5) from `data/scenarios/1938/economy.json`, spread over its land cells by weight:
  `CITY_WEIGHT` by city size [0, 1, 2.5, 6, 15, 35] + `LAND_WEIGHT` (0.05) × the terrain's econ weight
  × true area. Population (`cells.pop`) is spread the same way (§3.7).
- *Gross* = Σ cells controlled ÷ `ECON_PER_BN` (1000) × `INCOME_PER_BN` (6) × `incomeMult` × (1 +
  `incomeBonus` %) × (1 + income buffs); an occupied cell counts `OCCUPIED_SHARE` (0.5), and a cell's
  value is cut by blockade (× `BLOCKADE_SHARE` 0.5), convoy losses, bomb damage and fallout (× (1 −
  0.8 × fallout)).
- *Upkeep* = `UPKEEP_SCALE` (0.35) × each formation's template upkeep × its strength ÷ full strength,
  plus `WARHEAD_UPKEEP` (10) a warhead. *Admin* = `ADMIN_BASE` (0.25) × (km² held ÷ `ADMIN_KM2`
  212,000)^`ADMIN_EXP` (1.35), at most `ADMIN_CAP_SHARE` (0.5) of gross. Gold += gross − upkeep −
  admin; tribute moves between puppets and overlords (§3.5). `economyBreakdown` gives the panel's
  lines.
- *Bankruptcy:* gold < −`BANKRUPT_MONTHS` (3) × gross. A bankrupt nation's formations on land lose
  `DESERTION` (0.05) of their units a month; recovery at gold ≥ 0; both turns are a `Bankruptcy` row.
- *Start gold:* the larger of `START_GOLD_MONTHS` (6) × gross and `START_ARMY_MONTHS` (12) × the
  monthly shortfall (`src/sim/scenario1938.ts`).

**Death, collapse and revival** (`src/sim/systems/capitals.ts`, `src/sim/systems/revival.ts`):
- *Capitals:* a nation that loses its capital moves it to its safest city up to
  `CAPITAL_SAFE_STEPS` (20) steps from the enemy, else its largest, else a field capital; with no core
  held it dies (`holdsCore`). A winner-takes-all war annexes on the capital's fall. *Home* [ADR-1071]: once a day
  (00:00) a nation goes back to its home city (`homeCity`: the seat its scenario, the timeline, the editor or its
  founding set; never one a capture or a loss chose) when it owns and controls it, no other nation's capital stands
  there and no land of a nation at war with it lies within `CAPITAL_SAFE_STEPS`.
- *Death* (`eliminateNation`): its wars, truces, guarantees, alliance places, research and production
  orders end; its puppets go free; its land goes to the holders.
- *Collapse:* after `COLLAPSE_MONTHS` (6) bankrupt months a nation's debts are voided, its puppets go
  free, its provinces go to their dead claimants and its restless provinces revolt (`NationCollapsed`).
  With nothing to break away, the history says it defaulted (`NationDefaulted`, b = the debt voided)
  [ADR-819].
- *Revival:* a dead nation with `revivalsLeft` (the scenario's `revival.maxPerNation`, 2) and past
  `revivalAt` (`REVIVAL_COOLDOWN`, 2 years after its death) rises on its cores (`canRevive`,
  `reviveNation`, `reviveOnCores`). God's Kill hands its land out by city weight (`KILL_STATES`,
  `KILL_CELLS_PER_STATE`), and God's refusals say why (`whyNotRevive`, `whyNotKill`).
- *Founded nations* (a revolt's, §4): a colour, the parent's techs but the nuclear ones, `people` and
  `origin`, militia, `START_GOLD` (150), `REBEL_AGGRESSION` (40), no revivals.

### 3.5 Diplomacy
**State.** Saved: `world.wars` (`src/sim/wars.ts`: each war's `id`, `sides` (two lists, the leader
first), `startTick`, `score`, `capitalBonus`, `exhaustion`, `fightToDeath` and `startMen` by side,
its strike, frontless and peak records, and the side of another war each of its sides is fought beside
(`beside`, the timeline's and the drawn wars', §7.7, §7.9); the truces {a, b, untilTick}; `lastFought`; in 1848 alone the lost peaces of the last
years, what is paid for them and the land given up at them, §7.8);
`world.alliances` (`src/sim/alliances.ts`: each alliance's `id`, `nameKey`, `leader`, `founder`,
`members`, `loyalty` by member, `unity`, `union`; the `past` alliances; the one-way `guarantees`
{guarantor, target}); the nation columns `overlord`, `autonomy`, `loyalty`, `integration` and
`fightToDeath`; `world.nukeShock`. Derived: `atWar` and `sameSide` (a table of those that fight, a byte a pair: on one side of one war,
`inOneWar`, or of wars fought beside one another [ADR-1179]), `allianceOf`, a nation's realm (itself or its overlord: `blocOf`) and the land tallies (`src/sim/landCounts.ts`,
km², integers). A realm has one head: a puppet's overlord is never a puppet [ADR-810].

**Declaring war** (`src/sim/systems/war.ts`):
- *Refusals* (`whyNotWarOn`, `whyNotWar`): no nation, itself, already at war, a truce, a bond (the
  target is its subject, ally, fellow puppet or of an allied realm), `Beside` (the two fight on one
  side elsewhere), `Overrun` (a capitulating side). The AI's choice of target asks the same.
- *War on a puppet is war on its overlord.* The call (in order): the attacker's realm, the
  defender's realm, the defender's allies, its guarantors, a target puppet's allies and guarantors,
  the attacker's allies, each with its puppets. Of those, a puppet of either side and an ally of the
  attacker come only within `WAR_REACH_KM` (500) of the other side (`inReach`: land it controls, a
  spread over land and sea): its leader's realm, or any nation already on it, round by round until
  neither side grows, and a puppet only beside its overlord; the defender's allies and guarantors
  keep their pact wherever they are [ADR-887, ADR-889], but a bloc's members (§7.2's blocs) [ADR-1033].
  A nation then stays out when it is `bound` to the other side (at war with an enemy, a bond with it, a pledge either way, fighting beside it
  elsewhere) or is a `foe` of its own side (at war with one already on it) [ADR-808]; one in truce
  with the enemy leader is never called; the reach is asked again of those left, so one near only a
  nation that stayed out stays out too [ADR-889]. The two leaders and a named puppet stand. A guarantee
  between the two sides lapses (`GuaranteeLapsed`). Wars of independence call no ally or
  guarantor (`alone`).
- *Force war* (`forceWar`, God and player) [ADR-780]: breaks the truce, puppet bond or alliance
  between the two (up to 8 steps; `BondsBroken`); a bonded partner first leaves the wars it fights
  beside its target (`leaveWarsBeside`), then declares.
- `realmsAtWar`, `canJoin` and `noWarAmong` (`src/sim/systems/alliances.ts`) keep a realm and an
  alliance out of war with themselves; a new puppet leaves its wars against its new realm
  (`leaveBondedWars`).

**Score, exhaustion and peace** (daily; in a world with rules of war of its own, `World.warfare`, whom a war calls, the suing, the terms and the truce
of a war between states are §7.8's):
- *Score* = 200 × (occ(attackers → defenders) − occ(defenders → attackers)) ± `CAPITAL_SCORE` (25) a
  capital taken (at most `CAPITAL_BONUS_MAX`, 50), rounded and clamped to ±100 [ADR-47]. occ(X → Y) =
  Y's land X holds ÷ min(Y's land, `REL_CAP` (2) × X's land), at most 1: a small nation can win
  against a large one. Every land figure is km².
- *Exhaustion* = (0.1 a day + 80 × the share of men lost (the navy weighed in men) + 60 × the true
  share of own land occupied) × (1 + the side leader's `warExhaustion`, §3.4), plus a nuclear
  strike's shock; at most 100.
- *Suing:* a side sues when its leader is broke, it is exhausted (≥ `EXHAUSTED`, 80) or crushed
  (score ≤ −`CRUSHED`, 90); never when either side fights to the death (the leader's flag). The
  winning side refuses a suit for exhaustion alone while its own exhaustion is ≤ 40 and it reached a
  new peak of the other's land within `GAIN_DAYS` (30), unless the loser is nuke-shocked
  (`refusesSuit`) [ADR-521].
- *Terms* (the winner is the higher score, the attackers on a tie): under `WHITE_PEACE` (10) a white
  peace; otherwise the winner annexes what it holds, third parties' cells and pockets under
  `POCKET_CELLS` (400) resolved. A loser under `SMALL_STATE_KM2` (8,500 km²) is annexed whole; at ≥
  `PUPPET_SCORE` (90) with ≥ `PUPPET_SHARE` (0.3) of the losers' land taken, the loser becomes a
  puppet of the head of the winner's realm at `PEACE_PUPPET_AUTONOMY` (30); a founded nation left
  under `STATELET_KM2` (50,000 km²) is annexed. An annexed nation's puppets go to the annexer's head.
  The two leaders take a truce of `TRUCE_TICKS` (2 years).
- *Other endings:* a side holding ≥ `CAPITULATE` (0.75) of the other's land takes its capitulation
  (`Overrun` refuses new wars on it); a war ends on its score after `MAX_WAR_DAYS` (1,825) or
  `FRONTLESS_DAYS` (365) without a land front [ADR-480]. A nation leaving a war that goes on is a
  `WarLeft` row, its occupations returned; a war left with one side empty ends with `WarEnded`, no
  peace or truce. A war on a dying nation ends with it [ADR-232].
- *Peace offers* (`offerPeace`, the player): accepted on a lead of ≥ `PEACE_ACCEPT_SCORE` (25) or
  the enemy's exhaustion over `PEACE_ACCEPT_EXHAUSTION` (40), never by one fighting to the death
  (`peaceVerdict`, `src/shared/peace.ts`); else `PeaceRejected`.
- *The march home* (`repatriationSystem`, daily; `src/sim/systems/movement.ts`): formations on the
  land of a nation not of their realm, not at war with them and not beside them in a war, or shut
  in on a crossing, march to their nation's nearest cell within `REPATRIATE_CELLS` (80, scaled), else
  to their spawn point. That march alone crosses a neutral's ground (`formations.home`) [ADR-169],
  fed there as on the ground it leaves (§4.1, R256, ADR-1202), the operational AI leaving it be (from land of its own behind states at peace an army is called home so for a war there, in a world with rules of war of its own: §7.8, R565 [ADR-1453]); a march of the AI's there whose next step
  is a foe's cell beside no cell of its own side's ends and goes home so (`noFrontBeside`, R269, ADR-1207); it keeps off enemies' ground and is ordered round it
  [ADR-222] (in a world with rules of war of its own over no strait and by no way four times as long as the straight one: with none such it halts, and is asked again on another day, R565 [ADR-1453]); a formation is set on its spawn point only where no land leads there
  (`FormationSentHome`: the player is told of one of theirs below the ticker, ROADMAP R20). The
  player's sent home in one day start are also one `FormationsSentHome` (the nation, how many), kept
  in History and told by one row naming the first and counting the rest (ROADMAP R21d). While the
  replay's timeline steers (R251, ADR-1188) an AI's march it was on ends too, unless it leads to where a network feeds it or its step leads
  off that ground, to its nation's land or that of one beside it (R257d); the way home
  is to the nearest cell on its nation's own network; and with none in reach over land, or a war across
  its way, it is set on its spawn point at once.
- *God commands:* `forceWar`, `forcePeace`, `setWarFightToDeath`.

**Alliances** [ADR-30] (`src/sim/systems/alliances.ts`, monthly):
- unity += `SHARED_WAR_UNITY` (3) × wars with two members on one side + `MEMBER_UNITY` (0.25) × (members
  − 1) − `UNITY_DECAY` (1), within 0–100; each member's loyalty moves `LOYALTY_PULL` (0.25) of the way
  to unity. A new alliance starts at unity 50 (40 for an AI threat pact), members at loyalty 60.
- A member under `LEAVE_LOYALTY` (25) leaves (the lead passes on if it led); under two members the
  alliance dissolves. A dead nation leaves the same way, with the same rows (`AllianceLeft`,
  `AllianceDissolved`) [ADR-213]. A union from unity `UNION_AT` (80), lost below `UNION_LOST` (70).
- `proposeAlliance`: to an unaligned nation that is no puppet, and no puppet to its own overlord;
  else `AllianceRejected`. Guarantees come only from the scenario's `diplomacy.json` (7 alliances, 8
  guarantees, 2 wars in 1938) or random diplomacy (`randomDiplomacy`, the same shapes made by the
  seed).
- Commands: create, join, leave, `proposeAlliance`, `setUnity`, `setLoyalty`. The alliance map mode
  gives members their leader's colour, others the map's paper.

**Puppets** [ADR-31] (`src/sim/systems/puppets.ts`, monthly). Tiers: satellite under
`SATELLITE_BELOW` (30) ≤ puppet < `VASSAL_FROM` (70) ≤ vassal. In order:
0. A puppet of a dead overlord is free. A puppet made in the month's start hour (by a peace, God, an annexation that
   hands it over; `nations.puppetAt`) takes none of these steps in it: its first month is the next [ADR-1061].
1. Above `FREE_ABOVE` (90) autonomy it leaves freely.
2. With autonomy ≥ `PROTEST_FROM` (10) and loyalty under `REVOLT_LOYALTY` (20) it rises: it leaves
   the wars it fought beside its overlord and an alliance it shares with it, and fights a war of
   independence, the two realms' [ADR-184, ADR-807]. A war it may not declare (its overlord overrun: an
   overrun holder fights no war of independence, ADR-229): it breaks free, told as freed
   (`PuppetReleased`), not "rose against" [ADR-834].
3. Tribute: `TRIBUTE` (0.25) × (1 − autonomy/100) × its gross to the overlord.
4. Below `INTEGRATE_BELOW` (50) autonomy, integration grows `INTEGRATION_RATE` (4) × (50 −
   autonomy)/50 a month; at 100 the overlord annexes it.
5. Autonomy drifts up `AUTONOMY_DRIFT` (0.25); loyalty moves `LOYALTY_PULL` (0.2) of the way to
   `LOYALTY_BASE` (40) + `LOYALTY_PER_AUTONOMY` (0.6) × autonomy, and while the overlord's side is
   losing (score ≤ −`LOSING_SCORE`, 30) to `LOSING_PENALTY` (25) + `SIZE_PENALTY` (25) × min(1, its
   gross ÷ its overlord's) lower [ADR-807].
- One with more men under arms and more gross income than its overlord at the month's start has outgrown it (`outgrown`,
  R513): its autonomy grows by `OUTGROWN_DRIFT` (1.25) that month, step 4 is left out and its loyalty's target is
  `OUTGROWN_PENALTY` (15) lower. The panel says so (`NationStat.outgrown`). Never in the replay, whose puppets are its
  timeline's. From the least autonomy that a scenario binds with (20) it is free in the 58th month on end; the checker's `rise` allows
  `OUTGROWN_MOST` (60) [ADR-1474].
- A puppet made of a puppet's subject is its realm head's; the subject's own puppets go up with it
  [ADR-810]. A nation that dies is nobody's puppet, and its puppets go free in that tick
  (`PuppetReleased`) [ADR-148, ADR-174].
- Commands: `createPuppet` (to the head of the overlord's realm), `releasePuppet`, `setAutonomy`,
  `setPuppetLoyalty`. The puppet map mode gives puppets their overlord's colour lightened 45 %.

**Buffs** (`src/sim/buffs.ts`, `src/sim/systems/buffs.ts`): {target (nation, formation or province),
kind, magnitude m, expiry}, active on ticks [grant, expiry); the expiry system runs first in a tick.
Kinds: income (gross × (1 + m)), manpower (growth × (1 + m)), attack (damage dealt × (1 + m)),
defense (damage taken ÷ (1 + m)), speed (march × (1 + m)), unrest (+10m a month). God grants them.

**The AI's diplomacy** is §7 (`src/sim/ai/strategic.ts`: at most `MAX_WARS` (2), stalemate peace
after `STALEMATE_DAYS` (720), threat pacts, a coalition against a hegemon, rivals kept apart; puppets
take no diplomatic turn). The checkers hold these rules together (§10.1).

### 3.6 Military
- **Unit types** (`UnitTypeDef`, `data/units/*.json`: land 13, sea 7, air 9, heroes 14): `id`,
  `nameKey`, `class`, `domain` (land, sea, air; the class must fit), `elementSize` (units an element:
  infantry and cavalry 500 men, guns 12, tanks 10, ships 1, aircraft 6–12, a missile 1), `mobility`
  (foot, motor, tracked; fitting the domain), `stats` (soft and hard attack, armour, piercing, hp,
  defence, AA, speed, range, detection, stealth, fuel; optional `torpedo`, `torpedo_km`, `asw`,
  `bomb_t`), `cost` {gold, manpower, days}, `upkeep` {gold}, `terrainMods`, optional `techReq` and
  `hero`. Validated but read by nothing: `stats.breakthrough`, `stats.org`, `stats.supplyPerHour`,
  `cost.industry`, `upkeep.supply`.
- **Unit rules** (`UnitRule`, `src/sim/world.ts`, built by `RULES_1938` from the data, not state):
  class, domain, size, `menPerUnit` (manpower ÷ element size), soft, hard, armour, piercing,
  `hpPerUnit`, AA, defence, `bombT`, fuel, `rangeKm`, detection, stealth, torpedo, `torpedoKm`, `asw`,
  terrain attack and defence by terrain, and the combined-arms bit (`arm`).
- **Templates** (`TemplateDef`, `data/templates/*.json`: land 19, sea 6, air 6, heroes 14): `id`,
  `nameKey`, `elements` [{type, count}], of one domain (its first element's). Land: the 15 of 1938
  (an infantry division 28 elements, 12,460 men; the square division 20,580; a panzer division 340
  tanks; a tank corps 450) and 4 gated by tech (`armor_medium_2`, `armor_heavy_1`, `mechanisation`,
  `armor_mbt`). Sea: destroyer flotilla, cruiser squadron, battle squadron, carrier group, submarine
  flotilla, transport flotilla. Air: fighter (3 × 12), tactical bomber (3 × 8), strategic bomber
  (4 × 6), close support (3 × 10), naval bomber (3 × 8), transport (4 × 6) groups. A template's rule
  (`TemplateRule`): domain, gold, manpower, days, mobility and speed (of its manoeuvre elements: foot
  if any walks, else tracked if any is, else motor; guns not counted), terrain speeds, fuel, its
  elements and its tech mask. Templates are indexed land, sea, air, then heroes (`scenario1938.ts`),
  and a formation is saved with its index.
- **Formations** (`FORMATION_SCHEMA`, saved): `nation`, `x`, `y`, `facing`, `strength` (men: Σ
  element units × `menPerUnit`), `template`, `moving`, `originCell`, `targetCell`, `pathStep`,
  `stepFrac`, `supply`, `org`, `engaged`, `struck`, `retreat`, `home`. Its domain is its template's.
  On the world: `paths`, `battles` and `seaBattles`, `embarked` and `seaBound` (§6.2),
  `station` (an editor's), `wingBase` (an airbase + 1, or −fleet for a carrier), `wingFerry`,
  `wingMission`, sorties, `playerOrders`.
- **Elements** (saved): `formation`, `slot`, `unit`, `strength` (units), `wound` (damage carried to
  the next unit lost), `target`, `cooldown`. An element's place is derived, never saved: at rest its
  slot (`slotPose`: a block about 2:1, `cols` = ⌈√(2n)⌉, `SLOT_SPACING` 0.03 cells, scaled; slots set
  when the formation is equipped), in contact the hour's deployment (`deployOf`: on the line to the
  nearest enemy in contact within `DEPLOY_REACH` (1.5 cells), `DEPLOY_GAP`, `DEPLOY_LINES` (2),
  `DEPLOY_ABREAST`, with a seeded scatter and turn; short of, or in a file beside, the blocks in its way
  before it in the hour's order: an enemy's, and its own side's of other stacks (ROADMAP R18)); on land,
  `slotPlace` (§3.1). `applyLoss`
  carries wounds; `settleFormation` removes a dead element (`ElementDestroyed`) and a formation with
  none.
- **The order of battle** (`data/scenarios/1938/oob.json`, `placeOob`, `src/sim/data/oob.ts`): 225
  groups, 1,054 formations, each group flooding 4-way from its anchor (within `ANCHOR_REACH_CELLS`,
  12), a formation a cell not beside another, stacking when the room runs out; `templateStrength`
  gives a template's men, tanks, guns and elements. Fleets (`src/sim/data/fleets.ts`): 145 groups,
  197 fleets, 1,786 ships of 27 nations, at 61 bases, one fleet a cell. Air: 198 wings at the start,
  and a naval bomber group a carrier (`CARRIER_WING`). Formation ids run land, fleets, wings, heroes.
  The random and toy worlds have no fleets at the start.
- **What a fleet or wing is to the land rules:** `afloat` (a fleet, or land formations aboard) and
  `offLand` (afloat or a wing). Land rules ask `offLand`: desertion, stats, the editor's checks.
- **Building** (§3.7): a fleet at a shipyard (`shipyard`: a held port on an ocean basin, not shut by
  bombing, the highest naval base then the nearest the capital; in 1938 Portsmouth to Kronstadt), a
  wing at an airfield with room (`airfield`, §6.3). God and the editor place fleets and wings
  (`spawnFleet`, `spawnWing`, `src/sim/placeForces.ts`); `spawnFormation` refuses a template not of
  land (`NotOfLand`).
- **Sailing** (`src/sim/systems/sail.ts`): a fleet sails its way (§3.3) at `CRUISE_SHARE` (0.55) of its
  slowest ship's speed, with the speed buffs, never under × 0.05.
- **Heroes** (the new-game option `heroes`; `src/sim/systems/heroes.ts`): `world.heroRoster` {nation,
  template, x, y} from `data/scenarios/1938/heroes.json` (14: a land and a sea hero for each of seven
  powers), placed after every other formation; `world.heroes` (formation → row) and
  `world.heroReturn` (row → tick). A hero is one element; never built, refilled or paid for; it heals
  `HERO_HEAL_PER_DAY` (0.05) a day and returns `HERO_RETURN_HOURS` (1,440) after it is lost, a sea
  hero at a port on its start's basin whose water no enemy fleet holds (within `BLOCKADE_CELLS`, 2; ADR-848);
  with each held so, it waits ("enemy ships hold its ports"). Its rules are a checker's (§10.1).
- **Commanders** (1805 and 1848, the same option `heroes`; ROADMAP R553 [ADR-1448]; `src/sim/commanders.ts`, `src/sim/systems/commanders.ts`): the captains of the time from `data/scenarios/<year>/commanders.json` (30 and 32: `id`, `nation`, `worth` 1.05 to 1.3, `at`, `from`, `until`, `dies`, `source`), `World.captains`; those in service in
  `World.commanders` (state; null in a world without, which is the same to the hash as before there were any). A commander is a man with one of his nation's formations, never one of his own: with it (`at`), on his way to one (`to`: `RIDE` 10 cells a day, straight, by ship over water), or a prisoner (`captor`). He serves from `from` to `until`, while his nation lives and has an army, and comes to its formation nearest his place.
  - *Worth:* the fire of the whole camp of a battle in the open that he is at (within `END_CELLS`) is × his worth, of two the better one's (`ledAt`); the generals' plans take what stands within `AROUND` (5) of him for so much the stronger (`ledBy`).
  - *Where he goes* (`choose`, daily, at war or with a border to hold): to the army of his nation where might × nearness (1 with an enemy or that border within `FRONT` 16, 0.5 within `NEARER` 40, else 0.1) ÷ (1 + who leads it already) is most, his own × `HIS` (1.5), its might without what its leaders add to it (`worthTo`); there to the strongest formation that no other has or rides to, while there is one. The best man chooses first, one the player called (`kept`, `sendCommander`) not at all; out of no fight but at the player's word; aboard ship he stays with his men; in peace nowhere.
  - *Without his formation* (destroyed, another state's now) the nearest of his own within `TAKEN_IN` (2) has him; else an enemy within `CAUGHT` (5) takes him prisoner, until the peace of the two or for `PRISON` (120) days, and he is back with the formation nearest his capital; else he rides to the nearest of his own. Nobody takes him within `SHORE` (5) of a sea that no enemy's ships hold (`seaHolder`): a boat has him off (`boatBy`); nor does a formation of his that goes over to another state. Of these one that another has or rides to is taken for `OTHERS` (5) farther off.
  - *News* (`CommanderNews`): he comes on his day, is taken, is free again, leaves, dies. *Test:* `tests/unit/commanders1805.test.ts`; `tests/helpers/commanderInvariants.ts` on each hour of the runs of the other checkers.

### 3.7 Tech & production
**Techs** (`data/tech/*.json`: 8 files, 64 techs (every bit), 1936–1983, `postwar.json` last so no older bit moves, R71c and R80e; `src/sim/tech.ts`): a rule
`TechRule` {id, year, prereqs, category, gold, days}, indexed by the schema's categories (industry,
land, armor, naval, air, electronics, nuclear), the index a bit of `tech0`/`tech1` (64 at most).
Techs gate templates (a template needs its units' `techReq` and their prerequisites: tank
generations, mechanisation, jets), missile delivery (`ballistic_missiles`) and warheads
(`atomic_bomb`). Tech modifiers and `cost.industry` are read by nothing. A nation knows at the start
the techs dated before 1938, those its starting formations need, and its `techs`; the random world's
nations only the first. God grants a tech with its prerequisites (`grantTech`).

**Research** (`src/sim/systems/research.ts`, daily):
- the budget (`nations.research`, gold a day) is set monthly for every living nation:
  `RESEARCH_SHARE` (0.05) of income ÷ `DAYS_PER_MONTH` (365/12), 0 when gold ≤ 0 or when short with a
  treasury under 3 months of the shortfall, at most `researchCap` (3 × the dearest tech's gold a day,
  4.0); the build balance counts it;
- at most `MAX_LINES` (3) lines a nation (research rows: nation, tech, paid), each paid its share of
  the budget until its gold is in (each gold counted 1 + the nation's `research`, §3.4), then `TechResearched` (and `NuclearPower` for the atomic bomb); a
  short treasury stops all the nation's lines for the day, never into debt;
- the next tech (`nextTech`): of those with prerequisites known and year reached (a floor), the
  earliest, the first on a tie. The nuclear chain (`HELD_CATEGORIES`) is researched only by a nation
  that goes for the bomb (nukes allowed, income ≥ `NUKE_PROGRAMME_INCOME`, 1000); a line of a nation
  no longer allowed is kept unpaid. A dead nation's lines go; a founded nation's budget is 0 until
  the month's turn.
- **The century's** (1848 alone: `data/tech/century.json`, ROADMAP R559 [ADR-1460]): `rifled_musket` 1851, `breech_loader` 1866 (`early`: PRE 1855), `rifled_guns` 1858 (FRA 1856), `steel_guns` 1870 (PRE 1861). A state may have one from its year (`yearFor`). Its gold is for 100,000 soldiers (`per` `men`, `soldiersOf`: no ships): `burdenOf` times that, at
  least 0.05; what is paid is kept in the table's gold. Nothing is set aside while a nation has no line and may open none (`hasResearch`). What it is worth: `landAttack` × a man's worth in a battle (`Warfare.worthOf`, §7.8), `siege` × the pace of the guns before a fortress (`siegeOf`), one tech on the other. A state that comes back has those of the one it leaves with its own. *News* (`NewArms`): the first army that has it (none is, when two have it on one day), the player's own, and those of the `ARMS_TOLD` (8) largest incomes.
  `railways` 1850, for the three quarters' power of the land (`per` `land`: (km²/100,000)^¾ times its gold), and after the army's arms: each day those that it may have are taken up and paid for first, and the railways have what they leave (`isLater`; ADR-1464): §7.8.
  `ironclads` 1858 (`early`: ENG 1857, FRA 1855), for next to nothing (30 gold: its plans were for sale) and taken up only by who has a port on the sea (`shipyard`; ADR-1465): §7.8.
  *Test:* `tests/unit/inventions1848.test.ts`; the checker's `ArmsBook`; by hand `tools/diag/inventions.ts`: who has which when.

**Production** (`src/sim/systems/production.ts`):
- `queueFormation` (the player's command and the AI's order) pays at once `PRODUCTION_COST_SCALE`
  (3.5) × the template's element gold (a carrier group with its air groups; ÷ (1 + `industry`), §3.4)
  and its manpower, and
  adds a row (nation, template, `readyDay`) ready after `TRAIN_TIME_SCALE` (3) × the slowest
  element's days for land and air, `SHIP_TIME_SCALE` (1) × for ships (an infantry division 90 days, a
  panzer division 225, a battle squadron 900; ÷ (1 + `buildSpeed`), §3.4). Refused (`ProductionRejected`) without gold, manpower
  or the techs, for a dead nation, a fleet with no shipyard, a wing with no airfield with room. The
  orders train in parallel; a bankrupt nation's slip a day each day.
- *Delivery:* land at the capital or the nearest controlled cell within `SPAWN_REACH_CELLS` (40,
  scaled), or at the front overseas or an ally's theatre (`musterPoint`, `allyTheatre`; while the historical
  track steers, for no front it holds but as §7.7 says: R253); a fleet at its shipyard's water, a wing at its
  airfield; with no place, it waits. New formations have full elements, supply and org 1; a carrier group comes with
  its wings (`manDecks`).
- *Levy* (`levyFormation`): cadre divisions for manpower alone, for a nation outnumbered on a land
  front (§7).
- *Manpower* (`economy.ts`): monthly + `MANPOWER_MONTHLY_RATE` (0.0005) × `manpowerMult` × (1 +
  manpower buffs) × the population of land owned and controlled (`cells.pop`, thousands: GDP ÷ GDP a
  head, spread like `econ`), up to `MANPOWER_CAP_SHARE` (0.03) of it (a pool above the cap is kept);
  start `MANPOWER_START_SHARE` (0.01).
- *Refills* (`refillable`, `refillFormation`; the economic AI's monthly turn, §7): a land formation
  not aboard, not a hero, short of men, gets up to `REFILL_MONTH` (0.3) of its template a month, a man
  of the pool a man and gold at the template's gold ÷ its manpower a man, slot by slot, dead slots
  made again; a nation without AI is refilled too. In peace the refills keep the next order's price,
  at war a warship's while the nation saves for one. They keep `RESERVE_MONTHS` of income; at war while the
  historical track steers, with the army's upkeep under its peacetime share, `WAR_RESERVE_MONTHS` as its orders
  do (R257b, ADR-1189). Fleets and wings are not refilled; carrier decks are manned again (`manDecks`).
- *Hollow formations* (`src/sim/ai/hollow.ts`): a remnant under `HOLLOW_MEN` (500, or its template's
  men) merges into a formation of its nation within `MERGE_KM` (50), for a nation whose army AI runs;
  not a player's or a hero.
- No building is built: `data/buildings` costs and `buildSpeed` are read by nothing; an airbase's room
  is `AIR_PER_LEVEL` (50) × its level.
- The rules (`world.rules`: units, templates, techs) are set by the Sim from the data and are not
  state.

---

## 4. Territory, fronts and the strategic layer

The hour's systems run in a fixed order (§2.5): … supply, repatriation, movement, …, combat, …, sea
control, then territory, capitals, war, alliances, puppets, revolts and collapse (the last two at a
month's start only).

### 4.1 Supply [ADR-25]
`src/sim/systems/supply.ts`, `src/sim/systems/seaSupply.ts`.
- **Blocs and networks.** A nation's bloc is its realm (`blocOf`: its overlord, or itself). Every
  `SUPPLY_REFRESH_HOURS` (12) while anything changed, each bloc's network is flooded 4-way from its
  sources over the cells the bloc controls and the lanes no bloc holds, blocs in ascending order (the
  lower takes a lane), wrapping on a looping map; `cells.supply` (saved) holds the bloc that reaches
  each cell. A source is a city a member owns and controls whose land is sea-linked to the bloc
  (`markSeaLinks`: across the sea a fleet of the bloc keeps open). Only the blocs whose nations
  changed are refreshed; a load, a change of overlord or a raw write refreshes all.
- **Mending.** A changed cell is mended from its ring of eight. A ring that is no longer joined is
  searched part by part (up to `SEARCH_CELLS`, 4,096): a part with no source dries; the bloc is
  flooded whole when a part touches a lane, is too large, or a source was lost and no other reaches;
  also when its spans have grown past twice those of its last whole flood, or its sea links changed.
  Spans (`World.supplySpans`) and the changed marks are derived.
- **A formation's supply** (0–1, hourly; fleets, wings and troops aboard are not fed this way): fed
  when its cell is on its bloc's or a partner's network, or, off its own side's ground, a network lies
  within `SUPPLY_REACH` (2 cells, Chebyshev, scaled); else from the beach layer (`supplyBeach`, saved:
  landings supplied over the shore, §6.2; a bloc's part of it is kept while nothing of the bloc's changes, `BeachesKept`, ADR-1430); on ground foreign to it
  (`foreignTo`: a nation's at peace with it, neither of its realm nor beside it in a war) and on its march
  home but on a foe's ground (§3.5, R256, ADR-1202; R251, ADR-1188); and on its realm's ground off every network while
  its nation is in no war, or where the patch (`quietPatch`: the realm's cells joined by their sides) is beside no cell of
  a foe of its nation's and no water. Fed: + `SUPPLY_RATE` (1/8) an hour, × (1 + the air
  superiority term, §6.3); beach-fed: towards `BEACH_SUPPLY` (0.75) at `BEACH_RATE` (1/16). Unfed: −1/8,
  and − `MARCH_BURN` (1/320) × its template's fuel while marching and not engaged. An encircled
  formation is dry within 8–20 hours.
- **At supply 0:** attrition of `BASE_ATTRITION_PER_DAY` (0.02) + the terrain's, applied hourly; a
  formation that is not on foot moves at `DRY_SPEED` (0.25) + 0.75 × supply, loses `ORG_RATE` (1/32)
  of org an hour, and at org 0 breaks down: `BREAKDOWN_PER_DAY` (0.1) of its vehicles and towed guns.
- **Org** starts at 1 and regains 1/32 an hour (× (1 + its nation's `org`), §3.4) when fed and out of
  contact; fire is × (`ORG_FIRE` 0.25
  + 0.75 × org) (§5).

### 4.2 Land movement [ADR-24]
`src/sim/nav/`, `src/sim/systems/movement.ts`.
- **Cost.** A step costs its true km (`stepKm`, §3.1) × the entered cell's move cost for the
  formation's mobility (`data/terrain.json`: foot, motor, tracked; water impassable, a crossing
  walkable). Land components (`provinceGraph`) reject an unreachable target at once.
- **Route** (`findRoute`): the province graph (provinces, with crossings and orphan runs of cells as
  nodes of their own; derived) is searched first for a march over `COARSE_ABOVE_KM` (500 km), and the
  cell search (A*, 8-way, no corner cut, octile × the least cost, weighted ×1.5 past 120 cells and ×2
  past 300) runs in a corridor of the route's nodes and their neighbours; shorter marches search the
  cells directly. A march may cross only ground its `Passage` opens (its own side's and enemies'; a
  neutral's is shut, `SHUT_PRICE` 8 on the graph; `foreignTo`; and in the replay a foe's whose front the
  timeline holds, §7.7, R236), entering a cell only from one of the
  same holder; routes are cached by passage. A goal whose province the last search in a corridor found no way to is asked from its own side first
  (`shutOff`, `SHUT_OFF_CELLS` 16,384 cells at the most; R536, ADR-1430), to the same answer. The AI's `direct` orders are refused as `LongWay` past
  `LONG_WAY` (4) × the straight line (at least `LONG_WAY_FLOOR_CELLS`, 16).
- **Orders** (`moveFormation`): refused for another nation's formation (`NoSuch`) or one on retreat
  (`OnRetreat`); a target off land snaps to land within `TARGET_SNAP_CELLS` (3, scaled) of the same
  component, else `MoveRejected` (its reason in `RejectReason`: among them `LongWay` and `Contact`). A
  target at sea makes a march to the coast, or with `byPort` to a transport port (§6.2). An order given
  mid-step finishes the step first. The path is saved (`world.paths`, moving formations only) and
  found again when missing; a step no longer allowed is ordered again from the cell behind.
- **The hourly step:** an engaged formation holds (a player's order `through` excepted; a player's
  march that meets an enemy is cancelled with `Contact`). A formation moves `MARCH_DUTY` (0.3) × its
  speed (its slowest manoeuvre element's; guns are towed) × its supply pace × its fuel × the speed
  buffs (never under × 0.05) ÷ (1 − `FALLOUT_SLOW` (0.5) × fallout) km of cost an hour, and
  `WITHDRAW_SPEED` (0.5) of that when ordered out of contact; an infantry division walks 28.8 km a day
  on plains. It goes along the cells' land points and the steps' ways over land (§3.1), waits before an
  enemy's cell (unless retreating), is barred from a third nation's, and on arrival is
  `FormationArrived`. `marchHoursLeft` gives the time left. Before the cell of a foe whose front the
  replay's timeline holds it does not wait (R236, ADR-1163): its way is made again from where it stands,
  round that foe's land, or it halts; one that stands on that foe's own ground waits, until the track sets it down
  behind the line at the day's first hour (§7.7, R239).
- **The march home** (repatriation, `HOME_MARCH` and `HOME_BACK`) is §3.5.

### 4.3 Territory [ADR-588]
`src/sim/systems/territory.ts`, hourly.
- **Frontier:** the cells with a 4-neighbour held by a nation at war with their holder, and the shores
  of a strait across a war; kept from the border index, updated round each flip, not saved: as a set, a byte a cell and, for what
  a formation presses, bits by blocks of 8 × 8 cells (`frontierBits`, ADR-1445).
- **Pressure:** every land formation of a nation at war (not on retreat) puts strength ÷ 1000 × (0.5 +
  0.5 × supply) × (1 − d ÷ (R + 1)) on the frontier cells within `PRESSURE_RADIUS` R (2, scaled;
  Chebyshev d), kept per nation. A land hero as `HERO_PRESSURE_MEN` (10,000) men by its health (R104a, ADR-1095).
- **A frontier cell held by D:** its defence is (`GARRISON` (1) + the pressure of D's bloc and of D's
  side) × (1 + D's `fortStrength`, §3.4).
  Each nation A at war with D that controls a 4-neighbour scores the pressure of A and those beside it
  (× `CORRIDOR_PRESSURE` (2) in its breakthrough corridor, §5.4) ÷ the cell's terrain defence; the best
  (ties: its own share, then the lower id) contests. While it beats the defence the cell's `flip`
  counter (saved) rises 1 an hour (`CORRIDOR_RATE`, 4, in a corridor), else it resets; at
  `HOLD_TICKS` (16 hours at M, scaled) the cell's controller becomes A. Decisions use the hour's start,
  so a front moves at most a cell a hold, and a line held cannot be jumped. A cell taken from a living
  owner that its taker is not at war with goes back to its owner. A flip is a battle where the cell
  had defending pressure, else a walk-in.
- **Occupation and ownership.** A flip changes the controller only; an occupied cell yields its
  occupier `OCCUPIED_SHARE` (0.5) of its value (§3.4). The owner changes by peace (and its pocket
  settlement), annexation, integration, revolt and defection, revival, kin union, a capital's capture
  in a winner-takes-all war, a dead nation's land handed on (`leaveLand`), and God (`paintControl`,
  land cells, radius at most 64).

### 4.4 Capitals
`src/sim/systems/capitals.ts`.
- An enemy at war that controls a capital's city takes it (`CapitalCaptured`; the war score's capital
  bonus, §3.5). In a `winnerTakesAll` war the capturer annexes every cell the loser controls.
  Otherwise the nation moves its capital to its safest city (the enemy's distance counted up to
  `CAPITAL_SAFE_STEPS`, 20, scaled), then the largest, then the lowest id, on its main landmass; with no
  city, to a field capital (at war, the controlled cell farthest from the enemy on its largest
  landmass; at peace the nearest), moved again on any change of control. A capital given away by peace
  moves the same way [ADR-145].
- **Death:** a nation that holds no core province's centre (`holdsCore`) when its capital falls (in 1848's wars between states not before the peace, §7.8) dies (`eliminateNation`,
  `NationEliminated`): its formations, production, research, wars, alliance place and puppetry end; its
  puppets go free; its land goes to its holders (`leaveLand`; of the risen to their ruler, whoever of their war stands on it, §7.8); its revival waits (§3.4). Annexation
  (`annexInto`) passes cells a third nation holds to that nation and the cores to the annexer.

### 4.5 Cores, revival and collapse
- **Cores** (`src/sim/provinces.ts`, saved): each province's `core` is the owner of its centre at the
  start, plus `extraCores` as `claims`. A holder that keeps a province's centre owned and controlled for
  `CORE_YEARS` (10; `heldBy`, `heldSince`) makes it its core, and the old core keeps a claim. Cores also
  pass with rebels, a rising neighbour, kin, a revival and annexation.
- **Revival and collapse** are §3.4. The scenario's `revival.cooldownDays` is read by nothing: the
  cooldown is `REVIVAL_COOLDOWN` (2 years).

### 4.6 Revolts
`src/sim/systems/revolts.ts`, at a month's start; none on a map with no provinces.
- **Unrest** (0–100, a province with a living holder): + `NON_CORE` (4) on land not the holder's core,
  and there + `AT_WAR` (2) at war and + `BANKRUPT` (3) while bankrupt; + `OCCUPIED` (6) when its centre
  is occupied; + overextension on a province whose centre is over `OVEREXT_CELLS` (80, scaled) from the
  capital, core or not, for a nation holding more than `OVEREXT_SHARE` (0.04) of the owned land:
  `OVEREXT_UNREST` (1.25) × min(`OVEREXT_MAX` (2), share ÷ 0.04 − 1), and `AT_WAR` on core land too while
  a war has worn its side to `OVEREXT_EXHAUSTION` (60); +
  10 × (the unrest buff − the holder's `stability` on its core land, §3.4); + `NUKE_UNREST` (40) under a burst (§6.4); −
  `DECAY` (2); − `SUPPRESS` (5) × (1 + `revoltSuppression`) with suppression; − `GARRISON_UNREST` (3) with a land formation of the holder within `GARRISON_CELLS` (3) of
  its centre.
- **Revolt:** from `REVOLT_FROM` (50), with a chance rising to `MAX_P` (0.5), × `SUPPRESS_P` (0.7) with
  suppression (costing `SUPPRESSION_COST` (0.15) × its level of gross income) and × `GARRISON_P` (0.7)
  garrisoned; an occupied province does not revolt. In region mode (the 1938 scenario's) the restless
  provinces round it at ≥ `REGION_JOIN` (40) join, at most `REGION_MAX` (8) and `REGION_KM2` (1 M km²).
  Unrest after a revolt is `AFTER_REVOLT` (10).
- **Who rises**, in order: defection to a neighbour of the area's people at war with the holder (no
  puppet: `risingNeighbour`), a dead claimant returning, kin (`kinUnion`), else a new nation (`spawnRebels`:
  "Free <province>", the holder's techs but the nuclear, militia `round(cells ÷ MILITIA_PER_CELLS (40))`
  up to `MILITIA_MAX` (4), gold at least `START_GOLD` (150), `REBEL_AGGRESSION` (40)), at war with the
  holder and its puppets but not its allies. `LandCeded` and the history rows tell it. God has
  `forceRevolt` and `spawnNation` (no war, `NationSpawned`); a nation either founds has its capital,
  and so its name, in the province clicked (`seat`: its largest city, else its cell nearest the middle) [ADR-844].

---

## 5. Combat model

Hourly, in order (§2.5): supply, movement, retreat, combat (with the Major Battles), player orders, …,
org loss, territory. `src/sim/systems/combat.ts` unless named.

### 5.1 Engagement
- **Contact** (`findBattles`): formations of nations at war, on land, with elements and not on the
  retreat, are bucketed (`BUCKET_CELLS`, 2 cells, scaled); two at war whose centres are within
  `CONTACT_CELLS` (1.5) are in contact, set `engaged`, and joined by union-find into battles (in the
  historical replay, not two that a hold of the timeline's keeps apart where they stand, §7.7). A battle is
  a derived list of formations, made again each hour; only Major Battles are records (§5.4). Air
  strikes and bombardment are their own systems (§6.2, §6.3) and are not members of a battle.
- **In contact** a formation's march pauses (an enemy's ground is entered only once it flips, §4.3);
  each block deploys towards its nearest enemy in contact (`deployOf`, §3.6: drawn, and read by the air
  AI's patrols, so a change of it moves a game). A player's
  march that meets an enemy is cancelled (`RejectReason.Contact`); one given in contact (`through`)
  goes on at `WITHDRAW_SPEED` (0.5) until first out of contact.
- Contact ends when no enemy is within 1.5 cells, or when the formation retreats.

### 5.2 Element combat (an hour, a battle)
- **Elements** (§3.6): a formation's strength is Σ element units × `menPerUnit`, rounded.
- **Target:** an element keeps its target while it lives and is hostile, for `COOLDOWN` (4) hours after
  the pick; else it picks among the enemy elements of its battle by weight eff × health × 1/(1 +
  the distance between the formations), drawn by `hash32(seed, tick, element)`, by binary search in
  tables kept per formation and unit type.
- **Damage** of an element's volley on its target:
  eff × fullness × `FIRE_SCALE` (0.1) × attack × the shooter's factor × attack buffs × Major Battle ×
  the arms factors ÷ defence ÷ defence buffs ÷ `hpPerUnit`, where
  - *attack* is hard attack on a target with armour, soft otherwise, × `ARMOR_PEN` (0.5) when its armour
    exceeds the shooter's piercing; × the terrain's attack figure for the shooter's class × the unit's
    `terrainMods`; the terrain is the target formation's cell;
  - *defence* is the ground's figure × the unit's, only for a target not moving;
  - *the shooter's factor* = (0.5 + 0.5 × supply) × (`ORG_FIRE` (0.25) + 0.75 × org) × combined arms ×
    air (1 + `AIR_SUPERIORITY` (0.2) × (2s − 1), s its nation's superiority, §6.3);
  - *attack buffs* = combat efficiency (§5.3) × (1 + attack buffs + the nation's `landAttack`, at
    least 0), × (1 + `armorAttack`) for an armour element; defence buffs (+ `landDefense`) at least
    0.05 (§3.4); × `MAJOR_LOSS_MULT` (1.5) in a Major Battle;
  - *arms* (`data/combat.json`; arms of each side taken at the hour's start: infantry, artillery,
    armour, AT): `COMBINED_ARMS` (1.15) for a side with infantry, artillery and armour together;
    `UNSCREENED` (1.3) on armour in forest or urban terrain when the target's side has no infantry;
    `SUPPRESSED` (0.7) on AT guns when the enemy has artillery; `IN_THE_OPEN` (1.25) for armour firing
    at unarmoured elements on plains, grassland or desert whose side has no AT gun.
- **Losses** are summed by target and applied after all volleys, in id order: wounds carry towards the
  next unit (`applyLoss`), armour loses whole tanks and one more by a seeded draw with no carry
  (`applyWholeLoss`; a hero's armour carries as the rest). `settleFormation` removes dead elements
  (`ElementDestroyed`: the element, its unit and where it stood), adds to the nation's casualties, and
  destroys a formation with none (`FormationDestroyed`).
- **Fire events** (`FireEvent`, 10 fields, a second of the hour by hash, the shooter's unit as the
  weapon) for every volley that does damage: the renderer's tracers (§8). Not state.
- **Org and retreat** (`src/sim/systems/retreat.ts`, `orgLoss`): a formation loses org 1 ÷
  `lossToBreak` (0.3) × the share of its strength lost in the hour, and regains none in contact (§4.1).
  Engaged with org under `RETREAT_ORG` (0.15), it retreats: to a point `RETREAT_CELLS` (3) beyond itself
  away from the enemy, snapped within `RETREAT_SNAP` (2) to ground of its nation, bloc or side on its
  landmass out of every enemy's contact, else within `RETREAT_REACH` (8) of itself; with none it tries
  again when (tick + id) mod `RETREAT_RETRY_HOURS` (6) is 0. For `RETREAT_HOURS` (24) it is out of
  contact and battles, its march held by neither contact nor enemy cells, pressing no cell, given no AI
  order; a player's orders to it are refused (`OnRetreat`) or dropped. It regains 0.75 org fed.
  `FormationRetreated` is an event, not a history row. Encircled formations do not surrender. In 1848 it breaks sooner, goes farther and is out for longer (§7.8).
- **Not modelled:** entrenchment, experience, night, weather, river crossings.

### 5.3 Combat efficiency
`src/sim/systems/efficiency.ts`, at a month's start after the economy; a nation's `efficiency`
multiplies its fire (0 counts as 1). The mode (`settings.ceMode`, saved; the game option, default
dynamic):
- *dynamic:* towards `PEACE_CE` (0.7) at peace, `WAR_CE` (1) at war, ± `WIN_SWING` (0.15) by its mean war
  score, − `SUPPLY_PENALTY` (0.1) by its land formations' mean shortfall of supply, within `MIN_CE`–
  `MAX_CE` (0.5–1.5);
- *progressive:* the same target, `PROGRESSIVE_STEP` (0.05) a month;
- *static:* `ceStatic` = 0.8 + aggression ÷ 250;
- *locked:* 1; *random:* `RANDOM_MIN`–`RANDOM_MAX` (0.6–1.4) by the seed.
A nation's `ceLocked` (God's `lockEfficiency`) keeps its value in any mode; `setEfficiency` sets it
(0.5–1.5). Efficiency costs `COST_SHARE` (0.2) × max(0, CE − 0.7) ÷ 0.3 × its income a month.

### 5.4 Major Battles
`src/sim/systems/majorBattles.ts`; its records (majors, corridors, history) are saved with the world. In 1848 and 1805 the battles of §7.8 stand in the place of these.
- A battle whose two camps hold ≥ `MAJOR_MEN` (120,000) men is a Major Battle, named after the nearest
  city; a later group within `MATCH_CELLS` (3) of its starting place continues it (one group a battle
  an hour; a group of `MAJOR_MEN` within `MATCH_CELLS` of one already continued that hour joins it, and begins
  none: R137, ADR-1117). Its losses are × 1.5 (§5.2). It ends when no group continues it and a camp has no men within
  `END_CELLS` (5), or when no group has continued it for `MAJOR_END_HOURS` (24; a lull with both camps there goes
  on, and its marker with it: R53g, ADR-883): the winner is the camp with more men within `END_CELLS`, the last
  count breaking a tie.
- The winning side's strongest nation (most men in its army) gets a breakthrough corridor for
  `CORRIDOR_DAYS` (10): from the battle's place along (the loser's centroid − the winner's), −1 to
  `CORRIDOR_LEN` (8) cells long and ± `CORRIDOR_HALF_WIDTH` (2) + 0.5 wide, scaled; inside it the
  nation's pressure is × `CORRIDOR_PRESSURE` (2) and its flips count × `CORRIDOR_RATE` (4) (§4.3).
- Its start and end are events and History rows (`MajorBattleStarted`, `MajorBattleEnded`); the map marks it with a crossed
  swords disc (§8). God's `forceBreakthrough` makes a corridor and its row, refused at peace
  (`AtPeace`).
- The map draws each corridor in force, God's and a battle winner's (`Snapshot.corridors`; R53e, ADR-881): the strip
  the sim reads, a band of the nation's colour edged in amber with amber chevrons along its way, under the counters,
  fading over its last day; under 10 px long on the screen it is not drawn. Under the cursor the tooltip names it, its nation and its days
  left (`corridorsAt`, the strip `inCorridor` reads), and the legend has its line on every mode while one is in force (R286).

---

## 6. Differentiators

### 6.1 Armour
- **Units** (`data/units/land.json`, a tank element 10 tanks):

  | unit | class | soft / hard | armour / piercing | hp | km/h | fuel/h | tech (year) |
  |---|---|---|---|---|---|---|---|
  | `tank_light` | armor_l | 14 / 6 | 15 / 18 | 30 | 16 | 1 | armor_light_1 (1936) |
  | `tank_medium` | armor_m | 20 / 14 | 45 / 50 | 45 | 13 | 1.5 | armor_medium_1 (1938) |
  | `tank_medium_2` | armor_m | 24 / 20 | 70 / 80 | 55 | 14 | 1.6 | armor_medium_2 (1941) |
  | `tank_heavy` | armor_h | 22 / 26 | 110 / 120 | 70 | 9 | 2.5 | armor_heavy_1 (1942) |
  | `tank_mbt` | armor_m | 30 / 34 | 140 / 160 | 80 | 16 | 2 | armor_mbt (1950) |

  Beside them motorised infantry (motorisation, 1936; 12 km/h) and mechanised (mechanisation, 1940;
  tracked, armour 4, 14 km/h), and the AT gun (piercing 45: light and medium tanks in full, later ones
  halved). In 1938 every nation knows light tanks; the Soviet Union, France, Britain and Japan medium
  ones by `nations.json`, Germany by its panzer divisions (§3.7).
- **Templates** (`data/templates/land.json`): tank brigade, panzer division (30 light, 4 medium, 8
  motorised, 2 heavy artillery), light mechanised division, tank corps, mechanised division, and the
  later panzer division 2, heavy panzer division and MBT division. Price 3.5 × the elements' gold,
  training 3 × the slowest element's days (§3.7); upkeep in gold; fuel the sum of the elements' fuel an
  hour (`scenario1938.ts`).
- **In battle** (§5.2): hard attack against armour, × `ARMOR_PEN` (0.5) where armour beats piercing;
  armour loses whole tanks (heroes, air strikes and bombardment carry wounds instead). The arms rules
  favour armour with infantry and artillery beside it (`COMBINED_ARMS`), on open ground against a side
  with no AT gun (`IN_THE_OPEN`), and punish it unscreened in forest and towns (`UNSCREENED`); artillery
  suppresses AT guns (`SUPPRESSED`). CAS (hard 12, piercing 30) is halved against medium tanks and
  heavier.
- **Terrain** (`data/terrain.json` and the units' `terrainMods`): light tanks fire × 1.1 on grassland,
  0.8 in forest, 0.65 in towns, 0.55 in marsh, 0.5 in mountains, 1.05 in desert (light and medium); a
  tracked formation pays move cost 2 in forest. A formation's terrain speed is its slowest manoeuvre
  element's (§3.6).
- **Unsupplied** (§4.1): an armoured formation burns its fuel on the march off the network, slows to
  `DRY_SPEED`, loses org, and at org 0 breaks down `BREAKDOWN_PER_DAY` (0.1) of its tanks and its heavy
  guns (land elements with fuel and more than one man a unit). Supply over a beach caps it at
  `BEACH_SUPPLY`. The formation panel shows org and fuel.
- **The AI** (§7): the economic AI wants a share of its army's upkeep in tanks rising from 0 at income
  `RICH_INCOME` (200) to `ARMOUR_SHARE_MAX` (0.3) at `ARMOUR_FULL_INCOME` (1000), orders the best
  armoured division it knows (MBT > heavy panzer > panzer 2 > panzer) and saves for one; at war against
  enemies whose elements are ≥ `ARMOUR_HEAVY` (0.2) tanks it orders motorised divisions; disbanding, it
  keeps its armour longest. The operational AI sends a template with ≥ `SPEARHEAD_ARMOUR` (0.5) of its
  upkeep in tanks onto the enemy's cell in an attacking sector while the rest hold the front.
- **Drawn** (§8): hull and turret by weight (`src/shared/unitLooks.ts`); the turret turns to its target
  and back (`src/render/units/turrets.ts`); a muzzle flash; a tank lost under fire burns and smokes, one
  lost to breakdown leaves a cold hull (`src/render/fx/hulls.ts`, `wrecks.ts`). Small sprites draw one
  tank mark.

### 6.2 Naval
- **Ships and fleets** (§3.3, §3.6): seven ship types and six fleet templates; a fleet sails its way
  at `CRUISE_SHARE` of its slowest ship, is built at a shipyard, and weighs `NAVY_WEIGHT` (0.5) × its
  power in a war's men (§3.5). Fleets are never refilled; a sea hero heals (§3.6).
- **Detection and contact** (`src/sim/systems/navalCombat.ts`, hourly after land combat): a fleet of a
  nation at war sees an enemy fleet within its best ship's `detection` km × (1 − the enemy's least
  stealthy ship's `stealth` ÷ 100), × the air superiority term (`AIR_DETECTION`, 0.25), or its carrier
  wings' quarter range (`CARRIER_SPOT_SHARE`). Two fleets are in contact when one sees the other and
  has a weapon that can hit it (`canHit`: a gun or torpedoes against a surface ship, depth charges
  against a submarine, or carrier wings); contacts join by union-find into sea battles.
- **Closing:** an engaged fleet does not sail (a player's order excepted). From the second hour each
  fleet takes the nearest enemy fleet as its range; beyond both reaches the two close to the longer
  reach, each by its pace (`closeBy`: the template's top speed); between the reaches the fleet of the
  shorter closes by what its pace has over the other's.
- **Fire:** each ship fires at an enemy ship weighed by hit points (kept `COOLDOWN` 4 hours while in
  reach), in the fleets its weapon reaches: guns (battleship 32 km > heavy cruiser 25 > light cruiser 18 >
  destroyer 12) `hard` × `ARMOR_PEN` where armour beats piercing × `SEA_FIRE_SCALE` (2) × its
  strength ÷ size × buffs (+ `navalAttack`, §3.4) ÷ the target's defence buffs (at least 0.05) ÷ its hit points, in ships.
  Torpedoes (`torpedo`, `torpedo_km`: destroyer 40 at 10 km, light cruiser 20 at 8, submarine 70 at 6)
  ignore armour and are × the screen of a target that is no destroyer: 1 − `SCREEN` (0.6) × min(1, its
  side's destroyers ÷ its other surface ships, by element at the hour's start). A submarine is hit only
  by depth charges (`asw`), within the hunter's gun reach, the target picked each hour. Carrier wings
  strike every `CARRIER_CYCLE` (4) hours, a ship a squadron by hit points (`CarrierSunk`, `StrikeHit`);
  a battle may be fought by wings alone. Losses apply together after all fire; `FireEvent`s are drawn.
- **The end** (`world.seaBattles`, saved): a battle's record holds its fleets and the ships each came
  with, its range, its sides' first nations and losses, its start. A fleet under half its ships, or
  with no weapon against an armed enemy once under fire, breaks off unless it stands at the port it
  would sail for (`atOwnPort`): each holed ship is lost or healed on a seeded roll whose chance is its
  wound; for `BREAK_HOURS` (24) it is out of every sea battle (`FormationRetreated`), sailing for the
  nearest port of its bloc its ships reach (`waterKeys`: the lane graph without the passages shut to it,
  the ice counted as ocean; a fleet with a transport its own nation's ports). A distance is in reach
  with 1e-9 km over (`inReach`). With one side gone or no contact for an hour the battle ends: one
  history row, `SeaBattle` (each side's nation and ships lost, packed nation + 65,536 × ships).
- **Rebasing** (`rebaseFleets`, daily): a fleet with no port of its bloc within `AT_PORT_CELLS` (3)
  that is not at sea on an order sails for one; an editor's stationed fleet (`world.station`) stays
  and holds its zone.
- **Sea control** (`src/sim/systems/seaControl.ts`, daily): a zone's power by bloc is the hit points
  (wounds ignored) of the live non-submarine ships with a gun or torpedoes in it (carriers add none).
  The strongest bloc holds the zone unless an enemy bloc has ≥ `CONTEST_SHARE` (0.5) of its power (then
  nobody does; a tie to the lower bloc); with none of its ships there the hold lasts `CONTROL_DAYS` (14).
  A holder no longer a living bloc head loses its zones. `world.seaControl` is saved.
- **Blockade:** a province whose every port a ship reaches has its water in a zone an enemy holds
  (iced ports aside) yields × `BLOCKADE_SHARE` (0.5) (§3.4).
- **Supply over sea** (`src/sim/systems/seaSupply.ts`): a land of the bloc joins its network across the
  sea when a port of it (owned and held) reaches a home port by zones no enemy holds and passages whose
  banks (within `BANK_REACH`, 4 cells) no enemy holds (`passageShut`). Cells it controls that its
  network does not reach, beside water such a way reaches, are beach sources: the beach layer (§4.1).
- **Convoys** (`src/sim/systems/convoys.ts`): a land joined by sea sends its income along its way's
  zones (`convoyWays`, breadth-first from a home port's zone); it keeps Π (1 − t) over them, t = min(1,
  `RAID_PER_BOAT` (0.05) × S) × (1 − 0.6 × min(1, D ÷ S)), S the enemies' submarines and D the bloc's
  destroyer strength there, of nations at war. The gold taken is added up by quarter
  (`world.convoyQuarter`, saved) and the `CONVOY_ROWS` (3) largest are history rows (`ConvoyRaided`).
  Raids sink no ships.
- **Landings** (`src/sim/systems/amphibious.ts`): a land formation boards transports (`TRANSPORT_MEN`
  2,100 men a transport) at a port of its nation within 3 cells of it (not shut by bombing; the group
  not engaged), sails alone (an escort is the AI's choice), and lands within `LANDING_REACH` (8 cells,
  not iced) of its target in a zone no enemy holds, an owned cell first, at org `LANDING_ORG` (0.5),
  then marches on. Repulsed, its transports sail home and it lands where they next stand, or stays
  aboard; so too, while the historical track steers, bound for a foe's cell it holds their nation off from (§7.7, R252b).
  Sunk transports take it with them. A beachhead on a cell of a living nation not at war with it
  goes back to its owner; the AI's landing is for no beach foreign to it, and where its beach has become one on the way it takes the next of that water or
  sails home (R269, ADR-1207). With no port or room, an order is a march (`seaBound`, an order given
  through `moveFormation`: to the nearest port of its land with transports that have room).
- **The player's landings** (ROADMAP R17, R33; ADR-829, ADR-830; `src/sim/systems/landings.ts`): a
  landing is one object (`world.landings`): its target (the cell ordered, and the water and land
  `landingOf` finds for it), its port (one of its nation's), its transport groups, its divisions (each
  with the tick it joined), one state (`gathering`, `sailing`, `returning`) and its escort
  (`world.escorts`, by landing id). It is the player's alone: the AI's landings (`tryLanding` with
  `via`, PLAN 7.90g) do not use it, and its groups are taken by no other order (`inLanding`).
  A player's order goes over the sea (`bySea`, for the order, its hint and a landing's new target alike) to another landmass, or to an open coast of his own that no way
  over ground open to him leads to, nor a march home (§7.2), where he has a port that he comes to on foot: Algiers to Marseilles (ROADMAP R570 [ADR-1468]). It is refused (`seaConvoy`) at once with no landing at the target
  (`NoLanding`), and where the target's or the landing's holder is foreign to it (`Neutral`, ROADMAP
  R20). An order of a land formation to open sea is refused `OpenSea` (17, R22g); at a port bombed shut,
  `PortShut` (16, R21b). Its transports (`chooseTransports`), in turn: a landing gathering for the same
  place (`sameLandingAs`: the click within `SAME_LANDING_CELLS` (2) of the cell it was ordered for, of the
  same holder, or the click's landing within 2 cells of its water and land, R24b, R25a) at a port of its
  land that a way leads to: it joins, and where the landing's room is short, a free group at that port or one called there
  joins too (R21e: one click, one port, one sailing); a free group (standing, in no battle, no landing's,
  carrying no one, with room) at the port of its land nearest it: a new landing there; a group called
  to its land's nearest port (`callTransports`: of the nation's groups standing idle, not held by the
  editor, with room, the nearest by straight cells with a sea way, `CALL_TRIES` (4) tried): a new
  landing; a landing for that place that has sailed: its next voyage. Where the port with a free group is
  another than its land's nearest port, a group is called to the nearer first (ROADMAP R38d, critic run 46,
  R46-N3: a 40-day walk within Honshu; at any distance since R41, ADR-836: 20 straight cells let a division walk
  ~13 days more), when that lands it over a
  day sooner by hours: the march there or the called group's sail there, the later, and the voyage from it,
  against the march to the far port and the voyage from it (`callSooner`, R39d; critic run 47, R47-N3: a group
  called from Sevastopol to Leningrad for Cyprus shuttled at the Straits). A group freed by the click's own re-send
  (R37a) is judged so too, at any distance (ADR-835, R40e: 366 re-sent from Hiroshima walked 24 days to the group
  it freed at Tokyo). A landing gathering for that place at another port than its land's nearest, while none
  gathers there: where a group free at the nearer port or one called there lands it a week sooner
  (`SPLIT_SOONER_HOURS`, 168) than that landing's first group would, it makes a landing of its own at the
  nearer port, a sibling of the click's (ROADMAP R43a, ADR-838, critic run 50, R50-N1: 20841's third walked 41
  cells to Tokyo, landed after 39.6 days, now 5.4; the user's choice of a sibling over a cap on the wait). A
  gathering landing's voyage is counted from its port. None: refused
  `NoTransports` (or
  `NoPort`). The division marches to the port, or stands there, and waits there ashore; its groups and
  its divisions are the player's (`playerOrders`) while the landing is: its groups as `called`, the AI's again
  when standing with no landing and carrying no one (R31d), where transports the player ordered keep the
  order, as warships do (ROADMAP R33d, critic run 43, R43-N1). A group destroyed leaves its landing at once.
  Hourly (`landingSystem`, in `amphibiousSystem` after the AI's boarding): a gathering landing is over,
  all told, those marching to its port stopped where they stand however it ends (R43e, ADR-841), where its target
  became a neutral's (`Neutral`, R21a), its port was
  bombed shut or lost (`PortShut`, `NoPort`, R31b), or it has no group left (`NoTransports`); its groups
  away from its port sail there (those aboard one at the port go ashore there); a division whose march
  ended short of the port is told `NoTransports` and leaves it. It sails when every group stands at its
  port (before its first voyage one that would come only after it may wait, `dueLeft`, is the AI's again, the last of them first,
  where the rest have room for all of it or are back for the others sooner: `leaveLate`, R570 [ADR-1468]), none of its divisions at the port is in a fight, it waits for none still marching (`waited`:
  before it is ready, those that joined within `SAME_CLICK_HOURS` (24) of its first while there within
  `READY_WAIT_HOURS` (144) of the hour it could sail without them, a later one only within `LATE_WAIT_HOURS`
  (168) of its march, R31f; once ready, its groups at its port and a division there (`Landing.ready`, saved as
  `world.landingReady`), only those there within `READY_WAIT_HOURS` of that hour or of their joining if later,
  R44a [ADR-846]; one not waited for goes on the next voyage, its panel saying so), its escort is ready (`escortAhead`) and an hour has passed
  since its last order (`ordered`: a division joined, or it was redirected; R40-N1). It sails with room
  for all at its port (`noRoom`, first fit as at boarding; ROADMAP R36a, critic run 44, R44-B1: a part
  re-sent by one click kept too few groups, sailed with what fit and left the rest at the port, untold):
  short, a group free at its port or one called (`callTransports`: an idle one, else one under way on the
  AI's errands, R37a, critic run 45, R45-B1) joins it and it waits. It waits too for another landing of its
  nation for the same place from its click (first joined, or last order, within `SAME_CLICK_HOURS`; from
  another port) while that one would land more than a day and `SIBLING_SLACK_HOURS` (12, R43a) after it, and
  for six hours after its last order while another landing of its click gathers (`CLICK_HOLD_HOURS`, R43a: a
  click's orders, one by one, find their siblings before one sails), unless that one's own wait is over
  `SIBLING_WAIT_HOURS` (a month, R41, ADR-836; a week before) (`waitsForSiblings`; R37c, critic run 44, R44-N2: two clicks in one hour, two ports, the
  nearer landed alone a week early). Those at the port board then, first fit, those its voyages left at the
  port first (at the port while it was at sea, or there with no room as it sailed; the first left first, then
  by id: `boardOrder`, `Landing.left`, saved as `world.landingLeft`; ROADMAP R59b [ADR-921]) (`tryLanding` with `via`:
  "loading" is that hour, not a state), and the groups carrying them sail for its water (no sea way:
  `NoSeaWay`, over). Those that do not fit (no group to be had anywhere, R17b; or still marching) go on the
  next voyage, and the groups come back for them; one left at the port is told (`NextVoyage`, the news
  "nextVoyage", R37a); groups carrying no one are the AI's again when no one
  is left. A sailing landing's divisions land as any (`amphibiousSystem`: at the landing's water, or
  thrown back, `LandingRepulsed`, those not aboard told `NoTransports`); each leaves the landing as it
  lands, and the landing is over with its last. Thrown back, each aboard the group sent home is told so, and its
  row and panels say "thrown back: sailing home to <port>" (no days to land) until it is ashore, then "thrown back;
  came ashore near <place>" in the news and the row's end (R53a, ADR-876). Held in a sea battle, the row and the
  panels name the nation of the foe fleet in it (R53b, ADR-877), and the map joins the held transports to that
  fleet: a red ring on them and a dashed line in the foe's colour, over the markers (`Snapshot.holds`, R53e,
  ADR-880). Those aboard transports sunk leave it in the hour and are
  lost at sea with them, told `LostAtSea` (the news "lostAtSea"; ROADMAP R38a, critic run 46, R46-B1:
  the landing, left with no groups, ended "no transports" and told them so). A gathering landing, or one with
  some left for its next voyage, that has no group left calls one to its port (free there, or the nearest
  idle, or a busy one) and goes on; with none, it is over. Its groups destroyed, its divisions are told so
  (`TransportsSunk`, 76, the news "transportsSunk": another called, or the landing over), not refused
  "no transports ... at a port it can reach" (ROADMAP R39a; critic run 47, R47-B1: false where another
  group stood idle). A notice keeps the division's name as the page knew it (R39b); the mark is saved while set
  (`world.sunk`, R40b). The same loss of several divisions in one hour is one row naming them (R40c); in the
  ticker's one-line rows (beside a panel, a phone) by its count, the names in its tooltip (`orderNewsBrief`, R42b); a single row there by its gist, a division by its number
  ("366: transports sunk, the landing is over"; a refusal "365: not done, no coast to land on"), its words in
  the tooltip (R43b, ADR-839); on a phone the first tap opens the row to them, the next flies (R43c, ADR-840).
  An hour's orders edit it as a batch (`landingOrders`, before they are applied): one click ordering all
  of a gathering landing's divisions to one other place over the sea from its port redirects it, its port
  and groups kept, or merges it into one gathering for that place at the same port (`redirectGathering`; its groups with it but
  one not there within that one's wait, which is the AI's again, R258;
  R39-B1, R40-B1: one by one, each found its groups held by the rest); where one gathers for that place at
  another port of their land and none of these stands at its own port yet, each order joins that one, keeping
  the hour it joined the landing it leaves (`World.rejoined`; R33d, the grid's recall: re-sent elsewhere and
  back, it kept a landing of its own, and its mate sailed alone); one click ordering all
  of a sailing or returning landing's divisions, all aboard, to another landing gathering for that place
  sends its groups to that one's port, and it joins it (ROADMAP R33b, critic run 43, R43-B1's recall); to
  another place over the sea from its port, it sails there (`retarget`); to land not over the sea (a
  cancel), back to its own port, where they go ashore and march there (`returning`, `then`; with one of it
  ashore, bound for its next voyage, and ordered too, those aboard alone are judged and only a cancel is taken:
  that one leaves by its own order, ROADMAP R48a); to the sea,
  each is refused `OpenSea` at the click and it keeps its course (ROADMAP R36b, critic run 44, R44-B2:
  taken as a cancel, refused a day later at its port; the hover says so, `seaHint` 3,
  "tooltip.bySeaOpen"; for a landing still gathering, `ashore`, "tooltip.bySeaOpenAshore", R38f). The
  tooltip's notes wrap within the screen (R38c); near the screen's bottom it stands above the mouse (R39c);
  for land formations in no landing on open sea with no coast near, `plain`, "tooltip.bySeaOpenPlain". Some of
  those aboard at sea: refused `AtSea` (20, "it is at sea with its landing, which goes as one", ROADMAP R33c). A division ashore ordered elsewhere leaves its landing
  (`detachDivision`: the groups it no longer needs are free, those at its port first, R40-B1; the hour's
  `World.freed`, which the landing its order makes or joins takes first, a gathering one only those at its port or there within its wait,
  R37a, R258: freed to the AI at once,
  the one needed was off on an errand when the new landing sailed short) and takes the order; refused, it is back in it as it was (R24a). It is told it leaves (`LeftLanding`, the
  news "leftLanding") where the landing goes on with others, once the hour's orders are in
  (`tellLandingsLeft`; a whole click sent elsewhere is not told, R25b, R27c). An order for the landing
  it has changes nothing (R23b, R23e). A player's order to a landing's transports is refused `Convoy`
  (19, R31a).
  The panel (`voyageOf`, ROADMAP R17c, R22c): marching to its port (with its days there where over a day, R42a:
  "its landing waits for it"); waiting there for transports (also
  when all of it is there and a group is on its way, R37b); at its port with them, waiting for the rest
  (`gathering`, "At {port}, waiting for the rest of the landing"), with how many it waits for are at the
  port of how many and the days the furthest has left to march (`marchHoursLeft`); all there, ready
  (`ready`, for its escort or the hour; `sibling`, waiting for the landing from another port for the same
  place, with its port and the days, R38b); left at the port by a voyage (`nextVoyage`, with the days until a
  group can be at the port for it and all aboard are ashore, `nextVoyageHours`: the landing gathers for the
  next voyage only then, R58b, R59a); at sea (also aboard
  transports sunk this hour, R38a); aboard,
  sailing back to its port (a cancel, or a recall to a landing gathering there: R37b, critic run 44,
  R44-N1). The notice of a landing left goes at the next order; a next voyage's, as a refusal's, at the
  next order or change of state (`staleNotice`); the hover over a place a landing at sea would turn back for, to join
  the one gathering there, says so (`seaHint`'s `rejoin`, "tooltip.bySeaRejoin"). The hover over the place of the
  landing they already have, gathering over a day more, says when it sails, in days, and why: the last of it on its
  way, or a sibling of its click from another port (`seaHint`'s `sails`, `sailsIn`: `waitLeft` or `siblingWait`, the
  later; "tooltip.bySeaSameWait", "tooltip.bySeaSameSibling"; ROADMAP R42a, critic run 49, R49-N5). The map's mark and an order's news are judged
  against the landing the order is for (`seaOrderLanding`, `seaHint`: from the landing's port while
  aboard, R27b, R43-N4; `landedAway`, R26a, R27c).
  The escort (ROADMAP R17d): an order with `escort` that makes a new landing keeps a warfleet for it
  (`escortConvoy`: of its nation's fleets with no transports standing idle, not the player's, not held
  by the editor, no landing's, no other's escort, of the `ESCORT_TRIES` (8) nearest by straight cells to
  the landing's water the one there soonest, `sailHours`, R23d), where it stands. None:
  `ConvoyUnescorted`. Hourly (`escortSystem`) it sails for the landing's water once its voyage is at
  least the wait left (`waitLeft`: the longest march of a division waited for and the voyage of a group
  still on its way, R22d); the landing ready to sail waits while it is in a battle or would be there
  after the transports. Its landing over, it is the AI's again and sails back to the cell it came from
  (else home). A player's own order of it makes it theirs.
  A save from before R33b (its `world.convoyPort`, `world.seaFetch`, `world.seaFetchAt` sections) is
  read into landings at its first hour (`migrateLegacyLandings`). `world.embarked`, `world.seaBound`,
  `world.landings` and `world.escorts` are saved.
- **Bombardment** (`src/sim/systems/bombardment.ts`): a fleet not under way and not in a sea battle
  fires on land formations within its guns' reach (12–32 km) at the element of most hit points:
  effectiveness (§5.2) × strength ÷ size × `FIRE_SCALE` × `BOMBARD_FIRE` (2.5); its losses count to org.
- **Port damage** (`src/sim/systems/bombing.ts`): bomb tons ÷ (`PORT_TONS` (60) × the port's level), up
  to `MAX_DAMAGE` (0.9), repaired `REPAIR_DAILY` (0.02) a day; at `PORT_SHUT` (0.5) no embarking and no
  delivery.
- **Carriers:** their wings are based on the fleet (`wingBase` −fleet), move with it (`carryWings`),
  and are lost with it or when the fleet has more wings than live carriers; `manDecks` crews empty
  decks (§6.3).
- **The naval AI** (`src/sim/ai/naval.ts`, daily on each nation's turn): at peace fleets go home; at
  war warfleets in port sortie, within `SORTIE_KM` (2,500), to their own landing's water, else the
  nearest enemy port or fleet whose zone's enemy power their combined power matches, else to a forward
  base; away, a fleet goes home outnumbered `AVOID_RATIO` (1.5) or under enemy naval bombers unescorted,
  else battle, chase, station or home. Submarines raid convoy ways within `RAID_KM` (4,000); sea heroes
  follow their nation's strongest fleet.
- **The invasion AI** (`src/sim/ai/invasion.ts`): for a war with no land front, a landing on the
  nearest enemy port or coastal capital in the same waters (`planLanding`); with its own front held, a
  landing of the free army far from it scored by city worth (`planNormandy`); island armies ferried to
  a front's port (`planFerry`; while the historical track steers, to no front it holds: §7.7, R253). A nation with a
  landing at sea plans no other landing.

### 6.3 Aircraft
`src/sim/systems/air.ts` and its neighbours; hourly in the air system: repairs (at 00:00), the day's
strike counts cleared, bases and sorties, the airborne by zone, air power, strikes, air lift, air
combat, AA.
- **Types and templates** (`data/units/air.json`, `data/templates/air.json`): fighters, tactical,
  strategic and naval bombers, close support, transports and the ballistic missile (§6.4); groups of
  3–4 squadrons (§3.6). A wing is a formation of an air template; `offLand` (no land rule reads it); it
  is paid upkeep and not drawn at its base.
- **Bases** (`src/sim/data/airbases.ts`, `world.airbases`, static): every capital at level 4, a city of
  size 5 at level 3 (`airbases.json`), and bases by hand at 4 or 5; held by its cell's controller; room
  `AIR_PER_LEVEL` (50) aircraft a level (`wingAircraft` = Σ count × size). A carrier holds a wing a live
  carrier. `world.wingBase` (saved): an airbase + 1, or −fleet. The random world has the same bases.
- **At the start** (`data/scenarios/1938/air.json`, `src/sim/data/wings.ts`): 198 wings of 41 nations at
  the base of their nation with most room, and a naval bomber group a carrier.
- **Building:** a wing is queued like any formation and delivered at the nation's airbase with room
  nearest its capital (`airfield`, §3.7); the economic AI buys wings while air upkeep is under
  `AIR_SHARE` (0.1) of the army's, rebuilds towards its start count (`world.airStart`) under
  `AIR_REBUILD_SHARE` (0.035) of income, a fighter while fighters are under half its wings else a
  tactical bomber (`pickWing`), and a strategic bomber group for warheads without one.
- **Losing a base:** a wing whose airbase is taken falls back to one its nation holds with room
  (`fallBack`), its mission ended, or is lost; a carrier's wings move with it (`carryWings`), are lost
  with it, or when the fleet has more wings than live carriers; `manDecks` crews empty decks (on delivery
  and at most one deck a month by the economic AI).
- **Missions** (`world.wingMission`, saved): patrol, strike or supply, at a place within the wing's range
  (its least `rangeKm`); refused `OutOfRange`, `NoBase` (also while ferrying), `NotLand`. A rebase reaches
  `FERRY_RANGE` (2) × range, to a base of its side with room within `BASE_PICK_CELLS` (2) of the point
  given, and clears the mission. Across the sea the AI ferries a wing (`orderFerry`, `world.wingFerry`,
  saved: arrival at the slowest transport's pace, else `SEA_FERRY_KMH` 30); a ferrying wing flies
  nothing.
- **Sorties** (`world.sorties`, saved; `src/shared/sorties.ts`, `sortieAt`): derived kinematics from
  base, target, launch and speed. A wing with a mission and no sortie launches each hour, with
  `TURNAROUND_HOURS` (2) between; a strike turns back at once, a patrol stays min(`PATROL_MAX_HOURS` (4),
  2 × (range − km) ÷ speed). Patrols of one nation over one place relay, launched a cycle ÷ n apart. A
  target out of range (its carrier moved) waits.
- **Air combat** (`src/sim/systems/airCombat.ts`): sorties of nations at war within `INTERCEPT_KM`
  (150) meet (linked meetings are one `AirBattle` at the nearest pair); each fires strength × aa ×
  `AIR_FIRE` (0.05) × (1 + `airAttack`) ÷ max(1, the target's defence) ÷ (1 + its `airDefense`) ÷
  `hpPerUnit` (§3.4), spread over its foes by aircraft. A
  wing with no aircraft left is lost; one that lost `BREAK_OFF` (0.25) of its aircraft turns home (unless
  already on its way back).
- **AA:** land and sea elements (not wings or troops aboard) fire `AA_FIRE` (0.2) × aa × strength ÷ size
  at sorties within `AA_CELLS` (1) of them, not at those flying home.
- **Air superiority** (`src/sim/systems/airSuperiority.ts`; `world.airPower`, saved): each hour a zone's
  power by nation decays × `AIR_POWER_DECAY` (0.97153: a day's half-life), entries under
  `AIR_POWER_FLOOR` (0.5) dropped, and gains Σ strength × aa of each sortie airborne there (not flying
  home). A nation's superiority s in a zone = its and its side's power ÷ (that + its enemies'), 0.5 in an
  empty zone. Read by: land fire (× 1 + `AIR_SUPERIORITY` (0.2) × (2s − 1), §5.2), supply gain
  (`AIR_SUPPLY`, 0.5), fleet detection (`AIR_DETECTION`, 0.25), strike fire and bomb tons
  (`AIR_STRIKE`, 0.25: `strikeFactor`), the air AI (`AIR_HELD`, 0.6), a nuclear bomber's chance of being
  stopped (§6.4), and the air map mode (`airHolders`).
- **Strikes** (a strike mission's sortie at its target): each element fires effectiveness (§5.2) ×
  `STRIKE_FIRE` (0.2) × its health share ÷ `hpPerUnit` at enemy elements within 1 cell, × (1 +
  `airAttack`, §3.4), × the strike
  factor, × `DISPERSED_STRIKE` (0.25) on formations out of contact, and the k-th strike of a day on a
  formation at 1 ÷ (1 + k) (`formations.struck`, cleared at 00:00); fleets in the area are hit too (no
  submarine), hard attack × `NAVAL_STRIKE_FIRE` (1), each squadron's share on one ship by health
  (`StrikeHit`, `CarrierSunk`). In a sea battle a carrier's wings strike every 4 hours instead (§6.2).
- **Bombing** (`src/sim/systems/bombing.ts`): a strike's `bomb_t` × the strike factor falls on the cells
  within `BOMB_CELLS` (1): damage += tons × `BOMB_DAMAGE` (2) ÷ the enemy industry there, at most
  `MAX_DAMAGE` (0.9) (`world.bombDamage`, saved; income reads it), and on ports (§6.2); repaired
  `REPAIR_DAILY` (0.02) a day.
- **Air supply and paradrop** (`src/sim/systems/airLift.ts`): a supply mission's transports give
  `AIR_LIFT` (1/48) of supply an aircraft, in equal shares, to the formations of their nation or side
  short of supply within 1 cell. A paradrop: an infantry formation not engaged or aboard, at its
  nation's airbase within 2 cells, with enough of its transports there not flying (`PARA_MEN` 64 men a
  plane, first by id), lands at org `PARA_ORG` (0.5) and takes an enemy cell (or frees it to its owner).
- **The air AI** (`src/sim/ai/air.ts`, daily, with the AI on): leaves wings ferrying, carrying a warhead,
  held by a player's order (`PLAYER_MISSION_HOURS`, 24), or whose carrier is in battle. A wing's role is
  its first squadron's: fighters patrol over the fronts, bombers strike massed enemy forces or, where
  superiority ≥ `AIR_HELD`, industry; carrier wings take the naval role (fleets, then the front, then
  land forces) and never rebase; transports lift formations under `LIFT_BELOW` (0.5) supply and drop
  paratroops. At peace missions are cleared. A wing with nothing in range moves a base towards its goal
  (`toward`, at most 2 ranges a day) or across the sea (`overSea`).
- **Drawn** (§8): sorties at T0–T2, air battles, strikes and bursts; the air map mode.

### 6.4 AI nuclear weapons
`src/sim/systems/nuclear.ts` (daily, its launches' arrivals hourly).
- **Programme:** the techs (`data/tech/nuclear.json`): `atomic_bomb` (with computing), `thermonuclear`
  (×`THERMO_YIELD` 50), `ballistic_missiles` (rocketry and the bomb). Only a nation that goes for the
  bomb (`goesForBomb`: nukes allowed in the world's setting and not barred for it, `world.nukesBanned`,
  and income ≥ `NUKE_PROGRAMME_INCOME` 1000) researches the nuclear chain (§3.7); one barred later keeps
  its techs, its lines unpaid. `NuclearPower` is a history row.
- **Warheads** (`world.warheads` {stock, paid}, saved): paid daily from the treasury, never into debt,
  `WARHEAD_GOLD` (400) over `WARHEAD_DAYS` (90) each, while 10 × (stock + 1) ≤ `STOCKPILE_SHARE` (0.1) ×
  income, not bankrupt, up to `WARHEAD_MAX` (100); upkeep `WARHEAD_UPKEEP` (10) a month (§3.4); the
  economic AI scraps warheads before fleets and army when it cannot balance its books. A dead nation
  loses its stockpile.
- **Means:** a strategic bomber group at its base with the target in range flies a real sortie (a free
  one, or one taken from its raids; the lowest-id group is kept off raids as a reserve); on arrival it
  is stopped short by a hashed roll under `BOMBER_INTERCEPT` (0.8) × (1 − the defender's superiority),
  or if lost. A missile flies from the capital, at most `MISSILE_KM` (10,000 km) at `MISSILE_KMH`
  (20,000 km/h), and nothing stops it. Missile first, then bomber. `NukeMeansLost` when the last means
  goes. A bomber stopped short is told (`NukeIntercepted`: History, the ticker, a war's rows; the city nearest its
  target; ROADMAP R133).
- **The decision** (`nukeDecisions`, daily, at war; a living nation with a warhead, its nukes AI layer
  on, no overlord, nukes allowed): it weighs, in each war, strikes on the enemy's capitals and up to
  `NUKE_TARGETS` (6) places where enemy land formations are most massed, on land the enemy owns and
  controls, within `FRONT_KM` (1000) of its side's formations or capitals (anywhere when avenging, in
  extreme desperation or by resolve), not within 4 blast radii of a burst of the last 7 days or a
  warhead in flight, nor at a capital struck within a year. Each with each yield:
  - value = clamp01(`TARGET_SCALE` (10) × (enemy output share in the blast + enemy men share − own men
    share) + `TARGET_CAPITAL` (0.3) at a capital) × through (the chance it gets through); on a first
    strike a capital counts only with ≥ `CAPITAL_MEN_MIN` (0.01) of the theatre's men in the blast and
    its nation ≥ `CAPITAL_WEIGHT` (0.1) of its side's output; a theatre is the men within 1000 km, at
    least `THEATRE_FLOOR` (0.25) of a side's and `THEATRE_MEN_MIN` (250,000);
  - U = value × desperation × doctrine + through × (bonus − `RETALIATION_WEIGHT` (0.8) × retaliation −
    alliance cost − outrage − `TABOO_WEIGHT` (0.6) × taboo (halved when extreme) − dead cost), the bonus
    `RETALIATION_BONUS` (1) when striking back (and retaliation then not weighed);
  - doctrine = 0.5 + aggression ÷ 100; desperation (at most 2) from its land held by others, its men
    lost, its capital threatened (land forces within `CAPITAL_THREAT_KM`, 150) or taken, fighting to the
    death; extreme = ≥ 1 with the last three;
  - retaliation = the most any enemy or its ally (not a puppet) could answer: min(1, warheads ÷
    `RETALIATION_FULL` (5)) × doctrine, a bomber in flight counted; with `MAD_WARHEADS` (2) a side, U is
    capped at 0 unless extreme or striking back;
  - alliance cost `ALLIANCE_COST` (0.05) an ally not beside it, at most 0.3, halved when extreme; dead cost
    `DEAD_COST` (0.1) a million civilians × max(1, 2 − doctrine);
  - a strike is taken above its floor max(`NUKE_FLOOR` 0.025, 0.1 × min(1, through × people ÷ 1e6)), the
    best first, at most one a day; a first strike only on an enemy that threatens (a warhead, a quarter
    of its income realm to realm, or forces near its capital); none within `STRIKE_GAP_DAYS` (60) of its
    last unless striking back (a launch stopped short starts no gap).
  - *Resolve:* a long war won (score ≥ 0, no enemy able to answer, no MAD) builds a resolve to 2 at 2
    years, one strike in 90 days, at most 3 a war, on nations of ≥ a tenth of the side's output.
  - *Grievance:* the struck realm may answer the striker within `RETALIATION_DAYS` (90) from any
    distance; a strike on forces is answered at forces only.
  - `NukeDecided` with its utility; `restraintOf` gives the panel the reasons a nation holds back.
- **The burst** (`detonate`): blast radius `BLAST_KM` (25) × yield^⅓ kills `BLAST_KILL` (0.9) of the
  elements by falloff, `BLAST_PEOPLE` (0.05) × yield^⅔ of the people, and sets industry damage up to
  `BLAST_DAMAGE_MAX` (0.95); fallout laid downwind by the day's wind (`FALLOUT_KM` 200 long, `FALLOUT_WIDTH_KM`
  20) on `world.fallout` (saved), halving in `FALLOUT_HALF_LIFE` (365) days, costing formations 0.02 × f a
  day, output × (1 − 0.8f), march time ÷ (1 − 0.5f). The taboo (`world.nukeTaboo`) drops to
  `TABOO_AFTER` (0.3) and recovers `TABOO_RECOVERY` (0.0005) a day. On a nation struck by another: outrage
  against the striker (+`OUTRAGE_STRIKE` 40, decaying), shock (`NUKE_SHOCK` 30, at most 60, into its war
  exhaustion; a shocked side sues at 80 even where refused), − `NUKE_GOLD` (0.1) of its treasury,
  + `NUKE_UNREST` (40) round the burst; the striker's alliance loses `NUKE_UNITY` (20) unity. Rows:
  `NukeCasualties`, `NukeToll`. The strategic AI's pariah rules read the outrage (`PARIAH_WAR`, a
  coalition from `PARIAH_COALITION`).
- **Shown** (§9): flash, ring and cloud at every tier (`src/render/fx/nuke.ts`; the cloud 9 s on the page's clock),
  and ground zero's mark, the blast radius's dark-edged amber ring about a dot, at least `MIN_PX` (18) in radius, for
  `MARK_MS` (20 s, the last 4 fading; ROADMAP R81c): a burst read at a world zoom after its cloud. The ground (mark,
  shockwave, the cloud's stem and skirt) is drawn under the units' counters and tags, the flash and the cloud's cap over
  all (ADR-1044): a struck stack reads through its burst; an alert with Go to (`nukeAlert.ts`, at most 3,
  72 hours of game time and 8 s on screen), the game paused on a burst (`nukePause`, on by default); the
  fallout map mode; ruins that darken; the decision's row worded by its utility (`NUKE_WEIGHED_LONG` 0.1, `NUKE_WEIGHED_NONE` 0.5).
- **God** (`tick.ts`): nukes on or off (`nukesEnabled`, `setNukes` a nation), `grantWarheads` (0–100), a
  strike by any nation (`launchNuke`), or God's own burst (`godNuke`: no outrage, grievance or war
  memory). For the nation a player takes, the nukes AI layer is off.
- **Checked** by the checker's `nukes` rules (§10.1).

---

## 7. AI

Every nation's AI is a set of systems that give the same commands a player can, in the tick's order
(§2.5): strategic, operational, invasion, naval and air AI early in the hour, the economic AI after
production and research. `src/sim/ai/`.

### 7.1 Layers and switches
- **Layers** (`src/sim/ai/layers.ts`): army 1 (fronts, invasions, hollow merging), navy 2, air 4,
  diplomacy 8, economy 16, nukes 32. `aiRuns` asks whether a nation's layer runs: never when the world's
  AI is off (`aiEnabled`) or the nation's is (`aiOff`, `setAi`); for the nation a player takes, as its
  mask (`World.playerAi`, `setPlayerAi`: `PLAYER_AI_DEFAULT` 31, every layer but nukes; `PLAYER_AI_ALL`
  63). Taking a nation resets the mask and ends the orders the player gave before; releasing it gives its AI back. A start's garrisons keep
  to their places whoever is played (`PlayerOrderKind.kept`, §7.8; R539, ADR-1433), so a nation taken and given no order goes as it would with nobody playing.
- A player's order to a formation keeps every AI off it until the order is done (`playerHeld`;
  `PLAYER_MISSION_HOURS` for a wing). Without the economy layer a nation still gets its research budget
  and refills.

### 7.2 Strategic AI
`src/sim/ai/strategic.ts`, daily at the day's start.
- **Peace by stalemate:** every war over `STALEMATE_DAYS` (720) with |score| < `STALEMATE_SCORE` (15) and
  both sides' exhaustion > `STALEMATE_EXHAUSTION` (40) ends on its score, unless a side fights to the
  death. Other peace is the war system's, for every nation alike (§3.5).
- **Who acts:** a living nation that is no puppet, with its diplomacy layer, on its day
  ((day + id) mod `STAGGER` (7) = 0); draws by `hash32`. A realm's strength is the men of its formations
  (`forceMen`: a fleet weighs `NAVY_WEIGHT` × its power), a puppet's counted with its overlord.
- **War:** with fewer than `MAX_WARS` (2), aggression ≥ `PACIFIST_BELOW` (15), gold ≥ 0 and not
  bankrupt, it scores each land neighbour `whyNotWar` allows (§3.5):
  aggression ÷ 100 × (min(`RATIO_CAP` 3, attack ÷ defence) − 1) + `OPPORTUNITY` (0.3) if the target is at
  war (a rising's war aside, §7.8) + `CLAIM` (0.3) if it holds a province whose centre the target owns − its largest exhaustion ÷ 100 −
  `WARS_PENALTY` (0.4) × its wars + `PARIAH_WAR` (0.5) × the target's nuclear outrage (§6.4) + `RESTLESS`
  (0.3) × min(1, years since its last war ÷ `RESTLESS_YEARS` 10) when at peace. Attack and defence are the
  two realms' strength plus `ALLY_WEIGHT` (0.4) of their partners' and guarantors' (defence at least 1).
  With no neighbour over `DECLARE_AT` (0.5) it tries targets across the sea (holders of ports its
  transports at port reach, not iced or held by an enemy; a nation not among the powers only those within
  `SEA_REACH_KM`, 4000, of such a group, R74h). The powers (`seaPowers`, R76c): the seven of `worldPowers` (a
  share of the world's strength plus its income plus its warheads, the start card's measure) and the seven largest
  navies. A target across the sea scores its utility less `SEA_KM_COST` (0.1) for each 1,000 km to its realm's capital
  from the nearest transport group, or to its nearest port if further (R78b). A neighbour of its home (`homeByLand`)
  borders its capital's land (its capital city's cell, not the coordinates, which lie in the sea for a shore city; R218)
  or a piece of its own of `HOME_KM2` (500,000 km²) or more (`homeNeighbours`, R82d, R84h)
  where some of its land men stand on the border's land (R217, ADR-1146: its army may walk there); any other land
  neighbour is one by a colony and costs `SEA_KM_COST` a 1,000 km between the capitals. For a nation with no land neighbour, or
  none by its home (R86c, ADR-1069), each target, by a colony or across the sea, less only the cost beyond its cheapest's
  (R85e, ADR-1068). A sea power at peace with no land neighbour, or none by its home, orders a
  transport group as a landing's want does (`landlessPowers`, R85e). It declares on the best with probability
  `DECLARE_P` (0.25) × aggression ÷ 100, unless the side `declareWar` would call against it (`callSides`) has over
  `PILE_REALMS` (4) realms (nations that are no puppet) for each of its own: then on its next best so judged, or none
  (R82f, ADR-1042; in 1848 and 1805 the odds and the wants of §7.8 stand in its place). So too a target no land neighbour of its home (across the sea, or by a colony) when those sides
  touch nowhere by land where a man of the declaring side stands (`sidesTouch`, `armyLands`, R217) and fewer of its free men (standing, beyond `DEPLOY_RANGE_CELLS` of its own
  fronts) may march to a port where its transports stand than its largest group there holds (`noLift`, `seaLift`;
  R139, ADR-1119).
- **Mass, then declare** (R97b, ADR-1089; `ai/massing.ts`): a nation in no war that so chooses a war on a neighbour
  of its home does not declare at once. It brings `MASS_SHARE` (0.7) of its land formations on the border's land to
  within `MASS_NEAR_CELLS` (15) of the border (each sent to its nearest point; refused there, to a point another was
  sent to that day, or, of none yet, to each point not yet asked once: R224, ADR-1150; the day's asks keep the regions
  their refused searches walked, `keepRegions`, R225) and declares when `MASS_READY` (0.5) of its men there stand so, if it
  would still declare that day (`whyNotWar`, its gold, the pile, the blocs' deterrence). It gives the war up after
  `MASS_DAYS` (90), that target then barred to it for `MASS_BAR_DAYS` (365), or when it is at war; a nation with no
  other living neighbour declares at that limit all the same (R123, ADR-1106). A nation at war
  declares a second war on a neighbour of its home only with `MASS_SECOND` (0.15) of its men at that border. A
  neighbour by a colony only (or on lands none of its men stand on, R217, so with a lift), and a target across the sea,
  are declared on at once: no massing begins with no man of its nation on the border's lands (`mass` in
  `diploInvariants`). `World.massing` and
  `World.massBarred`, saved. Test: `tests/unit/massing1938.test.ts`. **The target answers** (R103, ADR-1093): once
  `MASS_SEEN` (0.25) of the massing nation's men stand at the border, the target, if in no war, preparing none and
  its army its AI's, brings `MASS_SHARE` of its own formations to its side of it the same way; of two massing on
  it, the one with the more men there. That day, once a massing, `MassingSeen` is told in the ticker and the history, and `MassingCalledOff` if it then
  ends with no war on its target (R129, ADR-1109), told at the hour's end and only if its nation is not at war with the
  target by then, both living (R134, ADR-1116: `tellMassingsOff`; diploInvariants' `massOffBreaks`)
  (R122, ADR-1107; `World.massTold`, saved). Test: `tests/unit/massAnswer1938.test.ts`.
  **In a war of years** (§7.9: Britain's; R535, R561 [ADR-1446]) a nation may prepare such a war too, or be the one it is
  prepared on. Its army is its generals' then (§7.8), and it is they who send to that border whoever is in none of their armies
  (`borderToHold`, `sendToBorder`), but for him who has a beaten enemy within `ABOUT` (5) cells, one that goes back: he would be
  called back to it as soon as it stands (R564 [ADR-1452]). With rules of war of its own a world counts for a border only who has a way there by land, to the cell
  (`piecesOf`; R565 [ADR-1453]). The day's step orders none of its men. What it was told of it answers until that is over.
  The war at hand has two fifths of its formations meanwhile (`AT_HAND`; of those with a way to that border, all others are its own: R565 [ADR-1453]), and more of those that are not for the border only
  against an enemy on its own country's land. Who stands at the border leaves it for a place of the war at hand within 16 cells
  of him, who is on the way there for one within 5 and after those within 40 of it who are not (R566 [ADR-1454]), and either for one within 10 of his capital, to which all others go before
  him; for no other, a landing at home neither. So nobody is halted on the way, nor called back to a front far off, nor turned
  from it three times (`border` in `battleInvariants`).
  Test: `tests/unit/massing1805.test.ts`.
- **Threat pacts:** an unaligned nation whose neighbour of aggression ≥ `THREAT_AGGRESSION` (50) is over
  `THREAT_RATIO` (1.5) times stronger and not yet at war with it, with probability `ALLY_P` (0.3), joins
  the strongest neighbouring alliance without that neighbour that `canJoin` allows (a great power avoids
  one with another), else forms one with an unaligned neighbour of the threat (unity 40).
- **Monthly:** a coalition against the nation with over `HEGEMON_SHARE` (0.25) of the world's income (its
  unaligned neighbours, not its puppets or allies, at least two with no war among them and at most one
  great power; unity 50); a pariah league against the worst nuclear pariah (§6.4); and rivals apart: of the
  `GREAT_POWERS` (6) largest, after `RIVAL_GRACE_YEARS` (3), a great power in an alliance with another
  loses `RIVAL_LOYALTY` (30) loyalty a month (with its diplomacy layer) and leaves under 25.
- **The blocs (the historical track's games only, after it, R67c-d, ADR-981):** the two strongest alliances led by a
  nation with an assured second strike (§6.4); rivals apart does not part them, and no nation of one declares war on
  a side the other stands on (the target, the overlord leading its defence, a guarantor of either).
  Monthly, a bloc's leader aids a nation of neither bloc at war with a member of the other (R67e, ADR-990): AID_SHARE
  (5 %) of its income in gold, and while that side is losing a division of volunteers of its men and gold; at most
  AID_WARS (3) wars a month; a `BlocAid` row.
  A bloc is a defensive pact (R81a, ADR-1033): none of it is called to a member's war of its own making (the attacker's
  allies are not called when the attacker is of a bloc); to a member's defence its leader comes at any distance and its
  other members only within reach, as an attacker's ally does; guarantors as before.
  A bloc that ends (R80b, ADR-1045; ADR-1031's answer 3): the track's `allianceEnd` dissolves the alliance its `leader`
  leads (every member out, `AllianceDissolved`). From then on no alliance that leader leads is a bloc, and the blocs
  are one, the strongest of the rest (after the Warsaw Pact, NATO): with one, no deterrence and no aid, and a pact the
  ended leader founds (the CIS) is an alliance as any, its members called to their own wars. Checked by
  `diploInvariants`' `bloc`.

### 7.3 Operational AI
`src/sim/ai/operational.ts`; every 6 hours, each nation at war with its army layer once a day
((tick ÷ 6 + id) mod `STAGGER` (4) = 0). In 1848 and 1805 the armies of §7.8 are commanded instead (`planArmies`).
- **Fronts:** the frontier cells held by the nation or a partner beside an enemy cell, bucketed into
  sectors of `SECTOR_CELLS` (4) × 4 cells; a sector's threat is the enemy's land strength in the 3 × 3
  sectors round it. A front's cells are kept from plan to plan and mended at the cells that changed
  hands (`World.frontParts`, derived, PLAN 7.139), by what else their making asked. While the historical
  track steers, which enemies a front is with is asked at each plan (§7.7, R252a).
- **Free formations:** not engaged, retreating, marching home, aboard, player-held, marching to a port
  where its transports stand (the invasion AI's), or a hero sent to a fight (`joinFights`). They are
  grouped by what they can reach (landmass, province group, pocket of up to `POCKET_CELLS` (4,096) open
  cells, wide ground), the reach asked only when needed. Those within `DEPLOY_RANGE_CELLS` (60) of a
  sector they reach deploy; the farthest `RESERVE` (0.15) of them stay put; those beyond range are
  garrisons.
- **Allotment:** threatened sectors are filled first in proportion to threat, the others by 1 + threat ÷
  `THREAT_UNIT` (10,000), each at least one while formations last, nearest first; a march under way
  keeps its sector unless it must yield. A threatened sector where the enemy stands on the planner's own land
  weighs `INVADED_WEIGHT` (4) times its threat (R98c, ADR-1090; not while the historical track steers): of two
  fronts, the one that loses ground at home has the more of the army. Test: `tests/unit/invadedFront1938.test.ts`.
  A sector whose front the historical track holds shares with the others, by its cells (§7.7, R257).
  **The player's front orders** (`src/sim/ai/frontOrders.ts`, `World.frontOrders`, saved while not empty; R282 [ADR-1213]), by the enemy
  across, of the nation played alone: *Hold*: no sector is attacked for that enemy's land, and one with no other's beside it is manned along its length by its
  threat (`manHeld`); no land hero joins a fight while a front holds or falls back. *Attack*: a sector beside that enemy is taken as threatened, weighs
  `ATTACK_WEIGHT` (4) times and attacks whatever the odds. *Pull back*: for `BACK_DAYS` (10) its formations within `BACK_CELLS` (8) steps of the front, over its
  side's land, march to that line, through a fight too (as a march the player gives there), and then stand; its sectors are no part of the plan. An order
  ends with its war, with another nation played, or by the AI's choice asked back. Landings, the air and the fleet are not told by it.
- **Orders:** a sector whose allotted strength is ≥ `OFFENSIVE_RATIO` (1.5) × its threat attacks (a
  threat of 0 always): its formations march on the enemy cell beside its front nearest its centre; with
  armour among them (≥ `SPEARHEAD_ARMOUR` (0.5) of a template's upkeep in tanks) the armour attacks and
  the rest hold. Otherwise they hold its front cell nearest its centre. No new order when the target is
  within a sector of the old or already reached. A refused order is remembered (`World.refusedOrders`,
  derived: the cell last refused and up to `REFUSED_KEPT` (16) before it, R225) and not asked again from the same
  cell, template and grid; a corridor's refusal holds while its route is the same. An order the movement system refuses as `LongWay` is diverted to another
  target up to `DIVERTS` (2) times.
- **From afar:** every `MARCH_DAYS` (8) days (by id) a free, idle formation more than the deploy range from
  every sector it reaches marches to the nearest sector with nobody of over `takeMen` (1,500) men in it
  (its own front's, or a partner's when its own has none for it). And on its day a nation sends up to its
  reserve's count of its farthest formations "to spare" within `SPARE_RANGES` (3) × the range, to empty
  sectors of its own front, no more than the front can give. A refused march waits `FAR_RETRY_DAYS` (40)
  (`World.farWait`, saved).
- **Hollow formations** (`src/sim/ai/hollow.ts`, daily, army layer): §3.7.

### 7.4 Navy, invasions and air
The naval AI and the invasion AI are §6.2 (`src/sim/ai/naval.ts`, `src/sim/ai/invasion.ts`, each nation
weekly by `STAGGER` (7)); the air AI is §6.3 (`src/sim/ai/air.ts`, daily); the nuclear decision is §6.4.

### 7.5 Economic AI
`src/sim/ai/economic.ts`, monthly after the economy's month (the hollow merge daily). On projected
accounts (gross, upkeep, admin, efficiency's cost, research), in order:
1. **Short of money** (balance under need, `DEBT_PAYBACK` (1/12) of the debt + `MARGIN` (0.05) of income, and
   gold under `RUNWAY_MONTHS` (3) × the shortfall): scrap warheads over `STOCKPILE_SHARE`; lay up standing
   fleets, the dearest first, while the navy costs over `NAVY_SHARE` (0.12) of income (`FleetsLaidUp`);
   then disband land formations, the fewest tanks first, then the fewest men, half their men back
   (`DISBAND_MANPOWER`); not those in contact, player-held or heroes.
2. **Suppression** of unrest from `SUPPRESS_FROM` (40) where it can pay (§4.6).
3. **Means:** a delivery bomber for warheads without one; transports for a landing or the ferry (with
   `DELIVERY_RESERVE_MONTHS` (1) of reserve); saving for a first warship while outnumbered at sea with
   few formations (`FEW_FORMATIONS` 3). Research is set before building (§3.7).
4. **The army:** an order while the army costs under `ARMY_SHARE` (0.35) of income at peace, `ARMY_SHARE_WAR`
   (0.6) at war (`PEACE_ARMY_BASE` 0.3), keeping `RESERVE_MONTHS` (3) of reserve at peace and
   `WAR_RESERVE_MONTHS` (0) at war, in parallel slots (1 + income ÷ `PARALLEL_INCOME` (400), + `OUTNUMBERED_SLOTS`
   (1) when outnumbered on a land front, at most `MAX_PARALLEL` (6)). The mix: cadre divisions under `POOR_INCOME` (20), armour by `armourWanted`
   (§6.1), motorised against armour-heavy enemies, else infantry; at war an order it cannot pay falls back
   to a cadre division, one whose techs it lacks to infantry or cadre. The levy: an outnumbered nation
   raises up to `LEVY_MONTH` (2) cadre divisions a month for manpower alone.
5. **Refills** (§3.7).
6. **Fleets** under `NAVY_SHARE`: a carrier first for income ≥ `BATTLE_FLEET_INCOME` (1000) with fewer than
   `CARRIERS_KEPT` (4) afloat, then a battle squadron at that income, a cruiser squadron from `RICH_INCOME`
   (200), else destroyers (from `POOR_INCOME`); none while another warship is in training (a carrier or
   the ferry's transports excepted). Carrier decks crewed; wings under `AIR_SHARE` (§6.3).

### 7.6 The long run
A stable top is a valid world [ADR-750]; the world keeps changing through the rules that work against a
leader: admin cost by area held (§3.4), unrest on land not one's own and overextension (§4.6), coalitions
against a hegemon (§7.2), puppets drifting free (§3.5), revivals (§3.4), collapse after six bankrupt
months. The sweep judges the result (§10.4).

### 7.7 The historical track [ADR-919] (designed; built by ROADMAP R62)
The scenario "1938 — Historical" (`1938h`) is the 1938 world with a timeline that replays 1 January 1938
to 27 July 1953, then sets the world free.
- **The scenario** (built, R62a): `data/scenarios/1938h/scenario.json` (`base` 1938, `seed` its own) and its own
  nations (`nations.json`), appended after 1938's 103 by `addDormantNations1938h` (`src/sim/scenario1938h.ts`): dead,
  with no land, core or revival left until the track gives them their land. Every id of plain 1938 holds. Its seed
  and options are its own whatever the URL (`ScenarioInfo.fixedSeed`); its new-game form offers neither and says why.
  Hidden (opened by `?scenario=1938h` only) until the track replays its first period (R62f); listed on the title
  screen after the 1938 world since the track runs to 1953 (R62m, ADR-948).
- **Timeline** (`data/scenarios/1938h/timeline.json`, the schema `TimelineFile`, R62b; empty until R62f): events in
  date order, each a date (and an hour), a kind and its
  parties: war (with its sides joining), peace (white, or with terms: annexation, puppet, a transfer),
  annex, puppet, release, alliance join or leave, guarantee, transfer of territory (lon/lat rings with the
  nations it may take from, as `ownership.json`'s regions), occupation (control without ownership), a new
  nation (a nation of the scenario dormant until its date, with its cores), scripted nuclear strikes, and
  war objectives (below). Rings are rasterised at the event's hour (R62c). Our own summary of public history.
- **Runner** (built, R62b, ADR-924): `runTrack` (`src/sim/track.ts`), in `step` right after the hour's commands,
  applies each event due by the hour in the timeline's order, directly, not through the command log (the log stays the
  player's input): through `applyCommand` where a command stands for it (annex, puppet, release, alliance join or
  leave), by the war's and alliances' own parts where none does (a war of the timeline's sides alone, a join, a white
  peace, a guarantee). Nations by tag, resolved at the hour. An event that no longer applies (a party dead, a war
  already over) is passed over with a `TrackSkipped` row. The track's state (`world.track`: the timeline's hash, the
  next event, ended, the seed for after, the nations unborn) is a section of its own; a save of another timeline ends
  the track at the next hour with a `TrackEnded` row.
- **Land** (built, R62c, ADR-925): a `transfer` gives the land in its ring owned by one of `from` to `to`, owned and
  held, with a `LandCeded` row per giver; an `occupy` sets the holder only. Rings are rasterised at the hour by the
  rule of `ownership.json`'s regions (a cell whose centre is inside). A `transfer` or `born` may name its land by the
  map's codes instead or as well (R69b, ADR-985): whole countries (`adm0`) and provinces (`adm1`); a transfer so named
  is a handover, with no window of fighting. Land named by code takes with it the coast cells of no province beside it that
  belong to one of its `from` with no other land beside them (R249, ADR-1197).
- **Regime changes** (R71a, ADR-992): a `regime` event (a coup, a revolution) sets a nation's aggression and its static
  command efficiency, told by its note; its alignment is the same day's alliance or guarantee events.
- **Bombs** (R69f, ADR-989): a `bomb` event is a nation's test: it knows the bomb from then; while the track steers no
  nation it has not named goes for the bomb (researches it or builds warheads). A nation it has named goes for it whatever its income
  (R71f, ADR-997: China's of 1964).
- **Births and the end** (built, R62d, ADR-926): a `born` event gives an unborn nation its ring's land, its cores, its
  seat (its city nearest its table's capital) and a `NationBorn` row. With `forces` (a great power's breakup, R80c,
  ADR-1046; `handForces`) the givers' forces there are its: a land formation on its land, a fleet whose nearest port is
  on it (with the formations aboard), a wing at an airbase on it or on such a fleet; heroes and warheads stay the
  givers' (ADR-1031's answer 2: the Soviet arsenal Russia's). A union is an `annex` (land, cores, forces); with
  `patches` (R262) the target's patches of at most that many cells beside none of the annexer's land go to the nation with the
  most of the sides about them. The timeline's `end` (1991-12-31; 1975-12-31 before R80d, 1962-12-31 before R71b, 1953-07-27 before R69a) ends the track
  after that day's first hour (`TrackEnded`); then the world's seed becomes the second seed (`GameOptions.after`,
  `?after=`, rolled by the form) and its streams are made anew from it.
- **Steering while the track runs:** the strategic AI's own declarations, stalemate peace, threat pacts,
  coalitions and rival drift are off, and so are collapse and revival unless an event asks for them; the
  AI's own nuclear decision is off. Each war phase names objectives (cells or regions, with a date): the
  operational AI weights sectors toward them, the invasion AI picks the named landings. The fighting is
  the sim's own.
- **The end:** on 31 December 1991 (31 December 1975 before R80d, ADR-1047; 31 December 1962 before R71b, ADR-993; 27 July 1953 before R69a, ADR-984), or at the first intervention (a God Mode act, an editor edit, the taking of
  a nation), the track ends for good: every switch returns to the usual rules, and the History has a row
  saying when and why. The occupations it excused go back in that hour: every cell held by a nation at peace with its
  owner returns to the owner, as at a peace, but a cell the intervening command itself changed (R84a, ADR-1060). Before
  that, each war a hold of the timeline's freezes past the timeline's end makes a white peace: the score the hold kept
  buys no land (R84e, ADR-1063; Israel's war on Lebanon, held to 2000). Any other held war goes on (R85b, ADR-1067):
  its fronts open, its occupations kept, its score counted from the one it had (`War.scoreFrom`; the ground's score less it, clamped to ±100 only then, so
  either side has the whole range, R86b) and its days, men,
  frontless days and peaks from the end, so a free start in 1942 or a God act in the replay keeps the Second World War. A nation dead at the end that no later event brings back (`born`) has no revival left:
  history ended it (R74c; Manchukuo, Tannu Tuva, Newfoundland). Built (R62j0, ADR-945): the first command applied while it runs ends it in that hour, before
  the hour's events (`TrackEnd.intervention`); every command is an intervention, one refused is none. An order (a march
  or a sailing, a wing's mission or rebase, a paradrop) counts as applied whether or not it is given, and ends it before
  it is judged (R240, ADR-1169): it is judged by the world the end sets free, with no hold, the occupations given back,
  a war whose hold outlives the timeline at peace. The timeline's own orders (`redeploy`) end nothing. While it
  runs, the scenario's form, Take control, the God Mode bar, the nation's God tab (at its head) and the editor say
  so (R64a, R65b; ADR-952, ADR-961); the end is told in the ticker.
- **A start from a year** (R68, ADR-983): the world of 1 January of each year of the track, built at deploy
  (`npm run saves`: a gzipped save a year and their index, in the site's 1938h start folder; never committed), loaded into the new game with the
  game's own second seed (`?year=Y&mode=replay|free`, `src/app/replayStart.ts`); for a free game the track is left at
  once by its own command (`leaveTrack`, logged; `TrackEnd.free`). A year not built, or of another state format, is
  refused: the title opens on the 1938 card with a notice naming the year (`?failed=start&year=Y&mode=M`; R73), at that
  year when the site has built it and in the mode asked for, the notice scrolled into view (R76e, R66-N5), the saved
  game's card and its Continue left as they are.
  The card (R68c; the user's decision of 2026-11-12): no entry of its own on the title's list; the "World in 1938" card
  has a slider of years under its map (1938 and each year the site has built) and "Replay history" / "Play free".
  At a later year the card is that year's (R74b): its map (`<year>.png`, drawn at deploy beside the start), its
  living nations (the starts' index, `tools/data/replaySaves.ts`), "World in <year>" for its heading, the year over the slider's thumb; a site built
  before them shows 1938's map and count. Each year's card, 1938's too, names its great powers (R75b, "Great powers"):
  the index's `powers`, `cardPowers`'s seven by share of the world's strength, income and warheads, strongest first,
  by the names they bear then; no row from an index built before them. A later year under "Play free" has its own
  description ("The world as history left it on 1 January <year>…") and note (that year's world the same in every
  game, what follows drawn anew); the replay's description and its "same world every game" only under "Replay history"
  (R76b, R66-N2).
  Free from 1938 is the plain 1938 game (its seed and options); the replay, or a later year free, the historical world
  (1938 replayed: no save loaded). A year's world is checked against its index's hash (`SimStatus.built`).
- **The player's view** (built, R62j1, ADR-946): while the track runs a line under the date names its next event that
  has a name and its date (not the steering's: `hold`, `objective`, `buff`, `redeploy`), the first of the next and the
  `TRACK_AHEAD` (16) after it that the stats carry whose hour is not behind the shown one (R64f, R65a, ADR-960;
  `src/app/trackShown.ts`); on a phone "12 Mar 1938: …", 11 px on two rows (R70b, ADR-964); an event applied that the game
  tells no other way (a transfer, an occupation, a pocket, an arrival, a seat moved, a rename) is a `TrackEvent` row,
  told in the ticker and the History by its note, once a day (R64b, ADR-953), a transfer so told not again as its own
  land handed over (its giver and receiver, its hour) or the end of a nation it took from (R65c, R70a; ADR-962,
  ADR-963); a war, peace or annexation by the game's
  own row.
- **Seed:** fixed by the scenario and not offered on its form; the track is the same each run. A second
  seed, rolled by the form (`?after=`) and kept in the state, is taken when the track ends (in 1953 or at
  the intervention): every RNG stream is derived again from it, so the world after the track differs from
  run to run. An end from 1 January 1946 on has the historical focus (R75a, ADR-1009; `focusAfterTrack`): no
  declaration on its day, then 40 % of the AI's rising to all over three years, the blocs closed while it lasts. An end
  before 1946 has none: the world goes on as plain 1938 would (R76a, R66-N1).
- **The 1938-39 period** (R62f, ADR-928): its events, objectives and the `maps` it is measured against
  (`tools/diag/historyMatch.ts`); `buff` and `forces` events (phase buffs, arrivals); `without` on `war` and `join`.
  A `war` event's `beside` [a, b] (R247, ADR-1179): a's side of it is fought beside b's side of b's war with the other
  side's leader. The nations of the two sides are partners (`Wars.sameSide`: ground, ways, supply, bases, fronts and the
  push on them, and with them all that either was fought beside before: ROADMAP R562 [ADR-1447]), no pair more is at war, and neither is of the other's side in a stage (`Wars.inOneWar`: whose land it
  is, its ways, its odds): the United States' war with Germany from 1941 and the Kingdom of Italy's from 1943, beside
  the United Kingdom's, with France's in it.
  The China front (R62f2, ADR-929): `hold` events, two sides (and their puppets) at war that do not fight on land,
  take land or plan attacks on each other until a date (with `air`, R74h, nor fly at each other: the Sino-Soviet
  border war of 1969), nor march over each other's land (R236, ADR-1163, `passageOf`: a way goes round by their own
  side's land, or the order is refused; a march under way is made again at the front, or halts there; but in the
  days of a stage; an order sent while the track runs ends it before it is judged, R240). Who fights is asked by
  where a formation stands (R243, ADR-1168, `World.standsFor`): on the land of an ally in its war with that foe it is
  held as that ally is, its front fought or frozen (a German division on Finland's land fights the Soviet Union from 9
  June 1944, the Eastern Front held to May 1945; South Africa's on Kenya's held front does not fight Italy). Land is
  asked of the holders of the two cells, plans of each front's holder, and a way of where it crosses: from an ally's land
  whose front with a foe is held no step leads onto that foe's, free as the marcher's own nation is (R265b, ADR-1196,
  `Passage.borders`; such a march under way is made again or halts). One question answers all (`World.closed`, R265a, ADR-1195).
  No army is brought to a front the timeline holds (R253, ADR-1184): neither shipped to it (`planFerry`), nor raised
  for it (`musterPoint`), nor are transports built for one (`wantsFerry`). Of its allies' fronts a nation passes by
  (`World.passesBy`) those the timeline holds and those with a foe its own front with is frozen, but for one hold of
  the two from their war's first day (`Track.oneFront`: the Phoney War, whose armies man it); of its own, those frozen
  (to raise for, over a strait too: `onFrozenFront`), but that a division is raised for one in a city of its nation's
  that reaches it by land and lies nearer it than its home (`frozenTheatre`: Japan's in Korea for China). Its army
  waits at home, and what a stage needs the timeline sets down.
  A front the timeline holds is manned along its length (R257, ADR-1189; `tests/unit/trackManned1938h.test.ts`). A sector
  is held where no front cell of it has beside it an enemy's land that the planner's ways lead onto (`passageOf`, R236):
  it is not attacked, it is none of the threatened sectors, and it weighs by its cells and not by its threat. A formation
  that stands in it keeps it, up to its allotment, and its formations stand one to a cell, then a second to each
  (`manHeld`). In the days of a stage between the two nations their sectors are as in any war.
  No boat lands on a coast the timeline holds its nation off from (R252b, ADR-1185): one bound for a foe's cell that
  is no longer the nation's to take (`World.closed`: the hold stands, and the cell is no open stage's land for its
  side) turns back in that hour, its transports bound for the nearest port of their nation's, and it goes ashore where
  they stand next.
  With whom a front is, for a planner, is asked at each of its plans, as a hold begins or ends and a stage's days open
  or close (R252a, ADR-1186, `frontsOn`): on its own land with every enemy, but, where one front of its is frozen,
  with none it is held off from by a hold that freezes no war; on a partner's with those the partner may fight, and
  with one held off from both by one hold from their war's first day (the Phoney War's line, which the British man
  beside the French).
  Japan's gains in China by `occupy` stages; the Phoney War a
  hold; the maps' `occupied`, measured as control (R62g0, ADR-930). 1940 in the West (R62g1, ADR-931): a nation
  overrun is annexed at its capitulation (Denmark a puppet), Vichy born, the occupied zone held at peace; `leave` (an
  armistice) and `redeploy` (a front moved by rail). 1940-41 to Iran (R62g2, ADR-932): `withdraw` (an evacuation; its
  nation's formations at sea for that land, or that go aboard for it in that hour (R253a), turn back, their transports
  bound for the nearest port of their nation's off it: R246c, ADR-1178), an owner's `occupy` (land taken back), `born` of a dead nation (a revival). Barbarossa by stages (R62g3,
  ADR-933): the Axis lines on their dates, the pockets taken (`withdraw` with `captured`); under a hold, the other
  formations a stage leaves behind its line, of `withdraw` or `occupy`, set down on the nearest land of their own or
  an ally's in the war, two to a cell at most, the pool only for one with none within reach over land (R66c, ADR-968);
  on land that feeds them where there is some (R260a, ADR-1190, `fallBackCell`): the nearest of their own side's bloc's
  on a network of theirs that the cell stays on with the stage's land taken out (`stillFed`), or on a beach's, within
  twice FALL_BACK_CELLS (40); else the nearest fed of an ally's, as far (R270, ADR-1206); else the nearest of either's within
  FALL_BACK_CELLS.
  The Soviet stages' rings end at Finland's line of 1941 in the north and take in the Caucasus, the Kuban and the Crimea
  on their dates and Estonia on 31 January 1945, so that no German land is left off every network behind them; from
  September 1944 85 % of the Red Army of the Finnish front marches to Poland and the Baltic (`redeploy`) (R260b, ADR-1190).
  So is any land formation that a day's first hour finds standing, waiting on a march, or held up on one by a fight
  (R252c), on the ground of a foe its nation holds a front with, outside the area of a stage whose days are open
  between the two (R239, ADR-1166, `setDownLeft`: land ceded under it by a `transfer`, a stage's days closed over it,
  a hold or a change of sides declared where it stood; by its own cell since R243, `World.closed`: a stage's days
  lift the hold in the stage's area alone); not one on a march that goes by itself, nor one a `forces` event keeps for
  its stage. And in the hour a cell is taken by fighting, each formation standing on it that is held off from its
  taker there, on a march or not (R243, ADR-1168, `Track.groundTaken`: a guest on an ally's fought front falls back
  with that ally's line); not one on the retreat, but one that walks back to ground its nation is held off from (R260c).
  For FIGHT_DAYS (7) before an `occupy` stage, or its own `fightDays` (R77: the
  Normandy beachhead's 50, from the landing to 25 July), the hold is lifted in its
  area (its ring's box and 120 km) for its taker's side and their foes, the taker's side being the nations on its side of
  one war; and for the fight, no more, of a nation at war with such a foe in a war of its own and not with the taker
  (R245, ADR-1174, `Track.fightOpen`: the United States beside France; no land is its to take there, no way or plan of
  its goes over it, and what it has on the foe's ground is set down). Land goes across it only to the taker's side and
  only of the stage's land; no window opens while its taker's side has under a third of its foes' men on land in the area (ADR-977); a stage whose land its taker's side holds already is fulfilled (R66d, ADR-975). A `forces` event's `kept` date keeps its formations
  from the AI until that stage's window opens and from disbanding until the stage (R66e); a `transfer` between nations
  at war has a window as an `occupy` has (ADR-978); a `forces` arrival on an enemy's land makes its cell its own, a
  beachhead (R66d, ADR-976). The Pacific opening
  (R62g4, ADR-934): Pearl Harbor, 11 December's declarations, the first month's conquests by stages (the Japanese 38th
  Division before Hong Kong by `forces`, R257c). From 1942 the
  fronts are held between their stages and move by them alone (R62h0, ADR-935); stages both ways, Italy's
  armistice and the Italian Social Republic (R62h1, ADR-936); D-Day to Germany's surrender, the states restored and
  Germany in zones (R62h2, ADR-937), the German armies of the East brought up by `forces` (R257c, ADR-1189: 28 divisions
  for Case Blue, 12 in the Donets Basin on 5 July 1942 and 16 on the Don on 10 August, and two every other month from
  December 1942 to December 1944), the armies of Normandy marched to the line by `redeploy` in September and November
  1944 (R252, ADR-1187: that front is France's and frozen, so no planner of theirs has a sector on it) and to their zones
  on 8 May 1945 (R251, ADR-1188; with the armies left no home taken off by `withdraw`: Vichy's on 27 November 1942,
  Hungary's on 8 May 1945; and Bulgaria's divisions in the West at its change of sides, R257c). The Pacific's end (R62h3, ADR-938): `nuke` (a strike of the timeline's,
  Hiroshima and Nagasaki the only ones: the AI strikes nothing while the track steers), the Soviet entry, Japan's
  surrender, the colonies born again. 1946-49 (R62i1, ADR-940): the new states born on the lines history drew,
  their wars held on them. The Chinese civil war by stages of transfer (R62i2, ADR-941): `capital` (a seat
  moved; with `city`, R74c, that city founded where the nation has none of its own within 15 km: Bonn) and `guarantee` with `end` (a pledge withdrawn). The Korean War to the armistice, its line drawn by
  transfer on the track's last day (R62i3, ADR-942). `rename` gives a nation a new name and flag (an identity,
  state; R62i4, ADR-943); the track's nations and identities fly flags of their own (`1938h/flags.json`). `cityName`
  (R86e) renames the city nearest `at` (within 15 km) on its day, a name the world keeps (`World.cityNames`, saved), shown
  before the 1938 list's: Seoul in 1945, Peking in 1949 and Beijing in 1979 (pinyin), Kinshasa in 1966. History names a
  row's city as of the row's hour (R87b: the names it bore, `World.cityFormer`, saved): Kalinin in 1941. After its
  end the world is the AI's: its wars resume at an ordinary game's opening pace (R62i5, ADR-944). Checked on any seed
  by `tests/helpers/historyTrack.ts` (R62k, ADR-947): no event passed over but by rule, no war or peace off the
  timeline, the diplomatic rules kept, no march waiting a week at a front the timeline holds (R236), no formation
  left on a held foe's ground (R239, R243: found there a second day running, in whatever cells), no formation that
  stands for another nation a second day out of a fight that nation fights there, or in one it is held off from
  (`guest`, R243), no formation in an open stage's area and days a second day in contact with a foe of its taker's and
  out of the fight, its own nation not at war with the taker (`stage`, R245), no march drawn advancing onto a cell that
  no holder beside it on its side may take (`arrows`, R244a; with none beside it, the holder of the cell its route comes
  from where of its side, R244c), no formation at sea in the hour of its nation's `withdraw`, or aboard in it (R253a), ashore
  from that voyage on the land it was withdrawn from (`boats`, R246c), none ashore from its boats on a foe's cell the
  timeline holds its nation off from (`coasts`, R252b), no formation sent home from the ground of a nation at war with a
  foe of its own nation's, the two not at war (`home`, R247), no land a stage of a war has given its taker in the hands of
  a foe of that war whose front with the taker is held, outside the days of a stage of that foe's side (`taken`, R248a),
  no land formation aboard for its own side's land, nor raised off its nation's home, with no front the timeline leaves it
  to be brought to (`ships`, `raises`, R253), no land formation on ground foreign to it, or on its march home, or on its realm's ground with
  its nation in no war (R256), at supply 0 a second day running, none there a second day that is not on its way home, its nation with a home, nor on its way for
  `HOMEWARD_DAYS` (150) (`strangers`, R251), no order of the operational AI's onto the land of a foe whose front with the
  formation's nation the timeline holds (`orders`, R257), and no save of it that, loaded and played on, is another world than the
  one played on (`saved`, R252a). The ten-year test of the own seed (`tests/sweep/historyMatch1938h.test.ts`) asks too that
  the Eastern Front of 1944 is manned along its length on four dates (`tests/helpers/eastFront.ts`) and that
  Stalingrad's two stages of 1942 are fought for (R257c).
  While it steers
  the invasion AI lands only within an objective of the lander's
  (R62l, ADR-949), and the operational AI takes a front sector within one of its objectives as threatened, empty or not
  (R63, ADR-951).
- **Matching history:** treaty borders are transfers and match by construction; land taken by fighting is
  reached by the timeline's steering (objectives, dates, historical arrivals of forces and phase buffs),
  tuned per period against a match tool (R62h). The shared rules do not change for the track.

### 7.8 Europe in 1848 [ADR-1409, ADR-1410, ADR-1411, ADR-1412, ADR-1413, ADR-1414, ADR-1415, ADR-1416, ADR-1417, ADR-1418, ADR-1419, ADR-1420, ADR-1421, ADR-1422]
The scenario `1848` (on the title with a card of its own, §9.1) is the map `europe` (§3.1) on 1 January 1848 with
55 living states, and the peoples without one; land beyond them is nobody's. Its files are in
`data/scenarios/1848/`, its record `src/sim/scenario1848.ts`. Its default size is XL.
- **On the globe before** [ADR-1422]: until R532 it was on the map `earth` at L. A game kept from then goes on there: `older` in `scenario.json` is that map, and `GS`, `GM` and `GL` are its sizes in a save's record and in an address (`mapSizes`,
  `geometryOf`, `src/shared/scenarios.ts`); the form offers none of them. An address of before the map with a game kept on the globe opens that game (`sizeOf`, `src/app/gameUrl.ts`).
- **Provinces** (`provinces.json`, `src/sim/data/redraw.ts`): drawn out of the map's modern ones, in the file's order, always
  from the modern map: whole provinces, or the cells of them inside a ring of longitudes and latitudes. An id of the
  map's own adds to that province; any other is a new one, with an id above the map's. A new province with no land at a
  size takes the land cell nearest its place that is not another's last. Every border of a state is one of
  provinces: neighbours, cores, unrest, revolts and revivals all read a province by its centre. The table is
  `provincesOf(scenario, meta)`; the page draws borders from the owners alone.
- **Peoples** (`nations.json`, `alive` false, `cores`): Hungary, Poland, Lombardy, Venetia, Sicily, Schleswig-Holstein,
  Algeria's emirate and Ireland hold no land and are the core of their provinces; others have claims (`extraCores`).
- **Towns** (`cities.json`): one that names whose land it stands on (`of`) stands on the nearest cell of that nation's (`placeCities`): the grid puts a town by a border river on either bank. Ceuta and Melilla are Spain's, a province
  each. Where a port of the file's stands by a town that would have one of its own, there is one (`twinOf`, `src/sim/data/ports.ts`).
- **Economy** (`economy.json`): units of its own (`units`: provinces) with the output of about 1850, times `level`, what it is
  worth beside 1938's in the game's money. The five powers lead, none by a quarter of the world. A cell of land finer than the globe's finest weighs as the share of one of those that it is (`GLOBE_FINEST`), so that a state's towns and country share its output as they did. All of a unit's output and people are in its cells at every size:
  what a cell's rounding takes or leaves is the next one's (`fillEconomy`, ADR-1421; 1938's cells are rounded each by itself).
- **Diplomacy:** the Holy Alliance (Russia, Austria, Prussia) and Britain with Portugal; the German Confederation as the guarantee of
  Austria and of Prussia to each of its states; the powers' guarantees of Switzerland, Belgium and Greece.
- **Units** (`data/units/land1848.json`, `sea1848.json`, and their templates): divisions and brigades of the line, conscripts, light infantry,
  militia, horse, mountain bands, insurgents; squadrons of the line, of frigates and of steamers, troopships. The AI builds the first two
  and the ships. What a rising alone puts in the field (`rising` of a template: the insurgents) no nation can order. Its techs are the century's (§3.7); no aircraft or bomb. Each
  type has its `look` (§8.2), a nation's foot the hat of its nation (`hats.json`, §8.2), and lies down to fire once its rifle loads at the breech (`NationField.lies`, the classic look; ADR-1465).
- **Railways, and the telegraph along them** (ROADMAP R559 [ADR-1464], `src/sim/railways.ts`): once a state has the invention (§3.7), a land formation on the march goes by train over its land: its own, and that of who may cross it. Not over a cell held by another than its owner, not in a province where an enemy of
  the formation's nation stands, not on a retreat. Its pace over such a cell is `railKmPerHour` of its whole way as the crow flies: `LOAD` (5) days and `RUN` (400) km a day; a way under `WORTH` (160 km) is gone on foot, and so is any cell where the foot is the faster. Of a state `AT_ONCE` (10) formations have a place at a time, those that have come the farthest;
  the others march. The generals of who has them plan twice a day (`planArmies`). Nothing of it is state. *Told:* `NewArms`; the nation's panel ("Railways"); a formation some of whose way is by train says so (`marchLeft`).
  *Test:* `tests/unit/railways1848.test.ts`; the checker's `RailBook` (`tests/helpers/railInvariants.ts`).
- **Ironclads** (ROADMAP R559 [ADR-1465]): `ironclad` (`techReq` `ironclads`, §3.7), whose armour (45) no gun of a wooden ship goes through, and its squadron, three of them and a steamer. In the yards of who can build it the AI lays down no ship of the line, and builds it from the income of a frigate squadron on (`BuildMix.fleets.ironclad`); in peace it gives the weakest squadron of the line in port up for each, and so makes a navy of wood new that is over `NAVY_SHARE`. It stands last in its
  tables, which a save reads by their place. Its look is `ironclad` (§8.2). 1805 has none.
- **Armies and fleets** (`oob.json`, `fleets.json`): the peace strengths in Europe, 413 formations with 2.41 million men and 76 squadrons.
  A group marked `garrison` stays where it stands until `garrisonsUntil` (1 January 1850): the AI leaves it (`PlayerOrderKind.kept`), the
  player may move it, and its panel says so.
  A war made by hand (`War.byHand`: the nation played declares it, God Mode does, or a new game draws it) calls the garrisons up before their day (`callGarrisons`, `src/sim/ai/frontOrders.ts`, ADR-1433; then and at each day's first hour): all of a nation with no war of another making; of one with others those within `BACK_CELLS` (8) of
  a line of its side's with the enemy, for the rest are set against its other enemies. An order to a front (§7.3) calls up those of the nation played beside it. The start's own wars call up none.
- **Revolutions** (`risings.json`, `src/sim/risings.ts`, ADR-1411; 1805 has some of its own, §7.9): 23 of them, drawn from the seed (`drawRisings`): which come, on which day, who comes to
  help and until when, how many answer the call. Nothing of the draw is saved. At a day's first hour, right after the commands (`runRisings`), one that is
  due comes if the world still allows it: its `seat`, the town it breaks out in, must be held by those it rises against.
  - *A people* (`people`) returns on the provinces its ruler holds (`reviveNation`), `over` of the garrison there goes over to it, the rest is set down
    behind the new line or taken home by sea, and what it raises stands in its towns. *A government* (`government`) falls: `DISORDER` for some months, with `as` another name and
    flag (the French, Roman and Baden republics). *A vassal* (`vassal`) breaks from its overlord (`breakFree`).
  - *Its war* (`War.rising`) is between the risen and their ruler. Those who come to help are its `friends`: they gain and lose no land (`makePeace`), and leave on
    their day or when their capital falls (`helperGoesHome`), with a truce; at the peace each has one with the leader of those it fought, or, that one gone by it, with each of the others who lives (ADR-1431). The first to come against a government stays at home without a way there, by land or in the ships it has (`noLift`). The last one gone, the risen fall back to their own provinces. The risen win those alone. Beaten,
    a people goes back whole, crushed (`CRUSHED`) whatever it still holds, and keeps its cores (`takeBack`); a vassal is under its overlord again, whole (no border changes in such a war). A government whose capital those who came against
    it hold, or that loses to them, is put back, with `garrison` as their vassal; no land changes hands. Pledges the war broke stand again. With the risen gone the war ends in that hour (`risenGone`; with nobody left beside them without a peace, and its pledges stand again too), and their land is the ruler's, whoever of it stood there, for them or against them (`heirs`, ADR-1459); so it is where the risen are beaten at the table, and their army lays down its arms (`takeBack`).
  - *The ruler* does not sue in the first `RULER_HOLDS_DAYS` (730) unless broke or overrun, nor takes the risen's suit in them before they are crushed
    (`CRUSHED`); later it refuses one while it is ahead and not worn (`refusesSuit`).
  - *Told* by a headline (`EventKind.Rising`, `rising.<id>`), which stands alone in the ticker for its hour. It is what the nation the player leads is alerted
    with, and the director's one shot of the rising.
  - `coreYears` (50) stands for `CORE_YEARS` here.
- **Its wars and peaces** (`warfare.json`, `src/sim/warfare.ts`, `src/sim/systems/settlement.ts`, ADR-1416): `World.warfare`, null in every other world but 1805's (§7.9). They are those of a war between
  states (`smallPeace`): a rising's war, and one inside a realm (`War.inner`: a holder's on its rebels, a vassal's on its overlord), go by §3.5.
  - *What a state wants* (`wants`): its cores and claims, its `aims` of the time (some from a year on, for most of them one of a span of years, by the seed: `aimsOf`; some in a share `ever` of the games alone, by the seed too, ROADMAP R555 [ADR-1455]: land of its union's people that such an aim names is no cause of war where it is not taken up, though its own at a peace, `restsOf`; each with the page it is from, one of `sources`), and the land it gave up at a peace (`Wars.lost`).
  - *What a peace gives* (`termsOf`): whole provinces whose centre the winners hold, never the one with the capital. Where the file has `unheld` (1848; R555), also those that a winner wants of a state whose capital was taken in the war, whoever of the beaten stands there; and a small vassal of the beaten that the winners' leader wants (`wantsState`), its capital taken, goes whole, seat and all (`sold`: Luxembourg). From a lead of `WHITE_PEACE` those a winner wants; from `TERMS_FROM` (25) then those
    that the winners' leader holds beside its own. By all its peaces of `years` (5) years a state gives up at most `claimed` (a fifth) of the land it had before the first of them, and of land nobody wanted
    at most `share` (5 %) of it and `km2` (30,000). All else goes back to its owner. From `TERMS_FROM` the leader of the beaten pays that of the winners 15 % of its income by the month (`Wars.dues`, `payDues`, with the tribute),
    for one year to four by the lead: `DUES_MOST` (30 %) in all, and never what it has not got.
  - *A small state*, one of at most `small` (40,000 km²), gives up all that is wanted of it. Beaten to `ENDED_AT` (90), or to `sues` (50) with its capital taken in the war, it is annexed by a winner that wants most of its land (`wantsState`), or bound again to one whose vassal it was as the scenario started (`lordOf`, ADR-1420); beaten to
    `ENDED_AT` by one that does not want it, it is its vassal; neither while its capital, not taken yet, is a fortress that stands (`seatStands`). A larger one is never ended or bound by a peace, but one of the people that the winner unites (`takenWhole`, below). One that is overrun waits for the peace without a seat (`waits`, `capitals.ts`): the fall of its last town does not end it.
  - *When it is signed* (`endsInPeace`, daily, from the `least`th (14) day): a side asks when its leader is broke, when it is worn to `worn` (50), or when it is worn to `yields` (30), or has nobody under arms, ashore or aboard (`unarmed`; ROADMAP R548 [ADR-1441]), and either behind by `sues` or behind the winners
    who hold all they want of it. The other grants it when it leads by `sues`, is worn to `yields` itself, is behind, or has no land to win that it wants. A small state whose capital the other's leader wants and has not taken fights for its life (`forItsLife`, ADR-1418): it asks for nothing unless broke, and does not capitulate while that capital is a fortress that stands. Of the capitals only that of a side's leader counts in the score. Between any two
    of the two sides there is a truce of `years` years. The endings of §3.5 (a capitulation, 1,825 days, 365 without a front, a player's offer) sign the same terms.
  - *What the player asks for* (ROADMAP R554 [ADR-1450]; `War.asks`, `askTerms`, `tableOf`; one rule for page and sim, `weighPeace` of `src/shared/peace.ts`): who leads the side ahead, of the provinces the peace could give it or a state bound to it (`speaksFor`, ROADMAP R587 [ADR-1473]; each goes to who has the claim, and what free allies get stays the rules'), 0 to 12 × `years` months of money, and the end of the beaten's leader (one the rules have on that day; bound only one of at most `small`). They sign what comes to
    no more than `termsOf` of that day: a province its share of the land their leader had, twice where none of the winners wants it; money at `YEARS_PURCHASE` (20) years; bound `BOUND_WORTH` (0.6) of annexed; within the bounds above. It stands until the peace, however that comes; if they would not sign it then, the rules' terms; an offer of it is refused.
  - *A war in which nothing happens* is over after `still` (90) days in which nobody of the two sides was in a fight with the other, on land or at sea (`Wars.stir`), had enough men before a fortress of the other's, or took land of it: it ends by its score, whoever asks for it or not (`War.stirred`,
    `War.held`, `quietDays`; ROADMAP R544 [ADR-1437]). Not a rising's, nor one inside a realm, nor one that a state of `holds` leads (§7.9), nor one that is to last to its day (`War.stands`) before that; and
    in a war of the player's the days count from when the troopships its nation has in the yards are there (`fitsOut`): hired merchantmen, they take 38 (ROADMAP R571 [ADR-1475]).
  - *Whose war it is* (`defenderOf`, `war.ts`, ADR-1419): on a state of at most `small` that powers guarantee, the war of the strongest of them (one that borders on either of the two before the others), if its army is larger than the state's: that one leads the defenders and makes the peace, and a truce, an
    alliance or a pledge with it covers the small state too (`whyNotWar`), as with a puppet's overlord (§3.5). Nor in a quarrel of the two alone (an aim that is `alone`: Prussia's for Neuchâtel, Austria's for Bosnia; `Warfare.alone`), while the attacker wants nothing else of it: none who guarantees it comes to that war or is counted for it. And an attacker that has guaranteed the state itself is not counted against itself (`sides`). Not of one that is at war with the attacker already, nor in a rising's war. The page names it (`NationStat.guard`, `standingText`).
  - *Leagues* (`leagueOf`): the states a power guarantees, but the `neutrals` (Belgium, Switzerland). Those that border the leader of the other side and have an army come to its wars with it (`leagueCalled`, `JoinedBy.league`), and its side's armies
    cross the land of the rest (`crossable`); not against one of the same league, nor over a state the other side guarantees too. An ally comes to its friend's war of choice only for land it wants itself.
  - *Pledges with a date* (`guarantees[].from`, `until`, `ever` of `diplomacy.json`; `World.pledges`, `src/sim/pledges.ts`; R555): of each span the seed draws a month, from which on the pledge is given or has run out (`pledgeSystem`, on the first of a month); one that is to come does in the share `ever` of the games. Not given by or to one
    that is dead, a vassal or at war with the other, but as soon as it is that no more (Russia's to Serbia, of 1856, once it is free); nor by the player's nation; nor does the player's run out. Told: `PledgeNews` (given, or run out). One that ran out does not come back with a rising's peace (`pledgesBack`).
  - *Its vassals* (`vassals`, ADR-1420), where not as §3.5's puppets: their autonomy grows by `drift` (0.05) a month of itself, none to freedom in a game's years, and by up to `loosened` (40, the share of it that the lead is of 100) when their overlord
    gives something up at a peace (`loosen`): over `FREE_ABOVE` it lets them go on the first of the next month. One bound at a peace, or put back under the overlord it rose against, has `bound` (60).
  - *Whom the AI goes to war with* (§7.2, with these in place of its own): for a cause alone (`fairGame`, `hasCause`, ADR-1420): a state that holds land it wants, or that keeps its people apart (below); for what it gave up at a peace from a year on that the seed draws, `back` (8 to 40) years after it (`backAfter`); not with less
    than `odds` (1.25; for land of an aim with `dares` that many, the least of them: `daresFor`, R555) men on its side for each on the other's, those who fight the target already with its own, but not one whose war is as good as over (`nearsPeace`: within `COUNTED_DAYS` (60) days it ends of standing still, or is signed as it has gone so far; ROADMAP R550 [ADR-1443]), and those from afar at `ALLY_WEIGHT` (`oddsOf`); not over the sea alone with the weaker fleet (`weakAtSea`); and with `declares` (0.08) for `DECLARE_P`. A player
    is held to none of this.
  - *Told:* the row of a peace says what it asked (`EventKind.PeaceTerms`); the Actions tab says under a war what a peace of that day would ask (`WarStat.terms`), and once nothing has happened in it for a third of `still`, for how long and after how long it ends of that (`WarStat.quiet`); the nation's panel has what it pays and is paid.
  - *Test:* `tests/unit/peace1848.test.ts`; `tests/helpers/peaceInvariants.ts` on each day of a run, within the rules of war and peace (`diploInvariants.ts`); by hand `tools/diag/warList.ts`, the wars of a run one by one.
- **Its battles and armies** (`battles` and `risen` of `warfare.json`, ADR-1417), in the place of §5.4's and of the front AI's (§7.3), in every war of this world:
  - *A battle* (`src/sim/systems/fieldBattles.ts`) begins where formations in contact have `men` (25,000) men with `stands` (0.4) of their order or more, `each` (8,000) of them on either side, and has the name of the nearest town. Who comes
    into contact within `MATCH_CELLS` of it fights in it (`MajorBattle.fought`). Its fire is `fire` (1.5) times a skirmish's; of the stronger camp as many find room to fire as √(its men × the other's); and the fire of each camp is up to `luck` (a half)
    more or less, by the battle's number: its fortune of the day.
  - *It is lost* by the camp of which `breaks` (0.4) of the men that came are of formations that broke or are no more, those who stand by in order within `END_CELLS` counted with them. A formation has no order left when it lost `lossToBreak` (a tenth) of its men. After
    `MAJOR_END_HOURS` out of contact who stood by counts no more, for it did not come: the camp whose fighters broke by that share has lost the field, and those who fought go back, not the rest; where neither's did, nobody has won. A nation out of
    the war (a peace of its own, a helper gone home, its end) is out of its battles the hour after, with its formations; with one camp gone so, nobody has won.
  - *The beaten go back together* (`goBack`): all of the camp within `END_CELLS`, to one place of their side `back` (8) cells off, away from the winners, else toward the capital. They are in no fight for `hours` (96), leave `taken` (6 %) of their men behind, and have `order`
    (0.1) of their order at the most. Who has no way back stands and fights on. Order comes back in `regain` (480) hours out of contact, and the AI sends nobody into the field with less than `fit` (0.6) of it: some two weeks.
  - *In the war* (`War.routs`) a battle weighs as the share of its army that a side was beaten with: `score` (40) for the whole of it in the score, at most `BATTLE_BONUS_MAX` (50) in all, and `weary` (30) in its exhaustion; in each of the wars that the two camps fight there.
  - *The AI's armies* (`src/sim/ai/fieldArmies.ts`; its head has the rules in full): once a day, four times while its side is in a battle and on the day after it lost one, a nation at war sends its formations against the enemy's armies in the field, then to the land the war is for and the enemy's
    capital, and last to what an enemy holds by the front of its side's own land besides, where the middle of the province is not lost (ROADMAP R546 [ADR-1439]); none from over 40 cells off to a place where its friends stand with as much as the enemy. There are six such places at the most, and up to six more for what is lost of its own country's land, with 15,000 men each or twice what stands there, beside a fortress of theirs too (R568 [ADR-1463]); and they are filled in rounds: from those within 40 cells of a place first, then from those within twice as far, and so on (ROADMAP R566 [ADR-1454]). They gather out of reach, on the strongest army of their side, and attack together when what is at hand has `attack` (1.25) times the enemy's might, at even odds the side that began the war; a fifth more or less, by the week. One that has those odds where it stands waits for no friend's (ROADMAP R545 [ADR-1438]). Outnumbered they go back toward their capital, and from over the sea to their ships (§7.9, R572 [ADR-1477]). 15 % of
    an army stays at home; to lost land of its own country's that nobody to speak of stands on a tenth of its formations goes at the most, who is on the way there first (R568), of those and then of who stands before an army that all together are too few for (ADR-1454); who is sent is not called back to those at home (ADR-1418); who is in no army that day halts, or goes to the border of a war that is prepared beside this one (§7.2, ROADMAP R561 [ADR-1446]). The front orders of §7.3 hold. An enemy's army, a land or a seat that none it may send has a way to, over a strait or behind a land at peace, is no place to go to and stands before no other; where the provinces say there is one and the march
    itself is refused to all who were to go, the day is planned again without that place; and who has no way to a place, of either side, counts there no more (ROADMAP R542 [ADR-1435]), told to the cell (`src/sim/nav/pieces.ts`, ROADMAP R565 [ADR-1453]).
    An enemy's army at hand, within 5 cells of formations of its own that are free to go and have twice its might, is met before any other place, by as many as that takes, though a stronger one lies 8 to 16 cells from it; not one in a fortress. The men a siege needs count at the fortress alone, for no fight in the field by it
    (ROADMAP R547 [ADR-1440]). Who stands outside a fortress is another army than who is in it, and those a siege of the side's holds in one count in no fight outside: the siege sees to them (ROADMAP R549 [ADR-1442]).
  - *An army shut in* (`src/sim/ai/callHome.ts`, ROADMAP R565 [ADR-1453]), on land of its own from which no way leads to its capital on the same landmass for the states at peace between, comes home for a war there. Every `EVERY` (10) days each AI nation that fights another state's war, prepares one or is told of one prepared on it, and that has a way from its
    capital to an enemy or to such a border, calls home whom it has where neither that nor a way to the capital is, but for a garrison: the share of its army that the land there is of its own, land that is not its own country's counted half (`TAKEN`), one at the least that holds a province's middle. They march as who stands on another's land goes home (§3.5), over no strait. So Bernadotte's corps comes from Hanover in September 1805.
    A player's order from one such land of theirs to another is that march too, and so is one to more of their land while it is on its way over another's. Test: `tests/unit/shutIn1805.test.ts`; the checker's rule `shut`.
  - *A march* takes by itself, once a day, a cell of its enemy's that the land of its side touches at a corner alone, which no front turns (§4.3), where its side presses more by the front's measure (`openCorner`, `movement.ts`, ADR-1418).
  - *A people that rose* (`risen`): its ruler keeps `home` (half) of its army where it stands, for unrest elsewhere (for a vassal that broke away it keeps none: ADR-1454); and on the first of each month its own formations out of the fight have `levy` (a fifth) of their men again, for no gold.
  - *Told* in one row with the battle's end (`EventKind.BattleToll`): who beat whom, by which town, and the men each lost; in the ticker from `TOLD_LOSSES` (5,000) men on, with a capital's cue, and as an alert to either of the two.
  - *By hand* (ROADMAP R560 [ADR-1461]): "Fight this battle" opens the diorama on it as on one of 1938's. The data says which world it is of (`GameBattle.world`) and what each side's men are worth (`worth`: the nation's own, times who leads them, times their arms). The page has this time's arms beside 1938's (`src/app/diorama/rules.ts`): foot, horse and
    field guns, each side's foot in the hat its nation wears that year on the map (`src/shared/hats.ts`), their reach drawn out threefold (`POWDER_RANGE_PER_KM`), `fire` and `lossToBreak` as above, a volley with a fifth of its harm so that a battle lasts as long as one of 1938 (`POWDER_PACE`, not in a pursuit [ADR-1482]); a ball that broke runs from the field with the men it has left; in the rain one musket in three misses fire; no aircraft. Its result goes back as 1938's, who broke or left the field counted as broken (`decidedByHand`), and the rules above say who goes back, where to and for
    how long; one with no ground to go back to stands (`standFast`). *Test:* `tests/unit/dioramaPowder.test.ts`, `tests/helpers/randomHands.ts` in the checker of war and peace (`--battles`), `tests/e2e/dioramaPowder.spec.ts`; by hand `tools/diorama/fromSave.ts --scenario 1805 --compare`.
  - *At sea by hand* (ROADMAP R560 [ADR-1462]; `GameSeaBattle.world`, `src/app/diorama/seaRules.ts`, `seaBattle.ts`): the diorama's sea at four units of the field to a kilometre (`SAIL_UNITS`). A ship fires to her sides alone, within `BEARS` (50°) of her beam; near her enemy she turns one to him by herself (`alongside`), wholly at `SAIL_STAND_OFF` (0.6) of her guns' reach;
    shot within `RAKE_ARC` (30°) of a ship's bow or stern does `RAKE` (1.5) as much; under sail she makes her speed by the wind (`windPace`: a third of it into the wind's eye), with steam the same on every course; both sides move at once (`sailAll`) and the wind blows straight across their way (`WIND_TOWARD`), so that neither has the better of it; a fleet without guns breaks off at half its ships, as in the game. *Test:* `tests/unit/dioramaSail.test.ts`, `tests/e2e/dioramaSail.spec.ts`; by hand `fromSave.ts --scenario 1805 --compare --sea`.
  - *Test:* `tests/unit/battles1848.test.ts`; `tests/helpers/battleInvariants.ts` on each hour of the runs of the other checkers; by hand `tools/diag/warList.ts`.
- **Its fortresses and sieges** (`fortresses.json`, `src/sim/fortresses.ts`, `src/sim/systems/sieges.ts`, ADR-1418): 116 fortress towns of the time, each with the days it `holds` out and its `garrison`, men who are no formation (`World.forts`, null in every other world but 1805's):
  - *A fortress* is held by who controls its cell, and its works are the cells its holder controls within `WORKS_CELLS` (0.75: nine at L, one at M and S) that hang together with it, none across a strait; but one with no land beside its cell has the nearest shore (Gibraltar and Cronstadt at XL; ROADMAP R543 [ADR-1436]). No pressure turns them. Who is in them of the holder's side is in no fight and is fed (`shelterOf`). An enemy's march goes round them, cuts no corner of theirs, and
    stops before them where no other way leads or where it is bound for them (`Passage.works`); a landing on them comes ashore beside them. Its place can lie in a corner of them for some hours where a step between two cells outside leads over land round water by it (`World.stepWay`); and who
    stands on a cell that is won back into them stands in them until he is beaten or goes.
  - *A siege* (`World.sieges`, looked at every `STEP` (6) hours) goes on while its holder's enemies within `RING_CELLS` (2.5) of it, on land that hangs together with its works cell by cell in that ring, are as many as the men in it, garrison and formations. Before it are those in order, in no fight and not on a march past it, each before the nearest fortress of its enemies' alone. A day takes from its time the more of two shares (`spentADay`): the guns', 1/`holds` with
    `GUNS_AT` (3) times as many before it as in it, less with fewer, none with no more; and hunger's, 1/(`STORES` (2) × `holds`) for its garrison alone, up to four times as much the more formations are in it, none for a port the enemy does not blockade. So none is shorter than half of `holds`. The guns' pace is a quarter more for rifled guns and again for guns of steel (`Warfare.siegeOf`, §3.7). With too few before
    it the work rests and is made good, and after `RAISED_HOURS` (72) of that the siege is raised. The nation with the most men there leads it. It ends with the war of its leader, or goes on under who else is there.
  - *Its fall:* the works go to who leads the siege (its owner's, freed, to its owner: `takerOf`), and who was in them lays down his arms, which weighs in the war as an army beaten in a battle does (`War.routs`).
  - *A rising* takes the fortresses that went over in their time (`rises`: Komorn, Venice, Rome and six others) and the town of its capital; the rest in its land stay the ruler's, with who is in them. While a fortress stands that a risen people holds in its own land (`holdsOut`), it neither capitulates nor sues.
  - *The AI's armies* go for the fortresses in the land the war is for, a ruler's for each in the land that rose from it, with `GUNS_AT` times the garrison, and for none with fewer than are in it. Who besieges one goes on until it falls, or until an enemy's army as strong as the side's there stands within `BACK` (10) cells of it. Who is
    in one that is besieged stays there, but to fight those before it. Nobody gathers in one.
  - *Told* after `TOLD_HOURS` (72): begun, fallen (with its days and the men who laid down their arms) or raised, to both sides, in the ticker and on their wars' list (`SiegeToll` has whose it was). A star stands at each fortress; a besieged one has a ring that fills until it falls, and its tooltip says who is
    before it, with how many against how many, and the days that are left, or why it makes no way (`Snapshot.sieges`). On a touch screen, which has no hover, a tap on the mark shows it (`siegeAt`), whatever else the tap
    does: it selects the player's own men under it, but opens no nation's menu over it.
  - *Test:* `tests/unit/sieges1848.test.ts`; `tests/e2e/europe1848.spec.ts` (seen and told, on a desk and a phone); `tests/helpers/siegeInvariants.ts` on each hour of the runs of the other checkers; by hand `tools/diag/warList.ts`.
- **States that unite** (`unions.json`, `src/sim/unions.ts`, ADR-1419): Italy round Sardinia, Germany round Prussia, Moldavia with Wallachia. `World.unions`, null in every other world; what came of each is state (`World.united`). No date is set, and nothing says who wins.
  - *Who keeps a state from the one that leads its people* (`keepersOf`): the powers of `against` (Austria; for the principalities Russia and the Ottomans) until the way is open, who guarantees it, and an overlord that is not the lead's too. One of them is beaten for good when it loses a war to the side the lead is on (`opens`
    'lead'; 'any': to anybody) and gives land or money up by it (`peaceOfUnions`; a rising's war that the lead came to counts too): its pledges to that people's states are void (`pledgeVoid`). With one of `against` beaten, or none of them left, the way is open (`isOpen`).
  - *The lead* goes to war with one of `against` as with a state whose land it wants (`keepsApart`; where `opens` is 'any' only if the file says `fights`: Sardinia does, Moldavia does not), from `dares` men on its side for each on the other's, in place of `odds`: what the seed draws, between 0.9 and 1.25 for Prussia and between 1 and 1.3 for Sardinia (`daringOf`, R555), asked of who would lead the defence of the state it goes for (`defenderOf`: Austria, for Modena). The way open, it wants its people's land (`landOf`).
  - *A state joins* on the first of a month (`joinings`) with a chance of `pace` (0.1 in Germany; 0.2 in Italy and 0.15 for Moldavia, R555) × (1 − its land / (`equal` × the lead's)), where `equal` is a half, and 1 for the principalities: not one that another keeps, that is at war, or the player's own; and none while the lead is at war or gave land up within `years` years. It ends as an
    annexed one does (`annexNation`; its row has the union's number in x). The lead's AI makes no war on one that will join (`comesItself`). One of `stands` does not in that share of the games (Naples 0.1, the Pope 0.75, Bavaria 0.7, Hanover and Saxony 0.6; R555) and has to be beaten; in the others it joins with `LATE` (0.3) of `pace` at the least while it has less land than the lead. One with `equal` of the lead's land that is not of these has to be beaten: at a lead of `sues`, its capital taken in the war, it is annexed whatever its size, and until then it fights for its life (`forItsLife`).
  - *The name:* from `share` of its people's land on (Italy 0.65, Germany 0.75, Romania 0.98; `shareOf`) the lead has the name and the flag `as`, for good (`World.identities`); its colour stays. The people's own nation, dead in 1848, does not come back beside it.
  - *A friend* (`friends`) offers, in a share `ever` of the games (France 0.46; R555), with a chance a year drawn by the month (France 30 %, Sardinia 25), to stand by the lead against one of `against` for two years: France by Sardinia, Sardinia by Prussia, against Austria. Not one at war, beaten within `years` years, or with a bond or a truce with that one. It comes to that war as an ally does, whichever of the
    two declares it (`friendsOf`, `JoinedBy.friend`), and when the lead gains land by the peace it has its `price` of the lead's own: Savoy and Nice. With it paid the states of that people that are its vassals are free (`pay`, R555): the Pope whom France put back.
  - *Told:* `FriendStands`, `KeeperBeaten`, `NationAnnexed`, `FriendPaid`, `UnionNamed`; and in the panel of the lead and of each of the states (`NationStat.union`): the lead's share of the land, who keeps them apart, who will join and who is too large to, and who stands by it.
  - *Test:* `tests/unit/unions1848.test.ts`; `tests/helpers/unionInvariants.ts` on each hour of the runs of the other checkers; by hand `tools/diag/warList.ts`, which has a line for each step of a union.
- **The footing of peace** (`footing` in `warfare.json`, `src/sim/footing.ts`, R589 [ADR-1479]), here and in 1805: what a state pays for its army in peace is the share of its income that it was as the game began (`World.footing`, state; times `starts`: 1805's armies are a war's; `stays` by nation: Russia's whole; a later state's is `share`), of its income of today. Once it has fought nobody for `after` (3) months, prepares no war and
  knows of none prepared on it (`callsUp`), each land formation at rest in its own country (`goHome`, on a month's first) sends up to `month` (0.1) of its men home until it has its part, never under `least` (0.25). They are in the pool, counted as on leave (`leaveOf`), and no order, a ship's crew's neither, and no refill of a peace takes them (`freeMen`); who weighs a war counts them (`strengths`). In that peace the refills bring an army back to that share, where it is more than `peaceShare`, and keep no price of another order back for it, and a month's recruits, a twelfth of `class` (0.25) of its men with the colours, paid for as a refill, send as many trained men on leave, until those are as many as its formations are short of (`takeClass`). Those of a state that is annexed or joins a union are the other's with its army (`inherit`). When it calls up they are back within `days` (28), as many each day, for no gold, each formation in its own country a like part of what it lacks, a gun's crew at the least (`callUp`). Who prepares a war (`massing.ts`) declares it once they are back but for a tenth, or `days` after it began to (`calledUp`); a formation that waits for them goes aboard no ship and has no recruits for gold (`awaitsMen`). A player without the economy's AI has the army
  under arms until told otherwise (`setFooting`, "Footing of your army" in the Actions tab). *Test:* `footing1848.test.ts`, `footingSwitch1848.test.ts`, `tests/e2e/footing.spec.ts`; `tests/helpers/footingInvariants.ts` on each hour of the runs of the other checkers.
- **The page** (ADR-1412): the camera keeps to a part of the map (`part` in `scenario.json`, in cells of the default size: all of `europe`, whose south edge is a strip beyond the states' land as deep as a phone's bar), which fills the view at the least zoom (`minScale`, `normalize`), and opens on `at`. `without` names the arms the time
  has not got (`air`, `armour`, `submarines`, `nuclear`; `src/shared/arms.ts`): the page has no map view, measure, tool, setting or trait of them (`ofItsTime`,
  `hasArm`), its texts take the words of `<key>.without` where there are any, and random traits are drawn without theirs.
- **Its decades** (ADR-1413): the rules of war and peace, of the risings and of the other systems hold on each day of it (`decades1848.test.ts`; ten seeds of thirty
  years by hand); the largest nation's land is Russia's, two fifths of all there is from the first day.
- **Test:** `tests/e2e/europe1848.spec.ts` and `tests/unit/arms.test.ts` for the page; `tests/unit/risings1848.test.ts`, with the rules of the risings checked on each day (`tests/helpers/risingInvariants.ts`; by hand
  `tools/diag/risings.ts`); `scenario1848.test.ts` and `forces1848.test.ts`, against a table of the states of the time, their armies and 595 of
  their towns (`tests/fixtures/states1848.json`).

### 7.9 Europe in 1805 [ADR-1424, ADR-1425, ADR-1427, ADR-1428, ADR-1429, ADR-1430, ADR-1432]
The scenario `1805` is the map `europe` (§3.1) on 8 September 1805, the day Austria marched into Bavaria, with 64 living states and 23 peoples without one. Its files are in `data/scenarios/1805/`, its record is `src/sim/scenario1805.ts`, its
default size XL. It is on the title with a card of its own (§9.1). What §7.8 says of the provinces, towns, economy, battles, fortresses and page of 1848 holds here, with figures of its own in files of
the same names; it has no unions. Beside it:
- **States:** Germany as the Recess of 1803 left it, its states each for itself. Hanover is France's, who had held it since 1803, and a people without a state. France's vassals are the kingdom of Italy, Etruria, Lucca, the Valais and Batavia; Russia's the Seven Islands; the
  Porte's Wallachia, Moldavia, Egypt, Tunis, Algiers and Tripoli. Venetia, Dalmatia, the Tyrol and the lands in Swabia are Austria's, Norway Denmark's, Finland Sweden's.
- **Units:** those of 1848 (`UNITS_1848`, `TEMPLATES_1848`) without the steamers; the hats of its foot are `hats.json`'s, year by year (§8.2). Its commanders, and 1848's: §3.6.
- **Armies and fleets:** 373 formations with 2.08 million men, and 115 squadrons. The `garrison` of a group is `true` (until `garrisonsUntil`, 1 January 1806) or a day of its own (the Porte's in its provinces). A fleet may lie in a naval base of a state on its side in a war of
  the start (Villeneuve's at Cádiz).
- **Its first day** (`diplomacy.json`): Britain at war with France, Spain, Batavia and Italy; Austria, Russia and Sweden with France, Bavaria, Württemberg, Baden and Italy; the Serbs with the Porte, a rising's war (§7.8) by `rising` of its row, which names the people that rose,
  alone on its side. France is allied to Spain, Bavaria, Württemberg and Baden. Prussia guarantees thirteen states of the north of Germany, France Switzerland, Britain Portugal, Russia Naples, Sardinia and Prussia; a power's league (`leagueOf`) leaves out a state with a league of its own, so Prussia.
- **How its wars go** (`warfare.json`; the fields named here are optional, and 1848 has none of them):
  - *Peaces* take more: by all those of 3 years up to 45 % of a state's land (`claimed`), of what nobody wanted 15 % (`share`) and 60,000 km² (`km2`), and 30 % of its income for up to three years. One of the beaten that neither led them nor gave land up has a truce of `armistice` (180) days; the rest have the years'.
  - *Spoils* (`spoils` of an aim) a state takes at a peace, and comes to a friend's war for, but begins none for them (`aimsOf`, `wantsOf`): the Tyrol for Bavaria, Białystok for Russia.
  - *A war for years* (`war`, `longWar`), one where a state of `holds` (Britain) leads a side: it wears by `tires` (0.01) a day in place of 0.1, Britain's side by `holds` (0.3) of all that wears another; it ends after `days` (5,475) in place of 1,825, or `frontless` (5,475) in place of 365 without a front. The AI counts it as no war where it
    asks whether a nation's hands are free (`warsOf`, `exhaustionOf`, `hasItsHandsFull`).
  - *Worth* (`battles.worth`, `worthOf`): the fire of a nation's men in a battle, and the might the AI gives them (`mightOf`), times a figure of the year, on the straight line between two that are given: France's 1.4 in 1805 to 1 in 1814, the Porte's 0.7.
  - *Landings* (`landings`, `src/sim/ai/invasion.ts`), whichever way the AI goes over the sea: from no port an enemy blockades, and none while the enemies' warships have over 1/`fleet` (1) times the power of its side's (`outsailed`); with no more than `abroad` (30 %) of its army over the sea in all (`mayShip`, `shipsOf`); ashore only where
    it has `odds` (1.5) men for each enemy within `near` (10) cells, and on no land where it would stand alone against more than it could ever send (`tooMany`, `alone`). The ferry (§6.2) brings to a land no more than `enough` (3) for each enemy there, those in his fortresses too (`wantedOn`); and whoever is over the sea already with nobody left to fight on his land it
    carries on to where his side fights, for the share holds back those at home alone (ROADMAP R563 [ADR-1451]). What a nation raises stands up at home, or in a city of its own over the sea (`musterPoint`).
  - *Back to its ships* (`src/sim/ai/backToShips.ts`, R572 [ADR-1477]): an army of the AI's on another landmass than its capital's, on land not its own, that has with its side's less than `FLEE` (0.7) of the enemy's might within 16 cells marches, all of it, to the nearest port of its side's with open water that no enemy's fleet holds, nearer to it than to the enemy; transports sail for it every day until there is room for all, wait there, and take it home. None is put
    ashore where it would have to leave again (`wouldStand`; the order that a landing costs does not count, those at sea for the place do), who is at sea for such a place turns back (`turnBack`), and for 90 days after that its nation sends no other (`War.back`).
    The place is chosen by the men that can go aboard at the ships' port (`mostAt`); too few at the quay wait for the rest (`board`). Ships lie at a friend's port as at their own (`mayLie`). Test: `tests/unit/backToShips1805.test.ts`.
- **What hung by a thread** (`risings.json`, `src/sim/risings.ts`, ADR-1427): nine wars and risings, from Prussia's of 1806 to Holland's of 1813, drawn from the seed as 1848's are (§7.8): which come, on which day, how many answer the call, and who is there from the first hour (`beside`, each by its own `chance`).
  - *A power goes to war* `on` another (kind `war`, `goesToWar`): not while the two are at war or in a truce, nor with either overrun, nor without a way there by land or in its ships; and not a nation whose player keeps its wars in hand (its AI's diplomacy off, §7.1; it is on for a nation just taken). What bound the two is broken (`turnOn`: Spain was France's ally). A friend of the hour that fights the same enemy and is at war with it as well lays that war down (`layDown`: Britain, at war with the Prussia that had marched with Napoleon), again unless its player keeps them in hand. It comes into the war in which a friend of the hour fights the same enemy, where that is a war of states and nothing keeps it out, else it makes one of
    its own. A friend that has a war with that enemy already fights it beside this one (`Wars.fightBeside`: Britain), and with it all that it fights beside: the allies of 1813 are one side, though each came into a war of its own (ROADMAP R562 [ADR-1447]); one with `sends` comes with that share of its army and no more while no enemy stands on its own land (`War.corps`: Austria and Prussia against Russia). With `joins` it comes only where a friend fights its enemy so (Bavaria, Holland). For `stands` days (668: from
    June 1812 to the armistice of April 1814) nobody in a war of its own asks for peace but who is crushed (`War.stands`).
  - *A people in arms* (`people`: Spain; `War.rising.arms`): a free state's war by the rules of a rising: no land changes hands, and beaten it is the enemy's vassal. While it holds a fortress in the land that hangs together with its capital's (`inArms`) it neither capitulates nor sues, and no peace binds it; nor does its enemy let it go before `stands` days (2,046: to the treaty of Valençay). It lives on with all
    its land lost (`outlasts`). It and its friends fight on its land alone (`homeOf`), and those of them who fought it until that hour and stand on an island of its are taken home (`offItsIslands`).
- **Its armies in the long run** (`warfare.json`, ADR-1428; fields that 1848 has not):
  - `muster` (0.1): each month a formation of a nation at war that stands on its own land has up to this share of its men again out of the pool, for no gold, before what the treasury pays for (`refill`, `economic.ts`); abroad by gold alone.
  - `recruits`: Britain, which calls nobody up by law, has 0.3 of another nation's pool at the start and in its growth (`recruitsOf`).
  - `toll`: an enemy's formation on Russian land loses 0.7 % of its men a day beside its battles, fed or not (`supply.ts`).
  - *A war of years* (`longWar`: Britain's, and a people's in arms) ends with a side beaten or broke, not with one that is tired of it, nor by the peace of a stalemate (§7.2).
  - `vassals.fall`: where the winners took its leader's capital and its side gives something up at the peace, a leader's vassals are all free in that hour, and out of the wars beside it (`fall`, `settlement.ts`).
  - From 1813 on what the Congress of Vienna took from France is a spoil: the Rhineland Prussia's, the Palatinate Bavaria's, Belgium Holland's, Parma Austria's.
- **A fortress that stands in the sea** (`sea` in `fortresses.json`: Cádiz, Gibraltar; ADR-1429): no guns bring it down while ships come to it (`spentADay`), however many are before it; hunger does, once the enemy blockades its port. Its tooltip says so, and its siege's that ships feed it.
- **Test:** `scenario1805.test.ts` and `forces1805.test.ts` against a table of the states of the time, their armies and 662 of their towns, each on its own state's land at every size (`tests/fixtures/states1805.json`); `wars1805.test.ts`; `massing1805.test.ts` for a war prepared beside one of years; `drawn1805.test.ts` for the drawn wars; the checkers of §7.8's rules with 1805's figures (`tests/helpers/europeFiles.ts`), and of what is shipped, and who is left over the sea (`shippingInvariants.ts`); by hand
  `tools/diag/warList.ts --world 1805` and `tools/diag/risings.ts --world 1805`.

---

## 8. Semantic zoom / LOD design [ADR-3, ADR-4]

The renderer draws the snapshot the worker sends (§2.2); nothing it draws is sim state. `src/render/`,
`src/app/MapView.ts`.

### 8.1 Tiers
- **Zoom** is metres a screen pixel (m/px); the tier (`tierOf`, `src/shared/protocol.ts`) is a step
  function of it: T0 above 2000, T1 to 450, T1.5 to 300, T2 to 30, T3 at 30 and below. The tier decides
  what the worker sends (§8.5); what is drawn is a state, not a function of zoom: a layer comes in at its
  threshold and goes out only `ZOOM_HYSTERESIS` (1.15) beyond it, fading over `FADE_MS` (250 ms)
  (`TimedSwitch`, `SwitchBank`, `src/render/timing.ts`), a reversal in mid-fade going back from where it
  is. A change of map mode takes the nation names away at once.
- **The forces' handovers** (`TierHandover`, `src/render/units/handover.ts`):

  | handover | in at (m/px) | out above | fade |
  |---|---|---|---|
  | T0 counters ↔ T1 markers | `T1_MAX_M` 2000 | 2300 | 250 ms |
  | T1 markers ↔ T2 element sprites | `T1_MIN_M` 300 | 345 | `MORPH_MS` 470 ms |
  | T2 sprites ↔ T3 figures | `T3_MAX_M` 30 | 34.5 | 250 ms |

  The morph: over the first 250 ms the sprites come in while the marker's box fades and shrinks by
  `MARKER_SHRINK` (0.13); its bar and number linger `BAR_LINGER_MS` (220 ms) more. Fire, wrecks, contact
  lines, pointers and dead balls are drawn with the sprites' share.
- **The map by zoom:** fills, borders (wider with zoom, to 3.5 px; `borderWidthPx`) and the occupation
  hatch at every zoom; the fine coast as a mask pixel grows past a device pixel (`fineCoastShare`); the
  ground (§8.4) from `GROUND_NONE_M` (750) to `GROUND_FULL_M` (300) m/px; capital flags from
  `FLAG_MIN_SCALE` (3 px a cell; where the cells are finer than the globe's finest, px to as much ground as one of those covers, `zoomOf`, as for a border's width and where it fades [ADR-1423]), rising at most `FLAG_MAX_RISE` (40 px); city dots from T0, city names
  through T1. Map modes (`fillMode`): political, terrain, unrest, sea control, air control, fallout, at
  any zoom.

### 8.2 Forces by tier
Two looks (`src/shared/unitLooks.ts`, the game option; default `balls`, the e2e specs `classic`).
- **The clock** (ROADMAP R94c, ADR-1086; `BottomBar.tsx`): on a desk Pause, the speed and the date are a plate at
  the top's middle (`topclock`), the bar keeping the rest in the user's order (ADR-763); on a phone they are in
  the bar. What stands beside it keeps clear of it by its width (`--clock-w`, R494 [ADR-1399]): the editor and the ranking,
  docked at the top right, go under its line (3.4 rem) where the room beside it does not hold them; the name plate ends
  before it, its tagline gone or a played nation's name cut short.
- **The news on a desk** (ROADMAP R94b, ADR-1085): the latest event and the first sea battle until the row above
  them ("N more") opens the rest; kept as the player left it (`warsim.newsOpen`). The player's orders' news is not
  folded; a phone's rows and the rows beside a panel are as they were.
- **The ranking** (ROADMAP R94a, ADR-1084): closed on a desk until the bar's Statistics opens it, folded to its
  title on a phone; kept as the player left it (`warsim.showStats`). The panels cover at most 6 % of a 1600 × 900
  view at the start (`tests/e2e/chromeCover1938.spec.ts`).
- **A counter's size** (ROADMAP R93, ADR-1083): drawn `COUNTER_SCALE` (1.25) times its own px and the unit size:
  a plate of 17.5 px with round corners (`COUNTER_CORNER`), a number of 12.5 px.
- **T0 counters** (`src/render/units/counters.ts`): a counter a formation, clustered by screen distance
  (`CLUSTER_PX` 64, levels to `MAX_LEVEL` 14, ± `HYSTERESIS` 0.15 of a level, split or merge over
  `SPLIT_MS` 250 ms), overlapping ones folded (`FOLD_GAP_PX` 2, `FOLD_HOLD_PX` 6, `FOLD_MS` 250); the
  number is the men (`1.54M`, `12.3k`), a hero's its health; a hero has a counter of its own, `HERO_SCALE`
  its nation's, its nation's size from `HERO_SMALL_M` (10,000 m/px: the whole world in view, ROADMAP R40d), blended by
  zoom level to `HERO_FULL_M` (5,000; `heroScaleAt`, R42c: no jump at one step of the wheel), and no wider above its
  nation's size than `HERO_SCREEN_SHARE` (a quarter) of the screen (the widest name's). It stands on its place whatever
  is there (ADR-1261): under a panel, at the screen's edge, over another hero's; one over its nation's hero counter is
  folded into it ("Char 2C +2"), and a click where hero counters lie over each other opens each in turn (`idsAt`). Balls: the
  flag chip a ball of `COUNTER_BALL_R` (8 px) over the box's left end, the number `COUNTER_STRIPE` (3 px) clear of it (R472).
- **A nation's name** (ROADMAP R92a, ADR-1081; `nameInk`): white letters with an edge of a deep shade of the land's
  colour (`NAME_SHADE` 0.3); over a light land (`LIGHT_NATION`, a luminance over 0.45) letters of that shade with
  a white edge. Every name of 1938 has a contrast of 2 or more against its land. Where a map mode prints the land in
  other colours than its nations' own (`ownColours` is false: all but the political map, and Diplomacy's with no nation
  selected), a name is lettered for the land it is on (`landInk`, ROADMAP R473, ADR-1396) in one of two inks, both solid: the map's
  ink with a rim of paper over a luminance of `LIGHT_LAND` (0.24), white with a rim of that ink under it, 3:1 or more on every land.
  Its baseline (`deriveLabels.ts`, R92b, ADR-1082) is turned at most `MAX_TILT` (30 degrees) from level: a land with
  a steeper long axis has its name across it at 30 degrees, unless that is under `STEEP_KEEP` (0.4) of the name
  along its axis; it bows at most `MAX_BEND` (0.15) of its length. A baseline with more than `MAX_STRAY` (0.15) of it on
  another nation's land is cut to its longest stretch that is not before the two are weighed, and a name so changed is
  slid sideways to where there is most room, its letters no taller than that (`kept`, `roomed`; ROADMAP R465, ADR-1391).
- **The shades of T0 and T1** (ROADMAP R91, ADR-1080; `ground.ts`, `mapShader.ts`): in the political modes the sea
  by its depth (`FAR_SEA_SHALLOW` 1.2 to `FAR_SEA_DEEP` 0.8 of its colour), the land by its relief lit from the
  north-west (`FAR_RELIEF` 0.12 either way) and a fill darker toward its border and coast (`FAR_EDGE` 0.84), by
  the share the ground of T2 and T3 leaves them. The first two from `farShade`'s texture, made once from the
  elevation. `MapView.farShades` off: flat fills (tests).
- **Fronts** (ROADMAP R90a, ADR-1078; R99, ADR-1091; `mapShader.ts`, `ground.ts`): where the land two nations at
  war hold meets, the border is a line of fire, each part a half width either side of it: a red glow
  (`FRONT_GLOW_RGB`, `FRONT_GLOW` 0.6 on the line, over `FRONT_GLOW_PX` 12 px), a dark casing (`FRONT_CASE_RGB`,
  `FRONT_CASE` 0.7, to `FRONT_CASE_PX` 4.4 px), a band of orange red (`FRONT_BAND_RGB`, to `FRONT_BAND_PX` 3.2 px)
  and a core near white (`FRONT_CORE_RGB`, at least `FRONT_CORE_PX` 1.5 px), at every zoom, in the modes of the
  palette's fills. Who is at war: `warTable` (512 nations a side), `MapRenderer.setWars` from the snapshot's `wars`.
- **Occupied land on the ground of T2 and T3** (ROADMAP R107, ADR-1098; `mapShader.ts`): diagonal bands of the
  occupier's cast (`OCCUPIED_BAND_PX` 34, `OCCUPIED_BAND_DUTY` 0.4; the fill `OCCUPIED_BAND_CAST` 0.5 on a band,
  `OCCUPIED_GAP_CAST` 0.18 between), and a dashed dark line (`OLD_BORDER` 0.6, `OLD_BORDER_PX` 1.2,
  `OLD_BORDER_DASH_PX` 9) where the holder's own land meets what it occupies. The far tiers: the hatching.
- **The counters at the world's zoom** (ROADMAP R108, ADR-1099; R109, ADR-1100; `counters.ts`): a cluster's cell is
  about `CLUSTER_PX` (128) px. The counters of a nation at war with no one, not played and not looked at, fade out
  from `QUIET_FROM_M` (8,000 m/px) to `QUIET_GONE_M` (12,000), a layer of their own under the others; where the widest view lies
  between the two they are whole or gone at it (R522).
- **Ground being taken** (ROADMAP R105, ADR-1096; `src/render/fx/taking.ts`): each cell of the snapshot's `taking`
  (`takingCells`: hold progress 1 to 255) has a hot glow (`TAKING_GLOW_RGB`, `TAKING_GLOW_CELLS` 1.15 cells,
  `TAKING_GLOW_MIN` 0.25 to `TAKING_GLOW_MAX` 0.7 by its progress) and in it the colour of the nation taking it
  (`takerOf`; `TAKING_RADIUS_CELLS` 0.75, `TAKING_ALPHA_MIN` 0.2 to `TAKING_ALPHA_MAX` 0.85), on the names' canvas
  under the flashes.
- **The flash of land taken** (ROADMAP R90b, ADR-1079; `src/render/fx/flashes.ts`): each cell a snapshot brings
  under a new holder (not the sea, not land no one held; not a game's first snapshot) is a soft white patch,
  `FLASH_ALPHA` (0.32) fading over `FLASH_MS` (900 ms of the player's time), on the names' canvas under the names;
  the newest `FLASH_MAX_CELLS` (3,000).
- **T1 markers** (`src/render/units/markers.ts`, from `T1_MAX_M` to `T1_MIN_M`): a box with the NATO
  symbol, under it on a card of 34 px in the tokens' colours (`tokenColours.ts`, ROADMAP R464, ADR-1390: cream with ink
  figures, a fleet's sea-blue; a stack's tag and a retreat's badge too) a strength bar (its men of its full strength;
  green, amber under a half, red under a quarter: `CARD_BAR`) and its men in Barlow's Bold of 11 px (ROADMAP R95, ADR-1087, the user's decision: no pips; a
  marker is 34 by 34 px; `UNIT_FONT`, the counters' numbers too),
  order arrows (a fleet's along its turning points; from the formation's place, and a hero's, with its march's arrow,
  from its marker where that stands clear of the markers it would cover: ROADMAP R290, ADR-1217), crossed swords while
  engaged. A land formation's march is a
  movement arrow (`src/render/units/moveArrows.ts`, ROADMAP R89a, R89b, ADR-1074, ADR-1075; at every tier): an
  advance (`pressesAt`, ROADMAP R96, R241, ADR-1088, ADR-1165: of a nation at war, its route coming, within
  `ADVANCE_REACH_KM`, 100, of where it stands, to a cell an enemy holds that it may take today; not a retreat. The
  worker says which, `FormationFlag.advancing`, and the cell, the snapshot's `front`; ROADMAP R235, ADR-1162: across
  a front the historical replay holds no march is one, but onto a stage's land in its days; asked as the territory
  system takes a cell, by the holders beside it on the march's side, R244a, ADR-1171: none on an ally's held front,
  its own nation free or not; where no cell of its side touches it, by the holder of the cell its route comes to it
  from where that holder is of its side, R244c, ADR-1172: a march that comes to it corner-wise from a host's land as
  its host; else by its own nation: on the foe's land, a landing) bold and for every
  viewer, from the formation to the cell it presses on and no further (R241: on the two fronts its spec measures,
  its tip a cell and a half past the front at the most where a cell is 20 px or more; it ran its line to its target
  before, 2 cells past the front at 1,000 m/px and 6 at 5,000), never shorter than `ARROW_LEAST_PX` (26: past 1,000
  m/px, where a cell is smaller, the arrow is that sign); any other march faint (`FAINT_WIDE` 0.6 of the width, `FAINT_ALPHA` 0.5), for the formations
  whose orders are shown, and on its own side of a front (`ownSideLength`). Filled, tapered, in its nation's colour
  half way to white with a dark rim, from the formation
  along the first `ARROW_LONG_PX` (70) and three of its widths of its way; `ARROW_MIN_PX` (5) wide at 2,000 men to
  `ARROW_MAX_PX` (22) at 400,000, by the logarithm. Marches of a nation that start within `GROUP_START_PX` (44) and
  head within `GROUP_TURN` (40°) are one arrow of their men; one that would cross another of its nation stops before
  it, and an advance left shorter there than `ARROW_SHORTEST_PX` (10) is drawn as one with that arrow, its men in its
  width (`crossingCut`, ROADMAP R242, ADR-1173: it was drawn nowhere; a march behind the lines so cut still is).
  Drawn on the names' canvas under the nations' names and the cities' (R89c, ADR-1077): no name is under an arrow.
  The dashed line along the whole way is the fleets', and that of a formation picked or selected, with a dark edge
  at every tier, as the voyages' lines have. Markers of a nation that overlap
  stack, and those of two nations part, by at most 13 px over `NUDGE_MS` (150 ms) (`STACK_RULE_TIGHT`: more than 0.02 of a box under
  another), anew when a marker's place or men, the zoom or the box change, and not in the frames between (`MarkerStacks` [ADR-1484]); the
  markers themselves are drawn in every frame, as they are then. Balls, each look drawn once and copied (`MARKER_BALLS`): the box a ball of `MARKER_BALL_R` (9.5 px) wearing its symbol's prop (`markerProp`:
  treads, wheels, hull, helmet), eyes left or right to its order, a red ring while engaged.
- **T2 element sprites:** one sprite an element at its slot (`slotPlace`, the sim's own pose), its
  facing and frame (`src/shared/unitLooks.ts`), tinted by its nation (`spriteTint`: hue and saturation
  kept at least `SPRITE_LIGHT` lightness, greys to `GREY_LIGHT` or, on light ground, `GREY_DARK`, the ground judged by the kinds of the nine cells about it as
  drawn (`lightGroundBlend`, ADR-888, ADR-1423; asked for a grey alone: `SpriteTints`, ADR-1484); ships
  `shipTint` against the sea). At least `ELEMENT_MIN_PX` (5) wide, a tank `TANK_ELEMENT_MIN_PX` (8), a
  ship's hull `SHIP_ELEMENT_MIN_HULL_PX` (13); small sprites swap to one mark between `SMALL_FULL_PX`
  (5.5) and `SMALL_NONE_PX` (8). A formation on the march is drawn at `SPRITE_ALPHA_MIN` (0.45) to 1. Tags
  (flag, strength, name; `src/render/units/tags.ts`; cards of the tokens' colours, a fleet's sea-blue, the picked one
  white: ROADMAP R466, ADR-1392; in the counters' face, as the pointers: R472) stand clear of others' elements within `TAG_FAR`
  (120 px), `TAG_TRIES` (5) rings of places tried (above, below, left, right; the first `TAG_CORNER_RINGS`, 1, the
  block's four corners too: R101, ADR-1092). At a battle (`BATTLE_TAG_M`, 250 m/px, and nearer, a formation in contact
  in view; ADR-1037) a tag of a formation not in contact is one line, flag and strength (`TAG_SHORT_PAD_Y` 2 px above
  and below); the engaged, the picked, the selected, the hovered (by its tag or its elements' box) and a hero keep the
  whole tag. Contact lines join engaged formations; pointers show an
  enemy off screen. Tank turrets turn to their shot (`TURN_MS` 180, held `HOLD_MS` 1500 or 1.5 ticks,
  back over `RETURN_MS` 600; `src/render/units/turrets.ts`), uploaded only when a facing changed; ships
  draw wakes.
- **T3 figures** (`src/render/units/individuals.ts`, classic only): guns, tanks, planes and ships one
  figure a unit; a battalion of men `MAX_FIGURES` (64) whole, then its share rounded up, at most
  `MAX_INDIVIDUALS` (60,000) in the view. Figures stand in a square of `FOOTPRINT_CELLS` (0.024) about
  their slot (`SLOT_SPACING` 0.03 between slots), 8 × 8 or 4 × 4 with jitter, tanks in ranks of
  `TANK_ABREAST` (4) × `TANK_RANKS` (3) fitted to the slot (`FIT` 0.97, in `FIT_STEPS` of 32), infantry in
  contact prone in a firing line of `LINE_ABREAST` (16) × `LINE_RANKS` (4); a loss takes the last figure.
  Built in the frame the tier comes in, from a copy of the elements kept below `T3_KEEP_M` (60 m/px);
  with none kept, or over the cap, the sprites stay. Ships are drawn at their length (`SHIP_MIN_PX` 26).
- **Balls at T2 and T3:** one ball an element from the flag atlas (`src/render/units/flagAtlas.ts`),
  eyes from `EYES_NONE_PX` (6) to `EYES_FULL_PX` (11), props, bob and blink, angry eyes in battle, a
  flinch when hit, cracks and plaster at `HURT_AT` 0.75, 0.5, 0.25 strength, a hero at `HERO_SCALE`
  (2); a dead ball shows ✕ eyes (`src/render/units/deadBalls.ts`). No figures and no wakes.
- **What a unit type is drawn as** (`look` in its scenario's units, ROADMAP R524, ADR-1414): its class's frame (`frameOf`), or one of its own
  (`UNIT_TYPE_LOOKS`): the bicornes of 1805's line (R537, ADR-1432), 1848's shakos, felt hats, fur hats, horses, field guns, ships of the line, frigates, corvettes, steamers and troopships. As balls
  they wear a dress (`DRESSES` of `src/render/units/dress.ts`): a list of rods, boxes, ovals and convex polygons in ball units, behind the ball and in front of
  it, which the shader (`dressGlsl`) and the markers' canvas (`drawDress`) are both made from, with its quad, its bob and where the flag
  is seen. In the classic look they have sprites of their own (`earlierFrames` of `atlas.ts`). Men on foot of such a look (`isFootFrame`) fire standing: `shownFrame`
  lays down 1938's alone.
- **Whose foot wears what** (ROADMAP R557, ADR-1457; the rule `src/shared/hats.ts`, for the map `src/worker/hats.ts`, for a battle by hand `src/app/diorama/hats.ts`): a type of the look `bicorne` or `shako` is regular foot (`REGULAR`) and wears its nation's hat where the scenario's
  `hats.json` names one: each row a nation, a hat of `HATS` (`bicorne`, `shako`, `spikedHelmet`, `crestedHelmet`, `fez`, `feltCap`, and the mountaineers' `furHat`), the first year of it and a note of where it
  is from; with `militia` its militia and insurgents (the look `feltHat`) wear it too; a row without a nation is for every nation that has none. A nation's later row takes the place of its earlier one on 1 January. The worker reads the table at the world's year, gives each battalion
  its frame (`wornBy`) and each nation's row its hat (`NationField.hat`), from which the markers and the panels' pictures (`UnitIcon`) are drawn. The sim knows of no hat, and none is state. 1938 has no table.
- **A commander** (§3.6, ROADMAP R553 [ADR-1449]; `src/render/units/commanderPlates.ts`, `MapView.drawCommanders`): a plate with his nation's flag and his name at every zoom, over the counters, markers and tags. It sits on the head of his formation's own card
  (marker, stack, tag), else on a pin whose foot is his place; dashed while he rides to another formation. Plates of one nation that would lie over one another are one (`layoutPlates`: "Napoleon +3", the first in the file named), and it is whole in the view as long as he is in it. One that would lie over another's, over another formation's card or over a counter sits at the foot of its own card, else stands at the nearest free place about its man, on a pin (`placeAbout`: within `REACH` 72 px, over him rather than beside or under him; the last frame's place while it is free and none is nearer by `KEEPS` 10). The pins are behind the counters, the capitals' flags keep clear of the plates as of the counters, and so do the towns' names. As balls he is among the men of his formation too where these are drawn (T2, T3):
  a ball of his nation on a horse in a general's hat (`drawRiders`), at least `RIDER_MIN_PX` (8). A click on a plate opens his formation, of several the next at each click (`formationPick`). `SnapshotCommander` (`src/worker/commanders.ts`) has his place, a tick before and now. *Test:* `tests/unit/commanderPlates.test.ts`, `tests/e2e/commanders.spec.ts`.
- **A hero's vehicle** (ROADMAP R288, ADR-1215; `src/render/units/heroArt.ts`, `heroLayer.ts`): each of the 14 heroes has a
  picture of the vehicle it is named for, our own drawing. Balls at T2 and T3: the picture from the side, upright, turned to
  the side the hero faces, a ball's radius `SIDE_BALL_R` (20) of its `SIDE_W` × `SIDE_H` (240 × 84) units; the hero's ball,
  still `HERO_SCALE` a division's and with no prop or barrel of its own (`BallClass.crew`), is its crew: its middle at the
  picture's anchor (a turret's roof, a casemate, a ship's deck abaft the funnels), what of the picture lies `SIDE_CUT` (0.32)
  of a radius under it drawn over the ball, the rest behind it. A hero's tag stands clear of the picture's box.
  Classic at T2 and T3: the picture from above (`TOP_W` × `TOP_H`, 128 × 48 units, one unit an atlas pixel of a sprite
  `HERO_SCALE` its kind's), its fill in the nation's tint (its brightest channel no less than 0.5, `heroTopTint`, R332)
  and its marks grey as a sprite's, turned to the hero's facing; a turreted tank's main turret is its own picture,
  turned about its ring (`topRing`) to the hero's shot as any tank's
  (`turretAims`); a ship's turrets and a casemate's gun lie along the hull. The sprite program leaves the hero's own
  sprite and turret out (`HeroPass.others`); its wake and wreck are its kind's, and a hero ship's shots. A hero
  tank's shot leaves the end of its picture's main gun (R337, ADR-1234; `TopArt.gun`, `SideArt.gun`): from above
  turned with the hull and its turret, from the side level ahead of the ball; by the close tier's share, from its slot
  at T2 as any element's.
  Farther out (R288c): at T0 the hero's counter has the picture from the side between its flag and its name, 10 px high
  (a navy's 8) and at most 30 wide at the counter's own size, the box wider by it (`heroIconSpan`); at T1 its marker has it
  in the box for its arm's symbol in Classic, and in the balls look about the box's middle with a small ball its crew, as
  at T2, at most `HERO_MARKER_W` (52) wide before the hero's `HERO_SCALE`, on its place over the other markers (ADR-1261);
  a click there opens the hero, then the markers under it in turn (`idsAt`). The marker's box and the counter's height are as they were; a counter's picture is as wide as the name
  leaves room for within `HERO_SCREEN_SHARE` of the screen, and left out under 12 px.
- **Sorties** at every tier (`src/render/units/sorties.ts`): one to three planes, a symbol far out and
  the true wingspan close in, a small ball on each in the balls look (`PLANE_BALL` 0.17 of the span).

### 8.3 Effects
- **Shots** (`src/render/fx/fire.ts`, Canvas2D): each `FireEvent` (§5.2) in the view becomes a muzzle
  flash, a tracer and an impact, its flight and impact by weapon (small arms, cannon, shell, naval,
  torpedo); spread over the tick between `MIN_SPREAD_MS` and `MAX_SPREAD_MS` (250–1000 ms), one shot at a
  time a shooter, at most `MAX_SHOTS` (3000), landing within `SCATTER_CELLS` (0.012) of the target's slot.
  A tank's shot leaves its barrel. Where the scenario's guns fire black powder (`powderSmoke`, R524) each shot but a torpedo's leaves a white
  cloud at its muzzle, before the ball, for `POWDER.ms` (1.5 s): it grows, drifts after the shot and thins, and holds up no next shot of its shooter.
- **Wrecks** (`src/render/fx/wrecks.ts`): an element's end (`ElementDestroyed`, its place before it fell)
  bursts over `BURST_MS` (400), stays until the later of `WRECK_HOLD_MS` (12 s) and `WRECK_HOLD_HOURS`
  (72 game hours), and fades over `WRECK_OUT_MS` (3 s); all but men smoke; a ship sinks over `SINK_MS`
  (5 s) with an oil slick; at most `MAX_WRECKS` (1500). A formation removed whole leaves none.
- **Hulls and the fallen** (`src/render/fx/hulls.ts`): comparing snapshots, a tank lost under fire burns
  `FLAME_MS` (6 s) and smokes `SMOKE_MS` (9 s), one lost otherwise is a cold grey hull; men lost under fire
  leave fallen figures; held the same 72 game hours, at most `MAX_HULLS` (2000) and `MAX_FALLEN` (1200).
- Air strikes, bursts and ruins: §6.3, §6.4. A load clears every effect.

### 8.4 The map
`src/render/map/`; one full-screen pass.
- **Owner and controller** are R16UI textures of the grid, uploaded in dirty 64 × 64 tiles; the palette a
  256 × 256 RGBA8 texture. Borders and fills come from a 4 × 4 B-spline over the cells (the best and second
  weight), the edge warped by noise (at most 0.32 of a cell); a border is drawn where the analytic
  distance gives d × scale under its half width.
- **The coast:** the coverage grid at T0, and the fine land mask (`src/shared/landMask.ts`, 16384 × 8192,
  an R32UI texture array in row bands; `europe`'s 4208 × 3136) closer in: the half of a cubic through its pixels, and from 1,500 m/px to 800 more and more, from there
  on wholly, through its finer bits (`fineShoreShare`; §3.1, in the same texture below the mask's rows) [ADR-1485], held to what the mask says surely (`sureClamp`) [ADR-1365]; its shore roughened, by the ground's share, by `SHORE_NOISE` (0.35) from the width of the mask's pixels down, whatever the map's cells; its ink only
  where water lies within its reach [ADR-1423].
- **Ground** (`src/render/map/ground.ts`): relief from the heights (× `reliefScale` 12), light from the
  north-west, texture octaves, bump by terrain; at T2 and T3 its colour, texture and fields by the kinds of the nine cells about the place, those of land alone, the kind with the greater share by far
  the more (its share cubed: `groundAt` of `mapShader.ts`), the place moved a little by the noise (`GROUND_WARP`), so that a wood has the outline of a wood and no box's [ADR-1423]; colour casts (`GROUND_CAST`, `BORDER_CAST`,
  `OCCUPIED_CAST`; the hatch yields to `HATCH_AT_GROUND`), sea depth; trees, rocks and houses as instances
  (`src/render/map/scatter.ts`, `SPACING_PX` 14; at most `GROUND_CAP` 24,000); roads between towns within `ROAD_REACH` (12 cells of M) of one another (`src/render/fx/roads.ts`).
- **The programs** (`src/render/gl/lateProgram.ts`) [ADR-1406] compile while the page goes on: whether one has
  is asked at its first use, which waits for what is left. A browser new to them takes seconds; no frame
  is drawn until the map's own is done (`MapRenderer.ready`, by `KHR_parallel_shader_compile`; without it the first
  frame waits). The map's pass keeps no table of the cells about a pixel, but rows of four numbers, and weighs each holder once; it asks for the coast in one
  loop, whose rounds the compiler does not know (`uFour`): written out it took 5 s more to compile [ADR-1485].
- **Labels:** nation names placed by the worker (`deriveLabels`: the principal axis of a nation's main
  mass, at least `MIN_CELLS` 24), sent every `LABEL_INTERVAL_MS` (2 s) when changed, drawn in Canvas2D at
  9–64 px with tracking 0.1 (`src/render/labels/nationLabels.ts`); city names (`cityLabels.ts`).

### 8.5 Interest management
- The view subscribes (`src/app/subscription.ts`) at most every 100 ms and only when its key changes: the
  box padded × `SUBSCRIPTION_PAD` (1.25), the zoom and the tier. The worker sends a snapshot on each tick,
  event or new subscription, one in flight until acked (§2.2).
- Formations, nations, wars and dirty tiles go whole; spatial events in the box (global ones always);
  elements from T1 for the formations whose block reaches the box, a formation whole or not at all, never
  wings, at most `MAX_SNAPSHOT_ELEMENTS` (40,000; then `truncated`); fire and element ends from T1.5 where
  either end is in the box (`FIRE_QUEUE_CAP` 8192 queued).
- **Precision:** the camera is f64; proxies are uploaded relative to an origin at the grid's middle
  column and the shader gets camera − origin; the map pass gets the camera as a whole cell and a fraction
  (`splitCoord`). No shader sees an absolute coordinate.
- **Units on the GPU** (`src/render/units/ProxyRenderer.ts`): instanced, each with its place before and
  now, facing, frame, tint and alpha, interpolated by `tickProgress` (the tick's length from the speed;
  none when paused). At the fastest a snapshot is several ticks on: its step is the gap between snapshots,
  smoothed, and starts where the sprites were drawn when it came [ADR-891]; premultiplied atlas. The view redraws only on a change, and once
  more after an animation ends (`ANIM_TAIL_MS`).

### 8.6 Performance budgets
`npm run bench -- G` (`tools/bench/game.ts`): T0 ≥ `T0_FPS` (60) panning the 1938 world, T1 ≥ `T1_FPS` (60) over
Europe at 1,200 m/px in a window of 2560 × 1305 [ADR-1484], T2 ≥ `T2_FPS`
(30) with `T2_PROXIES` (10,000) at 200 m/px, judged; GPU (`T0_GPU_MS` 1.0, `T1_GPU_MS` 1.6, `T2_GPU_MS` 2.0) and CPU
(`FRAME_CPU_MS` 6) reported. A snapshot builds in under 2 ms (`tests/unit/snapshot-perf.test.ts`).

---

## 9. UI / UX

Preact panels over the map (`src/ui/`), wired by `src/app/` (`game.tsx`, `hud.ts`, `App.tsx`). Every
string is `t()`'s (`src/ui/i18n/`); the release offers English alone (`qps`, a pseudo-locale, in dev
builds). Lists, boxes, sliders and swatches are drawn by the game's sheet (`src/app/style.css`), not by the browser; the words of a
list or a field are as large as their row's, in the ordinary weight; the keyboard's focus is an ink line, a paper one on a rail
(R476, R490 [ADR-1398]).

**A state's name** (ROADMAP R558, ADR-1458; `src/ui/i18n/index.ts`). In a world whose `scenario.json` has `shortNames` (1805 and 1848) every text calls a state by its short name, `nation.<TAG>.short` of `en.json` (Austria, Turkey, the Papal States), where it
has one: `displayName`. The whole name (`fullName`) is for the map, its tooltip and the head of a panel; a list to look for a state in has both (`listName`: "Austria (Austrian Empire)"), sorted and filtered by either. A short name with an
article keeps it inside a sentence and loses it as a label (`t()`). The worker sends the key of a name, as in 1938, where nothing of this is asked.

### 9.1 Start and settings
- **Title screen** (`src/ui/TitleScreen.tsx`): `/` with no known `?scenario=` opens it, with no worker
  behind it. Once loaded it fetches ahead what a game of the Earth opens with, and what 1805 or 1848 does as the pointer or the keyboard comes to its card or it is chosen in the form (`src/app/fetchAhead.ts` [ADR-1406, ADR-1422]:
  the worker's script, the provinces, the land mask, the terrain, the heights, the coast's finer bits; one after another, at low
  priority, and nothing for who asked the browser to save data). It opens on cards (`src/ui/StartCards.tsx`, R278, R551 [ADR-1211, ADR-1444]), each a game in one click. One a world of a date,
  the newest first (`WORLDS`, `src/shared/scenarios.ts`: the order of the form's list too): *World in 1938*, *Europe in 1848*, *Europe in 1805* (`src/ui/WorldCard.tsx`; R525, R537
  [ADR-1415, ADR-1432]): its map, a word on it, six nations to lead (`SUGGESTED`, `src/ui/NationPick.tsx`), each with a difficulty measured by what their AI alone keeps and, in Europe, by the wars or the
  risings that come to them (Germany, Austria and France chosen at first), or any other living state of its day; *Watch* (running with the Director on: `paused=0&watch=1`; 1938's is *Watch history*, the replay
  from a year, `WATCH_YEAR` 1940 at first, whose map the card shows once it is chosen) and *Play* (paused, the nation taken, its panel open and the camera on it: `play=TAG`). Under them *Random world* (of
  `ROLL_NATIONS`, running with the Director on) and *Single battle* (`BattleCard.tsx`, the diorama's page; of 1938, 1848 or 1805, each with its own nations, forces and ships: `src/shared/battleSetup.ts` [ADR-1481, ADR-1462]). The three worlds stand side by side, whole on the screen from 1280 × 720 up, a saved game's card over
  them or not (their maps take what height is left); two to a row where there is less than 60.4 rem of room, one under 40.8 (container queries: by the interface's size too). The rest is behind "Advanced" (kept, `warsim.titleAdvanced`;
  opened by a failed load or start); the saved game's card stands in both. A Continue takes no nation
  and turns no Director on. Countryballs (R287 [ADR-1214], `src/app/titleBalls.ts`): beside the name a battle (R301 [ADR-1223]),
  and on each suggested nation's button its ball; each drawn by `drawBall2d` from the nation's flag in the scenario's table, as the map
  draws it. The battle (`HEAD_BATTLES`): two powers of 1938 of one arm facing across a field, one battle a page load in turn
  (`warsim.titleBattle`, the last shown; a first visit picks one at random): riflemen France and Germany (three tracers a turn), tanks
  Germany and the Soviet Union (a shell, a burst), ships Japan and the United States (a shell's arc, a burst). They fire in turn,
  half a round apart, with angry eyes (R302: `Ball2d.angry`, the shader's engaged brow); the one hit flinches back, flashes and squints (R303: `Ball2d.open` at FLINCH_OPEN, its image over the ball); between, a rifleman hops, a tank creeps, a ship rocks. CSS alone
  (`.title-battle`). Under 1000 px smaller; under 760 px under "Advanced", the field 3.5 rem. The nation chosen to play hops on its
  button (R300). None moves and no shot shows with `prefers-reduced-motion: reduce`.
  Advanced: a saved game card (Continue: its scenario, date and save time, `continueUrl`; a warning for
  an older format or a failed load); the listed scenarios (`LISTED_SCENARIOS`: 1938, 1848, 1805, random; the toy world
  hidden), each with its preview (`preview.png`, 1024 × 512, `npm run data -- --previews`; the random
  world's from seed `PREVIEW_RANDOM_SEED` 7, 1805's and 1848's of Europe alone, a cell of its size to a pixel), description, start date, map and nations; the new-game form;
  and a scenario file to load (chosen by a button of the game's; checked, shown with Start and Cancel, the form's Start
  not offered while it is pending and saying why, R60b; staged in IndexedDB and opened with
  `?load=scenario`; a failure goes back with `?failed=scenario`).
- **New-game form** (`src/ui/NewGameForm.tsx`, `src/shared/gameOptions.ts`, URL by `newGameUrl`), each
  option the scenario's own by default, applied once at the start from the seed:
  seed (0–0xffffffff, random once a visit; 1938 with none in the URL); nations for the random world
  (`RANDOM_NATIONS` 2–200, 60); map size where the map has more than one (`?size=` S, M, L; XL of `europe`); looping
  (`?looping=0`); aggression (`?aggr=random`); traits (`?traits=random`, 1–3, exclusions kept); diplomacy
  where the scenario has any (`?diplo=random`); heroes where it has any (`?heroes=on`; on at first in the title's form, the settings panel's keeping
  the game's own: R86f, ADR-1070), in 1805 and 1848 by the name of Commanders (`ScenarioInfo.commanders` [ADR-1449]); gold (`?gold=`
  random 0.25–2× or equal to the median); efficiency mode (`?ce=`, §5.3). A game starts paused
  (`paused=1`). A loaded world keeps its own seed and options. The page asks the worker for its world before it makes
  the view [ADR-1406]. Until the world's first stats have come and the map can be drawn (1 to 2 s), "Building the
  world…" stands over the map (R65c, ADR-962; not the toy world), and a game that runs has its clock started with the map.
- **Settings** (`src/ui/SettingsPanel.tsx`, `src/app/settings.ts`, kept in `localStorage`): UI size
  (`UI_SCALES` 85–130 %), unit size (`UNIT_SCALES` 50–200 %), unit look (balls or classic, §8.2); the main volume (`VOLUMES` 0 to 100 %, 50 % at
  first), the sounds' volume (100 %), "Event sounds" (the news's cues, on), the interface's and the battles' sounds, the
  music's volume (100 %), each volume's 0 % its off (R307, ADR-1224: no mute, no music switch); pause on a nuclear burst (on); Screenshot (or F2: the map with its overlays,
  a PNG); this game's seed; at the foot Main menu (asks "Save this game and leave for the main menu?", Leave or Stay,
  R156; then autosaves and goes to `/`). No new game here: the title screen makes one (R308, ADR-1224).
- **The least view:** the game is laid out for `LEAST_VIEW_REM` (64 rem); a UI size the view is too narrow
  for is disabled and the largest that fits is used (`appliedUiScale`, again on resize), the choice kept;
  85 % below that. The bottom bar wraps what does not fit; the History and Relations panels take
  what the side panels leave; in a low view the centre panels scroll. A phone (`PHONE_QUERY`) folds the
  ranking and legend and shows fewer banners and ticker rows. A desk of 800 px or less (`NARROW_DESK_QUERY`) folds the
  legend too; folded and opened it stands at the top left as a phone's, gives way to a nation's panel and History, and
  ends above the war row, its rows scrolled (ADR-1140 (b)). On an upright phone the ranking gives way while the
  legend is open (R208).
- **Autosave** (`src/app/autosave.ts`): every `AUTOSAVE_SECONDS` (60) of real time while the game runs,
  and when the page is hidden.

### 9.2 Screen and controls
- **Top bar** (`src/ui/TopBar.tsx`): the title, or "Playing X · n selected", opening its panel with the camera on its
  capital; so does the name in a nation's panel (`Hud.onGoToNation`, R283). An ended played nation keeps its name
  there, from the statistics' ended nations (R336).
- **Bottom bar** (`src/ui/BottomBar.tsx`): Cancel (when something can be), Diplomacy (on a phone, any touch screen or
  an iPad with its trackpad, while playing: R299), pause, slower, speed, faster, God Mode (and its tool row, §9.4), Map (the map mode menu),
  Director, Statistics, History, Relations, Editor, the date, Settings. The centre panels (History, Relations,
  Charts, Settings, Editor) close each other.
- **Director** (`src/app/director.ts`, R142 [ADR-1122]): a switch drawn as a camera; on, the camera goes by itself to a new war (the
  ticker's place: the capital of the nation it was declared on), a Major Battle, a capital taken and a nuclear strike
  (`DIRECTOR_KINDS`, the worker's `nationStats.director` rows since its last message), as the ticker's row flies
  (`showPlaceClear`, clear of the panels open, as History's rows fly; `showPlace` when none is clear; R150). No cut within DIRECTOR_GAP_MS (4.5 s) of the last nor DIRECTOR_HOLD_MS (2.5 s) of the camera standing;
  a strike before what waits, the rest in order, one older than DIRECTOR_STALE_MS (45 s) passed over; a shot that
  waits is seen, not flown to, when it stands DIRECTOR_INSET_PX inside a view at most DIRECTOR_SEEN_KM (3000) across,
  no panel over it (`inView`'s `uncovered`, R150).
  Toward the fights (R339 [ADR-1236]): the view's `fights` (formations in contact by squares of a quarter of a cut's
  view); a row with a fight near its place goes first, and its cut aims at that fight by up to 0.3 of the view each way,
  the place kept in it; with none waiting (or, once between rows, none near a fight) and no fight in the view, a cut to
  the largest fight, no caption. A cut is as tall as a place's view is wide (up to 2,800 km across, 1,900 m/px); a phone
  keeps 1,500 km. An aimed place lands clear of the panels, or the aim goes nearer it. The row flown to goes stale on
  the way no more; one not seen when the camera stands is dropped.
  The player's wheel, press on the map, double click or camera key (`CameraController.onTaken`) turns it off; so does
  each of the page's links to a place or a fight (a ticker row, a war banner, History's rows, an alert, a formation's
  fight: the hud's `onShowPlace`, `onShowPlaceClear`, `onShowBattle`, `onShowSeaBattle`; R146).
  Its caption (`src/ui/DirectorCaption.tsx`, R279 [ADR-1212]) says what it shows: the date, the row's words and, for a war, the two armies' men;
  under the clock, taking no pointer, hidden behind the centre panels and the alerts, gone with the Director.
- **The played nation's alerts** (`src/ui/PlayerAlerts.tsx`, `src/shared/playerAlert.ts`, R281 [ADR-1212]): a war declared by or on it, one it joined (and
  why: ally or guarantor), its peace, its war's end, a capital taken from or by it, an army massing on its border, a puppet's revolt
  (`ALERT_KINDS`, `alertRows`: the worker's `nationStats.alerts`, rows since its last message, none after a load). Each once, with Show (a war: the player's part
  of it, as its banner's name), Pause and ×; at most PLAYER_ALERTS_MAX (3); one goes when PLAYER_ALERT_HOURS (240) old and shown PLAYER_ALERT_MIN_MS (10 s).
  Each is heard too: a call before its cue (Sound, below; R318). Its own end too (R323, `END_KINDS`): annexed,
  collapsed or destroyed, of the nation itself alone and told once (an annexation and a collapse are followed in the
  log by "destroyed" in the same hour); Show goes to the capital its columns hold after the end (where it stood;
  after a collapse the columns have moved it within its land), and the cue is the bell.
  And a screen to choose (R336b, ADR-1232, the user's decision; `src/ui/NationEnded.tsx`): the running game stops on the
  tick the played nation ends (the worker's own pause, as at a nuclear strike), and while it stays played and ended
  (`nationStats.playerEnd`, its end's row from the log, `endRow`; again after a load) the screen says "X has ended",
  the end's date and line, and offers Watch on (no nation played, the director on, the game running) or a nation alive
  to play (taken, gone to, paused; on the replay's track with Take control's note that it ends its wars). A save of an
  ended played nation loads paused. No ×; above the panels, the menu and the tooltip, under the alerts; it steps aside
  while Settings is open (its Main menu). Space and the bars work under it; a choice made is not undone by a message
  sent before it (keyed by world and nation).
- **Keys:** arrows or WASD pan; E, =, numpad + zoom in, Q, −, numpad − out; space pauses, `.` and `,`
  change speed (kept, `warsim.speedLevel`, `warsim.paused`); 1–9 and 0 pick map modes; Escape closes the
  menu, the diplomacy toggle, placing, the selection, then the nearest panel; Ctrl+A selects the played
  nation's land formations; Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z undo and redo in the editor; F2 a
  screenshot. **Pointer:** drag (any button) pans, the wheel zooms about the cursor, double-click zooms
  × `DOUBLE_CLICK_ZOOM` (2), touch drags and pinches; Shift-drag draws a selection box (Ctrl+Shift-drag
  takes away; a long press of `LONG_PRESS_MS` 450 on touch) (`src/app/input/CameraController.ts`). A touch tap
  the map acts on is the map's alone: the click the browser sends after it, landing on anything but the map (the
  panel the tap opened), is dropped; a new press ends that, and `GHOST_CLICK_MS` 700 and 12 px bound it (R335,
  ADR-1233).
- **Map modes** (`MAP_MODES`, `src/shared/mapModes.ts`; palette swaps, each with its legend, headed "Map key · Political" on a
  desk and with the mode's name alone where it folds, R475 [ADR-1398]): political,
  alliances, puppets (lightened `PUPPET_LIGHTEN`), terrain (its legend each land class the map has a cell of, in the colour
  it is printed in: `Hud.grounds`, R493 [ADR-1399]), wars, diplomacy, income, revolts (unrest),
  sea control (`SEA_HOLDERS_SHOWN` 8 in the legend), air control (held at `AIR_HELD`, contested striped),
  fallout. Land of no side (in no alliance or bloc, at peace, neutral), and all land under the air's zones, is the map's
  bare paper (`PAPER_LAND`, ROADMAP R473, ADR-1396).
- **Nation panel** (`src/ui/NationPanel.tsx`): opens on a map click, figures from `nationStats` at most
  every `STATS_INTERVAL_MS` (1 s). The nation's name heads it in capitals, on one line whatever its length (the longer the smaller,
  R475 [ADR-1398]). Take or Release control. *Overview:* traits (each its description on hover), heroes or commanders (`Commanders.tsx`: what each is worth, on his way, a prisoner; a click opens his formation and the map follows him), land and its share, army,
  warheads and nuclear restraint, air war, efficiency, alliance, overlord, puppets, guarantees, enemies.
  *Economy:* income, expenses, balance, gold, manpower, bankruptcy, the month in parts, research. *Actions*
  for the played nation; *God* with God Mode on. A nation chip opens the nation menu.
- **Nation menu** (right-click; `src/ui/NationMenu.tsx`): the two nations' standing, Go to country, Take
  or Release control, war, peace, alliance; God's items with God Mode on. On a touch screen (an iPad with a
  trackpad too) with a nation played, a tap on another nation's ground that gives no order opens it in the
  panel's place, Country details first (ADR-1264); not with God Mode on. A refusal shows
  `MENU_ANSWER_MS` (3 s) in the menu, `MENU_NOTICE_MS` (5 s) after.
- **Formation panel** (`src/ui/FormationPanel.tsx`): name, kind, nation, men against full strength, org,
  supply, fuel, health (heroes), the commander who leads it or is on his way to it, and for the nation played whom to call to it and whom to let go
  (`sendCommander`; one called stays), status (retreat with its hours), elements, the latest order news, a
  carrier's wings; "To its fight" flies to its battle (`battleView.ts`, as close as `T3_MAX_M` that holds
  both sides; a fleet to its sea battle). It follows its formation and closes when it is gone or on a
  load.
- **Ranking** (`src/ui/StatsRanking.tsx`): the top `ROWS` (15) of a list, flag and bar: now (land, army,
  income, treasury, manpower, wars, puppets, aircraft, warheads) or lifetime (age, wars, revolts, the dead
  marked †); hidden while the editor is open; Charts opens the statistics chart. As wide as its longest row, 15 to 20 rem, and
  beside the clock no wider than the room there; on a desk its foot is above the map key (`--key-h`, `--key-foot`), its rows
  scrolled (R494 [ADR-1399]). Its land is land held, km²
  by the cells' controller (`heldAreas`, R78e); shares and the sweep count land owned (ADR-52). A nuclear
  strike's row names the nearest city of the struck land's holder within 12 cells, else the nearest of any.
- **War banners** (`src/ui/WarBanners.tsx`): at most `MAX_BANNERS` (6, `PHONE_BANNERS` 2 on a phone) and
  "+N": the sides' leaders and allies ("& 2", R162), the score in the colour of who is ahead (R471 [ADR-1395]),
  swords lit while it has a battle; a click on a side's name selects its leader and flies to its part of the war (`warPlace`, R277 [ADR-1210]: its largest battle, else its front line where the
  most men stand, else its capital); one elsewhere selects the attackers' leader and flies to the war's battle, else its
  front (up to `BATTLE_VIEW_MAX_M` 250 m/px). The row (`heldRow`): the played nation's wars, then those fought
  in ten days, by size; a place taken is held `HOLD_TICKS` (20 days, R132), but a war gone quiet yields to a fought
  one (R148), and one with no battle for `STILL_TICKS` (3 days) to one in battle now behind "+N" (R161). A desk's
  closed row stands on the bar's centre when its banners fit there, else in the middle of the band free beside it
  (R202); the side is chosen when the band or the number of banners changes and held until then, a row that outgrows
  the centre giving a banner behind "+N" (`rowStand`, ADR-1142).
  A world of few nations (`FEW_REALMS`, 3 realms or fewer) with no war shows, in the row's place, "At peace" and why
  (`peaceWhy`, ADR-1145: each realm's reason by the strategic AI's terms at its most restless; "for now" when one may
  yet declare, or when what holds one today ends before then: a lift on its way, a truce with a rival it would fight,
  R219, ADR-1148); a tap opens each realm's reason (R216). History tells it too (`PeaceHeld`, R222, ADR-1149): "The world
  is at peace:" and the line's reason, on the strategic AI's day when it is given and is not the one last told since the
  world's last war.
  A phone's closed row too short for its banners (`sizeRow`): the long names give way to their first word, the
  longest first; then the banners drop their "& n", those with a long name first; only then do names go down to their
  first five letters, never under (ADR-1144 (b), the user's choice; ADR-1136's floor).
- **Landings bar** (`src/ui/LandingsBar.tsx`): the player's landings, a row each, top middle; it gives way to the
  History, Relations, Settings and Editor panels and a nuclear alert. On a short view (a phone on its side) it
  stands to the right of an open nation panel, never over its head (R60a). On a phone's width it gives way to the
  nation panel and stands under the legend's title; on a phone it gives way while the legend is open, and its
  opened row ends above the war row (R210, R211).
- **Ticker** (`src/ui/Ticker.tsx`, bottom left, newest last, `role="log"`): the `TICKER_ROWS` (5) latest of
  `TICKER_KINDS` within `TICKER_HOURS` (720; a puppet freed among them, `PuppetReleased`, the cause of its "left its
  war" rows, R42d), deaths deduplicated, a peace with its annexation one row
  (`tickerRows`); the tallies (`REPORT_KINDS`: the month's air war, air raids, convoys sunk) only while there is no headline, and folded, or on a phone,
  a carrier's strikes and fleets closing too (R280 [ADR-1212]); the player's order news (refusals, repulsed or distant landings, `ORDER_NEWS_KEPT` 4; beside a
  panel the last two, the sea row then given way, R42b, ADR-754's room; on a phone the last, or the last two in place
  of the newest event, ADR-837; a row whose words hold a figure from its hour, "in about N days", dated as an
  event's row, R59c;
  the formation's panel shows its last as a notice, and a refusal's only while the formation's
  voyage, march (and the cell it is for: a new order taken ends it, R23c), fight and retreat stay as
  when the panel first showed it, and no order of it has been sent since, `staleNotice`, ROADMAP R22f,
  R24c);
  sea battles, carrier strikes, raids and closings, alike rows counted. A click flies to its place
  (`PLACE_VIEW_KM` 1500 across). Nuclear strikes are alerts (§6.4).
- **Sound** (`src/shared/sound.ts`, `src/app/sound.ts`): nine short synthesised cues (nuke, alarm, war, death,
  capital, return, peace, town, air), one a message by that priority, from the worker's news; unlocked
  by the first press; `__warsim.sound` records them. The nuke's blast is a strike's alone; nuclear news with no blast, a
  bomber stopped short and a new nuclear power, has the alarm (R317, ADR-1225 (5)): an air-raid siren winding up, two
  voices a minor third apart rising an octave and swelling, its loudest tenth of a second a third of the blast's (the
  bar: under half). Notes are oscillators or filtered noise (R292a, ADR-1219); an oscillator's pitch is set outright
  before the anchor of its glide (R324: by `setValueAtTime` alone it sounded at 440 Hz up to 2.9 ms); the tests'
  renders of a written sound play it into a context 0.3 s old, as the game's is (`WARM_SECONDS`, R325); every one goes
  through a room's echo (`CUE_WET`), the sounds' channel (`effects`, their volume, R307), the master gain, a compressor,
  the main volume, a limiter, a soft clip (R294) and a bound at the clip's top, 0.9894 (`CLIP_TOP`, R327: the clip is
  oversampled and overshot its own curve when driven 2.5 dB harder than the game plays).
  The main volume (R316, ADR-1225 (6); `volumeGain`, `VOLUME_DB`) is a
  gain after the compressor, which is driven as at the default (50 %) at every volume: −6 dB at 25 %, 0 at 50 %, +1 at
  75 %, +2 at 100 % (the steps: ADR-1226), silent at 0; so the music, the news and a close fight keep the
  default's balance at every volume (a close fight 14 dB over the war's music, within 0.15 dB), where the volume before the
  compressor had the fight 15 dB over it at 25 % and under 11 at 100 %. At 100 % a close fight is bent by the clip as
  little as it was (under 2 % of its samples over the knee). A cue as loud or louder begun less
  than 80 % of its length before holds a cue (`cueSounds`, `held`); each play is detuned up to ±30 cents and up to 15 % quieter;
  the death's and the peace's bells are never detuned (`CUE_DETUNE`, R326: the room answers a pure tone by its pitch,
  and the peace's was 3.6 dB under to 2.4 over itself from play to play).
  At speed (R311, ADR-1225; `paceCue`, seconds of the clock, not the game's): of the soft cues, a town's and the air's, at
  most one sounds in 6 s (`SOFT_GAP`), and the music stays up under them; of the others three with no wait, then one in
  5 s (a bucket: `LOUD_BURST`, `LOUD_EVERY`), the nuclear news (`NUCLEAR_CUES`: the nuke and the alarm) outside it; held
  ones are counted with the cooldown's (`held`). A
  tally's kind (`REPORT_KINDS`) in a message's news asks for no cue; its row new on the ticker does.
  The war that a holder declares on some of its own in the hour in which they rose is told as their rising, on the ticker, by the director and in an alert
  (`roseThen`), and in History as a war on who "had risen against it" (R569 [ADR-1466]).
  An alert of the nation played is called before it is told (R318, ADR-1225's addendum; `callOfAlerts`, `cueOfNews`,
  `paceCall`): a message with an alert's row not told before (a mark of the alerts' own; a world's first message is its
  past, so a load calls for nothing) sounds the call (`CALL_NOTES`), a field telephone's ring cut short: nine strokes
  28 ms apart on two gongs a minor third apart, 0.29 s, as short and as quiet as an interface sound and under the war's
  cue, played as written, on the news's channel. The message's cue is then the alert's own (a war joined: the war's; of
  several alerts' the first of the cues) before another nation's louder news; a strike's blast, the alarm and the bell
  of a nation's end are not put aside for it (`OVER_ALERT`; its own war is before the bell, by the cues' order). The
  cue begins when the call's notes are over; the battles are down once under both, the music from the cue's start. One
  call a message, by a pace of its own (three with no wait, then one in 5 s; none while one rings): a call can sound
  with its cue held and a cue with its call held. None watching, none with the event sounds off; `called` counts them.
  Every cue has half its loudness or more above 300 Hz, where a phone's or a laptop's speaker plays (R310a, ADR-1225): the
  death's bell by its strike note's partials, the capital's drum by its slap, its skin and a held horn, the blast by its crack
  and a roar, the air's engine by its harmonics; at the written pitch the nuke is the loudest there too, as it is over the
  whole range at every play (a play's detune moves a bell against the room's echo, the peace's up to the blast's level there).
  The interface's sounds (R292b, `UI_NOTES`, own channel, "Interface sounds" in the settings): a press of a control, a selection,
  an order sent, a refusal told; of two within 80 ms the louder (`uiSounds`); `uiAsked` and `uiSounded` record them.
  The clock's own (R321a, ADR-1225 (10)): the game paused is two soft notes falling a fourth and the game going on the
  same two rising, whoever paused it (Space, the bar's button, an alert's, a strike's pause, the time-lapse opening); a
  change of the speed is one tick at its level's pitch (`speedPitch`: A4 at the slowest, a level a step up A, D, E and
  G, two octaves up at Max; `uiPitch` records it), none where the level does not change and none as the game opens
  (its state is set, not changed). By key as by button; the pause's and the speed's buttons have that sound alone,
  with no click beside it (`data-own-sound`).
  From a hidden page (a tab behind another; R320, ADR-1225 (9)) no cue, no call and no interface sound is asked for and
  no pace drawn on, as with the sounds off; what came then counts as heard and as told, so the page shown again is
  silent about what it missed and sounds the next new row. A cue begun before the page was hidden rings out.
  The battles in view (R292c, `BATTLE_NOTES`, "Battle sounds"): the view's new shots and air marks on the screen
  (`MapView.onBattle`), panned, 8 a snapshot and 24 a second at most, the heaviest first, louder from 450 to 15 m/px; a rumble
  from the fire at T2 and closer, from the formations in contact at T1, none above 2,000 m/px; nothing paused or hidden.
  Where no shot is heard (over 450 m/px) the formations in view in contact are a far front (R312, ADR-1225 (1); `FAR_NOTES`,
  `farGain`, `farShare`, `farVoiceOf`): distant guns with no crack, a dull thump with a soft start and its roll, a battery's
  two, or a crackle of rifles, low-passed at 1.5 kHz and nine tenths as much again in the room, each panned to one of those
  formations. Up to 1.4 a second of the clock whatever the game's speed, by the square root of those in contact over 30
  (the rumble's law). By how many km the view is across, not by m/px: full up to 3,000 km (a cut of the director is 1,500 to
  2,800), straight down to none at 6,000. Given to the context up to 1.25 s ahead of a snapshot, behind a gate:
  shut by the snapshot that finds the game paused (a pause sends one at once), the page hidden or the view at the guns, at
  once when the sounds or the battles' are turned off, and by itself 1.5 s after the last snapshot (`farVoices`, `farLevel`).
  The room's echo is of unit energy (`normalize` off, R292d); a strike's hits at T3 are silent, its bombs heard once (`airSoundOf`).
  Each gun opens with a crack; a tank gun's, artillery's and ships' shells are heard landing as their tracers land; close fire
  louder; the battles a quarter as loud while a cue plays (`duckBattle`, R294). A tank gun is mostly bass, rifles none (R295);
  rifles thin, quiet and dry, a tank gun rolling and echoing (`BATTLE_WET` by sound, R296); close fire up to 1.6 × since R296.
  No two plays of a battle sound are alike (R315, ADR-1225's addendum; `battlePlay`): a play is by its sound and its number
  among that sound's plays (a count a sound), the same notes for the same two. It has one of the sound's shapes (six of
  rifles: a rattle of five, a machine gun's five, a ragged four, three single shots, two pairs, three and two; four of each
  other: a stick of two to four bombs, one to three bursts of flak, a dogfight's three to five rounds, a gun's roll back
  early or late, a shell's burst sharp, dull or with the earth falling after it, a turret's two guns, a torpedo's column of
  water), dealt as from a bag, each once and never the one before (`battleShape`); within the shape its own gaps, pitches
  and levels; and over all a detune (±200 cents of rifles and flak, 150 of a dogfight, 60 of bombs, 30 of the guns;
  `BATTLE_DETUNE`), up to 15 % of level and its own place in the noise. A shell lands with its tracer in every play; a burst
  of rifles is 0.24 s to its last crack at most (`RIFLES_SECONDS`; the written one 0.32) and a tank gun's notes at most as
  loud as written, so that R295's and R296's bars hold on the plays as on the written sounds (read on sixteen of each, a
  play's level aside) and the close fight stays under the clip's knee at each of the eight places in the plays its tests
  read. `BATTLE_NOTES`, the written sounds, are no longer what is played: a tank gun's, a shell's, a ship's gun's and a
  torpedo's plays are made from them, the others anew to their pattern. The tests of the written sounds (R292c, R295, R296)
  stand as the design's record; R315's read what the game plays.
  Where the scenario's guns fire black powder (`powderSmoke`; ROADMAP R556 [ADR-1456]) a shot has its time's sound (`shotSound`, `POWDER_SOUNDS`): small arms a line's `volley`, two a snapshot at most, or a `charge` where the shooter rides; artillery a `fieldGun`, whose ball, shell or canister is heard as its tracer
  lands (`OLD_FLIGHT`, 0.42 s); a ship a `broadside`. None begins with a crack; each has four shapes or five (`POWDER_MAKERS`), at most 16 notes and 1.2 s. They stand after 1938's eight, whose plays are drawn by their index and so are what they were. The far front there is `FAR_OLD_NOTES`: guns with a longer roll, batteries by four, musketry as one swell.
  The music (R297, ADR-1220; `src/shared/music.ts`, `src/app/music.ts`): three ambient layers made in code, no melody (peace:
  slow chords in D major and stray bells; crisis: a drone, a heartbeat, beating high tones; war: low strings in eighths in D minor
  at 96 bpm, timpani, a snare's roll, brass swells, high strings holding the chords (R306)), each phrase's notes from a hash
  of its number. The crisis's heartbeat and the war's timpani are on one beat (R313, ADR-1225 (8); `MUSIC_BEAT`, 1.25 s, a
  half note of the war's): a phrase of the crisis is ten beats (12.5 s), of the war eight, and the layers begin together.
  The war's phrases vary (R314, ADR-1225's addendum; `warPlan`): each two are four chords of D minor ending on its dominant,
  one of four progressions that begin at home and one of four that begin away by turns, so no pair is the pair before; the
  strings' bar is one of four figures; a phrase is a section (`warSection`: the strings alone over the basses' held D, with
  the timpani, or in full with the brass and the snare; never the strings alone twice running); the timpani strike one of
  four figures of the beats, each stroke on the beat. From tension 0.75 to 1 (`warWeight`) the phrases are fuller, a
  heavier one the lighter one and more: up to three fifths of the phrases with the timpani are played in full (`WAR_FILLED`),
  in full the brass swells on both chords and the snare rolls into every bar, the violas accent the bars, the chords are
  held an octave higher.
  They play together, each at
  its level of the world's tension *t* (`layerLevels`: peace 1 − 1.6 t, crisis 1 − 2.2 |t − ½|, war (t − 0.4) / 0.6, gliding):
  the share of the living nations' land held by nations at war (fought or not), over `TENSION_FULL` (0.6), eased over
  a month of game time (`easeTension`); a new world or a load starts from its own. With a nation played (R298, ADR-1221;
  `playerTension`) the tension is that nation's: at peace half the world's; at war 0.5 + half the world's (R304: the replay's
  wars seldom meet in battle), and with a war of its fought within ten days at least 0.75, up to 1 by the share of its men on
  its land fronts (each front's men summed); a
  change of the nation played starts from the new one's. Played, it eases over seconds of the clock and not over the
  game's month (R319, ADR-1225's addendum; `easePlayed`, `TENSION_SECONDS` 6): the same at every speed and with the game
  paused, when no statistics come, the music told it from its own timer. A statistics message sets what it eases toward
  and moves nothing by itself, nor does the one at which the played nation ends (from there the world's, by the game's
  month). War coming to it in a quiet world has the crisis lead after about 2 s and the war after 7 to 18, by its men on
  its fronts. Its own channel, volume and room, a third as loud while a cue
  plays (not a soft one, R311), to the master by its own (not the sounds' volume, R307); its volume in the settings, full by default (R298), 0 %
  off (R307); nothing scheduled off, at a main volume of 0, hidden or before the
  first press (the title screen's counts where the browser lets it: the game tries its audio as it opens). On a touch
  screen its low part also sounds by its harmonics above 300 Hz, which a phone's speaker gives (R298). The title
  screen plays the peace layer (R321b, `src/app/titleMusic.ts`: a sound with the music alone wired, at the stored main
  and music volumes): at once where the browser lets the page sound, else from a press there that starts no game;
  a start's press sounds nothing on the title, and the music is let go as the game's page opens.

### 9.3 Player control
`src/app/player.ts`; `setPlayer` (saved). The Actions tab's Fronts (R282): a row an enemy with a land front (`playerFronts`,
`nationStats.fronts`: both armies' men about it), its name the camera's way there, and its order (`setFrontOrder`: AI decides, Attack,
Hold, Pull back; §7.3), given while the army's AI is on; the same four in the menu of that enemy (`NationMenu`'s `front`, R285). Taking a nation keeps its AI layers on but nukes (§7.1); the
Actions tab's assist boxes set the mask (`setPlayerAi`).
- **Selection:** a click on a formation of the played nation, Shift to add, the box, Ctrl+A; land
  formations first, never wings; drawn in gold, the camera following it until a pan of more than
  `FOLLOW_SLACK_PX` (5). With formations selected, a left click elsewhere orders a march there
  (`moveFormation`, at sea by transport; the right click is the nation menu); a march
  that meets a fight it was not given in is cancelled; an order keeps the AI off the formation (§7.1).
- **Orders over the sea** (ROADMAP R17c; the rules in §6.2): with land formations selected, the map
  tooltip over land across the sea says the order goes by sea (`overSea`, asked of the worker once a
  cell, selection and tick), and the map marks each landing the order is for (ADR-827, ROADMAP R27b,
  R28b; `seaHint`, `drawLandingMark`, over the markers): a dashed line from the landing's water to its
  land, an arrowhead and a ring there, each over a dark edge; orange for a new landing, green for one
  every division it is for already has. One landing kept: the tooltip says "the landing they already
  have"; two or more (a division aboard and a fresh one, say), "{n} landings, each marked: they will
  not land together" (R39-N1: it was the first selected division's answer alone). With only some of the land formations going by sea, it adds "{n} of the {m} selected go by sea; the rest march" (`SeaHint.part`), the hint taken from the first that goes by sea (R34l). A division aboard its
  landing's transports is asked from its landing's port (`orderFrom`, ROADMAP R33b, R43-N4). A still cursor is asked again as the sim moves on, and at a change of the selection (an empty one clears the mark: R34k1). A mark with no copy on the screen has an arrow at the screen's edge pointing the way (R34k2). On a touch screen a tap that would order the selection over the sea shows the mark and the tooltip ("Tap again to send them") and orders nothing; a second tap on that cell orders; a tap whose order does not go by sea orders at once (ADR-849). The formation panel's status says marching to the port (named) to board
  transports, waiting at it for them or for the rest of its landing, at sea, sailing back to its port, or landed (for a day after a player's order lands;
  `FormationDetail.voyage`). While bound for a landing, a formation whose order lines are shown has
  its sea leg drawn (`drawVoyages`, `Snapshot.voyages`): a dashed line from its port's water, or its
  transports at sea, to the landing's water and the land it lands on, and a ring there; straight,
  not the way the transports sail (their own order line shows that). The panel of the player's land
  formation has an "Escort with warships" box (ROADMAP R17d): ticked by default, kept in the
  browser (`warsim.escort`), and sent with each click's order (`moveFormation.escort`); no escort
  free is the order's news ("unescorted"); a division taken off a landing others keep, "leftLanding"
  (R25b, R27c).
  Over a landing on the ground of a nation outside the player's wars the tooltip says no landing there
  instead (`overSea` answers 2; ROADMAP R21c). A refusal of a selected formation's order opens its
  panel again, with the reason, where the order's click had closed it and no other is open.
- **Actions tab** (`src/ui/ActionsTab.tsx`): force war (breaking a bond in the way), offer peace (taken at
  score ≥ `PEACE_ACCEPT_SCORE` 25 or exhaustion ≥ `PEACE_ACCEPT_EXHAUSTION` 40, `src/shared/peace.ts`), its terms chosen in the worlds of the 1800s (`PeaceTerms.tsx`: each part
  with what it takes of the lead, the sum, and which part they refuse and why; §7.8), there too the footing of the army, War or Peace (`setFooting`, §7.8),
  propose an alliance; the air force: missions (`wingMission`, held `PLAYER_MISSION_HOURS`), rebase, paradrop.
- **Build tab** (`BuildTab`, ROADMAP R53h): production (`queueFormation`) by kind, Infantry, Armour (the land's
  of an armour or motorised symbol), Navy and Air (`buildKind`), each template a tile that builds it with its price
  and days, or why it cannot (no port, no airfield with room, research needed); the training queue below. A kind's
  tiles fit the panel at 390 × 844 and 1280 × 720.

### 9.4 God Mode
God's commands apply at once (`applyNow`), refused like any command (`inRange`, §2.3).
- **Tools** (`src/ui/GodToolbar.tsx`, a row on the bottom bar): revolt (`spawnRevolt`), nation
  (`spawnNation`, size 1–`SPAWN_NATION_MAX` 24), battle (`forceBreakthrough`, two clicks), brush
  (`editPaint`, radius `BRUSH_RADIUS` 5), nuke (`godNuke`), city (`spawnCity`), raze (`removeCity`), set down (`godMove`),
  pancake (`godPancake`), halve (`godHalve`, by its own button, no click of the map).
- **The giant pancake** (ROADMAP R422, ADR-1349; `src/sim/systems/pancake.ts`, `godPancake`): one at a time (`OnePancake`, 35,
  while one is about), nobody's: no war, grievance, taboo or fallout, nothing an AI answers, no draw from the random stream. It
  comes down at the place given and stomps there, then walks by the hour, over land and sea, `PANCAKE_KMH` 10 km, to the cell of
  the most people within `PANCAKE_SEEK_KM` 400 of where it came down (the lowest cell of equals; where nobody lives it stays),
  stomping where it stands each hour: within `PANCAKE_STOMP_KM` 20 each element loses `STOMP_MEN` 0.15 of itself, each cell
  `STOMP_PEOPLE` 0.005 of its people, its industry out of work by `STOMP_DAMAGE` 0.2 at the least. There, or after
  `PANCAKE_WALK_HOURS` 48, it crouches (4 h), leaps (8 h) and comes down flat: within `PANCAKE_KM` 60, `FLOP_MEN` 0.9,
  `FLOP_PEOPLE` 0.2, `FLOP_DAMAGE` 0.9. It lies 48 h, sinks 12 h and is gone. History and the ticker tell its coming
  (`PancakeLanded`) and its going with its toll (`PancakeGone`, the men and the people); `PancakeFlopped` is the page's. Saved
  while one is about (`world.pancake`). On the map (ROADMAP R423, ADR-1350; `src/render/fx/pancake.ts`, the worker's `pancake`
  message each hour it is about): drawn on the overlay from paths, over the units and their fire, at every zoom one size on the
  screen, `PANCAKE_PX` 44 its half (ROADMAP R425, ADR-1352): a round breakfast face on two legs in red sneakers with a fork while it
  stands, moved between the hours over the time an hour took, its legs by the km walked; `DROP_MS` 1,400 of the render clock
  down from the sky when first seen in its first hour; the leap `LEAP_HEIGHT` 4 radii high; flat and sinking, the disc from above.
  The Pancake tool sets it down at the cell clicked and is put away; a second while one is about says why.
- **Halve** (ROADMAP R429, ADR-1356; `src/sim/systems/halving.ts`, `godHalve`): the whole world at once: half of the people
  of every cell, half of every element of every formation (men, ships, aircraft), half of every nation's pool; of an odd
  number the odd one by a bit mixed from its place, the hour and the world's people (`oddBit`), no draw from the random stream.
  Nobody's: no war, grievance or taboo, no nation's casualties. One row, `WorldHalved`, with what went (`packHalvedToll`). The
  Halve tool shows a button of its own; pressed, the page's art plays (`src/render/fx/halving.ts`: a gloved hand that snaps,
  a flash, a ring, dust; `HALVING_MS` 3,600) and the command goes at the snap (`SNAP_MS` 900), at once for reduced motion.
- **Set down** (ROADMAP R289, ADR-1216; `src/sim/godMove.ts`): the played nation's selected formations (the map's selection, up to
  `GOD_MOVE_MAX` 4,096) stand on the land clicked at once, whatever lies between: no port, transports, landing's coast or way by
  land. Each is off its march, its retreat and its fight, out of its landing (`leaveLanding`) and its transports, its player's order
  over, and has come ashore (`FormationLanded`); org and supply are as they were, and its nation's AI has it from that hour as any
  whose order is done. An enemy's cell under them is their nation's, or its owner's, as a beachhead's (§6.2). Refused, nothing
  moved: the sea or off the map (`AtSea`), fleets and wings alone (`NotOfLand`; among divisions they stay), the ground of a nation
  foreign to them (`ForeignLand`, 34: not their bloc's, not at war with them, not beside them in a war; one idle there is sent home
  at the next day's start, §4), no such formation (`NoSuch`); one refused ends no replay (§7.7). The tool waits with none selected and says so; armed, the hover shows
  no order by sea, and Escape disarms it before it clears the selection. One act of the bar's Undo.
- **God tab** (`src/ui/GodTab.tsx`): rename (`renameNation`), traits (`setTraits`, a clashing one
  greyed), gold, colour, income bonus (±10), efficiency
  and its lock, unity, the nation's and the world's AI (`setAi`, `aiEnabled`), nukes (`setNukes`,
  `nukesEnabled`, `grantWarheads`), winner takes all, revolt mode, efficiency mode; force war, ally,
  puppet, leave, annex, donate; peace or to the death in each war; buffs (`BUFF_MAGNITUDE` 0.25 for
  `BUFF_HOURS` 720); revive, kill (two clicks). Placing forces for that nation (`spawnFormation`,
  `spawnFleet` free, `spawnWing`; no heroes).
- **Undo** (ROADMAP R81b, ADR-1034): the last act taken back from the bar's Undo, which names the date it returns to.
  An act is one click of a tool or the God tab, or one dragged stroke of the brush (`hud.command(cmd, 'act' | 'more')`;
  the worker's `cmd` carries the act's id). Before an act's first command the worker copies the state's sections
  (~10 ms on a late world) and packs them into a save's bytes 300 ms later (`PACK_AFTER_MS`, after the act's stats are
  on the page); it holds one, the last act's, kept only if one of the act's commands was carried out. Any other
  command (an order, an edit, a nation taken), a load and a new game drop it. `undo` loads it as a load does: the
  world's hash is the one before the act and the game goes on as if never acted on, a replay of history the act ended
  running again; the bar says "Undone: the world as it was on …" until the next act. Nothing is written to the
  ticker or the history: they are of the world loaded. The map's city names are put back as they stood when the act
  began (R84i, ADR-1066): the page keeps the layer's state at each act (`SimClient.onAct`, `CityLabelLayer.memory`)
  and recalls it on the undo's reply, which names the act (`SimStatus.act`), on the list then and the next one.

### 9.5 Editor
`src/sim/editor.ts`, `src/ui/EditorPanel.tsx`; docked right, under the clock's line where the room beside the clock does not hold it
(R494 [ADR-1399]), the map's key at the top left meanwhile (R469 [ADR-1394]).
- **Paint** (`editPaint`, `editUndo`, `editRedo`): the nation (owner and controller; dead nations and
  Unowned too) or terrain (land classes; the terrain map mode on), by brush (radius up to `MAX_PAINT_R`
  32), line or bucket, masked by terrain or nation; land to land only. Undo is state (`edits`, saved):
  `UNDO_DEPTH` (50) edits and `UNDO_CELLS` (500,000) cells. A terrain change rebuilds the derived
  navigation and supply; the worker resends its layers.
- **Image import** (`src/shared/mapImport.ts`, `src/app/importImage.ts`): an image resampled to the grid,
  terrain by nearest class, nations by nearest living colour within `NATION_MAX_DIST` (40); water and land
  change together, owners cleared, city cells kept; formations stranded move to land within 64 cells
  (scaled), fleets on new land go.
- **Scenario tools** (`src/sim/scenarioEdit.ts`): found a city (name, size 1–5, economy
  `CITY_ECON_PER_SIZE` 20 × size × the mean), raze one (a capital moves), set the capital, add or remove a
  core; warheads, gold, annex. **Forces** (`src/sim/placeForces.ts`): a fleet at sea (`NotAtSea`; it holds
  its station, §6.2), a wing at a base of the nation's land within `EDITOR_WING_CELLS` (4) (`NoAirbase`).
- **Flags** (`src/shared/flagPixels.ts`, `src/ui/FlagEditor.tsx`): `FLAG_W` × `FLAG_H` (36 × 24) pixels,
  saved with the names; pencil, bucket, line, circle and pick, undo 20, eleven presets; with none set, the
  scenario's flag, else one founded from the nation's id and colour (`foundedFlag`).
- **Nation filter** (ROADMAP R53j): while a list of nations is shown (the layer's, the mask's), a box narrows both
  to the names that hold its text, case and accents aside, with "n of N"; a list's chosen nation stays in it, and
  one the text leaves out gives way to the first it keeps.
- **Scenario files** (`src/shared/scenarioFile.ts`, `src/app/scenarioFiles.ts`): gzip of a magic line, a
  JSON header (format `SCENARIO_FORMAT` 1, name, base, size, tick, hash) and the state, without the
  command log, history, statistics or undo; `.warism-scenario`. Loaded from the editor or the title
  screen (any size its map offers), the hash compared. A file lacking a part this version reads is refused,
  with why, but for the parts in `UPGRADABLE_SECTIONS` (`src/shared/stateCheck.ts`; ROADMAP R53i): the worker adds
  them, zeros (`src/sim/core/upgrade.ts`), the hash is compared on the file as written, and the title screen and the
  editor's line say what was added (`nations.traits`: "Made before nation traits: its nations start with none").
  A save is never upgraded.

### 9.6 Statistics and history
- **Statistics** (`src/sim/stats.ts`, last in the tick): monthly a row for each living nation (`stats.km2`:
  land, income, gold, men, casualties; `stats.air`, `stats.nuke`); the chart (`src/ui/StatsChart.tsx`), drawn at the size it
  is shown, its words larger with the interface's size, five dates under it (three where it is under `NARROW` wide, 440 px at 100 %), with
  the day when they are under a month apart (R477, R484 [ADR-1398]),
  draws a series for the top five and the selected nation (`src/shared/statSeries.ts`: land, income, gold,
  men, casualties, aircraft, aircraft lost, warheads, nuclear dead, fallout).
- **History** (`src/sim/history.ts`, `HISTORY_STRIDE` 6 a row; kinds in `src/shared/history.ts`): recorded
  as events are emitted, names resolved by `HISTORY_ROLES` (`src/worker/historyRows.ts`), God's acts and
  towns too. The panel (`src/ui/HistoryPanel.tsx`): the newest hour first, each hour cause first (ADR-865), a row that
  follows one of its hour naming a nation of it marked under it (`followsAbove`, R60e [ADR-922]); the last `SHOWN` (400)
  by kind, nation (living or dead) and years, the tallies (`REPORT_KINDS`) listed with "Reports" ticked or their kind picked (R280); exported as CSV and JSON,
  the tallies always in them. A row with a place (`historyPlace`: a kind of
  `HISTORY_PLACED` with its x and y; an annexation at its target's capital, as the ticker's) is a link to it: the camera
  flies there, PLACE_VIEW_KM across, to the point of the view nearest its middle where the map is clear of the page's
  panels and bars by PLACE_CLEAR_PX (`MapView.showPlaceClear`); with no such point (a phone's view) the panel closes and
  the place is in the middle (R141 [ADR-1121]). A row with no place (a war, a peace, an alliance) is plain text.
- **Borders' record** (`src/sim/borderLog.ts`, R143a [ADR-1123]): at each month's first hour, after its systems
  (`step`), the cells whose owner changed since the last cut become a frame: runs of a row with one old owner each,
  encoded in six varint streams (a run under one of the row above told by its ends and owner against that run). Kept
  backward from the map of now: `ownerAt(t)` undoes the open changes and the later frames. Saved as `borders.log` and
  `borders.open` (the changes since the last cut, for a save in mid-month), absent at the start and loaded when absent;
  hashed; dropped from an exported scenario. Under 7 % of a packed 50-year save (`tools/diag/borderLog.ts`).
- **Time-lapse** (R143b [ADR-1124]): History's "Time-lapse" pauses the game, closes History and opens a rail above
  the bottom bar (on a desk of 1400 px or less the map's key stands over it, R468 [ADR-1393]): play and pause, a slider over the months from the record's start to now, the month on show, close.
  The worker builds it from the record (`src/worker/timeLapse.ts`: the map at the first cut and each step's cells with
  their owner before and after, the open changes the last step; every nation's own colour). The view shows the step's
  map as owner and controller (`MapView.showTimeLapse`, a whole upload a step), no fronts, units, flags, marches or
  nation names, the war banners and the ticker hidden (of now; R153: on a phone the plate stood on the ticker's row); play is LAPSE_STEP_MS (100) a month. Closing puts back the game's map. The
  tooltip and a click name the month's owner (R149; one dead now by its last name, and a click on it picks nothing, R157);
  resuming the game closes it (R158); the plate says where the record begins, "from January 1958" for a
  save made before R143, loaded then (R151); Space plays and pauses it, not the game; Escape closes it, after
  what was opened over it.

---

## 10. Testing & verification

Every check runs the same `src/sim/` as the page. Tools run TypeScript through `tsx`.

### 10.1 The suites
- **Unit** (`npm test`, vitest, `tests/unit/`): dmath's accuracy and determinism, the RNG, the
  hash, each system's rules, every JSON file against its schema, save and load round trips. A 1938
  world after a test file's first is made from its template (`keepWorldTemplates`, the tests'
  setup), and pure runs are loaded from shared checkpoints in `.cache/checkpoints/`
  (`tests/helpers/checkpoint.ts`; `NOTEMPLATES=1` builds every world) [ADR-279]. A worker to two
  threads of the processor; on GitHub vitest's own number [ADR-1405].
- **Ten-year tests** (`npm run test:sweep`, `vitest.sweep.config.ts`, `tests/sweep/`): long runs
  that test correctness, not balance: allies never at war, no bankruptcy in peace, saves across
  years, research, the AI's year. `baselineHash.test.ts` pins the state hash of seed 99 after one
  year; a change of rules moves the pin in its own commit, with the old and new hash in DECISIONS
  [ADR-278]. The historical track's five other seeds (`vitest.seeds.config.ts`), which warn and bar
  nothing, are run by GitHub's nightly alone [ADR-950, ADR-1404].
- **Browser** (`npm run e2e`, Playwright, `tests/e2e/`, against `vite preview` of the build): the
  project `chromium` runs every spec but `*.perf.spec.ts`, which run on the project `perf`
  (`--project=perf --no-deps` alone). The scripted demos are specs: the seamless zoom from the
  world to the men of a battle (`zoomDemo1938.spec.ts`), sea, tank and air battles, an AI nuclear
  strike, the editor's round trip, save and load.
- **The checkers** [ADR-803, ADR-804]: the rules of several systems judged together, every hour
  or day of a run, on many seeds. `tests/helpers/diploInvariants.ts` holds war and peace (`held`,
  `exit`, `realm`, `bond`, `rise`), on the days of a run and on the wars a player or God could
  declare in it; `tests/helpers/worldInvariants.ts` holds the other systems by rule set
  (`RULE_SETS`: economy, navy, air, nukes, bonds, heroes, supply). Unit tests run them on fixed seeds of
  the 1938 and the random world (`diploInvariants*.test.ts`, `worldInvariants*.test.ts`; 1848's in `decades1848.test.ts`), each red
  on a rule patched to break it; `tools/diag/diploInvariants.ts` and `tools/diag/worldInvariants.ts`
  run them on any seed (`--world 1848`, `--size`). A feature that adds rules adds them to a checker.

### 10.2 The test API and the page's options
`window.__warsim` (also `window.__warism`, the same object; `src/app/testApi.ts`) is the surface
for Playwright and the critic, present only in a game: `sim` (the `SimClient`: init, step, command,
hash, save, load, speed, pause, subscribe), `view` (the `MapView`: its `controller`, the
`CameraController`, with `set` and `zoomTo`; null with `?view=0`), `hud`, `autosave`, `player`, `settings` and `sound`.

URL options: `?scenario=1938|1938h|1848|random|toy` (none: the title screen), `?seed=`, `?paused=1` (`0`: running, whatever the last game was left as), `?watch=1`, `?play=TAG` (§9.1), `?view=0`,
`?continue=1`, `?load=scenario`, `?size=`, and the new-game options of §9: `?looping=`, `?aggr=`,
`?traits=`, `?gold=`, `?ce=`, `?diplo=`, `?heroes=`, `?nations=` (the random world).

### 10.3 The gate
`npm run check` (`tools/gate/check.ts`) must be green before every commit. It is sized to what
changed since HEAD [ADR-48, ADR-55]:
- a clean tree the gate has passed, or documents only (Markdown, `docs/`): nothing runs; the tree
  is recorded (`.cache/gate/green.json`). With SPEC.md among the documents, or one of them removed,
  the unit stage runs for the test of what SPEC.md cites alone [ADR-1161]. Code changed and not
  committed whose tree the gate has passed but for the documents is the same: what is left is the
  documents since [ADR-1191];
- code: typecheck (`tsc -b`), lint (`eslint .`), the unit tests whose imports reach a changed file
  (`vitest related`; all of them when something they all stand on changed: the vitest config,
  `tests/helpers/`, `data/`, `public/data/`, `tools/headless/`, `package.json`, the lock file)
  [ADR-280], the build, the e2e specs that changed (all when a helper or the config changed), and,
  when a sim input changed (`SWEEP_INPUTS`), the pin alone. Of the files under those folders two run
  less [ADR-1191]: the replay's timeline (`data/scenarios/1938h/timeline.json`) the unit files that
  read it, by their list (`tools/gate/timelineTests.json`; one that reads it and is not listed fails in
  any run of it, `tests/helpers/timelineGuard.ts`), and `tests/helpers/historyTrack.ts` those that
  import it. `tests/unit/snapshot-perf.test.ts` is run after the others, alone and once.
- The unit tests that read from the disk what no import of theirs reaches (`DISK_TESTS` in `tools/gate/check.ts`:
  the sources of the sim, the worker and the shared code, the lint's rules and fixtures, a test's own figures or
  fixture) join the unit stage whenever anything but a document changed [ADR-1229]; `tests/unit/gate.test.ts` reads
  every unit test for a read of the disk and has each on that list or named with what runs it.
- The test of what SPEC.md cites (`tests/unit/specRefs.test.ts`: every path, name and script exists)
  reads SPEC.md and the working tree from the disk, where no import reaches: it joins the unit stage
  whenever a change can break a line [ADR-1161]: SPEC.md itself, anything that is not a document, a
  document that is gone. It holds SPEC.md against the working tree, a file added to git or not.
- A test red in a run is run again alone: a browser test by itself, a unit or sweep test with those
  before it in its file, a file red as a whole in full [ADR-1402]; red twice fails, unless it is on
  `tools/gate/knownRed.json`: a failure of this machine, not of the code, each with why and its
  BLOCKERS entry. A test leaves the list when it passes here [ADR-297, ADR-779].
- What did not run is red in its run as a failed test is [ADR-1159]: a unit file whose worker was lost
  (out of memory, killed: vitest reports it passed, its tests pending or none), as the file; a browser
  test that did not run (its worker went as it loaded the file: Playwright reports it skipped and ok),
  by its name. A file red as a whole (lost, failed to load, a hook threw) is red unless its run alone
  passes all of it; a run alone that fails with nothing named has passed nothing.
- An error vitest caught outside the tests (a rejection nothing handled, an exception out of a timer)
  is red in its run [ADR-1160]: vitest's JSON report leaves it out, so the gate's own reporter
  (`tools/gate/vitestErrors.ts`) writes it beside the report. It is red as its file is, as a whole,
  and that file's run alone is to be clean; an error vitest names no file for is the run's own red,
  which no run alone clears. A run alone in which the file is red as a whole clears no red of it.

`npm run check:full` runs every stage whatever changed. `npm run check:review` (`tools/gate/review.ts`)
runs every stage on its own, the browser suite in chunks of 20 spec files, a failed test again alone,
and records each step under the code's tree without the documents (`.cache/gate/review.json`), so a
run cut off resumes where it stopped and a commit of documents is proved by it; it is green when
every test red twice is on the known reds [ADR-297].

### 10.4 Long runs
- **Headless** (`npm run sim`, `tools/headless/`): `--scenario toy|1938|1848|random`, `--nations`,
  `--size`, `--seed`, `--years`, `--out` (per-year metrics, `YearMetrics`: hash, cells controlled and
  owned by nation, formations, cells flipped, events by kind, tick ms mean, p95 and max). `--save` writes the final state and `--load` continues from it,
  bit-identically. `--affinity <mask>` pins the run to those CPUs: a tick time for a budget is
  measured so. `--profile` prints the tick by system. `--heroes`: with 1938's heroes, or the commanders of 1805 and 1848 (ADR-1448).
- **Diagnostics** (`npm run diag`, `tools/diag/`): wars and great-power state at chosen years, from
  1938 or a checkpoint; the other diagnostics are run as `npx tsx tools/diag/<name>.ts`.
- **Soak** (`npm run soak`, `tools/soak/`): two twins of one game for `--minutes` (30) of the wall
  at headless speed; one is saved, gzipped and loaded into a fresh sim every `--interval` (5)
  minutes, and the hashes compared after each load, every `--compare` (30) days and at the end
  [ADR-424]. Each day both twins are searched for a NaN or an infinity in a float section of the
  save and a NaN or `undefined` in the history's rows [ADR-425]. It fails on an exception, a desync
  or such a value.
- **Sweep** (`npm run sweep`, `tools/sweep/`, criteria in `tools/sweep/criteria.ts`): 10 seeds × 50
  years by default, `--first <seed>` on seeds no tuning has seen, `--tag`, `--size`, `--heroes on`, `--scenario 1848`;
  `--from <report.json>` judges a written report again; reports in `docs/sweeps/` (`--scratch`:
  `.cache/`). Land is km² of true area, never cells (`src/sim/landArea.ts`) [ADR-52]. Criteria
  [ADR-54]:
  - *Limits, every seed* (`MOVING_MIN`, `ALIVE_MIN`, `ALIVE_MAX`, `WAR_YEARS`): land changing
    controller in the last 5 years ≥ 1 %; 20 to 250 nations alive every year; a war in ≥ 80 % of
    the years.
  - *Dynamism, each in ≥ 80 % of the seeds of runs of ≥ 50 years* (`DYNAMISM_QUORUM`), on realms (a
    nation with no overlord, with its puppets' land): a riser (ends with ≥ 1 % of the land and
    ≥ 1.5 × its land after year 1), a faller (one of the ten largest after year 1 ending with ≤ 2/3
    of its land then), and no break-up (the living nations never more than 1.1 × the most they were
    20 or more years before) [ADR-428].
  - *Nuclear weapons* (`NUKES_USED_SEEDS`, `FALLOUT_MAX_LAND`): used in at least one seed, and on
    no day of any seed fallout on more than 50 % of the land.
  - *Reported, not judged:* the largest nation's share of the land (`MAX_LAND`, 35 %) and of the
    income (`MAX_INCOME`, 40 %) at the end, under or over [ADR-1030]; stasis (the longest run of the
    same five largest by land; ADR-750), new
    nations in the top ten, and the leader's share range.
  - *Save and load on the way* (`tools/sweep/reload.ts`, the soak's checks [ADR-959]): every
    `RELOAD_YEARS` (10) years, the first in year 1 to 10 by the seed, the world is saved gzipped,
    loaded into a fresh sim of another seed and saved again to the same bytes; the loaded twin and the
    world run `TWIN_DAYS` (30) days side by side to one hash, and the run goes on with the loaded
    one. Each year's end the world is searched for a NaN or an infinity. Any break fails the sweep.
  A release needs land moving on every seed; the largest nation's share is reported, not a
  release's condition [ADR-740]. `npm run sweep:quick` (10 × 20 years, report in `.cache/`) is for
  tuning.
- **Bench** (`npm run bench [-- A B BP R G]`, `tools/bench/`): the production build in Chromium on
  the real GPU (ANGLE with `--enable-gpu --ignore-gpu-blocklist`; without them SwiftShader). Pages
  `bench.html?b=A` (map), `B` and `BP` (proxies), `P` (precision, run by an e2e spec), `R` (the
  province raster). `G` is the game itself, judged against the frame budgets of §1 on this
  machine's GPU (`tools/bench/game.ts`); it exits 1 when a judged budget is missed. `--software` runs
  it on the software rasteriser too, reported and never judged (ADR-1076, the user's decision: not run
  unless asked for; its last figures and pictures are kept). `--gpu-only` (ADR-959) is the default and
  is still taken. Results and screenshots go to `docs/bench/`.

### 10.5 The nightly run
`.github/workflows/nightly.yml`, every night on `main` (no GPU, so no e2e or bench): typecheck, lint,
the whole unit suite (`tools/ci/unit.ts`: red twice fails, except a test on `tools/ci/runnerRed.json`,
a time budget of the development PC, or on the known reds, shown as warnings), build, the ten-year
tests, a 30-minute soak, both checkers on four new seeds each (seeds from the run's number; the 1938
and random worlds, random diplomacy, heroes), and a 4 × 20-year sweep; on Sundays the 10 × 50-year
sweep. Its reports are kept 30 days.

### 10.6 The critic and the release
A batch of ROADMAP ends with the critic (`.claude/agents/critic.md`, `CRITIC_PROMPT.md`): an
independent agent that plays the built game, judges it by the goals, scores each dimension and
writes `critic/CRITIC_REPORT.md` and `.json`; each blocking issue becomes a ROADMAP item. On a full
report with no blocking issue: `npm run check:review`, the sweep on unseen seeds (with the soak's
checks on the way; the soak of its own runs nightly), and `npm run bench -- G --gpu-only`; then a
CHANGELOG entry and the tag `release-<YYYY-MM-DD>` [ADR-804, ADR-805, ADR-820, ADR-959].
