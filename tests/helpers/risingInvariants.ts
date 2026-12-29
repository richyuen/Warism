import { EventKind, RISING_HELP } from '../../src/shared/events';
import { NATIONS_1848, TEMPLATES_1848 } from '../../src/sim/scenario1848';
import { shelterOf } from '../../src/sim/fortresses';
import { Sim } from '../../src/sim/sim';
import { Domain, navOf, type World } from '../../src/sim/world';
import { loadAssets, tagsOf } from '../../tools/headless/assets';
import { BattleBook } from './battleInvariants';
import { SiegeBook } from './siegeInvariants';
import { UnionBook } from './unionInvariants';
import { Breaks, membersOf, silentExits, useTags, worldBreaks } from './diploInvariants';

// ROADMAP R521, ADR-1411 (as ADR-803 asks of every feature that brings rules): the rules of the risings of 1848, checked
// together on every day of a run. They come, are helped and are ended at a day's first hour, so the world is kept as it was
// before that hour and read again after it.
//   drawn   nothing comes that the seed did not draw, nor on another day, nor twice; an end is told of a government that took
//           another name alone, a power's coming of one that is then in the war;
//   rise    it comes in a town held by those it rises against; a people that rises holds land its ruler held the hour before and nobody else's; of the ruler's formations on that
//           land the share of the file goes over and no other, those that do not stand off it or in a fortress there that is still their side's (R528), none is
//           lost and none made but those the draw raises; who was in such a fortress is in it still, and its ruler's;
//   side    in a rising's war are the risen, the one they rose from, their puppets, and those who came for it in their time;
//           never the player's nation;
//   lost    no such war outlasts a day's first hour with the risen gone;
//   terms   at its peace no land of one who came to help changes hands, the risen win their own land alone, and a people that
//           is gone holds none; nor does anybody's land change hands where a government is put back or a vassal broke away;
//   truce   who went home alive is at war with none of those it fought in it, and has a truce with one;
//   pledge  what it broke of the pledges stands again at its peace, between two that live, are free and at peace;
//   armist  when the last of those beside the risen has gone home, the risen hold no land of their ruler's but their own;
//   name    a nation bears no name of the file but one the file gives it: that of its rising, or of the union it leads (R529).
// And of the war and peace checker (`diploInvariants.ts`), each day: `held`, `realm` and `exit`; and of the battles' (`battleInvariants.ts`) and the sieges' (`siegeInvariants.ts`), each hour.

export const tag1848 = tagsOf('1848');
export const id1848 = (t: string): number => NATIONS_1848.findIndex((n) => n.tag === t) + 1;

interface Was {
  tick: number;
  owner: Uint16Array;
  controller: Uint16Array;
  men: Map<number, { nation: number; cell: number }>;
  wars: { id: number; of: number; end: string; friends: number[]; sides: [number[], number[]]; lapsed: (readonly [number, number])[] }[];
  living: Set<number>;
}

const cellAt = (w: World, i: number): number => {
  const f = w.formations.cols;
  return Math.floor(f.y[i]!) * w.cells.w + (((Math.floor(f.x[i]!) % w.cells.w) + w.cells.w) % w.cells.w);
};
const onLand = (w: World, i: number): boolean => w.rules!.templates[w.formations.cols.template[i]!]!.domain === Domain.land && !w.heroes.has(i) && !w.offLand(i);

/** Whether the coming hour may see a rising, help, or the end of a rising's war: only then is the world kept. */
function eventful(w: World): boolean {
  const { tick } = w;
  if (w.wars.list.some((x) => x.rising)) return true;
  return w.risings!.of(w).some((x) => x.tick === tick || x.ends === tick || x.help.some((h) => h.tick === tick || h.until === tick));
}

function keep(w: World): Was {
  const men = new Map<number, { nation: number; cell: number }>();
  w.formations.forEach((i) => {
    if (onLand(w, i)) men.set(i, { nation: w.formations.cols.nation[i]!, cell: cellAt(w, i) });
  });
  const living = new Set<number>();
  w.nations.forEach((n) => {
    if (w.nations.cols.living[n] === 1) living.add(n);
  });
  const wars = w.wars.list.flatMap((x) =>
    x.rising ? [{ id: x.id, of: x.rising.of, end: x.rising.end, friends: [...x.rising.friends], sides: [[...x.sides[0]], [...x.sides[1]]] as [number[], number[]], lapsed: [...x.rising.lapsed] }] : [],
  );
  return { tick: w.tick, owner: w.cells.owner.slice(), controller: w.cells.controller.slice(), men, wars, living };
}

