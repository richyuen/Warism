import { useState } from 'preact/hooks';
import { SUGGESTED, ROLL_NATIONS, WATCH_YEAR } from '../shared/suggested';
import { t, type MessageKey } from './i18n';

/** What a countryball of the title wears and where it looks (R287). */
export interface BallLook {
  prop: 'none' | 'helmet' | 'treads' | 'wheels' | 'hull';
  look: 1 | -1;
  /** Angry eyes (R302: the title's battle). */
  angry?: boolean;
  /** The eyes' height, a share of theirs (R303: squinting when hit). */
  open?: number;
}
/** The image of a 1938 nation's countryball, drawn as the map draws it; null for a tag with no flag. */
export type BallUrl = (tag: string, ball: BallLook) => string | null;

/** A nation's ball as it is: no prop, its eyes to the right. */
const PLAIN: BallLook = { prop: 'none', look: 1 };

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

function StartBall({ url, tag }: { url: string | null; tag: string }) {
  return url ? <img class="start-nation-ball" data-testid={`start-ball-${tag}`} src={url} alt="" /> : null;
}

/**
 * The title's three starts (ROADMAP R278, ADR-1211): what do you want to do, not how is the world to be configured. Each
 * starts a game in one click; everything else is the advanced form's (`TitleScreen`).
 */
export function StartCards({ ballUrl, years, tags, watchPreview, playPreview, randomPreview, onWatch, onPlay, onRandom }: StartCardsProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const [tag, setTag] = useState(SUGGESTED[2]!.tag);
  const year = picked ?? (years.includes(WATCH_YEAR) ? WATCH_YEAR : years[0]!);
  const name = (g: string): string => t(`nation.${g}` as MessageKey);
  const others = tags.filter((g) => !SUGGESTED.some((s) => s.tag === g)).sort((a, b) => name(a).localeCompare(name(b)));
  const chosen = SUGGESTED.find((s) => s.tag === tag);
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
        <div class="start-nations" role="radiogroup" aria-label={t('start.nation')}>
          {SUGGESTED.map((s) => (
            <button key={s.tag} type="button" role="radio" aria-checked={s.tag === tag} class={s.tag === tag ? 'start-nation active' : 'start-nation'} data-testid={`start-nation-${s.tag}`} data-challenge={s.challenge} onClick={() => setTag(s.tag)}>
              <StartBall url={ballUrl?.(s.tag, PLAIN) ?? null} tag={s.tag} />
              <span class="start-nation-name">{name(s.tag)}</span>
              <span class={`start-challenge ${s.challenge}`}>{t(`start.challenge.${s.challenge}` as MessageKey)}</span>
            </button>
          ))}
        </div>
        <p class="title-desc start-why" data-testid="start-nation-why">
          {chosen ? t(`start.why.${chosen.tag}` as MessageKey) : t('start.why.other')}
        </p>
        <label class="form-row">
          <span class="form-name">{t('start.another')}</span>
          <select data-testid="start-nation-other" value={chosen ? '' : tag} onChange={(e) => setTag((e.currentTarget as HTMLSelectElement).value)}>
            <option value="" disabled>
              {t('act.chooseNation')}
            </option>
            {others.map((g) => (
              <option key={g} value={g}>
                {name(g)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" class="start-btn" data-testid="start-play-go" onClick={() => onPlay(tag)}>
          {t('start.playGo', { name: name(tag) })}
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
