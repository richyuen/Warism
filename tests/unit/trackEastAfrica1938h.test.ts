import { describe, expect, it } from 'vitest';
import type { Admin1Meta } from '../../src/shared/admin1';
import { Terrain } from '../../src/shared/terrain';
import type { TimelineEvent, TimelineFile } from '../../src/sim/data/schemas';
import { project, unproject } from '../../src/sim/data/projection';
import { SIZE_1938 } from '../../src/sim/scenario1938';
import { SEED_1938H, TAGS_1938H, TIMELINE_1938H } from '../../src/sim/scenario1938h';
import { Sim } from '../../src/sim/sim';
import { Domain, type World } from '../../src/sim/world';
import { referenceHolders, referenceOwners } from '../../tools/diag/historyMatch';
import { assets1938 } from '../helpers/earth';

// ROADMAP R246b (ADR-1176; ADR-932's East Africa): on 5 and 19 May 1941 the timeline gave Ethiopia back and Eritrea and
// Somalia to Britain's hands, and left Italy's army there (with the British army in Africa, R246a, it fought on and had
// Eritrea to September 1943) and 127 cells its rings passed by (the Gambela salient, Cape Guardafui, Assab's hills). Now
// the army is taken on the 19th (Amba Alagi), the land is each colony's whole, as the timeline's own maps draw it, and
// British Somaliland is Britain's. Told by the events run on a world, in their order, two days apart as the birth and
// the rest are in the timeline.

type Kind = TimelineEvent['kind'];
type Of<K extends Kind> = Extract<TimelineEvent, { kind: K }>;
type LonLat = readonly [number, number];
const id = (tag: string): number => TAGS_1938H.indexOf(tag) + 1;
const [ITA, GER, ENG, ETH] = [id('ITA'), id('GER'), id('ENG'), id('ETH')];
const quiet = (w: World): void => {
  w.out.events.length = 0;
  w.out.fires.length = 0;
};

const events = TIMELINE_1938H.events;
const all = <K extends Kind>(kind: K, is: (e: Of<K>) => boolean): Of<K>[] => events.filter((e): e is Of<K> => e.kind === kind && is(e as Of<K>));
/** Africa's east: 32 to 52° E, 3° S to 19° N. */
const inEast = ([lon, lat]: LonLat): boolean => lon > 32 && lon < 52 && lat > -3 && lat < 19;
const middle = (ring: readonly LonLat[]): LonLat => [ring.reduce((m, p) => m + p[0], 0) / ring.length, ring.reduce((m, p) => m + p[1], 0) / ring.length];
const eastRing = (ring: readonly LonLat[]): boolean => inEast(middle(ring));
const MAY = '1941-05-19';
const birth = all('born', (e) => e.nation === 'ETH' && e.date === '1941-05-05');
const taken = events.filter((e) => e.date === MAY && (e.kind === 'withdraw' || e.kind === 'occupy') && eastRing(e.ring));
const colonies = all('occupy', (e) => e.date === MAY && e.of.includes('ITA') && eastRing(e.ring));

const assets = assets1938(SIZE_1938.w);
const worldOf = (tl: TimelineFile): Sim => new Sim({ scenario: '1938h', seed: SEED_1938H, assets }, tl);
const placeOf = (w: World, c: number): LonLat => unproject(((c % w.cells.w) + 0.5) / w.cells.w, (Math.floor(c / w.cells.w) + 0.5) / w.cells.h) as [number, number];
const cellOf = (w: World, f: number): number => Math.floor(w.formations.cols.y[f]!) * w.cells.w + ((Math.floor(w.formations.cols.x[f]!) % w.cells.w) + w.cells.w) % w.cells.w;
const cellAt = (w: World, [lon, lat]: LonLat): number => {
  const [u, v] = project(lon, lat);
  return Math.floor(v * w.cells.h) * w.cells.w + Math.floor(u * w.cells.w);
};
/** The land cells `n` owns in Africa's east, in order. */
function landOf(w: World, n: number): number[] {
  const out: number[] = [];
  for (let c = 0; c < w.cells.owner.length; c++) if (w.cells.owner[c] === n && w.cells.terrain[c]! >= Terrain.Plains && inEast(placeOf(w, c))) out.push(c);
  return out;
}
/** The land formations of `n` standing on land in Africa's east. */
function armyOf(w: World, n: number): number[] {
  const out: number[] = [];
  w.formations.forEach((f) => {
    if (w.formations.cols.nation[f] === n && w.rules?.templates[w.formations.cols.template[f]!]?.domain === Domain.land && !w.offLand(f) && inEast(placeOf(w, cellOf(w, f)))) out.push(f);
  });
  return out;
}
function put(w: World, f: number, cell: number): void {
  const c = w.formations.cols;
  [c.x[f], c.y[f]] = w.cellPoint(cell);
  c.moving[f] = 0;
  c.home[f] = 0;
  w.paths.delete(f);
}

