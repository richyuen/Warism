# DATA SOURCES

Every data, art and font source used by Warism, with its license. Status:
**in use** (shipped or used by a build step), **planned** (chosen, not yet
downloaded), **rejected** (evaluated and not used, with the reason).
`reference/` (private AoC material) is never a data source and is never shipped.

## Geography & map data

| Source | What | License | Status | Notes |
|---|---|---|---|---|
| Natural Earth 10m `land`, `admin_0_countries`, `admin_1_states_provinces`, `populated_places`, `geography_marine_polys` (naturalearthdata.com, GeoJSON from github.com/nvkelso/natural-earth-vector tag **v5.1.2**) | coastlines, modern country/province polygons for 1938 assignment, city names, sea names | Public domain | in use (`npm run data`, PLAN 0.18): land → `public/data/earth/landmask-16384x8192.bits.wsz`; admin-1 → `admin1-geometry.wsz` + `admin1-meta.json.wsz` (PLAN 0.19), and their raster at the three map sizes, `provinces-<w>x<h>.u16.wsz` (ROADMAP R510); populated places → `data/scenarios/1938/cities.json` (PLAN 1.5); marine polygons → `data/maps/earth/seas.json`, the seeds and names of the sea zones (PLAN 4.1a) | URLs + sha256 pinned in `tools/data/sources.json`, also in `public/data/earth/manifest.json` |
| NOAA NCEI ETOPO 2022 v1, 60 arc-second surface elevation GeoTIFF (ncei.noaa.gov) | elevation/bathymetry → terrain classes, relief shading | Public domain (US Government work) | in use: `public/data/earth/elev-{2048x1024,1024x512,512x256}.i16d.wsz` (ADR-13) | sha256 pinned; 4096×2048 level kept locally in `.cache/data/derived/` |
| The map of Europe (`public/data/europe/`, `data/maps/europe/`) | a window of the globe's files above at cells of its own (`tools/data/window.ts`): coast, provinces, heights, ground, seas | Natural Earth and ETOPO as above, public domain; the cut and what is made finer between the globe's cells our own work | in use (`npm run data -- --windows`, ROADMAP R531, ADR-1422) | no download: made from the files that ship |
| Natural Earth I with land cover, large size (`NE1_HR_LC`, naturalearthdata.com v2.0.0, naciscdn.org) | land-cover colour → biome classes (PLAN 1.2) | Public domain (Natural Earth) | in use (build step only; extracted TIFF stays in `.cache/`) | sha256 pinned in `tools/data/sources.json`; only derived terrain classes ship |
| Natural Earth 10m `lakes` (GeoJSON, nvkelso/natural-earth-vector v5.1.2) | natural lakes cut from the land mask | Public domain | in use (`npm run data`) | scalerank ≤ 7, reservoirs excluded |
| Natural Earth 10m `geography_regions_polys` (same tag) | wetland + delta polygons → marsh | Public domain | in use (`npm run data`) | |
| Wetland outlines (`tools/data/wetlands.json`) | 10 major wetlands missing from NE | Our own work | in use | coarse outlines from public geographic knowledge |
| Straits list (`data/maps/earth/straits.json`) | 24 walkable crossings | Our own work | in use | shore points from public geography |
| Ports list (`data/scenarios/1938/ports.json`) | 87 naval bases of 1938 and 18 ports by hand, with the rule for the cities' ports (PLAN 4.1c) | Our own work | in use | places from public geography; which bases, and their levels, are our own reading of the navies of 1938 |
| Passages list (`data/maps/earth/passages.json`) | 7 ways a ship passes that the cell grid closes: straits and canals (PLAN 4.1b) | Our own work | in use | end points from public geography |
| 1938 economy calibration (`data/scenarios/1938/economy.json`) | GDP and GDP per head per country, 1938 | Our own rounded summary of public long-run economic history (Maddison-style estimates; facts, not copied tables) | in use (PLAN 1.9) | values approximate; pre-war states split over modern units by rough shares |
| City rules (`data/scenarios/1938/city-rules.json`) | 1938 renames, exclusions, forced includes for NE populated places | Our own work | in use (PLAN 1.5) | `cities.json` is generated from NE populated places (public domain) by `npm run data` |
| The historical track's timeline (`data/scenarios/1938h/timeline.json`) | the events of 1938 on (dates, sides, borders as lon/lat rings) and the reference maps they are measured against | Our own work | in use (ROADMAP R62f-g, ADR-928-931) | our own summary of public historical knowledge; admin codes of the Natural Earth admin-1 layer already in use |
| The historical track's nations (`data/scenarios/1938h/nations.json`) | the nations born 1939–1949 (Slovakia to Vietnam): names, capitals, governments | Our own work | in use (ROADMAP R62a, ADR-919) | from public historical knowledge; colours our own |
| 1938 ownership (`data/scenarios/1938/ownership.json`, `nations.json`) | admin-0/1 → 1938 owner, 25 interwar border polygons, occupation | Our own work | in use (PLAN 1.3) | drawn from public historical knowledge (ADR-8, ADR-16); approximate inside modern admin-1 units |
| Europe in 1848 (`data/scenarios/1848/*.json`, `data/units/land1848.json`, `sea1848.json`, their templates) | its states and peoples, borders, towns, armies, fleets, incomes, bonds, risings, rules of war and the states that may unite, with their flags (`flags.json`) | Our own work | in use (ROADMAP Batches 90 and 91, ADR-1409 to ADR-1419) | our own summary of public historical knowledge, on the Natural Earth provinces and towns already in use |
| The fortress towns of 1848 (`data/scenarios/1848/fortresses.json`) | which 116 towns were fortresses then; the days each holds out and its garrison are the game's own figures | Our own work; the fact that a place was a fortress from the pages the file names in `sources` (the Statesman's Year-Book of 1871 and the Encyclopædia Britannica of 1911 on Wikisource, public domain; articles of Wikipedia, CC BY-SA 4.0, read for that fact alone, no text taken) | in use (ROADMAP R528, ADR-1418) | of 17 the page tells of the works before 1848 and after, with no date between, and that they stood then is our inference: Acre, Bayonne, Brest, Cádiz, Cherbourg, Corfu, Danzig, Den Helder, Erzurum, Genoa, Melilla, Nish, Perpignan, Rustchuk, Scutari, Shumla, Vidin. Left out: Viborg and Constantinople, with no page that says it |
| Europe in 1805 (`data/scenarios/1805/*.json`) | its states and peoples, borders, towns, armies, fleets, incomes, bonds and rules of war, with their flags (`flags.json`) | Our own work | in use (ROADMAP Batch 93, ADR-1424, ADR-1425) | our own summary of public historical knowledge, on the Natural Earth provinces and towns already in use; each row of the table it is measured against (`tests/fixtures/states1805.json`) says where its area and its army are from: a page read for that figure alone, no text taken (articles of the German and English Wikipedia, CC BY-SA 4.0: `wiki …`), 1848's table or today's area of the same land (`as in 1848`, `today`), or our own estimate (`about`) |
| The fortress towns of 1805 (`data/scenarios/1805/fortresses.json`) | which 107 towns were fortresses then; the days each holds out and its garrison are the game's own figures | Our own work; the fact that a place was a fortress from the pages the file names in `sources` (the Encyclopædia Britannica of 1911 on Wikisource, public domain; articles of the English, German, French and Italian Wikipedia, CC BY-SA 4.0, read for that fact alone, no text taken) | in use (ROADMAP R535, ADR-1424) | where the page tells of the works before and after 1805 and gives no date between, that they stood then is our inference |
| The wars and risings of 1806 to 1813 (`data/scenarios/1805/risings.json`; `toll`, `muster`, `recruits`, `vassals.fall` and the spoils of 1813 in `warfare.json`; `sea` in `fortresses.json`) | when each came, who was beside it and with how many, how long it went on, what the march on Russia cost, who had what of France in 1815, and how Cádiz and Gibraltar lie and stood their sieges | Our own work; the facts from pages read for them alone, no text taken: articles of the English Wikipedia (CC BY-SA 4.0): War of the Fourth Coalition, Peninsular War, War of the Fifth Coalition, Tyrolean Rebellion, French invasion of Russia, War of the Sixth Coalition, German campaign of 1813, Truce of Pläswitz, Triumvirate of 1813, Treaty of Valençay, Treaty of Paris (1814), Congress of Vienna, Siege of Cádiz, Great Siege of Gibraltar, Cádiz, British Army during the French Revolutionary and Napoleonic Wars, Recruitment in the British Army; and of the Encyclopædia Britannica of 1911 on Wikisource (public domain): Gibraltar | in use (ROADMAP R536, ADR-1427 to ADR-1429) | the armies of August 1813 and what the Congress gave to whom are by a summary of the page, not word for word. Our own estimates: each chance, what each rising `raises`, the rates `toll` (from about 250,000 men lost beside battle between 24 June and mid-December 1812), `muster` (from the 49,000 at the Berezina to about 400,000 the August after) and `recruits` (no page gives recruits a year). No toll for Spain: no page read gives France's losses there. That no guns could reach Cádiz or Gibraltar is our reading of their sieges |
| CShapes 2.0 | historical state borders | CC BY-NC-SA 4.0 | rejected | non-commercial clause (ADR-8) |
| aourednik/historical-basemaps | historical world borders | GPL-3.0 | rejected | copyleft would spread to project data (ADR-8) |

