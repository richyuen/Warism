import { useState } from 'preact/hooks';
import { dateOfTick } from '../shared/calendar';
import { kindName, type TickerRow } from '../shared/history';
import { tiltStyle } from '../shared/tilt';
import { t, type MessageKey } from './i18n';
import { historyText } from './historyText';
import { mergeSeaRows } from './seaRows';

const TICKER_SHORT = 2;
/** The most a note of the news is turned on the table, degrees either way (ROADMAP R458, ADR-1385). */
const NOTE_TILT = 1.2;

/**
 * The ticker (PLAN 3.12c): the major events (war, peace, a capital taken, a nation's death or
 * return) as they happen, bottom left above the bar, the newest last. The rows are the
 * worker's, read from the history log: the view's event queue drops records at Max speed. A
 * click on a row flies the camera to its place. A live region: a screen reader is told a new row.
 * `short` (a panel stands above it on the left): the last TICKER_SHORT rows only, each of two
 * lines at most (PLAN 3.12Rh): the panel leaves the room of two rows of two lines, and a long
 * name would put a third over the panel's foot.
 * Below the events, what became of the player's orders of formations (PLAN 4.9c): a click flies
 * to the formation and forgets the row. Beside a panel the last two (ROADMAP R42b; critic run 49, R49-N3: the
 * at-port division's "landing is over" not on the screen), the sea row then given way to keep the room (ADR-754); a
 * loss of several there by its count, the names in its tooltip (the row is one line).
 * `compact` (a phone's width; the user's choice of 2026-10-29, ADR-760): two rows in all, each of
 * two lines at most: the newest event, and the player's last order's news, else the first sea
 * battle, else the event before it; with two orders' news or more, the last two (the user's, ROADMAP R42b,
 * ADR-837: critic run 49, R49-N3, the at-port division's row hidden behind the other). A phone has no hover for a
 * row's tooltip: there the first tap on an order row told by its brief opens it to its full words (the names of a
 * loss of several), and the next flies to it (ROADMAP R43c; critic run 50, R50-N3).
 * On a desk (ROADMAP R94b, ADR-1085) the news is one line until `open`: the latest event, and the first sea battle
 * with it; a row above them says how many more there are and opens them, and folds them again. The player's orders'
 * news is not folded: what became of an order is not to be looked for (R42b, R49-N3). A phone's two rows are as they
 * were. Beside a panel (`short`) there is no such row: the panel leaves the room of the rows and no more (PLAN
 * 3.12Rh); folded, the latest event stands there, opened, the last two as before.
 */