/**
 * The events on two days of January 1938 (and those of `later` from the 4th on, a day each), in a war of Italy's and
 * Germany's with Britain; the world in the hour before the 3rd's first, its AI off.
 */
function before(later: TimelineEvent[] = []): Sim {
  const sim = worldOf({
    events: [
      { date: '1938-01-01', kind: 'war', attackers: ['ITA', 'GER'], defenders: ['ENG'], without: ['EGY', 'IRE'] },
      ...birth.map((e) => ({ ...e, date: '1938-01-02' })),
      ...taken.map((e) => ({ ...e, date: '1938-01-03' })),
      ...later.map((e, k) => ({ ...e, date: `1938-01-0${4 + k}` })),
    ],
  });
  sim.step(3, quiet);
  sim.world.settings.aiEnabled = false;
  sim.step(48 - sim.tick, quiet);
  return sim;
}

/** How many of `cells` each nation has by `of`, named. */
function tally(cells: number[], of: ArrayLike<number>): Record<string, number> {
  const m: Record<string, number> = {};
  for (const c of cells) {
    const t = TAGS_1938H[of[c]! - 1] ?? '-';
    m[t] = (m[t] ?? 0) + 1;
  }
  return m;
}

describe("Italy's East Africa on 19 May 1941 (ROADMAP R246b)", () => {
  it('its land: Ethiopia Ethiopia’s, Eritrea and Somalia Italy’s in Britain’s hands, every cell as the map of June 1941 draws it', () => {
    expect(birth.length).toBe(1);
    expect(colonies.length).toBe(2);
    const sim = before();
    const w = sim.world;
    const start = worldOf({ events: [] }).world;
    const land = landOf(start, ITA);
    expect(land.length).toBe(4615);
    // By the map, drawn apart from the events.
    const maps = TIMELINE_1938H.maps!;
    const k = maps.findIndex((m) => m.date === '1941-06-01');
    const meta = JSON.parse(new TextDecoder().decode(assets.admin1Meta)) as Admin1Meta[];
    const { province, terrain, w: W, h: H } = start.cells;
    const owners = referenceOwners(start.cells.owner, province, terrain, meta, maps, k, TAGS_1938H, W, H);
    const holders = referenceHolders(owners, province, terrain, meta, maps[k]!, TAGS_1938H, W, H);
    expect(tally(land, owners)).toEqual({ ETH: 3008, ITA: 1607 });
    // Four cells have no province, so the map's list by country does not name them: the events take them with the rest.
    expect(tally(land, holders)).toEqual({ ETH: 3008, ENG: 1603, ITA: 4 });
    const named = land.filter((c) => province[c] !== 0);
    expect(named.length).toBe(4611);
    sim.step(1, quiet);
    expect(w.track!.next).toBe(w.track!.events.length);
    expect(tally(land, w.cells.owner)).toEqual({ ETH: 3008, ITA: 1607 });
    expect(tally(land, w.cells.controller)).toEqual({ ETH: 3008, ENG: 1607 });
    expect(named.filter((c) => w.cells.owner[c] !== owners[c] || w.cells.controller[c] !== holders[c]).length).toBe(0);
  });

  it('its army: Italy’s formations there are taken, their men lost; Germany’s sent home, their men in the pool; Britain’s stay', () => {
    const sim = before();
    const w = sim.world;
    const c = w.formations.cols;
    // A German division at Asmara, and a British one at Kismayu.
    const germans: number[] = [];
    const british: number[] = [];
    w.formations.forEach((f) => {
      if (w.rules?.templates[c.template[f]!]?.domain !== Domain.land || w.offLand(f) || w.heroes.has(f)) return;
      if (c.nation[f] === GER && germans.length < 1) germans.push(f);
      if (c.nation[f] === ENG && british.length < 1) british.push(f);
    });
    put(w, germans[0]!, cellAt(w, [38.9, 15.3]));
    put(w, british[0]!, cellAt(w, [42.4, -0.2]));
    const italians = armyOf(w, ITA);
    expect(italians.length).toBeGreaterThanOrEqual(5);
    const pool = [w.nations.cols.manpower[ITA]!, w.nations.cols.manpower[GER]!] as const;
    const men = c.strength[germans[0]!]!;
    sim.step(1, quiet);
    expect(armyOf(w, ITA)).toEqual([]);
    for (const f of italians) expect(w.formations.has(f)).toBe(false);
    expect(w.formations.has(germans[0]!)).toBe(false);
    // A captured army's men are not in the pool (a day's own growth of it, no more); a withdrawn one's are.
    expect(w.nations.cols.manpower[ITA]! - pool[0]).toBeLessThan(5000);
    expect(w.nations.cols.manpower[GER]! - pool[1]).toBeGreaterThanOrEqual(men);
    expect(armyOf(w, ENG)).toContain(british[0]!);
  });

  it('British Somaliland, taken by Italy before, is Britain’s again', () => {
    const sim = before();
    const w = sim.world;
    const somaliland = landOf(w, ENG).filter((c) => placeOf(w, c)[1] > 7.9 && placeOf(w, c)[0] > 42 && placeOf(w, c)[0] < 49.5 && placeOf(w, c)[1] < 11.8);
    expect(somaliland.length).toBeGreaterThan(300);
    for (const c of somaliland) w.setController(c, ITA);
    sim.step(1, quiet);
    expect(tally(somaliland, w.cells.controller)).toEqual({ ENG: somaliland.length });
  });

  it('after: held by Britain through Italy’s surrender; Somalia Italy’s in trust (1950), Eritrea Ethiopia’s (1952), each whole', () => {
    const armistice = all('occupy', (e) => e.date === '1943-09-08' && e.by === 'ENG' && eastRing(e.ring));
    const trust = all('occupy', (e) => e.date === '1950-04-01' && e.by === 'ITA' && e.of.includes('ITA') && eastRing(e.ring));
    const eritrea = all('transfer', (e) => e.to === 'ETH' && e.from.includes('ITA') && e.date.startsWith('1952'));
    expect([armistice.length, trust.length, eritrea.length]).toEqual([2, 1, 1]);
    const start = worldOf({ events: [] }).world;
    // Italy's land but Ethiopia's provinces: Eritrea north of 12.2 N, Somalia south of it.
    const codes = start.track!.codes;
    const colony = landOf(start, ITA).filter((c) => start.cells.province[c] === 0 || codes[start.cells.province[c]! - 1]!.adm0 !== 'ETH');
    const eri = colony.filter((c) => placeOf(start, c)[1] > 12.2);
    const som = colony.filter((c) => placeOf(start, c)[1] < 12.2);
    expect([eri.length, som.length]).toEqual([342, 1265]);
    const sim = before([...trust, ...eritrea]);
    const w = sim.world;
    sim.step(1, quiet);
    expect(tally([...eri, ...som], w.cells.controller)).toEqual({ ENG: 1607 });
    // The surrender's two are the first two's land: an Italian cell there by then would be Britain's.
    expect(armistice.map((e) => e.ring)).toEqual(colonies.map((e) => e.ring));
    sim.step(24, quiet);
    expect(tally(som, w.cells.controller)).toEqual({ ITA: 1265 });
    expect(tally(eri, w.cells.controller)).toEqual({ ENG: 342 });
    sim.step(24, quiet);
    expect(tally(eri, w.cells.owner)).toEqual({ ETH: 342 });
    expect(tally(som, w.cells.owner)).toEqual({ ITA: 1265 });
    expect(landOf(w, ITA).length).toBe(1265);
    expect(w.nations.cols.living[ETH]).toBe(1);
  });
});
