/**
 * War records (SPEC §3.5, PLAN 1.16): sides, start tick, war score, exhaustion and fight-to-the-
 * death per side, plus truces. Saved as one JSON section. The pairwise `atWar` lookup (used in
 * every hot loop) is a derived table rebuilt whenever the records change, and holds as well which
 * pairs fight on the same side of a war, or of wars fought beside one another (`sameSide`, PLAN
 * 1.42b, R247).
 */
import type { PeaceTerms } from '../shared/peace';
import { takeSection, type Section } from './core/sections';
import type { Stateful } from './core/state';

export const ATTACKERS = 0;
export const DEFENDERS = 1;

/** What two nations are to each other (`Wars.pairs`): at war; on one side of a war; on one side by wars fought beside one another. */
const AT_WAR = 1;
const ONE_SIDE = 2;
const BESIDE = 4;

export interface War {
  id: number;
  /** Side members; index 0 is the side leader. */
  sides: [number[], number[]];
  startTick: number;
  /** −100..100, positive when the attackers are winning (updated daily). */
  score: number;
  /**
   * The score the war had as the replay that held it ended (R85b, ADR-1067): its score counts from it, so the ground a
   * hold of the timeline's kept buys nothing in its peace. Absent: 0.
   */
  scoreFrom?: number;
  /** Score points from capital captures (attackers' view). */
  capitalBonus: number;
  /** 0..100 per side (updated daily). */
  exhaustion: [number, number];
  fightToDeath: [boolean, boolean];
  /** Men in each side's formations when first assessed (exhaustion baseline; 0 = not yet). */
  startMen: [number, number];
  /**
   * Days running with no land front between the sides (PLAN 7.14, `warsWithFront`); a war of an
   * older save has none (read as 0).
   */
  frontless?: number;
  /** The nations of the war whose capital an enemy of it took (PLAN 7.18a; absent: none). */
  capitalsLost?: number[];
  /** The tick of each side's last nuclear strike decided in the war (PLAN 7.18e; absent: none). */
  lastStrike?: [number, number];
  /**
   * How many of each side's launches of its last strike's tick are not stopped short (PLAN 7.28:
   * with none, the gap after it holds nothing; absent: as one, an older save's).
   */
  strikesLive?: [number, number];
  /** How many strikes each side decided in the war by its resolve to end it (PLAN 7.18h; absent: none). */
  resolveStrikes?: [number, number];
  /**
   * The war's nuclear bursts (PLAN 7.38d): x, y, the enemy men within a blast of it when it fell and
   * the striker's side, four numbers a burst (`nukeTargets` keeps the war's strikes off the place;
   * absent: none).
   */
  struck?: number[];
  /**
   * The tick of each burst of `struck`, in its order (PLAN 7.50b; absent, or shorter than `struck`:
   * an older save's, its bursts read as over a year old, -1 for each).
   */
  struckTick?: number[];
  /**
   * The most km² each side has held of the other's land in the war, and the tick it was first
   * reached (PLAN 7.27c: whether a side still gains ground; absent: none held yet).
   */
  peakHeld?: [number, number];
  peakTick?: [number, number];
  /**
   * By side, the side of another war it is fought beside (R247, ADR-1179): twice that war's id plus the side; -1 for none
   * (absent: neither). The timeline's (a `war` event's `beside`) and the drawn wars' (`stoodBy`, ADR-1427). All that hang together have one key (`fightBeside`).
   */
  beside?: [number, number];
  /**
   * A rising's war (ROADMAP R521, ADR-1411): between the nation that rose, or whose government fell (`of`), and the one it rose
   * from, or those who came to put the old one back. `friends` came to help either side: the peace takes nothing from them and
   * gives them nothing. `end`: what the risen come to if they are beaten (`makePeace`): their land is their ruler's again, they
   * are its vassal again, or the government is put back and no land changes hands. `lapsed`: the pledges (guarantor, target)
   * between those who came and those they fought, which stand again at the peace. `arms`: a free state's people took up arms against a power that never ruled it
   * (ROADMAP R536: Spain in 1808). They fight on their own land and for no other, and their enemy has no unrest at home for it.
   */
  rising?: { of: number; friends: number[]; end: 'land' | 'vassal' | 'restored'; lapsed: [number, number][]; arms?: true };
  /**
   * Who sends a corps to it, that share of its army and no more, while no enemy stands on its own land (ROADMAP R536: Austria and Prussia against Russia in 1812): the nation
   * and the share.
   */
  corps?: [number, number][];
  /** Whose army came home from over the sea in it, outmatched there, and when (a tick): its nation sends no other for a time (ROADMAP R572, `ai/backToShips.ts`). */
  back?: [number, number][];
  /** Until this tick nobody in it asks for peace but who is crushed (ROADMAP R536, `risings.json`'s `stands`). */
  stands?: number;
  /** What the player, leading a side of it, would have at the peace (ROADMAP R554, `askedOf` of `settlement.ts`); absent: what the rules of the time have. */
  asks?: PeaceTerms & { by: number };
  /** A war inside what was one realm, in a time of small peaces (ROADMAP R526): a holder's on those that rose from it, a vassal's on its overlord. It ends as 1938's wars do. */
  inner?: true;
  /** What each side lost in battles, in a time of battles (ROADMAP R527, `systems/fieldBattles.ts`): the share of its army that was beaten in each, added up. */
  routs?: [number, number];
  /**
   * In a time of small peaces (ROADMAP R544): the tick on which its two sides last fought one another, one besieged the other, or land of theirs changed hands between them; and the
   * km² each side held of the other's on the last day, which tells of the land. Absent: none yet looked at.
   */
  stirred?: number;
  held?: [number, number];
  /**
   * Made by the user's hand in a world whose start has garrisons (ROADMAP R539, ADR-1433): the nation played declared it, God Mode did, or a new game's option. It calls
   * them up before their day (`callUp`, `ai/frontOrders.ts`).
   */
  byHand?: true;
}

