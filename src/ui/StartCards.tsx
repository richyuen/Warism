import { ROLL_NATIONS } from '../shared/suggested';
import { BattleCard } from './BattleCard';
import { t } from './i18n';
import { WorldCard, type WorldCardProps } from './WorldCard';

export interface StartCardsProps {
  /** The worlds of a date, in the order of their cards. */
  worlds: readonly WorldCardProps[];
  randomPreview: string;
  onRandom: () => void;
}

/**
 * The title's cards (ROADMAP R278; R551, ADR-1444): the worlds of a date, the newest first, then a random one and a battle by itself. Each starts in one
 * click; everything else is the advanced form's (`TitleScreen`).
 */
export function StartCards({ worlds, randomPreview, onRandom }: StartCardsProps) {
  return (
    <div class="start-cards" data-testid="start-cards">
      {worlds.map((w) => (
        <WorldCard key={w.id} {...w} />
      ))}
      <section class="title-card start-card start-random" data-testid="start-random">
        <div class="start-random-body">
          <h2 class="title-sub">{t('scenario.random')}</h2>
          <img class="start-map" src={randomPreview} alt="" />
          <p class="title-desc">{t('start.randomDesc', { n: ROLL_NATIONS })}</p>
          <button type="button" class="start-btn" data-testid="start-random-go" onClick={onRandom}>
            {t('start.randomGo')}
          </button>
        </div>
      </section>
      <BattleCard />
    </div>
  );
}
