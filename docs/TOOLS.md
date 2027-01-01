# Diagnostic tools

By hand, for the items that need them (moved out of CLAUDE.md, ADR-918). The everyday commands are in CLAUDE.md.

- `npx tsx tools/diag/replayCritic.ts [--at head|report|<commit>] [--new K] [--jobs P]`: the last critic run's
  headless jobs again, compared with its outputs; `--new K` runs each family on K new seeds (ADR-851).
- `npx tsx tools/diag/landingFuzz.ts [--seeds N] [--first S] [--jobs P]`: the landing checker on N fresh seeds × the
  critic's six shapes (default 50, 300 runs, ~30 min at 3 jobs); by hand only, not a step of the loop (ADR-916).
- `npx tsx tools/diag/seaBattles.ts <seed> [scenario|random] [--years N]`: each sea battle with its place, sides,
  ships and a camera (40 to 400 m/px; a battle whose fleets 400 m/px cannot hold, at the nearest two of opposite sides
  at the scale they need, R84j); `tools/diag/seaBattlesLook.ts <its json>` (a preview on 4173) checks each is drawn (ADR-852),
  in the order of their first hours; one listed with no fleet is told "no fleet to see", not failed (R59e).
  Its `sinkings` are ships sunk from the air in an hour with no sea battle, `by` the nation of the carrier whose wings
  sank them, not the nation that lost them (R78c).
- `npx tsx tools/diag/usaWars.ts <seed> [years=25]`: the United States in plain 1938, the wars it declared or was
  declared on, its days at war, its gold every five years, and the world's wars at each year's start (R373).
- `npx tsx tools/diag/offerTruth.ts <seed> [days=365] [every=24]`: every land formation the panel shows a fight for,
  by what the panel does: offered (and whether its battle opens), or why not: no battle, no one in the fight on a side,
  no loss in the hour (R364, R366, ADR-1304).
- `npx tsx tools/diag/landingRows.ts [grid|far|page|all]`: the landings bar's rows against the divisions' panels and
  their order news, hour by hour, on the critic's landing cases (ADR-856, ADR-879).
- `npx tsx tools/diag/borderLog.ts --seed 99 --years 50`: the borders' record (R143a, ADR-1123): each 1 January's map
  against the record's, the record's share of the packed save (bar 7 %), the time of a month's cut.
- `npx tsx tools/diag/diploInvariants.ts <seed> [scenario|random] [days] [probe days] [per kind] [--heroes] [--world 1848|1805|random] [--size S|M|L|XL] [--war PRE:FRA:10] [--peaces] [--battles]`: the
  rules of war and peace on one run, as `tests/unit/diploInvariants*.test.ts` check them (ADR-803), `--war` with one made by hand in it (R539); `tools/diag/worldInvariants.ts` those of the
  other systems. Thirty years of 1848 take five minutes at S or M (R523), ten of 1805 four at XL with five at once. In these and the two tools below, 1848 and 1805 have the sizes of the map of Europe, S to XL
  (without `--size` their own, XL), and 1848 `GS`, `GM`, `GL` for the globe its first games were on (R532, ADR-1422).
- `npx tsx tools/diag/risings.ts <first seed> [last] [years = 2] [S|M|L|XL] [--world 1848|1805]`: the revolutions of 1848, or what hung by a thread from 1806 to 1813 (R536), on each seed, with the rules they keep checked on
  each day (`tests/helpers/risingInvariants.ts`): what came and when, how each ended, who is alive and what land Austria has; an exit of 1 on a rule broken
  (R521, ADR-1411; about 1.5 min a seed to 1860 at S).
