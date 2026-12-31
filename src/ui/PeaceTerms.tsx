import { useState } from 'preact/hooks';
import { askedFor, pointsOf, pointsOfEnd, type PeaceTerms, weighPeace } from '../shared/peace';
import { landText, payTime } from './historyText';
import { t } from './i18n';
import { count, landOf, shownLands, type Table } from './termsText';

/** The spans of money to choose from: every quarter of a year to the most, and what the rules have and what is chosen where they lie between. */
const spansOf = (most: number, ...more: number[]): number[] => [...new Set([...Array.from({ length: Math.floor(most / 3) + 1 }, (_, i) => i * 3), ...more])].sort((a, b) => a - b);

export interface PeaceTermsProps {
  war: number;
  table: Table;
  /** The player's nation, and what a nation is called. */
  me: number;
  nameOf: (n: number) => string;
  chosen: PeaceTerms | null;
  /** The player asks for other terms; null: for what the rules have. */
  onAsk: (terms: PeaceTerms | null) => void;
}

/**
 * The terms the player asks for at a peace (ROADMAP R554, SPEC §7.8): under the row of a war whose side ahead it leads, all that is to be had, each part with
 * what it takes of the lead: the provinces, the money by the month, a small state's end. What the rules of the time have is chosen at first. What the beaten
 * would refuse is said at once, by the sim's own rule (`weighPeace`); in words: `termsText.ts`. What would go to a state bound to the player stands under that one's name, and what its free
 * allies get, which is not its to choose, below (R587).
 */
export function PeaceTermsPicker({ war, table, me, nameOf, chosen, onAsk }: PeaceTermsProps) {
  const [open, setOpen] = useState(false);
  const { terms, own } = askedFor(table, chosen);
  const { asked } = weighPeace(table, terms);
  const { money, ends, lead, theirs } = table;
  const id = `act-terms-${war}`;
  const whole = terms.end !== null;
  const points = (v: number): string => count(Math.round(v));
  const lands = shownLands(table, terms);
  const gold = money ? points(money.share * table.income) : '';
  /** Asks for `x`; for nothing of its own where that is what the rules have. */
  const ask = (x: PeaceTerms): void => onAsk(askedFor(table, x).own ? x : null);
  return (
    <div class="act-terms" data-testid={`${id}-own`} data-own={own ? 1 : 0}>
      <button type="button" class="act-front-name act-terms-open" aria-expanded={open} data-testid={`${id}-open`} title={t('act.terms.hint')} onClick={() => setOpen(!open)}>
        <span>
          {open ? '▾' : '▸'} {t('act.terms.choose')}
        </span>
        <span class="act-cost" data-testid={`${id}-sum`}>
          {t('act.terms.sum', { asked: points(asked), lead: count(Math.floor(lead)) })}
        </span>
      </button>
      {open ? (
        <div class="act-terms-list">
          {lands.map(({ l, i }, k) => {
            const shut = whole && l.from === table.of;
            const row = (
              <label key={l.p} class={shut ? 'act-terms-row shut' : 'act-terms-row'} title={t(l.wanted ? 'act.terms.wanted' : 'act.terms.other')}>
                <input
                  type="checkbox"
                  data-testid={`${id}-land-${l.p}`}
                  checked={terms.lands.includes(l.p)}
                  disabled={shut}
                  onChange={(e) => ask({ ...terms, lands: (e.currentTarget as HTMLInputElement).checked ? [...terms.lands, l.p] : terms.lands.filter((p) => p !== l.p) })}
                />
                <span class="act-terms-name">
                  {landOf(table, i)}
                  {l.wanted ? '' : ' *'}
                </span>
                <span class="act-cost">{points(pointsOf(table, l.worth))}</span>
              </label>
            );
            if (l.to === me || l.to === lands[k - 1]?.l.to) return row;
            return [
              <div key={`for-${l.to}`} class="panel-note" data-testid={`${id}-for-${l.to}`}>
                {t('act.terms.for', { nation: nameOf(l.to) })}
              </div>,
              row,
            ];
          })}
          {money ? (
            <label class={whole ? 'act-terms-row act-terms-money shut' : 'act-terms-row act-terms-money'}>
              <span class="act-terms-name">{t('act.terms.money')}</span>
              <select data-testid={`${id}-money`} value={terms.months} disabled={whole} onChange={(e) => ask({ ...terms, months: Number((e.currentTarget as HTMLSelectElement).value) })}>
                {spansOf(money.most, money.given, terms.months).map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? t('act.terms.noMoney') : t('act.terms.pay', { time: payTime(m), gold })}
                  </option>
                ))}
              </select>
              <span class="act-cost">{points(pointsOf(table, terms.months * money.worth))}</span>
            </label>
          ) : null}
          {ends.length > 0 ? (
            <label class="act-terms-row">
              <span class="act-terms-name">{nameOf(table.of)}</span>
              <select data-testid={`${id}-end`} value={terms.end ?? ''} onChange={(e) => ask({ ...terms, end: ((e.currentTarget as HTMLSelectElement).value || null) as PeaceTerms['end'] })}>
                <option value="">{t('act.terms.end.none')}</option>
                {ends.map((k) => (
                  <option key={k} value={k}>
                    {t(`act.terms.end.${k}`)}
                  </option>
                ))}
              </select>
              <span class="act-cost">{points(pointsOfEnd(table, terms.end))}</span>
            </label>
          ) : null}
          {lands.some(({ l }) => !l.wanted) ? <div class="panel-note">{t('act.terms.otherNote')}</div> : null}
          {table.held > 0 ? <div class="panel-note" data-testid={`${id}-held`}>{t(table.held === 1 ? 'act.terms.held.one' : 'act.terms.held', { n: count(table.held) })}</div> : null}
          {theirs ? <div class="panel-note" data-testid={`${id}-theirs`}>{t('act.terms.theirs', { land: landText(theirs.land, theirs.n - 1) })}</div> : null}
          {own ? (
            <button type="button" class="god-btn" data-testid={`${id}-reset`} onClick={() => onAsk(null)}>
              {t('act.terms.reset')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
