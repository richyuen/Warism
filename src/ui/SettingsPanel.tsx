import { useState } from 'preact/hooks';
import { t } from './i18n';
import { NewGameForm } from './NewGameForm';
import type { GameOptions } from '../shared/gameOptions';
import type { MapSize } from '../shared/scenarios';
import { UNIT_LOOKS, type UnitLook } from '../shared/unitLooks';

export interface SettingsPanelProps {
  uiScale: number;
  unitScale: number;
  uiScales: readonly number[];
  /** The sizes the view is wide enough for (PLAN 3.12Rh4); `uiScale` is the one in use. */
  uiOffered: readonly number[];
  unitScales: readonly number[];
  volume: number;
  volumes: readonly number[];
  muted: boolean;
  /** The interface's sounds (ROADMAP R292b). */
  uiSounds: boolean;
  /** The battles in view heard (ROADMAP R292c). */
  battleSounds: boolean;
  /** The music (ROADMAP R297), off by default, and its volume. */
  music: boolean;
  musicVolume: number;
  nukePause: boolean;
  /** How units are drawn (PLAN 7.174): countryballs or classic. */
  unitLook: UnitLook;
  seed: number;
  /** This game's options (the new-game form starts from them). */
  options: GameOptions;
  /** This scenario lets the player say how many nations a new game has (the random world). */
  nationsRange?: { min: number; max: number; default: number } | undefined;
  /** The sizes of the game's map and its scenario's own (PLAN 7.1b8). */
  sizes?: readonly MapSize[];
  defaultSize?: string;
  /** The scenario starts with alliances or wars (PLAN 7.182). */
  diplomacy?: boolean;
  /** The scenario has heroes (PLAN 7.184d). */
  heroes?: boolean;
  /** The scenario's own seed (the historical track, ROADMAP R62a): its new game offers no seed or option. */
  fixedSeed?: number | undefined;
  onUiScale: (v: number) => void;
  onUnitScale: (v: number) => void;
  onVolume: (v: number) => void;
  onMuted: (v: boolean) => void;
  onUiSounds: (v: boolean) => void;
  onBattleSounds: (v: boolean) => void;
  onMusic: (v: boolean) => void;
  onMusicVolume: (v: number) => void;
  onNukePause: (v: boolean) => void;
  onUnitLook: (v: UnitLook) => void;
  onScreenshot: () => void;
  /** Starts a new game of this scenario with `seed` and new-game options (PLAN 1.39b1). */
  onNewGame: (seed: number, options: GameOptions) => void;
  /** Saves the game and leaves for the title screen (PLAN 1.43). */
  onMenu: () => void;
  onClose: () => void;
}

/**
 * Settings (PLAN 1.39a): UI size, unit size, the units' look (PLAN 7.174), the sound's volume and mute (PLAN 3.12d),
 * screenshot (also F2), the way back to the title screen, and the seed with a new game (or a
 * random seed). Speed and pause persist on their own
 * (bottom bar).
 */