- `npx tsx tools/diag/warList.ts --seeds 1,2 [--years 10] [--world 1848|1805] [--size XL] [--lines] [--lands] [--json <file>]`: the wars of each seed (a line a war with `--lines`: who, how long, the
  men of each side and the share lost, the battles, how it ended and what land went), then the sums: wars a decade, the most land a state gave up by its peaces of five years, who was bound or
  ended, how many were begun on a state in a war already, of the battles how many were won, how long the middle one was, the men in it and what each side lost, and of the sieges how many
  fell, were raised or ended with a peace, and in how many days (R526 to R528, ADR-1416 to ADR-1418; the JSON has each battle and siege; about 75 s a seed of ten years at L with five at once).
  With `--lands` the land of the first eight realms, a state with its vassals, on each 1 January (R535). With `--lines` each step of the states that unite has a line of its own too: a friend's word, a keeper beaten, a state that joins, the price, the name (R529, ADR-1419; `unions` of the JSON).
- `npx tsx tools/diag/trackFronts.ts [seed] [from] [to] [out.json]`: 1938h's `occupy` and `transfer` stages in the
  dates (1942 to mid-1945 by default) and each side's land formations within 120 km of the land each gives, fixed at
  its window's opening (R66d): men near and engaged at the stage's hour, the cohort's losses in the window, both sides
  engaged through it (`tests/helpers/trackFronts.ts`; R66a, ~5 min; 1945-53 ~12 min).
- `npx tsx tools/diag/afterTrack.ts [seed] [years = 20] [out.json]`: the world after 1938h's track ends: its
  alliances, great and nuclear powers, then every war declared, those between great powers and between blocs, the
  leaders' men and disbandings monthly for five years. Saves the world at the track's end to
  `.cache/afterTrack_<seed>.sav.gz` and loads it from there after (R67a; ~10 min the first time). The save is keyed by the seed alone: delete it after a
  change of the timeline or the rules, or it measures the old end (R80j).
- `WATCH=TUR,CUB npx tsx tools/diag/afterTrackWhy.ts [seed = 1] [years = 20]`: from `afterTrack.ts`'s saved world, each
  member that leaves a bloc of the track's end (living, its alliance, who holds its capital, its wars) and each war
  with the blocs' leaders on opposite sides; `WATCH` prints each change of those nations' wars with each side's men
  (R80j).
- `[FRESH=1] npx tsx tools/diag/heldAtEnd.ts [seed]`: the land held at peace on the track's end hour (`held`), each
  pair's cells by province (a cell off the province map by its lon/lat) and the last `occupy` that named them. Seed
  1938 from the end year's built start; `FRESH=1` steps it from 1938 (after a timeline change; a stale start is
  refused). ~25 min a seed from 1938 (R80l).
- `npx tsx tools/diag/callWhy.ts <seed> <day> <attacker> <target> <who>`: from the same save, the hour before a
  declaration: `who`'s alliance and the blocs, truces, wars, guarantees, overlords, and `callSides`' sides; that
  hour's world kept in `.cache/callWhy_<seed>_<day>.sav.gz` (R80j).
- `npx tsx tools/diag/lookFps.ts <seed> <save.bin> [out.json]` (after `npm run build` and `npx vite preview --port
  5354 --host 127.0.0.1`; `BASE` for another port): a save at Max, at 3,000 to 30 m/px, three pairs of the two looks:
  the view's draws a second, then a draw forced on every frame (frames a second, gaps, the draw's time). The camera
  on the busiest fight before each (R53m); `FIXED=1`: picked once at load and left there, as the critic's probe
  (ROADMAP R81h).
- `npx tsx tools/diag/wingMark.ts <seed> [out dir]` (after `npm run build` and `npx vite preview --port 5355 --host
  127.0.0.1`): the critic's `w_wing` as a tool: Germany played, at war with Poland, its farthest fighter group sent
  to strike near Warsaw and followed; at ×1 at 3,000 and 250 m/px and ×5 at 3,000 m/px, 8 s each, the followed
  wing's mark against the nearest German sortie drawn, median and p90 (ROADMAP R81g).
