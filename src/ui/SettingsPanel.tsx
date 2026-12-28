import { useState } from 'preact/hooks';
import { hasArm } from '../shared/arms';
import { t } from './i18n';
import { UNIT_LOOKS, type UnitLook } from '../shared/unitLooks';

export interface SettingsPanelProps {
  uiScale: number;
  unitScale: number;
  uiScales: readonly number[];
  /** The sizes the view is wide enough for (PLAN 3.12Rh4); `uiScale` is the one in use. */
  uiOffered: readonly number[];
  unitScales: readonly number[];
  /** The main volume (R307: over the sounds and the music; 0 is silence). */
  volume: number;
  volumes: readonly number[];
  /** The sounds' volume under it (R307): the news's cues, the interface, the battles. */
  soundVolume: number;
  /** The news's cues heard (R307). */
  cues: boolean;
  /** The interface's sounds (ROADMAP R292b). */
  uiSounds: boolean;
  /** The battles in view heard (ROADMAP R292c). */
  battleSounds: boolean;
  /** The music's volume (ROADMAP R297); 0 is off (R307). */
  musicVolume: number;
  nukePause: boolean;
  /** A fleet of the player's newly in a sea battle pauses the game (ADR-1295). */
  seaPause: boolean;
  /** How units are drawn (PLAN 7.174): countryballs or classic. */
  unitLook: UnitLook;
  /** This game's seed, said (R308: a new game is made on the title screen). */
  seed: number;
  onUiScale: (v: number) => void;
  onUnitScale: (v: number) => void;
  onVolume: (v: number) => void;
  onSoundVolume: (v: number) => void;
  onCues: (v: boolean) => void;
  onUiSounds: (v: boolean) => void;
  onBattleSounds: (v: boolean) => void;
  onMusicVolume: (v: number) => void;
  onNukePause: (v: boolean) => void;
  onSeaPause: (v: boolean) => void;
  onUnitLook: (v: UnitLook) => void;
  onScreenshot: () => void;
  /** Saves the game and leaves for the title screen (PLAN 1.43). */
  onMenu: () => void;
  onClose: () => void;
}

/**
 * Settings (PLAN 1.39a): UI size, unit size, the units' look (PLAN 7.174), the main, sounds' and music's volumes (PLAN 3.12d, R307),
 * screenshot (also F2), this game's seed, and the way back to the title screen at its foot (R308, the user's: in place of
 * the new game, which the title screen makes). Speed and pause persist on their own (bottom bar).
 */
export function SettingsPanel({ uiScale, unitScale, uiScales, uiOffered, unitScales, volume, volumes, soundVolume, cues, uiSounds, battleSounds, musicVolume, nukePause, seaPause, onSeaPause, unitLook, seed, onUiScale, onUnitScale, onVolume, onSoundVolume, onCues, onUiSounds, onBattleSounds, onMusicVolume, onNukePause, onUnitLook, onScreenshot, onMenu, onClose }: SettingsPanelProps) {
  const pct = (v: number): string => `${Math.round(v * 100)}%`;
  // The main menu asks first (R156, critic runs 75-76: one tap on a phone left the game).
  const [leaving, setLeaving] = useState(false);
  // Nothing is heard at a main volume of 0, and no sound at a sounds' volume of 0 (R307): their rows wait.
  const silent = volume === 0;
  const noSounds = silent || soundVolume === 0;
  const volumeRow = (testid: string, name: string, value: number, disabled: boolean, on: (v: number) => void) => (
    <label class="form-row">
      <span class="form-name">{name}</span>
      <select data-testid={testid} value={value} disabled={disabled} onChange={(e) => on(Number((e.currentTarget as HTMLSelectElement).value))}>
        {volumes.map((v) => (
          <option key={v} value={v}>
            {pct(v)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <aside class="history-panel settings-panel" data-testid="settings-panel">
      <header class="ranking-head">
        <span>{t('settings.title')}</span>
        <button type="button" class="panel-close" data-testid="settings-close" aria-label={t('panel.close')} onClick={onClose}>
          ×
        </button>
      </header>
      {/* What changes this game's look and sound at once (ROADMAP R116), then this game's seed and the way out (R308). */}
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
      {volumeRow('settings-volume', t('settings.volume'), volume, false, onVolume)}
      {volumeRow('settings-sound-volume', t('settings.soundVolume'), soundVolume, silent, onSoundVolume)}
      <label class="form-row">
        <span class="form-name">{t('settings.cues')}</span>
        <input type="checkbox" data-testid="settings-cues" checked={cues} disabled={noSounds} onChange={(e) => onCues((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.uiSounds')}</span>
        <input type="checkbox" data-testid="settings-ui-sounds" checked={uiSounds} disabled={noSounds} onChange={(e) => onUiSounds((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      <label class="form-row">
        <span class="form-name">{t('settings.battleSounds')}</span>
        <input type="checkbox" data-testid="settings-battle-sounds" checked={battleSounds} disabled={noSounds} onChange={(e) => onBattleSounds((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      {volumeRow('settings-music-volume', t('settings.musicVolume'), musicVolume, silent, onMusicVolume)}
      {hasArm('nuclear') ? (
        <label class="form-row">
          <span class="form-name">{t('settings.nukePause')}</span>
          <input type="checkbox" data-testid="settings-nuke-pause" checked={nukePause} onChange={(e) => onNukePause((e.currentTarget as HTMLInputElement).checked)} />
        </label>
      ) : null}
      <label class="form-row">
        <span class="form-name">{t('settings.seaPause')}</span>
        <input type="checkbox" data-testid="settings-sea-pause" checked={seaPause} onChange={(e) => onSeaPause((e.currentTarget as HTMLInputElement).checked)} />
      </label>
      <div class="form-row">
        <button type="button" class="god-btn" data-testid="settings-screenshot" onClick={onScreenshot}>
          {t('settings.screenshot')}
        </button>
      </div>
      <div class="form-row settings-part-new">
        <span class="form-name" data-testid="settings-current-seed">
          {t('settings.currentSeed', { seed })}
        </span>
      </div>
      <button type="button" class="start-btn" data-testid="settings-menu" aria-expanded={leaving} onClick={() => setLeaving(!leaving)}>
        {t('settings.menu')}
      </button>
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
    </aside>
  );
}