export interface Truce {
  a: number;
  b: number;
  untilTick: number;
}

/** What nation `n` gave up at a lost peace of a time of small peaces (ROADMAP R526, `systems/settlement.ts`): `km2` of the `of` it had, counted against its next until `untilTick`. */
export interface Loss {
  n: number;
  of: number;
  km2: number;
  untilTick: number;
}

/** What `from` pays `to` by the month until `untilTick`, a share of its income (ROADMAP R526). */
export interface Due {
  from: number;
  to: number;
  share: number;
  untilTick: number;
}

export class Wars implements Stateful {
  list: War[] = [];
  truces: Truce[] = [];
  nextId = 1;
  /**
   * The last day's tick each nation was at war (PLAN 7.14: how long it has been at peace, the
   * restless nation's cause of war). Kept for every nation that has fought; one that never has has
   * been at peace since the start (tick 0).
   */
  lastFought = new Map<number, number>();
  /**
   * The peaces lost of the last years, what is to be paid for them, and the provinces given up at them that their nation wants back (ROADMAP R526; province, nation, and
   * the tick from which its AI goes to war for it, R530: none in a save from before, from which it does at once): state, saved while not empty; none in a world of 1938's rules.
   */
  losses: Loss[] = [];
  dues: Due[] = [];
  lost: [number, number, number?][] = [];
  /** Bumped on every change (derived caches compare against it; not state). */
  version = 0;
  /**
   * What every two nations are to each other (`AT_WAR`, `ONE_SIDE`, `BESIDE`), derived from `list`: a byte by the places of the two among those that
   * fight, `row` to a row. Who is in no war has place 0, whose row and column are empty. (ROADMAP R552: a front, a network and a general's plan ask it
   * of cell after cell, and each ask was a key made and looked for in one set or two.)
   */
  private readonly place = new Uint16Array(65536);
  private row = 1;
  private pairs = new Uint8Array(1);
  private warring = 0;

  /** Rebuilds the derived table of pairs; call after any change to `list`. */
  changed(): void {
    this.place.fill(0);
    this.row = 1;
    for (const w of this.list) for (const side of w.sides) for (const m of side) if (this.place[m] === 0) this.place[m] = this.row++;
    this.pairs = new Uint8Array(this.row * this.row);
    this.warring = 0;
    for (const w of this.list) for (const a of w.sides[0]) for (const d of w.sides[1]) if (a !== d && !this.atWar(a, d)) this.warring += this.mark(a, d, AT_WAR);
    for (const w of this.list) for (const side of w.sides) for (const a of side) for (const b of side) if (a < b) this.mark(a, b, ONE_SIDE);
    if (this.list.some((w) => w.beside)) this.addBeside();
    this.version++;
  }