## Game data

| Source | What | License | Status | Notes |
|---|---|---|---|---|
| Our own work | `data/terrain.json`, `data/units/*`, `data/tech/*`, `data/traits/*`, `data/buildings/*`, `data/maps/*/map.json`, `data/scenarios/*/scenario.json` (PLAN 1.1) | project license | in use | first-pass values from general military-history knowledge; no AoC data (ADR-14) |
| Our own work | heroes (PLAN 7.184): `data/units/heroes.json`, `data/templates/heroes.json`, `data/scenarios/1938/heroes.json` | project license | in use | names of real ships and tank designs of 1938–45 (public facts; the T-42's row from its Wikipedia article, the P.100 "Ercole" a hypothetical design, the user's choice); every figure our own. Their pictures (ROADMAP R288, `src/render/units/heroArt.ts`) are our own drawings in code from the vehicles' well-known outlines (turret layouts, funnels, hull forms: public facts), nothing traced or copied from an image |

## Art

| Source | What | License | Status | Notes |
|---|---|---|---|---|
| Flags (`data/scenarios/1938/flags.json`, `data/flags/presets.json`) | 103 nation flags + 8 presets as FlagSpec layer data | Our own work (simplified designs from public-domain vexillology) | in use (PLAN 1.6) | Germany 1938 = black-white-red tricolour, not the swastika flag (ADR-10); emblems simplified (ADR-19) |
| Scenario map image (`public/data/scenarios/1938/preview.png`) | political map of the 1938 start for the title screen | Our own work, generated by `npm run data -- --previews` from the Natural Earth admin-1 shapes (public domain) and our 1938 ownership and nation colours | in use (PLAN 1.43c) | rebuilt and compared by `tests/unit/scenarioPreview.test.ts` (ADR-62) |
| Unit/ship/plane sprites | proxy and close-tier sprites | Our own work (procedural Canvas2D, `src/render/units/atlas.ts`) | in use (benchmarks); full atlas Phase 2 | |
| The battle diorama's models (`src/app/diorama/models/*.glb`, `manifest.json`) | what stands on the country the page makes (`terrain.ts`, ADR-1268): houses, a church, a mill in its yard, a bridge, a rock, a stook, trees, grass, flowers, props and countryballs (rifles, grenadiers, tanks, guns) with their clips, for the prototype page `/diorama.html` | Our own work, made from code by `tools/diorama/build_assets.py` in Blender 5.3 (bmesh primitives and arrays of numbers by Blender's own numpy: no file read, no texture, no model or map of anyone else's) | in use (ADR-1265, ADR-1266) | Blender (GPL-2.0-or-later) is the tool alone: what it writes is ours. The ball's look is the game's (`src/render/units/ballShader.ts`), its flag the game's own, drawn by `src/shared/flags.ts`. The user named two games for the kind of field and of look wanted: nothing of either is used |

## Fonts

| Source | What | License | Status | Notes |
|---|---|---|---|---|
| Lato (Łukasz Dziedzic), `@fontsource/lato` 5.3.0 (npm, bundled into the build) | the UI, the nation names (Black, 900) and the city names (Bold, 700) | SIL OFL 1.1 | in use (PLAN 7.4e, ADR-444) | the unit counters, markers and tags keep the system's sans-serif |

## Code dependencies (runtime-shipped)

| Package | License | Status |
|---|---|---|
| preact, @preact/signals | MIT | in use |
| twgl.js | MIT | in use (WebGL2 helpers, PLAN 0.14) |
| geotiff (devDependency) | MIT | data pipeline only (reads ETOPO), not shipped |
| pixi.js (devDependency) | MIT | benchmark page BP only, not shipped in the game bundle (ADR-4) |
| three, @types/three (devDependencies) | MIT | the battle diorama's page only (`/diorama.html`, ADR-1265): in that page's bundle, not in the game's |
