import { useState } from 'preact/hooks';
import { SUGGESTED, ROLL_NATIONS, WATCH_YEAR } from '../shared/suggested';
import { t, type MessageKey } from './i18n';
import { NationPick } from './NationPick';
import type { BallUrl } from './titleBall';

export interface StartCardsProps {
  /** The countryballs of the nations to play (R287); none drawn without it. */
  ballUrl?: BallUrl | undefined;
  /** The years a replay may start from (1938 always), ascending. */
  years: readonly number[];
  /** The tags of 1938's nations, for "another nation". */
  tags: readonly string[];
  /** The maps on the cards. */
  watchPreview: (year: number) => string;
  playPreview: string;
  randomPreview: string;
  onWatch: (year: number) => void;
  onPlay: (tag: string) => void;
  onRandom: () => void;
}

/**
 * The title's three starts (ROADMAP R278, ADR-1211): what do you want to do, not how is the world to be configured. Each
 * starts a game in one click; everything else is the advanced form's (`TitleScreen`).
 */
export function StartCards({ ballUrl, years, tags, watchPreview, playPreview, randomPreview, onWatch, onPlay, onRandom }: StartCardsProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const [tag, setTag] = useState(SUGGESTED[2]!.tag);
  const year = picked ?? (years.includes(WATCH_YEAR) ? WATCH_YEAR : years[0]!);
  return (
    <div class="start-cards" data-testid="start-cards">
      <section class="title-card start-card" data-testid="start-watch">
        <h2 class="title-sub">{t('start.watch')}</h2>
        <img
          class="start-map"
          src={watchPreview(year)}
          alt=""
          onError={(e) => {
            const img = e.currentTarget;
            if (!img.src.endsWith(playPreview)) img.src = playPreview;
          }}
        />
        <p class="title-desc">{t('start.watchDesc')}</p>
        <label class="form-row">
          <span class="form-name">{t('start.from')}</span>
          <select data-testid="start-watch-year" value={year} onChange={(e) => setPicked(Number((e.currentTarget as HTMLSelectElement).value))}>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
        <button type="button" class="start-btn" data-testid="start-watch-go" onClick={() => onWatch(year)}>
          {t('start.watchGo')}
        </button>
      </section>
      <section class="title-card start-card" data-testid="start-play">
        <h2 class="title-sub">{t('start.play')}</h2>
        <img class="start-map" src={playPreview} alt="" />
        <p class="title-desc">{t('start.playDesc')}</p>
        <NationPick of="start" suggested={SUGGESTED} tags={tags} otherWhy="start.why.other" tag={tag} onPick={setTag} ballUrl={ballUrl} />
        <button type="button" class="start-btn" data-testid="start-play-go" onClick={() => onPlay(tag)}>
          {t('start.playGo', { name: t(`nation.${tag}` as MessageKey) })}
        </button>
      </section>
      <section class="title-card start-card" data-testid="start-random">
        <h2 class="title-sub">{t('start.random')}</h2>
        <img class="start-map" src={randomPreview} alt="" />
        <p class="title-desc">{t('start.randomDesc', { n: ROLL_NATIONS })}</p>
        <button type="button" class="start-btn" data-testid="start-random-go" onClick={onRandom}>
          {t('start.randomGo')}
        </button>
      </section>
    </div>
  );
}
