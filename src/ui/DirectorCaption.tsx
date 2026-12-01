import type { TickerRow } from '../shared/history';
import { EventKind } from '../shared/events';
import type { NationStat } from '../shared/protocol';
import { historyText } from './historyText';
import { t } from './i18n';

/** Men as a caption writes them: "1.2M", "340k". */
const menText = (n: number): string => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

/**
 * What the director's camera is on (ROADMAP R279, ADR-1212): the event in History's words, and for a war the two armies.
 * Under the clock; it takes no pointer.
 */
export function DirectorCaption({ row, byId, date }: { row: TickerRow; byId: Map<number, NationStat>; date: string }) {
  const [a, b] = [byId.get(row.a), byId.get(row.b)];
  return (
    <div class="director-caption" data-testid="director-caption" data-kind={row.kind} data-row={row.i} role="status">
      <span class="director-caption-date">{date}</span>
      <span class="director-caption-text">{historyText(row)}</span>
      {row.kind === EventKind.WarDeclared && a && b ? (
        <span class="director-caption-men" data-testid="director-caption-men">
          {t('director.men', { a: menText(a.men), b: menText(b.men) })}
        </span>
      ) : null}
    </div>
  );
}
