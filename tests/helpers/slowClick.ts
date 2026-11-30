/**
 * ROADMAP R44 (ADR-843, the user's decision): `slowClick`, the bound on a click's landing. A click over the sea
 * (one order to one or more divisions) is broken when its first division ashore comes over SLOW_CLICK_DAYS later
 * than the click's best single-division way (`bestWayHours`: the march to its own nearest port or the sail there of
 * a group a call tries, the later, then the voyage; as `farPort` reckons it), and the player was not told why at the
 * click. Told why is a refusal in the click's hour (`MoveRejected`); a tooltip's day count is not (critic run 50:
 * R50-N1 was filed with "sails in about 35 days" on the screen).
 *
 * It is the bound every wait rule must keep together: a sibling landing's (R37c, ADR-836), the click's own last
 * division's (R43a), the late march (R31f). R49-N5 (20661, 26.3 days for a 5-day crossing) and R50-N1 (20841, 39.6
 * for 4) are its cases. Used by the fuzz (`landingBreaks`) and the grid (`gridCase`).
 */
import { near, SAME_LANDING_CELLS } from '../../src/sim/systems/amphibious';
import { bestWayHours, landingOfDivision } from '../../src/sim/systems/landings';
import { navOf, type World } from '../../src/sim/world';

// The best way alone is the sim's own rule (ROADMAP R56a: a landing is due ashore by it, `Landing.due`).
export { bestWayHours };

/** How many days a click's first division ashore may come after its best single-division way (a week). */
export const SLOW_CLICK_DAYS = 7;

/**
 * A click's best single-division way to `water`, hours: the best of its divisions'. With `land` (the landing's land
 * cell), a division on that land's own landmass walks there and is not reckoned (ROADMAP R54a; critic run 55, 26045:
 * three in China set a 2.5-day best for the one crossing from Honshu, whose own was 10.2).
 */
export function clickBest(w: World, ids: readonly number[], water: number, land = -1): number {
  return Math.min(Infinity, ...clickWays(w, ids, water, land).values());
}

/** The divisions of a click `clickBest` reckons, each with its own best way, hours. */
export function clickWays(w: World, ids: readonly number[], water: number, land = -1): Map<number, number> {
  const comp = navOf(w).grid.component;
  const c = w.formations.cols;
  const W = w.cells.w;
  const out = new Map<number, number>();
  for (const id of ids) {
    if (land >= 0 && comp[Math.floor(c.y[id]!) * W + Math.floor(c.x[id]!)] === comp[land]) continue;
    out.set(id, bestWayHours(w, id, water));
  }
  return out;
}

interface Click {
  /** The hour of the click (the world before its step). */
  t0: number;
  /** Its landing's water: a later click of its divisions to the same water keeps them in it (`click`). */
  water: number;
  /** Its divisions still its own: not re-clicked since, not refused at it, alive. */
  ids: Set<number>;
  /** Its divisions a later click left in the landing they were in (`hour`, R258): the landing's id. Ashore, they are its first. */
  beside: Map<number, number>;
  /** The best way of each of its divisions at the click, hours; null where it was given its best alone (`add`). */
  ways: Map<number, number> | null;
  /** Its best single-division way, hours: of its divisions not taken from it since (R258). */
  best: number;
  /** Whether the first hour after the click has been read (its refusals). */
  read: boolean;
  /** Told broken already (once a click). */
  broke: boolean;
}

/** The clicks of one run and their bound; `out` gets each broken one once. */
export class SlowClicks {
  private open: Click[] = [];
  /**
   * Divisions a click of this hour takes from their earlier clicks, once its refusals are read (`hour`); with the
   * landing each was in (its id; -1: none), whether aboard, and the new click's water (-1: no landing).
   */
  private taken: { k: Click; id: number; landing: number; aboard: boolean; water: number }[] = [];
  /** Clicks reckoned (a finite best way) and not (no way to reckon: not judged). */
  reckoned = 0;
  unreckoned = 0;
  /** Divisions clicked again onto the same landing's water and kept in their earlier click (`click`). */
  kept = 0;
  /** Clicks that came ashore, and the latest of them past its best way: hours over, and its line. */
  ashore = 0;
  worst: { over: number; line: string } | null = null;

