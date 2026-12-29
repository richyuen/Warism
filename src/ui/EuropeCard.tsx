import { useState } from 'preact/hooks';
import { EUROPES, type EuropeId } from '../shared/suggested';
import { t, type MessageKey } from './i18n';
import { NationPick } from './NationPick';
import type { BallUrl } from './titleBall';

export interface EuropeCardProps {
  /** Which start it is. */
  id: EuropeId;
  /** The tags of the states of its day, for "another nation". */
  tags: readonly string[];
  /** Europe on its first day. */
  preview: string;
  ballUrl?: BallUrl | undefined;
  onWatch: () => void;
  onPlay: (tag: string) => void;
  /** The pointer or the keyboard has come to the card: its game may be next (ROADMAP R532: its map's files are fetched). */
  onNear?: (() => void) | undefined;
}

/** A start of Europe alone on the title (ROADMAP R525: 1848; R537: 1805), under the three of the world: watched or played in one click. */
export function EuropeCard({ id, tags, preview, ballUrl, onWatch, onPlay, onNear }: EuropeCardProps) {
  const { suggested, first } = EUROPES[id];
  const [tag, setTag] = useState<string>(first);
  const of = `europe${id}` as const;
  return (
    <section class="title-card start-card start-europe" data-testid={`start-${of}`} onPointerEnter={onNear} onFocusCapture={onNear}>
      <h2 class="title-sub">{t(`scenario.${id}`)}</h2>
      <img class="start-europe-map" src={preview} alt="" />
      <div class="start-europe-body">
        <p class="title-desc">{t(`start.desc.${id}`)}</p>
        <NationPick of={of} suggested={suggested} tags={tags} why={`start.why.${id}`} tag={tag} onPick={setTag} ballUrl={ballUrl} />
        <div class="start-europe-go">
          <button type="button" class="start-btn" data-testid={`${of}-watch-go`} onClick={onWatch}>
            {t('start.watchGo')}
          </button>
          <button type="button" class="start-btn" data-testid={`${of}-play-go`} onClick={() => onPlay(tag)}>
            {t('start.playGo', { name: t(`nation.${tag}` as MessageKey) })}
          </button>
        </div>
      </div>
    </section>
  );
}
