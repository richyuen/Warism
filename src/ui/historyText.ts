import { Bond, EventKind } from '../shared/events';
import { convoyTake, HISTORY_ROLES, kindName, nukeStrike, nukeToll, halvedToll, pancakeToll, seaSide, UNION_KINDS, type HistoryRow, type NukeToll, type PeaceAsks } from '../shared/history';
import { PEACE_ORDER } from '../shared/protocol';
import { displayName, t, type MessageKey } from './i18n';
import en from './i18n/en.json';

/** The alliances that many have a copy of: such a one is told from the others by its founder. */
const COMMON_ALLIANCES: ReadonlySet<string> = new Set(['alliance.defensive', 'alliance.coalition']);

/**
 * An alliance's title: one that many have a copy of is told from the others by its founder ("the
 * Defensive Pact of Sweden" in the history, "Defensive Pact of Sweden" in the nation panel: PLAN
 * 7.4f4, the critic's N10); one of its own by its name. Without the founder's name, the name.
 */
export function allianceTitle(nameKey: string, founder: string | null): string {
  return COMMON_ALLIANCES.has(nameKey) && founder ? t('history.allianceOf', { name: displayName(nameKey), founder: displayName(founder) }) : displayName(nameKey);
}

/** A decision's utility under this was a near thing, */
export const NUKE_WEIGHED_LONG = 0.1;
/** and from this a plain one. */
export const NUKE_WEIGHED_NONE = 0.5;

/** How readily a nation decided on a strike of utility `u` (PLAN 7.25c): the history tells it in words. */
export function nukeWeighed(u: number): MessageKey {
  return u < NUKE_WEIGHED_LONG ? 'history.nukeWeighed.long' : u < NUKE_WEIGHED_NONE ? 'history.nukeWeighed.some' : 'history.nukeWeighed.none';
}

/** A count as the history writes it: "10,855". */
const count = (v: number): string => v.toLocaleString('en-US');
/** Gold as the history writes it: "1,204", "38", "4.5" (tenths under 10). */
const gold = (v: number): string => (v < 10 ? v.toLocaleString('en-US', { maximumFractionDigits: 1 }) : count(Math.round(v)));

/** English ordinals' plural categories ("1st", "2nd", "3rd", "4th", "11th", "22nd"). */
const ORDINAL = new Intl.PluralRules('en-US', { type: 'ordinal' });

/** A rank of income in words (PLAN 7.37i): "largest income" for the first, else "2nd largest income". */
export function incomeRank(rank: number): string {
  if (rank <= 1) return t('history.incomeRank.1');
  const cat = ORDINAL.select(rank) as 'one' | 'two' | 'few' | 'other';
  return t(`history.incomeRank.${cat}`, { n: count(rank) });
}

/**
 * A nuclear strike's toll in words (PLAN 7.32b, the critic's R9-B2: "24 dead" did not say who):
 * the civilians killed, then the men, guns and tanks of the forces there lost, those of none left
 * out, or that no troops were in the blast. A row of a game saved before has no `toll`: its dead.
 */
export function strikeToll(r: HistoryRow): string {
  const dead = nukeStrike(r.b).dead;
  if (!r.toll) return t('history.nukeDead', { n: count(dead) });
  const people = count(Math.max(0, dead - r.toll.men));
  const forces = forcesLost(r.toll);
  return forces ? t('history.nukeToll', { people, forces }) : t('history.nukeToll.noForces', { people });
}

/** What the Halve took, in words (ROADMAP R429). */
function halvedTollText(b: number): string {
  const { men, people } = halvedToll(b);
  return t('history.halvedToll', { people: count(people), men: count(men) });
}

/** The pancake's toll in words (ROADMAP R422). */
function pancakeTollText(b: number): string {
  const { men, people } = pancakeToll(b);
  return men + people > 0 ? t('history.pancakeToll', { people: count(people), men: count(men) }) : t('history.pancakeToll.none');
}

/** A toll's forces lost, or that the blast found none. */
function lostOrNone(toll: NukeToll): string {
  const forces = forcesLost(toll);
  return forces ? t('history.nukeForces', { forces }) : t('history.nukeForces.none');
}

/** For how long the beaten pay: "a year", "3 years"; "30 months", as only a player asks it (ROADMAP R554). */
export function payTime(months: number): string {
  if (months % 12 !== 0) return t('history.months', { n: count(months) });
  return t(months === 12 ? 'history.years.one' : 'history.years', { n: count(months / 12) });
}

/** Land named by one province of it: "Lombardy and 2 more provinces"; `more`: how many beside. */
export function landText(land: string, more: number): string {
  const named = land ? displayName(land) : t('history.aProvince');
  return more === 0 ? named : t(more === 1 ? 'history.landMore.one' : 'history.landMore', { land: named, n: count(more) });
}

