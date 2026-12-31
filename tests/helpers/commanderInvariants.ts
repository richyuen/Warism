import commanders1805 from '../../data/scenarios/1805/commanders.json' with { type: 'json' };
import commanders1848 from '../../data/scenarios/1848/commanders.json' with { type: 'json' };
import scenario1805 from '../../data/scenarios/1805/scenario.json' with { type: 'json' };
import scenario1848 from '../../data/scenarios/1848/scenario.json' with { type: 'json' };
import { CommanderNews, EventKind } from '../../src/shared/events';
import { seaHolder } from '../../src/sim/systems/seaControl';
import { seaOf, type World } from '../../src/sim/world';
import type { OldWorld } from './europeFiles';

// ROADMAP R553, ADR-1448 (as ADR-804 asks of every feature that brings rules): the commanders of a world that has them (`World.commanders`), hour by hour, held against the scenario's
// file and not against the world's copy of it.
//   one      nobody is in the list twice, and each is in one place: with a formation, on his way to one, or a prisoner;
//   own      the formation he is with, or rides to, is alive, of land troops, and his own nation's;
//   serves   he is in the list from the file's day to the file's day alone, while his nation lives; and each whose time it is, with an army of his nation to come to, is in it from the
//            first hour of the next day at the latest;
//   leaps    from hour to hour he moves with his formation, or by an hour's ride, from where that has come to if he leaves it; from one he lost he comes to one that stood within TAKEN
//            cells of it, or rides; and may be sent on from there in the same hour, a day's first;
//   prison   he is taken only in the hour in which he lost his formation, by a nation at war with his that has somebody within CAUGHT cells; and is let go after PRISON days, or in the first
//            hour of peace with it;
//   over     he is not taken by a rising or a state that his own formation has gone over to;
//   shore    he is not taken where there is sea within SHORE cells that nobody at war with his nation holds;
//   fight    he does not leave a formation that is in a fight;
//   news     each of these is told once, in its hour, and nothing else is: who comes on his day, is taken, is let go, dies or leaves;
//   nobody   in a game nobody plays nobody is kept where he is by a player's word.

/** An hour's ride, how near one of his own is that takes him in, and an enemy that takes him, cells of the map's default size; and the days he is held. */
const RIDE = 10 / 24;
const TAKEN = 2;
const CAUGHT = 5;
const PRISON = 120;
const SHORE = 5;
/** What a formation may march in the hour between the place the checker saw it at and the one it has now. */
const MARCH = 1;

const FILES = { '1805': { men: commanders1805.commanders, start: scenario1805.startDate }, '1848': { men: commanders1848.commanders, start: scenario1848.startDate } } as const;

interface Was {
  tick: number;
  men: Map<number, { at: number; to: number; captor: number; x: number; y: number; taken: number; fights: boolean }>;
  /** The places of the formations somebody was with, or rode to. */
  at: Map<number, [number, number]>;
  /** Who held each sea zone. */
  seas: readonly number[];
}

export class CommanderBook {
  private was: Was | null = null;
  /** The hour each prisoner was taken in. */
  private readonly since = new Map<number, number>();
  private readonly file: { nation: string; from: number; until: number; dies: boolean; id: string }[];

