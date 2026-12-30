import { useState } from 'preact/hooks';
import type { WorldId } from '../shared/scenarios';
import { SUGGESTED, WATCH_YEAR } from '../shared/suggested';
import { t, type MessageKey } from './i18n';
import { NationPick, OtherNation } from './NationPick';
import type { BallUrl } from './titleBall';

export interface WorldCardProps {
  id: WorldId;
  /** The tags of the states of its day, for "another nation". */
  tags: readonly string[];
  /** Its map on its first day. */
  preview: string;
  ballUrl?: BallUrl | undefined;
  /** Its history as it happened (1938's replay): the years it may be watched from, ascending, and the map of each. None: it is watched from its first day, as it goes this time. */
  history?: { years: readonly number[]; preview: (year: number) => string } | undefined;
  /** From 1 January of `year` where it has a history. */
  onWatch: (year?: number) => void;
  onPlay: (tag: string) => void;
  /** The pointer or the keyboard has come to the card: its game may be next (ROADMAP R532: its map's files are fetched). */
  onNear?: (() => void) | undefined;
}

/**
 * A world of the title (ROADMAP R551, ADR-1444): a place and a year, watched or played in one click. Over each of its two buttons what that one takes: the
 * year to watch from, where it has a history; a nation that is not suggested. Its map is the first day's, but the year's while one is being chosen to watch.
 */
export function WorldCard({ id, tags, preview, ballUrl, history, onWatch, onPlay, onNear }: WorldCardProps) {
  const { nations, first } = SUGGESTED[id];
  const [tag, setTag] = useState<string>(first);
  const [picked, setPicked] = useState<number | null>(null);
  const [mapOf, setMapOf] = useState<number | null>(null);
  const of = id === '1938' ? 'start' : `europe${id}`;
  const year = history ? (picked ?? (history.years.includes(WATCH_YEAR) ? WATCH_YEAR : history.years[0]!)) : undefined;
  const pick = (next: string): void => {
    setTag(next);
    setMapOf(null);
  };
  return (
    <section class="title-card start-card" data-testid={`start-world${id}`} onPointerEnter={onNear} onFocusCapture={onNear}>
      <h2 class="title-sub">{t(`scenario.${id}`)}</h2>
      <div class="start-map-frame">
        <img
          class={id === '1938' ? 'start-map' : 'start-map of-europe'}
          src={mapOf !== null && history ? history.preview(mapOf) : preview}
          alt=""
          onError={(e) => {
            // A site whose starts were built before their maps: the world's own.
            const img = e.currentTarget;
            if (!img.src.endsWith(preview)) img.src = preview;
          }}
        />
        {mapOf !== null ? (
          <span class="start-map-year" data-testid={`${of}-map-year`}>
            {mapOf}
          </span>
        ) : null}
      </div>
      <p class="title-desc">{t(`start.desc.${id}`)}</p>
      <NationPick world={id} of={of} nations={nations} tag={tag} onPick={pick} ballUrl={ballUrl} />
      <div class="start-go">
        {history ? (
          <select
            data-testid={`${of}-watch-year`}
            aria-label={t('start.fromYear')}
            value={year}
            onChange={(e) => {
              const y = Number((e.currentTarget as HTMLSelectElement).value);
              setPicked(y);
              setMapOf(y === history.years[0] ? null : y);
            }}
          >
            {history.years.map((y) => (
              <option key={y} value={y}>
                {t('start.from', { year: y })}
              </option>
            ))}
          </select>
        ) : null}
        <OtherNation of={of} nations={nations} tags={tags} tag={tag} onPick={pick} />
        <button type="button" class="start-btn" data-testid={`${of}-watch-go`} onClick={() => onWatch(year)}>
          {t(history ? 'start.watchHistory' : 'start.watchGo')}
        </button>
        <button type="button" class="start-btn" data-testid={`${of}-play-go`} onClick={() => onPlay(tag)}>
          {t('start.playGo', { name: t(`nation.${tag}` as MessageKey) })}
        </button>
      </div>
    </section>
  );
}