/** What a peace asks of the beaten (ROADMAP R526): its sentence, and the words in it: "Lombardy and 2 more provinces", "3 years". */
export function askedText(terms: PeaceAsks): { key: 'land' | 'money' | 'both'; land: string; time: string } {
  const { land, more, months } = terms;
  return {
    key: months === 0 ? 'land' : land || more > 0 ? 'both' : 'money',
    land: landText(land, more),
    time: payTime(months || 12), // (of none, 'land' says nothing of a time)
  };
}

/** The bonds of a `BondsBroken` row in words (PLAN 7.175a): "alliance", "puppet bond and truce". */
function bondsText(bits: number): string {
  const parts = ([['alliance', Bond.alliance], ['puppet', Bond.puppet], ['truce', Bond.truce]] as const).filter(([, b]) => (bits & b) !== 0).map(([k]) => t(`history.bond.${k}`));
  if (parts.length <= 1) return parts[0] ?? t('history.bond.truce');
  return t('history.listAnd', { rest: parts.slice(0, -1).join(', '), last: parts.at(-1)! });
}

/** "10,855 men, 40 guns and 12 tanks", those of none left out; '' when the burst found no forces (PLAN 7.32b). */
function forcesLost({ men, guns, tanks }: NukeToll): string {
  const part = (n: number, key: 'history.nukeMen' | 'history.nukeGuns' | 'history.nukeTanks'): string[] => (n > 0 ? [t(n === 1 ? `${key}.one` : key, { n: count(n) })] : []);
  const parts = [...part(men, 'history.nukeMen'), ...part(guns, 'history.nukeGuns'), ...part(tanks, 'history.nukeTanks')];
  if (parts.length <= 1) return parts[0] ?? '';
  return t('history.listAnd', { rest: parts.slice(0, -1).join(', '), last: parts.at(-1)! });
}

/**
 * The rendered sentence of a row (i18n `history.<Kind>` with {a} and {b}). No part is an id
 * (PLAN 3.12a): an alliance is "the Defensive Pact of Sweden" or "the Comintern", a Major
 * Battle "the major battle near Lyon". A row with nobody as its b has the sentence
 * `history.<Kind>.none` where the kind has one, and a row that is `as` something
 * `history.<Kind>.<as>` (PLAN 3.12b). A founding names its alliance without the founder, who is
 * the row's a: "Sweden founded a Defensive Pact" (PLAN 3.12Rg1). A row with a third nation
 * (`cn`) has it as {c} (PLAN 3.12Rn).
 */
/** Nation names that take a plural verb ("Contras", "Tamil Tigers"; `nation.plural`, R84j): by their key. */
function pluralName(key: string): boolean {
  return key.startsWith('nation.') && t('nation.plural' as MessageKey).split(' ').includes(key.slice(7));
}

