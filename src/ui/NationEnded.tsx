import { useState } from 'preact/hooks';
import { t } from './i18n';
import { Stamp } from './Stamp';

/**
 * The played nation's end (ROADMAP R336b, ADR-1232, the user's decision): the game paused, a screen says how it ended
 * and offers to watch on or to play a nation alive; and (ADR-1263, the user's request of 12 December 2026) to start this
 * game again from its start as the same nation, or to leave for the title screen. No ×: the choices are its ways out.
 */
export function NationEnded({ name, how, nations, endsTrack, of, onStamp, onWatch, onPlay, onRestart, onMenu }: { name: string; how: string | null; nations: readonly { id: number; name: string }[]; endsTrack: boolean; of: string; onStamp: () => void; onWatch: () => void; onPlay: (id: number) => void; onRestart: () => void; onMenu: () => void }) {
  const [picked, setPicked] = useState(0);
  return (
    <div class="nation-ended" data-testid="nation-ended" role="dialog" aria-labelledby="nation-ended-title">
      <h2 id="nation-ended-title" class="nation-ended-title" data-testid="nation-ended-title">
        {t('ended.title', { name })}
      </h2>
      <Stamp kind="fallen" of={of} onLand={onStamp} />
      <p class="nation-ended-how" data-testid="nation-ended-how">
        {how ?? t('ended.unknown')}
      </p>
      <p class="nation-ended-ask">{t('ended.ask')}</p>
      <div class="nation-ended-acts">
        <button type="button" class="nation-ended-btn" data-testid="nation-ended-watch" onClick={onWatch}>
          {t('ended.watch')}
        </button>
        <span class="nation-ended-play">
          <select class="nation-ended-pick" data-testid="nation-ended-pick" aria-label={t('ended.pick')} value={String(picked)} onChange={(e) => setPicked(Number((e.currentTarget as HTMLSelectElement).value))}>
            <option value="0">{t('ended.pick')}</option>
            {nations.map((n) => (
              <option key={n.id} value={String(n.id)}>
                {n.name}
              </option>
            ))}
          </select>
          <button type="button" class="nation-ended-btn" data-testid="nation-ended-play" disabled={picked === 0} onClick={() => onPlay(picked)}>
            {t('ended.play')}
          </button>
        </span>
      </div>
      <div class="nation-ended-acts nation-ended-again">
        <button type="button" class="nation-ended-btn" data-testid="nation-ended-restart" title={t('ended.restartTip', { name })} onClick={onRestart}>
          {t('ended.restart')}
        </button>
        <button type="button" class="nation-ended-btn" data-testid="nation-ended-menu" onClick={onMenu}>
          {t('ended.menu')}
        </button>
      </div>
      {endsTrack ? (
        <p class="nation-ended-ask" data-testid="nation-ended-track">
          {t('track.endsItWars')}
        </p>
      ) : null}
    </div>
  );
}