- `npx tsx tools/diag/battleTags.ts [seeds = 39915] [m/px = 250] [out dir]` (after `npm run build` and `npx vite
  preview --port 5355 --host 127.0.0.1`): the critic's `c_battle` case (Germany on Poland, the first engaged German
  armour and infantry) at a zoom: the tags, the pairs overlapping, the formations in view and those left unplaced, the
  engaged ones unnamed, and the engaged formations' elements under a tag (ROADMAP R81f).
- `npx tsx tools/diag/flagPairs.ts [seed = 39915] [days = 5] [seeds = 39915,7019] [bar = 0.3] [out dir]` (after
  `npm run build` and `npx vite preview --port 5355 --host 127.0.0.1`): Germany's and Poland's label flags read from the
  overlay as drawn at 250 m/px, the share of pixels differing by over 60, the flag's edge against the tag's ground, the
  two tags' shots; then the flags of every pair at war in year 1 on `seeds`, those under the bar listed (ROADMAP R81d).
- `npx tsx tools/diag/burstMark.ts <seed> <save.bin> [out dir]` (after `npm run build` and `npx vite preview --port
  5355 --host 127.0.0.1`): a save run at Max to its first burst, then Speed ×1; the burst's effect drawn alone at 937
  and 3,000 m/px at 1-10.3 s, its extent, and shots (ROADMAP R81c).
- `npx tsx tools/diag/undoBars.ts <seed> <save.bin> [N = 20] [K = 2000]` (after `npm run build` and `npx vite preview
  --port 5355 --host 127.0.0.1`): ROADMAP R81b's undo bars on the GPU on a loaded world: a God act's command to its
  stats drawn with the undo's copy and without, the page's longest frame meanwhile, Undo to the loaded world drawn, and
  the tick with an undo held and with none (ADR-1032, ADR-1034).
- `npx tsx tools/diag/farConquests.ts <year|0> <after seed,...> [days = 730] [km = 500]`: a free game from a year of the
  replay (its built start; 0: plain 1938): capitals taken, once a pair, those far (no land of the taker's realm within
  `km` at the start), each in the taker's own war or joined (by which pact, on which side); the first 30 days'
  declarations; means per 100 nations alive (R81a, ADR-1033; ~2 min a seed for two years).
- `npx tsx tools/diag/chartBlues.ts <save.bin> <out dir> [tag = FRA]` (dev server, `BASE`): a save in the page, the
  Charts on owned land with the nation selected; the two land names, each line's colour, its nearest line's ΔE, dashed
  or not; shots (R82h, ADR-1043).
- `npx tsx tools/diag/nukeIntercepts.ts <seed> [years = 22]`: plain 1938's AI launches: missile or bomber, launcher,
  the target's holder, the launcher's air superiority over it, the interception chance in its last hour, burst or
  stopped; the stops against their expected sum (R82g; ~25 min a seed).
- `npx tsx tools/diag/pileSides.ts <day> <seed>... [--all]`: plain 1938 hour by hour to `day`; each declaration in its
  hour with its sides by nations and by realm (a puppet with its overlord), why each member is there, and the
  declarer's utility terms; `--all` every declaration, else those born over 4:1; `--off` the AI as before R82f; a
  JSON line of totals (born over 4:1 by nations and by realm, wars at `day`) (R82f, ADR-1042; ~10 min a seed).
- `npx tsx tools/diag/fewNationWars.ts <N> <S0> [K] [Y]`: random worlds of N nations on K seeds, the day of each one's
  first war over Y years (R60d; ~25 s a seed at N = 3).