/** The names borne that no rising and no union gives. (When a union's lead comes to its name is for the unions' checker.) */
export function nameBreaks(w: World): string[] {
  const r = w.risings!;
  const out: string[] = [];
  for (const [n, as] of w.identities) {
    const names = r.defs.flatMap((d) => [...(r.nation(d.nation) === n && d.kind === 'government' && d.as ? [d.as] : []), ...(d.help ?? []).flatMap((h) => (h.as && r.nation(h.nation) === n ? [h.as] : []))]);
    if (!names.includes(as) && w.unions?.ledBy(n)?.as !== as) out.push(`name: ${tag1848(n)} bears ${as}`);
  }
  return out;
}

/** The lines the day's first hour broke: `was` the world before it (null: nothing was due), `told` what of the draw was told before. */
function hourBreaks(w: World, was: Was | null, events: readonly number[], told: Set<number>): string[] {
  const out: string[] = [];
  const r = w.risings!;
  const drawn = r.of(w);
  const nc = w.nations.cols;
  const { owner, controller, province } = w.cells;
  const alive = (n: number): boolean => w.nations.has(n) && nc.living[n] === 1;
  const own = (n: number): Set<number> => new Set(w.provinces.provincesOf(n));

  const rows: { kind: number; a: number; b: number }[] = [];
  for (let i = 0; i + 5 < events.length; i += 6) rows.push({ kind: events[i + 1]!, a: events[i + 2]!, b: events[i + 3]! });
  const peaces = rows.filter((e) => e.kind === EventKind.PeaceSigned);

  for (const { a, b } of rows.filter((e) => e.kind === EventKind.Rising)) {
    const [what, help] = [(a - 1) % RISING_HELP, Math.floor((a - 1) / RISING_HELP)];
    const [row, over] = [what >> 1, (what & 1) === 1];
    const def = r.defs[row];
    const x = drawn.find((d) => d.index === row);
    if (help > 0) {
      const h = x?.help.find((y) => y.def === def?.help?.[help - 1]);
      if (!h || !h.def.tell || h.tick !== w.tick - 1 || r.nation(h.def.nation) !== b || told.has(a)) out.push(`drawn: ${def?.id ?? row}: ${tag1848(b)} told as coming, not as drawn`);
      if (was && !w.wars.list.some((y) => y.rising?.of === r.nation(def?.nation ?? '') && y.rising.friends.includes(b))) out.push(`drawn: ${def?.id ?? row}: ${tag1848(b)} told as coming and not in its war`);
      told.add(a);
      continue;
    }
    if (!def || !x) out.push(`drawn: rising ${def?.id ?? row} came and was not drawn`);
    else if (over && (def.kind !== 'government' || def.as === undefined)) out.push(`drawn: an end told of ${def.id}, which took no name`);
    else if (!over && x.tick !== w.tick - 1) out.push(`drawn: ${def.id} came at ${w.tick - 1}, drawn for ${x.tick}`);
    else if (told.has(a)) out.push(`drawn: ${def.id}${over ? '.over' : ''} came twice`);
    if (def && b !== r.nation(def.nation)) out.push(`drawn: ${def.id} told of ${tag1848(b)}`);
    if (!over && def && was) {
      const [seat, of] = [navOf(w).graph.centre[r.province(def.seat)] ?? -1, r.nation(def.kind === 'people' ? def.from : def.nation)];
      if (was.owner[seat] !== of || was.controller[seat] !== of) out.push(`rise: ${def.id} came in a town ${tag1848(of)} did not hold`);
    }
    told.add(a);
    if (!over && def?.kind === 'people' && x && was) out.push(...riseBreaks(w, was, def.id, r.nation(def.nation), r.nation(def.from), def.over, x.raises));
  }

  const now = new Map(w.wars.list.map((x) => [x.id, x]));
  for (const war of w.wars.list) {
    const c = war.rising;
    if (!c) continue;
    if (!alive(c.of)) out.push(`lost: war ${war.id} goes on with ${tag1848(c.of)} gone`);
    const [theirs, against] = war.sides[0].includes(c.of) ? war.sides : [war.sides[1], war.sides[0]];
    if (!theirs.includes(c.of)) out.push(`side: ${tag1848(c.of)} is not in the war of its rising`);
    // Of a government put back there is no ruler: those against it are all friends.
    const ruler = c.end === 'restored' ? 0 : (against.find((m) => !c.friends.includes(m)) ?? 0);
    for (const side of war.sides) {
      for (const m of side) {
        const head = nc.overlord[m] || m;
        if (m === c.of || head === c.of || m === ruler || (ruler !== 0 && head === ruler)) continue;
        if (!c.friends.includes(m)) out.push(`side: ${tag1848(m)} in the war of ${tag1848(c.of)}, for whom it did not come`);
        else if (!drawn.some((x) => r.nation(x.def.nation) === c.of && x.help.some((h) => (r.nation(h.def.nation) === m || r.nation(h.def.nation) === head) && h.tick < w.tick && w.tick <= h.until)))
          out.push(`side: ${tag1848(m)} in the war of ${tag1848(c.of)} out of its time`);
      }
    }
  }

  out.push(...nameBreaks(w));

  if (!was) return out;
  for (const war of was.wars) {
    const is = now.get(war.id);
    const [theirs, against] = war.sides[0].includes(war.of) ? war.sides : [war.sides[1], war.sides[0]];
    const foe = against.find((m) => !war.friends.includes(m)) ?? 0;
    // Who left it: a truce, and no war with those it fought.
    for (const m of war.friends) {
      const side: number = war.sides[0].includes(m) ? 0 : war.sides[1].includes(m) ? 1 : -1;
      if (side < 0 || !alive(m) || is?.sides[side]?.includes(m) || nc.overlord[m] !== 0) continue;
      const foes = (side === 0 ? war.sides[1] : war.sides[0]).filter(alive);
      if (foes.some((f) => w.wars.atWar(m, f))) out.push(`truce: ${tag1848(m)} left the war of ${tag1848(war.of)} and is at war with a foe of it`);
      else if (foes.length > 0 && !foes.some((f) => w.wars.truces.some((t) => (t.a === m && t.b === f) || (t.a === f && t.b === m)) || nc.overlord[f] === m)) out.push(`truce: ${tag1848(m)} left the war of ${tag1848(war.of)} with no truce`);
    }
    if (is) {
      if (theirs.length > 1 && is.sides.some((side) => side.length === 1 && side[0] === war.of) && war.end !== 'restored') {
        const mine = own(war.of);
        let n = 0;
        for (let c = 0; c < owner.length; c++) if (owner[c] === foe && controller[c] === war.of && !mine.has(province[c]!)) n++;
        if (n > 0 && drawn.some((x) => r.nation(x.def.nation) === war.of && x.help.some((h) => !h.def.against && h.until === was.tick))) out.push(`armist: ${tag1848(war.of)} holds ${n} cells of ${tag1848(foe)} beyond its own, its help gone home`);
      }
      continue;
    }
    // Over: by a peace of the hour, or with the last of a side.
    const others = peaces.filter((p) => ![...war.sides[0], ...war.sides[1]].includes(p.a) || ![...war.sides[0], ...war.sides[1]].includes(p.b)).flatMap((p) => [p.a, p.b]);
    const won = peaces.some((p) => p.a === theirs[0] && against.includes(p.b));
    const mine = own(war.of);
    const seen = new Set<string>();
    let [held, beyond] = [0, 0];
    for (let c = 0; c < owner.length; c++) {
      const [a, b] = [was.owner[c]!, owner[c]!];
      if (b === war.of) held++;
      if (a === b) continue;
      for (const m of war.friends) if ((a === m || b === m) && was.living.has(m) && !others.includes(m)) seen.add(`terms: land of ${tag1848(a)} went to ${tag1848(b)} at the peace of the war ${tag1848(m)} came to`);
      if (won && b === war.of && a === foe && !mine.has(province[c]!)) beyond++;
      if (war.end !== 'land' && (a === war.of || b === war.of) && !others.includes(war.of)) seen.add(`terms: land of ${tag1848(a)} went to ${tag1848(b)} where ${war.end === 'vassal' ? 'a vassal broke away' : 'a government was put back'}`);
    }
    out.push(...seen);
    if (beyond > 0) out.push(`terms: ${tag1848(war.of)} won ${beyond} cells of ${tag1848(foe)} that are not its own`);
    if (!alive(war.of) && held > 0) out.push(`terms: ${tag1848(war.of)} is gone and holds ${held} cells`);
    for (const [g, t] of war.lapsed) {
      if (!alive(g) || !alive(t) || nc.overlord[g] !== 0 || nc.overlord[t] !== 0 || w.wars.atWar(g, t) || w.alliances.allied(g, t)) continue;
      // Beaten for the union of its people, it guarantees that one no more (ROADMAP R529; `keeper` of `unionInvariants.ts` has the other side of it).
      if (w.unions?.list.some((u) => u.states.includes(t) && w.united[u.id - 1]?.beaten.includes(g))) continue;
      if (!w.alliances.guarantees.some((x) => x.guarantor === g && x.target === t)) out.push(`pledge: ${tag1848(g)}'s to ${tag1848(t)} did not come back with the peace of ${tag1848(war.of)}`);
    }
  }
  return out;
}