  private mark(a: number, b: number, what: number): number {
    const [i, j] = [this.place[a]!, this.place[b]!];
    this.pairs[i * this.row + j] = this.pairs[i * this.row + j]! | what;
    this.pairs[j * this.row + i] = this.pairs[j * this.row + i]! | what;
    return 1;
  }

  /** What `a` and `b` are to each other (0: nothing, and so a nation to itself). */
  private relation(a: number, b: number): number {
    return this.pairs[this.place[a]! * this.row + this.place[b]!]!;
  }

  /** Whether `n` is in a war (as `nations` lists them; what is no nation's id is in none). */
  fights(n: number): boolean {
    return this.place[n]! > 0;
  }

  /** The pairs on one side by wars fought beside one another (`War.beside`). */
  private addBeside(): void {
    const groups = new Map<number, number[]>();
    for (const w of this.list) {
      w.sides.forEach((side, s) => {
        const g = Wars.sideOf(w, s);
        groups.set(g, [...(groups.get(g) ?? []), ...side]);
      });
    }
    for (const group of groups.values()) for (const a of group) for (const b of group) if (a < b) this.mark(a, b, BESIDE);
  }

  /** The side a war's side fights on: the one it is fought beside (`War.beside`), else itself (twice the war's id plus the side). */
  private static sideOf(war: War, side: number): number {
    const at = war.beside?.[side] ?? -1;
    return at >= 0 ? at : 2 * war.id + side;
  }

  /**
   * Has `war`'s `side` fought beside `other`'s `at` (`War.beside`): they are of one side, and no pair more is at war. With them all that either was fought beside before
   * (ROADMAP R562: in 1813 Russia's war on France was put beside Prussia's and that beside Britain's, and Russia was on neither's side). Not where that would have the two sides
   * of one war fight beside one another.
   */
  fightBeside(war: War, side: number, other: War, at: number): void {
    const [was, now] = [Wars.sideOf(war, side), Wars.sideOf(other, at)];
    const both = (w: War): boolean => [was, now].every((g) => g === Wars.sideOf(w, ATTACKERS) || g === Wars.sideOf(w, DEFENDERS));
    if (was === now || this.list.some(both)) return;
    for (const w of this.list) {
      for (const s of [ATTACKERS, DEFENDERS]) {
        if (Wars.sideOf(w, s) !== was) continue;
        w.beside ??= [-1, -1];
        w.beside[s] = now;
      }
    }
    this.changed();
  }

  /** Whether a and b fight on the same side of a war, or of wars fought beside one another (and are not at war with each other). */
  sameSide(a: number, b: number): boolean {
    const p = this.relation(a, b);
    return (p & (ONE_SIDE | BESIDE)) !== 0 && (p & AT_WAR) === 0;
  }

  /** Whether a and b fight on the same side of one war (`sameSide` but for the wars fought beside one another). */
  inOneWar(a: number, b: number): boolean {
    return (this.relation(a, b) & (AT_WAR | ONE_SIDE)) === ONE_SIDE;
  }

  /**
   * Whether a fights enemy `d` together with b: both are at war with d and they share a side
   * (PLAN 1.42b). a's formations then count on b's front against d, and the other way round.
   */
  together(a: number, b: number, d: number): boolean {
    return this.sameSide(a, b) && this.atWar(a, d) && this.atWar(b, d);
  }

  atWar(a: number, b: number): boolean {
    return (this.relation(a, b) & AT_WAR) !== 0;
  }

  /** Number of warring pairs. */
  get size(): number {
    return this.warring;
  }

  /** The war in which a and b are on opposite sides, and a's side, or null. */
  between(a: number, b: number): { war: War; side: number } | null {
    for (const w of this.list) {
      if (w.sides[0].includes(a) && w.sides[1].includes(b)) return { war: w, side: ATTACKERS };
      if (w.sides[1].includes(a) && w.sides[0].includes(b)) return { war: w, side: DEFENDERS };
    }
    return null;
  }

  inTruce(a: number, b: number, tick: number): boolean {
    return this.truces.some((t) => ((t.a === a && t.b === b) || (t.a === b && t.b === a)) && t.untilTick > tick);
  }

