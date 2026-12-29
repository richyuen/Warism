/**
 * ROADMAP Batch 91: the wars of a run one by one, and how each ended. A line a war: when it began and how long it was, its
 * leaders and the size of its sides, the men each side had and the share of them it lost, the battles fought in it, the
 * score, and its end:
 *   white     nobody's land changed hands and nobody was bound;
 *   money     the same, the beaten paying (`Wars.dues`);
 *   land      land changed hands: the km² that went from the beaten side's leader to the war's winners, and the share of its land
 *             that is (a beaten state often signs several peaces in one day: each has what its own winners took);
 *   vassal    the beaten leader is the winner's puppet;
 *   gone      the beaten leader is no more;
 *   quiet     it ended with no peace signed (its last one left it).
 * A war inside a realm (`War.inner`: a holder's on its rebels, a vassal's on its overlord) counts with the risings'.
 * Then the sums: wars a decade, how long, the men the beaten lost, how the wars ended, how many were begun on a nation in a war
 * already; the largest state bound or ended by a peace, and the most of its land a state of over SMALL km² gave up by all its peaces
 * of five years (risings' apart); and of the first eight states by income, how many were beaten and what became of them, and the most land any of
 * them lost within five years, to risings too.
 * Of its battles (ROADMAP R527) the JSON has each with its hours, the most men either side had in it, who won and what each lost; the sums have the wars whose
 * sides had ARMY men or more each, how many of them had a battle, and how long the middle one was.
 * Of its sieges (ROADMAP R528), the risings' with them, the JSON has each with its fortress, its days, the most men before it and how it ended; the sums have how many
 * were told of, fell, were raised and were ended by a peace, and the days of those that fell.
 *
 * Of the states that unite (ROADMAP R529) the JSON has each thing that came of it with its day: a friend that offered its help, a keeper beaten, a price paid, a state that joined, the name.
 *
 * Of what its draw brings (`risings.json`, ROADMAP R536) the JSON has each that came with its day and its nation, the help that came to it too.
 *
 * With `--lands` (ROADMAP R535) the land of the first eight realms, a state with its vassals, on each New Year's Day and on the last day, in thousand km².
 *
 * Usage: npx tsx tools/diag/warList.ts --seeds 1,2,3 [--years 10] [--world 1848|1805] [--size S|M|L|XL] [--lines] [--lands] [--json <file>]
 */
import { writeFileSync } from 'node:fs';
import { EventKind, RISING_HELP } from '../../src/shared/events';
import type { ScenarioId } from '../../src/shared/protocol';
import { Sim } from '../../src/sim/sim';
import { siegesNow } from '../../src/sim/systems/sieges';
import { menOf } from '../../src/sim/systems/war';
import { loadAssets, tagsOf } from '../headless/assets';

const arg = (k: string, d: string): string => {
  const i = process.argv.indexOf(`--${k}`);
  return i >= 0 ? process.argv[i + 1]! : d;
};
const seeds = arg('seeds', '1').split(',').map(Number);
const years = Number(arg('years', '10'));
const world = arg('world', '1848') as ScenarioId;
const size = arg('size', '');
const lines = process.argv.includes('--lines');
const tellLands = process.argv.includes('--lands');
const out = arg('json', '');

export interface WarRow {
  seed: number;
  id: number;
  from: number;
  days: number;
  a: string;
  d: string;
  na: number;
  nd: number;
  /** All who were in it on either side, the leaders of its first day first. */
  sides: [string[], string[]];
  men: [number, number];
  lost: [number, number];
  battles: number;
  /** Its battles, in order: the hour each began and how many it lasted (-1: not over), the most men each side of the war had in it, its winner ('': none), and the men each side lost. */
  fights: { from: number; hours: number; men: [number, number]; won: string; lost: [number, number] }[];
  score: number;
  won: string;
  beaten: string;
  end: 'white' | 'money' | 'land' | 'vassal' | 'gone' | 'quiet' | 'on';
  km2: number;
  share: number;
  /** The beaten leader's land that day. */
  had: number;
  /** Whether it pays the winners after it. */
  pays: boolean;
  great: boolean;
  rising: boolean;
  /** Declared on a nation that was in a war (a rising's aside) already. */
  pile: boolean;
}
/** The least share of its land one of the first eight kept over five years (0: it was gone), and which it was. */
export interface Fall {
  seed: number;
  who: string;
  kept: number;
}
/** A state of at most this many km² may be ended by a peace (ROADMAP R526), and is not counted among those that lost land. */
const SMALL = 40_000;
/** The states that count as the powers here: the first by income. */
const GREAT = 8;
const WINDOW_MONTHS = 60;
/** A war whose sides had this many men each is one of armies. */
const ARMY = 30_000;

