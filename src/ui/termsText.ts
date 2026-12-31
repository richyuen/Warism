/** The terms the player asks for at a peace, in words (ROADMAP R554): what the picker (`PeaceTerms.tsx`) and the war's row say of them. */
import { type LandAsk, type PeaceTerms, type TermsVerdict } from '../shared/peace';
import type { PeaceNow } from '../shared/protocol';
import { displayName, t } from './i18n';

export type Table = NonNullable<PeaceNow['table']>;

export const count = (v: number): string => v.toLocaleString('en-US');

/** What a peace on the terms `x` would be, as the sentence of a war's row tells it (`peaceNowText`) and the news of it will: by its province of the most town people, the friends' with them (`chiefOf`). */
export function asPeaceNow(table: Table, x: PeaceTerms): PeaceNow {
  let [land, most, n] = ['', -1, 0];
  table.lands.forEach((l, i) => {
    if (!x.lands.includes(l.p)) return;
    n++;
    if (table.towns[i]! > most) [land, most] = [table.names[i]!, table.towns[i]!];
  });
  if (table.theirs) {
    n += table.theirs.n;
    if (table.theirs.towns > most) land = table.theirs.land;
  }
  return { of: table.of, land, more: Math.max(0, n - 1), months: x.months, end: x.end };
}

/** The name of the table's `i`th province. */
export const landOf = (table: Table, i: number): string => displayName(table.names[i] ?? '') || t('history.aProvince');

/** Why the beaten would not sign, in words, naming the part that is too much; '' when they would. */
export function termsWhy(table: Table, v: TermsVerdict): string {
  if (v.why === '') return '';
  // Never at the bar while over it: 43.2 of 43 reads 44.
  if (v.why === 'dear') return t('act.terms.no.dear', { asked: count(Math.max(Math.round(v.asked), Math.floor(table.lead) + 1)), lead: count(Math.floor(table.lead)) });
  if (v.p === 0) return t('act.terms.no.earlyMoney');
  return t(`act.terms.no.${v.why}`, { land: landOf(table, table.lands.findIndex((l) => l.p === v.p)) });
}

/** The provinces to show: what the rules have, what is asked for, and what could be asked for beside: wanted, or touching the winner's land with what is asked for. */
export const shownLands = (table: Table, terms: PeaceTerms): { l: LandAsk; i: number }[] =>
  table.lands.map((l, i) => ({ l, i })).filter(({ l }) => l.given || l.wanted || terms.lands.includes(l.p) || l.touches === true || l.touches.some((q) => terms.lands.includes(q)));
