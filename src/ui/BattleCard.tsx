import { useState } from 'preact/hooks';
import {
  SETUP_AIR, SETUP_DEFAULT, SETUP_GROUNDS, SETUP_KINDS, SETUP_NATIONS_OF, SETUP_TIMES, SETUP_WEATHERS, setupAddress, setupForces, setupIn, type BattleSetup, type SetupTime,
} from '../shared/battleSetup';
import { shortName, t, type MessageKey } from './i18n';

/**
 * The main menu's way to a battle by itself (ADR-1282): its time (ROADMAP R560), the sides, the ground, the kind of battle, the
 * weather, the forces and the aircraft, and a link to the battle diorama's page on that battle. At sea (ROADMAP R449) the sides
 * alone are picked: the kind, the weather, the forces and the aircraft are the land's, and are put away; so are the aircraft before 1938.
 */
export function BattleCard() {
  const [setup, setSetup] = useState<BattleSetup>(SETUP_DEFAULT);
  const pick = <K extends keyof BattleSetup>(key: K, label: MessageKey, values: readonly BattleSetup[K][], text: (v: BattleSetup[K]) => string) => (
    <label class="title-battle-field">
      <span>{t(label)}</span>
      <select data-testid={`title-battle-${key}`} value={setup[key]} onChange={(e) => {
        const v = (e.currentTarget as HTMLSelectElement).value as BattleSetup[K];
        setSetup(key === 'time' ? setupIn(setup, v as SetupTime) : { ...setup, [key]: v });
      }}>
        {values.map((v) => (
          <option key={v} value={v}>
            {text(v)}
          </option>
        ))}
      </select>
    </label>
  );
  const sea = setup.field === 'sea';
  const old = setup.time !== '1938';
  /** As its world's news calls it: Austria, not the Austrian Empire. */
  const nation = (tag: string): string => (old ? shortName(`nation.${tag}`) : t(`nation.${tag}` as MessageKey));
  return (
    <section class="title-card title-battle-card" data-testid="title-battle-card">
      <h2 class="title-sub">{t('title.battle')}</h2>
      <p class="title-desc">{t('title.battle.about')}</p>
      <div class="title-battle-fields">
        {pick('time', 'title.battle.time', SETUP_TIMES, (v) => t(`scenario.${v}` as MessageKey))}
        {pick('west', 'title.battle.west', SETUP_NATIONS_OF[setup.time], nation)}
        {pick('east', 'title.battle.east', SETUP_NATIONS_OF[setup.time], nation)}
        {pick('field', 'title.battle.field', SETUP_GROUNDS, (v) => t(`title.battle.field.${v}` as MessageKey))}
        {!sea && pick('kind', 'title.battle.kind', SETUP_KINDS, (v) => t(`title.battle.kind.${v}` as MessageKey))}
        {!sea && pick('weather', 'title.battle.weather', SETUP_WEATHERS, (v) => t(`title.battle.weather.${v || 'any'}` as MessageKey))}
        {!sea && pick('forces', 'title.battle.forces', setupForces(setup.time), (v) => t(`title.battle.forces.${v}` as MessageKey))}
        {!sea && !old && pick('air', 'title.battle.air', Object.keys(SETUP_AIR) as (keyof typeof SETUP_AIR)[], (v) => t(`title.battle.air.${v}` as MessageKey))}
      </div>
      {sea && (
        <p class="title-desc" data-testid="title-battle-sea">
          {t(old ? 'title.battle.sea.old' : 'title.battle.sea')}
        </p>
      )}
      <a class="start-btn title-battle-start" data-testid="title-battle-start" href={setupAddress(setup)}>
        {t('title.battle.start')}
      </a>
    </section>
  );
}