export function historyText(r: HistoryRow): string {
  const [ra, rb] = HISTORY_ROLES[r.kind] ?? ['number', 'number'];
  const part = (role: string, v: number, name: string): string => {
    if (role === 'number') return String(v);
    if (role === 'battle') return name ? t('history.battleNear', { city: displayName(name) }) : t('history.aBattle');
    if (role === 'alliance') {
      if (!name) return t('history.anAlliance');
      if (r.as === 'founded' && COMMON_ALLIANCES.has(name)) return t('history.oneAlliance', { name: displayName(name) });
      return t('history.theAlliance', { name: allianceTitle(name, r.of || null) });
    }
    // A town of a row of a game saved before it was named (PLAN 7.33b).
    if (role === 'town' && !name) return t('history.aTown');
    return name ? displayName(name) : t('history.nobody');
  };
  const kind = `history.${kindName(r.kind)}`;
  // A strike of God Mode's (PLAN 6.6a): no nation struck.
  // A month's raids on convoys (PLAN 7.33a): the gold taken, {gold}; a row of a game saved before has none.
  const took = r.kind === EventKind.ConvoyRaided ? convoyTake(r.b).gold : 0;
  const asked = r.kind === EventKind.PeaceSigned && r.terms ? askedText(r.terms) : undefined;
  const key = r.as && `${kind}.${r.as}` in en ? `${kind}.${r.as}` : asked ? `${kind}.${asked.key}` : rb === 'strike' && r.a === 0 ? `${kind}.god` : took > 0 ? `${kind}.took` : kind;
  // A strike on no nation's land that killed people (R64e; critic run 62, R62-N5): not "where no nation holds the land".
  const offshore = r.kind === EventKind.NukeCasualties && !r.bn && nukeStrike(r.b).dead > 0;
  const none = `${key}.none`;
  // A sea battle's sides carry the ships each lost (PLAN 4.3c), the air's rows their aircraft or
  // what their bombs took (PLAN 5.11a): {na} and {nb}.
  // "1 ship", "3 ships" (ROADMAP R55h; critic run 55: "lost 1 ships").
  // Other kinds with sides (the air's) keep their bare counts: their messages name what was lost.
  const shipsN = (n: number): string => (r.kind === EventKind.SeaBattle ? t(n === 1 ? 'history.ships.one' : 'history.ships.many', { n: count(n) }) : count(n));
  const ships = ra === 'side' || rb === 'side' ? { na: shipsN(ra === 'side' ? seaSide(r.a).ships : 0), nb: shipsN(rb === 'side' ? seaSide(r.b).ships : 0) } : {};
  // A nuclear strike's bomb and its dead (PLAN 6.5a): {bomb} and {nb}; the city nearest it, {near} (PLAN 6.11c).
  const strike = rb === 'strike' ? { bomb: t(nukeStrike(r.b).yieldN >= 2 ? 'history.hBomb' : 'history.aBomb'), toll: strikeToll(r), near: r.near ? t('history.strikeNear', { city: displayName(r.near) }) : '' } : {};
  // A decision to strike (PLAN 7.25c): its place, and its utility told in words, not as a number.
  // A burst's toll found without its strike's row (PLAN 7.32b; the log has it right after the strike).
  const lost = r.kind === EventKind.NukeToll ? { near: r.near ? t('history.strikeNear', { city: displayName(r.near) }) : '', forces: lostOrNone(nukeToll(r.b)) } : {};
  // A holder's last means lost (PLAN 7.37b3): the airbase's city.
  // A warhead's bomber stopped short (ROADMAP R133): the city nearest its target.
  const means = r.kind === EventKind.NukeMeansLost || r.kind === EventKind.NukeIntercepted ? { near: r.near ? t('history.strikeNear', { city: displayName(r.near) }) : '' } : {};
  // A new nuclear power (PLAN 7.37i): its income's rank, "largest income", "2nd largest income".
  const power = r.kind === EventKind.NuclearPower ? { rank: incomeRank(r.b) } : {};
  // A forced war's bonds broken (PLAN 7.175a): "alliance and truce".
  const broke = r.kind === EventKind.BondsBroken ? { bonds: bondsText(r.bonds ?? 0) } : {};
  // A hero lost or back (ROADMAP R12): the city nearest it.
  const hero = r.kind === EventKind.HeroLost || r.kind === EventKind.HeroReturned || r.kind === EventKind.CommanderNews ? { near: r.near ? t('history.strikeNear', { city: displayName(r.near) }) : '' } : {};
  // God Mode's pancake (ROADMAP R422): the city nearest it, and its toll when it is gone.
  const cake = r.kind === EventKind.PancakeLanded || r.kind === EventKind.PancakeGone ? { near: r.near ? t('history.strikeNear', { city: displayName(r.near) }) : '', toll: pancakeTollText(r.b) } : {};
  // God Mode's Halve (ROADMAP R429): what went.
  const halved = r.kind === EventKind.WorldHalved ? { toll: halvedTollText(r.b) } : {};
  // A battle and what it cost (ROADMAP R527): where, and the men the two lost.
  const fell = r.fell ? { at: r.an ? t('history.battleAt', { city: displayName(r.an) }) : '', won: count(r.fell.won), lost: count(r.fell.lost) } : {};
  // A siege (ROADMAP R528): its days, and the men in the fortress.
  const siege = r.siege ? { days: count(r.siege.days), men: count(r.siege.men) } : {};
  // The states that unite (ROADMAP R529): of which people, and the land its lead gave a friend.
  const its = (what: string): string => t((`union.${r.union}.${what}` in en ? `union.${r.union}.${what}` : `union.any.${what}`) as MessageKey);
  const union = UNION_KINDS.has(r.kind) ? { people: its('states'), price: its('price') } : {};
  const decided = r.kind === EventKind.NukeDecided ?{ near: r.near ? t('history.strikeNear', { city: displayName(r.near) }) : '', weighed: t(nukeWeighed(r.b / 1000)) } : {};
  // An event of the historical track: its name (ROADMAP R62j1).
  if (r.kind === EventKind.TrackEvent || r.as === 'track') return trackText(r);
  // An army's new arm (ROADMAP R559): the arm's own sentence, and another when no army had it before.
  if (r.kind === EventKind.NewArms && r.note && r.note in en) {
    const s = t((r.as === 'first' && `${r.note}.first` in en ? `${r.note}.first` : r.note) as MessageKey, { a: displayName(r.an) });
    return s.charAt(0).toLocaleUpperCase() + s.slice(1);
  }
  // A people's name taken (ROADMAP R529): its union's own sentence.
  if (r.kind === EventKind.UnionNamed && r.union && `union.${r.union}.named` in en) return t(`union.${r.union}.named` as MessageKey);
  // A rising by its headline (ROADMAP R521), and the director's shot of the war it began.
  if (r.kind === EventKind.Rising || (r.as === 'rising' && r.note)) return r.note && r.note in en ? t(r.note as MessageKey) : t('history.Rising', { nation: r.bn ? displayName(r.bn) : '' });
  // A world of few nations at peace and its reason (ROADMAP R222): the peace line's own short reason.
  if (r.kind === EventKind.PeaceHeld) {
    const reason = PEACE_ORDER[r.a];
    return t('history.PeaceHeld', { reason: reason ? t(`peace.short.${reason}` as MessageKey) : '' });
  }
  const chosen = offshore ? `${key}.offshore` : !r.bn && rb !== 'number' && rb !== 'side' && none in en ? none : key;
  // A name that takes a plural verb (R84j; critic run 69: "Contras was annexed by Nicaragua"): the message's `.plural`.
  const plural = ra === 'nation' && pluralName(r.an) && `${chosen}.plural` in en ? `${chosen}.plural` : chosen;
  const s = t(plural as MessageKey, { a: part(ra, r.a, r.an), b: part(rb, r.b, r.bn), c: r.cn ? displayName(r.cn) : '', ...ships, ...strike, ...lost, ...fell, ...siege, ...union, ...cake, ...halved, ...decided, ...hero, ...means, ...power, ...broke, ...(asked ? { land: asked.land, time: asked.time } : {}), gold: gold(took) });
  return s.charAt(0).toLocaleUpperCase() + s.slice(1);
}