- `npm run saves [-- <out> [last year]]`: 1938h's world on 1 January of each year of the track, gzipped, with
  `years.json` (format, seed, each year's tick and hash), for a start from a year (R68a, ADR-983); the Pages workflow
  builds them into `dist`; locally into `public/data/scenarios/1938h/start/` (gitignored). ~7 min, ~1 MB a year.
- `npx tsx tools/diag/warOpening.ts <out.json> [--years N] [--force GER,POL] [--neighbours] [--no-massing]
  [--mass-days N] [--mass-second S] <seed> [...]`: each war
  that begins in a run of the 1938 world, its first month: the two sides' land the other holds by day, the
  formations ordered over the front, the leaders' men within 300 km of their border as it begins (ROADMAP R97a);
  whether it was prepared, and what became of each massing (R97b). `--no-massing`: the wars declared as before R97b. `--no-answer`: the target of a massing does nothing, as before R103. `--lift-far`: after a target across the sea refused for want of a lift, the next across the sea asked its own, as before R147.
- `npx tsx tools/diag/frontArrivals.ts <seed> <ATT,DEF> [days] [THIRD] [--invaded W]`: a war declared by hand on the first day:
  by day, each of the two armies' share at their front, at another front, on the march and standing far from every
  front, and the land each holds of the other's (ROADMAP R98a). `--invaded W` (and `warOpening.ts`'s): W for the
  operational AI's `INVADED_WEIGHT` (1: as before R98c).
- `npx tsx tools/diag/pragueFall.ts <seed> [days] [--no-massing] [--invaded W]`: Germany's war on Czechoslovakia by
  God Mode on the first day: who holds Prague every ten days, Germany's men and their share at that front, the land
  each holds of the other's, Germany's enemies (ROADMAP R102).
- `npx tsx tools/diag/replayProof.ts [rev = the working tree] [--before rev|none] [--seeds 1938,1,3,5] [--parallel 12]
  [--all]`: the replay's fronts, armies and hunger from 1938 to 1946 beside the last release's (`docs/replayProof.json`)
  and the commit before's (for a group, `--before` the commit before the group); a figure a tenth worse on two seeds or more is a RED line,
  with `(within the spread)` where the seeds' own spread can make it; exit 1 with any. A code's runs are kept in
  `.cache/replayProof/` by the hash of its bundle. `--release <tag> [rev]` makes the release's file again. 2.2 min a
  code (R263, ADR-1193).
- `npx tsx tools/diag/musicTension.ts [1938h|1938|random] [seed] [years] [out.svg] [player]`: the music's tension (R297, ADR-1220) by day
  as the game hears it (the land of nations at war, eased over a month): each year's mean, least and most, the land in a
  war fought within ten days beside it, and an SVG of it and each layer's level. The replay by default (54 years, ~20 min); random: 60 nations.
  `player` (R298, ADR-1221): a 1938 tag, an id or `first`; the tension heard playing it, the world's beside it (dashed).
- `npm run bench -- G --music`: the game's frame budgets with the music on and playing through every stage (R297); without
  `--music` the bench turns it off (on by default in the game since R298).
- `npx tsx tools/musicPage/build.ts [out.html]`: the music page (R309), one HTML file to listen to the music away from the
  game: each layer alone, the three mixed by a tension lever, the news's cues with the music ducked under them, the main
  and music volumes at the game's defaults. The game's own code bundled (`page.ts`), stamped with its commit; written to
  `.cache/musicPage/index.html`. The user's copy is a private artifact ("Warism music"): rebuild and republish it when the
  music changes.
- `npx tsx tools/diag/frontStances.ts <days> <pre> <heroes 0|1> <TAG:ENEMY:seed>...`: the played nation's front orders
  (R330): one world per order (Auto, Hold, Attack), the land changed hands at that front alone, the whole nation's, the
  marches onto the enemy's cells, both armies' men at the front at the order and at the end, the whole army, the gained
  cells no formation stood in, and an ally's share.
- `npx tsx tools/diag/inventions.ts [first seed] [last seed] [years = 30] [S|M|L|XL = S] [--purse] [--json <file>]`: games of the world of
  1848 and who has which invention of the century when (R559, ADR-1460): by state the first, the middle and the last game's year, and in how
  many it had it at all; `--purse`: a month's income and the men under arms in 1850, 1858, 1866 and 1874, which the prices of
  `data/tech/century.json` stand on. A game of thirty years takes about a minute at S and two at XL.