  /** Starts a war; returns it. Members must not already be at war with each other. */
  start(attackers: number[], defenders: number[], tick: number, fightToDeath: [boolean, boolean] = [false, false]): War {
    const war: War = { id: this.nextId++, sides: [[...attackers], [...defenders]], startTick: tick, score: 0, capitalBonus: 0, exhaustion: [0, 0], fightToDeath, startMen: [0, 0] };
    this.list.push(war);
    this.changed();
    return war;
  }

  end(war: War): void {
    this.list = this.list.filter((w) => w !== war);
    this.changed();
  }

  /**
   * Test/God convenience: `war` = true starts a one-on-one war (a attacks b) unless they are
   * already at war; false ends every war in which they are on opposite sides.
   */
  set(a: number, b: number, war: boolean): void {
    if (a === b) return;
    if (war) {
      if (!this.atWar(a, b)) this.start([a], [b], 0);
      return;
    }
    let w = this.between(a, b);
    while (w) {
      this.end(w.war);
      w = this.between(a, b);
    }
  }

  /** Something was done at `tick` in every war that some of `nations` are on either side of (`War.stirred`): they fight one another, or one of them besieges another. */
  stir(nations: readonly number[], tick: number): void {
    for (const war of this.list) if (war.sides.every((side) => side.some((n) => nations.includes(n)))) war.stirred = tick;
  }

  /** Removes nation `n` from every war; wars left with an empty side end. */
  endAllOf(n: number): void {
    for (const w of this.list) {
      w.sides[0] = w.sides[0].filter((m) => m !== n);
      w.sides[1] = w.sides[1].filter((m) => m !== n);
    }
    this.list = this.list.filter((w) => w.sides[0].length > 0 && w.sides[1].length > 0);
    this.truces = this.truces.filter((t) => t.a !== n && t.b !== n);
    if (this.losses.length > 0) this.losses = this.losses.filter((x) => x.n !== n);
    if (this.dues.length > 0) this.dues = this.dues.filter((d) => d.from !== n && d.to !== n);
    if (this.lost.length > 0) this.lost = this.lost.filter(([, m]) => m !== n);
    this.changed();
  }

  /**
   * Removes `nations` from `war` alone (PLAN 3.8d). The next member leads a side its leader
   * has left, as in `endAllOf`; a war left with an empty side ends. Truces stay.
   */
  leave(war: War, nations: readonly number[]): void {
    war.sides[0] = war.sides[0].filter((m) => !nations.includes(m));
    war.sides[1] = war.sides[1].filter((m) => !nations.includes(m));
    if (war.sides[0].length === 0 || war.sides[1].length === 0) this.list = this.list.filter((w) => w !== war);
    this.changed();
  }

  /** Nations in at least one war. */
  nations(): Set<number> {
    const s = new Set<number>();
    for (const w of this.list) for (const side of w.sides) for (const m of side) s.add(m);
    return s;
  }

  serialize(): Section[] {
    const json = JSON.stringify({
      list: this.list,
      truces: this.truces,
      nextId: this.nextId,
      ...(this.lastFought.size > 0 ? { lastFought: [...this.lastFought].sort((a, b) => a[0] - b[0]) } : {}),
      ...(this.losses.length > 0 ? { losses: this.losses } : {}),
      ...(this.dues.length > 0 ? { dues: this.dues } : {}),
      ...(this.lost.length > 0 ? { lost: this.lost } : {}),
    });
    return [{ name: 'wars.json', dtype: 'u8', data: new TextEncoder().encode(json) }];
  }

  deserialize(sections: readonly Section[]): void {
    const parsed = JSON.parse(new TextDecoder().decode(takeSection(sections, 'wars.json', 'u8'))) as { list: War[]; truces: Truce[]; nextId: number; lastFought?: [number, number][]; losses?: Loss[]; dues?: Due[]; lost?: [number, number, number?][] };
    this.list = parsed.list;
    this.lastFought = new Map(parsed.lastFought ?? []);
    this.truces = parsed.truces;
    this.nextId = parsed.nextId;
    this.losses = parsed.losses ?? [];
    this.dues = parsed.dues ?? [];
    this.lost = parsed.lost ?? [];
    this.changed();
  }
}