/** The kinds of the timeline whose note may be a bare place (ROADMAP R156): told with what happened there. */
const PLACE_KINDS = new Set(['occupy', 'objective', 'nuke', 'transfer']);
/** The kinds whose bare note is the nation's own name ("Romania"): told as its joining (R159). */
const JOIN_KINDS = new Set(['allianceJoin', 'join']);

/**
 * Whether a timeline note is a bare place or name (R159, critic run 77: "Kerch retaken" and "The line of 1941-12-01" were
 * told as places): every word a capital's but "and" and "of", no colon, not a direction ("To El Alamein").
 */
export function bareNote(note: string): boolean {
  // A colon or a semicolon joins two things ("Bagration and Lvov-Sandomierz; Romania": an operation and a place, R164).
  if (!note || /[:;]/.test(note) || /^To /.test(note)) return false;
  return note
    .split(/[\s,()]+/)
    .filter((w) => w !== '')
    .every((w) => w === 'and' || w === 'of' || /^\p{Lu}/u.test(w));
}

/**
 * A row of the historical track: its note (ROADMAP R62j1). A note that is a bare place ("Northern Malaya", "Warsaw"; critic
 * run 76) is told by its kind and its nation (R156); a sentence, a name with a colon, or a note of another kind as it is
 * (R159). A leading "The" goes small inside the sentence ("Japan occupies the Philippines").
 */
export function trackText(r: Pick<HistoryRow, 'note' | 'trackKind' | 'trackAlliance' | 'bn' | 'kind'>): string {
  const note = r.note ?? '';
  const nation = r.bn ? displayName(r.bn) : '';
  const kind = r.trackKind ?? '';
  const plain = (): string => t('history.TrackEvent', { note });
  if (r.kind !== EventKind.TrackEvent || !nation || !bareNote(note)) return plain();
  if (JOIN_KINDS.has(kind)) {
    if (note !== nation) return plain();
    // The alliance joined by its name (R164, critic run 78: "Romania joins the alliance" named none).
    if (kind === 'allianceJoin' && r.trackAlliance && r.trackAlliance in en) return t('history.track.allianceJoinNamed', { nation, alliance: t(r.trackAlliance as MessageKey) });
    return t(`history.track.${kind}` as MessageKey, { nation });
  }
  // A note that is the nation's own name, or part of it ("French Indochina occupies Indochina"), as it is.
  if (!PLACE_KINDS.has(kind) || nation.includes(note)) return plain();
  // "The" small inside the sentence, a capital at its start (R164: "The Second Vienna Award to Hungary").
  const s = t(`history.track.${kind}` as MessageKey, { nation, note: note.replace(/^The /, 'the ') });
  return s.charAt(0).toLocaleUpperCase() + s.slice(1);
}
