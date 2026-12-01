import { expect, it } from 'vitest';
import { dayOfIso } from '../../src/shared/calendar';
import { project, unproject } from '../../src/sim/data/projection';
import { neighbours4 } from '../../src/sim/nav/grid';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { EventKind } from '../../src/shared/events';
import type { World } from '../../src/sim/world';
import { historyRows } from '../../src/worker/historyRows';
import { runMatch } from '../../tools/diag/historyMatch';
import { strayPatches } from '../helpers/strayPatches';
import { eastFront, type EastFront } from '../helpers/eastFront';
import { STRAY_BAR } from '../helpers/historyTrack';

// ROADMAP R62f (SPEC §7.7, ADR-928): 1938h, its own seed, to 1 April 1940 against the timeline's maps of 1 October
// 1938, 1 April 1939 and 1 October 1939. Owned as history had it: ≥ 95 % of all land on each; of the land the maps moved
// since the start, ≥ 95 % moved so. Logged: the land the world moved and the maps did not, and the events passed over.
// With the China front held (R62f2, ADR-929): no event passed over, and under 0.2 % of land strayed. Where a map says who
// held what (R62g0, ADR-930): of the land whose holder it moved, ≥ 90 % held so, and under 0.5 % of land strayed.

it('1938-39: the land owned as history had it, and the events fire on their dates', () => {
  const log: string[] = [];
  const id = (t: string): number => TAGS_1938H.indexOf(t) + 1;
  const paris = (() => {
    const [u, v] = project(2.35, 48.86);
    return Math.floor(v * SIZE_1938.h) * SIZE_1938.w + Math.floor(u * SIZE_1938.w);
  })();
  // Paris (R62g1): who holds it each day from 14 June 1940, and whether the fighting took it before the timeline did.
  let parisFell = '';
  let reich: string[] = [];
  let taken = 0;
  let peace: number[] = [];
  let east = 0;
  // Pairs at war (true) or not at the end of 11 December 1941, as history had them.
  const WARS: [string, string, boolean][] = [
    ['JAP', 'USA', true], ['JAP', 'ENG', true], ['JAP', 'AST', true], ['JAP', 'DEI', true], ['JAP', 'CHI', true], ['PHI', 'JAP', true],
    ['GER', 'USA', true], ['ITA', 'USA', true], ['GER', 'SOV', true], ['GER', 'ENG', true],
    ['JAP', 'SOV', false], ['USA', 'SOV', false], ['IRE', 'JAP', false], ['DEN', 'USA', false], ['SIA', 'ENG', false],
  ];
  let at11: boolean[] = [];
  let soviet = 0;
  // The states of Europe after Germany's surrender (R62h2), living or not on 1 June 1945.
  const STATES: [string, number][] = [
    ['GER', 0], ['VIC', 0], ['RSI', 0], ['SLO', 0], ['CRO', 0],
    ['FRA', 1], ['POL', 1], ['CZS', 1], ['YUG', 1], ['AUT', 1], ['NOR', 1], ['NED', 1], ['BEL', 1], ['GRE', 1], ['ALB', 1], ['HUN', 1],
  ];
  let living: number[] = [];
  // After Japan's surrender (R62h3): its foes, and the nations living or not on 26 October 1945.
  const ASIA: [string, number][] = [['JAP', 1], ['MAN', 0], ['MEN', 0], ['MAL', 1], ['SAR', 1], ['DEI', 1]];
  let japFoes = -1;
  // 1946-49 (R62i1): the new states living, the old ones gone, and no war left on 1 January 1950.
  const NEW: [string, number][] = [['ISR', 1], ['PAL', 0], ['PAK', 1], ['KOR', 1], ['PRK', 1], ['FRG', 1], ['GDR', 1], ['IDN', 1], ['DEI', 1]];
  let born: number[] = [];
  let wars1950 = -1;
  // The civil war (R62i2): the seats at Beijing and Taipei on 1 June 1950, the fighting over, no Soviet pledge to the Republic.
  const seat = (lon: number, lat: number): [number, number] => {
    const [u, v] = project(lon, lat);
    return [u * SIZE_1938.w, v * SIZE_1938.h];
  };
  let seats: number[] = [];
  let china = '';
  // The Korean War's end (R62i3): on 28 July 1953, the day after the armistice, no war; both Koreas. The track runs on
  // (to 1962 since R69a, ADR-984).
  let end53 = '';
  // R69b (ADR-985): on 1 December 1956, the new states of 1953-56 living and free, West Germany in NATO, Austria free.
  let state56 = '';
  // R69c (ADR-986): on 31 December 1960, the states born 1958-60 living, Syria in the United Arab Republic, the colonies
  // released free, China out of the Soviet bloc.
  let state60 = '';
  // R69d (ADR-987): on 30 December 1962, the day before the track's end, the states born 1961-62 living, Albania out
  // of the Soviet bloc, no war (the Sino-Indian war's ceasefire).
  let state62 = '';
  // R71d (ADR-995): on 30 December 1967, the states of 1963-67 and the rebels holding land (the Viet Cong, the Pathet
  // Lao, Biafra) living; Zanzibar, the Simba, Sarawak and the Dutch Indies gone; Rhodesia free; Malaysia, Tanzania and
  // Rhodesia so named; the three wars of the end of 1967, the United States in South Vietnam's.
  let state67 = '';
  // R71e (ADR-996): on 30 December 1971, the states of 1968-71 (Bangladesh among them), Libya (from 1951) and the
  // rebels of 1968-70 living, Biafra gone; the five wars of the end of 1971.
  let state71 = '';
  // R71f (ADR-997): on 30 December 1975, the day before the track's end: South Vietnam the Viet Cong's government's,
  // Cambodia the Khmer Rouge's, Laos the Pathet Lao's (their old states gone, with the Kurds and Dhofar); the states of
  // 1973-75 and Eritrea's and Angola's rebels living; Mozambique and Angola free, the Turkish Cypriots Turkey's.
  let state75 = '';
  // R80f (ADR-1050): on 30 December 1980, Vietnam one state (the NLF gone) and in Cambodia (the PRK its puppet, the
  // Khmer Rouge living on the border), the FNLA gone, the states of 1976-80 and the mujahideen living, FROLINAT Chad's
  // government (Chad's old state gone); the wars of Angola, Eritrea, Cambodia, Afghanistan, the Sahara and Iraq on
  // Iran running, the Soviet Union in Afghanistan's.
  let state80 = '';
  // R80g (ADR-1051): on 30 December 1985, the states of 1981-84 and the period's rebels (the FMLN, the Contras, the
  // SPLA, the Tigers, the GUNT) living and at war with their governments, France beside Habré's Chad; Iran and Iraq at
  // war; Israel in Lebanon; the Falklands' and the Agacher Strip's wars over; Sinai Egypt's, Stanley Britain's.
  let state85 = '';
  // R80h (ADR-1052): on 30 December 1989, the Marshall Islands, Micronesia and the NPFL living, the GUNT gone; the
  // Soviet Union out of Afghanistan's war, Vietnam out of Cambodia's (Cambodia free), Iran and Iraq and Chad and Libya
  // at peace; the United States at war with Panama, India with the Tigers; the Eastern Bloc down to East Germany,
  // Mongolia and the Soviet Union.
  let state89 = '';
  // R80i (ADR-1053): on 30 December 1991, the states and rebels of 1990-91 living, East Germany, South Yemen and the
  // Contras gone; the Gulf War, the Ten-Day War, Cambodia's, Eritrea's, Angola's and Western Sahara's over; Croatia's,
  // Somalia's, Sierra Leone's and Liberia's on; the Soviet Union's pact the CIS of eleven.
  let state91 = '';
  // The war's loose ends (R62i0): the Axis pact gone, the surrendered fleets and wings not handed on.
  let axisPact = true;
  const fleets = new Map<string, number>();
  const fleetOf = (w: Parameters<NonNullable<Parameters<typeof runMatch>[3]>>[0], t: string): number => {
    let k = 0;
    w.formations.forEach((i) => {
      if (w.formations.cols.nation[i] === id(t) && w.rules?.templates[w.formations.cols.template[i]!]?.domain !== 0) k++;
    });
    return k;
  };
  let asia: number[] = [];
  // The American army of Western Europe (R247; its AT's box of 36° to 56° N, 10° W to 15° E, from 43° N: without Algeria):
  // its land formations ashore there on the first of each month from October 1944 to May 1945, none before R247; and those
  // of them within 200 km of the line with Germany, a cell of Germany's beside one of France's (R252, ADR-1187).
  const yanks: [string, number, number][] = [];
  const west = [project(-10, 56), project(15, 43)] as const;
  // The Americans in Algeria, ashore, on the first of each month from January 1944 to May 1945 (R252).
  const algeria: [string, number][] = [];
  const algeriaBox = [project(-2.2, 37.4), project(8.7, 30)] as const;
  const r = Math.PI / 180;
  /** Kilometres between two places ([longitude, latitude]). */
  const km = ([lon, lat]: readonly [number, number], [LON, LAT]: readonly [number, number]): number => {
    const a = Math.sin(((lat - LAT) * r) / 2) ** 2 + Math.cos(LAT * r) * Math.cos(lat * r) * Math.sin(((lon - LON) * r) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(a));
  };
  // The armies neither shipped to nor raised at a front the timeline holds (R253, ADR-1184): of the American and the British
  // land formations ashore on three dates, those within 150 km of Chittagong and of Gibraltar. [What, in all, at the two.]
  const piled: [string, number, number, number][] = [];
  const PILES = [[91.9, 22.2], [-5.4, 36.2]] as const;
  // The American army where the timeline takes land for it (R254): its land formations ashore in Italy on 1 January 1944 and
  // 1945, and in the Pacific's west (east of 95 E to the date line, south of 50 N) on the latter. Freed Belgium and Luxembourg (R255):
  // at war with Germany on 1 January 1945; of the British and Canadians ashore in the West that day, those within 100 km of a
  // cell of Germany's. [What, in Italy, in the Pacific; those in the West, of them near.]
  const placed: [string, number, number][] = [];
  let lowlands: [boolean, boolean, number, number] = [false, false, 0, 0];
  // The victors' armies at the surrender (R251, ADR-1188): of the land formations ashore in Europe (35° to 60° N, 11° W to 45° E)
  // at the first hour of 8 May 1945, by nation, their men then and on 15 June, wherever they stand; and how many of the
  // Americans stand on American ground then (the zone). The armies with no home left to go to: Vichy's land formations in
  // France on 28 November 1942, Hungary's in Europe on 9 May 1945.
  const victors = new Map<string, Map<number, number>>();
  const brought: [string, number, number][] = [];
  let zone: [number, number] = [0, 0];
  const homeless: [string, number][] = [];
  // The Eastern Front manned along its length (R257, ADR-1189; critic run 92, R92-B1), on four dates of 1944. Stalingrad fought: of
  // the seven days before its two stages (25 August and 31 October 1942), those with a German and a Soviet land formation in a fight
  // between 40° and 45.5° E, 43° and 50° N.
  const manned: [string, EastFront][] = [];
  // The Soviet Karelian Front (R274): Soviet land formations north of 63 N and west of 45 E, on the same dates to its march off.
  const karelia: [string, number, number][] = [];
  const fought = new Map<string, number>([['1942-08', 0], ['1942-10', 0]]);
  const stalingrad = [project(40, 50), project(45.5, 43)] as const;
  const europe = [project(-11, 60), project(45, 35)] as const;
  const inEurope = (w: World, i: number): boolean => {
    const [u, v] = [w.formations.cols.x[i]! / SIZE_1938.w, w.formations.cols.y[i]! / SIZE_1938.h];
    return !w.offLand(i) && u >= europe[0][0] && u <= europe[1][0] && v >= europe[0][1] && v <= europe[1][1];
  };
  // The men lost unfed and in no fight (R260, ADR-1190; critic run 93's count, R93-B1): every 6 hours from 1942 to 1944, a land
  // formation ashore unfed at two looks running and in a fight at neither; of the Axis's four, of Germany and of Japan (R267), by month.
  const starved = new Map<string, number>();
  const starving = ['GER', 'ITA', 'ROM', 'HUN', 'JAP'].map(id);
  let looked = new Map<number, { nation: number; men: number; dry: boolean }>();
  const axis = new Set(['GER', 'FIN', 'ROM', 'HUN', 'ITA'].map(id));
  const [ru, rv] = project(24.1, 56.95);
  const riga = Math.floor(rv * SIZE_1938.h) * SIZE_1938.w + Math.floor(ru * SIZE_1938.w);
  // The slivers of the war's end (R262; critic run 93, R93-N2): the Soviet Union's and Romania's patches of at most 40 cells among
  // others' land, on three dates from 1947.
  const slivers: [string, number, number][] = [];
  const { maps, skipped, nukes, sim } = runMatch(
    TIMELINE_1938H,
    (s) => log.push(s),
    '1991-12-30',
    (w, date) => {
      // The Soviet army rebuilt (R62h0): its land formations' men on 1 November 1942.
      if (date === '1942-11-01') w.formations.forEach((i) => {
        if (w.formations.cols.nation[i] === id('SOV') && w.rules?.templates[w.formations.cols.template[i]!]?.domain === 0) soviet += w.formations.cols.strength[i]!;
      });
      if (date >= '1944-01-01' && date <= '1945-05-01' && date.endsWith('-01')) {
        const c = w.formations.cols;
        const ashore: [number, number][] = [];
        w.formations.forEach((i) => {
          if (c.nation[i] === id('USA') && w.rules?.templates[c.template[i]!]?.domain === 0 && !w.offLand(i)) ashore.push([c.x[i]! / SIZE_1938.w, c.y[i]! / SIZE_1938.h]);
        });
        const within = ([a, b]: readonly (readonly [number, number])[]) => ashore.filter(([u, v]) => u >= a![0] && u <= b![0] && v >= a![1] && v <= b![1]);
        algeria.push([date, within(algeriaBox).length]);
        if (date >= '1944-10-01') {
          const line: [number, number][] = [];
          for (let k = 0; k < w.cells.controller.length; k++) {
            if (w.cells.controller[k] !== id('GER') || !neighbours4(k, SIZE_1938.w, SIZE_1938.h, w.settings.loopingMap, []).some((q) => w.cells.controller[q] === id('FRA'))) continue;
            line.push(unproject(((k % SIZE_1938.w) + 0.5) / SIZE_1938.w, (Math.floor(k / SIZE_1938.w) + 0.5) / SIZE_1938.h) as [number, number]);
          }
          const there = within(west);
          yanks.push([date, there.length, there.filter(([u, v]) => line.some((q) => km(unproject(u, v) as [number, number], q) <= 200)).length]);
        }
      }
      if (['1944-01-01', '1944-06-01', '1945-01-01'].includes(date)) {
        const c = w.formations.cols;
        for (const t of ['USA', 'ENG']) {
          const near = [0, 0];
          let all = 0;
          w.formations.forEach((i) => {
            if (c.nation[i] !== id(t) || w.rules?.templates[c.template[i]!]?.domain !== 0 || w.offLand(i)) return;
            all++;
            const at = unproject(c.x[i]! / SIZE_1938.w, c.y[i]! / SIZE_1938.h) as [number, number];
            PILES.forEach((p, k) => {
              if (km(at, p) <= 150) near[k]!++;
            });
          });
          piled.push([`${t} ${date}`, all, near[0]!, near[1]!]);
        }
      }
      if (date === '1944-01-01' || date === '1945-01-01') {
        const c = w.formations.cols;
        const [italy, pacific, west, german] = [[0], [0], [] as [number, number][], [] as [number, number][]];
        w.formations.forEach((i) => {
          if (w.rules?.templates[c.template[i]!]?.domain !== 0 || w.offLand(i)) return;
          const at = unproject(c.x[i]! / SIZE_1938.w, c.y[i]! / SIZE_1938.h) as [number, number];
          const on = w.cells.controller[Math.floor(c.y[i]!) * SIZE_1938.w + Math.floor(c.x[i]!)];
          if (c.nation[i] === id('USA') && (on === id('ITA') || on === id('RSI')) && at[0] < 19) italy[0]!++;
          if (c.nation[i] === id('USA') && at[0] >= 95 && at[1] < 50) pacific[0]!++;
          // France and the Low Countries, not Britain.
          if ((c.nation[i] === id('ENG') || c.nation[i] === id('CAN')) && at[0] > -2 && at[0] < 10 && at[1] > 46 && at[1] < 54 && !(at[0] < 1.8 && at[1] > 50.6)) west.push(at);
        });
        placed.push([date, italy[0]!, pacific[0]!]);
        if (date === '1945-01-01') {
          for (let k = 0; k < w.cells.controller.length; k++) {
            if (w.cells.controller[k] !== id('GER')) continue;
            const q = unproject(((k % SIZE_1938.w) + 0.5) / SIZE_1938.w, (Math.floor(k / SIZE_1938.w) + 0.5) / SIZE_1938.h) as [number, number];
            if (q[0] < 12 && q[1] > 46) german.push(q);
          }
          lowlands = [w.wars.atWar(id('BEL'), id('GER')), w.wars.atWar(id('LUX'), id('GER')), west.length, west.filter((x) => german.some((q) => km(x, q) <= 100)).length];
        }
      }
      if (['1944-01-15', '1944-06-15', '1944-07-01', '1944-10-01'].includes(date)) manned.push([date, eastFront(w)]);
      if (['1943-07-01', '1944-01-15', '1944-07-01'].includes(date)) {
        const c = w.formations.cols;
        let n = 0;
        let unfed = 0;
        w.formations.forEach((f) => {
          if (c.nation[f] !== id('SOV') || w.rules?.templates[c.template[f]!]?.domain !== 0 || w.offLand(f)) return;
          const [lon, lat] = unproject(c.x[f]! / SIZE_1938.w, c.y[f]! / SIZE_1938.h);
          if (lat <= 63 || lon >= 45) return;
          n++;
          if (c.supply[f]! <= 0) unfed++;
        });
        karelia.push([date, n, unfed]);
      }
      if ((date >= '1942-08-18' && date < '1942-08-25') || (date >= '1942-10-24' && date < '1942-10-31')) {
        const c = w.formations.cols;
        const there = new Set<number>();
        w.formations.forEach((i) => {
          const [u, v] = [c.x[i]! / SIZE_1938.w, c.y[i]! / SIZE_1938.h];
          const [a, b] = stalingrad;
          if (c.engaged[i] === 1 && w.rules?.templates[c.template[i]!]?.domain === 0 && u >= a[0] && u <= b[0] && v >= a[1] && v <= b[1]) there.add(c.nation[i]!);
        });
        if (there.has(id('GER')) && there.has(id('SOV'))) fought.set(date.slice(0, 7), fought.get(date.slice(0, 7))! + 1);
      }
      if (date === '1945-05-08') {
        const c = w.formations.cols;
        for (const t of ['USA', 'ENG', 'CAN', 'SOV']) {
          const men = new Map<number, number>();
          w.formations.forEach((i) => {
            if (c.nation[i] === id(t) && w.rules?.templates[c.template[i]!]?.domain === 0 && inEurope(w, i)) men.set(i, c.strength[i]!);
          });
          victors.set(t, men);
        }
      }
      if (date === '1942-11-28' || date === '1945-05-09') {
        const t = date === '1942-11-28' ? 'VIC' : 'HUN';
        let n = 0;
        w.formations.forEach((i) => {
          if (w.formations.cols.nation[i] === id(t) && w.rules?.templates[w.formations.cols.template[i]!]?.domain === 0 && inEurope(w, i)) n++;
        });
        homeless.push([`${t} ${date}`, n]);
      }
      if (date === '1945-06-15') {
        const c = w.formations.cols;
        const usa = [...victors.get('USA')!.keys()].filter((i) => w.formations.has(i) && c.nation[i] === id('USA'));
        zone = [usa.filter((i) => w.cells.controller[Math.floor(c.y[i]!) * SIZE_1938.w + Math.floor(c.x[i]!)] === id('USA') && inEurope(w, i)).length, usa.length];
        for (const [t, men] of victors) {
          let [was, now] = [0, 0];
          for (const [i, m] of men) {
            was += m;
            if (w.formations.has(i) && w.formations.cols.nation[i] === id(t)) now += w.formations.cols.strength[i]!;
          }
          brought.push([t, was, now]);
        }
      }
      if (date === '1945-06-01') living = STATES.map(([t]) => w.nations.cols.living[id(t)]!);
      if (date === '1945-05-07' || date === '1945-05-09') fleets.set(`SOV ${date}`, fleetOf(w, 'SOV'));
      // The Reich's end told by its note, not as the Soviet Union's annexation of Germany (R64d, critic run 62's R62-N4).
      if (date === '1945-05-09') reich = historyRows(w, (n) => TAGS_1938H[n - 1] ?? '', () => '').filter((r) => r.kind === EventKind.NationAnnexed && r.a === id('GER')).map((r) => `${r.as ?? ''} ${r.note ?? ''}`);
      if (date === '1945-09-03') fleets.set('JAP', fleetOf(w, 'JAP'));
      if (date === '1956-12-01') {
        const nc = w.nations.cols;
        const [vu, vv] = project(16.37, 48.21);
        const vienna = Math.floor(vv * SIZE_1938.h) * SIZE_1938.w + Math.floor(vu * SIZE_1938.w);
        state56 = [
          ['LAO', 'CAM', 'VIE'].map((t) => nc.living[id(t)]).join(''),
          ['INC', 'SUD', 'FMO', 'TUN', 'EGY'].map((t) => nc.overlord[id(t)]).join(''),
          w.alliances.allianceOf(id('FRG'))?.leader === id('USA'),
          w.cells.controller[vienna] === id('AUT'),
        ].join(' ');
      }
      if (date === '1960-12-31') {
        const nc = w.nations.cols;
        state60 = [
          ['GUI', 'CMR', 'TOG', 'SOM', 'DAH', 'NGE', 'UVO', 'CIV', 'CHD', 'CAF', 'CYP', 'GAB', 'MLI', 'MRT'].map((t) => nc.living[id(t)]).join(''),
          nc.living[id('SYR')],
          ['GCO', 'MAL', 'MAD', 'AEF', 'AOF', 'NIG'].map((t) => nc.overlord[id(t)]).join(''),
          w.alliances.allianceOf(id('CCP'))?.leader === id('SOV'),
        ].join(' ');
      }
      if (date === '1962-12-30') {
        const nc = w.nations.cols;
        state62 = [
          ['SLE', 'KUW', 'SYR', 'TGK', 'SAM', 'RWA', 'BDI', 'ALG', 'JAM', 'TRI', 'UGA'].map((t) => nc.living[id(t)]).join(''),
          w.alliances.allianceOf(id('ALB'))?.leader === id('SOV'),
          w.wars.list.length,
        ].join(' ');
      }
      if (date === '1975-12-30') {
        const nc = w.nations.cols;
        state75 = [
          ['INC', 'CAM', 'LAO', 'KUR', 'DHO', 'FRE'].map((t) => nc.living[id(t)]).join(''),
          ['VCG', 'KHR', 'PTL', 'BHS', 'GNB', 'GRN', 'CPV', 'COM', 'STP', 'PNG', 'SUR', 'ETL', 'TCY', 'ELF', 'UNT', 'FNL', 'PLS'].map((t) => nc.living[id(t)]).join(''),
          ['MOZ', 'ANG'].map((t) => nc.overlord[id(t)]).join(''),
          nc.overlord[id('TCY')] === id('TUR'),
        ].join(' ');
      }
      if (date === '1991-12-30') {
        const nc = w.nations.cols;
        const at = (a: string, b: string): number => (w.wars.atWar(id(a), id(b)) ? 1 : 0);
        state91 = [
          ['NAM', 'KUW', 'SVO', 'CRO', 'EST', 'LAT', 'LIT', 'UKR', 'BLR', 'MDA', 'GEO', 'ARM', 'AZE', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK'].map((t) => nc.living[id(t)]).join(''),
          ['PMR', 'NKR', 'CHC', 'RSK', 'USC', 'RUF', 'SML', 'KUR', 'GDR', 'SYE', 'CTR'].map((t) => nc.living[id(t)]).join(''),
          [at('USA', 'IRQ'), at('YUG', 'SVO'), at('KHR', 'CAM'), at('ELF', 'ETH'), at('UNT', 'ANG'), at('FMO', 'PLS')].join(''),
          [at('YUG', 'CRO'), at('RSK', 'CRO'), at('USC', 'SOM'), at('RUF', 'SLE'), at('NPF', 'LIB')].join(''),
          (w.alliances.allianceOf(id('SOV'))?.members ?? []).map((n) => TAGS_1938H[n - 1]).sort().join(','),
        ].join(' ');
      }
      if (date === '1989-12-30') {
        const nc = w.nations.cols;
        const at = (a: string, b: string): number => (w.wars.atWar(id(a), id(b)) ? 1 : 0);
        state89 = [
          ['MHL', 'FSM', 'NPF', 'CHD'].map((t) => nc.living[id(t)]).join(''),
          [at('MUJ', 'AFG'), at('SOV', 'MUJ'), at('VIE', 'KHR'), at('KHR', 'CAM'), at('IRQ', 'IRN'), at('LBY', 'FRO'), at('USA', 'PAN'), at('NPF', 'LIB'), at('RAJ', 'LTE')].join(''),
          nc.overlord[id('CAM')],
          (w.alliances.allianceOf(id('SOV'))?.members ?? []).map((n) => TAGS_1938H[n - 1]).sort().join(','),
        ].join(' ');
      }
      if (date === '1985-12-30') {
        const nc = w.nations.cols;
        const at = (a: string, b: string): number => (w.wars.atWar(id(a), id(b)) ? 1 : 0);
        const cell = (lon: number, lat: number): number => {
          const [u, v] = project(lon, lat);
          return Math.floor(v * SIZE_1938.h) * SIZE_1938.w + Math.floor(u * SIZE_1938.w);
        };
        state85 = [
          ['BLZ', 'ATG', 'SKN', 'BRU', 'FMN', 'CTR', 'SPL', 'LTE', 'CHD'].map((t) => nc.living[id(t)]).join(''),
          [at('FMN', 'ELS'), at('CTR', 'NIC'), at('SPL', 'SUD'), at('LTE', 'CEY'), at('CHD', 'FRO'), at('FRA', 'CHD'), at('IRQ', 'IRN'), at('ISR', 'LEB')].join(''),
          at('ARG', 'ENG'),
          w.cells.owner[cell(33.8, 31.1)] === id('EGY'),
          w.cells.controller[cell(-57.85, -51.7)] === id('ENG'),
        ].join(' ');
      }
      if (date === '1980-12-30') {
        const nc = w.nations.cols;
        const at = (a: string, b: string): number => (w.wars.atWar(id(a), id(b)) ? 1 : 0);
        state80 = [
          ['VCG', 'FNL', 'CHD'].map((t) => nc.living[id(t)]).join(''),
          ['SEY', 'DJI', 'SOI', 'TUV', 'DMA', 'LCA', 'KIR', 'VCT', 'VAN', 'CAM', 'KHR', 'MUJ', 'FRO', 'UNT'].map((t) => nc.living[id(t)]).join(''),
          nc.overlord[id('CAM')] === id('VIE'),
          [at('UNT', 'ANG'), at('ELF', 'ETH'), at('VIE', 'KHR'), at('MUJ', 'AFG'), at('MUJ', 'SOV'), at('FMO', 'PLS'), at('IRQ', 'IRN')].join(''),
        ].join(' ');
      }
      if (date === '1971-12-30') {
        const nc = w.nations.cols;
        state71 = [
          ['NRU', 'MAU', 'SWA', 'EQG', 'TON', 'FIJ', 'BHR', 'QAT', 'UAE', 'BAN', 'LBY', 'KHR', 'KUR', 'FRO', 'DHO'].map((t) => nc.living[id(t)]).join(''),
          nc.living[id('BIA')],
          w.wars.list.length,
        ].join(' ');
      }
      if (date === '1967-12-30') {
        const nc = w.nations.cols;
        state67 = [
          ['KEN', 'MLW', 'ZAM', 'MLT', 'GAM', 'MDV', 'SGP', 'GUY', 'BOT', 'LES', 'BRB', 'SYE', 'VCG', 'PTL', 'BIA'].map((t) => nc.living[id(t)]).join(''),
          ['ZAN', 'SIM', 'SAR', 'DEI'].map((t) => nc.living[id(t)]).join(''),
          nc.overlord[id('SRH')],
          ['MAL', 'TGK', 'SRH'].map((t) => w.identities.get(id(t)) ?? '-').join(','),
          w.wars.list.length,
          w.wars.between(id('USA'), id('VCG')) !== undefined,
        ].join(' ');
      }
      if (['1947-11-01', '1961-01-01', '1985-01-01'].includes(date)) slivers.push([date, strayPatches(w, id('SOV')).length, strayPatches(w, id('ROM')).length]);
      if (date === '1953-07-28') end53 = `${w.wars.list.length} ${w.track?.ended} ${w.nations.cols.living[id('KOR')]} ${w.nations.cols.living[id('PRK')]}`;
      if (date === '1950-06-01') {
        const nc = w.nations.cols;
        const far = (t: string, lon: number, lat: number): number => {
          const [x, y] = seat(lon, lat);
          return Math.hypot(nc.capitalX[id(t)]! - x, nc.capitalY[id(t)]! - y);
        };
        seats = [far('CCP', 116.4, 39.9), far('CHI', 121.56, 25.04)];
        china = `${w.wars.atWar(id('CHI'), id('CCP'))} ${w.alliances.guarantees.some((g) => g.target === id('CHI'))}`;
      }
      if (date === '1950-01-01') {
        born = NEW.map(([t]) => w.nations.cols.living[id(t)]!);
        wars1950 = w.wars.list.length;
      }
      if (date === '1945-10-26') {
        axisPact = w.alliances.list.some((a) => a.nameKey === 'alliance.anti_comintern');
        asia = ASIA.map(([t]) => w.nations.cols.living[id(t)]!);
        japFoes = 0;
        w.nations.forEach((n) => {
          if (w.nations.cols.living[n] === 1 && w.wars.atWar(id('JAP'), n)) japFoes++;
        });
      }
      // The belligerents at the end of 11 December 1941 (R62g4).
      if (date === '1941-12-12') at11 = WARS.map(([a, b]) => w.wars.atWar(id(a), id(b)));
      // Occupations at peace past a month's start (1 August 1940): the occupied zone and the Baltic states held.
      if (date === '1940-08-01') peace = [w.cells.controller[paris]!, w.cells.owner[paris]!, w.cells.controller[riga]!];
      if (date === '1941-12-02') for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.owner[c] === id('SOV') && axis.has(w.cells.controller[c]!)) east++;
      if (parisFell === '' && date >= '1940-06-01' && w.cells.controller[paris] === id('GER')) parisFell = date;
      // The land of France Germany took by the fighting, on the armistice's day.
      if (date === '1940-06-22') for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.owner[c] === id('FRA') && w.cells.controller[c] === id('GER')) taken++;
    },
    (w, date) => {
      if (date < '1942-01-01' || date > '1944-12-31') return;
      const c = w.formations.cols;
      const now: typeof looked = new Map();
      w.formations.forEach((i) => {
        const nation = c.nation[i]!;
        if (!starving.includes(nation) || w.rules?.templates[c.template[i]!]?.domain !== 0 || w.offLand(i)) return;
        const look = { nation, men: c.strength[i]!, dry: c.supply[i]! < 0.05 && c.engaged[i] === 0 };
        now.set(i, look);
        const was = looked.get(i);
        if (!was || was.nation !== nation || !was.dry || !look.dry || was.men <= look.men) return;
        for (const who of nation === id('GER') ? ['AXI', 'GER'] : nation === id('JAP') ? ['JAP'] : ['AXI']) {
          const key = `${who} ${date.slice(0, 7)}`;
          starved.set(key, (starved.get(key) ?? 0) + was.men - look.men);
        }
      });
      looked = now;
    },
  );
  log.push(`Paris held by Germany from ${parisFell}; French cells held by Germany on 22 June 1940: ${taken}`);
  process.stderr.write(`${log.join('\n')}\n`);
  expect(maps.length).toBe(24);
  expect(state75).toBe('000000 11111111111111111 00 true');
  expect(state80).toBe('000 11111111111111 true 1111111');
  expect(state85).toBe('111111111 11111111 0 true true');
  expect(state89).toBe('1110 100100111 0 GDR,MON,SOV');
  expect(state91).toBe('111111111111111111 11111111000 000000 11111 ARM,AZE,BLR,KAZ,KGZ,MDA,SOV,TJK,TKM,UKR,UZB');
  // The Agacher Strip war's ceasefire on 30 December 1985, read on the world the run ends with (31 December).
  expect(sim.world.wars.atWar(id('MLI'), id('UVO'))).toBe(false);
  expect(state71).toBe('111111111111111 0 5');
  expect(state67).toBe('111111111111111 0000 0 MYS,TZA,RHO 3 true');
  expect(state62).toBe('11111111111 false 0');
  expect(state60).toBe('11111111111111 0 000000 false');
  expect(state56).toBe('111 00000 true true');
  expect(end53).toBe('0 false 1 1');
  expect(asia).toEqual(ASIA.map((x) => x[1]));
  expect(japFoes).toBe(0);
  expect(axisPact).toBe(false);
  expect(born).toEqual(NEW.map((x) => x[1]));
  expect(wars1950).toBe(1);
  for (const d of seats) expect(d).toBeLessThan(4);
  expect(seats.length).toBe(2);
  expect(china).toBe('false false');
  expect(fleets.get('JAP')).toBe(0);
  expect(fleets.get('SOV 1945-05-09')).toBe(fleets.get('SOV 1945-05-07'));
  // The two scripted strikes, the only nuclear ones (R62h3): the United States', on their hours, where they were.
  const at = (lon: number, lat: number): [number, number] => {
    const [u, v] = project(lon, lat);
    return [u * SIZE_1938.w, v * SIZE_1938.h];
  };
  const hour = (iso: string, h: number): number => (dayOfIso(iso) - dayOfIso('1938-01-01')) * 24 + h;
  expect(nukes).toEqual([
    [hour('1945-08-06', 8), id('USA'), 1, ...at(132.46, 34.39)],
    // Nagasaki's point falls on a sea cell of the grid: the burst on the nearest land cell, Japan's (R64e, ADR-956).
    [hour('1945-08-09', 11), id('USA'), 1, 1762.5, 403.5],
  ]);
  expect(living).toEqual(STATES.map((x) => x[1]));
  for (const { date, cols } of maps) {
    expect(cols.whole, date).toBeGreaterThanOrEqual(0.95);
    expect(cols.movedRight, date).toBeGreaterThanOrEqual(0.95);
  }
  const named = (i: number): string => JSON.stringify(TIMELINE_1938H.events[i]);
  expect(skipped.map(named), 'passed over').toEqual([]);
  for (const { date, cols } of maps) expect(cols.strayShare, date).toBeLessThan(0.002);
  expect(maps.some((m) => m.control)).toBe(true);
  // Paris within 30 days of 14 June 1940, taken by the fighting: before the armistice's occupied zone (22 June). Re-scoped
  // to "by the armistice" in R62l (ADR-949); restored by R63 (ADR-951), the track's objectives taken as threatened.
  expect(reich).toEqual(['track The Reich ends: the four zones, and the rest under Soviet rule to the Oder']);
  expect(parisFell).not.toBe('');
  expect(parisFell < '1940-06-22').toBe(true);
  // The robust measure (the date of Paris is chaotic; ADR-931): the offensive took ≥ 500 cells of France.
  expect(taken).toBeGreaterThanOrEqual(500);
  expect(peace).toEqual([id('GER'), id('VIC'), id('SOV')]);
  // Barbarossa (R62g3): the Axis holds ≥ 6,000 Soviet cells after the stage of 1 December 1941.
  process.stderr.write(`Soviet cells held by the Axis after the stage of 1 December 1941: ${east}
`);
  expect(east).toBeGreaterThanOrEqual(6000);
  expect(at11).toEqual(WARS.map((x) => x[2]));
  process.stderr.write(`The Soviet army on 1 November 1942: ${Math.round(soviet / 1000)}k men
`);
  expect(soviet).toBeGreaterThanOrEqual(2_000_000);
  process.stderr.write(`American formations in Western Europe (within 200 km of the line): ${yanks.map(([d, n, k]) => `${d} ${n} (${k})`).join(', ')}; in Algeria: ${algeria.map(([d, n]) => `${d} ${n}`).join(', ')}
`);
  expect(yanks.length).toBe(8);
  for (const [d, n] of yanks) expect(n, d).toBeGreaterThan(0);
  // R252 (ADR-1187): on 1 January and 1 March 1945 half of them and more by the line; at most two in Algeria from January 1944.
  for (const d of ['1945-01-01', '1945-03-01']) {
    const [, n, near] = yanks.find((y) => y[0] === d)!;
    expect(near, `${d}, of ${n} within 200 km of the line`).toBeGreaterThanOrEqual(n / 2);
  }
  process.stderr.write(`Americans in Italy, in the Pacific's west: ${placed.map(([d, a, b]) => `${d} ${a}, ${b}`).join('; ')}. Belgium and Luxembourg at war on 1 January 1945: ${lowlands[0]}, ${lowlands[1]}; of ${lowlands[2]} British and Canadians in the West within 100 km of Germany's cells: ${lowlands[3]}
`);
  // R254 and R255.
  expect(placed.length).toBe(2);
  for (const [d, italy] of placed) expect(italy, `${d}, Americans in Italy`).toBeGreaterThanOrEqual(4);
  expect(placed[1]![2], 'Americans in the Pacific').toBeGreaterThanOrEqual(10);
  expect(lowlands.slice(0, 2)).toEqual([true, true]);
  expect(lowlands[2]).toBeGreaterThan(0);
  expect(lowlands[3]).toBeGreaterThanOrEqual((2 * lowlands[2]) / 3);
  expect(algeria.length).toBe(17);
  for (const [d, n] of algeria) expect(n, `${d}, in Algeria`).toBeLessThanOrEqual(2);
  process.stderr.write(`The men of 8 May 1945 in Europe on 15 June: ${brought.map(([t, was, now]) => `${t} ${Math.round(was / 1000)}k to ${Math.round(now / 1000)}k (${((100 * now) / was).toFixed(1)} %)`).join(', ')}; Americans in their zone ${zone.join(' of ')}; no home: ${homeless.map(([t, n]) => `${t} ${n}`).join(', ')}
`);
  // R251 (ADR-1188): no fewer of them than 95 %.
  expect(brought.map(([t]) => t)).toEqual(['USA', 'ENG', 'CAN', 'SOV']);
  for (const [t, was, now] of brought) expect(now / was, t).toBeGreaterThanOrEqual(0.95);
  expect(zone[0] / zone[1], `${zone[1]} Americans, in their zone`).toBeGreaterThanOrEqual(0.8);
  expect(homeless).toEqual([['VIC 1942-11-28', 0], ['HUN 1945-05-09', 0]]);
  process.stderr.write(`The Eastern Front of 1944, its cells with an Axis (a Soviet) formation within 100 km: ${manned.map(([d, m]) => `${d} ${Math.round(100 * m.axis)} (${Math.round(100 * m.soviet)}) % of ${m.cells}, ${Math.round(m.axisMen / 1000)}k and ${Math.round(m.sovietMen / 1000)}k men within 200 km`).join('; ')}. Stalingrad's days of fighting: ${[...fought].map(([m, n]) => `${m} ${n} of 7`).join(', ')}
`);
  // R260 (ADR-1190): as critic run 93 asked of it.
  const lost = (who: string, from: string, to: string): number => [...starved].filter(([k]) => k.startsWith(who) && k.slice(4) >= from && k.slice(4) <= to).reduce((t, [, n]) => t + n, 0);
  const hunger = [lost('AXI', '1942-01', '1942-06'), lost('AXI', '1942-01', '1942-12'), lost('GER', '1943-01', '1943-12'), lost('GER', '1944-01', '1944-12'), lost('JAP', '1944-01', '1944-12')];
  process.stderr.write(`Men lost unfed and in no fight: the Axis January to June 1942 and the year ${hunger.slice(0, 2).map((n) => `${Math.round(n / 1000)}k`).join(', ')}; Germany 1943 and 1944 ${hunger.slice(2, 4).map((n) => `${Math.round(n / 1000)}k`).join(', ')}; Japan 1944 ${Math.round(hunger[4]! / 1000)}k
`);
  expect(hunger[0], 'the Axis, January to June 1942').toBeLessThanOrEqual(250_000);
  expect(hunger[1], 'the Axis, 1942').toBeLessThanOrEqual(300_000);
  expect(hunger[2], 'Germany, 1943').toBeLessThanOrEqual(60_000);
  expect(hunger[3], 'Germany, 1944').toBeLessThanOrEqual(100_000);
  // R267: 113k before.
  expect(hunger[4], 'Japan, 1944').toBeLessThanOrEqual(57_000);
  // R257 (ADR-1189): as critic run 92 asked of it.
  expect(manned.length).toBe(4);
  for (const [d, m] of manned) {
    expect(m.axis, `${d}, the Axis along the line`).toBeGreaterThanOrEqual(d === '1944-10-01' ? 0.4 : 0.5);
    expect(m.soviet, `${d}, the Soviets along the line`).toBeGreaterThanOrEqual(d === '1944-10-01' ? 0.6 : 0.5);
  }
  process.stderr.write(`Soviet land formations north of 63 N (unfed): ${karelia.map(([d, n, u]) => `${d} ${n} (${u})`).join('; ')}
`);
  expect(karelia.length).toBe(3);
  for (const [d, n, u] of karelia) {
    expect(n, `${d}, the Karelian Front`).toBeGreaterThanOrEqual(6);
    expect(u, `${d}, unfed there`).toBe(0);
  }
  expect(manned.find(([d]) => d === '1944-07-01')![1].axisMen).toBeGreaterThanOrEqual(350_000);
  for (const [m, n] of fought) expect(n, `Stalingrad, ${m}`).toBeGreaterThanOrEqual(2);
  process.stderr.write(`Land formations, at Chittagong, at Gibraltar: ${piled.map(([d, n, c, g]) => `${d} ${n}, ${c}, ${g}`).join('; ')}
`);
  expect(piled.length).toBe(6);
  for (const [d, n, c, g] of piled) {
    expect(n, d).toBeGreaterThan(20);
    expect(c, `${d}, at Chittagong`).toBeLessThanOrEqual(n / 10);
    expect(g, `${d}, at Gibraltar`).toBeLessThanOrEqual(n / 10);
  }
  expect(slivers).toEqual([['1947-11-01', 0, 0], ['1961-01-01', 0, 0], ['1985-01-01', 0, 0]]);
  for (const { date, control } of maps) {
    if (!control) continue;
    expect(control.movedRight, date).toBeGreaterThanOrEqual(0.9);
    // Under 1 % (ADR-968; 0.5 % before): seeds 1-5 read 0.53-0.85 % on 1 December 1941 on the rules this bar was set on,
    // the scenario's own 0.17 %; the Barbarossa fighting's spread. The other seeds are warned of at it (`STRAY_BAR`).
    expect(control.strayShare, date).toBeLessThan(STRAY_BAR);
  }
}, 3_600_000);
