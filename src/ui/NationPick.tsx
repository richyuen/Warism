import type { Challenge } from '../shared/suggested';
import { t, type MessageKey } from './i18n';
import type { BallLook, BallUrl } from './titleBall';

/** A nation's ball as it is: no prop, its eyes to the right. */
const PLAIN: BallLook = { prop: 'none', look: 1 };

export interface NationPickProps {
  /** What its parts are called in the page: `start-nation-GER`, `europe-nation-HAB`. */
  of: 'start' | 'europe';
  /** The nations offered by name, each with how hard it is to lead. */
  suggested: readonly { tag: string; challenge: Challenge }[];
  /** Every nation there is to lead, for "another nation". */
  tags: readonly string[];
  /** What is said of a nation that is not suggested. */
  otherWhy: MessageKey;
  tag: string;
  onPick: (tag: string) => void;
  ballUrl?: BallUrl | undefined;
}

/** The nation to lead (ROADMAP R278): the suggested ones, a word on the one chosen, and every other in a list. */
export function NationPick({ of, suggested, tags, otherWhy, tag, onPick, ballUrl }: NationPickProps) {
  const name = (g: string): string => t(`nation.${g}` as MessageKey);
  const others = tags.filter((g) => !suggested.some((s) => s.tag === g)).sort((a, b) => name(a).localeCompare(name(b)));
  const chosen = suggested.find((s) => s.tag === tag);
  return (
    <>
      <div class="start-nations" role="radiogroup" aria-label={t('start.nation')}>
        {suggested.map((s) => {
          const ball = ballUrl?.(s.tag, PLAIN);
          return (
            <button key={s.tag} type="button" role="radio" aria-checked={s.tag === tag} class={s.tag === tag ? 'start-nation active' : 'start-nation'} data-testid={`${of}-nation-${s.tag}`} data-challenge={s.challenge} onClick={() => onPick(s.tag)}>
              {ball ? <img class="start-nation-ball" data-testid={`${of}-ball-${s.tag}`} src={ball} alt="" /> : null}
              <span class="start-nation-name">{name(s.tag)}</span>
              <span class={`start-challenge ${s.challenge}`}>{t(`start.challenge.${s.challenge}` as MessageKey)}</span>
            </button>
          );
        })}
      </div>
      <p class="title-desc start-why" data-testid={`${of}-nation-why`}>
        {t(chosen ? (`start.why.${chosen.tag}` as MessageKey) : otherWhy)}
      </p>
      <label class="form-row">
        <span class="form-name">{t('start.another')}</span>
        <select data-testid={`${of}-nation-other`} value={chosen ? '' : tag} onChange={(e) => onPick((e.currentTarget as HTMLSelectElement).value)}>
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
    </>
  );
}