const middle = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? NaN : s.length % 2 === 1 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};

/** A siege: of which fortress, whose and by whom, the day it began and how many it lasted, the men in it as it began and the most before it, and its end ('quiet': raised before it was told of). */
export interface SiegeRow {
  seed: number;
  fort: string;
  of: string;
  by: string;
  from: number;
  days: number;
  inside: number;
  men: number;
  end: 'fell' | 'raised' | 'peace' | 'quiet' | 'on';
  rising: boolean;
}

/** What came of a union: on which day, of which (`unions.json`'s id), what and who (`a`, `b` as the event has them). */
export interface UnionRow {
  seed: number;
  day: number;
  union: string;
  what: 'friend' | 'beaten' | 'paid' | 'joined' | 'named';
  a: string;
  b: string;
}
const UNION_KINDS = new Map<number, UnionRow['what']>([[EventKind.FriendStands, 'friend'], [EventKind.KeeperBeaten, 'beaten'], [EventKind.FriendPaid, 'paid'], [EventKind.UnionNamed, 'named']]);
const UNION_LINE: Record<UnionRow['what'], string> = { friend: 'stands by', beaten: 'beaten, for', paid: 'has its price of', joined: 'joins', named: 'has its name' };

/** What the scenario's draw brought (`risings.json`): the rising or the war by its id, `.<nation>` where that one came to its help, `.over` for its end. */
export interface DrawnRow {
  seed: number;
  day: number;
  id: string;
  nation: string;
}

/** The land of each realm of over SMALL km² on a day: its own, and with its vassals'. */
export interface LandRow {
  seed: number;
  day: string;
  of: Record<string, [own: number, realm: number]>;
}