  constructor(private readonly out: (line: string) => void) {}

  /**
   * A click of `ids` (call before the step that applies it). `water` is its landing's water (`landingOf`), or -1
   * for an order that is no landing (home, a march): it only takes the divisions from earlier clicks. `land`, the
   * landing's land cell: those on its landmass walk and are not reckoned (`clickBest`). A division aboard its
   * landing, clicked again onto the same water, stays in its earlier click too: the click changes nothing of its
   * voyage (ROADMAP R56a, critic run 57: 28039's t853 click of four, 365 aboard at t995 clicked again and ashore 11.0
   * days after it, best 10.7, was judged by 366 alone, left at the port for the group's second voyage). One waiting
   * at the port is not kept: the new click is its bound (28041: kept, t668's 365 was judged by a next voyage).
   * A division whose new order is refused stays in its earlier click: the order changed nothing (ROADMAP R57a, critic
   * run 58: 29043's 271 and 272, aboard, clicked onto the open sea beside their landing, refused `OpenSea` and ashore
   * with it, were taken from t1068's click, judged by 273 alone, left for the second voyage); so the takes wait for
   * the hour's refusals (`hour`).
   * And one aboard that is still aboard the same landing after the click's hour, its water within SAME_LANDING_CELLS of
   * the earlier click's (the sim's own "same landing", `sameLandingAs`; ROADMAP R221, critic run 90's R90-N1: 90103's
   * t118 click of 364 and 367; 364, aboard, clicked 2 cells off its beach at t162, sailed on in its landing and was
   * ashore 6.2 days after t118, while 367 was judged alone by 364's 6.6-day best): the click changed nothing of its
   * voyage, as R56a's same water. Not one whose landing a click sent elsewhere (a landing is redirected as one, its id
   * kept): that voyage is the new click's. Nor one whose new order is no landing (home, a march: ROADMAP R223, critic
   * run 91's R91-N1: 31103's 270, aboard t269's landing, ordered home at t455 and kept, broke t269's click at t485;
   * 27037, 31153, 31165 the same: a landing's water is the same in the hour after a home order, as after a click the
   * sim keeps it on, so only a new click that is itself a landing is kept so).
   * What a click taken from is judged by (ROADMAP R258; critic run 92's R92-N1). The best way of those still its own: a
   * division the player sends elsewhere or home takes its way with it (92115's t48 click of 364 at Tokyo, 5.6 days, and
   * 367 at Sapporo, 10.4: 364 ordered home at t86, 367 ashore after 12.9, its group's way round Honshu and on). And one
   * at its port whose new click leaves it in the same landing is still that landing's: not judged by the earlier click
   * (28041's rule above), but ashore it is its first (92115's t573 click: 365, at Shizuoka, clicked a few cells off at
   * t684, sailed in its landing and was ashore after 11.8 days; 366 alone, left for the group's second voyage, was
   * judged by the click's 6.9-day best).
   */
  click(w: World, ids: readonly number[], water: number, land = -1): void {
    for (const k of this.open)
      for (const id of ids) {
        if (!k.ids.has(id)) continue;
        if (water >= 0 && k.water === water && w.embarked.has(id) && landingOfDivision(w, id)?.water === water) {
          this.kept++;
          continue;
        }
        this.taken.push({ k, id, landing: landingOfDivision(w, id)?.id ?? -1, aboard: w.embarked.has(id), water });
      }
    if (water < 0 || ids.length === 0) return;
    const ways = clickWays(w, ids, water, land);
    const best = Math.min(Infinity, ...ways.values());
    if (!Number.isFinite(best)) {
      this.unreckoned++;
      return;
    }
    this.add(w.tick, ids, best, water, ways);
  }

