import { useEffect, useState } from 'preact/hooks';
import { hasArm } from '../shared/arms';
import { dateOfTick } from '../shared/calendar';
import { filterHistory, followsAbove, historyPlace, kindName, newestHourFirst, NO_FILTER, REPORT_KINDS, toCsv, toExport, type HistoryFilter, type HistoryRow } from '../shared/history';
import { listName, t, type MessageKey } from './i18n';
import { historyText } from './historyText';
import { displayName } from './NationPanel';

const SHOWN = 400;

export interface HistoryPanelProps {
  /** Fetches the log from the worker. */
  load: () => Promise<HistoryRow[]>;
  /** Changes when the sim advanced (refetch while open). */
  refreshKey: number;
  startDay: number;
  /** Nations for the nation filter (living and dead). */
  nations: { id: number; name: string }[];
  /** The nation played (0 = none): "My wars only" is offered for it (ROADMAP R53f). */
  player?: number;
  /** The borders' time-lapse opened (ROADMAP R143b). */
  onTimeLapse?: () => void;
  /** A row's place clicked (ROADMAP R141): the camera goes there. */
  onPlace?: (x: number, y: number) => void;
  onClose: () => void;
}

function download(name: string, type: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * History log (PLAN 1.34a): every historic event, newest first, filterable by type, nation and
 * years; the filtered rows export to CSV or JSON. Refetched from the worker while open.
 */
export function HistoryPanel({ load, refreshKey, startDay, nations, player = 0, onPlace, onTimeLapse, onClose }: HistoryPanelProps) {
  const [rows, setRows] = useState<HistoryRow[]>([]);
  const [f, setF] = useState<HistoryFilter>(NO_FILTER);
  useEffect(() => {
    let live = true;
    void load().then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [refreshKey]);
  // The tallies are listed when asked for, by the box or by their kind (R280).
  const [reports, setReports] = useState(false);
  const kinds = [...new Set(rows.map((r) => r.kind))].sort((a, b) => a - b);
  // "My wars only" holds for the nation played now; with none played, off.
  const shown = filterHistory(rows, { ...f, mine: f.mine !== null && player > 0 ? player : null }, startDay);
  const listed = reports || f.kind !== null ? shown : shown.filter((r) => !REPORT_KINDS.has(r.kind));
  const exported = () => toExport(shown, startDay, displayName, historyText);
  const num = (v: string): number | null => (v.trim() === '' || !Number.isFinite(Number(v)) ? null : Number(v));
  const sorted = [...nations].sort((a, b) => displayName(a.name).localeCompare(displayName(b.name)));
  return (
    <aside class="history-panel" data-testid="history-panel">
      <header class="ranking-head">
        <span>{t('history.title')}</span>
        <button type="button" class="panel-close" data-testid="history-close" aria-label={t('panel.close')} onClick={onClose}>
          ×
        </button>
      </header>
      <div class="god-row history-filters">
        <select data-testid="history-kind" value={f.kind ?? ''} onChange={(e) => setF({ ...f, kind: num((e.currentTarget as HTMLSelectElement).value) })}>
          <option value="">{t('history.allTypes')}</option>
          {kinds.map((k) => (
            <option key={k} value={k}>
              {t(`history.type.${kindName(k)}` as MessageKey)}
            </option>
          ))}
        </select>
        <select data-testid="history-nation" value={f.nation ?? ''} onChange={(e) => setF({ ...f, nation: num((e.currentTarget as HTMLSelectElement).value) })}>
          <option value="">{t('history.allNations')}</option>
          {sorted.map((n) => (
            <option key={n.id} value={n.id}>
              {listName(n.name)}
            </option>
          ))}
        </select>
        {player > 0 ? (
          <label class="history-mine">
            <input type="checkbox" data-testid="history-mine" checked={f.mine !== null} onChange={(e) => setF({ ...f, mine: (e.currentTarget as HTMLInputElement).checked ? player : null })} />
            {t('history.mine')}
          </label>
        ) : null}
        {/* The tallies are of aircraft and submarines: a scenario with neither has none (R522). */}
        {hasArm('air') || hasArm('submarines') ? (
          <label class="history-mine" title={t('history.reportsHint')}>
            <input type="checkbox" data-testid="history-reports" checked={reports} onChange={(e) => setReports((e.currentTarget as HTMLInputElement).checked)} />
            {t('history.reports')}
          </label>
        ) : null}
        <input data-testid="history-from" type="number" placeholder={t('history.from')} value={f.fromYear ?? ''} onInput={(e) => setF({ ...f, fromYear: num((e.currentTarget as HTMLInputElement).value) })} />
        <input data-testid="history-to" type="number" placeholder={t('history.to')} value={f.toYear ?? ''} onInput={(e) => setF({ ...f, toYear: num((e.currentTarget as HTMLInputElement).value) })} />
      </div>
      <div class="god-row">
        <span class="god-war-name" data-testid="history-count">
          {t('history.count', { n: listed.length, total: rows.length })}
        </span>
        <button type="button" class="god-btn" data-testid="history-csv" onClick={() => download('warism-history.csv', 'text/csv', toCsv(exported()))}>
          {t('history.exportCsv')}
        </button>
        {onTimeLapse ? (
          <button type="button" class="god-btn" data-testid="history-timelapse" title={t('timeLapse.hint')} onClick={onTimeLapse}>
            {t('timeLapse.title')}
          </button>
        ) : null}
        <button type="button" class="god-btn" data-testid="history-json" onClick={() => download('warism-history.json', 'application/json', JSON.stringify(exported(), null, 2))}>
          {t('history.exportJson')}
        </button>
      </div>
      <ol class="history-list">
        {(() => {
          const order = newestHourFirst(listed.slice(-SHOWN));
          // A row that follows the one above in its hour (R60e): under it, marked, its date that row's.
          const then = followsAbove(order);
          return order.map((r, i) => {
            const d = dateOfTick(startDay, r.tick);
            return (
              <li key={`${r.tick}:${i}`} class={then[i] ? 'history-then' : undefined} data-testid="history-row" data-kind={r.kind} data-kind-name={kindName(r.kind)} data-then={then[i] ? '1' : undefined} title={then[i] ? t('history.then') : undefined}>
                <span class="history-date">{then[i] ? <span aria-hidden="true">{'↳'}</span> : t('date.format', { day: d.day, month: t(`month.${d.month}` as MessageKey), year: d.year })}</span>{' '}
                {(() => {
                  // A row with a place is a link to it (ROADMAP R141); one with none is plain text.
                  const p = onPlace ? historyPlace(r) : null;
                  return p ? (
                    <button type="button" class="history-text history-go" data-testid="history-go" data-x={p[0]} data-y={p[1]} title={t('ticker.toPlace')} onClick={() => onPlace!(p[0], p[1])}>
                      {historyText(r)}
                    </button>
                  ) : (
                    <span class="history-text">{historyText(r)}</span>
                  );
                })()}
              </li>
            );
          });
        })()}
      </ol>
    </aside>
  );
}