const rows: WarRow[] = [];
const lands: LandRow[] = [];
const falls: Fall[] = [];
const unions: UnionRow[] = [];
const drawn: DrawnRow[] = [];
const sieges: SiegeRow[] = [];
const tag = tagsOf(world);
for (const seed of seeds) {
  const t0 = performance.now();
  const sim = new Sim({ scenario: world, seed, assets: loadAssets(world, size || undefined), ...(size ? { options: { size } } : {}) });
  const w = sim.world;
  const nc = w.nations.cols;
  const date = (day: number): string => new Date((w.startDay + day) * 864e5).toISOString().slice(0, 10);
  interface Open {
    row: WarRow;
    startMen: [number, number];
    leaders: [number, number];
  }
  const open = new Map<number, Open>();
  /** The battles going on, by number: the war's record of each, and which camp is the war's first side; null: of no war at hand. */
  const battles = new Map<number, { fight: WarRow['fights'][number]; camp: 0 | 1 } | null>();
  /** The sieges going on, by fortress. */
  const besieged = new Map<number, { row: SiegeRow; since: number; told: boolean }>();
  /** Every hour: the sieges that began and ended. The world counts them every six hours, and its clock is an hour on when we look. */
  const watchSieges = (): void => {
    if (!w.forts || w.tick % 6 !== 1 || (w.sieges.length === 0 && besieged.size === 0)) return;
    const ends = new Map<number, number>();
    for (let i = 0; i < w.out.events.length; i += 6) if (w.out.events[i + 1] === EventKind.FortressFell || w.out.events[i + 1] === EventKind.SiegeRaised) ends.set(w.out.events[i + 2]!, w.out.events[i + 1]!);
    for (const { s, f, men, inside } of siegesNow(w)) {
      let b = besieged.get(s.fort);
      if (!b || b.since !== s.since) {
        const war = w.wars.between(s.of, s.by)?.war;
        const row: SiegeRow = { seed, fort: f.name, of: tag(s.of), by: tag(s.by), from: Math.floor(s.since / 24), days: 0, inside: Math.round(inside), men: 0, end: 'on', rising: war?.rising !== undefined || war?.inner === true };
        besieged.set(s.fort, (b = { row, since: s.since, told: false }));
        sieges.push(row);
      }
      b.told = s.told;
      b.row.by = tag(s.by);
      b.row.days = (w.tick - s.since) / 24;
      b.row.men = Math.max(b.row.men, Math.round(men));
    }
    for (const [fort, b] of besieged) {
      if (w.sieges.some((s) => s.fort === fort && s.since === b.since)) continue;
      b.row.days = (w.tick - b.since) / 24;
      b.row.end = ends.get(fort) === EventKind.FortressFell ? 'fell' : ends.get(fort) === EventKind.SiegeRaised ? 'raised' : b.told ? 'peace' : 'quiet';
      besieged.delete(fort);
    }
  };
  /** Every hour: the battles that began, their men, and those that ended. */
  const watch = (): void => {
    watchSieges();
    for (const m of w.battles.majors) {
      if (!battles.has(m.id)) {
        const war = w.wars.list.find((x) => [0, 1].some((k) => m.camps[k]!.some((n) => x.sides[0].includes(n)) && m.camps[1 - k]!.some((n) => x.sides[1].includes(n))));
        const o = war && open.get(war.id);
        const fight: WarRow['fights'][number] = { from: w.tick, hours: -1, men: [0, 0], won: '', lost: [0, 0] };
        o?.row.fights.push(fight);
        battles.set(m.id, o ? { fight, camp: m.camps[0].some((n) => war!.sides[0].includes(n)) ? 0 : 1 } : null);
      }
      const b = battles.get(m.id);
      if (b) for (const s of [0, 1] as const) b.fight.men[s] = Math.max(b.fight.men[s], Math.round(m.men[s === 0 ? b.camp : ((1 - b.camp) as 0 | 1)]));
    }
    const e = w.out.events;
    for (let i = 0; i < e.length; i += 6) {
      if (e[i + 1] === EventKind.Rising) {
        const [help, k] = [Math.floor((e[i + 2]! - 1) / RISING_HELP), (e[i + 2]! - 1) % RISING_HELP];
        drawn.push({ seed, day: Math.floor(e[i]! / 24), id: `${w.risings?.defs[k >> 1]?.id ?? k}${help > 0 ? `.${tag(e[i + 3]!)}` : (k & 1) === 1 ? '.over' : ''}`, nation: tag(e[i + 3]!) });
      }
      const what = UNION_KINDS.get(e[i + 1]!);
      if (what) unions.push({ seed, day: Math.floor(e[i]! / 24), union: w.unions?.ledBy(e[i + (what === 'named' ? 2 : 3)]!)?.key ?? '', what, a: tag(e[i + 2]!), b: what === 'named' ? '' : tag(e[i + 3]!) });
      // A state's joining is an annexation with its union's number and no place (`unions.ts`).
      if (e[i + 1] === EventKind.NationAnnexed && e[i + 4]! > 0 && Number.isNaN(e[i + 5]!)) unions.push({ seed, day: Math.floor(e[i]! / 24), union: w.unions?.list[e[i + 4]! - 1]?.key ?? '', what: 'joined', a: tag(e[i + 2]!), b: tag(e[i + 3]!) });
      if (e[i + 1] !== EventKind.MajorBattleEnded) continue;
      const b = battles.get(e[i + 2]!);
      if (!b) continue;
      b.fight.hours = e[i]! - b.fight.from + 1;
      const won = e[i + 3]!;
      b.fight.won = won !== 0 ? tag(won) : '';
      const x = won !== 0 && e[i + 7] === EventKind.BattleToll ? [e[i + 10]!, e[i + 11]!] : null;
      const first = w.wars.list.some((y) => y.sides[0].includes(won));
      if (x) b.fight.lost = (first ? x : [x[1]!, x[0]!]).map(Math.round) as [number, number];
    }
    e.length = 0;
    w.out.fires.length = 0;
  };
  const mine: WarRow[] = [];
  const days = Math.round(years * 365.25);
  const firstEight = (): number[] => {
    const byIncome: [number, number][] = [];
    w.nations.forEach((n) => {
      if (nc.living[n] === 1 && nc.overlord[n] === 0) byIncome.push([nc.income[n]!, n]);
    });
    return byIncome.sort((x, y) => y[0] - x[0] || x[1] - y[1]).slice(0, GREAT).map(([, n]) => n);
  };
  /** By month (of 30 days): each nation's land, and the first eight. */
  const months: { owned: Uint32Array; greats: number[] }[] = [];
  let worst: Fall = { seed, who: '', kept: 1 };
  /** The map's owners as the day began. */
  let owner = new Uint16Array(0);
  let peacesSeen = -1;
  const noteLands = (day: number): void => {
    const { owned } = w.landCounts();
    const realm = new Map<number, number>();
    w.nations.forEach((n) => {
      let top = n;
      for (let k = 0; k < 4 && nc.overlord[top] !== 0; k++) top = nc.overlord[top]!;
      realm.set(top, (realm.get(top) ?? 0) + owned[n]!);
    });
    const of = Object.fromEntries([...realm].filter(([, km2]) => km2 > SMALL).sort((x, y) => y[1] - x[1]).map(([n, km2]) => [tag(n), [Math.round(owned[n]!), Math.round(km2)]])) as LandRow['of'];
    lands.push({ seed, day: date(day), of });
  };
  for (let day = 0; day < days; day++) {
    if (date(day).endsWith('-01-01')) noteLands(day);
    if (day % 30 === 0) {
      const owned = w.landCounts().owned.slice(0, w.nations.highWater);
      months.push({ owned, greats: firstEight() });
      for (let m = Math.max(0, months.length - 1 - WINDOW_MONTHS); m < months.length - 1; m++) {
        for (const n of months[m]!.greats) {
          const kept = nc.living[n] !== 1 ? 0 : owned[n]! / Math.max(1, months[m]!.owned[n]!);
          if (kept < worst.kept) worst = { seed, who: tag(n), kept };
        }
      }
    }
    const greats = new Set(open.size > 0 ? firstEight() : []);
    const owned = open.size > 0 ? w.landCounts().owned.slice(0, w.nations.highWater) : null;
    const men = open.size > 0 ? menOf(w) : null;
    const before = new Map(w.wars.list.map((x) => [x.id, [[...x.sides[0]], [...x.sides[1]]] as [number[], number[]]]));
    if (open.size > 0) {
      if (owner.length === 0) owner = w.cells.owner.slice();
      else owner.set(w.cells.owner);
    }
    const inWar = new Set(w.wars.list.filter((x) => !x.rising).flatMap((x) => x.sides.flat()));
    sim.step(24, watch);
    /** The km² of the day that went from nation `from` to one of `to`. */
    const went = (from: number, to: readonly number[]): number => {
      const { rowKm2 } = w.landCounts();
      const cw = w.cells.w;
      const now = w.cells.owner;
      let km2 = 0;
      for (let c = 0; c < owner.length; c++) if (owner[c] === from && now[c] !== from && to.includes(now[c]!)) km2 += rowKm2[Math.floor(c / cw)]!;
      return km2;
    };
    // The wars that ended in the day.
    for (const [id, o] of open) {
      if (w.wars.list.some((x) => x.id === id)) continue;
      const r = o.row;
      const sides = before.get(id)!;
      r.days = day - r.from;
      const of = (s: 0 | 1): number => sides[s].reduce((t, n) => t + (men!.get(n) ?? 0), 0);
      r.lost = ([0, 1] as const).map((s) => (o.startMen[s] > 0 ? Math.max(0, 1 - of(s) / o.startMen[s]) : 0)) as [number, number];
      const p = w.peaces.findLast((x) => x.tick > peacesSeen && ((x.a === o.leaders[0] && x.b === o.leaders[1]) || (x.a === o.leaders[1] && x.b === o.leaders[0])));
      if (!p) r.end = 'quiet';
      else {
        const [win, lose] = [p.a, p.b];
        r.won = tag(win);
        r.beaten = tag(lose);
        r.score = p.lead;
        r.great = greats.has(lose);
        r.km2 = went(lose, p.won);
        r.had = owned![lose] ?? 0;
        r.share = r.km2 / Math.max(1, r.had);
        const pays = (r.pays = w.wars.dues.some((x) => x.from === lose && p.won.includes(x.to)));
        r.end = nc.living[lose] !== 1 ? 'gone' : nc.overlord[lose] === win ? 'vassal' : r.km2 > 0 ? 'land' : pays ? 'money' : 'white';
      }
      open.delete(id);
    }
    peacesSeen = w.tick - 1;
    for (const x of w.wars.list) {
      let o = open.get(x.id);
      if (!o) {
        const row: WarRow = {
          seed, id: x.id, from: day, days: 0, a: tag(x.sides[0][0]!), d: tag(x.sides[1][0]!), na: x.sides[0].length, nd: x.sides[1].length, sides: [[], []], men: [0, 0], lost: [0, 0], battles: 0, fights: [], score: 0, won: '', beaten: '', end: 'on',
          km2: 0, share: 0, had: 0, pays: false, great: false, rising: x.rising !== undefined || x.inner === true, pile: !x.rising && x.sides[1].some((n) => inWar.has(n)),
        };
        const now = menOf(w);
        const of = (s: 0 | 1): number => x.sides[s].reduce((t, n) => t + (now.get(n) ?? 0), 0);
        o = { row, startMen: [of(0), of(1)], leaders: [x.sides[0][0]!, x.sides[1][0]!] };
        row.men = [...o.startMen];
        open.set(x.id, o);
        mine.push(row);
      }
      for (const s of [0, 1] as const) for (const n of x.sides[s]) if (!o.row.sides[s].includes(tag(n))) o.row.sides[s].push(tag(n));
      o.row.na = Math.max(o.row.na, x.sides[0].length);
      o.row.nd = Math.max(o.row.nd, x.sides[1].length);
    }
  }
  noteLands(days);
  if (tellLands) for (const l of lands.filter((x) => x.seed === seed)) console.log(`${seed} ${l.day} ${Object.entries(l.of).slice(0, GREAT).map(([t, [own, realm]]) => `${t} ${Math.round(own / 1000)}${realm > own ? ` (${Math.round(realm / 1000)})` : ''}`).join(', ')}`);
  if (lines) for (const s of sieges.filter((x) => x.seed === seed && x.end !== 'quiet')) console.log(`${seed} ${date(s.from)} ${s.days.toFixed(0).padStart(4)} d ${s.fort}, ${s.of}'s with ${(s.inside / 1000).toFixed(1)}k in it, by ${s.by}'s ${Math.round(s.men / 1000)}k${s.rising ? ' (rising)' : ''}: ${s.end}`);
  if (lines) for (const x of drawn.filter((y) => y.seed === seed)) console.log(`${seed} ${date(x.day)} ${x.id}: ${x.nation}`);
  if (lines) for (const u of unions.filter((x) => x.seed === seed)) console.log(`${seed} ${date(u.day)} ${u.union}: ${u.a} ${UNION_LINE[u.what]} ${u.b}`);
  for (const r of mine) r.battles = r.fights.length;
  rows.push(...mine);
  falls.push(worst);
  if (lines) {
    const pct = (x: number): string => `${Math.round(100 * x)} %`;
    for (const r of mine) {
      console.log(
        `${seed} ${date(r.from)} ${String(r.days).padStart(4)} d ${r.a}${r.na > 1 ? `+${r.na - 1}` : ''} on ${r.d}${r.nd > 1 ? `+${r.nd - 1}` : ''}${r.rising ? ' (rising)' : ''}: ` +
          `${Math.round(r.men[0] / 1000)}k lost ${pct(r.lost[0])} / ${Math.round(r.men[1] / 1000)}k lost ${pct(r.lost[1])}, ${r.battles} battles; ` +
          (r.end === 'on' ? 'goes on' : r.end === 'quiet' ? 'quiet' : `${r.won} over ${r.beaten}${r.great ? '*' : ''} at ${r.score}: ${r.end}${r.km2 > 0 ? ` ${Math.round(r.km2 / 1000)}k km² (${pct(r.share)})` : ''}${r.pays && r.end === 'land' ? ' and money' : ''}`),
      );
    }
  }
  console.log(`# seed ${seed}: ${mine.length} wars in ${years} years, ${Math.round((performance.now() - t0) / 1000)} s; of the first eight ${worst.who || 'none'} fell furthest in five years, by ${Math.round(100 * (1 - worst.kept))} %`);
}

