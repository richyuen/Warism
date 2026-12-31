/**
 * Whether a side's offer of peace is accepted (PLAN 1.33b; PLAN 7.175c, ADR-780): the rule of the
 * sim's `offerPeace` and of the right-click menu's "Offer peace", which is greyed out while the
 * enemy would refuse. One rule, so the menu and the sim cannot disagree.
 */

/** Player peace offers (PLAN 1.33b) are accepted when the offering side leads by this score… */
export const PEACE_ACCEPT_SCORE = 25;
/** …or the other side's exhaustion exceeds this (the AI's stalemate threshold). */
export const PEACE_ACCEPT_EXHAUSTION = 40;

export interface PeaceVerdict {
  accepted: boolean;
  /** Why not: the enemy fights to the death, or the lead is short and the enemy not worn out; '' when accepted. */
  why: '' | 'death' | 'lead';
  /** The offering side's lead in the war score (negative behind). */
  lead: number;
  /** The enemy's exhaustion. */
  exhaustion: number;
}

/**
 * The verdict on an offer of `side` (0 the attackers, 1 the defenders) in a war of `score` (the
 * attackers' lead), `exhaustion` and `toDeath` by side.
 */
export function peaceVerdict(score: number, exhaustion: readonly [number, number], toDeath: readonly [boolean, boolean], side: 0 | 1): PeaceVerdict {
  const other = 1 - side;
  const lead = side === 0 ? score : -score;
  const worn = exhaustion[other]!;
  if (toDeath[other]) return { accepted: false, why: 'death', lead, exhaustion: worn };
  if (lead < PEACE_ACCEPT_SCORE && worn <= PEACE_ACCEPT_EXHAUSTION) return { accepted: false, why: 'lead', lead, exhaustion: worn };
  return { accepted: true, why: '', lead, exhaustion: worn };
}

/**
 * The terms of a peace that the player chooses (ROADMAP R554, SPEC §7.8), in a world of small peaces (`src/sim/systems/settlement.ts`): who leads the side ahead may ask for other
 * things than the rules of the time have the beaten give at that lead, up to as much as those come to. What each is worth to them:
 *  - a province: its share of the land their leader had, twice over where nobody of the winners wants it;
 *  - money: as land at the price of the century, YEARS_PURCHASE years of what it yields: a year of a tenth of their leader's income for a two-hundredth of its land;
 *  - their leader's end: annexed, all it has; bound as a vassal, BOUND_WORTH of that.
 * They sign what comes to no more than the rules' own terms, within the bounds of the time: no more land in all by the peaces of these years, no piece that nobody wants and that does
 * not touch the winner's, nor such land or money before the lead from which the rules have it.
 *
 * One rule for the page, which says beforehand what they would refuse and why, and for the sim, which signs.
 */
/** The price of land, in years of what it yields: "twenty years' purchase". */
export const YEARS_PURCHASE = 20;
/** Being bound, of being annexed. */
export const BOUND_WORTH = 0.6;
/** For the roundings of a sum. */
const EVEN = 1e-6;

/** What is asked for: provinces, months of money, and the end of the beaten's leader. */
export interface PeaceTerms {
  lands: number[];
  months: number;
  end: 'annexed' | 'bound' | null;
}

/** A province that can be asked for: held by the winners, the beaten's still, and by the rules the player's at a peace, or a state's that is bound to it. */
export interface LandAsk {
  p: number;
  from: number;
  /** Who gets it: the player, or the state bound to it that wants it (ROADMAP R587). */
  to: number;
  km2: number;
  /** Somebody of the winners wants it: it may be asked for from the first lead that gives anything, and lie apart. */
  wanted: boolean;
  worth: number;
  /** The rules have it given up today. */
  given: boolean;
  /** Whether it touches the land of who gets it; else those of the table for the same that it touches. */
  touches: true | number[];
}

/** All that the leader of the side ahead can ask for today, and what the rules have the beaten give. */
export interface PeaceTable {
  lead: number;
  lands: LandAsk[];
  /** By nation of the beaten: how many km² of land in all it may give up still at this peace, where each of it is wanted, and where any is not. Less what the winner's free friends get. */
  room: { n: number; wanted: number; other: number }[];
  /** Whether land that nobody wants, and money, may be asked for at this lead. */
  more: boolean;
  /** The money: the share of its leader's income, how many months at the most, what the rules have, and what one is worth; null: it cannot pay. */
  money: { share: number; most: number; given: number; worth: number } | null;
  /** How the state of the beaten's leader may end, and what the rules have. */
  ends: ('bound' | 'annexed')[];
  end: PeaceTerms['end'];
  /** The beaten's leader. */
  of: number;
}