export function SettingsPanel({ uiScale, unitScale, uiScales, uiOffered, unitScales, volume, volumes, muted, uiSounds, battleSounds, music, musicVolume, nukePause, unitLook, seed, options, nationsRange, sizes, defaultSize, diplomacy, heroes, fixedSeed, onUiScale, onUnitScale, onVolume, onMuted, onUiSounds, onBattleSounds, onMusic, onMusicVolume, onNukePause, onUnitLook, onScreenshot, onNewGame, onMenu, onClose }: SettingsPanelProps) {
  const pct = (v: number): string => `${Math.round(v * 100)}%`;
  // The main menu asks first (R156, critic runs 75-76: one tap on a phone left the game).
  const [leaving, setLeaving] = useState(false);
  return (
    <aside class="history-panel settings-panel" data-testid="settings-panel">
      <header class="ranking-head">
        <span>{t('settings.title')}</span>
        <button type="button" class="panel-close" data-testid="settings-close" aria-label={t('panel.close')} onClick={onClose}>
          ×
        </button>
      </header>
      {/* Two headed parts (ROADMAP R116): what changes this game's look and sound at once, and what a new game is made with. */}
      <div class="panel-sub settings-part">{t('settings.display')}</div>
      <label class="form-row">
        <span class="form-name">{t('settings.uiSize')}</span>
        <select data-testid="settings-ui-scale" value={uiScale} onChange={(e) => onUiScale(Number((e.currentTarget as HTMLSelectElement).value))}>
          {uiScales.map((v) => (
            <option key={v} value={v} disabled={!uiOffered.includes(v)}>
              {pct(v)}
            </option>
          ))}
        </select>
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.unitSize')}</span>
        <select data-testid="settings-unit-scale" value={unitScale} onChange={(e) => onUnitScale(Number((e.currentTarget as HTMLSelectElement).value))}>
          {unitScales.map((v) => (
            <option key={v} value={v}>
              {pct(v)}
            </option>
          ))}
        </select>
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.unitLook')}</span>
        <select data-testid="settings-unit-look" value={unitLook} onChange={(e) => onUnitLook((e.currentTarget as HTMLSelectElement).value as UnitLook)}>
          {UNIT_LOOKS.map((v) => (
            <option key={v} value={v}>
              {t(`settings.unitLook.${v}`)}
            </option>
          ))}
        </select>
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.volume')}</span>
        <select data-testid="settings-volume" value={volume} disabled={muted} onChange={(e) => onVolume(Number((e.currentTarget as HTMLSelectElement).value))}>
          {volumes.map((v) => (
            <option key={v} value={v}>
              {pct(v)}
            </option>
          ))}
        </select>
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.mute')}</span>
        <input type="checkbox" data-testid="settings-mute" checked={muted} onChange={(e) => onMuted((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.uiSounds')}</span>
        <input type="checkbox" data-testid="settings-ui-sounds" checked={uiSounds} disabled={muted} onChange={(e) => onUiSounds((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.battleSounds')}</span>
        <input type="checkbox" data-testid="settings-battle-sounds" checked={battleSounds} disabled={muted} onChange={(e) => onBattleSounds((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.music')}</span>
        <input type="checkbox" data-testid="settings-music" checked={music} disabled={muted} onChange={(e) => onMusic((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.musicVolume')}</span>
        <select data-testid="settings-music-volume" value={musicVolume} disabled={muted || !music} onChange={(e) => onMusicVolume(Number((e.currentTarget as HTMLSelectElement).value))}>
          {volumes.map((v) => (
            <option key={v} value={v}>
              {pct(v)}
            </option>
          ))}
        </select>
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.nukePause')}</span>
        <input type="checkbox" data-testid="settings-nuke-pause" checked={nukePause} onChange={(e) => onNukePause((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      <div class="form-row">
        <button type="button" class="god-btn" data-testid="settings-screenshot" onClick={onScreenshot}>
          {t('settings.screenshot')}
        </button>
        <button type="button" class="god-btn" data-testid="settings-menu" aria-expanded={leaving} onClick={() => setLeaving(!leaving)}>
          {t('settings.menu')}
        </button>
      </div>
      {leaving ? (
        <div class="form-row settings-leave" data-testid="settings-leave">
          <span class="form-name">{t('settings.menuAsk')}</span>
          <button type="button" class="god-btn" data-testid="settings-menu-yes" onClick={onMenu}>
            {t('settings.menuYes')}
          </button>
          <button type="button" class="god-btn" data-testid="settings-menu-no" onClick={() => setLeaving(false)}>
            {t('settings.menuNo')}
          </button>
        </div>
      ) : null}
      <div class="panel-sub settings-part settings-part-new">{t('settings.newGame')}</div>
      <div class="form-row">
        <span class="form-name" data-testid="settings-current-seed">
          {t('settings.currentSeed', { seed })}
        </span>
      </div>
      <NewGameForm seed={seed} options={options} nationsRange={nationsRange} sizes={sizes} defaultSize={defaultSize} diplomacy={diplomacy} heroes={heroes} fixedSeed={fixedSeed} startLabel={t('settings.newGame')} onStart={onNewGame} />
    </aside>
  );
}