  /** A click made at `t0` whose best way was reckoned then (`clickBest`): a grid case's from its base's saved state. */
  add(t0: number, ids: readonly number[], best: number, water = -1, ways: Map<number, number> | null = null): void {
    this.reckoned++;
    this.open.push({ t0, water, ids: new Set(ids), beside: new Map(), ways, best, read: false, broke: false });
  }

  /**
   * After each hour stepped: `landed`, the divisions ashore this hour on land not their nation's; `refused`, those
   * refused an order this hour.
   */
  hour(w: World, landed: ReadonlySet<number>, refused: ReadonlySet<number>): void {
    const f = w.formations;
    const r = w.atSize(SAME_LANDING_CELLS);
    for (const { k, id, landing, aboard, water } of this.taken) {
      if (refused.has(id)) continue;
      const l = landing >= 0 && water >= 0 && k.water >= 0 ? landingOfDivision(w, id) : undefined;
      const same = l !== undefined && l.id === landing && near(w, l.water, k.water, r);
      if (same && aboard && w.embarked.has(id)) {
        this.kept++;
        continue;
      }
      k.ids.delete(id);
      if (same && !aboard) k.beside.set(id, landing);
      else this.goes(k, id);
    }
    this.taken = [];
    // Out of that landing since (a later click, a cancel, its end), and not by coming ashore: it is of the click no more.
    for (const k of this.open)
      for (const [id, at] of [...k.beside])
        if (!landed.has(id) && (!f.has(id) || landingOfDivision(w, id)?.id !== at)) {
          k.beside.delete(id);
          this.goes(k, id);
        }
    this.open = this.open.filter((k) => k.ids.size > 0);
    for (const k of this.open) {
      if (!k.read) {
        // Refused at the click: told why, and no landing of this click.
        for (const id of k.ids) if (refused.has(id)) k.ids.delete(id);
        k.read = true;
      }
      const first = [...k.ids, ...k.beside.keys()].find((id) => landed.has(id));
      const over = w.tick - (k.t0 + k.best);
      const what = (verb: string): string => `t${w.tick} slowClick: t${k.t0}'s click of ${[...k.ids, ...k.beside.keys()].join(',')} ${verb} ${((w.tick - k.t0) / 24).toFixed(1)} days, its best way ${(k.best / 24).toFixed(1)}`;
      if (first !== undefined) {
        this.ashore++;
        if (!this.worst || over > this.worst.over) this.worst = { over, line: what('ashore after') };
        if (over > SLOW_CLICK_DAYS * 24 && !k.broke) this.out(what('ashore after'));
        k.ids.clear();
        continue;
      }
      for (const id of [...k.ids]) if (!f.has(id) || landingOfDivision(w, id) === undefined) k.ids.delete(id);
      // Still on its way past the bound: broken now, not only when it lands (a run may end first).
      if (k.ids.size > 0 && over > SLOW_CLICK_DAYS * 24 && !k.broke) {
        k.broke = true;
        this.out(what('not ashore after'));
      }
    }
    this.open = this.open.filter((k) => k.ids.size > 0);
  }

  /** Division `id` is taken from click `k`: its way goes with it (R258). */
  private goes(k: Click, id: number): void {
    if (k.ways?.delete(id)) k.best = Math.min(Infinity, ...k.ways.values());
  }

  /** The figure for a report: clicks reckoned, ashore, and the worst's hours over its best way. */
  note(): string {
    return `slowClick: ${this.reckoned} clicks reckoned (${this.unreckoned} not, ${this.kept} divisions kept by a click to the same landing), ${this.ashore} ashore; worst ${this.worst ? `${(this.worst.over / 24).toFixed(1)} days over its best way (${this.worst.line.replace(/^t\d+ slowClick: /, '')})` : 'none'}`;
  }
}