const begun = rows.filter((r) => !r.rising);
const done = begun.filter((r) => r.end !== 'on');
const signed = done.filter((r) => r.end !== 'quiet');
const lostBy = (r: WarRow): number => (r.beaten === r.a ? r.lost[0] : r.lost[1]);
const count = (k: WarRow['end'], of: WarRow[] = done): number => of.filter((r) => r.end === k).length;
const greatsBeaten = signed.filter((r) => r.great);
const least = falls.reduce((a, b) => (b.kept < a.kept ? b : a));
const ended = signed.filter((r) => r.end === 'vassal' || r.end === 'gone').reduce((a, b) => (b.had > a.had ? b : a), { had: 0, beaten: 'none', seed: 0 });
/** The land a state gave up by the peaces of the five years from each of its peaces, of what it had at the first. */
const gave = signed.filter((r) => r.had > SMALL).map((r) => {
  const day = r.from + r.days;
  const of = signed.filter((o) => o.seed === r.seed && o.beaten === r.beaten && o.from + o.days >= day && o.from + o.days - day <= 5 * 365);
  return { r, x: of.reduce((s, o) => s + o.km2, 0) / Math.max(1, r.had) };
});
/** The wars of two armies, and the battles of all. */
const armies = done.filter((r) => Math.min(...r.men) >= ARMY);
const fights = done.flatMap((r) => r.fights).filter((x) => x.hours >= 0);
const most = gave.reduce((a, b) => (b.x > a.x ? b : a), { r: { beaten: 'none', seed: 0 }, x: 0 });
console.log(
  `# ${done.length} wars ended (risings apart) on ${seeds.length} seeds: ${((10 * begun.length) / (seeds.length * years)).toFixed(1)} a decade begun, ${Math.round((100 * begun.filter((r) => r.pile).length) / Math.max(1, begun.length))} % of them on a nation at war already; ` +
    `middle length ${middle(done.map((r) => r.days))} days; the beaten lost ${Math.round(100 * middle(signed.map(lostBy)))} % of their men (middle); battles a war ${(done.reduce((s, r) => s + r.battles, 0) / Math.max(1, done.length)).toFixed(2)}, the middle one ${middle(fights.map((x) => x.hours))} hours with ${Math.round(middle(fights.map((x) => x.men[0] + x.men[1])) / 1000)}k men; ` +
    `of ${armies.length} wars of two sides of ${ARMY / 1000}k men or more ${armies.filter((r) => r.battles > 0).length} had a battle; ` +
    `white ${count('white')}, money ${count('money')}, land ${count('land')} (${done.filter((r) => r.end === 'land' && r.pays).length} with money), vassal ${count('vassal')}, gone ${count('gone')}, quiet ${count('quiet')}; ` +
    `the largest bound or ended ${Math.round(ended.had / 1000)}k km² (${ended.beaten}, seed ${ended.seed}); the most given up by the peaces of five years ${Math.round(100 * most.x)} % (${most.r.beaten}, seed ${most.r.seed}); ` +
    `of the first eight beaten ${greatsBeaten.length}: vassal ${count('vassal', greatsBeaten)}, gone ${count('gone', greatsBeaten)}; the most land one of them lost in five years ${Math.round(100 * (1 - least.kept))} % (${least.who}, seed ${least.seed})`,
);
const told = sieges.filter((s) => s.end !== 'quiet' && s.end !== 'on');
const fell = told.filter((s) => s.end === 'fell').map((s) => s.days).sort((a, b) => a - b);
console.log(
  `# ${told.length} sieges told of and over (${told.filter((s) => s.rising).length} of a rising's war): ${fell.length} fell, after ${fell.length > 0 ? `${Math.round(middle(fell))} days (middle; the shortest ${Math.round(fell[0]!)}, the longest ${Math.round(fell.at(-1)!)})` : 'none'}; ` +
    `raised ${told.filter((s) => s.end === 'raised').length}, ended by a peace ${told.filter((s) => s.end === 'peace').length}; ${sieges.filter((s) => s.end === 'quiet').length} more were over within three days`,
);
if (out) writeFileSync(out, JSON.stringify({ rows, falls, sieges, unions, drawn, lands }));