/** The day `n` rose from `h`: whose land it has, and where the garrison is now. */
function riseBreaks(w: World, was: Was, id: string, n: number, h: number, over: number, raises: readonly (readonly [string, number])[]): string[] {
  const out: string[] = [];
  const { owner } = w.cells;
  const f = w.formations.cols;
  const from = new Set<number>();
  let land = 0;
  for (let c = 0; c < owner.length; c++) {
    if (owner[c] !== n) continue;
    from.add(was.owner[c]!);
    land++;
  }
  if (land === 0) out.push(`rise: ${id} and ${tag1848(n)} holds no land`);
  for (const o of from) if (o !== h) out.push(`rise: ${id} on land of ${tag1848(o)}`);
  const war = w.wars.between(n, h)?.war;
  if (war?.rising?.of !== n) out.push(`rise: ${id} and no war of it with ${tag1848(h)}`);
  let [stood, went] = [0, 0];
  for (const [i, m] of was.men) {
    if (m.nation !== h || owner[m.cell] !== n || was.owner[m.cell] !== h) continue;
    if (w.cells.controller[m.cell] === h) {
      if (f.nation[i] !== h || cellAt(w, i) !== m.cell) out.push(`rise: ${id}, a formation of ${tag1848(h)}'s did not stay in the fortress it was in, which stayed`);
      continue;
    }
    stood++;
    if (!w.formations.has(i)) out.push(`rise: ${id}, a formation of ${tag1848(h)} lost`);
    else if (f.nation[i] === n) went++;
    else if (f.nation[i] !== h) out.push(`rise: ${id}, a formation of ${tag1848(h)} is ${tag1848(f.nation[i]!)}'s`);
    else if (owner[cellAt(w, i)] === n && !shelterOf(w, i)) out.push(`rise: ${id}, a formation of ${tag1848(h)} stands on the land it lost`);
  }
  if (went !== Math.round(over * stood)) out.push(`rise: ${id}, ${went} of ${stood} went over, not ${Math.round(over * stood)}`);
  const made = new Map<string, number>();
  w.formations.forEach((i) => {
    if (was.men.has(i) || f.nation[i] !== n) return;
    const t = (TEMPLATES_1848[f.template[i]!] as unknown as { id: string }).id;
    made.set(t, (made.get(t) ?? 0) + 1);
  });
  // Beside the bands every revival has (`reviveNation`: the first template, one to so much land, one at the least).
  const bands = (TEMPLATES_1848[0] as unknown as { id: string }).id;
  for (const [t, k] of raises) if (t === bands ? (made.get(t) ?? 0) <= k : (made.get(t) ?? 0) !== k) out.push(`rise: ${id} raised ${made.get(t) ?? 0} ${t}, drawn ${k}`);
  for (const t of made.keys()) if (t !== bands && !raises.some(([x]) => x === t)) out.push(`rise: ${id} raised ${t}, not of its draw`);
  return out;
}

