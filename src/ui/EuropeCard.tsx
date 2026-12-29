import { useState } from 'preact/hooks';
import { FIRST_1848, SUGGESTED_1848 } from '../shared/suggested';
import { t, type MessageKey } from './i18n';
import { NationPick } from './NationPick';
import type { BallUrl } from './titleBall';

export interface EuropeCardProps {
  /** The tags of the states of 1848, for "another nation". */
  tags: readonly string[];
  /** Europe on 1 January 1848. */
  preview: string;
  ballUrl?: BallUrl | undefined;
  onWatch: () => void;
  onPlay: (tag: string) => void;
  /** The pointer or the keyboard has come to the card: its game may be next (ROADMAP R532: its map's files are fetched). */
  onNear?: (() => void) | undefined;
}

/** Europe in 1848 on the title (ROADMAP R525): a start of its own under the three, watched or played in one click. */
export function EuropeCard({ tags, preview, ballUrl, onWatch, onPlay, onNear }: EuropeCardProps) {
  const [tag, setTag] = useState(FIRST_1848);
  return (
    <section class="title-card start-card start-europe" data-testid="start-europe" onPointerEnter={onNear} onFocusCapture={onNear}>
      <h2 class="title-sub">{t('scenario.1848')}</h2>
      <img class="start-europe-map" src={preview} alt="" />
      <div class="start-europe-body">
        <p class="title-desc">{t('start.europeDesc')}</p>
        <NationPick of="europe" suggested={SUGGESTED_1848} tags={tags} otherWhy="start.why.other1848" tag={tag} onPick={setTag} ballUrl={ballUrl} />
        <div class="start-europe-go">
          <button type="button" class="start-btn" data-testid="europe-watch-go" onClick={onWatch}>
            {t('start.watchGo')}
          </button>
          <button type="button" class="start-btn" data-testid="europe-play-go" onClick={() => onPlay(tag)}>
            {t('start.playGo', { name: t(`nation.${tag}` as MessageKey) })}
          </button>
        </div>
      </div>
    </section>
  );
}