/** Why the beaten refuse. '': they sign. */
export type TermsWhy = '' | 'early' | 'apart' | 'room' | 'dear';
export interface TermsVerdict {
  why: TermsWhy;
  /** The province that is too much; 0: none, the money or all of it together. */
  p: number;
  /** What is asked for, in points of the lead: the rules' own terms take all of it. */
  asked: number;
}

/** What the rules of the time have the beaten give today, as terms. */
export const rulesTerms = (t: PeaceTable): PeaceTerms => ({ lands: t.lands.filter((l) => l.given).map((l) => l.p), months: t.money?.given ?? 0, end: t.end });
const worthOfEnd = (end: PeaceTerms['end']): number => (end === null ? 0 : end === 'annexed' ? 100 : 100 * BOUND_WORTH);
const worthOf = (t: PeaceTable, x: PeaceTerms): number =>
  t.lands.reduce((s, l) => s + (x.lands.includes(l.p) ? l.worth : 0), 0) + x.months * (t.money?.worth ?? 0) + worthOfEnd(x.end);
/** How many points of the lead something of that worth takes. */
export function pointsOf(t: PeaceTable, worth: number): number {
  const all = worthOf(t, rulesTerms(t));
  return all > 0 ? (worth * t.lead) / all : 0;
}
export const pointsOfEnd = (t: PeaceTable, end: PeaceTerms['end']): number => pointsOf(t, worthOfEnd(end));

/** What nation `n` of the beaten may give up still. */
const roomOf = (t: PeaceTable, l: LandAsk): number => t.room.find((r) => r.n === l.from)?.[l.wanted ? 'wanted' : 'other'] ?? 0;
/** Whether they would give up that province, were nothing else asked for but what joins it to the winner's land. */
export const canBeHad = (t: PeaceTable, l: LandAsk): boolean =>
  l.given || ((t.more || l.wanted) && l.km2 <= roomOf(t, l) + EVEN && l.worth <= worthOf(t, rulesTerms(t)) * (1 + EVEN));

/**
 * What the player asks for as things stand: what it chose (`chosen`; none: as the rules have it), without the provinces that are not held any more and money that cannot be paid. A state
 * that ends goes whole, and pays nothing. Where its end is not to be had any more, or nothing is left of what was chosen, the rules' terms. `own`: they are others than those.
 */
export function askedFor(t: PeaceTable, chosen: PeaceTerms | null | undefined): { terms: PeaceTerms; own: boolean } {
  const rules = rulesTerms(t);
  if (!chosen || (chosen.end !== null && !t.ends.includes(chosen.end))) return { terms: rules, own: false };
  const { end } = chosen;
  const lands = t.lands.filter((l) => chosen.lands.includes(l.p) && !(end !== null && l.from === t.of)).map((l) => l.p);
  const months = end !== null || !t.money ? 0 : Math.min(chosen.months, t.money.most);
  const lapsed = end === null && lands.length === 0 && months === 0 && (chosen.lands.length > 0 || chosen.months > 0);
  const own = !lapsed && (end !== rules.end || months !== rules.months || lands.length !== rules.lands.length || lands.some((p) => !rules.lands.includes(p)));
  return { terms: own ? { lands, months, end } : rules, own };
}

/** What the beaten say to `x`, terms of the table's (`askedFor`). */
export function weighPeace(t: PeaceTable, x: PeaceTerms): TermsVerdict {
  const asked = pointsOf(t, worthOf(t, x));
  const no = (why: TermsWhy, p = 0): TermsVerdict => ({ why, p, asked });
  // The wanted first, as the rules take them.
  const picked = t.lands.filter((l) => x.lands.includes(l.p)).sort((a, b) => Number(b.wanted) - Number(a.wanted));
  if (!t.more) {
    const early = picked.find((l) => !l.wanted);
    if (early || x.months > 0) return no('early', early?.p ?? 0);
  }
  const gone = new Map<number, number>();
  for (const l of picked) {
    const sum = (gone.get(l.from) ?? 0) + l.km2;
    if (sum > roomOf(t, l) + EVEN) return no('room', l.p);
    gone.set(l.from, sum);
  }
  // What nobody wants hangs together with the winner's land, by itself or by others that are asked for.
  const joined = new Set(picked.filter((l) => l.wanted).map((l) => l.p));
  for (let before = -1; before !== joined.size; ) {
    before = joined.size;
    for (const l of picked) if (l.touches === true || l.touches.some((q) => joined.has(q))) joined.add(l.p);
  }
  const apart = picked.find((l) => !joined.has(l.p));
  if (apart) return no('apart', apart.p);
  return no(asked > t.lead * (1 + EVEN) + EVEN ? 'dear' : '');
}
