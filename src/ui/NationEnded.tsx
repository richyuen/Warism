import { useState } from 'preact/hooks';
import { t } from './i18n';

/**
 * The played nation's end (ROADMAP R336b, ADR-1232, the user's decision): the game paused, a screen says how it ended
 * and offers to watch on or to play a nation alive. No ×: the two choices are its ways out.
 */
export function NationEnded({ name, how, nations, endsTrack, onWatch, onPlay }: { name: string; how: string | null; nations: readonly { id: number; name: string }[]; endsTrack: boolean; onWatch: () => void; onPlay: (id: number) => void }) {
  const [picked, setPicked] = useState(0);
  return (
    <div class="nation-ended" data-testid="nation-ended" role="dialog" aria-labelledby="nation-ended-title">
      <h2 id="nation-ended-title" class="nation-ended-title" data-testid="nation-ended-title">
        {t('ended.title', { name })}
      </h2>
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
      {endsTrack ? (
        <p class="nation-ended-ask" data-testid="nation-ended-track">
          {t('track.endsItWars')}
        </p>
      ) : null}
    </div>
  );
}