  constructor(private readonly tag: (id: number) => string, start: OldWorld) {
    const { men, start: first } = FILES[start];
    const tick = (iso: string): number => (Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / 36e5;
    this.file = men.map((m) => {
      const { from, until, dies } = m as { from?: string; until?: string; dies?: boolean };
      return { id: m.id, nation: m.nation, from: from === undefined ? -Infinity : tick(from), until: until === undefined ? Infinity : tick(until), dies: dies === true };
    });
  }

  /** Keeps what the hour to come is held against. */
  open(w: World): void {
    if (!w.commanders) {
      this.was = null;
      return;
    }
    const f = w.formations.cols;
    const at = new Map<number, [number, number]>();
    for (const c of w.commanders) for (const id of [c.at, c.to]) if (id !== 0) at.set(id, [f.x[id]!, f.y[id]!]);
    this.was = {
      tick: w.tick,
      men: new Map(w.commanders.map((c) => [c.row, { at: c.at, to: c.to, captor: c.captor, x: c.at !== 0 ? f.x[c.at]! : c.x, y: c.at !== 0 ? f.y[c.at]! : c.y, taken: this.since.get(c.row) ?? w.tick, fights: c.at !== 0 && f.engaged[c.at] === 1 }])),
      at,
      seas: Array.from({ length: seaOf(w).count + 1 }, (_, z) => seaHolder(w, z)),
    };
  }

  /** What is broken after an hour with the rows `e` of news. */
  check(w: World, e: readonly number[]): string[] {
    const list = w.commanders;
    const was = this.was;
    if (!list) return [];
    const out: string[] = [];
    const f = w.formations.cols;
    const who = (row: number): string => this.file[row]?.id ?? `commander ${row}`;
    const say = (rule: string, row: number, what: string): void => void out.push(`${rule}: ${who(row)} ${what}`);
    const apart = (ax: number, ay: number, bx: number, by: number): number => {
      let dx = Math.abs(ax - bx);
      if (w.settings.loopingMap && dx > w.cells.w / 2) dx = w.cells.w - dx;
      return Math.hypot(dx, ay - by);
    };
    const cells = (n: number): number => w.atSize(n) + 1e-6;
    const own = (id: number, tag: string): boolean => w.formations.has(id) && this.tag(f.nation[id]!) === tag && !w.isFleet(id) && !w.isWing(id);
    // Each piece of news of the hour, by whom it is of and what it is.
    const told = new Map<string, number>();
    for (let i = 0; i + 5 < e.length; i += 6) {
      if (e[i + 1] !== EventKind.CommanderNews) continue;
      const [row, rest] = [e[i + 3]! % CommanderNews.each, Math.floor(e[i + 3]! / CommanderNews.each)];
      const key = `${row}/${rest % CommanderNews.kinds}`;
      told.set(key, (told.get(key) ?? 0) + 1);
      if (this.tag(e[i + 2]!) !== this.file[row]?.nation) say('news', row, `is told of as ${this.tag(e[i + 2]!)}'s`);
    }
    const due = (row: number, what: number, happened: boolean, name: string): void => {
      const n = told.get(`${row}/${what}`) ?? 0;
      if (n !== (happened ? 1 : 0)) say('news', row, `${name}: told ${n} times${happened ? '' : ' of nothing'}`);
      told.delete(`${row}/${what}`);
    };
    const seen = new Set<number>();
    for (const c of list) {
      const m = this.file[c.row];
      if (!m) {
        say('serves', c.row, 'is not in the file');
        continue;
      }
      if (seen.has(c.row)) say('one', c.row, 'is there twice');
      seen.add(c.row);
      const places = [c.at, c.to, c.captor].filter((v) => v !== 0).length;
      if (places !== 1) say('one', c.row, `is in ${places} places`);
      if (c.kept !== 0) say('nobody', c.row, 'is kept by a player');
      for (const id of [c.at, c.to]) if (id !== 0 && !own(id, m.nation)) say('own', c.row, `is with a formation of ${w.formations.has(id) ? `${this.tag(f.nation[id]!)}'s` : 'nobody, which is no more'}`);
      // The tick is the next hour's by now: what was done was done in the one before.
      const now = w.tick - 1;
      if (now < m.from || now >= m.until) say('serves', c.row, 'serves out of his time');
      const p = was?.men.get(c.row);
      const [x, y] = c.at !== 0 && w.formations.has(c.at) ? [f.x[c.at]!, f.y[c.at]!] : [c.x, c.y];
      const taken = c.captor !== 0 && p?.captor !== c.captor;
      const free = p !== undefined && p.captor !== 0 && c.captor === 0;
      if (was) {
        due(c.row, CommanderNews.taken, taken, 'taken');
        due(c.row, CommanderNews.free, free, 'let go');
        due(c.row, CommanderNews.comes, p === undefined && now === m.from, 'comes');
      }
      if (taken) this.since.set(c.row, now);
      if (!p || !was) continue;
      if (taken) {
        const gone = p.at === 0 ? p.to : p.at;
        if (own(gone, m.nation)) say('prison', c.row, 'is taken from a formation that is there');
        else if (p.at !== 0 && w.formations.has(p.at) && apart(f.x[p.at]!, f.y[p.at]!, c.x, c.y) <= cells(MARCH)) say('over', c.row, `is held by ${this.tag(c.captor)} as his own formation goes over to ${this.tag(f.nation[p.at]!)}`);
        const n = w.captains[c.row]!.nation;
        let near = false;
        w.formations.forEach((id) => {
          if (!near && f.nation[id] === c.captor && !w.isWing(id) && apart(f.x[id]!, f.y[id]!, c.x, c.y) <= cells(CAUGHT + MARCH)) near = true;
        });
        // Held by none of them before the hour nor after it: the seas change hands in the first hour of a day.
        const open = (z: number): boolean => ![seaHolder(w, z), was.seas[z] ?? 0].some((by) => by !== 0 && w.wars.atWar(by, n));
        const { zoneOf } = seaOf(w);
        const r = Math.floor(w.atSize(SHORE)) - 1;
        const [cx, cy] = [Math.floor(c.x), Math.floor(c.y)];
        let boat = false;
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const [px, py] = [cx + dx, cy + dy];
          const z = px < 0 || py < 0 || px >= w.cells.w || py >= w.cells.h ? 0 : zoneOf[py * w.cells.w + px]!;
          if (z !== 0 && open(z)) boat = true;
        }
        if (boat) say('shore', c.row, `is taken by ${this.tag(c.captor)} beside a sea that no enemy holds`);
        if (!near) say('prison', c.row, `is taken by ${this.tag(c.captor)}, nobody of whose is near`);
        if (!w.wars.atWar(n, c.captor) && !e.some((v, i) => i % 6 === 1 && (v === EventKind.PeaceSigned || v === EventKind.WarEnded || v === EventKind.WarLeft))) say('prison', c.row, `is taken by ${this.tag(c.captor)}, at peace with him`);
      } else if (c.captor !== 0) {
        const n = w.captains[c.row]!.nation;
        if (now - (this.since.get(c.row) ?? now) > PRISON * 24) say('prison', c.row, `is held for more than ${PRISON} days`);
        if (!w.wars.atWar(n, c.captor) && now - was.tick > 1) say('prison', c.row, 'is held in peace');
      } else if (!free) {
        // He leaves it where it is now: sent home by sea from an island in that hour (R536), or set off the land of a rising, it had him with it.
        const moved = Math.min(apart(p.x, p.y, x, y), p.at !== 0 && own(p.at, m.nation) ? apart(f.x[p.at]!, f.y[p.at]!, x, y) : Infinity);
        if (c.at !== 0 && c.at === p.at) {
          // With his formation, wherever that is.
        } else if (c.at !== 0) {
          // Come to it: an hour's ride from where he was, or taken in by one near him.
          if (moved > cells(p.to === c.at ? RIDE + MARCH : TAKEN + MARCH)) say('leaps', c.row, `comes ${moved.toFixed(1)} cells in an hour`);
          if (p.at !== 0 && own(p.at, m.nation)) say('leaps', c.row, 'changes formations without a ride');
        } else {
          // On his way: from one he lost it may be by one of his own that took him in and that he was sent on from.
          let by = RIDE;
          if (p.at !== 0 && !own(p.at, m.nation)) w.formations.forEach((id) => void (own(id, m.nation) && apart(f.x[id]!, f.y[id]!, x, y) <= cells(0) && (by = TAKEN)));
          if (moved > cells(by + (p.at !== 0 ? MARCH : 0))) say('leaps', c.row, `rides ${moved.toFixed(1)} cells in an hour`);
        }
        if (p.fights && c.at !== p.at && own(p.at, m.nation) && f.engaged[p.at] === 1) say('fight', c.row, 'rides from a fight');
      }
    }
    if (was) {
      const now = w.tick - 1;
      for (const [row] of was.men) {
        if (seen.has(row)) continue;
        const m = this.file[row]!;
        const over = now >= m.until;
        due(row, CommanderNews.dies, over && m.dies, 'dies');
        due(row, CommanderNews.leaves, over && !m.dies, 'leaves');
        this.since.delete(row);
        if (!over && this.army(w, m.nation)) say('serves', row, 'is gone before his time');
      }
      if (now % 24 === 0) this.file.forEach((m, row) => {
        if (!seen.has(row) && now >= m.from && now < m.until && this.army(w, m.nation)) say('serves', row, 'is not there, though his nation has an army');
      });
    }
    for (const [key, n] of told) say('news', Number(key.split('/')[0]), `is told of ${n} times for nothing (${key.split('/')[1]})`);
    return out;
  }

  /** Whether the nation `tag` lives and has land troops. */
  private army(w: World, tag: string): boolean {
    const f = w.formations.cols;
    let has = false;
    w.formations.forEach((id) => {
      if (!has && this.tag(f.nation[id]!) === tag && w.nations.cols.living[f.nation[id]!] === 1 && !w.isFleet(id) && !w.isWing(id)) has = true;
    });
    return has;
  }
}