/** What became of a people or a vassal that rose: it is gone; it is at war with the one it rose from; it lost its peace and lives; it is free, or under one. */
export type Outcome = 'gone' | 'at war' | 'cut down' | 'free' | 'vassal';

export interface RisingRun {
  /** The rules broken, one line each (`Breaks`). */
  lines: string[];
  /** The risings that came: id and tick. */
  came: { id: string; tick: number }[];
  /** What became of each people and vassal that rose. */
  ends: Map<string, Outcome>;
  /** Each peace of a rising's war: the victor's tag, the other's, the tick. */
  peaces: [string, string, number][];
  world: World;
  /** Land at the end over land at the start, by tag. */
  left: (tag: string) => number;
}

/** The world of 1848 of `seed` played for `days` days with the rules checked on each. */
export function playRisings(seed: number, days: number, size: 'S' | 'M' | 'L' = 'S', init: Record<string, unknown> = {}): RisingRun {
  useTags(tag1848);
  const s = new Sim({ scenario: '1848', seed, assets: loadAssets('1848', size), options: { size }, ...init } as never);
  const breaks = new Breaks();
  const w = s.world;
  const land0 = Float64Array.from(w.landCounts().owned);
  const told = new Set<number>();
  const came: { id: string; tick: number }[] = [];
  const peaces: [string, string, number][] = [];
  const last = new Map<string, Outcome>();
  let was: Was | null = eventful(w) ? keep(w) : null;
  let before = membersOf(w);
  let bonds = Array.from(w.nations.cols.overlord);
  breaks.add(`${seed} day 0`, worldBreaks(w));
  const battles = new BattleBook(tag1848);
  battles.open(w);
  const sieges = new SiegeBook(tag1848);
  sieges.open(w);
  const unions = new UnionBook(tag1848);
  unions.open(w);
  s.step(days * 24, (x) => {
    const e = x.out.events;
    const where = `${seed} day ${Math.floor(x.tick / 24)}`;
    breaks.add(where, silentExits(x, before, bonds, e));
    breaks.add(where, [...battles.check(x, e), ...sieges.check(x, e), ...unions.check(x, e)]);
    battles.open(x);
    sieges.open(x);
    unions.open(x);
    if (x.tick % 24 === 1) {
      breaks.add(where, hourBreaks(x, was, e, told));
      was = null;
    }
    for (let i = 0; i + 5 < e.length; i += 6) {
      if (e[i + 1] === EventKind.Rising && e[i + 2]! <= RISING_HELP && ((e[i + 2]! - 1) & 1) === 0) {
        const def = x.risings!.defs[(e[i + 2]! - 1) >> 1]!;
        came.push({ id: def.id, tick: e[i]! });
        if (def.kind !== 'government') last.set(def.nation, 'at war');
      } else if (e[i + 1] === EventKind.PeaceSigned) {
        const [a, b] = [tag1848(e[i + 2]!), tag1848(e[i + 3]!)];
        if (last.has(a) || last.has(b)) peaces.push([a, b, e[i]!]);
        if (last.get(a) === 'at war') last.set(a, 'free');
        if (last.get(b) === 'at war') last.set(b, 'cut down');
      }
    }
    if (x.tick % 24 === 0) {
      breaks.add(where, worldBreaks(x));
      if (eventful(x)) was = keep(x);
    }
    e.length = 0;
    x.out.fires.length = 0;
    before = membersOf(x);
    bonds = Array.from(x.nations.cols.overlord);
  });
  const ends = new Map<string, Outcome>();
  for (const [t, o] of last) ends.set(t, w.nations.cols.living[id1848(t)] !== 1 ? 'gone' : w.nations.cols.overlord[id1848(t)] !== 0 ? 'vassal' : o);
  const land1 = w.landCounts().owned;
  return { lines: breaks.lines, came, ends, peaces, world: w, left: (t) => land1[id1848(t)]! / land0[id1848(t)]! };
}
