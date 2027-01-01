import type { Suggested } from '../shared/suggested';
import { SCENARIO_INFO, type WorldId } from '../shared/scenarios';
import { fullName, listName, shortName, t, type MessageKey } from './i18n';
import type { BallLook, BallUrl } from './titleBall';

/** A nation's ball as it is: no prop, its eyes to the right. */
const PLAIN: BallLook = { prop: 'none', look: 1 };
/** What the world of a card calls a state (ROADMAP R558): by its short name in Europe's. */
const byShort = (world: WorldId): boolean => SCENARIO_INFO[world].shortNames;
const name = (world: WorldId, tag: string): string => (byShort(world) ? shortName : fullName)(`nation.${tag}`);
/** The same inside a sentence: "Play the Papal States". */
export const nameIn = (world: WorldId, tag: string): string => (byShort(world) ? shortName(`nation.${tag}`, true) : fullName(`nation.${tag}`));

export interface NationPickProps {
  world: WorldId;
  /** What its parts are called in the page: `start-nation-GER`, `europe1848-nation-HAB`. */
  of: string;
  /** The nations offered by name, each with how hard it is to lead. */
  nations: Suggested['nations'];
  tag: string;
  onPick: (tag: string) => void;
  ballUrl?: BallUrl | undefined;
}

/** The nation to lead (ROADMAP R278): the suggested ones, and a word on the one chosen. */
export function NationPick({ world, of, nations, tag, onPick, ballUrl }: NationPickProps) {
  const chosen = nations.find((s) => s.tag === tag);
  return (
    <>
      <div class="start-nations" role="radiogroup" aria-label={t('start.nation')}>
        {nations.map((s) => {
          const ball = ballUrl?.(s.tag, PLAIN);
          return (
            <button key={s.tag} type="button" role="radio" aria-checked={s.tag === tag} class={s.tag === tag ? 'start-nation active' : 'start-nation'} data-testid={`${of}-nation-${s.tag}`} data-challenge={s.challenge} onClick={() => onPick(s.tag)}>
              {ball ? <img class="start-nation-ball" data-testid={`${of}-ball-${s.tag}`} src={ball} alt="" /> : null}
              <span class="start-nation-name">{name(world, s.tag)}</span>
              <span class={`start-challenge ${s.challenge}`}>{t(`start.challenge.${s.challenge}` as MessageKey)}</span>
            </button>
          );
        })}
      </div>
      <p class="title-desc start-why" data-testid={`${of}-nation-why`}>
        {t(`start.why.${world}.${chosen ? chosen.tag : 'other'}` as MessageKey)}
      </p>
    </>
  );
}

/** Every other nation there is to lead, `tags` without the suggested, in a list: empty while one of those is chosen. */
export function OtherNation({ world, of, nations, tags, tag, onPick }: Pick<NationPickProps, 'world' | 'of' | 'nations' | 'tag' | 'onPick'> & { tags: readonly string[] }) {
  const others = tags.filter((g) => !nations.some((s) => s.tag === g)).sort((a, b) => name(world, a).localeCompare(name(world, b)));
  return (
    <select data-testid={`${of}-nation-other`} aria-label={t('start.another')} value={others.includes(tag) ? tag : ''} onChange={(e) => onPick((e.currentTarget as HTMLSelectElement).value)}>
      <option value="" disabled>
        {t('start.another')}
      </option>
      {others.map((g) => (
        <option key={g} value={g}>
          {listName(`nation.${g}`, byShort(world))}
        </option>
      ))}
    </select>
  );
}