export function Ticker({
  rows,
  short,
  compact = false,
  open = true,
  onToggle,
  startDay,
  onPlace,
  orders = [],
  onOrder = () => {},
  seas = [],
  onSea = () => {},
}: {
  rows: TickerRow[];
  short: boolean;
  /** A phone's width: two rows in all. */
  compact?: boolean;
  /** On a desk: the earlier events and sea battles shown (R94b); not `open`, the latest alone. With `onToggle`, the row that opens and folds them. */
  open?: boolean;
  onToggle?: () => void;
  startDay: number;
  onPlace: (x: number, y: number) => void;
  /**
   * What became of the player's orders (PLAN 4.9c), after the events: beside a panel the last two; `brief`, the row's
   * words there (R42b); `tick`, the hour of a row whose words hold a figure from then, dated as an event's row (R59c).
   */
  orders?: { seq: number; kind: string; text: string; brief?: string; tick?: number }[];
  onOrder?: (seq: number) => void;
  /** The sea battles going on (PLAN 4.10b), before the orders: beside a panel the first only. */
  /** `kind`: two fleets within reach (`pair`), a carrier's strike in a battle, one out of a battle (`raid`, PLAN 7.154a), or its fleets closing (PLAN 7.41a); its tooltip says what the click shows. */
  seas?: { key: string; text: string; kind?: 'pair' | 'strike' | 'raid' | 'closing' }[];
  onSea?: (key: string) => void;
}) {
  // What is shown: all; beside a panel the last events, a sea battle and an order; on a phone two rows.
  // Sea rows of the same words are one, with how many (PLAN 7.167).
  const merged = mergeSeaRows(seas);
  // The order row a phone's tap has opened to its full words (R43c), by its `seq`.
  const [opened, setOpened] = useState<number | null>(null);
  const lastOrders = orders.slice(-2);
  const dateOf = (tick: number): string => {
    const d = dateOfTick(startDay, tick);
    return t('date.format', { day: d.day, month: t(`month.${d.month}` as MessageKey), year: d.year });
  };
  const phoneSea = lastOrders.length === 0 ? merged.filter((b) => rows.length === 0 || b.kind === 'pair').slice(0, 1) : [];
  const [allEvs, allSs, os] = compact
    ? [lastOrders.length > 1 ? [] : rows.slice(lastOrders.length + phoneSea.length > 0 ? -1 : -TICKER_SHORT), phoneSea, lastOrders]
    : short
      ? [rows.slice(-TICKER_SHORT), orders.length > 1 ? [] : merged.slice(0, 1), orders.slice(-2)]
      : [rows, merged, orders];
  // On a desk, until opened: the latest event and the first sea battle (R94b).
  const fold = !compact && !open;
  const evs = fold ? allEvs.slice(-1) : allEvs;
  // Of the sea, folded: a battle; a carrier's raid or strike only while there is no headline (R280).
  const ss = fold ? (allEvs.length > 0 ? allSs.filter((b) => b.kind === 'pair') : allSs).slice(0, 1) : allSs;
  const more = allEvs.length - Math.min(1, allEvs.length) + allSs.length - (fold ? ss.length : Math.min(1, allSs.length));
  return (
    <div class={compact ? 'ticker short compact' : short ? 'ticker short' : 'ticker'} data-testid="ticker" role="log" aria-live="polite" aria-label={t('ticker.title')}>
      {!compact && !short && onToggle && more > 0 ? (
        <button type="button" class="ticker-toggle" data-testid="ticker-more" data-more={more} aria-expanded={open} title={t(open ? 'ticker.fewerTitle' : 'ticker.moreTitle')} onClick={onToggle}>
          {open ? t('ticker.fewer') : t('ticker.more', { n: more })}
        </button>
      ) : null}
      <ol>
        {evs.map((r) => {
          return (
            <li key={r.i}>
              <button type="button" class="ticker-row" data-testid="ticker-row" style={tiltStyle(`event-${r.i}`, NOTE_TILT)} data-kind={r.kind} data-kind-name={kindName(r.kind)} title={t('ticker.toPlace')} onClick={() => onPlace(r.x, r.y)}>
                <span class="ticker-line">
                  <span class="ticker-date">{dateOf(r.tick)}</span> {historyText(r)}
                </span>
              </button>
            </li>
          );
        })}
        {ss.map((b) => (
          <li key={`sea-${b.key}`}>
            <button type="button" class="ticker-row sea-battle" style={tiltStyle(`sea-${b.key}`, NOTE_TILT)} data-testid={b.kind === 'raid' ? 'carrier-raid-row' : 'sea-battle-row'} data-sea={b.kind} title={t(b.kind === 'strike' ? 'ticker.toCarrierStrike' : b.kind === 'raid' ? 'ticker.toCarrierRaid' : b.kind === 'closing' ? 'ticker.toSeaClosing' : 'ticker.toSeaBattle')} onClick={() => onSea(b.key)}>
              <span class="ticker-line">
                {'⚓'} {b.text}
                {b.count > 1 ? <span class="ticker-count"> {t('ticker.times', { n: b.count })}</span> : null}
              </span>
            </button>
          </li>
        ))}
        {os.map((o) => {
          const brief = (short || compact) && o.brief !== undefined && o.brief !== o.text;
          const open = brief && compact && opened === o.seq;
          return (
            <li key={`order-${o.seq}`}>
              <button
                type="button"
                class={open ? 'ticker-row order-news open' : 'ticker-row order-news'}
                data-testid="order-news"
                style={tiltStyle(`order-${o.seq}`, NOTE_TILT)}
                data-order={o.kind}
                aria-expanded={brief && compact ? open : undefined}
                title={brief ? `${o.text}
${t('order.toFormation')}` : t('order.toFormation')}
                onClick={() => {
                  if (brief && compact && !open) setOpened(o.seq);
                  else onOrder(o.seq);
                }}
              >
                <span class="ticker-line">
                  {o.tick !== undefined ? <span class="ticker-date">{dateOf(o.tick)} </span> : null}
                  {brief && !open ? o.brief : o.text}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
