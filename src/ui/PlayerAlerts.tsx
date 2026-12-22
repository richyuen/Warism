import type { TickerRow } from '../shared/history';
import { kindName } from '../shared/history';
import type { PlayerAlert } from '../shared/playerAlert';
import { historyText } from './historyText';
import { t } from './i18n';
import { Stamp } from './Stamp';

/** The played nation's alerts (ROADMAP R281, ADR-1212): its wars, peaces and lost capital, each with a way to it and a pause. */
export function PlayerAlerts({ alerts, paused, world, onStamp, onShow, onPause, onClose }: { alerts: readonly PlayerAlert[]; paused: boolean; world: number; onStamp: () => void; onShow: (row: TickerRow) => void; onPause: () => void; onClose: (row: TickerRow) => void }) {
  return (
    <div class="player-alerts" data-testid="player-alerts" role="log" aria-live="assertive">
      {alerts.map((a) => (
        <div key={a.row.i} class="player-alert" data-testid="player-alert" data-kind-name={kindName(a.row.kind)}>
          {a.row.stamp ? <Stamp kind={a.row.stamp} of={`${world}:${a.row.i}`} onLand={onStamp} /> : null}
          <span class="player-alert-text" data-testid="player-alert-text">
            {historyText(a.row)}
          </span>
          <button type="button" class="god-btn" data-testid="player-alert-show" onClick={() => onShow(a.row)}>
            {t('alert.show')}
          </button>
          <button type="button" class="god-btn" data-testid="player-alert-pause" data-own-sound onClick={onPause}>
            {t(paused ? 'bar.resume' : 'bar.pause')}
          </button>
          <button type="button" class="nuke-close" data-testid="player-alert-close" aria-label={t('nuke.close')} onClick={() => onClose(a.row)}>
            {'×'}
          </button>
        </div>
      ))}
    </div>
  );
}
